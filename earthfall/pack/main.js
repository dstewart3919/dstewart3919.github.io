var Gz=Object.defineProperty;var j0=(e,t)=>{for(var a in t)Gz(e,a,{get:t[a],enumerable:!0})};import*as wh from"three";import*as N0 from"three";var L=(e,t,a)=>Math.min(a,Math.max(t,e));var ea=e=>{try{return localStorage.getItem("earthfall-"+e)}catch{return null}},Tl=(e,t)=>{try{localStorage.setItem("earthfall-"+e,t)}catch{}},l4=ea("lens")==="dirty",u4=ea("sharp")!=="off",c4=ea("fields")==="on",f4=ea("sky")==="big",h4=ea("mute")==="1",p4=ea("air")==="sum",m4=ea("clouds")==="many",Tm=ea("collapse"),Rl=ea("engines")!=="new",uc=ea("engines")==="lit",d4=ea("mats")==="old",v4=ea("flight")==="old",x4=ea("glare")==="round",M3=ea("ship")==="full",g4=ea("ground")==="all",y4=ea("hole")==="steps",w4=ea("infall")==="old",b4=ea("map")==="plain",E4=ea("pace")==="old",M4=ea("plunge")==="off",S4=ea("prime")==="always",T4=ea("skip")==="off",$n=ea("strike")==="old",R4=ea("sun")==="plain",ci=e=>new URLSearchParams(location.search).get(e);var kl=1495978707e-1,xo=Math.PI/180,z4=23.43928*xo,k4=Math.cos(z4),A4=Math.sin(z4),Rm={mercury:[.38709927,.20563593,7.00497902,252.2503235,77.45779628,48.33076593,37e-8,1906e-8,-.00594749,149472.67411175,.16047689,-.12534081],venus:[.72333566,.00677672,3.39467605,181.9790995,131.60246718,76.67984255,39e-7,-4107e-8,-7889e-7,58517.81538729,.00268329,-.27769418],earth:[1.00000261,.01671123,-1531e-8,100.46457166,102.93768193,0,562e-8,-4392e-8,-.01294668,35999.37244981,.32327364,0],mars:[1.52371034,.0933941,1.84969142,-4.55343205,-23.94362959,49.55953891,1847e-8,7882e-8,-.00813131,19140.30268499,.44441088,-.29257343],jupiter:[5.202887,.04838624,1.30439695,34.39644051,14.72847983,100.47390909,-11607e-8,-13253e-8,-.00183714,3034.74612775,.21252668,.20469106],saturn:[9.53667594,.05386179,2.48599187,49.95424423,92.59887831,113.66242448,-.0012506,-50991e-8,.00193609,1222.49362201,-.41897216,-.28867794],uranus:[19.18916464,.04725744,.77263783,313.23810451,170.9542763,74.01692503,-.00196176,-4397e-8,-.00242939,428.48202785,.40805281,.04240589],neptune:[30.06992276,.00859048,1.77004347,-55.12002969,44.96476227,131.78422574,26291e-8,5105e-8,35372e-8,218.45945325,-.32241464,-.00508664]};{let e=.9856076686/Math.pow(2.7656,1.5),t=231.54-e*(24610005e-1-2451545),a=73.3,o=80.25;Rm.ceres=[2.7656,.07958,10.588,t+a+o,a+o,o,0,0,0,e*36525,0,0]}var S3={mercury:[281.01,61.414,329.5469,6.1385025],venus:[272.76,67.16,160.2,-1.4813688],mars:[317.68143,52.8865,176.63,350.89198226],jupiter:[268.056595,64.495303,284.95,870.536],saturn:[40.589,83.537,38.9,810.7939024],uranus:[257.311,-15.175,203.81,-501.1600928],neptune:[299.36,43.46,253.18,536.3128492],ceres:[291.418,66.764,170.65,952.1532635]},km=e=>e==="earth"?360.98564736629:e==="moon"?13.17636:S3[e]?S3[e][3]:0,Ah=e=>!!Rm[e],zh=e=>Rm[e][0],T3=(e,t,a,o)=>(o.x=e,o.y=t*k4-a*A4,o.z=t*A4+a*k4,o),Sr={sun:0,moonAt:0,v:{},d:Object.fromEntries(["mercury","venus","earth","mars","jupiter","saturn","uranus","neptune","ceres","moon"].map(e=>[e,{x:0,y:0,z:0}]))};function go(e,t,a,o,n=!1){Sr.sun&&!n&&o===void 0&&(t=Sr.sun);let r=(t-2451545)/36525,s=Rm[e],l=k=>s[k]+s[k+6]*r,u=l(0),i=l(1),c=l(2)*xo,f=l(4),h=l(5)*xo,p=(f-l(5))*xo,v=o;if(v===void 0){let k=(l(3)-f)%360*xo;v=k+i*Math.sin(k);for(let O=0;O<8;O++)v-=(v-i*Math.sin(v)-k)/(1-i*Math.cos(v))}let g=u*(Math.cos(v)-i),y=u*Math.sqrt(1-i*i)*Math.sin(v),m=Math.cos(p),x=Math.sin(p),b=Math.cos(h),S=Math.sin(h),E=Math.cos(c),w=Math.sin(c);if(T3((m*b-x*S*E)*g+(-x*b-m*S*E)*y,(m*S+x*b*E)*g+(-x*S+m*b*E)*y,x*w*g+m*w*y,a),a.x*=kl,a.y*=kl,a.z*=kl,o===void 0&&!n){let k=Sr.d[e];a.x+=k.x,a.y+=k.y,a.z+=k.z}return a}function cc(e,t,a=!1){Sr.moonAt&&!a&&(e=Sr.moonAt);let o=e-2451545,n=218.316+13.17639648*o,r=(134.963+13.06499295*o)*xo,s=(93.272+13.22935024*o)*xo,l=(357.529+.98560028*o)*xo,u=(297.85+12.19074912*o)*xo,i=Math.sin,c=Math.cos,f=(n+6.289*i(r)+1.274*i(2*u-r)+.658*i(2*u)+.214*i(2*r)-.186*i(l)-.114*i(2*s))*xo,h=(5.128*i(s)+.281*i(r+s)+.278*i(r-s)+.173*i(2*u-s))*xo,p=385001-20905*c(r)-3699*c(2*u-r)-2956*c(2*u)-570*c(2*r);if(T3(p*c(h)*c(f),p*c(h)*i(f),p*i(h),t),!a){let v=Sr.d.moon;t.x+=v.x,t.y+=v.y,t.z+=v.z}return t}var fc={earth:0},Va=e=>((280.46061837+360.98564736629*(e-2451545))%360+360)%360*xo+fc.earth,ha=T3(0,0,1,{}),H4=(e,t)=>{let[a,o,n,r]=S3[e];return[(a+90)*xo,(90-o)*xo,(n+r*(t-2451545))%360*xo]},Bz=(()=>{try{let e=ci("date");if(e){let t=Date.parse(e+"T12:00:00Z");if(t)return t}}catch{}return Date.now()})(),R3=e=>e/864e5+24405875e-1,C4=e=>(e-24405875e-1)*864e5,Do=(()=>{let e=Math.floor(R3(Bz)-.21+.5)-.5+.7056,t={},a=e+2/24;for(let o=0;o<4;o++){go("earth",a,t);let n=Math.atan2(-t.y,-t.x)-Va(a),r=((-73.9665*xo-n)*12/Math.PI%24+36)%24-12;a+=(2-r)/24}return a})();var hc=100,pc=15e5,ra=695700,o0=kl,k3={lat:40.7812,lon:-73.9665},$=matchMedia("(pointer:coarse)").matches||innerWidth<720,d=N0.Vector3,Q=new d,at=new d,ka=new d,F={mode:"flight",t:0,integ:1,phase:"alive",crack:0,atmoK:1,shake:0,look:new d(0,0,-1),zoom:1,groundAll:g4,glareRound:x4,flightOld:v4,paceOld:E4,primeAlways:S4,sharp:u4,fields:c4,dirty:l4,big:f4};function T0(e,t,a=new d){let o=e*Math.PI/180,n=t*Math.PI/180;return a.set(Math.cos(o)*Math.cos(n),Math.cos(o)*Math.sin(n),Math.sin(o))}var mc="gl_Position.z=gl_Position.w;",dc=90,Je=(e=0,t=0,a=0,o=0)=>new N0.Vector4(e,t,a,o),Qn=(e,t,a)=>{let o=e.replace(t,a);if(o===e)throw new Error("shader patch found nothing: "+t);return o},Zo=(e,t,a)=>e+(t-e)*a,q=(e,t,a)=>{let o=L((a-e)/(t-e),0,1);return o*o*(3-2*o)},D=(e=0,t=1)=>e+Math.random()*(t-e),Nt=new d;{let e=go("earth",Do,{});Nt.set(-e.x,-e.y,-e.z).applyAxisAngle(new d(0,0,1),-Va(Do)),at.copy(Nt).normalize(),ka.copy(at).multiplyScalar(pc)}var ve=`#include <common>
#include <logdepthbuf_pars_vertex>
`,le=`
#include <logdepthbuf_vertex>
`,xe=`
#include <logdepthbuf_pars_fragment>
`,Wz=`
gl_Position.z=(log2(max(1e-6,1.0+gl_Position.w))*flatFC-1.0)*gl_Position.w;
`,A3={flatFC:{value:1}},Am=e=>{let t=e.clone();if(t.uniforms=Object.assign(e.uniforms,{flatFC:A3.flatFC}),!e.vertexShader.includes(le)||!e.fragmentShader.includes(de))throw new Error("flat");return t.vertexShader=`uniform float flatFC;
`+e.vertexShader.replace(le,Wz),t.fragmentShader=e.fragmentShader.replace(de,`
`),t},de=`
#include <logdepthbuf_fragment>
`;function cs(e){return new Promise((t,a)=>{let o=new Image;o.onload=()=>t(o),o.onerror=()=>a(new Error("could not load "+e)),o.src=e})}async function Hh(e){try{let t=await fetch(e);if(!t.ok)throw new Error("could not load "+e);let a=await createImageBitmap(await t.blob(),{imageOrientation:"flipY",premultiplyAlpha:"none",colorSpaceConversion:"none"}),o=new N0.Texture(a);return o.flipY=!1,o.needsUpdate=!0,o}catch{return new N0.TextureLoader().loadAsync(e)}}function fs(e,t=e.naturalWidth,a=e.naturalHeight){let o=document.createElement("canvas");o.width=t,o.height=a;let n=o.getContext("2d",{willReadFrequently:!0});return n.drawImage(e,0,0,t,a),n.getImageData(0,0,t,a).data}function F4(e=32){let t=new Float32Array(e*e*e);for(let s=0;s<t.length;s++)t[s]=Math.random();let a=(s,l,u)=>t[((u&e-1)*e+(l&e-1))*e+(s&e-1)],o=(s,l,u,i)=>{let c=s/i,f=l/i,h=u/i,p=Math.floor(c),v=Math.floor(f),g=Math.floor(h),y=c-p,m=f-v,x=h-g;y=y*y*(3-2*y),m=m*m*(3-2*m),x=x*x*(3-2*x);let b=e/i,S=w=>(w%b+b)%b*i,E=(w,k,O)=>a(S(p+w),S(v+k),S(g+O));return Zo(Zo(Zo(E(0,0,0),E(1,0,0),y),Zo(E(0,1,0),E(1,1,0),y),m),Zo(Zo(E(0,0,1),E(1,0,1),y),Zo(E(0,1,1),E(1,1,1),y),m),x)},n=new Uint8Array(e*e*e);for(let s=0,l=0;s<e;s++)for(let u=0;u<e;u++)for(let i=0;i<e;i++,l++)n[l]=255*L(o(i,u,s,8)*.55+o(i,u,s,4)*.3+o(i,u,s,2)*.15,0,1);let r=new N0.Data3DTexture(n,e,e,e);return r.format=N0.RedFormat,r.minFilter=r.magFilter=N0.LinearFilter,r.wrapS=r.wrapT=r.wrapR=N0.RepeatWrapping,r.needsUpdate=!0,r}var n0={blending:N0.CustomBlending,blendEquation:N0.AddEquation,blendSrc:N0.SrcAlphaFactor,blendDst:N0.OneFactor,blendSrcAlpha:N0.ZeroFactor,blendDstAlpha:N0.OneFactor},rt={LAYER:5,U:{tSceneD:{value:null},uSceneP:{value:new N0.Vector3}}},Rr=[];import{Group as JE,Quaternion as Zh,Euler as l9,Matrix4 as u9}from"three";import*as H3 from"three";import*as xn from"three";var z3=y4,fi=192,vc=256,Ch=1.5*Math.sqrt(3),D4=Math.PI/2,xc={value:null};function gc(){if(z3||xc.value)return;let e=new Uint16Array(2*fi*vc*4),t=xn.DataUtils.toHalfFloat;for(let o=0;o<2;o++)for(let n=0;n<fi;n++){let r=Math.max(n/(fi-1),.008),s=r*r*r,l=o?Ch/Math.max(1-s,2e-4):Ch*Math.max(1-s,.001),u=Math.min(.006,l/220),i=[0],c=0,f=1/l,h=0,p=1,v=m=>1.5*m*m-m;for(let m=1;m<9e3;m++){let x=v(c),b=c+f*u/2,S=f+x*u/2,E=v(b),w=c+S*u/2,k=f+E*u/2,O=v(w),V=c+k*u,M=f+O*u,T=v(V),A=c+u*(f+2*S+2*k+M)/6,C=f+u*(x+2*E+2*O+T)/6;if(o&&C<=0){let N=f/(f-C);h=(m-1+N)*u,p=c+f*u*N/2,i.push(A);break}if(!o&&A>=1){h=(m-1+(1-c)/(A-c))*u,i.push(A);break}c=A,f=C,i.push(c)}h||(h=(i.length-1)*u,p=o?c:1);let g=m=>{let x=m/u,b=Math.min(Math.floor(x),i.length-2);return Math.min(p,i[b]+(i[b+1]-i[b])*(x-b))},y=0;for(let m=0;m<vc;m++){let x=m/(vc-1),b=(m*2*fi+o*fi+n)*4,S=1-(1-x)*(1-x),E=S*p;for(;y<i.length-2&&i[y+1]<E;)y++;let w=Math.min(h,(y+Math.min(1,(E-i[y])/Math.max(i[y+1]-i[y],1e-12)))*u);x===1&&(w=h),e[b]=t(x===1?1:g(x*h)/p),e[b+1]=t(h-D4),e[b+2]=t(o?w-Math.asin(S):w),e[b+3]=t(p)}}let a=new xn.DataTexture(e,2*fi,vc,xn.RGBAFormat,xn.HalfFloatType);a.minFilter=a.magFilter=xn.LinearFilter,a.wrapS=a.wrapT=xn.ClampToEdgeWrapping,a.needsUpdate=!0,xc.value=a}var L4=`uniform sampler2D tBends;
vec4 bhBend(float x, float y){ return texture2D(tBends,vec2(x,(0.5+clamp(y,0.0,1.0)*${(vc-1).toFixed(1)})/${vc}.0)); }
void holeTrace(vec3 o, vec3 rd, out vec3 col, out float T, out vec3 d, out float dead){ col=vec3(0.0); T=1.0; dead=0.0; d=rd;
  float r0=length(o), c, s2;
  vec3 n=o/r0;
  c=dot(rd,n);
  vec3 e=rd-n*c;
  s2=max(length(e),1e-5);
  e/=s2;
  float b=r0*s2/sqrt(max(1.0-s2*s2/r0,1e-5)), u0=1.0/r0;
  bool away=c>0.0, free=b>${Ch.toFixed(6)};
  if((free && r0<1.5) || (r0<1.015 && !away)){ dead=1.0; return; }
  float w=free ? 1.0-${Ch.toFixed(6)}/b : 1.0-b/${Ch.toFixed(6)}, x=(0.5+pow(max(w,1e-7),0.3333333)*${(fi-1).toFixed(1)})/${2*fi}.0+(free ? 0.5 : 0.0);
  vec4 k=bhBend(x,0.5);
  float whole=k.g+${D4.toFixed(6)}, top=free ? k.a : 1.0, f=clamp(u0/top,0.0,1.0), p0=bhBend(x,1.0-sqrt(1.0-f)).b;
  if(free) p0+=asin(f);
  p0=min(p0,whole);
  float end=away ? p0 : free ? 2.0*whole-p0 : whole-p0; if(!free && !away) dead=1.0;
  float A=dot(uAz,n), B=dot(uAz,e), a0=atan(-A,B); if(a0<0.0) a0+=3.14159265;
  for(int i=0;i<4;i++){
    float a=a0+float(i)*3.14159265;
    if(a>=end || T<0.01) break;
    float p=away ? p0-a : p0+a;
    bool in_=!away;
    if(p>whole){
      p=2.0*whole-p;
      in_=false;
    }
    float u=bhBend(x,p/whole).r*top, R=1.0/max(u,1e-5);
    if(R<1.6 || R>11.0) continue;
    vec3 er=n*cos(a)+e*sin(a), ea=e*cos(a)-n*sin(a), q=er*R, v=normalize(er*(in_ ? -1.0 : 1.0)*sqrt(max(1.0/(b*b)-u*u*(1.0-u),0.0))*R*R+ea*R);
    float hg=0.045*R+0.03;
    vec3 hz=vec3(1.0,0.52,0.20)*min(hg/max(abs(dot(v,uAz)),0.02),2.2)*smoothstep(2.3,3.2,R)*(1.0-smoothstep(6.0,11.0,R))*0.030*pow(3.0/R,1.5); /* the haze over and under the disc: half before it, half behind */
    col+=T*hz; bhDisc(q,R,v,col,T); col+=T*hz; }
  d=n*cos(end)+e*sin(end); }`;var zl=.07,P4=e=>e.toFixed(2),C3=(e,t)=>`
float bhH(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float bhN(vec2 x, float per){
  vec2 i=floor(x), f=fract(x);
  f=f*f*(3.0-2.0*f);
  vec2 a=vec2(mod(i.x,per),i.y), b=vec2(mod(i.x+1.0,per),i.y);
  return mix(mix(bhH(a),bhH(b),f.x),mix(bhH(a+vec2(0,1)),bhH(b+vec2(0,1)),f.x),f.y);
}
/* the glowing gas, drawn into streaks as the inner parts lap the outer ones. Two copies take turns, or it would wind up without end */
float bhGas(float r, float a){
  float s=0.0;
  for(int k=0;k<2;k++){
    float ph=fract(uT*0.045+float(k)*0.5), w=1.0-abs(2.0*ph-1.0), A=(a+(ph-0.5)*108.9/pow(r,1.5))/6.2831853+float(k)*0.37;
  float n=0.46*bhN(vec2(A*9.0,r*2.6+float(k)*7.0),9.0)+0.27*bhN(vec2(A*22.0,r*6.0),22.0)+0.15*bhN(vec2(A*48.0,r*13.0),48.0)+0.12*bhN(vec2(A*110.0,r*27.0),110.0);
  s+=w*n;
  }
  return s;
  }
vec3 bhHeat(float h){
  vec3 k=mix(vec3(0.85,0.13,0.02),vec3(1.0,0.46,0.13),smoothstep(0.12,0.50,h));
  k=mix(k,vec3(1.0,0.84,0.58),smoothstep(0.45,0.95,h));
  return mix(k,vec3(0.76,0.87,1.0),smoothstep(1.0,1.9,h));
}
/* the disc where a ray goes through it. c: the place, R: how far out, v: the way the ray runs there */
void bhDisc(vec3 c, float R, vec3 v, inout vec3 col, inout float T){ float an=atan(dot(c,uAy),dot(c,uAx)), g=bhGas(R,an);
          float den=smoothstep(2.65,3.12,R)*(1.0-smoothstep(5.5,11.0,R+(g-0.5)*4.0)), plunge=smoothstep(1.6,2.0,R)*(1.0-smoothstep(2.6,3.1,R))*0.25*smoothstep(0.42,0.75,g);
          vec3 w=normalize(cross(uAz,c))*sqrt(0.5/max(R-1.0,0.6));
          float dop=sqrt(max(1.0-1.0/R,0.02))*sqrt(max(1.0-dot(w,w),0.05))/(1.0+dot(w,v)); /* the side that comes towards you is brighter and bluer */
          float spot=0.0;
          for(int k=0;k<2;k++){
            float R0=k==0 ? 3.9 : 5.7, a0=uT*4.9/pow(R0,1.5)+float(k)*2.4, da=atan(sin(an-a0),cos(an-a0));
            spot+=exp(-da*da*R0*R0/(k==0 ? 0.22 : 0.5)-(R-R0)*(R-R0)/(k==0 ? 0.16 : 0.3));
          }
          float heat=pow(3.0/R,0.75)*dop*(1.0+0.9*spot), rim=1.0+1.5*exp(-(R-3.05)*(R-3.05)*7.0);
          float al=clamp((den*(0.15+1.3*smoothstep(0.15,0.72,g))+plunge)*0.95+spot*0.5,0.0,1.0);
          col+=T*al*bhHeat(heat)*(0.20+1.0*g+2.2*spot)*pow(heat,2.4)*rim*3.4;
          T*=1.0-al;
          }
${z3?`/* o: where the eye is, rd: the way it looks. col: light gathered on the way, T: how much from behind still gets through, d: the way the ray leaves, dead: it fell in */
void holeTrace(vec3 o, vec3 rd, out vec3 col, out float T, out vec3 d, out float dead){ col=vec3(0.0); T=1.0; dead=0.0; d=rd; vec3 p=o, v=rd;
  { float b=dot(p,v), q=dot(p,p)-${P4(t*t)}; if(q>0.0){ float h=b*b-q; if(h<0.0 || b>0.0) return; p+=v*(-b-sqrt(h)); } }
  vec3 L=cross(p,v); float h2=dot(L,L), done=0.0;
  for(int i=0;i<${e};i++){ if(done<0.5){ float r=length(p); if(r<1.015 && dot(p,v)<0.0){ dead=1.0; done=1.0; } else if(r>${P4(t+.5)} && dot(p,v)>0.0) done=1.0; else {
      float dl=clamp(0.10*(r-0.72),0.025,1.2), y0=dot(p,uAz); v+=-1.5*h2*p/pow(r,5.0)*dl*0.5; vec3 pn=p+v*dl; float rn=length(pn); v+=-1.5*h2*pn/pow(rn,5.0)*dl*0.5; float y1=dot(pn,uAz);
      { float R=length(p-uAz*y0), hg=0.045*R+0.03; col+=T*vec3(1.0,0.52,0.20)*exp(-abs(y0)/hg)*smoothstep(2.3,3.2,R)*(1.0-smoothstep(6.0,11.0,R))*dl*0.030*pow(3.0/max(R,1.0),1.5); } /* the haze over and under the disc */
      if(y0*y1<0.0){ vec3 c=mix(p,pn,y0/(y0-y1)); float R=length(c); if(R>1.6 && R<11.0){ bhDisc(c,R,normalize(v),col,T); } }
      p=pn; } } }
  d=normalize(v); }`:L4}`,Kz=`float bhH3(vec3 p){ p=fract(p*vec3(0.1031,0.1030,0.0973)); p+=dot(p,p.yzx+33.33); return fract((p.x+p.y)*p.z); }
float bhV3(vec3 x){
  vec3 i=floor(x), f=fract(x);
  f=f*f*(3.0-2.0*f);
  return mix(mix(mix(bhH3(i),bhH3(i+vec3(1,0,0)),f.x),mix(bhH3(i+vec3(0,1,0)),bhH3(i+vec3(1,1,0)),f.x),f.y),mix(mix(bhH3(i+vec3(0,0,1)),bhH3(i+vec3(1,0,1)),f.x),mix(bhH3(i+vec3(0,1,1)),bhH3(i+vec3(1,1,1)),f.x),f.y),f.z);
}
float bhF(vec3 p){ return 0.5*bhV3(p)+0.3*bhV3(p*2.1+7.0)+0.2*bhV3(p*4.3+3.0); }
vec3 bhSky(vec3 d){
  vec3 c=vec3(0.0);
  for(int k=0;k<4;k++){
    float s=k==0 ? 24.0 : k==1 ? 55.0 : k==2 ? 118.0 : 235.0;
    vec3 p=d*s, i=floor(p), f=fract(p)-0.5;
    float r=bhH3(i);
    if(r>0.76){
      vec3 o=f-(vec3(bhH3(i+3.0),bhH3(i+5.0),bhH3(i+8.0))-0.5)*0.6;
      float b=pow(bhH3(i+7.0),5.0), hue=bhH3(i+11.0);
      c+=(hue<0.58 ? vec3(1.0,0.64,0.36) : hue<0.84 ? vec3(1.0,0.90,0.74) : vec3(0.60,0.77,1.0))*exp(-dot(o,o)*(k==0 ? 760.0 : k==1 ? 280.0 : k==2 ? 115.0 : 46.0))*(0.22+10.0*b);
      }
      }
  float n=bhF(d*2.4), n2=bhF(d*6.0+3.0), band=exp(-d.z*d.z*5.0), dust=smoothstep(0.42,0.66,n*0.6+n2*0.4+0.12*band);
  c*=1.0-0.82*dust;
  c+=vec3(0.50,0.29,0.16)*(0.07+0.50*band)*(0.3+1.4*n*n)*(1.0-0.75*dust);
  c+=vec3(0.50,0.16,0.14)*smoothstep(0.58,0.85,bhF(d*3.3+9.0))*0.03*band;
  return c;
  }`,pa={uO:{value:new d},uX:{value:new d},uY:{value:new d},uZ:{value:new d},uAx:{value:new d(1,0,0)},uAy:{value:new d(0,1,0)},uAz:{value:new d(.26,.1,.96).normalize()},uT:{value:0},tBends:xc,uFall:{value:0}};{let e=pa.uAz.value,t=new d(1,0,0).addScaledVector(e,-e.x).normalize();pa.uAx.value.copy(t),pa.uAy.value.crossVectors(e,t)}var O4="uniform vec3 uO, uX, uY, uZ, uAx, uAy, uAz; uniform float uT, uFall; varying vec2 vUv;"+Kz+C3($?100:160,14.5)+`
void main(){ vec3 rd=normalize(uZ+(vUv.x*2.0-1.0)*uX+(vUv.y*2.0-1.0)*uY), col, d; float T, dead;
  {
    float r=length(uO), c=dot(rd,uO/r);
    rd=normalize(rd+uO/r*c*(mix(1.0,sqrt(max(1.0-1.0/r,0.0)),smoothstep(5.0,2.5,r))-1.0));
  }
  /* what someone hanging there would see: the closer to the edge, the more the light from outside crowds together overhead, until all the sky is a point (exact for a hole that does not spin) */
  holeTrace(uO,rd,col,T,d,dead); vec3 sky=dead>0.5 ? vec3(0.0) : bhSky(d);
  vec3 c=col*0.50+T*sky*0.9;
  c=mix(c,(c*vec3(0.75,1.05,1.75)+dot(c,vec3(0.4))*vec3(0.10,0.25,0.75))*(1.0+0.7*uFall),uFall);
  gl_FragColor=vec4(min(c,vec3(5.0)),1.0);
  }`;function V4(e,t){gc();let a=e.matrixWorld.elements,o=Math.tan(e.fov*Math.PI/360);pa.uX.value.set(a[0],a[1],a[2]).multiplyScalar(o*e.aspect),pa.uY.value.set(a[4],a[5],a[6]).multiplyScalar(o),pa.uZ.value.set(-a[8],-a[9],-a[10]),pa.uT.value=F.t%4e3,pa.uO.value.copy(Q).sub(t.C).divideScalar(t.R*zl)}function N4(e){let t=e.clone().divideScalar(zl),a=t.dot(pa.uAz.value),o=Math.sqrt(Math.max(0,t.lengthSq()-a*a));return H3.MathUtils.smoothstep(o,2.6,3.2)*(1-H3.MathUtils.smoothstep(o,6,10.5))*Math.exp(-Math.abs(a)/(.05*o+.04))*.9}function hi(e,t,a){let o=Math.imul(e,374761393)+Math.imul(t,668265263)+Math.imul(a,1274126177)|0;return o=Math.imul(o^o>>>13,1274126177),((o^o>>>16)>>>0)/4294967296}function hs(e,t,a){let o=Math.floor(e),n=Math.floor(t),r=Math.floor(a),s=e-o,l=t-n,u=a-r,i=s*s*(3-2*s),c=l*l*(3-2*l),f=u*u*(3-2*u),h=(p,v,g)=>p+(v-p)*g;return h(h(h(hi(o,n,r),hi(o+1,n,r),i),h(hi(o,n+1,r),hi(o+1,n+1,r),i),c),h(h(hi(o,n,r+1),hi(o+1,n,r+1),i),h(hi(o,n+1,r+1),hi(o+1,n+1,r+1),i),c),f)}function I4(e,t,a,o,n=Math.atan2(a,t),r=Math.asin(L(o,-1,1))){let u=(n/(2*Math.PI)+.5)*256-.5,i=L((r/Math.PI+.5)*128-.5,0,128-1.001),c=Math.floor(u),f=Math.floor(i),h=u-c,p=i-f,v=(c%256+256)%256,g=(v+1)%256,y=(e[f*256+v]*(1-h)+e[f*256+g]*h)*(1-p)+(e[(f+1)*256+v]*(1-h)+e[(f+1)*256+g]*h)*p;return y<=.01?0:y*(.35+1.1*hs(t*34,a*34,o*34))*(.8+.4*hs(t*140,a*140,o*140))}var jz=0,$z={cut:0,rim:0,burn:0,r:0},yc=5,Hl=360/yc,Fh=180/yc,zm=(e,t,a)=>Math.sqrt(e*e+t*t+a*a),Hm=new Float64Array(Hl*Fh*3);for(let e=0;e<Fh;e++){let t=((e+.5)*yc-90)*Math.PI/180,a=Math.cos(t),o=Math.sin(t);for(let n=0;n<Hl;n++){let r=((n+.5)*yc-180)*Math.PI/180;Hm.set([a*Math.cos(r),a*Math.sin(r),o],(e*Hl+n)*3)}}var q4=(e,t)=>L(Math.floor((t*180/Math.PI+90)/yc),0,Fh-1)*Hl+L(Math.floor((e*180/Math.PI+180)/yc),0,Hl-1),D3=()=>({list:[],grid:Array.from({length:Hl*Fh},()=>[]),maxCut:0,cellOf(e,t,a){return q4(Math.atan2(t,e),Math.asin(L(a,-1,1)))},add(e,t,a,o,n=!1,r=!1){this.version++;let s=n?0:this.sample(e.x,e.y,e.z,$z).cut;if(!n&&!r){for(let u of this.grid[this.cellOf(e.x,e.y,e.z)])if(!u.bore&&!u.gouge&&u.r>=t*.6&&zm(u.x-e.x,u.y-e.y,u.z-e.z)<u.a*.5)return this.dig(u,t>100?6371*.34:a,o),u}let l={seed:Math.random()*90,x:e.x,y:e.y,z:e.z,r:t,a:t/6371,total:0,depth:0,rim:n?0:Math.min(a*.1,6),bore:n,gouge:r,t0:o,through:!1};return l.stack=s>a*.3,this.dig(l,a,o),l.stack&&(this.maxCut=Math.max(this.maxCut,Math.min(6371*.97,s+a))),this.file(l)},file(e){e.id===void 0&&(e.id=++jz),this.list.push(e);let t=e.a*3.8+.075,a=Math.cos(Math.min(t,Math.PI));for(let o=0,n=0;o<Hl*Fh;o++,n+=3)Hm[n]*e.x+Hm[n+1]*e.y+Hm[n+2]*e.z>=a&&this.grid[o].push(e);return e},flood(e){let t=null;for(let a of this.list){if(!a.sea||a.through||a.lim<=0||(a.floor||a.depth)>260||(a.wetT=(a.wetT||0)+e,a.wetT<2))continue;let o=L((a.wetT-2)/(7+a.depth*.12),0,1),n=a.depth*(1-o)*(1-o);(a.lim===void 0||a.lim>1e8||a.lim-n>Math.max(1.5,a.depth*.05)||o===1)&&(a.lim=o===1?0:n,this.version++,(t=t||[]).push(a))}return t},version:0,mold(e,t,a,o){this.version++;for(let r of this.grid[this.cellOf(e.x,e.y,e.z)])if(r.soft&&r.r>t*.6&&r.r<t*1.7&&zm(r.x-e.x,r.y-e.y,r.z-e.z)<r.a*.4)return r.wetT=0,r.lim=void 0,r.depth=Math.min(r.depth+a,6371*.93),r.total=r.depth,r.t0=o,this.maxCut=Math.max(this.maxCut,r.depth),r;let n={seed:Math.random()*90,soft:!0,x:e.x,y:e.y,z:e.z,r:t,a:t/6371,total:a,depth:a,rim:0,bore:!1,t0:o,through:!1};return this.maxCut=Math.max(this.maxCut,a),this.file(n)},heal(e,t,a){this.version++;let o=0;for(let n of this.list)n.through||Math.acos(L(n.x*e.x+n.y*e.y+n.z*e.z,-1,1))>t||(n.depth*=1-a,n.total=n.depth,n.rim*=1-a,o++,n.depth<.4&&(n.dead=!0));return this.list.some(n=>n.dead)&&(this.list=this.list.filter(n=>!n.dead),this.grid.forEach((n,r)=>{n.some(s=>s.dead)&&(this.grid[r]=n.filter(s=>!s.dead))})),o},melted:!1,extra:null,bore(e,t,a,o){for(let n of this.grid[this.cellOf(e.x,e.y,e.z)])if(n.bore&&zm(n.x-e.x,n.y-e.y,n.z-e.z)<n.a*.4)return this.dig(n,a,o),n;return this.add(e,t,a,o,!0)},dig(e,t,a){this.version++,e.wetT=0,e.lim=void 0,e.total+=t,e.depth=Math.min(e.total,6371*.97),e.t0=a,this.maxCut=Math.max(this.maxCut,e.depth),!e.through&&e.total>=6371*1.98&&(e.through=!0,e.rho=e.bore?e.r:e.r*.5,this.tunnels.push(e))},tunnels:[],inTunnel(e){for(let t of this.tunnels){let a=e.x-(t.ox||0),o=e.y-(t.oy||0),n=e.z-(t.oz||0),r=a*t.x+o*t.y+n*t.z,s=t.s1===void 0?1e9:t.s1,l=zm(a-t.x*r,o-t.y*r,n-t.z*r),u=t.drill?t.rho*.8:t.rho;if(l<u&&r<s)return Math.min(u-l,s-r)}return-1},drill(e,t,a,o,n){let r={drill:!0,bore:!0,ox:e.x,oy:e.y,oz:e.z,x:t.x,y:t.y,z:t.z,rho:a,r:a,a:a/6371,depth:6371,s1:o,t0:n,through:!0,mouths:[]};return this.tunnels.push(r),this.version++,r},drains(){let e=[];for(let t of this.tunnels)if(t.mouths)for(let a of t.mouths)a.sea&&e.push(a);return e},sync(e){let t=this.byId||(this.byId=new Map),a=new Set,o=!1;for(let n of e){a.add(n.id);let r=t.get(n.id);r&&Object.assign(r,n)}for(let n of t.keys())a.has(n)||(t.delete(n),o=!0);o&&(this.list=this.list.filter(n=>t.has(n.id)),this.grid.forEach((n,r)=>{n.length&&(this.grid[r]=n.filter(s=>t.has(s.id)))}));for(let n of e)t.has(n.id)||(t.set(n.id,n),this.file(n));if(this.list.some((n,r)=>n.id!==e[r].id)){let n=new Map(e.map((r,s)=>[r.id,s]));this.list.sort((r,s)=>n.get(r.id)-n.get(s.id))}},sample(e,t,a,o,n=Math.atan2(t,e),r=Math.asin(L(a,-1,1))){o.cut=o.rim=o.burn=0,o.r=0,o.wet=!1,o.melt=0,o.soft=0,o.hard=0;let s=0,l=0,u=1e9,i=this.grid[q4(n,r)];for(let c=0;c<i.length;c++){let f=i[c],h=e-f.x,p=t-f.y,v=a-f.z,g=h*h+p*p+v*v;if(g>=14.44*f.a*f.a)continue;let y=Math.sqrt(g)/f.a;if(f.sea&&f.lim<u&&y<(f.soft?1.6:1.3)&&!(f.soft&&f.r>300)&&(u=f.lim),f.soft&&f.r>1200){let b=(e-f.x)/f.a,S=(t-f.y)/f.a,E=(a-f.z)/f.a,w=f.seed;y*=.7+.42*hs(b*1.7+w,S*1.7+w*1.7,E*1.7+w*.6)+.26*hs(b*6+w*2.1,S*6+w,E*6+w*1.3)}if(f.soft){if(y<1.6){let S=1-y*y/2.56;s+=f.depth*S*S*S,o.r||(o.r=f.r)}let b=y<1.3?1:1-(y-1.3)/1.3;b>o.burn&&(o.burn=b);continue}let m=0;if(!f.bore&&f.r>12){let b=(e-f.x)/f.a,S=(t-f.y)/f.a,E=(a-f.z)/f.a,w=f.seed,k=hs(b*1.5+w,S*1.5+w*1.7,E*1.5+w*.6),O=hs(b*4.2+w*2.1,S*4.2+w,E*4.2+w*1.3);y=y*(.72+.56*k)+(O-.5)*.22,y<0&&(y=0),m=O}if(y>=2.6)continue;if(y<1){let b=1-(f.bore?y*y*y*y:y*y),S=f.bore?b:b*b;if(!f.bore&&f.r>12){let w=S*5+m*1.6,k=Math.floor(w),O=w-k,V=f.r<250?.14:f.r>1100?.6:.14+.46*(f.r-250)/850,M=O<=1-V?0:(O-1+V)/V,T=Math.min(1,(k+M*M*(3-2*M))/5+.04);S=S+(T-S)*.6}let E=f.depth*S;f.stack?(l+=E,o.r=f.r):E>o.cut&&(o.cut=E,o.r=f.r)}if(f.rim){let b=(y-1.05)/.24,S=f.rim*Math.exp(-b*b);S>o.rim&&(o.rim=S)}let x=y<1.15?1:1-(y-1.15)/1.45;x>o.burn&&(o.burn=x),o.r||(o.r=f.r)}if(o.hard=o.cut+l,o.soft=s,s>0&&(o.cut=Math.max(o.cut,s)+.6*Math.min(o.cut,s)),o.cut+=l,this.extra){let c=this.extra(e,t,a,n,r);if(c>0){o.cut+=c,o.melt=c;let f=Math.min(1,c/6);f>o.burn&&(o.burn=f),o.r||(o.r=200)}}return o.cut>6371*.97&&(o.cut=6371*.97),o.cut>u&&o.cut<300?(o.wet=!0,o.dry=o.cut,o.dryBurn=o.burn,o.dryRim=o.rim,o.cut=u,o.burn=u>0?2:0,o.rim=0,o):(o.cut>.02&&(o.rim*=Math.max(0,1-o.cut/(o.rim+.02))),o)},heat(e,t){let a=t-e.t0,o=20+Math.min(e.r,400)*.25;return Math.max(e.r>80||e.depth>60?.3:0,Math.exp(-a/o))},clear(){this.melted=!1,this.list.length=0,this.tunnels.length=0,this.grid.forEach(e=>e.length=0),this.maxCut=0}});import*as pi from"three";var Yt=256,sa=128,Na=Yt*sa,L3=1/15,Qz=.13,Xz=8,_3=10,Yz=110,Zz=7,Jz=12;function P3(e=!1){let t=new Uint8Array(Na*2),a=new pi.DataTexture(t,Yt,sa,pi.RGFormat);return a.wrapS=pi.RepeatWrapping,a.minFilter=a.magFilter=pi.LinearFilter,a.needsUpdate=!0,{tex:a,f:new Float32Array(Na),nf:new Float32Array(Na),fuel:new Float32Array(Na),fuel0:new Float32Array(Na),ch:new Float32Array(Na),cw:new Float32Array(sa),jump:new Int32Array(sa),acc:0,burning:0,active:!1,lastHit:-1e9,melt:new Float32Array(Na),shown:new Float32Array(Na),eat:!0,onMelt:null,flushT:0,init(n){for(let r=0;r<sa;r++){let s=((r+.5)/sa-.5)*Math.PI,l=Math.cos(s),u=Math.sin(s);this.cw[r]=l,this.jump[r]=Math.min(Yt>>1,Math.max(1,Math.round(1/l)));for(let i=0;i<Yt;i++){let c=((i+.5)/Yt-.5)*2*Math.PI;this.fuel0[r*Yt+i]=n(l*Math.cos(c),l*Math.sin(c),u)?1:.04}}this.grow=new Float32Array(Na);for(let r=0;r<sa;r++)for(let s=0;s<Yt;s++){let l=((r+.5)/sa-.5)*Math.PI,u=((s+.5)/Yt-.5)*2*Math.PI,i=Math.cos(l)*Math.cos(u),c=Math.cos(l)*Math.sin(u),f=Math.sin(l),h=.6*hs(i*7+20,c*7+20,f*7+20)+.4*hs(i*23+50,c*23+50,f*23+50);this.grow[r*Yt+s]=Math.max(.02,(h-.3)*3.2)}this.reset()},fronts:[],thin:null,fed:-1e9,bleed(n,r,s,l,{fuel:u=1.8,sea:i=!1,tau:c=8}={}){e&&(s=r+(s-r)*.7,u*=.6);for(let p of this.fronts)if(Math.hypot(p.x-n.x,p.y-n.y,p.z-n.z)<r*.6&&p.r1>s*.8&&p.t<p.tau)return;let f=[],h=Math.cos(Math.min(Math.PI,s*1.5));this.thin||(this.thin=new Float32Array(Na).fill(1));for(let p=0;p<sa;p++){let v=((p+.5)/sa-.5)*Math.PI,g=Math.cos(v),y=Math.sin(v);for(let m=0;m<Yt;m++){let x=((m+.5)/Yt-.5)*2*Math.PI,b=g*Math.cos(x)*n.x+g*Math.sin(x)*n.y+y*n.z;if(b<h)continue;let S=p*Yt+m;if(!i&&this.fuel0[S]<.2)continue;let E=Math.acos(L(b,-1,1)),w=L(this.grow[S]/1.3,0,1.6),k=r+(E-r)*(1.42-.52*w);k<s&&f.push([E<r?0:k,S])}}f.sort((p,v)=>p[0]-v[0]),this.fronts.length>=8&&this.fronts.shift(),this.any=!0,this.fronts.push({x:n.x,y:n.y,z:n.z,r0:r,r1:s,t:0,tau:c,fuel:u,cells:f,n:0}),this.active=!0,this.lastHit=l},advance(n,r){for(let s=this.fronts.length-1;s>=0;s--){let l=this.fronts[s];l.t+=n;let u=l.r0+(l.r1-l.r0)*Math.min(1,(1-Math.exp(-l.t/l.tau))*1.04);for(this.fed=r;l.n<l.cells.length&&l.cells[l.n][0]<=u;){let[i,c]=l.cells[l.n++],f=L((i-l.r0)/(l.r1-l.r0),0,1);this.fuel[c]=Math.max(this.fuel[c],l.fuel*(1-.35*f)),this.f[c]<.45&&(this.f[c]=.45),i>l.r0*1.5&&(this.thin[c]=Math.min(this.thin[c],.22))}(l.n>=l.cells.length||l.t>l.tau*5)&&this.fronts.splice(s,1)}},any:!1,reset(){this.any=!1,this.meltRev++,this.fronts.length=0,this.order=null,this.thin&&this.thin.fill(1),this.fed=-1e9,this.melt.fill(0),this.shown.fill(0),this.eat=!0,this.f.fill(0),this.ch.fill(0),this.fuel.set(this.fuel0),this.active=!1,this.burning=0,this.upload()},ignite(n,r,s,l){let u=Math.asin(L(n.z,-1,1)),i=Math.atan2(n.y,n.x),c=Math.cos(r),f=Math.max(0,Math.floor(((u-r)/Math.PI+.5)*sa)),h=Math.min(sa-1,Math.floor(((u+r)/Math.PI+.5)*sa));for(let p=f;p<=h;p++){let v=((p+.5)/sa-.5)*Math.PI,g=Math.cos(v),y=Math.sin(v),m=g>.02?Math.min(Math.PI,r/g*1.05):Math.PI,x=Math.floor(((i-m)/(2*Math.PI)+.5)*Yt),b=Math.floor(((i+m)/(2*Math.PI)+.5)*Yt);for(let S=x;S<=b&&S<x+Yt;S++){let E=(S%Yt+Yt)%Yt,w=((E+.5)/Yt-.5)*2*Math.PI,k=g*Math.cos(w)*n.x+g*Math.sin(w)*n.y+y*n.z;k>=c&&this.fuel[p*Yt+E]>.05&&(this.f[p*Yt+E]=Math.min(1,this.f[p*Yt+E]+s*(.4+.6*(1-(1-k)/(1-c+1e-6)))))}}this.any=this.active=!0,this.lastHit=l},fade(n){if(this.fadeT=(this.fadeT||0)+n,this.fadeT<.25)return;let r=this.fadeT;this.fadeT=0;for(let s=0;s<Na;s++)this.f[s]*=Math.exp(-r/(7+20*(this.rnd?this.rnd[s]:.5))),this.ch[s]=Math.min(1,this.ch[s]+r*.05);this.upload()},sweep(n,r,s,l){this.engulf(0,s,!1,l);for(let u=0;u<Na;u++)this.order[u]>=n&&this.order[u]<r&&(this.f[u]=1,this.fuel[u]=.05,this.ch[u]=Math.max(this.ch[u],.35+.45*this.rnd[u]));this.upload()},engulf(n,r,s=!1,l=null){if(s){this.any=!0,this.f.fill(1);for(let i=0;i<Na;i++)this.ch[i]<.85&&(this.ch[i]=.85)}if(!this.rnd){let f=Float32Array.from({length:325},()=>Math.random());this.rnd=new Float32Array(Na);for(let h=0;h<sa;h++)for(let p=0;p<Yt;p++){let v=p/Yt*24,g=h/sa*12,y=Math.floor(v),m=Math.floor(g),x=v-y,b=g-m,S=f[m*25+y%24],E=f[m*25+(y+1)%24],w=f[(m+1)*25+y%24],k=f[(m+1)*25+(y+1)%24];this.rnd[h*Yt+p]=.65*((S+(E-S)*x)*(1-b)+(w+(k-w)*x)*b)+.35*Math.random()}}if(!this.order){this.order=new Float32Array(Na);let i=l||{x:1,y:0,z:0};for(let c=0;c<sa;c++){let f=((c+.5)/sa-.5)*Math.PI,h=Math.cos(f),p=Math.sin(f);for(let v=0;v<Yt;v++){let g=((v+.5)/Yt-.5)*2*Math.PI,y=c*Yt+v;this.order[y]=Math.acos(L(h*Math.cos(g)*i.x+h*Math.sin(g)*i.y+p*i.z,-1,1))/Math.PI*.74+this.rnd[y]*.24}}}this.any=!0;let u=n;for(let i=0;i<Na;i++)this.order[i]<u&&(this.fuel[i]=1,this.f[i]<1&&(this.f[i]=Math.min(1,this.f[i]+.12)));this.active=!0,this.lastHit=r},update(n,r){if(!this.active)return;this.acc+=n;let s=0;for(;this.acc>=L3&&s<2;)this.acc-=L3,this.step(L3,r),s++;if(s&&this.upload(),this.flushT+=n,this.eat&&this.onMelt&&this.flushT>1.2){this.flushT=0;let l=0,u=0,i=0,c=0,f=[];for(let h=0;h<Na;h++)if(this.melt[h]-this.shown[h]>=Jz||this.melt[h]>this.shown[h]&&this.f[h]<.05){this.shown[h]=this.melt[h];let p=h/Yt|0,v=h-p*Yt,g=((p+.5)/sa-.5)*Math.PI,y=((v+.5)/Yt-.5)*2*Math.PI,m=Math.cos(g),x=m*Math.cos(y),b=m*Math.sin(y),S=Math.sin(g);l+=x,u+=b,i+=S,c++,f.push(x,b,S)}if(c){this.meltRev++;let h=Math.hypot(l,u,i)||1;l/=h,u/=h,i/=h;let p=1;for(let v=0;v<f.length;v+=3)p=Math.min(p,f[v]*l+f[v+1]*u+f[v+2]*i);this.onMelt({x:l,y:u,z:i},Math.acos(L(p,-1,1))+.04)}}},meltAt(n,r,s,l,u){return I4(this.shown,n,r,s,l,u)},meltRev:0,quench(n,r,s){this.meltRev++;let l=Math.cos(r);for(let u=0;u<sa;u++){let i=((u+.5)/sa-.5)*Math.PI,c=Math.cos(i),f=Math.sin(i);for(let h=0;h<Yt;h++){let p=((h+.5)/Yt-.5)*2*Math.PI;if(c*Math.cos(p)*n.x+c*Math.sin(p)*n.y+f*n.z<l)continue;let v=u*Yt+h;this.f[v]=0,this.ch[v]*=1-s,this.melt[v]*=1-s,this.shown[v]=this.melt[v],this.fuel[v]=Math.min(this.fuel0[v],this.fuel[v]+s*.5)}}this.upload()},step(n,r){this.advance(n,r);let{f:s,nf:l,fuel:u,ch:i}=this,c=Math.max(0,r-this.lastHit),f=Math.max(0,r-Math.max(this.lastHit,this.fed)-12),h=(e?.02:Qz)*n*Math.exp(-c/Xz),p=f>_3?Math.min(1,(f-_3)/14):0;l.set(s);let v=0,g=0;for(let y=0;y<sa;y++){let m=y*Yt,x=this.cw[y],b=this.jump[y];for(let S=0;S<Yt;S++){let E=m+S,w=s[E];if(g+=x,w<.12){w>0&&(l[E]-=w*.6*n+.002);continue}if(v+=x,u[E]=Math.max(0,u[E]-n*.07*w),i[E]=Math.min(1,i[E]+n*.9*w),this.eat){let A=(e?14:Yz)*(.3+.7*this.fuel0[E])*(this.thin?this.thin[E]:1);this.melt[E]<A&&(this.melt[E]=Math.min(A,this.melt[E]+n*Zz*w))}if(l[E]+=(u[E]>.22?n*.8*(1-p):-n*.3)-n*.45*p,this.fuel0[E]<.2)continue;let k=h*w,O=m+(S-b+Yt)%Yt,V=m+(S+b)%Yt,M=this.grow,T=.7*k;u[O]>.2&&(l[O]+=k*M[O]),u[V]>.2&&(l[V]+=k*M[V]);for(let A of[-Yt,Yt])(A<0?y===0:y===sa-1)||(u[E+A]>.2&&(l[E+A]+=k*M[E+A]),u[O+A]>.2&&(l[O+A]+=T*M[O+A]),u[V+A]>.2&&(l[V+A]+=T*M[V+A]))}}for(let y=0;y<Na;y++)s[y]=l[y]<0?0:l[y]>1?1:l[y];this.burning=v/g,v===0&&f>_3+8&&(this.active=!1)},upload(){for(let n=0;n<Na;n++)t[n*2]=this.f[n]*255,t[n*2+1]=this.ch[n]*255;a.needsUpdate=!0}}}var wc=16,O3=()=>Array.from({length:wc},()=>Je()),ta={tNoise:{value:F4(32)},uWx:{value:O3()},uWy:{value:O3()},uWz:{value:O3()},uWn:{value:0},uWt:{value:0},uWmax:{value:0},uCov:{value:1}},G4=`vec3 wind(vec3 n){
  vec3 g=vec3(texture(tNoise,n*0.085+vec3(0.1,0.0,uWt*0.0004)).r,texture(tNoise,n*0.085+vec3(0.37,0.2,0.6)).r,texture(tNoise,n*0.085+vec3(0.7,0.55,0.15)).r)-0.5;
  return cross(n,g)*2.4+cross(vec3(0.0,0.0,1.0),n)*0.35*cos(n.z*7.0); }
float cloudBig(vec3 n){ return texture(tNoise,n*0.33+vec3(uWt*0.0035,0.0,uWt*0.0024)).r; }
vec4 cloudSlow(vec3 n){ return vec4(wind(n),cloudBig(n)); }
`,U4=`uniform highp sampler3D tNoise; uniform float uWt;
${G4}`,bc=`
uniform highp sampler3D tNoise; uniform vec4 uWx[${wc}], uWy[${wc}], uWz[${wc}]; uniform int uWn; uniform float uWt, uWmax, uCov;
struct Wx { vec3 off; float clear; float pile; float lift; };
// what the disturbances do at a spot (n: unit direction): where its cloud came from, gap, piled-up cloud, height the air is raised (km)
Wx wxAt(vec3 n){ Wx w; w.off=vec3(0.0); w.clear=0.0; w.pile=0.0; w.lift=0.0; if(uWn==0) return w;
  float rag=texture(tNoise,n*0.5).r+texture(tNoise,n*1.7+0.3).r-1.0;
  for(int i=0;i<${wc};i++){ if(i>=uWn) break; vec4 x=uWx[i], y=uWy[i], z=uWz[i]; vec3 dv=n-x.xyz; float d=length(dv), a=x.w;
    if(d>max(y.x+a*1.5,y.z*4.0)) continue;
    float e=d*(1.0+rag*0.5), rc=max(y.z,1e-4), wr=min(a*0.32,0.11)+y.x*0.10, /* a huge hit used to make a ring as wide as the world: half the planet went white */ ring=exp(-pow((d-y.x)/wr,2.0))*y.y;
    float near=exp(-pow(d/(rc*1.9),2.0)); vec3 out_=dv/max(d,1e-5);
    w.off+=out_*rc*0.75*near*y.w*z.w+cross(x.xyz,out_)*rc*z.z*near;                // shoved outwards (or dragged in), and curling
    w.clear=max(w.clear,(1.0-smoothstep(rc*0.62,rc*1.05,e))*y.w*step(0.0,z.w));
    w.pile+=ring*0.5+exp(-pow((e-rc*1.22)/(rc*0.24),2.0))*y.w*(z.w>0.0 ? 0.55 : 0.0)+(z.w<0.0 ? (0.5+0.5*sin(atan(dot(dv,normalize(cross(x.xyz,vec3(0.13,0.31,0.94)))),dot(dv,cross(x.xyz,normalize(cross(x.xyz,vec3(0.13,0.31,0.94))))))*3.0+log(d/rc+0.05)*5.0+uWt*1.1))*near*y.w*0.8*smoothstep(0.12,0.4,d/rc) : 0.0); // a black hole winds the cloud into spiral arms
    w.lift+=z.x*exp(-pow(d/(a*1.5),2.0))+z.y*ring; }
  w.pile=min(w.pile,0.8); return w; }
${G4}uniform sampler2D tCloudMap;
float cloudTex(vec3 n){
  return texture(tCloudMap,vec2((atan(n.y,n.x)+uWt*0.0042)/6.2831853+0.5,asin(clamp(n.z/length(n),-1.0,1.0))/3.14159265+0.5)).r;
}
// how much cloud there is over a spot. v = wind(n), w = wxAt(n): both change slowly, so they can be worked out once per ray
// cloudPre is the part that hardly changes along a ray (x: how built-up the system is, y: piled-up cloud), cloudQuick the rest
vec2 cloudPreB(vec3 n, Wx w, float big){
  return vec2((0.45+1.25*big)*(0.72+0.56*texture(tNoise,(n-w.off)*1.6+vec3(0.0,uWt*0.004,0.0)).r)*1.35*(1.0-w.clear),
  w.pile>0.01 ? w.pile*(0.45+0.5*texture(tNoise,n*2.3+uWt*0.004).r) : 0.0); }
vec2 cloudPre(vec3 n, Wx w){ return cloudPreB(n,w,cloudBig(n)); }
float cloudQuick(vec3 n, vec3 v, Wx w, vec2 k){ float f0=fract(uWt/48.0), f1=fract(uWt/48.0+0.5); vec3 q=n-w.off;
  return clamp(pow(mix(cloudTex(q-v*0.8*(f0-0.5)),cloudTex(q-v*0.8*(f1-0.5)),abs(f0*2.0-1.0)),0.72)*k.x*uCov+k.y+max(uCov-1.0,0.0)*0.9,0.0,1.0);
  }
float cloudCover(vec3 n, vec3 v, Wx w){ return cloudQuick(n,v,w,cloudPre(n,w)); }
`,yo=[],V3=0,Dh={list:yo,hit(e,t,a=1,o=!1){let n=L(t/6371*1.35,.004,.32);for(let s of yo)if(s.sign===a&&Math.hypot(s.x-e.x,s.y-e.y,s.z-e.z)<s.a*(o?.8:.35)&&s.a>n*.6&&s.a<n*1.7)return o?(s.held=.4,s):(s.t=0,s.k0=s.k,s.rc0=s.rc,s.a=Math.max(s.a,n),s);let r={x:e.x,y:e.y,z:e.z,a:n,t:0,sign:a,k:0,k0:0,rc:0,rc0:0,held:o?.4:0,still:o};if(yo.length>=wc){let s=0;yo.forEach((l,u)=>{l.a*l.k*(l.t>1?1:9)<yo[s].a*yo[s].k*(yo[s].t>1?1:9)&&(s=u)}),yo.splice(s,1)}return yo.push(r),r},clear(){yo.length=0},hurry(e,t){V3+=Math.min(Math.abs(e)*55,t*9)},update(e){let t=Q.length()-6371,a=L((t-20)/900,0,1);V3+=e*(.04+2.4*a*a*(3-2*a)),ta.uWt.value=V3;let o=0;for(let n=yo.length-1;n>=0;n--){let r=yo[n];r.held-=e,r.held>0?r.t=Math.min(r.t+e,5):r.t+=e;let s=r.t,l=r.a,u=Math.exp(-Math.max(0,s-10)/38);if(r.k=Math.max(r.k0*Math.exp(-s),Math.min(1,s*3)*u),r.rc=Math.max(r.rc0*Math.exp(-s*.5),l*1.75*(1-Math.exp(-s*1.6))*(.45+.55*u)),s>20&&r.k<.03){yo.splice(n,1);continue}let i=Math.min(430,2100*l)*(r.still?.3:1)*r.sign*Math.min(1,s*3.5)*Math.exp(-s/4.2)*(.62+.38*Math.cos(s*2.3)),c=r.still?0:Math.exp(-s/(1.6+l*26))*Math.min(1,s*5);r.dome=i,o=Math.max(o,i,Math.min(150,760*l)*c)}for(let n=0;n<yo.length;n++){let r=yo[n],s=r.still?0:Math.exp(-r.t/(1.6+r.a*26))*Math.min(1,r.t*5);ta.uWx.value[n].set(r.x,r.y,r.z,r.a),ta.uWy.value[n].set(r.a*.4+r.t*(.07+r.a*.9),s,r.rc,r.k),ta.uWz.value[n].set(Math.max(0,r.dome),Math.min(150,760*r.a)*s,.55*r.k*(1-Math.exp(-r.t/6))*(r.sign<0?2.2:1),r.sign)}ta.uWn.value=yo.length,ta.uWmax.value=o}};import*as u0 from"three";function Cm(e,t,a=!1){let o=e*t*4,n=a?new Float32Array(o):new Uint8Array(o),r=null,s=null;return{get busy(){return!!s},ask(l,u){if(s)return;let i=l.getContext(),c=l.getRenderTarget();l.setRenderTarget(u),r=i.createBuffer(),i.bindBuffer(i.PIXEL_PACK_BUFFER,r),i.bufferData(i.PIXEL_PACK_BUFFER,n.byteLength,i.STREAM_READ),i.readPixels(0,0,e,t,i.RGBA,a?i.FLOAT:i.UNSIGNED_BYTE,0),i.bindBuffer(i.PIXEL_PACK_BUFFER,null),s=i.fenceSync(i.SYNC_GPU_COMMANDS_COMPLETE,0),i.flush(),l.setRenderTarget(c)},take(l){if(!s)return null;let u=l.getContext(),i=u.clientWaitSync(s,0,0);return i===u.TIMEOUT_EXPIRED?null:(u.deleteSync(s),s=null,i===u.WAIT_FAILED?(u.deleteBuffer(r),null):(u.bindBuffer(u.PIXEL_PACK_BUFFER,r),u.getBufferSubData(u.PIXEL_PACK_BUFFER,0,n),u.bindBuffer(u.PIXEL_PACK_BUFFER,null),u.deleteBuffer(r),n))}}}var mi=$?2:3,X0=$?160:224,N3=640,e8=N3/X0,Lm=4,Fm=.05,t8=170,_m=`
precision highp float;
precision highp sampler2D;
uniform sampler2D uB,uS,uV,uF;
uniform float uDt;
const float uDx=${e8.toFixed(5)};
const int N=${X0};
vec4 T4(sampler2D t,ivec2 p){ return texelFetch(t,p,0); }`,a8=_m+`layout(location=0) out vec4 o0;
void main(){ ivec2 p=ivec2(gl_FragCoord.xy); vec4 s=T4(uS,p), was=T4(uF,p); float h=s.x; if(h<1e-4){ o0=vec4(0.0); return; }
  float z=T4(uB,p).x+s.z+h, T=s.y, mu=exp(-5.5*max(1.0-T,0.0)), ty=mix(0.75,0.006,smoothstep(0.6,0.9,T)), drag=9.8/(8.0*max(mu,1e-4)*h*h)+0.8, push=9.8*uDt*uDt/uDx, cap=min(14.0*uDt/uDx,0.3)*h;
  vec4 f;
  const ivec2 D[4]=ivec2[4](ivec2(1,0),ivec2(-1,0),ivec2(0,1),ivec2(0,-1));
  for(int i=0;i<4;i++){
    ivec2 q=p+D[i];
    f[i]=0.0;
    if(any(lessThan(q,ivec2(0)))||any(greaterThanEqual(q,ivec2(N)))) continue;
    vec4 a=T4(uS,q);
    float hs=h*(z-(T4(uB,q).x+a.z+a.x))/uDx;
    hs=hs>0.0?max(hs-ty,0.0):hs;
    f[i]=clamp((was[i]+push*hs)/(1.0+drag*uDt),0.0,cap);
  }
  float sum=f.x+f.y+f.z+f.w; if(sum>0.9*h) f*=0.9*h/sum; o0=f; }`,o8=_m+`
layout(location=0) out vec4 o0;
layout(location=1) out vec4 o1;
uniform sampler2D tScar;
uniform vec3 uC,uT,uBt;
uniform float uHalf,uSeep;
uniform vec4 uSrc[${Lm}];
uniform vec2 uSeed;
float h2(vec2 p){
  p=fract(p*vec2(123.34,456.21));
  p+=dot(p,p+45.32);
  return fract(p.x*p.y);
}
float vn(vec2 p){
  vec2 i=floor(p), f=fract(p);
  f=f*f*(3.0-2.0*f);
  return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);
}
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy);
  vec4 s=T4(uS,p), v=T4(uV,p), f=T4(uF,p), bed=T4(uB,p);
  ivec2 X=ivec2(1,0), Z=ivec2(0,1), n=ivec2(N-1), a=max(p-X,ivec2(0)), b=min(p+X,n), c=max(p-Z,ivec2(0)), d=min(p+Z,n);
  vec4 in4=vec4(p.x>0?T4(uF,a).x:0.0,p.x<n.x?T4(uF,b).y:0.0,p.y>0?T4(uF,c).z:0.0,p.y<n.y?T4(uF,d).w:0.0), sa=T4(uS,a), sb=T4(uS,b), sc=T4(uS,c), sd=T4(uS,d);
  float keep=max(s.x-(f.x+f.y+f.z+f.w),0.0), inn=in4.x+in4.y+in4.z+in4.w, h=keep+inn, T=s.y, K=v.z, age=s.w;
  if(inn>1e-6){
    T=(T*keep+dot(in4,vec4(sa.y,sb.y,sc.y,sd.y)))/max(keep+inn,1e-5);
    K=(K*keep+dot(in4,vec4(T4(uV,a).z,T4(uV,b).z,T4(uV,c).z,T4(uV,d).z)))/max(keep+inn,1e-5);
    age*=max(1.0-inn/max(h,0.02)*2.0,0.0);
  }
  vec2 vel=vec2(f.x-f.y+in4.x-in4.y,f.z-f.w+in4.z-in4.w)*0.5/uDt*uDx/max(h,0.2); vel=mix(v.xy,vel,0.12); if(h<0.02) vel*=0.9;
  // melt: runs out of the walls of fresh craters in streaks, and wells up from open fissures
  vec2 q=(vec2(p)+0.5)/float(N)*2.0-1.0; float feed=0.0;
  for(int i=0;i<${Lm};i++){
    vec4 S=uSrc[i];
    if(S.w<=0.0) continue;
    float r=length(q-S.xy)/S.z;
    if(r>1.0) continue;
    float an=vn(q/S.z*3.0+uSeed)*0.6+vn(q/S.z*9.0+uSeed*3.0)*0.4;
    feed+=S.w*smoothstep(1.0,0.8,r)*(smoothstep(0.50,0.64,an)+0.10*smoothstep(0.35,0.0,r));
  }
  if(bed.y>0.5){
    vec3 g=normalize(uC+(uT*q.x+uBt*q.y)*uHalf);
    float m=texture(tScar,vec2(atan(g.y,g.x)/6.2831853+0.5,asin(clamp(g.z,-1.0,1.0))/3.14159265+0.5)).b;
    feed+=uSeep*m*m;
  }
  feed*=bed.y*smoothstep(9.0,5.0,h);
  if(feed>0.001){
    h+=feed*uDt;
    T=mix(T,1.0,min(feed*uDt*6.0/max(h,0.05),1.0));
    K=mix(K,1.0,min(feed*uDt*4.0/max(h,0.05),1.0));
    age*=0.97;
  }
  float sp=length(vel);
  if(h>0.005){
    K-=uDt*(0.085*K*K*K*K+0.05*K)*0.34;
    K+=(T-K)*uDt*(0.014+0.065*min(sp,4.5));
    T-=uDt*0.0019*(0.25+0.75*K)/max(h,0.22);
  } else {
    K-=uDt*0.04*K;
    T=min(T,K+0.25);
    T-=uDt*0.025*T;
  }
  float under=bed.z; K=mix(K,min(K,0.04),1.0-exp(-uDt*2.6*under)); T-=uDt*under*0.075/max(h,0.3); T=clamp(T,0.0,1.0); K=clamp(K,0.0,T+0.02);
  // a deep hot pool keeps its edge hot, so it runs over instead of damming itself in
  vec4 pool=smoothstep(vec4(0.7),vec4(2.4),vec4(sa.x,sb.x,sc.x,sd.x))*vec4(sa.y,sb.y,sc.y,sd.y);
  float warm=max(max(pool.x,pool.y),max(pool.z,pool.w))*(1.0-under);
  if(h>0.0&&warm>T) T+=(warm-T)*min(uDt*2.5,1.0);
  float so=max(s.z-smoothstep(0.8,0.95,warm)*0.12*uDt,0.0), ds=min(h,(smoothstep(0.72,0.56,T)*(0.35+1.6*under)+(h<0.05&&T<0.7?0.2:0.0))*uDt);
  h-=ds;
  so+=ds;
  if(h<0.004&&T<0.72){
    so+=h;
    h=0.0;
  }
  if(any(lessThan(p,ivec2(2)))||any(greaterThan(p,n-2))) h=0.0;
  h*=1.0-smoothstep(0.80,0.98,length(q))*min(uDt*3.0,1.0); /* it drains away before the window's edge instead of piling up against it */
  age=min(age+uDt*(h>0.05?0.004+0.02*(1.0-K):0.012),1.0); o0=vec4(h,T,min(so,14.0),age); o1=vec4(vel,K,0.0); }`,n8=_m+`layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; uniform float uX;
vec2 H(ivec2 p){ p=clamp(p,ivec2(0),ivec2(N-1)); vec4 s=T4(uS,p); float o=s.x+s.z; return vec2(o,T4(uB,p).x+o); }
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy)-ivec2(int(uX),0);
  vec4 s=T4(uS,p), v=T4(uV,p);
  vec2 c=H(p), l=H(p+ivec2(-1,0)), r=H(p+ivec2(1,0)), d=H(p+ivec2(0,-1)), u=H(p+ivec2(0,1)), a=H(p+ivec2(-1,-1)), b=H(p+ivec2(1,-1)), e=H(p+ivec2(-1,1)), g=H(p+ivec2(1,1));
  float off=c.x*0.25+(l.x+r.x+d.x+u.x)*0.125+(a.x+b.x+e.x+g.x)*0.0625;
  vec2 gr=vec2((r.y-l.y)*2.0+b.y+g.y-a.y-e.y,(u.y-d.y)*2.0+e.y+g.y-a.y-b.y)/(8.0*uDx);
  o0=vec4(off,v.z,s.x>0.01?s.y:s.y*0.9,s.w);
  o1=vec4(gr,v.xy);
  }`,r8=_m+`
layout(location=0) out vec4 o0;
void main(){
  const int K=N/8;
  ivec2 a=ivec2(gl_FragCoord.xy)*K;
  float m=0.0;
  for(int y=0;y<K;y+=2) for(int x=0;x<K;x+=2){
    ivec2 p=a+ivec2(x,y);
    m=max(m,length(T4(uV,p).xy)*step(0.02,T4(uS,p).x));
  }
  o0=vec4(m*4.0,0.0,0.0,1.0);
}`,W4=`
uniform sampler2D tLv0, tLv1; uniform vec4 uLvC[${mi}], uLvT[${mi}]; uniform int uLvN;
vec3 lavaCol(float t){
  float k=clamp(t,0.0,1.1), k2=k*k;
  return vec3(1.0,0.02+0.45*k2*k,0.004+0.16*k2*k2*k2)*(k2*k2*k*7.5)*smoothstep(0.2,0.42,k);
}
// glow by temperature: dull red, orange, yellow
vec4 skin(vec2 u, vec2 gx, vec2 gy){ return textureGrad(tRock,vec3(u,0.0),gx,gy); }
void lavaOver(inout vec3 col, vec3 up, vec3 N, vec3 V, float dist, float time, float shade){
  for(int i=${mi-1};i>=0;i--){
    if(i>=uLvN) continue;
    vec4 C=uLvC[i], Tn=uLvT[i];
    if(Tn.w<=0.0) continue;
    float cz=dot(up,C.xyz);
    if(cz<0.1) continue;
    vec3 Bt=cross(C.xyz,Tn.xyz);
    vec2 q=vec2(dot(up,Tn.xyz),dot(up,Bt))/(cz*C.w);
    if(max(abs(q.x),abs(q.y))>0.97) continue;
    vec2 uv=q*0.5+0.5, dx=dFdx(uv), dy=dFdy(uv), at=vec2((uv.x+float(i))/${mi}.0,uv.y);
    vec4 a=textureLod(tLv0,at,0.0);
    if(a.x<0.02) continue;
    vec4 b=textureLod(tLv1,at,0.0);
    // the crust: rock-smasher's magma plates, carried along by the flow, in two sizes that follow the distance
    float wide=2.0*C.w*${6371}.0, lv=clamp(log2(wide/max(dist*0.45,0.02)),4.0,12.0), k=smoothstep(0.42,0.58,fract(lv)), f0=exp2(floor(lv));
    vec2 vel=b.zw/${N3}.0;
    float sp=length(b.zw), mv=smoothstep(0.02,0.25,sp);
    const float TP=1.1;
    float p0=fract(time/TP), p1=fract(time/TP+0.5), w=abs(p0*2.0-1.0)*mv; vec4 P=vec4(0.0);
    for(int j=0;j<2;j++){
      float f=f0*(j==0?1.0:2.0), wj=j==0?1.0-k:k;
      if(wj<0.01) continue;
      vec2 m=vel*6.0*TP*min(1.0,0.5/max(length(vel)*6.0*TP*f,1e-4))*mv;
      vec2 u0=(uv-m*(p0-0.5))*f, u1=(uv-m*(p1-0.5))*f+vec2(0.37,0.61)*mv;
      vec4 s0=skin(u0,dx*f,dy*f);
      P+=wj*(w>0.02 ? mix(s0,skin(u1,dx*f,dy*f),w) : s0);
    }
    float hgt=P.a, br=hgt*0.5+0.25*P.r, farK=smoothstep(600.0,3200.0,dist), thin=0.03+0.10*br+0.42*farK, cov=smoothstep(thin,thin+0.07+0.45*farK,a.x)*Tn.w /* from orbit only streams and pools with some depth to them count: a film a hand deep used to tint half the planet a flat orange */*smoothstep(0.97,0.90,max(abs(q.x),abs(q.y)))*smoothstep(1.0,0.74,length(q)+0.22*(hgt-0.5));
    if(cov<0.01) continue; /* the window is square, the pool must not be: it ends in a ragged round edge, plates breaking off */
    float skinT=a.y, core=a.z, open=clamp((core-0.45)*2.2,0.0,1.0)*(1.0-0.75*a.w), T=skinT+(P.r-0.35)*0.30*smoothstep(0.05,0.5,skinT)*(1.25-skinT), crack=smoothstep(0.62+0.10*open,0.30,hgt)*open;
    T=max(T,core*crack*0.97);
    T-=0.12*smoothstep(0.4,0.9,hgt)*(1.0-smoothstep(0.75,0.95,skinT));
    T=min(T,0.94)-max(farK*0.30*vno(up*46.0+vec3(0.0,0.0,time*0.02)),smoothstep(120.0,700.0,dist)*(1.0-farK)*0.34*vno(up*400.0+vec3(0.0,0.0,time*0.03)))*smoothstep(0.5,0.9,T); /* a fresh pool is not one flat sheet of white: capped, and from orbit it is mottled, since its plates are too small to see */
    float rock=1.0-smoothstep(0.5,0.85,T);
    vec3 n=normalize(up-Tn.xyz*b.x-Bt*b.y);
    float hx=dFdx(hgt), hy=dFdy(hgt), dt_=dx.x*dy.y-dx.y*dy.x;
    vec2 bp=abs(dt_)>1e-14 ? vec2(hx*dy.y-hy*dx.y,hy*dx.x-hx*dy.x)/dt_/f0*0.10 : vec2(0.0);
    float nearK=1.0-smoothstep(500.0,3500.0,dist);
    bp*=min(1.0,1.2/max(length(bp),1e-3))*(0.35+0.65*rock)*mix(0.12,1.0,nearK); /* from orbit the plates are smaller than a pixel: no bumps or glints there, only specks */
    n=normalize(n-Tn.xyz*bp.x-Bt*bp.y);   // the plates' own slopes, from how their height changes across the screen
    float g=dot(P.rgb,vec3(0.3,0.5,0.2));
    vec3 alb=mix(vec3(0.030,0.027,0.027),vec3(0.066,0.059,0.055),a.w)*(0.6+1.1*g);
    float nl=max(dot(n,uSun),0.0)*smoothstep(-0.02,0.08,dot(up,uSun))*shade, sh=pow(max(dot(n,normalize(uSun+V)),0.0),mix(24.0,90.0,1.0-a.w));
    cov*=1.0-0.80*rock*(1.0-nearK); /* cold lava seen from orbit: its plates are too small to see, so the ground's own rock shows instead of a flat grey pool */
    vec3 c=alb*(nl*2.0+0.10)*(0.45+0.55*hgt)+vec3(1.0,0.95,0.9)*sh*nl*rock*nearK*(0.10+0.35*(1.0-a.w)), em=lavaCol(T)*0.38;
    gEm*=1.0-cov; col=mix(col,c,cov); emit(col,em*cov); if(cov>0.9) return; } }
`,q3=new u0.Mesh(new u0.PlaneGeometry(2,2)),K4=new u0.Scene,s8=new u0.Camera;q3.frustumCulled=!1;K4.add(q3);var Dm=(e,t)=>new u0.RawShaderMaterial({glslVersion:u0.GLSL3,uniforms:t,depthTest:!1,depthWrite:!1,vertexShader:"in vec3 position; void main(){ gl_Position=vec4(position.xy,0.0,1.0); }",fragmentShader:e}),B4=()=>new u0.WebGLRenderTarget(8,8,{depthBuffer:!1}),Lh=(e,t,a,o=X0)=>new u0.WebGLRenderTarget(o,X0,{count:e,type:t,minFilter:a,magFilter:a,depthBuffer:!1,generateMipmaps:!1});function j4(e){let{state:t,Deform:a}=e,o=[],n=Array.from({length:Lm},()=>Je()),r=new u0.DataTexture(new Uint8Array(4),1,1);r.needsUpdate=!0;let s={tLv0:{value:r},tLv1:{value:r},uLvC:{value:Array.from({length:mi},()=>Je())},uLvT:{value:Array.from({length:mi},()=>Je())},uLvN:{value:0}},l=null,u=null,i=!1;function c(){let m=()=>({value:null});l=Lh(2,u0.HalfFloatType,u0.LinearFilter,X0*mi),s.tLv0.value=l.textures[0],s.tLv1.value=l.textures[1];let x={value:Fm};u={uDt:x,stir:Dm(r8,{uS:m(),uV:m(),uDt:x}),flux:Dm(a8,{uDt:x,uB:m(),uS:m(),uF:m()}),upd:Dm(o8,{uDt:x,uB:m(),uS:m(),uV:m(),uF:m(),tScar:e.ground.U.tScar,uC:{value:new d},uT:{value:new d},uBt:{value:new d},uHalf:{value:1},uSeep:{value:0},uSrc:{value:n},uSeed:{value:new u0.Vector2}}),disp:Dm(n8,{uDt:x,uB:m(),uS:m(),uV:m(),uX:{value:0}})}}function f(m,x){let b=o.length<mi?null:o.reduce((S,E)=>E.last<S.last?E:S);return b||(b={i:o.length,bed:new Float32Array(X0*X0*4),S:[0,1].map(()=>Lh(2,u0.FloatType,u0.NearestFilter)),F:[0,1].map(()=>Lh(1,u0.FloatType,u0.NearestFilter))},b.tex=new u0.DataTexture(b.bed,X0,X0,u0.RGBAFormat,u0.FloatType),b.next=new Float32Array(X0*X0*4),o.push(b)),b.epoch=(b.epoch||0)+1,b.out=0,Object.assign(b,{c:m.clone(),half:x,row:0,ver:-1,ready:!1,fresh:!0,cur:0,fcur:0,src:[],fade:0,calm:!1,still:0,askT:0,last:t.t,acc:0,seed:[D(0,50),D(0,50)]}),b.t=new d(0,0,1).cross(m),b.t.lengthSq()<1e-4&&b.t.set(1,0,0),b.t.normalize(),b.b=new d().crossVectors(b.c,b.t),b}let h=m=>({N:X0,half:m.half,k:N3/(2*m.half*6371),cell:2*m.half*6371/X0,c:m.c.toArray(),t:m.t.toArray(),b:m.b.toArray()}),p=m=>{m.row=0,m.laidT=t.t,m.ver=m.want,m.calm=!1,m.bed.set(m.next),m.tex.needsUpdate=!0,m.ready=!0};function v(m,x){let b=e.ground.Jobs;if(m.out||m.row===0&&m.ver===a.version||b.on&&m.ready&&t.t-m.laidT<.4&&t.t>=m.laidT)return;if(b.on){let w=m.epoch,k=16,O=h(m);m.want=a.version,m.row=0,m.out=Math.ceil(X0/k);for(let V=0;V<X0;V+=k)b.run("bed",{...O,j0:V,j1:Math.min(X0,V+k)},M=>{m.epoch===w&&(m.next.set(M,V*X0*4),--m.out||p(m))},()=>{m.epoch===w&&(m.out=0,m.ver=-1)});return}m.row===0&&(m.want=a.version);let S=performance.now(),E=h(m);for(;m.row<X0&&(m.next.set(e.ground.bed(E,m.row,m.row+1,g),m.row*X0*4),m.row++,!(performance.now()-S>x)););m.row>=X0&&p(m)}let g=new Float32Array(X0*4),y=(m,x,b)=>{q3.material=x,m.setRenderTarget(b),m.render(K4,s8)};return{U:s,wins:o,warm(m){if(u||i)return;if(!m.extensions.has("EXT_color_buffer_float")){i=!0;return}c();let x=m.getRenderTarget(),b=Lh(1,u0.FloatType,u0.NearestFilter,4),S=Lh(2,u0.FloatType,u0.NearestFilter,4);y(m,u.flux,b),y(m,u.upd,S),y(m,u.disp,l);let E=B4();y(m,u.stir,E),E.dispose(),m.setRenderTarget(l),m.setClearColor(0,0),m.clear(!0,!1,!1),m.setRenderTarget(x),b.dispose(),S.dispose()},hit(m,x,b=1){if(i)return;let S=x/6371,E=null,w=0,k=0;for(let V of o){let M=m.dot(V.c);if(M<.2)continue;let T=m.dot(V.t)/(M*V.half),A=m.dot(V.b)/(M*V.half);Math.max(Math.abs(T),Math.abs(A))<.7&&S>V.half*.05&&S<V.half*.6&&(E=V,w=T,k=A)}E||(E=f(m,Math.tan(L(S*3.1,6e-4,.85))),w=k=0),E.last=t.t,E.calm=!1,E.still=0;let O=E.src.find(V=>Math.hypot(V.x-w,V.y-k)<V.r*.3);if(O){O.r=Math.max(O.r,S/E.half),O.t=Math.min(O.t,1.5);return}E.src.length>=Lm&&E.src.shift(),E.src.push({x:w,y:k,r:S/E.half*1.15,t:0,flow:b})},clear(){o.forEach(m=>{m.epoch++,m.tex.dispose(),[...m.S,...m.F].forEach(x=>x.dispose()),m.eight&&m.eight.dispose()}),o.length=0,s.uLvN.value=0},update(m,x){if(!o.length||i)return;if(!u){if(!x.extensions.has("EXT_color_buffer_float")){i=!0;return}c()}let b=x.getRenderTarget(),S=x.autoClear;x.autoClear=!1;let E=!1;for(let w of o){let k=t.t-w.last<t8;if(k&&!E&&(w.row||w.ver!==a.version)&&(E=!0,v(w,w.ready?2:5)),!w.ready)continue;if(w.fresh){w.fresh=!1,x.setClearColor(0,0);for(let N of[...w.S,...w.F])x.setRenderTarget(N),x.clear(!0,!1,!1)}if(w.fade=Math.min(1,w.fade+m*1.5),!k)continue;let O=4,V=w.calm?Fm*O:Fm;w.acc=Math.min(w.acc+m*6,w.calm?V:Fm*($?4:6));for(let N of w.src)N.t+=m;w.src=w.src.filter(N=>N.t<45),n.forEach((N,G)=>{let B=w.src[G];B?N.set(B.x,B.y,B.r,.75*B.flow*Math.min(1,B.t*2)*Math.exp(-B.t/11)):N.w=0});let M=u.upd.uniforms;M.uC.value.copy(w.c),M.uT.value.copy(w.t),M.uBt.value.copy(w.b),M.uHalf.value=w.half,M.uSeep.value=.45,M.uSeed.value.fromArray(w.seed);let T=w.read&&w.read.take(x);if(T){let N=0;for(let G=0;G<256;G+=4)N=Math.max(N,T[G]);w.still=N<14&&!w.src.length?w.still+1:0,w.calm=w.still>=3}if(w.acc<V)continue;for(u.uDt.value=V;w.acc>=V;){w.acc-=V;let N=w.S[w.cur],G=w.S[1-w.cur],B=w.F[w.fcur],Y=w.F[1-w.fcur],ie=u.flux.uniforms;ie.uB.value=M.uB.value=w.tex,ie.uS.value=M.uS.value=N.textures[0],M.uV.value=N.textures[1],ie.uF.value=B.texture,y(x,u.flux,Y),M.uF.value=Y.texture,y(x,u.upd,G),w.cur=1-w.cur,w.fcur=1-w.fcur}let A=u.disp.uniforms,C=w.S[w.cur];if(A.uB.value=w.tex,A.uS.value=C.textures[0],A.uV.value=C.textures[1],A.uX.value=w.i*X0,l.viewport.set(w.i*X0,0,X0,X0),y(x,u.disp,l),(t.t-w.askT>1.5||t.t<w.askT)&&(w.askT=t.t,w.read||(w.read=Cm(8,8),w.eight=B4()),!w.read.busy)){let N=u.stir.uniforms;N.uS.value=C.textures[0],N.uV.value=C.textures[1],y(x,u.stir,w.eight),w.read.ask(x,w.eight)}}o.forEach((w,k)=>{s.uLvC.value[k].set(w.c.x,w.c.y,w.c.z,w.half),s.uLvT.value[k].set(w.t.x,w.t.y,w.t.z,w.ready?w.fade:0)}),s.uLvN.value=o.length,x.setRenderTarget(b),x.autoClear=S}}}var Lo=6,Pm=4,$4=`uniform vec4 uWv[${Lo}], uWvP[${Lo}]; uniform int uWvN;
float waveLift(vec3 up){
  float h=0.0;
  for(int i=0;i<${Lo};i++){
    if(i>=uWvN) break;
    float d=(acos(clamp(dot(up,uWv[i].xyz),-1.0,1.0))-uWv[i].w)/uWvP[i].x;
    h+=uWvP[i].w*exp(-d*d*1.4)-uWvP[i].w*0.35*exp(-(d+2.2)*(d+2.2)*0.6);
  }
  return h;
}`,Q4=`
uniform vec4 uWv[${Lo}], uWvP[${Lo}];
uniform vec3 uWvC[${Lo}];
uniform int uWvN;   // direction + how far out it is; width, strength, heat, height
void wavesOver(inout vec3 col, vec3 up, float water, float shade){
  float room=0.72; // several fronts on one spot share this, so many hits do not add up to a solid white ring
  for(int i=0;i<${Lo};i++){
    if(i>=uWvN) break;
    vec4 W=uWv[i], P=uWvP[i];
    float c=clamp(dot(up,W.xyz),-1.0,1.0), ang=acos(c), d0=(ang-W.w)/P.x;
    if(d0>3.0 || d0<-16.0) continue;
    vec3 away=(up*c-W.xyz)/max(sqrt(1.0-c*c),1e-3), e1=normalize(cross(W.xyz,vec3(0.31,0.17,0.93))), e2=cross(W.xyz,e1);
    vec2 az=vec2(dot(away,e1),dot(away,e2));
    float n1=vno(up*21.0+float(i)*7.0), n2=vno(up*78.0+float(i)*3.0), n3=vno(up*240.0+float(i)*5.0), d=d0+(n1-0.5)*2.6+(n2-0.5)*1.5+(n3-0.5)*0.7;                       // the front is ragged: it runs ahead in tongues
    float front=exp(-d*d*2.6), wake=d<0.0 ? exp(d*0.30) : exp(-d*d*2.6);
    float st=vno(vec3(az*34.0+n1*1.5,ang*9.0-W.w*4.0))*0.5+vno(vec3(az*110.0+n2,ang*26.0-W.w*9.0))*0.5;
    st=smoothstep(0.42,0.80,st);     // streaks thrown straight out from the hit
    float sun=max(dot(up,uSun),0.0)*shade;
    col*=1.0+clamp(-dot(away,uSun)*d*exp(-d*d)*3.2,-0.7,1.3)*P.y;                                                            // the slope of the swell, lit from the sun's side
    vec3 dust=mix(vec3(0.21,0.165,0.125),vec3(0.36,0.45,0.50),water)*(sun*1.7+0.05);
    float veil=clamp(P.y*(front*0.42+wake*(0.06+0.62*st)),0.0,room); room-=veil*0.85; col=mix(col,dust,veil);
    float hot=P.z*(front*(0.35+1.1*n2*n2)+wake*st*0.40); col+=uWvC[i]*hot; } }
`,X4=`uniform vec4 uWv[${Lo}], uWvP[${Lo}]; uniform int uWvN; uniform vec3 uEye, uCamX, uCamY, uCamZ;
vec2 warp(vec2 uv, out float crest){
  crest=0.0;
  vec2 off=vec2(0.0);
  vec3 rd=normalize(uCamZ+(uv.x*2.0-1.0)*uCamX+(uv.y*2.0-1.0)*uCamY);
  float cx=0.5/dot(uCamX,uCamX), cy=0.5/dot(uCamY,uCamY);
  float b=dot(uEye,rd), h=b*b-dot(uEye,uEye)+${(6371*1.012*6371*1.012).toFixed(1)};
  bool ground=h>0.0 && -b>0.0;
  float t=ground ? max(-b-sqrt(h),1.0) : 0.0;
  vec3 up=ground ? normalize(uEye+rd*t) : vec3(0.0);
  for(int i=0;i<${Lo};i++){ if(i>=uWvN) break; vec4 W=uWv[i], P=uWvP[i]; vec3 D; float d, k;
    if(ground){
      float c=clamp(dot(up,W.xyz),-1.0,1.0), w=P.x*3.2;
      d=(acos(c)-W.w)/w;
      if(abs(d)>3.5) continue;
      D=(up*c-W.xyz)/max(sqrt(1.0-c*c),1e-3);
      k=w*${6371}.0/t;
    }
    else {
      vec3 oc=W.xyz*${6371}.0-uEye;
      float s=dot(oc,rd);
      if(s<=0.0) continue;
      vec3 q=rd*s-oc;
      float l=length(q), w=P.x*${6371}.0*4.0;
      d=(l-2.0*${6371}.0*sin(min(W.w,3.1)*0.5))/w;
      if(abs(d)>3.5) continue;
      D=q/max(l,1.0);
      k=w/s*0.30;
    }
    // over the limb: the shell of thrown air
    float a=(d*exp(-d*d)*2.0+0.6*(d+1.6)*exp(-(d+1.6)*(d+1.6)*1.5))*min(P.y,1.2);
    off-=vec2(dot(D,uCamX)*cx,dot(D,uCamY)*cy)*a*k*0.30;
    crest+=exp(-d*d*3.0)*P.y;
    }
  return clamp(off,vec2(-0.09),vec2(0.09)); }`,Y4=`uniform vec4 uPu[${Pm}]; uniform float uPuK[${Pm}]; uniform int uPuN;
vec2 pulse(vec2 uv, float aspect, inout float crest, out float edge){
  edge=0.0;
  vec2 off=vec2(0.0);
  for(int i=0;i<${Pm};i++){
    if(i>=uPuN) break;
    vec4 P=uPu[i];
    vec2 v=(uv-P.xy)*vec2(aspect,1.0);
    float l=length(v), an=atan(v.y,v.x), d=(l-P.z)/P.w+0.08*sin(an*3.0+P.z*2.0)+0.05*sin(an*7.0-P.z*5.0);
    if(abs(d)>4.0) continue;
    float a=d*exp(-d*d)*1.9+0.55*(d+1.9)*exp(-(d+1.9)*(d+1.9)*1.3);
    off-=v/max(l,1e-3)*vec2(1.0/aspect,1.0)*a*P.w*0.34*uPuK[i]*smoothstep(0.0,1.6*P.w,l);
    crest+=uPuK[i]*(exp(-d*d*5.0)*1.3-exp(-(d+1.1)*(d+1.1)*2.0)*1.6);
    edge+=uPuK[i]*(exp(-d*d*170.0)+0.10*exp(-d*d*5.0))*(0.65+0.35*sin(an*2.0+P.z*3.0));
    }
  vec2 b=min(uv,1.0-uv); return off*vec2(smoothstep(0.0,0.2,b.x),smoothstep(0.0,0.1,b.y)); }`;function I3(){let e=[],t={uWv:{value:Array.from({length:Lo},()=>Je())},uWvP:{value:Array.from({length:Lo},()=>Je())},uWvC:{value:Array.from({length:Lo},()=>new d)},uWvN:{value:0}},a=r=>r.k*r.reach*Math.exp(-r.t/r.tau),o=[],n=r=>r.t<0?r.k:r.k*Math.pow(1-r.t/r.life,1.3);return{U:t,list:e,pulses:o,pulse(r,s,l=0){if(!(s<.05)){if(o.length>=Pm){let u=0;if(o.forEach((i,c)=>{n(i)<n(o[u])&&(u=c)}),n(o[u])>s)return;o.splice(u,1)}o.push({p:new d().copy(r),k:s,t:-l,life:1+.6*Math.min(s,1.6),w:.06+.085*Math.min(s,1.6)})}},hit(r,s,l,u=1,i=[1,.42,.1],c=1){let f=e.find(h=>h.t<1.6&&h.d.dot(r)>.995&&h.reach>=l*.5);if(f){f.k=Math.max(f.k,u);return}if(e.length>=Lo){let h=0;if(e.forEach((p,v)=>{a(p)<a(e[h])&&(h=v)}),a(e[h])>u*l)return;e.splice(h,1)}e.push({d:new d().copy(r),a0:s,reach:l,k:u,col:i,heat:c,t:0,tau:1.3+l*1.25,w:L(.008+l*.0095,.006,.034)})},converge(r,s,l){e.length>=Lo&&e.shift(),e.push({d:new d().copy(r),a0:0,reach:3.1,k:l,col:[1,.42,.1],heat:0,t:0,tau:1,T:s,w:.03})},clear(){e.length=o.length=0,t.uWvN.value=0},update(r){for(let s=o.length-1;s>=0;s--)(o[s].t+=r)>o[s].life&&o.splice(s,1);for(let s=e.length-1;s>=0;s--)e[s].t+=r,e[s].t>(e[s].T||e[s].tau*3.4)&&e.splice(s,1);e.forEach((s,l)=>{if(s.T){let f=s.t/s.T,h=.06+3.02*f,p=s.k*Math.min(1,s.t*3)*L(.34/Math.sqrt(Math.max(Math.sin(h),.03)),.34,1.5);t.uWv.value[l].set(s.d.x,s.d.y,s.d.z,h),t.uWvP.value[l].set(s.w*(.8+.6*f),p,.25*p*f*f,60*p),t.uWvC.value[l].set(...s.col);return}let u=1-Math.exp(-s.t/s.tau),i=u/(1-Math.exp(-3.4)),c=s.k*Math.min(1,s.t*5)*Math.pow(Math.max(0,1-i),.75);t.uWv.value[l].set(s.d.x,s.d.y,s.d.z,s.a0+s.reach*u),t.uWvP.value[l].set(s.w*(.75+.9*i),c,s.heat*c*Math.exp(-u*3.2)*2.2,Math.min(75,s.reach*60)*c),t.uWvC.value[l].set(...s.col)}),t.uWvN.value=e.length}}}import*as ia from"three";var Cl=512,_h=256,Om=1/40,Ec=4,Vm=6,i8=`precision highp float; uniform sampler2D uS, tWater; uniform vec4 uHit[${Ec}], uHole[${Vm}]; uniform float uPow[${Ec}]; out vec4 o;
vec4 T(ivec2 p){ p.x=(p.x+${Cl})%${Cl}; p.y=clamp(p.y,0,${_h-1}); return texelFetch(uS,p,0); }
float sea(ivec2 p){ p.x=(p.x+${Cl})%${Cl}; p.y=clamp(p.y,0,${_h-1}); return textureLod(tWater,(vec2(p)+0.5)/vec2(${Cl}.0,${_h}.0),1.0).r; }
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy);
  vec4 s=T(p), L=T(p-ivec2(1,0)), Q=T(p+ivec2(1,0)), D=T(p-ivec2(0,1)), U=T(p+ivec2(0,1));
  float w=sea(p);
  vec4 m=step(0.45,vec4(sea(p-ivec2(1,0)),sea(p+ivec2(1,0)),sea(p-ivec2(0,1)),sea(p+ivec2(0,1)))), n4=vec4(L.r,Q.r,D.r,U.r);
  float lat=((float(p.y)+0.5)/${_h}.0-0.5)*3.14159265, lon=((float(p.x)+0.5)/${Cl}.0-0.5)*6.2831853, cl=max(cos(lat),0.02);
  vec3 g=vec3(cl*cos(lon),cl*sin(lon),sin(lat));
  if(w<0.45){ // land: remember how high the water next to it stood, and let that run a little way in and drain back
    float reach=max(dot(max(n4*m,vec4(0.0)),vec4(0.5)),0.92*max(max(L.a,Q.a),max(D.a,U.a))-0.03);
    o=vec4(0.0,0.0,0.0,max(s.a-0.006*(0.3+s.a),min(reach,1.6)));
    if(o.a<0.004) o.a=0.0;
    return;
    }
  vec4 nb=mix(vec4(s.r),n4,m);                                                       // a coast throws the wave back
  float ky=0.062, kx=min(ky/(cl*cl),0.23), lap=(nb.x+nb.y-2.0*s.r)*kx+(nb.z+nb.w-2.0*s.r)*ky, v=(s.g+lap)*0.9994, h=(s.r+v)*0.9988;
  for(int i=0;i<${Ec};i++){
    if(uPow[i]<=0.0) continue;
    float d=acos(clamp(dot(g,uHit[i].xyz),-1.0,1.0))/uHit[i].w;
    h+=uPow[i]*(1.5*exp(-pow((d-1.25)/0.33,2.0))-0.8*exp(-d*d*1.6));
  }
  for(int i=0;i<${Vm};i++){
    if(uHole[i].w<=0.0) continue;
    float d=acos(clamp(dot(g,uHole[i].xyz),-1.0,1.0))/uHole[i].w;
    float k=1.0-smoothstep(0.75,1.05,d);
    h=mix(h,-0.9,k*0.5);
    v*=1.0-k*0.5;
  }
  h=clamp(h,-1.5,2.4);
  float gr=length(vec2(nb.y-nb.x,nb.w-nb.z)), foam=max(s.b*0.965-0.0012,smoothstep(0.10,0.30,gr)*smoothstep(0.08,0.35,h));
  o=vec4(h,v,foam,0.0); }`,G3="uniform sampler2D tSea; uniform float uSeaOn;",U3=new ia.Mesh(new ia.PlaneGeometry(2,2)),Z4=new ia.Scene,l8=new ia.Camera;U3.frustumCulled=!1;Z4.add(U3);function J4(e){let t=new ia.DataTexture(new Uint8Array(4),1,1);t.needsUpdate=!0;let a={tSea:{value:t},uSeaOn:{value:0}};if(e.airless)return{U:a,warm(){},hit(){},clear(){},update(){}};let o=null,n=0,r=0,s=0,l=null,u=!1,i=!1,c=[],f=Array.from({length:Ec},()=>Je()),h=new Array(Ec).fill(0),p=Array.from({length:Vm},()=>Je());return{U:a,warm(v){o||i||(s=.02,this.update(Om,v),this.clear())},get map(){return o&&o[n]},hit(v,g,y=1){let m=Math.max(.03,Math.min(.3,g/6371*1.1));g<60||(c.push({d:new d().copy(v),a:m,p:Math.min(1.7,(.7+m*5)*y)}),s=150)},clear(){s=0,c.length=0,u=!0,a.uSeaOn.value=0},update(v,g){if(i||s<=0)return;if(s-=v,!o){if(!g.extensions.has("EXT_color_buffer_float")){i=!0;return}o=[0,1].map(()=>new ia.WebGLRenderTarget(Cl,_h,{type:ia.HalfFloatType,minFilter:ia.LinearFilter,magFilter:ia.LinearFilter,wrapS:ia.RepeatWrapping,depthBuffer:!1,generateMipmaps:!1})),l=new ia.RawShaderMaterial({glslVersion:ia.GLSL3,depthTest:!1,depthWrite:!1,uniforms:{uS:{value:null},tWater:e.ground.U.tWater,uHit:{value:f},uPow:{value:h},uHole:{value:p}},vertexShader:"in vec3 position; void main(){ gl_Position=vec4(position.xy,0.0,1.0); }",fragmentShader:i8}),u=!0}let y=g.getRenderTarget(),m=g.autoClear;if(g.autoClear=!1,u){u=!1,g.setClearColor(0,0);for(let b of o)g.setRenderTarget(b),g.clear(!0,!1,!1)}let x=e.Deform.list.filter(b=>b.sea&&!b.soft&&!b.through&&b.r>60&&(b.floor||b.depth)>260).concat(e.Deform.drains()).slice(-Vm);for(p.forEach((b,S)=>{let E=x[S];E?b.set(E.x,E.y,E.z,E.a*.9):b.w=0}),x.length&&(s=Math.max(s,5)),r=Math.min(r+v,Om*3),U3.material=l;r>=Om;){r-=Om;for(let b=0;b<Ec;b++){let S=c.shift();S?(f[b].set(S.d.x,S.d.y,S.d.z,S.a),h[b]=S.p):h[b]=0}l.uniforms.uS.value=o[n].texture,g.setRenderTarget(o[1-n]),g.render(Z4,l8),n=1-n}a.tSea.value=o[n].texture,a.uSeaOn.value=1,g.setRenderTarget(y),g.autoClear=m,s<=0&&(a.uSeaOn.value=0)}}}import*as Xn from"three";var ma={value:null};{let e=new Xn.DataArrayTexture(new Uint8Array(32).fill(90),1,1,8);e.needsUpdate=!0,ma.value=e;let t=new Image;t.onload=()=>{let a=t.naturalWidth,o=t.naturalHeight/a,n=document.createElement("canvas");n.width=a,n.height=t.naturalHeight;let r=n.getContext("2d",{willReadFrequently:!0});r.drawImage(t,0,0);let s=r.getImageData(0,0,a,t.naturalHeight).data,l=new Xn.DataArrayTexture(new Uint8Array(s.buffer),a,a,o);l.format=Xn.RGBAFormat,l.wrapS=l.wrapT=Xn.RepeatWrapping,l.minFilter=Xn.LinearMipmapLinearFilter,l.magFilter=Xn.LinearFilter,l.generateMipmaps=!0,l.anisotropy=4,l.needsUpdate=!0,ma.value=l},t.src="assets/rock.webp"}var _o=`
uniform highp sampler2DArray tRock;
float gEm=0.0;                       // light given off at this pixel (brightest channel). Written as alpha = 1 + gEm: post.js turns it into light shafts
void emit(inout vec3 c, vec3 e){ c+=e; gEm+=max(e.r,max(e.g,e.b)); }
struct Rk { vec3 alb; vec3 n; float h; float sh; float hot; float spark; };
#ifndef ROCK_SHADE
#define ROCK_SHADE true // the comet does without the shade inside its stone: it moved 0.07% of the pixels and cost an eighth of its time (v99)
#endif
#define RKH(q) textureGrad(tRock,vec3(q,layer),gx,gy).a
// p, n, V, L in one space (unit n, V, L). tile = repeats per unit of p. depth = relief as a share of one repeat.
Rk rkMat(vec3 p, vec3 n, vec3 V, vec3 L, float layer, float tile, float depth){
  vec3 a=abs(n), T, B, Nx; vec2 uv;
  if(a.x>=a.y && a.x>=a.z){ Nx=vec3(sign(n.x),0.0,0.0); T=vec3(0.0,1.0,0.0); B=vec3(0.0,0.0,1.0); uv=p.yz; }
  else if(a.y>=a.z){ Nx=vec3(0.0,sign(n.y),0.0); T=vec3(0.0,0.0,1.0); B=vec3(1.0,0.0,0.0); uv=p.zx; }
  else { Nx=vec3(0.0,0.0,sign(n.z)); T=vec3(1.0,0.0,0.0); B=vec3(0.0,1.0,0.0); uv=p.xy; }
  uv*=tile; vec2 gx=dFdx(uv), gy=dFdy(uv);
  float lod=log2(max(max(length(gx),length(gy)),1e-8)*512.0), fade=1.0-smoothstep(2.0,4.0,lod), D=depth*fade, rpx=D*512.0*exp2(-lod); // rpx: the relief's depth in pixels. Marching finer than that shows nothing
  vec3 Vt=vec3(dot(V,T),dot(V,B),max(dot(V,Nx),0.0)); vec2 c=uv;
  if(D>1e-4){
    float n_=max(2.0,mix(${$?"9.0":"16.0"},4.0,Vt.z)*mix(0.3,1.0,fade));
    n_=min(n_,max(2.0,ceil(rpx*1.2/max(Vt.z,0.3))));
    float ld=1.0/n_;
    vec2 dUV=Vt.xy/max(Vt.z,0.25)*D/n_;
    float jit=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715)))), cur=ld*jit*0.9;
    c-=dUV*jit*0.9;
    float d=1.0-RKH(c);                  // each pixel starts a little further in, so the steps never line up into grooves
    if(cur>=d){ c+=dUV*jit*0.9; cur=0.0; d=1.0-RKH(c); }
    for(int i=0;i<16;i++){ if(cur>=d || float(i)>=n_) break; c-=dUV; d=1.0-RKH(c); cur+=ld; }
    vec2 A=c+dUV, Bq=c; float ca=cur-ld, cb=cur;
    for(int k=0;k<3;k++){
      if(rpx<n_*exp2(float(k))*0.5) break;
      vec2 m=(A+Bq)*0.5;
      float cm=(ca+cb)*0.5;
      if(1.0-RKH(m)>cm){
        A=m;
        ca=cm;
      } else {
        Bq=m;
        cb=cm;
      }
    }
    c=(A+Bq)*0.5; }
  vec4 t=textureGrad(tRock,vec3(c,layer),gx,gy); Rk r; r.alb=pow(t.rgb,vec3(2.2)); r.h=t.a;
  r.n=n;
  if(fade>0.004){
    float e=1.5/512.0, hx=RKH(c+vec2(e,0.0))-RKH(c-vec2(e,0.0)), hy=RKH(c+vec2(0.0,e))-RKH(c-vec2(0.0,e)), k=depth/(2.0*e)*1.4*fade;
    r.n=normalize(n-(T*hx+B*hy)*k);
  }
  r.sh=1.0; vec3 Lt=vec3(dot(L,T),dot(L,B),dot(L,Nx));
  if(D>1e-4 && Lt.z>0.0 && ROCK_SHADE){ float dh=(1.0-t.a)/5.0, hh=t.a+dh, s=0.0; vec2 duv=Lt.xy/max(Lt.z,0.25)*D*dh, q=c+duv;
    for(int i=0;i<5;i++){ float df=RKH(q)-hh; if(df>0.0) s=max(s,df*7.0*(1.0-float(i)/5.0)); q+=duv; hh+=dh; } r.sh=1.0-clamp(s,0.0,1.0); }
  r.hot=smoothstep(0.22,0.6,t.r-t.b*1.3)*step(layer,1.5);                         // the bright orange parts of the lava materials are molten
  vec2 cell=floor(c*170.0); r.spark=fract(sin(dot(cell,vec2(127.1,311.7))+layer*7.0)*43758.5453);
  return r; }
// light it. heat 0..1: how molten the cracks still are. Returns HDR colour.
vec3 rockLit(Rk r, vec3 V, vec3 L, float layer, float heat, float amb){
  float metal=step(1.5,layer)*step(layer,3.5), gloss=layer<0.5?0.3:layer<1.5?0.85:layer<2.5?0.72:layer<3.5?0.8:layer<4.5?0.93:layer<5.5?0.18:layer<6.5?0.3:0.45;
  vec3 alb=mix(r.alb,vec3(0.10,0.055,0.018)*(0.6+0.8*r.h),r.hot*(1.0-heat));       // cracks that have gone cold: dull bronze, not orange paint
  float ndl=max(dot(r.n,L),0.0)*r.sh, pw=mix(8.0,260.0,gloss*gloss); vec3 H=normalize(L+V);
  float spec=pow(max(dot(r.n,H),0.0),pw)*(pw+8.0)/26.0*gloss*ndl;
  // glints: one grain in a dozen is a tiny mirror, and it flashes when it lines up with the sun
  vec3 tilt=vec3(fract(r.spark*17.3),fract(r.spark*71.9),fract(r.spark*33.7))-0.5;
  float glint=step(0.92-0.05*metal,r.spark)*pow(max(dot(normalize(r.n+tilt*0.55),H),0.0),420.0)*(18.0+60.0*gloss)*r.sh*step(0.0,dot(r.n,L))*(1.0-r.hot);
  vec3 F0=mix(vec3(0.045),r.alb,metal), refl=F0*(0.10+0.22*max(dot(reflect(-V,r.n),L)*0.5+0.5,0.0))*metal;   // metal is never plain black in shade
  vec3 col=alb*(1.0-0.8*metal)*(ndl*2.0+amb)+F0*(spec*2.0+glint)*(0.35+0.65*max(metal,gloss))+refl*(0.3+0.7*r.sh);
  emit(col,mix(vec3(1.5,0.3,0.03),vec3(5.0,2.6,0.6),r.hot*r.hot*heat)*r.hot*heat*(0.35+0.9*heat));                 // molten: bright enough to bloom
  return col; }
`,u8=_o.indexOf("#define RKH"),c8=_o.indexOf("// light it. heat"),eE=Qn(_o.slice(u8,c8).replaceAll("RKH","GKH").replaceAll("tRock","tGround").replaceAll("rkMat(","gndMat("),"step(layer,1.5)","0.0");var F0={col:new d(1,1,1)},B3=()=>({uLit:{value:F0.col},uOcc:{value:Je()},uRed:{value:new d(.01,.011,.014)}}),Nm=.0047,Mc=`uniform vec3 uLit, uRed; uniform vec4 uOcc;
// p: a point, seen from the world's middle, in its own units. s: towards the sun
vec3 sunAt(vec3 p, vec3 s){
  if(uOcc.w<=0.0) return uLit;
  vec3 v=uOcc.xyz-p;
  float l=length(v);
  v/=l;
  if(dot(v,s)<0.995) return uLit;
  float a=uOcc.w/l, d=length(v-s);
  return uLit*mix(uRed,vec3(1.0),smoothstep(a-${Nm},a+${Nm},d));
}
`,Ph=new d;function qm(e,t,a){let o=e.light.uOcc.value;if(o.w<=0)return 1;Ph.set(o.x,o.y,o.z).sub(t);let n=Ph.length();if(Ph.divideScalar(n),Ph.dot(a)<.99)return 1;let r=o.w/n,s=Ph.sub(a).length(),l=Math.max(0,Math.min(1,(s-r+Nm)/(2*Nm)));return l*l*(3-2*l)}var Im=[[4,.04],[13,.0245],[32,.0075]],f8=(e,t,a)=>{let o=Math.imul(e,374761393)+Math.imul(t,668265263)+Math.imul(a,1274126177)|0;return o=Math.imul(o^o>>>13,1274126177),(o^o>>>16)>>>0},qa=[0,0,0];function tE(e,t,a){qa[0]=qa[1]=qa[2]=0;for(let o=0;o<Im.length;o++){let n=Im[o][0],r=Im[o][1],s=e*n+64+o*7,l=t*n+64,u=a*n+64,i=Math.floor(s),c=Math.floor(l),f=Math.floor(u),h=s-i,p=l-c,v=u-f;for(let g=0;g<8;g++){let y=g&1,m=g>>1&1,x=g>>2,b=(y?h:1-h)*(m?p:1-p)*(x?v:1-v),S=f8(i+y,c+m,f+x);qa[0]+=r*b*((S&1023)/511.5-1),qa[1]+=r*b*((S>>>10&1023)/511.5-1),qa[2]+=r*b*((S>>>20&1023)/511.5-1)}}return qa}function Oh(e,t,a,o,n){tE(e*o,t*o,a*o);let r=qa[0]*e+qa[1]*t+qa[2]*a,s=e+qa[0]-e*r,l=t+qa[1]-t*r,u=a+qa[2]-a*r,i=Math.hypot(s,l,u);return n[0]=s/i,n[1]=l/i,n[2]=u/i,n}function Gm(e,t,a,o,n){let r=e,s=t,l=a;for(let u=0;u<9;u++){tE(r*o,s*o,l*o);let i=qa[0]*r+qa[1]*s+qa[2]*l,c=qa[0]-r*i,f=qa[1]-s*i,h=qa[2]-l*i,p=Math.hypot(r+c,s+f,l+h),v=e*p-c,g=t*p-f,y=a*p-h,m=Math.hypot(v,g,y);r=v/m,s=g/m,l=y/m}return n[0]=r,n[1]=s,n[2]=l,n}var aE=`
uint jh(ivec3 i){ uint h=uint(i.x)*374761393u+uint(i.y)*668265263u+uint(i.z)*1274126177u; h=(h^(h>>13))*1274126177u; return h^(h>>16); }
vec3 jv(ivec3 i){ uint h=jh(i); return vec3(h&1023u,(h>>10)&1023u,(h>>20)&1023u)/511.5-1.0; }
vec3 jn(vec3 p){
  ivec3 i=ivec3(floor(p));
  vec3 f=fract(p);
  const ivec2 o=ivec2(0,1);
  return mix(mix(mix(jv(i),jv(i+o.yxx),f.x),mix(jv(i+o.xyx),jv(i+o.yyx),f.x),f.y),mix(mix(jv(i+o.xxy),jv(i+o.yxy),f.x),mix(jv(i+o.xyy),jv(i+o.yyy),f.x),f.y),f.z);
}
// a point of the ground (unit direction) in the space where the break lines are straight: see jag.js
vec3 jagPlan(vec3 g){
  vec3 k=${Im.map(([e,t],a)=>`${t.toFixed(4)}*jn(g*${e}.0+vec3(${64+a*7}.0,64.0,64.0))`).join("+")};
  return normalize(g+k-g*dot(k,g));
}
`;import*as kr from"three";var Jo=96,h8=()=>{let e=new Uint32Array(Jo*Jo*Jo),t=2654435769;for(let a=0;a<e.length;a++)t^=t<<13,t^=t>>>17,t^=t<<5,e[a]=t;return new Uint8Array(e.buffer)},gn=new kr.Data3DTexture(h8(),Jo,Jo,Jo);gn.format=kr.RGBAFormat;gn.type=kr.UnsignedByteType;gn.wrapS=gn.wrapT=gn.wrapR=kr.RepeatWrapping;gn.minFilter=gn.magFilter=kr.LinearFilter;gn.generateMipmaps=!1;gn.unpackAlignment=4;gn.needsUpdate=!0;var yn={value:gn},nE=`uniform mediump sampler3D tNz;
vec4 vno4(vec3 p){ vec3 i=floor(p), f=p-i; return textureLod(tNz,(i+f*f*(3.0-2.0*f)+0.5)/${Jo}.0,0.0); }
float vno(vec3 p){ vec3 i=floor(p), f=p-i; return textureLod(tNz,(i+f*f*(3.0-2.0*f)+0.5)/${Jo}.0,0.0).r; }
vec3 rnd3(vec3 i){ ivec3 q=ivec3(i-${Jo}.0*floor(i/${Jo}.0)); return texelFetch(tNz,q,0).gba; }
`,rE=`
vec4 nzH(vec3 i){
  vec3 p=fract(i*vec3(0.1031,0.1030,0.0973)), q=fract((i+1.0)*vec3(0.1031,0.1030,0.0973));
  vec4 x=vec4(p.x,q.x,p.x,q.x), y=vec4(p.y,p.y,q.y,q.y), z=vec4(p.z);
  vec4 d=x*(y+33.33)+y*(z+33.33)+z*(x+33.33);
  x+=d;
  y+=d;
  z+=d;
  return fract((x+y)*z);
}
float vno(vec3 p){
  vec3 i=floor(p), f=p-i;
  f=f*f*(3.0-2.0*f);
  vec4 m=mix(nzH(i),nzH(i+vec3(0.0,0.0,1.0)),f.z);
  vec2 q=mix(m.xy,m.zw,f.y);
  return mix(q.x,q.y,f.x);
}
vec4 vno4(vec3 p){ return vec4(vno(p),vno(p+7.0),vno(p+13.0),0.5); }
vec3 rnd3(vec3 p){
  return fract(sin(vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6))))*43758.5453);
}
`;function p8(){let e=document.createElement("canvas");e.width=e.height=256;let t=e.getContext("webgl2",{antialias:!1,depth:!1,powerPreference:"high-performance"});if(!t)return null;let a=t.createTexture();t.bindTexture(t.TEXTURE_3D,a),t.texImage3D(t.TEXTURE_3D,0,t.RGBA8,Jo,Jo,Jo,0,t.RGBA,t.UNSIGNED_BYTE,gn.image.data),t.texParameteri(t.TEXTURE_3D,t.TEXTURE_MIN_FILTER,t.LINEAR),t.texParameteri(t.TEXTURE_3D,t.TEXTURE_MAG_FILTER,t.LINEAR);let o=f=>{let h=t.createProgram();for(let[p,v]of[[t.VERTEX_SHADER,`#version 300 es
in vec2 a; void main(){ gl_Position=vec4(a,0.0,1.0); }`],[t.FRAGMENT_SHADER,`#version 300 es
precision highp float; precision highp sampler3D; uniform float s; out vec4 o; ${f}
void main(){
  vec3 p=vec3(gl_FragCoord.xy*0.02+s,s*3.1);
  float a=0.0;
  for(int i=0;i<8;i++){
    a+=vno(p)+vno(p*2.6+a)+vno(p*8.5+a)+dot(vno4(p*31.0).xyz,vec3(0.3));
    p=p.yzx*1.31+0.7;
  }
  o=vec4(fract(a));
}`]]){let g=t.createShader(p);t.shaderSource(g,v),t.compileShader(g),t.attachShader(h,g)}return t.linkProgram(h),t.getProgramParameter(h,t.LINK_STATUS)?h:null},n=[o(nE),o(rE)];if(!n[0]||!n[1])return null;t.bindBuffer(t.ARRAY_BUFFER,t.createBuffer()),t.bufferData(t.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),t.STATIC_DRAW),t.enableVertexAttribArray(0),t.vertexAttribPointer(0,2,t.FLOAT,!1,0,0);let r=new Uint8Array(4),s=(f,h,p)=>{t.useProgram(f),t.viewport(0,0,h,h);let v=performance.now();for(let g=0;g<p;g++)t.uniform1f(t.getUniformLocation(f,"s"),g*.37),t.drawArrays(t.TRIANGLES,0,3);return t.readPixels(0,0,1,1,t.RGBA,t.UNSIGNED_BYTE,r),performance.now()-v};n.forEach(f=>s(f,16,1));let l=32,u=1;for(;s(n[1],l,u)<8&&u<64;)l<256?l*=2:u*=2;let i=[1e9,1e9];for(let f=0;f<3;f++)n.forEach((h,p)=>{i[p]=Math.min(i[p],s(h,l,u))});let c=t.getExtension("WEBGL_lose_context");return c&&c.loseContext(),i}var Vh=ci("noise"),ps=null;if(Vh!=="texture"&&Vh!=="math")try{ps=p8()}catch{ps=null}var W3={way:Vh==="texture"||Vh==="math"?Vh:ps&&ps[0]<ps[1]*.95?"texture":"math",texture:ps&&ps[0],math:ps&&ps[1]},Ar=W3.way==="texture"?nE:rE;import*as w0 from"three";var iE=`float cutJ(vec3 p){ return (sin(p.x*37.0+sin(p.y*23.0)*2.0)+sin(p.y*41.0+sin(p.z*29.0)*2.0)+sin(p.z*31.0+p.x*17.0))*0.0011+sin(p.x*131.0+p.y*97.0+p.z*113.0)*0.0007; }
`,lE=()=>({uCut:{value:new w0.Vector4(0,0,1,0)},uCutS:{value:0},uCutA:{value:new w0.Vector4(1,0,0,-9)},uCutG:{value:0}}),uE=`uniform vec4 uCut, uCutA; uniform float uCutS, uCutG;
`+iE+`bool cutOff(vec3 p){ if(uCutS==0.0) return false; return (dot(p,uCut.xyz)-uCut.w+cutJ(p))*uCutS<0.0; }
vec3 cutGlow(vec3 p){ if(uCutG<=0.0 || dot(p,uCutA.xyz)>uCutA.w) return vec3(0.0); float x=abs(dot(p,uCut.xyz)-uCut.w+cutJ(p)), tip=exp(-pow((uCutA.w-dot(p,uCutA.xyz))*9.0,2.0)); return (vec3(1.0,0.86,0.62)*exp(-x*x*90000.0)*3.4+vec3(1.0,0.36,0.07)*exp(-x*75.0)*(0.9+1.6*tip))*uCutG; }
`,sE={earth:[.19,.546,.895,.994],moon:[.14,.21,.62,.975],mars:[0,.53,.86,.985],mercury:[.41,.83,.92,.985],venus:[0,.53,.88,.994],ceres:[0,0,.72,.91,1],comet:[0,0,.5,.9,1],exo:[.21,.52,.88,.993]},m8=[.07,.19,.8,.985],d8=ve+iE+`
uniform vec3 uN, uSunL, uEyeL;
uniform float uSide;
varying vec3 vQ, vV;
void main(){
  vec3 q=position/${6371}.0;
  float j=cutJ(q);
  vec3 p=position-uN*j*${6371}.0;
  vQ=p/${6371}.0;
  vV=uEyeL-p;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0);`+le+"}",v8=xe+_o+Ar+`uniform vec3 uN, uSunL, uTint; uniform vec4 uIn; uniform float uSide, uT, uHot, uGas, uIce; varying vec3 vQ, vV;
vec3 fire(float h){
  vec3 c=mix(vec3(0.05,0.004,0.0),vec3(0.62,0.08,0.008),smoothstep(0.0,0.30,h));
  c=mix(c,vec3(1.15,0.34,0.035),smoothstep(0.24,0.58,h));
  c=mix(c,vec3(1.45,0.80,0.20),smoothstep(0.54,0.88,h));
  return mix(c,vec3(1.6,1.30,0.80),smoothstep(0.86,1.3,h));
}
void main(){ `+de+`
 vec3 n=uN*(-uSide), V=normalize(vV), L=normalize(uSunL);
 float r=length(vQ);
 float w1=vno(vQ*4.0+2.0), w2=vno(vQ*13.0+5.0), w3=vno(vQ*37.0), rr=r+(w1-0.5)*0.022+(w2-0.5)*0.012+(w3-0.5)*0.005;
 vec3 c=vec3(0.0), e=vec3(0.0);
 float lit=max(dot(n,L),0.0);
  vec3 a1=normalize(cross(uN,abs(uN.z)<0.9 ? vec3(0.0,0.0,1.0) : vec3(1.0,0.0,0.0))), a2=cross(uN,a1);
  vec2 uv=vec2(dot(vQ,a1),dot(vQ,a2));
  float an=atan(uv.y,uv.x);
  if(uGas>0.5){ // a giant: cloud, then liquid hydrogen, then hydrogen squeezed until it is a metal, then a small hot core
    float band=vno(vec3(rr*30.0,an*1.2,3.0))*0.6+vno(vec3(rr*80.0,an*2.5,9.0))*0.4, sw=vno(vec3(uv*7.0+w1*2.0,uT*0.06)); 
    vec3 top=uTint*(0.45+0.75*band), sea=mix(vec3(0.17,0.12,0.10),uTint*vec3(0.75,0.55,0.42),0.35+0.5*sw), met=mix(vec3(0.05,0.075,0.12),vec3(0.36,0.46,0.60),pow(sw,2.0)*1.3+0.25*w2);
    float k1=smoothstep(uIn.w-0.035,uIn.w,rr), k2=smoothstep(uIn.z-0.05,uIn.z+0.03,rr);
    c=mix(met,sea,k2);
    c=mix(c,top,k1);
    c*=lit*1.7+0.10;
    c+=met*pow(max(dot(reflect(-V,n),L),0.0),14.0)*1.6*(1.0-k2);
    float h=1.0-smoothstep(uIn.y-0.02,uIn.z,rr);
    e=fire(0.20+0.55*pow(h,2.2)+0.18*(sw-0.5)*h)*pow(h,1.3)*0.95;
    if(rr<uIn.y) e=fire(0.78+0.35*w2-0.25*rr/uIn.y);
    }
  else {
    float heat=clamp((uIn.w-rr)/max(uIn.w-uIn.y,0.05),0.0,1.0)*(1.0-uIce), layer=rr>uIn.w ? 6.0 : rr>uIn.z ? 5.0 : 0.0; float line=0.0;
    if(rr>uIn.y || uIn.y<=0.0){
      Rk k=rkMat(vQ*vec3(1.0),n,V,L,layer,layer<0.5 ? 2.3 : 4.6,0.10);
      Rk k2=rkMat(vQ+3.3,n,V,L,layer<0.5 ? 0.0 : 5.0,layer<0.5 ? 6.1 : 15.0,0.085);
      k.alb=mix(k.alb,k2.alb,0.45);
      k.h=mix(k.h,k2.h,0.45);
      k.n=normalize(k.n+k2.n);
      vec3 tone=rr>uIn.w ? vec3(0.62,0.50,0.40) : rr>uIn.z ? vec3(0.46,0.30,0.19) : vec3(0.36,0.17,0.10);
      tone=mix(tone,mix(vec3(0.34,0.32,0.31),vec3(0.62,0.70,0.80),smoothstep(uIn.z-0.02,uIn.z+0.02,rr)),uIce);
      k.alb=mix(vec3(dot(k.alb,vec3(0.33))),k.alb,0.35)*0.7+0.03;
      k.alb*=tone*3.0*(0.6+0.8*w1);
      k.hot*=smoothstep(0.12,0.5,heat);
      if(uIce>0.5) k.hot=0.0;
      c=rockLit(k,V,L,layer,clamp(heat*1.05+uHot*0.5,0.0,1.0)*(1.0-uIce),0.07);
      float vein=1.0-abs(vno(vec3(uv*3.2+w1,2.0))*2.0-1.0);
      vein=pow(vein,12.0)*smoothstep(0.25,0.8,heat);
      e=fire(0.12+0.52*pow(heat,2.4)+0.30*(1.0-k.h)*heat+vein*0.55)*(0.10+0.72*pow(heat,2.0)+vein*0.8)*(1.0-uIce);
      line=exp(-pow((rr-uIn.z)/0.006,2.0))*0.5+exp(-pow((rr-uIn.w)/0.004,2.0))*0.6;
      c*=1.0-line;
      e+=fire(0.8)*exp(-max(rr-uIn.y,0.0)*34.0)*step(0.01,uIn.y)*0.9;
      }
    else {
      float q=rr/uIn.y, f1=vno(vec3(uv*5.0/uIn.y*0.55+w1*1.6,uT*0.10)), f2=vno(vec3(uv*13.0+f1*2.4,uT*0.17+4.0)), f3=vno(vec3(uv*34.0+f2*2.0,uT*0.25));
      float st=1.0-abs(f2*2.0-1.0);
      float h=0.50+0.42*f1+0.26*pow(st,3.0)-0.16*f3+0.14*(1.0-q); // the melt, turning over in slow cells
      if(rr<uIn.x){
        float g=w3*0.5+w2*0.5;
        e=vec3(1.50,1.20,0.82)*(0.72+0.36*g);
        e*=1.0-0.35*exp(-pow((rr-uIn.x)/0.006,2.0));
      } else e=fire(h)*0.98+fire(1.0)*exp(-pow((rr-uIn.x)/0.02,2.0))*0.25*step(0.01,uIn.x);
      }
  }
  e+=(vec3(1.0,0.42,0.10)*0.9+vec3(0.5))*uHot*uHot*0.55; float pk=max(e.r,e.g); e*=1.0/(1.0+pk*0.22); gl_FragColor=vec4(c+e,1.0+pk*0.30); }`,x8=xe+Ar+"uniform float uT, uPull, uK; varying vec2 vU; varying vec3 vN, vV; void main(){ "+de+`
 float a=vU.x, y=vU.y*2.0-1.0;
 vec3 q=vec3(cos(a)*3.0,sin(a)*3.0,y*0.5+uT*0.12);
 float n=vno(q*1.4+vec3(0.0,0.0,uPull*0.6))*0.6+vno(q*4.1)*0.4, th=uPull*1.05*(1.0-0.55*y*y);
 if(n<th) discard;
 float rim=1.0-smoothstep(0.0,0.14,n-th), f=abs(dot(normalize(vN),normalize(vV)));
 vec3 c=mix(vec3(1.35,0.62,0.12),vec3(1.0,0.22,0.025),rim*0.8+0.3*vno(q*9.0));
 c*=(0.55+0.55*f)*(0.7+0.6*vno(q*6.0+uT*0.3))*uK;
 gl_FragColor=vec4(c,1.0+c.r*0.35);
 }`,Um=1.15,g8=10.5,K3=$?144:224,Fl=14,wn=40,Dl=12;function cE(e){let{B:t,group:a,items:o,eye:n,state:r,orbit:s,Earth:l,Deform:u,Fire:i,Billow:c,Embers:f,Ship:h}=e,p=l.U,v=t.gas?m8:sE[t.name]||sE.earth,g=null,y=new d,m=new d,x=new d,b=new w0.Quaternion,S=new w0.Quaternion,E=_=>new w0.ShaderMaterial({side:w0.DoubleSide,uniforms:{tRock:ma,tNz:yn,uN:{value:new d},uSunL:{value:new d},uEyeL:{value:new d},uTint:{value:new d(.8,.7,.6)},uIn:{value:new w0.Vector4(...v)},uSide:{value:_},uT:{value:0},uHot:{value:1},uGas:{value:t.gas?1:0},uIce:{value:v[4]||0}},vertexShader:d8,fragmentShader:v8}),w=null,k=null,O={jupiter:[.86,.7,.52],saturn:[.9,.78,.55],uranus:[.55,.82,.86],neptune:[.3,.45,.86]};function V(){w=[1,-1].map(X=>{let J=new w0.Mesh(new w0.BufferGeometry,E(X));return J.frustumCulled=!1,J});let _=new w0.BufferGeometry;_.setAttribute("position",new w0.BufferAttribute(new Float32Array((wn+1)*(Dl+1)*3),3).setUsage(w0.DynamicDrawUsage)),_.setAttribute("normal",new w0.BufferAttribute(new Float32Array((wn+1)*(Dl+1)*3),3).setUsage(w0.DynamicDrawUsage));let P=[],te=[];for(let X=0;X<=Dl;X++)for(let J=0;J<=wn;J++)P.push(J/wn*Math.PI*2,X/Dl);for(let X=0;X<Dl;X++)for(let J=0;J<wn;J++){let ae=X*(wn+1)+J;te.push(ae,ae+1,ae+wn+1,ae+wn+1,ae+1,ae+wn+2)}_.setAttribute("uv",new w0.Float32BufferAttribute(P,2)),_.setIndex(te),k=new w0.Mesh(_,new w0.ShaderMaterial({side:w0.DoubleSide,uniforms:{tNz:yn,uT:{value:0},uPull:{value:0},uK:{value:1}},vertexShader:ve+`
varying vec2 vU;
varying vec3 vN, vV;
void main(){
  vU=uv;
  vN=normalMatrix*normal;
  vec4 mv=modelViewMatrix*vec4(position,1.0);
  vV=-mv.xyz;
  gl_Position=projectionMatrix*mv;`+le+"}",fragmentShader:x8})),k.frustumCulled=!1}function M(_){let P=[],te=[],X=Math.sqrt(1-_.d*_.d);for(let J=0;J<=K3;J++){let ae=J/K3*Math.PI*2,re=y.copy(_.e1).multiplyScalar(Math.cos(ae)).addScaledVector(_.e2,Math.sin(ae)),oe=X;for(let pe=0;pe<5;pe++){m.copy(_.n).multiplyScalar(_.d).addScaledVector(re,oe).normalize();let ye=1+l.groundAt(m)/6371;oe=Math.sqrt(Math.max(.0025,ye*ye-_.d*_.d))}for(let pe=0;pe<=Fl;pe++){let ye=Math.pow(pe/Fl,.8);m.copy(_.n).multiplyScalar(_.d).addScaledVector(re,oe*ye).multiplyScalar(6371),P.push(m.x,m.y,m.z)}}for(let J=0;J<K3;J++)for(let ae=0;ae<Fl;ae++){let re=J*(Fl+1)+ae;te.push(re,re+1,re+Fl+1,re+Fl+1,re+1,re+Fl+2)}return[P,te]}let T=(_,P,te)=>te.copy(_.n).multiplyScalar(_.d).addScaledVector(_.e1,Math.cos(P)*_.rho).addScaledVector(_.e2,Math.sin(P)*_.rho).normalize();function A(_,P,te){if(g||r.phase!=="alive")return!1;let X=t.inw(P,new d),J=t.inw(te,new d),ae=new d().crossVectors(X,J);if(ae.lengthSq()<1e-6)return!1;ae.normalize();let re=ae.dot(_)/6371;if(Math.abs(re)>.86)return!1;let oe=_.clone().normalize(),pe=oe.clone().addScaledVector(ae,-oe.dot(ae)).normalize(),ye=new d().crossVectors(ae,pe),ke=(2-3*re+re*re*re)/4;g={n:ae,d:re,e1:pe,e2:ye,rho:Math.sqrt(1-re*re),t:0,dir:Math.sign(J.clone().sub(X).dot(ye))||1,w:[2*(1-ke),2*ke],half:[0,1].map(()=>({q:new w0.Quaternion,o:new d})),ship:0,open:!1,spit:0,k:0,turned:0,u:0},t.cut=ne,r.phase="cut",w||V(),p.uCut.value.set(ae.x,ae.y,ae.z,re);{let Ne=ye.clone().multiplyScalar(g.dir);p.uCutA.value.set(Ne.x,Ne.y,Ne.z,-2)}p.uCutG.value=1;let[$e,Ce]=M(g);for(let Ne of w){Ne.geometry.dispose(),Ne.geometry=new w0.BufferGeometry,Ne.geometry.setAttribute("position",new w0.Float32BufferAttribute($e,3)),Ne.geometry.setIndex(Ce);let Dt=Ne.material.uniforms;Dt.uN.value.copy(ae),t.gas&&Dt.uTint.value.set(...O[t.name]||t.tint||[.8,.7,.6]),Ne.visible=!1,a.add(Ne)}k.visible=!1,a.add(k);let kt=e.makeRay("powerful");return a.add(kt),g.beam=kt,h.at===t&&h.alt/t.s<6371*.35&&(t.toLocal(h.pos,y).divideScalar(6371),g.ship=y.dot(ae)-re>=0?1:2),ne.sound&&ne.sound("cut"),!0}function C(_){let P=_.x,te=P<.42?Math.sin(P/.42*Math.PI/2):1-Math.pow((P-.42)/.58,2.6),X=_.k=Math.max(0,te),J=-.62;_.half.forEach((ae,re)=>{let oe=re?-1:1,pe=Math.min(1.5,_.w[re]);ae.q.setFromAxisAngle(_.e2,oe*J*X*pe),ae.o.copy(_.n).multiplyScalar(oe*X*pe*6371*.68).addScaledVector(_.e1,-_.d*0)})}let N=_=>{let P=b.copy(e.camQ()).invert(),te=Y.copy(_.n).applyQuaternion(P),X=Math.tan(29*Math.PI/180),J=Math.min(1.6,innerWidth/innerHeight);return 6371*L(Math.max((Math.abs(te.x)*.82+.94)/(X*J),(Math.abs(te.y)*.82+.94)/(X*.72)),4.2,7.6)},G=(_,P,te)=>te.copy(P).applyQuaternion(_.q).add(_.o);function B(_){let P=g;if(!P)return!1;P.t+=_;let te=P.t,X=P.half.map(ae=>({q:ae.q.clone(),o:ae.o.clone()}));if(r.mode==="strike"&&te<5&&e.watched()){let ae=1-Math.exp(-_*1.1);s.dist+=(Math.max(s.dist,P.far||(P.far=N(P)))-s.dist)*ae;let re=y.copy(P.e1).applyAxisAngle(P.e2,.3),oe=m.copy(t.eye).normalize();re.dot(oe)<.998&&(oe.lerp(re,ae*.9).normalize(),s.yaw+=Math.atan2(Math.sin(Math.atan2(oe.y,oe.x)-s.yaw),Math.cos(Math.atan2(oe.y,oe.x)-s.yaw)),s.pitch=Math.asin(L(oe.z,-.98,.98)))}if(te<Um){let ae=-1.05+2.15*te/Um;p.uCutA.value.w=ae;let re=Math.asin(L(ae,-1,1))*P.dir,oe=T(P,re,x),pe=oe.clone().multiplyScalar(6371+l.groundAt(oe)),ye=y.set(0,-1,0).applyQuaternion(e.camQ()),ke=n.clone().addScaledVector(ye,s.dist*.22);for(e.layRay(P.beam,ke,pe,Math.abs(ae)<1.02?62:0,1.2,n,r.t),P.beam.visible&&(e.Energy.flare(0,pe,620,[1,.3,.03],1,0,.13),e.Energy.spark(pe,oe,5,1500,{size:20,life:1.7,wide:.7})),P.spit+=_*60;P.spit>1;)P.spit--,f.add(y.copy(pe).addScaledVector(oe,40),m.copy(oe).multiplyScalar(D(300,1100)).addScaledVector(Y.randomDirection(),420),D(40,110),D(1,2.6)),Math.random()<.35&&c.add(pe,m.copy(oe).multiplyScalar(D(200,700)),70,D(180,330),D(.8,1.6),1.1,1.2);r.shake=Math.max(r.shake,.22),P.x=0;return}if(!P.open){P.open=!0,P.beam.visible=!1,p.uCutA.value.w=3;for(let re of w)re.visible=!0;r.shake=Math.max(r.shake,.9),ne.sound&&ne.sound("open"),e.shock(T(P,0,new d),6371*2.6,1),e.pulse(T(P,0,x),.8);for(let re=0;re<($?34:60);re++){let oe=T(P,D(0,6.283),x);c.add(y.copy(oe).multiplyScalar(6371*D(.86,1)),m.copy(oe).multiplyScalar(D(500,1500)).addScaledVector(Y.randomDirection(),300),120,D(300,620),D(1,2.2),D(.8,1.2),1.3)}let ae=e.rubble();for(let re=0;re<($?40:80);re++){let oe=T(P,D(0,6.283),x);ae.spawn(y.copy(oe).multiplyScalar(6371*1.03),m.copy(oe).multiplyScalar(D(150,520)).addScaledVector(Y.randomDirection(),180),D(40,170),.9,D(7,14))}}P.x=L((te-Um)/g8,0,1),C(P);let J=Math.exp(-(te-Um)*1.5);if(p.uCutG.value=.25+.75*J,r.atmoK=1-q(0,.13,P.x),P.ship&&h.at===t){let ae=P.ship-1,re=P.half[ae],oe=X[ae],pe=b.copy(t.Q).multiply(re.q).multiply(S.copy(oe.q).invert()).multiply(S.copy(t.Qi)),ye=t.outw(oe.o,new d).multiplyScalar(t.s).add(t.C),ke=t.outw(y.copy(re.o).sub(oe.o),new d).multiplyScalar(t.s);h.carried(t,ye,ke,pe.clone())}w.forEach((ae,re)=>{let oe=P.half[re],pe=ae.material.uniforms,ye=b.copy(oe.q).invert();ae.quaternion.copy(oe.q),ae.position.copy(oe.o).sub(n),pe.uEyeL.value.copy(n).sub(oe.o).applyQuaternion(ye),pe.uSunL.value.copy(t.sun).applyQuaternion(ye),pe.uT.value=r.t%900,pe.uHot.value=J});{let ae=Math.sqrt(Math.max(0,v[1]**2-P.d*P.d)),re=q(.06,.62,P.k)*.95+(P.x>.42?.4:0)*q(.42,.55,P.x);if(k.visible=ae>.06&&P.k>.004&&re<1&&!t.gas,k.visible){let oe=k.geometry,pe=oe.attributes.position;for(let ke=0;ke<=Dl;ke++){let $e=ke/Dl,Ce=$e*2-1,kt=1-.8*Math.min(1,P.k*1.7)*(1-Ce*Ce);for(let Ne=0;Ne<=wn;Ne++){let Dt=Ne/wn*Math.PI*2,Ot=ae*kt*(.93+.07*Math.sin(Dt*5+2))*6371;x.copy(P.n).multiplyScalar(P.d*6371).addScaledVector(P.e1,Math.cos(Dt)*Ot).addScaledVector(P.e2,Math.sin(Dt)*Ot),G(P.half[1],x,y),G(P.half[0],x,m),y.lerp(m,$e).sub(n),pe.setXYZ(ke*(wn+1)+Ne,y.x,y.y,y.z)}}pe.needsUpdate=!0,oe.computeVertexNormals();let ye=k.material.uniforms;ye.uT.value=r.t%900,ye.uPull.value=re,ye.uK.value=1}}if(!t.gas&&v[1]>.1)for(P.spit+=_*($?26:46)*(P.x<.75?1:2);P.spit>1;){P.spit--;let ae=Math.sqrt(Math.max(.01,v[1]**2-P.d*P.d))*Math.sqrt(Math.random())*6371,re=D(0,6.283),oe=Math.random()<.5?0:1,pe=oe?1:-1;x.copy(P.n).multiplyScalar(P.d*6371).addScaledVector(P.e1,Math.cos(re)*ae).addScaledVector(P.e2,Math.sin(re)*ae),G(P.half[oe],x,y),m.copy(P.n).multiplyScalar(pe*D(120,520)).addScaledVector(Y.randomDirection(),150),Math.random()<.24?c.add(y,m,90,D(190,420),D(1,2.1),D(.75,1.05),.9):f.add(y,m,D(40,130),D(1.2,3.2))}if(r.shake=Math.max(r.shake,.1+.35*q(.7,1,P.x)),P.x>=1)return ie(P),!1}let Y=new d;function ie(_){g=null,t.cut=null;for(let oe of w)oe.visible=!1;k.visible=!1,a.remove(...w,k,_.beam),_.beam.material.dispose(),p.uCutS.value=0,r.phase="alive",r.shake=1.7,ne.sound&&ne.sound("slam");let P=T(_,0,new d);e.shock(P,6371*3,1.4),e.pulse(P,1.15);let te=t.gas?24:$?64:84,X=0,J=1,ae=D(0,6);o.push({update(oe){J=Math.max(0,J-oe/9),p.uCutG.value=J*J,r.atmoK=r.phase==="gone"?r.atmoK:Math.min(1,r.atmoK+oe*.16);for(let pe=0;pe<6&&X<te&&r.phase!=="gone";pe++,X++){let ye=T(_,ae+X*37%te/te*Math.PI*2+D(-.03,.03),new d),ke=l.isSea(ye),$e=D(150,235);t.gas?X%4===0&&t.Gas.hit(ye,620,520):(u.mold(ye,$e,D(170,330),r.t).sea=!1,l.invalidate(ye,$e*2.6/6371)),l.scarAt(ye,$e*1.5,1,.8,.75),X%4===0&&i.bleed(ye,.05,D(.16,.36),r.t,{fuel:3,sea:!0,tau:9}),X%16===0&&(e.Weather.hit(ye,500),t.gas||(t.Lava.hit(ye,260,1),ke&&t.Sea.hit(ye,420)))}return J>0&&r.phase!=="gone"||X<te?void 0:!1}});for(let oe=0;oe<($?70:130);oe++){let pe=T(_,D(0,6.283),x),ye=Math.random()<.5?1:-1;c.add(y.copy(pe).multiplyScalar(6371*1.005),m.copy(pe).multiplyScalar(D(400,1500)).addScaledVector(_.n,ye*D(50,420)).addScaledVector(Y.randomDirection(),180),D(90,180),D(320,700),D(1.4,3.4),D(.75,1.15),D(0,1.3),1.4,D(0,.3))}let re=e.rubble();for(let oe=0;oe<($?90:170);oe++){let pe=T(_,D(0,6.283),x);re.spawn(y.copy(pe).multiplyScalar(6371*1.03),m.copy(pe).multiplyScalar(D(220,760)).addScaledVector(Y.randomDirection(),220),D(40,200),1,D(9,18))}for(let oe=0;oe<90;oe++){let pe=T(_,D(0,6.283),x);f.add(y.copy(pe).multiplyScalar(6371*1.01),m.copy(pe).multiplyScalar(D(300,1400)).addScaledVector(Y.randomDirection(),300),D(50,130),D(2,5))}e.hit(P),e.hurt(1.75),h.reground&&h.at===t&&h.reground()}let ne={start:A,tick:B,sound:null,get on(){return!!g&&g.open},get cutting(){return g},dress(_,P){let te=g,X=te.half[_];p.uCutS.value=_?-1:1,p.uSun.value=(te.sun||(te.sun=new d)).copy(t.sun).applyQuaternion(b.copy(X.q).invert()),P.quaternion.copy(t.Q).multiply(X.q),P.position.copy(te.eye||n).applyQuaternion(X.q).add(X.o).sub(n).applyQuaternion(t.Q).multiplyScalar(t.s),P.updateMatrixWorld(!0)},undress(_){p.uCutS.value=0,p.uSun.value=t.sun,_.quaternion.copy(t.Q),_.position.set(0,0,0),_.updateMatrixWorld(!0)},seen(_){let P=g,te=P.eye||(P.eye=new d),X=1e9,J=0;P.half.forEach((re,oe)=>{y.copy(n).sub(re.o).applyQuaternion(b.copy(re.q).invert());let pe=(y.dot(P.n)/6371-P.d)*(oe?-1:1),ye=y.length()+(pe<0?-pe*6371*2:0);ye<X&&(X=ye,J=oe)});let ae=P.half[J];te.copy(n).sub(ae.o).applyQuaternion(b.copy(ae.q).invert()),_.copy(te)},up(_,P){let te=g.half[Math.max(0,g.ship-1)];return t.toLocal(_,P),g.ship&&P.sub(te.o),t.outw(P,P).normalize()},alt(_){let P=g,te=1e9;for(let X=0;X<2;X++){let J=P.half[X],ae=y.copy(_).sub(J.o).applyQuaternion(b.copy(J.q).invert()),re=(ae.dot(P.n)/6371-P.d)*(X?-1:1);if(re>=-1e-4&&(!P.ship||P.ship===X+1||ae.length()<6371*1.2)){let oe=l.altitude(ae);oe<te&&(te=oe)}else te=Math.min(te,Math.max(-re*6371,ae.length()-6371,1))}return te},clear(){if(!g){p.uCutG.value=0;return}g.beam.material.dispose(),g=null,t.cut=null,p.uCutS.value=p.uCutG.value=0;for(let _ of w||[])_.visible=!1;k&&(k.visible=!1),r.atmoK=1},warm(_){w||V();for(let P of[w[0],k]){let te=new w0.BufferGeometry;for(let[X,J]of[["position",3],["normal",3],["uv",2]])te.setAttribute(X,new w0.BufferAttribute(new Float32Array(3*J).fill(.5),J));_.add(new w0.Mesh(te,P.material))}}};return ne}import*as fE from"three";var di=8,hE=.115,pE=11.5,j3=.7,$3=`
uniform vec4 uGs[${di}], uGe[${di}];
uniform int uGsN;   // where, and how wide; age, how deep now (less than nothing: it stands up), how strong its waves are, how much of the storm is left
float gasH(vec3 up){
  float h=0.0;
  for(int i=0;i<${di};i++){
    if(i>=uGsN) break;
    vec4 G=uGs[i], E=uGe[i];
    vec3 q=up-G.xyz;
    float d=length(q), k=d/G.w;
    if(E.y!=0.0 && k<3.0){
      vec3 w=q*(5.0/G.w)+float(i)*2.0;
      k*=1.0+0.10*sin(w.x+sin(w.y*1.3)*1.4)+0.07*sin(w.z*2.3+w.y);
      h+=E.y>0.0 ? E.y*(0.26*exp(-(k-1.25)*(k-1.25)*8.0)-exp(-k*k*k)) : -E.y*exp(-k*k*1.8);
    }
    if(E.z>0.0){
      float x=d-E.x*${hE.toFixed(3)}-G.w*0.6;
      if(abs(x)<0.75) h+=E.z*sin(x*${pE.toFixed(1)})*exp(-x*x*6.5)*exp(-E.x*0.085)*min(E.x*1.4,1.0);
    }
    }
    return h;
    }
`,mE=`
vec3 gasTurn(vec3 up, float t, out float stain, out float keep){
  stain=0.0;
  keep=0.0;
  vec3 v=up;
  for(int i=0;i<${di};i++){
    if(i>=uGsN) break;
    vec4 G=uGs[i], E=uGe[i];
    if(E.w<=0.002) continue;
    vec3 q=v-G.xyz;
    float k=length(q)/(G.w*1.9);
    if(k>2.4) continue;
    float in_=exp(-k*k*1.5), a=in_*2.9*(1.0-exp(-E.x/7.0))*(G.z>0.0 ? 1.0 : -1.0), c=cos(a), s=sin(a);
    v=normalize(v*c+cross(G.xyz,v)*s+G.xyz*dot(G.xyz,v)*(1.0-c));
    keep=max(keep,smoothstep(0.02,0.35,in_)*E.w);
    vec3 p=(v-G.xyz)/G.w;
    float n=vno(p*2.1+float(i)*5.0)*0.6+vno(p*6.3+3.0)*0.4, core=smoothstep(1.35,0.25,k*1.55+(n-0.5)*1.3), arm=smoothstep(0.42,0.75,n)*smoothstep(2.1,0.7,k*1.6);
    stain=max(stain,E.w*clamp(core*0.85+arm*0.55,0.0,1.0));
    }
    return v;
    }
`,dE=()=>({uGs:{value:Array.from({length:di},()=>new fE.Vector4(0,0,1,.1))},uGe:{value:Array.from({length:di},()=>Je())},uGsN:{value:0}});function vE(e){let t=[],a=r=>{let s=Math.max(0,r.t-j3),l=r.T;return r.dep*q(0,j3,r.t)*Math.exp(-s/(l*1.15))*Math.cos(s*Math.PI/2/l)},o=r=>(1-q(48,85,r.t))*r.dark,n=()=>{e.uGsN.value=t.length,t.forEach((r,s)=>{let l=r.t>45?0:a(r);r.now=Math.abs(l)<.4?0:l,e.uGs.value[s].set(r.d.x,r.d.y,r.d.z,r.a),e.uGe.value[s].set(r.t,r.now,r.t<26?r.wave:0,q(0,1.5,r.t)*o(r))})};return{list:t,hit(r,s,l,u=!1){let i=t.find(f=>f.t<(u?3:.4)&&f.d.distanceTo(r)<f.a*.5);if(i){u?(i.t=Math.min(i.t,j3),i.a=Math.min(i.a+s/6371*.006,s*2.4/6371)):i.a=Math.max(i.a,s/6371),i.dep=Math.min(2300,i.dep+l),i.wave=Math.max(i.wave,Math.min(95,i.dep*.1)),i.T=2.4+i.dep/520,u&&(i.pulse=(i.pulse||0)+l)>260&&(i.pulse=0,this.ripple(r,34));return}let c={d:new d().copy(r).normalize(),a:Math.max(.03,s/6371),dep:L(l,u?20:90,2300),t:0,wave:u?14:L(20+s*.075,30,150),dark:L(.35+s/900,.35,1),T:0,now:0};if(c.T=2.4+c.dep/520,t.length>=di){let f=0,h=p=>p.t>45?o(p)*.5:1+p.dep/900-p.t*.03;t.forEach((p,v)=>{h(p)<h(t[f])&&(f=v)}),t.splice(f,1)}t.push(c),n()},ripple(r,s){t.length>=di||t.push({d:new d().copy(r).normalize(),a:.03,dep:0,t:0,wave:s,dark:0,T:3,now:0})},update(r){if(t.length){for(let s=t.length-1;s>=0;s--)(t[s].t+=r)>(t[s].dark?85:26)&&t.splice(s,1);n()}},get busy(){return t.length>0},heightAt(r,s,l){let u=0,{sin:i,exp:c}=Math;for(let f=0;f<t.length;f++){let h=t[f],p=r-h.d.x,v=s-h.d.y,g=l-h.d.z,y=Math.sqrt(p*p+v*v+g*g),m=y/h.a;if(h.now&&m<3){let x=5/h.a,b=p*x+f*2,S=v*x+f*2,E=g*x+f*2;m*=1+.1*i(b+i(S*1.3)*1.4)+.07*i(E*2.3+S),u+=h.now>0?h.now*(.26*c(-((m-1.25)**2)*8)-c(-m*m*m)):-h.now*c(-m*m*1.8)}if(h.wave&&h.t<26){let x=y-h.t*hE-h.a*.6;Math.abs(x)<.75&&(u+=h.wave*i(x*pE)*c(-x*x*6.5)*c(-h.t*.085)*Math.min(h.t*1.4,1))}}return u},clear(){t.length=0,e.uGsN.value=0}}}function xE(e){let t=e.Deform,a=e.Fire,o=()=>e.Gas,n=u=>({x:u.x,y:u.y,z:u.z,r:1,a:.001,depth:0,t0:F.t,through:!1}),r=()=>e.state.phase==="alive"||e.state.phase==="cut";t.add=(u,i,c)=>(o().hit(u,i*1.35,Math.max(c,i*.75)),n(u)),t.mold=(u,i,c)=>(o().hit(u,i*.75,c*.9,!0),n(u)),t.bore=(u,i,c)=>(o().hit(u,i*1.2,c*.55,!0),n(u)),t.heal=()=>0,t.dig=()=>{};let s=a.ignite,l=a.bleed;a.ignite=(...u)=>r()?0:s.apply(a,u),a.bleed=(...u)=>r()?0:l.apply(a,u),a.onMelt=null,t.extra=null,e.Lava.hit=()=>{}}var kc={};j0(kc,{LAMP_GLSL:()=>l5,Lamp:()=>$0,events:()=>Gh,fall:()=>i5,group:()=>Jm,hit:()=>ed,hits:()=>c5,update:()=>u5});import*as AE from"three";import*as Pt from"three";import*as b0 from"three";var zr=null;function zt(){if(zr)return zr;let e=128,t=new Uint8Array(e*e*4),a=(r,s)=>{let l=[0,1,2,3].map(u=>{let i=s<<u;return Float32Array.from({length:i*i},()=>Math.random())});return(u,i)=>{let c=0,f=.5;for(let h=0;h<4;h++){let p=s<<h,v=u/e*p,g=i/e*p,y=v|0,m=g|0,x=v-y,b=g-m;x=x*x*(3-2*x),b=b*b*(3-2*b);let S=l[h],E=(w,k)=>S[k%p*p+w%p];c+=f*((E(y,m)*(1-x)+E(y+1,m)*x)*(1-b)+(E(y,m+1)*(1-x)+E(y+1,m+1)*x)*b),f*=.5}return c/.9375}},o=a(1,4),n=a(2,8);for(let r=0;r<e;r++)for(let s=0;s<e;s++){let l=(r*e+s)*4;t[l]=o(s,r)*255,t[l+1]=n(s,r)*255,t[l+3]=255}return zr=new b0.DataTexture(t,e,e),zr.wrapS=zr.wrapT=b0.RepeatWrapping,zr.magFilter=b0.LinearFilter,zr.minFilter=b0.LinearMipmapLinearFilter,zr.generateMipmaps=!0,zr.needsUpdate=!0,zr}var y8=ve+`attribute vec3 iP; attribute vec4 iA; attribute vec4 iB; varying vec2 vC; varying vec4 vA; varying vec3 vB; varying vec2 vR;
// iA: size, age 0..1, seed, heat. iB: direction of travel (view follows), stretch
void main(){
  vec4 mv=modelViewMatrix*vec4(iP,1.0);
  float s=length(modelViewMatrix[0].xyz);
  vec3 d=(modelViewMatrix*vec4(iB.xyz,0.0)).xyz;
  float dl=length(d);
  d/=max(dl,1e-9);
  float side=length(d.xy);
  float str=1.0+iB.w*side;
  float an=iA.z*40.0+(iA.y*0.7)*(fract(iA.z*7.0)-0.5);
  vec2 ax=iB.w>0.01 && side>0.02 ? d.xy/side : vec2(cos(an),sin(an));
  vec2 q=position.xy;
  vC=q;
  vR=ax;
  mv.xy+=(ax*q.x*str+vec2(-ax.y,ax.x)*q.y)*iA.x*s;
  float near=iA.x*s/max(-mv.z,1e-6);
  vA=iA;
  vB=vec3(1.0-smoothstep(0.45,1.1,near),iB.w,0.0);
  gl_Position=projectionMatrix*mv;`+le+"}",w8=xe+`uniform sampler2D tN; uniform vec3 uSunV; varying vec2 vC; varying vec4 vA; varying vec3 vB; varying vec2 vR;
void main(){ `+de+` float t=vA.y; vec2 so=vec2(vA.z*7.3,vA.z*3.1), p=vC*vec2(mix(0.30,0.16,min(vB.y,1.0)),0.30);
  float n1=texture2D(tN,p+so-vec2(t*0.10,0.0)).r, n2=texture2D(tN,p*2.3+so.yx+(n1-0.5)*0.22+vec2(t*0.16,0.0)).g, n=n1*0.6+n2*0.4;
  float d=length(vC), body=1.0-d+(n-0.5)*1.5*(0.5+0.5*t);
  body-=t*0.40;
  float a=smoothstep(0.02,0.42,body)*vB.x*(1.0-smoothstep(0.62,1.0,t));
  if(a<0.004) discard;
  float mist=step(vA.w,0.0);                                                                     // heat below zero: healing mist, green and soft
  float T=clamp(vA.w*(1.08-t*1.9)+(body-0.45)*0.9+(n2-0.5)*1.1,0.0,1.6);                          // hottest inside and early; cools in patches
  vec3 fire=vec3(2.6,0.34,0.03)*smoothstep(0.08,0.55,T)+vec3(1.9,1.35,0.22)*smoothstep(0.45,1.0,T)+vec3(1.0,1.0,0.8)*smoothstep(1.1,1.6,T);
  vec2 g=vec2(vC.x*vR.x-vC.y*vR.y,vC.x*vR.y+vC.y*vR.x);
  vec3 nn=normalize(vec3(g+(vec2(n1,n2)-0.5)*1.5,0.55));
  float l=clamp(dot(nn,uSunV)*0.6+0.4,0.0,1.0);
  vec3 soot=vec3(0.085,0.070,0.062)*(0.5+n)*(0.12+1.5*l); float cover=a*mix(0.55,0.72,smoothstep(0.5,0.1,T));
  vec3 col=(fire*0.62+soot)*cover; if(mist>0.5){ col=vec3(0.10,0.62,0.24)*a*(0.25+0.9*n)*0.55; cover=a*0.06; }
  gl_FragColor=vec4(col,cover); }`;function gE(e){let t=$?220:420,a=new Float32Array(t*3),o=new Float32Array(t*3),n=new Float32Array(t).fill(9),r=new Float32Array(t).fill(1),s=new Float32Array(t),l=new Float32Array(t),u=new Float32Array(t),i=new Float32Array(t),c=new Float32Array(t),f=new Float32Array(t),h=new Float32Array(t),p=new b0.InstancedBufferGeometry;p.setAttribute("position",new b0.BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0]),3)),p.setIndex([0,1,2,0,2,3]);let v=new Float32Array(t*3),g=new Float32Array(t*4),y=new Float32Array(t*4);for(let[T,A,C]of[["iP",v,3],["iA",g,4],["iB",y,4]])p.setAttribute(T,new b0.InstancedBufferAttribute(A,C).setUsage(b0.DynamicDrawUsage));let m=new b0.ShaderMaterial({uniforms:{tN:{value:zt()},uSunV:{value:new d}},vertexShader:y8,fragmentShader:w8,transparent:!0,depthWrite:!1,side:b0.DoubleSide,blending:b0.CustomBlending,blendEquation:b0.AddEquation,blendSrc:b0.OneFactor,blendDst:b0.OneMinusSrcAlphaFactor,blendSrcAlpha:b0.ZeroFactor,blendDstAlpha:b0.OneFactor}),x=new b0.Mesh(p,m);x.frustumCulled=!1,x.renderOrder=7,x.visible=!1,p.instanceCount=0;let b=0,S=[],E=new d,w=new d;function k(T,A,C,N,G,B=1,Y=0,ie=1.6,ne=0){let _=b;b=(_+1)%t,a.set([T.x,T.y,T.z],_*3),o.set([A.x,A.y,A.z],_*3),n[_]=-ne/G,r[_]=G,s[_]=C,l[_]=N,u[_]=B,i[_]=Math.random(),c[_]=Y,f[_]=ie}function O(T,A,C,N=1){let G=Math.round(($?13:20)*N);for(let B=0;B<G;B++){let Y=B%3===0;E.randomDirection(),E.addScaledVector(A,-E.dot(A)).normalize(),w.copy(A).multiplyScalar(Y?D(.9,1.9):D(.25,.8)).addScaledVector(E,Y?D(0,.35):D(.6,1.3));let ie=C*D(.8,1.7);k(E.multiplyScalar(C*D(0,.4)).addScaledVector(A,C*.1).add(T),w.multiplyScalar(ie),C*D(.16,.3),C*D(.45,.85),D(1.3,3),D(.75,1.15),B%4===1?.9:0,1.7,D(0,.12))}}function V(T,A,C,N=1){let G=Math.max(2,Math.round(($?4:7)*N));for(let B=0;B<G;B++)w.randomDirection().multiplyScalar(.8).addScaledVector(A,.9),k(E.randomDirection().multiplyScalar(C*.4).add(T),w.multiplyScalar(C*D(.7,1.8)),C*.2,C*D(.5,1),D(.8,1.9),D(.6,1),B&1?1.2:0,1.8)}function M(T,A){m.uniforms.uSunV.value.copy(at).transformDirection(A.matrixWorldInverse),S.length=0;for(let N=0;N<t;N++){if(n[N]>=1||(n[N]+=T/r[N],n[N]>=1||n[N]<0))continue;let G=N*3,B=Math.exp(-T*f[N]),Y=0;for(let ie=0;ie<3;ie++){a[G+ie]+=o[G+ie]*T,o[G+ie]*=B;let ne=a[G+ie]-(ie===0?e.x:ie===1?e.y:e.z);Y+=ne*ne}h[N]=Y,S.push(N)}S.sort((N,G)=>h[G]-h[N]);let C=0;for(let N of S){let G=N*3,B=n[N],Y=Math.exp(-B*r[N]*f[N]);v[C*3]=a[G]-e.x,v[C*3+1]=a[G+1]-e.y,v[C*3+2]=a[G+2]-e.z,g.set([s[N]+(l[N]-s[N])*(1-Math.pow(1-B,2.6)),B,i[N],u[N]],C*4),y.set([o[G],o[G+1],o[G+2],c[N]*(.3+.7*Y)],C*4),C++}if(p.instanceCount=C,x.visible=C>0,C)for(let N of["iP","iA","iB"])p.attributes[N].needsUpdate=!0}return{mesh:x,add:k,hit:O,crack:V,update:M,clear(){n.fill(9)},get live(){return p.instanceCount}}}import*as f0 from"three";import*as da from"three";var yE=[[9,-.2,3.3],[-9,-.2,3.3],[0,1.6,2.7]],b8=-39.6,Q3=91,E8=e=>e-Math.floor(e),Bm=(e,t)=>E8(Math.sin(e*12.9898+t*78.233)*43758.5453),ms=null;function M8(){if(ms)return ms;ms=new da.InstancedBufferGeometry;let e=yE.length*Q3,t=new Float32Array(e*4),a=new Float32Array(e*4);return yE.forEach(([o,n,r],s)=>{for(let l=0;l<Q3;l++){let u=(s*Q3+l)*4,i=l-1;t.set([Bm(i,1),Bm(i,2),Bm(i,3),Bm(i,4)],u),a.set([o,n,r*.85,i],u)}}),ms.setAttribute("position",new da.BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0]),3)),ms.setIndex([0,1,2,0,2,3]),ms.setAttribute("aH",new da.InstancedBufferAttribute(t,4)),ms.setAttribute("aE",new da.InstancedBufferAttribute(a,4)),ms.instanceCount=e,ms}var S8=ve+`attribute vec4 aH, aE; uniform float uT, uK, uS, uV; varying vec2 vC; varying vec4 vCol;
void main(){
  vC=position.xy;
  float r=aE.z, i=aE.w, len=r*8.235*(0.55+0.45*uK)*(1.0+0.45*uV); /* uV: how thin the air is. With nothing to hold it in, the flame swells into a wide pale bell */
  vec3 col=vec3(0.62,0.32,1.0), core=mix(col,vec3(1.0),0.6), p=vec3(aE.xy,${b8.toFixed(1)});
  float fl=0.85+0.15*sin(uT*47.0+aE.x*13.0)*sin(uT*31.0+aE.y*7.0), size, a;
  if(i<0.0){ size=r*1.15*fl; a=0.95*min(uK,1.2); vCol=vec4(core,a); }
  else {
    float n=(14.0+10.0*min(uK,1.6))*clamp(len/(r*4.0),1.0,3.0), g=fract(uT/(0.16+0.1*aH.x)+aH.y), w=aH.z*6.283+uT*3.0, j=r*0.35*aH.w*(1.0-g);
    j+=r*uV*2.3*sqrt(aH.w)*g;
    p+=vec3(cos(w)*j,sin(w)*j,-len*g);
    size=r*(1.05-0.75*g)*fl*(1.0+uV*1.9*g);
    a=i<n ? 0.55*(1.0-g)*min(uK,1.4)/(1.0+uV*2.2*g) : 0.0;
    vCol=vec4(g<0.25 ? mix(core,col,g/0.25) : mix(col,col*vec3(0.5,0.25,0.4),(g-0.25)/0.75),a); }
  vec4 mv=modelViewMatrix*vec4(p,1.0);
  mv.xy+=position.xy*size*uS*length(modelViewMatrix[2].xyz);
  gl_Position=a>0.0 ? projectionMatrix*mv : vec4(2.0,2.0,2.0,1.0);`+le+"}",T8=xe+`uniform float uGain; varying vec2 vC; varying vec4 vCol;
void main(){ `+de+`
 float d=dot(vC,vC);
 if(d>1.0) discard;
 float f=(exp(-d*3.5)+exp(-d*28.0)*0.8)*(1.0-d*d);
 vec3 c=vCol.rgb*vCol.rgb;
 gl_FragColor=vec4(c*f*vCol.a*uGain,min(f*vCol.a*0.8,1.0));
 }`;function wE(e=1.6){let t=new da.Mesh(M8(),new da.ShaderMaterial({uniforms:{uT:{value:0},uK:{value:e},uS:{value:1},uV:{value:0},uGain:{value:3.6}},vertexShader:S8,fragmentShader:T8,transparent:!0,depthWrite:!1,blending:da.CustomBlending,blendEquation:da.AddEquation,blendSrc:da.OneFactor,blendDst:da.OneMinusSrcAlphaFactor,blendSrcAlpha:da.ZeroFactor,blendDstAlpha:da.OneFactor}));t.frustumCulled=!1,t.renderOrder=6;let a=t.material.uniforms;return t.onBeforeRender=()=>{a.uT.value=F.t%600},t.power=(o,n=1,r=0)=>{a.uK.value=o,a.uS.value=n,a.uV.value=r},t}var vi=[[9,-.2,3],[-9,-.2,3],[0,1.6,2.5]],jm=-39.7,X3=64,R8=e=>e-Math.floor(e),Wm=(e,t)=>R8(Math.sin(e*12.9898+t*78.233)*43758.5453),k8=[-1,-1,0,1,-1,0,1,1,0,-1,1,0],Km=(e,t,a,o)=>e.setAttribute(t,new f0.InstancedBufferAttribute(new Float32Array(a),o)),Y3=null;function A8(){if(Y3)return Y3;let e=vi.flatMap(([l,u,i],c)=>[l,u,i,c]),t=new f0.CylinderGeometry(1,1,1,18,1,!1);t.translate(0,.5,0).rotateX(Math.PI/2);let a=new f0.InstancedBufferGeometry;a.index=t.index,a.setAttribute("position",t.attributes.position),Km(a,"aE",e,4),a.instanceCount=vi.length;let o=new f0.InstancedBufferGeometry;o.setAttribute("position",new f0.BufferAttribute(new Float32Array(k8),3)),o.setIndex([0,1,2,0,2,3]),Km(o,"aE",e,4),o.instanceCount=vi.length;let n=new f0.InstancedBufferGeometry,r=[],s=[];return vi.forEach(([l,u,i],c)=>{for(let f=0;f<X3;f++)r.push(Wm(f,1),Wm(f,2),Wm(f,3),Wm(f,4)),s.push(l,u,i,c+f/X3/1.01)}),n.setAttribute("position",o.attributes.position),n.setIndex([0,1,2,0,2,3]),Km(n,"aH",r,4),Km(n,"aE",s,4),n.instanceCount=vi.length*X3,Y3={plume:a,throat:o,sparks:n}}var bE={transparent:!0,depthWrite:!1,blending:f0.CustomBlending,blendEquation:f0.AddEquation,blendSrc:f0.OneFactor,blendDst:f0.OneMinusSrcAlphaFactor,blendSrcAlpha:f0.ZeroFactor,blendDstAlpha:f0.OneFactor},Nh=`
uniform vec4 uP;
uniform vec2 uB;
uniform float uT, uV, uS;
float powerOf(float e){ return e<1.0 ? uP.x : e<2.0 ? uP.y : uP.z; }
// how long it is and how fast it widens, in radii of the nozzle
float longOf(float p){ return mix(2.2+5.6*p,3.0+6.0*p,uV)*(1.0+0.35*uP.w)*smoothstep(0.0,0.3,p); }
float wideOf(float p){ return mix(0.02,0.15,uV); }
`,z8=ve+`attribute vec4 aE;
${Nh}
varying vec3 vP;
flat varying vec3 vEye;
flat varying vec4 vS;
void main(){
  float p=powerOf(aE.w), L=longOf(p), W=wideOf(p);
  float s=position.z*L, a=(1.45+W*s*1.45)*(1.0+0.25*(uS-1.0));
  vP=vec3(position.xy*a,s);
  vec3 q=vec3(aE.xy+(vP.xy+uB*s)*aE.z,${jm.toFixed(1)}-s*aE.z);
  // the eye in the nozzle's own frame: radii, s backwards, with the lean of the exhaust taken out (a straight line stays straight)
  vec3 e=(inverse(modelViewMatrix)*vec4(0.0,0.0,0.0,1.0)).xyz;
  e=vec3((e.xy-aE.xy)/aE.z,(${jm.toFixed(1)}-e.z)/aE.z);
  e.xy-=uB*e.z;
  vEye=e;
  vS=vec4(p,L,W,aE.w);
  gl_Position=p>0.004 ? projectionMatrix*modelViewMatrix*vec4(q,1.0) : vec4(2.0,2.0,2.0,1.0);`+le+"}",H8=xe+`
${Nh}
uniform sampler2D tN;
uniform float uGain;
varying vec3 vP;
flat varying vec3 vEye;
flat varying vec4 vS;
const int N=${$?14:20};
void main(){ `+de+`
  float p=vS.x, L=vS.y, W=vS.z, fat=1.0+0.25*(uS-1.0);
  vec3 ro=vEye, rd=normalize(vP-vEye);
  // the part of the ray inside: between the two ends, and near the middle line
  float ts=abs(rd.z)>1e-5 ? 1.0/rd.z : 1e5, a0=-ro.z*ts, a1=(L-ro.z)*ts;
  float t0=max(0.0,min(a0,a1)), t1=min(length(vP-vEye),max(a0,a1)), k=dot(rd.xy,rd.xy);
  float tc=-dot(ro.xy,rd.xy)/max(k,1e-6), sc=clamp(ro.z+rd.z*clamp(tc,t0,t1),0.0,L);
  float half_=(1.45+W*(sc+2.0)*1.45)*fat/sqrt(max(k,1e-6));
  t0=max(t0,tc-half_);
  t1=min(t1,tc+half_);
  if(t1<=t0) discard;
  int n_=uV>0.6 ? N/2 : N;                                   // with no air it is smooth: half the steps do
  float dt=(t1-t0)/float(n_), j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715))));
  float gap=1.9+1.05*min(p,2.6), air=1.0-uV, sput=1.0-0.35*smoothstep(0.45,0.05,p)*(0.5+0.5*sin(uT*71.0+vS.w*9.0)*sin(uT*43.0)); /* on a whiff of throttle it sputters */
  float push=smoothstep(1.7,2.7,p);
  vec3 sum=vec3(0.0);
  float od=0.0;
  for(int i=0;i<n_;i++){
    vec3 q=ro+rd*(t0+(float(i)+j)*dt);
    float s=q.z, u=s/L, ph=s/gap+0.12, ring=air*exp(-s*0.11/(0.4+0.4*p));
    float w=(1.0+W*s-0.42*air*u+0.13*ring*cos(6.2831853*ph))*fat, r=length(q.xy)/w;
    vec2 n=texture(tN,vec2(q.x*0.21+q.y*0.13+vS.w*0.37,s*0.065-uT*2.7)).rg;
    float tear=0.55*n.x+0.45*n.y, end=1.0-smoothstep(0.35+0.5*tear,0.62+0.5*tear,u);
    float thin=1.0/((1.0+W*s)*(1.0+W*s));
    float skin=exp(-r*r*2.1)*(0.35+1.3*tear)*end*thin;                       // the violet body, streaked and torn at its end
    float core=exp(-r*r*w*(9.0+5.0*u))*exp(-u*(2.6-0.9*push))*thin;            // white-hot down the middle
    float d=abs(fract(ph)-0.5)*2.0;                                          // shock diamonds: a lozenge between each pinch and the next
    float gem=smoothstep(0.30,-0.10,r-0.62*(1.0-d))*ring*smoothstep(0.35,0.9,p)*(1.0-smoothstep(0.55,0.9,u))*smoothstep(0.2,0.6,ph);
    float in_=smoothstep(-0.02,0.12,s);
    vec3 body=mix(vec3(0.27,0.055,1.0),vec3(0.34,0.03,0.52),smoothstep(0.25,0.95,u+0.25*(tear-0.5)));
    body=mix(body,vec3(0.13,0.14,1.0),push*(1.0-u)*0.75);
    vec3 hot=mix(vec3(0.70,0.46,1.0),vec3(0.55,0.70,1.0),push);
    sum+=(body*skin*0.85+hot*(core*(1.9+0.6*push)+gem*(3.6+1.5*push)))*in_*dt;
    od+=(skin*0.55+core*0.8+gem*0.6)*in_*dt;
  }
  float go=smoothstep(0.0,0.35,p)*(0.72+0.15*p)*sput*(1.0+0.9*uP.w)*(0.94+0.06*sin(uT*47.0+vS.w*13.0)*sin(uT*31.0+vS.w*7.0));
  // a glowing gas hides its own far side, so however deep you look into it (from right behind, all of it) it only gets so bright
  float seen=(1.0-exp(-od*go*1.1))/max(od*go*1.1,1e-4);
  gl_FragColor=vec4(sum*go*seen*uGain*(1.0+0.45*push),min(0.8,1.0-exp(-od*go*0.6)));
}`,C8=ve+`attribute vec4 aE;
${Nh}
uniform vec3 uLs;
varying vec2 vC;
varying vec3 vR;
flat varying vec3 vL;
flat varying vec2 vW;
void main(){
  vC=position.xy;
  vec3 p=vec3(aE.xy+position.xy*aE.z,${(jm+.02).toFixed(2)});
  mat4 inv=inverse(modelViewMatrix);
  vR=p-(inv*vec4(0.0,0.0,0.0,1.0)).xyz;
  vL=normalize((inv*viewMatrix*vec4(uLs,0.0)).xyz);
  vW=vec2(powerOf(aE.w),aE.w);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0);`+le+"}",F8=xe+`
${Nh}
uniform sampler2D tN;
uniform float uHot;
varying vec2 vC;
varying vec3 vR;
flat varying vec3 vL;
flat varying vec2 vW;
vec3 heat(float T){
  return vec3(1.7,0.16,0.015)*smoothstep(0.05,0.45,T)+vec3(1.9,0.75,0.06)*smoothstep(0.40,0.85,T)+vec3(1.5,1.6,0.75)*smoothstep(0.80,1.25,T);
}
void main(){ `+de+`
  float r=length(vC);
  if(r>1.0) discard;
  vec3 d=normalize(vR);
  if(d.z<0.02) discard;                                       // seen from the front: only the pod shows
  // the ray goes on into a pipe that is not there: its wall, or the plate at the bottom
  const float DEEP=2.4;
  float k=dot(d.xy,d.xy), b=dot(vC,d.xy), t=(-b+sqrt(max(b*b+k*(1.0-r*r),0.0)))/max(k,1e-5), z=t*d.z, floor_=step(DEEP,z);
  vec2 p=vC+d.xy*min(t,DEEP/d.z);
  z=min(z,DEEP);
  float a=atan(p.y,p.x), pr=length(p);
  float ribs=smoothstep(0.30,0.0,abs(fract(z*2.6)-0.5)), slat=0.6+0.4*smoothstep(0.1,0.45,abs(fract(a*3.8197186)-0.5));
  float vane=smoothstep(0.12,0.42,abs(fract(a*2.8647890+pr*0.55)-0.5))*smoothstep(0.30,0.36,pr), plug=smoothstep(0.31,0.27,pr);
  float metal=mix(slat*(1.0-0.55*ribs),0.35+0.65*vane,floor_), grime=texture(tN,p*0.6+z*0.3).r;
  float T=uHot*mix(0.35+0.55*z/DEEP,mix(0.75+0.35*vane,1.15,plug),floor_)*(0.8+0.4*grime);
  float rim=smoothstep(0.90,0.99,r);
  vec3 sunny=vec3(max(dot(normalize(vec3(-p,0.0)),vL),0.0)*(1.0-floor_)*step(0.0,-vL.z)*smoothstep(1.3,0.2,z)); // sunlight reaches a little way in
  vec3 c=vec3(0.030,0.032,0.040)*metal*(0.5+grime)*(1.0+14.0*sunny)*mix(1.0,0.45,z/DEEP)+vec3(0.05,0.052,0.06)*rim;
  c+=heat(T)*metal*(0.10+0.34*T)*(1.0-0.7*rim);
  c+=vec3(0.45,0.22,1.0)*smoothstep(0.0,0.5,vW.x)*(0.5+0.6*vW.x)*(0.35+z/DEEP)*metal*1.5;
  gl_FragColor=vec4(c,1.0);
}`,D8=ve+`attribute vec4 aH, aE;
${Nh}
varying vec2 vC;
varying vec4 vCol;
void main(){
  vC=position.xy;
  float r=aE.z, p=powerOf(aE.w), L=longOf(p)*(1.15+0.5*aH.x), W=wideOf(p);
  float g=fract(uT/(0.20+0.16*aH.x)+aH.y), s=L*g*(0.75+0.25*g), w=aH.z*6.283+uT*3.0;
  float off=sqrt(aH.w)*(0.55+W*s*0.9+0.25*g);
  vec3 q=vec3(aE.xy+(vec2(cos(w),sin(w))*off+uB*s)*r,${jm.toFixed(1)}-s*r);
  float on=step(aH.w*0.98,0.25+0.6*p), size=r*(0.085+0.13*aH.z)*(1.0-0.55*g)*(1.0+uV*0.8*g)*uS;
  float a=on*smoothstep(0.02,0.35,p)*(1.0-g)*smoothstep(0.0,0.08,g)*0.9;
  vec3 col=mix(vec3(0.80,0.62,1.0),vec3(0.52,0.14,0.95),smoothstep(0.05,0.45,g));
  vCol=vec4(mix(col,vec3(0.75,0.12,0.45),smoothstep(0.5,1.0,g)),a);
  // drawn out along the way it flies
  vec4 mv=modelViewMatrix*vec4(q,1.0);
  vec3 ax=(modelViewMatrix*vec4(uB,-1.0,0.0)).xyz;
  float sc=length(ax);
  ax/=sc;
  float f=length(ax.xy);
  vec2 d=f>1e-4 ? ax.xy/f : vec2(0.0,1.0);
  mv.xy+=(vec2(-d.y,d.x)*position.x+d*position.y*(1.0+4.5*f))*size*sc;
  gl_Position=a>0.004 ? projectionMatrix*mv : vec4(2.0,2.0,2.0,1.0);`+le+"}",L8=xe+`uniform float uGain; varying vec2 vC; varying vec4 vCol;
void main(){ `+de+`
 float d=dot(vC,vC);
 if(d>1.0) discard;
 float f=(exp(-d*3.5)+exp(-d*24.0)*0.9)*(1.0-d);
 gl_FragColor=vec4(vCol.rgb*f*vCol.a*uGain*0.8,min(f*vCol.a*0.6,1.0));
 }`;function $m(e=1.6,t=0){if(Rl)return wE(e);let a=A8(),o=new f0.Group,n={uT:{value:0},uP:{value:Je(e,e,e,0)},uB:{value:new f0.Vector2},uV:{value:t},uS:{value:1},uGain:{value:1.15},uHot:{value:L(e*.55,0,.9)},uLs:{value:new f0.Vector3(0,1,0)},tN:{value:zt()}},r=(h,p,v)=>{let g=new f0.Mesh(h,new f0.ShaderMaterial({uniforms:n,...p}));return g.frustumCulled=!1,g.renderOrder=v,o.add(g),g},s=r(a.throat,{vertexShader:C8,fragmentShader:F8,side:f0.DoubleSide},0),l=r(a.plume,{...bE,vertexShader:z8,fragmentShader:H8,side:f0.FrontSide},6),u=r(a.sparks,{...bE,vertexShader:D8,fragmentShader:L8,side:f0.DoubleSide},7);s.onBeforeRender=()=>{n.uT.value=F.t%600};let i=e,c=0,f=L(e*.55,0,.9);return o.heat=()=>f,o.powers=n.uP.value,o.power=(h,p=1,v=0,{x:g=0,y=0,tilt:m=0,dt:x=0,sun:b=null}={})=>{h>.05&&i<=.05&&x&&(c=1),i=h,c*=Math.exp(-x*5.5),x&&(f+=(L(.45+.17*h,0,.95)*L(h*4,0,1)-f)*(1-Math.exp(-x*(h>.05?1.6:.28))));let S=n.uP.value;vi.forEach(([E],w)=>S.setComponent(w,h*(1+.26*m*E/9))),S.w=c,n.uHot.value=f,n.uS.value=p,n.uV.value=v,n.uB.value.set(g,y),b&&n.uLs.value.copy(b),l.visible=u.visible=h>.004},o}var EE=78/347,_8=[0,8,20,32,44,56,68,80,92,104,116,128,140,152,163],P8=[148,160,192,224,252,280,302,321,325,330,359,374,389,403,440],bn=_8.map((e,t)=>[e*EE,(321.5-P8[t])*EE]),O8=e=>{e=Math.abs(e);for(let t=1;t<bn.length;t++)if(e<=bn[t][0]){let[a,o]=bn[t-1],[n,r]=bn[t];return o+(r-o)*(e-a)/(n-a)}return bn[bn.length-1][1]},ME=e=>{for(let t=1;t<bn.length;t++)if(e>=bn[t][1]){let[a,o]=bn[t-1],[n,r]=bn[t];return a+(n-a)*L((o-e)/(o-r),0,1)}return bn[bn.length-1][0]},V8={ship:{front:41.5,len:300,edge:1,n:$?300:460,run:[60,280],fat:[.35,1.5],near:[45,150],at(e){let t=39-e,a=e<2.5?0:ME(t+1),o=L(e/14,0,1),n=L((e-66)/230,0,1);return[(a*1.02+2.6*Math.sqrt(o))*(1-.18*n),(1.6+3.4*L(e/45,0,1))*Math.sqrt(o)+9*n,.8+5*n]}},ball:{front:1.22,len:11,edge:0,n:$?110:180,run:[3,10],fat:[.05,.2],near:[0,.001],at(e){let t=L(e/1.25,0,1),a=1.17*Math.sqrt(1-(1-t)*(1-t))*(1+.05*Math.max(0,e-1.25));return[a,a,0]}}},Z3={};function N8(e){if(Z3[e])return Z3[e];let t=V8[e],a=48,o=40,n=new Float32Array((a+1)*(o+1)*3),r=new Float32Array(n.length),s=new Float32Array((a+1)*(o+1)*2),l=[],u=(g,y)=>{let[m,x,b]=t.at(y);return[Math.cos(g)*m,b+Math.sin(g)*x,t.front-y]};for(let g=0,y=0;g<=o;g++)for(let m=0;m<=a;m++,y++){let x=m/a*Math.PI*2,b=Math.pow(g/o,1.9),S=Math.max(.001,b*t.len),E=u(x,S),w=t.len*.004,k=u(x+.05,S),O=u(x,S+w),V=[k[0]-E[0],k[1]-E[1],k[2]-E[2]],M=[O[0]-E[0],O[1]-E[1],O[2]-E[2]],T=[V[1]*M[2]-V[2]*M[1],V[2]*M[0]-V[0]*M[2],V[0]*M[1]-V[1]*M[0]],A=Math.hypot(...T);if(A<1e-9&&(T=[0,0,1],A=1),n.set(E,y*3),r.set(T.map(C=>C/A),y*3),s.set([x/(Math.PI*2),b],y*2),m<a&&g<o){let C=y+a+1;l.push(y,C,y+1,y+1,C,C+1)}}let i=new Pt.BufferGeometry;i.setAttribute("position",new Pt.BufferAttribute(n,3)),i.setAttribute("normal",new Pt.BufferAttribute(r,3)),i.setAttribute("aA",new Pt.BufferAttribute(s,2)),i.setIndex(l);let c=new Pt.InstancedBufferGeometry,f=new Float32Array(t.n*4),h=new Float32Array(t.n*4),p=new Float32Array(t.n*4),v=Math.random;c.setAttribute("position",new Pt.BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0]),3)),c.setIndex([0,1,2,0,2,3]);for(let g=0;g<t.n;g++){let y=g%5>2?1:0,m=v()*Math.PI*2;t.edge&&v()<.7&&(m=(v()<.5?0:Math.PI)+(v()-.5)*.7);let x=e==="ship"?4+62*Math.pow(v(),.8):.25+1.1*v(),b=u(m,x),S=t.fat[0]+(t.fat[1]-t.fat[0])*v()*v();f.set([b[0]*.97,b[1],b[2],y],g*4),h.set([Math.cos(m),Math.sin(m),t.run[0]+(t.run[1]-t.run[0])*v(),y?t.fat[0]*(.16+.22*v()):S],g*4),p.set([v(),v(),.22+.4*v(),y?14+26*v():20+34*v()],g*4)}return c.setAttribute("aP",new Pt.InstancedBufferAttribute(f,4)),c.setAttribute("aO",new Pt.InstancedBufferAttribute(h,4)),c.setAttribute("aD",new Pt.InstancedBufferAttribute(p,4)),c.instanceCount=t.n,Z3[e]={K:t,g:i,q:c}}var t5=`vec3 heatCol(float T){ return vec3(1.7,0.16,0.015)*smoothstep(0.05,0.45,T)+vec3(1.9,0.75,0.06)*smoothstep(0.40,0.85,T)+vec3(1.5,1.6,0.75)*smoothstep(0.80,1.25,T)+vec3(0.6,1.4,3.2)*smoothstep(1.25,1.65,T); }
`,J3={transparent:!0,depthWrite:!1,blending:Pt.CustomBlending,blendEquation:Pt.AddEquation,blendSrc:Pt.OneFactor,blendDst:Pt.OneMinusSrcAlphaFactor,blendSrcAlpha:Pt.ZeroFactor,blendDstAlpha:Pt.OneFactor},a5=`uniform float uBend; vec3 bend(vec3 p){ float b=max(0.0,-p.z-14.0); p.y+=uBend*b*b/(b+26.0); return p; }
`,q8=ve+a5+`attribute vec2 aA; uniform float uT, uLen; varying vec2 vA; varying vec3 vN, vV; varying float vS;
void main(){
  vA=aA;
  vec3 p=position;
  float x=aA.y;
  p.xy+=normal.xy*uLen*0.022*x*(sin(p.z/uLen*38.0+uT*31.0+aA.x*25.0)+sin(p.z/uLen*71.0+uT*47.0-aA.x*44.0)*0.5);                    // the tail flutters
  p=bend(p);
  vec4 mv=modelViewMatrix*vec4(p,1.0);
  vS=length(mv.xyz)/length(modelViewMatrix[2].xyz);
  vN=normalMatrix*normal;
  vV=-mv.xyz;
  gl_Position=projectionMatrix*mv;`+le+"}",I8=xe+t5+`uniform sampler2D tN; uniform float uT, uK, uEdge; uniform vec2 uNear; varying vec2 vA; varying vec3 vN, vV; varying float vS;
void main(){ `+de+` float x=vA.y, a=vA.x; float nv=abs(dot(normalize(vN),normalize(vV)));
  float limb=min(0.10/max(nv,0.05),1.0);
  limb=mix(limb,1.0,0.05);                                             // a thin shell is brightest where you look along it
  float n1=texture2D(tN,vec2(a*3.0,x*0.55+uT*1.5)).r, n2=texture2D(tN,vec2(a*9.0+n1*0.10,x*0.8+uT*2.4)).g, n=n1*0.55+n2*0.45;       // long streaks, racing back
  float side=abs(cos(a*6.2831853)), rim=mix(1.0,0.22+0.95*side*side*side,uEdge*smoothstep(0.02,0.12,x));       // a flat body sheds from its leading edges and wing tips
  float reach=(0.35+0.75*n1)*(0.45+0.55*uK), y=x/reach;
  if(y>1.0) discard;                                    // every tongue has its own length
  float tongue=smoothstep(0.36,0.66,n+(1.0-y)*0.22), fall=pow(1.0-y,1.35);
  float T=uK*(1.45-1.25*pow(y,0.42))+(n-0.5)*0.75; float e=limb*tongue*fall*rim*uK; e*=smoothstep(uNear.x,uNear.y,vS);
  float bow=smoothstep(0.035,0.0,x)*uK;
  e*=mix(3.2,0.5+3.0*smoothstep(0.10,0.34,x),uEdge);
  vec3 c=heatCol(T)*e*0.85+vec3(0.30,0.55,1.3)*bow*limb*mix(1.6,0.5,uEdge);
  gl_FragColor=vec4(c,min(e*0.45,0.7)*smoothstep(0.15,0.7,T));
  }`,G8=ve+a5+`attribute vec4 aP, aO, aD; uniform float uT, uK, uLen; uniform vec2 uNear; varying vec2 vC; varying vec4 vI;
void main(){
  float cyc=uT/aD.z+aD.x, g=fract(cyc), h=fract(sin(floor(cyc)*12.9898+aD.y*78.233)*43758.5453), run=aO.z*(0.45+0.55*uK)*pow(g,1.25)*(0.7+0.6*h);
  vec3 p=aP.xyz;
  p.z-=run;
  p.xy+=aO.xy*run*(0.03+0.07*h)+vec2(sin(run/uLen*40.0+aD.x*40.0),cos(run/uLen*33.0+aD.y*40.0))*aO.w*g*(1.0+aP.w*6.0);
  float w=aO.w*(1.0+(1.0-aP.w)*1.4*g)*(1.0-0.5*g*aP.w), l=w*aD.w*(0.35+0.9*g), sc=length(modelViewMatrix[2].xyz);
  vC=position.xy;      // a ribbon along the flow, turned to face the eye
  vec4 a=modelViewMatrix*vec4(bend(p),1.0), b=modelViewMatrix*vec4(bend(p-vec3(0.0,0.0,l)),1.0);
  vec3 f=b.xyz-a.xyz, o=cross(f,a.xyz);
  o/=max(length(o),1e-12);
  vec4 mv=mix(a,b,position.x*0.5+0.5);
  mv.xyz+=o*position.y*w*sc;
  float on=step(h*0.9,uK*1.15)*smoothstep(0.0,0.10,g)*(1.0-smoothstep(0.55,1.0,g))*smoothstep(uNear.x,uNear.y,length(mv.xyz)/sc);
  vI=vec4(g,h,aP.w,on);
  gl_Position=on>0.003 ? projectionMatrix*mv : vec4(2.0,2.0,2.0,1.0); `+le+"}",U8=xe+t5+`uniform sampler2D tN; uniform float uK, uLen; varying vec2 vC; varying vec4 vI;
void main(){ `+de+` float g=vI.x, h=vI.y, y=vC.y, u=vC.x*0.5+0.5;                                      // u: 0 at the end nearest the body, where it is hottest
  if(vI.z>0.5){
    float k=(1.0-y*y)*(1.0-abs(vC.x));
    k*=k;
    gl_FragColor=vec4(mix(vec3(6.0,1.4,0.15),vec3(6.5,4.6,1.7),h*(1.0-g))*k*vI.w*0.9,0.0);
    return;
  }
  float n=texture2D(tN,vec2(vC.x*0.16+h*7.0-g*0.25,y*0.22+h*3.0)).r, m=texture2D(tN,vec2(vC.x*0.30+h*3.0,y*0.42+g*0.2)).g;
  float wdt=smoothstep(0.0,0.45,u)*(1.0-0.65*u), b=wdt-abs(y)+(n-0.5)*0.9;
  float a=smoothstep(0.02,0.42,b)*(1.0-smoothstep(0.7,1.0,u))*vI.w; if(a<0.004) discard; float T=uK*(1.05-0.70*g)-u*0.42+(m-0.5)*0.9+b*0.25;
  gl_FragColor=vec4(heatCol(T)*a*mix(0.8,0.42,step(1.0,uLen/50.0)),a*0.30*smoothstep(0.15,0.7,T)); }`,Qm=$?5:7;function B8(){let a=[],o=[],n=[],r=[],s=(u,i)=>{let c=i<1.5?1.2*Math.sqrt(i/1.5):Math.max(1.2,ME(39-i+1.2)),f=1.1+1.9*L(i/40,0,1);return[Math.cos(u)*c,.35-Math.sin(u)*f*Math.min(1,Math.sqrt(i/3)),39.3-i]};for(let u=0,i=0;u<=44;u++)for(let c=0;c<=40;c++,i++){let f=Math.pow(u/44,1.3),h=.02+f*82,p=-.5+c/40*(Math.PI+1),v=s(p,h),g=s(p+.03,h),y=s(p,h+.4),m=g.map((E,w)=>E-v[w]),x=y.map((E,w)=>E-v[w]),b=[m[2]*x[1]-m[1]*x[2],m[0]*x[2]-m[2]*x[0],m[1]*x[0]-m[0]*x[1]];b[0]*v[0]+b[1]*(v[1]-.35)+b[2]*.02<0&&(b=b.map(E=>-E));let S=Math.hypot(...b)||1;if(a.push(...v),o.push(...b.map(E=>E/S)),n.push(c/40,f),c<40&&u<44){let E=i+40+1;r.push(i,E,i+1,i+1,E,E+1)}}let l=new Pt.InstancedBufferGeometry;return l.setAttribute("position",new Pt.Float32BufferAttribute(a,3)),l.setAttribute("normal",new Pt.Float32BufferAttribute(o,3)),l.setAttribute("aA",new Pt.Float32BufferAttribute(n,2)),l.setIndex(r),l.setAttribute("aL",new Pt.InstancedBufferAttribute(Float32Array.from({length:Qm},(u,i)=>(i+.5)/Qm),1)),l.instanceCount=Qm,l}var W8=ve+a5+`attribute vec2 aA; attribute float aL; uniform float uT, uK; varying vec3 vN, vV; varying vec2 vA; varying float vL;
void main(){
  vA=aA;
  vL=aL;
  float off=(0.25+aL*(2.6+2.2*aA.y))*(0.55+0.45*uK);
  vec3 p=bend(position+normal*off);
  vec4 mv=modelViewMatrix*vec4(p,1.0);
  vN=normalMatrix*normal;
  vV=-mv.xyz;
  gl_Position=projectionMatrix*mv;`+le+"}",K8=xe+`uniform sampler2D tN; uniform float uT, uK; varying vec3 vN, vV; varying vec2 vA; varying float vL;
void main(){ `+de+` float nv=abs(dot(normalize(vN),normalize(vV))), path=min(1.0/max(nv,0.10),7.0)*smoothstep(0.0,0.16,nv);        // the very rim of each layer fades, or the layers would show as lines
  float d=vL, lay=smoothstep(0.02,0.55,d)*(1.0-smoothstep(0.72,1.0,d)*0.75);                                  // dark by the skin, brightest near the outer edge
  float n=texture2D(tN,vec2(vA.x*2.2+d*0.13,vA.y*0.9+uT*1.3)).r, side=smoothstep(0.0,0.13,vA.x)*smoothstep(1.0,0.87,vA.x), tail=1.0-smoothstep(0.62,1.0,vA.y);
  float front=exp(-vA.y*7.0); vec3 c=mix(vec3(1.0,0.30,0.25),vec3(1.0,0.62,0.44),front); c=mix(c,vec3(0.95,0.26,0.42),d*0.35);
  gl_FragColor=vec4(c*path*lay*side*tail*(0.55+0.9*n)*(0.8+1.2*front)*uK*${(1.05/Qm).toFixed(4)},0.0); }`,e5={ship:[],ball:[]};function ds(e){if(e5[e].length){let i=e5[e].pop();return i.set(0),i}let{K:t,g:a,q:o}=N8(e),n={uT:{value:0},uK:{value:0},uLen:{value:t.len},uEdge:{value:t.edge},uNear:{value:new Pt.Vector2(...t.near)},uBend:{value:0},tN:{value:zt()}},r=new Pt.Group,s=new Pt.Mesh(a,new Pt.ShaderMaterial({uniforms:n,vertexShader:q8,fragmentShader:I8,side:Pt.DoubleSide,...J3})),l=new Pt.Mesh(o,new Pt.ShaderMaterial({uniforms:n,vertexShader:G8,fragmentShader:U8,...J3}));if(e==="ship"){let i=new Pt.Mesh(B8(),new Pt.ShaderMaterial({uniforms:n,vertexShader:W8,fragmentShader:K8,side:Pt.DoubleSide,...J3}));i.frustumCulled=!1,i.renderOrder=7,i.onBeforeRender=()=>{n.uT.value=F.t%600},r.add(i)}for(let i of[s,l])i.frustumCulled=!1,i.renderOrder=7,r.add(i);l.renderOrder=8,s.onBeforeRender=l.onBeforeRender=()=>{n.uT.value=F.t%600};let u={mesh:r,set(i){n.uK.value=i,r.visible=i>.015},bend(i){n.uBend.value=i},free(){r.removeFromParent(),e5[e].push(u)}};return u.set(0),u}function SE(e){let t={uSoot:{value:0},uSkin:{value:0},tHotN:{value:zt()},uEng:{value:Je()},uPod:{value:vi.map(([r,s,l])=>new Pt.Vector3(r,s,l))}},a=new Set,o=Je(),n=0;return e.traverse(r=>{if(!r.isMesh)return;let s=r.geometry.attributes.position,l=r.geometry.attributes.normal,u=new Float32Array(s.count*4);for(let i=0;i<s.count;i++){let c=s.getX(i),f=s.getY(i),h=s.getZ(i),p=Math.max(0,O8(c)-h);u[i*4]=Math.min(1,.8*Math.exp(-p/1.7)+.38*Math.exp(-p/7)+.35*Math.exp(-Math.max(0,39-h)/9))+.35*Math.max(0,l.getZ(i))**3+(f<.2?.3*Math.max(0,-l.getY(i)):0),u[i*4+1]=c,u[i*4+2]=f,u[i*4+3]=h}r.geometry.setAttribute("aLead",new Pt.BufferAttribute(u,4)),r.onBeforeRender=()=>{t.uSkin.value=n,t.uEng.value.copy(o)},r.onAfterRender=()=>{t.uSkin.value=0,t.uEng.value.set(0,0,0,0)};for(let i of[r.material].flat())a.has(i)||(a.add(i),i.customProgramCacheKey=()=>"hot-hull",i.onBeforeCompile=c=>{Object.assign(c.uniforms,t),c.vertexShader=c.vertexShader.replace("#include <common>",`#include <common>
attribute vec4 aLead; varying vec4 vLead;`).replace("#include <begin_vertex>",`#include <begin_vertex>
vLead=aLead;`),c.fragmentShader=c.fragmentShader.replace("#include <common>",`#include <common>
uniform float uSkin, uSoot; uniform vec4 uEng; uniform vec3 uPod[3]; uniform sampler2D tHotN; varying vec4 vLead;
`+t5).replace("#include <lights_fragment_end>",`#include <lights_fragment_end>
        {
          vec3 g=reflectedLight.directSpecular;
          float l=max(g.r,max(g.g,g.b));
          if(l>0.5) reflectedLight.directSpecular=g*(0.5+2.1*(1.0-exp(-(l-0.5)*0.35)))/l;
        }
        // the sun's shine on the hull stays a shine: past a point it would burn a whole wing out to white
`).replace("#include <emissivemap_fragment>",`#include <emissivemap_fragment>
        if(uSoot>0.01){
          float sn=texture2D(tHotN,vLead.yw*vec2(0.021,0.014)+0.3).r*0.6+texture2D(tHotN,vLead.yw*0.07).g*0.4;
          diffuseColor.rgb*=1.0-0.88*uSoot*smoothstep(0.62-0.45*uSoot,0.80-0.30*uSoot,sn);
        }
        if(uSkin>0.01){
          float hn=texture2D(tHotN,vLead.yw*vec2(0.045,0.012)).r;
          float hT=uSkin*(vLead.x*1.25+(hn-0.5)*0.40*min(1.0,vLead.x*4.0));
          totalEmissiveRadiance+=heatCol(hT)*0.55*smoothstep(0.02,0.3,hT);
        }
        if(vLead.w<-8.0 && (uEng.x+uEng.w)>0.004){
          // the engines light what stands round them, and the ends of the pods are hot
          vec3 eN=normalize(cross(dFdx(vLead.yzw),dFdy(vLead.yzw)));
          for(int i=0;i<3;i++){
            float eP=i==0 ? uEng.x : i==1 ? uEng.y : uEng.z;
            vec3 eD=vec3(uPod[i].xy,-42.0-3.0*eP)-vLead.yzw;
            float eL=dot(eD,eD), eF=eP*(0.25+abs(dot(eN,eD))/sqrt(eL))*max(0.0,1.0-eL*0.0011)/(1.0+eL*0.022);
            totalEmissiveRadiance+=vec3(0.40,0.16,1.0)*eF*(diffuseColor.rgb*2.2+0.018);
            float eR=length(vLead.yz-uPod[i].xy)/uPod[i].z;
            totalEmissiveRadiance+=heatCol(uEng.w*1.05*smoothstep(-36.6,-39.3,vLead.w)*smoothstep(1.55,1.2,eR))*0.09;
          }
        }`)},i.needsUpdate=!0)}),(r,s=0,l=null,u=0)=>{n=r,l&&o.set(l.x,l.y,l.z,u),t.uSoot.value=s}}var Cr={};j0(Cr,{mesh:()=>xs,open:()=>Hr,update:()=>o5});import*as Y0 from"three";var Ym=$?8:14,vs=56,RE=Ym*vs*2,Ll=new Float32Array(RE*3),_l=new Float32Array(RE*4),Tc=new Y0.BufferGeometry;Tc.setAttribute("position",new Y0.BufferAttribute(Ll,3).setUsage(Y0.DynamicDrawUsage));Tc.setAttribute("aA",new Y0.BufferAttribute(_l,4).setUsage(Y0.DynamicDrawUsage));{let e=[];for(let t=0;t<Ym;t++)for(let a=0;a<vs-1;a++){let o=(t*vs+a)*2;e.push(o,o+1,o+2,o+2,o+1,o+3)}Tc.setIndex(e)}var kE=new Y0.ShaderMaterial({uniforms:{uDay:{value:1}},transparent:!0,depthWrite:!1,side:Y0.DoubleSide,vertexShader:ve+"attribute vec4 aA; varying vec4 vA; void main(){ vA=aA; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.0); "+le+"}",fragmentShader:xe+"uniform float uDay; varying vec4 vA; void main(){ "+de+` float x=abs(vA.x), t=vA.y, h=vA.z; if(h+vA.w<0.004) discard; float core=exp(-x*x*7.0), soft=(1.0-x*x)*(1.0-x*x);
    float T=h*exp(-t*0.75);
    vec3 fire=vec3(2.6,0.5,0.06)*smoothstep(0.02,0.35,T)+vec3(3.0,2.0,0.8)*smoothstep(0.35,0.9,T)+vec3(1.5,2.0,2.6)*smoothstep(0.85,1.3,T);
    float a=vA.w*soft*0.55;
    gl_FragColor=vec4(fire*core+(vec3(0.72,0.66,0.62)*uDay+0.012)*a,a); }`,blending:Y0.CustomBlending,blendEquation:Y0.AddEquation,blendSrc:Y0.OneFactor,blendDst:Y0.OneMinusSrcAlphaFactor,blendSrcAlpha:Y0.ZeroFactor,blendDstAlpha:Y0.OneFactor}),xs=new Y0.Mesh(Tc,kE);xs.frustumCulled=!1;xs.renderOrder=6;xs.visible=!1;var Xm=Array.from({length:Ym},()=>({n:0,open:!1,life:1,p:new Float64Array(vs*3),t:new Float64Array(vs),h:new Float32Array(vs),w:1,grow:1,smoke:1}));function Hr({w:e=.02,grow:t=.02,life:a=25,smoke:o=1,step:n=.05}={}){let r=Xm.find(l=>!l.n&&!l.open)||Xm.filter(l=>!l.open).sort((l,u)=>l.t[l.n-1]-u.t[u.n-1])[0];if(!r)return{add(){},end(){}};r.n=0,r.open=!0,Object.assign(r,{w:e,grow:t,life:a,smoke:o,step:n,last:-9});let s=r.id={};return{add(l,u=1){if(r.id!==s)return;let i=F.t;(r.n<2||i-r.last>=r.step)&&(r.n===vs&&(r.p.copyWithin(0,3),r.t.copyWithin(0,1),r.h.copyWithin(0,1),r.n--),r.n++,r.last=i);let c=r.n-1;r.p[c*3]=l.x,r.p[c*3+1]=l.y,r.p[c*3+2]=l.z,r.t[c]=i,r.h[c]=u},end(){r.id===s&&(r.open=!1)}}}var Yn=new d,TE=new d,Sc=new d;Rr.push((e,t,a)=>{for(let o of Xm)for(let n=0;n<o.n;n++)Yn.fromArray(o.p,n*3).sub(e).applyQuaternion(a).add(e).add(t),o.p[n*3]=Yn.x,o.p[n*3+1]=Yn.y,o.p[n*3+2]=Yn.z});function o5(e){let t=!1,a=F.t;kE.uniforms.uDay.value=.35+.65*Math.max(0,Math.min(1,Yn.copy(Q).normalize().dot(at)*4+.6));for(let o=0;o<Ym;o++){let n=Xm[o],r=o*vs*2;n.n&&!n.open&&a-n.t[n.n-1]>n.life&&(n.n=0),n.n&&(t=!0);for(let s=0;s<vs;s++){let l=r+s*2,u=n.n>1,i=Math.min(s,Math.max(0,n.n-1)),c=u?a-n.t[i]:0,f=u&&s<n.n?Math.max(0,1-c/n.life):0;if(u){let h=Math.max(0,i-1),p=Math.min(n.n-1,i+1);Yn.set(n.p[i*3]-Q.x,n.p[i*3+1]-Q.y,n.p[i*3+2]-Q.z),TE.set(n.p[p*3]-n.p[h*3],n.p[p*3+1]-n.p[h*3+1],n.p[p*3+2]-n.p[h*3+2]),Sc.crossVectors(TE,Yn);let v=Sc.length();v>1e-12&&Sc.divideScalar(v);let g=Yn.length(),y=n.w+n.grow*c,m=Math.max(y,g/e*.9),x=Math.min(1,y/m+.25),b=Math.min(1,Math.max(0,(g-.5)/1.5));for(let S of[0,1]){let E=l+S,w=S?1:-1;Ll[E*3]=Yn.x+Sc.x*m*w,Ll[E*3+1]=Yn.y+Sc.y*m*w,Ll[E*3+2]=Yn.z+Sc.z*m*w,_l[E*4]=w,_l[E*4+1]=c,_l[E*4+2]=s<n.n?n.h[i]*b:0,_l[E*4+3]=f*f*n.smoke*Math.min(1,n.h[i]*1.5)*Math.min(1,n.w*6/y+.12)*x*b}}else for(let h of[0,1]){let p=l+h;Ll[p*3]=Ll[p*3+1]=Ll[p*3+2]=0,_l[p*4+2]=_l[p*4+3]=0}}}xs.visible=t,t&&(Tc.attributes.position.needsUpdate=!0,Tc.attributes.aA.needsUpdate=!0)}var $0={U:{uLpP:{value:[Je(),Je(),Je()]},uLpC:{value:[new d,new d,new d]}},best:0,best2:0,far(e,t,a,o){let n=t/(e.distanceToSquared(Q)+a*a);if(n<this.best2)return!1;this.best2=n;let r=this.U;return r.uLpP.value[2].set(e.x-Q.x,e.y-Q.y,e.z-Q.z,a*a),r.uLpC.value[2].set(o[0]*t,o[1]*t,o[2]*t),!0},sky(e,t,a,o=[1,.72,.42]){let n=t/(e.distanceToSquared(Q)+a*a);if(n<this.best)return;this.best=n;let r=this.U;r.uLpP.value[1].set(e.x-Q.x,e.y-Q.y,e.z-Q.z,a*a),r.uLpC.value[1].set(o[0]*t,o[1]*t,o[2]*t)},ship(e,t){let a=this.U;a.uLpP.value[0].set(e.x-Q.x,e.y-Q.y,e.z-Q.z,9e-4),a.uLpC.value[0].set(.62*t,.34*t,1*t)},begin(){this.best=this.best2=0,this.U.uLpC.value[2].set(0,0,0),this.U.uLpC.value[1].set(0,0,0)}},l5=`uniform vec4 uLpP[3]; uniform vec3 uLpC[3];
// p: the point, true km from the camera
vec3 lamps(vec3 p, vec3 n){
  vec3 c=vec3(0.0);
  for(int i=0;i<2;i++){
    if(uLpC[i].b<=0.0) continue;
    vec3 d=uLpP[i].xyz-p;
    float r2=dot(d,d);
    c+=uLpC[i]*(0.15+0.85*max(dot(n,d/sqrt(max(r2,1e-9))),0.0))/(r2+uLpP[i].w);
  }
  {
    vec3 F=uLpC[2];
    if(F.b>0.0){
      vec3 d=uLpP[2].xyz-p;
      float r2=dot(d,d);
      F*=max(dot(n,d/sqrt(max(r2,1e-9))),0.0)/(r2+uLpP[2].w);
      c+=F/max(1.0,max(F.r,F.b)/1.5);
    }
  }
  return c;
}
`,Jm=new AE.Group,qh=[],n5=6,r5=25,En=new d,Zm=new d,s5=new d,Rc=new d,j8=new d(0,0,1),Gh={bang:null,whoosh:null};function i5(e,t=!1,a=null){En.copy(Q).sub(e.C).normalize(),Zm.randomDirection().cross(En).normalize(),s5.crossVectors(En,Zm);let o=a||Zm,n=t?D(55,130):D(60,260),r=a?0:D(-1.3,1.3),s=o.clone().applyAxisAngle(En,r).multiplyScalar(n),l=new d().copy(s5).multiplyScalar(D(-1,1)<0?-1:1).applyAxisAngle(En,D(-.6,.6)).addScaledVector(En,t?-.32:-D(.2,.6)).normalize(),u=t?D(26,36):D(38,70),i=t?D(2.8,3.8):D(.5,1.3),c=En.clone().multiplyScalar(e.R+(t?D(30,42):D(70,95))).add(s),f=c.clone().addScaledVector(l,-u*i*.6).add(e.C),h=ds("ball");Jm.add(h.mesh),qh.push({w:e,big:t,from:f,run:l,v:u,T:i,t:0,fire:h,k:t?1:D(.35,.9),burst:!1,trail:Hr(t?{w:.1,grow:.035,life:34,smoke:1,step:i/40}:{w:.03,grow:0,life:1.4,smoke:.12,step:i/30})})}function u5(e,t,a,o,n){if(t.air&&(t.airK??1)>.1&&t.state.phase==="alive"&&n&&a<t.air.km*.6){n5-=e,r5-=e;let r=()=>{En.copy(Q).sub(t.C).normalize();let s=o.clone().addScaledVector(En,-o.dot(En));return s.lengthSq()>.05?s.normalize().applyAxisAngle(En,D(-.5,.5)):null};n5<0&&(n5=En.copy(Q).sub(t.C).normalize().dot(at)<0?D(2,9):D(8,20),i5(t,!1,Math.random()<.6?r():null)),r5<0&&(r5=D(50,110),i5(t,!0,r()))}for(let r=qh.length-1;r>=0;r--){let s=qh[r];s.t+=e;let l=s.t/s.T,u=Math.sin(Math.PI*L(l,0,1));Rc.copy(s.from).addScaledVector(s.run,s.v*s.t);let i=s.big?Math.exp(-Math.pow((l-.82)/.07,2))*2.2:0,c=Math.pow(u,.6)*s.k+i*.5;if(l>=1){s.trail.end(),s.fire.free(),qh.splice(r,1),s.big&&Gh.bang&&Gh.bang(Rc.distanceTo(Q));continue}s.trail.add(Rc,c*(s.big?1.3:.9)),s.fire.set(L(c,0,1)),s.fire.mesh.position.subVectors(Rc,Q),s.fire.mesh.quaternion.setFromUnitVectors(j8,s.run),s.fire.mesh.scale.setScalar(Math.max(s.big?.16:.03,s.fire.mesh.position.length()*(s.big?.0042:.0011))*(.6+.6*c)),s.big&&$0.sky(Rc,2600*(u*.7+i),14)}}var Ih=[];function ed(e,t,a){let o=e.toWorld(Rc.copy(t).multiplyScalar(6371+e.ground.groundAt(t)),new d),n=a*e.s,r=130*n*n+60;Ih.push({w:e,at:o,R:n,t:0,k:r,went:!1})}function c5(e,t,a=!1){for(let o=Ih.length-1;o>=0;o--){let n=Ih[o],r=Math.max(.1,n.at.distanceTo(Q)-n.R);n.t+=e;let s=Math.exp(-n.t*1.7);s>.01&&$0.sky(Zm.copy(n.at).addScaledVector(s5.copy(n.at).sub(n.w.C).normalize(),n.R*.7),n.k*s,n.R*1.4,[1,.55,.22]),!n.went&&(a||n.t>Math.min(12,r/(2.2+n.R*1.4)))&&(n.went=!0,t(L(n.R*9/(r+n.R*2),0,1),n.R,r)),n.went&&s<=.01&&Ih.splice(o,1)}}Rr.push((e,t,a)=>{for(let o of qh)o.from.sub(e).applyQuaternion(a).add(e).add(t),o.run.applyQuaternion(a);for(let o of Ih)o.at.sub(e).applyQuaternion(a).add(e).add(t)});var Vl={};j0(Vl,{BOLT_GLSL:()=>Wh,STORM_GLSL:()=>h5,U:()=>gs,events:()=>Uh,group:()=>ys,now:()=>Ga,update:()=>m5});import*as r0 from"three";var gs={uSto:{value:[Je(),Je(),Je()]},uBolt:{value:[Je(),Je()]}},h5=`uniform vec4 uSto[3];
// how deep in dust a spot is. n: unit direction
float stormAt(vec3 n, float rag){
  float s=0.0;
  for(int i=0;i<3;i++){
    float d=length(n-uSto[i].xyz)/uSto[i].w;
    s=max(s,1.0-smoothstep(0.45,1.0,d+rag));
  }
  return s;
}
`,Wh=`uniform vec4 uBolt[2];
`,$8=[[-15,-96,.27],[34,40,.34],[-42,150,.3]].map(([e,t,a],o)=>({d:T0(e,t),r:a,i:o})),Mn=new d,Ia=new d,va=new d,Pl=new d,ys=new r0.Group,Ga={dust:0,wind:0},Uh={thunder:null},p5={transparent:!0,depthWrite:!1,blending:r0.CustomBlending,blendEquation:r0.AddEquation,blendSrc:r0.OneFactor,blendDst:r0.OneMinusSrcAlphaFactor,blendSrcAlpha:r0.ZeroFactor,blendDstAlpha:r0.OneFactor},FE=$?900:1700,DE=.42,Kh=new r0.InstancedBufferGeometry;Kh.setAttribute("position",new r0.BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0]),3));Kh.setIndex([0,1,2,0,2,3]);Kh.setAttribute("aS",new r0.InstancedBufferAttribute(Float32Array.from({length:FE*4},()=>Math.random()),4));Kh.instanceCount=FE;var Ol=new r0.Mesh(Kh,new r0.ShaderMaterial({...p5,side:r0.DoubleSide,uniforms:{...rt.U,uE:{value:new d},uW:{value:new d(1,0,0)},uK:{value:0},uDay:{value:1}},vertexShader:ve+`
attribute vec4 aS;
uniform vec3 uE, uW;
uniform float uK;
varying vec2 vC;
varying float vA;
void main(){
  vec3 c=(fract(aS.xyz-uE+0.5)-0.5)*${DE.toFixed(2)};
  float d=length(c);
  vec3 s=normalize(cross(uW,c));
  float big=step(0.95,aS.w), l=mix(0.008+0.02*aS.w,0.10,big), w=max(mix(0.0003,0.034,big),d*0.0022);
  vec3 q=c+uW*position.x*l+s*position.y*w;
  vC=position.xy;
  vA=mix(0.95,0.42,big)*step(fract(aS.w*7.7)*0.9,uK)*(1.0-smoothstep(0.13,0.21,d))*smoothstep(0.004,0.03,d)*uK;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.0);`+le+"}",fragmentShader:xe+"uniform highp sampler2D tSceneD; uniform vec3 uSceneP; uniform float uDay; varying vec2 vC; varying float vA; void main(){ "+de+`
 if(uSceneP.z>0.5 && gl_FragDepth>texture2D(tSceneD,gl_FragCoord.xy*uSceneP.xy).r) discard;
 float a=(1.0-vC.x*vC.x)*(1.0-vC.y*vC.y)*vA;
 if(a<0.004) discard;
 gl_FragColor=vec4(vec3(1.02,0.68,0.42)*(uDay*0.8+0.02)*a,a);
 }`}));Ol.frustumCulled=!1;Ol.renderOrder=6;ys.add(Ol);var LE=new r0.CylinderGeometry(1,1,1,28,24,!0);LE.translate(0,.5,0);var Q8=Array.from({length:$?4:6},()=>{let e=new r0.Mesh(LE,new r0.ShaderMaterial({...p5,side:r0.DoubleSide,uniforms:{...rt.U,tN:{value:null},uT:{value:0},uK:{value:0},uSeed:{value:Math.random()*9},uDay:{value:1},uH:{value:1},uR:{value:.1}},vertexShader:ve+`
uniform float uT, uSeed, uH, uR;
varying vec2 vU;
varying float vF;
void main(){
  vU=uv;
  float h=position.y, w=uR*(0.16+0.30*h+0.75*h*h*h+0.55*exp(-h*26.0));
  vec3 q=vec3(position.x*w,h*uH,position.z*w);
  q.xz+=uR*vec2(sin(h*5.0+uT*0.7+uSeed),cos(h*4.0-uT*0.6+uSeed*2.0))*h*0.9;
  vec4 mv=modelViewMatrix*vec4(q,1.0);
  vec3 nn=normalize(normalMatrix*vec3(position.x,0.0,position.z));
  vF=abs(dot(nn,normalize(-mv.xyz)));
  gl_Position=projectionMatrix*mv;`+le+"}",fragmentShader:xe+`
uniform highp sampler2D tSceneD;
uniform vec3 uSceneP;
uniform sampler2D tN;
uniform float uT, uK, uSeed, uDay;
varying vec2 vU;
varying float vF;
void main(){`+de+`
 if(uSceneP.z>0.5 && gl_FragDepth>texture2D(tSceneD,gl_FragCoord.xy*uSceneP.xy).r) discard;
 float h=vU.y;
 vec2 q=vec2(vU.x*2.0+uT*0.55+h*0.8,h*2.2-uT*0.22+uSeed);
 float n=texture2D(tN,q).r*0.6+texture2D(tN,vec2(vU.x*5.0+uT*1.1,h*5.0-uT*0.4)).g*0.4;
 float a=smoothstep(0.30,0.72,n+0.16*(1.0-h))*smoothstep(0.0,0.75,vF)*(1.0-smoothstep(0.55,1.0,h))*uK*0.92;
 if(a<0.004) discard;
 gl_FragColor=vec4(vec3(0.66,0.40,0.23)*(uDay*(0.55+0.55*n)+0.02)*a,a);
 }`}));return e.frustumCulled=!1,e.renderOrder=6,e.visible=!1,ys.add(e),{m:e,on:!1,d:new d,t:0,life:1,h:1,r:.1,v:new d}}),yi=40,_E=new Float32Array(yi*2*3),Bh=new r0.BufferGeometry;Bh.setAttribute("position",new r0.BufferAttribute(_E,3).setUsage(r0.DynamicDrawUsage));{let e=new Float32Array(yi*2),t=[];for(let a=0;a<yi*2;a++)e[a]=a&1?1:-1;for(let a=0;a<yi-1;a++)a!==25&&t.push(a*2,a*2+1,a*2+2,a*2+2,a*2+1,a*2+3);Bh.setAttribute("aS",new r0.BufferAttribute(e,1)),Bh.setIndex(t)}var gi=new r0.Mesh(Bh,new r0.ShaderMaterial({...p5,side:r0.DoubleSide,uniforms:{...rt.U,uK:{value:0}},vertexShader:ve+"attribute float aS; varying float vS; void main(){ vS=aS; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.0); "+le+"}",fragmentShader:xe+"uniform highp sampler2D tSceneD; uniform vec3 uSceneP; uniform float uK; varying float vS; void main(){ "+de+`
 if(uSceneP.z>0.5 && gl_FragDepth>texture2D(tSceneD,gl_FragCoord.xy*uSceneP.xy).r) discard;
 float x=abs(vS);
 gl_FragColor=vec4((vec3(1.0,0.93,1.0)*exp(-x*x*60.0)*9.0+vec3(0.75,0.50,1.0)*exp(-x*3.2)*(1.0-x)*1.5)*uK,0.0);
 }`}));gi.frustumCulled=!1;gi.visible=!1;gi.renderOrder=7;ys.add(gi);var xi=Array.from({length:yi},()=>new d),f5=1.5,Ac=null,zE=0;function X8(e,t,a){let o=Mn.copy(Q).sub(e.C).normalize().clone(),n=e.air.shell&&t<e.air.shell.h*e.s,r=Ac={w:e,t:0,k:D(.6,1.2),at:new d,bolt:!1,flick:D(18,34)};if(n){let s=D(50,120);Ia.randomDirection().cross(o).normalize(),a&&Math.random()<.7&&(va.copy(a.f).addScaledVector(o,-a.f.dot(o)),va.lengthSq()>.02&&Ia.copy(va.normalize()).applyAxisAngle(o,D(-.2,.2))),r.at.copy(o).multiplyScalar(e.R+D(24,34)).addScaledVector(Ia,s),r.bolt=!0;let l=Math.random()<.8,u=l?va.copy(o).negate().addScaledVector(Pl.randomDirection(),.35).normalize():va.crossVectors(o,Ia).addScaledVector(Pl.randomDirection(),.3).normalize(),i=l?30:D(18,40);for(let c=0;c<yi;c++){if(c===26){xi[c].copy(xi[11]),u.addScaledVector(Pl.randomDirection(),.7).normalize();continue}if(!c){xi[0].copy(r.at);continue}xi[c].copy(xi[c-1]).addScaledVector(u,i/26*D(.6,1.4)).addScaledVector(Pl.randomDirection(),i/26*.75)}r.far=s,r.dir=r.at.clone().normalize(),r.at.add(e.C)}else r.dir=o.addScaledVector(Ia.randomDirection(),.85).normalize().clone(),r.far=1e9;r.slot=zE=1-zE}function m5(e,t,a,o){for(let i of $8)Mn.copy(i.d).applyAxisAngle(Ia.set(0,0,1),Math.sin(F.t*.006+i.i*2)*.1),gs.uSto.value[i.i].set(Mn.x,Mn.y,Mn.z,i.r*(1+.08*Math.sin(F.t*.05+i.i)));let n=t.name==="mars"&&t.state.phase==="alive",r=Math.max(0,t.eye.length()-6371)*t.s,s=0;if(n&&t.awake){Mn.copy(t.eye).normalize();for(let i of gs.uSto.value)s=Math.max(s,1-q(.45,1,Math.hypot(Mn.x-i.x,Mn.y-i.y,Mn.z-i.z)/i.w));s*=1-q(16,46,r)}Ga.dust=s,Ga.wind+=(s-Ga.wind)*Math.min(1,e*1.5);let l=L(Mn.copy(t.eye).normalize().dot(t.sun)*3+.2,0,1);if(Ol.visible=Ga.wind>.02&&o,Ol.visible){Ol.quaternion.copy(t.Q);let i=Mn.copy(t.eye).normalize(),c=Ol.material.uniforms;c.uW.value.set(-i.y,i.x,0).normalize().addScaledVector(i,.12*Math.sin(F.t*.9)).normalize(),c.uK.value=Ga.wind,c.uDay.value=l*(1-.5*Ga.wind),HE.addScaledVector(c.uW.value,e*.19);for(let f of["x","y","z"]){let h=(t.eye[f]*t.s-HE[f])/DE;c.uE.value[f]=h-Math.floor(h)}a&&!a.landed&&(F.shake=Math.max(F.shake,.16*Ga.wind))}let u=n&&o&&r<14&&l>.25&&Ga.wind<.4;for(let i of Q8){if(!i.on){if(!u)continue;i.on=!0,i.t=0,i.life=D(35,80),i.h=D(.7,3.2),i.r=i.h*D(.1,.17);let p=Mn.copy(t.eye).normalize();Ia.randomDirection().cross(p).normalize(),a&&Math.random()<.65&&(t.inw(a.f,va),CE.copy(va),va.addScaledVector(p,-CE.dot(p)),va.lengthSq()>.01&&Ia.copy(va.normalize()).applyAxisAngle(p,D(-.6,.6))),i.d.copy(p).multiplyScalar(t.R).addScaledVector(Ia,D(2.5,11)).normalize(),i.v.randomDirection().cross(p).normalize().multiplyScalar(D(.006,.022))}i.t+=e,i.d.multiplyScalar(t.R).addScaledVector(i.v,e).normalize(),t.outw(i.d,Pl).multiplyScalar(t.R+t.groundAt(i.d)).add(t.C).sub(Q);let c=Pl.length(),f=Math.min(1,i.t/6)*L((i.life-i.t)/8,0,1);if(i.t>i.life||c>24||!n){i.on=!1,i.m.visible=!1;continue}i.m.visible=o,i.m.position.copy(Pl),i.m.quaternion.setFromUnitVectors(Ia.set(0,1,0),t.outw(i.d,va));let h=i.m.material.uniforms;if(h.tN.value=zt(),h.uT.value=F.t%900,h.uK.value=f,h.uDay.value=l,h.uH.value=i.h,h.uR.value=i.r,a&&c<i.r*3+.25&&!a.landed){let p=(1-c/(i.r*3+.25))*f;F.shake=Math.max(F.shake,.7*p),Ga.wind=Math.max(Ga.wind,.7*p)}}if(gs.uBolt.value.forEach(i=>{i.w*=Math.exp(-e*9)}),gi.visible=!1,(t.name==="venus"||t.gas&&!t.star&&!t.far)&&t.awake&&t.state.phase==="alive"?(f5-=e,f5<0&&!Ac&&(f5=t.gas?D(.5,2.5):r<60?D(1.5,6):D(.3,1.6),X8(t,r,a))):Ac=null,Ac){let i=Ac;i.t+=e;let c=i.k*Math.exp(-i.t*5)*(.55+.45*Math.sin(i.t*i.flick*6.28));if(t.inw(i.dir,va),gs.uBolt.value[i.slot].set(va.x,va.y,va.z,Math.max(0,c)),i.bolt&&o){if(gi.visible=c>.03,gi.visible){gi.material.uniforms.uK.value=c*1.3;for(let f=0;f<yi;f++)Ia.copy(xi[f]).add(i.w.C).sub(Q),va.copy(xi[Math.min(yi-1,f+1)]).sub(xi[Math.max(0,f-1)]).cross(Ia).normalize().multiplyScalar(Math.max(.16,Ia.length()*.0085)*(f>25?.6:1)),_E.set([Ia.x-va.x,Ia.y-va.y,Ia.z-va.z,Ia.x+va.x,Ia.y+va.y,Ia.z+va.z],f*6);Bh.attributes.position.needsUpdate=!0}$0.sky(i.at,900*Math.max(0,c),16,[.85,.75,1])}i.told||(i.told=!0,i.bolt&&Uh.thunder&&Uh.thunder(i.far)),i.t>.9&&(Ac=null)}}ys.traverse(e=>{e.isMesh&&e.layers.set(rt.LAYER)});var HE=new d,CE=new d;var wi=12,jh=8,bi=12;function PE(e,t=!1){let a=ve+`
attribute float aH, aCut, aBurn;
varying vec2 vUv;
varying vec3 vN, vP, vDir;
varying float vH, vDist, vCut, vBurn;
uniform vec3 uEyeUp;
uniform float uHeave, uTime, uFlat;
uniform vec4 uBulge;
uniform vec2 uBs;
${e?"":"varying vec4 vSlow; uniform vec3 uSun;"+U4}
${G3}
${$4}
${e?$3:""}
void main(){
  vUv=uv;
  vec3 position=position;
  ${e?"if(uGsN>0){ vec3 u=normalize(position+uEyeUp); float g=gasH(u); position+=u*g; }":""} if(uWvN>0) position+=normalize(position+uEyeUp)*waveLift(normalize(position+uEyeUp))*clamp(length((modelViewMatrix*vec4(position,1.0)).xyz)*uBs.y/2500.0,0.0,1.0);   // the swell of a shockwave, not under your nose
  if(uFlat>0.0){
    vec3 a_=position+uEyeUp;
    position=vec3(a_.xy*(1.0+0.27*uFlat),a_.z*(1.0-0.33*uFlat))-uEyeUp;
  }
  // spun so fast that it flattens
  if(uBulge.w>0.5){
    vec3 u=normalize(position+uEyeUp);
    float d=length(u-uBulge.xyz);
    position+=u*uBulge.w*exp(-d*d*34.0);
  }
  // about to be blown open from within (antipode.js)
  if(uHeave!=0.0){
    vec3 u=normalize(position+uEyeUp);
    float t=uTime*1.7, w=0.55*sin(dot(u,vec3(2.1,1.3,-1.7))*1.6+t)+0.45*sin(dot(u,vec3(-1.4,2.3,1.1))*2.3-t*1.31)+0.30*sin(dot(u,vec3(1.1,-0.7,2.6))*4.1+t*1.9);
    position+=u*uHeave*w*clamp(length((modelViewMatrix*vec4(position,1.0)).xyz)*uBs.y/3500.0-0.03,0.0,1.0);
  }
  // a dying world heaves
  if(uSeaOn>0.5 && aH<0.003 && aH>-0.5 && aCut<0.02) position+=normalize(position+uEyeUp)*texture2D(tSea,uv).r*6.0;   // big waves lift the sea itself
  ${e?"":"vSlow=cloudSlow(normalize(position+uEyeUp+uSun*7.6));"} // 7.6 km: 0.0012 of the radius
  vN=normal; vP=position; vH=aH; vCut=aCut; vBurn=aBurn; vec4 mv=modelViewMatrix*vec4(position,1.0); vDist=length(mv.xyz)*uBs.y;
  vDir=normalize(((modelMatrix*vec4(position,1.0)).xyz-cameraPosition)*mat3(modelMatrix)); gl_Position=projectionMatrix*mv; `+le+"}",o=`uniform vec4 uKind; uniform vec3 uFill;
#define AIRLESS (uKind.x>0.5)
#define DUSTY (uKind.y>0.5)
#define HAZY (uKind.z>0.5)
`+(e?`#define GAS
uniform sampler2D tRing; uniform vec3 uRing;
`:"")+(t?`uniform float uSeam;
#define ROCK_SHADE false
`:`#define uSeam 0.0
`)+`
uniform sampler2D tDay, tNight, tWater, tScar, tCity, tFire, tSharp;
uniform vec4 uShC; /* sharper Earth (sharp.js): the window's corner and width on the Mercator map, and how much of it to show */
uniform vec4 uCity;
uniform vec4 uCr[${wi}], uCrH[${wi}];
uniform highp sampler2DArray tGround;
uniform vec4 uMl, uMm;
uniform vec3 uMp;   // which materials this world is made of (materials.js)
${_o}
${eE}
${bc}
${G3}
uniform vec3 uSun, uOff;
uniform vec3 uCityAt;
uniform float uScar;
uniform vec4 uIce[${jh}];
uniform int uIceN;
uniform vec4 uBurnt, uFrost, uShat, uBulge, uBo[10];
uniform vec2 uVac, uBs;
uniform float uTone; // uBs: the world's scale and one over it, uTone: how dark its map is. Not written into the text: so worlds of one kind share one program, built once
// uFrost: where the cold came in, how far it has run (freeze.js). uShat: where it was struck, how far the cracks have run. uVac: vacuum.js. uBulge: antipode.js
 uniform float uBoT[10]; uniform int uBoN;
float vno(vec3 p);
float lampsOn(vec3 u){
  float on=1.0;
  for(int i=0;i<10;i++){
    if(i>=uBoN) break;
    float d=length(u-uBo[i].xyz)*6371.0/uBo[i].w;
    if(d<1.15){
      float h=clamp((vno(u*95.0)*0.6+vno(u*260.0)*0.4-0.25)*2.0,0.0,1.0), a=uBoT[i]-d*1.9-h*1.6;
      float o=a<0.0 ? 1.0 : a<0.45 ? step(0.45,fract(a*8.0+h*7.0)) : 0.0;
      on=min(on,mix(o,1.0,smoothstep(0.72,0.98,d+(h-0.5)*0.30)));
    }
  }
  return on;
}
uniform float uTime, uCrack, uCold; uniform float uFireOn; // uFireOn: something has burned here since the world was whole
uniform vec3 uMoon; uniform mat3 uTurn; uniform vec4 uTe; // uTe: made over by the player (terra.js): sea level, ice, life, air

#define MOONDIR uMoon
${Mc}
float hash21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
// random numbers for the Moon's pits. No sine in the hash, so it is the same on every graphics chip and never lines up into stripes. The smooth noise is noise.js
vec4 h4(vec3 i){
  vec3 p=fract(i*vec3(0.1031,0.1030,0.0973)), q=fract((i+1.0)*vec3(0.1031,0.1030,0.0973));
  vec4 x=vec4(p.x,q.x,p.x,q.x), y=vec4(p.y,p.y,q.y,q.y), z=vec4(p.z);
  vec4 d=x*(y+33.33)+y*(z+33.33)+z*(x+33.33);
  x+=d;
  y+=d;
  z+=d;
  return fract((x+y)*z);
}
${Ar}

// craters too small for the mesh, as a tilt of the ground: each octave has at most one bowl in a cell
vec3 pits(vec3 p){
  vec3 i=floor(p), f=p-i;
  vec4 r=h4(i);
  if(r.x<0.35) return vec3(0.0);
  float rr=0.14+0.2*r.y;
  vec3 c=vec3(0.5)+(vec3(r.z,r.w,fract(r.y*7.3))-0.5)*(1.0-2.5*rr), d=f-c;
  float t=length(d)/rr;
  if(t>1.25) return vec3(0.0);
  return d/(t*rr+1e-4)*(t<1.0 ? 0.62*t*smoothstep(1.0,0.8,t) : -0.5*smoothstep(1.25,1.05,t)*smoothstep(1.0,1.05,t))*(0.4+0.6*r.w); }

uniform vec4 uTun[${bi}], uTunO[${bi}];
// is this point (km, planet-centred) inside a hole through the ground? Drilled ones have a ragged lip
bool bored(vec3 P){
  for(int i=0;i<${bi};i++){
    vec4 t=uTun[i], o=uTunO[i];
    if(t.w<=0.0) break;
    vec3 q=P-o.xyz;
    float k=dot(q,t.xyz);
    if(k>o.w) continue;
    float d=length(q-t.xyz*k);
    if(d<t.w && (o.w>1e8 || d<t.w*(0.76+0.24*vno(P/t.w*2.6)))) return true;
  }
  return false;
}
/* v85: the same three lookups, but only those that show: an axis that adds under half a percent is left out. p must be worked out before
   any if, so that neighbouring pixels all know it and the lookup picks the same level of detail as before (textureGrad gave a blurrier picture at low angles, and is slow on phones) */
vec4 triG(float layer, vec3 p, vec3 w){
  vec4 c=vec4(0.0);
  if(w.x>0.005) c+=texture(tGround,vec3(p.yz,layer))*w.x;
  if(w.y>0.005) c+=texture(tGround,vec3(p.zx,layer))*w.y;
  if(w.z>0.005) c+=texture(tGround,vec3(p.xy,layer))*w.z;
  return c;
}
// the same material twice, turned and at another size, in ragged turns: ice is flat and pale, and shows every repeat
vec4 triG2(float layer, vec3 p, vec3 w, float k){
  vec4 c=vec4(0.0);
  if(k<1.0) c=triG(layer,p,w)*(1.0-k);
  if(k>0.0) c+=triG(layer,vec3(0.6*p.x-0.8*p.y,0.8*p.x+0.6*p.y,p.z)*0.57+0.37,w)*k;
  return c;
}
vec4 tri(float layer, vec3 p, vec3 w){
  return texture(tGround,vec3(p.yz,layer))*w.x+texture(tGround,vec3(p.zx,layer))*w.y+texture(tGround,vec3(p.xy,layer))*w.z;
}
// glowing cracks: one float (uCrack) dissolves the crust along a cell pattern
float crackLine(vec3 d){ vec3 p=d*9.0; vec3 i=floor(p), f=fract(p); float d1=9.0, d2=9.0;
  for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++) for(int z=-1;z<=1;z++){
    vec3 g=vec3(float(x),float(y),float(z));
    vec3 o=fract(sin(vec3(dot(i+g,vec3(127.1,311.7,74.7)),dot(i+g,vec3(269.5,183.3,246.1)),dot(i+g,vec3(113.5,271.9,124.6))))*43758.5453);
    float dd=length(g+o-f); if(dd<d1){ d2=d1; d1=dd; } else if(dd<d2) d2=dd; }
  return d2-d1; }
uniform vec3 uS1[20];
uniform vec4 uS2[100];
uniform ivec2 uKid[20];
uniform int uN1; // uKid: where each first piece's own sites start and end in uS2
// distance-like measure to the nearest planned break line: x for the first break-up, y for the pieces' own breaks
${aE}
vec2 crackPlan(vec3 p){ float d1=9.0, d2=9.0; int best=0; vec3 a=vec3(0.0), b=vec3(9.0);
  for(int i=0;i<20;i++){
    if(i>=uN1) break;
    float d=distance(p,uS1[i]);
    if(d<d1){
      d2=d1;
      b=a;
      d1=d;
      a=uS1[i];
      best=i;
    } else if(d<d2){
      d2=d;
      b=uS1[i];
    }
  }
  float e1=9.0, e2=9.0; vec3 f=vec3(0.0), g=vec3(9.0);
  for(int j=uKid[best].x;j<uKid[best].y;j++){
    float d=distance(p,uS2[j].xyz);
    if(d<e1){
      e2=e1;
      g=f;
      e1=d;
      f=uS2[j].xyz;
    } else if(d<e2){
      e2=d;
      g=uS2[j].xyz;
    }
  }
  // true distance to the plane between the two nearest sites, so cracks are as thin where the sites crowd together as anywhere else
  return vec2((d2*d2-d1*d1)/max(distance(a,b),0.02), e2>8.0 ? 9.0 : (e2*e2-e1*e1)/max(distance(f,g),0.02)); }
${Q4}
#define PITS (DUSTY ? 0.22 : 0.55)




${W4}
${l5}

${h5}

#ifdef GAS
${Wh}
${$3}
${mE}
uniform float uPeel, uPeelIce; // how many layers have been blown off (peel.js), and whether it is one of the two ice giants
vec3 peeled(vec3 up, vec3 N, vec3 V, vec3 sun, float day){
  vec3 b=up*vec3(1.0,1.0,1.9);
  vec4 w0=vno4(b*3.1+vec3(uTime*0.006,0.0,0.0));
  vec3 wp=(w0.xyz-0.5);
  float a=vno(b*7.0+wp*2.6-vec3(0.0,uTime*0.012,0.0)), c=vno(b*19.0+wp*3.0+a*1.6+vec3(uTime*0.02,0.0,0.0)), e=vno(b*57.0+c*2.4), g=vno(b*170.0+e*2.0), nd=max(dot(N,uSun),0.0);
  vec3 col;
  if(uPeel<1.5){ // the deep decks: brown murk with towers of water cloud standing in it, and storms
    float tw=smoothstep(0.44,0.72,a*0.42+c*0.34+e*0.24), sh=clamp(1.0+(c-vno(b*19.0+wp*3.0+a*1.6+uSun*0.35))*2.2,0.45,1.5);
    vec3 lo=mix(vec3(0.10,0.045,0.022),vec3(0.26,0.14,0.07),c), hi=mix(vec3(0.46,0.52,0.58),vec3(0.86,0.88,0.90),e*0.7+g*0.3);
    lo=mix(lo,lo.bgr*vec3(0.7,1.1,1.0),uPeelIce);
    col=mix(lo,hi,tw)*(sun*nd*1.15*sh+vec3(0.03,0.032,0.038)*day);
    vec3 lp=up*15.0+wp*0.8, ci=floor(lp), cf=lp-ci;
    float hr=hash21(ci.xy+ci.z*7.0), ft=uTime*1.7+hr*40.0, fk=step(0.90,hash21(ci.xy+vec2(floor(ft),ci.z*3.0)))*(1.0-fract(ft));
    vec3 o=cf-0.5-(vec3(hr,fract(hr*17.0),fract(hr*41.0))-0.5)*0.35;
    float ld=dot(o,o);
    emit(col,vec3(0.55,0.68,1.0)*fk*(0.25+tw)*(0.3+1.3*e*e)*(exp(-ld*90.0)*2.4+exp(-ld*22.0)*0.45)*(1.0-0.8*day));
    }
  else if(uPeel<2.5){ // hydrogen no light has ever reached: it glows by its own heat, in slow cells
    float r=1.0-abs(c*2.0-1.0), r2=1.0-abs(e*2.0-1.0);
    col=mix(vec3(0.085,0.035,0.030),vec3(0.20,0.095,0.07),a)*(sun*nd*0.9+0.02);
    float h=pow(r,6.0)*0.50+pow(r2,7.0)*0.26+0.10*a*a;
    emit(col,mix(mix(vec3(0.55,0.05,0.012),vec3(1.9,0.55,0.09),h),mix(vec3(0.04,0.16,0.30),vec3(0.35,1.0,1.4),h),uPeelIce)*h*0.95);
    }
  else if(uPeel<3.5){ // liquid metal, a mirror with bright rivers in it
    vec3 nn=normalize(N+(vec3(c,e,a)-0.5)*0.55+(vec3(e,g,c)-0.5)*0.25), H=normalize(uSun+V);
    float r=1.0-abs(a*2.0-1.0), r2=1.0-abs(c*2.0-1.0), r3=1.0-abs(e*2.0-1.0), v=pow(r,13.0)*0.85+pow(r2,12.0)*0.45*smoothstep(0.35,0.7,a)+pow(r3,12.0)*0.16, fr=pow(1.0-max(dot(nn,V),0.0),3.0);
    vec3 met=mix(vec3(0.56,0.45,0.36),vec3(0.36,0.52,0.60),uPeelIce);
    {
      vec3 rf=reflect(-V,nn);
      float sk=0.5+0.5*dot(rf,uSun);
      met*=0.65+0.7*e;
      col=met*(sun*(max(dot(nn,uSun),0.0)*0.55+0.55*sk*sk*day)+vec3(0.030)+fr*0.22*day)+sun*met*pow(max(dot(nn,H),0.0),30.0)*1.8;
    }
    emit(col,mix(mix(vec3(0.75,0.10,0.012),vec3(3.2,1.45,0.34),min(v,1.0)),mix(vec3(0.05,0.30,0.55),vec3(1.0,2.0,2.4),min(v,1.0)),uPeelIce)*(v*0.62+0.028));
    }
  else { // the core: rock and metal, white-hot in the cracks between its plates
    Rk rk=rkMat(up,N,V,uSun,0.0,3.4,0.085);
    float hp=clamp(0.92+0.5*(a-0.5)+0.4*(c-0.5),0.0,1.0);
    col=rockLit(rk,V,uSun,0.0,hp,0.05);
    emit(col,vec3(2.1,0.62,0.10)*(0.10+0.9*pow(1.0-rk.h,2.0))*hp*0.95+vec3(3.4,2.3,1.2)*pow(clamp(1.0-rk.h,0.0,1.0),4.0)*1.5+vec3(1.6,0.75,0.25)*pow(1.0-max(dot(N,V),0.0),2.5)*0.7);
    }
  return col; }
#endif
float gShade=1.0;                    // shadow of other pieces of the planet, set by the pieces' own shader
// Each layer of the fire is turned its own way, so the square grid the noise is made on never shows
const mat3 FA=mat3(0.36,0.48,-0.80, -0.80,0.60,0.00, 0.48,0.64,0.60), FB=mat3(0.60,0.00,0.80, 0.64,0.60,-0.48, -0.48,0.80,0.36);
float flameI(vec3 fp){ vec3 a=FA*fp, b=FB*fp, warp=vno4(a*0.5+vec3(uTime*0.12,-uTime*0.10,uTime*0.09)).xyz-0.5;
  float roll=vno(a+warp*2.4+vec3(0.0,0.0,uTime*0.35)), lick=vno(b*2.6-warp*2.0+vec3(uTime*0.5,0.0,0.0)), vein=1.0-abs(vno(FA*b*3.1+warp*3.0+vec3(0.0,uTime*0.4,0.0))*2.0-1.0), grain=vno(FB*a*8.5+vec3(uTime*0.9,0.0,0.0));
  float dark=vno(b*0.27+warp*0.9+11.0)*0.62+vno(a*0.71-warp*1.1+4.0)*0.38;
  return (0.25+1.5*roll*roll)*(0.45+0.65*lick+0.45*vein*vein*vein)*(0.78+0.44*grain)*mix(0.32,1.0,smoothstep(0.30,0.56,dark));
  }
  // dark blotches of smoke and spent ground
#ifdef CLEAN
// a world nothing has happened to yet: everything damage could do is a fixed nothing, so the compiler leaves its code out
float airNow(){ return uTe.w; }
#define uTe vec4(-10000.0,0.0,0.0,airNow())
#define uFrost vec4(0.0)
#define uBurnt vec4(0.0)
#define uBulge vec4(0.0)
#define uVac vec2(0.0)
#define uCrack 0.0
#define uFireOn 0.0
#define uScar 0.0
#define uSeaOn 0.0
#define uPeel 0.0
#define uIceN 0
#define uLvN 0
#define uWvN 0
#define uBoN 0
#define uGsN 0
#define uN1 0
#endif
// the cloud over a spot. slow: cloudSlow(there), from the corners of the mesh where there is one to carry it
float shadeOf(vec3 p, Wx w, vec4 slow){ return cloudQuick(p,slow.xyz,w,cloudPreB(p,w,slow.w)); }
#ifndef SLOWAT
#define SLOWAT(p) cloudSlow(p)
#endif
// where this is on the whole world, in its own km. localP+uOff is finer, but starts again with each patch of ground: textures repeat
// across that unseen, noise does not (it left straight seams, up to v92). So: broad patterns from here, anything under 30 m from there
#define WIDE (up*${6371}.0)
vec3 shadeGround(vec2 uv, vec3 N, vec3 up, vec3 localP, float h, float dist, vec3 V, float cut, float burn){
#ifdef GAS
  // bands sliding past each other: the map is carried along by winds that change with latitude, two copies half a cycle apart fading into each other, with curls where the winds shear
  vec3 sat;
  {
    float la=up.z, jet=(sin(la*31.0)*0.6+sin(la*17.0+1.3)*0.4)*0.020*(1.0-la*la), f0=fract(uTime/70.0), f1=fract(uTime/70.0+0.5);
    vec3 cu=vno4(up*vec3(9.0,9.0,26.0)).xyz-0.5, cv=vno4(up*vec3(38.0,38.0,90.0)+cu*2.0).xyz-0.5;
    vec2 cur=(cu.xy*0.006+cv.xy*0.0024)*vec2(1.0,0.45);
    vec2 u0=uv+vec2(jet*(f0-0.5),0.0)+cur*(f0-0.5)*2.0, u1=uv+vec2(jet*(f1-0.5),0.0)+cur*(f1-0.5)*2.0;
    sat=mix(texture(tDay,u0).rgb,texture(tDay,u1).rgb,abs(f0*2.0-1.0));
    if(uGsN>0){
      float st, kp;
      vec3 u2=gasTurn(up,uTime,st,kp);
      if(kp>0.003){
        vec2 du=vec2((atan(u2.y,u2.x)-atan(up.y,up.x))/6.2831853,(asin(clamp(u2.z,-1.0,1.0))-asin(clamp(up.z,-1.0,1.0)))/3.14159265);
        du.x-=floor(du.x+0.5);
        vec3 tw=mix(texture(tDay,u0+du).rgb,texture(tDay,u1+du).rgb,abs(f0*2.0-1.0));
        sat=mix(sat,tw,min(kp*1.3,1.0));
        sat*=mix(vec3(1.0),vec3(0.30,0.20,0.15),st*0.88);
      }
      float e=0.004;
      vec3 g1=normalize(cross(up,abs(up.z)<0.9 ? vec3(0.0,0.0,1.0) : vec3(1.0,0.0,0.0))), g2=cross(up,g1);
      float h0=gasH(up), hx=(gasH(normalize(up+g1*e))-h0)/(e*${6371}.0), hy=(gasH(normalize(up+g2*e))-h0)/(e*${6371}.0);
      N=normalize(N-g1*hx*4.5-g2*hy*4.5);
      sat*=clamp(1.0+h0*0.0026,0.72,1.35);
      cut=max(cut,-h0-105.0);
      }
    sat=pow(sat,vec3(2.2));
    float cl=1.0-smoothstep(1500.0,9000.0,dist);
    if(cl>0.0){
      vec3 q=up*vec3(1.0,1.0,2.6);
      float a=vno(q*420.0+cv*3.0), b=vno(q*1500.0+a*2.0), c=1.0-abs(vno(q*160.0+cu*4.0)*2.0-1.0);
      sat*=mix(vec3(1.0),mix(vec3(0.46,0.36,0.28),vec3(1.16,1.12,1.08),smoothstep(0.25,0.95,0.42*a+0.24*b+0.42*c*c)),cl*0.8);
    }
    float nr=1.0-smoothstep(20.0,400.0,dist);
    if(nr>0.0){
      vec3 q=WIDE;
      float a=vno(q*0.25+uTime*0.01), b=vno(q*0.9+a*2.0);
      sat*=mix(vec3(1.0),mix(vec3(0.62,0.54,0.46),vec3(1.12),smoothstep(0.25,0.75,a*0.65+b*0.35)),nr);
    }
    }
  float water=0.0;
#else
  vec3 sat=texture(tDay,uv).rgb; sat=pow(sat,vec3(2.2)); float water=texture(tWater,uv).r;
  if(uShC.w>0.0){
    if(abs(up.z)<0.99492){
      vec2 m=vec2(atan(up.y,up.x)/6.2831853+0.5,0.5-0.5*log((1.0+up.z)/(1.0-up.z))/6.2831853), q=m-uShC.xy;
      q.x-=floor(q.x);
      q/=uShC.z;
    if(q.x<1.0 && q.y>0.0 && q.y<1.0){
      vec4 t=textureLod(tSharp,q,0.0);
      vec2 e=min(q,1.0-q);
      float k=t.a*uShC.w*smoothstep(0.0,0.06,min(e.x,e.y))*(1.0-water);
      sat=mix(sat,pow(t.rgb,vec3(2.2)),k);
    }
    }
    }
    // land only: the sea is painted by the game, and the tiles' sea is a drawing of the sea floor

#endif
  float seaMask=water, wet=step(1.5,burn);
  burn=min(burn,1.0)*(1.0-wet);
  if(wet>0.5) cut=0.0;    // wet: a hole in the sea bed that the sea has run back into (deform.js)
  water*=step(h,0.004)*max(step(cut,0.02),wet);
  // a sharper satellite picture where one is bundled
  float city=0.0;
  if(HAZY)
  sat*=vec3(0.92,0.70,0.52);

  sat*=uTone;
  if(!AIRLESS && dot(up,uCityAt)>0.9998){
  vec2 cu=vec2((atan(up.y,up.x)-uCity.x)/uCity.y,(0.5*log((1.0+up.z)/(1.0-up.z))-uCity.z)/uCity.w)*0.5+0.5;
  if(cu.x>0.0 && cu.x<1.0 && cu.y>0.0 && cu.y<1.0){ city=smoothstep(0.0,0.05,min(min(cu.x,1.0-cu.x),min(cu.y,1.0-cu.y)));
    sat=mix(sat,pow(texture(tCity,cu).rgb,vec3(2.2))*1.15,city); water*=1.0-city; }
  }
#ifndef GAS
  float iceK=0.0, newSea=0.0, deep=0.0, flood=0.0;   // flood: frozen sea, not snow on land
  vec3 iceC=vec3(0.0);
  if(uTe.x>-9000.0 || uTe.y>0.001 || uTe.z>0.001){
    float g1=vno(up*9.0), g2=vno(up*41.0), g3=vno(up*230.0);
    deep=uTe.x-h;
    newSea=uTe.x>-9000.0 && cut<200.0 ? smoothstep(-0.0015,0.0015,deep) : 0.0;
    if(!AIRLESS){
    newSea*=step(0.0035,h); if(newSea>0.5) water=1.0;
    }
    float edge=mix(1.20,-0.30,uTe.y), land=max(h-max(uTe.x,-12.0),0.0);
    iceK=smoothstep(edge-0.03,edge+0.05,abs(up.z)+(g1-0.5)*0.22+(g2-0.5)*0.10+(g3-0.5)*0.05+min(land*0.028,0.30)-max(newSea,water)*0.05)*step(0.001,uTe.y);
    if(iceK>0.0){
      float d5=dist, c1=abs(vno(up*70.0+g2*2.0)*2.0-1.0), c2=abs(vno(up*420.0+g3*2.0)*2.0-1.0), wetK=max(water,newSea), crk=wetK*max(smoothstep(0.10,0.02,c1),0.7*smoothstep(0.12,0.03,c2)*(1.0-smoothstep(1500.0,9000.0,d5)));
      vec3 wp=localP+uOff;
      float nr=1.0-smoothstep(4.0,60.0,d5), c3=nr>0.0 ? abs(vno(WIDE*0.9+g3)*2.0-1.0) : 1.0;
      crk=max(crk,wetK*nr*0.8*smoothstep(0.10,0.02,c3));
      iceC=mix(mix(vec3(0.70,0.77,0.84),vec3(0.86,0.89,0.92),0.5*g2+0.5*g3),vec3(0.10,0.26,0.36),clamp(crk,0.0,1.0)*0.85);
      iceC*=0.90+0.16*vno(up*2600.0);
      if(iceK>0.5){
        flood=wetK;
        water=0.0;
        newSea=0.0;
      }
      }
    if(uTe.z>0.001 && water<0.5 && newSea<0.5){ // life: from the shores up, thick where it is low and warm, thin and dry further in
      float la=abs(up.z), damp=smoothstep(0.30,0.72,g1*0.55+g2*0.45+0.10-land*0.045), warm=1.0-smoothstep(0.62,0.95,la+(g1-0.5)*0.3), hi=1.0-smoothstep(5.0,13.0,land+g2*4.0), k=smoothstep(0.0,1.0,uTe.z*1.9-land*0.10-g3*0.25-(1.0-damp)*0.55)*warm*hi;
      vec3 grass=mix(vec3(0.115,0.120,0.040),vec3(0.028,0.062,0.018),damp), dry=mix(sat,vec3(0.21,0.165,0.085),0.55);
      float keep=0.65+0.5*clamp(dot(sat,vec3(0.4))*2.2,0.0,1.4);
      vec3 gr=mix(dry,grass*(0.8+0.5*g3)*keep,smoothstep(0.15,0.55,damp+k*0.25)); sat=mix(sat,gr,k*0.96); } }
#else
  const float iceK=0.0, newSea=0.0, flood=0.0; const vec3 iceC=vec3(0.0);
#endif
  vec3 alb=sat; vec3 n=N;
  float near=1.0-smoothstep(4.0,60.0,dist);
#ifdef GAS
  near=0.0;
#endif
  float seamA=1.0;
  vec3 seamE=vec3(0.0);
  if(near>0.0 && water<0.5 && newSea<0.5 && uSeam<=0.0){
    // close up: ground materials from the parallax tool, tinted by the satellite colour
    vec3 wp=localP+uOff; vec3 w=pow(abs(N),vec3(4.0)); w/=w.x+w.y+w.z;
    float slope=1.0-clamp(dot(N,up),0.0,1.0), lum=dot(sat,vec3(0.3,0.6,0.1));
    float bump=dist<7.0 ? (vno(wp*3.0)*0.5+vno(wp*11.0)*0.3)*(1.0-smoothstep(1.0,7.0,dist)) : 0.0;
    float rock=smoothstep(0.10,0.28,slope+bump*0.1);
    float snow=smoothstep(0.0,0.6,h-(5.2-abs(up.z)*3.4)*${1.5.toFixed(1)}+bump*0.8-slope*2.0)+smoothstep(0.6,0.85,lum)*smoothstep(0.75,0.95,min(sat.r,min(sat.g,sat.b))/max(lum,0.01));
    float sand=smoothstep(0.03,0.12,sat.r-sat.b)*smoothstep(0.12,0.25,lum)*(1.0-smoothstep(0.02,0.08,sat.g-sat.r));
    rock*=1.0-city; snow*=1.0-city; sand*=1.0-city;
    if(AIRLESS){
    snow=iceK; sand=1.0-0.75*uTe.z; rock=smoothstep(0.30,0.55,slope+bump*0.1)*0.7;
    if(DUSTY)
    rock=smoothstep(0.16,0.36,slope+bump*0.16)*0.9;

    // regolith everywhere, bare rock on the steep walls
    }
    if(uMm.w>5.5) snow=max(snow,flood);   // a frozen sea is ice, not snow
    float fine=1.0-smoothstep(0.5,5.0,dist);
    vec3 sdm=AIRLESS ? (DUSTY ? vec3(uMl.w,0.6,3.2) : vec3(uMl.w,0.5,2.2)) : vec3(uMl.w,0.8,5.0); float snL=flood>0.5 ? uMm.w : uMl.z;
    float pat=uMp.x<0.0 || sand<=0.0 ? 0.0 : smoothstep(0.52,0.66,vno(WIDE*0.37)*0.62+vno(WIDE*1.9+7.0)*0.26+vno(WIDE*9.0)*0.12); /* where the second drift shows */  ${F.groundAll?"vec4 g=tri(uMl.x,wp*mix(2.0,11.0,fine),w), rk=tri(uMl.y,wp*mix(0.75,6.0,fine),w), sn=tri(snL,wp*1.2,w), sd=tri(sdm.x,wp*mix(sdm.y,sdm.z,fine),w);":`vec4 g=vec4(0.0), rk=vec4(0.0), sn=vec4(0.0), sd=vec4(0.0); { /* v85: each material is looked up only where some of it shows (it used to be all four everywhere, half the cost of the ground) */
      vec3 pg=wp*mix(2.0,11.0,fine), pr=wp*mix(0.75,6.0,fine), pn=wp*1.2, pd=wp*mix(sdm.y,sdm.z,fine); bool bare=snow<1.0 || rock>0.0;
      vec3 wt=w/max(dot(w,step(vec3(0.005),w)),1e-4); if(bare) g=triG(uMl.x,pg,wt); if(rock>0.0) rk=triG(uMl.y,pr,wt); if(snow>0.0) sn=flood>0.5 ? triG2(snL,pn*2.5,wt,smoothstep(0.42,0.58,vno(WIDE*1.7)*0.7+vno(WIDE*7.0)*0.3)) : triG(snL,pn,wt); if(sand>0.0 && bare){ if(pat<1.0) sd=triG(sdm.x,pd,wt); if(pat>0.0){ vec4 s2=triG(uMp.x,pd*0.83+0.31,wt); s2.rgb*=pow(uMm.z/uMp.y,0.4545); sd=mix(sd,s2,pat); } } }`} if(AIRLESS && !DUSTY) sd*=vec4(vec3(0.95),0.6);   // drifted dust, regolith or sand










    g.rgb=pow(g.rgb,vec3(2.2)); rk.rgb=pow(rk.rgb,vec3(2.2)); sn.rgb=pow(sn.rgb,vec3(2.2)); sd.rgb=pow(sd.rgb,vec3(2.2));
    if(flood>0.5 && uMm.w>5.5) sn.rgb=mix(iceC,sn.rgb*2.0,0.6);
    if(AIRLESS){
    sd.rgb=vec3(dot(sd.rgb,vec3(0.3,0.5,0.2))); rk.rgb=vec3(dot(rk.rgb,vec3(0.3,0.5,0.2)));
    }
    // the satellite colour stays in charge; the materials add grain, and rock and snow bring their own colour
    float gl=dot(g.rgb,vec3(0.333))/uMm.x, sl=dot(sd.rgb,vec3(0.333))/uMm.z, rl=dot(rk.rgb,vec3(0.333))/uMm.y;
    sat=mix(sat,iceC,iceK); vec3 det=sat*mix(mix(0.72+0.28*gl,0.7+0.3*sl,sand),1.0,0.3);
    det=mix(det, mix(vec3(0.16,0.14,0.13),sat,
      (AIRLESS ? 0.85 : 0.35)




      )*(0.45+0.55*rl), rock*0.85);
    det=mix(det, sn.rgb*1.05, clamp(snow,0.0,1.0)*(1.0-rock*0.5));
    det*=0.8+0.4*vno(WIDE*0.6);
    alb=mix(sat,det,near*0.9*(1.0-0.92*city));
    float hd=mix(mix(mix(0.6,g.a,uMp.z),rk.a,rock),sn.a,clamp(snow,0.0,1.0));
    vec3 dpx=dFdx(localP), dpy=dFdy(localP), r1=cross(dpy,N), r2=cross(N,dpx); float dj=dot(dpx,r1);
    n=normalize(abs(dj)*N-0.006*near*sign(dj)*(dFdx(hd)*r1+dFdy(hd)*r2));
    // and within a few kilometres, real relief: the leading material is marched for parallax, with its own shadows
    float pk=(1.0-smoothstep(1.2,5.0,dist))*(1.0-city);
    if(DUSTY)
    pk*=mix(0.38,1.0,rock);

    if(pk>0.01){
      float gLay=snow>0.5 ? snL : rock>0.45 ? uMl.y : sand>0.5 ? (pat>0.5 ? uMp.x : uMl.w) : uMl.x;
      Rk gp=gndMat(wp,N,V,uSun,gLay,gLay==uMl.y ? 4.0 : 7.0,0.075);
      float gk=pk*(gLay==uMl.x ? 0.4*uMp.z : gLay==uMp.x ? 0.45 : 1.0);
      if(sand>0.5) gk*=mix(1.0,smoothstep(0.0,0.35,abs(pat-0.5)),step(0.001,pat)*step(rock,0.45)*step(snow,0.5));
      n=normalize(mix(n,gp.n,gk*0.85));
      alb*=mix(1.0,(0.45+0.55*gp.sh)*(0.55+0.85*gp.h),gk);
      }
      // strong on rock and sand, gentle on grass
  }
#ifndef GAS
  if(uSeam>0.0){
    /* the comet (v96). Its map gives the big blocks: how deep the gaps are, their light, how much sky they see. The stone itself is rock-smasher's, with
       parallax, in sizes that follow the distance: two at a time, fading into each other, so it is as sharp from the ground as from space */
    vec3 gm=texture(tNight,uv).rgb;
    vec2 tx=vec2(1.0/2048.0,1.0/1024.0);
    float cl=max(sqrt(1.0-up.z*up.z),0.05), rr=1.0+h/${6371}.0, bf=smoothstep(60.0,900.0,dist);
    if(bf>0.0){
      float gx=texture(tNight,uv+vec2(tx.x,0.0)).g-texture(tNight,uv-vec2(tx.x,0.0)).g, gy=texture(tNight,uv+vec2(0.0,tx.y)).g-texture(tNight,uv-vec2(0.0,tx.y)).g;
      vec3 ea=normalize(vec3(-up.y,up.x,1e-5)), no=cross(up,ea);
      n=normalize(n-(ea*gx/(cl*2.0*6.2831853/2048.0)+no*gy/(2.0*3.14159265/1024.0))/(3.5*rr)*0.55*bf);
    }
    vec3 P=up*(${6371}.0+h);
    float warm=0.0, lv=log2(max(dist,0.02)*0.16), k0=floor(lv), a=smoothstep(0.44,0.56,lv-k0), sh=0.0, hh=0.0;
    vec3 ra=vec3(0.0), rn=vec3(0.0);
    for(int i=0;i<2;i++){
      float wt=i==0 ? 1.0-a : a;
      if(wt<=0.004) continue;
      float tl=exp2(-(k0+float(i)));
      vec3 q=tl>0.0156 ? localP+uOff : P;
      float v1=vno(P*tl*0.31), v2=vno(P*tl*0.083+4.0), em=smoothstep(0.50,0.62,v2+0.25*(v1-0.5))*(1.0-smoothstep(300.0,1500.0,dist));
      Rk r=rkMat(q+float(i)*0.37,n,V,uSun,em>0.02 ? 0.0 : 5.0,tl,0.085); // near the ground some of it is crust that still glows in its cracks
      ra+=mix(r.alb,vec3(0.030),em>0.02 ? max(r.hot,0.35) : 0.0)*(0.45+0.75*v1+0.35*v2)*wt;
      warm+=r.hot*em*wt;
      rn+=r.n*wt;
      sh+=r.sh*wt;
      hh+=r.h*wt;
    }
    n=normalize(mix(n,rn,0.80));
    float g=dot(ra,vec3(0.333))/0.022;
    alb=sat*sat*(4.6/(0.30+dot(sat,vec3(4.6))))*(0.45+0.60*min(g,2.2))*(0.35+0.65*sh)*(0.6+0.6*hh);
    seamA=gm.b*(0.55+0.45*hh);
    float hot=pow(gm.r,1.6)*(0.75+0.5*vno(up*60.0+uTime*0.10));
    seamE=(vec3(1.0,0.34,0.05)*hot*4.5+vec3(1.0,0.66,0.22)*hot*hot*13.0)*(0.55+0.45*hh)*(1.0-smoothstep(0.05,0.5,uCrack));
    seamE+=(vec3(1.0,0.30,0.04)*warm*0.9+vec3(1.0,0.62,0.20)*warm*warm*2.2)*(1.0-smoothstep(0.05,0.5,uCrack));
    vec3 H=normalize(uSun+V);
    float sp=pow(max(dot(n,H),0.0),38.0)*max(dot(n,uSun),0.0)*sh*gm.b;
    seamE+=(vec3(0.30,0.42,0.70)*0.30+sat*2.0)*sp;
  }
  if(AIRLESS && uSeam<=0.0)
  {
    float w0=max(dist*0.05,0.004), k=log2(w0), a=fract(k), s0=exp2(floor(k));
    vec3 q=up*${6371}.0;
    vec3 b=vec3(0.0); // three sizes that follow the distance and fade into each other; the smallest need the ground's own finer position
    vec3 q1=localP+uOff;
#define PIT(sz) pits(((sz)<0.03 ? q1 : q)/(sz)+3.1)
    b+=PIT(s0)*(1.0-a)+PIT(s0*2.0)+PIT(s0*4.0)*a;
    b-=up*dot(b,up);
    n=normalize(n+b*PITS*(1.0-smoothstep(3000.0,14000.0,dist)));
    alb*=1.0+0.10*dot(b,b);
    }
#endif
  if(iceK>0.0 && near<1.0) alb=mix(alb,iceC,iceK*(1.0-near*0.8)*(1.0-0.55*smoothstep(0.25,0.6,1.0-dot(n,up))));
  // deformed ground: broken rock in layers, scoria and lava textures up close, a molten band and the stone core far down
  float rag=smoothstep(60.0,900.0,dist), molten=0.0, cutK=mix(smoothstep(0.004,0.06,cut),cut>1.0 && rag>0.0 ? smoothstep(1.0,5.0,cut-9.0*vno(up*55.0)-5.0*vno(up*190.0)) : 0.0,rag), // seen from high up, the edge of open ground is broken by noise
     rkHot=0.0, farHot=0.0; vec3 rkSpec=vec3(0.0);
#ifndef CLEAN
  if(cutK>0.0 || burn>0.01){
    float depth=cut/${6371}.0, band=0.5+0.5*sin(cut*2.6+vno(up*900.0)*4.0);
    vec3 rock=mix(vec3(0.20,0.15,0.11),vec3(0.075,0.062,0.058),band)*(0.75+0.5*vno(up*2600.0));
    if(near>0.0){ vec3 wp=localP+uOff; vec3 w=pow(abs(N),vec3(4.0)); w/=w.x+w.y+w.z; float fineK=1.0-smoothstep(0.5,5.0,dist);
      // rock-smasher materials with parallax (pom.js): floors pool into plates of magma crust, walls are basalt, with breccia near the rim
      float flat_=smoothstep(0.75,0.95,dot(N,up)), lay=flat_>0.5 ? 0.0 : (cut<1.2+vno(WIDE*0.8)*1.5 ? 6.0 : 5.0);
      Rk rk=rkMat(wp,N,V,uSun,lay,mix(0.35,2.4,fineK),0.08);
      rock=mix(rock,rk.alb*(0.35+0.65*rk.sh)*mix(1.0,0.75,flat_),near*cutK); n=normalize(mix(n,rk.n,near*cutK));
      rkHot=rk.hot*near*cutK;
      vec3 Hh=normalize(uSun+V);
      rkSpec=vec3(1.0,0.95,0.9)*step(0.93,rk.spark)*pow(max(dot(normalize(rk.n+0.4*(vec3(fract(rk.spark*17.3),fract(rk.spark*71.9),fract(rk.spark*33.7))-0.5)),Hh),0.0),300.0)*14.0*rk.sh*near*cutK*(1.0-rk.hot);
      }
    // from high up and from orbit: the same layers of rock-smasher material as on the broken pieces, at planet scale
    float farK=(1.0-near)*cutK; if(farK>0.01){ float nz=vno(up*22.0); float lay=depth>0.30+0.08*nz ? 1.0 : depth>0.045+0.05*nz ? 0.0 : 5.0;
      Rk rk=rkMat(up*(1.0-depth),N,V,uSun,lay,mix(26.0,9.0,smoothstep(800.0,5000.0,dist)),0.07);
      float lumR=dot(rk.alb,vec3(0.33)), quiet=smoothstep(400.0,2500.0,dist)*(1.0-rk.hot);
      rk.alb*=mix(1.0,min(1.0,0.055/max(lumR,1e-3)),quiet);
      rk.n=normalize(mix(rk.n,N,quiet*0.55)); // pale grains smaller than a pixel would show as white specks
      rock=mix(rock,rk.alb*(lay<0.5 ? 1.0-0.8*rk.hot : 1.0)*(0.35+0.65*rk.sh)*mix(vec3(1.7),vec3(2.6,2.1,1.7)*(0.6+0.8*vno(up*48.0)),step(4.5,lay)),farK);
      n=normalize(mix(n,rk.n,farK*0.9));
      rkHot=max(rkHot,rk.hot*farK*smoothstep(0.02,0.16,depth));
      farHot=farK*clamp(0.25+depth*2.2,0.0,1.0);
      }
    float coreK=smoothstep(0.455,0.475,depth); molten=smoothstep(0.40,0.44,depth);
    if(uSeam>0.0){
      coreK=molten=0.0; // no heart and no melt in it, however deep the hole: dark rock with a little gold
      farHot*=0.12;
    }
    rock=mix(rock,vec3(0.055,0.022,0.014),max(coreK,molten*0.8));
    n=normalize(mix(n,N,molten*0.8)); // this deep it is all melt, like the core itself
#ifdef GAS
    {
      float lay=smoothstep(0.0,0.10,depth), rl=vno(up*70.0+uTime*0.03)*0.6+vno(up*260.0-uTime*0.05)*0.4;
      rock=mix(sat*vec3(0.55,0.42,0.33),vec3(0.05,0.022,0.012),lay)*(0.5+0.9*rl);
      n=N;
      rkSpec=vec3(0.0);
      rkHot=0.0;
      farHot=smoothstep(0.05,0.30,depth)*smoothstep(0.35,0.75,rl);
    }
    // torn-open cloud: darker decks below, then the heat of the deep
#endif
    alb=mix(alb,alb*0.16,clamp(burn,0.0,1.0)*0.88*(0.55+0.45*vno(up*1500.0)));   // scorched ground around the hole
    alb=mix(alb,rock,cutK);
    if(seaMask>0.5 && cut>0.05){
      float fall=1.0-smoothstep(14.0,70.0,cut+18.0*(vno(up*60.0)-0.5)), run=vno(up*90.0+vec3(0.0,uTime*0.2,cut*0.06-uTime*0.8))*0.6+vno(up*420.0+vec3(uTime*0.3,0.0,cut*0.1-uTime*1.1))*0.4;
      vec3 pour=mix(vec3(0.008,0.035,0.080),vec3(0.36,0.45,0.52),smoothstep(0.40,0.85,run)*smoothstep(2.0,45.0,cut));
      alb=mix(alb,pour,fall);
      n=normalize(mix(n,N,fall));
      rkHot*=1.0-fall;
      farHot*=1.0-fall;
    }
    }
    // the sea pours over the rim
#endif
  float farHotK=smoothstep(0.0,0.3,farHot);                         // open rock does not go black with char
  float ndl=dot(n,uSun), day=smoothstep(-0.12,0.22,ndl);
  vec3 sL=sunAt(up*(${6371}.0+h),uSun);
  float sA=dot(sL,vec3(0.3334));
  day*=min(sA,1.3);   // sL: the sunlight that gets here (light.js)
  float cs=gShade; vec3 sunCol, col;
#ifdef GAS




  if(uRing.z>0.5)
  {
    float t=-up.z/(abs(uSun.z)<1e-3 ? 1e-3 : uSun.z);
    if(t>0.0){
      float r=length(up+uSun*t);
      if(r>uRing.x && r<uRing.y) cs*=1.0-0.86*texture(tRing,vec2((r-uRing.x)/(uRing.y-uRing.x),0.5)).a;
    }
  }
  // the rings' shadow


  sunCol=vec3(1.0,0.97,0.93)*sL; float wr=max(dot(normalize(mix(n,up,uGsN>0 ? 0.12 : 0.35)),uSun)*0.86+0.14,0.0);
  col=alb*(sunCol*wr*1.25*cs*smoothstep(-0.10,0.10,dot(up,uSun))+vec3(0.055,0.06,0.07)*day);
#else
  if(AIRLESS){
  if(uTe.w>0.3 && uCov>0.03){
    vec3 sp=normalize(up+uSun*0.0012); vec4 slow=SLOWAT(sp);
    cs*=1.0-0.55*(uTe.w-0.3)/0.7*smoothstep(0.32,0.75,shadeOf(sp,wxAt(sp),slow));
  }
  if(HAZY){
  sunCol=vec3(1.0,0.74,0.48)*sL; float hz=smoothstep(-0.15,0.35,dot(up,uSun));
  col=alb*(sunCol*(0.35+0.65*max(dot(n,normalize(uSun+up)),0.0))*hz*0.60+vec3(0.05,0.028,0.012)*hz*sA);   // light that has come through the clouds: from everywhere at once, and orange
  } else if(DUSTY){
  sunCol=mix(vec3(0.95,0.72,0.55),vec3(1.0,0.93,0.84),smoothstep(0.0,0.4,dot(up,uSun)))*sL;
  sunCol=mix(sunCol,mix(vec3(1.0,0.42,0.18),vec3(1.0,0.96,0.9),smoothstep(0.0,0.35,dot(up,uSun)))*sL,uTe.w);
  col=alb*(sunCol*max(ndl,0.0)*1.85*cs*smoothstep(-0.02,0.06,dot(up,uSun))+mix(vec3(0.21,0.135,0.085),vec3(0.10,0.14,0.22),uTe.w)*day);   // the dusty sky lights the shadows
  } else {
  sunCol=mix(vec3(1.0,0.98,0.95),mix(vec3(1.0,0.42,0.18),vec3(1.0,0.96,0.9),smoothstep(0.0,0.35,dot(up,uSun))),uTe.w)*sL;
  col=alb*(sunCol*max(ndl,0.0)*2.3*cs*(uSeam>0.0 ? 1.0 : smoothstep(-0.02,0.03,dot(up,uSun)))*(1.0-0.17*uTe.w)*mix(1.0,seamA,0.7)+uFill*seamA*(uSeam>0.0 ? mix(vec3(17.0,12.0,9.0),vec3(1.0),smoothstep(-1.0,8.0,log2(max(dist,0.01)*0.1))) : vec3(1.0))+vec3(0.10,0.14,0.22)*day*uTe.w); // no air: hard light, black shadows, a trace of earthshine (at the comet, the light of its own bright gas)
  }
  } else {
  // cloud shadow
  if(dot(up,uSun)>-0.02 && (ndl>0.0 || water>0.0) || uLvN>0 || uWvN>0 || uIceN>0 || uFrost.w>0.0) /* v85: on the night side, and on slopes facing away, there is no sunlight for a cloud to take */ {
    vec3 sp=normalize(up+uSun*0.0012); vec4 slow=SLOWAT(sp);
    Wx wx=wxAt(sp);
    cs*=1.0-0.55*smoothstep(0.32,0.75,shadeOf(sp,wx,slow));
  }
  sunCol=mix(vec3(1.0,0.42,0.18),vec3(1.0,0.96,0.9),smoothstep(0.0,0.35,dot(up,uSun)))*sL;
  col=alb*(sunCol*max(ndl,0.0)*1.9*cs*smoothstep(-0.02,0.1,dot(up,uSun))+vec3(0.10,0.14,0.22)*day);
  }
#endif
#ifndef GAS
  if(AIRLESS){
  { float nightT=1.0-day; col+=alb*vec3(0.62,0.76,1.0)*0.010*uTe.w*nightT; }
  if(newSea>0.5){ // a sea the player has made: how deep it is here is known, so shallows are real shallows
    vec3 sp=localP+uOff;
    float w1=1.0-smoothstep(1.0,14.0,dist), w3=smoothstep(30.0,300.0,dist), w2=smoothstep(0.5,6.0,dist)*(1.0-smoothstep(40.0,220.0,dist));
    vec3 wv=vec3(0.0);
    if(w1>0.0){
      float ph=vno(sp*4.0)*5.0+vno(sp*13.0+uTime*0.1)*2.5;
      const vec3 D1=vec3(0.71,0.55,0.44), D2=vec3(-0.42,0.80,-0.43), D3=vec3(0.35,-0.52,0.78), D4=vec3(0.86,-0.32,-0.40);
      vec4 k4=vec4(52.0,90.0,141.0,224.0), f4=1.0-smoothstep(vec4(350.0),vec4(900.0),k4*dist);
      wv+=D1*cos(dot(sp,D1)*k4.x+uTime*0.7+ph)*0.055*f4.x+D2*cos(dot(sp,D2)*k4.y+uTime*0.95+ph*1.3)*0.05*f4.y+D3*cos(dot(sp,D3)*k4.z+uTime*1.2-ph)*0.045*f4.z+D4*cos(dot(sp,D4)*k4.w+uTime*1.5+ph*1.7)*0.04*f4.w;
      }
    if(w2>0.0) wv+=w2*0.09*(vno4(sp*5.0+vec3(uTime*0.12,uTime*0.1,0.0)).xyz-0.5);
    wv+=w3*0.05*(vno4(up*900.0+vec3(uTime*0.03,0.0,-uTime*0.03)).xyz-0.5);
    vec3 wn=normalize(up+wv), hv=normalize(uSun+V);
    float fr=0.02+0.98*pow(1.0-max(dot(wn,V),0.0),5.0), sunUp=max(dot(up,uSun),0.0), sh=exp(-deep*1.7), foam=smoothstep(0.05,0.0,deep-0.02*vno(up*3000.0+uTime*0.3))*(1.0-smoothstep(20.0,120.0,dist));
    vec3 body=mix(vec3(0.004,0.022,0.055)*(0.75+0.6*vno(up*7.0)),vec3(0.03,0.15,0.17),sh);
    body=mix(body,sat*0.45+vec3(0.0,0.04,0.045),exp(-deep*14.0)*0.7);
    body=mix(body,vec3(0.7,0.75,0.78),max(foam*0.6,w1*smoothstep(0.80,0.95,vno(sp*9.0+vec3(uTime*0.25,0.0,0.0))*0.6+vno(sp*60.0+uTime*0.8)*0.5)*0.4));
    col=body*(sunCol*sunUp*1.9*cs+vec3(0.10,0.15,0.24)*day);
    vec3 skyC=mix(vec3(0.02),mix(vec3(0.30,0.48,0.75),vec3(0.75,0.45,0.30),1.0-smoothstep(0.0,0.35,dot(up,uSun))),uTe.w)*day;
    col=mix(col,skyC*0.7,fr*mix(0.9,0.5,w3));
    float gl=pow(max(dot(wn,hv),0.0),mix(900.0,70.0,w3));
    col+=sunCol*gl*mix(7.0,0.22,w3)*cs*step(0.0,dot(up,uSun));
    }
  }
#endif
#ifndef GAS
  if(!AIRLESS){
  if(water>0.5){ // the sea: deep blue, lighter over shelves, with waves at three sizes and the sun broken up by them
    vec3 sp=localP+uOff;
    float w1=1.0-smoothstep(1.0,14.0,dist), w2=smoothstep(0.5,6.0,dist)*(1.0-smoothstep(40.0,220.0,dist)), w3=smoothstep(30.0,300.0,dist);
    vec3 wv=vec3(0.0);
    if(w1>0.0){
      float ph=vno(sp*4.0)*5.0+vno(sp*13.0+uTime*0.1)*2.5;                                                       // trains of waves from five directions, 17 to 120 m long, their crests bent by noise
      const vec3 D1=vec3(0.71,0.55,0.44), D2=vec3(-0.42,0.80,-0.43), D3=vec3(0.35,-0.52,0.78), D4=vec3(0.86,-0.32,-0.40), D5=vec3(-0.61,-0.33,0.72);
      vec4 k4=vec4(52.0,90.0,141.0,224.0), f4=1.0-smoothstep(vec4(350.0),vec4(900.0),k4*dist);
      wv+=D1*cos(dot(sp,D1)*k4.x+uTime*0.7+ph)*0.055*f4.x+D2*cos(dot(sp,D2)*k4.y+uTime*0.95+ph*1.3)*0.05*f4.y+D3*cos(dot(sp,D3)*k4.z+uTime*1.2-ph)*0.045*f4.z+D4*cos(dot(sp,D4)*k4.w+uTime*1.5+ph*1.7)*0.04*f4.w
        +D5*cos(dot(sp,D5)*370.0+uTime*2.0+ph*2.1)*0.035*(1.0-smoothstep(350.0,900.0,370.0*dist)); }
    if(w2>0.0) wv+=w2*0.09*(vno4(sp*5.0+vec3(uTime*0.12,uTime*0.1,0.0)).xyz-0.5);
    if(w3>0.0) wv+=w3*0.05*(vno4(up*900.0+vec3(uTime*0.03,0.0,-uTime*0.03)).xyz-0.5);
    float tsF=0.0, tsH=0.0;
    if(uSeaOn>0.5){
      const vec2 tx=vec2(1.0/512.0,1.0/256.0);
      vec4 S0=0.125*(texture(tSea,uv+tx*0.5)+texture(tSea,uv-tx*0.5)+texture(tSea,uv+vec2(tx.x,-tx.y)*0.5)+texture(tSea,uv+vec2(-tx.x,tx.y)*0.5)+texture(tSea,uv+vec2(tx.x*1.5,0.0))+texture(tSea,uv-vec2(tx.x*1.5,0.0))+texture(tSea,uv+vec2(0.0,tx.y*1.5))+texture(tSea,uv-vec2(0.0,tx.y*1.5))); /* four cells round the spot: a hard hit leaves the grid ringing cell against cell, which showed as a chequered sea */
      float cl=max(length(up.xy),0.05), gx=(texture(tSea,uv+vec2(tx.x,0.0)).r-texture(tSea,uv-vec2(tx.x,0.0)).r)/cl, gy=texture(tSea,uv+vec2(0.0,tx.y)).r-texture(tSea,uv-vec2(0.0,tx.y)).r;
      vec3 E=vec3(-up.y,up.x,0.0)/cl, Nn=cross(up,E);
      wv-=(E*gx+Nn*gy)*1.6;
      tsH=S0.r;
      float web=vno(up*150.0+uTime*0.12)*0.55+vno(up*560.0-uTime*0.2)*0.45, w5=1.0-smoothstep(20.0,160.0,dist);
      if(w5>0.0) web=mix(web,abs(vno(sp*vec3(1.1)+uTime*0.15)*2.0-1.0)*0.6+abs(vno(sp*4.7-uTime*0.3)*2.0-1.0)*0.4,w5*0.8);
      tsF=clamp(S0.b*1.2,0.0,1.0)*smoothstep(0.75-0.36*S0.b,1.05-0.36*S0.b,web+0.25); /* never a solid sheet: even the thickest foam keeps its web, or the grid's cells show */
      /* foam in a web, thinning as it dies */
    }
    // tsunamis (sea.js)
    vec3 wn=normalize(up+wv), hv=normalize(uSun+V); float fr=0.02+0.98*pow(1.0-max(dot(wn,V),0.0),5.0), sunUp=max(dot(up,uSun),0.0);
    float coast=0.0;
    if(textureLod(tWater,uv,5.0).r<0.998) /* open sea all round, as most of it is: no coast to look for */
    for(int i=0;i<4;i++){
      float a=float(i)*1.5708+0.4;
      vec2 q=vec2(cos(a)/max(0.25,length(up.xy)),sin(a)*2.0);
      coast+=1.0-texture(tWater,uv+q*0.0018).r;
    }
    float shelf=clamp(coast/2.4,0.0,1.0)*(0.75+0.5*vno(up*160.0));
    if(newSea>0.0) shelf=mix(shelf,exp(-deep*1.6)*0.8,newSea); /* the map has no depths, so shallows are where land is near */
    vec3 body=mix(vec3(0.004,0.020,0.055)*(0.75+0.6*vno(up*7.0)),vec3(0.03,0.16,0.19),shelf*(1.0-wet));
    float churn=wet<=0.0 ? 0.0 : wet*0.4*smoothstep(0.4,0.8,vno(FA*up*90.0+uTime*0.12)*0.7+vno(FB*up*230.0-uTime*0.1)*0.4); /* turned two ways, so the noise's own grid does not show as squares */
    body=mix(body,vec3(0.5,0.6,0.62),churn);            // where the sea has just closed over a hole it stays white for a while
    body=mix(body,vec3(0.03,0.21,0.23),clamp(tsH*1.35,0.0,0.65));
    body=mix(body,vec3(0.72,0.78,0.80),clamp(tsF,0.0,0.85));   // a crest is green and see-through, then breaks
    body*=1.0-clamp(-tsH*1.6,0.0,0.6);   // troughs are dark
    float cap=w1<=0.0 ? 0.0 : w1*smoothstep(0.80,0.95,vno(sp*9.0+vec3(uTime*0.25,0.0,0.0))*0.6+vno(sp*60.0+uTime*0.8)*0.5)*0.5;
    body=mix(body,vec3(0.7,0.75,0.78),cap); // whitecaps
    col=body*(sunCol*sunUp*1.9*cs+vec3(0.10,0.15,0.24)*day);
    vec3 skyC=mix(vec3(0.30,0.48,0.75),vec3(0.75,0.45,0.30),1.0-smoothstep(0.0,0.35,dot(up,uSun)))*day;
    col=mix(col,skyC*0.7,fr*mix(0.9,0.5,w3));
    float gl=pow(max(dot(wn,hv),0.0),mix(900.0,70.0,w3)); col+=sunCol*gl*mix(7.0,0.22,w3)*cs*step(0.0,dot(up,uSun));
    if(w1>0.0) col+=sunCol*(w1*step(0.985,vno(sp*240.0+uTime*3.0))*pow(max(dot(up,hv),0.0),24.0))*14.0*cs; }
  if(uSeaOn>0.5 && water<0.5 && cut<0.02){
    float hi=texture(tSea,uv).a;
    if(hi>0.01){
      float lim=hi*0.55, k=(1.0-smoothstep(lim*0.55,lim,h+0.05*vno(up*400.0)))*smoothstep(0.01,0.06,hi); // the wave runs over low land: brown water, white at its edge
    float fr=smoothstep(lim*0.35,lim*0.8,h)*0.7+0.5*smoothstep(0.55,0.8,vno(up*300.0+uTime*0.2));
    vec3 mud=mix(vec3(0.085,0.075,0.055),vec3(0.55,0.56,0.54),clamp(fr,0.0,1.0));
    col=mix(col,mud*(sunCol*max(dot(up,uSun),0.0)*1.9*cs+vec3(0.08,0.11,0.16)*day),k*0.92);
    }
    }
  col+=mix(alb,vec3(0.02,0.03,0.05),water)*(vec3(0.62,0.76,1.0)*max(dot(n,MOONDIR),0.0)*0.040+vec3(0.004,0.005,0.008))*(1.0-day);   // moonlight and starlight
  if(water>0.5) col+=vec3(0.62,0.76,1.0)*pow(max(dot(n,normalize(MOONDIR+V)),0.0),60.0)*0.05*(1.0-day)*step(0.0,dot(up,MOONDIR));
  // city lights on the night side
  float night=max(1.0-smoothstep(-0.15,0.05,dot(up,uSun)),1.0-smoothstep(0.04,0.30,sA));

  {
    float nl=night>0.0 ? pow(max(texture(tNight,uv).r-0.20,0.0)*1.25,1.25)*1.3*night*(1.0-iceK) : 0.0;
    if(nl>0.003 && uBoN>0) nl*=lampsOn(up);
    nl*=1.0-smoothstep(0.02,0.35,uCrack);
    float cl=1.0-smoothstep(40.0,400.0,dist);
    if(cl>0.0 && nl>0.003){
      vec3 q=localP+uOff;
      float d1=vno(q*7.0), d2=vno(q*23.0+3.0), st=max(1.0-abs(vno(q*2.3)*2.0-1.0)*9.0,0.0)*0.35;
      nl=mix(nl,nl*(0.012+0.75*pow(d2,7.0)*(1.0-smoothstep(2.0,40.0,dist))+0.22*pow(d1,4.0)+0.10*st),cl)*step(water,0.5);
    }
    col+=vec3(1.0,0.72,0.38)*nl*1.6;
  }
  // close up they break into streets and windows
  }
#endif
  if(uSeam>0.0){
    col+=seamE*(1.0-smoothstep(0.0,0.05,cut));
  }
  // a world whose seams give their own light (the comet). Up to v74 this sat inside the part left out for worlds without air, so it never ran
  if(uLpC[0].b>0.0 || uLpC[1].b>0.0 || uLpC[2].b>0.0) col+=mix(alb,vec3(0.05,0.07,0.09),water)*lamps(uTurn*(-V*dist*uBs.x),uTurn*n);   // the ship's engines and burning meteors light the land
  if(DUSTY && !HAZY)
  {
    float far=smoothstep(60.0,700.0,dist), by=0.0;
    for(int i=0;i<3;i++) by=max(by,step(length(up-uSto[i].xyz),uSto[i].w*1.6)); // no storm reaches this far, however torn its edge
    if(far>0.0 && by>0.0){
      vec3 q=up*vec3(9.0,9.0,12.0);
      float a=vno(q+vec3(uTime*0.02,0.0,0.0)), b=vno(q*4.3+a*2.5-vec3(0.0,uTime*0.05,0.0)), e=vno(q*17.0+b*2.0+uTime*0.04);
      float s=stormAt(up,(a-0.5)*0.75+(b-0.5)*0.35)*(1.0-uTe.w);
      if(s>0.0){
        float puff=0.45+0.55*b+0.35*(e-0.5);
        col=mix(col,vec3(0.62,0.40,0.235)*(sunCol*max(dot(up,uSun)+0.10*(b-e),0.0)*1.15+vec3(0.02))*(0.30+1.05*puff),clamp(s*(0.62+0.9*puff),0.0,0.97)*far);
      }
    }
  }
  // a dust storm from above

#ifdef GAS
  if(cut>60.0){
    float dp=cut/${6371}.0, a=vno(up*19.0+vec3(0.0,uTime*0.05,uTime*0.03)), b=1.0-abs(vno(up*52.0+a*4.0-uTime*0.06)*2.0-1.0), k=smoothstep(0.035,0.30,dp)*(0.10+1.25*a*a*b);
    emit(col,mix(vec3(0.75,0.10,0.012),vec3(2.1,0.80,0.15),min(k*1.3,1.0))*k*1.5);
  }
  // the heat of the deep, shining up through the pit
  for(int i=0;i<2;i++) if(uBolt[i].w>0.004){
    float d=length(up-uBolt[i].xyz);
    col+=vec3(0.75,0.80,1.0)*uBolt[i].w*(exp(-d*d*1500.0)*1.8+exp(-d*d*130.0)*0.4)*(0.4+1.2*vno(up*90.0))*(1.0-0.85*day);
  }
#endif
  if(molten>0.0){
    float m1=vno(up*26.0+vec3(0.0,uTime*0.05,0.0)), m2=1.0-abs(vno(up*60.0+m1*3.0-uTime*0.08)*2.0-1.0), mh=clamp(0.25+0.55*m1+0.55*m2*m2-0.2*vno(up*170.0),0.0,1.2);
    emit(col,mix(vec3(0.55,0.05,0.005),vec3(2.6,0.95,0.13),mh*mh)*molten);
  }
  // heat: fresh craters glow with slowly flowing lava and throw firelight on the ground around them
  float hot=0.0, fireLight=0.0;
#ifndef CLEAN
  for(int i=0;i<${wi};i++){
    float heat=uCrH[i].x;
    if(heat<0.004) break; /* the hottest come first */
    vec4 c=uCr[i];
    float t=length(up-c.xyz)/c.w; if(t>4.0) continue;
    float flow=vno(up*(3.0/c.w)+vec3(0.0,uTime*0.05,uTime*0.11))*vno(up*(11.0/c.w)-vec3(uTime*0.17,0.0,uTime*0.07));
    float floorK=smoothstep(1.0,0.45,t), wallK=smoothstep(1.2,0.85,t)*(1.0-floorK);
    float vein=smoothstep(0.10,0.26,flow);                                  // lava runs in channels across dark crust
    hot+=heat*(floorK*(0.10+1.1*vein)+wallK*0.35*vein)*(0.2+0.8*cutK);
    fireLight+=heat*exp(-t*t*0.6)*(0.75+0.25*sin(uTime*6.0+t*5.0)); }
#endif
  hot=min(hot,1.4)*(1.0-0.93*wet)*(uSeam>0.0 ? 0.25 : 1.0);
  fireLight*=1.0-0.6*wet;
  float crK=max(clamp(hot,0.0,1.0),farHot);
  if(uSeam>0.0) rkHot*=0.3;
  hot*=1.0-0.65*rag*cutK; // from orbit the glow comes from the cracks between the plates, not a flat fill
  emit(col,mix(vec3(1.5,0.3,0.03),vec3(5.0,2.6,0.6),rkHot*crK)*rkHot*(0.12+1.1*crK));
  col+=rkSpec*max(dot(n,uSun),0.0); // molten cracks between the plates, and glints
  emit(col,mix(vec3(1.3,0.22,0.03),vec3(2.2,1.0,0.25),clamp(hot,0.0,1.0))*hot*0.4);
  col+=alb*vec3(1.0,0.38,0.1)*min(fireLight,1.5)*0.3;                       // firelight on the ground around
  if(uWvN>0) wavesOver(col,up,water,cs);
  if(uFireOn>0.5){
    // spreading fire and the char it leaves (the simulation is a coarse grid; noise bends the lookup so fronts are ragged, never square)
    vec3 wd=normalize(up+(vno4(up*40.0).xyz-0.5)*0.035+(vno4(up*600.0).xyz-0.5)*0.0035+(dist<4000.0 ? (vno4(up*9000.0).xyz-0.5)*0.0003 : vec3(0.0))); // the last is 2 km of wander: less than a pixel from further out
    vec2 fuv=vec2(atan(wd.y,wd.x)/6.2831853+0.5,asin(clamp(wd.z,-1.0,1.0))/3.14159265+0.5); const vec2 fh=vec2(0.5/256.0,0.5/128.0);
    vec2 fs=0.25*(texture(tFire,fuv+fh).rg+texture(tFire,fuv-fh).rg+texture(tFire,fuv+vec2(fh.x,-fh.y)).rg+texture(tFire,fuv+vec2(-fh.x,fh.y)).rg);
    if(uSeam>0.0) fs.r*=0.22; // bare rock in the cold: a hit glows and goes out, it does not burn
    if(fs.r+fs.g>0.004){
      // flame detail follows the camera in three fixed sizes that fade into each other (a size that changed smoothly with distance would smear into streaks)
      float fl=smoothstep(30.0,1200.0,dist)*2.0, k0=min(floor(fl),2.0), kf=smoothstep(0.2,0.8,fl-k0), fq=1000.0*pow(0.216,k0);
      float en=vno(up*300.0+3.0), cutF=0.1+0.06*en;
      float fire=clamp((fs.r-cutF)*1.25*(0.6+0.9*en),0.0,1.0), chr=clamp((fs.g-cutF*0.7)*1.15,0.0,1.0);
      col=mix(col,col*0.07,chr*0.92*(1.0-0.75*farHotK)*(1.0-0.45*water*(1.0-uCrack))*(0.7+0.3*vno(up*300.0)));
      if(fire>0.0){
        vec3 fq3=up*(1.0-cut/${6371}.0)*fq;
        float I=fire*flameI(fq3);
        if(kf>0.001) I=mix(I,fire*flameI(fq3*0.216),kf); // by position, so flames do not stretch down the walls of a hole
        vec3 fc=mix(vec3(0.9,0.09,0.01),vec3(1.0,0.42,0.05),smoothstep(0.12,0.5,I)); fc=mix(fc,vec3(1.0,0.82,0.3),smoothstep(0.6,1.1,I));
        col=mix(col,col*0.25,fire*0.6); col+=fc*I*(1.0-water*0.2*(1.0-uCrack)); col+=alb*vec3(1.0,0.4,0.1)*fire*0.25; } } }
#ifdef GAS
  if(uPeel>0.5){
    gEm=0.0;
    vec3 pc=peeled(up,n,V,sunCol*cs,day);
    float st=0.0;
    for(int i=0;i<8;i++){
      if(i>=uGsN) break;
      float k=length(up-uGs[i].xyz)/uGs[i].w;
      st=max(st,uGe[i].w*smoothstep(1.3,0.2,k));
    }
    col=pc*(1.0-0.35*st);
    if(uPeel>1.5) emit(col,vec3(2.2,0.7,0.12)*st*0.5);
  }
  // what lies under the clouds
#endif
#ifndef GAS
  if(uVac.x+uVac.y>0.0){ // a sea without air: it boils, freezes over in plates, and the vapour comes down as snow
    float wk=max(water,newSea)*(1.0-iceK), sun1=max(dot(up,uSun),0.0), q1=vno(up*36.0+vec3(0.0,uTime*0.10,0.0)), q2=vno(up*165.0-vec3(uTime*0.22,0.0,0.0)), q3=vno(up*690.0+uTime*0.5), nr=1.0-smoothstep(6.0,90.0,dist);
    vec3 wp=localP+uOff;
    if(wk>0.0 && uVac.x>0.0){
      float c4=nr>0.0 ? 1.0-abs(vno(WIDE*2.6+vec3(0.0,0.0,uTime*0.9))*2.0-1.0) : q3;
      float b=smoothstep(0.55-0.35*uVac.x,0.95-0.25*uVac.x,q1*0.35+q2*0.35+mix(q3,c4,nr)*0.30+0.12);
      col=mix(col,vec3(0.74,0.81,0.86)*(sunCol*sun1*1.35+vec3(0.012,0.016,0.024)),b*uVac.x*0.92*wk);
    }
    if(uVac.y>0.0){
      float t=vno(up*11.0)*0.42+vno(up*47.0)*0.33+vno(up*210.0)*0.25, k=smoothstep(t-0.10,t+0.06,uVac.y*1.12), e=abs(vno(up*70.0+t*2.0)*2.0-1.0)+0.10*smoothstep(0.35,0.65,vno(up*52.0+4.0)), e2=1.0, dn=0.5;
      if(nr>0.0){
        vec3 b2=(vno4(WIDE*3.1).xyz-0.5)*0.22;
        float s1=9.0, s2=9.0;
        vec3 c0=floor(wp*1.3+b2), cf=fract(wp*1.3+b2);
        for(int i=0;i<27;i++){
          vec3 g=vec3(float(i%3),float((i/3)%3),float(i/9))-1.0;
          vec3 r=g+rnd3(c0+g)-cf;
          float dd=dot(r,r);
          if(dd<s1){
            s2=s1;
            s1=dd;
          } else if(dd<s2) s2=dd;
        }
        e2=sqrt(s2)-sqrt(s1);
        dn=vno(WIDE*0.7+vec3(0.0,3.0,0.0))*0.5+vno(WIDE*3.3)*0.3+vno(wp*17.0)*0.2;
      }
      float crk=wk*max(smoothstep(0.09,0.015,e)*(1.0-nr),nr*0.85*smoothstep(0.055,0.015,e2)*smoothstep(0.30,0.55,vno(WIDE*0.55+9.0)));
      float sl=clamp(dot(n,up),0.0,1.0);
      k*=mix(0.62+0.38*smoothstep(0.75,0.95,sl),1.0,wk);
      vec3 sn=mix(vec3(0.80,0.85,0.90),vec3(0.96,0.97,0.99),vno(up*900.0));
      sn*=mix(1.0,0.62+0.62*dn,nr);
      sn=mix(sn,vec3(0.10,0.26,0.36),crk*0.80);
      float gl=step(0.93,vno(wp*60.0+n*2.0))*nr;
      vec3 nn=normalize(mix(n,up,0.35*wk));
      col=mix(col,sn*(sunCol*max(dot(nn,uSun),0.0)*1.30*cs+vec3(0.006,0.009,0.015))+vec3(1.0)*gl*sun1*1.2,k*0.94);
      }
      }
#endif
  float frz=0.0;
  if(uFrost.w>0.0){
    // frozen by the cold bolt: ferns of frost at the front, then clear blue ice with the land showing dimly through
    float fa=acos(clamp(dot(up,uFrost.xyz),-1.0,1.0)), f1=vno(up*6.0), f2=vno(up*27.0+f1*2.0), f3=vno(up*118.0+f2*2.0), run=uFrost.w-fa+(f1-0.5)*0.34+(f2-0.5)*0.17+(f3-0.5)*0.06;
    frz=smoothstep(0.0,0.16,run);
    if(run>-0.10){
      float r1=1.0-abs(f2*2.0-1.0), r2=1.0-abs(vno(up*74.0+f3)*2.0-1.0), r3=1.0-abs(vno(up*380.0)*2.0-1.0), vein=pow(r1,9.0)*0.7+pow(r2,8.0)*0.5+pow(r3,7.0)*0.25*(1.0-smoothstep(2000.0,12000.0,dist)), lb=clamp(dot(alb,vec3(0.3,0.5,0.2))*2.6,0.0,1.0);
      vec3 in2=normalize(n+(vec3(f3,vno(up*121.0+9.0),f2)-0.5)*0.30), Hf=normalize(uSun+V);
      float sd=max(dot(in2,uSun),0.0)*step(0.0,dot(up,uSun)+0.05);
      vec3 ib=mix(vec3(0.07,0.20,0.30),vec3(0.50,0.70,0.82),clamp(0.25+0.75*f1*f1+0.35*lb+(f3-0.5)*0.4,0.0,1.0));
      ib=mix(ib,vec3(0.90,0.96,1.0),clamp(vein,0.0,1.0));
      vec3 ic=ib*(sunCol*sd*1.75*cs+vec3(0.012,0.020,0.034))+sunCol*pow(max(dot(in2,Hf),0.0),90.0)*1.5*cs*step(0.0,dot(up,uSun))+vec3(0.10,0.25,0.42)*pow(1.0-max(dot(N,V),0.0),3.0)*0.35*smoothstep(-0.2,0.3,dot(up,uSun));
      col=mix(col,ic,frz*0.97);
      gEm*=1.0-frz;
      float fr=exp(-pow(run/0.028,2.0))+0.35*exp(-abs(run)*22.0);
      col+=vec3(0.42,0.78,1.15)*fr*(0.35+1.1*r2*r2)*step(uFrost.w,3.5)*0.9;
      }
      }
  if(uBulge.w>1.0){
    float bd=length(up-uBulge.xyz), bk=min(uBulge.w/240.0,1.2)*exp(-bd*bd*26.0);
    if(bk>0.02){
      float cr=min(abs(vno(up*21.0+vno(up*60.0))*2.0-1.0),abs(vno(up*47.0+5.0)*2.0-1.0)*1.6);
      emit(col,vec3(3.4,0.95,0.14)*smoothstep(0.02+0.10*bk,0.0,cr)*bk*(0.8+0.4*sin(uTime*23.0+up.x*40.0))+vec3(0.9,0.16,0.02)*bk*bk*0.18);
    }
  }
  // the ground splits over what is coming up
  if(uBurnt.w>0.0){
    float kb=smoothstep(0.05,0.45,uBurnt.w-acos(clamp(dot(up,uBurnt.xyz),-1.0,1.0))+0.25*(vno(up*9.0)-0.5)), lb=dot(col,vec3(0.3,0.5,0.2));
    col=mix(col,mix(vec3(0.95,0.64,0.46)*lb*(0.45+0.9*vno(up*46.0)*vno(up*170.0)*2.0),col*vec3(0.62,0.58,0.60),water),kb*0.95);
  }
  // where the sky has burned off: no green left, a dull sea
  // damage: scorched, glowing scars, and the cracks that open before the end
  vec4 sc=uScar>0.5 ? texture(tScar,uv) : vec4(0.0); // nothing has struck here yet: the map is empty
  col=mix(col,col*0.12,clamp(sc.g*1.2,0.0,1.0)*(1.0-0.75*farHotK)*(1.0-water*(1.0-uCrack)));
  if(sc.b>0.01 && uCrack<0.5){
    float melt=sc.b*max(smoothstep(45.0,125.0,cut),smoothstep(0.15,0.75,sc.b)*0.85*step(cut,20.0))*(0.45+0.9*vno(up*260.0+uTime*0.12));
    emit(col,mix(vec3(1.6,0.22,0.02),vec3(4.2,1.7,0.3),melt)*melt*1.5);
  }
  // the floor of a fissure
  if(sc.r>0.0 && dist>150.0){
    float lava=(1.0-water)*sc.r*(0.6+0.8*vno(up*220.0+uTime*0.2))*smoothstep(150.0,900.0,dist); // the orbit-scale glow; up close the craters light themselves
    emit(col,vec3(3.2,0.8,0.12)*lava*lava*(0.03+0.3*smoothstep(0.5,0.78,vno(up*70.0+uTime*0.03)))); // from orbit: veins of lava in a dark hole, not a white disc
  }
  if(uLvN>0) lavaOver(col,up,N,V,dist,uTime,cs);
  if(uCrack>0.001 && uFrost.w>2.0){ // glass breaking: white lines that start where it was struck and race round
    vec2 c=uN1>0 ? crackPlan(jagPlan(up)) : vec2(9.0);
    float d=acos(clamp(dot(up,uShat.xyz),-1.0,1.0)), ran=smoothstep(0.0,0.10,uShat.w-d), ran2=smoothstep(0.25,0.7,uShat.w-d), r=0.6+0.8*vno(up*60.0), w1=(0.003+0.007*uCrack)*r, o1=smoothstep(w1,w1*0.2,c.x)*ran, o2=smoothstep(w1*0.6,w1*0.1,c.y)*ran2, star=0.0;
    {
      float an=vno(up*13.0+uShat.xyz*3.0), s2=abs(vno(up*150.0+an*3.0)*2.0-1.0);
      star=smoothstep(0.10,0.0,s2)*ran*exp(-d*3.2)*0.8;
    }
    float lt=0.10+0.90*smoothstep(-0.1,0.4,dot(up,uSun));
    vec3 deepb=vec3(0.01,0.05,0.09);
    float wide=smoothstep(0.55,1.0,uCrack);
    col=mix(col,mix(vec3(0.90,0.97,1.0)*1.25*lt,deepb,wide*smoothstep(0.5,1.0,o1)),clamp(o1+o2*0.8+star,0.0,1.0));
    col+=vec3(0.30,0.62,1.0)*(smoothstep(w1*7.0,w1,c.x)*ran*0.22+exp(-abs(uShat.w-d)*26.0)*0.45)*lt;
    }
  else if(uCrack>0.001){
    // the cracks are the real break lines (see planFracture): main ones open first, the finer ones follow
    vec2 c=uN1>0 ? crackPlan(jagPlan(up)) : vec2(crackLine(up),9.0);
    float rough=0.6+0.8*vno(up*60.0), w1=(0.0035+0.013*uCrack*uCrack)*rough, w2=(0.002+0.0065*uCrack)*rough;
    float open=smoothstep(w1,w1*0.25,c.x), fine=smoothstep(w2,w2*0.25,c.y)*smoothstep(0.35,0.8,uCrack);
    float halo=smoothstep(w1*4.0,w1,c.x)*0.1;
    if(uCold>0.5){
      col*=1.0-0.93*clamp(open+fine*0.8+halo*3.0,0.0,1.0);
      emit(col,vec3(1.1,0.16,0.02)*open*open*smoothstep(0.80,1.0,uCrack)*(0.25+0.9*vno(up*40.0+uTime*0.05))*0.55); /* a cold world opens into the dark; only right at the end does a dull red show far down */
    } else col=mix(col,col*0.3,uCrack*0.6);
    if(uCold<0.5) emit(col,vec3(3.0,0.8,0.12)*(open+fine*0.75+halo)*uCrack*(1.2+sin(uTime*9.0+up.x*30.0)*0.3));
    }
  if(uIceN>0){
    // the cold beam's track: rime over whatever is there, burning or not, with ferns at the edge and clear blue ice in the middle
    float ic=9.0;
    for(int i=0;i<${jh};i++) if(i<uIceN) ic=min(ic,acos(clamp(dot(up,uIce[i].xyz),-1.0,1.0))/uIce[i].w);
    if(ic<1.5){
      float g1=vno(up*31.0), g2=vno(up*96.0+g1*2.0), g3=vno(up*370.0+g2), run=1.0-ic+(g1-0.5)*0.55+(g2-0.5)*0.30+(g3-0.5)*0.12, on=smoothstep(0.0,0.20,run);
      if(on>0.003){
        float fern=pow(1.0-abs(g2*2.0-1.0),6.0)*0.8+pow(1.0-abs(g3*2.0-1.0),7.0)*0.4;
        vec3 in3=normalize(n+(vec3(g3,g2,g1)-0.5)*0.35);
        float s3=max(dot(in3,uSun),0.0);
        vec3 ib=mix(vec3(0.20,0.46,0.62),vec3(0.86,0.94,1.0),clamp(0.30+fern+0.5*(1.0-smoothstep(0.05,0.45,run)),0.0,1.0));
        float inear=1.0-smoothstep(1.0,14.0,dist);
        if(inear>0.0 && uMm.w>5.5){ // close by: cracked blue ice with rime lying on it
          vec3 iw=pow(abs(N),vec3(4.0));
          vec4 ice=triG2(uMm.w,(localP+uOff)*3.0,iw/(iw.x+iw.y+iw.z),smoothstep(0.42,0.58,vno(WIDE*1.7)*0.7+vno(WIDE*7.0)*0.3));
          ib=mix(ib,pow(ice.rgb,vec3(1.6))*2.1*(0.6+0.7*ice.a),0.75*inear);
        }
        col=mix(col,ib*(sunCol*s3*1.25*cs+vec3(0.030,0.052,0.085))+sunCol*pow(max(dot(in3,normalize(uSun+V)),0.0),70.0)*1.2*cs,on*0.96);
        gEm*=1.0-on;
      }
    }
  }
  if(!(dot(col,vec3(1.0))<1.0e4)){ col=vec3(0.0); gEm=0.0; }   // a pixel that came out as not-a-number would bloom into a star
  return col;
}`,n=xe+(e?"":`varying vec4 vSlow;
#define SLOWAT(p) vSlow
`)+o+uE+`
varying vec2 vUv; varying vec3 vN, vP, vDir; varying float vH, vDist, vCut, vBurn; uniform vec3 uEyeUp; 
#ifdef CLEAN
#define bored(p) false
#define cutOff(p) false
#define uCutG 0.0
#define VCUT 0.0
#define VBURN 0.0
#else
#define VCUT vCut
#define VBURN vBurn
#endif
void main(){ vec3 Pp=vP+uEyeUp; if(bored(Pp) || cutOff(Pp/${6371}.0)) discard; // open ground over a hole, or the other half (slice.js)
`+de+`
  vec3 N=normalize(vN); vec3 up=normalize(vP+uEyeUp);
  gl_FragColor=vec4(shadeGround(vUv,N,up,vP,vH,vDist,-normalize(vDir),VCUT,VBURN),1.0);
  gl_FragColor.a=1.0+gEm;
  if(uCutG>0.0) gl_FragColor.rgb+=cutGlow(Pp/${6371}.0);
  }`;return{VERT:a,GROUND_GLSL:o,FRAG:n}}import*as Qe from"three";import*as zc from"three";var OE={"ground.grass":{layer:6,name:"Grass",meters:1,depth:.03,mean:.0637,breaks:{style:"tear",strength:.5,chunk:[.02,.3],sharp:0,dust:"#6a7040",dustAmount:.2,sparks:0,bits:14}},"stone.rock_face":{layer:7,name:"Granite rock face",meters:4,depth:.22,mean:.1261,breaks:{style:"crumble",strength:10,chunk:[.1,.7],sharp:.6,dust:"#7f7c78",dustAmount:.5,sparks:.15,bits:8}},"ground.moon":{layer:8,name:"Moon surface",meters:20,depth:.9,mean:.2118,breaks:{style:"crumble",strength:.01,chunk:[.005,.06],sharp:0,dust:"#cdb68a",dustAmount:1,sparks:0,bits:30}},"ground.desert_pavement":{layer:9,name:"Desert pavement",meters:.8,depth:.015,mean:.1618,breaks:{style:"crumble",strength:.01,chunk:[.005,.06],sharp:0,dust:"#cdb68a",dustAmount:1,sparks:0,bits:30}},"ground.sandstone_face":{layer:10,name:"Sandstone rock face",meters:4,depth:.22,mean:.1399,breaks:{style:"crumble",strength:4,chunk:[.06,.45],sharp:.35,dust:"#b88a5a",dustAmount:.7,sparks:0,bits:14}},"stone.basalt_cliff":{layer:11,name:"Basalt cliff",meters:4,depth:.2,mean:.0377,breaks:{style:"crumble",strength:10,chunk:[.1,.7],sharp:.6,dust:"#3b3d40",dustAmount:.5,sparks:.15,bits:8}},"ice.ice":{layer:12,name:"Ice",meters:2,depth:.008,mean:.119,breaks:{style:"shatter",strength:1.5,chunk:[.03,.5],sharp:.8,dust:"#eaf4fa",dustAmount:.4,sparks:0,bits:16}}};var Y8={"own.moss":{layer:0,mean:.045},"own.cliff":{layer:1,mean:.027},"own.snow":{layer:2,mean:.594},"own.dunes":{layer:3,mean:.19},"own.scoria":{layer:4,mean:.19},"own.lava":{layer:5,mean:.022}},VE={"ground.grass":.14},Z8={...Y8,...OE},NE=e=>({flat:"own.moss",rock:"own.cliff",snow:"own.snow",drift:e,patch:null,ice:"own.snow"}),td=(e,t,a,o,n,r)=>({flat:e,rock:t,snow:a,drift:o,patch:n,ice:r}),ad={earth:td("ground.grass","stone.rock_face","own.snow","own.dunes","ground.desert_pavement","ice.ice"),grey:td("ground.grass","stone.rock_face","own.snow","ground.moon","own.scoria","ice.ice"),mars:td("ground.grass","ground.sandstone_face","own.snow","own.dunes","ground.desert_pavement","ice.ice"),venus:td("ground.grass","stone.basalt_cliff","own.snow","ground.desert_pavement","own.dunes","ice.ice"),comet:NE("own.scoria")};function qE(e){return d4?NE(e.airless&&!e.dusty?"own.scoria":"own.dunes"):ad[e.made||e.name]||(e.airless?e.dusty?ad.mars:ad.grey:ad.earth)}function IE(e){let t=a=>Z8[e[a]];return{uMl:{value:new zc.Vector4(t("flat").layer,t("rock").layer,t("snow").layer,t("drift").layer)},uMm:{value:new zc.Vector4(t("flat").mean,t("rock").mean,t("drift").mean,t("ice").layer)},uMp:{value:e.patch?new zc.Vector3(t("patch").layer,t("patch").mean,VE[e.flat]??1):new zc.Vector3(-1,1,VE[e.flat]??1)}}}var Fr=(e,t,a)=>e+(t-e)*a,ws=32,Nl=[[[1,0,0],[0,1,0],[0,0,1]],[[-1,0,0],[0,-1,0],[0,0,1]],[[0,1,0],[-1,0,0],[0,0,1]],[[0,-1,0],[1,0,0],[0,0,1]],[[0,0,1],[0,1,0],[-1,0,0]],[[0,0,-1],[0,1,0],[1,0,0]]];function GE(e,t){let a=!!(e.relief&&e.relief.gas),o=e.s,n=e.relief||{lo:-9.5,span:21,pits:.35,deep:1},r=0,s=0,l=null,u=0,i=0,c=null,f=3;function h(_,P){if(!c)return 0;let te=(_/(2*Math.PI)+.5)*u-.5,X=L((.5-P/Math.PI)*i-.5,0,i-1.001),J=Math.floor(te),ae=Math.floor(X),re=te-J,oe=X-ae,pe=(J%u+u)%u,ye=(pe+1)%u,ke=c[ae*u+pe],$e=c[ae*u+ye],Ce=c[(ae+1)*u+pe],kt=c[(ae+1)*u+ye];return(255-Fr(Fr(ke,$e,re),Fr(Ce,kt,re),oe))/255*8*f}function p(_,P,te,X,J){return P+.5*J*(te-_+J*(2*_-5*P+4*te-X+J*(3*(P-te)+X-_)))}let v=24.5/255,g=(_,P,te,X,J)=>e.airless?1:Math.max(0,(y(_,P,te,X,J)-v)/(1-v));function y(_,P,te,X=Math.atan2(P,_),J=Math.asin(L(te,-1,1))){let ae=(X/(2*Math.PI)+.5)*r-.5,re=(.5-J/Math.PI)*s-.5,oe=Math.floor(ae),pe=Math.floor(re),ye=ae-oe,ke=re-pe,$e=(oe%r+r)%r,Ce=$e?$e-1:r-1,kt=$e+1===r?0:$e+1,Ne=kt+1===r?0:kt+1,Dt=s-1,Ot=(pe<0?0:pe>Dt?Dt:pe)*r,Ee=(pe<1?0:pe-1>Dt?Dt:pe-1)*r,He=(pe<-1?0:pe+1>Dt?Dt:pe+1)*r,Ge=(pe<-2?0:pe+2>Dt?Dt:pe+2)*r,Ye=l;return Math.max(0,p(p(Ye[Ee+Ce],Ye[Ee+$e],Ye[Ee+kt],Ye[Ee+Ne],ye),p(Ye[Ot+Ce],Ye[Ot+$e],Ye[Ot+kt],Ye[Ot+Ne],ye),p(Ye[He+Ce],Ye[He+$e],Ye[He+kt],Ye[He+Ne],ye),p(Ye[Ge+Ce],Ye[Ge+$e],Ye[Ge+kt],Ye[Ge+Ne],ye),ke))/255}function m(_,P,te){let X=Math.imul(_,374761393)^Math.imul(P,668265263)^Math.imul(te,2147483647);return X=Math.imul(X^X>>>13,1274126177),((X^X>>>16)>>>0)/4294967295}function x(_,P,te){let X=Math.floor(_),J=Math.floor(P),ae=Math.floor(te),re=_-X,oe=P-J,pe=te-ae;re=re*re*(3-2*re),oe=oe*oe*(3-2*oe),pe=pe*pe*(3-2*pe);let ye=Math.imul(X,374761393),ke=Math.imul(X+1,374761393),$e=Math.imul(J,668265263),Ce=Math.imul(J+1,668265263),kt=Math.imul(ae,2147483647),Ne=Math.imul(ae+1,2147483647);return Fr(Fr(Fr(b(ye^$e^kt),b(ke^$e^kt),re),Fr(b(ye^Ce^kt),b(ke^Ce^kt),re),oe),Fr(Fr(b(ye^$e^Ne),b(ke^$e^Ne),re),Fr(b(ye^Ce^Ne),b(ke^Ce^Ne),re),oe),pe)}function b(_){return _=Math.imul(_^_>>>13,1274126177),((_^_>>>16)>>>0)/4294967295}let S={cut:0,rim:0,burn:0,r:0};function E(_,P,te,X,J){let ae=Math.atan2(P,_),re=Math.asin(L(te,-1,1)),oe=T(_,P,te,X,ae,re);if(!t.list.length&&!t.melted)return J.h=oe,J.cut=J.burn=0,J;if(t.sample(_,P,te,S,ae,re),S.wet&&oe>.0015&&(S.cut=S.dry,S.burn=S.dryBurn,S.rim=S.dryRim),S.cut<=0&&S.rim<=0)return J.h=oe,J.cut=0,J.burn=S.burn,J;if(!a&&!e.airless&&oe===0&&S.burn<=1.5){let ye=Math.min(1,Math.max(0,(S.soft-40)/80)),ke=Math.min(1,S.hard/12),$e=Math.max(ye*ye*(3-2*ye),ke*ke*(3-2*ke));if($e<=0)return J.h=0,J.cut=0,J.burn=0,J;$e<1&&(S.cut*=$e,S.burn*=$e,S.rim*=$e),oe=-h(ae,re)*$e}if(S.burn>1.5)return J.h=-S.cut,J.cut=S.cut,J.burn=2,J;let pe=0;for(let ye=Math.max(S.r*.22,.05),ke=1,$e=0;$e<4&&ye>X*2.5;$e++,ye*=.4,ke*=.45){let Ce=6371/ye;pe+=(x(_*Ce+3.1,P*Ce+8.2,te*Ce-5.5)-.5)*ke}return J.h=(oe<0?oe:oe*Math.max(0,1-S.cut/(n.tall?1e9:e.airless?90:1.2)))-S.cut+S.rim*(.7+.6*x(_*6371/3,P*6371/3,te*6371/3))+pe*Math.min(S.cut*.22+S.rim*.5,S.r*.05),J.cut=S.cut,J.burn=S.burn,J}let w={h:0,cut:0,burn:0},k=_=>!e.airless&&g(_.x,_.y,_.z)<=.003,O=-1e4,V=_=>_.h<O&&_.h>O-200?O:_.h;function M(_,P,te,X=0){return V(E(_,P,te,X,w))}function T(_,P,te,X=0,J,ae){if(a)return A(_,P,te,X);if(e.airless)return C(_,P,te,X,J,ae);let re=g(_,P,te,J,ae);if(re<.0015)return 0;let oe=L((re-.0015)/.012,0,1),pe=L(re*6-.05,0,1)*oe,ye=re*8.85*1.5,ke=40,$e=1.9,Ce=1;for(let Dt=0;Dt<12&&ke>X*2.5;Dt++,ke*=.5,$e*=.55){let Ot=6371/ke,Ee=x(_*Ot+17.3,P*Ot-4.1,te*Ot+9.7),He=1-Math.abs(Ee*2-1);He*=He,ye+=(He-.35)*$e*pe*(Dt?.35+.65*Ce:1),Ce=He}let kt=_*N[0]+P*N[1]+te*N[2],Ne=kt>.99996?1:kt<.99992?0:(kt-.99992)/4e-5;return Math.max(.002,ye*(1-Ne)+.012*Ne)*oe}function A(_,P,te,X){let J=0;for(let ae=420,re=1.7,oe=0;oe<9&&ae>X*2.5;oe++,ae*=.5,re*=.52){let pe=6371/ae,ye=x(_*pe+5.1,P*pe-3.3,te*pe*2.1+1.7),ke=1-Math.abs(ye*2-1);J+=(ke*ke*.5+ye*.5-.5)*re}return J}function C(_,P,te,X,J,ae){let re=(y(_,P,te,J,ae)*255/65535*n.span+n.lo)*1.5/o;for(let oe=170,pe=0;pe<9&&oe>X*3;pe++,oe*=.45){let ye=6371/oe,ke=pe*17.3+5,$e=_*ye+ke,Ce=P*ye-ke,kt=te*ye+ke*2,Ne=Math.floor($e),Dt=Math.floor(Ce),Ot=Math.floor(kt),Ee=m(Ne,Dt,Ot);if(Ee<n.pits)continue;let He=.16+.22*m(Dt,Ot,Ne),Ge=1-2*He*1.25,Ye=Ne+.5+(m(Ot,Ne,Dt)-.5)*Ge,W=Dt+.5+(m(Ne+9,Dt,Ot)-.5)*Ge,Z=Ot+.5+(m(Ne,Dt+9,Ot)-.5)*Ge,me=$e-Ye,Le=Ce-W,_e=kt-Z,Re=Math.sqrt(me*me+Le*Le+_e*_e)/He;if(Re>1.25)continue;let Ue=(.35+.65*(Ee-n.pits)/(1-n.pits))*n.deep,Me=oe*He*.2*Ue;re+=Re<1?Me*(Re*Re*1.28-1):Me*.28*Math.pow(1-(Re-1)/.25,2)}for(let oe=26,pe=.55,ye=0;ye<8&&oe>X*2.5;ye++,oe*=.45,pe*=.5){let ke=6371/oe;re+=(x(_*ke+3.7,P*ke+9.1,te*ke-6.3)-.5)*pe}return re}let N=[Math.cos(.7106)*Math.cos(-1.2908),Math.cos(.7106)*Math.sin(-1.2908),Math.sin(.7106)],G={h:0,cut:0,burn:0};function B(_){let[P,te,X]=Nl[_.face],J=ws+1,ae=ws+3,re=_.width/ws,oe=_.C[0],pe=_.C[1],ye=_.C[2],ke=new Float32Array(ae*ae*3),$e=new Float32Array(ae*ae),Ce=new Float32Array(ae*ae),kt=new Float32Array(ae*ae),Ne=new Float32Array(ae*ae*2),Dt=Math.atan2(_.dir[1],_.dir[0])/(2*Math.PI)+.5;for(let Me=0,Fe=0;Me<ae;Me++)for(let We=0;We<ae;We++,Fe++){let Be=_.a+(We-1)/ws*_.size,dt=_.b+(Me-1)/ws*_.size,lt=P[0]+Be*te[0]+dt*X[0],Pe=P[1]+Be*te[1]+dt*X[1],Ze=P[2]+Be*te[2]+dt*X[2],Ie=1/Math.sqrt(lt*lt+Pe*Pe+Ze*Ze);lt*=Ie,Pe*=Ie,Ze*=Ie;let h0=E(lt,Pe,Ze,re,G),ht=h0.h,p0=6371+V(h0);Ce[Fe]=h0.cut,kt[Fe]=h0.burn,ke[Fe*3]=lt*p0-oe,ke[Fe*3+1]=Pe*p0-pe,ke[Fe*3+2]=Ze*p0-ye,$e[Fe]=ht;let Rt=Math.atan2(Pe,lt)/(2*Math.PI)+.5;Rt-Dt>.5?Rt-=1:Dt-Rt>.5&&(Rt+=1),Math.abs(Ze)>.999999&&(Rt=Dt),Ne[Fe*2]=Rt,Ne[Fe*2+1]=Math.asin(L(Ze,-1,1))/Math.PI+.5}let Ot=J*J+J*4,Ee=new Float32Array(Ot*3),He=new Float32Array(Ot*3),Ge=new Float32Array(Ot*2),Ye=new Float32Array(Ot),W=new Float32Array(Ot),Z=new Float32Array(Ot),me=0,Le=1e9,_e=-1e9;for(let Me=0,Fe=0;Me<J;Me++)for(let We=0;We<J;We++,Fe++){let Be=(Me+1)*ae+We+1,dt=(Be+1)*3,lt=(Be-1)*3,Pe=(Be+ae)*3,Ze=(Be-ae)*3;Ee[Fe*3]=ke[Be*3],Ee[Fe*3+1]=ke[Be*3+1],Ee[Fe*3+2]=ke[Be*3+2];let Ie=Math.hypot(Ee[Fe*3]+oe,Ee[Fe*3+1]+pe,Ee[Fe*3+2]+ye)-6371;Ie<Le&&(Le=Ie),Ie>_e&&(_e=Ie);let h0=ke[dt]-ke[lt],ht=ke[dt+1]-ke[lt+1],p0=ke[dt+2]-ke[lt+2],Rt=ke[Pe]-ke[Ze],vt=ke[Pe+1]-ke[Ze+1],i0=ke[Pe+2]-ke[Ze+2],Lt=ht*i0-p0*vt,xt=p0*Rt-h0*i0,mo=h0*vt-ht*Rt,fa=Math.sqrt(Lt*Lt+xt*xt+mo*mo)||1;He[Fe*3]=Lt/fa,He[Fe*3+1]=xt/fa,He[Fe*3+2]=mo/fa,Ge[Fe*2]=Ne[Be*2],Ge[Fe*2+1]=Ne[Be*2+1],Ye[Fe]=$e[Be],W[Fe]=Ce[Be],Z[Fe]=kt[Be]}let Re=_.width*.12,Ue=J*J;for(let Me=0;Me<4;Me++)for(let Fe=0;Fe<J;Fe++,Ue++){let We=d5(Me,Fe),Be=Ee[We*3]+oe,dt=Ee[We*3+1]+pe,lt=Ee[We*3+2]+ye,Pe=Math.sqrt(Be*Be+dt*dt+lt*lt)||1;Ee[Ue*3]=Ee[We*3]-Be/Pe*Re,Ee[Ue*3+1]=Ee[We*3+1]-dt/Pe*Re,Ee[Ue*3+2]=Ee[We*3+2]-lt/Pe*Re,He[Ue*3]=He[We*3],He[Ue*3+1]=He[We*3+1],He[Ue*3+2]=He[We*3+2],Ge[Ue*2]=Ge[We*2],Ge[Ue*2+1]=Ge[We*2+1],Ye[Ue]=Ye[We],W[Ue]=W[We],Z[Ue]=Z[We]}for(let Me=0;Me<Ot;Me++){let Fe=Ee[Me*3],We=Ee[Me*3+1],Be=Ee[Me*3+2];me=Math.max(me,Fe*Fe+We*We+Be*Be)}return{pos:Ee,nor:He,uv:Ge,aH:Ye,aCut:W,aBurn:Z,far:Math.sqrt(me),lo:Le,hi:_e}}let Y={h:0,cut:0,burn:0},ie={x:0,y:0,z:0};function ne(_,P,te,X,J=0){for(let ae=P;ae<te;ae++)for(let re=0;re<_.N;re++,J+=4){let oe=((re+.5)/_.N*2-1)*_.half,pe=((ae+.5)/_.N*2-1)*_.half,ye=_.c[0]+_.t[0]*oe+_.b[0]*pe,ke=_.c[1]+_.t[1]*oe+_.b[1]*pe,$e=_.c[2]+_.t[2]*oe+_.b[2]*pe,Ce=1/Math.sqrt(ye*ye+ke*ke+$e*$e);ie.x=ye*=Ce,ie.y=ke*=Ce,ie.z=$e*=Ce;let kt=E(ye,ke,$e,_.cell,Y);X[J]=L(kt.h,-6371*.97,80)*_.k,X[J+1]=kt.cut>_.cell*.02&&kt.burn<1.5?1:0,X[J+2]=kt.burn>1.5||kt.cut<.01&&k(ie)?1:0,X[J+3]=0}return X}return{setSea(_){O=_},natural:(_,P,te)=>T(_,P,te,60),setMap(_,P,te){l=_,r=P,s=te},setBed(_,P,te){c=_,u=P,i=te},outline(){let _=r>>1,P=s>>1,te=new Float32Array(_*P),X=n.span*1.5/o/65535/6371,J=n.lo*1.5/o/6371;for(let ae=0;ae<P;ae++)for(let re=0;re<_;re++){let oe=ae*2*r+re*2;te[ae*_+re]=.25*(l[oe]+l[oe+1]+l[oe+r]+l[oe+r+1])*X+J}return{g:te,w:_,h:P}},get map(){return{E:l,EW:r,EH:s}},elevAt:g,sampleGround:E,isSea:k,heightAt:M,vnoise:x,patch:B,bed:ne}}var Sn=ws+1,d5=(e,t)=>e===0?t:e===1?Sn*(Sn-1)+t:e===2?t*Sn:t*Sn+Sn-1;function UE(){let e=[],t=Sn*Sn;for(let a=0;a<ws;a++)for(let o=0;o<ws;o++){let n=a*Sn+o;e.push(n,n+1,n+Sn,n+1,n+Sn+1,n+Sn)}for(let a=0;a<4;a++)for(let o=0;o<ws;o++){let n=d5(a,o),r=d5(a,o+1),s=t+a*Sn+o,l=s+1;e.push(n,s,r,r,s,l,n,r,s,r,l,s)}return new Uint16Array(e)}var wo=null,ql=!1,J8=0,Il=new Map,od=[],e9={get on(){return ql},get open(){return Il.size},off:!1},t9=()=>{wo&&wo.terminate(),wo=null,ql=!1;for(let e of Il.values())e.fail();Il.clear()};try{wo=new Worker(new URL("./ground.worker.js",import.meta.url),{type:"module"}),wo.onerror=t9,wo.onmessage=e=>{if(e.data.ready){ql=!0,od.splice(0).forEach(a=>wo.postMessage(a));return}let t=Il.get(e.data.id);t&&(Il.delete(e.data.id),t.done(e.data.res))}}catch{wo=null}var BE=e=>{let t=!1,a=-1,o=-1;return{get on(){return ql&&t&&!e9.off},get busy(){return Il.size>0},map(n,r){if(!wo)return;let s={op:"map",world:e.name,arg:{cfg:{airless:!!n.airless,s:n.s,relief:n.relief},E:r.E,EW:r.EW,EH:r.EH}};ql?wo.postMessage(s):od.push(s),t=!0},seabed(n,r,s){if(!wo)return;let l={op:"seabed",world:e.name,arg:{B:n,BW:r,BH:s}};ql?wo.postMessage(l):od.push(l)},sea(n){if(!wo)return;let r={op:"sea",world:e.name,arg:n};ql?wo.postMessage(r):od.push(r)},run(n,r,s,l){let{Deform:u,Fire:i}=e;if(a!==u.version||o!==i.meltRev){let f=u.melted&&o!==i.meltRev;wo.postMessage({op:"state",world:e.name,arg:{list:u.list.map(h=>({...h})),melted:u.melted,melt:f?i.shown.slice():null}}),a=u.version,(f||!u.melted)&&(o=i.meltRev)}let c=++J8;Il.set(c,{done:s,fail:l}),wo.postMessage({id:c,op:n,arg:r,world:e.name})}}};import*as nd from"three";var a9=`#version 300 es
void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.0-1.0,0.0,1.0); }`,KE=`#version 300 es
precision highp float; precision highp int; uniform highp sampler2D t; uniform int L; out uvec4 o; vec3 px[16]; int w[16];
uvec4 put(uvec4 b, int at, int n, uint v){ int i=at>>5, s=at&31; b[i]|=v<<s; if(s+n>32) b[i+1]|=v>>(32-s); return b; }
void line(out vec3 a, out vec3 b){
  vec3 m=vec3(0.0);
  for(int i=0;i<16;i++) m+=px[i];
  m/=16.0;
  vec3 c0=vec3(0.0), c1=vec3(0.0); // covariance: xx yy zz, xy yz zx
  for(int i=0;i<16;i++){
    vec3 d=px[i]-m;
    c0+=d*d;
    c1+=d*d.yzx;
  }
  vec3 v=c0.x>=c0.y && c0.x>=c0.z ? vec3(c0.x,c1.x,c1.z) : c0.y>=c0.z ? vec3(c1.x,c0.y,c1.y) : vec3(c1.z,c1.y,c0.z);
  for(int k=0;k<5;k++){
    float g=max(abs(v.x),max(abs(v.y),abs(v.z)));
    if(g<1e-9){
      v=vec3(1.0);
      break;
    }
    v/=g;
    v=vec3(dot(vec3(c0.x,c1.x,c1.z),v),dot(vec3(c1.x,c0.y,c1.y),v),dot(vec3(c1.z,c1.y,c0.z),v));
  }
  v=dot(v,v)>1e-18 ? normalize(v) : vec3(0.57735);
  float lo=1e9, hi=-1e9;
  for(int i=0;i<16;i++){
    float d=dot(px[i]-m,v);
    lo=min(lo,d);
    hi=max(hi,d);
  }
  a=clamp(m+v*lo,0.0,1.0);
  b=clamp(m+v*hi,0.0,1.0);
  }
// with the places along the line settled, the ends that suit them best
void refine(inout vec3 a, inout vec3 b, float top){
  float aa=0.0, bb=0.0, ab=0.0;
  vec3 x=vec3(0.0), y=vec3(0.0);
  for(int i=0;i<16;i++){
    float f=float(w[i])/top, g=1.0-f;
    aa+=g*g;
    bb+=f*f;
    ab+=f*g;
    x+=px[i]*g;
    y+=px[i]*f;
  }
  float d=aa*bb-ab*ab; if(abs(d)<1e-4) return; a=clamp((x*bb-y*ab)/d,0.0,1.0); b=clamp((y*aa-x*ab)/d,0.0,1.0); }
void along(vec3 a, vec3 b, float top){
  vec3 d=b-a;
  float l=dot(d,d);
  for(int i=0;i<16;i++) w[i]=l<1e-9 ? 0 : int(clamp(dot(px[i]-a,d)/l,0.0,1.0)*top+0.5);
}
void load(){
  ivec2 s=textureSize(t,L), p=ivec2(gl_FragCoord.xy)*4;
  for(int i=0;i<16;i++) px[i]=texelFetch(t,min(p+ivec2(i&3,i>>2),s-1),L).rgb;
}
`,o9=KE+`
void main(){
  load();
  vec3 a, b;
  line(a,b);
  along(a,b,15.0);
  refine(a,b,15.0); // mode 6: 7 bits and a shared last bit for each end, 16 steps between
  ivec3 A=ivec3(clamp(floor(a*127.5),0.0,127.0)), B=ivec3(clamp(floor(b*127.5),0.0,127.0));
  along((vec3(A)*2.0+1.0)/255.0,(vec3(B)*2.0+1.0)/255.0,15.0);
  if(w[0]>7){ ivec3 q=A; A=B; B=q; for(int i=0;i<16;i++) w[i]=15-w[i]; } uvec4 k=uvec4(64u,0u,0u,0u);
  for(int c=0;c<3;c++){
    k=put(k,7+c*14,7,uint(A[c]));
    k=put(k,14+c*14,7,uint(B[c]));
  }
  k=put(k,49,7,127u);
  k=put(k,56,7,127u);
  k=put(k,63,1,1u);
  k=put(k,64,1,1u);
  k=put(k,65,3,uint(w[0]));
  for(int i=1;i<16;i++) k=put(k,64+i*4,4,uint(w[i]));
  o=k;
  }`,jE=KE+`void main(){ load(); vec3 a, b; line(a,b); along(a,b,7.0); refine(a,b,7.0); // 8 bits a channel for each end, 8 steps between
  ivec3 A=ivec3(a*255.0+0.5), B=ivec3(b*255.0+0.5);
  if(A.x+A.y+A.z>B.x+B.y+B.z){
    ivec3 q=A;
    A=B;
    B=q;
  }
  // the brighter end must come second: the other way round means something else
  along(vec3(A)/255.0,vec3(B)/255.0,7.0); uvec4 k=uvec4(0x10053u,0u,0u,0u); // 4 x 4 steps of 3 bits, one line, two plain RGB ends
  for(int c=0;c<3;c++){ k=put(k,17+c*16,8,uint(A[c])); k=put(k,25+c*16,8,uint(B[c])); }
  for(int i=0;i<16;i++) for(int j=0;j<3;j++) if((w[i]>>j&1)==1){ int at=127-(i*3+j); k[at>>5]|=1u<<(at&31); } o=k; }`,n9=`#version 300 es
precision highp float;
uniform highp sampler2D t, u;
out vec4 o;
void main(){
  vec2 p=gl_FragCoord.xy/32.0;
  float s=0.0;
  for(int i=0;i<16;i++){
    vec2 q=p+(vec2(i&3,i>>2)*0.25+0.1)/32.0;
    vec3 d=textureLod(t,q,0.0).rgb-textureLod(u,q,0.0).rgb;
    s+=dot(d,d)/3.0;
  }
  o=vec4(min(1.0,sqrt(s/16.0)*8.0));
}`,r9=`#version 300 es
precision highp float;
uniform sampler2D t;
uniform float s;
out vec4 o;
void main(){
  vec2 p=gl_FragCoord.xy*0.0017+s;
  vec3 c=vec3(0.0);
  for(int i=0;i<16;i++){
    c+=texture(t,p).rgb;
    p=p.yx*1.13+0.171;
  }
  o=vec4(fract(c),1.0);
}`;function s9(e,t,a,o){let n=e.createTexture(),r=256,s=new Uint8Array(4);e.bindTexture(e.TEXTURE_2D,n),e.texStorage2D(e.TEXTURE_2D,1,e.RGBA8,r,r),e.framebufferTexture2D(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0,e.TEXTURE_2D,n,0),e.useProgram(t),e.uniform1i(e.getUniformLocation(t,"t"),0);let l=e.getUniformLocation(t,"s"),u=(h,p,v)=>{e.bindTexture(e.TEXTURE_2D,h),e.viewport(0,0,p,p);let g=performance.now();for(let y=0;y<v;y++)e.uniform1f(l,y*.37),e.drawArrays(e.TRIANGLES,0,3);return e.readPixels(0,0,1,1,e.RGBA,e.UNSIGNED_BYTE,s),performance.now()-g};u(a,16,1),u(o,16,1);let i=32,c=1;for(;u(a,i,c)<6&&c<64;)i<r?i*=2:c*=2;let f=[1e9,1e9];for(let h=0;h<3&&(f[0]=Math.min(f[0],u(a,i,c)),f[1]=Math.min(f[1],u(o,i,c)),!(f[1]>f[0]*4));h++);return e.deleteTexture(n),f}var Gl={way:"none",speed:null,done:[]},WE=ci("squash")==="on",bs=null;function $E(e){if(bs)return bs;let t=e.getExtension("EXT_texture_compression_bptc"),a=e.getExtension("WEBGL_compressed_texture_astc");if(bs={ok:!1},!t&&!a)return bs;let o=l=>{let u=e.createProgram();for(let[i,c]of[[e.VERTEX_SHADER,a9],[e.FRAGMENT_SHADER,l]]){let f=e.createShader(i);e.shaderSource(f,c),e.compileShader(f),e.attachShader(u,f),e.deleteShader(f)}return e.linkProgram(u),e.getProgramParameter(u,e.LINK_STATUS)?u:(console.warn("squash:",e.getProgramInfoLog(u)),null)},n=o(a?jE:o9),r=o(n9),s=o(r9);return!n||!r||!s?bs:(Gl.way=a?"ASTC":"BC7",bs={ok:!0,pack:n,same:r,read:s,format:a?37808:36492,make:o})}function Hc(e,t,a=""){let o=QE(e,t,a);for(;;){let n=o.next();if(n.done)return n.value}}async function v5(e,t,a,o){let n=QE(e,t,a);for(;;){let r=n.next();if(r.done)return r.value;await o()}}function*QE(e,t,a){let o=e.getContext(),n=t.image,r=n&&(n.naturalWidth||n.width),s=n&&(n.naturalHeight||n.height);if(!r||r%4||s%4)return t;let l=$E(o);if(!l.ok||e.getContext().isContextLost())return t;e.initTexture(t);let u=e.properties.get(t).__webglTexture;if(!u)return t;let i=t.generateMipmaps?Math.floor(Math.log2(Math.max(r,s)))+1:1,c=r/4,f=s/4,h=null,p=!1,v=0,g=o.createTexture(),y=o.createFramebuffer(),m=o.createBuffer(),x=o.createVertexArray(),b=bs.trust>=4&&!WE;if(!b)for(;o.getError(););try{o.bindVertexArray(x),o.disable(o.BLEND),o.disable(o.DEPTH_TEST),o.disable(o.SCISSOR_TEST),o.disable(o.CULL_FACE),o.disable(o.STENCIL_TEST),o.colorMask(!0,!0,!0,!0),o.activeTexture(o.TEXTURE0),o.bindTexture(o.TEXTURE_2D,g),o.texStorage2D(o.TEXTURE_2D,1,o.RGBA32UI,c,f),o.bindFramebuffer(o.FRAMEBUFFER,y),o.framebufferTexture2D(o.FRAMEBUFFER,o.COLOR_ATTACHMENT0,o.TEXTURE_2D,g,0),h=o.createTexture(),o.bindTexture(o.TEXTURE_2D,h),o.texStorage2D(o.TEXTURE_2D,i,l.format,r,s);let E=(M,T)=>o.texParameteri(o.TEXTURE_2D,M,T),w=M=>M===nd.RepeatWrapping?o.REPEAT:o.CLAMP_TO_EDGE;E(o.TEXTURE_WRAP_S,w(t.wrapS)),E(o.TEXTURE_WRAP_T,w(t.wrapT)),E(o.TEXTURE_MAG_FILTER,o.LINEAR),E(o.TEXTURE_MIN_FILTER,i>1?o.LINEAR_MIPMAP_LINEAR:o.LINEAR);let k=o.getExtension("EXT_texture_filter_anisotropic");k&&t.anisotropy>1&&o.texParameterf(o.TEXTURE_2D,k.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(t.anisotropy,e.capabilities.getMaxAnisotropy()));let O=()=>{o.bindVertexArray(x);for(let M of[o.BLEND,o.DEPTH_TEST,o.SCISSOR_TEST,o.CULL_FACE,o.STENCIL_TEST])o.disable(M);o.colorMask(!0,!0,!0,!0),o.activeTexture(o.TEXTURE0),o.bindFramebuffer(o.FRAMEBUFFER,y),o.useProgram(l.pack)};o.useProgram(l.pack),o.uniform1i(o.getUniformLocation(l.pack,"t"),0);let V=o.getUniformLocation(l.pack,"L");o.bindBuffer(o.PIXEL_PACK_BUFFER,m),o.bufferData(o.PIXEL_PACK_BUFFER,c*f*16,o.STREAM_COPY),o.bindBuffer(o.PIXEL_PACK_BUFFER,null);for(let M=0;M<i;M++){let T=Math.max(1,r>>M),A=Math.max(1,s>>M),C=Math.ceil(T/4),N=Math.ceil(A/4),G=Math.max(1,Math.round(C*N/65536));for(let B=0;B<G;B++){let Y=Math.floor(N*B/G),ie=Math.floor(N*(B+1)/G);o.bindTexture(o.TEXTURE_2D,u),o.viewport(0,0,C,N),o.enable(o.SCISSOR_TEST),o.scissor(0,Y,C,ie-Y),o.uniform1i(V,M),o.drawArrays(o.TRIANGLES,0,3),o.disable(o.SCISSOR_TEST),G>1&&(e.resetState(),yield,O())}o.bindBuffer(o.PIXEL_PACK_BUFFER,m),o.readPixels(0,0,C,N,o.RGBA_INTEGER,o.UNSIGNED_INT,0),o.bindBuffer(o.PIXEL_PACK_BUFFER,null),o.bindTexture(o.TEXTURE_2D,h),o.pixelStorei(o.UNPACK_FLIP_Y_WEBGL,!1),o.pixelStorei(o.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),o.bindBuffer(o.PIXEL_UNPACK_BUFFER,m),o.compressedTexSubImage2D(o.TEXTURE_2D,M,0,0,T,A,l.format,C*N*16,0),o.bindBuffer(o.PIXEL_UNPACK_BUFFER,null)}if(b)p=!0;else{let M=o.createTexture();o.bindTexture(o.TEXTURE_2D,M),o.texStorage2D(o.TEXTURE_2D,1,o.RGBA8,32,32),o.framebufferTexture2D(o.FRAMEBUFFER,o.COLOR_ATTACHMENT0,o.TEXTURE_2D,M,0),o.useProgram(l.same),o.uniform1i(o.getUniformLocation(l.same,"t"),0),o.uniform1i(o.getUniformLocation(l.same,"u"),1),o.bindTexture(o.TEXTURE_2D,u),o.activeTexture(o.TEXTURE1),o.bindTexture(o.TEXTURE_2D,h),o.viewport(0,0,32,32),o.drawArrays(o.TRIANGLES,0,3);let T=new Uint8Array(4096);o.readPixels(0,0,32,32,o.RGBA,o.UNSIGNED_BYTE,T),o.activeTexture(o.TEXTURE0),o.deleteTexture(M);let A=0;for(let C=0;C<4096;C+=4)A+=T[C];if(v=A/1024/8,p=v<6&&!o.getError(),p&&!Gl.speed&&!WE){let[C,N]=Gl.speed=s9(o,l.read,u,h);N>C*1.25+.5&&(p=l.ok=!1,Gl.way+=", but slower here: not used")}p&&(bs.trust=(bs.trust||0)+1)}}catch{p=!1}if(o.deleteFramebuffer(y),o.deleteTexture(g),o.deleteBuffer(m),o.deleteVertexArray(x),e.resetState(),Gl.done.push([a,+v.toFixed(2),p]),!p)return h&&o.deleteTexture(h),t;let S=new nd.Texture;return S.wrapS=t.wrapS,S.wrapT=t.wrapT,S.name=a,Object.assign(e.properties.get(S),{__webglTexture:h,__webglInit:!0}),t.dispose(),n.close&&n.close(),t.image=null,S}var XE={ASTC:jE,setup:$E};import*as x5 from"three";var Cc=()=>new Promise(e=>{let t=!1,a=()=>{t||(t=!0,e())};requestAnimationFrame(a),setTimeout(a,60)});async function i9(e){let t=await cs(e),a=t.naturalWidth,o=t.naturalHeight,n=fs(t),r=new Uint16Array(a*o);for(let s=0;s<r.length;s++)r[s]=n[s*4]*256+n[s*4+1];return{E:r,w:a,h:o}}var Ul={worker:0,page:0,strips:0,whole:0};function YE(e){return new Promise((t,a)=>{let o=null,n=!1,r=()=>{n||(n=!0,o&&o.terminate(),Ul.page++,i9(e).then(t,a))};try{if(typeof OffscreenCanvas>"u"){r();return}o=new Worker(new URL("./maps.worker.js",import.meta.url),{type:"module"}),o.onerror=r,o.onmessage=s=>{if(!n){if(s.data.failed){r();return}n=!0,o.terminate(),Ul.worker++,t(s.data)}},o.postMessage({url:new URL(e,document.baseURI).href}),setTimeout(r,2e4)}catch{r()}})}async function rd(e,t,a=256){let o=t.image,n=e.getContext();if(!(typeof ImageBitmap<"u"&&o instanceof ImageBitmap)||e.properties.get(t).__webglInit)return Ul.whole++,t;let r=o.width,s=o.height,l=Math.floor(Math.log2(Math.max(r,s)))+1,u=null,i=()=>{e.state.activeTexture(n.TEXTURE0),e.state.bindTexture(n.TEXTURE_2D,u)};try{let c=[];u=n.createTexture(),i(),n.texStorage2D(n.TEXTURE_2D,l,n.RGBA8,r,s);let f=(p,v)=>n.texParameteri(n.TEXTURE_2D,p,v);f(n.TEXTURE_WRAP_S,t.wrapS===x5.RepeatWrapping?n.REPEAT:n.CLAMP_TO_EDGE),f(n.TEXTURE_WRAP_T,t.wrapT===x5.RepeatWrapping?n.REPEAT:n.CLAMP_TO_EDGE),f(n.TEXTURE_MAG_FILTER,n.LINEAR),f(n.TEXTURE_MIN_FILTER,n.LINEAR_MIPMAP_LINEAR);let h=n.getExtension("EXT_texture_filter_anisotropic");h&&t.anisotropy>1&&n.texParameterf(n.TEXTURE_2D,h.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(t.anisotropy,e.capabilities.getMaxAnisotropy()));for(let p=0;p<s;p+=a)c.push(createImageBitmap(o,0,p,r,Math.min(a,s-p),{premultiplyAlpha:"none",colorSpaceConversion:"none"}));for(let p=0;p<c.length;p++){let v=await c[p];await Cc(),i(),n.pixelStorei(n.UNPACK_FLIP_Y_WEBGL,!1),n.pixelStorei(n.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),n.pixelStorei(n.UNPACK_ALIGNMENT,4),n.texSubImage2D(n.TEXTURE_2D,0,0,p*a,n.RGBA,n.UNSIGNED_BYTE,v),v.close()}await Cc(),i(),n.generateMipmap(n.TEXTURE_2D),Object.assign(e.properties.get(t),{__webglTexture:u,__webglInit:!0,__version:t.version}),Ul.strips++,await Cc()}catch{u&&n.deleteTexture(u),e.state.reset(),Ul.whole++}return t}var $h=new d(.87462,-.48481,0);function ZE(e,t){let a=new Qe.Matrix3,{eye:o,state:n,Deform:r,Fire:s}=e,l=new d,u=s.tex,i=15,c=$?1.6:2,f=GE({airless:t.airless,s:e.s,relief:t.relief},r),{elevAt:h,sampleGround:p,isSea:v,heightAt:g,vnoise:y}=f,m=BE(e),x=null;function b(K,se,we){x=K,f.setMap(K,se,we),t.relief&&t.relief.tall&&(r.shape=f.outline()),m.map({airless:t.airless,s:e.s,relief:t.relief},f.map)}let S=new d,E=null;function w(K){E=K}function k(K){return E?E(K):g(K.x,K.y,K.z,.008)+(e.Gas&&e.Gas.busy?e.Gas.heightAt(K.x,K.y,K.z):0)}function O(K){let se=K.length(),we=se<6431?r.inTunnel(K):-1;return we>=0?we:(S.copy(K).divideScalar(se),se-6371-k(S))}let V=document.createElement("canvas");V.width=1024,V.height=512;let M=V.getContext("2d"),T={tNz:yn,...t.gas?dE():{},...lE(),...$0.U,...gs,uFireOn:{value:0},tDay:{value:null},tSharp:{value:null},uShC:{value:new Qe.Vector4(0,0,1,0)},...e.Waves.U,...e.Lava.U,...e.Sea.U,tNight:{value:null},tRing:{value:null},uKind:{value:new Qe.Vector4(t.airless?1:0,t.dusty?1:0,t.hazy?1:0,0)},uFill:{value:t.small?new d(.13,.17,.23):new d(.01,.012,.016)},uRing:{value:t.rings?new d(t.rings.r0,t.rings.r1,1):new d(1,2,0)},tWater:{value:null},tCloudMap:{value:null},...ta,...IE(qE(t)),tGround:{value:null},tRock:ma,tScar:{value:new Qe.CanvasTexture(V)},tCity:{value:null},uSeam:{value:0},tFire:{value:u},uS1:{value:Array.from({length:20},()=>new d)},uS2:{value:Array.from({length:100},()=>Je())},uKid:{value:new Int32Array(40)},uN1:{value:0},uTun:{value:Array.from({length:bi},()=>Je())},uTunO:{value:Array.from({length:bi},()=>new Qe.Vector4(0,0,0,1e9))},uCr:{value:Array.from({length:wi},()=>Je())},uCrH:{value:Array.from({length:wi},()=>Je())},uCity:{value:new Qe.Vector4(-1.2908448330057671,.008436894333371027,.7792622402459056,.007669903939428124)},uScar:{value:0},uCityAt:{value:new d(Math.cos(-1.29084483)/Math.cosh(.77926224),Math.sin(-1.29084483)/Math.cosh(.77926224),Math.tanh(.77926224))},uSun:{value:e.sun},...e.light,uMoon:{value:$h},uTurn:{value:a},uTe:{value:new Qe.Vector4(-1e4,0,0,0)},uOff:{value:new d},uEyeUp:{value:new d},uTime:{value:0},uCrack:{value:0},uHeave:{value:0},uFlat:{value:0},uBurnt:{value:Je()},uCold:{value:0},uBs:{value:new Qe.Vector2(e.s,1/e.s)},uTone:{value:t.tone||1},uFrost:{value:Je()},uIce:{value:Array.from({length:jh},()=>new Qe.Vector4(0,0,1,0))},uIceN:{value:0},uShat:{value:Je()},uVac:{value:new Qe.Vector2},uBulge:{value:new Qe.Vector4(1,0,0,0)},uPeel:{value:0},uPeelIce:{value:t.name==="uranus"||t.name==="neptune"?1:0},uBo:{value:Array.from({length:10},()=>Je())},uBoT:{value:new Float32Array(10)},uBoN:{value:0}},A=0;function C(K,se){if(!K){T.uBoN.value=A=0;return}let we=T.uBo.value,be=T.uBoT.value,tt=T.uBoN.value;for(let ut=0;ut<tt;ut++)if(Math.hypot(we[ut].x-K.x,we[ut].y-K.y,we[ut].z-K.z)*6371<we[ut].w*.4){se>we[ut].w?(be[ut]=Math.min(be[ut],.8),we[ut].w=se):we[ut].w=Math.min(4200,we[ut].w*1.004);return}let Ve=tt<10?tt:A++%10;we[Ve].set(K.x,K.y,K.z,se),be[Ve]=0,T.uBoN.value=Math.min(10,tt+1)}let N=K=>{let se=T.uBoT.value;for(let we=0;we<T.uBoN.value;we++)se[we]+=K},{VERT:G,GROUND_GLSL:B,FRAG:Y}=PE(t.gas,!!(t.maps&&t.maps.glow)),ie=new Qe.ShaderMaterial({uniforms:T,vertexShader:G,fragmentShader:Y}),ne=Am(ie);ne.fragmentShader=Qn(ne.fragmentShader,/if\(bored\(Pp\)[^;]*;/,"");let _=n.groundAll?null:[ie,ne].map(K=>{let se=K.clone();return se.uniforms=T,se.fragmentShader=`#define CLEAN
`+K.fragmentShader,se}),P=()=>!r.list.length&&!r.tunnels.length&&!(e.cut||T.uScar.value||T.uFireOn.value||T.uCrack.value||T.uHeave.value||T.uFlat.value)&&!(T.uIceN.value||T.uLvN.value||T.uWvN.value||T.uBoN.value||T.uSeaOn.value||T.uPeel.value||T.uN1.value)&&!(T.uFrost.value.w||T.uBurnt.value.w||T.uBulge.value.w||T.uVac.value.x||T.uVac.value.y||T.uGsN&&T.uGsN.value)&&T.uTe.value.x<-9e3&&T.uTe.value.y<=.001&&T.uTe.value.z<=.001,te=!1,X=new Qe.Group;X.scale.setScalar(e.s);let J=new d,ae=new Qe.BufferAttribute(UE(),1),re=64;class oe{constructor(se,we,be,tt,Ve){this.face=se,this.level=we,this.a=be,this.b=tt,this.size=2/(1<<we),this.parent=Ve,this.children=null,this.mesh=null,this.queued=!1,this.job=0,this.dir=this.point(be+this.size/2,tt+this.size/2,new d),this.width=6371*Math.PI/2/(1<<we),this.center=this.dir.clone().multiplyScalar(6371+(x?t.gas?g(this.dir.x,this.dir.y,this.dir.z,.008):k(this.dir):0))}point(se,we,be){let[tt,Ve,ut]=Nl[this.face];return be.set(tt[0]+se*Ve[0]+we*ut[0],tt[1]+se*Ve[1]+we*ut[1],tt[2]+se*Ve[2]+we*ut[2]).normalize()}get order(){return{face:this.face,a:this.a,b:this.b,size:this.size,width:this.width,C:this.center.toArray(),dir:this.dir.toArray()}}build(){this.job=0,this.dirty=!1,this.take(f.patch(this.order))}ask(){let se=this.job=++ke;this.dirty=!1,m.run("patch",this.order,we=>{this.job===se&&Ce.push([this,we,se])},()=>{this.job===se&&(this.job=0,this.dirty=!!this.mesh,this.mesh&&!this.queued&&(this.queued=!0,ye.push(this)))})}drop(){let se=this.mesh.geometry;se.setIndex(null),se.dispose()}take(se){let we=this.center,be=new Qe.BufferGeometry,tt=(At,S0,Et)=>be.setAttribute(At,new Qe.BufferAttribute(S0,Et));if(tt("position",se.pos,3),tt("normal",se.nor,3),tt("uv",se.uv,2),tt("aH",se.aH,1),tt("aCut",se.aCut,1),tt("aBurn",se.aBurn,1),be.setIndex(ae),be.boundingSphere=new Qe.Sphere(new d,se.far+(t.gas?2400:0)),this.hi=se.hi,this.far=se.far,He=Math.min(He,se.lo),this.mesh){this.drop(),this.mesh.geometry=be;return}let Ve=this.mesh=new Qe.Mesh(be,ie);Ve.matrixAutoUpdate=!1,Ve.visible=!1;let ut=new d((we.x%re+re)%re,(we.y%re+re)%re,(we.z%re+re)%re),a0=we.clone();Ve.onBeforeRender=()=>{T.uOff.value.copy(ut),T.uEyeUp.value.copy(a0),Ve.material.uniformsNeedUpdate=!0},X.add(Ve)}dispose(){this.gone=!0,this.job=0,this.children&&(this.children.forEach(se=>se.dispose()),this.children=null),this.mesh&&(X.remove(this.mesh),this.drop(),this.mesh=null)}hide(){this.mesh&&(this.mesh.visible=!1),this.children&&this.children.forEach(se=>se.hide())}}let pe=[],ye=[],ke=0,$e=!1,Ce=[],kt=30,Ne={patches:0,building:0},Dt=new d,Ot=t.relief&&t.relief.tall?20581:0,Ee=!0,He=0;function Ge(K,se,we){let be=6371+He-.1-Math.max(0,we-6371)/5e3;return se-Math.asin(L(K.far/6371,0,1))>Math.acos(L(be/we,0,1))+Math.acos(L(be/(6371+K.hi),0,1))}function Ye(K,se,we){let be=J.subVectors(K.center,Dt).length(),tt=Math.acos(L(K.dir.dot(we),-1,1)),Ve=Math.acos(L((6371-r.maxCut)/(se+2),0,1))+(r.maxCut>1?Math.acos(1-r.maxCut/6371):0)+(e.cut?.6:.035)+K.width*.8/6371+(Ot?Math.acos(6371/(6371+(K.hi===void 0?Ot:K.hi))):0),ut=K.level>1&&tt>Ve+.05,a0=be;if(W>1.3&&be>1e-6&&Math.acos(L(J.subVectors(K.center,l).dot(Z)/be,-1,1))<.95/W+K.width*.8/be&&(a0=be/W),!ut&&K.level<i&&a0<(Ot?K.width*K.center.length()/6371:K.width)*(K.children?c*1.15:c)){if(!K.children){let Et=K.size/2;K.children=[new oe(K.face,K.level+1,K.a,K.b,K),new oe(K.face,K.level+1,K.a+Et,K.b,K),new oe(K.face,K.level+1,K.a,K.b+Et,K),new oe(K.face,K.level+1,K.a+Et,K.b+Et,K)]}let S0=!0;for(let Et of K.children)Et.mesh||(S0=!1,!Et.queued&&($e||!Et.job)&&(Et.queued=!0,ye.push(Et)),Et.prio=J.subVectors(Et.center,l).length()/Et.width);if(S0){K.mesh&&(K.mesh.visible=!1);for(let Et of K.children)Ye(Et,se,we);return}for(let Et of K.children)Et.hide()}else K.children&&(K.children.forEach(S0=>S0.dispose()),K.children=null);K.mesh&&(K.mesh.visible=!ut&&!(te&&Ge(K,tt,se)),K.mesh.material=te?_[be>K.width*1.3?1:0]:Ee&&be>K.width*1.3?ne:ie,K.mesh.position.subVectors(K.center,l),K.mesh.updateMatrix(),K.mesh.matrixWorldNeedsUpdate=!0,ut||Ne.patches++)}t.gas&&(e.Gas=vE(T));let W=1,Z=new d,me=new d,Le=new Qe.Matrix4,_e=()=>!ye.length&&!m.busy;function Re(K=5){if(T.uBs.value.set(e.s,1/e.s),T.uTime.value=n.t,T.uCrack.value=n.crack,e.first||a.setFromMatrix4(Le.makeRotationFromQuaternion(e.Q)),T.uFireOn.value=s.any?1:0,E||(X.visible=n.phase!=="gone",l.copy(o),e.cut&&e.cut.on&&e.cut.seen(l),!X.visible))return;Ne.patches=0,Ee=!r.tunnels.length&&!e.cut,te=!!_&&P();let se=0;{let Ve=performance.now();for(;Ce.length&&($e||se<2||performance.now()-Ve<2.5);){let[ut,a0,At]=Ce.shift();ut.gone||ut.job!==At||(ut.job=0,ut.take(a0),se++)}}Dt.copy(l),e.Gas&&e.Gas.busy&&(me.copy(l).normalize(),Dt.addScaledVector(me,-e.Gas.heightAt(me.x,me.y,me.z)));let we=Dt.length();me.copy(l).divideScalar(we),W=n.zoom,W>1.3&&e.inw(n.look,Z);for(let Ve of pe)Ye(Ve,we,me);ye=ye.filter(Ve=>!Ve.gone&&(!Ve.parent||Ve.parent.children&&Ve.parent.children.includes(Ve))&&(!Ve.mesh||Ve.dirty)),ye.sort((Ve,ut)=>Ve.prio-ut.prio);let be=performance.now(),tt=0;if(m.on&&!$e)for(let Ve=0;Ve<ye.length&&Me()<kt;){let ut=ye[Ve];if(ut.job){Ve++;continue}ye.splice(Ve,1),ut.queued=!1,ut.ask(),Ue.add(ut)}else for(;ye.length&&(performance.now()-be<K||tt<1);){let Ve=ye.shift();Ve.queued=!1,Ve.build(),tt++}return Ne.building=ye.length+Me(),tt+se}let Ue=new Set,Me=()=>{for(let K of Ue)K.job||Ue.delete(K);return Ue.size};function Fe(K=300){$e=!0;for(let se of Ue)se.job&&se.mesh&&!se.gone&&!se.queued&&(se.dirty=!0,se.queued=!0,ye.push(se));try{for(let se=0;se<K&&Re(1e9);se++);}finally{$e=!1}}function We(K,se){let we=be=>{Math.acos(L(be.dir.dot(K),-1,1))>se+(be.level?be.width*.75/6371:1)||(be.mesh&&!be.dirty&&(be.dirty=!0,be.prio=J.subVectors(be.center,l).length()/be.width,be.queued||(be.queued=!0,ye.push(be))),be.children&&be.children.forEach(we))};pe.forEach(we)}let Be=new Qe.Group;X.add(Be);let dt=new Qe.ShaderMaterial({side:Qe.DoubleSide,uniforms:{uSun:T.uSun,uTime:T.uTime,uHeat:{value:1},uPurple:{value:0},uReach:{value:1e9},uAx:{value:new d},tGround:{value:null},tNz:yn},vertexShader:ve+"varying vec3 vPl, vN; void main(){ vPl=position; vN=normal; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); "+le+"}",fragmentShader:xe+`
uniform vec3 uSun;
uniform vec3 uAx;
uniform float uTime, uHeat, uPurple, uReach;
uniform highp sampler2DArray tGround;
varying vec3 vPl, vN;
`+Ar+`
void main(){ float ahead=uReach-dot(vPl,uAx); if(ahead<0.0) discard; `+de+` float depth=1.0-length(vPl)/${6371}.0; vec3 n=-normalize(vN)*(gl_FrontFacing?-1.0:1.0);
  vec3 w=pow(abs(normalize(vN)),vec3(4.0));
  w/=w.x+w.y+w.z;
  vec3 q=vPl/900.0;
  float tx=texture(tGround,vec3(q.yz,4.0)).a*w.x+texture(tGround,vec3(q.zx,4.0)).a*w.y+texture(tGround,vec3(q.xy,4.0)).a*w.z;
  float wob=vno(vPl*0.0016)*9.0+vno(vPl*0.005)*4.0, band=0.5+0.5*sin(depth*${6371}.0*0.006+wob+tx*4.0);
  vec3 rock=mix(vec3(0.20,0.15,0.11),vec3(0.075,0.062,0.058),band)*(0.5+1.1*tx);
  float molten=smoothstep(0.36,0.46,depth); rock=mix(rock,vec3(0.055,0.022,0.014),molten); // past the crust the walls are melt
  vec3 col=rock*(max(dot(n,uSun),0.0)*1.6+0.2);
  {
    float m1=vno(vPl*0.0022+uTime*0.12), m2=1.0-abs(vno(vPl*0.006+m1*3.0-uTime*0.1)*2.0-1.0), mh=clamp(0.2+0.6*m1+0.6*m2*m2-0.3*tx,0.0,1.2);
    col+=mix(vec3(0.55,0.05,0.005),vec3(2.8,1.0,0.14),mh*mh)*molten;
  }
  col+=vec3(2.6,0.5,5.2)*uPurple*(exp(-ahead/500.0)*step(uReach,1e8)*2.0+0.35*smoothstep(0.35,0.75,vno(vPl*0.008+uTime*0.4)));   // the drill's own glow, brightest where it is cutting
  col+=mix(vec3(1.6,0.42,0.06),vec3(1.1,0.22,1.7),clamp(uPurple*1.5,0.0,1.0))*uHeat*(0.05+0.6*smoothstep(0.45,0.8,vno(vPl*0.006+vec3(0.0,0.0,uTime*0.15))))*(0.3+0.7*tx);   // fresh walls glow, in flowing streaks
  gl_FragColor=vec4(col,1.0); }`}),lt=56,Pe=44,Ze=new d,Ie=new d;function h0(K){let se=K.userData.c,we=new d(se.x,se.y,se.z),be=new d(se.ox||0,se.oy||0,se.oz||0),tt=new d(we.y,-we.x,.1).cross(we).normalize(),Ve=new d().crossVectors(we,tt),ut=K.geometry.attributes.position.array,a0=se.core||0,At=(Et,ya)=>{Ie.copy(Et).addScaledVector(we,ya);let Ta=Ie.length();return Ie.divideScalar(Ta),Ta<=6371+L(g(Ie.x,Ie.y,Ie.z,se.rho*.1),-6371*.97,80)},S0=(Et,ya)=>{let Ta=Math.sqrt(Math.max(1,6431**2-Et.lengthSq())),wa=26,Ra=Ta,ba=0;for(let R0=1;R0<=wa;R0++){let Zt=Ta*(1-R0/wa);if(At(Et,ya*Zt)){ba=Zt;break}Ra=Zt}for(let R0=0;R0<7;R0++){let Zt=(Ra+ba)/2;At(Et,ya*Zt)?ba=Zt:Ra=Zt}return ya*Math.max(1,ba-(se.drill?0:se.rho*.05))};for(let Et=0;Et<=lt;Et++){let ya=Et/lt*Math.PI*2,Ta=Math.cos(ya),wa=Math.sin(ya);Ze.copy(be).addScaledVector(tt,Ta*se.rho).addScaledVector(Ve,wa*se.rho);let Ra=S0(Ze,-1),ba=a0?-Math.sqrt(Math.max(0,a0*a0-Ze.lengthSq()))+30:S0(Ze,1);for(let R0=0;R0<=Pe;R0++){let Zt=Ra+(ba-Ra)*R0/Pe,l0=2.1/se.rho;Ie.copy(Ze).addScaledVector(we,Zt);let m0=y(Ie.x*l0+5,Ie.y*l0,Ie.z*l0)*.7+y(Ie.x*l0*2.7,Ie.y*l0*2.7+9,Ie.z*l0*2.7)*.3,dn=se.rho*.42*m0;Ie.addScaledVector(tt,Ta*dn).addScaledVector(Ve,wa*dn);let bh=(Et*(Pe+1)+R0)*3;ut[bh]=Ie.x,ut[bh+1]=Ie.y,ut[bh+2]=Ie.z}}K.geometry.attributes.position.needsUpdate=!0,K.geometry.computeVertexNormals(),se.ver=r.version}let ht=0,p0=0,Rt=new Array(bi).fill(null);function vt(K){let se=ht++%bi;if(Rt[se]){let a0=Rt[se];r.tunnels=r.tunnels.filter(At=>At!==a0.userData.c),[a0,a0.userData.cap].forEach(At=>{At&&(Be.remove(At),At.geometry.dispose())})}let we=[];for(let a0=0;a0<lt;a0++)for(let At=0;At<Pe;At++){let S0=a0*(Pe+1)+At,Et=S0+Pe+1;we.push(S0,Et,S0+1,Et,Et+1,S0+1)}let be=new Qe.BufferGeometry;be.setAttribute("position",new Qe.BufferAttribute(new Float32Array((lt+1)*(Pe+1)*3),3)),be.setIndex(we);let tt=dt.clone();Object.assign(tt.uniforms,{uSun:T.uSun,uTime:T.uTime,tGround:T.tGround,tNz:yn}),tt.uniforms.uAx.value.set(K.x,K.y,K.z);let Ve=new Qe.Mesh(be,tt);if(Ve.frustumCulled=!1,Ve.userData.c=K,Rt[se]=Ve,Be.add(Ve),h0(Ve),T.uTun.value[se].set(K.x,K.y,K.z,K.rho),T.uTunO.value[se].set(K.ox||0,K.oy||0,K.oz||0,K.drill?K.s1:1e9),K.slot=se,K.drill)return Ve;let ut=new d(K.x,K.y,K.z);return r.add(ut.clone().negate(),K.rho*1.5,K.rho*.5,K.t0),We(ut,K.r*2.7/6371),We(ut.negate(),K.rho*4/6371),Ve}function i0(K,se){let we=K.userData.c,be=new d(we.x,we.y,we.z),tt=new d(we.ox,we.oy,we.oz),Ve=new d(be.y,-be.x,.1).cross(be).normalize(),ut=new d().crossVectors(be,Ve),a0=[],At=[],S0=14,Et=40;for(let wa=0;wa<=S0;wa++)for(let Ra=0;Ra<=Et;Ra++){let ba=wa/S0*we.rho*1.6,R0=Ra/Et*6.2832;Ze.copy(tt).addScaledVector(Ve,Math.cos(R0)*ba).addScaledVector(ut,Math.sin(R0)*ba);let Zt=Ze.length();Zt>we.core*.999&&Ze.multiplyScalar(we.core*.999/Zt),Ze.addScaledVector(be,-Math.sqrt(Math.max(0,we.core*we.core-Ze.lengthSq()))),a0.push(Ze.x/we.core,Ze.y/we.core,Ze.z/we.core)}for(let wa=0;wa<S0;wa++)for(let Ra=0;Ra<Et;Ra++){let ba=wa*(Et+1)+Ra,R0=ba+Et+1;At.push(ba,ba+1,R0,R0,ba+1,R0+1)}let ya=new Qe.BufferGeometry;ya.setAttribute("position",new Qe.Float32BufferAttribute(a0,3)),ya.setAttribute("normal",new Qe.Float32BufferAttribute(a0.slice(),3)),ya.setIndex(At);let Ta=new Qe.Mesh(ya,se);Ta.scale.setScalar(we.core),Ta.frustumCulled=!1,K.userData.cap=Ta,Be.add(Ta)}function Lt(K,se){let we=K.userData.c;Rt[we.slot]===K&&(T.uTunO.value[we.slot].w=se,K.material.uniforms.uReach.value=se,K.userData.cap&&(K.userData.cap.visible=se>=we.s1))}let xt=[];function mo(K,se){let we=xt.find(be=>be.d.dot(K)>Math.cos(be.a*.55));if(we){we.a=Math.max(we.a,Math.min(we.a+se*.06,se*1.5)),we.d.lerp(K,.05).normalize(),we.t=0;return}xt.length>=jh&&xt.shift(),xt.push({d:K.clone(),a:se*.35,t:0})}function fa(K){if(!(!xt.length&&!T.uIceN.value)){for(let se=xt.length-1;se>=0;se--){let we=xt[se];we.t+=K,we.t>40&&(we.a-=K*.006),we.a<.01&&xt.splice(se,1)}xt.forEach((se,we)=>T.uIce.value[we].set(se.d.x,se.d.y,se.d.z,se.a)),T.uIceN.value=xt.length}}function Oa(K,se){Be.position.copy(l).negate();for(let be of Rt)if(be){let tt=be.userData.c,Ve=be.material.uniforms;Ve.uHeat.value=Math.max(.2,r.heat(tt,se),n.phase==="alive"?0:1.8),Ve.uPurple.value=tt.drill?Math.exp(-(se-tt.t0)/5):0}if(se-p0>.12||se<p0){p0=se;let be=Rt.find(tt=>tt&&tt.userData.c.ver!==r.version);be&&h0(be)}let we=K.map(be=>({c:be,h:r.heat(be,se)})).filter(be=>be.h>.004).sort((be,tt)=>tt.h*tt.c.r-be.h*be.c.r).slice(0,wi);for(let be=0;be<wi;be++){let tt=we[be];tt?(T.uCr.value[be].set(tt.c.x,tt.c.y,tt.c.z,tt.c.a),T.uCrH.value[be].x=tt.h):T.uCrH.value[be].x=0}}function li(K){let se=K.userData.c;if(Rt[se.slot]===K){Rt[se.slot]=null,r.tunnels=r.tunnels.filter(we=>we!==se);for(let we of[K,K.userData.cap])we&&(Be.remove(we),we.geometry.dispose());T.uTun.value[se.slot].set(0,0,0,0),T.uTunO.value[se.slot].set(0,0,0,1e9)}}function oc(){T.uScar.value=0,e.Gas&&e.Gas.clear(),s.reset(),e.Waves.clear(),e.Lava.clear(),e.Sea.clear(),r.clear(),Be.children.forEach(K=>K.geometry.dispose()),Be.clear(),Rt.fill(null),ht=0,T.uTun.value.forEach(K=>K.set(0,0,0,0)),T.uTunO.value.forEach(K=>K.set(0,0,0,1e9)),us(),pe.forEach(K=>K.dispose()),ye=[],pe=Nl.map((K,se)=>new oe(se,0,-1,-1,null)),pe.forEach(K=>K.build()),Oa([],0)}function mn(K,se,we=1,be=1,tt=0){if(t.gas&&n.phase!=="cracking")return;let Ve=(Math.atan2(K.y,K.x)/(2*Math.PI)+.5)*V.width,ut=(.5-Math.asin(L(K.z,-1,1))/Math.PI)*V.height,a0=se/(Math.PI*6371)*V.height,At=a0/Math.max(.15,Math.sqrt(1-K.z*K.z));T.uScar.value=1,M.globalCompositeOperation="lighter";for(let S0 of[-V.width,0,V.width]){M.save(),M.translate(Ve+S0,ut),M.scale(At/a0,1);let Et=M.createRadialGradient(0,0,0,0,0,a0);Et.addColorStop(0,`rgba(${255*we|0},${255*be|0},${255*tt|0},1)`),Et.addColorStop(.6,`rgba(${200*we|0},${220*be|0},${190*tt|0},0.6)`),Et.addColorStop(1,"rgba(0,0,0,0)"),M.fillStyle=Et,M.beginPath(),M.arc(0,0,a0,0,7),M.fill(),M.restore()}T.tScar.value.needsUpdate=!0,nc=200}let Mr=0,nc=0;function Em(K){Mr+=K,!(Mr<.5)&&(Mr=0,!(nc<=0)&&(nc--,M.globalCompositeOperation="multiply",M.fillStyle="rgb(232,255,246)",M.fillRect(0,0,V.width,V.height),T.tScar.value.needsUpdate=!0))}function us(){M.globalCompositeOperation="source-over",M.fillStyle="#000",M.fillRect(0,0,V.width,V.height),T.tScar.value.needsUpdate=!0,nc=0}async function x3(K,se){if(t.gas){let At=null;t.maps.painted||(At=await Hh(t.maps.color),At.wrapS=Qe.RepeatWrapping,At.anisotropy=8,await rd(se,At),At=await v5(se,At,t.maps.key,Cc));let S0=new Qe.DataTexture(new Uint8Array(4),1,1);S0.needsUpdate=!0,T.tDay.value=At||e.paint(se).day,T.tNight.value=T.tWater.value=T.tCity.value=T.tCloudMap.value=S0,T.tGround.value=t.share().U.tGround.value,b(new Uint8Array(2),1,1),t.rings&&await sc(),us(),s.init(()=>!0),pe=Nl.map((Et,ya)=>new oe(ya,0,-1,-1,null)),pe.forEach(Et=>Et.build()),K();return}let we=t.maps||{color:"assets/moon_color.webp",elev:"assets/moon_elev.png",key:"moon"},be=we.painted?e.paint(se):null,[tt,Ve]=be?[be.day,null]:await Promise.all([Hh(we.color),YE(we.elev)]),ut=tt;ut.wrapS=Qe.RepeatWrapping,ut.anisotropy=8,be||(await rd(se,ut),ut=await v5(se,ut,we.key,Cc));let a0=new Qe.DataTexture(new Uint8Array(4),1,1);if(a0.needsUpdate=!0,T.tDay.value=ut,T.tNight.value=T.tWater.value=T.tCity.value=a0,we.glow&&Hh(we.glow).then(At=>{At.wrapS=Qe.RepeatWrapping,T.tNight.value=At,T.uSeam.value=1}).catch(()=>{}),T.tCloudMap.value=t.share().U.tCloudMap.value,T.tGround.value=t.share().U.tGround.value,t.air&&t.air.shell){let At=await Hh(t.air.shell.map);At.wrapS=Qe.RepeatWrapping,t.air.shell.tex=await rd(se,At)}be?b(be.elev,be.w,be.h):b(Ve.E,Ve.w,Ve.h),us(),s.init(()=>!0),pe=Nl.map((At,S0)=>new oe(S0,0,-1,-1,null)),pe.forEach(At=>At.build()),K()}let rc=null,Mm=new d;async function sc(){let K=t.rings,se=await new Qe.TextureLoader().loadAsync(K.map);se.generateMipmaps=!1,se.minFilter=Qe.LinearFilter,T.tRing.value=se;let we=new Qe.RingGeometry(K.r0*6371,K.r1*6371,180,12),be=new Qe.Mesh(we,new Qe.ShaderMaterial({uniforms:{tRing:T.tRing,uSun:T.uSun,uEyeL:{value:Mm},tNz:yn,uLpP:$0.U.uLpP,uLpC:$0.U.uLpC},side:Qe.DoubleSide,transparent:!0,depthWrite:!1,vertexShader:ve+"varying vec3 vP, vW; void main(){ vP=position; vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; "+le+"}",fragmentShader:xe+Ar+"uniform sampler2D tRing; uniform vec3 uSun, uEyeL; uniform vec4 uLpP[3]; uniform vec3 uLpC[3]; varying vec3 vP, vW; void main(){ "+de+`
 float r=length(vP.xy)/${6371}.0, x=(r-${K.r0.toFixed(4)})/${(K.r1-K.r0).toFixed(4)};
 vec4 c=texture2D(tRing,vec2(x,0.5));
 float d=length(vP-uEyeL);
 c.a*=smoothstep(1.2,9.0,d);
 float fine=1.0-smoothstep(300.0,6000.0,d);
 if(fine>0.0) c.a*=mix(1.0,0.45+1.1*vno(vec3(r*9000.0,0.0,0.0))*(0.88+0.24*vno(vec3(vP.xy*0.09,2.0))),fine);
      vec3 p=vP/${6371}.0;
      float b=dot(p,uSun), sh=b<0.0 ? smoothstep(0.985,1.01,length(p-uSun*b)) : 1.0;
      float same=step(0.0,uEyeL.z*uSun.z), mu=dot(normalize(vP-uEyeL),uSun);
      vec3 k=pow(c.rgb*1.5,vec3(1.6));
      gl_FragColor=vec4(k*(same>0.5 ? 1.15 : 0.55+0.5*(1.0-c.a))*(1.0+0.9*pow(max(mu,0.0),8.0))*(sh*0.985+0.015),clamp(c.a,0.0,1.0)*(1.0-0.0*sh));
      if(uLpC[2].b>0.0){
        vec3 q=uLpP[2].xyz-vW;
        vec3 F=uLpC[2]/(dot(q,q)+uLpP[2].w);
        gl_FragColor.rgb+=k*F/max(1.0,max(F.r,F.b)/1.6)*0.9;
      }
      }`}));be.frustumCulled=!1,be.renderOrder=4,rc=new Qe.Group,rc.add(be),be.onBeforeRender=()=>{},rc.userData.place=()=>{be.position.copy(o).negate();let tt=e.s0/e.s;be.scale.setScalar(tt),Mm.copy(o).divideScalar(tt)}}async function ic(K,se){if(t.airless)return x3(K,se);let we=new Qe.TextureLoader,be=async(Zt,l0)=>{let m0=await we.loadAsync(Zt);return m0.wrapS=Qe.RepeatWrapping,m0.anisotropy=8,K(),m0};be("assets/nyc.jpg").then(Zt=>{Zt.wrapS=Qe.ClampToEdgeWrapping,T.tCity.value=Hc(se,Zt,"city")});let[tt,Ve,ut,a0,At,S0,Et]=await Promise.all([be("assets/earth_day.jpg"),be("assets/earth_night.webp"),be("assets/earth_water.webp"),be("assets/earth_clouds.webp"),cs("assets/earth_elev.png").then(Zt=>(K(),Zt)),cs("assets/ground.webp").then(Zt=>(K(),Zt)),cs("assets/matkit.webp").then(Zt=>(K(),Zt))]);a0.generateMipmaps=!1,a0.minFilter=Qe.LinearFilter;let ya=Hc(se,a0,"clouds");T.tDay.value=Hc(se,tt,"day"),T.tNight.value=Hc(se,Ve,"night"),T.tWater.value=Hc(se,ut,"water"),T.tCloudMap.value=ya;{let Zt=fs(At),l0=new Uint8Array(At.naturalWidth*At.naturalHeight);for(let m0=0;m0<l0.length;m0++)l0[m0]=Zt[m0*4];b(l0,At.naturalWidth,At.naturalHeight)}cs("assets/earth_bath.png").then(Zt=>{let l0=fs(Zt),m0=new Uint8Array(Zt.naturalWidth*Zt.naturalHeight);for(let dn=0;dn<m0.length;dn++)m0[dn]=l0[dn*4];f.setBed(m0,Zt.naturalWidth,Zt.naturalHeight),m.seabed(m0,Zt.naturalWidth,Zt.naturalHeight)}).catch(()=>{});let Ta=S0.naturalWidth,wa=fs(S0),Ra=fs(Et),ba=new Uint8Array(wa.length+Ra.length);ba.set(wa),ba.set(Ra,wa.length);let R0=new Qe.DataArrayTexture(ba,Ta,Ta,ba.length/(Ta*Ta*4));return R0.format=Qe.RGBAFormat,R0.wrapS=R0.wrapT=Qe.RepeatWrapping,R0.minFilter=Qe.LinearMipmapLinearFilter,R0.magFilter=Qe.LinearFilter,R0.generateMipmaps=!0,R0.anisotropy=4,R0.needsUpdate=!0,T.tGround.value=R0,us(),s.init((Zt,l0,m0)=>h(Zt,l0,m0)>.003),pe=Nl.map((Zt,l0)=>new oe(l0,0,-1,-1,null)),pe.forEach(Zt=>Zt.build()),{cloud:ya}}let io=-1e4;function vo(K){io=K,f.setSea(K),m.sea(K),We(o.clone().normalize(),4)}function Yo(K){let se=e.paint(K);T.tDay.value=se.day,t.gas||(b(se.elev,se.w,se.h),lc.levels=null)}let lc={iceAt:mo,thaw:fa,noIce:()=>xt.length=0,remake:Yo,setSea:vo,get sea(){return io},natural:f.natural,init:ic,ready:_e,get extra(){return rc},Jobs:m,bed:f.bed,sampleGround:p,isSea:v,heightAt:g,setSurface:w,groundAt:k,altitude:O,U:T,quick:ne,slim:_,get pristine(){return te},material:ie,GROUND_GLSL:B,group:X,stats:Ne,update:Re,settle:Fe,invalidate:We,addTunnel:vt,capTunnel:i0,reachTunnel:Lt,closeTunnel:li,setHeat:Oa,blackout:C,lamps:N,restore:oc,scarAt:mn,coolScars:Em,resetScars:us};return lc}var Dr=new d(0,0,1),oM=e=>{e.Q=new Zh,e.Qi=new Zh,e.sun=at.clone(),e.inw=(t,a=t.clone())=>e.first?a.copy(t):a.copy(t).applyQuaternion(e.Qi),e.outw=(t,a=t.clone())=>e.first?a.copy(t):a.copy(t).applyQuaternion(e.Q),e.aimSun=()=>{e.sun.copy(Nt).sub(e.C).normalize(),e.first||e.sun.applyQuaternion(e.Qi)},e.pole=new d(0,0,1)},nM={hit(){},clear(){}},Fc=null,rM=e=>{Fc=e};function Es(e){let t={name:e.name,title:e.title,the:e.the,air:e.air||null,sky:e.sky,from:e.from,au:e.au||1,gas:!!e.gas,small:!!e.small,solid:!!e.solid,rings:e.rings||null,belt:!!e.belt,orb:e.orb,sys:e.sys,floor:e.gas?1.5:0,s:e.s,C:e.C,top:e.top,first:!!e.first,airless:!!e.airless,home:e.home.clone(),pads:[e.home,...(e.pads||[]).map(([o,n])=>T0(o,n))],awake:!1,coming:null,Deform:D3(),Fire:P3(e.airless),Weather:e.airless?nM:Dh};t.R=t.R0=6371*e.s,t.s0=e.s,t.light=B3(),oM(t),e.first?(t.state=F,t.eye=Q):(t.eye=new d,t.state=Object.create(F,{integ:{value:1,writable:!0},phase:{value:"alive",writable:!0},crack:{value:0,writable:!0},atmoK:{value:1,writable:!0},shake:{get:()=>F.shake,set:o=>{F.shake=o}}})),t.toLocal=(o,n)=>(n.copy(o).sub(t.C).divideScalar(t.s),e.first?n:n.applyQuaternion(t.Qi)),t.toWorld=(o,n)=>(n.copy(o).multiplyScalar(t.s),e.first||n.applyQuaternion(t.Q),n.add(t.C)),t.setEye=o=>{t.eye.copy(o),e.first||t.toWorld(o,Q)},t.track=()=>{e.first||t.toLocal(Q,t.eye),t.aimSun()},t.Waves=I3(),t.ground=t.end=t.Lava=t.Sea=null;let a=new d;return t.groundAt=o=>t.awake?t.ground.groundAt(o)*t.s:0,t.altitude=o=>t.state.phase==="gone"||!t.awake?o.distanceTo(t.C)-(t.awake?0:t.R):(t.cut&&t.cut.on?t.cut.alt:t.ground.altitude)(t.toLocal(o,a))*t.s,t.prime=()=>t.ground?!1:(t.Lava=j4(t),t.Sea=J4(t),t.ground=ZE(t,e),t.end=Fc.end(t),!0),t.raise=(o=()=>{})=>t.coming||(t.coming=(async()=>{t.prime();let n=await t.ground.init(o,Fc.renderer);return Fc.scene.add(t.ground.group,t.end.group),t.ground.extra&&Fc.scene.add(t.ground.extra),t.track(),t.awake=!0,e.first||await Fc.warm(t),n})().catch(n=>{throw t.coming=null,n})),t}var Ae=Es({name:"earth",title:"Earth",s:1,C:new d,top:14,first:!0,home:T0(k3.lat,k3.lon),the:"the Earth",sky:.0085,air:{R:[.0058,.0135,.0331],M:[.004,.004,.004],Mc:[1,1,1],H:[8,1.2],clouds:1,base:-1.5,km:110,ozone:1,ms:[.055,.085,.14],low:"Troposphere"}}),y5=-29,d0=Es({name:"moon",title:"Moon",s:1737.4/6371,C:new d,top:11.5*1.5/(1737.4/6371),airless:!0,share:()=>Ae.ground,home:T0(.67,y5+180+23.47),pads:[[26.1,3.6],[-43.3,-11.4],[9.6,-20.1],[-19.4,-92.8],[-20.4,129.1],[28,147],[5,-160]].map(([e,t])=>[e,t+y5+180]),the:"the Moon",sky:.021}),w5=Es({name:"mars",title:"Mars",s:3389.5/6371,C:new d,top:21.3*1.5/(3389.5/6371),airless:!0,dusty:!0,share:()=>Ae.ground,home:T0(-6.6,-73.5),pads:[[18.4,-128],[-4.6,137.4],[18.4,77.5],[-37,71],[-14,175],[-7,-26],[2,-101]],the:"Mars",au:1.52,sky:.0085,maps:{color:"assets/mars_color.webp",elev:"assets/mars_elev.png",key:"mars"},relief:{lo:-8.5,span:30,pits:.66,deep:.55},air:{R:[5e-4,55e-5,6e-4],M:[.0052,.0058,.007],Mc:[1,.66,.4],H:[20.8,19],clouds:0,base:-26,km:80,ms:[.1,.062,.036],low:"Thin air"}}),Lc=()=>Ae.ground,Lr=e=>e/6371,b5=Es({name:"mercury",title:"Mercury",the:"Mercury",s:Lr(2439.7),C:new d,top:14,airless:!0,tone:.5,share:Lc,au:.39,sky:.0045,home:T0(-10,-118),maps:{color:"assets/mercury_color.webp",elev:"assets/mercury_elev.png",key:"mercury"},relief:{lo:-3.5,span:7,pits:.3,deep:1}}),E5=Es({name:"venus",title:"Venus",the:"Venus",s:Lr(6051.8),C:new d,top:20,airless:!0,dusty:!0,hazy:!0,share:Lc,au:.72,sky:.0075,home:T0(2,-128),maps:{color:"assets/venus_color.webp",elev:"assets/venus_elev.png",key:"venus"},relief:{lo:-1.5,span:9,pits:.93,deep:.5},air:{R:[.0015,.0022,.0034],M:[.007,.009,.014],Mc:[1,.62,.28],H:[16.7,15],clouds:0,base:-4,km:160,ms:[.075,.04,.014],shell:{map:"assets/venus_clouds.webp",h:62,k:.985},low:"Under the clouds"}}),Jh=(e,t)=>Es({airless:!0,gas:!0,share:Lc,top:6,relief:{gas:!0},...e,maps:{color:e.map,key:e.name,painted:!!e.sys},air:{R:[4e-4,7e-4,.0014],clouds:0,base:-3,km:700,low:"In the haze",...t}}),e1=Jh({name:"jupiter",title:"Jupiter",the:"Jupiter",s:Lr(69911),C:new d,au:5.2,sky:.011,map:"assets/jupiter_color.webp",home:T0(11,-122),from:T0(-12,-80)},{M:[.007,.009,.012],Mc:[1,.86,.7],H:[5,3.4],ms:[.1,.09,.075]}),I0=Jh({name:"saturn",title:"Saturn",the:"Saturn",s:Lr(58232),C:new d,au:9.5,sky:.0085,map:"assets/saturn_color.webp",home:T0(24,-126),from:T0(24,-70),rings:{map:"assets/saturn_ring.png",r0:1.239,r1:2.27}},{M:[.009,.0105,.014],Mc:[1,.88,.66],H:[6,4.4],ms:[.11,.095,.07]}),M5=Jh({name:"uranus",title:"Uranus",the:"Uranus",s:Lr(25362),C:new d,au:19.2,sky:.0045,map:"assets/uranus_color.webp",home:T0(12,-120),from:T0(10,-80)},{R:[8e-4,.0026,.0036],M:[.008,.008,.0085],Mc:[.66,.95,1],H:[7,5.4],ms:[.055,.1,.11],km:400}),S5=Jh({name:"neptune",title:"Neptune",the:"Neptune",s:Lr(24622),C:new d,au:30,sky:.0042,map:"assets/neptune_color.webp",home:T0(-14,-122),from:T0(-8,-84)},{R:[6e-4,.0018,.0046],M:[.008,.0085,.01],Mc:[.45,.68,1],H:[7,5.2],ms:[.03,.06,.13],km:400}),Xe=Es({name:"comet",title:"Comet",the:"the comet",s:Lr(664),C:(e=>e.applyAxisAngle(Dr,1.05).setZ(e.z*.2+.62).setLength(95e6))(at.clone()),top:20581,airless:!0,small:!0,tone:.62,share:Lc,sky:0,home:T0(10,-150),from:T0(10,-120),maps:{color:"assets/comet_color.webp",elev:"assets/comet_elev.png",key:"comet",glow:"assets/comet_glow.webp"},solid:!0,relief:{lo:0,span:1424.5,pits:.72,deep:.5,tall:!0}}),Tn=Es({name:"ceres",title:"Ceres",the:"Ceres",s:Lr(469.7),C:new d,top:80,airless:!0,tone:1.15,share:Lc,orb:3,au:2.77,sky:0,belt:!0,home:T0(19.2,-122.5),pads:[[-10.9,-42.5],[-9,118],[33,-45],[-40,-70],[20,2],[-35,80]],maps:{color:"assets/ceres_color.webp",elev:"assets/ceres_elev.png",key:"ceres"},relief:{lo:-4,span:8.9,pits:.3,deep:.8}}),Po=()=>{},eM=()=>null,c9=new d,t1=(e,t,a)=>{let o={small:!1,air:null,rings:null,airless:!0,first:!1,au:1,sky:0,top:0,awake:!0,coming:null,G:1,floor:t,eye:new d,light:B3(),s:e.R/6371,state:Object.create(F,{integ:{value:1,writable:!0},phase:{value:"alive",writable:!0},crack:{value:0,writable:!0},atmoK:{value:1,writable:!0},shake:{get:()=>F.shake,set:n=>{F.shake=n}}}),Deform:D3(),Fire:P3(!0),Weather:nM,Waves:I3(),Lava:{update:Po,hit:Po,clear:Po},Sea:{update:Po,hit:Po,clear:Po},raise:async()=>!0,groundAt:()=>0,ground:{group:new JE,stats:{patches:0,building:0},update:Po,settle:Po,ready:()=>!0,groundAt:()=>0,altitude:n=>n.length()-6371,isSea:()=>!1},end:{group:new JE,orbit:{dist:6371*3},Weapons:{laser:Po},update:Po,showShip:Po,startOrbitFrom:Po,cameraUpdate:Po,pick:eM,pickPiece:eM,rebuild:Po,cometHit:Po},...e};return oM(o),o.toLocal=(n,r)=>r.copy(n).sub(o.C).divideScalar(o.s),o.toWorld=(n,r)=>r.copy(n).multiplyScalar(o.s).add(o.C),o.track=()=>{o.toLocal(Q,o.eye),o.sun.copy(at)},o.setEye=n=>o.toWorld(n,Q),o.altitude=a||(n=>n.distanceTo(o.C)-o.R*o.G*(1+(o.lift?o.lift(c9.subVectors(n,o.C)):0))),o},Se=t1({name:"sun",title:"Sun",the:"the sun",star:!0,gas:!0,R:ra,C:Nt,home:T0(4,34),from:T0(4,34)},600),k0=t1({name:"nebula",title:"Nebula",the:"the nebula",far:!0,gas:!0,R:16e6,C:new d(31e10,22e10,12e10),where:"another part of the galaxy",home:new d(.62,-.66,.42).normalize(),from:new d(.62,-.66,.42).normalize()},1,()=>61e5),Ba=Es({name:"exo",title:"Planet",the:"the planet",sys:!0,s:Lr(7600),C:new d(-12e9,-14e9,91e8),top:16,airless:!0,tone:.8,share:Lc,orb:2,au:1,sky:0,home:T0(10,0),maps:{key:"exo",painted:!0},relief:{lo:-5,span:13,pits:.72,deep:.6}}),Go=Jh({name:"exog",title:"Giant",the:"the giant",sys:!0,s:Lr(66e3),C:new d(-12e9,-14e9,92e8),orb:5,au:3,sky:0,home:T0(12,0)},{M:[.0075,.009,.0115],Mc:[.92,.9,.88],H:[5.5,3.8],ms:[.09,.09,.09]}),Ua=t1({name:"pulsar",title:"Pulsar",the:"the pulsar",far:!0,gas:!0,R:12,reach:5e5,C:new d(-22e9,17e9,-9e9),home:new d(.467,-.747,.471).normalize(),from:new d(.467,-.747,.471).normalize(),out:130,pace:60,where:"950 light years"},1),Qh=new d(Math.cos(-.3054)*Math.cos(4.4401),Math.cos(-.3054)*Math.sin(4.4401),Math.sin(-.3054)).applyAxisAngle(Dr,-Va(Do)),Zn=t1({name:"edge",title:"Edge of the sun's reach",the:"the edge of the sun's reach",far:!0,gas:!0,edge:!0,R:24e5,reach:900,C:Qh.clone().multiplyScalar(18e9),home:Qh.clone().negate(),from:Qh.clone().negate().addScaledVector(new d(-Qh.y,Qh.x,0),.42).normalize(),out:.95,pace:9e4,where:"18 billion km out"},1,()=>61e5),Ei=(e,t,a,o,n,r,s={})=>t1({name:e,title:t,the:a,far:!0,gas:!0,deep:o,R:16e6,where:n,home:new d(...r).normalize(),from:new d(...r).normalize(),...s},1,()=>61e5),f9=Ei("pillars","Pillars","the pillars","pillars","a star nursery, 6,500 light years",[1,.25,.12],{C:new d(-34e10,26e10,15e10),out:1.06}),h9=Ei("disc","Planet-forming disc","the disc","disc","a young star, 450 light years",[.78,.2,.6],{C:new d(24e10,-33e10,9e10),out:1.05}),p9=Ei("jets","Newborn star","the newborn star","jets","inside a cloud, 1,400 light years",[1,.15,.3],{C:new d(-26e10,-29e10,18e10),out:1.08}),m9=Ei("shells","Dying star's shells","the dying star's shells","shells","a dying star, 650 light years",[.7,.45,.55],{C:new d(19e10,35e10,-16e10),out:1.1}),d9=Ei("cloud","Dark cloud","the dark cloud","cloud","a cloud of dust, 500 light years",[.8,-.5,.33],{C:new d(-15e10,36e10,-21e10),out:1.3}),v9=Ei("dwarf","Brown dwarf","the brown dwarf","dwarf","a failed star, 6.5 light years",[.9,.3,.3],{C:new d(36e10,8e10,-24e10),R:12e5,out:.5,ball:.12}),x9=Ei("beyond","Above the galaxy","the space above the galaxy","out","60,000 light years up",[0,.3,1],{C:new d(6e10,-12e10,42e10),out:1.02}),id=Ei("hole","Sagittarius A*","the black hole","hole","the middle of the galaxy, 26,000 light years",[1,.2,-.1],{C:new d(-44e10,-6e10,-22e10),R:1227e4/zl,out:.93,ball:zl*1.9});Ua.deep="wreck";Ua.deepR=42e4;var Ht=[Ae,d0,w5,b5,E5,e1,I0,M5,S5,Xe,Se,k0,Tn,Ua,Ba,Go,Zn,f9,h9,p9,m9,d9,v9,x9,id],bt={star:null,plan:null,at:new d(-12e9,-14e9,9e9)},G0=e=>e.far?!1:bt.star?!!e.sys||!!e.star:!e.sys,Dc={w:null},Wa=()=>Ht.filter(e=>e.awake&&!e.star&&!e.far),Q0={dir:new d,dist:o0,scale:1,size:.041,least:.0012},T5=e=>F.big?Math.max(1,Math.min(8.9,Math.pow(e/26e5,.75))):Math.max(1,Q0.least*e/ra),sM={},iM={},tM=new Zh,sd=new Zh,g9=new l9,Xh=new d,aM=new d,Yh=new d,y9=new u9,w9=new Zh().setFromAxisAngle(Dr,-(y5+180)*Math.PI/180);function Mi(e,t=0){let a=-Va(e),o=(r,s)=>s.set(r.x,r.y,r.z).applyAxisAngle(Dr,a),n=go("earth",e,iM);tM.setFromAxisAngle(Dr,a),o({x:-n.x,y:-n.y,z:-n.z},Nt);for(let r of Ht)if(Ah(r.name)&&r!==Ae){let s=go(r.name,e,sM);s.x-=n.x,s.y-=n.y,s.z-=n.z,o(s,r.C);let[l,u,i]=H4(r.name,e);r.Q.copy(tM).multiply(sd.setFromAxisAngle(Dr,l)).multiply(sd.setFromEuler(g9.set(u,0,0))).multiply(sd.setFromAxisAngle(Dr,i))}a1(e,t,d0.C),Xh.copy(d0.C).normalize().negate(),Yh.set(ha.x,ha.y,ha.z).applyAxisAngle(Dr,a),Yh.addScaledVector(Xh,-Yh.dot(Xh)).normalize(),aM.crossVectors(Yh,Xh),d0.Q.setFromRotationMatrix(y9.makeBasis(Xh,aM,Yh)).multiply(w9),bt.star&&Nt.copy(bt.at);for(let r of Ht)r.spinA&&(r===d0||Ah(r.name)&&r!==Ae)&&r.Q.multiply(sd.setFromAxisAngle(Dr,r.spinA)),r.Qi.copy(r.Q).invert(),r.pole.set(0,0,1).applyQuaternion(r.Q)}function a1(e,t,a){let o=cc(e,sM);if(a.set(o.x,o.y,o.z),t){let n=go("earth",e,iM),r=a.length(),s=Math.max(0,-(a.x*n.x+a.y*n.y+a.z*n.z)/r/Math.hypot(n.x,n.y,n.z));a.z+=r*t*Math.pow(s,40),a.setLength(r)}return a.applyAxisAngle(Dr,-Va(e))}var g5=new d;function lM(e=null){if(e&&e.deep&&e!==Ua){at.copy(e.lightAt||e.C).sub(Q).normalize(),ka.copy(Q).addScaledVector(at,pc),Q0.dist=1e12,Q0.scale=1e-6,Q0.size=1e-6;return}if(e===Ua){at.subVectors(Ua.C,Q).normalize(),ka.copy(Q).addScaledVector(at,pc),Q0.dist=1e12,Q0.scale=1e-6,Q0.size=1e-6;return}if(Q.distanceTo(k0.C)<k0.R*6){at.set(.02,.05,.02).multiplyScalar(k0.R).add(k0.C).sub(Q).normalize(),ka.copy(Q).addScaledVector(at,pc),Q0.dist=1e12,Q0.scale=1e-6,Q0.size=1e-6;return}g5.subVectors(Nt,Q);let t=g5.length(),a=e===Se;at.copy(g5).divideScalar(t);let o=t<48e6||a&&t<4e8?t:pc*t/o0;ka.copy(Q).addScaledVector(at,o),Q0.dir.copy(at);{let n=T5(t),r=Se.G;Q0.dist=t/(r>=1?Math.max(n,r):n*r)}Q0.scale=o/Q0.dist,Q0.size=ra/Q0.dist}function uM(e){if(Dc.w)return Dc.w;let t=bt.star?Ba:Ae,a=1e30;for(let o of Ht){if(!o.far&&!G0(o))continue;let n=e.distanceTo(o.C)/o.R/(o.star?Math.max(1,o.G):1);o.star&&n>12||o.far&&n>(o.reach||6)||n<a&&(a=n,t=o)}return t}Mi(Do);for(let e of Ht)e.track();import*as s0 from"three";import*as $_ from"three";var ud=new Map,ld=[1,.5,.2],Z_=new d,cM={w:null,col:new d,at:new d};function fM(e){cM.w=null;for(let t of Wa()){if(!G0(t))continue;let a=t.state,o=ud.get(t)||0;o=a.phase==="gone"?o+e:0,ud.set(t,o);let n=a.phase==="cut"?.5:Math.min(.35,(t.Fire.burning||0)*.7),r=a.phase==="gone"?2*Math.exp(-o/5)+.55*Math.exp(-o/32):a.phase==="cracking"?.35+.75*a.crack:n;if(r<.02||Q.distanceTo(t.C)<t.R*1.5||a.phase==="gone"&&o>150)continue;let l=a.phase==="gone"?Math.exp(-o/6):.2,u=.93+.07*Math.sin(F.t*7.3)*Math.sin(F.t*4.1);ld[0]=1,ld[1]=.4+.32*l,ld[2]=.12+.34*l,$0.far(t.C,r*u*(55*t.R)**2,t.R*6,ld)&&(cM.w=t)}}function _c(e,t,a){let o=$0.U.uLpP.value[2],n=$0.U.uLpC.value[2];if(n.z<=0)return t.set(0,0,0),0;a.set(o.x+Q.x-e.x,o.y+Q.y-e.y,o.z+Q.z-e.z);let r=a.lengthSq(),s=1/(r+o.w);a.normalize(),t.copy(n).multiplyScalar(s);let l=Math.max(t.x,t.y,t.z);return l>1.5&&t.multiplyScalar(1.5/l),l}var pd=new s0.Group,hM=4e8,b9=new s0.SphereGeometry(1,40,24),fd={value:null},R5=[];async function mM(){fd.value=await new s0.TextureLoader().loadAsync("assets/orbs.webp"),fd.value.generateMipmaps=!1,fd.value.minFilter=s0.LinearFilter}Ht.forEach((e,t)=>{let a=new s0.ShaderMaterial({uniforms:{t:fd,uSun:{value:new d},uLit:{value:F0.col},uGd:{value:new d},uGc:{value:new d},uTint:{value:new d(1,1,1)},uAt:{value:(r=>new s0.Vector2(r%3,2-Math.floor(r/3)))(e.orb??t)},uAir:{value:new d(...e.air?e.air.Mc:[0,0,0]).multiplyScalar(e.air?.35:0)}},vertexShader:ve+`
varying vec3 vN, vV, vG;
void main(){
  vN=position;
  vG=mat3(modelMatrix)*position;
  vec4 p=modelMatrix*vec4(position,1.0);
  vV=-p.xyz;
  gl_Position=projectionMatrix*viewMatrix*p;`+le+"}",fragmentShader:xe+"uniform sampler2D t; uniform vec3 uSun, uAir, uLit, uTint, uGd, uGc; uniform vec2 uAt; varying vec3 vN, vV, vG; void main(){ "+de+`
 vec3 n=normalize(vN);
 vec2 q=vec2(atan(n.y,n.x)/6.2831853+0.5,asin(clamp(n.z,-1.0,1.0))/3.14159265+0.5);
 vec3 c=pow(textureLod(t,(uAt+clamp(q,vec2(0.004,0.008),vec2(0.996,0.992)))/3.0,0.0).rgb,vec3(2.2))*uTint;
 vec3 g=normalize(vG), l=max(dot(g,uSun),0.0)*uLit;
 float rim=pow(1.0-max(dot(g,normalize(vV)),0.0),3.0);
 gl_FragColor=vec4(c*(l*2.1+0.004)+uAir*rim*l*1.6+c*uGc*max(dot(g,uGd),0.0)*1.6,1.0);
 }`}),o=new s0.Mesh(b9,a);o.frustumCulled=!1,o.visible=!1,pd.add(o);let n={w:e,m:o,ring:null};if(e.rings){let r=new s0.Mesh(new s0.RingGeometry(e.rings.r0,e.rings.r1,64,1),new s0.ShaderMaterial({side:s0.DoubleSide,transparent:!0,depthWrite:!1,vertexShader:ve+"varying float r; void main(){ r=length(position.xy); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); "+le+"}",fragmentShader:xe+"varying float r; void main(){ "+de+" float gap=smoothstep(0.03,0.015,abs(r-1.99)); gl_FragColor=vec4(vec3(0.62,0.54,0.42),(r<1.53 ? 0.35 : 0.85)*(1.0-gap)); }"}));r.frustumCulled=!1,o.add(r)}R5.push(n)});var Bl=new d;function dM(e,t=!1){for(let{w:a,m:o}of R5){if(a.star||a.far||!G0(a)){o.visible=!1,a.awake&&!a.star&&!a.far&&(a.ground.group.visible=a.end.group.visible=!1,a.ground.extra&&(a.ground.extra.visible=!1));continue}Bl.subVectors(a.C,Q);let n=Bl.length(),r=!a.small&&!a.star&&!a.far&&!t&&a.state.phase!=="gone"&&(!a.awake||n>hM);if(o.visible=r,a.awake){let l=n<=hM;a.ground.group.visible=l&&a.state.phase!=="gone",a.end.group.visible=l,a.ground.extra&&(a.ground.extra.visible=l)}if(!r)continue;let s=n<2e6?n:2e6*(1+.05*Math.log(n/2e6));o.position.copy(Bl).multiplyScalar(s/n),_c(a.C,o.material.uniforms.uGc.value,o.material.uniforms.uGd.value),a.tint&&o.material.uniforms.uTint.value.fromArray(a.tint).multiplyScalar(1.6),a.first||o.quaternion.copy(a.Q),o.material.uniforms.uSun.value.copy(a.sun),a.first||o.material.uniforms.uSun.value.applyQuaternion(a.Q),o.scale.setScalar(a.R*e(a,n)*s/n)}}var E9={earth:[.43,.62,.78,1],moon:[.12,1,.98,.93],mercury:[.14,1,.88,.76],venus:[.69,1,.97,.86],mars:[.17,1,.58,.34],jupiter:[.54,1,.92,.8],saturn:[.6,1,.9,.68],uranus:[.49,.66,.95,1],neptune:[.44,.45,.62,1],ceres:[.09,.95,.95,.95]},k5=Ht.length+4,vM=new Float32Array(k5*3),xM=new Float32Array(k5*3),gM=new Float32Array(k5),hd=new s0.BufferGeometry;for(let[e,t,a]of[["position",vM,3],["aC",xM,3],["aS",gM,1]])hd.setAttribute(e,new s0.BufferAttribute(t,a).setUsage(s0.DynamicDrawUsage));var md=new s0.Points(hd,new s0.ShaderMaterial({transparent:!0,depthWrite:!1,blending:s0.CustomBlending,blendEquation:s0.AddEquation,blendSrc:s0.OneFactor,blendDst:s0.OneFactor,blendSrcAlpha:s0.ZeroFactor,blendDstAlpha:s0.OneFactor,vertexShader:ve+`
attribute vec3 aC;
attribute float aS;
varying vec3 vC;
void main(){
  vC=aC;
  gl_Position=projectionMatrix*viewMatrix*vec4(position,1.0);
  gl_PointSize=aS;`+le+"}",fragmentShader:xe+"varying vec3 vC; void main(){ "+de+" vec2 q=gl_PointCoord*2.0-1.0; float r=dot(q,q); if(r>1.0) discard; gl_FragColor=vec4(vC*(exp(-r*12.0)*2.2+0.12*(1.0-r)*(1.0-r)),1.0); }"}));md.frustumCulled=!1;md.renderOrder=1;pd.add(md);var M9=new d,pM=new d;function yM(e,t,a){let o=a*.5/Math.tan(e.fov*Math.PI/360),n=0;e.getWorldDirection(pM);let r=Math.atan(Math.tan(e.fov*Math.PI/360)*Math.hypot(1,e.aspect))+.03;for(let{w:s,m:l}of R5){if(l.visible){let x=l.position.length(),b=l.scale.x*(s.rings?s.rings.r1:1)/x;(b*o<.3||Math.acos(L(l.position.dot(pM)/x,-1,1))>r+Math.asin(Math.min(1,b*1.05)))&&(l.visible=!1)}let u=E9[s.name]||s.look;if(!u||s.star||s.far||s.state.phase==="gone"||F.big||!G0(s))continue;Bl.subVectors(s.C,Q);let i=Bl.length(),c=s.R/i*o;if(c>2.2)continue;let f=M9.copy(Nt).sub(s.C);s.sys&&f.setLength(s.au*o0);let h=f.length(),p=.5-.5*Bl.dot(f)/(i*h),v=-26.7-2.5*Math.log10(Math.max(1e-30,u[0]*(s.R/h)**2*(o0/i)**2*p*p*(3-2*p)*.67*(h/o0)**0)),g=Math.min(2.2,Math.pow(10,-.4*(v-1)*.55)),y=L((2.2-c)/1.2,0,1)*Math.max(t,L(.25*(g-2.2),0,.3))*Math.min(1,Math.max(F0.col.x,F0.col.z)+.02),m=i<2e6?i:2e6*(1+.05*Math.log(i/2e6));Bl.multiplyScalar(m/i*.999).toArray(vM,n*3);for(let x=0;x<3;x++)xM[n*3+x]=u[x+1]*y*(.4+.5*g);gM[n]=a/844*(5.5+2.8*Math.min(g,3)),n++}if(hd.setDrawRange(0,n),md.visible=n>0,n)for(let s of["position","aC","aS"])hd.attributes[s].needsUpdate=!0}var Eo={};j0(Eo,{bake:()=>i1,blister:()=>N5,colour:()=>s1,duo:()=>Ka,erupt:()=>Pr,group:()=>er,heal:()=>Ed,heightAt:()=>Nc,hue:()=>bd,init:()=>G5,isHot:()=>q5,keep:()=>qc,look:()=>l1,near:()=>bo,ripple:()=>Ss,setView:()=>Md,size:()=>_r,skin:()=>tr,surfaceLike:()=>P5,tune:()=>I5,update:()=>U5,wound:()=>ki});import*as gt from"three";import*as $l from"three";var{sin:Wl,exp:bM}=Math,wM=Tm,Ms=wM==="round"||wM==="scale",Jn=16,lo={uLb:{value:Array.from({length:Jn},()=>new $l.Vector4(0,0,1,0))},uLw:{value:new Float32Array(Jn).fill(4)},uLk:{value:0}},EM=`uniform vec4 uLb[${Jn}]; uniform float uLw[${Jn}], uLk;`,MM=`
if(uLk>0.0){
  float g=1.0, w=1.0+0.26*sin(u.x*9.0+sin(u.y*7.0)*1.6)*sin(u.z*8.0+u.y*5.0)+0.10*sin(u.y*23.0+sin(u.z*19.0)*1.3);
  for(int i=0;i<${Jn};i++){
    if(uLb[i].w!=0.0){
      float x=(1.0-dot(u,uLb[i].xyz))*uLw[i]*w;
      g*=1.0+uLb[i].w*exp(-x*x);
    }
  }
  h+=RM*(clamp(g,0.36,1.36)-1.0);
}`;function z5(e,t,a){if(!(lo.uLk.value>0))return 0;let o=1,n=1+.26*Wl(e*9+Wl(t*7)*1.6)*Wl(a*8+t*5)+.1*Wl(t*23+Wl(a*19)*1.3);for(let r=0;r<Jn;r++){let s=lo.uLb.value[r];if(s.w){let l=(1-(e*s.x+t*s.y+a*s.z))*lo.uLw.value[r]*n;o*=1+s.w*bM(-l*l)}}return Math.min(1.36,Math.max(.36,o))-1}var jl=Array.from({length:Jn},()=>({lag:0,late:0,puff:0,to:0,t:9})),Kl=(e,t)=>e+(t-e)*Math.random(),Pc=new $l.Vector3;function SM(){let e=0,t=0;if(lo.uLk.value>0)for(let a of lo.uLb.value){let o=z5(a.x,a.y,a.z);e=Math.max(e,o),t=Math.min(t,o)}return[Math.min(.36,e*1.25),Math.max(-.64,t*1.25)]}function TM(){Pc.randomDirection();let e=new $l.Quaternion().setFromUnitVectors(new $l.Vector3(0,0,1),Pc),t=jl.map((a,o)=>o).sort(()=>Math.random()-.5);jl.forEach((a,o)=>{let n=1-(o+.5)*2/Jn,r=Math.sqrt(1-n*n),s=o*2.39996+Kl(-.35,.35),l=lo.uLb.value[o];Pc.set(r*Math.cos(s),r*Wl(s),n+Kl(-.12,.12)).normalize().applyQuaternion(e),l.set(Pc.x,Pc.y,Pc.z,0),lo.uLw.value[o]=2/Kl(.3,.62)**2,a.lag=(t[o]/(Jn-1)-.5)*2,a.late=jl.length?(t[o]*7+3)%Jn/(Jn-1):0,a.puff=a.to=0,a.t=9}),lo.uLk.value=1}function RM(e,t){jl.map((o,n)=>[n,lo.uLb.value[n].x*t.x+lo.uLb.value[n].y*t.y+lo.uLb.value[n].z*t.z+Kl(-.9,.9)]).sort((o,n)=>n[1]-o[1]).slice(0,7).forEach(([o],n)=>{let r=jl[o];r.to=(n%2?-Kl(.07,.14):Kl(.08,.17))*e,r.t=-Kl(0,.45)})}function kM(e){jl.forEach((t,a)=>{t.t+=e;let o=t.t<0?0:t.t<.35?Math.sin(t.t/.35*Math.PI/2):bM(-(t.t-.35)/1.1);lo.uLb.value[a].w=Math.abs(t.to*o)<.002?0:t.to*o})}function AM(e,t){let a=Math.min(1,Math.max(0,(t-.06)/.12)),o=Math.max(0,t-.7)/.25;jl.forEach((n,r)=>{let s=0;if(t<.7)s=(e(Math.max(0,Math.min(.62,t-n.lag*.115*a)))/e(t)-1)*(1-Math.max(0,Math.min(1,(t-.6)/.1))),s+=.05*a*Wl(t*60+r*2.1)*(t<.6?1:0);else{let l=Math.min(1,Math.max(0,(o-n.late*.62)/.3));s=-.56*l*l*(3-2*l)}lo.uLb.value[r].w=Math.min(.36,Math.max(-.6,s))})}function H5(){lo.uLk.value=0;for(let e of lo.uLb.value)e.w=0}var vd=R4,q0=ra/1e3,S9=13,er=new gt.Group,D5=[[17,20,19],[-14,62,24],[22,118,17],[-19,-48,22],[13,-112,20],[-11,172,18]],r1=[];for(let[e,t,a]of D5)r1.push([e,t,a],[e+(e>0?2.6:-2.6),t-7.5,a*.72]);for(let e of r1)e[2]*=1.45;for(let e of[[-24,8,9],[9,88,10],[-8,-84,11],[25,-150,9]])r1.push(e);var L5=r1.length,xd=r1.map(([e,t,a])=>{let o=T0(e,t).multiplyScalar(q0);return new gt.Vector4(o.x,o.y,o.z,a)}),la={v:new gt.Vector4(0,0,1,0),pair:0,t:0,next:9,big:1},Ri=14,Ct={tS:{value:null},uO:{value:new d(0,0,q0*4)},uC:{value:1},uQ:{value:1},uFw:{value:new d},uFC:{value:1},uPx:{value:.001},uT:{value:0},uPh:{value:0},uPg:{value:0},uGain:{value:4.5},uNear:{value:0},uSpot:{value:xd},uFl:{value:la.v},uWd:{value:Array.from({length:Ri},()=>Je())},uWe:{value:Array.from({length:Ri},()=>new gt.Vector4(99,0,0,0))},uDef:{value:Je()},tH:{value:null},uFade:{value:1},uStar:{value:new d(1,1,1)},uOld:{value:0},uPale:{value:0},uCor:{value:1},uCalm:{value:1},...lo},_5=`
${EM} uniform sampler2D tS;
uniform vec3 uO, uFw;
uniform float uC, uQ, uFC, uPx, uT, uPh, uPg, uGain, uNear;
uniform vec4 uSpot[${L5}], uFl, uWd[${Ri}], uWe[${Ri}], uDef;
uniform vec3 uStar;
uniform float uOld, uPale, uCor, uCalm;
varying vec3 vD;
const float RM=${q0.toFixed(4)};
vec3 wts(vec3 n){ vec3 w=pow(abs(n),vec3(7.0)); return w/(w.x+w.y+w.z); }
vec3 tri(vec3 q, vec3 w, vec3 dx, vec3 dy){
  vec3 c=vec3(0.0);
  if(w.x>0.015) c+=textureGrad(tS,q.yz,dx.yz,dy.yz).rgb*w.x;
  if(w.y>0.015) c+=textureGrad(tS,q.zx+0.37,dx.zx,dy.zx).rgb*w.y;
  if(w.z>0.015) c+=textureGrad(tS,q.xy+0.71,dx.xy,dy.xy).rgb*w.z;
  return c;
}
/* v95: the same for things that hang in the air, where what one pixel covers is as wide as it is high. One plain sample, a little blurred; asked for as
   a stretch along both axes at once, as before, the card took up to eight samples in a slanting line */
vec3 triE(vec3 q, vec3 w, float g){
  float l=log2(max(g,1e-7)*float(textureSize(tS,0).x))-0.5;
  vec3 c=vec3(0.0);
  if(w.x>0.015) c+=textureLod(tS,q.yz,l).rgb*w.x;
  if(w.y>0.015) c+=textureLod(tS,q.zx+0.37,l).rgb*w.y;
  if(w.z>0.015) c+=textureLod(tS,q.xy+0.71,l).rgb*w.z;
  return c;
}
float zlog(float w){ return clamp(log2(1.0+max(w,1e-6))*uFC*0.5,0.0,1.0); }
vec3 fireC(float h){ vec3 c=mix(vec3(0.10,0.008,0.001),vec3(0.62,0.10,0.010),smoothstep(0.0,0.30,h)); c=mix(c,vec3(1.0,0.36,0.045),smoothstep(0.24,0.56,h)); c=mix(c,vec3(1.0,0.68,0.22),smoothstep(0.52,0.86,h)); return mix(c,vec3(1.0,0.93,0.72),smoothstep(0.84,1.35,h)); }
`,T9=`
float gW=0.0;
float hS(vec3 u){
  vec3 P=u*RM;
  float h=0.0;
  gW=0.0;
  for(int i=0;i<${Ri};i++){
    vec4 e=uWe[i];
    if(e.x>40.0) continue;
    float d=length(P-uWd[i].xyz), r=uWd[i].w, k=d/r;
    if(e.w!=0.0 && k<3.0){
      vec3 q=P*(6.0/r);
      k*=1.0+0.07*sin(q.x+sin(q.y*1.3)*1.4)+0.05*sin(q.z*1.9+q.y);
      float k2=k*k;
      h+=e.w>0.0 ? e.w*(0.32*exp(-(k-1.22)*(k-1.22)*9.0)-exp(-k2*k2)) : -e.w*exp(-k2*1.7);
    }
  if(e.y>0.0 && e.x>0.0){
    float x=d-e.x*78.0-r*0.5;
    if(abs(x)<300.0) gW+=e.y*30.0*sin(x*0.062)*exp(-x*x/15000.0)*exp(-e.x*0.11)*min(e.x*1.4,1.0);
  }
  }
  if(uDef.z>0.0){
    vec3 a=u*5.0;
    h+=uDef.z*(sin(a.x+uT*0.61+sin(a.y*1.7+uT*0.43)*1.3)*sin(a.z*1.2-uT*0.52+a.y)+0.45*sin(a.y*2.9+uT*1.05)*sin(a.x*2.6-a.z*2.3+uT*0.83));
  }
  ${MM}
  return max(h+gW,-uDef.w); }
`,Xl=$?640:1024,HM=2,R9=((Xl-2*HM)/Xl).toFixed(6),CM=`uniform highp sampler2D tH; float gW=0.0; float hS(vec3 u){ vec3 a=abs(u); vec2 p=u.xy/(a.x+a.y+a.z); if(u.z<0.0) p=(1.0-abs(p.yx))*vec2(p.x>=0.0 ? 1.0 : -1.0,p.y>=0.0 ? 1.0 : -1.0); vec2 h=textureLod(tH,p*${(.5*(Xl-2*HM)/Xl).toFixed(6)}+0.5,0.0).rg; gW=h.g; return h.r; }
`,k9=`
if(uDef.x>0.0){
  float Ro=RM+uDef.x, c0=uDef.y-(Ro*Ro-RM*RM), dd=b*b-c0;
  if(dd<0.0 || (c0>0.0 && b>0.0)) discard;
  float sq=sqrt(dd), t1=-b+sq, f=1.0;
  bool there=false;
  t=c0>0.0 ? c0/(-b+sq) : 0.0;
  for(int i=0;i<${$?32:44};i++){
    if(!there){
      vec3 q=uO+rd*t;
      float l=length(q);
      f=l-RM-hS(q/l);
      there=abs(f)<0.002+t*uPx*0.25 || t>=t1;
      if(!there) t=min(t+f*0.75,t1);
    }
  }
  if(t>=t1 && f>0.05) discard;
  p=uO+rd*t;
  vec3 u=normalize(p);
  w=wts(u);
  float e=max(${(4372/2/Xl*1.1).toFixed(2)},t*uPx*1.5)/RM;
  vec3 a=normalize(cross(u,abs(u.z)<0.9 ? vec3(0.0,0.0,1.0) : vec3(1.0,0.0,0.0))), c=cross(u,a);
  float h0=hS(u), wv=gW, hx=(hS(normalize(u+a*e))-h0)/(e*RM), hy=(hS(normalize(u+c*e))-h0)/(e*RM);
  n=normalize(u-a*hx-c*hy);
  mu=max(dot(n,-rd),0.0);
  lift=h0-wv;
  steep=1.0-dot(n,u);
  p=mix(u*RM,p,0.6);
  } else if(disc<0.0 || b>0.0) discard;`,FM="varying vec3 vD; void main(){ vec4 w=modelMatrix*vec4(position,1.0); vD=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }",DM=(e,t="",a="",o="")=>new gt.ShaderMaterial({uniforms:e,side:gt.BackSide,vertexShader:FM,fragmentShader:_5+(a?"":CM)+t+`
/* the way the plasma streams just here: slow wide swirls with smaller ones in them, always changing */
vec3 flow(vec3 u){
  float T=uT;
  vec3 a=vec3(cos(u.y*8.0+sin(u.z*6.0+T*0.09)*2.0),cos(u.z*9.0+sin(u.x*7.0-T*0.08)*2.0),cos(u.x*8.5+sin(u.y*6.5+T*0.10)*2.0)), b=vec3(cos(u.z*25.0+sin(u.x*19.0-T*0.21)*1.7),cos(u.x*27.0+sin(u.y*21.0+T*0.19)*1.7),cos(u.y*24.0+sin(u.z*20.0+T*0.23)*1.7));
  return cross(u,a)*0.75+cross(u,b)*0.65;
}
vec3 gFl=vec3(0.0);
/* a pattern carried along by it: two copies half a turn apart, each fading out before it is stretched too far and starting afresh somewhere else, so it never stands still, slides as one or repeats */
vec3 carried(vec3 p, float size, float cyc, float far_, float off, vec3 w, vec3 dx, vec3 dy){
  float x=uT/cyc+off, k=floor(x), f=x-k, y=x+0.5, k2=floor(y), f2=y-k2;
  float m=abs(f*2.0-1.0);
  m=smoothstep(0.08,0.92,m);
  vec3 a=tri((p-gFl*far_*(f-0.5))/size+vec3(0.31,0.57,0.83)*mod(k,16.0),w,dx/size,dy/size), b=tri((p-gFl*far_*(f2-0.5))/size+vec3(0.73,0.19,0.41)*mod(k2,16.0)+0.5,w,dx/size,dy/size);
  vec3 c=mix(a,b,m);
  return (c-0.5)/sqrt(m*m+(1.0-m)*(1.0-m))*0.96+0.5;
}
/* granules at a point: two placements of the pattern, one dissolving into the other, each cell in its own time */
float gran(vec3 p, vec3 w, vec3 dx, vec3 dy){
  float k=floor(uPg), f=uPg-k;
  float a=tri((p-gFl*3.2*f)/22.0+vec3(0.37,0.11,0.73)*mod(k,16.0),w,dx/22.0,dy/22.0).r, b=tri((p-gFl*3.2*(f-1.0))/22.0+vec3(0.37,0.11,0.73)*mod(k+1.0,16.0),w,dx/22.0,dy/22.0).r;
  float m=smoothstep(0.12,0.88,f+(b-a)*0.45*f*(1.0-f)*4.0*0.5);
  return max(a*(1.0-smoothstep(0.45,1.0,m)),b*smoothstep(0.0,0.55,m));
}
void main(){
  float lift=0.0, steep=0.0;
  ${a||`vec3 rd=normalize(vD); float b=dot(uO,rd), disc=b*b-uC, t=uC/(-b+sqrt(max(disc,0.0))); vec3 p=uO+rd*t, n=normalize(p), w=wts(n); float mu=max(dot(n,-rd),0.0); ${k9} float pale=uPale; vec3 tint=uStar;`}
  float px=t*uPx;
  vec3 e1=normalize(cross(n,abs(n.z)<0.9 ? vec3(0.0,0.0,1.0) : vec3(1.0,0.0,0.0))), e2=cross(n,e1), vt=-rd+n*dot(rd,n);
  float vl=length(vt);
  vec3 g1=vl>1e-3 ? vt/vl : e1, g2=cross(n,g1);
  vec3 dx=g1*px/max(mu,0.12), dy=g2*px;     // how much ground one pixel covers
  float low=1.0-smoothstep(0.10,0.75,px/max(mu,0.35));
  // the magnetic field: spots, and how disturbed the ground is
  float um=0.0, pen=0.0, act=0.0, fil=0.0;
  for(int i=0;i<${L5};i++){
    vec3 q=p-uSpot[i].xyz;
    float r=uSpot[i].w, d2=dot(q,q)/(r*r);
    act+=exp(-d2*0.10);
    if(d2<2.4){
      float d=sqrt(d2);
      vec3 s=uSpot[i].xyz/RM, a1=normalize(cross(s,vec3(0.0,0.0,1.0))), a2=cross(s,a1);
      float an=atan(dot(q,a2),dot(q,a1))/6.2831853+0.5, L=log2(1.0+px/max(mu,0.2)*1024.0*3.0/(6.28*r*max(d,0.25)));
      float bend=0.05*sin(d*5.0+an*12.566+uT*0.22), h1=textureLod(tS,vec2(an*9.0+bend,d*0.16+0.13*r),L).r, h2=textureLod(tS,vec2(an*5.0+bend*1.5,d*0.10-uT*0.007+0.31),L).g, fl=h1*0.45+h2*0.55, ed=d+(fl-0.5)*0.34;
      pen=max(pen,1.0-smoothstep(0.86,1.04,ed));
      um=max(um,1.0-smoothstep(0.36,0.52,ed+(fl-0.5)*0.22));
      fil=max(fil,fl*step(d,1.3));
      }
      }
  act=min(act,1.4);
  // threads and network
  vec3 u0=normalize(p); gFl=flow(u0); float slow=1.0-0.75*low, wander=0.5+0.5*sin(u0.x*5.0+u0.y*7.0)*sin(u0.z*6.0+1.0);
  vec3 A=carried(p,210.0,9.0,105.0*slow,wander*0.8,w,dx,dy), B=carried(p,58.0,5.5,42.0*slow,wander*1.3+0.3,w,dx,dy), C=tri((p-gFl*46.0*sin(uT*0.11+wander*3.0))/560.0+0.17,w,dx/560.0,dy/560.0);
  float boil=sin(6.2831853*(C.b*2.2+C.r*1.3)-uT*0.95)*0.55+sin(6.2831853*(C.g*2.7+wander)+uT*0.67)*0.45;   // whole regions well up bright and sink dark
  float pulse=0.5+0.5*sin(6.2831853*(A.b*2.0+B.b)-uT*1.6);
  float thr=(A.g-0.5)*0.55+(B.g-0.5)*0.50*(0.75+0.75*pulse), net=(A.b-0.5)*0.42+(C.b-0.5)*0.40+(B.b-0.5)*0.22;
  float dark=smoothstep(0.80,0.93,C.g*0.75+A.g*0.25)*(1.0-min(act,1.0)*0.6);                                                          // long dark filaments: cool gas held up over the surface
  float wide=smoothstep(0.4,3.0,px);
  float H=0.42+thr*(0.62+0.4*act)*(1.0-0.45*wide)+net*(0.80-0.38*wide)+act*(0.10+0.34*smoothstep(0.35,0.8,B.b))-dark*0.26+boil*(0.115+0.006*uDef.z)*(1.0-0.5*low);
  float heat=H, relief=0.0;
  if(low>0.004){ // down among the granules: march into them
    float amp=0.55*low*smoothstep(0.03,0.42,mu)+0.02, sunk=0.0;
    vec3 q=p;
    if(px<0.12 && mu>0.05){
      const int NSx=${$?7:11};
      vec3 st=(rd+n*mu)/max(mu,0.16)*amp/float(NSx);
      float ly=1.0, h=gran(q,w,dx,dy), pl=1.0;
      for(int i=0;i<NSx;i++){
        if(h>=ly) break;
        pl=ly;
        ly-=1.0/float(NSx);
        q+=st;
        h=gran(q,w,dx,dy);
      }
      if(ly<1.0){
        vec3 qa=q-st;
        float la=pl;
        for(int j=0;j<4;j++){
          vec3 qm=(qa+q)*0.5;
          float lm=(la+ly)*0.5;
          if(gran(qm,w,dx,dy)>=lm){
            q=qm;
            ly=lm;
          } else {
            qa=qm;
            la=lm;
          }
        }
      }
      sunk=1.0-ly;
    }
    float g=gran(q,w,dx,dy), e=max(px,0.03)*1.5;
    float gx=gran(q+e1*e,w,dx,dy)-g, gy=gran(q+e2*e,w,dx,dy)-g;
    vec3 nm=normalize(n-(e1*gx+e2*gy)*amp*0.55/e);
    float face=clamp(dot(nm,-rd),0.0,1.0)/max(mu,0.30);
    vec3 qm_=q-gFl*(1.1*sin(uT*0.45+wander*20.0));
    float fine=tri(qm_/3.1+0.5,w,dx/3.1,dy/3.1).g, fine2=tri(qm_/7.3,w,dx/7.3,dy/7.3).b, rise=tri((q-gFl*5.0*sin(uT*0.23+wander*9.0))/39.0+0.13,w,dx/39.0,dy/39.0).b;
    float G=0.10+0.92*g*g*(1.35-0.35*g)*(0.80+0.24*min(face,1.6))+(fine-0.5)*0.12*g+(fine2-0.5)*0.20*g+(rise-0.5)*0.30;
    G+=pow(1.0-g,6.0)*smoothstep(0.62,0.9,rise)*0.95;                                              // bright points deep in the lanes
    /* v80, right down on it (within a few thousand km): a granule is not a smooth dome. Its top is a mass of small cells that well up, spread and sink (about 50 km), drawn out into
       fine bright threads (a few km), with dark seams between and bright points where the field is bundled in the lanes. All of it moves with the flow, forming and dissolving. */
    float cl=low*(1.0-smoothstep(1.2,8.0,t));
    if(cl>0.004 && !${vd}){
      vec3 m1=carried(q,0.86,2.4,0.34,wander*2.0,w,dx,dy), m2=carried(q+(m1-0.5)*0.10,0.205,1.5,0.11,wander*3.1+0.4,w,dx,dy);
      float m3=tri((q-gFl*0.05*sin(uT*0.8+wander*40.0))/0.052+0.4,w,dx/0.052,dy/0.052).b;
      float cell=smoothstep(0.20,0.78,m1.r), seam=1.0-smoothstep(0.08,0.36,m1.r), thr2=m2.g-0.5, top=smoothstep(0.25,0.85,g);
      G=mix(G,G*(0.54+0.58*cell)+thr2*0.34*(0.4+0.6*top)+(m3-0.5)*0.16-seam*0.12*top,cl*0.92);
      G+=cl*(pow(max(m2.b,0.0),5.0)*1.5*(1.0-top)*smoothstep(0.5,0.9,m1.b)+pow(cell,3.0)*smoothstep(0.62,0.95,m2.r)*0.22*top); /* points of light in the lanes; the hottest upwellings on the tops go near white */
      }
    heat=mix(H,G+(H-0.5)*0.35,low); relief=g; }
  heat=mix(heat,(0.10+0.72*pow(fil,1.5))*(0.75+0.25*low),pen*0.92);
  heat=mix(heat,0.06+low*(0.34*pow(tri(p/9.0,w,dx/9.0,dy/9.0).b,3.0)+0.20*pow(relief,2.0)*tri(p/31.0,w,dx/31.0,dy/31.0).b)+0.05*A.g,um);
  {
    vec3 q=p-uFl.xyz;
    float d=length(q), k=uFl.w;
    if(k>0.004 && d<90.0){
      float rib=exp(-pow((abs(dot(q,normalize(cross(uFl.xyz,vec3(0.0,0.0,1.0)))+(A.g-0.5)*0.0)+(A.g-0.5)*16.0+(B.g-0.5)*7.0)-9.0-7.0*(1.0-k))/3.2,2.0));
      heat+=k*(rib*1.8*exp(-d*d/1600.0)*(0.5+B.g)+0.35*exp(-d*d/900.0));
    }
  }
  // a flare: two bright ribbons that move apart
  float open=0.0;
  for(int i=0;i<${Ri};i++){
    vec4 e=uWe[i];
    if(e.x>30.0 || e.x<0.0 || e.y<=0.0) continue;
    vec3 q=p-uWd[i].xyz;
    float d=length(q), r=uWd[i].w, x=d-e.x*78.0-r*0.5;
    heat+=e.y*0.40*sin(x*0.062+(C.b-0.5)*1.2)*exp(-x*x/15000.0)*exp(-e.x*0.11)*(0.45+1.2*A.g*B.b);           // the whole surface rings from the blow
    if(e.z>0.004 && d<r*2.0){
      float k=d/r+(B.g-0.5)*0.55+(A.g-0.5)*0.45;
      open=max(open,(1.0-smoothstep(0.30,0.86,k))*e.z);
      heat=mix(heat,heat*0.60,smoothstep(0.7,1.0,k)*(1.0-smoothstep(1.0,1.6,k))*min(e.z*1.4,1.0));
    }
    }
    // and is torn open: hotter below, with a dark, ragged lip
  if(uOld>0.001){
    vec3 g=tri(p/1900.0+vec3(0.3,0.1,uPh*0.02),w,dx/1900.0,dy/1900.0);
    heat=mix(heat,0.10+0.80*smoothstep(0.18,0.85,g.b*0.62+C.b*0.38)+0.30*(C.g-0.5)+0.16*(A.g-0.5),uOld*0.90);
  }
  // a giant boils in a few enormous cells
  ${a?"":"if(uDef.x>0.0){ heat*=1.0-0.62*smoothstep(0.02,0.55,steep); heat+=clamp(-lift/60.0,0.0,1.0)*0.38*(1.0-steep)-clamp(lift/30.0,0.0,1.0)*0.10; heat+=uDef.z*0.030*(C.b-0.5+1.3*(B.g-0.5)); }"}
  ${o}
  heat*=0.52+0.48*pow(mu,0.55);
  vec3 col=fireC(heat);
  float over=max(heat-1.0,0.0);
  col*=0.35+0.95*heat+over*2.2;
  col+=vec3(1.0,0.30,0.06)*pow(1.0-mu,3.5)*0.40*(0.4+0.6*(1.0-low));
  col*=mix(vec3(1.0),vec3(1.08,0.50,0.30),uOld*0.8);
  col=mix(col,mix(vec3(0.42,0.62,1.15),vec3(1.25,1.32,1.45),smoothstep(0.3,0.8,B.g*0.6+A.b*0.4))*1.25,open*${a?"1.0":"(uDef.x>0.0 ? 0.35+0.65*smoothstep(0.45,0.70,B.g*0.55+A.g*0.45) : 1.0)"});
  col=mix(col,vec3(0.62,0.80,1.30)*(${a?"0.75+0.9*heat":"uDef.z>0.5 ? 0.16+1.25*heat*heat : 0.75+0.9*heat"}),pale);
  col=mix(col,vec3(1.0,0.94,0.84)*dot(col,vec3(0.55,0.35,0.10))*1.25,0.85*(1.0-uNear)*(1.0-uOld)*(1.0-pale)); /* from afar the eye sees it white */
  gl_FragColor=vec4(col*uGain*tint,1.0); gl_FragDepth=zlog(t*1000.0*uQ*dot(rd,uFw)); }`}),A9=DM(Ct),P5=(e,t,a,o)=>DM({...Ct,...e},t,a,o),tr=Ct.tS,s1=Ct.uStar,Ka={on:!1,fade:1,near:0},Oc=null;function i1(e,t=!1){if(!t&&!(Ct.uDef.value.x>0))return;if(!Oc){let n=new gt.WebGLRenderTarget(Xl,Xl,{type:gt.HalfFloatType,depthBuffer:!1,minFilter:gt.LinearFilter,magFilter:gt.LinearFilter}),r=new gt.Scene,s=new gt.PlaneGeometry(2,2);Ct.tH.value=null;let l=new gt.Mesh(s,new gt.ShaderMaterial({uniforms:Ct,depthTest:!1,depthWrite:!1,vertexShader:"varying vec2 vU; void main(){ vU=position.xy; gl_Position=vec4(position.xy,0.0,1.0); }",fragmentShader:Qn(_5,"varying vec3 vD;","varying vec2 vU;")+T9+`
void main(){
  vec2 p=vU/${R9};
  if(abs(p.x)>1.0) p=vec2(sign(p.x)*2.0-p.x,-p.y);
  if(abs(p.y)>1.0) p=vec2(-p.x,sign(p.y)*2.0-p.y);
  vec3 u=vec3(p,1.0-abs(p.x)-abs(p.y));
  if(u.z<0.0) u.xy=(1.0-abs(u.yx))*vec2(u.x>=0.0 ? 1.0 : -1.0,u.y>=0.0 ? 1.0 : -1.0);
  float h=hS(normalize(u));
  gl_FragColor=vec4(h,gW,0.0,1.0);
}`}));l.frustumCulled=!1,r.add(l),Oc={rt:n,sc:r,cam:new gt.Camera,m:l}}let a=e.getRenderTarget(),o=Ct.tH.value;Ct.tH.value=null,e.setRenderTarget(Oc.rt),e.render(Oc.sc,Oc.cam),e.setRenderTarget(a),Ct.tH.value=Oc.rt.texture}var z9=new gt.ShaderMaterial({uniforms:Ct,side:gt.BackSide,transparent:!0,depthWrite:!1,...n0,vertexShader:FM,fragmentShader:_5+CM+`
void main(){
  vec3 rd=normalize(vD);
  float b=dot(uO,rd), lo2=uC+RM*RM, disc=b*b-uC;
  bool hit=disc>0.0 && b<0.0 && uDef.x<=0.0;
  float tc=max(-b,0.0), ts=hit ? uC/(-b+sqrt(disc)) : 1e9;
  vec3 pc=uO+rd*tc;
  float r=length(pc)/RM;
  vec3 n=normalize(pc), col=vec3(0.0);
  if(uLk>0.0 && uDef.x>0.0) r=max(r-hS(n)/RM,0.0); /* it stands on the star as it is now, towers, hollows and all (lobes.js) */
  vec3 none=vec3(0.002);
  // corona: rays fan out from the surface, brighter over the spots
  if(!hit){
    vec3 w=wts(n);
    vec3 a=triE(n*0.55+vec3(sin(uT*0.05)*0.03,uT*0.0016,uPh*0.004),w,0.02), c=triE(n*(1.7-0.10*sin(uT*0.09))+vec3(uT*0.0035,0.0,0.0),w,0.012);
    float str=smoothstep(0.30,0.85,a.b*0.65+c.b*0.35), fine=c.b, act=0.0;
    for(int i=0;i<${L5};i++) act+=exp((dot(n,uSpot[i].xyz)/RM-1.0)*34.0)*uSpot[i].w*0.045;
    act=min(act,1.3);
    float x=max(r-1.0,0.0), fall=pow(max(0.0,1.0-x/3.2),3.5), near=exp(-x*2.6);
    col+=vec3(1.0,0.55,0.20)*(near*mix(0.9,0.05,uNear)+fall*(0.06+str*0.50)*mix(1.0,0.10+0.22*act,uNear)+exp(-x*11.0)*uNear*(0.05+0.24*act)*(0.4+fine))*smoothstep(4.2,3.0,r)*(r<1.0 ? mix(1.0,exp((r-1.0)*26.0),1.0-uCalm) : 1.0)*(1.0+uOld*exp(-x*3.0)*2.2)*mix(1.0,mix(0.16,0.85,smoothstep(10.0,420.0,uC/(length(uO)+RM)))*(b>0.0 ? 1.0-0.65*b/length(uO) : 1.0),uNear);
    }
  // jets: marched between the surface and their tops
  float Rs=RM+${S9.toFixed(1)}, cs=uC-(Rs*Rs-RM*RM), ds=b*b-cs;
  if(ds>0.0 && uNear>0.02 && uCalm>0.01){
    float sq=sqrt(ds), t0=max(-b-sq,0.0), t1=min(-b+sq,ts);
    if(t1>t0){
      const int N=${$?12:18};
      bool inside=cs<0.0;
      int NN=hit && !inside && sqrt(disc)>RM*0.42 ? 4 : N; /* looking steeply down through them a few steps are enough */
      float jit=0.25+0.5*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715)))), sum=0.0, hot=0.0, base=0.0;
      float len=t1-t0;
      for(int i=0;i<N;i++){
        if(i>=NN) continue;
        float u=(float(i)+jit)/float(NN), t=inside ? t0+len*u*u : t0+len*u, dt=(inside ? 2.0*u : 1.0)*len/float(NN);
        vec3 p=uO+rd*t;
        float l=length(p), h=l-RM;
        if(h<0.0) continue;
        vec3 m=p/l, w=wts(m);
        float px=t*uPx;
        float g=px*0.7;
        vec3 q=m*RM;
        vec3 Bq=triE(q/96.0+0.2,w,g/96.0);
        float top=3.0+7.5*Bq.b;
        float th=0.42+0.50*h/top;
        if(th>=1.0){ base+=exp(-h/0.8)*dt; continue; } // above the tallest jet here: nothing left to look up (v95)
        q+=(Bq.g-0.5)*h*1.6;
        vec3 S=triE(q/19.0+vec3(0.21)*floor(uPh*0.5),w,g/19.0);
        float hair;
        if(inside && !${vd}) hair=S.b*0.62+S.g*0.38;
        else hair=S.g*0.60+triE(q/5.2,w,g/5.2).g*0.40;
        float s=smoothstep(th,th+(inside && !${vd} ? 0.36 : 0.16),hair)*exp(-h/top*1.3); /* v80: from among them the jets are soft glowing columns, not hairlines */
        sum+=s*dt;
        base+=exp(-h/0.8)*dt;
        hot+=s*dt*exp(-h/2.0);
        }
      float bright=mix(1.0,0.55,step(ts,1e8))*(inside ? (${vd} ? 0.20 : 0.11) : 1.0);
      col+=(vec3(1.0,0.20,0.035)*sum*0.040+vec3(1.0,0.50,0.16)*hot*0.035+vec3(1.0,0.32,0.08)*base*0.010)*uNear*bright*uCalm;
      }
      }
  col=col/(1.0+max(col.r,0.0)*0.22*uNear);
  col=mix(col,vec3(0.50,0.68,1.25)*dot(col,vec3(0.6,0.3,0.1)),uPale);
  gl_FragColor=vec4(col*mix(1.0,1.15,uNear)*uStar*uCor,1.0);
  gl_FragDepth=zlog(min(tc,ts)*1000.0*uQ*max(dot(rd,uFw),0.05)*0.9);
  }`}),dd=$?30:44,Si=new gt.InstancedBufferGeometry;{let e=[],t=[];for(let a=0;a<=dd;a++)e.push(a/dd,-1,0,a/dd,1,0);for(let a=0;a<dd;a++){let o=a*2;t.push(o,o+1,o+2,o+1,o+3,o+2)}Si.setAttribute("position",new gt.Float32BufferAttribute(e,3)),Si.setIndex(t)}var yd=[];{let e=(()=>{let a=7;return()=>(a=a*16807%2147483647)/2147483647})(),t=(a,o)=>{let n=new d(e()-.5,e()-.5,e()-.5).cross(a).normalize().multiplyScalar(o*q0*0+o);return a.clone().multiplyScalar(q0).add(n).setLength(q0-.4)};D5.forEach(([a,o],n)=>{let r=T0(a,o),s=T0(a+(a>0?2.6:-2.6),o-7.5),l=$?34:60;for(let u=0;u<l;u++){let i=u/l,c=8+30*i*e();yd.push({a:t(r,c),b:t(s,c),h:22+105*i*i+14*e(),k:0,i:n,s:e(),w:.35+.8*e()})}});for(let[a,o,n,r,s,l]of[[34,86,20,104,92,7],[-31,-100,-38,-76,78,8],[-26,26,-40,40,70,9],[41,-30,33,-8,85,10],[36,150,30,172,80,11]]){let u=T0(a,o),i=T0(n,r),c=$?38:66;for(let f=0;f<c;f++){let h=e();yd.push({a:t(u,5+13*e()),b:t(i,5+13*e()),h:s*(.3+.75*Math.sqrt(h)),k:1,i:l,s:e(),w:.6+1.5*e()})}}}{let e=yd.length,t=new Float32Array(e*3),a=new Float32Array(e*3),o=new Float32Array(e*4),n=new Float32Array(e);yd.forEach((r,s)=>{r.a.toArray(t,s*3),r.b.toArray(a,s*3),o.set([r.h,r.k,r.s,r.w],s*4),n[s]=r.i}),Si.setAttribute("aA",new gt.InstancedBufferAttribute(t,3)),Si.setAttribute("aB",new gt.InstancedBufferAttribute(a,3)),Si.setAttribute("aC",new gt.InstancedBufferAttribute(o,4)),Si.setAttribute("aI",new gt.InstancedBufferAttribute(n,1)),Si.instanceCount=e}var Vc=new gt.Mesh(Si,new gt.ShaderMaterial({uniforms:{...Ct,uHit:{value:new gt.Vector2(-1,0)}},transparent:!0,depthWrite:!1,...n0,side:gt.DoubleSide,vertexShader:ve+`
attribute vec3 aA, aB;
attribute vec4 aC;
attribute float aI;
uniform sampler2D tS;
uniform vec3 uO;
uniform float uPx, uT, uQ;
uniform vec2 uHit;
varying vec2 vC;
varying vec4 vK;
varying float vI;
vec3 at(float s){
  vec3 m=mix(aA,aB,s);
  float L=distance(aA,aB);
  vec3 up=normalize(m), al=normalize(aB-aA), sd=cross(up,al);
  float arch=pow(max(sin(3.14159265*s),0.0),aC.y>0.5 ? 0.62 : 0.80);
  float brt=1.0+0.05*sin(uT*0.6+aC.z*40.0);
  vec3 n1=textureLod(tS,vec2(s*0.45+aC.z*7.0,aI*0.13+uT*0.005),2.0).rgb-0.5, n2=textureLod(tS,vec2(s*1.6+aC.z*3.0,aI*0.29-uT*0.009),2.0).rgb-0.5;
  float wob=(aC.y>0.5 ? 13.0 : 3.0)*arch;
  return up*(${(q0-.4).toFixed(2)}+aC.x*arch*brt)+sd*((aC.z-0.5)*L*0.38*arch+n1.g*wob+n2.g*wob*0.45)+al*(n1.b*wob+(aC.z*7.3-floor(aC.z*7.3)-0.5)*L*0.16*arch)+up*n2.b*wob*0.6;
  }
void main(){
  float s=position.x;
  vec3 p=at(s), q=at(min(s+0.012,1.0)), p0=at(max(s-0.012,0.0)), v=p-uO;
  float d=length(v);
  vec3 side=normalize(cross(q-p0,v));
  float w=aC.w, least=d*uPx*0.9;
  float k=min(1.0,w/least)*min(1.0,0.05+14.0*least/w);
  w=max(w,least);
  vC=vec2(s,position.y);
  vI=aI;
  vK=vec4(aC.y,aC.z,k,length(p)-${q0.toFixed(2)});
  vec3 r=(p+side*position.y*w-uO)*1000.0*uQ;
  gl_Position=projectionMatrix*viewMatrix*vec4(r,1.0);`+le+"}",fragmentShader:xe+`
uniform sampler2D tS;
uniform vec3 uStar;
uniform float uT, uNear, uPh, uFade;
uniform vec4 uFl;
uniform vec2 uHit;
varying vec2 vC;
varying vec4 vK;
varying float vI;
void main(){`+de+`
 float x=1.0-vC.y*vC.y;
 float n=texture2D(tS,vec2(vC.x*0.9+vK.y*9.0,vK.y*31.0+uT*0.016)).g, m=texture2D(tS,vec2(abs(vC.x-0.5)*1.7-uT*0.05+vK.y*5.0,vK.y*17.0)).b;
 float live=0.5+0.5*sin(uT*(0.10+0.10*vK.y)+vK.y*50.0);
 float fl=abs(vI-uHit.x)<0.5 ? uHit.y : 0.0;
    float hot=0.30+0.9*m*m+0.35*n;
    float a=x*x*vK.z*(vK.x>0.5 ? (0.25+1.1*smoothstep(0.30,0.80,n*0.5+m*0.5))*0.95 : (0.20+0.80*live)*hot*1.15*(1.0-0.45*sin(3.14159*vC.x)))*(1.0+fl*3.5);
    vec3 c=vK.x>0.5 ? mix(vec3(1.0,0.13,0.03),vec3(1.0,0.46,0.16),m) : mix(vec3(1.0,0.42,0.12),vec3(1.0,0.80,0.46),clamp(hot*0.8+fl,0.0,1.0));
    gl_FragColor=vec4(c*a*uNear*uFade*uStar,1.0);
    }`})),wd=Ct.uWd.value.map(()=>({t:99,big:0,k:0,d:new d,r:1,dep:0,soft:!1,burst:null})),Ti=0,C5=1,Ql=0,O5=e=>{let t=null,a=-1;for(let o of wd){let n=o.t>40?99:o.t>0?o.t-o.big*3-o.dep*.04:-9;n>a&&(a=n,t=o)}return a>e?t:null},V5=(e,t,a,o,n,r,s,l)=>{e.t=r,e.d.copy(t).normalize(),e.r=a,e.dep=o,e.big=n,e.k=0,e.soft=s,e.burst=l,e.wave=0};function ki(e,t,a,o=!1){let n=1+.5*Ti;if(o){let s=wd.find(l=>l.t<3&&l.t>=0&&l.soft&&l.d.distanceTo(e)<.045);if(s){s.t=Math.min(s.t,F5),s.r=Math.min(t*3.4*n,s.r+t*.05),s.dep=Math.min(t*6*n,s.dep+t*.24),s.wave+=.22,s.wave>1.2&&(s.wave=0,Ss(e,.35+.3*Ti));return}}let r=O5(-99);r&&V5(r,e,t*1.7*n,t*(o?.8:.75+.45*a)*n,a,0,o,null)}function Ss(e,t){let a=O5(6);a&&V5(a,e,12,0,t,.05,!1,null)}function N5(e,t,a){let o=O5(4);return o&&V5(o,e,t*1.3,t*.8,.45,-1.7,!1,a),!!o}var F5=.55,H9=e=>{if(e.t<0)return-e.dep*.95*q(-1.7,0,e.t);let t=e.burst===0?-.95*(1-q(0,.35,e.t)):0,a=Math.max(0,e.t-F5),o=2.1+e.r*.012;return e.dep*(t+q(0,F5,e.t)*Math.exp(-a/(o*1.25))*Math.cos(a*Math.PI/2/o))},C9=new d;function Nc(e){let t=Ct.uDef.value;if(!(t.x>0))return 0;let a=C9.copy(e).normalize(),{sin:o,exp:n}=Math,r=0,s=a.x*q0,l=a.y*q0,u=a.z*q0;for(let i=0;i<Ri;i++){let c=Ct.uWe.value[i],f=Ct.uWd.value[i];if(c.x>40)continue;let h=Math.hypot(s-f.x,l-f.y,u-f.z),p=f.w,v=h/p;if(c.w!==0&&v<3){let g=6/p;v*=1+.07*o(s*g+o(l*g*1.3)*1.4)+.05*o(u*g*1.9+l*g),r+=c.w>0?c.w*(.32*n(-((v-1.22)**2)*9)-n(-(v**4))):-c.w*n(-v*v*1.7)}if(c.y>0&&c.x>0){let g=h-c.x*78-p*.5;Math.abs(g)<300&&(r+=c.y*30*o(g*.062)*n(-g*g/15e3)*n(-c.x*.11)*Math.min(c.x*1.4,1))}}if(t.z>0){let i=Ct.uT.value,c=a.x*5,f=a.y*5,h=a.z*5;r+=t.z*(o(c+i*.61+o(f*1.7+i*.43)*1.3)*o(h*1.2-i*.52+f)+.45*o(f*2.9+i*1.05)*o(c*2.6-h*2.3+i*.83))}return r+=q0*z5(a.x,a.y,a.z),Math.max(r,-t.w)/q0}Se.lift=e=>Nc(e);var gd=0,qc=e=>{gd=e};function l1(e,t){Ct.uOld.value=e,Ct.uPale.value=t,C5=1-Math.min(1,e*2.5)}function bd(e,t){if(!e){Ct.uStar.value.set(1,1,1),Ct.uPale.value=0,Ct.uOld.value=0;return}let a=t>7e3?Math.min(1,(t-7e3)/6e3):0,o=t<5e3?Math.min(1,(5e3-t)/2500):0;Ct.uPale.value=.85*a,Ct.uOld.value=0;let n=Math.min(1,o*1.2);Ct.uStar.value.set(1-.32*a,1-.55*n-.16*a,1-.75*n+.12*a)}var q5=()=>Ct.uPale.value>.35;function Ed(){Ql=0;for(let e of wd)e.k=0,e.t=99,e.dep=0,e.big=0,e.burst=null}var I5=e=>{Ti=e},n1=null,Md=null;async function G5(e){let t=await new Promise((c,f)=>{let h=new Image;h.onload=()=>c(h),h.onerror=f,h.src="assets/sun_skin.webp"}),a=t.width,o=document.createElement("canvas");o.width=a,o.height=a*3;let n=o.getContext("2d",{willReadFrequently:!0});n.drawImage(t,0,0);let r=n.getImageData(0,0,a,a*3).data,s=new Uint8Array(a*a*4);for(let c=0;c<a*a;c++)s[c*4]=r[c*4],s[c*4+1]=r[(c+a*a)*4],s[c*4+2]=r[(c+a*a*2)*4],s[c*4+3]=255;let l=new gt.DataTexture(s,a,a);l.wrapS=l.wrapT=gt.RepeatWrapping,l.generateMipmaps=!0,l.minFilter=gt.LinearMipmapLinearFilter,l.magFilter=gt.LinearFilter,l.anisotropy=$?4:8,l.needsUpdate=!0,Ct.tS.value=l,e();let u=new gt.Mesh(new gt.SphereGeometry(1.05,48,32),A9),i=new gt.Mesh(new gt.SphereGeometry(4.4,40,28),z9);u.renderOrder=-1,n1=u,i.renderOrder=2,Vc.renderOrder=3,Vc.matrixAutoUpdate=!1,er.add(u,i,Vc),u.onBeforeRender=(c,f,h)=>{Ct.uFw.value.set(0,0,-1).applyQuaternion(h.quaternion),Ct.uFC.value=2/Math.log2(h.far+1)};for(let c of er.children)c.frustumCulled=!1;Md=c=>{Ct.uFw.value.set(0,0,-1).applyQuaternion(c.quaternion),Ct.uFC.value=2/Math.log2(c.far+1)}}function Pr(e=null,t=1){let a=0,o=-9,n=o1.copy(e||LM).normalize();D5.forEach((l,u)=>{let i=xd[u*2],c=(i.x*n.x+i.y*n.y+i.z*n.z)/q0+(e?0:D(-.7,.7));c>o&&(o=c,a=u)});let r=xd[a*2],s=xd[a*2+1];la.pair=a,la.t=0,la.on=!0,la.big=t,e&&o<.985?(la.v.set(n.x*q0,n.y*q0,n.z*q0,0),la.pair=-1):(o1.set(r.x+s.x,r.y+s.y,r.z+s.z).setLength(q0),la.v.set(o1.x,o1.y,o1.z,0))}var LM=new d(0,0,1),o1=new d,bo=0,_r=.04;function U5(e,t){let a=Q0,o=a.dist/1e3,n=F.t;Ct.uO.value.copy(a.dir).multiplyScalar(-o),LM.copy(Ct.uO.value);let r=Math.max(.05,a.dist/1e3-q0);Ct.uC.value=r*(o+q0),Ct.uQ.value=a.scale,Ct.uT.value=n%3600,Ct.uPh.value=n/11%16,Ct.uPg.value=n/5%16,Ct.uPx.value=2*Math.tan(29*Math.PI/180)/t/F.zoom,_r=q0/o,(Ka.on||gd)&&(_r=Math.max(_r,.32*q(0,.4,Math.max(gd,Ka.on?Ka.near:0)))),bo=Math.max(q(.055,.3,_r*F.zoom),Ka.on?Ka.near:0,gd),Ct.uNear.value=bo,Ct.uGain.value=(4.5+11*(1-q(.008,.05,_r*F.zoom)))*(1-bo)+1.18*bo,Ql+=(Ti*Ti*22+Ti*4-Ql)*Math.min(1,e*.6);let s=Ql*1.45,l=Ql*1.45,u=Ql>.05;for(let f=0;f<Ri;f++){let h=wd[f],p=h.t;if(h.t+=e,p<0&&h.t>=0){let g=h.burst;h.burst=0,g&&g(h.d)}let v=h.t>40?0:H9(h);h.k=h.t<0?0:Math.max(0,Math.min(1,v/Math.max(1,h.dep)*1.25)),Ct.uWd.value[f].set(h.d.x*q0,h.d.y*q0,h.d.z*q0,h.r),Ct.uWe.value[f].set(h.t,h.t<0?0:h.big,h.k,Math.abs(v)<.02?0:v),h.t<40&&(u=!0,s+=v>0?v*.32:-v,l+=Math.max(0,v),h.t>0&&(s+=h.big*30*Math.exp(-h.t*.11)))}let i=SM(),c=i[0]>.001||i[1]<-.001;c&&(u=!0,s+=i[0]*q0,l-=i[1]*q0),Ct.uDef.value.set(u&&_r>.02?Math.min(s+.5,c?290:260):0,(o-q0)*(o+q0),Ql,Math.min(l+20,c?520:380)),Ct.uCalm.value+=(L(1-Ct.uDef.value.x/24,0,1)-Ct.uCalm.value)*Math.min(1,e*3),n1&&n1.scale.setScalar(u?1.35:1),la.next-=e*(1+5*Ti),la.next<0&&(la.next=D(16,34),Pr(null,D(.5,1)+Ti*.6)),la.on&&(la.t+=e,la.v.w=la.big*(la.t<1.6?q(0,1.6,la.t):Math.exp(-(la.t-1.6)/4.5)),la.t>24&&(la.on=!1,la.v.w=0)),Vc.material.uniforms.uHit.value.set(la.pair,la.v.w),er.position.copy(ka).sub(Q),er.scale.setScalar(ra*a.scale),er.updateMatrixWorld(!0),Vc.visible=bo>.01&&C5*Ka.fade>.02&&Q0.scale>1e-5,er.visible=Se.state.phase!=="gone"&&Q0.scale>1e-5,Ct.uFade.value=C5*Ka.fade,Ct.uCor.value=Ka.fade,n1&&(n1.visible=!Ka.on),Vc.matrixWorld.identity()}import*as Ke from"three";import*as no from"three";var Ai=3,Ic=$?1024:2048,u1=6371*4.4,Mo=new no.OrthographicCamera(-u1,u1,u1,-u1,6371*.5,6371*14);Mo.layers.set(Ai);var c1=new no.WebGLRenderTarget(Ic,Ic,{minFilter:no.NearestFilter,magFilter:no.NearestFilter});c1.depthTexture=new no.DepthTexture(Ic,Ic);c1.depthTexture.type=no.UnsignedIntType;var OM=new no.ShaderMaterial({side:no.DoubleSide,colorWrite:!1,vertexShader:"void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }",fragmentShader:"void main(){ gl_FragColor=vec4(1.0); }"}),F9=new no.Matrix4().set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1),_M=!1,PM=null,ar={tShade:{value:c1.depthTexture},uShM:{value:new no.Matrix4},uShOn:{value:0}},Gc="uniform mat4 uShM; varying vec3 vSh;",Uc=`uniform highp sampler2D tShade; uniform float uShOn; varying vec3 vSh;
float sunShade(){
  if(uShOn<0.5 || vSh.x<0.0 || vSh.x>1.0 || vSh.y<0.0 || vSh.y>1.0) return 1.0;
  vec3 fn=cross(dFdx(vSh),dFdy(vSh));
  float z=vSh.z-0.0022-min(0.03,(abs(fn.x)+abs(fn.y))/max(abs(fn.z),1e-12)*${(2.6/Ic).toFixed(6)}), s=0.0, /* the more the sun grazes a face, the more slack, or it shades itself in stripes */ a=6.2832*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715))));
  vec2 r=vec2(cos(a),sin(a))*${(1.6/Ic).toFixed(6)}, q=vec2(-r.y,r.x);
  s+=step(z,texture(tShade,vSh.xy+r).r)+step(z,texture(tShade,vSh.xy-r).r)+step(z,texture(tShade,vSh.xy+q*1.6).r)+step(z,texture(tShade,vSh.xy-q*1.6).r);
  return s*0.25;
  }`;function VM(e,t,a){if(ar.uShOn.value=a.state.phase==="gone"?1:0,!ar.uShOn.value)return;let o=a.s,n=u1*o;if(Mo.left=-n,Mo.right=n,Mo.top=n,Mo.bottom=-n,Mo.near=6371*.5*o,Mo.far=6371*14*o,B5.copy(a.eye).multiplyScalar(-o),Mo.position.copy(B5).addScaledVector(at,6371*7*o),Mo.up.set(0,0,1),Mo.lookAt(B5),Mo.updateMatrixWorld(),Mo.updateProjectionMatrix(),ar.uShM.value.copy(F9).multiply(Mo.projectionMatrix).multiply(Mo.matrixWorldInverse),$&&(_M=!_M)&&PM===a)return;PM=a;let r=t.overrideMaterial,s=t.background;t.overrideMaterial=OM,t.background=null,e.setRenderTarget(c1),e.clear(),e.render(t,Mo),t.overrideMaterial=r,t.background=s}var B5=new d;function NM(e,t){let a=e.getRenderTarget();t.overrideMaterial=OM,e.setRenderTarget(c1),e.render(t,Mo),t.overrideMaterial=null,e.setRenderTarget(a)}var jc={};j0(jc,{FOLD:()=>Kc,FOLD_GLSL:()=>$5,clear:()=>O9,group:()=>Sd,kit:()=>Q5,leave:()=>Z5,update:()=>J5});import*as Uo from"three";var $5=`uniform vec4 uFold; uniform float uFoldK;   // where on screen, how far it reaches, how strong it pulls in, how much it twists
vec2 fold(vec2 uv, float asp){
  vec2 v=(uv-uFold.xy)*vec2(asp,1.0);
  float l=length(v), x=l/uFold.z;
  if(x>3.0) return vec2(0.0);
  float a=atan(v.y,v.x), g=exp(-x*x*1.1), cr=1.0+0.22*sin(a*2.0+0.8)*smoothstep(0.0,0.5,x);   // creases: it is drawn in more from some sides than others
  vec2 n=v/max(l,1e-4), t=vec2(-n.y,n.x);
  vec2 o=n*l*g*uFold.w*cr+t*l*g*uFoldK;
  vec2 b=min(uv,1.0-uv);
  return o*vec2(1.0/asp,1.0)*smoothstep(0.0,0.22,b.x)*smoothstep(0.0,0.15,b.y);
  }`,Kc={uFold:{value:new Uo.Vector4(.5,.5,.3,0)},uFoldK:{value:0}},D9=ve+"varying vec2 vP; void main(){ vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); "+le+"}",L9=xe+`varying vec2 vP; uniform sampler2D tN, tSceneD; uniform vec3 uSceneP, uA, uB; uniform float uOpen, uLen, uT, uK, uHeal, uFar;
float nz(vec2 p){ return texture2D(tN,p).r; }
void main(){ `+de+`
 if(uSceneP.z>0.5){
   float dz=texture2D(tSceneD,gl_FragCoord.xy*uSceneP.xy).r;
   if(dz<0.99999 && pow(uFar+1.0,dz)-1.0<1.0/gl_FragCoord.w*0.98) discard;
 }
  vec2 p=vP;
  float y=p.y/max(uLen,1e-3), ay=abs(y);
  float bow=(nz(vec2(p.y*0.10+0.13,0.21))-0.5)*0.55+(nz(vec2(p.y*0.42,0.77))-0.5)*0.16+(nz(vec2(p.y*1.7,0.37))-0.5)*0.045;
  float x=p.x-bow*0.7;       // it runs like a crack, not like a line
  float body=pow(max(1.0-ay,0.0),0.85)*(1.0-0.35*exp(-y*y*30.0)), side_=x>0.0 ? 0.0 : 0.5, w=uOpen*body*(0.06+0.62*pow(nz(vec2(y*0.40+0.4+side_,uT*0.05+side_)),1.6)+0.30*(nz(vec2(y*1.7+side_,uT*0.16))-0.42)+0.10*(nz(vec2(y*6.0,uT*0.3+side_))-0.5)), d=abs(x)-w, in_=smoothstep(0.012,-0.012,d)*step(ay,1.0);
  float ends=smoothstep(1.02,0.80,ay); vec3 c=vec3(0.0);
  // inside: the same light as the tunnel, falling away from you
  vec2 q=vec2(x/max(w,0.02),y);
  float dd=length(vec2(x*2.2,p.y));
  float s1=nz(vec2(atan(p.y,x)/6.2832*2.0,0.22/(dd+0.12)+uT*0.7)), s2=nz(vec2(atan(p.y,x)/6.2832*5.0+0.3,0.12/(dd+0.1)+uT*1.1));
  vec3 A2=uA*uA, B2=uB*uB;
  c+=in_*(mix(A2,B2,s1)*(0.05+1.1*s1*s1*s1)+mix(A2,vec3(1.0),0.4)*pow(s2,6.0)*2.4+B2*0.5*exp(-dd*6.0));
  // the edge burns, and light leaks out round it
  float fl=0.75+0.5*nz(vec2(y*3.1,uT*0.9));
  c+=(mix(uA,vec3(1.0),0.72)*(0.0060/(abs(d)+0.0040))*0.70*fl*fl+uA*uA*exp(-abs(d)*15.0)*0.45+uB*uB*exp(-abs(d)*7.0)*0.05)*ends;
  // hairline cracks run out from it sideways
  for(int i=0;i<4;i++){
    float k=float(i), y0=(fract(k*0.618+0.21)*1.5-0.75)*uLen, sd=mod(k,2.0)*2.0-1.0;
    vec2 r=vec2(x*sd-w,p.y-y0-(nz(vec2(x*0.9+k*0.31,k*0.17))-0.5)*0.42*abs(x)*2.0-x*sd*(fract(k*0.37)-0.5)*0.9);
    float ln=(0.35+0.5*fract(k*0.71))*uLen*smoothstep(0.1,0.7,uK);
    if(r.x>0.0) c+=mix(uA,vec3(1.0),0.5)*(0.0032/(abs(r.y)+0.0028))*0.6*smoothstep(ln,ln*0.2,r.x);
  }
  {
    vec2 g=vec2(vP.x,vP.y/1.35);
    float m=max(1.0-dot(g,g),0.0);
    c*=uK*m*sqrt(m);
  }
  c=mix(c,c*vec3(1.0,0.45,0.30)*0.7,uHeal);
  if(max(c.r,max(c.g,c.b))<0.004) discard;
  gl_FragColor=vec4(c,1.0);
  }`,_9=new Uo.PlaneGeometry(2,2.7),GM=()=>{let e=new Uo.Mesh(_9,new Uo.ShaderMaterial({uniforms:{...rt.U,tN:{value:null},uA:{value:new d},uB:{value:new d},uOpen:{value:0},uLen:{value:0},uT:{value:0},uK:{value:0},uHeal:{value:0},uFar:{value:6e8}},vertexShader:D9,fragmentShader:L9,transparent:!0,depthWrite:!1,depthTest:!1,side:Uo.DoubleSide,...n0}));return e.frustumCulled=!1,e.visible=!1,e.layers.set(rt.LAYER),e.renderOrder=8,e},Bc=GM(),Wc=GM(),Sd=new Uo.Group;Sd.add(Bc,Wc);var Q5=()=>[Bc],K5=16,X5=new d,Y5=new d,f1=new d,W5=new d,j5=new d,P9=new Uo.Matrix4,zi=99,UM=1;Rr.push((e,t,a)=>{zi<K5&&(X5.sub(e).applyQuaternion(a).add(e).add(t),Y5.applyQuaternion(a))});var IM=(e,t,a,o)=>{f1.copy(t).negate().normalize(),W5.crossVectors(a,f1).normalize(),j5.crossVectors(f1,W5),e.quaternion.setFromRotationMatrix(P9.makeBasis(W5,j5,f1)),e.position.copy(t),e.scale.setScalar(o)};function Z5(e,t,a,o,n){X5.copy(e),Y5.copy(t),UM=a,zi=0;let r=Wc.material.uniforms;r.uA.value.copy(o),r.uB.value.copy(n)}var O9=()=>{zi=99};function J5(e,t,a,o,n){let r=zt(),s=Kc.uFold.value,l=0;if(Bc.visible=!1,t.phase==="charge"&&n){let u=t.t,i=Bc.material.uniforms,c=q(1.75,2.75,u),f=q(3,3.45,u),h=Math.pow(L((u-3.2)/.7,0,1),2);if(c>0){let p=1.7*(1-.93*h),v=j5.copy(a.f).multiplyScalar(p).add(a.camPos).addScaledVector(a.u,-.02).sub(Q);i.tN.value=r,i.uT.value=u,i.uK.value=Math.min(1,c*1.6)*(1-.35*f*(1-h)),i.uOpen.value=.12*c+.88*Math.pow(c,3)*(1-.72*f)+1.2*h,i.uLen.value=Math.pow(c,.55),i.uHeal.value=0,i.uA.value.copy(t.U.uFrom.value),i.uB.value.copy(t.U.uTint.value),IM(Bc,v.clone(),a.u,.62),Bc.visible=!0}l=q(.9,2.5,u)*(1-.75*q(2.75,3.1,u))*(1-q(3.3,3.8,u)),s.set(t.U.uMid.value.x,t.U.uMid.value.y,.2+.1*c,.62*l),Kc.uFoldK.value=.3*l*Math.sin(u*1.7)}if(s.w=.62*l,l<.004&&(s.w=Kc.uFoldK.value=0),Wc.visible=zi<K5,Wc.visible){zi+=e;let u=zi/K5,i=Wc.material.uniforms;i.tN.value=r,i.uT.value=zi,i.uOpen.value=.9*Math.exp(-zi*.55),i.uLen.value=1-.55*u*u,i.uK.value=1*Math.pow(1-u,1.3),i.uHeal.value=q(.35,1,u),IM(Wc,f1.copy(X5).sub(Q).clone(),Y5,UM)}}import*as Td from"three";var BM=Tm,Vr=BM==="scale",WM=BM==="round",$c=11,Qc={uCrush:{value:new Td.Vector4(.5,.5,.2,0)},uBand:{value:Array.from({length:$c},()=>new Td.Vector3(0,1,0))},uBandK:{value:0}},KM=`uniform vec4 uCrush; uniform vec3 uBand[${$c}]; uniform float uBandK;
vec3 crush(vec2 uv, float asp, vec3 c, inout vec2 q){
  vec2 un=vec2(1.0/asp,1.0), v=(uv-uCrush.xy)*vec2(asp,1.0);
  float l=max(length(v),1e-4), u=l/uCrush.z, h=uCrush.w;
  vec2 d=v/l*un;
  if(uBandK>0.0){
    float a=atan(v.y,v.x)+(0.10*sin(l*34.0)+0.05*sin(l*71.0+1.7))*(1.0-smoothstep(0.12,0.42,l)), keep=1.0-h;
    for(int i=0;i<${$c};i++){
      float x=abs(mod(a-uBand[i].x+3.14159265,6.2831853)-3.14159265)/uBand[i].y;
      keep*=1.0-uBand[i].z*(1.0-smoothstep(0.35,1.15,x));
    }
    h=mix(h,1.0-keep,smoothstep(0.0,0.05,l)); /* not right in the middle, where they all meet */
  }
  if(h<=0.003) return c; float r=u<1.0 ? l*(1.0+2.8*h*(1.0-u)*(1.0-u)) : l;   /* drawn in, easing to nothing at the rim of the circle */
  vec2 e=(step(vec2(0.0),d)-uCrush.xy)/(sign(d)*max(abs(d),vec2(1e-4)));
  float far=max(min(e.x,e.y)-0.004,r), len=min(h*(0.012+0.24*r)*smoothstep(0.0,0.35,u)*mix(0.06,1.0,smoothstep(0.0,0.30,far-r)),far*0.5), from=min(r,far-len);   /* how far out along the way in it is smeared; at the edge of the picture, inwards instead, never past it */
  len*=1.0-0.65*smoothstep(0.9,2.0,u);
  float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);
  vec3 a=vec3(0.0), m=vec3(0.0);
  float ws=0.0;
  for(int i=0;i<26;i++){
    float k=(float(i)+j)/26.0, w=1.0-0.75*k;
    vec3 s=min(texture2D(tColor,uCrush.xy+d*(from+len*k)).rgb,vec3(3.0));
    a+=s*w;
    ws+=w;
    m=max(m,s*w);
  }
  q=uCrush.xy+d*r; return mix(c,mix(a/ws,m,0.12),smoothstep(0.0,0.12,h)); }
`,Or=Qc.uCrush.value,Yl=Qc.uBand.value,Zl=Yl.map(()=>({at:0,t:9,k:0}));function jM(){let e=Yl.map(()=>.45+Math.random()),t=e.reduce((n,r)=>n+r,0),a=Yl.map((n,r)=>r).sort(()=>Math.random()-.5),o=Math.random()*6.2832;Yl.forEach((n,r)=>{let s=e[r]/t*6.2832;n.set((o+s/2)%6.2832,s*.62,0),o+=s,Zl[r].at=a[r]/($c-1),Zl[r].t=9,Zl[r].k=0})}function $M(e){let t=Math.exp(-e*7);Or.w*=t,Or.w<.004&&(Or.w=0);let a=0;Yl.forEach((o,n)=>{let r=Zl[n];r.t+=e,o.z*=t,r.t<1.1&&(o.z=Math.max(o.z,r.k*Math.sin(Math.PI*Math.pow(Math.max(0,r.t)/1.1,.6)))),o.z<.004&&(o.z=0),a=Math.max(a,o.z)}),Qc.uBandK.value=a}function ex(e,t,a){Or.x=e,Or.y=t,Or.z=a}function QM(e,t,a,o){Vr||(ex(e,t,a),Or.w=Math.min(1,o))}function tx(e){if(!(Vr||WM))for(let t=0;t<4;t++){let a=Zl[Math.floor(Math.random()*$c)];a.t>.8&&(a.t=-Math.random()*.35,a.k=e*(.6+.4*Math.random()))}}function XM(e){if(Vr)return;let t=(o,n,r)=>{let s=Math.min(1,Math.max(0,(r-o)/(n-o)));return s*s*(3-2*s)};if(WM){Or.w=Math.pow(t(0,1,e),1.3);return}let a=0;Yl.forEach((o,n)=>{o.z=Math.max(o.z,t(Zl[n].at*.66,Zl[n].at*.66+.26,e)),a=Math.max(a,o.z)}),Qc.uBandK.value=a,Or.w=.85*t(.82,1,e)}var YM=()=>1-(1-Or.w)*(1-Yl.reduce((e,t)=>e+t.z,0)/$c);var As={};j0(As,{Live:()=>ks,NEB_FS:()=>cx,PUT:()=>zd,PUT_FS:()=>hx,REM_FS:()=>fx,Remnant:()=>e0,U:()=>Aa,aim:()=>dx,group:()=>Di,heart:()=>G9,load:()=>p1,update:()=>vx,what:()=>mx});import*as L0 from"three";var ks={};j0(ks,{GLSL:()=>nx,U:()=>Nr,blast:()=>tS,clear:()=>I9,events:()=>eS,shoot:()=>N9,update:()=>q9});import*as or from"three";var ua=64,en=.005,Rd=ua*en,eu=4,Ts=new Uint8Array(ua*ua*ua*2),Hi=new Float32Array(ua*ua*ua),Ci=new Float32Array(ua*ua*ua),Ad=new Int32Array(ua*ua*ua).fill(-1e9),Rs=new or.Data3DTexture(Ts,ua,ua,ua);Rs.format=or.RGFormat;Rs.wrapS=Rs.wrapT=Rs.wrapR=or.RepeatWrapping;Rs.minFilter=Rs.magFilter=or.LinearFilter;Rs.needsUpdate=!0;var Nr={tWk:{value:Rs},uWc:{value:new or.Vector4(9,9,9,0)},uBl:{value:Array.from({length:eu},()=>new or.Vector4(0,0,0,1))},uBk:{value:Array.from({length:eu},()=>Je())},uBn:{value:0}},nx=`uniform sampler3D tWk; uniform vec4 uWc, uBl[${eu}], uBk[${eu}]; uniform int uBn;
/* what has been done to the gas at p. gone: how much of it is away, more: how much is piled up, and the light it gives off */
vec3 stirred(vec3 p, out float gone, out float more){
  gone=0.0;
  more=0.0;
  vec3 e=vec3(0.0);
  if(uWc.w>0.0){
    vec3 q=abs(p-uWc.xyz);
    float m=max(q.x,max(q.y,q.z));
    if(m<${(Rd*.48).toFixed(4)}){
      vec2 w=texture(tWk,p/${Rd.toFixed(4)}).rg*(1.0-smoothstep(${(Rd*.36).toFixed(4)},${(Rd*.48).toFixed(4)},m));
      gone=w.r;
      e=mix(vec3(0.20,0.42,1.25),vec3(1.1,0.55,1.25),w.g)*w.g*w.g*30.0;
    }
  }
  for(int i=0;i<${eu};i++){ if(i>=uBn) break; vec4 B=uBl[i], K=uBk[i]; float x=length(p-B.xyz)/B.w; if(x>1.9) continue; x+=(nz(p*7.0/max(B.w*9.0,0.4)+float(i)*0.3)-0.5)*0.55; gone=max(gone,K.x*(1.0-smoothstep(0.55,0.98,x))); float s=(x-1.05)/0.17, r=exp(-s*s); more+=r*K.y; e+=mix(vec3(1.25,0.62,0.30),vec3(0.35,0.80,1.45),smoothstep(0.8,1.15,x))*(r*K.z+exp(-x*x*3.5)*K.w); } return e; }
`,V9=(e,t,a)=>((a&63)*ua+(t&63))*ua+(e&63),JM=(e,t,a)=>(e>>6)*73856093^(t>>6)*19349663^(a>>6)*83492791;function ax(e,t,a,o){let n=Math.ceil(t/en)+1,r=Math.floor(e.x/en),s=Math.floor(e.y/en),l=Math.floor(e.z/en);for(let u=l-n;u<=l+n;u++)for(let i=s-n;i<=s+n;i++)for(let c=r-n;c<=r+n;c++){let f=Math.hypot((c+.5)*en-e.x,(i+.5)*en-e.y,(u+.5)*en-e.z)/t;if(f>=1.5)continue;let h=V9(c,i,u),p=JM(c,i,u);Ad[h]!==p&&(Ad[h]=p,Hi[h]=Ci[h]=0);let v=1-q(.35,1,f),g=Math.exp(-f*f*2.2);Hi[h]=Math.max(Hi[h],a*v),Ci[h]=Math.max(Ci[h],o*g)}}var kd=new d(9,9,9),ox=new d,h1=0,Xc=0,Jl=[],Fi=[],eS={bang(){}};function N9(e,t){Jl.length<3&&Jl.push({p:e.clone().addScaledVector(t,.012),f:t.clone(),t:0})}function tS(e,t){Fi.length>=eu-1&&Fi.shift(),Fi.push({p:e.clone(),r:t,t:0}),eS.bang(e,t)}function q9(e,t,a){let o=kd.distanceTo(t);if(o>.25)kd.copy(t),Xc=0,Ad.fill(-1e9),Hi.fill(0),Ci.fill(0);else if(o>en*.35){let c=Math.min(24,Math.ceil(o/(en*.7)));for(let f=1;f<=c;f++)ox.copy(kd).lerp(t,f/c),ax(ox,.011,.9,0),ax(ox.addScaledVector(a,-.009),.0105,0,1);kd.copy(t),Xc=70}for(let c=Jl.length-1;c>=0;c--){let f=Jl[c];f.t+=e,f.p.addScaledVector(f.f,e*.115),ax(f.p,.014,.7,1),Xc=70,f.t>2.1&&(Jl.splice(c,1),tS(f.p,.075))}for(let c=Fi.length-1;c>=0;c--)(Fi[c].t+=e)>60&&Fi.splice(c,1);let n=0;for(let c of Fi){let f=c.t,h=1-q(16,60,f);Nr.uBl.value[n].set(c.p.x,c.p.y,c.p.z,c.r*(.12+.88*(1-Math.exp(-f*.9)))*(1-.35*q(16,60,f))),Nr.uBk.value[n++].set(Math.min(1,f*4)*h,1.3*Math.min(1,f)*h,Math.min(1,f*2)*(9*Math.exp(-f/7)+.9*h),Math.min(1,f*2.5)*9*Math.exp(-f/1.5))}for(let c of Jl)n<eu&&(Nr.uBl.value[n].set(c.p.x,c.p.y,c.p.z,.011),Nr.uBk.value[n++].set(0,0,4,60));if(Nr.uBn.value=n,Nr.uWc.value.set(t.x,t.y,t.z,Xc>0?1:0),Xc<=0||(Xc-=e,h1+=e,h1<.08))return;let r=Math.exp(-h1/26),s=Math.exp(-h1/13),l=Math.floor(t.x/en)-32,u=Math.floor(t.y/en)-32,i=Math.floor(t.z/en)-32;h1=0;for(let c=i;c<i+ua;c++)for(let f=u;f<u+ua;f++){let h=((c&63)*ua+(f&63))*ua;for(let p=l;p<l+ua;p++){let v=h+(p&63);if(Hi[v]<.004&&Ci[v]<.004){(Ts[v*2]||Ts[v*2+1])&&(Ts[v*2]=Ts[v*2+1]=0);continue}if(Ad[v]!==JM(p,f,c)){Hi[v]=Ci[v]=0,Ts[v*2]=Ts[v*2+1]=0;continue}Hi[v]*=r,Ci[v]*=s,Ts[v*2]=Hi[v]*255,Ts[v*2+1]=Math.min(1,Ci[v])*255}}Rs.needsUpdate=!0}function I9(){Jl.length=Fi.length=0,Nr.uBn.value=0}var e0={r:0,k:0,heat:0,gold:0,axis:new d(0,0,1)},Bo=128,rx=[[.02,.05,.02,1],[.09,-.03,.06,.55],[-.06,0,-.05,.5],[.04,.11,-.04,.4],[-.1,.08,.05,.35],[.33,-.3,.18,.3],[-.36,.22,-.24,.28]],G9=new d(.02,.05,.02),Aa={tV:{value:null},tNoise:{value:ta.tNoise.value},uO:{value:new d},uX:{value:new d},uY:{value:new d},uZ:{value:new d},uT:{value:0},uK:{value:1},uHeat:{value:0},uGold:{value:0},uAx:{value:e0.axis},...Nr},aS=`
precision highp float;
precision highp sampler3D;
uniform sampler3D tV, tNoise;
uniform vec3 uO, uX, uY, uZ;
uniform float uT, uK, uHeat, uGold;
uniform vec3 uAx;
varying vec2 vUv;
float nz(vec3 p){ return texture(tNoise,p).r; } float ign(){ return fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715)))); }
`,cx=aS+nx+`
void main(){
  vec3 rd=normalize(uZ+(vUv.x*2.0-1.0)*uX+(vUv.y*2.0-1.0)*uY), iv=1.0/rd, a=(-1.0-uO)*iv, b=(1.0-uO)*iv, lo=min(a,b), hi=max(a,b);
  float t0=max(max(lo.x,max(lo.y,lo.z)),0.0), t1=min(hi.x,min(hi.y,hi.z));
  if(t1<=t0){
    gl_FragColor=vec4(0.0,0.0,0.0,1.0);
    return;
  }
  const int NS=${$?76:120}; float ln=t1-t0, T=1.0, t=t0+ln*ign()*0.8/float(NS), was=0.0; int fine=0; vec3 c=vec3(0.0);
  for(int i=0;i<NS;i++){
    float base=ln/float(NS), dt=min(base,0.010+(t-t0)*0.045);
    if(ln<0.6) dt=base;
    else dt=mix(dt,base,0.55);
    if(fine>0){
      dt*=0.30;
      fine--;
    }
    vec3 p=uO+rd*t;
    vec3 m=texture(tV,p*0.5+0.5).rgb;
    if(fine==0 && m.r-was>0.16 && t>dt){
      t-=dt*0.75;
      fine=9;
      was=m.r;
      continue;
    }
    was=m.r;
    float d=m.r*m.r*sqrt(m.r)*0.55+m.r*0.45;
    float gone=0.0, more=0.0; vec3 lit=vec3(0.0); if(uBn>0 || uWc.w>0.0) lit=stirred(p,gone,more);
    if(m.r>0.02 || m.b>0.02 || more>0.02){
      float near=1.0-smoothstep(0.05,0.55,t);
      vec3 q=p+vec3(uT*0.0004);
      float n1=nz(q*2.6+0.3), n2=nz(q*7.1+n1*0.35), n3=near>0.0 ? nz(q*21.0+n2*0.5) : 0.5, n4=near>0.3 ? nz(q*64.0+n3) : 0.5;
      float rg=1.0-abs(n2*2.0-1.0);
      d=max(0.0,d*(0.55+1.0*n1+0.75*rg*rg)-(0.16+0.34*(1.0-n1))*(1.0-0.75*m.r)-(n3-0.42)*0.30*near-(n4-0.45)*0.12*near)*2.3;
      d=d*(1.0-gone*0.96)+more*(0.10+0.75*rg*rg*n2)*(0.35+2.0*m.r);
      float L=m.g/max(1.02-m.g,0.02)*1.6, sig=d*d*26.0+d*6.0, a_=1.0-exp(-sig*dt), hot=smoothstep(0.3,5.0,L);
      vec3 red=mix(vec3(0.60,0.055,0.095),vec3(1.0,0.26,0.17),hot), gold=vec3(1.0,0.62,0.30), teal=vec3(0.10,0.62,0.66), blue=vec3(0.16,0.30,0.85);
      vec3 em=(red*min(L,3.0)*0.46*(0.30+0.95*rg)+gold*pow(min(L,4.0),1.2)*0.13*n1+blue*0.30*(1.0-hot)*(0.25+n2)*min(L*2.0,1.0));                              // red where hydrogen glows, gold where dust is lit, blue where it only scatters
      em*=mix(1.15,0.16,smoothstep(0.35,1.5,d));
      c+=T*a_*em;
      c+=T*dt*(teal*m.b*m.b*(0.04+1.3*n1*rg*rg)*min(L,1.6)*0.36+red*m.r*min(L,1.5)*0.06)+T*dt*lit*(0.12+5.0*pow(rg,5.0)*(0.3+n1))*(0.35+1.2*m.r);
      T*=1.0-a_;
      if(T<0.015) break;
      } else if(uBn>0) c+=T*dt*lit*0.12;
    t+=dt; if(t>t1) break; }
  float pk=max(c.r,max(c.g,c.b));
  c*=0.62;
  pk*=0.62;
  c*=(0.35+0.65*smoothstep(0.0,0.55,pk))/(1.0+pk*0.55);
  c=max(mix(vec3(dot(c,vec3(0.3,0.5,0.2))),c,1.35),0.0);
  gl_FragColor=vec4(c*uK*1.25,T);
  }`,fx=aS+`
void main(){
  vec3 rd=normalize(uZ+(vUv.x*2.0-1.0)*uX+(vUv.y*2.0-1.0)*uY);
  float b=dot(uO,rd), cc=dot(uO,uO), h=b*b-cc+1.32;
  if(h<0.0 || (b>0.0 && cc>1.32)){
    gl_FragColor=vec4(0.0,0.0,0.0,1.0);
    return;
  }
  h=sqrt(h);
  float t0=max(-b-h,0.0), t1=-b+h;
  const int NS=${$?52:80};
  float dt=(t1-t0)/float(NS), t=t0+dt*ign(), T=1.0;
  vec3 c=vec3(0.0);
  for(int i=0;i<NS;i++){
    vec3 p=uO+rd*t;
    float r=length(p);
    if(r>0.42 && (uGold<0.5 || abs(dot(p,uAx))<0.34)){
      vec3 n=p/r;
      float la=dot(p,uAx);
      float w1=nz(n*0.75+0.2), w2=nz(n*1.9+0.6), R0=0.74+0.42*w1+0.16*(w2-0.5), x=(r-R0)/(0.035+0.07*w2);
      if(uGold>0.5){
        R0=0.88+0.20*(w1-0.5)+0.26*(w2-0.5);
        x=(r-R0)/(r<R0 ? 0.17 : 0.035+0.05*w2);
      }
      float sh=exp(-x*x);
      if(uGold>0.5){
        float y=la/(0.055+0.075*w2*r+0.03*nz(p*3.1));
        sh*=exp(-y*y)*1.5;
      }
      if(sh>0.02 || uHeat>0.05){
        vec3 q=p*1.30+vec3(w2,w1,w2)*0.55;
        if(uGold>0.5){
          float sw=r*2.6, cs=cos(sw), sn=sin(sw);
          q=q*cs+cross(uAx,q)*sn+uAx*dot(uAx,q)*(1.0-cs);
          q*=mix(vec3(1.0),vec3(0.75),1.0);
        }
        float f1=1.0-abs(nz(q*1.7+uT*0.0006)*2.0-1.0), f2=1.0-abs(nz(q*4.3+f1*0.25)*2.0-1.0), f3=1.0-abs(nz(q*10.0)*2.0-1.0);
        float web=smoothstep(0.44,0.66,nz(p*2.1+0.8)), th=(pow(f1,9.0)*0.9+pow(f2,14.0)*1.5*(0.3+f1)+pow(f3,18.0)*0.9*f2)*(0.25+1.1*web);
        float hue=nz(n*0.9+0.45)*0.7+0.3*w2;
        vec3 col=mix(vec3(0.12,0.50,1.15),vec3(1.15,0.16,0.20),smoothstep(0.42,0.56,hue));
        col=mix(col,vec3(0.20,1.0,0.62),0.55*smoothstep(0.56,0.66,w2));
        col=mix(col,vec3(1.0,0.62,0.20),0.28*smoothstep(0.55,0.72,f2));
        if(uGold>0.5){
          col=mix(vec3(1.15,0.40,0.05),vec3(1.40,0.88,0.24),smoothstep(0.30,0.80,f2*0.6+hue*0.4));
          col=mix(col,vec3(1.35,1.18,0.86),smoothstep(0.72,0.95,f1*f2));
          float knot=smoothstep(0.35,0.75,nz(q*3.0+0.4));
          th=(pow(f1,14.0)*0.9+pow(f2,20.0)*2.2*(0.25+f1)+pow(f3,16.0)*1.6*f2*f2)*(0.35+1.7*knot)*1.35+0.003+0.018*f1*f1*f1;
          th*=1.0+1.2*smoothstep(0.10,0.0,abs(x)-0.0);
        }
        col=mix(col,vec3(1.35,1.15,0.95),uHeat*(uGold>0.5 ? 0.35 : 0.85));
        c+=T*dt*sh*(col*col*(th*7.0+0.006)+vec3(1.4,0.55,0.16)*uHeat*(0.06+0.8*th));
        c+=T*dt*uHeat*uHeat*(1.0-uGold)*vec3(1.4,0.80,0.42)*smoothstep(1.05,0.5,r)*f1*f1*0.35;
        T*=exp(-dt*sh*th*(0.8+uHeat)*(1.0-0.55*uGold));
        }
        }
    t+=dt; }
  c*=uK; float pk=max(c.r,max(c.g,c.b)); c*=1.0/(1.0+pk*0.55); gl_FragColor=vec4(c,mix(1.0,T,min(uK*2.0,1.0))); }`,hx=`
uniform sampler2D t, tDepth;
uniform vec2 px;
uniform float uLogFar, uNear;
varying vec2 vUv;
void main(){
  float dz=texture2D(tDepth,vUv).r;
  if(dz<0.99999 && pow(uLogFar+1.0,dz)-1.0<uNear) discard;
  vec4 c=texture2D(t,vUv)*0.36;
  c+=0.16*(texture2D(t,vUv+px*vec2(0.7,0.35))+texture2D(t,vUv+px*vec2(-0.35,0.7))+texture2D(t,vUv+px*vec2(-0.7,-0.35))+texture2D(t,vUv+px*vec2(0.35,-0.7)));
  gl_FragColor=c;
}`,zd={transparent:!0,blending:L0.CustomBlending,blendEquation:L0.AddEquation,blendSrc:L0.OneFactor,blendDst:L0.SrcAlphaFactor,blendSrcAlpha:L0.ZeroFactor,blendDstAlpha:L0.OneFactor};var Hd=$?420:700,ix=new Float32Array(Hd*3),lx=new Float32Array(Hd),ux=new Float32Array(Hd);{let e=9,t=()=>(e=e*16807%2147483647)/2147483647,a=()=>(t()+t()+t()-1.5)*.9;for(let o=0;o<Hd;o++)if(o<rx.length)ix.set(rx[o].slice(0,3),o*3),lx[o]=1+rx[o][3]*1.6,ux[o]=0;else{let n=t()<.55?.17:.8;ix.set([a()*n+.01,a()*n+.03,a()*n],o*3),lx[o]=.1+.42*t()**4,ux[o]=t()}}var Cd=new L0.BufferGeometry;Cd.setAttribute("position",new L0.BufferAttribute(ix,3));Cd.setAttribute("aS",new L0.BufferAttribute(lx,1));Cd.setAttribute("aT",new L0.BufferAttribute(ux,1));var Di=new L0.Group,px=new L0.Points(Cd,new L0.ShaderMaterial({transparent:!0,depthWrite:!1,depthTest:!1,...n0,uniforms:{tV:Aa.tV,uO:Aa.uO,uPx:{value:800}},vertexShader:`
precision highp sampler3D;
uniform sampler3D tV;
uniform vec3 uO;
uniform float uPx;
attribute float aS, aT;
varying vec3 vC;
varying float vS;
void main(){
  vec3 v=position-uO;
  float l=length(v), od=0.0;
  for(int i=0;i<14;i++){
    vec3 p=uO+v*(float(i)+0.5)/14.0;
    if(all(lessThan(abs(p),vec3(1.0)))) od+=textureLod(tV,p*0.5+0.5,0.0).r;
  }
  od*=l/14.0;
  float T=exp(-od*od*3.0-od*2.2);
  vC=mix(vec3(0.62,0.76,1.0),vec3(1.0,0.72,0.45),smoothstep(0.55,1.0,aT));
  if(aS>0.9) vC=vec3(0.72,0.84,1.0);
  float b=aS*pow(0.30/max(l,0.02),0.55)*T;
  vC*=b;
  vS=aS;
  gl_Position=projectionMatrix*viewMatrix*vec4(normalize(v)*1000.0,1.0);
  gl_PointSize=clamp(uPx*(aS>0.9 ? 0.16 : 0.022)*pow(0.30/max(l,0.03),0.45)*(0.6+0.5*aS),2.0,aS>0.9 ? uPx*0.45 : 40.0);
}`,fragmentShader:`
varying vec3 vC;
varying float vS;
void main(){
  vec2 q=gl_PointCoord*2.0-1.0;
  float r=length(q);
  if(r>1.0) discard;
  float edge=1.0-smoothstep(0.75,1.0,r), g=exp(-r*r*(vS>0.9 ? 900.0 : 40.0))*3.0+0.16*exp(-r*7.0);
  if(vS>0.9){
    vec2 a=abs(q);
    g+=(exp(-a.x*90.0)*exp(-a.y*4.5)+exp(-a.y*90.0)*exp(-a.x*4.5))*0.55;
  }
  gl_FragColor=vec4(vC*g*edge*1.5,1.0);
}`}));px.frustumCulled=!1;Di.add(px);Di.traverse(e=>e.layers.set(rt.LAYER));Di.visible=!1;var sx=null,p1=()=>sx||(sx=cs("assets/nebula.webp").then(e=>{let t=e.naturalWidth,a=e.naturalHeight,o=fs(e),n=new Uint8Array(Bo*Bo*Bo*4),r=a/3;for(let l=0;l<Bo;l++){let u=l%12*Bo,i=Math.floor(l/12)*Bo;for(let c=0;c<Bo;c++)for(let f=0;f<Bo;f++){let h=(l*Bo*Bo+c*Bo+f)*4;for(let p=0;p<3;p++)n[h+p]=o[((i+c+r*p)*t+u+f)*4];n[h+3]=255}}let s=new L0.Data3DTexture(n,Bo,Bo,Bo);return s.format=L0.RGBAFormat,s.minFilter=s.magFilter=L0.LinearFilter,s.needsUpdate=!0,Aa.tV.value=s,!0}).catch(e=>{throw sx=null,e}));function mx(e){return e===k0?Aa.tV.value?"neb":null:e0.k>.003?"rem":null}var U9=new d;function dx(e,t,a){let o=t.matrixWorld.elements,n=Math.tan(t.fov*Math.PI/360);Aa.uX.value.set(o[0],o[1],o[2]).multiplyScalar(n*t.aspect),Aa.uY.value.set(o[4],o[5],o[6]).multiplyScalar(n),Aa.uZ.value.set(-o[8],-o[9],-o[10]),Aa.uT.value=F.t,e==="neb"?(Aa.uO.value.copy(Q).sub(k0.C).divideScalar(k0.R),Aa.uK.value=1.05):(Aa.uO.value.copy(Q).sub(Nt).divideScalar(Math.max(1,e0.r)),Aa.uK.value=e0.k,Aa.uHeat.value=e0.heat,Aa.uGold.value=e0.gold)}function vx(e,t){Di.visible=e===k0&&!!Aa.tV.value,Di.visible&&(Aa.uO.value.copy(Q).sub(k0.C).divideScalar(k0.R),px.material.uniforms.uPx.value=t)}import*as d1 from"three";var xx=(e,t,a)=>e+(t-e)*a,oS=2.6,Fd=3.9,gx=5.6,m1=1.9,Yc=3,Dd={earth:[.32,.62,1],moon:[.62,.7,.95],mars:[1,.42,.2],mercury:[.95,.72,.48],venus:[1,.74,.28],jupiter:[1,.58,.34],saturn:[1,.8,.48],uranus:[.35,.95,.95],neptune:[.28,.42,1],comet:[.45,.9,.95],sun:[1,.5,.12],nebula:[1,.24,.42],ceres:[.8,.74,.66],pulsar:[.42,.5,1],edge:[.46,.34,1],exo:[.45,.8,.75],exog:[.95,.62,.4],pillars:[1,.55,.35],disc:[1,.78,.45],jets:[1,.4,.3],shells:[.45,.85,1],cloud:[.55,.3,.35],dwarf:[.85,.25,.55],beyond:[.7,.75,1],hole:[1,.62,.25]},j={phase:null,t:0,to:null,wait:null,spot:null,next:null,aim:null,name:null,U:{tN:{value:null},uT:{value:0},uIn:{value:0},uOut:{value:0},uAsp:{value:1},uMid:{value:new d1.Vector2(.5,.54)},uWin:{value:0},uGo:{value:0},uTint:{value:new d1.Vector3(.45,.6,1)},uFrom:{value:new d1.Vector3(.45,.6,1)},tBack:{value:null},uHole:{value:0}},near:null,throat(e,t){this.start(e,t),this.phase="tunnel",this.U.uIn.value=1,this.U.uHole.value=1},start(e,t){this.U.uHole.value=0;let a=Dd[e.name]||Dd.nebula,o=Dd[t?t.name:"earth"]||Dd.earth;this.U.uTint.value.set(...a),this.U.uFrom.value.set(...o),this.U.uGo.value=0,this.wait=null,this.phase="charge",this.t=0,this.to=e,this.moved=!1,this.near=null,this.U.uWin.value=0,this.U.tN.value=zt(),this.U.uIn.value=this.U.uOut.value=0},stop(){this.phase=this.wait=this.to=this.near=null},get on(){return!!this.phase},get full(){return this.phase==="tunnel"&&(this.t>.62||this.U.uHole.value>.5)&&this.near===null},get window(){return this.near===null?0:.018*Math.exp(.97*(this.near+Yc))*q(-Yc,-Yc+.5,this.near)},get rush(){return this.near===null?0:Math.pow(L((m1-this.near)/(m1+Yc),0,1),1.6)},get push(){return this.phase?this.phase==="charge"?Math.pow(Math.min(1,this.t/oS),1.6):this.phase==="tunnel"?1:Math.max(0,1-this.t/m1):0},get glow(){let e=this.U,t=e.uGo.value;return{k:this.phase?this.phase==="charge"?Math.pow(e.uIn.value,2)*1.4:this.phase==="tunnel"?1+.25*Math.sin(e.uT.value*23)*Math.sin(e.uT.value*9.1):1-e.uOut.value:0,r:xx(e.uFrom.value.x,e.uTint.value.x,t),g:xx(e.uFrom.value.y,e.uTint.value.y,t),b:xx(e.uFrom.value.z,e.uTint.value.z,t)}},get left(){return this.phase&&this.phase==="charge"?Fd-this.t:0},update(e,t,a){if(!this.phase)return;this.t+=e;let o=this.U;o.uT.value=(o.uT.value+e*(.4+.6*this.push))%512,this.phase==="charge"?(o.uIn.value=Math.pow(L(this.t/oS,0,1),2)*.3+.25*q(Fd-.6,Fd,this.t),this.t>=Fd&&(this.phase="tunnel",this.t=0)):this.phase==="tunnel"?(o.uGo.value=q(.8,gx*.8,this.t),o.uIn.value=o.uHole.value>.5?1:.55+.45*q(0,.6,this.t),!this.moved&&this.t>.75&&(this.moved=!0,t(this.to,this.spot)),this.near!==null?(this.near+=e,this.near>=0&&(this.phase="out",this.t=this.near)):this.moved&&this.t>=gx-Yc&&(a()||this.t>gx+25)&&(this.near=-Yc)):(this.near+=e,o.uOut.value=L(this.t/m1,0,1),this.t>=m1&&(this.phase=this.to=this.near=null,o.uIn.value=o.uOut.value=0)),o.uWin.value=this.window}},nS=`uniform sampler2D tN, tBack; uniform float uT, uIn, uOut, uAsp, uGo, uWin; uniform vec2 uMid; uniform vec3 uTint, uFrom; varying vec2 vUv;
float hs(float n){ return fract(sin(n*127.1)*43758.5453); }
float nz(vec2 p){ return texture2D(tN,p).r; }
vec2 bendAt(float z){
  return vec2(sin(z*0.55+uT*0.9)*0.055+sin(z*0.23-uT*0.6)*0.05,cos(z*0.47+uT*0.75)*0.045+sin(z*0.31+uT*0.5)*0.035)*min(z*0.45,1.5)*0.24;
}
// nearly straight: it only leans a little
void main(){ vec2 asp=vec2(uAsp,1.0), p0=(vUv-uMid)*asp; float str=smoothstep(0.0,0.5,uIn), full=smoothstep(0.55,1.0,uIn);
  vec3 near=mix(uFrom,uTint,uGo), deep=mix(uFrom*vec3(0.35,0.4,0.9)+vec3(0.0,0.0,0.12),uTint*vec3(0.35,0.4,0.9)+vec3(0.0,0.0,0.12),uGo);
  vec3 c=vec3(0.0);
  // walls, near to far: each step looks at the tunnel's own bend at that depth
  float rr=length(p0)+1e-4;
  vec2 p=p0;
  float z=0.0;
  for(int i=0;i<5;i++){
    float q=0.30/(length(p)+0.05);
    z=mix(z,q,0.6);
    p=p0-bendAt(z)*full;
  }
  float r=length(p)+1e-4, a=atan(p.y,p.x)/6.2831853+0.5;
  z=0.30/r;
  {
    float A=a*6.2831853;
    a+=(0.55*sin(A+z*0.10+1.3)+0.30*sin(A*2.0-z*0.07+uT*0.11)+0.16*sin(A*3.0+4.0))*0.085;
  }
  // no two parts of the wall alike: the pattern would repeat round the ring otherwise
  float run=uT*3.6, tw=z*0.045+uT*0.05, fog=exp(-z*0.17), mouth=smoothstep(0.0,0.5,z);
  float s1=nz(vec2(a*2.0+tw,z*0.16+run*0.22)), s2=texture2D(tN,vec2(a*3.0-tw*1.6+s1*0.18,z*0.09+run*0.34)).g, s3=nz(vec2(a*8.0+tw*2.0+s2*0.22,z*0.045+run*0.55));
  float body=smoothstep(0.28,0.80,s1*0.6+s2*0.4), thread=pow(1.0-abs(s2*2.0-1.0),9.0)*0.9+pow(1.0-abs(nz(vec2(a*5.0-tw*3.0,z*0.12+run*0.42))*2.0-1.0),14.0)*1.3;
  vec3 sat2=near*near*1.15;
  vec3 wall=mix(deep*deep*0.10,sat2*0.62,body*body)*(0.20+1.0*body*(0.4+0.9*s3));
  wall+=mix(sat2,vec3(1.0),0.22)*thread*0.62*(0.25+1.0*s3);
  wall*=mix(vec3(1.0),vec3(0.75,0.85,1.25),smoothstep(1.0,7.0,z));
  // torn places in the wall: through them the stars outside go by as lines
  float gap=smoothstep(0.52,0.74,nz(vec2(a*3.0-tw*0.7+0.31,z*0.055+run*0.13))*0.75+s1*0.25);
  vec2 sq=vec2(a*150.0,z*1.1+run*1.9), si=floor(sq);
  float sr=hs(si.x*3.1+si.y*57.0), sl=step(0.80,sr)*smoothstep(0.42,0.0,abs(fract(sq.x)-0.5))*smoothstep(0.5,0.0,abs(fract(sq.y)-0.5));
  wall=mix(wall,deep*deep*0.05+mix(vec3(0.75,0.86,1.0),near,0.3)*sl*(0.5+2.6*fract(sr*31.0)),gap*0.90);
  wall+=mix(sat2,vec3(1.0),0.12)*pow(max(1.0-abs(gap*2.0-1.0),0.0),4.0)*0.40*(0.3+s3);   // and their edges burn
  // fine strands that wind round you, and a slow heartbeat running down the tube ahead of the ship
  float fine=pow(1.0-abs(nz(vec2(a*13.0+tw*5.0,z*0.21+run*0.62))*2.0-1.0),10.0)*pow(1.0-abs(nz(vec2(a*9.0-tw*4.0,z*0.17+run*0.50))*2.0-1.0),3.0);
  wall+=mix(sat2,vec3(1.0),0.22)*fine*1.5*smoothstep(0.25,0.9,z);
  wall*=wall/(wall+0.22);
  wall*=0.92+0.42*exp(-pow((fract(z*0.055-uT*0.55)-0.5)*7.0,2.0));
  float hz=z*0.55+run*0.42, id=floor(hz), hq=fract(hz)-0.5, on=step(0.62,hs(id));
  wall+=mix(near,vec3(1.0),0.25)*on*(exp(-hq*hq*620.0)+0.30*exp(-(hq-0.11)*(hq-0.11)*1500.0))*(0.06+1.5*smoothstep(0.40,0.70,nz(vec2(a+id*0.21,id*0.37))*0.6+nz(vec2(a*2.0-id*0.3,id*0.71))*0.4))*1.5*smoothstep(0.4,1.2,z);                                    // hoops
  float bt=floor(uT*9.0), bs=hs(bt), ba=abs(fract(a-bs+0.5+0.035*(nz(vec2(z*0.23,bs*9.0))-0.5)*6.0+0.012*(nz(vec2(z*0.9,bs*3.0))-0.5)*6.0)-0.5);
  wall+=vec3(0.85,0.92,1.0)*step(0.60,hs(bt+7.0))*(exp(-ba*520.0)*3.0+exp(-ba*46.0)*0.35)*(1.0-fract(uT*9.0))*smoothstep(0.5,1.5,z);   // lightning
  c+=wall*full*fog*mouth*0.88;
  vec2 e=p0-bendAt(5.6)*full;
  float el=length(e);
  c+=(mix(near,vec3(1.0),0.6)*(0.016/(el*el*9.0+0.012))*0.55+near*near*0.20*exp(-el*6.0))*full*(0.85+0.15*sin(uT*21.0))*(1.0-0.75*smoothstep(0.02,0.07,uWin));   // the far end
  // light drawn out into lines, at three depths, bending with the tunnel
  for(int i=0;i<3;i++){
    float k=float(i), dz=1.2+k*1.6;
    vec2 q=p0-bendAt(dz)*full*0.6;
    float qr=length(q)+1e-4, qa=atan(q.y,q.x)/6.2831853+0.5+uT*0.012*(k-1.0)*full, N=46.0+k*38.0, u=qa*N, d=floor(u), h=hs(d+k*311.0);
    float w=abs(fract(u)-0.5+(h-0.5)*0.4), l=log(qr);
    float sp=0.5+h, len=(0.06+0.55*str*(0.35+h))*(0.4+0.9*uIn), f=fract(h*7.13+l*0.26-uT*sp*(0.10+1.0*uIn*uIn)), ln=smoothstep(len,0.0,f)*smoothstep(0.0,0.025,f), th=clamp(0.05+0.13/(qr*N*0.10+0.15),0.05,0.34);
    c+=mix(mix(vec3(0.75,0.84,1.0),near,0.35),vec3(1.0),h*0.6)*ln*smoothstep(th,0.0,w)*step(0.42,hs(d*1.7+k*9.0))*smoothstep(0.02,0.22,qr)*(0.35+1.4*h*h)*str*(1.15-0.72*full);
    }
  // going in, a mouth opens ahead of the ship and grows over everything; coming out, a window onto the new world opens in the same place
  float grow=smoothstep(0.40,1.0,uIn), rim=pow(grow,2.2)*2.4, wob=0.05*(nz(vec2(atan(p0.y,p0.x)/6.2831853*3.0+0.5,uT*0.5))-0.5)*4.0;
  float cover=grow>0.0 ? 1.0-smoothstep(rim-0.06,rim+0.02,rr+wob*min(rim,1.0)) : 0.0;
  cover=max(cover,step(0.999,uIn));
  vec3 lines=c;
  c*=mix(str*0.55*(1.0-full),1.0,cover);
  if(grow>0.0 && uIn<0.999) c+=mix(near,vec3(1.0),0.4)*(exp(-pow((rr+wob-rim)/0.030,2.0))*2.4+exp(-abs(rr+wob-rim)*9.0)*0.35)*(1.0-smoothstep(0.85,1.0,uIn));
  if(uWin>0.0){
    float sc=min(uWin/0.35,1.0), tornq=(nz(vec2(a*3.0+uT*0.07,uT*0.25))-0.5)*0.30+(nz(vec2(a*11.0-uT*0.1,uT*0.5))-0.5)*0.12, open=uWin*(1.0+tornq), k=smoothstep(open*0.86,open*1.10,rr);
    cover*=k;
    c*=k;
    float e2=(rr-open)/(0.07*open+0.004);
    float burn=0.25+1.5*pow(nz(vec2(a*6.0-uT*0.13,uT*0.35)),2.0)+0.6*s3;
    c+=mix(near*near*1.3,vec3(1.0),0.30)*exp(-e2*e2*(e2<0.0 ? 5.0 : 0.8))*0.75*burn*(1.0-uOut*uOut);
  }
  gl_FragColor=vec4(min(c,vec3(9.0)),clamp(cover,0.0,1.0)); }`;var B9=m4,W9=.5,Ld=$?26:44,K9=$?3:4,rS=`
precision highp float; precision highp sampler3D; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
uniform sampler2D tDepth, tFire;
${bc}
uniform vec3 uEye, uSun, uCamX, uCamY, uCamZ; uniform float uLogFar; uniform vec3 uMoon; varying vec2 vUv;
${Mc}
const float R=${6371}.0, RC0=${6371+2.5}, RC1=${6371+9.5};
vec2 rsi(vec3 o, vec3 d, float r){
  float b=dot(o,d), c=dot(o,o)-r*r, h=b*b-c;
  if(h<0.0) return vec2(1e9,-1e9);
  h=sqrt(h);
  return vec2(-b-h,-b+h);
}
float gFar;
// c: cover here. fine: how much small detail to eat into the edges
float dens(vec3 p, float c, float c0, float c1, float fine){ float h=(length(p)-c0)/(c1-c0); if(h<=0.0 || h>=1.0) return 0.0;
  float big=texture(tNoise,p*0.0052+vec3(uWt*0.008,0.3,uWt*0.005)).r*0.62+texture(tNoise,p*0.0135+vec3(uWt*0.02,0.0,uWt*0.013)).r*0.38;             // towers and gaps, some 5 to 15 km across
  float crown=mix(0.20,1.0,smoothstep(0.41,0.63,big)*smoothstep(0.2,0.7,c));
  float prof=smoothstep(0.0,0.10,h)*(1.0-smoothstep(crown*0.45,crown,h));                     // flat bases, tops at every height
  prof=mix(prof,smoothstep(0.0,0.25,h)*smoothstep(1.0,0.45,h),gFar);
  if(prof<=0.0) return 0.0;
  float n=texture(tNoise,p*0.071+vec3(0.0,uWt*0.05,0.0)).r, nf=texture(tNoise,p*0.013+vec3(uWt*0.02,0.0,uWt*0.013)).r*0.6+n*0.4;
  float near=clamp((c*1.25-0.04-(1.0-big)*0.95-n*0.30)*2.9*prof-(1.0-prof)*0.10,0.0,1.0), d=near;
  if(gFar>0.0) d=mix(near,clamp((c*1.15+prof*0.2-0.27-nf*0.5)*1.5,0.0,1.0)*prof,gFar);
  if(fine>0.0 && d>0.0){
    float e=texture(tNoise,p*0.23+vec3(uWt*0.06,0.0,0.0)).r*0.62+texture(tNoise,p*0.57-vec3(0.0,uWt*0.05,0.0)).r*0.38;
    d=clamp(d-(1.0-d)*mix(e,1.0-e,smoothstep(0.1,0.4,h))*0.75*fine,0.0,1.0)*1.12;
  }
  return d;
  }
  // wisps below, cauliflower on top
float hg(float m, float g){ return (1.0-g*g)/pow(1.0+g*g-2.0*g*m,1.5); }
void main(){
  float dz=texture(tDepth,vUv).r;
  vec3 rd=normalize(uCamZ+(vUv.x*2.0-1.0)*uCamX+(vUv.y*2.0-1.0)*uCamY);
  float tScene=dz>=0.99999?1e9:(pow(uLogFar+1.0,dz)-1.0)/dot(rd,normalize(uCamZ));
  o0=vec4(0.0);
  o1=vec4(tScene,min(tScene,1e6),0.0,1.0);
  float eR=length(uEye), tca=-dot(uEye,rd);
  vec2 g0=rsi(uEye,rd,RC1);
  vec3 hp=normalize(uEye+rd*(g0.x>0.0 && g0.x<1e8 ? g0.x : g0.y>0.0 && g0.y<1e8 ? min(g0.y,tScene) : max(tca,0.0)));
  Wx w=wxAt(hp);
  if(w.lift>3.0 && eR>RC1+w.lift){ g0=rsi(uEye,rd,RC1+w.lift); if(g0.x>0.0 && g0.x<1e8){ hp=normalize(uEye+rd*g0.x); w=wxAt(hp); } }
  float c0=RC0+w.lift*0.8, c1=RC1+w.lift+w.pile*w.pile*min(26.0,uWmax*0.2); vec3 wv=wind(hp); vec2 o=rsi(uEye,rd,c1), in_=rsi(uEye,rd,c0);
  vec2 fuv=vec2(atan(hp.y,hp.x)/6.2831853+0.5,asin(clamp(hp.z,-1.0,1.0))/3.14159265+0.5);
  vec2 ff=texture(tFire,fuv).rg;
  float burnt=clamp(ff.r*1.3,0.0,1.0), ash=clamp(ff.g,0.0,1.0);
  vec2 gd=rsi(uEye,rd,R); float thin=(1.0-0.8*burnt)*(gd.x>0.0 && tScene<1e8 && tScene>gd.x+70.0 ? 0.25 : 1.0);
  float tA=max(o.x,0.0), tB=o.y; if(in_.x>0.0) tB=min(tB,in_.x); else if(in_.y>0.0 && in_.x<=0.0 && in_.y<1e8) tA=max(tA,in_.y);
  tB=min(min(tB,tScene),tA+max(320.0,(c1-c0)*5.0)); if(!(tB>tA && o.y>0.0)) return;
  gFar=smoothstep(60.0,900.0,eR-R); vec2 pre=cloudPre(hp,w); float relief=1.0;
  if(gFar>0.01){
    float here=cloudQuick(hp,wv,w,pre);
    vec3 st=uSun-hp*dot(uSun,hp);
    st/=max(length(st),0.2);
    relief=mix(1.0,clamp(1.0-(cloudQuick(normalize(hp+st*0.012),wv,w,pre)-here)*1.3-(cloudQuick(normalize(hp+st*0.035),wv,w,pre)-here)*0.6-here*0.12,0.42,1.25),gFar);
  }
  float jit=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715)))), thick=(c1-c0)/7.0, soft=mix(1.05,0.75,gFar), mu=dot(rd,uSun), pw=tB-tA>45.0 ? 1.75 : 1.0, ph=mix(mix(hg(mu,0.62),hg(mu,-0.18),0.55),1.0,0.45);
  float T=1.0, tw=0.0, ws=0.0, nc=${B9?Ld+".0":`floor(mix(${Ld}.0,${Ld}.0*${W9.toFixed(2)},smoothstep(40.0,160.0,eR-R)))`};
  vec3 cc=vec3(0.0);
  for(int i=0;i<${Ld};i++){
    if(float(i)>=nc) break;
    float x=(float(i)+jit)/nc, t=tA+(tB-tA)*pow(x,pw), dt=(tB-tA)*pw*pow(max(x,0.02),pw-1.0)/nc;
    vec3 p=uEye+rd*t;
    float c=cloudQuick(normalize(p),wv,w,pre)*thin;
    if(c<0.1) continue;
    float fine=(1.0-smoothstep(25.0,110.0,t))*(1.0-gFar), d=dens(p,c,c0,c1,fine);
    if(d<0.008) continue;
    vec3 up=normalize(p);
    float sm=dot(up,uSun), h=clamp((length(p)-c0)/(c1-c0),0.0,1.0);
    float od=0.0;
    for(int j=0;j<${K9};j++){
      float s=thick*(0.30+0.75*float(j)*(1.0+0.35*float(j)));
      od+=dens(p+uSun*s,c,c0,c1,j==0 ? fine : 0.0)*(0.7+0.55*float(j));
    }
    float beam=exp(-1.9*od), deep=exp(-0.42*od), sh=mix(0.70*beam*ph+0.30*deep,0.62,gFar), pow_=mix(1.0,1.0-0.55*exp(-d*3.2-od*0.8),0.7*(1.0-gFar)*smoothstep(0.95,0.2,mu));   // edges facing you look darker than folds, unless the sun is behind them
    vec3 day=smoothstep(-0.1,0.12,sm)*sunAt(p,uSun); vec3 sun=mix(vec3(1.0,0.4,0.16),vec3(1.0,0.97,0.93),smoothstep(-0.02,0.3,sm));
    vec3 amb=mix(mix(vec3(0.085,0.112,0.165),vec3(0.20,0.265,0.37),h),vec3(0.13,0.18,0.25),gFar);
    vec3 lit=sun*(0.05+sh*1.25*pow_)*mix(1.12,1.5,gFar)*day+amb*day+vec3(0.62,0.76,1.0)*(0.004+0.022*max(dot(up,uMoon),0.0)*(0.3+0.7*h))*(1.0-day);
    lit=mix(lit,lit*vec3(0.34,0.29,0.26),ash*0.75)+vec3(0.9,0.28,0.05)*burnt*0.25;
    lit*=relief;
    float a=1.0-exp(-d*dt*soft/thick);
    cc+=T*a*lit;
    tw+=T*a*t;
    ws+=T*a;
    T*=1.0-a;
    if(T<0.02) break;
    }
  float A=1.0-T; if(T<0.02){ cc/=max(A,1e-3); A=1.0; } o0=vec4(cc,A); if(ws>0.0) o1.x=tw/ws; }`,sS=`uniform sampler2D tCl0, tCl1; uniform float uHalf;
vec4 cloudAt(float tScene, out float hit){
  vec2 sz=vec2(textureSize(tCl0,0)), q=vUv*sz-0.5, f=fract(q);
  ivec2 b=ivec2(floor(q)), m=ivec2(sz)-1;
  vec4 s=vec4(0.0);
  float ws=0.0, hs_=0.0, ha=0.0, me=min(tScene,1e6), any_=0.0;
  vec4 C[16];
  for(int j=0;j<4;j++) for(int i=0;i<4;i++){ vec4 c=texelFetch(tCl0,clamp(b+ivec2(i-1,j-1),ivec2(0),m),0); C[j*4+i]=c; any_+=c.a; }
  if(any_<=0.0){ /* v99: clear sky all round: the second picture need not be read, nor any of it weighed */
    hit=tScene;
    return s;
  }
  for(int j=-1;j<=2;j++) for(int i=-1;i<=2;i++){
    ivec2 k=clamp(b+ivec2(i,j),ivec2(0),m);
    vec2 d=abs(vec2(float(i),float(j))-f);
    float w=max(0.0,1.5-d.x)*max(0.0,1.5-d.y);
    if(w<=0.0) continue;
    vec4 z=texelFetch(tCl1,k,0), c=C[(j+1)*4+i+1];
    w*=1.0/(1.0+9.0*abs(z.y-me)/max(min(z.y,me),0.5));
    s+=c*w;
    ws+=w;
    hs_+=z.x*c.a*w;
    ha+=c.a*w;
  }
  hit=ha>1e-4 ? hs_/ha : tScene; return s/max(ws,1e-5); }
`;import*as yS from"three";import*as ja from"three";var E0={on:!1,t:0,D:9,axis:new d(0,0,1),events:{touch(){}}},x1=4.2,Pd=7.6,Ex=2.9,_d=3.1,iS=1.52,uS=.8,Od=new d,Mx=new d,Li=new d,yx=new d,wx=new d,lS=new ja.Matrix4,zs={uP1:{value:new ja.Vector4(0,0,0,1)},uP2:{value:new ja.Vector4(9,0,0,uS)},uAx:{value:E0.axis},uLn:{value:Li},uSh:{value:new ja.Vector4(.1,0,0,0)},uSp:{value:Je()},uTwo:{value:new d(.74,.87,1.12)},uTone:{value:.85}},j9=`uniform vec4 uP1, uP2, uSh, uSp; uniform vec3 uAx, uLn, uTwo; uniform float uTone;
vec3 bend(vec3 v){ return v-uLn*dot(v,uLn)*(uSh.y/(1.0+uSh.y))+uAx*dot(v,uAx)*uSh.z; }
vec2 two(vec3 p){ return vec2(length(bend(p-uP1.xyz))-uP1.w,length(bend(p-uP2.xyz))-uP2.w); }
float body(vec3 p){
  vec2 d=two(p);
  float h=max(uSh.x-abs(d.x-d.y),0.0)/uSh.x, s=min(d.x,d.y)-h*h*uSh.x*0.25;
  if(uSh.w>0.0) s+=uSh.w*(sin(p.x*5.0+sin(p.y*4.0+uT*2.0)*1.5)*sin(p.y*5.3+uT)*sin(p.z*5.7+p.x*2.0))*0.5;
  return s;
}
vec3 turn(vec3 v, float a){ float c=cos(a), s=sin(a); return v*c+cross(uAx,v)*s+uAx*dot(uAx,v)*(1.0-c); }
bool ball(vec3 o, vec3 d, vec4 s, inout vec2 r){ vec3 q=o-s.xyz; float b=dot(q,d), w=s.w*(1.35+uSh.y)+0.25, h=b*b-dot(q,q)+w*w; if(h<0.0) return false; h=sqrt(h); if(-b+h<0.0) return false; r=vec2(min(r.x,max(-b-h,0.0)),max(r.y,-b+h)); return true; }
`,Wo=null,an=null,tn=null,Zc=null,g1=0,v1=[0,0],bx=!1;function cS(e){if(Wo)return;let t=P5(zs,j9,`
vec3 rd=normalize(vD), O=uO/RM;
vec2 rg=vec2(1e9,-1.0);
bool h1=ball(O,rd,uP1,rg), h2=ball(O,rd,uP2,rg);
if(!h1 && !h2) discard;
float t=rg.x, sd=1.0;
rg.y=min(rg.y,400.0);
t=min(t,400.0);
for(int i=0;i<56;i++){
  sd=body(O+rd*t);
  t=min(t+(sd<0.0004+t*uPx*0.3 ? 0.0 : sd*0.86),rg.y);
}
if(sd>0.03 || t>=rg.y) discard;
  vec3 Pw=O+rd*t;
  float ee=max(0.003,t*uPx);
  vec3 n=vec3(0.0);
  for(int i=0;i<4;i++){
    vec3 k=i==0 ? vec3(1.0,-1.0,-1.0) : i==1 ? vec3(-1.0,-1.0,1.0) : i==2 ? vec3(-1.0,1.0,-1.0) : vec3(1.0);
    n+=k*body(Pw+k*ee);
  }
  n=normalize(n);
  vec2 dd=two(Pw);
  float sway=0.10*sin(Pw.x*9.0+sin(Pw.z*7.0)*2.0)*sin(Pw.y*8.0+Pw.z*5.0), wd=0.10+0.45*uSh.z, who=smoothstep(-wd,wd,dd.x-dd.y+sway*(uSh.x+uSh.z*3.0)), join=1.0-smoothstep(0.0,uSh.x*0.75,abs(dd.x-dd.y)+sway*0.3);
  if(min(uP1.w,uP2.w)<0.45) who=0.0;
  vec3 p=who>0.5 ? turn(Pw-uP2.xyz,-uSp.y) : turn(Pw-uP1.xyz,-uSp.x);
  p=normalize(p)*RM;
  t*=RM;
  vec3 w=wts(p/RM);
  float mu=max(dot(n,-rd),0.0), pale=mix(uPale,uTone,who);
  vec3 tint=mix(uStar,uTwo,who);`,`
{
  float hot=join*uSp.z;
  heat=mix(heat,0.85+0.75*B.g,hot*0.9);
  open=max(open,smoothstep(0.35,1.0,hot)*0.8);
  open=max(open,uSp.w*smoothstep(0.62-0.5*uSp.w,0.80-0.4*uSp.w,A.b*0.5+B.g*0.5)*0.9);
  tint*=mix(vec3(1.0),vec3(0.30+0.72*heat*heat),max(who*uTone,open*0.7));
}`);Wo=new ja.Mesh(new ja.SphereGeometry(14,32,24),t),Wo.onBeforeRender=(n,r,s)=>Md(s),Wo.renderOrder=-1,Wo.frustumCulled=!1,Wo.visible=!1,er.add(Wo);let a=(n,r,s,l)=>{let u=new ja.Mesh(n,new ja.ShaderMaterial({transparent:!0,depthWrite:!1,depthTest:!1,side:ja.DoubleSide,...n0,uniforms:{...rt.U,uK:{value:0},uT:{value:0},tS:tr,...r},vertexShader:ve+s,fragmentShader:xe+"uniform highp sampler2D tSceneD; uniform sampler2D tS; uniform vec3 uSceneP; uniform float uK, uT; varying vec2 q; void main(){ "+de+" if(uSceneP.z<0.5 || gl_FragDepth*0.9995>texture2D(tSceneD,gl_FragCoord.xy*uSceneP.xy).r) discard; "+l+" }"}));return u.frustumCulled=!1,u.visible=!1,u.layers.set(rt.LAYER),e.add(u),u},o="varying vec2 q; void main(){ q=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); "+le+"}";an=a(new ja.PlaneGeometry(14,14),{uTh:{value:0},uIn:{value:1},uOut:{value:2}},o,`
float r=length(q);
if(r>uOut || r<uIn*0.3) discard;
float a=atan(q.y,q.x), l=log(r), w=a-uTh+l*2.3;
vec2 st=vec2(w/6.2831853*2.0,l*0.55-uT*0.03);
vec2 gx=dFdx(q), gy=dFdy(q);
float px=max(length(gx),length(gy))/max(r,0.2);
vec4 n1=textureLod(tS,st,log2(1.0+px*300.0)), n2=textureLod(tS,st*vec2(3.0,2.3)+0.37,log2(1.0+px*900.0));
float c=0.5+0.5*cos(2.0*w), arm=pow(c,4.0)*0.9+0.10*c, f=smoothstep(uIn*0.45,uIn*1.25,r)*(1.0-smoothstep(uOut*0.45,uOut,r));
float d=arm*f*(0.25+1.5*n1.g*n1.b+0.9*pow(n2.g,3.0));
vec3 c1=mix(vec3(0.95,0.22,0.03),vec3(1.25,0.70,0.22),smoothstep(0.05,0.6,d));
c1=mix(c1,vec3(1.3,1.12,0.80),smoothstep(0.6,1.3,d));
gl_FragColor=vec4(c1*d*uK,1.0);`),an.material.fragmentShader=`uniform float uTh, uIn, uOut;
`+an.material.fragmentShader,an.renderOrder=6,tn=a(new ja.PlaneGeometry(2,2,1,1),{},"varying vec2 q; void main(){ q=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); "+le+"}",`
float y=abs(q.y), x=abs(q.x)/(0.10+0.62*pow(y,0.8));
if(x>1.0) discard;
float n=texture2D(tS,vec2(q.x*0.6+0.3,y*0.45-uT*0.55)).g, m=texture2D(tS,vec2(q.x*1.7,y*0.9-uT*0.9)).b;
float core=exp(-x*x*22.0), k=(core*1.3+exp(-x*x*3.0)*(0.15+0.9*n*m))*(1.0-smoothstep(0.35,1.0,y))*(1.0-smoothstep(0.6,1.0,x))*smoothstep(0.0,0.05,y);
gl_FragColor=vec4(mix(vec3(0.22,0.42,1.25),vec3(0.95,1.08,1.35),core)*k*uK,1.0);`),tn.renderOrder=9,Zc=[0,1].map(n=>{let r=a(new ja.PlaneGeometry(2,2),{uCol:{value:new d(1,.55,.2)}},o,"float r=length(q); if(r>1.0) discard; gl_FragColor=vec4(uCol*(exp(-r*5.2)*1.1+0.10*exp(-r*2.0))*(1.0-smoothstep(0.6,1.0,r))*uK,1.0);");return r.material.fragmentShader=`uniform vec3 uCol;
`+r.material.fragmentShader,r.renderOrder=5,r})}function fS(e,t,a){cS(e);let o=t.clone().normalize();E0.axis.set(0,0,.8).addScaledVector(o,.62).normalize(),Od.copy(o).cross(E0.axis).normalize(),Mx.crossVectors(E0.axis,Od),E0.on=!0,E0.t=0,E0.D=11,g1=-.35,v1=[0,0],bx=!1,zs.uTwo.value.set(...a?[1.05,.62,.34]:[.74,.87,1.12]),zs.uTone.value=a?0:.85,Zc[1].material.uniforms.uCol.value.set(...a?[1,.5,.18]:[.42,.62,1.15]),Wo.visible=an.visible=tn.visible=!0;for(let n of Zc)n.visible=!0;Ka.on=!0,Ka.fade=1,Ka.near=bo,pS(0)}function hS(e){return cS(e),[Wo,an,tn,Zc[0]]}var y1=x1+Pd+Ex;function pS(e){let t=E0.t,a=zs.uSh.value,o=L(t/x1,0,1),n=L((t-x1)/Pd,0,1),r=L((t-x1-Pd)/Ex,0,1),s=E0.D=r>0?iS*(1-q(0,.72,r)):n>0?Math.pow(_d**4-(_d**4-iS**4)*Math.pow(n,.92),.25):_d+8.4*Math.pow(1-o,1.7),l=Math.min(7.2,1.02*Math.pow(_d/Math.max(s,.5),1.5));g1+=l*e,Li.copy(Od).multiplyScalar(Math.cos(g1)).addScaledVector(Mx,Math.sin(g1));let u=.36*q(8.6,3.6,s),i=q(.8,1,r),c=1+.2*q(0,.6,r)-.45*i;zs.uP1.value.set(-Li.x*s*u,-Li.y*s*u,-Li.z*s*u,c),zs.uP2.value.set(Li.x*s*(1-u),Li.y*s*(1-u),Li.z*s*(1-u),uS*(1+.15*q(0,.6,r))*(1-.45*i));let f=Math.min(.42,.4*(1.75/Math.max(s,.4))**3)*q(6,3,s);a.set(.1+.62*q(2.6,1.6,s),f*(1-.35*q(.5,1,r)),.85*q(.1,.8,r)+.06*q(3,1.6,s),.02*q(2.2,1.5,s)+.03*q(.1,.7,r)),v1[0]+=e*l*q(4,2,s)*.75,v1[1]+=e*l*.8,zs.uSp.value.set(v1[0]%6.2831853,v1[1]%6.2831853,q(2.15,1.6,s),q(.12,.95,r)),!bx&&s<1.75&&(bx=!0,E0.events.touch(),F.shake=Math.max(F.shake,.8)),F.shake=Math.max(F.shake,.04+.22*q(3,1.5,s)+.35*q(.2,1,r)),Ka.fade=1-q(10.4,8.6,s)}function mS(e){return E0.t+=e,pS(e),E0.t>=y1}function dS(e,t,a,o,n,r,s){let l=a*s;if(!Wo||!(Wo.visible||tn.visible))return;let u=L((E0.t-x1-Pd)/Ex,0,1),i=o>=0,c=E0.D;if(an.visible){let f=an.material.uniforms;an.position.copy(e).multiplyScalar(-r),an.quaternion.setFromRotationMatrix(lS.makeBasis(Od,Mx,E0.axis)),an.scale.setScalar(l),f.uTh.value=g1%6.2831853,f.uT.value=F.t%500,f.uIn.value=Math.max(.75,c*.62),f.uOut.value=1.6+5.2*q(3.6,1.5,c)*(.6+.4*u),f.uK.value=i?Math.max(0,1-o/1.2):.95*q(4.2,2.3,c),i&&o>1.2&&(an.visible=!1)}Zc.forEach((f,h)=>{let p=h?zs.uP2.value:zs.uP1.value;f.visible&&(f.position.set(p.x,p.y,p.z).multiplyScalar(l).addScaledVector(e,-r),f.position.multiplyScalar(1+1.5*l*p.w/Math.max(f.position.length(),l)),f.quaternion.copy(t),f.scale.setScalar(l*p.w*3.4),f.material.uniforms.uK.value=(i?Math.max(0,1-o/.8):1)*(1+1.1*q(.3,1,u))*(h?.62:.72*q(0,1,1-Ka.fade)),i&&o>.8&&(f.visible=!1))});{let f=i?Math.exp(-o/2.6)*(1-q(7,9,o)):q(.62,1,u)*.8,h=i?Math.max(5,n*1.25):1+4*q(.62,1,u);tn.visible=i?o<9:!0,tn.material.uniforms.uK.value=f,tn.material.uniforms.uT.value=F.t%100,yx.copy(e).normalize(),wx.crossVectors(E0.axis,yx).normalize(),tn.position.copy(e).multiplyScalar(-r),tn.quaternion.setFromRotationMatrix(lS.makeBasis(wx,E0.axis,yx.crossVectors(wx,E0.axis))),tn.scale.set(l*h*.34,l*h,1),f<.002&&(tn.visible=!1)}}function vS(){E0.on=!1,Wo.visible=!1,Ka.on=!1}function Vd(){E0.on=!1,Ka.on=!1,Ka.fade=1;for(let e of Wo?[Wo,an,tn,...Zc]:[])e.visible=!1}var Nd=2,b1={uHw:{value:Array.from({length:Nd},()=>Je())},uHwN:{value:0}},wS=`uniform vec4 uHw[${Nd}]; uniform int uHwN;   // where on the screen, how big it is there (in picture heights), how strong
vec2 heatwave(vec2 uv, float aspect, float time){
  vec2 off=vec2(0.0);
  for(int i=0;i<${Nd};i++){
    if(i>=uHwN) break;
    vec4 H=uHw[i];
    vec2 v=(uv-H.xy)*vec2(aspect,1.0);
    float l=length(v), x=l/H.z;
    if(x>3.4) continue;
    vec2 d=v/max(l,1e-4);
    float m=H.w*(1.0-smoothstep(0.9,3.4,x));
    m*=0.45+0.55*m;
    float f0=fract(time*0.42), f1=fract(time*0.42+0.5), a=abs(f0*2.0-1.0);
    vec2 q=v/max(H.z,0.10);
    vec2 n0=texture2D(tNoise,q*0.34*exp(-f0*0.75)+0.13).rg-0.5, n1=texture2D(tNoise,q*0.34*exp(-f1*0.75)+0.61).rg-0.5, n=mix(n0,n1,a);          // carried outwards, two copies taking turns
    vec2 g0=texture2D(tNoise,q*1.05*exp(-f0*0.55)+0.37).gr-0.5, g1=texture2D(tNoise,q*1.05*exp(-f1*0.55)+0.83).gr-0.5; n+=mix(g0,g1,a)*0.55;
    float w=sin(x*13.0-time*5.2+n.x*9.0)*0.6+sin(x*27.0-time*8.5+n.y*11.0)*0.28;
    float s=min(H.z,0.42);
    off+=(n*0.150+d*w*0.026*smoothstep(0.0,0.35,x))*m*s*1.9;
    }
  vec2 e=min(uv,1.0-uv); return clamp(off,-0.07,0.07)*smoothstep(0.0,0.06,min(e.x,e.y)); }
`,xS=e=>e.air||e.gas?1:.22,w1=[],gS=new d,Hs=new d,Q9=new yS.Matrix3;function bS(e,t){w1.length=0;let a=(n,r,s,l)=>{if(s<.015)return;Hs.subVectors(n,Q);let u=Hs.length();if(t&&l!==t&&!t.star&&!t.far&&t.state.phase!=="gone"){let f=gS.subVectors(t.C,Q).dot(Hs)/u;if(f>0&&f<u&&gS.lengthSq()-f*f<(t.R*.985)**2)return}if(Hs.divideScalar(u).applyMatrix3(Q9.setFromMatrix4(e.matrixWorldInverse)),Hs.z>-.05)return;let i=Math.tan(e.fov*Math.PI/360),c=Math.tan(Math.min(1.25,Math.asin(L(r/u,0,.95))))/(2*i);c<.004||w1.push([Hs.x/-Hs.z/(2*i*e.aspect)+.5,Hs.y/-Hs.z/(2*i)+.5,Math.min(c,.75),s])};for(let n of Wa()){if(!G0(n)||n.iced)continue;let r=n.state;if(r.phase==="cracking")a(n.C,n.R,(.18+.62*L(r.crack,0,1))*xS(n),n);else if(r.phase==="gone"){let s=ud.get(n)||0;a(n.C,n.R*(1+.55*(1-Math.exp(-s/2.5))+.8*(1-Math.exp(-s/14))),Math.min(1,.7+s)*(.85*Math.exp(-s/9)+.35*Math.exp(-s/32))*(1-q(70,100,s))*xS(n),n)}}if(!t||!t.far){let n=Se.state,r=Se.G0||1;if(n.phase==="cracking")a(Nt,ra*(E0.on?r*1.6:Math.max(Se.G,.3)),E0.on?.75*q(.55,1,E0.t/y1):.25+.5*q(1,60,Se.G/r),Se);else if(n.phase==="gone"&&e0.k>0){let s=Se.dead||0;a(Nt,Math.max(1e6*r,e0.r*.8,.13*Q.distanceTo(Nt)),Math.min(1,.6+s)*(.9*Math.exp(-s/12)+.35*Math.exp(-s/38))*(1-q(80,110,s)),Se)}}w1.sort((n,r)=>r[3]*(.1+r[2])-n[3]*(.1+n[2]));let o=Math.min(Nd,w1.length);for(let n=0;n<o;n++)b1.uHw.value[n].set(...w1[n]);b1.uHwN.value=o}import*as Rn from"three";var ef=p4,Jc=256,M1=128,MS=new Map,S1=hc;function TS(e,t){let a=e.H[0]+","+e.H[1]+","+e.base,o=MS.get(a);if(o)return o;let n=new Uint16Array(Jc*M1*4),r=Rn.DataUtils.toHalfFloat,s=6371+S1,l=e.base-.5;for(let u=0;u<M1;u++){let i=(u+.5)/M1,c=6371+l+(S1-l)*i*i;for(let f=0;f<Jc;f++){let h=(f+.5)/Jc*2-1,p=Math.sign(h)*h*h,v=c*p,g=v*v-(c*c-s*s),y=(-v+Math.sqrt(Math.max(g,0)))/t,m=0,x=0,b=0;for(let E=0;E<t;E++){let w=(E+.5)*y,k=Math.max(Math.sqrt(Math.max(c*c+2*v*w+w*w,0))-6371,-30);m+=Math.exp(-k/e.H[0])*y,x+=Math.exp(-k/e.H[1])*y,b+=Math.max(0,1-Math.abs(k-25)/15)*y}let S=(u*Jc+f)*4;n[S]=r(Math.log2(1+m)),n[S+1]=r(Math.log2(1+x)),n[S+2]=r(Math.log2(1+b))}}return o=new Rn.DataTexture(n,Jc,M1,Rn.RGBAFormat,Rn.HalfFloatType),o.minFilter=o.magFilter=Rn.LinearFilter,o.wrapS=o.wrapT=Rn.ClampToEdgeWrapping,o.needsUpdate=!0,MS.set(a,o),o}var Sx=`
uniform sampler2D tAirSun;
vec3 airToSun(vec3 p){
  float r=length(p), mu=dot(p,uSun)/r, lo=uBase-0.5;
  return exp2(texture(tAirSun,vec2(0.5+0.5*sign(mu)*sqrt(abs(mu)),sqrt(clamp((r-R-lo)/(${S1}.0-lo),0.0,1.0)))).rgb)-1.0;
}`;function X9(e){let t=document.createElement("canvas");t.width=t.height=256;let a=t.getContext("webgl2",{antialias:!1,depth:!1});if(!a)return null;let o=f=>{let h=a.createProgram();for(let[p,v]of[[a.VERTEX_SHADER,`#version 300 es
in vec2 a; void main(){ gl_Position=vec4(a,0.0,1.0); }`],[a.FRAGMENT_SHADER,`#version 300 es
precision highp float;
precision highp sampler2D;
uniform float s;
const vec3 uSun=vec3(0.6,0.0,0.8);
const float uBase=-1.5;
const float R=${6371}.0;
const vec2 uHs=vec2(8.0,1.2);
out vec4 o;
${Sx}
void main(){
  vec3 a=vec3(0.0);
  for(int i=0;i<8;i++){
    vec3 p=vec3(gl_FragCoord.xy*0.2+s,R+1.0+float(i)*8.0+s), l;
    ${f} a+=exp(-l*0.01);
  }
  o=vec4(fract(a),1.0);
}`]]){let g=a.createShader(p);a.shaderSource(g,v),a.compileShader(g),a.attachShader(h,g)}return a.linkProgram(h),a.getProgramParameter(h,a.LINK_STATUS)?h:(Fs.why=a.getShaderInfoLog(a.getAttachedShaders(h)[1]),null)},n=[o("l=airToSun(p);"),o(`
float b=dot(p,uSun), ld=(-b+sqrt(b*b-dot(p,p)+${6371+S1}.0*${6371+S1}.0))/float(${e});
l=vec3(0.0);
for(int j=0;j<${e};j++){
  vec3 q=p+uSun*(float(j)+0.5)*ld;
  float h=max(length(q)-R,-30.0);
  l+=vec3(exp(-h/uHs.x),exp(-h/uHs.y),max(0.0,1.0-abs(h-25.0)/15.0))*ld;
}`)];if(!n[0]||!n[1])return null;a.bindBuffer(a.ARRAY_BUFFER,a.createBuffer()),a.bufferData(a.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),a.STATIC_DRAW),a.enableVertexAttribArray(0),a.vertexAttribPointer(0,2,a.FLOAT,!1,0,0),a.bindTexture(a.TEXTURE_2D,a.createTexture()),a.texStorage2D(a.TEXTURE_2D,1,a.RGBA16F,Jc,M1),a.texParameteri(a.TEXTURE_2D,a.TEXTURE_MIN_FILTER,a.LINEAR),a.texParameteri(a.TEXTURE_2D,a.TEXTURE_WRAP_S,a.CLAMP_TO_EDGE),a.texParameteri(a.TEXTURE_2D,a.TEXTURE_WRAP_T,a.CLAMP_TO_EDGE);let r=new Uint8Array(4),s=(f,h,p)=>{a.useProgram(f),a.viewport(0,0,h,h);let v=performance.now();for(let g=0;g<p;g++)a.uniform1f(a.getUniformLocation(f,"s"),g*.37),a.drawArrays(a.TRIANGLES,0,3);return a.readPixels(0,0,1,1,a.RGBA,a.UNSIGNED_BYTE,r),performance.now()-v};n.forEach(f=>s(f,16,1));let l=32,u=1;for(;s(n[1],l,u)<6&&u<64;)l<256?l*=2:u*=2;let i=[1e9,1e9];for(let f=0;f<3;f++)n.forEach((h,p)=>{i[p]=Math.min(i[p],s(h,l,u))});let c=a.getExtension("WEBGL_lose_context");return c&&c.loseContext(),i}var Fs={way:"sum",table:null,sum:null};function RS(e){let t=ci("air");if(ef||t==="sum")return!1;if(t==="table")return Fs.way="table",!0;try{let a=X9(e);a&&([Fs.table,Fs.sum]=a,Fs.way=a[0]<a[1]*.95?"table":"sum")}catch(a){Fs.why=String(a)}return Fs.way==="table"}var kS=`
precision highp float;
uniform sampler2D tColor, tDepth;
uniform vec3 uSun, uCamX, uCamY, uCamZ;
uniform float uLogFar, uWs;
varying vec2 vUv;
void main(){
  vec4 src=texture(tColor,vUv);
  float em=max(src.a-1.0,0.0);
  if(em>0.0){
    float dz=texture(tDepth,vUv).r;
    vec3 rd=normalize(uCamZ+(vUv.x*2.0-1.0)*uCamX+(vUv.y*2.0-1.0)*uCamY);
    if(dz>=0.99999 || (pow(uLogFar+1.0,dz)-1.0)/dot(rd,normalize(uCamZ))/uWs>4e5) em*=smoothstep(0.12,0.3,acos(clamp(dot(rd,uSun),-1.0,1.0)));
  }
  gl_FragColor=vec4(src.rgb,1.0+em); }`,E1=new d,Cs={x0:0,y0:0,x1:1,y1:1},SS=(e,t,a,o)=>{let n=e*e+t*t-a*a,r=Math.sqrt(n),s=e*e+t*t,l=c=>{let f=(e*r+c*t*a)/s*r,h=(t*r-c*e*a)/s*r;return f/(h*o)},u=l(1),i=l(-1);return[Math.min(u,i),Math.max(u,i)]};function AS(e,t,a,o,n,r){let s=n;E1.copy(e).negate();let l=t.length(),u=a.length(),i=E1.dot(t)/l,c=E1.dot(a)/u,f=E1.dot(o),h=E1.length();if(h<s+600)return!0;if(s/Math.sqrt(h*h-s*s)/u*r<.3||f+s<0)return null;if(f-s<h*.02)return!0;let[p,v]=SS(i,f,s,l),[g,y]=SS(c,f,s,u);return v<-1||p>1||y<-1||g>1?null:(Cs.x0=Math.max(0,p*.5+.5-.004),Cs.x1=Math.min(1,v*.5+.5+.004),Cs.y0=Math.max(0,g*.5+.5-.004),Cs.y1=Math.min(1,y*.5+.5+.004),(Cs.x1-Cs.x0)*(Cs.y1-Cs.y0)>.7?!0:Cs)}var af={};j0(af,{Mach:()=>So,SOUND:()=>LS,bends:()=>Ds,group:()=>au,holder:()=>nr,holder2:()=>tf,mask:()=>Fx,place:()=>Cx,shade:()=>_i,update:()=>Hx});import*as Xt from"three";var LS=.34,So={m:0,mist:0,cone:0,burst:9,on:!1},_S={value:0},PS={value:new d(0,1,0)},OS=new Xt.CylinderGeometry(1,1,1,96,24,!0);OS.rotateX(Math.PI/2);var VS=`
uniform float uZ0, uLen, uR0, uR1, uFl, uT;
varying float vX;
varying float vA;
varying vec3 vN, vP;
void main(){
  float x=position.z+0.5, a=atan(position.y,position.x);
  float r=mix(uR0,uR1,pow(x,uFl));
  r*=1.0+0.035*x*sin(a*5.0+uT*9.0)*sin(a*3.0-uT*6.0);
  vec2 d=vec2(cos(a),sin(a));
  vec3 p=vec3(d*r,uZ0+uLen*x);
  float slope=(uR1-uR0)*uFl*pow(max(x,0.02),uFl-1.0)/uLen;
  vN=normalMatrix*normalize(vec3(d,-slope));
  vX=x;
  vA=a;
  vec4 mv=modelViewMatrix*vec4(p,1.0);
  vP=mv.xyz;
  gl_Position=projectionMatrix*mv;`,NS=()=>({uZ0:{value:0},uLen:{value:1},uR0:{value:0},uR1:{value:1},uFl:{value:1},uT:_S,tN:{value:zt()},uK:{value:0}}),Y9={transparent:!0,depthWrite:!1,side:Xt.DoubleSide,blending:Xt.CustomBlending,blendEquation:Xt.AddEquation,blendSrc:Xt.OneFactor,blendDst:Xt.OneMinusSrcAlphaFactor,blendSrcAlpha:Xt.ZeroFactor,blendDstAlpha:Xt.OneFactor},Id=()=>new Xt.ShaderMaterial({...Y9,uniforms:{...NS(),uGo:{value:0},uSun:PS,uLight:{value:1}},vertexShader:ve+VS+le+"}",fragmentShader:xe+"uniform sampler2D tN; uniform float uK, uGo, uT, uLight; uniform vec3 uSun; varying float vX, vA; varying vec3 vN, vP; void main(){ "+de+`
 vec2 c=vec2(cos(vA),sin(vA));
 float x=vX;
 vec2 q=c*(0.55+0.45*x);
 float n=texture2D(tN,q*0.62+vec2(uT*0.9,-uT*0.7)).r, m=texture2D(tN,q*1.7*vec2(1.0,1.0)+vec2(-uT*1.6,uT*1.3)+x*0.4).g, s=texture2D(tN,vec2(vA*1.9098593,x*0.35-uT*2.4)).b; /* streaks blown back along it */
  float d=0.40*n+0.32*m+0.42*s, edge=smoothstep(0.0,0.10,x)*(1.0-smoothstep(0.50+0.45*d-uGo*0.5,0.72+0.40*d-uGo*0.4,x));
  float f=abs(dot(normalize(vN),normalize(vP)));
  float body=mix(1.15,0.55,f);
  float a=clamp(edge*body*smoothstep(0.18+uGo*0.55,0.70+uGo*0.35,d+0.22*(1.0-x))*uK,0.0,0.96);
  if(a<0.004) discard;
  float l=0.62+0.38*dot(normalize(vN)*(gl_FrontFacing ? 1.0 : -1.0),uSun);
  vec3 col=mix(vec3(0.62,0.70,0.80),vec3(1.0,1.0,1.0),clamp(l*0.8+0.25*d,0.0,1.0))*uLight;
  gl_FragColor=vec4(col*a,a);
  }`}),zx=()=>new Xt.ShaderMaterial({transparent:!0,depthTest:!1,depthWrite:!1,side:Xt.DoubleSide,blending:Xt.CustomBlending,blendEquation:Xt.AddEquation,blendSrc:Xt.OneFactor,blendDst:Xt.OneFactor,uniforms:{...NS(),uAsp:{value:1},uGo:{value:0}},vertexShader:VS+"}",fragmentShader:`
uniform sampler2D tN;
uniform float uK, uAsp, uT, uGo;
varying float vX, vA;
varying vec3 vN, vP;
void main(){
  vec3 n=normalize(vN);
  float f=1.0-abs(dot(n,normalize(vP)));
  vec2 c=vec2(cos(vA),sin(vA));
  vec2 w=texture2D(tN,c*0.5+vec2(0.0,vX*0.7-uT*1.8)).rg-0.5;
  float front=smoothstep(0.0,0.06,vX)*(1.0-smoothstep(0.74,1.0,vX)), wave=0.52+0.48*sin(vX*22.0-uT*26.0+w.x*4.0);
  vec2 o=(n.xy*(0.45+0.9*f*f)*wave*1.25*smoothstep(0.10,0.75,vX)+w*0.9*smoothstep(0.0,0.4,vX))*front*uK*0.034;
  gl_FragColor=vec4(o/vec2(uAsp,1.0),0.0,0.0);
}`}),au=new Xt.Group,Ds=new Xt.Scene,nr=new Xt.Group;Ds.add(nr);Ds.matrixWorldAutoUpdate=!0;var ou=(e,t)=>{let a=new Xt.Mesh(OS,e);return a.frustumCulled=!1,a.visible=!1,a.renderOrder=8,t.add(a),a},HS=ou(Id(),au),CS=ou(Id(),au),FS=ou(Id(),au),DS=ou(Id(),au),Tx=ou(zx(),nr),Rx=ou(zx(),nr),kx=ou(zx(),nr),tu=(e,t,a,o,n,r,s,l=0)=>{if(e.visible=s>.01,!e.visible)return;let u=e.material.uniforms;u.uZ0.value=t,u.uLen.value=a,u.uR0.value=o,u.uR1.value=n,u.uFl.value=r,u.uK.value=s,u.uGo.value=l},Ax=!1,qd=1;function Hx(e,t,a,o,n,r){let s=So.m=t.speed/LS,l=!1;_S.value=F.t%100;let u=Ax?s>.93:s>=1;u!==Ax&&(Ax=u,a>.02&&!t.landed&&(l=!0,So.burst=0)),So.burst+=e,qd+=(.8+.35*Math.sin(F.t*2.7)*Math.sin(F.t*4.3+1)-qd)*Math.min(1,e*6);let i=q(.8,.99,s)*(1-q(1.12,1.75,s));So.mist+=(i*a-So.mist)*(1-Math.exp(-e*7)),So.cone+=(q(.97,1.08,s)*(1-.72*q(2,6,s))*a-So.cone)*(1-Math.exp(-e*5));let c=So.burst,f=c<1.6?a:0,h=L(c/1.1,0,1),p=Math.asin(L(1/Math.max(s,1.12),.16,.9)),v=Math.tan(p);for(let b of[HS,CS,FS,DS])b.material.uniforms.uLight.value=.1+.95*o;let g=r?.35:1;tu(HS,-.014,.03,.012,.066,.55,So.mist*qd*1.5*g),tu(CS,-.038,.014,.003,.02,.6,So.mist*(1.5-qd)*1.1*g),tu(FS,-.02+.02*h,.03+.02*h,.02+.06*h,.07+.12*Math.pow(h,.6),.6,f*1.5*Math.min(1,c*14)*Math.pow(1-h,1.2)*g,.75*h),tu(DS,-.052,Math.min(.16,.088/v),.001,Math.min(.16*v,.088),1,So.cone*(.42-.24*q(1.6,4,s))*g,.25);let y=r?0:So.cone*.75,m=Math.min(.16,.088/v),x=Math.min(.1,.055/v);tu(Tx,-.052,m,.001,m*v,1,y*1.7),tu(Rx,-.012,x,.01,.01+x*v,1,y),tu(kx,-.03-.02*h,.1+.3*h,.02+.3*Math.pow(h,.7),.06+.75*Math.pow(h,.7),.8,f*(r?.8:2.6)*Math.min(1,c*10)*(1-q(.35,1,h))),So.on=Tx.visible||Rx.visible||kx.visible;for(let b of[Tx,Rx,kx])b.material.uniforms.uAsp.value=n;return l}function Cx(e,t){nr.position.setFromMatrixPosition(e.matrixWorld),nr.quaternion.setFromRotationMatrix(e.matrixWorld),nr.updateMatrixWorld(!0),tf.position.copy(nr.position),tf.quaternion.copy(nr.quaternion),tf.updateMatrixWorld(!0),PS.value.copy(at).transformDirection(t.matrixWorldInverse)}function Z9(e,t){let a=e.attributes.position,o=e.index,n=o?o.count:a.count,r=new Map,s=[],l=[],u=new Set,i=new d,c=h=>{i.fromBufferAttribute(a,h);let p=Math.round(i.x/t)+","+Math.round(i.y/t)+","+Math.round(i.z/t),v=r.get(p);return v===void 0&&(r.set(p,v=s.length/3),s.push(i.x,i.y,i.z)),v};for(let h=0;h<n;h+=3){let p=c(o?o.getX(h):h),v=c(o?o.getX(h+1):h+1),g=c(o?o.getX(h+2):h+2);if(p===v||v===g||p===g)continue;let y=[p,v,g].sort((m,x)=>m-x).join();u.has(y)||(u.add(y),l.push(p,v,g))}let f=new Xt.BufferGeometry;return f.setAttribute("position",new Xt.Float32BufferAttribute(s,3)),f.setIndex(l),f}function Fx(e){let t=e.clone(!0),a=new Xt.MeshBasicMaterial({color:255,depthTest:!1,depthWrite:!1,side:Xt.DoubleSide,transparent:!0,toneMapped:!1});t.traverse(s=>{if(s.isMesh){if(!s.isSkinnedMesh){s.geometry.computeBoundingBox();let l=s.geometry.boundingBox.getSize(new d);s.geometry=Z9(s.geometry,Math.max(l.x,l.y,l.z)/170)}s.material=a,s.renderOrder=9,s.frustumCulled=!1}});let o=new Xt.Group;o.add(t),o.scale.set(1.05,1.18,1.03),nr.add(o);let n=t.clone(!0),r=new Xt.MeshBasicMaterial({color:0,depthTest:!1,depthWrite:!1,side:Xt.DoubleSide,toneMapped:!1});n.traverse(s=>{s.isMesh&&(s.material=r)}),tf.add(n)}var _i=new Xt.Scene,tf=new Xt.Group;_i.add(tf);var Gd=9,$a={tNoise:{value:ta.tNoise.value},tDepth:{value:null},uLogFar:{value:1},uScale:{value:1},uO:{value:new d},uX:{value:new d},uY:{value:new d},uZ:{value:new d},uSun:{value:new d},uLit:{value:new d(1,1,1)},uFl:{value:Je()},uBl:{value:Array.from({length:Gd},()=>Je())},uN:{value:0},uAge:{value:0},uK:{value:0},uCold:{value:0}},qS=`
precision highp float;
precision highp sampler3D;
uniform sampler3D tNoise;
uniform sampler2D tDepth;
uniform vec3 uO, uX, uY, uZ, uSun, uLit;
uniform vec4 uFl, uBl[${Gd}];
uniform int uN;
uniform float uLogFar, uScale, uAge, uK, uCold;
varying vec2 vUv;
float nz(vec3 p){
  return texture(tNoise,p).r;
}
void main(){
  gl_FragColor=vec4(0.0,0.0,0.0,1.0);
  vec3 rz=uZ+(vUv.x*2.0-1.0)*uX+(vUv.y*2.0-1.0)*uY;
  float zl=1.0/length(rz);
  vec3 rd=rz*zl;
  float RM=min(1.30+0.24*pow(uAge,0.60),2.7), b=dot(uO,rd), h=b*b-dot(uO,uO)+RM*RM;
  if(h<0.0) return;
  h=sqrt(h);
  float t0=max(-b-h,0.0), t1=-b+h;
  float dz=texture2D(tDepth,vUv).r;
  if(dz<0.99999) t1=min(t1,(pow(uLogFar+1.0,dz)-1.0)/zl/uScale);
  if(t1<=t0) return;
  const int NS=${$?26:42};
  float dt=(t1-t0)/float(NS), t=t0+dt*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715)))), T=1.0, heat=exp(-uAge/20.0)*(1.0-min(0.8*uCold,1.0));
  vec3 c=vec3(0.0), hot=mix(vec3(0.95,0.20,0.04),vec3(1.0,0.55,0.20),heat);
  for(int i=0;i<NS;i++){
    vec3 p=uO+rd*t;
    float r=length(p);
    if(r>0.40 && r<RM){
      vec3 q=p/(1.0+uAge*0.018);
      float n1=nz(q*0.23+0.11), n2=nz(q*0.71+n1*0.25), n3=nz(q*1.9+n2*0.3+uAge*0.002);
      float d=max(0.0,n1*0.55+n2*0.32+n3*0.22-0.53)*(1.0-smoothstep(RM*0.50,RM,r))*smoothstep(0.40,0.62,r);
      if(d>0.002){
        d*=5.2;
        float sh=1.0, rr=r*r;
        for(int k=0;k<${Gd};k++){
          if(k<uN){
            vec4 B=uBl[k];
            float u=dot(B.xyz,p)/rr;
            if(u>0.05 && u<0.97) sh*=smoothstep(0.55,1.05,length(B.xyz-p*u)/B.w);
          }
        }
        vec3 L=hot*(0.16+1.9*heat)*(uCold>1.5 ? 0.0 : 1.0)*sh*0.62/(rr+0.12);
        float mu=dot(rd,p/r);
        L*=0.65+0.75*mu*mu;
        L+=uLit*vec3(0.62,0.56,0.50)*0.26*(0.5+0.8*pow(max(dot(rd,uSun),0.0),4.0))*smoothstep(-0.9,0.5,dot(p,uSun));
        vec3 fd=p-uFl.xyz;
        L+=vec3(0.55,0.70,1.0)*uFl.w*0.10/(dot(fd,fd)+0.035);
        float a=1.0-exp(-d*dt*uK*(1.3+0.9*heat)*smoothstep(0.02,0.90,t)); c+=T*a*L; T*=1.0-a; } } t+=dt; }
  gl_FragColor=vec4(c,T); }`;function IS(e,t){let a=t.wreck;if(!a||t.iced||t.state.phase!=="gone"||t.star||t.far)return!1;let o=a.g,n=q(.3,3.5,o)*(1-q(60,110,o));if(n<.01||t.eye.length()/6371>40)return!1;let s=e.matrixWorld.elements,l=Math.tan(e.fov*Math.PI/360);if($a.uX.value.set(s[0],s[1],s[2]).multiplyScalar(l*e.aspect),$a.uY.value.set(s[4],s[5],s[6]).multiplyScalar(l),$a.uZ.value.set(-s[8],-s[9],-s[10]),!t.first)for(let c of[$a.uX,$a.uY,$a.uZ])c.value.applyQuaternion(t.Qi);$a.uO.value.copy(t.eye).divideScalar(6371),$a.uSun.value.copy(t.sun),$a.uScale.value=6371*t.s,$a.uLogFar.value=e.far,$a.uAge.value=o,$a.uK.value=n,$a.uCold.value=a.solid?2:a.cold?1:0,$a.uFl.value.copy(a.flash);let u=a.chunks||[],i=[...u].sort((c,f)=>f.rad-c.rad).slice(0,Gd);return i.forEach((c,f)=>$a.uBl.value[f].set(c.off.x/6371,c.off.y/6371,c.off.z/6371,Math.max(.02,c.rad*.62/6371))),$a.uN.value=i.length,!0}var Ls={};j0(Ls,{FS:()=>Nx,NAMES:()=>Vx,SIZE:()=>Ox,U:()=>U0,depthOf:()=>Pi,events:()=>qr,light:()=>Gx,line:()=>Ix,now:()=>ot,place:()=>Wd,room:()=>rf,seaOf:()=>Ir,update:()=>qx});var Ox=[1,.93,.815,.62,.27],Vx=["cloud tops","deep cloud decks","dark hydrogen","liquid metal","bare core"],e7=.2,t7=$?26:38,GS={jupiter:[[.95,.86,.72],[.6,.38,.22],[.62,.7,.78]],saturn:[[.98,.9,.68],[.7,.52,.28],[.66,.72,.74]],uranus:[[.72,.95,.98],[.34,.66,.7],[.55,.72,.85]],neptune:[[.55,.74,1],[.2,.34,.78],[.45,.6,.9]],exog:[[.92,.86,.8],[.55,.42,.36],[.62,.68,.76]]},ot={k:0,deep:0,day:0,glow:0,sea:0,w:null,flash:0,sc:1,as:null},qr={creak(){},thunder(){},metal(){}},U0={tNoise:ta.tNoise,uX:{value:new d},uY:{value:new d},uZ:{value:new d},uO:{value:new d},uS:{value:new d},uDeep:{value:0},uSea:{value:1e4},uSc:{value:1},uT:{value:0},uK:{value:0},uP0:{value:new d},uP1:{value:new d},uP2:{value:new d},uHot:{value:new d},uIce:{value:0},uFl:{value:Je()},uSun:{value:1}},Nx=`
precision highp float;
precision highp sampler3D;
uniform sampler3D tNoise;
uniform vec3 uX, uY, uZ, uO, uS, uP0, uP1, uP2, uHot;
uniform float uDeep, uSea, uSc, uT, uK, uIce, uSun;
uniform vec4 uFl;
varying vec2 vUv;
float n3(vec3 p){ return clamp((texture(tNoise,p).r-0.5)*1.75+0.5,0.0,1.0); }
float bump(float x, float a, float b, float s){ return smoothstep(a-s,a+s,x)*(1.0-smoothstep(b-s,b+s,x)); }
// how cloudy it is at a depth: three decks with clear air between them, then endless murk
float deck(float d){
  return max(max(bump(d,-6.0,34.0,8.0),0.95*bump(d,66.0,118.0,14.0)),max(1.05*bump(d,185.0,330.0,34.0),0.62*smoothstep(420.0,900.0,d)*(1.0-0.85*smoothstep(0.72,0.94,d/uSea))));
}
float dens(vec3 p, float d, bool fine){
  float w=deck(d);
  if(w<0.02) return 0.0;
  vec3 q=(p+uO)*vec3(1.0,1.0,1.35);
  float a=n3(q*0.041+vec3(uT*0.0011,0.0,0.0)), b=n3(q*0.107+a*0.22), f=a*0.60+b*0.40;
  if(f<0.33-0.05*w) return 0.0;
  float c=n3(q*0.29+b*0.16-vec3(0.0,0.0,uT*0.006));
  f+=(c-0.5)*0.30;
  if(fine){
    float e=n3(q*0.83+c*0.2);
    f+=(0.5-abs(e-0.5)*2.0)*0.13+(n3(q*2.35+e*0.25)-0.5)*0.075;
  }
  return smoothstep(0.505-0.06*w,0.690-0.05*w,f)*w;
}
float sunAtD(float d){ return (0.80*exp(-max(d,0.0)/70.0)+0.20*exp(-max(d,0.0)/170.0))*uSun; }
vec3 palette(float d){
  vec3 c=mix(uP0,uP1,smoothstep(24.0,62.0,d));
  c=mix(c,uP2,smoothstep(120.0,190.0,d));
  return mix(c,vec3(0.34,0.25,0.21),smoothstep(420.0,1500.0,d)*(1.0-uIce*0.6));
}
// the heat of the deep, 0 to 1
float heat(float d){ float x=clamp(log2(max(d,1.0)/500.0)/log2(uSea/500.0),0.0,1.0); return x*x; }
void main(){
  vec3 rd=normalize(uZ+(vUv.x*2.0-1.0)*uX+(vUv.y*2.0-1.0)*uY);
  float jit=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715))));
  vec3 C=vec3(0.0);
  float T=1.0;
  float in_=0.0, hs=(uSea-uDeep)/uSc, tSea=rd.z<-0.002 ? hs/-rd.z : 1e9, tEnd=min(15.0,tSea), t=0.12, h0=heat(uDeep), mu=dot(rd,uS);
  for(int i=0;i<${t7};i++){
    float dt=(0.075+t*${$?"0.150":"0.100"})*mix(1.35,0.62,in_);
    float s=t+dt*(0.2+0.6*jit);
    if(s>tEnd || T<0.02) break;
    vec3 p=rd*s;
    float d=uDeep-p.z*uSc;
    if(d<-14.0 && rd.z>0.0) break;
    t+=dt;
    float c=dens(p,d,s<7.0); in_=max(step(0.01,c),in_*0.6); float Ls=sunAtD(d), hh=heat(d), under=0.0, over=0.0; vec3 pc=palette(d);
    if(c>0.01){
      vec3 sd=normalize(uS+vec3(0.0,0.0,0.45));
      over=dens(p+sd*0.45,d-sd.z*0.45*uSc,false)*0.55+dens(p+sd*1.5,d-sd.z*1.5*uSc,false);
      if(hh>0.01) under=dens(p-vec3(0.0,0.0,0.6),d+0.6*uSc,false)+0.6*dens(p-vec3(0.0,0.0,1.7),d+1.7*uSc,false);
    }
    vec3 lit=pc*(vec3(1.0,0.94,0.86)*Ls*(0.10+1.75*exp(-over*2.3)*(0.75+0.5*pow(max(mu,0.0),4.0)))+vec3(0.16,0.20,0.27)*Ls*0.7+vec3(0.006,0.008,0.012)*(1.0-hh));
    lit+=uHot*hh*(0.035+1.15*exp(-under*2.6))*mix(pc,vec3(1.0),0.5);
    if(uFl.w>0.003){ vec3 q=p-uFl.xyz; float l2=dot(q,q); lit+=vec3(0.72,0.80,1.0)*uFl.w*(2.6/(0.30+l2)+0.07); }
    float murk=0.022+0.050*smoothstep(300.0,900.0,d)*(1.0-0.55*smoothstep(0.80,1.0,d/uSea)), od=(c*2.9+murk)*dt, a=1.0-exp(-od);
    vec3 fogc=pc*Ls*(0.50+0.34*rd.z+0.55*pow(max(mu,0.0),6.0))+uHot*hh*vec3(1.0,0.72,0.6)*(0.105-0.10*rd.z)+vec3(0.72,0.80,1.0)*uFl.w*0.10;
    C+=T*a*mix(fogc,lit,clamp(c*3.4/(c*3.4+murk),0.0,1.0));
    T*=1.0-a;
    }
  if(tSea<15.0){ // the metal: slow bright rivers on a dark mirror
    vec2 q=(rd*tSea+uO).xy;
    float ex=1.0/(1.0+tSea*0.35), w1=n3(vec3(q*0.055,uT*0.0028)), w2=n3(vec3(q*0.150+w1*0.5,uT*0.0052+0.3)), w3=n3(vec3(q*0.47+w2*0.4,uT*0.010+0.6)), r1=1.0-abs(w1*2.0-1.0), r2=1.0-abs(w2*2.0-1.0), r3=1.0-abs(w3*2.0-1.0);
    float v=pow(r1,11.0)*1.0+pow(r2,12.0)*0.75*ex+pow(r3,10.0)*0.40*ex*ex;
    vec3 nn=normalize(vec3((w2-0.5)*0.55+(w3-0.5)*0.35*ex,(n3(vec3(q*0.150+7.0,uT*0.0052))-0.5)*0.55+(n3(vec3(q*0.47+3.0,uT*0.010))-0.5)*0.35*ex,1.0));
    vec3 rf=reflect(rd,nn);
    float fr=0.45+0.55*pow(1.0-max(-dot(rd,nn),0.0),4.0);
    vec3 cool=mix(vec3(0.34,0.28,0.25),vec3(0.20,0.32,0.38),uIce), m=cool*fr*(uHot*(0.10+0.55*pow(1.0-abs(rf.z),2.0))+vec3(0.035)+0.5*pow(max(rf.z,0.0),8.0)*uHot);
    m+=uHot*(0.020+2.9*v*v)+mix(vec3(1.0,0.75,0.42),vec3(0.75,0.95,1.0),uIce)*pow(max(v-0.55,0.0),2.0)*4.0;
    C+=T*m;
    T=0.0;
    }
  {
    float dd=uDeep-rd.z*uSc*15.0;
    vec3 far_=palette(max(dd,0.0))*sunAtD(dd)*(0.55+0.4*pow(max(mu,0.0),8.0))+uHot*vec3(1.0,0.72,0.6)*heat(clamp(dd,0.0,uSea))*(0.105-0.10*rd.z);
    if(rd.z>0.0) far_=mix(far_,uP0*uSun*0.9,smoothstep(20.0,-10.0,dd));
    C+=T*far_;
  }
  if(uIce>0.5){
    float on=smoothstep(900.0,2400.0,uDeep)*(1.0-smoothstep(uSea*0.92,uSea*0.985,uDeep));
    if(on>0.0) for(int k=0;k<3;k++){
      float r=0.7+0.8*float(k);
      vec3 q=(rd*r+uO+vec3(0.0,0.0,uT*0.55))*2.4, id=floor(q), f=fract(q)-0.5;
      float h=fract(sin(dot(id,vec3(12.9,78.2,37.7)))*43758.5);
      vec3 o=(fract(vec3(h*17.0,h*57.0,h*91.0))-0.5)*0.7;
      float g=length(f-o), tw=pow(max(sin(uT*(3.0+9.0*h)+h*40.0),0.0),10.0);
      C+=vec3(0.85,0.95,1.0)*step(0.80,h)*exp(-g*g*2600.0)*(0.15+3.5*tw)*on;
    }
  }
  // diamonds, falling
  C=max(C,vec3(0.0)); gl_FragColor=vec4(C*uK,1.0-uK); }`,Bd=new d,nf=new d,BS=new d,Dx=new d,US=new d,Lx=!1,_x=3,Px=2,Ud=!1,T1=(e,t)=>t.set(e.dot(nf),e.dot(BS),e.dot(Bd)),Ir=e=>e.star?e.R*e.G*.93:(e.R0||e.R)*e7,Pi=(e,t)=>(e.star?e.R*e.G:e.R0)-t.distanceTo(e.C),rf=(e,t)=>e.star?Math.min(Math.max(t,0)+1500,Math.max(0,Ir(e)-t)+6e3):Math.min(Math.max(t,0),Math.max(0,Ir(e)-t)*1)+4;function qx(e,t,a,o){let n=t.at,r=o&&n.gas&&!n.star&&!n.far&&n.state.phase!=="gone"&&n.awake,s=r?n.R-Q.distanceTo(n.C):-1e9;if(ot.w=n,ot.as=null,ot.k=r?q(-1.2,3,s)*(t.under?1:0):0,ot.k<=0){Lx=!1,ot.deep=ot.glow=ot.sea=0,ot.day=1,Ud=!1;return}let l=ot.deep=(n.R0||n.R)-Q.distanceTo(n.C),u=Ir(n),i=ot.sc=2+.35*rf(n,l);if(Bd.copy(Q).sub(n.C).normalize(),nf.crossVectors(n.pole,Bd),nf.lengthSq()<1e-4&&nf.set(1,0,0),nf.normalize(),BS.crossVectors(Bd,nf),Dx.copy(Q).sub(n.C),Lx){let y=Dx.clone().sub(US);if(y.length()<i*4){T1(y,of).divideScalar(i);let m=U0.uO.value.add(of);for(let x of["x","y","z"])Math.abs(m[x])>4e3&&(m[x]%=2e3)}}US.copy(Dx),Lx=!0;let c=a.matrixWorld.elements,f=Math.tan(a.fov*Math.PI/360);T1(of.set(c[0],c[1],c[2]).clone(),U0.uX.value).multiplyScalar(f*a.aspect),T1(of.set(c[4],c[5],c[6]).clone(),U0.uY.value).multiplyScalar(f),T1(of.set(-c[8],-c[9],-c[10]).clone(),U0.uZ.value);let h=n.outw(n.sun,of).clone();T1(h,U0.uS.value);let p=U0.uS.value.z,v=GS[n.name]||GS.jupiter,g=n.name==="uranus"||n.name==="neptune";U0.uP0.value.set(...v[0]),U0.uP1.value.set(...v[1]),U0.uP2.value.set(...v[2]),U0.uHot.value.set(...g?[.3,.62,.85]:[1.25,.36,.06]),U0.uIce.value=g?1:0,ot.day=(.8*Math.exp(-Math.max(0,l)/70)+.2*Math.exp(-Math.max(0,l)/170))*q(-.15,.25,p);{let y=L(Math.log2(Math.max(l,1)/500)/Math.log2(u/500),0,1);ot.glow=y*y}if(ot.sea=q(.9,1,l/u),U0.uSun.value=1.15*q(-.15,.25,p),U0.uDeep.value=l,U0.uSea.value=u,U0.uSc.value=i,U0.uT.value=F.t%6e3,U0.uK.value=ot.k,ot.flash*=Math.exp(-e*7),Px-=e,Px<0){let y=Math.max(0,1-Math.abs(l-240)/260);if(Px=.35+Math.random()*2.2/(.15+y),y>.05||l>400&&Math.random()<.35){let m=Math.random()*6.28,x=2.5+Math.random()*4;U0.uFl.value.set(Math.cos(m)*x,Math.sin(m)*x,(Math.random()-.5)*3,0),ot.flash=.7+.9*Math.random(),qr.thunder(x)}}if(U0.uFl.value.w=ot.flash*(.6+.4*Math.sin(F.t*90)),l>260&&(_x-=e,_x<0)){let y=L(Math.log2(l/260)/Math.log2(u/260),0,1);_x=1+Math.random()*(7-5*y),F.shake=Math.max(F.shake,.12+.35*y*Math.random()),qr.creak(y)}ot.sea>.5&&!Ud&&(Ud=!0,qr.metal(n)),ot.sea<.1&&(Ud=!1)}var of=new d,Wd=()=>{if(ot.as)return ot.as.place();let e=ot.deep,t=U0.uIce.value>.5,a=e/U0.uSea.value;return e<40?"In the cloud tops":e<66?"Clear air between the decks":e<125?t?"Among deep blue clouds":"Among brown clouds":e<185?"Falling into the dark":e<360?"Among storms of water cloud":e<900?"No more sunlight":a<.4?t?"In a rain of diamonds":"In crushing dark":a<.93?"A glow from below":t?"Over the hot ocean":"Over an ocean of liquid metal"},Ix=()=>{if(ot.as)return ot.as.line();let e=Math.max(0,ot.deep)*14e3/U0.uSea.value,t=1+Math.pow(e/38,2.4),a=165*Math.pow(t,.27)-273;return(t<1e3?Math.round(t)+" ×":t<1e6?Math.round(t/1e3)+" thousand ×":(t/1e6).toFixed(1)+" million ×")+" our air, "+(a>1e3?Math.round(a/100)*100:Math.round(a)).toLocaleString("en-US")+" °C"};function Gx(e,t){if(ot.k<=0)return;if(ot.as){ot.as.light(e,t);return}let a=ot.k,o=U0.uP0.value,n=U0.uHot.value;e.intensity*=1-a*(1-.8*ot.day);let r=.1+1.5*ot.day+2.6*ot.glow+3*ot.flash;t.intensity+=(r-t.intensity)*a;let s=ot.glow,l=ot.flash;t.color.setRGB(o.x*ot.day+l+.04,o.y*ot.day+l+.045,o.z*ot.day+l*1.2+.06),t.groundColor.setRGB(.3*o.x*ot.day+n.x*s+.02,.3*o.y*ot.day+n.y*s*1.1+.02,.3*o.z*ot.day+n.z*s*1.2+.025)}var nu={};j0(nu,{FS:()=>Xd,U:()=>To,events:()=>Yd,hold:()=>jx,light:()=>YS,line:()=>XS,place:()=>QS,update:()=>$x});import*as jS from"three";var a7=$?24:36,on=ot,To={tNoise:ta.tNoise,uX:{value:new d},uY:{value:new d},uZ:{value:new d},uO:{value:new d},uDeep:{value:0},uRad:{value:7e5},uSc:{value:500},uT:{value:0},uK:{value:0},uTint:{value:new d(1,1,1)}},Xd=`
precision highp float;
precision highp sampler3D;
uniform sampler3D tNoise;
uniform vec3 uX, uY, uZ, uO, uTint;
uniform float uDeep, uRad, uSc, uT, uK;
varying vec2 vUv;
float n3(vec3 p){ return clamp((texture(tNoise,p).r-0.5)*1.75+0.5,0.0,1.0); }
float ridge(float n, float k){ return pow(1.0-abs(n*2.0-1.0),k); }
float h1(vec3 p){ return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5); }
void main(){
  vec3 rd=normalize(uZ+(vUv.x*2.0-1.0)*uX+(vUv.y*2.0-1.0)*uY), C=vec3(0.0);
  float T=1.0, jit=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715)))), D=uRad-uDeep, x0=uDeep/uRad, t=0.10;
  for(int i=0;i<${a7};i++){
    float dt=0.085+t*${$?"0.155":"0.105"}, s=t+dt*(0.2+0.6*jit);
    t+=dt;
    if(T>0.02 && s<17.0){
      vec3 p=rd*s, q=p+uO;
      float x=1.0-length(vec3(p.xy*uSc,D+p.z*uSc))/uRad;
      vec3 em;
      float od;
      if(x<-0.0008){ em=vec3(1.0,0.62,0.26)*0.8; od=0.02; }
      else {
        float still=smoothstep(0.275,0.325,x), core=smoothstep(0.68,0.80,x), shear=exp(-pow((x-0.300)/0.020,2.0));
        em=vec3(0.0);
        od=0.0;
        if(still<0.99){ /* it boils: tall columns, hot going up, dark coming down, with bright threads where they rub */
          float a=n3(q*vec3(0.075,0.075,0.030)-vec3(0.0,0.0,uT*0.0045)), b=n3(q*vec3(0.19,0.19,0.085)+a*0.45-vec3(0.0,0.0,uT*0.010)), c=n3(q*vec3(0.52,0.52,0.24)+b*0.35-vec3(0.0,0.0,uT*0.022));
          float e=s<6.0 ? n3(q*vec3(1.5,1.5,0.62)+c*0.5-vec3(0.0,0.0,uT*0.04)) : 0.5, f=a*0.46+b*0.32+c*0.16+e*0.06, hot=smoothstep(0.44,0.62,f), th=ridge(b,14.0)*(0.3+1.2*c)+0.9*ridge(c,16.0)*exp(-s*0.14)+0.9*ridge(e,14.0)*(1.0-smoothstep(3.0,6.0,s)), g=smoothstep(0.0,0.27,x);
          vec3 lo=mix(vec3(0.17,0.012,0.001),vec3(0.34,0.050,0.004),g), hi=mix(vec3(1.05,0.36,0.045),vec3(1.12,0.58,0.15),g);
          em=mix(lo,hi,hot*hot)*(0.45+0.9*c)+vec3(1.15,0.80,0.36)*(0.8*pow(hot,4.0)*c*c+1.5*th*(0.12+hot));
          od=0.07+0.75*hot+0.05*g;
          em*=1.0-still;
          od*=1.0-still;
          }
        if(shear>0.02){ /* ropes of magnetism, drawn out along the way it turns */
          float a=n3(q*vec3(0.020,0.16,0.42)+vec3(uT*0.006,0.0,0.0)), b=n3(q*vec3(0.055,0.48,1.15)+a*0.6+vec3(uT*0.013,0.0,0.0));
          float r=ridge(a,8.0)*1.0+ridge(b,8.0)*0.85*exp(-s*0.32);
          em+=shear*(mix(vec3(0.62,0.13,0.03),vec3(0.50,0.12,0.42),a)*0.22+mix(vec3(1.2,0.72,0.28),vec3(0.70,0.50,1.4),b)*r*2.3);
          od+=shear*(0.10+0.55*r);
          }
        if(still>0.01 && core<0.99){ /* still, and full of light that goes nowhere */
          float a=n3(q*0.040+uT*0.0012), b=n3(q*0.125+a*0.5-uT*0.002), y=smoothstep(0.32,0.74,x), w=still*(1.0-core), v=smoothstep(0.35,0.72,a*0.6+b*0.4);
          em+=w*mix(vec3(1.1,0.48,0.13),vec3(1.05,0.42,0.42),y)*(0.05+0.80*v*v*v+1.5*ridge(b,20.0)*v); od+=w*(0.045+0.16*v); }
        if(core>0.01){ /* the fire itself */
          float a=n3(q*0.070+vec3(uT*0.003,-uT*0.002,0.0)), b=n3(q*0.135+a*0.8+vec3(0.0,uT*0.006,-uT*0.004)), c=n3(q*0.36+b*0.6-uT*0.011), r=mix(ridge(b,12.0),ridge(b,5.0)*0.5,smoothstep(3.0,9.0,s))*0.95+ridge(c,11.0)*0.75*exp(-s*0.35);
          float hub=exp(-(1.0-x)*(1.0-x)*26.0), fd=1.0/(1.0+s*s*0.016);
          em+=core*(mix(vec3(0.10,0.006,0.03),vec3(0.70,0.10,0.05),a*a*a)*0.62+mix(vec3(1.35,0.62,0.30),vec3(0.95,1.0,1.40),smoothstep(0.35,0.7,a))*r*r*(0.4+6.0*a*a*a)*fd*1.9*smoothstep(0.3,2.2,s)+vec3(1.30,0.66,0.30)*hub*hub*b*b*b*1.5);
          od+=core*(0.10+0.42*r+0.22*a+0.25*hub);
          }
          }
      float k=1.0-exp(-od*dt); C+=T*k*em; T*=1.0-k; } }
  /* past the end of the march: the light of the middle, seen through whatever lies between */
  {
    float down=-rd.z, miss=down>0.0 ? D*sqrt(max(1.0-down*down,0.0))/uRad : D/uRad, see=smoothstep(0.24,0.62,x0), up=smoothstep(-0.2,0.9,rd.z);
    vec3 far_=mix(mix(vec3(0.62,0.17,0.022),vec3(0.95,0.52,0.18),smoothstep(0.0,0.25,x0)),mix(vec3(0.40,0.16,0.055),vec3(0.17,0.035,0.085),smoothstep(0.35,0.75,x0)),smoothstep(0.26,0.34,x0));
    far_*=1.0-0.45*up*smoothstep(0.02,0.3,x0);
    far_+=see*(vec3(1.05,0.50,0.32)*exp(-miss*7.5)*0.42+vec3(1.35,1.02,0.80)*exp(-miss*miss*260.0)*(2.6-1.7*smoothstep(0.78,0.93,x0)));
    C+=T*far_;
    }
  /* sparks: light bouncing from place to place in the still part, and in the core each a little burst of fusion */
  {
    float still=smoothstep(0.31,0.38,x0), core=smoothstep(0.66,0.80,x0);
    if(still>0.0) for(int k=0;k<4;k++){
      float r=0.8+1.0*float(k);
      vec3 q=(rd*r+uO)*1.7, id=floor(q), f=fract(q)-0.5;
      float h=h1(id+float(k)*17.0), ph=uT*(0.7+1.6*h)+h*40.0, n=floor(ph), e=fract(ph);
      if(h>0.60){
        vec3 o=(vec3(h1(id+n*1.3),h1(id+n*2.1+4.0),h1(id+n*3.7+9.0))-0.5)*0.8, o2=(vec3(h1(id+n*1.3+1.3),h1(id+n*2.1+6.1),h1(id+n*3.7+12.7))-0.5)*0.8;
        vec3 m=mix(o,o2,smoothstep(0.0,1.0,e)*(1.0-core));
        float g=dot(f-m,f-m), fl=mix(sin(3.14159*e),exp(-e*7.0)*2.2,core);
        C+=still*mix(vec3(1.0,0.80,0.52),vec3(0.80,0.92,1.4),smoothstep(0.45,0.75,x0))*fl*(exp(-g*mix(2600.0,900.0,core))*2.6+exp(-g*90.0)*0.12)/(0.6+0.35*float(k));
        }
        }
        }
  C=max(C,vec3(0.0));
  C=C*sqrt(C+0.02)*1.02*uTint;
  {
    float l=dot(C,vec3(0.3,0.55,0.15));
    C=max(mix(vec3(l),C,1.0+0.45*smoothstep(0.30,0.60,x0)),vec3(0.0));
  }
  /* deeper darks, or it reads as a bright sky with haze in it */ gl_FragColor=vec4(C*uK,1.0-uK);
  }`,Qd=new d,sf=new d,$S=new d,Ux=new d,WS=new d,R1=new d,Kd=!1,Bx=2,Wx=-1,Yd={layer(){}},jd=(e,t)=>t.set(e.dot(sf),e.dot($S),e.dot(Qd)),Kx=new d,KS=new jS.Quaternion;function jx(e,t,a){let o=e.at;if(!e.under||!o.star||e.auto||Math.abs(e.stick.x)>.08||Math.abs(e.stick.y)>.08||Ir(o)-Pi(o,e.pos)<4e3)return;let n=Math.asin(L(e.f.dot(a),-1,1));if(n>-.1)return;let r=L(-1.22-n,-.3*t,0)-Math.max(0,e.speed)*Math.cos(n)/Math.max(e.pos.distanceTo(o.C),1)*t;Kx.crossVectors(e.f,a),!(n+r<-1.45||Kx.lengthSq()<1e-6)&&(e.q.premultiply(KS.setFromAxisAngle(Kx.normalize(),r)).normalize(),e.axes(),e.vd&&e.vd.applyQuaternion(KS))}function $x(e,t,a,o){let n=t.at;if(!(o&&n.star&&n.state.phase==="alive"&&t.under)){Kd=!1,Wx=-1;return}let s=n.R*n.G,l=s-Q.distanceTo(n.C),u=q(-520,60,l);if(u<=0){Kd=!1;return}on.as=n7,on.w=n,on.k=u,on.deep=l,on.day=on.sea=on.flash=0;let i=L(l/s,0,1);on.glow=1;let c=on.sc=.35*rf(n,l);if(Qd.copy(Q).sub(n.C).normalize(),sf.crossVectors(n.pole,Qd),sf.lengthSq()<1e-4&&sf.set(1,0,0),sf.normalize(),$S.crossVectors(Qd,sf),Ux.copy(Q).sub(n.C),Kd){let v=R1.copy(Ux).sub(WS);if(v.length()<c*4){let g=jd(v.clone(),R1).divideScalar(c),y=To.uO.value.add(g);for(let m of["x","y","z"])Math.abs(y[m])>4e3&&(y[m]%=2e3)}}WS.copy(Ux),Kd=!0;let f=a.matrixWorld.elements,h=Math.tan(a.fov*Math.PI/360);if(jd(R1.set(f[0],f[1],f[2]).clone(),To.uX.value).multiplyScalar(h*a.aspect),jd(R1.set(f[4],f[5],f[6]).clone(),To.uY.value).multiplyScalar(h),jd(R1.set(-f[8],-f[9],-f[10]).clone(),To.uZ.value),To.uDeep.value=l,To.uRad.value=s,To.uSc.value=c,To.uT.value=F.t%6e3,To.uK.value=u,Bx-=e,Bx<0){let v=1-q(.26,.34,i);Bx=1.2+Math.random()*(2+3*(1-v)),F.shake=Math.max(F.shake,.1+.3*v*Math.random()),qr.creak(.2+.6*v*Math.random())}let p=i<.275?0:i<.33?1:i<.72?2:3;p>Wx&&(Wx=p,Yd.layer(p))}var $d=[[0,.0058,2e-7],[.02,.09,3e-4],[.1,.62,.012],[.2,1.4,.07],[.3,2.3,.2],[.5,3.9,1.3],[.65,5.9,6.5],[.75,8,19],[.85,11,54],[.93,14.2,110],[1,15.6,150]];function o7(e){let t=1;for(;t<$d.length-1&&$d[t][0]<e;)t++;let a=$d[t-1],o=$d[t],n=L((e-a[0])/(o[0]-a[0]),0,1);return[Math.exp(Math.log(a[1])+(Math.log(o[1])-Math.log(a[1]))*n),Math.exp(Math.log(a[2])+(Math.log(o[2])-Math.log(a[2]))*n)]}var QS=()=>{let e=on.deep/To.uRad.value;return e<.004?"Going under":e<.275?"In the boiling layer":e<.33?"Where the layers rub":e<.72?"In the still layer":"In the core"},XS=()=>{let[e,t]=o7(L(on.deep/To.uRad.value,0,1));return(e<1?Math.round(e*1e3).toLocaleString("en-US")+" thousand":e.toFixed(1)+" million")+" °C, "+(t<.01?"thinner than air":t<.95?Math.round(t*100)+"% as dense as water":t.toFixed(t<10?1:0)+" × as dense as water")};function YS(e,t){let a=on.k,o=on.deep/To.uRad.value,n=q(.28,.7,o);e.intensity*=1-a,t.intensity+=(1.5+.5*n-t.intensity)*a,t.color.setRGB(.8-.25*n,.3-.08*n,.07+.25*n),t.groundColor.setRGB(1.25,.55+.35*n,.14+.62*n)}var n7={place:QS,line:XS,light:YS,FS:Xd,U:To};var Oi={};j0(Oi,{FS:()=>ag,Fall:()=>Mt,OFF:()=>lf,begin:()=>Jd,draw:()=>eg,events:()=>Gr,leave:()=>Yx,pick:()=>Zx,place:()=>tg,step:()=>Jx});import*as e6 from"three";var lf=M4,Mt={on:!1,held:!1,r:99,t:0,to:null,up:0},Gr={start(){},held(){},through(){},creak(){}},Zd=2.02,Qx=new d,rr=new d,k1=new d,sr=new d,A1=new d,ZS=new d,r7=new e6.Quaternion,Xx=2,JS=null,s7=e=>e.R*zl,t6=e=>e.at.deep==="hole";function Jd(e){lf||Mt.on||!t6(e)||(Mt.on=!0,Mt.held=!1,Mt.t=0,e.auto=null,e.landed=!1,Gr.start())}function Yx(e){!Mt.on||Mt.held||(Mt.on=!1,Mt.up=6,e&&(e.auto=null))}function Zx(e){let t=e.filter(a=>a!==JS);return Mt.fresh=!0,JS=Mt.to=t[Math.floor(Math.random()*t.length)]}function Jx(e,t,a){if(a||!t6(e))return(Mt.on||Mt.r<99)&&(Mt.on=Mt.held=!1,Mt.r=99),Mt.up=0,pa.uFall.value=0,!1;let o=e.at,n=s7(o);Qx.copy(e.pos).sub(o.C);let r=Qx.length()/n;if(rr.copy(Qx).normalize(),Mt.r=r,Mt.up>0){Mt.up-=t;let h=q(6,4.6,Mt.up);pa.uFall.value*=Math.exp(-t*2),A1.copy(rr).multiplyScalar(h*2-1).addScaledVector(k1.crossVectors(pa.uAz.value,rr).normalize(),.7).normalize(),e.turnTo(sr.copy(e.pos).addScaledVector(A1,1e5),t,1.9,!1);let p=(.3*h+.25*h*r/4)*Math.min(t,.1);return e.pos.copy(o.C).addScaledVector(rr,(r+p)*n),e.speed=p*n/Math.max(t,1e-4),e.push=3,e.throttle=.35,e.heat*=Math.exp(-t*1.5),e.bank*=Math.exp(-t*2),F.shake=Math.max(F.shake,.12*(1-h)),Mt.r=r+p,!0}if(!Mt.on)if(r<Zd&&(e.pos.copy(o.C).addScaledVector(rr,Zd*n),r=Zd),!lf&&r<Zd*1.05&&e.f.dot(rr)<-.3&&e.throttle>.1)Jd(e);else return!1;Mt.t+=t;let s=Math.min(t,.1);!Mt.held&&r<1.5&&(Mt.held=!0,Gr.held());let l=Math.min(.1*r+.25,.004+.27*Math.sqrt(Math.max(r-1,0)))*q(0,1.6,Mt.t),u=.95/Math.pow(Math.max(r,1),1.25)*q(0,2.5,Mt.t)*(.25+.75*q(1,2,r)),i=Math.max(1,r-l*s);ZS.copy(e.pos),rr.applyAxisAngle(pa.uAz.value,u*s),e.pos.copy(o.C).addScaledVector(rr,i*n),sr.copy(e.pos).sub(ZS),e.speed=t>0?sr.length()/t:e.speed,sr.normalize(),Mt.r=i;let c=q(2.9,1.75,i);if(k1.crossVectors(pa.uAz.value,rr).normalize(),A1.copy(rr).multiplyScalar(-1).addScaledVector(k1,.55).normalize(),c>0){let h=Math.PI*c*.985;A1.copy(rr).multiplyScalar(-Math.cos(h)).addScaledVector(k1,.55*(1-c)+Math.sin(h)).normalize()}e.turnTo(sr.copy(e.pos).addScaledVector(A1,1e5),t,2.4,!1);{let h=sr.copy(pa.uAz.value).addScaledVector(e.f,-pa.uAz.value.dot(e.f)).normalize(),p=Math.atan2(k1.crossVectors(e.u,h).dot(e.f),e.u.dot(h));Math.abs(e.f.dot(pa.uAz.value))<.96&&e.q.premultiply(r7.setFromAxisAngle(e.f,L(p,-1,1)*Math.min(1,t*1.2))).normalize(),e.axes()}e.push=c>.5?3:1,e.throttle=c>.5?1:.5,e.bank+=(.05*Math.sin(F.t*2.1)*c-e.bank)*Math.min(1,t*2),e.pitchVis*=Math.exp(-t*2),e.heat+=(.55*q(3.4,1.6,i)*q(1.005,1.2,i)-e.heat)*Math.min(1,t*1.5);let f=q(1.9,1.01,i);return pa.uFall.value=f*f,F.shake=Math.max(F.shake,.1*q(4,2,i)+.32*f),Xx-=t,Xx<0&&(Xx=2.4-1.7*f,Gr.creak(.25+.75*f)),Mt.pull=.5*q(1.35,1,i),i<1.0012&&(Mt.on=Mt.held=!1,pa.uFall.value=0,e.heat=0,Gr.through()),!0}function eg(e,t){if(!Mt.on||!(Mt.pull>.01)||(sr.copy(t.pos).sub(t.at.C).normalize().multiplyScalar(1e4).applyMatrix4(e.matrixWorldInverse),sr.z>-10))return;sr.applyMatrix4(e.projectionMatrix);let a=sr.x*.5+.5,o=sr.y*.5+.5,n=Math.min(a*e.aspect,(1-a)*e.aspect,o,1-o);n>.05&&QM(a,o,Math.min(n*.98,.46),Mt.pull)}var tg=()=>Mt.up>0?"Climbing away from the black hole":Mt.on?Mt.r>2.9?"Falling towards the black hole":Mt.r>1.5?"The last chance to pull out":"Past the point of no return":null,ag=`uniform sampler2D tN; uniform float uT, uOut, uAsp, uGo, uWin; uniform vec2 uMid; uniform vec3 uTint, uFrom; varying vec2 vUv;
float hs(float n){ return fract(sin(n*127.1)*43758.5453); }
void main(){
  vec2 p=(vUv-uMid)*vec2(uAsp,1.0);
  float r=length(p)+1e-4, a=atan(p.y,p.x)/6.2831853+0.5, l=log(r);
  vec3 near=mix(vec3(1.0,0.60,0.26),uTint,smoothstep(0.15,0.95,uGo)), c=vec3(0.0);
  /* rings going by, growing as they come; the further apart the closer they are */
  for(int k=0;k<2;k++){
    float x=l*1.55-uT*(1.15+0.35*float(k))+float(k)*0.37, id=floor(x), f=fract(x)-0.5, h=hs(id+float(k)*31.0), w=0.010+0.020*hs(id*3.1), br=smoothstep(0.30,0.72,texture2D(tN,vec2(a+h,h*7.0+uT*0.03)).r*0.6+texture2D(tN,vec2(a*2.0-h,h*3.0)).g*0.5);
    f+=0.05*(texture2D(tN,vec2(a*2.0+h*3.0,uT*0.05+h)).r-0.5);
    c+=mix(near,vec3(0.80,0.90,1.25),0.35+0.4*h)*step(0.35,h)*(exp(-f*f/(w*w))*1.5+exp(-abs(f)*24.0)*0.10)*br*smoothstep(0.03,0.16,r)*0.8; }
  /* threads falling to the middle */
  for(int k=0;k<3;k++){
    float N=70.0+60.0*float(k), tw=a+0.035*l*(1.0+0.4*float(k)), u=tw*N, d=floor(u), h=hs(d+float(k)*313.0), w=abs(fract(u)-0.5), f=fract(l*(0.30+0.2*h)+uT*(0.55+1.1*h)+h*9.0), ln=smoothstep(0.0,0.75,f)*smoothstep(1.0,0.96,f);
    c+=mix(near*near,vec3(0.70,0.85,1.3),h*h*h*0.8)*ln*smoothstep(0.32,0.0,w)*step(0.50,h)*(0.10+0.95*h*h*h)*smoothstep(0.015,0.20,r)*0.62;
    }
  {
    float n=texture2D(tN,vec2(a*2.0+0.03*l,l*0.25+uT*0.22)).r, m=texture2D(tN,vec2(a*5.0-0.05*l,l*0.4+uT*0.37)).g;
    c+=near*near*pow(clamp(n*0.7+m*0.5,0.0,1.0),4.0)*0.35*smoothstep(0.05,0.5,r);
  }
  /* smoke between them */
  c+=mix(near,vec3(1.0),0.5)*(0.0016/(r*r+0.0010))*0.20*(1.0-smoothstep(0.02,0.06,uWin));   /* the point ahead */
  c*=smoothstep(0.0,0.10,uGo*0.8+0.02);
  float cover=1.0;
  if(uWin>0.0){
    float e=(r-uWin)/(0.02+0.10*uWin);
    cover=smoothstep(uWin*0.93,uWin*1.02,r);
    c*=cover;
    float rim=exp(-pow((r-uWin*1.00)/(0.004+0.020*uWin),2.0))*1.7+exp(-pow((r-uWin*1.10)/(0.002+0.008*uWin),2.0))*0.9+exp(-pow((r-uWin*1.155)/(0.0015+0.004*uWin),2.0))*0.5+exp(-e*e)*0.22;
    c+=mix(near,vec3(0.92,0.96,1.15),0.55)*rim*(0.55+0.6*texture2D(tN,vec2(a*2.0+uT*0.05,uT*0.1)).r)*(1.0-uOut*uOut);
  }
  gl_FragColor=vec4(min(c,vec3(6.0)),cover); }`;var ru={};j0(ru,{FS:()=>rg,U:()=>ir,events:()=>av,light:()=>ig,now:()=>Ur,update:()=>sg});import*as o6 from"three";var ir={tNoise:ta.tNoise,tN:{value:null},uX:{value:new d},uY:{value:new d},uZ:{value:new d},uO:{value:new d},uT:{value:0},uRip:{value:new o6.Vector4(0,0,99,0)}},Ur={side:0,near:0},av={cross(){}},i7=`
float wav(vec2 p, float t){
  return 0.050*sin(p.x*2.1+t*0.21+1.3*sin(p.y*1.3-t*0.13))+0.034*sin(p.y*3.7-t*0.29+0.9*sin(p.x*2.9+t*0.17))+0.014*sin(p.x*7.9+p.y*5.3+t*0.51);
}`,rg=`
precision highp float;
precision highp sampler3D;
uniform sampler3D tNoise;
uniform sampler2D tN;
uniform vec3 uX, uY, uZ, uO;
uniform float uT;
uniform vec4 uRip;
varying vec2 vUv;
${i7}
float hgt(vec2 p){
  float h=wav(p,uT), r=length(p-uRip.xy), a=uRip.z;
  h+=0.05*uRip.w*sin((r-a*0.16)*34.0)*exp(-pow((r-a*0.16)*5.0,2.0))*exp(-a*0.22);
  return h;
}
vec4 sheet(vec2 p, float graz, float dist){
  float a=texture2D(tN,p*0.11+vec2(uT*0.0011,0.0)).r, b=texture2D(tN,p*vec2(0.62,0.17)+a*0.30-vec2(0.0,uT*0.0030)).g, c=texture2D(tN,p*vec2(2.3,0.55)+b*0.22+vec2(uT*0.005,0.0)).r, near=1.0-smoothstep(0.05,0.9,dist), f=near>0.0 ? texture2D(tN,p*vec2(9.0,2.4)+c*0.2-vec2(uT*0.012,0.0)).g : 0.5;
  float fil=pow(1.0-abs(b*2.0-1.0),4.0)*0.75+pow(1.0-abs(c*2.0-1.0),5.0)*0.55+near*pow(1.0-abs(f*2.0-1.0),5.0)*0.45, body=smoothstep(0.46,0.80,a*0.65+b*0.35), veil=smoothstep(0.38,0.70,texture2D(tN,p*0.043+0.4).r);
  vec3 col=mix(vec3(0.10,0.16,0.72),vec3(0.55,0.22,0.95),smoothstep(0.35,0.70,a));
  col=mix(col,vec3(0.25,0.85,1.0),fil*0.45);
  col+=vec3(1.0,0.22,0.30)*pow(body,3.0)*0.35;
  float r=length(p-uRip.xy), w=exp(-pow((r-uRip.z*0.16)*17.0,2.0))*uRip.w*exp(-uRip.z*0.20);
  float k=((0.04+0.96*veil*veil)*(0.36*body*body*(0.10+2.4*fil)+0.62*fil*fil)+w*(0.05+0.75*fil))*graz;
  k=k/(1.0+0.55*k);
  return vec4(col*col*1.9*k+col*0.10*k,clamp(k*0.35,0.0,0.6));
  }
void main(){
  vec3 rd=normalize(uZ+(vUv.x*2.0-1.0)*uX+(vUv.y*2.0-1.0)*uY);
  float jit=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715))));
  vec3 C=vec3(0.0);
  float T=1.0;
  float hh=hgt(uO.xy), t=-1.0;
  if(abs(rd.z)>0.002){
    t=(hh-uO.z)/rd.z;
    for(int i=0;i<7;i++){
      if(t<0.0 && i>1) break;
      float tt=max(t,0.0);
      vec2 p=uO.xy+rd.xy*min(tt,30.0);
      t=mix(t,(hgt(p)-uO.z)/rd.z,0.75);
    }
  }
  float in0=uO.z-hh; // which side we are on
  // the mist beyond: marched, only where the ray is outside
  float a0=in0>0.0 ? 0.0 : (t>0.0 ? t : 1e9), a1=in0>0.0 ? (t>0.0 ? t : 14.0) : 14.0;
  if(a0<14.0){
    float s=a0;
    for(int i=0;i<${$?9:14};i++){
      float dt=0.10+(s-a0)*0.34;
      float q=s+dt*jit;
      s+=dt;
      if(q>a1) break;
      vec3 p=uO+rd*q;
      float z=p.z-hgt(p.xy);
      float n=texture(tNoise,p*vec3(0.16,0.10,0.16)+vec3(uT*0.0022,uT*0.0009,0.0)).r, m=texture(tNoise,p*vec3(0.47,0.21,0.47)+n*0.4+vec3(uT*0.006,0.0,0.0)).r, d=smoothstep(0.52,0.76,n*0.6+m*0.4)*(0.40+1.0*exp(-max(z,0.0)*1.2));
      float a=1.0-exp(-d*dt*0.42);
      C+=T*a*mix(vec3(0.05,0.10,0.34),vec3(0.42,0.10,0.20),smoothstep(0.35,0.75,m))*0.85;
      T*=1.0-a*0.7;
    }
  }
  if(t>0.0 && t<30.0){
    vec2 p=uO.xy+rd.xy*t;
    float graz=min(0.75/(abs(rd.z)+0.13),4.2)*exp(-t*0.13)*smoothstep(0.0,0.035,t);
    float res=abs((hgt(p)-uO.z)/rd.z-t);
    graz*=exp(-res*res*30.0);
    vec4 s=sheet(p,graz,t);
    C=(in0>0.0 ? C+s.rgb*T : s.rgb+C*(1.0-s.a));
    T*=1.0-s.a;
  }
  // the wind from the sun, on this side: faint gold threads that stream out past you
  {
    vec3 S=vec3(0.0,0.0,-1.0);
    float side=smoothstep(0.02,-0.10,in0);
    if(side>0.0){
      float c=dot(rd,S), r=acos(clamp(c,-1.0,1.0)), an=atan(rd.y,rd.x);
      float f=texture2D(tN,vec2(an*0.95,log(tan(r*0.5)+1e-3)*0.10-uT*0.020)).r*texture2D(tN,vec2(an*2.86,log(tan(r*0.5)+1e-3)*0.16-uT*0.034)).g;
      C+=vec3(1.0,0.72,0.38)*side*T*(pow(max(f-0.16,0.0)*1.7,2.0)*0.14*smoothstep(0.05,0.6,r)*smoothstep(3.1,2.5,r)+0.05*exp(-r*2.5));
    }
  }
  C+=vec3(0.22,0.20,0.70)*0.045*exp(-pow(in0/0.016,2.0));   // in the wall itself
  gl_FragColor=vec4(C,T); }`,ng=new d,n6=new d,tv=new d,_s=new d,a6=new d,ev=null,og=99,l7=(e,t,a)=>.05*Math.sin(e*2.1+a*.21+1.3*Math.sin(t*1.3-a*.13))+.034*Math.sin(t*3.7-a*.29+.9*Math.sin(e*2.9+a*.17))+.014*Math.sin(e*7.9+t*5.3+a*.51),z1=(e,t)=>t.set(e.dot(ng),e.dot(n6),e.dot(tv));function sg(e,t,a,o,n){if(t!==Zn){ev=null,Ur.near=0;return}tv.copy(Zn.C).normalize(),ng.set(0,0,1).cross(tv).normalize(),n6.crossVectors(tv,ng);let r=ir.uT.value=F.t%6e3;og+=e,ir.uRip.value.z=og,ir.tN.value=zt(),z1(a6.copy(Q).sub(Zn.C).divideScalar(Zn.R),ir.uO.value);let s=o.matrixWorld.elements,l=Math.tan(o.fov*Math.PI/360);z1(_s.set(s[0],s[1],s[2]),ir.uX.value).multiplyScalar(l*o.aspect),z1(_s.set(s[4],s[5],s[6]),ir.uY.value).multiplyScalar(l),z1(_s.set(-s[8],-s[9],-s[10]),ir.uZ.value),z1(a6.copy(a.pos).sub(Zn.C).divideScalar(Zn.R),_s);let u=_s.z-l7(_s.x,_s.y,r),i=u>0?1:-1;Ur.side=i,Ur.near=Math.exp(-((u/.05)**2)),n&&ev&&ev!==i&&(ir.uRip.value.set(_s.x,_s.y,0,1),og=0,av.cross(i)),ev=i,Ur.near>.05&&(F.shake=Math.max(F.shake,.22*Ur.near))}function ig(e,t){e.intensity*=.35;let a=Ur.near,o=Ur.side>0;t.intensity=.6+.9*a,t.color.setRGB(.34+.3*a,.38,.95),t.groundColor.setRGB(o?.4:.55,o?.14:.36,o?.28:.22)}import*as s6 from"three";var u7=()=>[0,1,2,3].map(()=>Je()),c7=()=>[0,1,2,3].map(()=>new d),Ko={tNoise:{value:ta.tNoise.value},uO:{value:new d},uX:{value:new d},uY:{value:new d},uZ:{value:new d},uT:{value:0},uK:{value:1},uS:{value:u7()},uSC:{value:c7()},uSN:{value:0},uIg:{value:new s6.Vector4(0,0,0,-1)},uIgK:{value:0}},f7=`
precision highp float;
precision highp sampler3D;
uniform sampler3D tNoise;
uniform vec3 uO, uX, uY, uZ;
uniform float uT, uK, uIgK;
uniform vec4 uS[4], uIg;
uniform vec3 uSC[4];
uniform int uSN;
varying vec2 vUv;
float nz(vec3 p){
  return texture(tNoise,p).r;
}
float ign(){
  return fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715))));
}
float fb(vec3 p){ return nz(p)*0.5+nz(p*2.17+0.31)*0.3+nz(p*4.9+0.77)*0.2; } float rg(float n){ n=1.0-abs(n*2.0-1.0); return n*n; }
float bump(float x){ return exp(-x*x); }
`,uf=`float solid(vec3 o,vec3 rd){ return -1.0; } vec3 surf(vec3 p,vec3 rd){ return vec3(0.0); } vec3 extra(vec3 o,vec3 rd){ return vec3(0.0); }
`,r6={pillars:uf+`
float colm(vec3 p,vec2 wob,vec2 a,float top,float r0){
  vec2 q=p.xy-a+wob;
  float r=r0*(1.0+0.75*max(0.0,top-p.z));
  return smoothstep(r,r*0.5,length(vec3(q,max(0.0,p.z-top))));
}
float dens(vec3 p){
  vec2 w=0.07*(vec2(nz(p*1.3),nz(p*1.3+0.5))-0.5)*(p.z+1.2); // the same bend for all three: looked up once
  float d=max(max(colm(p,w,vec2(-0.22,0.05),0.42,0.085),colm(p,w,vec2(0.08,-0.10),0.18,0.07)),colm(p,w,vec2(0.30,0.16),-0.08,0.06));
  d=max(d,smoothstep(-0.50,-0.78,p.z+(p.z<-0.35 ? 0.25*(nz(p*1.1)-0.5) : 0.0)));
  if(d<=0.0) return 0.0; // v99: outside the columns the fine noise has nothing to carve
  return d*smoothstep(0.30,0.62,fb(p*3.1)*0.72+nz(p*11.0)*0.28+0.42*d)*(1.0-smoothstep(0.90,1.0,length(p)));
}
void gas(vec3 p,out float d,out vec3 em){
  float a=dens(p);
  vec3 L=normalize(vec3(0.05,0.0,0.92)-p);
  float lit=a>0.0 ? clamp((a-dens(p+L*0.05))*2.2+0.06,0.0,1.0) : 0.0, n=a>0.0 ? rg(nz(p*6.0+0.2)) : 0.0, hz=fb(p*1.4+vec3(0.0,0.0,uT*0.002));
  d=a*34.0+hz*0.15; em=a*lit*(vec3(1.0,0.50,0.22)*5.0+vec3(0.25,0.9,0.8)*2.5*n)+vec3(0.55,0.08,0.10)*0.13*hz*hz*(1.0-a);
  float ev=smoothstep(0.0,0.25,dens(p-vec3(0.0,0.0,0.09)))*(1.0-a); if(ev>0.0) em+=vec3(0.2,0.7,0.9)*0.9*ev*rg(nz(p*9.0+vec3(0.0,0.0,-uT*0.02))); }
`,wreck:uf+`
void gas(vec3 p,out float d,out vec3 em){
  float r=length(p);
  vec3 n=p/max(r,1e-4);
  float w1=nz(n*0.9+0.2), w2=nz(n*2.3+0.6), x=(r-0.62-0.22*w1)/(0.05+0.08*w2), sh=bump(x);
  if(sh<1e-7 && abs(r-0.9-0.04*(w1-0.5))>0.05){ /* v99: nowhere near the shell or the shock: nothing glows */
    d=0.0;
    em=vec3(0.0);
    return;
  }
  vec3 q=p*5.0+vec3(w2,w1,w2)*0.6;
  float n1=nz(q), f1=rg(n1), f2=rg(nz(q*2.7+0.4)), th=smoothstep(0.07,0.0,abs(n1*2.0-1.0))*(0.25+f2)+smoothstep(0.05,0.0,abs(nz(q*2.3+0.7)*2.0-1.0))*0.5*f1, hue=nz(n*1.3+0.45);
  vec3 col=mix(vec3(0.15,0.55,1.1),vec3(1.1,0.2,0.22),smoothstep(0.42,0.58,hue));
  col=mix(col,vec3(0.25,1.0,0.6),0.5*smoothstep(0.55,0.7,w2));
  em=col*sh*th*4.0+vec3(0.35,0.55,1.2)*bump((r-0.9-0.04*(w1-0.5))/0.012)*(0.5+1.5*f2)*0.5; d=sh*th*0.3; }
`,disc:uf+`
void gas(vec3 p,out float d,out vec3 em){
  float r=length(p.xy), hh=0.012+0.03*r+0.085*r*r, z=p.z/hh, a=atan(p.y,p.x), sp=0.5+0.5*sin(a*2.0-log(r+0.02)*9.0+uT*0.01);
  float prof=smoothstep(0.05,0.09,r)*(1.0-smoothstep(0.80,0.97,r)), gaps=max(0.0,1.0-0.93*bump((r-0.27)/0.022)-0.9*bump((r-0.47)/0.03)-0.85*bump((r-0.68)/0.035));
  float dd=bump(z)*prof*gaps*(0.7+0.5*sp*smoothstep(0.3,0.9,r))*(0.75+0.5*nz(vec3(p.xy*5.0,a)));
  d=dd*16.0;
  float lit=bump((abs(z)-1.0)*0.9);
  em=mix(vec3(1.0,0.82,0.55),vec3(0.75,0.22,0.08),smoothstep(0.08,0.7,r))*dd*(0.25+2.2*lit)*0.10/(r*r+0.02); }
`,jets:uf+`void gas(vec3 p,out float d,out vec3 em){ float r=length(p), cl=smoothstep(0.34,0.10,r+0.22*(fb(p*2.6)-0.5)), az=abs(p.z), rho=length(p.xy);
  float j=bump(rho/(0.012+0.05*az))*smoothstep(0.05,0.12,az)*(1.0-smoothstep(0.80,0.86,az)), kn=0.35+0.65*pow(0.5+0.5*sin(az*46.0-uT*0.6+nz(p*3.0)*4.0),3.0);
  float bs=bump((az-(0.86-7.0*rho*rho))/0.035)*smoothstep(0.30,0.0,rho)*step(0.55,az), n=rg(nz(p*7.0)), hz=fb(p*1.3);
  d=cl*40.0+j*0.5+hz*0.1; em=vec3(0.55,0.75,1.3)*j*kn*9.0+vec3(1.1,0.25,0.3)*bs*(0.6+2.5*n)*5.0+vec3(0.25,1.0,0.55)*bs*n*2.0+vec3(0.4,0.07,0.09)*0.12*hz*hz+vec3(1.0,0.45,0.15)*cl*(1.0-cl)*0.9*exp(-az*6.0); }
`,shells:uf+`
void gas(vec3 p,out float d,out vec3 em){
  vec3 q=p*vec3(1.0,1.0,0.78);
  float r=length(q);
  vec3 n=q/max(r,1e-4);
  float w=nz(n*1.6+0.3), f=rg(nz(q*6.0+w));
  float s1=bump((r-0.22-0.03*w)/0.035), s2=bump((r-0.43-0.06*w)/0.05), s3=bump((r-0.70-0.10*w)/0.07), kn=pow(rg(nz(n*9.0)),3.0)*smoothstep(0.28,0.40,r)*(1.0-smoothstep(0.55,0.66,r));
  em=(vec3(0.25,0.75,1.15)*s1*(0.2+f*f)*3.0+vec3(0.15,0.95,0.65)*s2*(0.1+1.6*f*f)*2.2+vec3(1.15,0.22,0.20)*s3*(0.08+1.8*f*f*f)*1.6+vec3(1.0,0.5,0.3)*kn*2.5+vec3(0.3,0.5,1.0)*0.25*exp(-r*r*40.0))*0.22; d=s2*0.3+s3*0.5+kn*3.0; }
`,cloud:uf+`
void gas(vec3 p,out float d,out vec3 em){
  float r=length(p), n=fb(p*2.0+0.1), a=smoothstep(0.80,0.25,r+0.5*(n-0.5))*smoothstep(0.25,0.55,n+0.25)*(0.6+0.8*nz(p*6.5));
  d=a*30.0;
  em=vec3(0.10,0.16,0.34)*a*(1.0-a)*0.5*smoothstep(0.3,0.8,r); vec3 v=p-vec3(0.08,-0.05,0.02), v2=p-vec3(-0.16,0.10,-0.08); em+=vec3(1.0,0.16,0.05)*a*(0.0035/(dot(v,v)+0.002)+0.002/(dot(v2,v2)+0.002))*(0.4+1.2*nz(p*9.0)); }
`,dwarf:`
const float BR=0.12;
float solid(vec3 o,vec3 rd){
  float b=dot(o,rd), c=dot(o,o)-BR*BR, h=b*b-c;
  if(h<0.0) return -1.0;
  float t=-b-sqrt(h);
  return t>0.0 ? t : -1.0;
}
vec3 surf(vec3 p,vec3 rd){
  vec3 n=p/BR;
  float la=n.z, tw=nz(vec3(n.xy*1.2,la*3.0)+vec3(uT*0.0015,0.0,0.0)), bands=0.5+0.5*sin(la*17.0+tw*5.0+2.0*nz(n*3.0)), st=smoothstep(0.62,0.8,nz(n*4.5+vec3(uT*0.001)));
  vec3 c=mix(vec3(0.20,0.035,0.10),vec3(0.62,0.13,0.30),bands);
  c=mix(c,vec3(0.95,0.42,0.30),st*0.6);
  c*=0.35+0.65*pow(max(dot(n,-rd),0.0),0.6);
  return c*0.9+vec3(0.2,1.0,0.75)*bump((abs(la)-0.86)/0.05)*(0.4+0.8*nz(n*8.0+vec3(0.0,0.0,uT*0.02)))*0.8;
  }
vec3 extra(vec3 o,vec3 rd){ return vec3(0.0); }
void gas(vec3 p,out float d,out vec3 em){ float r=length(p); vec3 n=p/max(r,1e-4); d=0.0; em=vec3(0.2,1.0,0.7)*bump((abs(n.z)-0.86)/0.06)*exp(-max(r-BR,0.0)/0.012)*4.0*(0.3+nz(n*7.0+vec3(0.0,0.0,uT*0.02)))+vec3(0.5,0.08,0.22)*0.6*exp(-max(r-BR,0.0)/0.02); }
`,out:`float solid(vec3 o,vec3 rd){ return -1.0; } vec3 surf(vec3 p,vec3 rd){ return vec3(0.0); }
vec3 extra(vec3 o,vec3 rd){
  vec3 c=vec3(0.0);
  float z0=-0.45;
  if(abs(rd.z)>1e-4){
    float t=(z0-o.z)/rd.z;
    if(t>0.0){
      vec2 g=(o+rd*t).xy;
      float r=length(g), a=atan(g.y,g.x), arm=0.5+0.5*sin(a*2.0-log(r+0.04)*5.2), arm2=0.5+0.5*sin(a*2.0-log(r+0.04)*5.2+1.1);
      float n=nz(vec3(g*3.0,0.3)), n2=nz(vec3(g*11.0,0.7)), disc=exp(-r*3.4)*smoothstep(0.98,0.80,r), thick=min(1.0/abs(rd.z),7.0);
      vec3 young=vec3(0.55,0.70,1.0)*pow(arm,3.0)*(0.35+1.3*n2)*smoothstep(0.10,0.25,r), old=vec3(1.0,0.82,0.58)*(0.30+0.25*arm), pink=vec3(1.0,0.25,0.4)*pow(arm,6.0)*smoothstep(0.72,0.85,n2)*2.0;
      float dust=1.0-0.75*pow(arm2,4.0)*smoothstep(0.35,0.75,n)*smoothstep(0.08,0.2,r);
      c+=(old*0.6+young*1.3+pink)*disc*dust*thick*0.20+vec3(1.0,0.86,0.62)*exp(-r*r*140.0)*0.6*min(thick,3.0); } }
  vec3 ad=normalize(vec3(0.62,0.48,0.62)), ax=normalize(cross(ad,vec3(0.0,0.0,1.0))), ay=cross(ad,ax);
  vec2 q=vec2(dot(rd,ax),dot(rd,ay)*2.8);
  if(dot(rd,ad)>0.0){
    float e=dot(q,q);
    c+=vec3(0.80,0.78,0.95)*(exp(-e*900.0)*0.9+exp(-e*90.0)*0.10);
  }
  float s=nz(rd*17.0)*nz(rd*41.0+0.5); c+=vec3(0.75,0.7,0.9)*smoothstep(0.52,0.62,s)*0.5*step(0.0,rd.z+0.25); return c; }
void gas(vec3 p,out float d,out vec3 em){ d=0.0; em=vec3(0.0); }
`},h7=`
void main(){
  vec3 rd=normalize(uZ+(vUv.x*2.0-1.0)*uX+(vUv.y*2.0-1.0)*uY), c=extra(uO,rd);
  float b=dot(uO,rd), cc=dot(uO,uO)-1.0, h=b*b-cc, T=1.0, t1=0.0;
  float Ts[4], tq[4];
  for(int k=0;k<4;k++){
    Ts[k]=-1.0;
    tq[k]=dot(uS[k].xyz-uO,rd);
  }
  if(h>0.0 && !(b>0.0 && cc>0.0)){
    h=sqrt(h);
    float t0=max(-b-h,0.0), ts=solid(uO,rd);
    t1=-b+h;
    if(ts>0.0) t1=min(t1,ts);
    const int NS=${$?60:96};
    float dt=(t1-t0)/float(NS), t=t0+dt*ign();
    for(int i=0;i<NS;i++){
      vec3 p=uO+rd*t;
      float d;
      vec3 em;
      gas(p,d,em);
      if(uIg.w>=0.0){
        float fr=length(p-uIg.xyz)-uIg.w, lit=bump(fr/0.03)*2.5+smoothstep(0.0,-0.25,fr)*0.5;
        em=mix(em,(em.gbr*1.4+vec3(1.0,0.75,0.35)*d*0.06)*(0.6+lit),uIgK*smoothstep(0.02,-0.02,fr))+vec3(1.0,0.8,0.5)*d*0.05*bump(fr/0.02)*uIgK;
      }
      c+=T*em*dt; T*=exp(-d*dt); for(int k=0;k<4;k++) if(Ts[k]<0.0 && t>=tq[k]) Ts[k]=T; t+=dt; }
    if(ts>0.0){ c+=T*surf(uO+rd*ts,rd); for(int k=0;k<4;k++) if(Ts[k]<0.0) Ts[k]=0.0; T=0.0; } }
  for(int k=0;k<4;k++){
    if(k>=uSN || tq[k]<=0.0) continue;
    vec3 v=uS[k].xyz-uO;
    float a2=max(dot(v,v)-tq[k]*tq[k],0.0)/(tq[k]*tq[k]), tr=Ts[k]<0.0 ? T : Ts[k];
    c+=uSC[k]*uS[k].w*tr*(exp(-a2*3.0e5)*5.0+0.0005/(a2+0.0005));
  }
  float pk=max(c.r,max(c.g,c.b)); c*=1.0/(1.0+pk*0.5); gl_FragColor=vec4(max(c,0.0)*uK,T); }`,H1={};for(let e in r6)H1[e]=f7+r6[e]+h7;var i6={pillars:[[.05,0,.92,1,.72,.84,1],[-.32,.3,.8,.5,.8,.88,1],[.4,-.25,.86,.4,1,.9,.8]],wreck:[],disc:[[0,0,0,1.2,1,.9,.7],[.27,0,0,.05,1,.5,.2],[.47,0,0,.04,1,.55,.25],[.68,0,0,.03,1,.6,.3]],jets:[[0,0,0,1.4,1,.6,.3]],shells:[[0,0,0,.8,.7,.85,1]],cloud:[[.08,-.05,.02,.6,1,.25,.1],[-.16,.1,-.08,.4,1,.3,.12]],dwarf:[],out:[],hole:[]},l6={pillars:new d(.8,.9,1.1),wreck:new d(.5,.6,1),disc:new d(1.1,.9,.6),jets:new d(.7,.4,.4),shells:new d(.6,.9,1),cloud:new d(.12,.1,.14),dwarf:new d(.5,.12,.3),out:new d(.5,.45,.4),hole:new d(1.25,.8,.42)},u6={pillars:"Among the pillars",wreck:"Inside the wreck of a star",disc:"Over a disc where worlds are forming",jets:"By a newborn star",shells:"In a dying star's shells",cloud:"In a dark cloud",dwarf:"By a brown dwarf",out:"Above the galaxy",hole:"At the black hole in the middle of the galaxy"},ov=e=>e.deepR||e.R,c6=new d;function f6(e,t){let a=e.matrixWorld.elements,o=Math.tan(e.fov*Math.PI/360),n=i6[t.deep];Ko.uX.value.set(a[0],a[1],a[2]).multiplyScalar(o*e.aspect),Ko.uY.value.set(a[4],a[5],a[6]).multiplyScalar(o),Ko.uZ.value.set(-a[8],-a[9],-a[10]),Ko.uT.value=F.t%4e3,Ko.uO.value.copy(Q).sub(t.C).divideScalar(ov(t)),Ko.uK.value=1.1,Ko.uSN.value=n.length;for(let s=0;s<n.length;s++){let l=n[s],u=l[0],i=l[1];if(t.deep==="disc"&&s){let c=F.t*.02/Math.pow(l[0],1.5)+s*2.1;u=l[0]*Math.cos(c),i=l[0]*Math.sin(c)}Ko.uS.value[s].set(u,i,l[2],l[3]),Ko.uSC.value[s].set(l[4],l[5],l[6])}let r=C1;Ko.uIg.value.set(r.p.x,r.p.y,r.p.z,r.w===t?r.r:-1),Ko.uIgK.value=r.w===t?r.k:0}function h6(e,t){let a=i6[e.deep][0];return t.copy(e.C).addScaledVector(c6.set(a?a[0]:0,a?a[1]:0,a?a[2]:0),ov(e))}var cf=(e,t,a)=>{let o=Math.min(1,Math.max(0,(a-e)/(t-e)));return o*o*(3-2*o)},Br=e=>Math.exp(-e*e);function p6(e,t){let a=c6.copy(t).sub(e.C).divideScalar(ov(e)),o=a.length(),n=e.deep;if(o>1)return 0;if(n==="pillars"){let r=(s,l,u,i)=>{let c=Math.hypot(a.x-s,a.y-l,Math.max(0,a.z-u)),f=i*(1+.75*Math.max(0,u-a.z));return cf(f,f*.5,c)};return Math.max(r(-.22,.05,.42,.085),r(.08,-.1,.18,.07),r(.3,.16,-.08,.06),cf(-.5,-.78,a.z))*.9+.06}if(n==="wreck")return Br((o-.72)/.09)*.35+Br((o-.9)/.012)*.6;if(n==="disc"){let r=Math.hypot(a.x,a.y),s=.012+.03*r+.085*r*r;return Br(a.z/s)*cf(.05,.09,r)*(1-cf(.8,.97,r))*Math.max(0,1-.93*Br((r-.27)/.022)-.9*Br((r-.47)/.03)-.85*Br((r-.68)/.035))}if(n==="jets"){let r=Math.abs(a.z),s=Math.hypot(a.x,a.y);return Math.max(cf(.34,.1,o),Br(s/(.012+.05*r))*.5*(r<.84?1:0))}return n==="shells"?.3*Br((o-.22)/.035)+.45*Br((o-.43)/.05)+.6*Br((o-.7)/.07):n==="cloud"?cf(.8,.25,o):n==="hole"?N4(a):0}var C1={w:null,p:new d,r:0,k:0,t:0,start(e,t){return!e.deep||e.deep==="dwarf"||e.deep==="out"?!1:(this.w=e,this.p.copy(t).sub(e.C).divideScalar(ov(e)),this.r=.01,this.k=1,this.t=0,!0)},update(e){this.w&&(this.t+=e,this.r+=e*.085*(1+this.r),this.r>2.2&&(this.k=Math.max(0,this.k-e/40)),this.k<=0&&(this.w=null))}};var d6=`uniform sampler2D t; uniform vec2 px; varying vec2 vUv;
void main(){
  vec4 m=texture2D(t,vUv);
  float nw=texture2D(t,vUv+px*vec2(-1,-1)).a, ne=texture2D(t,vUv+px*vec2(1,-1)).a, sw=texture2D(t,vUv+px*vec2(-1,1)).a, se=texture2D(t,vUv+px*vec2(1,1)).a;
  float lo=min(m.a,min(min(nw,ne),min(sw,se))), hi=max(m.a,max(max(nw,ne),max(sw,se)));
  if(hi-lo<max(0.035,hi*0.10)){
    gl_FragColor=vec4(m.rgb,1.0);
    return;
  }
  vec2 d=vec2(-((nw+ne)-(sw+se)),(nw+sw)-(ne+se));
  float r=max((nw+ne+sw+se)*0.03125,0.0078);
  d=clamp(d/(min(abs(d.x),abs(d.y))+r),vec2(-8.0),vec2(8.0))*px;
  vec3 a=0.5*(texture2D(t,vUv-d/6.0).rgb+texture2D(t,vUv+d/6.0).rgb);
  vec4 b1=texture2D(t,vUv-d*0.5), b2=texture2D(t,vUv+d*0.5);
  vec3 b=a*0.5+0.25*(b1.rgb+b2.rgb);
  float l=dot(b,vec3(0.299,0.587,0.114));
  gl_FragColor=vec4(l<lo || l>hi ? a : b,1.0); }`,D1=$?8:12,L1=$?3:4,m6=$?14:22,lg=RS(L1),v6=`
precision highp float; precision highp sampler3D;
uniform sampler2D tColor, tDepth, tFire;
${bc}
uniform vec3 uEye, uSun, uCamX, uCamY, uCamZ;
uniform float uLogFar, uTime, uAtmoK, uGone, uClouds, uWs, uBase;
uniform vec3 uBR, uBM, uMc, uMs, uShell;
uniform float uOz, uFired;
uniform sampler2D tShell;
uniform vec2 uHs;
varying vec2 vUv;
${sS}
${Mc}
const float R=${6371}.0, RA=${6371+hc}.0, RC0=${6371+2.5}, RC1=${6371+9.5};
${Sx}
// the air of the world in view (worlds.js): uBR gas, uBM dust or mist, uMc its colour, uHs how high each reaches; uWs: the world's scale
// Venus: a lid of cloud (uShell: height, how solid, on). Seen from above it is a bright planet; from below, a glowing orange ceiling
${Wh}
vec3 lit_(vec3 n, vec3 c, bool up_){
  vec3 s=vec3(0.0);
  for(int i=0;i<2;i++) if(uBolt[i].w>0.004){
    float d=length(n-uBolt[i].xyz);
    s+=vec3(0.95,0.80,1.0)*uBolt[i].w*(exp(-d*d*(up_ ? 60000.0 : 1600.0))*2.4+exp(-d*d*(up_ ? 6000.0 : 160.0))*(up_ ? 0.22 : 0.6))*(0.3+c.r);
  }
  return s;
}
#ifdef LID
vec3 lid(vec3 p, bool under){
  vec3 n=normalize(p);
  float mu=dot(n,uSun);
  vec3 c=pow(texture(tShell,vec2(atan(n.y,n.x)/6.2831853+0.5+uTime*0.0006,asin(clamp(n.z,-1.0,1.0))/3.14159265+0.5)).rgb,vec3(2.2));
  if(under) return uLit*vec3(1.0,0.52,0.20)*(0.12+0.75*c.r)*smoothstep(-0.2,0.6,mu)*0.34+lit_(n,c,true)*1.6;
  return uLit*c*(max(mu,0.0)*0.9+0.1*smoothstep(-0.2,0.2,mu))*2.0+lit_(n,c,false)*(1.0-0.8*smoothstep(-0.1,0.2,mu));
}
#endif
Wx wx0(vec3 n){ if(uClouds>0.5) return wxAt(n); Wx w; w.off=vec3(0.0); w.clear=w.pile=w.lift=0.0; return w; }
vec2 rsi(vec3 o, vec3 d, float r){
  float b=dot(o,d), c=dot(o,o)-r*r, h=b*b-c;
  if(h<0.0) return vec2(1e9,-1e9);
  h=sqrt(h);
  return vec2(-b-h,-b+h);
}
float hash(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
// c0, c1: bottom and top of the cloud layer where this ray meets it (the layer is raised over a hit)
float density(vec3 p, float c, float c0, float c1){
  float h=(length(p)-c0)/(c1-c0);
  float prof=smoothstep(0.0,0.25,h)*smoothstep(1.0,0.45,h);
  float n=texture(tNoise,p*0.013+vec3(uWt*0.02,0.0,uWt*0.013)).r*0.6+texture(tNoise,p*0.071+vec3(0.0,uWt*0.05,0.0)).r*0.4;   // the billows themselves churn
  float far=smoothstep(60.0,900.0,length(uEye)-R);
  return clamp((c*1.15+prof*0.2-mix(0.42,0.27,far)-n*mix(0.62,0.5,far))*mix(3.4,1.5,far),0.0,1.0)*prof;
  }
  // softer, thinner edges from high up
void main(){
  vec4 src=texture(tColor,vUv); vec3 col=src.rgb; float em=max(src.a-1.0,0.0); float dz=texture(tDepth,vUv).r;
  vec3 rd=normalize(uCamZ+(vUv.x*2.0-1.0)*uCamX+(vUv.y*2.0-1.0)*uCamY);
  float tScene=dz>=0.99999?1e9:(pow(uLogFar+1.0,dz)-1.0)/dot(rd,normalize(uCamZ))/uWs;
  if(tScene>4e5) em*=smoothstep(0.12,0.3,acos(clamp(dot(rd,uSun),-1.0,1.0)));      // the sun has rays of its own
  if(uAtmoK<0.001){ gl_FragColor=vec4(col,1.0+em); return; }
  float eR0=length(uEye);
#ifndef LID
  /* v99: a ray that never meets the air has nothing to add up. (Over a hit the air stands higher: then all is worked out) */
  if(uWmax<=1.0 && eR0>RA+1.0 && rsi(uEye,rd,RA+1.0).y<0.0){
    if(uOz>0.5) col+=vec3(0.0010,0.0019,0.0030)*exp(-(eR0-R)/60.0)*uAtmoK*(0.6+1.4*exp(-max(dot(rd,uEye)/eR0,0.0)*5.0));
    gl_FragColor=vec4(col,1.0+em);
    return;
  }
#endif
  float jit=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715)))+fract(uTime*7.0)*0.0);
  // ---- clouds: a shell of weather between 2.5 and 9.5 km, marched where the ray crosses it
  float eR=length(uEye), tca=-dot(uEye,rd);
  float cAlpha=0.0, tCloudHit=tScene; vec3 cCol=vec3(0.0);
  vec2 g0=rsi(uEye,rd,RC1);
  vec3 hp=normalize(uEye+rd*(g0.x>0.0 && g0.x<1e8 ? g0.x : g0.y>0.0 && g0.y<1e8 ? min(g0.y,tScene) : max(tca,0.0)));
#ifdef CLOUDS
  Wx w=wx0(hp);
  if(w.lift>3.0 && eR>RC1+w.lift){
    g0=rsi(uEye,rd,RC1+w.lift);
    if(g0.x>0.0 && g0.x<1e8){
      hp=normalize(uEye+rd*g0.x);
      w=wx0(hp);
    }
  }
  // meet the raised layer where it really is
  float c0=RC0+w.lift*0.8, c1=RC1+w.lift+w.pile*w.pile*min(26.0,uWmax*0.2);                                                              // piled-up cloud towers
  vec2 o=rsi(uEye,rd,c1), in_=rsi(uEye,rd,c0);
#endif
  vec2 ff=vec2(0.0);
  if(uFired>0.5) ff=texture(tFire,vec2(atan(hp.y,hp.x)/6.2831853+0.5,asin(clamp(hp.z,-1.0,1.0))/3.14159265+0.5)).rg; /* only once something has burned here */
  float burnt=clamp(ff.r*1.3,0.0,1.0), ash=clamp(ff.g,0.0,1.0);
#ifdef CLOUDS
  vec2 gd=rsi(uEye,rd,R);
  float thin=(1.0-0.8*burnt)*(gd.x>0.0 && tScene<1e8 && tScene>gd.x+70.0 ? 0.25 : 1.0);                         // fire burns the cloud off, and none hangs over a deep hole
  float tA=max(o.x,0.0), tB=o.y; if(in_.x>0.0) tB=min(tB,in_.x); else if(in_.y>0.0 && in_.x<=0.0 && in_.y<1e8) tA=max(tA,in_.y);
  tB=min(min(tB,tScene),tA+max(320.0,(c1-c0)*5.0));
#ifndef MARCH
  {
    if(${ef?"true":"tB>tA && o.y>0.0"}) /* v85: only where some of the cloud layer lies between the eye and what is behind it */ {
      float hit;
      vec4 c=cloudAt(tScene,hit);
      cAlpha=c.a*uAtmoK;
      tCloudHit=hit;
      col=col*(1.0-cAlpha)+c.rgb*uAtmoK;
    }
  }
  // low down: from the clouds' own picture (clouds.js)
#else
  if(tB>tA && o.y>0.0){
    vec3 wv=wind(hp);
    // from high up a cloud is too thin to shade itself in the march, so its sunny and shaded sides come from the slope of the cover
    float farC=smoothstep(60.0,900.0,eR-R), soft=mix(1.3,0.75,farC), relief=1.0, here=0.0;
    bool high=farC>0.99;
    vec2 pre=cloudPre(hp,w);     // from orbit the layer is a skin: its cover is read once, and a few steps are enough
    if(farC>0.01){
      vec3 st=uSun-hp*dot(uSun,hp);
      st/=max(length(st),0.2);
      here=cloudQuick(hp,wv,w,pre);
      if(!high || here>0.1) relief=mix(1.0,clamp(1.0-(cloudQuick(normalize(hp+st*0.012),wv,w,pre)-here)*1.3-(cloudQuick(normalize(hp+st*0.035),wv,w,pre)-here)*0.6-here*0.12,0.42,1.25),farC);
    }
    float thick=(c1-c0)/7.0, ns=high ? 6.0 : float(${m6}), dt=(tB-tA)/ns; float T=1.0; float tw=0.0, ws=0.0;
    for(int i=0;i<${m6};i++){
      if(float(i)>=ns || (high && here*thin<0.1)) break;
      float t=tA+(float(i)+jit)*dt;
      vec3 p=uEye+rd*t;
      float c=(high ? here : cloudQuick(normalize(p),wv,w,pre))*thin;
      if(c<0.1) continue;
      float d=density(p,c,c0,c1); if(d<0.01) continue;
      vec3 up=normalize(p); float mu=dot(up,uSun);
      float sh=high ? 0.62 : exp(-1.6*(density(p+uSun*1.0*thick,c,c0,c1)+density(p+uSun*2.6*thick,c,c0,c1)));
      vec3 day=smoothstep(-0.1,0.12,mu)*sunAt(p,uSun); vec3 sun=mix(vec3(1.0,0.4,0.16),vec3(1.0,0.97,0.93),smoothstep(-0.02,0.3,mu));
      vec3 lit=sun*(0.2+sh*1.1)*1.5*day+vec3(0.22,0.3,0.42)*0.6*day+vec3(0.004,0.006,0.012);
      lit=mix(lit,lit*vec3(0.34,0.29,0.26),ash*0.75)+vec3(0.9,0.28,0.05)*burnt*0.25;
      lit*=relief;
      float a=1.0-exp(-d*dt*soft/thick);
      cCol+=T*a*lit;
      tw+=T*a*t;
      ws+=T*a;
      T*=1.0-a;
      if(T<0.03) break;
      }
    cAlpha=(1.0-T)*uAtmoK; if(ws>0.0) tCloudHit=tw/ws; col=col*(1.0-cAlpha)+cCol*uAtmoK; }
#endif
#endif
  float tEnd=mix(tScene,min(tCloudHit,tScene),cAlpha), inLid=0.0; vec3 lidC=vec3(0.0);
#ifdef LID
  if(uShell.z>0.5){
    vec2 q=rsi(uEye,rd,R+uShell.x);
    if(eR>R+uShell.x){
      if(q.x>0.0 && q.x<tScene){
        col=mix(col,lid(uEye+rd*q.x,false),uShell.y);
        tEnd=q.x;
      }
    } else if(q.y>0.0 && q.y<tScene){
      col=lid(uEye+rd*q.y,true);
      em=0.0;
      tEnd=q.y;
    }
    inLid=1.0-smoothstep(0.0,7.0,abs(eR-R-uShell.x));
    lidC=lid(uEye,true)*1.6;
  }
#endif
  // ---- atmosphere: single scattering (Rayleigh + Mie) along the view ray, lit through the air toward the sun
  // over a hit the air is thrown up: it is stretched by s, so its glow domes out past the limb, and rings as it settles
  float s=1.0;
#ifdef CLOUDS
  if(uWmax>1.0){
    vec2 gg=rsi(uEye,rd,R+30.0);
    vec3 pc=normalize(uEye+rd*(gg.x>0.0 && gg.x<1e8 ? gg.x : max(tca,0.0)));
    s=1.0+wxAt(pc).lift/11.0;
  }
#endif
  float Hr=uHs.x*s, Hm=uHs.y*s, thinA=pow(s,-0.72), RAx=min(R+(RA-R)*s,R+1100.0);
  vec2 a=rsi(uEye,rd,RAx); float t0=max(a.x,0.0), t1=min(a.y,tEnd);
  vec2 gr=rsi(uEye,rd,R+uBase);
  if(gr.x>0.0) t1=min(t1,gr.x);
  else if(gr.y>0.0 && gr.y<1e8) t0=max(t0,gr.y);     // the air stops at the old surface, so a deep pit is not sampled as if it were full of haze
  if(t1>t0){
    // short steps near the eye, where the air is thick, long ones far off
    float L=t1-t0, pw=mix(1.0,2.1,(1.0-smoothstep(20.0,90.0,eR-R))*smoothstep(60.0,400.0,L));
    vec3 sR=vec3(0.0), sM=vec3(0.0), sS=vec3(0.0);
    float oR=0.0, oM=0.0, oO=0.0;
    const vec3 OZ=vec3(0.65e-3,1.88e-3,0.085e-3)*1.35;
    /* v85: a short way through air that hardly changes along it needs two or three steps, not all of them. half_: how much of a step's own air stands before it; it makes a few long steps dim the light exactly as many short ones did */
    float ns_=${ef?`float(${D1})`:`clamp(ceil(max(L/18.0,abs(length(uEye+rd*t0)-length(uEye+rd*t1))/${(30/D1).toFixed(1)})),2.0,float(${D1}))`}, half_=0.5+0.5*ns_/float(${D1});
    float xb=0.0;
    for(int i=0;i<${D1};i++){
      if(float(i)>=ns_) break;
      float xa=xb; // where one step ends the next begins: worked out once
      xb=float(i+1)/ns_;
      if(pw!=1.0) xb=pow(xb,pw);
      float dt=(xb-xa)*L;
      vec3 p=uEye+rd*(t0+0.5*(xa+xb)*L);
      float h=max(length(p)-R,uBase-0.5);
      float air=step(uBase,length(p)-R);                     // no air inside the planet: pits and through-holes are seen clearly
      float dR=exp(-h/Hr)*dt*air*thinA, dM=exp(-h/Hm)*dt*air*thinA; float dO=max(0.0,1.0-abs(h-25.0)/15.0)*dt*uOz;
      float lR=0.0, lM=0.0, lO=0.0, bq=-dot(p,uSun), dusk=bq>0.0 ? smoothstep(R-6.0,R+14.0,sqrt(max(dot(p,p)-bq*bq,0.0))) : 1.0; // dusk: 0 where the planet stands before the sun. There no light has to be followed
      if(${lg?"s==1.0":"false"}){
        vec3 l=airToSun(p);
        lR=l.x;
        lM=l.y;
        lO=l.z*uOz;
      }
      /* looked up, not added up again (airtable.js) */ else if(dusk>0.0) {
        vec2 l=rsi(p,uSun,RAx);
        float ldt=l.y/float(${L1});
      for(int j=0;j<${L1};j++){
        vec3 q=p+uSun*(float(j)+0.5)*ldt;
        float hq=max(length(q)-R,-30.0);
        lR+=exp(-hq/Hr)*ldt*thinA;
        lM+=exp(-hq/Hm)*ldt*thinA;
        lO+=max(0.0,1.0-abs(hq-25.0)/15.0)*ldt*uOz;
      }
      }
      vec3 seen=exp(-(uBR*(oR+dR*half_)+uBM*1.1*(oM+dM*half_)+OZ*(oO+dO*half_)));
      oR+=dR;
      oM+=dM;
      oO+=dO;
      vec3 att=seen*exp(-(uBR*lR+uBM*1.1*lM+OZ*lO));
      att*=dusk;
      vec3 sL=sunAt(p,uSun);
      att*=sL;   // no sunlight through the planet itself
      sS+=(uBR*dR+uBM*dM)*seen*sL*smoothstep(-0.16,0.30,dot(normalize(p),uSun)); sR+=dR*att; sM+=dM*att; }
    float mu=dot(rd,uSun), g=0.76;
    float pR=0.0596831*(1.0+mu*mu), pM=0.1193662*((1.0-g*g)*(1.0+mu*mu))/((2.0+g*g)*pow(1.0+g*g-2.0*g*mu,1.5));
    vec3 trans=exp(-(uBR*oR+uBM*1.1*oM+OZ*oO));
    if(tScene>1e8) trans=mix(vec3(dot(trans,vec3(0.15,0.6,0.25))),trans,smoothstep(-0.25,-0.02,dot(uEye/eR,uSun)));   // by night the stars fade towards the horizon, they do not turn orange
    float Isun=15.0*(gr.x>0.0 ? mix(1.0,0.10,smoothstep(40.0,600.0,length(uEye)-R))*(1.0-0.85*ash)*(tScene>gr.x+25.0 ? 0.3 : 1.0) : 1.0);     // looking down from orbit: less haze over the ground, so burnt land reads dark; the limb keeps its glow
    col=mix(col,col*trans+Isun*(sS*uMs*0.42+sR*uBR*pR+sM*uBM*(uClouds>0.5 ? vec3(pM) : mix(uMc,vec3(0.50,0.66,0.98),0.8*smoothstep(0.86,0.995,mu))*(0.040+0.030*mu*mu+0.10*smoothstep(0.80,1.0,mu)))),uAtmoK);
  }
  if(inLid>0.0) col=mix(col,lidC,inLid);
  if(uOz>0.5) col+=vec3(0.0010,0.0019,0.0030)*exp(-max(eR-R,0.0)/60.0)*uAtmoK*(0.6+1.4*exp(-max(dot(rd,uEye)/eR,0.0)*5.0));   // the night sky is not quite black
  gl_FragColor=vec4(col,1.0+em);
}`,x6=`uniform sampler2D t; uniform vec2 px; uniform float thr, one; varying vec2 vUv;
void main(){
  /* v99: the middle of four pixels: the card's own blending gives their mean in one lookup (it was four lookups, one on each). one: the size halves evenly, so that holds */
  vec3 c=one>0.5 ? texture2D(t,vUv).rgb : 0.25*(texture2D(t,vUv+px*vec2(-1,-1)).rgb+texture2D(t,vUv+px*vec2(1,-1)).rgb+texture2D(t,vUv+px*vec2(-1,1)).rgb+texture2D(t,vUv+px*vec2(1,1)).rgb);
  if(!(c.r+c.g+c.b<1e6)) c=vec3(0.0);
  if(thr>0.0){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(thr,thr*2.5,l); c=min(c,vec3(10.0)); } gl_FragColor=vec4(c,1.0); }`,g6=`uniform sampler2D t, tAdd; uniform vec2 px; varying vec2 vUv;
void main(){
  vec3 c=texture2D(t,vUv+px*vec2(-1,-1)).rgb+texture2D(t,vUv+px*vec2(1,-1)).rgb+texture2D(t,vUv+px*vec2(-1,1)).rgb+texture2D(t,vUv+px*vec2(1,1)).rgb;
  gl_FragColor=vec4(c*0.25+texture2D(tAdd,vUv).rgb,1.0); }`,y6=`
uniform highp sampler2D tDepth;
uniform vec2 uSunUv;
uniform float uAspect, uLogFar, uNear;
varying vec2 vUv;
float sky(vec2 p){
  float dz=texture2D(tDepth,p).r;
  return dz>0.99999 || pow(uLogFar+1.0,dz)-1.0>uNear ? 1.0 : 0.0;
}
void main(){
  float d=length((vUv-uSunUv)*vec2(uAspect,1.0));
  vec2 s=vec2(0.012/uAspect,0.012);
  float seen=0.25*(sky(uSunUv+s)+sky(uSunUv-s)+sky(uSunUv+vec2(s.x,-s.y))+sky(uSunUv+vec2(-s.x,s.y)));
  gl_FragColor=vec4((1.6*exp(-d*11.0)+0.10*exp(-d*4.0))*sky(vUv)*seen,0.0,0.0,1.0);
}`,w6=`uniform sampler2D t, tGlow; uniform vec2 uSunUv; uniform float uAspect, uK, uV, uDirt; varying vec2 vUv;
// uV: the shafts. uDirt: for a while after debris has hit the ship, everything bright near the sun smears too, stars and haze, through coarse grain
void main(){
  const int N=${$?18:28};
  vec2 d=(uSunUv-vUv);
  float len=length(d*vec2(uAspect,1.0));
  vec2 st=d/float(N)*min(1.0,0.9/max(len,0.001));
  vec3 acc=vec3(0.0);
  float v=0.0, w=1.0;
  vec2 p=vUv;
  float n=mix(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715)))),fract(sin(dot(vUv,vec2(12.9898,78.233)))*43758.5453),uDirt);
  p+=st*n;
  for(int i=0;i<N;i++){
    v+=texture2D(tGlow,p).r*w;
    if(uDirt>0.003) acc+=w*uDirt*texture2D(t,p).rgb*smoothstep(0.62,0.06,length((uSunUv-p)*vec2(uAspect,1.0)));
    w*=${$?"0.931":"0.955"};
    p+=st;
  }
  gl_FragColor=vec4(acc*uK*${(.011*28/18).toFixed(4)}+mix(vec3(1.0,0.56,0.26),vec3(1.0,0.86,0.62),exp(-len*4.0))*v*exp(-len*4.4)*uV*${$?"0.024":"0.0155"},1.0);
  }`,b6=`uniform sampler2D t; uniform vec2 px; varying vec2 vUv;
vec3 e(vec2 p){
  vec4 c=texture2D(t,p);
  float l=max(c.r,max(c.g,c.b)), k=max(c.a-1.0,0.0);
  return min(c.rgb*min(1.0,k/max(l,1e-3))*smoothstep(0.35,1.8,min(l,k))*vec3(1.0,0.80,0.9),vec3(3.2));
}
void main(){ gl_FragColor=vec4((e(vUv+px*vec2(-1,-1))+e(vUv+px*vec2(1,-1))+e(vUv+px*vec2(-1,1))+e(vUv+px*vec2(1,1)))*0.25,1.0); }`,E6=`uniform sampler2D t; uniform vec2 uLight; uniform float uDensity, uDecay, uK, uN, uAspect, uBal; varying vec2 vUv;
void main(){
  vec2 uv=vUv, d=(uv-uLight)*uDensity;
  d*=min(1.0,0.45/max(length(d*vec2(uAspect,1.0)),1e-4));      // never marched further than 0.45 of the screen, so the steps stay close together
  vec2 dl=d/uN;
  float il=1.0, sum=0.0;
  vec3 acc=vec3(0.0);
  uv+=dl*(0.5-fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715)))));
  for(int i=0;i<32;i++){ if(float(i)>=uN) break; uv-=dl; acc+=texture2D(t,uv).rgb*il; sum+=il; il*=uDecay; }
  float k=uK;
  if(uBal>0.0){
    float g=0.0;
    for(int i=0;i<16;i++){
      vec3 c=texture2D(t,vec2(float(i-(i/4)*4)+0.5,float(i/4)+0.5)*0.25).rgb;
      g+=min(c.r,1.0);
    }
    k/=1.0+uBal*g/16.0;
  }
  // the more of the picture glows already, the weaker the shafts: they never wash it out
  gl_FragColor=vec4(acc/max(sum,1.0)*k,1.0); }`,M6=`uniform sampler2D tHot, tNoise; uniform float uHaze, uAspect, uTime; varying vec2 vUv;
// heat haze: hot air bends the light over anything glowing, and a little way past its edge. The mask is the blurred bright picture, orange parts only,
// so it follows fire, lava and the core by itself and dies away as they cool
vec2 haze(vec2 uv){
  vec3 b=texture2D(tHot,uv).rgb;
  float h=smoothstep(0.03,0.45,b.r-b.b*1.25)*uHaze;
  if(h<0.004) return vec2(0.0);
  vec2 p=uv*vec2(uAspect,1.0);
  vec2 n=(texture2D(tNoise,p*0.95+vec2(0.0,-uTime*0.085)).rg-0.5)*1.0+(texture2D(tNoise,p*2.4+vec2(0.37+uTime*0.02,-uTime*0.24)).gr-0.5)*0.62;
  vec2 e=min(uv,1.0-uv);
  return n*vec2(0.75,1.0)*0.090*h*smoothstep(0.0,0.04,min(e.x,e.y));
  }
${wS}void main(){ vec2 o=haze(vUv); if(uHwN>0) o+=heatwave(vUv,uAspect,uTime); gl_FragColor=vec4(o,0.0,1.0); }`,S6=`
uniform sampler2D tShafts;
uniform sampler2D tColor, tBloom, tRays, tBright, tGlint;
uniform vec2 uSunUv;
uniform vec2 uPx;
uniform float uAspect, uSunVis, uTime, uHeat, uHot, uExposure, uDirt, uHotBack;
uniform vec2 uHotP;
varying vec2 vUv;
vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14),0.0,1.0); }
float ring(vec2 p, float r, float w){ return smoothstep(w,0.0,abs(length(p)-r)); }
#ifdef BENT
${X4}
${Y4}
${$5}
uniform sampler2D tBend; uniform float uBend;
vec2 mir(vec2 p){ return 1.0-abs(1.0-abs(p)); }   // past the edge of the picture: mirrored, not smeared
${KM}
#endif
uniform sampler2D tNoise;
void main(){
  vec2 q=vUv; vec3 c; float crest=0.0, edge=0.0;
#ifdef BENT
  if(uWvN>0 || uPuN>0 || uBend>0.0 || uFold.w>0.0){
    vec2 o=vec2(0.0);
    if(uFold.w>0.0) o+=fold(vUv,uAspect);
    if(uBend>0.0){
      o=texture2D(tBend,vUv).rg;
      if(uBend>1.0) o*=1.0-smoothstep(0.02,0.35,max(texture2D(tBend,vUv+o).b,texture2D(tBend,vUv+o*0.55).b));
    }
    if(uPuN>0) o+=pulse(vUv,uAspect,crest,edge);
    if(uWvN>0){
      float cr;
      o+=warp(vUv,cr);
      crest+=cr;
    }
    q=mir(vUv+o);
    c=vec3(texture2D(tColor,mir(vUv+o*0.94)).r,texture2D(tColor,q).g,texture2D(tColor,mir(vUv+o*1.06)).b)*max(1.0+0.16*crest,0.55)+vec3(0.075,0.095,0.12)*edge;
  }
  // a shockwave bends the light: the colours part a little along its front
  else c=texture2D(tColor,vUv).rgb;
  if(uCrush.w>0.0 || uBandK>0.0) c=crush(vUv,uAspect,c,q);   /* a star falling in on itself (crush.js) */
#else
  c=texture2D(tColor,vUv).rgb;
#endif
  c+=texture2D(tBloom,q).rgb*0.3;
#ifdef RAYS
  c+=texture2D(tShafts,q).rgb;
#endif
#ifdef RAYS
  {
    vec2 o=uPx*2.0*(1.0-uDirt);
    c+=0.25*(texture2D(tRays,vUv+vec2(o.x,o.y)*0.75).rgb+texture2D(tRays,vUv+vec2(-o.x,o.y)*0.75).rgb+texture2D(tRays,vUv+vec2(o.x,-o.y)*0.75).rgb+texture2D(tRays,vUv-o*0.75).rgb);
  }
#endif
  // the grain of the march is smoothed away, unless the lens is dirty
  // sparkles: only the very brightest points (glints off metal and volcanic glass, white-hot rock) throw a small four-point star
  // (tGlint: the same light at a sixteenth of the size. Where it holds none, nothing within reach is bright enough, and twenty lookups are saved)
  vec3 sp=vec3(0.0), any_=texture2D(tGlint,vUv).rgb;
  if(any_.r+any_.g+any_.b>0.001) for(int i=1;i<=5;i++){ float k=float(i), w=exp(-k*0.5); vec2 o=uPx*k*1.7;
    sp+=w*(max(texture2D(tBright,vUv+vec2(o.x,0.0)).rgb-2.0,0.0)+max(texture2D(tBright,vUv-vec2(o.x,0.0)).rgb-2.0,0.0)+max(texture2D(tBright,vUv+vec2(0.0,o.y)).rgb-2.0,0.0)+max(texture2D(tBright,vUv-vec2(0.0,o.y)).rgb-2.0,0.0));
    }
  c+=sp*0.2*mix(1.0/(1.0+0.22*max(sp.r,max(sp.g,sp.b))),1.0,uDirt);   // a hull full of sun must not turn into one white sheet
  // lens flare: only as bright as the sun is visible (measured from the bright buffer around it)
#ifdef FLARE
  if(uSunVis>0.001){
    vec2 asp=vec2(uAspect,1.0), p=(vUv-uSunUv)*asp, ax=(vec2(0.5)-uSunUv)*asp; float v=uSunVis;
    float ang=atan(p.y,p.x), d=length(p);
    float star=pow(max(0.0,0.5+0.5*sin(ang*6.0+0.6)),8.0)*0.35+pow(max(0.0,0.5+0.5*sin(ang*14.0+uTime*0.15)),20.0)*0.25;
    // the glare fades out across the picture, or it would lie over everything as fog
    vec3 f=vec3(1.0,0.85,0.6)*(0.05/(d*16.0+0.3))*(0.5+star)*mix(exp(-d*2.4),1.0,uDirt*0.6)*v;                       // glare and star points
    f+=vec3(1.0,0.75,0.45)*exp(-abs(p.y)*90.0)*exp(-abs(p.x)*1.6)*0.35*v;                  // anamorphic streak
    f+=vec3(0.5,0.7,1.0)*ring(p-ax*0.0,0.42,0.02)*0.05*v*smoothstep(0.2,1.0,v);            // halo
    for(int i=0;i<5;i++){ float k=float(i); float s=0.35+k*0.38; vec2 q=p-ax*s; float r=0.035+0.02*mod(k*2.3,3.0);
      vec3 tint=0.5+0.5*cos(6.28318*(vec3(0.0,0.33,0.67)+k*0.21));
      f+=tint*smoothstep(r,r*0.55,length(q))*0.05*v + tint*ring(q,r,0.006)*0.05*v; }         // ghosts along the axis
    c+=f*1.2;
  }
#endif
  // what debris leaves on the glass: chips, dust and scratches that catch the light, most of all towards the sun. They go one by one as it clears
#ifdef DIRTY
  if(uDirt>0.003){ vec2 a=vUv*vec2(uAspect,1.0); float grime=0.0, sd=length((vUv-uSunUv)*vec2(uAspect,1.0));
    vec2 wob=texture2D(tNoise,a*3.1).rg-0.5, wb2=texture2D(tNoise,a*9.7+0.4).rg-0.5;
    for(int k=0;k<4;k++){
      float sc=k==0 ? 4.0 : k==1 ? 11.0 : k==2 ? 31.0 : 74.0;
      vec2 g=a*sc+wob*(k==0 ? 0.35 : 0.5)+wb2*(k==0 ? 0.30 : 0.55)+float(k)*17.3, id=floor(g), h=fract(sin(vec2(dot(id,vec2(127.1,311.7)),dot(id,vec2(269.5,183.3))))*43758.5453);
      float z=fract(h.x*17.0+h.y*5.0), on=smoothstep(h.y*0.9,h.y*0.9+0.15,uDirt)*step(k==0 ? 0.72 : 0.62,z);
      vec2 q=fract(g)-0.5-(h-0.5)*0.5;
      float an=h.x*6.2832;
      q=mat2(cos(an),-sin(an),sin(an),cos(an))*q;
      q.y*=1.0+2.2*h.y;
      float r=0.03+0.17*h.x*h.x*h.x, l=length(q);
      grime+=on*smoothstep(r,r*0.15,l)*(k==0 ? 0.40 : 0.35+0.55*z)*(0.55+0.9*wb2.x+0.45);
    }
    // grit: ragged, of every size, most of it small
    for(int k=0;k<4;k++){
      float e=float(k);
      vec2 h=fract(sin(vec2(e*12.9+3.1,e*78.2+1.7))*43758.5453);
      float an=h.x*3.1416, ln=0.10+0.16*h.y;
      vec2 q=a-vec2(uAspect*fract(h.x*7.3),fract(h.y*9.1)), t=vec2(cos(an),sin(an));
      float u=dot(q,t), w=abs(dot(q,vec2(-t.y,t.x))+0.02*sin(u*9.0+e));
      grime+=smoothstep(0.0016,0.0,w)*smoothstep(ln,ln*0.4,abs(u))*smoothstep(0.35+0.12*e,0.55+0.12*e,uDirt)*0.9;
    }
    float smear=smoothstep(0.52,0.80,texture2D(tNoise,a*0.55+0.3).r*0.65+texture2D(tNoise,a*vec2(2.6,1.7)).g*0.35)*uDirt*0.30;
    vec3 on_=texture2D(tBloom,vUv).rgb;
    float lum=dot(on_,vec3(0.3,0.5,0.2));
    vec3 light=vec3(0.030,0.032,0.036)+on_*0.30/(1.0+lum)+vec3(1.0,0.86,0.64)*uSunVis*0.55*exp(-sd*2.6);
    float gr=min(grime,1.2);
    c=c*(1.0-0.30*min(gr,1.0))+(gr+smear)*light;
    }
#endif
#ifdef RAYS
  c+=vec3(1.0,0.35,0.1)*uHeat*pow(length((vUv-0.5)*vec2(1.0,1.2))*1.25,4.0)*0.5; // re-entry glow at the screen edge
#endif
#ifdef HOT
  if(uHot>0.002){ /* v81: it comes from where the star is. uHotP: the star's middle on the screen (it may be far off it); uHotBack: the star is behind you.
       The glare presses in from the star's side only, its streaks fan out from the star, the glass is darkest towards it, and a wash of light spreads from that side. Star dead ahead: all round, as before */
    vec2 e=(vUv-0.5)*vec2(1.0,1.08), toS=(vUv-uHotP)*vec2(uAspect,1.0), sd=uHotP-0.5;
    float el=length(e)*1.38, ds=length(toS), ea=atan(toS.y,toS.x), off=clamp(length(sd)*1.5,0.0,1.0), facing=dot(normalize(e+1e-5),normalize(sd+1e-5));
    float fan=mix(1.0,clamp(1.6/max(ds,0.4),0.5,3.0),off), tg=0.62+0.38*sin(ea*5.0*fan+uTime*1.1+1.4*sin(ea*9.0*fan-uTime*0.8)+0.7*sin(ea*17.0*fan+uTime*1.7));
    float w=mix(1.0,0.10+2.0*pow(max(facing,0.0),1.5),off); w=mix(w,0.45+0.4*w,uHotBack);
    c*=mix(vec3(1.0),vec3(0.74,0.57,0.42),uHot*(1.0-0.25*el)*mix(1.0,0.62+0.50*facing,off));
    c+=vec3(1.5,0.52,0.12)*pow(el,3.4)*tg*uHot*1.15*w;
    c+=vec3(1.25,0.55,0.16)*uHot*off*(1.0-0.6*uHotBack)*0.22*exp(-ds*1.5)*(0.7+0.3*tg);
    }
#endif
    // close to the sun: the glass darkens to amber, and the glare presses in from the sides
  c=aces(c*uExposure); c=pow(c,vec3(1.0/2.2));
  float vg=length(vUv-0.5); c*=1.0-0.28*vg*vg; c+=(fract(sin(dot(vUv+fract(uTime),vec2(12.9898,78.233)))*43758.5453)-0.5)/255.0;
  gl_FragColor=vec4(c,dot(c,vec3(0.299,0.587,0.114))); }`;var nv=(e,t)=>e.value.set(t[0],t[1],t[2]),p7=new Ke.Vector3,m7=new Ke.Quaternion,ff=new Ke.Vector2,k6=new Ke.BufferGeometry;k6.setAttribute("position",new Ke.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3));var ug=new Ke.Mesh(k6,null);ug.frustumCulled=!1;var A6=new Ke.Scene;A6.add(ug);var d7=new Ke.Camera,v7="varying vec2 vUv; void main(){ vUv=position.xy*0.5+0.5; gl_Position=vec4(position.xy,0.0,1.0); }",B0=(e,t,a={})=>new Ke.ShaderMaterial({vertexShader:v7,fragmentShader:e,uniforms:t,depthTest:!1,depthWrite:!1,...a}),su;function M0(e,t){ug.material=e,su.setRenderTarget(t),su.render(A6,d7)}var Wr=(e,t,a)=>{let o=new Ke.WebGLRenderTarget(e,t,{type:Ke.HalfFloatType,minFilter:Ke.LinearFilter,magFilter:Ke.LinearFilter,depthBuffer:!!a});return a==="tex"&&(o.depthTexture=new Ke.DepthTexture(e,t),o.depthTexture.type=Ke.UnsignedIntType),o},x7={still:{},calm:{RAYS:1},sunny:{RAYS:1,FLARE:1},bent:{RAYS:1,BENT:1,FLARE:1},hot:{RAYS:1,HOT:1,FLARE:1},all:{RAYS:1,BENT:1,FLARE:1,HOT:1,DIRTY:1}},g7={bare:{},lid:{LID:1},half:{CLOUDS:1},march:{CLOUDS:1,MARCH:1}},za={init(e,t){su=e,this.uA={tAirSun:{value:null},tColor:{value:null},tDepth:{value:null},tCloudMap:{value:t},tFire:{value:Ae.Fire.tex},...ta,uEye:{value:new d},uSun:{value:Ae.sun},uCamX:{value:new d},uCamY:{value:new d},uCamZ:{value:new d},uLogFar:{value:1},uTime:{value:0},uAtmoK:{value:1},uClouds:{value:1},...gs,uMs:{value:new d},uShell:{value:new d},uOz:{value:0},tShell:{value:null},uWs:{value:1},uBase:{value:-1.5},uBR:{value:new d},uBM:{value:new d},uMc:{value:new d},uHs:{value:new Ke.Vector2},uGone:{value:0},uFired:{value:0},uUp:{value:0},uLit:{value:null},uOcc:{value:null},uRed:{value:null},uMoon:{value:$h}},Object.assign(this.uA,{uLit:{value:Ae.light.uLit.value},uOcc:{value:Ae.light.uOcc.value},uRed:{value:Ae.light.uRed.value}}),this.uA.tCl0={value:null},this.uA.tCl1={value:null},this.uA.uHalf={value:0},this.atmo={};for(let[a,o]of Object.entries(g7))this.atmo[a]=B0(v6,this.uA,{defines:o});this.plain=B0(kS,this.uA),this.cloud=B0(rS,this.uA,{glslVersion:Ke.GLSL3}),this.down=B0(x6,{t:{value:null},px:{value:new Ke.Vector2},thr:{value:0},one:{value:0}}),this.up=B0(g6,{t:{value:null},tAdd:{value:null},px:{value:new Ke.Vector2}}),this.glow=B0(y6,{tDepth:{value:null},uSunUv:{value:null},uAspect:{value:1},uLogFar:{value:1},uNear:{value:1}}),this.rays=B0(w6,{tGlow:{value:null},uV:{value:0},uDirt:{value:0},t:{value:null},uSunUv:{value:new Ke.Vector2},uAspect:{value:1},uK:{value:0}}),this.emit=B0(b6,{t:{value:null},px:{value:new Ke.Vector2}}),this.shaft=B0(E6,{t:{value:null},uLight:{value:new Ke.Vector2},uDensity:{value:1},uDecay:{value:1},uK:{value:1},uN:{value:16},uBal:{value:0},uAspect:{value:1}}),this.shaftK=0,this.uF={...b1,...Kc,...Qc,tBend:{value:null},uBend:{value:0},tShafts:{value:null},tColor:{value:null},tBloom:{value:null},tRays:{value:null},tBright:{value:null},tGlint:{value:null},uPx:{value:new Ke.Vector2},uSunUv:{value:new Ke.Vector2},uAspect:{value:1},uSunVis:{value:0},uTime:{value:0},uHeat:{value:0},uHot:{value:0},uHotP:{value:new Ke.Vector2(.5,.5)},uHotBack:{value:0},uExposure:{value:1},uDirt:{value:0},uEye:{value:null},uCamX:{value:new d},uCamY:{value:new d},uCamZ:{value:new d},uWv:{value:null},uWvP:{value:null},uWvN:{value:0},uPu:{value:[0,1,2,3].map(()=>Je())},uPuK:{value:[0,0,0,0]},uPuN:{value:0},tHot:{value:null},tNoise:{value:zt()},uHaze:{value:0}};for(let a of["uWv","uWvP","uWvN","uEye"])this.uF[a].value=a==="uEye"?Ae.eye:Ae.Waves.U[a].value;this.throat=B0(ag,j.U,{transparent:!0,blending:Ke.CustomBlending,blendEquation:Ke.AddEquation,blendSrc:Ke.OneFactor,blendDst:Ke.OneMinusSrcAlphaFactor,blendSrcAlpha:Ke.ZeroFactor,blendDstAlpha:Ke.OneFactor}),this.hyper=B0(nS,j.U,{transparent:!0,blending:Ke.CustomBlending,blendEquation:Ke.AddEquation,blendSrc:Ke.OneFactor,blendDst:Ke.OneMinusSrcAlphaFactor,blendSrcAlpha:Ke.ZeroFactor,blendDstAlpha:Ke.OneFactor}),this.final={};for(let[a,o]of Object.entries(x7))this.final[a]=B0(S6,this.uF,{defines:o});this.bend=B0(M6,this.uF),this.fxaa=B0(d6,{t:{value:null},px:{value:new Ke.Vector2}}),this.vis=0,this.sunRead=Cm(4,4,!0),this.sunSeen=0,this.probeRT=new Ke.WebGLRenderTarget(4,4,{type:Ke.FloatType,depthBuffer:!1}),this.probeMat=B0("uniform sampler2D t; uniform vec2 c; uniform vec2 s; varying vec2 vUv; void main(){ gl_FragColor=vec4(texture2D(t,c+(vUv-0.5)*s).rgb,1.0); }",{t:{value:null},c:{value:new Ke.Vector2},s:{value:new Ke.Vector2}})},resize(e,t){for(let n of["scene","lit","raysRT","glowRT"])this[n]?.dispose();(this.chain||[]).forEach(n=>n.dispose()),this.w=e,this.h=t,this.cl&&this.cl.dispose(),this.cl=new Ke.WebGLRenderTarget(Math.max(2,e>>1),Math.max(2,t>>1),{count:2,type:Ke.HalfFloatType,minFilter:Ke.NearestFilter,magFilter:Ke.NearestFilter,depthBuffer:!1}),this.cl.textures[1].type=Ke.FloatType,this.volRT&&this.volRT.dispose(),this.volRT=Wr(Math.max(2,Math.round(e/2.6)),Math.max(2,Math.round(t/2.6))),this.scene=Wr(e,t,"tex"),this.lit=Wr(e,t,!0),this.chain=[];let a=e>>1,o=t>>1;for(let n=0;n<6&&a>8&&o>8;n++,a>>=1,o>>=1)this.chain.push(Wr(a,o),Wr(a,o));this.bendRT&&this.bendRT.dispose(),this.bendRT=Wr(Math.max(2,e>>2),Math.max(2,t>>2)),this.ldr&&this.ldr.dispose(),this.ldr=new Ke.WebGLRenderTarget(e,t,{depthBuffer:!1}),this.raysRT=Wr(e>>2,t>>2),this.glowRT=Wr(e>>2,t>>2),(this.sh||[]).forEach(n=>n.dispose()),this.sh=[0,1,2].map(()=>Wr(Math.max(8,e>>2),Math.max(8,t>>2)))},source(e,t){let{eye:a,state:o,Deform:n}=t,r=u=>{if(Qa.copy(u).sub(a).multiplyScalar(t.s).applyQuaternion(t.Q).applyMatrix4(e.matrixWorldInverse),Qa.z>-1)return null;Qa.applyMatrix4(e.projectionMatrix);let i=Qa.x*.5+.5,c=Qa.y*.5+.5,f=Math.max(Math.abs(i-.5),Math.abs(c-.5));return{x:i,y:c,k:1-L((f-.55)/.75,0,1)}};if(o.phase==="gone"||a.length()>6371*1.6)return r(rv.set(0,0,0));let s=null,l=4e-4;for(let u of n.list){if(u.r<1.5)continue;rv.set(u.x,u.y,u.z).multiplyScalar(6371-Math.min(u.depth,400)*.6);let i=n.heat(u,o.t)*u.r/(rv.distanceTo(a)+1);if(i<=l)continue;let c=r(rv);c&&c.k>0&&(s=c,l=i)}return s},ripples(e,t){let a=this.uF,o=0;for(let n of t.Waves.pulses){if(n.t<0||o>3)continue;Qa.copy(n.p).sub(t.eye).multiplyScalar(t.s).applyQuaternion(t.Q).applyMatrix4(e.matrixWorldInverse);let r=Qa.z>-.001;r&&(Qa.z=-Math.max(.001,Math.abs(Qa.z))),Qa.applyMatrix4(e.projectionMatrix);let s=L(Qa.x*.5+.5,-.6,1.6),l=L(Qa.y*.5+.5,-.6,1.6),u=n.t/n.life,i=Math.hypot(Math.max(s,1-s)*e.aspect,Math.max(l,1-l))+n.w*2.5;a.uPu.value[o].set(s,l,i*(1-Math.pow(1-u,1.7)),n.w*(.55+.75*u)),a.uPuK.value[o]=Math.min(1.25,n.k)*Math.min(1,n.t*12)*Math.pow(1-u,.8)*(r?.5:1),o++}if(this.ring&&this.ring.k>.01&&o<4){let n=this.ring,r=n.at.distanceTo(Q);if(n.r<r*.985&&(Qa.copy(n.at).sub(Q).normalize().multiplyScalar(1e3).applyMatrix3(y7.setFromMatrix4(e.matrixWorldInverse)),Qa.z<-120)){Qa.applyMatrix4(e.projectionMatrix);let s=Math.min(1.35,Math.asin(n.r/r)),l=Math.tan(s)/(2*Math.tan(e.fov*Math.PI/360));l>.012&&l<3&&(a.uPu.value[o].set(Qa.x*.5+.5,Qa.y*.5+.5,l,Math.min(.13,.02+l*.16)),a.uPuK.value[o++]=.95*n.k*(1-L((l-1.4)/1.4,0,1)))}}a.uPuN.value=o},shafts(e,t,a){let{state:o,Deform:n,Fire:r}=a,s=o.phase!=="alive"||n.list.length||r.burning>0,l=s?this.source(e,a):null,u=this.shaftOn;if(this.shaftOn=!!(l&&l.k>0),!this.shaftOn){u!==!1&&(this.shaft.uniforms.uK.value=0,this.shaft.uniforms.t.value=this.sh[0].texture,M0(this.shaft,this.sh[2]));return}let[i,c,f]=this.sh,h=this.emit.uniforms,p=this.shaft.uniforms;h.t.value=this.lit.texture,h.px.value.set(1/this.lit.width,1/this.lit.height),M0(this.emit,i),p.uLight.value.set(l.x,l.y),p.uAspect.value=e.aspect;let v=$?14:22;p.t.value=i.texture,p.uDensity.value=.92,p.uDecay.value=Math.pow(.2,1/v),p.uN.value=v,p.uK.value=1,p.uBal.value=0,M0(this.shaft,f),p.t.value=f.texture,p.uDensity.value=.92/v*2.2,p.uDecay.value=1,p.uN.value=14,p.uK.value=l.k*w7*(o.mode==="flight"?.55:1),p.uBal.value=5,M0(this.shaft,c)},under(){let e=su;this.vol||this.volumes(),M0(this.vol[ot.as?"sundeep":"deep"],this.volRT);let t=this.vol.soft.uniforms;t.t.value=this.volRT.texture,t.px.value.set(1/this.volRT.width,1/this.volRT.height),e.autoClear=!1,M0(this.vol.soft,this.lit),e.autoClear=!0},porthole(e,t){for(let a of[this.scene,this.lit]){if(!e){a.scissorTest=!1;continue}let o=j.U.uMid.value,n=L(o.x-e/t.aspect,0,1),r=L(o.x+e/t.aspect,0,1),s=L(o.y-e,0,1),l=L(o.y+e,0,1);a.scissorTest=!0,a.scissor.set(Math.floor(n*this.w),Math.floor(s*this.h),Math.max(1,Math.ceil((r-n)*this.w)),Math.max(1,Math.ceil((l-s)*this.h)))}},throatWarm(e,t){this.vol||this.volumes(),j.U.tN.value=j.U.tN.value||zt(),M0(this.throat,t);let a="sky:"+e.deep;H1[e.deep]&&(this.vol[a]||(this.vol[a]=B0(H1[e.deep],Ko)),M0(this.vol[a],t))},holeWarm(e){this.vol||this.volumes(),!this.vol.hole&&(gc(),this.vol.hole=B0(O4,pa),this.vol.copy=B0("uniform sampler2D t; varying vec2 vUv; void main(){ gl_FragColor=texture2D(t,vUv); }",{t:{value:null}}),e&&(M0(this.vol.hole,e),M0(this.vol.copy,e)))},last(){let e=this.uF,t=o=>e[o].value;return t("uDirt")>.003||t("uCrush").w>0||t("uBandK")>0||t("uHot")>.002&&(t("uBend")>0||t("uPuN")>0||t("uWvN")>0)?this.final.all:t("uHot")>.002?this.final.hot:t("uWvN")>0||t("uPuN")>0||t("uBend")>0||t("uFold").w>0?this.final.bent:t("uSunVis")>.001?this.final.sunny:this.raysOn||this.shaftOn||t("uHeat")>0?this.final.calm:this.final.still},air(){let e=this.uA;return this.atmo[e.uShell.value.z>.5?"lid":e.uClouds.value>.5?e.uHalf.value>.5?"half":"march":"bare"]},warm(e){this.vol||this.volumes(),this.uF.tBend.value=null;for(let t of[...Object.values(this.final),...Object.values(this.atmo),this.hyper,this.bend,this.vol.rem,this.vol.deep,this.vol.edge,this.vol.soft,this.vol.put,this.shaft,this.emit]){let a=t.uniforms.tBend;a&&(a.value=null),M0(t,e)}this.glow.uniforms.uSunUv.value||(this.glow.uniforms.uSunUv.value=new Ke.Vector2),this.glowRT&&(M0(this.glow,this.glowRT),M0(this.rays,this.raysRT),su.setRenderTarget(this.raysRT),su.clear()),M0(this.probeMat,this.probeRT)},volumes(){this.vol={neb:B0(cx,Aa),rem:B0(fx,Aa),fog:B0(qS,$a),deep:B0(Nx,U0),sundeep:B0(Xd,To),edge:B0(rg,ir),soft:B0(`
uniform sampler2D t;
uniform vec2 px;
varying vec2 vUv;
void main(){
  vec4 c=vec4(0.0);
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++) c+=texture2D(t,vUv+px*vec2(float(i),float(j)));
  gl_FragColor=c/9.0;
}`,{t:{value:null},px:{value:new Ke.Vector2}},zd),put:B0(hx,{t:{value:null},tDepth:{value:null},px:{value:new Ke.Vector2},uLogFar:{value:1},uNear:{value:1}},zd)}},render(e,t,a,o,n){let r=su,s=this.uA,l=!j.full&&ot.k>=.999&&ot.w===n,u=j.full||l;if(u||VM(r,e,n),u)r.setRenderTarget(this.lit),r.clear(),l&&this.under();else{let w=j.phase==="tunnel"&&j.near!==null?Math.min(2,j.window*1.35+.02):0;i1(r),r.setRenderTarget(this.scene),r.clear(),w&&(r.setRenderTarget(this.lit),r.clear()),this.porthole(w,a),r.setRenderTarget(this.scene);let k=n.cut&&n.cut.on?n.cut:null,O=k&&n.ground.group;k&&k.dress(0,O),r.render(e,a),k&&(k.dress(1,O),r.autoClear=!1,r.render(O,a),r.autoClear=!0,k.undress(O));let V=Math.tan(a.fov*Math.PI/360),M=a.matrixWorld.elements;s.uCamX.value.set(M[0],M[1],M[2]).multiplyScalar(V*a.aspect),s.uCamY.value.set(M[4],M[5],M[6]).multiplyScalar(V),s.uCamZ.value.set(-M[8],-M[9],-M[10]),s.tColor.value=this.scene.texture,s.tDepth.value=this.scene.depthTexture,s.uLogFar.value=a.far,s.uTime.value=F.t;{let T=n.air?n:Ae,A=T.air;if(s.uEye.value.copy(T.eye),s.uSun.value=T.sun,s.uOcc.value=T.light.uOcc.value,s.uRed.value=T.light.uRed.value,!T.first)for(let N of T6)s[N].value.applyQuaternion(T.Qi);s.uWs.value=T.s,s.uAtmoK.value=T.state.atmoK*(T.airK??1),s.uUp.value=A.lift||0,nv(s.uBR,A.R),nv(s.uBM,A.M),Ga.wind>.005&&T.name==="mars"&&s.uBM.value.multiplyScalar(1+75*Ga.wind*Ga.wind),nv(s.uMc,A.Mc),s.uHs.value.set(A.H[0],A.H[1]),s.uClouds.value=A.clouds,s.uBase.value=A.base,lg&&(s.tAirSun.value=TS(A,L1)),nv(s.uMs,A.ms),s.uOz.value=A.ozone?1:0;let C=A.shell;C&&C.tex?(s.uShell.value.set(C.h,C.k,1),s.tShell.value=C.tex):s.uShell.value.z=0,s.tFire.value=T.Fire.tex,s.uFired.value=T.Fire.any?1:0}{let T=n.air?n:Ae,A=T.air.clouds>0&&T.state.atmoK*(T.airK??1)>.001&&T.eye.length()<7271;s.uHalf.value=A?1:0,A&&M0(this.cloud,this.cl),s.tCl0.value=this.cl.textures[0],s.tCl1.value=this.cl.textures[1]}{let T=!ef&&!w&&(s.uAtmoK.value<.001?null:AS(s.uEye.value,s.uCamX.value,s.uCamY.value,s.uCamZ.value,6371+(s.uWmax.value>1?1100:hc+1),this.h/2));if(this.airIn=T,T===null)M0(this.plain,this.lit);else if(T===!0||T===!1)M0(this.air(),this.lit);else{M0(this.plain,this.lit);let A=this.lit;A.scissorTest=!0,A.scissor.set(Math.floor(T.x0*this.w),Math.floor(T.y0*this.h),Math.ceil((T.x1-T.x0)*this.w)+1,Math.ceil((T.y1-T.y0)*this.h)+1),M0(this.air(),A),A.scissorTest=!1}}if(n.deep==="hole"){this.holeWarm(),V4(a,n);let T=($?.6:.75)*(Mt.on?.8:1),A=Math.max(2,Math.round(this.lit.width*T)),C=Math.max(2,Math.round(this.lit.height*T));(!this.holeRT||this.holeRT.width!==A||this.holeRT.height!==C)&&(this.holeRT&&this.holeRT.dispose(),this.holeRT=Wr(A,C)),M0(this.vol.hole,this.holeRT),this.vol.copy.uniforms.t.value=this.holeRT.texture,r.autoClear=!1,M0(this.vol.copy,this.lit),r.autoClear=!0}{let T=n.deep==="hole"?null:n.edge?"edge":ot.k>0&&ot.w===n?"deep":n.deep?"sky:"+n.deep:mx(n)||(IS(a,n)?"fog":null);if(T){this.vol||this.volumes(),T==="fog"?$a.tDepth.value=this.scene.depthTexture:n.deep&&T[0]==="s"?(this.vol[T]||(this.vol[T]=B0(H1[n.deep],Ko)),f6(a,n)):T!=="edge"&&T!=="deep"&&dx(T,a,n),M0(this.vol[T==="deep"&&ot.as?"sundeep":T],this.volRT);let A=this.vol.put.uniforms;if(A.t.value=this.volRT.texture,A.tDepth.value=this.scene.depthTexture,A.px.value.set(1/this.volRT.width,1/this.volRT.height),A.uLogFar.value=a.far,A.uNear.value=T==="fog"||T==="edge"||T==="deep"?0:T==="neb"?1e9:5e8,r.autoClear=!1,T==="deep"||T==="edge"){let C=this.vol.soft.uniforms;C.t.value=this.volRT.texture,C.px.value.copy(A.px.value),M0(this.vol.soft,this.lit)}else M0(this.vol.put,this.lit);r.autoClear=!0}}this.porthole(0)}if(r.autoClear=!1,r.setRenderTarget(this.lit),r.clearDepth(),!u){let w=rt.U,k=a.layers.mask;w.tSceneD.value=this.scene.depthTexture,w.uSceneP.value.set(1/this.w,1/this.h,1),a.layers.set(rt.LAYER),r.render(e,a),a.layers.mask=k,w.uSceneP.value.z=0,w.tSceneD.value=null,r.clearDepth()}j.on&&(j.U.uAsp.value=a.aspect,M0(j.U.uHole.value>.5?this.throat:this.hyper,this.lit),r.setRenderTarget(this.lit),r.clearDepth()),r.render(t,a),r.autoClear=!0;let i=this.chain,c=i.length/2;for(let w=0;w<c;w++){let k=w?i[(w-1)*2]:this.lit;this.down.uniforms.t.value=k.texture,this.down.uniforms.px.value.set(.5/k.width,.5/k.height),this.down.uniforms.thr.value=w?0:1.15,this.down.uniforms.one.value=k.width===i[w*2].width*2&&k.height===i[w*2].height*2?1:0,M0(this.down,i[w*2])}for(let w=c-2;w>=0;w--){let k=w===c-2?i[(c-1)*2]:i[(w+1)*2+1];this.up.uniforms.t.value=k.texture,this.up.uniforms.tAdd.value=i[w*2].texture,this.up.uniforms.px.value.set(.5/k.width,.5/k.height),M0(this.up,i[w*2+1])}let f=R6.copy(ka).sub(Q).applyMatrix4(a.matrixWorldInverse),h=f.z>0;f.applyMatrix4(a.projectionMatrix);let p=this.uF.uSunUv.value.set(f.x*.5+.5,f.y*.5+.5),v=!h&&Math.abs(f.x)<1.6&&Math.abs(f.y)<1.6,g=0;if(j.on&&(this.vis*=.8),v&&!j.on&&Math.abs(f.x)<1&&Math.abs(f.y)<1){let w=Math.atan(o.sunAngR)/(a.fov*Math.PI/360)*.5;this.probeMat.uniforms.t.value=i[0].texture,this.probeMat.uniforms.c.value.copy(p),this.probeMat.uniforms.s.value.set(w*1.2/a.aspect,w*1.2);let k=this.sunRead.take(r);if(k){let O=0;for(let V=0;V<16;V++)k[V*4]>.5&&O++;this.sunSeen=O/16}this.sunRead.busy||(M0(this.probeMat,this.probeRT),this.sunRead.ask(r,this.probeRT)),g=this.sunSeen}{Qa.copy(n.sun);let w=n.eye,k=w.dot(Qa);!n.star&&!n.far&&n.state.phase!=="gone"&&k<0&&k*k-(w.lengthSq()-6368*6368)>0&&(g=0)}this.vis+=(g-this.vis)*.25;let y=v?Math.max(0,1-Math.max(0,Math.max(Math.abs(f.x),Math.abs(f.y))-.9)/.7):0;this.rays.uniforms.uDirt.value=this.uF.uDirt.value=o.dirt||0,this.rays.uniforms.t.value=i[0].texture,this.rays.uniforms.uSunUv.value.copy(p),this.rays.uniforms.uAspect.value=a.aspect,this.rays.uniforms.uK.value=y*o.rays*L(this.vis*4,0,1);{let w=this.rays.uniforms,k=R6.copy(ka).sub(Q).length(),O=u||!v||j.phase==="tunnel"?0:(j.phase==="out"?j.U.uOut.value:1)*y*o.rays*(o.air?1+(L(this.vis*4,0,1)-1)*Math.min(1,o.air*1.5):1)*(o.dim??1);if(w.uV.value=O,w.tGlow.value=this.glowRT.texture,O>.004){let V=this.glow.uniforms;V.tDepth.value=this.scene.depthTexture,V.uSunUv.value=p,V.uAspect.value=a.aspect,V.uLogFar.value=a.far,V.uNear.value=k*.4,M0(this.glow,this.glowRT),this.shadeShip&&this.shadeShip(a)&&(r.autoClear=!1,r.setRenderTarget(this.glowRT),r.render(_i,a),r.autoClear=!0)}else w.uV.value=0;this.raysOn=w.uV.value>0||w.uDirt.value>.003,this.raysOn?M0(this.rays,this.raysRT):this.raysWere!==!1&&(r.setRenderTarget(this.raysRT),r.clear()),this.raysWere=this.raysOn}this.shafts(a,o,n);let m=this.uF;if(m.tShafts.value=this.sh[this.shaftOn?1:2].texture,m.tColor.value=this.lit.texture,m.tBloom.value=i[1].texture,m.tBright.value=i[0].texture,m.tGlint.value=i[Math.min(c-1,3)*2].texture,m.uPx.value.set(1/i[0].width,1/i[0].height),m.tRays.value=this.raysRT.texture,m.uAspect.value=a.aspect,m.uSunVis.value=this.vis*o.flare,m.uTime.value=F.t,m.uHot.value=o.hot||0,m.uHot.value>.002&&n.star&&!F.glareRound){let w=p7.copy(n.C).sub(Q).normalize().applyQuaternion(m7.copy(a.quaternion).invert()),k=-w.z,O=Math.tan(a.fov*Math.PI/360),V=O*a.aspect;k>.15?(ff.set(w.x/k/V,w.y/k/O).multiplyScalar(.5),ff.length()>3&&ff.setLength(3)):ff.set(w.x,w.y).normalize().multiplyScalar(3),m.uHotP.value.set(.5+ff.x,.5+ff.y),m.uHotBack.value=Ke.MathUtils.smoothstep(-k,-.2,.5)}else m.uHotP.value.set(.5,.5),m.uHotBack.value=0;m.uHeat.value=o.heat,m.uExposure.value=o.exposure;let x=n.state.phase!=="alive"||n.Fire.burning>0||n.Deform.list.length?1:0,b=F.t,S=Math.max(0,b-(this.hazeT??-100));this.hazeT=b,this.hazeK=(this.hazeK||0)+(x-(this.hazeK||0))*(1-Math.exp(-S*1.5));let E=F.t-(F.ray??-9);this.still=E>=0&&E<.12?.06:Math.min(1,(this.still??1)+.03),m.uHaze.value=this.hazeK>.01?this.hazeK*this.still:0,m.tHot.value=i[Math.min(c-2,2)*2+1].texture,o.noHeat?b1.uHwN.value=0:bS(a,n),this.ripples(a,n),m.uEye.value=n.eye;for(let w of["uWv","uWvP","uWvN"])m[w].value=n.Waves.U[w].value;{let w=a.matrixWorld.elements,k=Math.tan(a.fov*Math.PI/360);if(m.uCamX.value.set(w[0],w[1],w[2]).multiplyScalar(k*a.aspect),m.uCamY.value.set(w[4],w[5],w[6]).multiplyScalar(k),m.uCamZ.value.set(-w[8],-w[9],-w[10]),!n.first)for(let O of T6)m[O].value.applyQuaternion(n.Qi)}{let w=So.on&&!u&&this.bendShip,k=m.uHaze.value>0||m.uHwN.value>0||w;m.uBend.value=w?2:k?1:0,k&&(m.tBend.value=null,M0(this.bend,this.bendRT),w&&(this.bendShip(a),r.autoClear=!1,r.setRenderTarget(this.bendRT),r.render(Ds,a),r.autoClear=!0),m.tBend.value=this.bendRT.texture)}M0(this.last(),this.ldr),this.fxaa.uniforms.t.value=this.ldr.texture,this.fxaa.uniforms.px.value.set(1/this.w,1/this.h),M0(this.fxaa,null)}},T6=["uCamX","uCamY","uCamZ"],y7=new Ke.Matrix3,R6=new d,Qa=new d,rv=new d,w7=1.05;import*as Bt from"three";import{AnimationClip as M7,Bone as S7,Box3 as T7,BufferAttribute as fg,BufferGeometry as R7,ClampToEdgeWrapping as k7,Color as lu,ColorManagement as H6,DirectionalLight as A7,DoubleSide as z7,FileLoader as N6,FrontSide as H7,Group as hg,ImageBitmapLoader as C7,InstancedMesh as F7,InterleavedBuffer as D7,InterleavedBufferAttribute as L7,Interpolant as _7,InterpolateDiscrete as P7,InterpolateLinear as q6,Line as O7,LineBasicMaterial as V7,LineLoop as N7,LineSegments as q7,LinearFilter as xg,LinearMipmapLinearFilter as I6,LinearMipmapNearestFilter as I7,LinearSRGBColorSpace as Os,Loader as G7,LoaderUtils as O1,Material as pg,MathUtils as U7,Matrix4 as sv,Mesh as B7,MeshBasicMaterial as P1,MeshPhysicalMaterial as Kr,MeshStandardMaterial as G6,MirroredRepeatWrapping as W7,NearestFilter as U6,NearestMipmapLinearFilter as K7,NearestMipmapNearestFilter as j7,NumberKeyframeTrack as C6,Object3D as B6,OrthographicCamera as $7,PerspectiveCamera as Q7,PointLight as X7,Points as Y7,PointsMaterial as Z7,PropertyBinding as J7,Quaternion as W6,QuaternionKeyframeTrack as F6,RepeatWrapping as gg,Skeleton as eH,SkinnedMesh as tH,Sphere as aH,SpotLight as oH,Texture as D6,TextureLoader as nH,TriangleFanDrawMode as rH,TriangleStripDrawMode as sH,Vector2 as K6,Vector3 as hf,VectorKeyframeTrack as L6,SRGBColorSpace as V1,InstancedBufferAttribute as iH}from"three";import{BufferAttribute as xO,BufferGeometry as gO,Float32BufferAttribute as yO,InstancedBufferAttribute as wO,InterleavedBuffer as bO,InterleavedBufferAttribute as EO,TriangleFanDrawMode as z6,TriangleStripDrawMode as b7,TrianglesDrawMode as E7,Vector3 as MO}from"three";function cg(e,t){if(t===E7)return console.warn("THREE.BufferGeometryUtils.toTrianglesDrawMode(): Geometry already defined as triangles."),e;if(t===z6||t===b7){let a=e.getIndex();if(a===null){let s=[],l=e.getAttribute("position");if(l!==void 0){for(let u=0;u<l.count;u++)s.push(u);e.setIndex(s),a=e.getIndex()}else return console.error("THREE.BufferGeometryUtils.toTrianglesDrawMode(): Undefined position attribute. Processing not possible."),e}let o=a.count-2,n=[];if(t===z6)for(let s=1;s<=o;s++)n.push(a.getX(0)),n.push(a.getX(s)),n.push(a.getX(s+1));else for(let s=0;s<o;s++)s%2===0?(n.push(a.getX(s)),n.push(a.getX(s+1)),n.push(a.getX(s+2))):(n.push(a.getX(s+2)),n.push(a.getX(s+1)),n.push(a.getX(s)));n.length/3!==o&&console.error("THREE.BufferGeometryUtils.toTrianglesDrawMode(): Unable to generate correct amount of triangles.");let r=e.clone();return r.setIndex(n),r.clearGroups(),r}else return console.error("THREE.BufferGeometryUtils.toTrianglesDrawMode(): Unknown draw mode:",t),e}var iv=class extends G7{constructor(t){super(t),this.dracoLoader=null,this.ktx2Loader=null,this.meshoptDecoder=null,this.pluginCallbacks=[],this.register(function(a){return new Eg(a)}),this.register(function(a){return new Mg(a)}),this.register(function(a){return new Fg(a)}),this.register(function(a){return new Dg(a)}),this.register(function(a){return new Lg(a)}),this.register(function(a){return new Tg(a)}),this.register(function(a){return new Rg(a)}),this.register(function(a){return new kg(a)}),this.register(function(a){return new Ag(a)}),this.register(function(a){return new bg(a)}),this.register(function(a){return new zg(a)}),this.register(function(a){return new Sg(a)}),this.register(function(a){return new Cg(a)}),this.register(function(a){return new Hg(a)}),this.register(function(a){return new yg(a)}),this.register(function(a){return new _g(a)}),this.register(function(a){return new Pg(a)})}load(t,a,o,n){let r=this,s;if(this.resourcePath!=="")s=this.resourcePath;else if(this.path!==""){let i=O1.extractUrlBase(t);s=O1.resolveURL(i,this.path)}else s=O1.extractUrlBase(t);this.manager.itemStart(t);let l=function(i){n?n(i):console.error(i),r.manager.itemError(t),r.manager.itemEnd(t)},u=new N6(this.manager);u.setPath(this.path),u.setResponseType("arraybuffer"),u.setRequestHeader(this.requestHeader),u.setWithCredentials(this.withCredentials),u.load(t,function(i){try{r.parse(i,s,function(c){a(c),r.manager.itemEnd(t)},l)}catch(c){l(c)}},o,l)}setDRACOLoader(t){return this.dracoLoader=t,this}setKTX2Loader(t){return this.ktx2Loader=t,this}setMeshoptDecoder(t){return this.meshoptDecoder=t,this}register(t){return this.pluginCallbacks.indexOf(t)===-1&&this.pluginCallbacks.push(t),this}unregister(t){return this.pluginCallbacks.indexOf(t)!==-1&&this.pluginCallbacks.splice(this.pluginCallbacks.indexOf(t),1),this}parse(t,a,o,n){let r,s={},l={},u=new TextDecoder;if(typeof t=="string")r=JSON.parse(t);else if(t instanceof ArrayBuffer)if(u.decode(new Uint8Array(t,0,4))===j6){try{s[c0.KHR_BINARY_GLTF]=new Og(t)}catch(f){n&&n(f);return}r=JSON.parse(s[c0.KHR_BINARY_GLTF].content)}else r=JSON.parse(u.decode(t));else r=t;if(r.asset===void 0||r.asset.version[0]<2){n&&n(new Error("THREE.GLTFLoader: Unsupported asset. glTF versions >=2.0 are supported."));return}let i=new Bg(r,{path:a||this.resourcePath||"",crossOrigin:this.crossOrigin,requestHeader:this.requestHeader,manager:this.manager,ktx2Loader:this.ktx2Loader,meshoptDecoder:this.meshoptDecoder});i.fileLoader.setRequestHeader(this.requestHeader);for(let c=0;c<this.pluginCallbacks.length;c++){let f=this.pluginCallbacks[c](i);f.name||console.error("THREE.GLTFLoader: Invalid plugin found: missing name"),l[f.name]=f,s[f.name]=!0}if(r.extensionsUsed)for(let c=0;c<r.extensionsUsed.length;++c){let f=r.extensionsUsed[c],h=r.extensionsRequired||[];switch(f){case c0.KHR_MATERIALS_UNLIT:s[f]=new wg;break;case c0.KHR_DRACO_MESH_COMPRESSION:s[f]=new Vg(r,this.dracoLoader);break;case c0.KHR_TEXTURE_TRANSFORM:s[f]=new Ng;break;case c0.KHR_MESH_QUANTIZATION:s[f]=new qg;break;default:h.indexOf(f)>=0&&l[f]===void 0&&console.warn('THREE.GLTFLoader: Unknown extension "'+f+'".')}}i.setExtensions(s),i.setPlugins(l),i.parse(o,n)}parseAsync(t,a){let o=this;return new Promise(function(n,r){o.parse(t,a,n,r)})}};function lH(){let e={};return{get:function(t){return e[t]},add:function(t,a){e[t]=a},remove:function(t){delete e[t]},removeAll:function(){e={}}}}var c0={KHR_BINARY_GLTF:"KHR_binary_glTF",KHR_DRACO_MESH_COMPRESSION:"KHR_draco_mesh_compression",KHR_LIGHTS_PUNCTUAL:"KHR_lights_punctual",KHR_MATERIALS_CLEARCOAT:"KHR_materials_clearcoat",KHR_MATERIALS_DISPERSION:"KHR_materials_dispersion",KHR_MATERIALS_IOR:"KHR_materials_ior",KHR_MATERIALS_SHEEN:"KHR_materials_sheen",KHR_MATERIALS_SPECULAR:"KHR_materials_specular",KHR_MATERIALS_TRANSMISSION:"KHR_materials_transmission",KHR_MATERIALS_IRIDESCENCE:"KHR_materials_iridescence",KHR_MATERIALS_ANISOTROPY:"KHR_materials_anisotropy",KHR_MATERIALS_UNLIT:"KHR_materials_unlit",KHR_MATERIALS_VOLUME:"KHR_materials_volume",KHR_TEXTURE_BASISU:"KHR_texture_basisu",KHR_TEXTURE_TRANSFORM:"KHR_texture_transform",KHR_MESH_QUANTIZATION:"KHR_mesh_quantization",KHR_MATERIALS_EMISSIVE_STRENGTH:"KHR_materials_emissive_strength",EXT_MATERIALS_BUMP:"EXT_materials_bump",EXT_TEXTURE_WEBP:"EXT_texture_webp",EXT_TEXTURE_AVIF:"EXT_texture_avif",EXT_MESHOPT_COMPRESSION:"EXT_meshopt_compression",EXT_MESH_GPU_INSTANCING:"EXT_mesh_gpu_instancing"},yg=class{constructor(t){this.parser=t,this.name=c0.KHR_LIGHTS_PUNCTUAL,this.cache={refs:{},uses:{}}}_markDefs(){let t=this.parser,a=this.parser.json.nodes||[];for(let o=0,n=a.length;o<n;o++){let r=a[o];r.extensions&&r.extensions[this.name]&&r.extensions[this.name].light!==void 0&&t._addNodeRef(this.cache,r.extensions[this.name].light)}}_loadLight(t){let a=this.parser,o="light:"+t,n=a.cache.get(o);if(n)return n;let r=a.json,u=((r.extensions&&r.extensions[this.name]||{}).lights||[])[t],i,c=new lu(16777215);u.color!==void 0&&c.setRGB(u.color[0],u.color[1],u.color[2],Os);let f=u.range!==void 0?u.range:0;switch(u.type){case"directional":i=new A7(c),i.target.position.set(0,0,-1),i.add(i.target);break;case"point":i=new X7(c),i.distance=f;break;case"spot":i=new oH(c),i.distance=f,u.spot=u.spot||{},u.spot.innerConeAngle=u.spot.innerConeAngle!==void 0?u.spot.innerConeAngle:0,u.spot.outerConeAngle=u.spot.outerConeAngle!==void 0?u.spot.outerConeAngle:Math.PI/4,i.angle=u.spot.outerConeAngle,i.penumbra=1-u.spot.innerConeAngle/u.spot.outerConeAngle,i.target.position.set(0,0,-1),i.add(i.target);break;default:throw new Error("THREE.GLTFLoader: Unexpected light type: "+u.type)}return i.position.set(0,0,0),i.decay=2,Ps(i,u),u.intensity!==void 0&&(i.intensity=u.intensity),i.name=a.createUniqueName(u.name||"light_"+t),n=Promise.resolve(i),a.cache.add(o,n),n}getDependency(t,a){if(t==="light")return this._loadLight(a)}createNodeAttachment(t){let a=this,o=this.parser,r=o.json.nodes[t],l=(r.extensions&&r.extensions[this.name]||{}).light;return l===void 0?null:this._loadLight(l).then(function(u){return o._getNodeRef(a.cache,l,u)})}},wg=class{constructor(){this.name=c0.KHR_MATERIALS_UNLIT}getMaterialType(){return P1}extendParams(t,a,o){let n=[];t.color=new lu(1,1,1),t.opacity=1;let r=a.pbrMetallicRoughness;if(r){if(Array.isArray(r.baseColorFactor)){let s=r.baseColorFactor;t.color.setRGB(s[0],s[1],s[2],Os),t.opacity=s[3]}r.baseColorTexture!==void 0&&n.push(o.assignTexture(t,"map",r.baseColorTexture,V1))}return Promise.all(n)}},bg=class{constructor(t){this.parser=t,this.name=c0.KHR_MATERIALS_EMISSIVE_STRENGTH}extendMaterialParams(t,a){let n=this.parser.json.materials[t];if(!n.extensions||!n.extensions[this.name])return Promise.resolve();let r=n.extensions[this.name].emissiveStrength;return r!==void 0&&(a.emissiveIntensity=r),Promise.resolve()}},Eg=class{constructor(t){this.parser=t,this.name=c0.KHR_MATERIALS_CLEARCOAT}getMaterialType(t){let o=this.parser.json.materials[t];return!o.extensions||!o.extensions[this.name]?null:Kr}extendMaterialParams(t,a){let o=this.parser,n=o.json.materials[t];if(!n.extensions||!n.extensions[this.name])return Promise.resolve();let r=[],s=n.extensions[this.name];if(s.clearcoatFactor!==void 0&&(a.clearcoat=s.clearcoatFactor),s.clearcoatTexture!==void 0&&r.push(o.assignTexture(a,"clearcoatMap",s.clearcoatTexture)),s.clearcoatRoughnessFactor!==void 0&&(a.clearcoatRoughness=s.clearcoatRoughnessFactor),s.clearcoatRoughnessTexture!==void 0&&r.push(o.assignTexture(a,"clearcoatRoughnessMap",s.clearcoatRoughnessTexture)),s.clearcoatNormalTexture!==void 0&&(r.push(o.assignTexture(a,"clearcoatNormalMap",s.clearcoatNormalTexture)),s.clearcoatNormalTexture.scale!==void 0)){let l=s.clearcoatNormalTexture.scale;a.clearcoatNormalScale=new K6(l,l)}return Promise.all(r)}},Mg=class{constructor(t){this.parser=t,this.name=c0.KHR_MATERIALS_DISPERSION}getMaterialType(t){let o=this.parser.json.materials[t];return!o.extensions||!o.extensions[this.name]?null:Kr}extendMaterialParams(t,a){let n=this.parser.json.materials[t];if(!n.extensions||!n.extensions[this.name])return Promise.resolve();let r=n.extensions[this.name];return a.dispersion=r.dispersion!==void 0?r.dispersion:0,Promise.resolve()}},Sg=class{constructor(t){this.parser=t,this.name=c0.KHR_MATERIALS_IRIDESCENCE}getMaterialType(t){let o=this.parser.json.materials[t];return!o.extensions||!o.extensions[this.name]?null:Kr}extendMaterialParams(t,a){let o=this.parser,n=o.json.materials[t];if(!n.extensions||!n.extensions[this.name])return Promise.resolve();let r=[],s=n.extensions[this.name];return s.iridescenceFactor!==void 0&&(a.iridescence=s.iridescenceFactor),s.iridescenceTexture!==void 0&&r.push(o.assignTexture(a,"iridescenceMap",s.iridescenceTexture)),s.iridescenceIor!==void 0&&(a.iridescenceIOR=s.iridescenceIor),a.iridescenceThicknessRange===void 0&&(a.iridescenceThicknessRange=[100,400]),s.iridescenceThicknessMinimum!==void 0&&(a.iridescenceThicknessRange[0]=s.iridescenceThicknessMinimum),s.iridescenceThicknessMaximum!==void 0&&(a.iridescenceThicknessRange[1]=s.iridescenceThicknessMaximum),s.iridescenceThicknessTexture!==void 0&&r.push(o.assignTexture(a,"iridescenceThicknessMap",s.iridescenceThicknessTexture)),Promise.all(r)}},Tg=class{constructor(t){this.parser=t,this.name=c0.KHR_MATERIALS_SHEEN}getMaterialType(t){let o=this.parser.json.materials[t];return!o.extensions||!o.extensions[this.name]?null:Kr}extendMaterialParams(t,a){let o=this.parser,n=o.json.materials[t];if(!n.extensions||!n.extensions[this.name])return Promise.resolve();let r=[];a.sheenColor=new lu(0,0,0),a.sheenRoughness=0,a.sheen=1;let s=n.extensions[this.name];if(s.sheenColorFactor!==void 0){let l=s.sheenColorFactor;a.sheenColor.setRGB(l[0],l[1],l[2],Os)}return s.sheenRoughnessFactor!==void 0&&(a.sheenRoughness=s.sheenRoughnessFactor),s.sheenColorTexture!==void 0&&r.push(o.assignTexture(a,"sheenColorMap",s.sheenColorTexture,V1)),s.sheenRoughnessTexture!==void 0&&r.push(o.assignTexture(a,"sheenRoughnessMap",s.sheenRoughnessTexture)),Promise.all(r)}},Rg=class{constructor(t){this.parser=t,this.name=c0.KHR_MATERIALS_TRANSMISSION}getMaterialType(t){let o=this.parser.json.materials[t];return!o.extensions||!o.extensions[this.name]?null:Kr}extendMaterialParams(t,a){let o=this.parser,n=o.json.materials[t];if(!n.extensions||!n.extensions[this.name])return Promise.resolve();let r=[],s=n.extensions[this.name];return s.transmissionFactor!==void 0&&(a.transmission=s.transmissionFactor),s.transmissionTexture!==void 0&&r.push(o.assignTexture(a,"transmissionMap",s.transmissionTexture)),Promise.all(r)}},kg=class{constructor(t){this.parser=t,this.name=c0.KHR_MATERIALS_VOLUME}getMaterialType(t){let o=this.parser.json.materials[t];return!o.extensions||!o.extensions[this.name]?null:Kr}extendMaterialParams(t,a){let o=this.parser,n=o.json.materials[t];if(!n.extensions||!n.extensions[this.name])return Promise.resolve();let r=[],s=n.extensions[this.name];a.thickness=s.thicknessFactor!==void 0?s.thicknessFactor:0,s.thicknessTexture!==void 0&&r.push(o.assignTexture(a,"thicknessMap",s.thicknessTexture)),a.attenuationDistance=s.attenuationDistance||1/0;let l=s.attenuationColor||[1,1,1];return a.attenuationColor=new lu().setRGB(l[0],l[1],l[2],Os),Promise.all(r)}},Ag=class{constructor(t){this.parser=t,this.name=c0.KHR_MATERIALS_IOR}getMaterialType(t){let o=this.parser.json.materials[t];return!o.extensions||!o.extensions[this.name]?null:Kr}extendMaterialParams(t,a){let n=this.parser.json.materials[t];if(!n.extensions||!n.extensions[this.name])return Promise.resolve();let r=n.extensions[this.name];return a.ior=r.ior!==void 0?r.ior:1.5,Promise.resolve()}},zg=class{constructor(t){this.parser=t,this.name=c0.KHR_MATERIALS_SPECULAR}getMaterialType(t){let o=this.parser.json.materials[t];return!o.extensions||!o.extensions[this.name]?null:Kr}extendMaterialParams(t,a){let o=this.parser,n=o.json.materials[t];if(!n.extensions||!n.extensions[this.name])return Promise.resolve();let r=[],s=n.extensions[this.name];a.specularIntensity=s.specularFactor!==void 0?s.specularFactor:1,s.specularTexture!==void 0&&r.push(o.assignTexture(a,"specularIntensityMap",s.specularTexture));let l=s.specularColorFactor||[1,1,1];return a.specularColor=new lu().setRGB(l[0],l[1],l[2],Os),s.specularColorTexture!==void 0&&r.push(o.assignTexture(a,"specularColorMap",s.specularColorTexture,V1)),Promise.all(r)}},Hg=class{constructor(t){this.parser=t,this.name=c0.EXT_MATERIALS_BUMP}getMaterialType(t){let o=this.parser.json.materials[t];return!o.extensions||!o.extensions[this.name]?null:Kr}extendMaterialParams(t,a){let o=this.parser,n=o.json.materials[t];if(!n.extensions||!n.extensions[this.name])return Promise.resolve();let r=[],s=n.extensions[this.name];return a.bumpScale=s.bumpFactor!==void 0?s.bumpFactor:1,s.bumpTexture!==void 0&&r.push(o.assignTexture(a,"bumpMap",s.bumpTexture)),Promise.all(r)}},Cg=class{constructor(t){this.parser=t,this.name=c0.KHR_MATERIALS_ANISOTROPY}getMaterialType(t){let o=this.parser.json.materials[t];return!o.extensions||!o.extensions[this.name]?null:Kr}extendMaterialParams(t,a){let o=this.parser,n=o.json.materials[t];if(!n.extensions||!n.extensions[this.name])return Promise.resolve();let r=[],s=n.extensions[this.name];return s.anisotropyStrength!==void 0&&(a.anisotropy=s.anisotropyStrength),s.anisotropyRotation!==void 0&&(a.anisotropyRotation=s.anisotropyRotation),s.anisotropyTexture!==void 0&&r.push(o.assignTexture(a,"anisotropyMap",s.anisotropyTexture)),Promise.all(r)}},Fg=class{constructor(t){this.parser=t,this.name=c0.KHR_TEXTURE_BASISU}loadTexture(t){let a=this.parser,o=a.json,n=o.textures[t];if(!n.extensions||!n.extensions[this.name])return null;let r=n.extensions[this.name],s=a.options.ktx2Loader;if(!s){if(o.extensionsRequired&&o.extensionsRequired.indexOf(this.name)>=0)throw new Error("THREE.GLTFLoader: setKTX2Loader must be called before loading KTX2 textures");return null}return a.loadTextureImage(t,r.source,s)}},Dg=class{constructor(t){this.parser=t,this.name=c0.EXT_TEXTURE_WEBP,this.isSupported=null}loadTexture(t){let a=this.name,o=this.parser,n=o.json,r=n.textures[t];if(!r.extensions||!r.extensions[a])return null;let s=r.extensions[a],l=n.images[s.source],u=o.textureLoader;if(l.uri){let i=o.options.manager.getHandler(l.uri);i!==null&&(u=i)}return this.detectSupport().then(function(i){if(i)return o.loadTextureImage(t,s.source,u);if(n.extensionsRequired&&n.extensionsRequired.indexOf(a)>=0)throw new Error("THREE.GLTFLoader: WebP required by asset but unsupported.");return o.loadTexture(t)})}detectSupport(){return this.isSupported||(this.isSupported=new Promise(function(t){let a=new Image;a.src="data:image/webp;base64,UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA",a.onload=a.onerror=function(){t(a.height===1)}})),this.isSupported}},Lg=class{constructor(t){this.parser=t,this.name=c0.EXT_TEXTURE_AVIF,this.isSupported=null}loadTexture(t){let a=this.name,o=this.parser,n=o.json,r=n.textures[t];if(!r.extensions||!r.extensions[a])return null;let s=r.extensions[a],l=n.images[s.source],u=o.textureLoader;if(l.uri){let i=o.options.manager.getHandler(l.uri);i!==null&&(u=i)}return this.detectSupport().then(function(i){if(i)return o.loadTextureImage(t,s.source,u);if(n.extensionsRequired&&n.extensionsRequired.indexOf(a)>=0)throw new Error("THREE.GLTFLoader: AVIF required by asset but unsupported.");return o.loadTexture(t)})}detectSupport(){return this.isSupported||(this.isSupported=new Promise(function(t){let a=new Image;a.src="data:image/avif;base64,AAAAIGZ0eXBhdmlmAAAAAGF2aWZtaWYxbWlhZk1BMUIAAADybWV0YQAAAAAAAAAoaGRscgAAAAAAAAAAcGljdAAAAAAAAAAAAAAAAGxpYmF2aWYAAAAADnBpdG0AAAAAAAEAAAAeaWxvYwAAAABEAAABAAEAAAABAAABGgAAABcAAAAoaWluZgAAAAAAAQAAABppbmZlAgAAAAABAABhdjAxQ29sb3IAAAAAamlwcnAAAABLaXBjbwAAABRpc3BlAAAAAAAAAAEAAAABAAAAEHBpeGkAAAAAAwgICAAAAAxhdjFDgQAMAAAAABNjb2xybmNseAACAAIABoAAAAAXaXBtYQAAAAAAAAABAAEEAQKDBAAAAB9tZGF0EgAKCBgABogQEDQgMgkQAAAAB8dSLfI=",a.onload=a.onerror=function(){t(a.height===1)}})),this.isSupported}},_g=class{constructor(t){this.name=c0.EXT_MESHOPT_COMPRESSION,this.parser=t}loadBufferView(t){let a=this.parser.json,o=a.bufferViews[t];if(o.extensions&&o.extensions[this.name]){let n=o.extensions[this.name],r=this.parser.getDependency("buffer",n.buffer),s=this.parser.options.meshoptDecoder;if(!s||!s.supported){if(a.extensionsRequired&&a.extensionsRequired.indexOf(this.name)>=0)throw new Error("THREE.GLTFLoader: setMeshoptDecoder must be called before loading compressed files");return null}return r.then(function(l){let u=n.byteOffset||0,i=n.byteLength||0,c=n.count,f=n.byteStride,h=new Uint8Array(l,u,i);return s.decodeGltfBufferAsync?s.decodeGltfBufferAsync(c,f,h,n.mode,n.filter).then(function(p){return p.buffer}):s.ready.then(function(){let p=new ArrayBuffer(c*f);return s.decodeGltfBuffer(new Uint8Array(p),c,f,h,n.mode,n.filter),p})})}else return null}},Pg=class{constructor(t){this.name=c0.EXT_MESH_GPU_INSTANCING,this.parser=t}createNodeMesh(t){let a=this.parser.json,o=a.nodes[t];if(!o.extensions||!o.extensions[this.name]||o.mesh===void 0)return null;let n=a.meshes[o.mesh];for(let i of n.primitives)if(i.mode!==kn.TRIANGLES&&i.mode!==kn.TRIANGLE_STRIP&&i.mode!==kn.TRIANGLE_FAN&&i.mode!==void 0)return null;let s=o.extensions[this.name].attributes,l=[],u={};for(let i in s)l.push(this.parser.getDependency("accessor",s[i]).then(c=>(u[i]=c,u[i])));return l.length<1?null:(l.push(this.parser.createNodeMesh(t)),Promise.all(l).then(i=>{let c=i.pop(),f=c.isGroup?c.children:[c],h=i[0].count,p=[];for(let v of f){let g=new sv,y=new hf,m=new W6,x=new hf(1,1,1),b=new F7(v.geometry,v.material,h);for(let S=0;S<h;S++)u.TRANSLATION&&y.fromBufferAttribute(u.TRANSLATION,S),u.ROTATION&&m.fromBufferAttribute(u.ROTATION,S),u.SCALE&&x.fromBufferAttribute(u.SCALE,S),b.setMatrixAt(S,g.compose(y,m,x));for(let S in u)if(S==="_COLOR_0"){let E=u[S];b.instanceColor=new iH(E.array,E.itemSize,E.normalized)}else S!=="TRANSLATION"&&S!=="ROTATION"&&S!=="SCALE"&&v.geometry.setAttribute(S,u[S]);B6.prototype.copy.call(b,v),this.parser.assignFinalMaterial(b),p.push(b)}return c.isGroup?(c.clear(),c.add(...p),c):p[0]}))}},j6="glTF",_1=12,_6={JSON:1313821514,BIN:5130562},Og=class{constructor(t){this.name=c0.KHR_BINARY_GLTF,this.content=null,this.body=null;let a=new DataView(t,0,_1),o=new TextDecoder;if(this.header={magic:o.decode(new Uint8Array(t.slice(0,4))),version:a.getUint32(4,!0),length:a.getUint32(8,!0)},this.header.magic!==j6)throw new Error("THREE.GLTFLoader: Unsupported glTF-Binary header.");if(this.header.version<2)throw new Error("THREE.GLTFLoader: Legacy binary file detected.");let n=this.header.length-_1,r=new DataView(t,_1),s=0;for(;s<n;){let l=r.getUint32(s,!0);s+=4;let u=r.getUint32(s,!0);if(s+=4,u===_6.JSON){let i=new Uint8Array(t,_1+s,l);this.content=o.decode(i)}else if(u===_6.BIN){let i=_1+s;this.body=t.slice(i,i+l)}s+=l}if(this.content===null)throw new Error("THREE.GLTFLoader: JSON content not found.")}},Vg=class{constructor(t,a){if(!a)throw new Error("THREE.GLTFLoader: No DRACOLoader instance provided.");this.name=c0.KHR_DRACO_MESH_COMPRESSION,this.json=t,this.dracoLoader=a,this.dracoLoader.preload()}decodePrimitive(t,a){let o=this.json,n=this.dracoLoader,r=t.extensions[this.name].bufferView,s=t.extensions[this.name].attributes,l={},u={},i={};for(let c in s){let f=Gg[c]||c.toLowerCase();l[f]=s[c]}for(let c in t.attributes){let f=Gg[c]||c.toLowerCase();if(s[c]!==void 0){let h=o.accessors[t.attributes[c]],p=pf[h.componentType];i[f]=p.name,u[f]=h.normalized===!0}}return a.getDependency("bufferView",r).then(function(c){return new Promise(function(f,h){n.decodeDracoFile(c,function(p){for(let v in p.attributes){let g=p.attributes[v],y=u[v];y!==void 0&&(g.normalized=y)}f(p)},l,i,Os,h)})})}},Ng=class{constructor(){this.name=c0.KHR_TEXTURE_TRANSFORM}extendTexture(t,a){return(a.texCoord===void 0||a.texCoord===t.channel)&&a.offset===void 0&&a.rotation===void 0&&a.scale===void 0||(t=t.clone(),a.texCoord!==void 0&&(t.channel=a.texCoord),a.offset!==void 0&&t.offset.fromArray(a.offset),a.rotation!==void 0&&(t.rotation=a.rotation),a.scale!==void 0&&t.repeat.fromArray(a.scale),t.needsUpdate=!0),t}},qg=class{constructor(){this.name=c0.KHR_MESH_QUANTIZATION}},lv=class extends _7{constructor(t,a,o,n){super(t,a,o,n)}copySampleValue_(t){let a=this.resultBuffer,o=this.sampleValues,n=this.valueSize,r=t*n*3+n;for(let s=0;s!==n;s++)a[s]=o[r+s];return a}interpolate_(t,a,o,n){let r=this.resultBuffer,s=this.sampleValues,l=this.valueSize,u=l*2,i=l*3,c=n-a,f=(o-a)/c,h=f*f,p=h*f,v=t*i,g=v-i,y=-2*p+3*h,m=p-h,x=1-y,b=m-h+f;for(let S=0;S!==l;S++){let E=s[g+S+l],w=s[g+S+u]*c,k=s[v+S+l],O=s[v+S]*c;r[S]=x*E+b*w+y*k+m*O}return r}},uH=new W6,Ig=class extends lv{interpolate_(t,a,o,n){let r=super.interpolate_(t,a,o,n);return uH.fromArray(r).normalize().toArray(r),r}},kn={FLOAT:5126,FLOAT_MAT3:35675,FLOAT_MAT4:35676,FLOAT_VEC2:35664,FLOAT_VEC3:35665,FLOAT_VEC4:35666,LINEAR:9729,REPEAT:10497,SAMPLER_2D:35678,POINTS:0,LINES:1,LINE_LOOP:2,LINE_STRIP:3,TRIANGLES:4,TRIANGLE_STRIP:5,TRIANGLE_FAN:6,UNSIGNED_BYTE:5121,UNSIGNED_SHORT:5123},pf={5120:Int8Array,5121:Uint8Array,5122:Int16Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array},P6={9728:U6,9729:xg,9984:j7,9985:I7,9986:K7,9987:I6},O6={33071:k7,33648:W7,10497:gg},mg={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT2:4,MAT3:9,MAT4:16},Gg={POSITION:"position",NORMAL:"normal",TANGENT:"tangent",TEXCOORD_0:"uv",TEXCOORD_1:"uv1",TEXCOORD_2:"uv2",TEXCOORD_3:"uv3",COLOR_0:"color",WEIGHTS_0:"skinWeight",JOINTS_0:"skinIndex"},Vi={scale:"scale",translation:"position",rotation:"quaternion",weights:"morphTargetInfluences"},cH={CUBICSPLINE:void 0,LINEAR:q6,STEP:P7},dg={OPAQUE:"OPAQUE",MASK:"MASK",BLEND:"BLEND"};function fH(e){return e.DefaultMaterial===void 0&&(e.DefaultMaterial=new G6({color:16777215,emissive:0,metalness:1,roughness:1,transparent:!1,depthTest:!0,side:H7})),e.DefaultMaterial}function iu(e,t,a){for(let o in a.extensions)e[o]===void 0&&(t.userData.gltfExtensions=t.userData.gltfExtensions||{},t.userData.gltfExtensions[o]=a.extensions[o])}function Ps(e,t){t.extras!==void 0&&(typeof t.extras=="object"?Object.assign(e.userData,t.extras):console.warn("THREE.GLTFLoader: Ignoring primitive type .extras, "+t.extras))}function hH(e,t,a){let o=!1,n=!1,r=!1;for(let i=0,c=t.length;i<c;i++){let f=t[i];if(f.POSITION!==void 0&&(o=!0),f.NORMAL!==void 0&&(n=!0),f.COLOR_0!==void 0&&(r=!0),o&&n&&r)break}if(!o&&!n&&!r)return Promise.resolve(e);let s=[],l=[],u=[];for(let i=0,c=t.length;i<c;i++){let f=t[i];if(o){let h=f.POSITION!==void 0?a.getDependency("accessor",f.POSITION):e.attributes.position;s.push(h)}if(n){let h=f.NORMAL!==void 0?a.getDependency("accessor",f.NORMAL):e.attributes.normal;l.push(h)}if(r){let h=f.COLOR_0!==void 0?a.getDependency("accessor",f.COLOR_0):e.attributes.color;u.push(h)}}return Promise.all([Promise.all(s),Promise.all(l),Promise.all(u)]).then(function(i){let c=i[0],f=i[1],h=i[2];return o&&(e.morphAttributes.position=c),n&&(e.morphAttributes.normal=f),r&&(e.morphAttributes.color=h),e.morphTargetsRelative=!0,e})}function pH(e,t){if(e.updateMorphTargets(),t.weights!==void 0)for(let a=0,o=t.weights.length;a<o;a++)e.morphTargetInfluences[a]=t.weights[a];if(t.extras&&Array.isArray(t.extras.targetNames)){let a=t.extras.targetNames;if(e.morphTargetInfluences.length===a.length){e.morphTargetDictionary={};for(let o=0,n=a.length;o<n;o++)e.morphTargetDictionary[a[o]]=o}else console.warn("THREE.GLTFLoader: Invalid extras.targetNames length. Ignoring names.")}}function mH(e){let t,a=e.extensions&&e.extensions[c0.KHR_DRACO_MESH_COMPRESSION];if(a?t="draco:"+a.bufferView+":"+a.indices+":"+vg(a.attributes):t=e.indices+":"+vg(e.attributes)+":"+e.mode,e.targets!==void 0)for(let o=0,n=e.targets.length;o<n;o++)t+=":"+vg(e.targets[o]);return t}function vg(e){let t="",a=Object.keys(e).sort();for(let o=0,n=a.length;o<n;o++)t+=a[o]+":"+e[a[o]]+";";return t}function Ug(e){switch(e){case Int8Array:return 1/127;case Uint8Array:return 1/255;case Int16Array:return 1/32767;case Uint16Array:return 1/65535;default:throw new Error("THREE.GLTFLoader: Unsupported normalized accessor component type.")}}function dH(e){return e.search(/\.jpe?g($|\?)/i)>0||e.search(/^data\:image\/jpeg/)===0?"image/jpeg":e.search(/\.webp($|\?)/i)>0||e.search(/^data\:image\/webp/)===0?"image/webp":e.search(/\.ktx2($|\?)/i)>0||e.search(/^data\:image\/ktx2/)===0?"image/ktx2":"image/png"}var vH=new sv,Bg=class{constructor(t={},a={}){this.json=t,this.extensions={},this.plugins={},this.options=a,this.cache=new lH,this.associations=new Map,this.primitiveCache={},this.nodeCache={},this.meshCache={refs:{},uses:{}},this.cameraCache={refs:{},uses:{}},this.lightCache={refs:{},uses:{}},this.sourceCache={},this.textureCache={},this.nodeNamesUsed={};let o=!1,n=-1,r=!1,s=-1;if(typeof navigator<"u"){let l=navigator.userAgent;o=/^((?!chrome|android).)*safari/i.test(l)===!0;let u=l.match(/Version\/(\d+)/);n=o&&u?parseInt(u[1],10):-1,r=l.indexOf("Firefox")>-1,s=r?l.match(/Firefox\/([0-9]+)\./)[1]:-1}typeof createImageBitmap>"u"||o&&n<17||r&&s<98?this.textureLoader=new nH(this.options.manager):this.textureLoader=new C7(this.options.manager),this.textureLoader.setCrossOrigin(this.options.crossOrigin),this.textureLoader.setRequestHeader(this.options.requestHeader),this.fileLoader=new N6(this.options.manager),this.fileLoader.setResponseType("arraybuffer"),this.options.crossOrigin==="use-credentials"&&this.fileLoader.setWithCredentials(!0)}setExtensions(t){this.extensions=t}setPlugins(t){this.plugins=t}parse(t,a){let o=this,n=this.json,r=this.extensions;this.cache.removeAll(),this.nodeCache={},this._invokeAll(function(s){return s._markDefs&&s._markDefs()}),Promise.all(this._invokeAll(function(s){return s.beforeRoot&&s.beforeRoot()})).then(function(){return Promise.all([o.getDependencies("scene"),o.getDependencies("animation"),o.getDependencies("camera")])}).then(function(s){let l={scene:s[0][n.scene||0],scenes:s[0],animations:s[1],cameras:s[2],asset:n.asset,parser:o,userData:{}};return iu(r,l,n),Ps(l,n),Promise.all(o._invokeAll(function(u){return u.afterRoot&&u.afterRoot(l)})).then(function(){for(let u of l.scenes)u.updateMatrixWorld();t(l)})}).catch(a)}_markDefs(){let t=this.json.nodes||[],a=this.json.skins||[],o=this.json.meshes||[];for(let n=0,r=a.length;n<r;n++){let s=a[n].joints;for(let l=0,u=s.length;l<u;l++)t[s[l]].isBone=!0}for(let n=0,r=t.length;n<r;n++){let s=t[n];s.mesh!==void 0&&(this._addNodeRef(this.meshCache,s.mesh),s.skin!==void 0&&(o[s.mesh].isSkinnedMesh=!0)),s.camera!==void 0&&this._addNodeRef(this.cameraCache,s.camera)}}_addNodeRef(t,a){a!==void 0&&(t.refs[a]===void 0&&(t.refs[a]=t.uses[a]=0),t.refs[a]++)}_getNodeRef(t,a,o){if(t.refs[a]<=1)return o;let n=o.clone(),r=(s,l)=>{let u=this.associations.get(s);u!=null&&this.associations.set(l,u);for(let[i,c]of s.children.entries())r(c,l.children[i])};return r(o,n),n.name+="_instance_"+t.uses[a]++,n}_invokeOne(t){let a=Object.values(this.plugins);a.push(this);for(let o=0;o<a.length;o++){let n=t(a[o]);if(n)return n}return null}_invokeAll(t){let a=Object.values(this.plugins);a.unshift(this);let o=[];for(let n=0;n<a.length;n++){let r=t(a[n]);r&&o.push(r)}return o}getDependency(t,a){let o=t+":"+a,n=this.cache.get(o);if(!n){switch(t){case"scene":n=this.loadScene(a);break;case"node":n=this._invokeOne(function(r){return r.loadNode&&r.loadNode(a)});break;case"mesh":n=this._invokeOne(function(r){return r.loadMesh&&r.loadMesh(a)});break;case"accessor":n=this.loadAccessor(a);break;case"bufferView":n=this._invokeOne(function(r){return r.loadBufferView&&r.loadBufferView(a)});break;case"buffer":n=this.loadBuffer(a);break;case"material":n=this._invokeOne(function(r){return r.loadMaterial&&r.loadMaterial(a)});break;case"texture":n=this._invokeOne(function(r){return r.loadTexture&&r.loadTexture(a)});break;case"skin":n=this.loadSkin(a);break;case"animation":n=this._invokeOne(function(r){return r.loadAnimation&&r.loadAnimation(a)});break;case"camera":n=this.loadCamera(a);break;default:if(n=this._invokeOne(function(r){return r!=this&&r.getDependency&&r.getDependency(t,a)}),!n)throw new Error("Unknown type: "+t);break}this.cache.add(o,n)}return n}getDependencies(t){let a=this.cache.get(t);if(!a){let o=this,n=this.json[t+(t==="mesh"?"es":"s")]||[];a=Promise.all(n.map(function(r,s){return o.getDependency(t,s)})),this.cache.add(t,a)}return a}loadBuffer(t){let a=this.json.buffers[t],o=this.fileLoader;if(a.type&&a.type!=="arraybuffer")throw new Error("THREE.GLTFLoader: "+a.type+" buffer type is not supported.");if(a.uri===void 0&&t===0)return Promise.resolve(this.extensions[c0.KHR_BINARY_GLTF].body);let n=this.options;return new Promise(function(r,s){o.load(O1.resolveURL(a.uri,n.path),r,void 0,function(){s(new Error('THREE.GLTFLoader: Failed to load buffer "'+a.uri+'".'))})})}loadBufferView(t){let a=this.json.bufferViews[t];return this.getDependency("buffer",a.buffer).then(function(o){let n=a.byteLength||0,r=a.byteOffset||0;return o.slice(r,r+n)})}loadAccessor(t){let a=this,o=this.json,n=this.json.accessors[t];if(n.bufferView===void 0&&n.sparse===void 0){let s=mg[n.type],l=pf[n.componentType],u=n.normalized===!0,i=new l(n.count*s);return Promise.resolve(new fg(i,s,u))}let r=[];return n.bufferView!==void 0?r.push(this.getDependency("bufferView",n.bufferView)):r.push(null),n.sparse!==void 0&&(r.push(this.getDependency("bufferView",n.sparse.indices.bufferView)),r.push(this.getDependency("bufferView",n.sparse.values.bufferView))),Promise.all(r).then(function(s){let l=s[0],u=mg[n.type],i=pf[n.componentType],c=i.BYTES_PER_ELEMENT,f=c*u,h=n.byteOffset||0,p=n.bufferView!==void 0?o.bufferViews[n.bufferView].byteStride:void 0,v=n.normalized===!0,g,y;if(p&&p!==f){let m=Math.floor(h/p),x="InterleavedBuffer:"+n.bufferView+":"+n.componentType+":"+m+":"+n.count,b=a.cache.get(x);b||(g=new i(l,m*p,n.count*p/c),b=new D7(g,p/c),a.cache.add(x,b)),y=new L7(b,u,h%p/c,v)}else l===null?g=new i(n.count*u):g=new i(l,h,n.count*u),y=new fg(g,u,v);if(n.sparse!==void 0){let m=mg.SCALAR,x=pf[n.sparse.indices.componentType],b=n.sparse.indices.byteOffset||0,S=n.sparse.values.byteOffset||0,E=new x(s[1],b,n.sparse.count*m),w=new i(s[2],S,n.sparse.count*u);l!==null&&(y=new fg(y.array.slice(),y.itemSize,y.normalized)),y.normalized=!1;for(let k=0,O=E.length;k<O;k++){let V=E[k];if(y.setX(V,w[k*u]),u>=2&&y.setY(V,w[k*u+1]),u>=3&&y.setZ(V,w[k*u+2]),u>=4&&y.setW(V,w[k*u+3]),u>=5)throw new Error("THREE.GLTFLoader: Unsupported itemSize in sparse BufferAttribute.")}y.normalized=v}return y})}loadTexture(t){let a=this.json,o=this.options,r=a.textures[t].source,s=a.images[r],l=this.textureLoader;if(s.uri){let u=o.manager.getHandler(s.uri);u!==null&&(l=u)}return this.loadTextureImage(t,r,l)}loadTextureImage(t,a,o){let n=this,r=this.json,s=r.textures[t],l=r.images[a],u=(l.uri||l.bufferView)+":"+s.sampler;if(this.textureCache[u])return this.textureCache[u];let i=this.loadImageSource(a,o).then(function(c){c.flipY=!1,c.name=s.name||l.name||"",c.name===""&&typeof l.uri=="string"&&l.uri.startsWith("data:image/")===!1&&(c.name=l.uri);let h=(r.samplers||{})[s.sampler]||{};return c.magFilter=P6[h.magFilter]||xg,c.minFilter=P6[h.minFilter]||I6,c.wrapS=O6[h.wrapS]||gg,c.wrapT=O6[h.wrapT]||gg,c.generateMipmaps=!c.isCompressedTexture&&c.minFilter!==U6&&c.minFilter!==xg,n.associations.set(c,{textures:t}),c}).catch(function(){return null});return this.textureCache[u]=i,i}loadImageSource(t,a){let o=this,n=this.json,r=this.options;if(this.sourceCache[t]!==void 0)return this.sourceCache[t].then(f=>f.clone());let s=n.images[t],l=self.URL||self.webkitURL,u=s.uri||"",i=!1;if(s.bufferView!==void 0)u=o.getDependency("bufferView",s.bufferView).then(function(f){i=!0;let h=new Blob([f],{type:s.mimeType});return u=l.createObjectURL(h),u});else if(s.uri===void 0)throw new Error("THREE.GLTFLoader: Image "+t+" is missing URI and bufferView");let c=Promise.resolve(u).then(function(f){return new Promise(function(h,p){let v=h;a.isImageBitmapLoader===!0&&(v=function(g){let y=new D6(g);y.needsUpdate=!0,h(y)}),a.load(O1.resolveURL(f,r.path),v,void 0,p)})}).then(function(f){return i===!0&&l.revokeObjectURL(u),Ps(f,s),f.userData.mimeType=s.mimeType||dH(s.uri),f}).catch(function(f){throw console.error("THREE.GLTFLoader: Couldn't load texture",u),f});return this.sourceCache[t]=c,c}assignTexture(t,a,o,n){let r=this;return this.getDependency("texture",o.index).then(function(s){if(!s)return null;if(o.texCoord!==void 0&&o.texCoord>0&&(s=s.clone(),s.channel=o.texCoord),r.extensions[c0.KHR_TEXTURE_TRANSFORM]){let l=o.extensions!==void 0?o.extensions[c0.KHR_TEXTURE_TRANSFORM]:void 0;if(l){let u=r.associations.get(s);s=r.extensions[c0.KHR_TEXTURE_TRANSFORM].extendTexture(s,l),r.associations.set(s,u)}}return n!==void 0&&(s.colorSpace=n),t[a]=s,s})}assignFinalMaterial(t){let a=t.geometry,o=t.material,n=a.attributes.tangent===void 0,r=a.attributes.color!==void 0,s=a.attributes.normal===void 0;if(t.isPoints){let l="PointsMaterial:"+o.uuid,u=this.cache.get(l);u||(u=new Z7,pg.prototype.copy.call(u,o),u.color.copy(o.color),u.map=o.map,u.sizeAttenuation=!1,this.cache.add(l,u)),o=u}else if(t.isLine){let l="LineBasicMaterial:"+o.uuid,u=this.cache.get(l);u||(u=new V7,pg.prototype.copy.call(u,o),u.color.copy(o.color),u.map=o.map,this.cache.add(l,u)),o=u}if(n||r||s){let l="ClonedMaterial:"+o.uuid+":";n&&(l+="derivative-tangents:"),r&&(l+="vertex-colors:"),s&&(l+="flat-shading:");let u=this.cache.get(l);u||(u=o.clone(),r&&(u.vertexColors=!0),s&&(u.flatShading=!0),n&&(u.normalScale&&(u.normalScale.y*=-1),u.clearcoatNormalScale&&(u.clearcoatNormalScale.y*=-1)),this.cache.add(l,u),this.associations.set(u,this.associations.get(o))),o=u}t.material=o}getMaterialType(){return G6}loadMaterial(t){let a=this,o=this.json,n=this.extensions,r=o.materials[t],s,l={},u=r.extensions||{},i=[];if(u[c0.KHR_MATERIALS_UNLIT]){let f=n[c0.KHR_MATERIALS_UNLIT];s=f.getMaterialType(),i.push(f.extendParams(l,r,a))}else{let f=r.pbrMetallicRoughness||{};if(l.color=new lu(1,1,1),l.opacity=1,Array.isArray(f.baseColorFactor)){let h=f.baseColorFactor;l.color.setRGB(h[0],h[1],h[2],Os),l.opacity=h[3]}f.baseColorTexture!==void 0&&i.push(a.assignTexture(l,"map",f.baseColorTexture,V1)),l.metalness=f.metallicFactor!==void 0?f.metallicFactor:1,l.roughness=f.roughnessFactor!==void 0?f.roughnessFactor:1,f.metallicRoughnessTexture!==void 0&&(i.push(a.assignTexture(l,"metalnessMap",f.metallicRoughnessTexture)),i.push(a.assignTexture(l,"roughnessMap",f.metallicRoughnessTexture))),s=this._invokeOne(function(h){return h.getMaterialType&&h.getMaterialType(t)}),i.push(Promise.all(this._invokeAll(function(h){return h.extendMaterialParams&&h.extendMaterialParams(t,l)})))}r.doubleSided===!0&&(l.side=z7);let c=r.alphaMode||dg.OPAQUE;if(c===dg.BLEND?(l.transparent=!0,l.depthWrite=!1):(l.transparent=!1,c===dg.MASK&&(l.alphaTest=r.alphaCutoff!==void 0?r.alphaCutoff:.5)),r.normalTexture!==void 0&&s!==P1&&(i.push(a.assignTexture(l,"normalMap",r.normalTexture)),l.normalScale=new K6(1,1),r.normalTexture.scale!==void 0)){let f=r.normalTexture.scale;l.normalScale.set(f,f)}if(r.occlusionTexture!==void 0&&s!==P1&&(i.push(a.assignTexture(l,"aoMap",r.occlusionTexture)),r.occlusionTexture.strength!==void 0&&(l.aoMapIntensity=r.occlusionTexture.strength)),r.emissiveFactor!==void 0&&s!==P1){let f=r.emissiveFactor;l.emissive=new lu().setRGB(f[0],f[1],f[2],Os)}return r.emissiveTexture!==void 0&&s!==P1&&i.push(a.assignTexture(l,"emissiveMap",r.emissiveTexture,V1)),Promise.all(i).then(function(){let f=new s(l);return r.name&&(f.name=r.name),Ps(f,r),a.associations.set(f,{materials:t}),r.extensions&&iu(n,f,r),f})}createUniqueName(t){let a=J7.sanitizeNodeName(t||"");return a in this.nodeNamesUsed?a+"_"+ ++this.nodeNamesUsed[a]:(this.nodeNamesUsed[a]=0,a)}loadGeometries(t){let a=this,o=this.extensions,n=this.primitiveCache;function r(l){return o[c0.KHR_DRACO_MESH_COMPRESSION].decodePrimitive(l,a).then(function(u){return V6(u,l,a)})}let s=[];for(let l=0,u=t.length;l<u;l++){let i=t[l],c=mH(i),f=n[c];if(f)s.push(f.promise);else{let h;i.extensions&&i.extensions[c0.KHR_DRACO_MESH_COMPRESSION]?h=r(i):h=V6(new R7,i,a),n[c]={primitive:i,promise:h},s.push(h)}}return Promise.all(s)}loadMesh(t){let a=this,o=this.json,n=this.extensions,r=o.meshes[t],s=r.primitives,l=[];for(let u=0,i=s.length;u<i;u++){let c=s[u].material===void 0?fH(this.cache):this.getDependency("material",s[u].material);l.push(c)}return l.push(a.loadGeometries(s)),Promise.all(l).then(function(u){let i=u.slice(0,u.length-1),c=u[u.length-1],f=[];for(let p=0,v=c.length;p<v;p++){let g=c[p],y=s[p],m,x=i[p];if(y.mode===kn.TRIANGLES||y.mode===kn.TRIANGLE_STRIP||y.mode===kn.TRIANGLE_FAN||y.mode===void 0)m=r.isSkinnedMesh===!0?new tH(g,x):new B7(g,x),m.isSkinnedMesh===!0&&m.normalizeSkinWeights(),y.mode===kn.TRIANGLE_STRIP?m.geometry=cg(m.geometry,sH):y.mode===kn.TRIANGLE_FAN&&(m.geometry=cg(m.geometry,rH));else if(y.mode===kn.LINES)m=new q7(g,x);else if(y.mode===kn.LINE_STRIP)m=new O7(g,x);else if(y.mode===kn.LINE_LOOP)m=new N7(g,x);else if(y.mode===kn.POINTS)m=new Y7(g,x);else throw new Error("THREE.GLTFLoader: Primitive mode unsupported: "+y.mode);Object.keys(m.geometry.morphAttributes).length>0&&pH(m,r),m.name=a.createUniqueName(r.name||"mesh_"+t),Ps(m,r),y.extensions&&iu(n,m,y),a.assignFinalMaterial(m),f.push(m)}for(let p=0,v=f.length;p<v;p++)a.associations.set(f[p],{meshes:t,primitives:p});if(f.length===1)return r.extensions&&iu(n,f[0],r),f[0];let h=new hg;r.extensions&&iu(n,h,r),a.associations.set(h,{meshes:t});for(let p=0,v=f.length;p<v;p++)h.add(f[p]);return h})}loadCamera(t){let a,o=this.json.cameras[t],n=o[o.type];if(!n){console.warn("THREE.GLTFLoader: Missing camera parameters.");return}return o.type==="perspective"?a=new Q7(U7.radToDeg(n.yfov),n.aspectRatio||1,n.znear||1,n.zfar||2e6):o.type==="orthographic"&&(a=new $7(-n.xmag,n.xmag,n.ymag,-n.ymag,n.znear,n.zfar)),o.name&&(a.name=this.createUniqueName(o.name)),Ps(a,o),Promise.resolve(a)}loadSkin(t){let a=this.json.skins[t],o=[];for(let n=0,r=a.joints.length;n<r;n++)o.push(this._loadNodeShallow(a.joints[n]));return a.inverseBindMatrices!==void 0?o.push(this.getDependency("accessor",a.inverseBindMatrices)):o.push(null),Promise.all(o).then(function(n){let r=n.pop(),s=n,l=[],u=[];for(let i=0,c=s.length;i<c;i++){let f=s[i];if(f){l.push(f);let h=new sv;r!==null&&h.fromArray(r.array,i*16),u.push(h)}else console.warn('THREE.GLTFLoader: Joint "%s" could not be found.',a.joints[i])}return new eH(l,u)})}loadAnimation(t){let a=this.json,o=this,n=a.animations[t],r=n.name?n.name:"animation_"+t,s=[],l=[],u=[],i=[],c=[];for(let f=0,h=n.channels.length;f<h;f++){let p=n.channels[f],v=n.samplers[p.sampler],g=p.target,y=g.node,m=n.parameters!==void 0?n.parameters[v.input]:v.input,x=n.parameters!==void 0?n.parameters[v.output]:v.output;g.node!==void 0&&(s.push(this.getDependency("node",y)),l.push(this.getDependency("accessor",m)),u.push(this.getDependency("accessor",x)),i.push(v),c.push(g))}return Promise.all([Promise.all(s),Promise.all(l),Promise.all(u),Promise.all(i),Promise.all(c)]).then(function(f){let h=f[0],p=f[1],v=f[2],g=f[3],y=f[4],m=[];for(let x=0,b=h.length;x<b;x++){let S=h[x],E=p[x],w=v[x],k=g[x],O=y[x];if(S===void 0)continue;S.updateMatrix&&S.updateMatrix();let V=o._createAnimationTracks(S,E,w,k,O);if(V)for(let M=0;M<V.length;M++)m.push(V[M])}return new M7(r,void 0,m)})}createNodeMesh(t){let a=this.json,o=this,n=a.nodes[t];return n.mesh===void 0?null:o.getDependency("mesh",n.mesh).then(function(r){let s=o._getNodeRef(o.meshCache,n.mesh,r);return n.weights!==void 0&&s.traverse(function(l){if(l.isMesh)for(let u=0,i=n.weights.length;u<i;u++)l.morphTargetInfluences[u]=n.weights[u]}),s})}loadNode(t){let a=this.json,o=this,n=a.nodes[t],r=o._loadNodeShallow(t),s=[],l=n.children||[];for(let i=0,c=l.length;i<c;i++)s.push(o.getDependency("node",l[i]));let u=n.skin===void 0?Promise.resolve(null):o.getDependency("skin",n.skin);return Promise.all([r,Promise.all(s),u]).then(function(i){let c=i[0],f=i[1],h=i[2];h!==null&&c.traverse(function(p){p.isSkinnedMesh&&p.bind(h,vH)});for(let p=0,v=f.length;p<v;p++)c.add(f[p]);return c})}_loadNodeShallow(t){let a=this.json,o=this.extensions,n=this;if(this.nodeCache[t]!==void 0)return this.nodeCache[t];let r=a.nodes[t],s=r.name?n.createUniqueName(r.name):"",l=[],u=n._invokeOne(function(i){return i.createNodeMesh&&i.createNodeMesh(t)});return u&&l.push(u),r.camera!==void 0&&l.push(n.getDependency("camera",r.camera).then(function(i){return n._getNodeRef(n.cameraCache,r.camera,i)})),n._invokeAll(function(i){return i.createNodeAttachment&&i.createNodeAttachment(t)}).forEach(function(i){l.push(i)}),this.nodeCache[t]=Promise.all(l).then(function(i){let c;if(r.isBone===!0?c=new S7:i.length>1?c=new hg:i.length===1?c=i[0]:c=new B6,c!==i[0])for(let f=0,h=i.length;f<h;f++)c.add(i[f]);if(r.name&&(c.userData.name=r.name,c.name=s),Ps(c,r),r.extensions&&iu(o,c,r),r.matrix!==void 0){let f=new sv;f.fromArray(r.matrix),c.applyMatrix4(f)}else r.translation!==void 0&&c.position.fromArray(r.translation),r.rotation!==void 0&&c.quaternion.fromArray(r.rotation),r.scale!==void 0&&c.scale.fromArray(r.scale);return n.associations.has(c)||n.associations.set(c,{}),n.associations.get(c).nodes=t,c}),this.nodeCache[t]}loadScene(t){let a=this.extensions,o=this.json.scenes[t],n=this,r=new hg;o.name&&(r.name=n.createUniqueName(o.name)),Ps(r,o),o.extensions&&iu(a,r,o);let s=o.nodes||[],l=[];for(let u=0,i=s.length;u<i;u++)l.push(n.getDependency("node",s[u]));return Promise.all(l).then(function(u){for(let c=0,f=u.length;c<f;c++)r.add(u[c]);let i=c=>{let f=new Map;for(let[h,p]of n.associations)(h instanceof pg||h instanceof D6)&&f.set(h,p);return c.traverse(h=>{let p=n.associations.get(h);p!=null&&f.set(h,p)}),f};return n.associations=i(r),r})}_createAnimationTracks(t,a,o,n,r){let s=[],l=t.name?t.name:t.uuid,u=[];Vi[r.path]===Vi.weights?t.traverse(function(h){h.morphTargetInfluences&&u.push(h.name?h.name:h.uuid)}):u.push(l);let i;switch(Vi[r.path]){case Vi.weights:i=C6;break;case Vi.rotation:i=F6;break;case Vi.position:case Vi.scale:i=L6;break;default:o.itemSize===1?i=C6:i=L6;break}let c=n.interpolation!==void 0?cH[n.interpolation]:q6,f=this._getArrayFromAccessor(o);for(let h=0,p=u.length;h<p;h++){let v=new i(u[h]+"."+Vi[r.path],a.array,f,c);n.interpolation==="CUBICSPLINE"&&this._createCubicSplineTrackInterpolant(v),s.push(v)}return s}_getArrayFromAccessor(t){let a=t.array;if(t.normalized){let o=Ug(a.constructor),n=new Float32Array(a.length);for(let r=0,s=a.length;r<s;r++)n[r]=a[r]*o;a=n}return a}_createCubicSplineTrackInterpolant(t){t.createInterpolant=function(o){let n=this instanceof F6?Ig:lv;return new n(this.times,this.values,this.getValueSize()/3,o)},t.createInterpolant.isInterpolantFactoryMethodGLTFCubicSpline=!0}};function xH(e,t,a){let o=t.attributes,n=new T7;if(o.POSITION!==void 0){let l=a.json.accessors[o.POSITION],u=l.min,i=l.max;if(u!==void 0&&i!==void 0){if(n.set(new hf(u[0],u[1],u[2]),new hf(i[0],i[1],i[2])),l.normalized){let c=Ug(pf[l.componentType]);n.min.multiplyScalar(c),n.max.multiplyScalar(c)}}else{console.warn("THREE.GLTFLoader: Missing min/max properties for accessor POSITION.");return}}else return;let r=t.targets;if(r!==void 0){let l=new hf,u=new hf;for(let i=0,c=r.length;i<c;i++){let f=r[i];if(f.POSITION!==void 0){let h=a.json.accessors[f.POSITION],p=h.min,v=h.max;if(p!==void 0&&v!==void 0){if(u.setX(Math.max(Math.abs(p[0]),Math.abs(v[0]))),u.setY(Math.max(Math.abs(p[1]),Math.abs(v[1]))),u.setZ(Math.max(Math.abs(p[2]),Math.abs(v[2]))),h.normalized){let g=Ug(pf[h.componentType]);u.multiplyScalar(g)}l.max(u)}else console.warn("THREE.GLTFLoader: Missing min/max properties for accessor POSITION.")}}n.expandByVector(l)}e.boundingBox=n;let s=new aH;n.getCenter(s.center),s.radius=n.min.distanceTo(n.max)/2,e.boundingSphere=s}function V6(e,t,a){let o=t.attributes,n=[];function r(s,l){return a.getDependency("accessor",s).then(function(u){e.setAttribute(l,u)})}for(let s in o){let l=Gg[s]||s.toLowerCase();l in e.attributes||n.push(r(o[s],l))}if(t.indices!==void 0&&!e.index){let s=a.getDependency("accessor",t.indices).then(function(l){e.setIndex(l)});n.push(s)}return H6.workingColorSpace!==Os&&"COLOR_0"in o&&console.warn(`THREE.GLTFLoader: Converting vertex colors from "srgb-linear" to "${H6.workingColorSpace}" not supported.`),Ps(e,t),xH(e,t,a),Promise.all(n).then(function(){return t.targets!==void 0?hH(e,t.targets,a):e})}import*as N1 from"three";var Wg="20z01i00000000041z01l006z01k0000000040000z01k00z01q000000003000000000z01iz01p00000000030000000000z035000000000003000000000z036000000000000200000z03a000000000003000000z03900000000000300000000z03a0000000030000000z03d000000320000z03d0006300z039000000000003000000z038000000000000400000z038000000000000400000z03800000000000040000z0390000000000005000z03a0000000000060z03c0000000008z03d00000000z03n01000z07m0z03u00z03s0z4ka0z01h0000000000410z01j007z01j000000000410z01l0z01r000000003000000z01kz01q00000000030000000000z03600000000003000000000z036000000000003000000z03800000000000020000000z038000000000000200000000z0390000000000200000000z03c0000000200000000z03d0002600z03d000000003020z039000000000000300000z038000000000000400000z03900000000000040000z03900000000000040000z03900000000000600z03b000000000070z03c000000000z03n10000z03t0z03rz03u000z03sz03vz4ka00z01g0000000000120000001z01f0063z01e00000000001200z01m0az01e0000000000130000000z01iz01o0000000000130000000z0390000000230000000z0370000000000130000000z0370000000000130000000z0370000000000130000000z0380000000001300000z03a000000000140z03d00000001151000z03800000000014000000z03800000000014000000z03800000000014000000z038000000000160000z03800000000016000z0390000000001700z039000000000170z03b0101000070z03c501z03uz03k007z03l006z03m06z03uz03uz03uz03uz03uz03uz03uz03uz03uz03uz03uz03uz03uz03uz03uz03uz03uz03uz03uz03uz03uz03uz03uz03uz03uz03uz03uz03uz03uz1g6002z01d0000000000120000000z01f0070z01g000000000001200z01l005z01i000000000022000z01m0z01o0000000002200000000z0370000000002200000000z0380000000023000000z03700000000002200000000z037000000000013000000z038000000000013000000z03800000000001300z03c0000000002z03j0000000023000000z03800000000024000000z03700000000024000000z0370000000002500000z03700000000026000z0390000000026000z0390000000001600z03a0000000001600z03b02100160z03j2z03uz03k007z03l006z03uz03uz03uz03uz03uz03uz03uz03uz03uz03uz03uz03uz03uz03uz03uz03uz03uz03uz03uz03uz03uz03uz03uz03uz03uz03uz03uz03uz03uz03uz1n2555222012012012000200000000000000000000000000000000000000000000000020z034z04k5040400200001000010000000000000000000000000000000000000100k000000000e00000000000000000710007000000000000000320910010008dv0004n000120j20001010j100000000000i00000000000000h00000000000000f100000000000000d000000000000000000c00000000000000000000000800000000000000000000000330000000000000000000000000102000000000000000000000000000002000000000000000000000000000002000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000010000000000000000000000000000000000000000000000d00000000a0006000000200a0081000110z01i005n0022n00100000j100000000000i0000000000000i0000000000000i00000000000000d000000000000000000c00000000000000000000190000000000000000000000070000000000000000000000000002100000000000000000000000000020000000000000000000000000000020000000000000000000000000000020000000000000010000000000000000000000000000000000000000000000000000000000000010000000000000000000000000000000000000000000000w0000000000300000700000000000510000000000000000000000a01006005vm510m0200102i00100000010i0000000000100h000000000000000f0000000000000000c0000000000000000000c000000000000000000000052000000000000000000000004010000000000000000000000060000000000000000000000000004000000000000000000000000000002000000000000000000000000000002000000000000000000000000000000000000000000000100000000000000000000000000000010000000000000000000000000000001000000000000000000000000000000010000l03000005100000010000100000000a001833u0m510m300101j00100000010j00000000010i00000000000000h000000000000000c0000000000000000000b000000000000000000000053000000000000000000000052000000000000000000000005010000000000000000000000000020000000000000000000000000001200000000000000000000000000000200000000000000000000000000000010000000000000000000000000000000000000000000000100000000000000000000000000000010000000000000000000000000000000y080000030000000300a000000000000000000fd0z040vv02703070402020000002030100400000000000000100200100020000000000000000003000000010000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000001000000000000000002000000000000000000000000000001000000000000000000000000000000100000000000400000000000000000000000060b010000000000000z01d0d0000bfdz04xvb48501060035100401000000000001030010030000000000000000003000000010000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000100000000000100000000000000000100000000000000000000000000000000000000000000100000000000000010000000000500070007000l000201140002006";function $6(e){let t=e.index.array,a=e.attributes.position.count,o=[];for(let c=0,f=-1;c<Wg.length;c++){let h=Wg[c];h==="z"&&(h=Wg.slice(c+1,c+4),c+=3),f+=parseInt(h,36)+1,o.push(f)}if(o[o.length-1]*3+2>=t.length)return e;let n=new Map,r=[],s=[],l=c=>(n.has(c)||(n.set(c,a+r.length),r.push(c)),n.get(c));for(let c of o)s.push(l(t[c*3]),l(t[c*3+2]),l(t[c*3+1]));let u=new N1.BufferGeometry;for(let c in e.attributes){let f=e.attributes[c],h=f.itemSize,p=new f.array.constructor((a+r.length)*h);p.set(f.array.subarray(0,a*h)),r.forEach((v,g)=>{for(let y=0;y<h;y++)p[(a+g)*h+y]=f.array[v*h+y]*(c==="normal"?-1:1)}),u.setAttribute(c,new N1.BufferAttribute(p,h,f.normalized))}let i=new Uint32Array(t.length+s.length);return i.set(t),i.set(s,t.length),u.setIndex(new N1.BufferAttribute(i,1)),u}import*as X6 from"three";var uv=new d,Q6=new d,gH=new X6.Quaternion,Y6={sh:null,findShaft(e){if(e.state.phase==="gone"||!e.Deform.tunnels.length)return null;let t=new d().copy(this.pos).sub(e.C).divideScalar(e.s),a=t.length(),o=a-6371;if(o>1500)return null;let n=null,r=1e9;for(let s of e.Deform.tunnels){let l=e.outw(new d(s.x,s.y,s.z)),u=e.outw(new d(s.ox||0,s.oy||0,s.oz||0)),i=t.clone().sub(u).dot(l),c=t.clone().sub(u).addScaledVector(l,-i),f=c.length(),h=Math.sqrt(Math.max(0,6371*6371-u.lengthSq())),p=!!s.core,v=Math.abs(i)<h&&o<0,g=this.sh&&this.sh.c===s&&this.sh.inside;if(v?!(g||f<s.rho)||p&&i>s.s1+s.rho:f>s.rho*.9+Math.max(0,o)*.4||p&&i>0||i*i<h*h*.25)continue;let y=f-(g?1e6:0);y<r&&(r=y,n={c:s,ax:l,o:u,k:i,side:c,d:f,L:h,core:p,inside:v,x:o,len:p?s.s1+h:2*h})}return n},shaftWay(e,t){let a=Math.sign(this.f.dot(e.ax))||1;if(e.inside)return t.copy(e.ax).multiplyScalar(a).addScaledVector(e.side,-.5/e.c.rho).normalize();let o=Math.sign(e.k),n=-o;return this.f.dot(e.ax)*n<0?null:t.copy(e.o).addScaledVector(e.ax,o*e.L*.97).sub(Q6.copy(e.o).addScaledVector(e.ax,e.k).add(e.side)).normalize()},holdInShaft(e,t){let a=Q6.copy(this.pos).sub(t.C).divideScalar(t.s),o=a.clone().sub(e.o).dot(e.ax),n=a.clone().sub(e.o).addScaledVector(e.ax,-o),r=n.length(),s=e.c.rho*.72;if(Math.abs(o)>e.L)return;let l=o,u=!1;if(r>s){n.multiplyScalar(s/r),u=!0;let i=n.clone().normalize(),c=this.f.dot(i);c>0&&(uv.copy(this.f).addScaledVector(i,-c),uv.lengthSq()<.05&&uv.copy(e.ax),this.q.premultiply(gH.setFromUnitVectors(this.f,uv.normalize())).normalize(),this.axes(),this.speed*=.97)}e.core&&o>e.c.s1-170&&(l=e.c.s1-170,u=!0,this.f.dot(e.ax)>0&&(this.speed=0)),u&&this.pos.copy(e.o).addScaledVector(e.ax,l).add(n).multiplyScalar(t.s).add(t.C)}};import*as X1 from"three";var $r={};j0($r,{aim:()=>ty,bump:()=>Jg,debug:()=>WH,events:()=>vu,grain:()=>Vs,group:()=>jo,leave:()=>j1,on:()=>W1,pick:()=>K1,placeOf:()=>Sv,riding:()=>UH,room:()=>ey,sentAt:()=>ry,settle:()=>ny,shoot:()=>ay,stand:()=>oy,thick:()=>jr,throwOne:()=>sy,update:()=>Zg,warm:()=>BH});import*as mt from"three";import{Quaternion as jg}from"three";var eT=Math.PI*2,tT=new d(0,0,1),je={t:0,rate:1,to:null,nod:0,show:!1,get jd(){return Do+this.t},get skyAngle(){return-Va(this.jd)}},Ni=new d,fv=new d,cu=new d,Z6=new jg,q1=new jg,uu=new jg,Kg=Ht.map(e=>({C:e.C.clone(),Q:e.Q.clone()})),yH={},hv=(e,t)=>{let a=Do+e,o=go("earth",a,yH);return t.set(-o.x,-o.y,-o.z).applyAxisAngle(tT,-Va(a))};function aT(e){let t=e.clone().multiplyScalar(Ae.R),a=new d,o=new d,n=s=>(hv(s,a),a1(Do+s,0,o),Math.atan2(a.x*o.y-a.y*o.x,a.x*o.x+a.y*o.y)),r=n(je.t+.15);for(let s=je.t+.65;s<je.t+1500;s+=.5){let l=n(s);if(r<0&&l>=0&&l<1){let u=0,i=9;for(let c=-.8;c<=.3;c+=.002){if(hv(s+c,a).sub(t).normalize(),a.dot(e)<.36)continue;a1(Do+s+c,0,o).sub(t);let f=o.length();if(o.divideScalar(f),d0.R/f<ra/kl*1.022)continue;let h=Math.abs(o.x*a.y-o.y*a.x);h<i&&(i=h,u=s+c)}if(i<.0012&&u>je.t+.12){let c=0;for(let f=0;f<14;f++)hv(u,a).sub(t).normalize(),a1(Do+u,c,o).sub(t),o.normalize(),c+=Math.asin(a.z)-Math.asin(o.z);return{t:u,nod:c}}}r=l}return null}var wH=new d,cv=0;function J6(e,t,a){let o=Do+t;return e===Ae?hv(t,a).normalize():(Mi(o,0),a.copy(Nt).sub(e.C).applyQuaternion(e.Qi).normalize(),a)}var bH=e=>{let t=e.name==="comet"?.5:km(e.name),a=e===d0||!Ah(e.name)?.98565:.9856076686/Math.pow(zh(e.name),1.5);return Math.min(400,360/Math.max(.001,Math.abs(t-a)))};function oT(e,t,a,o){let n=wH,r=bH(e),s=480,l=null,u=J6(e,je.t+.01*r,n).dot(t),i=0,c=-9;for(let f=1;f<=s;f++){let h=je.t+r*(.01+f/s*1.04),p=J6(e,h,n).dot(t),v=p*(a>0?1:-1);if(v>c&&(c=v,i=h),o?u<a&&p>=a:u>a&&p<=a){l=h;break}u=p}return Mi(je.jd,je.nod),l===null?i:l}function pv(e,t,a){je.to={from:je.t,t:e,k:0,secs:t,then:a,back:je.rate},je.show=!1}function nT(e,t){let a=Math.atan2(t.y,t.x),o=Math.atan2(e.sun.y,e.sun.x);return((12+(km(e.name)<0?-1:1)*(a-o)*24/eT)%24+24)%24}var EH=e=>2*Math.acos(L(Math.abs(e.w),0,1));function rT(e,t,a,o){let n=je.t;if(je.to){let i=je.to;i.k=Math.min(1,i.k+e/i.secs);let c=q(0,1,i.k);je.t=i.from+(i.t-i.from)*c,i.nod!==void 0&&(je.nod=i.nod0+(i.nod-i.nod0)*c),i.k>=1&&(je.to=null,i.then&&i.then())}else je.t+=e*je.rate/86400;if(je.show){let i=MH();je.rate=24+340*q(7e-4,.006,i),(i>.03||je.to)&&(je.show=!1,je.rate=1)}let r=je.t-n,s=t.at;if(r||je.fresh!==1){je.fresh=1;let i=-((Va(je.jd)-Va(Do+n))%eT);Ht.forEach((f,h)=>{Kg[h].C.copy(f.C),Kg[h].Q.copy(f.Q)}),Mi(je.jd,je.nod),i&&!bt.star&&o.turn(i),bt.star?cv+=i:cv&&(o.turn(cv),cv=0);let c=Kg[Ht.indexOf(s)];if(q1.setFromAxisAngle(tT,i),c&&s!==Xe&&s.sys===void 0&&!s.far&&!bt.star){uu.copy(s.Q).multiply(Z6.copy(c.Q).invert()),s.star&&uu.copy(q1);let f=t.landed?0:s.star?1:q(.012,.08,t.alt/s.R);f>0&&(EH(Z6.copy(q1).multiply(uu.clone().invert()))<1?uu.slerp(q1,f):f>.5&&uu.copy(q1)),fv.copy(s.C).sub(c.C),t.carried(s,c.C,fv,uu);for(let h of Rr)h(c.C,fv,uu)}if(a){let f=a.w,h=km(f.name);a.orbit.yaw-=h*r*Math.PI/180}}let l=Ae.light.uOcc.value,u=d0.light.uOcc.value;return l.set(d0.C.x,d0.C.y,d0.C.z,d0.state.phase==="gone"?0:d0.R),d0.toLocal(Ae.C,cu),u.set(cu.x,cu.y,cu.z,Ae.state.phase==="gone"?0:Ae.R/d0.s),d0.light.uRed.value.set(.1,.026,.012),r}var MH=()=>Math.acos(L(Ni.copy(d0.C).sub(Q).normalize().dot(cu.copy(Nt).sub(Q).normalize()),-1,1));function mv(e,t){return e.light?qm(e,e.toLocal(t,Ni),e.sun):1}var nn={k:0,dir:new d,grow:1};function sT(e,t){if(!F.big)return nn.k=0,nn.grow=1,nn;Ni.subVectors(d0.C,Q);let a=Ni.length();Ni.divideScalar(a);let o=L(Ni.dot(at),-1,1),n=Math.acos(o),r=(1-q(4e4,16e4,Q.length()))*q(6e4,2e5,a);if(nn.k=r*Math.exp(-n/.22),nn.k<.002||n<1e-9)return nn.grow=1,nn.dir.set(0,0,0),nn;let s=n+.12*(1-Math.exp(-n/.015))*nn.k,l=fv.crossVectors(at,Ni).normalize();return cu.copy(at).applyAxisAngle(l,s),nn.dir.copy(cu).sub(Ni).multiplyScalar(a),nn.grow=1+(Math.max(1,e*1.13/Math.max(t,1e-6))-1)*Math.min(1,nn.k*1.25),nn}var iT=()=>new Date(C4(je.jd)),lT=()=>R3(Date.now())-Do;function fu(e=1){let t=e>>>0||1,a=()=>{t=t+1831565813>>>0;let o=t;return o=Math.imul(o^o>>>15,o|1),o^=o+Math.imul(o^o>>>7,o|61),((o^o>>>14)>>>0)/4294967296};return a.range=(o,n)=>o+(n-o)*a(),a.signed=()=>a()*2-1,a.unitVec=()=>{let o=a.signed(),n=a()*Math.PI*2,r=Math.sqrt(1-o*o);return[r*Math.cos(n),o,r*Math.sin(n)]},a}var Te={add:(e,t)=>[e[0]+t[0],e[1]+t[1],e[2]+t[2]],sub:(e,t)=>[e[0]-t[0],e[1]-t[1],e[2]-t[2]],mul:(e,t)=>[e[0]*t,e[1]*t,e[2]*t],dot:(e,t)=>e[0]*t[0]+e[1]*t[1]+e[2]*t[2],cross:(e,t)=>[e[1]*t[2]-e[2]*t[1],e[2]*t[0]-e[0]*t[2],e[0]*t[1]-e[1]*t[0]],len:e=>Math.hypot(e[0],e[1],e[2]),norm:e=>{let t=Math.hypot(e[0],e[1],e[2])||1;return[e[0]/t,e[1]/t,e[2]/t]},lerp:(e,t,a)=>[e[0]+(t[0]-e[0])*a,e[1]+(t[1]-e[1])*a,e[2]+(t[2]-e[2])*a],dist:(e,t)=>Math.hypot(e[0]-t[0],e[1]-t[1],e[2]-t[2]),rot:(e,t,a)=>{let o=Math.cos(a),n=Math.sin(a),r=t[0]*e[0]+t[1]*e[1]+t[2]*e[2],s=[t[1]*e[2]-t[2]*e[1],t[2]*e[0]-t[0]*e[2],t[0]*e[1]-t[1]*e[0]];return[e[0]*o+s[0]*n+t[0]*r*(1-o),e[1]*o+s[1]*n+t[1]*r*(1-o),e[2]*o+s[2]*n+t[2]*r*(1-o)]},perp:e=>{let t=Math.abs(e[1])<.9?[0,1,0]:[1,0,0],a=[e[1]*t[2]-e[2]*t[1],e[2]*t[0]-e[0]*t[2],e[0]*t[1]-e[1]*t[0]],o=Math.hypot(a[0],a[1],a[2])||1;return[a[0]/o,a[1]/o,a[2]/o]}};var dv={"Broadleaf (oak)":{mode:"sc",seed:7,attractors:1400,crownShape:"ellipsoid",crownRadius:3.2,crownHeight:4.2,hollow:.45,trunkHeight:2.2,influence:1.6,kill:.42,step:.2,tropism:.02,jitter:.2,twigRadius:.012,thickness:1,flare:.8,radialSegs:12,leaves:!0,crossedCards:!0,normalBlend:.75,simplify:4,maxIter:220,maxNodes:9e3,pipeExp:2.3,barkTexWorld:1,ao:.75,leafTintVar:.25,leavesPerNode:2,leafAngle:50,leafAspect:1,lean:0,stems:1,leafSize:.36,leafDensity:.5,leafMaxRadius:.03,leafDroop:.1,gnarl:.12,leafStyle:"broadleaf",barkStyle:"oak",leafHue:105},"Autumn maple":{mode:"sc",seed:31,attractors:1300,crownShape:"ellipsoid",crownRadius:2.8,crownHeight:4.4,hollow:.4,trunkHeight:2,influence:1.5,kill:.4,step:.2,tropism:.03,jitter:.22,twigRadius:.012,thickness:1,flare:.8,radialSegs:12,leaves:!0,crossedCards:!0,normalBlend:.75,simplify:4,maxIter:220,maxNodes:9e3,pipeExp:2.3,barkTexWorld:1,ao:.75,leavesPerNode:2,leafAngle:50,leafAspect:1,lean:0,gnarl:0,stems:1,leafSize:.34,leafDensity:.5,leafMaxRadius:.03,leafDroop:.05,leafTintVar:.9,leafStyle:"maple",barkStyle:"oak",leafHue:24},"Birch (tall)":{mode:"sc",seed:21,attractors:900,crownShape:"heart",crownRadius:1.7,crownHeight:5.5,hollow:.3,trunkHeight:3.2,influence:1.3,kill:.36,step:.18,tropism:-.06,jitter:.25,leaves:!0,crossedCards:!0,normalBlend:.75,simplify:4,maxIter:220,maxNodes:9e3,barkTexWorld:1,ao:.75,leafTintVar:.25,leavesPerNode:2,leafAngle:50,leafAspect:1,gnarl:0,stems:1,twigRadius:.008,thickness:.8,flare:.4,radialSegs:10,leafSize:.24,leafDensity:.55,leafMaxRadius:.022,leafDroop:.35,pipeExp:2.5,lean:.12,leafStyle:"broadleaf",barkStyle:"birch",leafHue:95},"Weeping willow":{mode:"sc",seed:12,attractors:1100,crownShape:"umbrella",crownRadius:3,crownHeight:3.2,hollow:.5,trunkHeight:2.4,influence:1.5,kill:.4,step:.2,tropism:-.1,jitter:.2,twigRadius:.012,thickness:1,radialSegs:12,leaves:!0,crossedCards:!0,simplify:4,maxIter:220,maxNodes:9e3,pipeExp:2.3,barkTexWorld:1,ao:.75,leafTintVar:.25,leafAngle:50,lean:0,stems:1,leafSize:1.1,leafDensity:.55,leafMaxRadius:.03,leafHang:!0,leafAspect:.32,leavesPerNode:2,normalBlend:.85,gnarl:.18,flare:1,leafStyle:"willow",barkStyle:"oak",leafHue:88},Conifer:{mode:"sc",seed:3,attractors:1600,crownShape:"cone",crownRadius:2.2,crownHeight:7,hollow:0,trunkHeight:.8,influence:1.1,kill:.3,step:.16,tropism:-.12,jitter:.12,leaves:!0,crossedCards:!0,simplify:4,barkTexWorld:1,ao:.75,leavesPerNode:2,lean:0,gnarl:0,stems:1,twigRadius:.008,thickness:1.2,flare:.5,radialSegs:10,leafSize:.5,leafDensity:.7,leafMaxRadius:.025,leafDroop:.35,leafAngle:20,leafAspect:.85,normalBlend:.8,maxIter:300,maxNodes:12e3,pipeExp:2.2,leafStyle:"needle",barkStyle:"pine",leafHue:130,leafTintVar:.12},"L-system: ABOP tree":{mode:"ls",seed:5,axiom:"FFFA",rules:`A=[&FL!A]/////[&FL!A]///////[&FL!A]
F=S/////F
S=F`,iterations:6,angle:22.5,stepLen:.2,lengthDecay:.86,jitter:6,tropism:-.03,thickness:1,leaves:!0,crossedCards:!0,normalBlend:.75,maxIter:220,barkTexWorld:1,ao:.75,leafTintVar:.25,leavesPerNode:2,leafAngle:50,leafAspect:1,lean:0,gnarl:0,stems:1,twigRadius:.01,flare:.6,radialSegs:10,leafSize:.32,leafDensity:.55,leafMaxRadius:.03,leafDroop:.15,simplify:3,pipeExp:2.2,maxNodes:6e4,leafStyle:"broadleaf",barkStyle:"oak",leafHue:110},"Rounded shrub":{mode:"sc",seed:11,attractors:900,crownShape:"dome",crownRadius:1.1,crownHeight:1.5,hollow:.45,trunkHeight:.12,influence:.8,kill:.2,step:.08,tropism:.02,jitter:.3,thickness:1,leaves:!0,crossedCards:!0,normalBlend:.75,maxIter:220,pipeExp:2.3,ao:.75,leafTintVar:.25,leavesPerNode:2,leafAngle:50,leafAspect:1,lean:0,gnarl:0,twigRadius:.005,flare:.1,radialSegs:7,simplify:5,maxNodes:9e3,barkTexWorld:.4,leafSize:.2,leafDensity:.65,leafMaxRadius:.018,leafDroop:.05,stems:5,stemSpread:.12,stemLean:.9,leafStyle:"broadleaf",barkStyle:"smooth",leafHue:115},"Boxwood hedge":{mode:"sc",seed:4,attractors:1500,crownShape:"box",crownRadius:.9,crownHeight:1.2,hollow:0,trunkHeight:.08,influence:.6,kill:.16,step:.07,tropism:0,jitter:.35,thickness:1,leaves:!0,crossedCards:!0,maxIter:220,pipeExp:2.3,ao:.75,leafAngle:50,leafAspect:1,lean:0,gnarl:0,twigRadius:.004,flare:.05,radialSegs:6,simplify:6,maxNodes:12e3,barkTexWorld:.3,leafSize:.13,leafDensity:.75,leafMaxRadius:.014,leavesPerNode:3,normalBlend:.85,stems:6,stemSpread:.25,stemLean:.5,leafStyle:"small",barkStyle:"smooth",leafHue:120,leafTintVar:.15},"Flowering bush":{mode:"sc",seed:19,attractors:900,crownShape:"dome",crownRadius:1,crownHeight:1.4,hollow:.4,trunkHeight:.1,influence:.8,kill:.2,step:.08,tropism:.03,jitter:.3,thickness:1,leaves:!0,crossedCards:!0,normalBlend:.75,maxIter:220,pipeExp:2.3,ao:.75,leafTintVar:.25,leavesPerNode:2,leafAngle:50,leafAspect:1,lean:0,gnarl:0,twigRadius:.005,flare:.1,radialSegs:7,simplify:5,maxNodes:9e3,barkTexWorld:.4,leafSize:.22,leafDensity:.6,leafMaxRadius:.018,stems:4,stemSpread:.1,stemLean:.8,flowerRatio:.3,leafStyle:"flowering",barkStyle:"smooth",leafHue:110,flowerHue:330},"Fern clump":{mode:"ls",seed:2,axiom:"[&&X]/////[&&X]/////[&&&X]/////[&&X]/////[&&X]/////[&X]",rules:`X=F+[[X]-X]-F[-FX]+X
F=FF`,iterations:4,angle:25,stepLen:.045,lengthDecay:.95,jitter:5,tropism:.015,thickness:1,leaves:!0,maxIter:220,ao:.75,lean:0,gnarl:0,stems:1,twigRadius:.003,flare:0,radialSegs:5,leafSize:.13,leafDensity:.55,leafMaxRadius:.008,crossedCards:!1,normalBlend:.5,leafAngle:70,leafAspect:.8,leavesPerNode:2,simplify:6,pipeExp:2.4,barkTexWorld:.3,maxNodes:6e4,leafStyle:"fern",barkStyle:"smooth",leafHue:105,leafTintVar:.15}},$g={mode:"sc",trunkHeight:.1,stems:5,stemSpread:.12,stemLean:.8,twigRadius:.005,flare:.1,radialSegs:7,simplify:5,maxNodes:9e3,barkTexWorld:.4,barkStyle:"smooth",hollow:.4,influence:.8,kill:.2,step:.08,jitter:.3,tropism:.02},An=e=>({...dv["Rounded shrub"],...$g,...e});Object.assign(dv,{Juniper:An({seed:41,attractors:1200,crownShape:"dome",crownRadius:1.3,crownHeight:1.1,hollow:.2,stems:7,stemLean:1.2,tropism:-.02,leafStyle:"needle",leafHue:150,leafSize:.3,leafDensity:.75,leafAngle:20,leafAspect:.85,leafTintVar:.1,leafMaxRadius:.018,barkStyle:"pine"}),Hydrangea:An({seed:23,attractors:900,crownShape:"dome",crownRadius:1,crownHeight:1.2,stems:8,leafStyle:"hydrangea",leafHue:112,leafSize:.3,leafDensity:.5,leafMaxRadius:.02,flowerRatio:.28,flowerHue:215}),Holly:An({seed:8,attractors:1100,crownShape:"cone",crownRadius:.9,crownHeight:1.8,hollow:0,stems:3,stemLean:.3,leafStyle:"holly",leafHue:125,leafSize:.2,leafDensity:.7,leafMaxRadius:.016,flowerRatio:.15,flowerHue:358,leafTintVar:.1}),Blueberry:An({seed:15,attractors:800,crownShape:"dome",crownRadius:.8,crownHeight:.9,stems:6,gnarl:.15,leafStyle:"berry",leafHue:105,leafSize:.18,leafDensity:.6,leafMaxRadius:.014,flowerRatio:.22,flowerHue:228}),"Rose bush":An({seed:27,attractors:850,crownShape:"umbrella",crownRadius:1.1,crownHeight:1.3,stems:6,stemLean:1.5,tropism:-.06,leafStyle:"flowering",leafHue:115,leafSize:.2,leafDensity:.55,leafMaxRadius:.016,flowerRatio:.3,flowerHue:352}),"Sage scrub":An({seed:33,attractors:700,crownShape:"dome",crownRadius:1.2,crownHeight:.8,hollow:.3,stems:9,stemLean:1.4,gnarl:.3,barkStyle:"oak",leafStyle:"sage",leafHue:95,leafSize:.22,leafDensity:.6,leafMaxRadius:.016,leafTintVar:.12,ao:.6}),Azalea:An({seed:52,attractors:1e3,crownShape:"dome",crownRadius:.9,crownHeight:1,hollow:.35,stems:6,leafStyle:"flowering",leafHue:118,leafSize:.17,leafDensity:.7,leafMaxRadius:.015,leavesPerNode:3,flowerRatio:.5,flowerHue:318})});var Oo=e=>({...dv["Broadleaf (oak)"],mode:"rec",treeType:"deciduous",levels:3,stems:1,lean:0,forceDir:[0,1,0],force:.01,trellis:{on:!1},simplify:2,...e}),uT=e=>({on:!0,show:!0,flatten:.6,z:-.12,width:3.2,height:2.6,spacing:.5,strength:.07,maxDist:1.4,radius:.018,...e});Object.assign(dv,{"Ash (recursive)":Oo({seed:12,lengths:[4.5,3,1.3,.45],children:[8,5,4],angles:[0,55,50,40],starts:[0,.45,.3,.2],gnarls:[.03,.08,.12,.15],sections:[10,7,5,3],leafSize:.32,leafDensity:.55,leafMaxRadius:.028}),"Aspen (recursive)":Oo({seed:5,lengths:[8,2,.9,.3],children:[16,4,3],angles:[0,40,45,40],starts:[0,.5,.25,.2],gnarls:[.02,.1,.14,.15],sections:[14,6,4,3],barkStyle:"aspen",leafHue:85,leafSize:.26,leafMaxRadius:.024,pipeExp:2.5}),"Pine (evergreen recursive)":Oo({seed:9,treeType:"evergreen",levels:2,lengths:[9,3.2,.7],children:[44,7],angles:[0,100,45],starts:[0,.25,.1],gnarls:[.015,.05,.1],sections:[16,6,3],force:-.004,leafStyle:"needle",barkStyle:"pine",leafHue:140,leafSize:.34,leafDensity:.7,leafAngle:25,leafMaxRadius:.03,leafTintVar:.12}),"Norway spruce (drop + climb)":Oo({seed:31,treeType:"evergreen",levels:2,lengths:[10,3.4,.8],children:[48,8],angles:[0,95,50],starts:[0,.2,.15],gnarls:[.01,.04,.1],sections:[16,8,3],force:0,droop:.9,climb:.8,leafStyle:"needle",barkStyle:"pine",leafHue:135,leafSize:.34,leafDensity:.7,leafAngle:25,leafMaxRadius:.03,leafTintVar:.12}),"Coast redwood":Oo({seed:41,treeType:"evergreen",levels:2,lengths:[16,3,.7],children:[60,6],angles:[0,95,45],starts:[0,.35,.15],gnarls:[.01,.05,.1],sections:[20,6,3],droop:.4,climb:.3,barkStyle:"redwood",leafStyle:"needle",leafHue:128,leafSize:.4,leafDensity:.6,leafAngle:25,leafMaxRadius:.035,pipeExp:2,twigRadius:.014}),Eucalyptus:Oo({seed:43,lengths:[7,3.5,1.4,.5],children:[7,4,4],angles:[0,35,45,40],starts:[0,.5,.3,.2],gnarls:[.05,.1,.12,.15],sections:[12,7,5,3],force:.008,barkStyle:"eucalyptus",leafStyle:"willow",leafHue:150,leafTintVar:.2,leafSize:.3,leafDensity:.45,leafMaxRadius:.025}),"London plane":Oo({seed:47,lengths:[5,3.6,1.6,.5],children:[7,5,4],angles:[0,50,48,40],starts:[0,.4,.3,.2],gnarls:[.04,.09,.12,.15],sections:[10,8,5,3],force:.01,barkStyle:"plane",leafStyle:"maple",leafHue:95,leafSize:.38,leafDensity:.5,leafMaxRadius:.03}),"European beech":Oo({seed:53,lengths:[5.5,3.2,1.4,.5],children:[9,5,4],angles:[0,50,45,45],starts:[0,.35,.25,.2],gnarls:[.02,.06,.1,.12],sections:[10,8,5,3],force:.004,droop:.25,barkStyle:"beech",leafStyle:"broadleaf",leafHue:100,leafSize:.28,leafDensity:.6,leafMaxRadius:.026}),"Cork oak":Oo({seed:59,lengths:[3,3.2,1.5,.45],children:[6,5,4],angles:[0,60,55,45],starts:[0,.6,.3,.2],gnarls:[.08,.14,.16,.16],sections:[8,8,5,3],force:.006,barkStyle:"cork",leafStyle:"small",leafHue:112,leafSize:.24,leafDensity:.6,leafMaxRadius:.024,pipeExp:2.1}),"Shagbark hickory":Oo({seed:61,lengths:[6.5,3,1.3,.45],children:[8,5,4],angles:[0,45,45,40],starts:[0,.45,.3,.2],gnarls:[.03,.08,.12,.14],sections:[12,7,5,3],force:.01,barkStyle:"shagbark",leafStyle:"broadleaf",leafHue:90,leafSize:.32,leafDensity:.5,leafMaxRadius:.028}),"Wind-swept cypress":Oo({seed:17,lengths:[4,2.4,1,.35],children:[9,5,3],angles:[0,45,45,40],starts:[0,.3,.2,.2],gnarls:[.06,.12,.15,.15],sections:[10,7,5,3],forceDir:[1,.15,.2],force:.03,lean:.25,leafStyle:"needle",barkStyle:"pine",leafHue:135,leafSize:.3,leafDensity:.7,leafAngle:25}),"Weeping cherry (recursive)":Oo({seed:23,barkStyle:"cherry",lengths:[2.6,2.6,1.6,.6],children:[7,6,5],angles:[0,50,40,30],starts:[0,.5,.2,.2],gnarls:[.04,.08,.1,.1],sections:[8,8,7,4],force:-.035,leafStyle:"flowering",flowerRatio:.55,flowerHue:335,leafHue:110,leafSize:.26,barkHue:28}),"Espalier pear (trellis)":Oo({seed:4,lengths:[2.4,1.6,.6,.25],children:[9,4,3],angles:[0,72,60,50],starts:[0,.2,.2,.2],gnarls:[.02,.04,.1,.12],sections:[10,9,5,3],force:0,trellis:uT({}),leafSize:.22,leafDensity:.6,leafMaxRadius:.02,twigRadius:.008}),"EZ bush (recursive)":Oo({...$g,mode:"rec",canopy:"cards",leafFill:.4,seed:8,stems:5,stemSpread:.1,stemLean:.7,lengths:[.9,.7,.35,.12],children:[4,3,2],angles:[0,35,55,50],starts:[0,.3,.25,.2],gnarls:[.06,.1,.14,.15],sections:[6,5,4,3],force:.006,leafSize:.18,leafDensity:.7,leafMaxRadius:.016,leavesPerNode:2,sprig:{n:7,shape:"ovate",len:.3}}),"Climbing rose (trellis)":Oo({...$g,mode:"rec",canopy:"cards",seed:14,stems:3,stemSpread:.08,stemLean:.25,lengths:[1.6,.8,.35,.12],children:[6,4,3],angles:[0,55,50,45],starts:[0,.2,.2,.2],gnarls:[.05,.08,.12,.12],sections:[9,6,4,3],force:0,trellis:uT({width:1.6,height:2,spacing:.4,z:-.1,strength:.09,maxDist:1,radius:.012}),leafStyle:"flowering",flowerRatio:.4,flowerHue:350,leafSize:.15,leafDensity:.65,leafMaxRadius:.012}),Hazel:An({canopy:"cards",leafFill:.35,seed:61,attractors:900,crownShape:"ellipsoid",crownRadius:.9,crownHeight:1.6,stems:6,stemLean:.9,leafSize:.4,leafDensity:.35,leavesPerNode:1,leafHue:95,sprig:{n:7,shape:"ovate",len:.32,spread:55}}),Salal:An({canopy:"cards",seed:62,attractors:800,crownShape:"dome",crownRadius:.8,crownHeight:1,stems:5,leafSize:.28,leafDensity:.4,leavesPerNode:1,leafHue:118,sprig:{n:8,shape:"ovate",len:.3,spread:55}}),Rosemary:An({canopy:"cards",seed:63,attractors:900,crownShape:"ellipsoid",crownRadius:.55,crownHeight:.85,stems:8,stemLean:.5,tropism:.05,leafSize:.22,leafDensity:.45,leavesPerNode:1,leafHue:120,leafTintVar:.1,sprig:{n:16,shape:"lance",len:.16,spread:45,opposite:!0,flowers:{n:6,size:.08,hue:230}}}),"Thorn scrub":An({canopy:"cards",seed:64,attractors:700,crownShape:"umbrella",crownRadius:1,crownHeight:1.2,stems:4,stemLean:1,gnarl:.25,jitter:.5,leafSize:.34,leafDensity:.35,leavesPerNode:1,leafHue:78,barkStyle:"oak",sprig:{n:6,shape:"bipinnate",len:.3,spread:55}}),"Creosote bush":An({canopy:"cards",seed:65,attractors:800,crownShape:"dome",crownRadius:.9,crownHeight:1.2,stems:7,stemLean:1.1,leafSize:.24,leafDensity:.45,leavesPerNode:1,leafHue:82,leafTintVar:.2,sprig:{n:14,shape:"elliptic",len:.12,spread:50,flowers:{n:4,size:.08,hue:52}}})});var v0=12,Ro=v0*3;function qi(e,t,a,o){let n=Math.imul(e,374761393)+Math.imul(t,668265263)+Math.imul(a,1274126177)+Math.imul(o,1442695041)|0;return n=Math.imul(n^n>>>13,1274126177),n^=n>>>16,(n>>>0)/4294967296}function mf(e,t,a,o){let n=Math.floor(e),r=Math.floor(t),s=Math.floor(a),l=e-n,u=t-r,i=a-s,c=l*l*(3-2*l),f=u*u*(3-2*u),h=i*i*(3-2*i),p=(v,g,y)=>v+(g-v)*y;return p(p(p(qi(n,r,s,o),qi(n+1,r,s,o),c),p(qi(n,r+1,s,o),qi(n+1,r+1,s,o),c),f),p(p(qi(n,r,s+1,o),qi(n+1,r,s+1,o),c),p(qi(n,r+1,s+1,o),qi(n+1,r+1,s+1,o),c),f),h)}function hu(e,t,a,o,n){let r=.5,s=0,l=0;for(let u=0;u<o;u++)s+=r*mf(e,t,a,n+u*131),l+=r,r*=.5,e*=2.03,t*=2.03,a*=2.03;return s/l}var I1=(e,t,a)=>{let o=Math.min(1,Math.max(0,(a-e)/(t-e)));return o*o*(3-2*o)},SH=(e,t,a)=>{let o=Math.max(a-Math.abs(e-t),0)/a;return Math.min(e,t)-o*o*a*.25};function Qg(e){if(TH.includes(e.form))return HH(e);let t=fu((e.seed|0)*7919+13),a=[],o=Math.round(e.facets);for(let m=0;m<o;m++){let x=t.unitVec();a.push([x[0],x[1],x[2],1-e.cut*t.range(.12,.6)])}let n=.02+.3*(1-e.sharp),r=e.seed|0,s=1+e.elong,l=1-.6*e.flat,u=(m,x,b)=>{let S=1+e.lumps*1.1*(hu(m*1.4+9.1,x*1.4+3.7,b*1.4+5.3,3,r)-.5);for(let E of a){let w=m*E[0]+x*E[1]+b*E[2];w>.05&&(S=SH(S,Math.min(3,E[3]/w),n))}return S*=1+e.rough*(.45*(hu(m*4.2,x*4.2,b*4.2,4,r+50)-.5)+.12*(hu(m*15,x*15,b*15,2,r+90)-.5)),S},i=e.form||"boulder",c=e.curve??1,f=(m,x,b)=>m+(x-m)*b,h={boulder:[s,l,1],slab:[1.25*s,.42*l/c,1.1],cliff:[3,2.1*c,.7],canyon:[3.3,2.5*c,.62],tilted:[2.6*s,.42,1.9],spire:[.7,2.6*c,.7],hoodoo:[.8,2.1*c,.8],arch:[3,.62,.72],horn:[.62,2.6,.62]}[i]||[s,l,1],p={cliff:6,canyon:7,tilted:5}[i]||0,v=m=>{let x=u(m[0],m[1],m[2]);return p&&(x*=Math.min(1.75,1/Math.pow(Math.abs(m[0])**p+Math.abs(m[1])**p+Math.abs(m[2])**p,1/p))),[m[0]*x*h[0],m[1]*x*h[1],m[2]*x*h[2]]},g=m=>{if(i==="cliff"||i==="canyon"){let x=m[1]/h[1],b=Math.max(0,m[2]/h[2]),S=i==="canyon"?7:4,E=(x+1)*S+.6*(mf(m[0]*1.3,m[1]*.4,3.1,r+7)-.5),w=E-Math.floor(E),k=Math.floor(E)+I1(i==="canyon"?.82:.7,1,w),O=(i==="canyon"?.42:.34)*h[2]*(k-E+.5)*(.6+.8*mf(m[0]*.9,Math.floor(E),1.7,r+8)),V=(i==="canyon"?.2:.3)*h[2]*I1(.55,.9,mf(m[0]*2.6+.8*mf(m[1],0,0,r+9),m[1]*.25,5.3,r+10)),M=1+.55*I1(-.55,-1,x),T=-.16*(x+1)*h[2];return[m[0]*(1+.08*I1(-.6,-1,x)),m[1],(m[2]+b*(O-V))*(m[2]>0?M:1)+T]}if(i==="tilted"){let x=Math.max(0,m[1]/h[1]),b=m[2]/h[2]*2.5+.5*(mf(m[0]*1.2,0,2.2,r+11)-.5),S=b-Math.floor(b),E=m[1]+x*.5*h[1]*(Math.floor(b)+I1(.75,1,S)-b),w=.42*c,k=.14*c,O=Math.cos(w),V=Math.sin(w),M=E*O-m[2]*V,T=E*V+m[2]*O;return[m[0]*Math.cos(k)-M*Math.sin(k),m[0]*Math.sin(k)+M*Math.cos(k),T]}if(i==="spire"){let x=Math.min(1,Math.max(0,m[1]/(2*h[1])+.5)),b=f(1.5,.38,Math.pow(x,1.15));return[m[0]*b+.3*x*x,m[1],m[2]*b]}if(i==="hoodoo"){let x=Math.min(1,Math.max(0,m[1]/(2*h[1])+.5)),b=.95-.5*Math.exp(-(((x-.45)/.2)**2))+.55*Math.exp(-(((x-.82)/.13)**2));return[m[0]*b,m[1],m[2]*b]}if(i==="arch"){let x=h[0]/Math.min(2.2,1.72*c),b=m[0]/x,S=x+m[1];return[S*Math.sin(b),S*Math.cos(b),m[2]]}if(i==="horn"){let x=Math.min(1,Math.max(0,m[1]/(2*h[1])+.5)),b=f(1.5,.22,x),S=h[1]/Math.min(1.5,.62*c),E=(m[1]+h[1])/S,w=S-m[0]*b;return[S-w*Math.cos(E),w*Math.sin(E),m[2]*b]}return m};return{radius:u,point:m=>g(v(m)),param:v}}var TH=["cluster","point","druze","burst","cubic","geode"],RH=(e,t)=>{let a=1e9;for(let o of e){let n=o[0]*t[0]+o[1]*t[1]+o[2]*t[2];if(n>1e-6){let r=o[3]/n;r<a&&(a=r)}}return a};function kH(e,t,a,o,n,r,s){let l=Te.perp(e),u=Te.cross(e,l);l=Te.add(Te.mul(l,Math.cos(s)),Te.mul(u,Math.sin(s)));let i=Te.cross(e,l),c=[],f=Math.hypot(o,t),h=Te.add(r,Te.mul(e,a));for(let p=0;p<6;p++){let v=p*Math.PI/3,g=Te.add(Te.mul(l,Math.cos(v)),Te.mul(i,Math.sin(v)));c.push([g[0],g[1],g[2],t+Te.dot(g,r)]);let y=Te.add(Te.mul(g,o/f),Te.mul(e,t/f));c.push([y[0],y[1],y[2],Te.dot(y,h)])}return c.push([-e[0],-e[1],-e[2],n]),c}function AH(e,t,a){let o=[];for(let n of e)for(let r of[1,-1]){let s=Te.mul(n,r);o.push([s[0],s[1],s[2],t+Te.dot(s,a)])}return o}function zH(e){let t=fu((e.seed|0)*7919+41),a=e.seed|0,o=e.curve??1,n=.55,r=.44*(.85+.3*(1-e.flat)),s=.85,l=.88,u=n/Math.hypot(n,r),i=[],c=120+Math.round(e.facets)*12,f=1.35*Math.sqrt(2*Math.PI*(1-u)/(Math.PI*c)),h=[0,1,0];for(let b=0;b<c;b++){let S=Math.acos(1-t()*(1-u)),E=6.2832*t(),w=[Math.sin(S)*Math.cos(E),Math.cos(S),Math.sin(S)*Math.sin(E)],k=Te.norm(Te.perp(w)),O=Te.cross(w,k),V=t()*1.05;i.push({d:w,u:Te.add(Te.mul(k,Math.cos(V)),Te.mul(O,Math.sin(V))),v:Te.add(Te.mul(O,Math.cos(V)),Te.mul(k,-Math.sin(V))),r:f*t.range(.7,1.3),h:(.025+.05*o*t())*(1-.5*e.cut*t())*(.5+e.sharp)})}let p=Math.cos(Math.PI/3),v=Math.sin(Math.PI/3),g=b=>{let S=0;for(let E of i){if(b[0]*E.d[0]+b[1]*E.d[1]+b[2]*E.d[2]<.97)continue;let k=Te.dot(b,E.u),O=Te.dot(b,E.v),V=Math.max(Math.abs(k),Math.abs(k*p+O*v),Math.abs(k*p-O*v))/v,M=E.h*(1-V/E.r);M>S&&(S=M)}return S},y=b=>{let S=s/Math.sqrt(b[0]*b[0]+(b[1]/l)**2+b[2]*b[2])*(1+e.lumps*.8*(hu(b[0]*2+3,b[1]*2+1,b[2]*2+7,3,a)-.5)+e.rough*.25*(hu(b[0]*9,b[1]*9,b[2]*9,2,a+4)-.5));return b[1]>1e-4&&(S=Math.min(S,n/b[1])),S},m=b=>{if(b[1]<=0)return-1;let S=n*b[1],E=S*S-(n*n-r*r);if(E<=0)return-1;let w=S-Math.sqrt(E);return w>0&&w*b[1]<=n+1e-6?w:-1},x=b=>{let S=m(b),E=S>0?S+g(b):y(b);return[b[0]*E,b[1]*E,b[2]*E]};return{radius:()=>1,point:x,param:x,isMatrix:b=>m(b)<0}}function HH(e){if(e.form==="geode")return zH(e);let t=fu((e.seed|0)*7919+29),a=e.form,o=e.seed|0,n=e.curve??1,r=Math.max(1,Math.round(e.facets)),s=[],l=[0,1,0],u=(x,b)=>{let S=b*Math.sqrt(t()),E=6.2832*t(),w=Te.perp(x),k=Te.cross(x,w);return Te.norm(Te.add(Te.mul(x,Math.cos(S)),Te.mul(Te.add(Te.mul(w,Math.cos(E)),Te.mul(k,Math.sin(E))),Math.sin(S))))},i=(x,b)=>{let S=Te.perp(x),E=Te.cross(x,S),w=b*.6*Math.sqrt(t()),k=6.2832*t();return Te.add(Te.mul(S,w*Math.cos(k)),Te.mul(E,w*Math.sin(k)))},c=(x,b,S)=>{let E=b*(.6+2.6*e.sharp)*t.range(.7,1.3);s.push(kH(x,b,Math.max(S,E*1.2),E,b*1.5,i(x,b),t()*6.28))},f=.3,h=.6,p=9;if(a==="cluster"){let x=.35+1.05*e.flat;for(let b=0;b<r;b++){let S=n*(.55+.5*t())*(1-.6*e.cut*t()),E=(.05+.1*e.elong)*t.range(.65,1.35);c(u(l,x),E,S)}}else if(a==="point"){f=.22,c(u(l,.12),.16+.12*e.elong,1.45*n);for(let x=1;x<r;x++)c(u(l,.5+.8*e.flat),(.04+.07*e.elong)*t.range(.6,1.3),n*t.range(.3,.75)*(1-.5*e.cut*t()))}else if(a==="druze"){f=.8,h=.8,p=.42;for(let x=0;x<r*12+40;x++){let b=u(l,.9+.12*e.flat),S=Math.max(b[1],.55);c(b,(.03+.04*e.elong)*t.range(.7,1.3),(p+(.04+.1*n*t())*(1-.4*e.cut*t()))/S)}}else if(a==="burst"){f=.14,h=1;for(let x=0;x<r*2+6;x++)c(t.unitVec(),(.025+.045*e.elong)*t.range(.7,1.3),n*.95*(1-.55*e.cut*t()))}else if(a==="cubic"){f=.2;for(let x=0;x<Math.min(16,2+Math.round(r/2));x++){let b=(1-e.sharp)*Math.PI,S=t.unitVec(),E=b*t.signed(),w=V=>{let M=Math.cos(E),T=Math.sin(E),A=Te.dot(S,V);return Te.add(Te.add(Te.mul(V,M),Te.mul(Te.cross(S,V),T)),Te.mul(S,A*(1-M)))},k=n*(.16+.2*t())*(1+.5*e.elong),O=Te.mul(t.unitVec(),k*.8*Math.sqrt(t()));O[1]=Math.abs(O[1])*(1-e.flat)+k*.3,s.push(AH([w([1,0,0]),w([0,1,0]),w([0,0,1])],k,O))}}let v=e.lumps,g=x=>{let b=f/Math.sqrt(x[0]*x[0]+(x[1]/h)**2+x[2]*x[2])*(1+v*.9*(hu(x[0]*2+3,x[1]*2+1,x[2]*2+7,3,o)-.5)+e.rough*.2*(hu(x[0]*9,x[1]*9,x[2]*9,2,o+4)-.5));return x[1]>1e-4&&(b=Math.min(b,p/x[1])),b},y=x=>{let b=0;for(let S of s){let E=RH(S,x);E>b&&(b=E)}return b},m=x=>{let b=Math.max(g(x),y(x));return[x[0]*b,x[1]*b,x[2]*b]};return{radius:()=>1,point:m,param:m,isMatrix:x=>g(x)>=y(x)}}var CH=[(e,t)=>[1,t,-e],(e,t)=>[-1,t,e],(e,t)=>[e,1,-t],(e,t)=>[e,-1,t],(e,t)=>[e,t,1],(e,t)=>[-e,t,-1]],Ii=.02;function FH(e){let t=e.gemcut||"brilliant",a=e.table??.55,o=e.crown??.3,n=e.pav??.85,r=.05,s=[],l=(v,g,y,m,x)=>{let b=(y-x)/(m-g),S=[Math.cos(v),b,Math.sin(v)],E=Math.hypot(S[0],S[1],S[2]);s.push([S[0]/E,S[1]/E,S[2]/E,(y+b*g)/E])},u=(v,g,y=1)=>Array.from({length:v},(m,x)=>[g+x*2*Math.PI/v,y]),i,c=1,f=1,h=0,p=!1;if(t==="brilliant"){let v=u(8,Math.PI/8),g=u(16,0);for(let[y]of u(16,0))l(y,0,1,r,1);for(let[y]of v)l(y,r,1,o,a);for(let[y]of g)l(y,r,1,o*.55,(1+a)*.5+.04);for(let[y]of u(8,Math.PI/8))l(y,o*.55,1,o,a*.92);s.push([0,1,0,o]);for(let[y]of v)l(y,0,1,-n,0);for(let[y]of g)l(y,0,1,-n*.55,.5);return s}t==="emerald"?(i=[...u(4,0),...u(4,Math.PI/4,1.22)],c=3,f=3,h=.12):t==="hexagon"||t==="longhex"?i=u(6,0):t==="pentagon"?i=u(5,-Math.PI/2):t==="trillion"?i=[...u(3,-Math.PI/2),...u(3,Math.PI/2,1.75)]:t==="pyramid"&&(i=u(4,Math.PI/4),p=!0);for(let[v,g]of i){if(l(v,-r,g,r,g),p){l(v,r,g,o*3.2,0);continue}for(let y=0;y<c;y++){let m=y/c,x=(y+1)/c;l(v,r+(o-r)*m,g*(1-(1-a)*m),r+(o-r)*x,g*(1-(1-a)*x))}for(let y=0;y<f;y++){let m=y/f,x=(y+1)/f,b=S=>g*(1-(1-h)*Math.pow(S,f>1?.8:1));l(v,-r-(n-r)*m,b(m),-r-(n-r)*x,b(x))}}return p||s.push([0,1,0,o]),s.push([0,-1,0,p?r*4:n]),s}function DH(e){let t=[];for(let n=0;n<e.length;n++){let r=e[n].slice(0,3),s=Te.mul(r,e[n][3]),l=Te.norm(Te.perp(r)),u=Te.cross(r,l),i=20,c=[[-i,-i],[i,-i],[i,i],[-i,i]].map(([h,p])=>Te.add(s,Te.add(Te.mul(l,h),Te.mul(u,p))));for(let h=0;h<e.length&&c.length>=3;h++){if(h===n)continue;let p=e[h],v=[],g=y=>y[0]*p[0]+y[1]*p[1]+y[2]*p[2]-p[3];for(let y=0;y<c.length;y++){let m=c[y],x=c[(y+1)%c.length],b=g(m),S=g(x);b<=1e-9&&v.push(m),b<=1e-9!=S<=1e-9&&v.push(Te.lerp(m,x,b/(b-S)))}c=v}if(c.length<3)continue;let f=0;for(let h=1;h+1<c.length;h++)f+=Te.len(Te.cross(Te.sub(c[h],c[0]),Te.sub(c[h+1],c[0])));if(!(f<1e-8)){c=c.filter((h,p)=>Te.len(Te.sub(h,c[(p+1)%c.length]))>1e-7);for(let h=1;h+1<c.length;h++)Te.len(Te.cross(Te.sub(c[h],c[0]),Te.sub(c[h+1],c[0])))>1e-10&&t.push([c[0],c[h],c[h+1],r])}}let a=new Float32Array(t.length*3*v0),o=0;for(let[n,r,s,l]of t)for(let u of[n,r,s])a.set([u[0],u[1],u[2],l[0],l[1],l[2],0,0,0,u[0],u[1],u[2]],o),o+=v0;return{soup:a,nTri:t.length}}function LH(e){let t=e.glen||(e.gemcut==="longhex"?2.2:e.gemcut==="emerald"?1.4:1),a=DH(FH(e).map(m=>{let x=[m[0]/t,m[1],m[2]],b=Math.hypot(x[0],x[1],x[2]);return[x[0]/b,x[1]/b,x[2]/b,m[3]/b]})),o=a.soup,n=a.nTri*3,r=[1e9,1e9,1e9],s=[-1e9,-1e9,-1e9];for(let m=0;m<n;m++)for(let x=0;x<3;x++){let b=o[m*v0+x];b<r[x]&&(r[x]=b),b>s[x]&&(s[x]=b)}let l=Math.max(s[0]-r[0],s[1]-r[1],s[2]-r[2]),u=e.size/l,i=[(r[0]+s[0])/2,(r[1]+s[1])/2,(r[2]+s[2])/2],c=l*u*.5+1e-6,f=new Float32Array(n*3),h=new Float32Array(n*3),p=new Float32Array(n*3),v=new Float32Array(n*2),g=new Uint32Array(n),y=new Float32Array(n);for(let m=0;m<a.nTri;m++){let x=m*3*v0,b=[o[x+3],o[x+4],o[x+5]],S=[Math.abs(b[0]),Math.abs(b[1]),Math.abs(b[2])],E=S[0]>=S[1]&&S[0]>=S[2]?0:S[1]>=S[2]?1:2,w=E*2+(b[E]<0?1:0),k=[0,1,2,0,1,2][w],O=w<3?0:1;for(let V=0;V<3;V++){let M=m*3+V,T=x+V*v0,A=[(o[T]-i[0])*u,(o[T+1]-i[1])*u,(o[T+2]-i[2])*u];f.set(A,M*3),p.set(A,M*3),h.set(b,M*3),g[M]=M;let C=E===0?[A[2],A[1]]:E===1?[A[0],A[2]]:[A[0],A[1]];v[M*2]=(k+Ii+(.5+C[0]/(2*c))*(1-2*Ii))/3,v[M*2+1]=(O+Ii+(.5+C[1]/(2*c))*(1-2*Ii))/2}}return{position:f,normal:h,param:p,uv:v,index:g,matrix:y,minY:(r[1]-i[1])*u,height:(s[1]-r[1])*u,maxR:l*u*.6}}function zn(e){if(e.form==="gem")return LH(e);let t=Math.max(4,Math.round(e.detail)),a=Qg(e),o=(t+1)*(t+1),n=o*6,r=new Float32Array(n),s=new Float32Array(n*3),l=new Float32Array(n*3),u=new Float32Array(n*3),i=new Float32Array(n*2),c=new Uint32Array(6*t*t*6),f=.6*(Math.PI/2)/t,h=0,p=[1e9,1e9,1e9],v=[-1e9,-1e9,-1e9];for(let x=0;x<6;x++){let b=x%3,S=x/3|0;for(let A=0;A<=t;A++)for(let C=0;C<=t;C++){let N=Math.tan((C/t*2-1)*Math.PI/4),G=Math.tan((A/t*2-1)*Math.PI/4),B=Te.norm(CH[x](N,G)),Y=a.point(B),ie=x*o+A*(t+1)+C,ne=Te.perp(B),_=Te.cross(B,ne),P=Te.sub(a.point(Te.norm(Te.add(B,Te.mul(ne,f)))),a.point(Te.norm(Te.sub(B,Te.mul(ne,f))))),te=Te.sub(a.point(Te.norm(Te.add(B,Te.mul(_,f)))),a.point(Te.norm(Te.sub(B,Te.mul(_,f)))));s.set(Y,ie*3),l.set(Te.norm(Te.cross(P,te)),ie*3),u.set(a.param(B),ie*3),a.isMatrix&&(r[ie]=a.isMatrix(B)?1:0),i[ie*2]=(b+Ii+C/t*(1-2*Ii))/3,i[ie*2+1]=(S+Ii+A/t*(1-2*Ii))/2;for(let X=0;X<3;X++)Y[X]<p[X]&&(p[X]=Y[X]),Y[X]>v[X]&&(v[X]=Y[X])}let E=x*o,w=E+(t>>1)*(t+1)+(t>>1),k=A=>[s[A*3],s[A*3+1],s[A*3+2]],O=k(w),V=k(w+1),M=k(w+t+1),T=Te.dot(Te.cross(Te.sub(V,O),Te.sub(M,O)),[l[w*3],l[w*3+1],l[w*3+2]])<0;for(let A=0;A<t;A++)for(let C=0;C<t;C++){let N=E+A*(t+1)+C,G=N+1,B=N+t+1,Y=B+1;T?(c[h++]=N,c[h++]=B,c[h++]=G,c[h++]=G,c[h++]=B,c[h++]=Y):(c[h++]=N,c[h++]=G,c[h++]=B,c[h++]=G,c[h++]=Y,c[h++]=B)}}let g=Math.max(v[0]-p[0],v[1]-p[1],v[2]-p[2]),y=e.size/g,m=[(p[0]+v[0])/2,(p[1]+v[1])/2,(p[2]+v[2])/2];for(let x=0;x<n;x++)for(let b=0;b<3;b++)s[x*3+b]=(s[x*3+b]-m[b])*y,u[x*3+b]*=y;return{position:s,normal:l,param:u,uv:i,index:c,matrix:r,minY:(p[1]-m[1])*y,height:(v[1]-p[1])*y,maxR:g*y*.6}}function _H(e,t,a,o,n){let r=e.soup,s=e.nTri,l=s*3,u=new Float32Array(l),i=0,c=0;for(let m=0;m<l;m++){let x=m*v0,b=r[x]*t+r[x+1]*a+r[x+2]*o-n;u[m]=b,b>1e-7?i++:c++}if(!i)return e;if(!c)return null;let f=new Float32Array(Math.min(s*3,s+4096)*Ro),h=0,p=[],v=m=>{if(h+m>f.length){let x=new Float32Array(Math.max(f.length*2,h+m));x.set(f),f=x}},g=[new Float32Array(v0),new Float32Array(v0),new Float32Array(v0),new Float32Array(v0)];for(let m=0;m<s;m++){let x=m*3,b=u[x],S=u[x+1],E=u[x+2],w=b<=1e-7,k=S<=1e-7,O=E<=1e-7;if(w&&k&&O){v(Ro),f.set(r.subarray(m*Ro,m*Ro+Ro),h),h+=Ro;continue}if(!w&&!k&&!O)continue;let V=0;for(let M=0;M<3;M++){let T=x+M,A=x+(M+1)%3,C=u[T],N=u[A],G=C<=1e-7,B=N<=1e-7,Y=T*v0,ie=A*v0;if(G&&(g[V].set(r.subarray(Y,Y+v0)),V++),G!==B){let ne=C/(C-N),_=g[V];for(let P=0;P<v0;P++)_[P]=r[Y+P]+(r[ie+P]-r[Y+P])*ne;p.push(_[0],_[1],_[2],_[9],_[10],_[11]),V++}}v(Ro*2),f.set(g[0],h),f.set(g[1],h+v0),f.set(g[2],h+2*v0),h+=Ro,V===4&&(f.set(g[0],h),f.set(g[2],h+v0),f.set(g[3],h+2*v0),h+=Ro)}let y=p.length/12;if(y>=3){let m=new Int32Array(y*2),x=new Map,b=0,S=O=>{for(;m[O]!==O;)m[O]=m[m[O]],O=m[O];return O},E=O=>{let V=Math.round(p[O]*2e4)+","+Math.round(p[O+1]*2e4)+","+Math.round(p[O+2]*2e4),M=x.get(V);return M===void 0&&(M=b++,m[M]=M,x.set(V,M)),M},w=new Int32Array(y);for(let O=0;O<y;O++){let V=E(O*12),M=E(O*12+6);w[O]=V,m[S(V)]=S(M)}let k=new Map;for(let O=0;O<y;O++){let V=S(w[O]),M=k.get(V);M||k.set(V,M={c:[0,0,0,0,0,0],W:0,e:[]});let T=O*12,A=Math.hypot(p[T+6]-p[T],p[T+7]-p[T+1],p[T+8]-p[T+2]);for(let C=0;C<6;C++)M.c[C]+=(p[T+C]+p[T+6+C])*A;M.W+=2*A,M.e.push(O)}for(let O of k.values()){if(O.e.length<3||O.W<=0)continue;let V=O.c.map(M=>M/O.W);v(O.e.length*Ro);for(let M of O.e){let T=M*12,A=p.slice(T,T+6),C=p.slice(T+6,T+12),N=A[0]-V[0],G=A[1]-V[1],B=A[2]-V[2],Y=C[0]-V[0],ie=C[1]-V[1],ne=C[2]-V[2],_=(G*ne-B*ie)*t+(B*Y-N*ne)*a+(N*ie-G*Y)*o;if(!(Math.abs(_)<1e-12)){if(_<0){let P=A;A=C,C=P}for(let P of[V,A,C])f[h]=P[0],f[h+1]=P[1],f[h+2]=P[2],f[h+3]=t,f[h+4]=a,f[h+5]=o,f[h+6]=0,f[h+7]=0,f[h+8]=1,f[h+9]=P[3],f[h+10]=P[4],f[h+11]=P[5],h+=v0}}}}return h?{soup:f.slice(0,h),nTri:h/Ro}:null}function PH(e){let t=e.nTri*3,a=e.soup,o=new Map,n=new Int32Array(t),r=[];for(let u=0;u<t;u++){let i=u*v0,c=Math.round(a[i]*2e4)+","+Math.round(a[i+1]*2e4)+","+Math.round(a[i+2]*2e4),f=o.get(c);f===void 0&&(f=r.length,r.push(f),o.set(c,f)),n[u]=f}let s=u=>{for(;r[u]!==u;)r[u]=r[r[u]],u=r[u];return u};for(let u=0;u<e.nTri;u++){let i=s(n[u*3]);r[s(n[u*3+1])]=i,r[s(n[u*3+2])]=i}let l=new Map;for(let u=0;u<e.nTri;u++){let i=s(n[u*3]),c=l.get(i);c||l.set(i,c=[]),c.push(u)}return l.size===1?[e]:[...l.values()].map(u=>{let i=new Float32Array(u.length*Ro);return u.forEach((c,f)=>i.set(a.subarray(c*Ro,c*Ro+Ro),f*Ro)),{soup:i,nTri:u.length}})}function Xg(e,t){let a=[];for(let o=0;o<t.length;o++){let n=e,r=t[o];for(let s=0;s<t.length&&n;s++){if(s===o)continue;let l=t[s],u=Te.sub(l,r),i=Te.len(u);i<1e-6||(n=_H(n,u[0]/i,u[1]/i,u[2]/i,(Te.dot(l,l)-Te.dot(r,r))/(2*i)))}if(n)for(let s of PH(n))s.nTri>=4&&a.push(s)}return a}var BO=(()=>{let e=[];for(let a=-1;a<=1;a++)for(let o=-1;o<=1;o++)for(let n=-1;n<=1;n++)(a||o||n)&&e.push(Te.norm([a,o,n]));let t=fu(5);for(let a=0;a<22;a++)e.push(t.unitVec());return e})();function vv(e,t,a,o,n,r=.6){let s=fu(n),l=[];for(let u=0;u<o;u++){let i=Math.floor(s()*e.nTri*3)*v0,c=Math.cbrt(s())*.85,f=[t[0]+(e.soup[i]-t[0])*c,t[1]+(e.soup[i+1]-t[1])*c,t[2]+(e.soup[i+2]-t[2])*c];u===0?f=Te.lerp(a,t,.12):s()<r&&(f=Te.lerp(a,f,s.range(.15,.5))),l.push(f)}return l}var jo=new mt.Group;jo.visible=!1;var vu={boom:null},cT=3,Hn=$,OH=[{box:1,n:Hn?110:220,lo:8e-4,hi:.006,det:3,w:.8},{box:5,n:Hn?190:360,lo:.01,hi:.08,det:4,w:.35},{box:26,n:Hn?200:400,lo:.09,hi:.6,det:Hn?5:7,w:.12},{box:130,n:Hn?160:320,lo:.6,hi:4.6,det:Hn?8:10,w:.03},{box:820,n:Hn?110:200,lo:4.5,hi:34,det:Hn?11:14,w:.008}],mT=`vec3 spin(vec3 v, vec3 k, float a){ float c=cos(a), s=sin(a); return v*c+cross(k,v)*s+k*dot(k,v)*(1.0-c); }
`,fT=xe+_o+"uniform vec3 uLit; varying vec3 vN, vO, vV, vL; flat varying vec4 vK; void main(){ "+de+` vec3 n=normalize(vN), V=normalize(vV), L=normalize(vL); float d=length(vV), layer=vK.x;
  float l=log2(max(d*0.55,0.004))*0.5, k=floor(l), f=l-k;
  vec3 p=vO;
  Rk a=rkMat(p,n,V,L,layer,exp2(-k*2.0),0.075);
  float ts=exp2(-(k+1.0)*2.0);
  Rk b=rkMat(p+7.3,n,V,L,layer,ts,0.075);
  f=smoothstep(0.25,0.75,f);
  a.alb=mix(a.alb,b.alb,f);
  a.n=normalize(mix(a.n,b.n,f));
  a.sh=mix(a.sh,b.sh,f);
  a.h=mix(a.h,b.h,f);   /* the same rock at every distance: the pattern is laid at two sizes and handed over as you near */
  float grey=dot(a.alb,vec3(0.33));
  a.alb=(0.075+0.34*mix(vec3(grey),a.alb,0.45))*mix(vec3(1.04,1.0,0.94),vec3(1.16,0.96,0.80),step(0.72,vK.y))*(0.55+0.75*a.h)*(0.75+0.9*vK.y);
  a.hot=0.0;
  a.sh*=smoothstep(-0.02,0.12,dot(n,L));
  vec3 c=rockLit(a,V,L,layer,0.0,0.02)*uLit;
  float h=vK.z;
  if(h>0.003){
    float e=smoothstep(1.0-h*1.1,1.15-h*0.5,1.0-a.h+0.25);
    c+=mix(vec3(1.4,0.22,0.02),vec3(4.5,2.2,0.6),e*h)*e*h*1.6;
  }
  gl_FragColor=vec4(c,1.0);
  }`,VH=ve+mT+`
attribute vec4 aS, aR;
uniform vec3 uE, uSunL;
uniform float uBox, uDen, uW;
uniform float uT;
varying vec3 vN, vO, vV, vL;
flat varying vec4 vK;
void main(){
  vec3 c=(fract(aS.xyz-uE+0.5)-0.5)*uBox;
  float d=length(c), k=(1.0-smoothstep(uBox*0.36,uBox*0.49,d-aS.w))*step(aR.w,uDen);
  float a=uT*uW*(0.3+fract(aR.w*91.7))+aR.w*50.0;
  vec3 ax=normalize(aR.xyz-0.5);
  vec3 p=c+spin(position*aS.w*k,ax,a);
  vN=normal;
  vO=position*aS.w;
  vV=spin(-p,ax,-a);
  vL=spin(uSunL,ax,-a);
  float q=fract(aR.w*57.3);
  vK=vec4(q<0.50 ? 5.0 : q<0.93 ? 7.0 : 2.0,fract(aR.w*13.7),0.0,0.0);
  gl_Position=k>0.002 && aS.w>0.0 ? projectionMatrix*modelViewMatrix*vec4(p,1.0) : vec4(2.0,2.0,2.0,1.0);`+le+"}",xu=[],dT={value:0},Yg={value:new d(0,0,1)},uo=new d,Vo=new mt.Quaternion,mu=new mt.Quaternion,NH=new d(0,0,1),Gi=new d,ro=new d,ur=new d,vT=new d,lr=new mt.Quaternion,G1=[],hT=(e,t)=>zn({form:"boulder",curve:1,seed:[5,23,71][e],size:2,detail:t,facets:[9,13,7][e],cut:.5,sharp:.5,lumps:[.75,.6,.95][e],rough:.5,elong:[.35,.05,.6][e],flat:[.2,.1,.3][e]}),U1=Hn?90:170,Ev=Array.from({length:U1},()=>({on:!1,p:new d,v:new d,s:0,t:0,life:1,hot:0})),pu,Ui,yv=0,gu=Array.from({length:Hn?26:44},()=>({on:!1,p:new d,v:new d,s:0,t:0,life:1,hot:0,seed:Math.random()})),wv=0;function xT(){OH.forEach((e,t)=>{for(let a=0;a<cT;a++){let o=hT(a,e.det),n=new mt.InstancedBufferGeometry,r=Math.ceil(e.n/cT),s=new Float32Array(r*4),l=new Float32Array(r*4),u=0;for(let p=0;p<o.position.length;p+=3)u=Math.max(u,Math.hypot(o.position[p],o.position[p+1],o.position[p+2]));for(let p=0;p<o.position.length;p++)o.position[p]/=u;n.setAttribute("position",new mt.BufferAttribute(o.position,3)),n.setAttribute("normal",new mt.BufferAttribute(o.normal,3)),n.setIndex(new mt.BufferAttribute(o.index,1));for(let p=0;p<r;p++)s.set([Math.random(),Math.random(),Math.random(),e.lo+(e.hi-e.lo)*Math.pow(Math.random(),2.4)],p*4),l.set([Math.random(),Math.random(),Math.random(),Math.random()],p*4);let i=new mt.InstancedBufferAttribute(s,4);n.setAttribute("aS",i),n.setAttribute("aR",new mt.InstancedBufferAttribute(l,4)),n.instanceCount=r;let c={uE:{value:new d},uBox:{value:e.box},uDen:{value:0},uW:{value:e.w},uT:dT,uSunL:Yg,uLit:{value:F0.col},tRock:ma},f=new mt.Mesh(n,new mt.ShaderMaterial({uniforms:c,vertexShader:VH,fragmentShader:fT}));f.frustumCulled=!1,jo.add(f);let h=Math.max(...Array.from({length:3},(p,v)=>Math.abs(o.position[v])));xu.push({L:e,li:t,U:c,S:s,R:l,aS:i,n:r,pos:o.position,idx:o.index})}});{let e=hT(1,3),t=new mt.InstancedBufferGeometry,a=0;for(let o=0;o<e.position.length;o+=3)a=Math.max(a,Math.hypot(e.position[o],e.position[o+1],e.position[o+2]));for(let o=0;o<e.position.length;o++)e.position[o]/=a;t.setAttribute("position",new mt.BufferAttribute(e.position,3)),t.setAttribute("normal",new mt.BufferAttribute(e.normal,3)),t.setIndex(new mt.BufferAttribute(e.index,1)),t.setAttribute("iP",new mt.InstancedBufferAttribute(new Float32Array(U1*4),4).setUsage(mt.DynamicDrawUsage)),t.setAttribute("iA",new mt.InstancedBufferAttribute(new Float32Array(U1*4),4).setUsage(mt.DynamicDrawUsage)),t.instanceCount=0,pu=new mt.Mesh(t,new mt.ShaderMaterial({uniforms:{uSunL:Yg,uLit:{value:F0.col},tRock:ma},vertexShader:ve+mT+`
attribute vec4 iP, iA;
uniform vec3 uSunL;
varying vec3 vN, vO, vV, vL;
flat varying vec4 vK;
void main(){
  vec3 ax=normalize(vec3(fract(iA.x*17.1),fract(iA.x*31.7),fract(iA.x*53.3))-0.5+0.001), sc=vec3(1.0,0.6+0.5*fract(iA.x*7.7),0.5+0.5*fract(iA.x*3.1));
  float a=iA.y*(0.4+2.0*fract(iA.x*91.0))+iA.x*30.0;
  vec3 q=position*sc*iP.w, p=iP.xyz+spin(q,ax,a);
  vN=normalize(normal/sc);
  vO=q;
  vV=spin(-p,ax,-a);
  vL=spin(uSunL,ax,-a);
  vK=vec4(5.0,fract(iA.x*5.3),iA.z,0.0);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0);`+le+"}",fragmentShader:fT})),pu.frustumCulled=!1,jo.add(pu)}{let e=new mt.InstancedBufferGeometry;e.setAttribute("position",new mt.BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0]),3)),e.setIndex([0,1,2,0,2,3]),e.setAttribute("iP",new mt.InstancedBufferAttribute(new Float32Array(gu.length*4),4).setUsage(mt.DynamicDrawUsage)),e.setAttribute("iA",new mt.InstancedBufferAttribute(new Float32Array(gu.length*4),4).setUsage(mt.DynamicDrawUsage)),e.instanceCount=0,Ui=new mt.Mesh(e,new mt.ShaderMaterial({uniforms:{tN:{value:zt()},uLit:{value:F0.col}},transparent:!0,depthWrite:!1,blending:mt.CustomBlending,blendEquation:mt.AddEquation,blendSrc:mt.OneFactor,blendDst:mt.OneMinusSrcAlphaFactor,blendSrcAlpha:mt.ZeroFactor,blendDstAlpha:mt.OneFactor,vertexShader:ve+`
attribute vec4 iP, iA;
varying vec2 vC;
varying vec4 vA;
void main(){
  vC=position.xy;
  vA=iA;
  vec4 mv=modelViewMatrix*vec4(iP.xyz,1.0);
  float a=iA.x*40.0, c=cos(a), s=sin(a);
  mv.xy+=vec2(c*position.x-s*position.y,s*position.x+c*position.y)*iP.w;
  gl_Position=projectionMatrix*mv;`+le+"}",fragmentShader:xe+"uniform sampler2D tN; uniform vec3 uLit; varying vec2 vC; varying vec4 vA; void main(){ "+de+`
 float r=length(vC), t=vA.y;
 vec2 q=vC*0.24+vA.x*vec2(5.0,3.0);
 float n=texture2D(tN,q-t*0.05).r*0.6+texture2D(tN,q*2.7+t*0.08).g*0.4, a=smoothstep(0.0,0.75,1.0-r+(n-0.5)*1.2-t*0.3)*(1.0-t)*(1.0-t)*vA.w;
 if(a<0.004) discard;
 vec3 c=vec3(0.42,0.39,0.35)*uLit*(0.35+1.1*n)+mix(vec3(1.6,0.35,0.05),vec3(5.0,2.6,0.8),vA.z)*vA.z*vA.z*(0.4+n);
 gl_FragColor=vec4(c*a,a);
 }`})),Ui.frustumCulled=!1,Ui.renderOrder=6,jo.add(Ui)}}var pT=Hn?1100:2200,gT=new mt.BufferGeometry;{let e=new Float32Array(pT*3),t=new d,a=new d(ha.x,ha.y,ha.z),o=new d(1,0,0),n=new d().crossVectors(a,o);for(let r=0;r<pT;r++){let s=Math.random()*6.2832,l=(2.15+1.15*Math.pow(Math.random(),.8))*o0,u=(Math.random()+Math.random()-1)*.3;t.copy(o).multiplyScalar(Math.cos(s)*l).addScaledVector(n,Math.sin(s)*l).addScaledVector(a,u*l),t.multiplyScalar(1/o0).toArray(e,r*3)}gT.setAttribute("position",new mt.BufferAttribute(e,3))}var Vs=new mt.Points(gT,new mt.ShaderMaterial({transparent:!0,depthWrite:!1,...n0,uniforms:{uO:{value:new d},uK:{value:0},uPx:{value:1}},vertexShader:ve+`
uniform vec3 uO;
uniform float uK, uPx;
varying float vA;
void main(){
  vec3 p=position-uO;
  float d=length(p);
  vA=uK*clamp(0.55/(d*d+0.12),0.05,1.0)*smoothstep(0.004,0.02,d);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p/d*3.0e6,1.0);
  gl_PointSize=uPx*(1.4+0.9*clamp(0.3/d,0.0,1.0));`+le+"}",fragmentShader:xe+"varying float vA; void main(){ "+de+" vec2 q=gl_PointCoord*2.0-1.0; gl_FragColor=vec4(vec3(0.95,0.88,0.78)*vA*max(0.0,1.0-dot(q,q)),1.0); }"}));Vs.frustumCulled=!1;Vs.renderOrder=-5;var jr=e=>{let t=e.distanceTo(Tn.C)/Tn.R;return Tn.awake&&t>40?0:q(1.16,1.9,t)*(1-q(24,36,t))},B1=(e,t)=>t.copy(e).sub(Tn.C).applyQuaternion(mu),W1=()=>jo.visible,rn=null;function Zg(e,t=!1){Vo.setFromAxisAngle(NH,je.skyAngle),mu.copy(Vo).invert();let a=Gi.copy(Q).sub(Nt),o=a.length()/o0;if(Vs.visible=!t&&o>1.4&&o<6.5,Vs.visible){let c=Vs.material.uniforms;Vs.quaternion.copy(Vo),c.uO.value.copy(a).applyQuaternion(mu).divideScalar(o0),c.uK.value=.5*q(1.4,1.9,o)*(1-q(4.5,6.5,o)),c.uPx.value=innerHeight/844*Math.min(devicePixelRatio||1,1.4)}let n=t?0:jr(Q);if(jo.visible=n>0,!jo.visible)return;xu.length||xT(),jo.quaternion.copy(Vo),B1(Q,uo),dT.value=F.t,Yg.value.copy(Nt).sub(Tn.C).normalize().applyQuaternion(mu);for(let{L:c,U:f}of xu){let h=c.box;f.uE.value.set((uo.x/h%1+1)%1,(uo.y/h%1+1)%1,(uo.z/h%1+1)%1),f.uDen.value=n}for(let c=G1.length-1;c>=0;c--){let f=G1[c];if(f.t-=e,f.t>0)continue;let h=f.i*4;if(Wi(f.P,f.i,ur),ur.length()<f.P.L.box*.4&&f.P.L.box>1){f.t=5;continue}f.P.S[h+3]=f.s,f.P.aS.needsUpdate=!0,G1.splice(c,1)}let r=0,s=pu.geometry.attributes.iP,l=pu.geometry.attributes.iA;for(let c of Ev)if(c.on){if(c.t+=e,c.t>c.life){c.on=!1;continue}c.p.addScaledVector(c.v,e),s.setXYZW(r,c.p.x-uo.x,c.p.y-uo.y,c.p.z-uo.z,c.s*Math.min(1,(c.life-c.t)/3)),l.setXYZW(r,c.seed,c.t*Math.min(1,.5/Math.sqrt(c.s)),c.hot*Math.exp(-c.t/3.5),0),r++}pu.geometry.instanceCount=r,pu.visible=r>0,s.needsUpdate=l.needsUpdate=!0,r=0;let u=Ui.geometry.attributes.iP,i=Ui.geometry.attributes.iA;for(let c of gu){if(!c.on)continue;if(c.t+=e,c.t>c.life){c.on=!1;continue}c.p.addScaledVector(c.v,e),c.v.multiplyScalar(Math.exp(-e*.8));let f=c.t/c.life;u.setXYZW(r,c.p.x-uo.x,c.p.y-uo.y,c.p.z-uo.z,c.s*(.35+1.5*Math.pow(f,.45))),i.setXYZW(r,c.seed,f,c.hot*Math.exp(-c.t*1.8),.85),r++}Ui.geometry.instanceCount=r,Ui.visible=r>0,u.needsUpdate=i.needsUpdate=!0;for(let c=vf.length-1;c>=0;c--)vf[c](e)===!1&&vf.splice(c,1)}function Wi(e,t,a,o=uo){let n=e.S,r=e.L.box,s=t*4,l=(u,i)=>{let c=u-i/r+.5;return c-=Math.floor(c),(c-.5)*r};return a.set(l(n[s],o.x),l(n[s+1],o.y),l(n[s+2],o.z))}var qH=(e,t,a)=>a.set(e.R[t*4]-.5,e.R[t*4+1]-.5,e.R[t*4+2]-.5).normalize(),IH=e=>e-Math.floor(e),bv=(e,t,a)=>{let o=Math.fround(e.R[t*4+3]);return a.setFromAxisAngle(qH(e,t,vT),F.t*e.L.w*(.3+IH(o*91.7))+o*50)};function yT(e,t,a){let o=e.pos,n=e.idx,r=0;for(let s=0;s<n.length;s+=3){let l=n[s]*3,u=n[s+1]*3,i=n[s+2]*3,c=o[u]-o[l],f=o[u+1]-o[l+1],h=o[u+2]-o[l+2],p=o[i]-o[l],v=o[i+1]-o[l+1],g=o[i+2]-o[l+2],y=t.y*g-t.z*v,m=t.z*p-t.x*g,x=t.x*v-t.y*p,b=c*y+f*m+h*x;if(Math.abs(b)<1e-12)continue;let S=1/b,E=-o[l],w=-o[l+1],k=-o[l+2],O=S*(E*y+w*m+k*x);if(O<-1e-5||O>1.00001)continue;let V=w*h-k*f,M=k*c-E*h,T=E*f-w*c,A=S*(t.x*V+t.y*M+t.z*T);if(A<-1e-5||O+A>1.00001)continue;let C=S*(p*V+v*M+g*T);C>r&&(r=C,a&&(a.set(f*g-h*v,h*p-c*g,c*v-f*p).normalize(),a.dot(t)<0&&a.negate()))}return r}var Bi=new d,xv=new d,du=new d,df=new mt.Quaternion;function Mv(e,t,a){let o=jr(e);if(!(!o||!xu.length)){B1(e,Bi);for(let n of xu)if(!(n.L.hi<t))for(let r=0;r<n.n;r++){let s=n.S[r*4+3];s<t||n.R[r*4+3]>o||(Wi(n,r,du,Bi),!(du.length()-s>n.L.box*.42)&&a(n,r,du,s))}}}function Jg(e,t){let a=0;return Mv(e,.004,(o,n,r,s)=>{let l=r.length();if(l>s+t)return;bv(o,n,lr).invert(),ro.copy(r).negate().divideScalar(l||1).applyQuaternion(lr);let u=yT(o,ro)*s+t;l>=u||(ro.copy(r).negate().divideScalar(l||1).applyQuaternion(Vo),e.addScaledVector(ro,u-l),a=s)}),a}function ey(e){let t=1e9;return Mv(e,.05,(a,o,n,r)=>{t=Math.min(t,n.length()-r)}),Math.max(0,t)}function ty(e,t,a=160){ur.copy(t).applyQuaternion(mu);let o=ur.clone(),n=null,r=1;return Mv(e,.012,(s,l,u,i)=>{let c=u.length(),f=c-i;if(f>a||f<0)return;let h=Math.acos(L(u.dot(o)/c,-1,1)),p=Math.asin(Math.min(1,i/c)),v=Math.max(0,h-p);if(v>.1)return;let g=v*9+f/a*.6-Math.min(.3,p);g<r&&(r=g,n={P:s,i:l,s:i,l:c})}),n}function K1(e,t,a=1.2,o=30){ur.copy(t).applyQuaternion(mu);let n=ur.clone(),r=null,s=1e9;return Mv(e,a,(l,u,i,c)=>{if(c>o)return;let f=i.length(),h=(f-c)/Math.pow(c,1.3)*(1.6-i.dot(n)/f);h<s&&(s=h,r={P:l,i:u,s:c})}),r}var Sv=(e,t)=>(Wi(e.P,e.i,t),t.applyQuaternion(Vo).add(Q)),vf=[];function GH(e,t,a){let o=t*4,n=e.S[o+3];if(!n)return;Wi(e,t,Gi).add(uo),e.S[o+3]=0,e.aS.needsUpdate=!0,G1.push({P:e,i:t,s:n,t:45});let r=Math.round(L(12+n*16,14,Hn?34:60)),s=.1*Math.sqrt(n)+n*.05;for(let c=0;c<r;c++){let f=Ev[yv=(yv+1)%U1];f.on=!0,f.t=0,f.life=D(16,34),f.seed=Math.random(),ro.randomDirection(),f.p.copy(Gi).addScaledVector(ro,n*D(.15,.8)),f.v.copy(ro).multiplyScalar(s*D(.3,1.7)).addScaledVector(a,s*.6),f.s=n*(c<5?D(.28,.46):.05+.22*Math.pow(Math.random(),2)),f.hot=D(.35,1)}for(let c=0;c<9;c++){let f=gu[wv=(wv+1)%gu.length];f.on=!0,f.t=0,f.life=D(3.5,8),ro.randomDirection(),f.p.copy(Gi).addScaledVector(ro,n*.5),f.v.copy(ro).multiplyScalar(s*D(.5,1.6)),f.s=n*D(1,2),f.hot=c<5?D(.6,1):.1}let l=ro.copy(Gi).sub(uo).length();F.shake=Math.max(F.shake,L(n*6/(l+n),0,1));let u=0,i=Gi.clone();return vf.push(c=>{if(u+=c,u>1.2)return!1;$0.sky(ur.copy(i).sub(uo).applyQuaternion(Vo).add(Q),200*n*n*Math.exp(-u*4),n*2,[1,.6,.3])}),vu.boom&&vu.boom(L(n*5/(l*.3+n),.12,.95),.9+n*.5),i}function ay(e,t){let a=B1(Gi.copy(e.pos).addScaledVector(e.f,.05),new d),o=L(t.l/45,.25,1.6),n=a.clone(),r=Hr({w:.0035,grow:.002,life:2.2,smoke:.12,step:o/30}),s=0;vf.push(l=>{s+=l;let u=Math.min(1,s/o);if(!t.P.S[t.i*4+3])return r.end(),!1;if(Wi(t.P,t.i,ro,n).add(n),a.copy(n).lerp(ro,u),r.add(ur.copy(a).sub(uo).applyQuaternion(Vo).add(Q),1.3),$0.sky(ur,.35,.05,[1,.8,.5]),!(u<1))return r.end(),GH(t.P,t.i,ro.sub(n).normalize().clone()),!1})}function oy(e,t,a){if(!rn)return!1;let{P:o,i:n}=rn,r=o.S[n*4+3];return!jo.visible||!r||a>.05?(r&&(bv(o,n,lr).premultiply(Vo),e.pos.addScaledVector(xv.copy(rn.up).applyQuaternion(lr),.02),e.speed=.02),rn=null,e.rock=null,e.landed=!1,!1):(bv(o,n,lr).premultiply(Vo),B1(e.pos,Bi),Wi(o,n,du,Bi).add(Bi),e.pos.copy(rn.at).applyQuaternion(lr).add(ro.copy(du).applyQuaternion(Vo)).add(Tn.C),e.q.copy(lr).multiply(rn.q).normalize(),e.axes(),e.speed=0,e.landed=!0,!0)}function ny(e,t,a){let{P:o,i:n}=a,r=o.S[n*4+3];if(!r||!jo.visible)return e.auto=null,!1;bv(o,n,lr).premultiply(Vo),B1(e.pos,Bi),Wi(o,n,du,Bi).add(Bi);let s=ro.copy(du).applyQuaternion(Vo).add(Tn.C).clone(),l=ur.copy(e.pos).sub(s),u=l.length();l.divideScalar(u);let i=l.clone().applyQuaternion(df.copy(lr).invert()),c=yT(o,i,xv)*r,f=xv.clone().applyQuaternion(lr),h=u-c;f.dot(l)<.3&&f.copy(l);let p=q(r*1.2+.4,.05,h),v=Gi.copy(l).lerp(f,p).normalize().clone(),g=vT.copy(l).negate(),y=e.f.clone().addScaledVector(v,-e.f.dot(v));y.lengthSq()<.02&&y.copy(e.u).addScaledVector(v,-e.u.dot(v)),y.normalize();let m=g.clone().lerp(y,q(r*2.2+1.5,r*.5+.12,h)).normalize();Math.abs(m.dot(v))>.97&&v.copy(e.u);let x=new mt.Matrix4().lookAt(new d,m,v);df.setFromRotationMatrix(x),e.q.slerp(df,1-Math.exp(-t*1.8)).normalize(),e.axes();let b=L((h-.006)*.55,.003,60);return e.speed+=(b-e.speed)*Math.min(1,t*3),e.pos.addScaledVector(l,-Math.min(h-.006,e.speed*t)),e.push=.4,h>.0068?!1:(rn={P:o,i:n,at:e.pos.clone().sub(s).applyQuaternion(df.copy(lr).invert()),q:df.clone().multiply(e.q),up:xv.copy(v).applyQuaternion(df).clone()},e.rock=a,e.auto=null,e.landed=!0,e.speed=0,!0)}var UH=()=>rn,j1=()=>{rn=null},gv=null,ry=e=>gv&&gv.on?e.copy(gv.p).applyQuaternion(Vo).add(Tn.C):null;function sy(e,t){let a=e.i*4,o=e.P.S[a+3];if(!o)return 0;let n=Ev[yv=(yv+1)%U1];n.on=!0,n.t=0,n.life=14,n.seed=e.P.R[a+3],Wi(e.P,e.i,n.p).add(uo),n.v.set(0,0,0),n.s=o,n.hot=.5,gv=n,e.P.S[a+3]=0,e.P.aS.needsUpdate=!0,G1.push({P:e.P,i:e.i,s:o,t:60}),rn&&rn.P===e.P&&rn.i===e.i&&(rn=null);let r=t.clone().applyQuaternion(mu),s=0,l=Hr({w:o*.1,grow:o*.025,life:7,smoke:.35,step:.12});for(let u=0;u<8;u++){let i=gu[wv=(wv+1)%gu.length];i.on=!0,i.t=0,i.life=D(3,6),i.p.copy(n.p).addScaledVector(r,-o*.9).addScaledVector(ro.randomDirection(),o*.4),i.v.copy(r).multiplyScalar(-o*.25).addScaledVector(ro,o*.12),i.s=o*D(.3,.6),i.hot=.38}return vf.push(u=>{if(s+=u,n.v.addScaledVector(r,u*o*1.1*(1+s*s)),l.add(ur.copy(n.p).addScaledVector(r,-n.s*.7).sub(uo).applyQuaternion(Vo).add(Q),.42),s>9)return l.end(),!1}),vu.boom&&vu.boom(.8,3),o*2}var BH=()=>(xu.length||xT(),jo),WH={parts:xu,chunks:Ev};var yu={};j0(yu,{Shed:()=>x0,caught:()=>Q1,group:()=>kv,update:()=>ly});import*as W0 from"three";var x0={rime:1,ice:0,sun:0,thin:0,blast:0,away:new d(0,0,1)},KH=e=>{let t=new W0.InstancedBufferGeometry,a=new Float32Array(e*4);for(let o=0;o<a.length;o++)a[o]=Math.random();return t.setAttribute("position",new W0.BufferAttribute(new Float32Array([-1,0,0,1,0,0,1,1,0,-1,1,0]),3)),t.setIndex([0,1,2,0,2,3]),t.setAttribute("aH",new W0.InstancedBufferAttribute(a,4)),t.instanceCount=e,t},jH=e=>ve+`
attribute vec4 aH;
uniform float uT, uK;
uniform vec3 uDir;
varying vec2 vC;
varying vec4 vCol;
void main(){
  vec3 a, b;
  float w;
  ${e} vec4 A=modelViewMatrix*vec4(a,1.0), B=modelViewMatrix*vec4(b,1.0), mv=mix(A,B,position.y);
  vec2 d=B.xy/max(-B.z,1e-4)-A.xy/max(-A.z,1e-4);
  float l=length(d);
  d=l>1e-6 ? d/l : vec2(0.0,1.0);
  mv.xy+=vec2(-d.y,d.x)*position.x*max(w,-mv.z*0.0011)+d*(position.y-0.5)*w;
  vC=vec2(position.x,position.y);
  gl_Position=(vCol.a>0.003 && A.z<-0.0009 && B.z<-0.0009) ? projectionMatrix*mv : vec4(2.0,2.0,2.0,1.0);`+le+"}",$H=xe+"varying vec2 vC; varying vec4 vCol; void main(){ "+de+" float f=(1.0-vC.x*vC.x); f*=f*smoothstep(0.0,0.35,vC.y)*smoothstep(1.0,0.75,vC.y); gl_FragColor=vec4(vCol.rgb*vCol.a*f,f*vCol.a*0.35); }",iy=(e,t)=>{let a=new W0.Mesh(KH(e),new W0.ShaderMaterial({uniforms:{uT:{value:0},uK:{value:0},uDir:{value:new d(0,0,1)}},vertexShader:jH(t),fragmentShader:$H,transparent:!0,depthWrite:!1,side:W0.DoubleSide,blending:W0.CustomBlending,blendEquation:W0.AddEquation,blendSrc:W0.OneFactor,blendDst:W0.OneMinusSrcAlphaFactor,blendSrcAlpha:W0.ZeroFactor,blendDstAlpha:W0.OneFactor}));return a.frustumCulled=!1,a.renderOrder=7,a.visible=!1,a},Tv=iy($?260:420,`
float g=fract(uT*(0.30+0.45*aH.x)+aH.y), s=aH.z*2.0-1.0, z0=-0.030+0.062*fract(aH.x*7.31+aH.w), sp=0.018+0.026*smoothstep(-0.03,0.03,z0);
vec3 q=vec3(s*sp*1.35,(aH.w-0.45)*0.010*(1.2-abs(s)),z0);
vec3 out_=normalize(vec3(s*0.7,(aH.w-0.3)*1.6,0.0)+0.001);
float z=0.30*g*g+0.03*g, ww=uT*(3.0+5.0*aH.x)+aH.y*40.0;
b=q+out_*0.030*g*(0.4+aH.x)+vec3(cos(ww),sin(ww),0.0)*0.0016*g+vec3(0.0,0.0,z);
a=b-vec3(0.0,0.0,0.0007+0.010*g*g);
w=0.00022+0.00055*aH.w*aH.w;
float gl=pow(abs(sin(ww*2.3+aH.z*9.0)),10.0);
vCol=vec4(mix(vec3(0.62,0.76,0.95),vec3(1.0),gl)*(0.55+4.5*gl),smoothstep(0.0,0.04,g)*(1.0-g)*step(aH.y*0.999,uK)*min(1.0,uK*2.0)*0.95);`),$1=iy($?340:560,`
float g=fract(uT*(0.55+0.60*aH.x)+aH.y), s=mix(-0.30,0.42,g), rad=0.003+0.12*pow(aH.z,2.4), an=aH.w*6.2831853;
vec3 e=normalize(abs(uDir.y)<0.9 ? cross(uDir,vec3(0.0,1.0,0.0)) : cross(uDir,vec3(1.0,0.0,0.0))), e2=cross(uDir,e), r=e*cos(an)+e2*sin(an);
float s2=s-0.018-0.040*aH.x; /* it parts round the hull and closes behind */
  #define AT(S) (uDir*(S)+r*(sqrt(rad*rad+0.0016*exp(-(S)*(S)*170.0))+0.004*sin((S)*46.0+an*5.0+uT*7.0)))
  b=AT(s);
  a=AT(s2);
  w=0.00012+0.00055*aH.x*aH.x;
  float nr=smoothstep(0.05,0.13,-(modelViewMatrix*vec4(b,1.0)).z);
  float h=exp(-rad*22.0);
  vCol=vec4(mix(vec3(1.0,0.34,0.07),vec3(1.0,0.80,0.48),h)*(0.5+2.6*h),smoothstep(0.0,0.15,g)*smoothstep(1.0,0.7,g)*uK*0.80*nr);`),Rv=iy($?380:620,`
float g=fract(uT*(1.1+1.5*aH.x)+aH.y), s=mix(-0.45,0.55,g), rad=0.004+0.17*pow(aH.z,1.5), an=aH.w*6.2831853;
vec3 e=normalize(abs(uDir.y)<0.9 ? cross(uDir,vec3(0.0,1.0,0.0)) : cross(uDir,vec3(1.0,0.0,0.0))), e2=cross(uDir,e), r=e*cos(an)+e2*sin(an);
float R_=sqrt(rad*rad+0.0014*exp(-s*s*150.0));
b=uDir*s+r*R_;
a=b-uDir*(0.012+0.085*aH.x*aH.x);
float cin=step(0.72,fract(aH.w*13.7)), nr=smoothstep(0.03,0.09,-(modelViewMatrix*vec4(b,1.0)).z);
w=cin>0.5 ? 0.0009+0.0014*aH.x : 0.00022+0.0007*aH.x*aH.x;
vCol=vec4(cin>0.5 ? vec3(0.10,0.05,0.03) : mix(vec3(1.0,0.30,0.05),vec3(1.0,0.86,0.60),aH.x*aH.x)*(0.8+2.6*aH.x),smoothstep(0.0,0.1,g)*smoothstep(1.0,0.8,g)*step(aH.y*0.98,uK*1.3)*min(1.0,uK*1.6)*0.9*nr);`),kv=new W0.Group;kv.add(Tv,$1,Rv);function Q1(e,t){x0.blast=Math.max(x0.blast,e),x0.away.copy(t)}var QH=new d,wT=new W0.Quaternion;function ly(e,t,a){let o=t.at,n=!!o.air&&o.state.phase!=="gone"&&o.state.atmoK>.2,r=t.alt;n&&r<7&&(x0.rime=Math.min(1,x0.rime+e/12)),t.heat>.15&&(x0.rime*=Math.exp(-e*3));let s=n&&r>9&&x0.rime>.02&&!t.landed;s&&(x0.rime=Math.max(0,x0.rime-e/16)),n||(x0.rime=0),x0.ice+=((s?Math.min(1,x0.rime*1.6):0)-x0.ice)*(1-Math.exp(-e*1.6));let l=o===void 0||!n?0:L((r-18)/40,0,1)*(1-L((r-130)/260,0,1));x0.thin+=(Math.max(l,!o.air||r>60?.16:0)-x0.thin)*(1-Math.exp(-e*1.5));let u=o.star&&o.state.phase==="alive"&&!t.under?Math.pow(1-L((r/(o.G||1)-4e3)/13e5,0,1),1.5):0;if(x0.sun+=(u-x0.sun)*(1-Math.exp(-e*1.5)),x0.blast*=Math.exp(-e/1.7),x0.blast<.02&&(x0.blast=0),Rv.visible=x0.blast>0,Rv.visible){let c=Rv.material.uniforms;c.uT.value=F.t%500,c.uK.value=Math.min(1,x0.blast*1.5),c.uDir.value.copy(x0.away).applyQuaternion(wT.copy(t.q).invert())}Tv.visible=x0.ice>.01,$1.visible=x0.sun>.01,Tv.material.uniforms.uT.value=$1.material.uniforms.uT.value=F.t%500,Tv.material.uniforms.uK.value=x0.ice;let i=$1.material.uniforms;i.uK.value=x0.sun*(.2+.8*L((r/(o.G||1)-2500)/6e4,0,1)),$1.visible&&i.uDir.value.copy(QH.copy(t.pos).sub(o.C).normalize()).applyQuaternion(wT.copy(t.q).invert())}var uy=new d(0,0,1),xf=new d,Ki=new d,Av=new d,wf=new d,XH=new d,wu=new X1.Quaternion,gf=new X1.Quaternion,yf=new X1.Matrix4;function YH(e){if(e===Ae||e.star||e.far||e.small)return;let t=null,a=.22;for(let o of e.pads){let n=Math.min(.8,o.dot(e.sun));n>a&&(a=n,t=o)}if(e.sys&&e.awake&&!e.gas){let o=null,n=-9;for(let r=0;r<90;r++){let s=XH.randomDirection(),l=s.dot(e.sun);if(l<.35||Math.abs(s.z)>.75||e.ground.isSea(s))continue;let u=-Math.abs(l-.65)-(e.ground.isSea(wf.copy(s).addScaledVector(Av.randomDirection(),.01).normalize())?0:.2);u>n&&(n=u,o=s.clone())}if(o){e.home.copy(o);return}}t&&!e.sys?e.home.copy(t):(e.home.copy(e.sun).applyAxisAngle(uy,.75),e.home.z=L(e.home.z,-.8,.8),e.home.normalize())}var bT={arrive(e,t){this.lane=null;let a=e.star||e.far?at:e.outw(e.sun,new d);if(t==="rings"){let l=e.pole,u=Math.sign(a.dot(l))||1,i=xf.copy(a).addScaledVector(l,-a.dot(l)).normalize().applyAxisAngle(l,.9),c=e.R0*1.8,f=Ki.crossVectors(l,i).normalize(),h=wf.copy(f).addScaledVector(i,-2).addScaledVector(l,-.05*u).normalize();this.pos.copy(e.C).addScaledVector(i,c).addScaledVector(l,2.4*u),this.q.setFromRotationMatrix(yf.lookAt(new d,h,Av.copy(l).multiplyScalar(u))),this.axes(),this.at=e,this.sh=null,this.auto=null,this.landed=!1,this.throttle=.25,this.speed=e.R*.25,this.pos.addScaledVector(h,-this.speed*1.015),this.drift=.002,this.heat=this.glow=0,this.alt=e.altitude(this.pos),this.lookX=this.lookY=0,this.snapCamera();return}if(this.rock=null,j1(),t==="belt"){let l=e.outw(xf.copy(e.sun).applyAxisAngle(uy,1.15).normalize(),new d),u=new d().crossVectors(e.pole,l).normalize(),i=wf.copy(u).addScaledVector(l,-.55).normalize();this.pos.copy(e.C).addScaledVector(l,e.R*7).addScaledVector(u,-e.R*3),this.q.setFromRotationMatrix(yf.lookAt(new d,i,e.pole)),this.axes(),this.at=e,this.sh=null,this.auto=null,this.landed=!1,this.throttle=.35,this.speed=1.5,this.heat=this.glow=0,this.alt=e.altitude(this.pos),this.lookX=this.lookY=0,this.snapCamera();return}YH(e);let o=xf.copy(e.star||e.far||e.small?e.outw(e.from||e.home,Ki):e.home).normalize(),n=e.pole,r=Av;e===Ae?(o.multiplyScalar(.75).addScaledVector(a,.75).normalize(),o.z+=.14,o.normalize()):!e.star&&!e.far&&!e.small&&(o.copy(e.sun).applyAxisAngle(uy,e.gas?1.05:.95),o.z=L(o.z*.7,-.7,.7)+(e.rings?.24*(Math.sign(e.sun.z)||1):.14),e.outw(o.normalize(),o)),r.copy(n).addScaledVector(o,-n.dot(o)),r.lengthSq()<1e-4&&r.set(1,0,0).addScaledVector(o,-o.x),r.normalize(),this.pos.copy(e.C).addScaledVector(o,e.R*(e.small?7.2:e.far?e.out||1.12:e.star?3.3*Math.max(e.G0||1,e.G):e.rings?4.4:2.5));let s=wf.copy(o).negate().addScaledVector(r,e.rings?.1:.24).normalize();this.q.setFromRotationMatrix(yf.lookAt(new d,s,r)),this.axes(),this.at=e,this.sh=null,this.auto=null,this.landed=!1,this.throttle=e.far?.35:0,this.speed=e.far?e.pace||9e4:e.R*.16,e.far||this.comeIn(e,t,a,o,r),this.heat=this.glow=0,this.alt=e.altitude(this.pos),this.lookX=this.lookY=0,this.snapCamera()},comeIn(e,t,a,o,n){let r=e.R,s=e.star||e.small||e.state.phase==="gone"||t!==null,l=new d,u=new d().copy(a),i=new d,c="day",f=e.small?3:1.7;if(!s){let p=e.name==="moon"?["rise","skim","night","day"]:e.rings?["rings","rise","day","skim"]:e.name==="earth"?["rise","night","day","skim"]:e.gas?["skim","rise","day","night"]:["rise","skim","day","night"],v=this.came[e.name]||0;this.came[e.name]=v+1,c=p[v%4]}if(c==="rise"){e.name==="moon"&&Ae.state.phase!=="gone"&&u.copy(Ae.C).sub(e.C).normalize(),l.copy(e.pole).addScaledVector(u,-e.pole.dot(u)),e.name==="moon"&&l.copy(a).addScaledVector(u,-a.dot(u)),l.lengthSq()<.02&&l.copy(n),l.normalize(),f=2.3,i.copy(e.C).addScaledVector(u,-1.55*r).addScaledVector(l,1.19*r);let p=wf.copy(u).addScaledVector(l,.075).normalize();this.q.setFromRotationMatrix(yf.lookAt(new d,p,l))}else if(c==="night"||c==="skim"){let p=c==="night"?2.1:1.25,v=c==="night"?1.3:1.42;l.copy(e.pole).addScaledVector(a,-e.pole.dot(a)).normalize();let g=new d().crossVectors(l,a).normalize(),y=g.clone().multiplyScalar(Math.sin(p)).addScaledVector(a,Math.cos(p)).addScaledVector(l,.22).normalize(),m=new d().copy(c==="night"?a:l).addScaledVector(y,-(c==="night"?a:l).dot(y)).normalize();f=1.5,i.copy(e.C).addScaledVector(y,v*r),m.addScaledVector(y,-.16).normalize(),this.q.setFromRotationMatrix(yf.lookAt(new d,m,y))}else if(c==="rings"){let p=Math.sign(a.dot(e.pole))||1,v=new d().copy(a).addScaledVector(e.pole,-a.dot(e.pole)).normalize().applyAxisAngle(e.pole,.75);f=1.6,i.copy(e.C).addScaledVector(v,2.75*r).addScaledVector(e.pole,.2*p*r);let g=v.clone().negate().addScaledVector(e.pole,.02*p).addScaledVector(new d().crossVectors(e.pole,v),.16).normalize();this.q.setFromRotationMatrix(yf.lookAt(new d,g,e.pole.clone().multiplyScalar(p)))}else i.copy(this.pos);this.way=c,this.axes(),this.pos.copy(i),this.alt=e.altitude(i),this.drift=L(.012*r/this.vmax(Math.max(1,this.alt)),.002,.3),this.throttle=this.drift;let h=Math.min(f*r,26e4);this.speed=h,this.pos.addScaledVector(this.f,-h*1.015)},comingIn(e){let t=this.lane;(!t||t.w!==this.at)&&(this.lane=this.setLane());let a=this.lane,o=a.d*Math.exp(-e/1.1+a.q*e*e);this.pos.copy(a.P).addScaledVector(this.f,-(o-a.d)),this.speed=o/1.1},lane:null,setLane(){let e=this.at,t=Math.max(this.speed*1.1,.001),a=e.far?e.out?40:2.6:e.star?14:30;return{w:e,P:this.pos.clone(),d:t,q:L((Math.log(a*e.R/t)-3/1.1)/9,0,.4)}},blast(e,t,a){this.inside?this.toss={t:0,T:2.2+2.4*e,k:e*.5,turns:Math.sign(this.r.dot(t)||1),away:t.clone(),push:a}:this.toss={t:0,T:2.2+3.2*e,k:e,turns:Math.sign(this.r.dot(t)||1)*Math.max(1,Math.round(2.4*e)),away:t.clone(),push:a},this.landed=!1,this.glow=Math.max(this.glow,.45+.5*e),this.soot=Math.max(this.soot,.35+.65*e),this.scuff=Math.min(1,this.scuff+.7*e),Q1(.4+.6*e,t)},turnTo(e,t,a=2.2,o=!0){let n=xf.copy(e).sub(this.pos).normalize(),r=Ki.copy(this.at.C).sub(this.pos),s=r.dot(n);o&&s>0&&r.lengthSq()-s*s<(this.at.R*1.02)**2&&n.addScaledVector(r.normalize(),-1.2).normalize();let l=Math.acos(L(this.f.dot(n),-1,1));return l>1e-4&&(l>3.1?wu.setFromAxisAngle(this.u,1):wu.setFromUnitVectors(this.f,n),gf.identity().slerp(wu,Math.min(1,t*a/l)),this.q.premultiply(gf).normalize(),this.axes()),l},goal(){return this.auto?Ht.find(e=>e.name===this.auto):void 0},autopilot(e,t){let a=this.alt,o=Math.asin(L(this.f.dot(e),-1,1)),n=this.sh;if(n&&(n.inside||n.x<60)){let i=xf.copy(n.ax).multiplyScalar(n.core||n.k<0?-1:1),c=Math.acos(L(this.f.dot(i),-1,1));return c>3?Ki.copy(this.u):Ki.copy(i),wu.setFromUnitVectors(this.f,Ki),gf.identity().slerp(wu,Math.min(1,t*1.5/Math.max(c,.001))),this.q.premultiply(gf).normalize(),this.axes(),this.throttle=c<.5?1:0,{yaw:0,pitch:0,thr:this.throttle,boost:!1}}let r=0,s=1,l=!0,u=0;if(this.auto==="dive"||this.under){let i=this.at.star,c=Pi(this.at,this.pos),f=Ir(this.at)-c;if(this.auto==="dive"){if(l=this.alt>1.5,r=i?this.under?-1.22:-.9:this.alt>6?-.5:-.4,s=1,this.under&&f<(i?4e3:30))return this.auto=null,this.throttle=i?.05:.25,{yaw:0,pitch:i?0:L(-o*3,-1,1),thr:this.throttle,boost:!1}}else r=.85;return this.throttle=s,{yaw:0,pitch:L((r-o)*3,-1,1),thr:s,boost:l}}if(this.auto==="launch"){let i=Math.max(1,this.at.s*.8);r=a<.3?.2:a<120*i?.6:Zo(.6,0,q(120*i,400*i,a)),a>420*i&&(this.auto=null,this.throttle=0,s=0,l=!1)}else if(this.goal()){let i=this.goal(),c=this.at,f=xf.copy(i.C).sub(this.pos),h=i.altitude(this.pos);if(l=!1,c!==i&&a<250)r=a<.3?.2:.7,l=!0;else{let p=f.normalize(),v=Ki.copy(c.C).sub(this.pos),g=v.dot(p);c!==i&&g>0&&v.lengthSq()-g*g<(c.R*1.15)**2&&p.addScaledVector(e,1.4).normalize();let y=Math.acos(L(this.f.dot(p),-1,1));y>1e-4&&(wu.setFromUnitVectors(this.f,p),gf.identity().slerp(wu,Math.min(1,t*.9/y)),this.q.premultiply(gf).normalize(),this.axes());let m=this.vmax(a);return l=y<.5&&h>i.R*8,s=y>.5?.15:L(h*.45/m/(l?3:1),0,1),this.throttle=s,h<i.R*.8?(this.auto=null,this.throttle=0,this.speed=Math.min(this.speed,60),{yaw:0,pitch:0,thr:0,boost:!1}):{yaw:0,pitch:0,thr:s,boost:l}}}else{let i=this.at.outw(this.at.home),c=Math.acos(L(e.dot(i),-1,1)),f=c*this.at.R,h=Ki.copy(i).addScaledVector(e,-i.dot(e)),p=Av.copy(this.f).addScaledVector(e,-this.f.dot(e));h.lengthSq()>1e-10&&p.lengthSq()>1e-6&&(h.normalize(),p.normalize(),u=L(Math.atan2(wf.crossVectors(p,h).dot(e),p.dot(h))*2.5,-1,1));let v=L(f*.22,.05,1200*Math.max(1,this.at.s))+(f<3?0:.15);r=L((v-a)/Math.max(a*.9,.4),-1,.6),Math.abs(u)>.6&&a<2&&(r=Math.max(r,.05)),l=f>6,s=f<2?L(f/2,.15,1):1;{let g=Math.hypot(f,a),y=this.vmax(a)*(l?3:1);g>3&&(s=Math.min(s,Math.max(.12,g*.11)/y))}f<.4+a*(this.at.small||this.at.star?.6:.15)&&a<(this.at.star?1e7:this.at.small?4e3:45)&&(this.auto="land")}return this.auto&&(this.throttle=s),{yaw:u,pitch:L((r-o)*3,-1,1),thr:s,boost:l}}};var ap={};j0(ap,{Feel:()=>Ea,bounce:()=>sn,dbg:()=>eC,hull:()=>Ef,loose:()=>ep,planetlight:()=>my,pull:()=>vy,update:()=>dy});import*as St from"three";var RT={transparent:!0,depthWrite:!1,side:St.DoubleSide,blending:St.CustomBlending,blendEquation:St.AddEquation,blendSrc:St.OneFactor,blendDst:St.OneMinusSrcAlphaFactor,blendSrcAlpha:St.ZeroFactor,blendDstAlpha:St.OneFactor},kT={...RT,blendDst:St.OneFactor},ZH={earth:[.4,.62,1,1],moon:[.95,.92,.86,.45],mars:[1,.46,.24,.9],mercury:[.95,.86,.74,.45],venus:[1,.84,.52,1.5],jupiter:[1,.7,.42,1.2],saturn:[1,.84,.52,1.2],uranus:[.46,.95,1,1],neptune:[.28,.48,1,1],ceres:[.9,.86,.8,.25],comet:[.7,.85,1,.25],exo:[.7,.8,.8,.7],exog:[.9,.8,.7,1]},sn=new St.DirectionalLight(16777215,0),Ea={dark:0,sling:1,bend:0,shine:0},ji=new d,Y1=new d,Qr=new St.Quaternion;function my(e,t,a){let o=e.at,n=ZH[o.name];if(!n||o.star||o.far||o.state.phase==="gone"){sn.intensity*=.9,Ea.shine=0,a.position.set(0,1,0);return}ji.copy(e.pos).sub(o.C);let r=ji.length(),s=ji.divideScalar(r),l=s.dot(at),u=Math.min(1,o.R/r),i=q(-.42,.85,l),c=Math.max(F0.col.x,F0.col.y,F0.col.z),f=i*u*u*n[3]*Math.min(1.3,c);Ea.shine=f,sn.intensity+=(7*f-sn.intensity)*.1,sn.color.setRGB(n[0],n[1],n[2]),sn.position.copy(t).addScaledVector(s,-10),sn.target.position.copy(t),sn.target.updateMatrixWorld(),a.position.copy(s);let h=Math.min(1,u*u*1.2)*i*n[3]*1;a.groundColor.lerp(JH.setRGB(n[0],n[1],n[2]),Math.min(.95,h*1.6));let p=1+18*h;a.intensity*=p,a.color.multiplyScalar(1/p)}var JH=new St.Color,fy=[[-.004,8e-4,-.036,-1,0,0],[.004,8e-4,-.036,1,0,0],[0,.003,-.034,0,1,0],[0,-.001,-.034,0,-1,0],[-.04,.0012,.018,0,1,0],[-.04,-2e-4,.018,0,-1,0],[.04,.0012,.018,0,1,0],[.04,-2e-4,.018,0,-1,0]],cy=40,bu=new St.InstancedBufferGeometry;{let e=fy.length*cy,t=new Float32Array(e*4),a=new Float32Array(e*3),o=new Float32Array(e*4);fy.forEach((n,r)=>{for(let s=0;s<cy;s++){let l=r*cy+s;t.set([Math.random(),Math.random(),Math.random(),Math.random()],l*4),a.set(n.slice(0,3),l*3),o.set([n[3],n[4],n[5],r],l*4)}}),bu.setAttribute("position",new St.BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0]),3)),bu.setIndex([0,1,2,0,2,3]),bu.setAttribute("aH",new St.InstancedBufferAttribute(t,4)),bu.setAttribute("aP",new St.InstancedBufferAttribute(a,3)),bu.setAttribute("aD",new St.InstancedBufferAttribute(o,4)),bu.instanceCount=e}var Xr=new St.Mesh(bu,new St.ShaderMaterial({...RT,uniforms:{uT:{value:0},uN:{value:new Float32Array(8)},uL:{value:1}},vertexShader:ve+`
attribute vec4 aH, aD;
attribute vec3 aP;
uniform float uT, uN[8];
varying vec2 vC;
varying float vA;
void main(){
  float k=0.0;
  for(int i=0;i<8;i++) if(abs(aD.w-float(i))<0.5) k=uN[i];
  float g=fract(uT/(0.20+0.12*aH.x)+aH.y);
  vec3 s=vec3(aH.z-0.5,aH.w-0.5,aH.x-0.5);
  vec3 p=aP+aD.xyz*(0.034*g*(0.6+0.4*k)*(0.6+0.8*aH.w))+s*0.0075*g;
  vC=position.xy;
  vA=k*(1.0-g)*(1.0-g)*smoothstep(0.0,0.04,g)*0.42;
  vec4 mv=modelViewMatrix*vec4(p,1.0);
  mv.xy+=position.xy*(0.00022+0.0030*g*g+0.0010*g);
  gl_Position=vA>0.004 ? projectionMatrix*mv : vec4(2.0,2.0,2.0,1.0);`+le+"}",fragmentShader:xe+"varying vec2 vC; varying float vA; uniform float uL; void main(){ "+de+" float d=dot(vC,vC); if(d>1.0) discard; float a=(1.0-d)*(1.0-d)*vA; gl_FragColor=vec4(vec3(0.90,0.95,1.0)*(0.75+1.1*uL)*a,a*0.45); }"}));Xr.frustumCulled=!1;Xr.renderOrder=8;Xr.visible=!1;var Z1=$?90:160,Cv=new Float32Array(Z1*3),hy=new Float32Array(Z1),ET=Array.from({length:Z1},()=>({p:new d,v:new d,t:9,l:1,s:Math.random()})),J1=new St.BufferGeometry;J1.setAttribute("position",new St.BufferAttribute(Cv,3).setUsage(St.DynamicDrawUsage));J1.setAttribute("aK",new St.BufferAttribute(hy,1).setUsage(St.DynamicDrawUsage));var MT=0,Mu=new St.Points(J1,new St.ShaderMaterial({...kT,uniforms:{uPx:{value:800}},vertexShader:ve+`
attribute float aK;
uniform float uPx;
varying float vK;
void main(){
  vK=aK;
  vec4 mv=modelViewMatrix*vec4(position,1.0);
  gl_Position=aK>0.01 ? projectionMatrix*mv : vec4(2.0,2.0,2.0,1.0);
  gl_PointSize=clamp(uPx*0.00055/max(-mv.z,1e-4),1.4,5.0);`+le+"}",fragmentShader:xe+"varying float vK; void main(){ "+de+" vec2 q=gl_PointCoord*2.0-1.0; float d=dot(q,q); if(d>1.0) discard; gl_FragColor=vec4(vec3(0.85,0.93,1.0)*vK*(1.0-d)*1.5,1.0); }"}));Mu.frustumCulled=!1;Mu.renderOrder=7;Mu.visible=!1;var eC={get w(){return[cr.x,cr.y,cr.z,bf.x,bf.y,bf.z]}},Ef=new St.Group,ep=new St.Group;Ef.add(Xr);ep.add(Mu);var ST=new St.Quaternion,TT=new d,cr=new d,bf=new d,py=!0;function tC(e,t,a,o){let n=Xr.material.uniforms.uN.value;Qr.copy(ST).invert().multiply(t.q),ST.copy(t.q),Qr.w<0&&(Qr.x*=-1,Qr.y*=-1,Qr.z*=-1,Qr.w*=-1),cr.set(Qr.x,Qr.y,Qr.z).multiplyScalar(2/Math.max(e,.001)),(py||cr.length()>4)&&(cr.set(0,0,0),py=!1),bf.copy(cr).sub(TT).multiplyScalar(1/Math.max(e,.001)),TT.lerp(cr,Math.min(1,e*14));let r=1-Math.exp(-e*22),s=Math.exp(-e*5.5),l=cr.x,u=cr.y,i=cr.z+(t.bank-(t.bank0??t.bank))/Math.max(e,.001)*.5;t.bank0=t.bank;let c=(y,m)=>{let x=L((m-.1)*1.3,0,1)*a;n[y]+=(x-n[y])*(x>n[y]?r:1-s)},f=L(bf.x*.07,-1,1)+l*.35,h=L(bf.y*.07,-1,1)+u*.35,p=i*.7;c(1,h),c(0,-h),c(3,f),c(2,-f),c(5,-p-f*.3),c(4,p+f*.3),c(6,-p+f*.3),c(7,p-f*.3);let v=0;for(let y=0;y<8;y++)if(v=Math.max(v,n[y]),n[y]>.25&&Math.random()<e*16*n[y]){let m=ET[MT=(MT+1)%Z1],x=fy[y];m.p.set(x[0],x[1],x[2]).applyQuaternion(t.q).add(t.pos),m.v.set(x[3],x[4],x[5]).multiplyScalar(D(.01,.03)).add(ji.randomDirection().multiplyScalar(.007)).applyQuaternion(t.q).addScaledVector(t.f,t.speed*.9995),m.t=0,m.l=D(2.5,6)}Xr.visible=v>.01&&!t.inside;let g=!1;for(let y=0;y<Z1;y++){let m=ET[y];if(m.t>=m.l){hy[y]=0;continue}m.t+=e,m.p.addScaledVector(m.v,e),g=!0,Cv[y*3]=m.p.x-Q.x,Cv[y*3+1]=m.p.y-Q.y,Cv[y*3+2]=m.p.z-Q.z;let x=m.t/m.l;hy[y]=Math.min(1,m.t*6)*(1-x)*(.25+1.3*Math.pow(Math.abs(Math.sin(m.t*(3+5*m.s)+m.s*40)),8))}Mu.visible=g,g&&(J1.attributes.position.needsUpdate=J1.attributes.aK.needsUpdate=!0,Mu.material.uniforms.uPx.value=o)}var AT=$?260:460,Fv=1.7,tp=new St.InstancedBufferGeometry;tp.setAttribute("position",new St.BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0]),3));tp.setIndex([0,1,2,0,2,3]);tp.setAttribute("aS",new St.InstancedBufferAttribute(Float32Array.from({length:AT*4},()=>Math.random()),4));tp.instanceCount=AT;var Eu=new St.Mesh(tp,new St.ShaderMaterial({...kT,uniforms:{uE:{value:new d},uF:{value:new d(0,0,1)},uSun:{value:at},uV:{value:0},uK:{value:0},uPx:{value:.001}},vertexShader:ve+`
attribute vec4 aS;
uniform vec3 uE, uF, uSun;
uniform float uV, uK, uPx;
varying vec2 vC;
varying float vA;
void main(){
  vec3 c=(fract(aS.xyz-uE+0.5)-0.5)*${Fv.toFixed(2)};
  float d=length(c);
  vec3 v=c/max(d,1e-4);
  float w=max(0.00010+0.00016*aS.w,d*uPx*0.62), l=max(w,0.055*uV*(0.5+aS.w));
  vec3 s=normalize(cross(uF,c)+1e-5), q=l>w*1.5 ? uF : normalize(cross(s,v));
  float mu=max(dot(v,uSun),0.0);
  vC=position.xy;
  vA=(0.42+0.55*mu+2.2*pow(mu,10.0))*(0.25+0.75*aS.w)*(1.0-smoothstep(${(Fv*.3).toFixed(2)},${(Fv*.49).toFixed(2)},d))*smoothstep(0.03,0.16,d)*uK/(1.0+0.6*l/w*0.05);
  gl_Position=vA>0.004 ? projectionMatrix*viewMatrix*vec4(c+q*position.x*l+s*position.y*w,1.0) : vec4(2.0,2.0,2.0,1.0);`+le+"}",fragmentShader:xe+"varying vec2 vC; varying float vA; void main(){ "+de+" float a=(1.0-vC.y*vC.y)*(1.0-vC.x*vC.x)*vA; if(a<0.002) discard; gl_FragColor=vec4(vec3(1.0,0.93,0.82)*a,1.0); }"}));Eu.frustumCulled=!1;Eu.renderOrder=6;Eu.visible=!1;ep.add(Eu);var zv=new d,Hv=0;function dy(e,t,a,o,n,r,s,l,u){let i=n&&!u;Ef.position.subVectors(t.pos,Q),Ef.quaternion.copy(t.q),Xr.material.uniforms.uT.value=F.t%500,Xr.material.uniforms.uL.value=.25+.75*l,i&&!t.landed?tC(e,t,o,r):(py=!0,Xr.visible=!1,Mu.visible=!1,Xr.material.uniforms.uN.value.fill(0));let c=i?o*(a.star||a.far?.25:1)*(.15+.85*l):0;if(Hv+=((t.landed?0:.3*Math.pow(Math.log10(1+t.speed*2),1.35))-Hv)*(1-Math.exp(-e*3)),Eu.visible=c>.02,Eu.visible){let p=Eu.material.uniforms;zv.addScaledVector(t.f,e*Hv/Fv);for(let v of["x","y","z"])zv[v]=(zv[v]%1+1)%1,p.uE.value[v]=zv[v];p.uF.value.copy(t.f),p.uV.value=Hv,p.uK.value=c,p.uPx.value=1/r}let f=0;{let p=s.dot(at);if(f=l*q(.2,.92,p),!a.star&&!a.far&&a.state.phase!=="gone"){ji.copy(a.C).sub(Q);let v=ji.length(),g=Math.min(1,a.R/v);Y1.copy(ji).divideScalar(v);let y=q(-.35,.6,-Y1.dot(at)),m=q(-.3,.75,Y1.dot(s)+g*.6);f=Math.max(f,m*q(.02,.45,g)*y*.95)}(a.star||a.far)&&(f=1),(a.state.phase==="gone"||a.state.phase==="cracking")&&(f=Math.max(f,.8))}let h=u?0:(1-f)*o;Ea.dark+=(h-Ea.dark)*(1-Math.exp(-e*(h>Ea.dark?.28:3.2))),Ea.glare=f}function vy(e,t,a,o){let n=t.at,r=ji.copy(t.pos).sub(n.C),s=r.length();r.divideScalar(s);let l=n.R*(n.star?Math.max(1,n.G||1):1),u=n.small||n.far||n.state.phase==="gone"?0:n.star?1.5:n.gas?1.35:n.name==="moon"||n.name==="ceres"?.6:1,i=l/s,c=q(.1,.3,(s-l)/l),f=1-Math.abs(t.f.dot(r)),h=t.f.dot(r),p=s*Math.sqrt(Math.max(0,1-h*h))/l,v=Math.min(.55,1.05*u*i/s*t.speed)*c*(.35+.65*a)*(h<0?q(1.22,1.75,p)*(t.f.dot(r)>-.985?1:0):1-q(.75,.97,h));Ea.bend=v,v>1e-5&&f>.01&&(Y1.crossVectors(t.f,r).negate().normalize(),t.q.premultiply(Qr.setFromAxisAngle(Y1,v*e)).normalize(),t.axes());let g=u*c*q(.22,.65,i)*q(.15,.6,f)*Math.min(1,o*1.4);g>.03?Ea.sling+=(1+1.1*g-Ea.sling)*(1-Math.exp(-e*(1+1.1*g>Ea.sling?.55:.07))):Ea.sling+=(1-Ea.sling)*(1-Math.exp(-e*.1))}import*as st from"three";var aC=.01,Su="#b98cff",op="#ffb347",xy="#e8e4ff";function zT(){let e=new st.Group;e.scale.setScalar(aC),e.visible=!1;let t=new st.MeshStandardMaterial({color:1381146,metalness:.55,roughness:.42}),a=new st.MeshStandardMaterial({color:789264,metalness:.1,roughness:.85}),o=new st.MeshBasicMaterial({color:new st.Color(.62,.3,1.2)}),n=(p,v,g=0,y=0,m=0,x=0,b=0,S=0)=>{let E=new st.Mesh(p,v);return E.position.set(g,y,m),E.rotation.set(x,b,S),E.frustumCulled=!1,e.add(E),E},r=(p,v,g=t)=>{let y=new st.CatmullRomCurve3(p.map(x=>new d(...x))),m=new st.Shape;return m.moveTo(-v,-v*.55),m.lineTo(v,-v*.55),m.lineTo(v*.6,v*.55),m.lineTo(-v*.6,v*.55),m.closePath(),n(new st.ExtrudeGeometry(m,{steps:26,bevelEnabled:!1,extrudePath:y}),g)};for(let p of[-1,1])r([[p*.1,1.32,-.3],[p*.34,1.02,-1.55],[p*.78,.1,-2.55],[p*1.02,-.78,-2.75]],.05),r([[p*.98,.85,.2],[p*1.22,.42,-1.1],[p*1.34,-.35,-2],[p*1.3,-.85,-2.3]],.06),r([[p*1.36,-.62,.8],[p*1.42,-.6,-1],[p*1.12,-.8,-2.6]],.075),r([[p*1.31,-.545,.7],[p*1.36,-.53,-1],[p*1.07,-.725,-2.55]],.01,o);r([[-1.02,.86,-.75],[-.55,1.18,-.95],[0,1.27,-1],[.55,1.18,-.95],[1.02,.86,-.75]],.055);let s=new st.Shape;s.moveTo(-1.18,0),s.lineTo(-.92,.46),s.lineTo(-.36,.6),s.lineTo(.36,.6),s.lineTo(.92,.46),s.lineTo(1.18,0),s.lineTo(1,-.5),s.lineTo(-1,-.5),s.closePath(),n(new st.ExtrudeGeometry(s,{depth:.1,bevelEnabled:!0,bevelSize:.03,bevelThickness:.03,bevelSegments:2}),t,0,-1.02,-2.36,-.42),n(new st.BoxGeometry(1.5,.05,.42),a,0,-.475,-2.36,.1);for(let p of[-1,1])n(new st.BoxGeometry(.62,.05,.4),a,p*.98,-.6,-2.26,.1,p*.1,-p*.3),n(new st.BoxGeometry(.42,.5,1.7),t,p*1.15,-1.25,-1.1);n(new st.BoxGeometry(1.44,.01,.012),o,0,-.497,-2.14,.1),n(new st.BoxGeometry(3.2,.1,4.2),a,0,-1.78,-1),n(new st.BoxGeometry(2.6,.75,.1),t,0,-1.52,-2.25),n(new st.BoxGeometry(.52,.42,1.3),t,0,-1.55,-1.35,-.25);let l=[[-.475,.42,.34,.12],[0,.44,.38,0],[.475,.42,.34,-.12]].map(([p,v,g,y])=>{let m=document.createElement("canvas");m.width=256,m.height=Math.round(256*g/v);let x=new st.CanvasTexture(m);return x.generateMipmaps=!1,x.minFilter=st.LinearFilter,n(new st.BoxGeometry(v+.05,g+.05,.03),a,p,-.775,-2.15,-.42,y),n(new st.PlaneGeometry(v,g),new st.MeshBasicMaterial({map:x,color:new st.Color(1.25,1.25,1.25),toneMapped:!1}),p,-.767,-2.13,-.42,y),{c:m,t:x,g:m.getContext("2d"),W:m.width,H:m.height}});for(let p=0;p<14;p++)n(new st.BoxGeometry(.035,.018,.02),p%5===2?new st.MeshBasicMaterial({color:new st.Color(2.2,1,.25)}):p%3?a:o,-.62+p*.095,-.995,-2.05,-.42);let u=new st.Mesh(new st.PlaneGeometry(1.5,1.5),new st.ShaderMaterial({transparent:!0,depthWrite:!1,depthTest:!1,blending:st.AdditiveBlending,uniforms:{uRoll:{value:0},uPitch:{value:0},uK:{value:1}},vertexShader:ve+"varying vec2 vP; void main(){ vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); "+le+"}",fragmentShader:xe+"varying vec2 vP; uniform float uRoll, uPitch, uK; float ln(float d, float w){ return smoothstep(w,w*0.3,abs(d)); } void main(){ "+de+`
 vec2 p=vP;
 float r=length(p), w=0.0045, k=0.0;
 k+=ln(r-0.065,w)*0.9;
 k+=ln(p.y,w)*step(0.085,abs(p.x))*step(abs(p.x),0.13);
 k+=ln(p.x,w)*step(0.085,p.y)*step(p.y,0.12);
      float c=cos(uRoll), s=sin(uRoll);
      vec2 q=vec2(c*p.x+s*p.y,-s*p.x+c*p.y);
      q.y-=uPitch;
      float n=floor(q.y/0.20+0.5);
      float y=q.y-n*0.20, ww=abs(n)<0.5 ? 0.46 : 0.20;
      float bar=ln(y,w)*step(0.10,abs(q.x))*step(abs(q.x),ww);
      if(n<-0.5) bar*=step(0.5,fract(q.x*28.0));
      bar+=ln(abs(q.x)-ww,w)*step(abs(y+0.012*sign(n)),0.012);
      k+=bar*0.55*smoothstep(0.50,0.34,abs(p.y));
      if(k<0.004) discard;
      gl_FragColor=vec4(vec3(0.62,0.42,1.15)*k*uK,1.0);
      }`}));u.position.set(0,.02,-2.9),u.renderOrder=12,u.frustumCulled=!1,e.add(u);let i=new st.Mesh(new st.CylinderGeometry(2.6,3.4,9,40,1,!0),new st.ShaderMaterial({side:st.DoubleSide,transparent:!0,depthWrite:!1,uniforms:{tN:{value:null},uT:{value:0},uK:{value:0}},blending:st.CustomBlending,blendEquation:st.AddEquation,blendSrc:st.OneFactor,blendDst:st.OneMinusSrcAlphaFactor,blendSrcAlpha:st.ZeroFactor,blendDstAlpha:st.OneFactor,vertexShader:ve+"varying vec2 vU; varying vec3 vP; void main(){ vU=uv; vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); "+le+"}",fragmentShader:xe+"uniform sampler2D tN; uniform float uT, uK; varying vec2 vU; varying vec3 vP; void main(){ "+de+`
 float low=0.5+0.5*vP.z/3.0*-1.0, n=texture2D(tN,vec2(vU.x*4.0,vU.y*0.35-uT*1.3)).r*0.6+texture2D(tN,vec2(vU.x*9.0,vU.y*0.8-uT*2.3)).g*0.4;
 float a=smoothstep(0.62-0.45*uK*low,1.0,n+0.32*low)*uK*smoothstep(0.0,0.25,vU.y)*smoothstep(1.0,0.75,vU.y);
 vec3 c=mix(vec3(1.5,0.28,0.16),vec3(2.6,1.5,0.8),smoothstep(0.3,0.9,a));
 gl_FragColor=vec4(c*a*0.9+vec3(0.55,0.17,0.13)*uK*uK*low*low*0.5,a*0.5);
 }`}));i.rotation.x=-Math.PI/2,i.position.set(0,0,-3),i.renderOrder=11,i.frustumCulled=!1,i.visible=!1,e.add(i),e.traverse(p=>{p.frustumCulled=!1});let c=(p,v,g,y,m,x=xy,b="left")=>{p.font=`600 ${m}px "Chakra Petch",sans-serif`,p.fillStyle=x,p.textAlign=b,p.fillText(v,g,y)},f=9,h=new d;return{root:e,update(p,v,g,y){if(u.material.uniforms.uRoll.value=g,u.material.uniforms.uPitch.value=y,u.material.uniforms.uK.value=v.jump?.25:1,i.visible=v.heat>.02,i.visible){let m=i.material.uniforms;m.tN.value=zt(),m.uT.value=F.t%500,m.uK.value=v.heat}if(f+=p,!(f<.12)){f=0;{let{g:m,t:x,W:b,H:S}=l[0];m.fillStyle="#07060d",m.fillRect(0,0,b,S),c(m,"ALTITUDE",14,28,17,Su),c(m,v.alt,14,66,38),c(m,"SPEED",14,108,17,Su),c(m,v.spd,14,146,38),c(m,v.regime.slice(0,26),14,186,17,op),x.needsUpdate=!0}{let{g:m,t:x,W:b,H:S}=l[1],E=b/2,w=S/2+4;m.fillStyle="#07060d",m.fillRect(0,0,b,S),m.strokeStyle="rgba(185,140,255,.35)",m.lineWidth=2;for(let k of[28,58,88])m.beginPath(),m.ellipse(E,w,k,k*.92,0,0,7),m.stroke();m.beginPath(),m.moveTo(E,w-88),m.lineTo(E,w+88),m.moveTo(E-96,w),m.lineTo(E+96,w),m.stroke();for(let k of Ht){if(!G0(k))continue;h.subVectors(k.C,v.ship.pos).normalize();let O=h.dot(v.ship.f),V=Math.acos(Math.max(-1,Math.min(1,O)))/Math.PI*88,M=h.dot(v.ship.r),T=h.dot(v.ship.u),A=Math.hypot(M,T)||1,C=E+M/A*V,N=w-T/A*V,G=k===v.ship.at;m.fillStyle=k.title===v.target?op:G?xy:Su,m.beginPath(),m.arc(C,N,G?8:4.5,0,7),m.fill(),c(m,k.title,C+8,N+5,14,k.title===v.target?op:xy)}x.needsUpdate=!0}{let{g:m,t:x,W:b}=l[2];m.fillStyle="#07060d",m.fillRect(0,0,b,l[2].H),c(m,"ENGINES",14,28,17,Su);let S=Math.min(1,v.burn/2.8);for(let E=0;E<20;E++)m.fillStyle=E/20<S?E>14?op:Su:"rgba(185,140,255,.16)",m.fillRect(14+E*11.6,40,8,26);c(m,"HULL HEAT",14,96,17,Su);for(let E=0;E<20;E++)m.fillStyle=E/20<v.heat?"#ff6a3c":"rgba(185,140,255,.16)",m.fillRect(14+E*11.6,106,8,14);c(m,v.target?v.target.toUpperCase():"NO TARGET",14,152,20,v.target?op:Su),c(m,v.dist||"",14,180,21),x.needsUpdate=!0}}}}}var Tu={};j0(Tu,{bump:()=>wy,by:()=>Dv,group:()=>fr,thick:()=>_T,update:()=>yy,warm:()=>gy});import*as No from"three";var fr=new No.Group;fr.visible=!1;var oC=[{box:.7,n:$?260:500,lo:6e-4,hi:.004,thick:.2},{box:4,n:$?800:1500,lo:.006,hi:.045,thick:.45},{box:26,n:$?900:1700,lo:.04,hi:.36,thick:.75},{box:110,n:$?800:1500,lo:.16,hi:1.05,thick:1}],nC=ve+`attribute vec4 aS, aR; uniform vec3 uE; uniform float uBox, uThick, uDen, uT; varying vec3 vN, vO, vW; varying float vK;
vec3 spin(vec3 v, vec3 k, float a){ float c=cos(a), s=sin(a); return v*c+cross(k,v)*s+k*dot(k,v)*(1.0-c); }
void main(){
  vec3 c=vec3((fract(aS.xy-uE.xy+0.5)-0.5)*uBox,(aS.z*2.0-1.0)*abs(aS.z*2.0-1.0)*uThick-uE.z);
  float d=length(c), k=(1.0-smoothstep(uBox*0.34,uBox*0.49,d))*step(aR.w,uDen);
  float a=uT*(0.05+0.5*fract(aR.w*91.7))+aR.w*50.0;
  vec3 ax=normalize(aR.xyz-0.5);
  vec3 p=spin(position*vec3(1.0,0.72+0.5*fract(aR.w*13.1),0.8+0.4*fract(aR.w*37.7)),ax,a)*aS.w*k;
  vN=spin(normal,ax,a);
  vO=position+aR.xyz*9.0;
  vK=fract(aR.w*57.3);
  vW=c+p;
  gl_Position=k>0.001 ? projectionMatrix*modelViewMatrix*vec4(vW,1.0) : vec4(2.0,2.0,2.0,1.0);`+le+"}",rC=xe+`
uniform vec3 uSun;
uniform float uLit;
uniform vec3 uPl, uGl;
varying vec3 vN, vO, vW;
varying float vK;
float h(vec3 p){
  p=fract(p*0.3183+0.1);
  p*=17.0;
  return fract(p.x*p.y*p.z*(p.x+p.y+p.z));
}
float n3(vec3 x){
  vec3 i=floor(x), f=fract(x);
  f=f*f*(3.0-2.0*f);
  return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);
}
void main(){ `+de+`
 float a=n3(vO*2.3), b=n3(vO*7.1), c=n3(vO*19.0);
 vec3 n=normalize(normalize(vN)+(vec3(b,c,a)-0.5)*0.55), v=normalize(-vW);
 float dirt=smoothstep(0.45,0.8,a*0.6+b*0.4+vK*0.18);
 vec3 alb=mix(vec3(0.62,0.66,0.72),vec3(0.27,0.21,0.17),dirt)*(0.55+0.6*c)*(0.7+0.5*vK);
  float l=max(dot(n,uSun),0.0), sp=pow(max(dot(n,normalize(uSun+v)),0.0),mix(70.0,14.0,dirt))*(1.0-dirt), thru=pow(max(dot(-v,uSun),0.0),5.0)*(1.0-dirt)*0.35;
  float ps=max(dot(n,uPl),0.0);
  gl_FragColor=vec4(alb*(l*1.02*uLit+(vec3(0.18,0.15,0.10)*0.55+uGl)*ps+vec3(0.030,0.033,0.040))+vec3(0.9,0.95,1.0)*(sp*0.8+thru)*uLit+step(0.965,c)*sp*3.0*uLit,1.0);
  }`,np=null,rp=[],co=new d,HT={value:new d},CT={value:new d},sC=new d,FT={value:1},DT={value:0};function LT(){let e=zn({form:"boulder",curve:1,seed:5,size:2,detail:$?5:8,facets:9,cut:.5,sharp:.6,lumps:.5,rough:.5,elong:.2,flat:.15});for(let a of oC){let o=new No.InstancedBufferGeometry,n=new Float32Array(a.n*4),r=new Float32Array(a.n*4);o.setAttribute("position",new No.BufferAttribute(e.position,3)),o.setAttribute("normal",new No.BufferAttribute(e.normal,3)),o.setIndex(new No.BufferAttribute(e.index,1));for(let u=0;u<a.n;u++)n.set([Math.random(),Math.random(),Math.random(),a.lo+(a.hi-a.lo)*Math.pow(Math.random(),3)],u*4),r.set([Math.random(),Math.random(),Math.random(),Math.random()],u*4);o.setAttribute("aS",new No.InstancedBufferAttribute(n,4)),o.setAttribute("aR",new No.InstancedBufferAttribute(r,4)),o.instanceCount=a.n;let s={uE:{value:new d},uBox:{value:a.box},uThick:{value:a.thick},uDen:{value:0},uT:DT,uSun:{value:I0.sun},uLit:FT,uPl:HT,uGl:CT},l=new No.Mesh(o,new No.ShaderMaterial({uniforms:s,vertexShader:nC,fragmentShader:rC}));l.frustumCulled=!1,fr.add(l),rp.push({L:a,U:s,S:n,Q:r})}let t=new Image;t.onload=()=>{let a=document.createElement("canvas");a.width=t.width,a.height=1;let o=a.getContext("2d",{willReadFrequently:!0});o.drawImage(t,0,0,t.width,1,0,0,t.width,1);let n=o.getImageData(0,0,t.width,1).data;np=Float32Array.from({length:t.width},(r,s)=>n[s*4+3]/255)},t.src=I0.rings.map}function _T(e){if(!np)return 0;let t=Math.hypot(e.x,e.y)/I0.R0,a=(t-I0.rings.r0)/(I0.rings.r1-I0.rings.r0);return a<0||a>1?0:np[Math.min(np.length-1,Math.floor(a*np.length))]}function Dv(e){co.copy(e).sub(I0.C).applyQuaternion(I0.Qi);let t=Math.hypot(co.x,co.y)/I0.R0,a=I0.rings;return t>a.r0-.03&&t<a.r1+.03?co.z:null}var gy=()=>(rp.length||LT(),fr);function yy(e){let t=Q.distanceTo(I0.C)<I0.R0*2.6,a=t?Dv(Q):null,o=a!==null&&Math.abs(a)<75;if(fr.visible=o,t&&!rp.length&&LT(),!o)return;DT.value=F.t%5e3,_c(Q,CT.value,sC),fr.quaternion.copy(I0.Q),co.copy(Q).sub(I0.C).applyQuaternion(I0.Qi);let n=_T(co),r=co.dot(I0.sun)/I0.R0,s=Math.sqrt(Math.max(0,co.lengthSq()/I0.R0**2-r*r));FT.value=r<0?L((s-.985)/.03,0,1):1,HT.value.copy(co).normalize().negate();for(let{L:l,U:u}of rp){let i=l.box;u.uE.value.set((co.x/i%1+1)%1,(co.y/i%1+1)%1,co.z),u.uDen.value+=(Math.min(1,n*1.15)-u.uDen.value)*Math.min(1,e*1.5+(u.uDen.value===0?1:0))}}var iC=new d;function wy(e,t){if(!fr.visible||(co.copy(e).sub(I0.C).applyQuaternion(I0.Qi),Math.abs(co.z)>1.8))return 0;for(let{L:a,U:o,S:n,Q:r}of rp){if(a.hi<.03)continue;let s=a.box,l=o.uDen.value;for(let u=0;u<a.n;u++){if(r[u*4+3]>l)continue;let i=n[u*4+3];if(i<.012)continue;let c=n[u*4]-co.x/s+.5;if(c=(c-Math.floor(c)-.5)*s,c>i+t||c<-i-t)continue;let f=n[u*4+1]-co.y/s+.5;if(f=(f-Math.floor(f)-.5)*s,f>i+t||f<-i-t)continue;let h=n[u*4+2]*2-1,p=h*Math.abs(h)*a.thick-co.z,v=Math.hypot(c,f,p),g=i*.85+t;if(v<g&&v>1e-6)return e.addScaledVector(iC.set(-c,-f,-p).divideScalar(v).applyQuaternion(I0.Q),g-v),i}}return 0}var Ru={};j0(Ru,{OFF:()=>Sy,Skip:()=>Gt,can:()=>ip,events:()=>Mf,place:()=>Ry,reset:()=>sp,steer:()=>Ty});import*as NT from"three";var Sy=T4,Gt={phase:null,n:0,t:0,e0:0,e1:0,rest:0,k:0},Mf={touch(){},over(){}},lC=4,PT=.62,OT=.36,VT=1.5,by=new d,Ey=new NT.Quaternion,qT=e=>e.air&&!e.gas&&!e.star&&e.state.phase==="alive"&&e.state.atmoK*(e.airK??1)>.25,ip=e=>!Sy&&!e.landed&&qT(e.at)&&e.alt>e.at.air.km*.5&&e.alt<2600,My=(e,t,a)=>{Math.abs(a)<1e-6||(by.crossVectors(e.f,t),!(by.lengthSq()<1e-6)&&(Ey.setFromAxisAngle(by.normalize(),a),e.q.premultiply(Ey).normalize(),e.vd&&e.vd.applyQuaternion(Ey),e.axes()))};function sp(){Gt.phase=null,Gt.n=0,Gt.k=0}function Ty(e,t,a,o,n){Gt.k*=Math.exp(-t*2.2),Gt.rest-=t;let r=e.at,s=e.auto==="skip";if(Sy||!qT(r)||n||e.under||e.auto&&!s)return s&&(e.auto=null),sp(),null;let l=r.air.km,u=Math.asin(L(e.f.dot(a),-1,1)),i=s?{thr:1,boost:!0}:null;if(s&&(e.throttle=1),!s&&Math.abs(o)>.35)return Gt.phase&&(Gt.phase=null,Gt.rest=2.5),Gt.n=0,null;if(Gt.phase)if(Gt.phase==="touch"){Gt.t+=t;let c=Math.min(1,Gt.t/VT),f=Gt.e0+(Gt.e1-Gt.e0)*q(0,1,c),h=Math.sin(Math.PI*Math.min(1,c*1.05+.02));My(e,a,L(f-u,-1.6*t,1.6*t)),Gt.k=Math.max(Gt.k,h),e.heat=Math.max(e.heat,.98*h),e.speed*=1-.07*Math.min(1,t/VT),F.shake=Math.max(F.shake,.75*h),c>=1&&(Gt.phase="arc",Gt.t=0,s&&Gt.n>=lC&&(e.auto=null,e.throttle=.6,Mf.over(e),sp(),Gt.rest=6))}else Gt.t+=t,u>-Gt.e1*.92&&My(e,a,-Gt.e1/(2.9+.35*l/100)*t*(.55+.9*q(.2,2.2,Gt.t))),(e.alt<l*PT&&u<-.012||Gt.t>16)&&(Gt.phase=null,Gt.t>16&&(Gt.n=0));else if(e.alt<l*PT&&e.alt>l*OT&&e.speed>4.5&&u<-.012&&u>-.42&&Gt.rest<=0)Gt.phase="touch",Gt.t=0,Gt.n++,Gt.e0=u,Gt.e1=L(-u*1.15+.08,.18,.42)*Math.pow(.95,Gt.n-1),Mf.touch(e,Gt.n);else if(s){let c=e.alt>l*1.6?-.55:e.alt>l*.82?-.38:e.alt<l*OT?.45:-.2;My(e,a,L((c-u)*1.6,-.7,.7)*t)}else(e.alt>l*2.2||e.speed<3)&&(Gt.n=0);return i}var Ry=e=>Gt.phase==="touch"?"Bounce "+Gt.n:Gt.phase==="arc"?"Thrown clear of the air":e.auto==="skip"?"Autopilot: coming in shallow":null;var hr=new Bt.Scene,Fn=new Bt.DirectionalLight(16773856,3.2),xa=new Bt.HemisphereLight(7311296,2106412,.9),Rf=new Bt.DirectionalLight(16777215,0),Ns=new d,ky=new d;hr.add(Fn,Fn.target,xa,Rf,Rf.target,sn,sn.target,Ef,ep);var ca=new Bt.Group,qs=new Bt.Group;ca.add(qs);hr.add(ca);var uC=.001,Is=new Bt.Mesh(new Bt.PlaneGeometry(2,2),new Bt.ShaderMaterial({uniforms:{uK:{value:1}},transparent:!0,depthWrite:!1,side:Bt.DoubleSide,vertexShader:ve+"varying vec2 vP; void main(){ vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); "+le+"}",fragmentShader:xe+"varying vec2 vP; uniform float uK; void main(){ "+de+`
 float r=length(vP), a=atan(vP.y,vP.x), w=0.06+0.12*uK, n=0.75+0.25*sin(a*9.0+uK*4.0)*sin(a*23.0-uK*7.0), k=exp(-pow((r-0.82)/w,2.0))*(r<0.82 ? 1.0 : exp(-(r-0.82)*18.0))*n*(1.0-uK)*(1.0-uK)*smoothstep(0.0,0.08,uK)*0.6;
 if(k<0.003) discard;
 gl_FragColor=vec4(vec3(0.88,0.93,1.0)*k,k);
 }`,blending:Bt.CustomBlending,blendEquation:Bt.AddEquation,blendSrc:Bt.OneFactor,blendDst:Bt.OneMinusSrcAlphaFactor,blendSrcAlpha:Bt.ZeroFactor,blendDstAlpha:Bt.OneFactor}));Is.frustumCulled=!1;Is.visible=!1;Is.renderOrder=9;var Lv=9,Sf,$i,cC=new Bt.Quaternion,fC=new Bt.Euler,ku,Qi,IT,H={...Y6,...bT,pos:new d,q:new Bt.Quaternion,f:new d,u:new d,r:new d,speed:0,throttle:0,boost:!1,alt:0,heat:0,landed:!0,stick:{x:0,y:0},auto:null,at:Ae,camPos:new d,camQ:new Bt.Quaternion,push:0,trail:null,fell:0,boom:0,inside:!1,lookX:0,lookY:0,lookT:9,burn:.35,swell:1,vac:0,soot:0,toss:null,drift:0,came:{},hard:!1,scuff:0,glow:0,belly:0,bank:0,pitchVis:0,wy:0,wp:0,bankV:0,vd:null,slip:0,kick:0,gx:0,ga:0,v0:0,fovK:0,wasHard:!1,ready:!1,async init(e){let t=await new iv().loadAsync(M3?"assets/dagger.glb":"assets/dagger2k.glb");e();let a=t.scene;a.scale.setScalar(uC),a.rotation.y=pC,a.traverse(o=>{o.isMesh&&(o.frustumCulled=!1,o.material&&(o.material.envMapIntensity=.6,M3||(o.material.side=Bt.FrontSide,o.geometry=$6(o.geometry))))}),qs.add(a),this.model=a,ku=$m(uc?.35:0);{let o=new Bt.Group;o.scale.copy(a.scale),o.rotation.copy(a.rotation),Qi=ds("ship"),IT=SE(a),o.add(ku,Qi.mesh),Sf=new Bt.Group,Fx(a),Sf.add(a,o,Is,au),qs.add(Sf),$i=zT(),ca.add($i.root,kv)}this.reset(),this.ready=!0},reset(){this.at=Ae;let e=Ae.home;this.pos.copy(e).multiplyScalar(6371+Ae.groundAt(e)+ko(this.at));let t=new d().copy(at).addScaledVector(e,-at.dot(e)).normalize().applyAxisAngle(e,-.5);this.q.setFromRotationMatrix(new Bt.Matrix4().lookAt(new d,t,e)),this.speed=0,this.throttle=0,this.landed=!0,this.auto=null,this.burn=0,this.heat=0,this.glow=0,this.axes(),this.snapCamera()},carried(e,t,a,o){for(let n of this.lane?[this.pos,this.camPos,this.lane.P]:[this.pos,this.camPos])n.sub(t).applyQuaternion(o).add(t).add(a);this.q.premultiply(o).normalize(),this.camQ.premultiply(o),this.axes()},axes(){this.f.set(0,0,-1).applyQuaternion(this.q),this.u.set(0,1,0).applyQuaternion(this.q),this.r.set(1,0,0).applyQuaternion(this.q)},under:!1,press:0,soft(e){return e.gas&&!e.far&&(!e.star||e.state.phase==="alive")&&e.state.phase!=="gone"&&!(e.cut&&e.cut.on)&&(e.peeled||0)<3},vmax(e){return L(.16+.085*e+4e-5*e*e,.16,3e4+6e4*q(4e5,6e6,e))},update(e){let t=this.at=j.on&&j.moved?j.to:uM(this.pos),a=E=>t.altitude(E),o=t.state.phase==="gone",n=Ay(t,this.pos,_v);this.alt=a(this.pos);let r=this.sh=this.findShaft(t);if((o||r&&r.inside)&&this.landed&&(this.landed=!1),j.on){this.landed=!1,this.auto=null,this.throttle=j.phase==="out"?this.drift:0,this.heat*=Math.exp(-e*3),this.push=1+3*j.push;let E=j.phase==="out";j.phase==="charge"?(this.turnTo(j.aim||j.to.C,e),this.speed+=(Math.min(Math.max(this.alt,40)*.6,4e3)*j.push-this.speed)*Math.min(1,e*3),this.pos.addScaledVector(this.f,this.speed*e)):j.near!==null&&!E?this.comingIn(j.near):E&&(this.speed=Math.max(this.vmax(Math.max(0,this.alt))*this.drift,this.speed*Math.exp(-e/1.1)),this.pos.addScaledVector(this.f,this.speed*e)),this.bank+=(.1*Math.sin(F.t*1.3)*j.push-this.bank)*Math.min(1,e*2),this.pitchVis+=(.03*Math.sin(F.t*1.9)*j.push-this.pitchVis)*Math.min(1,e*2),this.alt=a(this.pos),this.followCamera(e,n);return}if(Jx(this,e,!1)){this.alt=a(this.pos),this.followCamera(e,n);return}if(this.belt=t.belt&&W1()&&!o,this.rock&&(this.auto&&(this.throttle=.4,this.auto=this.auto==="rock"?null:this.auto),oy(this,e,this.throttle))){this.push=0,this.heat=0,this.alt=a(this.pos),this.followCamera(e,_v.copy(this.u));return}if(this.auto==="rock")if(this.throttle=0,!this.belt||!this.aimRock)this.auto=null;else{ny(this,e,this.aimRock),this.alt=a(this.pos),this.followCamera(e,n);return}this.push=0;let s=-this.stick.x,l=this.stick.y,u=this.throttle,i=this.boost;if(this.auto==="land"){let E=Xi.copy(this.f).addScaledVector(n,-this.f.dot(n)).normalize();this.q.premultiply(Cn.setFromUnitVectors(this.f,Tf.copy(this.f).lerp(E,Math.min(1,e*2)).normalize())).normalize(),this.axes();{let w=Xi.copy(n).addScaledVector(this.f,-n.dot(this.f)).normalize(),k=Math.atan2(Tf.crossVectors(this.u,w).dot(this.f),this.u.dot(w));this.q.premultiply(Cn.setFromAxisAngle(this.f,k*Math.min(1,2.5*e))).normalize(),this.axes()}this.speed*=Math.exp(-e*3),this.pos.addScaledVector(this.f,this.speed*e).addScaledVector(n,-Math.min(this.alt-ko(this.at),Math.max(.004,this.at.star?Math.min((this.alt-ko(this.at))*.45+2,12e4):this.alt*.9)*e)),this.alt=a(this.pos),this.throttle=0,this.heat*=.9,this.push=this.alt>ko(this.at)+.002?.75:0,this.alt<=ko(this.at)+5e-4&&(this.landed=!0,this.auto=null,this.speed=0),this.followCamera(e,n);return}{let E=this.soft(t),w=t.star?900:0;!E||this.alt>ko(t)+3+w?this.under=!1:this.under||(this.press=this.auto!=="dive"&&!(this.auto===null&&this.alt<ko(t)+.4+w&&this.f.dot(n)<-.16&&u>.2)?0:this.press+e,this.press>(this.auto==="dive"||t.star?0:.5)&&this.alt<ko(t)+2+w&&(this.under=!0,this.landed=!1,this.press=0))}{let E=Ty(this,e,n,l,!!(r&&r.inside));E&&(s=0,l=0,u=E.thr,i=E.boost)}if(this.auto&&this.auto!=="skip"&&({yaw:s,pitch:l,thr:u,boost:i}=this.autopilot(n,e)),this.landed)if(u>.05)this.landed=!1;else{this.speed=0,!o&&Math.abs(this.alt-ko(this.at))>5e-4&&(this.pos.addScaledVector(n,ko(this.at)-this.alt),this.alt=ko(this.at)),this.axes(),this.followCamera(e,n);return}this.push=u*(i?3:1),this.hard=!!i&&u>.05;let c=Zo(.9,.5,q(50,2e3,this.alt)),f=(!this.auto||this.auto==="skip")&&!F.flightOld;f?(this.wy+=(s-this.wy)*(1-Math.exp(-e*(Math.abs(s)>Math.abs(this.wy)?6.5:4))),this.wp+=(l-this.wp)*(1-Math.exp(-e*(Math.abs(l)>Math.abs(this.wp)?7.5:4.6)))):(this.wy=s,this.wp=l);{let E=f?1+.3*Math.min(1,Math.abs(this.bank)):1;this.q.multiply(Cn.setFromAxisAngle(xC,this.wy*c*E*e)).multiply(Cn.setFromAxisAngle(vC,this.wp*c*.85*e))}if(this.axes(),r&&!this.auto&&Math.abs(s)<.06&&Math.abs(l)<.06){let E=this.shaftWay(r,Xi);if(E){let w=Math.acos(L(this.f.dot(E),-1,1));w>1e-4&&w<(r.inside?1.5:.6)&&(Cn.setFromUnitVectors(this.f,E),Vv.identity().slerp(Cn,Math.min(1,e*(r.inside?1.6:.8)/w)),this.q.premultiply(Vv).normalize(),this.axes())}}if((this.alt<(t.belt?260:Math.max(3e3,t.R*.4))||this.auto==="return")&&!(r&&r.inside)){let E=Xi.copy(n).addScaledVector(this.f,-n.dot(this.f));if(E.lengthSq()>.01){E.normalize();let w=Math.atan2(Tf.crossVectors(this.u,E).dot(this.f),this.u.dot(E));this.q.premultiply(Cn.setFromAxisAngle(this.f,w*Math.min(1,2.5*e)))}}!this.auto&&!Gt.phase&&!this.ice&&!(this.belt&&jr(this.pos)>.05)&&!(r&&r.inside)&&!this.under?vy(e,this,1-Math.min(1,Math.hypot(s,l)*1.6),u):Ea.sling+=(1-Ea.sling)*Math.min(1,e*.5),this.q.normalize(),this.axes();let h=t.air?L(Math.exp(-Math.max(0,this.alt)/(t.air.km*.6)),0,1):0,p=L(this.speed/Math.max(this.vmax(Math.max(0,this.alt)),.01),0,1),v=f&&!this.ice&&!this.under&&!(r&&r.inside)&&!(this.belt&&jr(this.pos)>.05);if(F.flightOld)this.bank+=(s*.6-this.bank)*Math.min(1,e*3),this.pitchVis+=(l*.12-this.pitchVis)*Math.min(1,e*3);else{let E=this.wy*(.55+.85*p),w=Math.min(e,.04);if(e>.08)this.bank=E;else for(let k=e;k>1e-6;k-=w){let O=Math.min(w,k);this.bankV+=((E-this.bank)*40-this.bankV*8.2)*O,this.bank+=this.bankV*O}this.pitchVis+=(this.wp*.2+Math.abs(this.bank)*.07-this.pitchVis)*(1-Math.exp(-e*5))}this.vd||(this.vd=this.f.clone()),v?(this.vd.lerp(this.f,1-Math.exp(-e*Zo(1.9,7,h))).normalize(),this.slip=Math.asin(L(this.vd.dot(this.r),-1,1))):(this.vd.copy(this.f),this.slip=0);let g=this.vmax(Math.max(0,this.alt)),y=1e9,m=!this.auto&&t.rings?Dv(this.pos):null;if(this.ice=m!==null&&Math.abs(m)<6&&t.state.phase!=="gone",m!==null&&(g=Math.min(g,.5+Math.abs(m)*.35+m*m*.002),this.speed>g*3&&(this.speed+=(g*3-this.speed)*Math.min(1,e*4))),this.belt&&!this.auto&&this.alt>60){let E=jr(this.pos),w=ey(this.pos),k=(1.2+Math.min(14,w*.22))*(i?2.2:1);g=g+(Math.min(g,k)-g)*Math.min(1,E*3),this.speed>g*3&&(this.speed+=(g*3-this.speed)*Math.min(1,e*4))}if(this.under){let E=Pi(t,this.pos);g=.35+(t.star?.17:.3)*rf(t,E)+(t.star?420*(1-q(1500,9e3,E)):0),jx(this,e,n)}t.deep==="hole"&&(g=Math.max(g,this.pos.distanceTo(t.C)*.045));{let E=t.deep&&!j.on?p6(t,this.pos):0;this.gas=(this.gas||0)+(E-(this.gas||0))*Math.min(1,e*2),this.gas>.01&&(g*=1-.78*Math.min(1,this.gas),this.speed>g*1.5&&(this.speed+=(g*1.5-this.speed)*Math.min(1,e*2.5)))}r&&Math.abs(this.f.dot(r.ax))>.5&&(g=Math.max(g,L(r.len/(r.core?12:20),60,550)*t.s),r.core&&this.f.dot(r.ax)>0&&(y=(Math.max(0,r.c.s1-170-r.k)*.8+1)*t.s));let x=Math.min(y,u*g*(i?3:1)*Ea.sling);if(this.speed>y&&(this.speed=y),F.flightOld)this.speed+=(x-this.speed)*(1-Math.exp(-e*(x>this.speed?.9:1.6)));else{this.speed+=(x-this.speed)*(1-Math.exp(-e*(x>this.speed?i?1.5:1:Zo(1,1.7,h)))),v&&(this.speed*=1-Math.min(.6,Math.abs(this.slip)*h*1.1)*Math.min(e,.1)),this.hard&&!this.wasHard&&(this.kick=1),this.wasHard=this.hard,this.kick*=Math.exp(-e*1.4);{let E=e>0?(this.speed-this.v0)/e/Math.max(g,.05):0;this.v0=this.speed,this.ga+=(L(E*1.6,-1,1.2)-this.ga)*(1-Math.exp(-e*3)),this.gx+=(this.wy*(.35+.65*p)-this.gx)*(1-Math.exp(-e*2.6)),this.fovK=7*this.kick+3.5*Math.max(0,this.ga)}}if(this.pos.addScaledVector(v?this.vd:this.f,this.speed*e),this.ice){let E=wy(this.pos,.022);E&&(F.t-(this.hitT||-9)>.7&&(this.struck=E,this.speed*=.55),this.hitT=F.t)}if(this.belt){let E=Jg(this.pos,.022);E&&(F.t-(this.hitT||-9)>.7&&(this.struck=Math.min(.3,E),this.speed*=.45),this.hitT=F.t)}if(r&&r.inside&&this.holdInShaft(r,t),this.alt=a(this.pos),this.under){let E=Ir(t)-2.5,w=Pi(t,this.pos);if(w>E&&(this.pos.addScaledVector(n,w-E),this.alt=a(this.pos),this.f.dot(n)<0)){let k=Xi.copy(this.f).addScaledVector(n,-this.f.dot(n)+.02).normalize();this.q.premultiply(Vv.identity().slerp(Cn.setFromUnitVectors(this.f,k),Math.min(1,e*3))).normalize(),this.axes()}}else if(this.alt<ko(this.at)&&!(r&&r.inside)){if(this.pos.addScaledVector(n,ko(this.at)-this.alt),this.alt=ko(this.at),this.f.dot(n)<0){let E=Xi.copy(this.f).addScaledVector(n,-this.f.dot(n)).normalize();this.q.premultiply(Cn.setFromUnitVectors(this.f,E)),this.axes()}u<.05&&this.speed<.05&&(this.landed=!0,this.speed=0)}let b=t.air?Math.exp(-Math.max(0,this.alt)*5/t.air.km):0,S=L((this.speed-1.6)/5,0,1)*L(b*6,0,1)*(t.air&&this.alt<t.air.km&&!(r&&r.inside)&&!this.under?1:0);this.heat+=(Math.max(S,Math.min(.9,(this.gas||0)*1.4)*L(.25+this.throttle,0,1))-this.heat)*Math.min(1,e*1.5),this.heat>.12?(this.trail||(this.trail=Hr({w:.035,grow:.018,life:40,step:.12})),this.trail.add(this.pos,this.heat),F.shake=Math.max(F.shake,.3*this.heat*this.heat),this.fell=Math.max(this.fell,this.heat)):(this.trail&&(this.trail.end(),this.trail=null),this.fell>.4&&this.speed<.36&&t.air&&this.alt<40&&(this.boom=1),this.fell=this.boom?0:this.fell,this.alt>t.R*.1&&(this.fell=0)),this.followCamera(e,n)},followCamera(e,t){if(ca.position.subVectors(this.pos,Q),ca.quaternion.copy(this.q),this.belly+=((this.f.dot(t)<.12?.27*Math.min(1,this.heat*1.6):0)-this.belly)*(1-Math.exp(-e*1.2)),qs.rotation.set(this.pitchVis+this.belly,F.flightOld?0:this.wy*.07,this.bank*.7,"YXZ"),this.toss){let i=this.toss;i.t+=e;let c=i.t/i.T;if(c>=1)this.toss=null;else{let f=1-(1-c)**2.6,h=(1-c)**2;qs.rotation.z+=i.turns*6.2831853*f,qs.rotation.x+=Math.sin(i.t*4.3+.4)*.75*i.k*h,qs.rotation.y+=Math.sin(i.t*3.1)*.55*i.k*h,this.pos.addScaledVector(i.away,i.push*Math.exp(-i.t/.9)*e)}}let a=L(this.speed/Math.max(this.vmax(Math.max(this.alt,0)),.01),0,3);if(this.burn+=(hC(this.landed,this.push)-this.burn)*(1-Math.exp(-e*6)),!uc&&this.burn<.012&&this.push<UT&&(this.burn=0),this.alt<1.2&&ca.visible?$0.ship(GT.copy(this.pos).addScaledVector(this.f,-.05).addScaledVector(this.u,.004),.0011*this.burn*this.burn):$0.ship(this.pos,0),Lv+=e,Is.visible=Lv<1.5,Is.visible){let i=Lv/1.5;Is.scale.setScalar(.03+.55*Math.pow(i,.7)),Is.position.set(0,0,-.03+.12*i),Is.material.uniforms.uK.value=i}if(this.swell+=((this.hard&&!this.landed?2:1)-this.swell)*(1-Math.exp(-e*5)),ku){ly(e,this);let i=this.at.air?this.alt:1e9;this.vac+=((i>0?q(6,62,i):0)-this.vac)*(1-Math.exp(-e*3));let c=j.on?0:1;ku.power(this.burn,this.swell,Rl?x0.thin:this.vac,{x:.15*this.wy*c,y:.13*this.wp*c,tilt:-this.wy*c,dt:e,sun:at}),Qi.set(this.heat),Qi.bend(Math.tan(this.belly)),this.glow+=(this.heat-this.glow)*(1-Math.exp(-e*(this.heat>this.glow?.9:.16))),this.soot*=Math.exp(-e/45),IT(Math.max(this.glow,.62*x0.sun),this.soot,ku.powers,ku.heat?ku.heat():0)}if(this.lookT+=e,this.lookT>3.5||j.phase==="charge"){let i=Math.exp(-e*2.2);this.lookX*=i,this.lookY*=i,Math.abs(this.lookX)+Math.abs(this.lookY)<.002&&(this.lookX=this.lookY=0)}let o=this.at,n=this.inside;if($i.root.visible=n&&ca.visible,Sf.visible=!n,n){this.camPos.copy(this.pos).addScaledVector(this.f,.024).addScaledVector(this.u,.006),Cn.copy(this.q).multiply(qs.quaternion),this.camQ.copy(Cn).multiply(Vv.setFromEuler(fC.set(-.05+this.lookY,this.lookX,0,"YXZ"))),$i.root.position.copy(this.camPos).sub(this.pos).applyQuaternion(cC.copy(this.q).invert()),$i.root.quaternion.copy(qs.quaternion);let i=Xi.copy(this.at.C).sub(this.pos).normalize().negate(),c=Math.atan2(-this.r.dot(i),this.u.dot(i))- -this.bank*.7,f=Math.asin(L(this.f.dot(i),-1,1))+this.pitchVis;this.face={roll:c,pitch:-f*2.9}}else{let i=j.phase==="charge"?.1*Math.pow(j.push,5)+1.7*Math.pow(q(2.35,2.95,j.t),2):j.phase==="tunnel"?1.8*Math.exp(-j.t*2.6):j.phase==="out"?-.05*Math.sin(Math.min(1,j.t/1.9)*Math.PI):0,c=.19+(j.on?.02:a*.03)+i+this.glow*.05,f=Xi.copy(this.pos).addScaledVector(this.f,-c).addScaledVector(this.u,.05+this.glow*.035);!F.flightOld&&!j.on&&!this.landed&&f.addScaledVector(this.f,-(.03*this.ga+.035*this.kick)).addScaledVector(this.r,(innerWidth<innerHeight?.55:1)*(.022*this.gx-.055*Math.sin(this.slip))).addScaledVector(this.u,-.006*Math.abs(this.gx));let h=1-Math.exp(-e*9);this.camPos.lerp(f,(this.landed||e===0,1)),this.lookX||this.lookY?(Ov.copy(f).sub(this.pos).applyAxisAngle(this.u,this.lookX).applyAxisAngle(Pv.copy(this.r).applyAxisAngle(this.u,this.lookX),this.lookY),f.copy(this.pos).add(Ov),this.camPos.copy(f),this.camQ.setFromRotationMatrix(zy.lookAt(f,Tf.copy(this.pos),this.u))):this.camQ.slerp(Cn.setFromRotationMatrix(zy.lookAt(f,Tf.copy(this.pos).addScaledVector(this.f,.6),F.flightOld||j.on?this.u:Ov.copy(this.u).applyAxisAngle(this.f,-this.bank*.22))),h);let p=o.state.phase==="gone"||this.under?1:o.altitude(this.camPos);p<.004&&!(this.sh&&this.sh.inside)&&this.camPos.addScaledVector(t,.004-p)}let r=GT.copy(this.pos).sub(o.C),s=r.dot(at),l=r.lengthSq()-o.R*o.R,u=s<0&&s*s-l>0&&o.state.phase!=="gone"&&!o.star&&!o.far;{let i=o.far?o.lamp||dC:F0.col,c=Math.max(i.x,i.y,i.z,1e-4);Fn.color.setRGB(i.x/c,i.y/c*.9,i.z/c*.78),Fn.intensity+=((u?.05:3.2*Math.min(c,2.4)*(.02+.98*qm(o,o.toLocal(this.pos,Ov),o.sun)))-Fn.intensity)*.1}Fn.position.copy(ca.position).addScaledVector(at,10),Fn.target.position.copy(ca.position);{_c(this.pos,Ns,ky);let i=$0.U.uLpC.value[1],c=$0.U.uLpP.value[1];if(i.z>0){Pv.set(c.x,c.y,c.z).add(Q).sub(this.pos);let h=1/(Pv.lengthSq()+c.w);i.x*h>Ns.x&&(Ns.copy(i).multiplyScalar(h),ky.copy(Pv).normalize())}let f=Math.max(Ns.x,Ns.y,Ns.z);Rf.intensity=Math.min(1.5,f)*3.2,f>0&&Rf.color.setRGB(Ns.x/f,Ns.y/f,Ns.z/f),Rf.position.copy(ca.position).addScaledVector(ky,10),Rf.target.position.copy(ca.position)}if(xa.intensity=this.alt<60?.9:.35,xa.color.setHex(7311296),xa.groundColor.setHex(2106412),o.name==="pulsar"?(xa.intensity=.3+.35*o.beat,xa.color.setRGB(.4,.45,1),xa.groundColor.setRGB(.18,.12,.35)):o.far&&(xa.intensity=1.5,xa.color.setRGB(.95,.42,.4),xa.groundColor.setRGB(.2,.42,.5)),o.star&&o.state.phase==="alive"){let i=1-q(2e5,4e6,this.alt);xa.intensity=.35+2.4*i,xa.color.setRGB(.44+.5*i,.56-.2*i,.75-.65*i),xa.groundColor.setRGB(.13+.85*i,.14+.2*i,.17-.1*i)}if(j.on){let i=j.glow;xa.intensity=.35+2.6*i.k,xa.color.setRGB(.3+i.r,.3+i.g,.3+i.b),xa.groundColor.setRGB(i.r*.8,i.g*.8,i.b*.8),Fn.intensity*=1-.9*Math.min(1,i.k)}o.edge&&ig(Fn,xa),Gx(Fn,xa),ot.k>0?xa.position.copy(t):o.edge&&xa.position.copy(o.home),j.on?(sn.intensity=0,xa.position.set(0,1,0)):ot.k>0||o.edge?sn.intensity=0:my(this,ca.position,xa)},anchor(){ca.position.subVectors(this.pos,Q),ca.quaternion.copy(this.q),Fn.position.copy(ca.position).addScaledVector(at,10),Fn.target.position.copy(ca.position)},reground(){let e=Ay(this.at,this.pos,_v),t=this.at.altitude(this.pos);(this.landed||t<ko(this.at))&&this.pos.addScaledVector(e,ko(this.at)-t),this.snapCamera()},snapCamera(){if(this.axes(),this.vd&&this.vd.copy(this.f),this.wy=this.wp=this.bankV=this.gx=this.ga=this.kick=0,this.v0=this.speed,this.inside&&$i){this.followCamera(0,Ay(this.at,this.pos,_v));return}this.camPos.copy(this.pos).addScaledVector(this.f,-.19).addScaledVector(this.u,.05),this.camQ.setFromRotationMatrix(zy.lookAt(this.camPos,Tf.copy(this.pos).addScaledVector(this.f,.6),this.u))},async warm(e,t,a){let o=ca.visible,n=e.getRenderTarget();ca.visible=!0,Qi.set(1),e.setRenderTarget(a);let r=Promise.all([e.compileAsync(hr,t),e.compileAsync(Ds,t),e.compileAsync(_i,t)]);Qi.set(this.heat),ca.visible=o,e.setRenderTarget(n);try{await r}catch{}let s=ca.visible;ca.visible=!0,Qi.set(1);let l=e.getRenderTarget(),u=[];for(let i of[hr,Ds,_i])i.traverse(c=>{u.push([c,c.visible,c.frustumCulled]),c.visible=!0,c.frustumCulled=!1});e.setRenderTarget(a);try{e.render(hr,t),e.render(Ds,t),e.render(_i,t)}finally{for(let[i,c,f]of u)i.visible=c,i.frustumCulled=f;e.setRenderTarget(l),Qi.set(this.heat),ca.visible=s}},bendAt(e){Sf.updateWorldMatrix(!0,!1),Cx(Sf,e)},vapour(){Lv=0},dash(e,t){$i.root.visible&&$i.update(e,t,this.face?this.face.roll:0,this.face?this.face.pitch:0)},setVisible(e){ca.visible=e},regime(){let e=this.alt,t=this.sh;if(t&&t.inside)return t.core&&t.c.s1-t.k<200?"At the core":"In a shaft";let a=tg()||Ry(this);if(a)return a;if(this.under&&this.at.star&&!ot.as)return"Going under";if(this.under)return this.auto==="dive"?"Diving: "+Wd().toLowerCase():Wd();if(this.at.edge)return Ur.side>0?"Between the stars":"In the last of the solar wind";if(this.auto==="dive")return"Autopilot: diving into "+this.at.the;if(this.ice)return"In Saturn's rings";if(this.auto==="rock")return"Autopilot: landing on a rock";if(this.rock)return"Riding an asteroid";if(this.belt&&jr(this.pos)>.3)return"In the asteroid belt";if(this.at.deep&&this.at.name!=="pulsar")return this.gas>.25?"In thick gas":u6[this.at.deep];if(this.at.name==="pulsar")return e<40?"Skimming a dead star":e<6e3?"Among the field lines":"In the wind of the pulsar";if(this.at.far)return this.pos.distanceTo(this.at.C)<this.at.R*.42?"In the heart of the nebula":"Inside the nebula";if(this.at.star&&this.at.state.phase!=="alive")return this.at.state.phase==="gone"?"Where "+this.at.the+" was":"Running from "+this.at.the;if(this.at.star){let o=this.at.the,n=Math.max(.05,this.at.G);return this.landed?"Floating over "+o:e<13e3?"Among the jets of "+o:e<2e5*n?"Low over "+o:e<3e6*n?"In the corona of "+o:"Deep space"}return this.at!==Ae?this.landed?this.at.gas?"Floating over "+this.at.title:"Landed on "+this.at.the:e<100?this.at.title+(this.at.air&&e>12?", in the haze":", low pass"):e<this.at.R*3.6?this.at.title+" orbit":"Deep space":this.landed?"Landed":e<12?"Troposphere":e<50?"Stratosphere":e<100?"Mesosphere":e<160?"Kármán line":e<2e3?"Low orbit":e<36e3?"High orbit":"Deep space"}};function Ay(e,t,a){return e.cut&&e.cut.on?e.cut.up(t,a):a.copy(t).sub(e.C).normalize()}var UT=.015,hC=(e,t)=>e||t<UT?uc?e?.3:.42:0:Rl?.42+1.25*Math.min(1,t)+.6*Math.max(0,t-1):.24+1.43*Math.min(1,t)+.6*Math.max(0,t-1),pC=Math.PI,mC=.006,ko=e=>e.floor||mC,dC=new d(.62,.74,1),_v=new d,Xi=new d,Tf=new d,GT=new d,Pv=new d,Ov=new d,Cn=new Bt.Quaternion,Vv=new Bt.Quaternion,zy=new Bt.Matrix4,vC=new d(1,0,0),xC=new d(0,1,0);function BT(e){let{Earth:t,Deform:a,Fire:o,Cutter:n,state:r,items:s,shielded:l,shieldHit:u,impactAt:i,planFracture:c}=e,f=new d,h=new d,p=new d,v=new d,g={cut:0,rim:0,burn:0,r:0},y=(A,C,N)=>A+":"+Math.min(C,N)+":"+Math.max(C,N),m=A=>A<0?e.plan.sites:e.plan.kidsOf[A];function x(A,C,N){let G=-1,B=-1,Y=1e9,ie=1e9;for(let ne=0;ne<A.length;ne++){let _=A[ne],P=(_[0]-C.x)**2+(_[1]-C.y)**2+(_[2]-C.z)**2;P<Y?(B=G,ie=Y,G=ne,Y=P):P<ie&&(B=ne,ie=P)}return N.a=G,N.b=B,N.da=Y,N}let b={a:0,b:0,da:0},S={a:0,b:0,da:0},E=new d,w=new d,k=new d;function O(A,C,N,G,B,Y,ie){let ne=y(A,C,N);return e.plan.open.has(ne)?null:(e.plan.open.add(ne),{own:A,a:C,b:N,p:G.clone(),h:B.clone(),left:Y,w:ie,kid:[-1,-1]})}function V(A,C){let N=m(A.own),G=N[A.a],B=N[A.b];E.set(G[0]-B[0],G[1]-B[1],G[2]-B[2]);let Y=E.length()||1e-6,ie=(G[0]*G[0]+G[1]*G[1]+G[2]*G[2]-B[0]*B[0]-B[1]*B[1]-B[2]*B[2])/(2*Y);if(E.divideScalar(Y),w.crossVectors(A.p,E),w.lengthSq()<1e-8)return!1;w.normalize(),w.dot(A.h)<0&&w.negate(),A.h.copy(w),A.p.addScaledVector(w,C).normalize();for(let ne=0;ne<3;ne++){let _=A.p.dot(E)-ie;k.copy(E).addScaledVector(A.p,-E.dot(A.p));let P=k.lengthSq();if(P<1e-4)return!1;A.p.addScaledVector(k,-_/P).normalize()}return!0}function M(A){if(l(A)){u(A);return}if(r.phase!=="alive"||(i(A,1400,1.25,2700,!0),r.phase==="gone"||e.iced))return;e.plan||c();let C=.0105,N=[],G=0,B=!1,Y=0,ie=()=>{B=!0;let ne=e.plan;ne.idle.splice(0).forEach(X=>{X.left=X.own<0?D(.5,.9):D(.2,.45),N.push(X)});let _=new d(A.y,-A.x,.05).cross(A).normalize(),P=Math.random()*6.28,te=7;for(let X=0;X<te;X++){let J=_.clone().applyAxisAngle(A,P+X*6.283/te),ae=f.crossVectors(A,J).normalize().clone(),re=new d().fromArray(Oh(A.x,A.y,A.z,1,[]));x(ne.sites,re,b);let oe=b.a,pe=x(ne.kidsOf[oe],re,S).a;for(let ye=0;ye<90;ye++){re.applyAxisAngle(ae,C).normalize();let ke=x(ne.sites,re,b).a,$e=-2,Ce,kt;if(ke!==oe)ne.open.has(y(-1,oe,ke))||($e=-1,Ce=oe,kt=ke),oe=ke,pe=x(ne.kidsOf[oe],re,S).a;else if(pe>=0){let Ge=x(ne.kidsOf[oe],re,S).a;Ge!==pe&&(ne.open.has(y(oe,pe,Ge))||($e=oe,Ce=pe,kt=Ge),pe=Ge)}if($e<-1)continue;let Ne=m($e),Dt=h.set(Ne[Ce][0]-Ne[kt][0],Ne[Ce][1]-Ne[kt][1],Ne[Ce][2]-Ne[kt][2]).cross(re).normalize().clone(),Ot=$e<0?D(.55,.95):D(.25,.5),Ee=$e<0?1:.6,He=O($e,Ce,kt,re,Dt,Ot,Ee);He&&N.push(He,{...He,p:re.clone(),h:Dt.clone().negate(),kid:[-1,-1]});break}}};s.push({update(ne){if(r.phase==="gone"||!e.plan)return!1;if(!e.plan.parts)return n.tick(),(Y+=ne)<20;for(B||ie(),G=Math.min(G+ne*.5,C*5);G>=C;){G-=C;for(let _=N.length-1;_>=0;_--){let P=N[_],te=m(P.own);if(!V(P,C)){N.splice(_,1);continue}P.left-=C;let X=x(te,P.p,b),J=X.a!==P.a&&X.a!==P.b?X.a:-1,ae=!1;if(P.own>=0&&x(e.plan.sites,P.p,S).a!==P.own)ae=!0;else if(J>=0){ae=!0;for(let[re,oe]of[[P.a,P.b],[P.b,P.a]]){let pe=te[oe],ye=h.copy(P.p).multiplyScalar(pe[0]*P.p.x+pe[1]*P.p.y+pe[2]*P.p.z).sub(f.set(pe[0],pe[1],pe[2])).normalize(),ke=O(P.own,re,J,P.p,ye,P.left,P.w*(re===P.a?1:.85));ke&&(ke.left>.02?N:e.plan.idle).push(ke)}}T(P,C),P.own<0&&!ae&&[P.a,P.b].forEach((re,oe)=>{let pe=e.plan.kidsOf[re];if(pe.length<2)return;let ye=x(pe,P.p,S).a;if(P.kid[oe]>=0&&ye!==P.kid[oe]){let ke=e.plan.sites[re],$e=O(re,P.kid[oe],ye,P.p,h.set(ke[0],ke[1],ke[2]).sub(f.copy(P.p).multiplyScalar(ke[0]*P.p.x+ke[1]*P.p.y+ke[2]*P.p.z)).normalize(),D(.15,.45),P.w*.55);$e&&(P.left>.05?N:e.plan.idle).push($e)}P.kid[oe]=ye}),ae?N.splice(_,1):P.left<=0&&(N.splice(_,1),e.plan.idle.push(P))}}return N.length&&(r.shake=Math.max(r.shake,.35)),N.length>0}})}function T(A,C){let N=A.w*Math.min(1,A.left*4+.25),G=30+32*N,B=p.fromArray(Gm(A.p.x,A.p.y,A.p.z,1,[])),Y=v.copy(E).multiplyScalar(G*1.3/6371);if(t.isSea(B)||t.isSea(h.copy(B).add(Y).normalize())||t.isSea(h.copy(B).sub(Y).normalize())){t.scarAt(B,G*1.45,0,0,1);return}a.mold(B,G,(120+450*N)*L(1-a.sample(B.x,B.y,B.z,g).cut/4200,.05,1),r.t),t.invalidate(B,G*2.4/6371),t.scarAt(B,G*1.5,.25,.3,1),Math.random()<.05&&o.ignite(B,.02,.6,r.t)}return M}import*as A0 from"three";var Dn={value:at},Yi=(e,t,a)=>new A0.ShaderMaterial({userData:{late:!0},uniforms:{...rt.U,uK:{value:1},uCol:{value:new d(e,t,a)}},transparent:!0,depthWrite:!1,...n0,side:A0.DoubleSide,vertexShader:ve+`
varying vec2 vUv;
varying vec3 vN, vV;
void main(){
vUv=uv;
vN=normalMatrix*normal;
vec4 mv=modelViewMatrix*vec4(position,1.0);
vV=-mv.xyz;
gl_Position=projectionMatrix*mv;`+le+"}",fragmentShader:xe+`
uniform highp sampler2D tSceneD;
uniform vec3 uSceneP;
uniform float uK;
uniform vec3 uCol;
varying vec2 vUv;
varying vec3 vN, vV;
void main(){`+de+`
 if(uSceneP.z>0.5 && gl_FragDepth>texture2D(tSceneD,gl_FragCoord.xy*uSceneP.xy).r) discard;
 float f=pow(abs(dot(normalize(vN),normalize(vV))),1.5);
 gl_FragColor=vec4(uCol*uK*f,1.0);
 }`}),WT=3.4,qv=new A0.CylinderGeometry(WT,WT,1,28,1,!0),KT=(e,t,a)=>new A0.ShaderMaterial({userData:{late:!0},uniforms:{...rt.U,uK:{value:1},uCol:{value:new d(e,t,a)},uTm:{value:0}},transparent:!0,depthWrite:!1,side:A0.FrontSide,blending:A0.CustomBlending,blendEquation:A0.AddEquation,blendSrc:A0.OneFactor,blendDst:A0.OneMinusSrcAlphaFactor,blendSrcAlpha:A0.ZeroFactor,blendDstAlpha:A0.OneFactor,vertexShader:ve+`
varying vec3 vN, vV, vA;
void main(){
vN=normalMatrix*normal;
vA=(modelViewMatrix*vec4(0.0,1.0,0.0,0.0)).xyz;
vec4 mv=modelViewMatrix*vec4(position,1.0);
vV=-mv.xyz;
gl_Position=projectionMatrix*mv;`+le+"}",fragmentShader:xe+"uniform highp sampler2D tSceneD; uniform vec3 uSceneP; uniform float uK; uniform vec3 uCol; varying vec3 vN, vV, vA; void main(){ "+de+` if(uSceneP.z>0.5 && gl_FragDepth>texture2D(tSceneD,gl_FragCoord.xy*uSceneP.xy).r) discard;
  vec3 A=normalize(vA), V=normalize(vV-A*dot(vV,A));
  float f=clamp(dot(normalize(vN),V),0.0,1.0), x=sqrt(1.0-f*f);          // x: how far off the axis, 0 to 1
  float k=min(uK,1.6), core=1.0-smoothstep(${(.62/3.4).toFixed(3)},${(1.25/3.4).toFixed(3)},x), sheath=pow(1.0-x,1.7)*0.88*min(k,1.0);
  vec3 hue=uCol/max(uCol.r,max(uCol.g,uCol.b));
  vec3 c=hue*sheath*1.35;
  float a=sheath;
  float ca=core*min(k,1.0);
  c=mix(c,mix(mix(hue,vec3(1.0),0.30)*1.5,mix(hue,vec3(1.0),0.85)*2.3,1.0-smoothstep(0.0,0.24,x))*(0.7+0.4*k),ca);
  a=mix(a,1.0,ca);
  gl_FragColor=vec4(c,a);
  }`}),jT=()=>new A0.ShaderMaterial({uniforms:{tRock:ma,uSun:Dn,uHot:{value:0},uKind:{value:5},uVel:{value:new d(0,0,1)}},vertexShader:ve+`
uniform vec3 uSun;
varying vec3 vO, vNo, vN, vVo, vLo;
void main(){
vO=position;
vNo=normal;
mat3 M3=mat3(modelMatrix);
vN=M3*normal;
vVo=(cameraPosition-(modelMatrix*vec4(position,1.0)).xyz)*M3;
vLo=uSun*M3;
gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);`+le+"}",fragmentShader:xe+_o+`uniform vec3 uVel; uniform float uHot, uKind; varying vec3 vO, vNo, vN, vVo, vLo;
void main(){ `+de+`
 vec3 Vo=normalize(vVo), Lo=normalize(vLo);
 Rk rk=rkMat(vO,normalize(vNo),Vo,Lo,uKind,0.75,0.075); // rock-smasher material with parallax (pom.js)
float lead=max(dot(normalize(vN),normalize(uVel)),0.0);                       // the face ploughing through the air glows
vec3 col=rockLit(rk,Vo,Lo,uKind,clamp(0.35+uHot,0.0,1.0),0.12)+mix(vec3(2.5,0.5,0.06),vec3(4.0,2.4,1.0),lead)*pow(lead,1.5)*uHot*(0.5+0.9*(1.0-rk.h));
gl_FragColor=vec4(col,1.0); }`}),Nv=[];function Iv(){if(!Nv.length)for(let e=0;e<4;e++){let t=zn({form:"boulder",curve:1,seed:11+e*37,size:2,detail:$?14:20,facets:8+e*2,cut:.55,sharp:.7,lumps:.4,rough:.45,elong:.15+.12*e,flat:.15}),a=new A0.BufferGeometry;a.setAttribute("position",new A0.BufferAttribute(t.position,3)),a.setAttribute("normal",new A0.BufferAttribute(t.normal,3)),a.setIndex(new A0.BufferAttribute(t.index,1)),Nv.push(a)}return Nv[Math.random()*Nv.length|0]}var $T=()=>new A0.ShaderMaterial({uniforms:{uT:{value:0}},transparent:!0,depthWrite:!1,...n0,side:A0.DoubleSide,vertexShader:ve+"varying vec2 vP; void main(){ vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); "+le+"}",fragmentShader:xe+"uniform float uT; varying vec2 vP; void main(){ "+de+` float r=length(vP), a=atan(vP.y,vP.x)+uT*2.2/(r*r+0.12)*0.35+log(r)*3.0, k=(r-0.42)/0.58, s=0.55+0.25*sin(a*3.0+r*20.0)+0.2*sin(a*5.0-r*47.0);
  gl_FragColor=vec4(mix(vec3(3.6,2.6,1.7),vec3(1.6,0.35,0.05),smoothstep(0.0,0.6,k))*s*smoothstep(0.0,0.08,k)*pow(1.0-k,1.6),1.0); }`});function QT(e){let t=new A0.ShaderMaterial({side:A0.DoubleSide,uniforms:{...e.U,...ar,tRock:ma,uSunW:Dn,uOff:{value:new d},uCrack:{value:1},uHot:{value:1},uWarm:{value:1},uSkinCool:{value:0},uGone:{value:0},uGoneHot:{value:0},uGoneD:{value:Je()}},vertexShader:ve+Gc+`
attribute float aSkin, aBurn, aTall;
attribute vec3 aQ;
uniform vec3 uSunW;
varying vec2 vUv;
varying vec3 vQ, vNo, vVo, vLo;
varying float vSkin, vBurn, vTall;
void main(){
  vTall=aTall;
  vUv=uv;
  vSkin=aSkin;
  vBurn=aBurn;
  mat3 M3=mat3(modelMatrix);
  vNo=normal;
  vec4 wp4=modelMatrix*vec4(position,1.0);
  vSh=(uShM*wp4).xyz;
  vVo=(cameraPosition-wp4.xyz)*M3;
  vLo=uSunW*M3;
  vQ=aQ;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);`+le+"}",fragmentShader:xe+Qn(Qn(e.GROUND_GLSL,"uniform vec3 uSun, uOff;","uniform vec3 uOff; vec3 gSun;"),/\buSun\b/g,"gSun")+`
`+Uc+`
uniform float uHot, uWarm, uSkinCool, uGone, uGoneHot;
uniform vec4 uGoneD; // uGone: how much of this piece has been eaten, 0 to 1. uGoneD: which side goes first (doom)
void worn(inout vec3 c, inout float g, float rim){
  vec3 e=vec3(4.5,1.35,0.18)*rim*rim*uGoneHot;
  c=mix(c,vec3(0.17,0.14,0.12)*(0.25+max(c.g,0.0)*2.0),rim*0.6*(1.0-uGoneHot))+e;
  g+=e.r;
}
varying vec2 vUv;
varying vec3 vQ, vNo, vVo, vLo;
varying float vSkin, vBurn, vTall; // vTall: how far out the ground stands there (the comet; 1 elsewhere)
void main(){ if(bored(vQ*(${6371}.0*vTall))) discard;
  float rim=0.0;
  if(uGone>0.0){
    float k=0.62*(0.6*vno(vQ*11.0)+0.4*vno(vQ*34.0))+0.38*(0.5-0.5*clamp(dot(vQ,uGoneD.xyz)-uGoneD.w,-1.0,1.0)), at=mix(0.06,0.93,uGone);
    if(k<at) discard;
    rim=smoothstep(0.085,0.0,k-at);
  }
  `+de+` gSun=normalize(vLo); gShade=sunShade();   /* holes drilled through the planet go through its pieces */
  if(vSkin>0.5){ vec3 up=normalize(vQ), Vs=normalize(vVo), Ns=normalize(vNo);
    // the burning skin sets, patch by patch, into a charred crust: glowing cracks between the plates at first, then cold
    float ck=smoothstep(0.0,0.17,uSkinCool*1.2-0.55*vno(up*5.0)-0.40*vno(up*19.0)); /* narrow, as where it turns both skins are worked out */
    vec3 c=vec3(0.0);
    float g=0.0;
    if(ck<0.996){
      c=shadeGround(vUv,Ns,up,vQ*(${6371}.0*vTall),(vTall-1.0)*${6371}.0,length(vVo),Vs,max(vSkin-1.0,0.0)*${6371}.0,clamp(vBurn,0.0,1.0));
      g=gEm;
    }
    if(ck>0.004){
      gEm=0.0;
      Rk rk=rkMat(vQ,Ns,Vs,gSun,0.0,3.1,0.085);
      rk.sh*=gShade;
      rk.alb*=mix(1.0,0.45+0.5*vno(up*11.0),1.0-rk.hot);
      float ht=clamp(1.25-uSkinCool*1.45+0.35*(vno(up*7.0)-0.5),0.0,1.0)*(1.0-smoothstep(0.86,1.0,uSkinCool));
      vec3 k=rockLit(rk,Vs,gSun,0.0,ht,0.05);
      c=mix(c,k,ck);
      g=mix(g,gEm,ck);
    }
    if(rim>0.0) worn(c,g,rim); gl_FragColor=vec4(c,1.0+g); return; }
  // fracture faces: rock-smasher materials with parallax (pom.js), in layers by depth: broken crust, basalt, plates of
  // magma crust with molten cracks, and obsidian shot through with molten veins near the core. The cracks cool from white-orange to dull bronze.
  vec3 face=vec3(0.0);
  { float depth=1.0-length(vQ), nz=vno(vQ*7.0); vec3 Vo=normalize(vVo), Lo=normalize(vLo);
    float layer=depth>0.34+0.1*nz ? 1.0 : depth>0.10+0.08*nz ? 0.0 : depth>0.035+0.03*nz ? 5.0 : 6.0;
    Rk rk=rkMat(vQ,normalize(vNo),Vo,Lo,layer,2.6,0.095);
    rk.sh*=gShade;   // deep relief: it stands in for the triangles the piece does not have
    float heat=clamp(uHot*1.1+uWarm*smoothstep(0.08,0.4,depth),0.0,1.0);
    face=rockLit(rk,Vo,Lo,layer,heat,0.06)+vec3(1.5,0.32,0.04)*uHot*smoothstep(0.03,0.5,depth)*(0.05+1.5*pow(1.0-rk.h,2.5))*step(0.5,layer);
    }
    // heat stays in the hollows, so the relief shows
  if(uFrost.w>2.0){ // clear ice right through: deep blue inside, white where it is bruised, with flaws that hang in it at three depths
    vec3 n=normalize(vNo), Vo=normalize(vVo), Lo=normalize(vLo);
    float dp=1.0-length(vQ);
    vec3 rf=refract(-Vo,n,0.76);
    float f1=0.0;
    for(int i=0;i<4;i++){
      float fi=float(i);
      vec3 q=vQ+rf*(0.006+0.034*fi), dr=normalize(sin(vec3(1.7,3.1,5.3)*(fi+1.0)+vec3(0.0,1.0,2.0)));
      float br=vno(q*5.0+fi*7.0), s=abs(fract(dot(q,dr)*(5.0+3.0*fi)+(br-0.5)*0.9)-0.5), on=smoothstep(0.42,0.70,vno(q*(8.0+3.0*fi)+fi*3.0));
      f1+=(smoothstep(0.016,0.0,s)*0.95+0.16*smoothstep(0.22,0.0,s))*on*(1.0-0.20*fi);
    }
    // the flaws are flat, as they are in real ice
    vec3 nn=normalize(n+(vec3(vno(vQ*23.0),vno(vQ*23.0+7.0),vno(vQ*23.0+13.0))-0.5)*0.35);
    float sd=max(dot(nn,Lo),0.0)*gShade, back=pow(max(dot(-Vo,Lo),0.0),2.0), fr=pow(1.0-max(dot(nn,Vo),0.0),3.0), cl=vno(vQ*4.0);
    vec3 body=mix(vec3(0.020,0.085,0.135),vec3(0.16,0.42,0.52),cl*cl)*(1.0-0.45*smoothstep(0.1,0.5,dp));
    face=body*(0.08+1.25*sd+0.9*back*gShade)+vec3(0.72,0.88,0.96)*clamp(f1,0.0,1.4)*(0.05+0.95*sd+0.4*back*gShade)+vec3(1.0)*pow(max(dot(nn,normalize(Lo+Vo)),0.0),220.0)*1.5*gShade+vec3(0.35,0.55,0.70)*fr*(0.05+0.30*gShade);
    gEm=0.0;
    }
  if(rim>0.0) worn(face,gEm,rim); gl_FragColor=vec4(face,1.0+gEm); }`}),a=Am(t);return a.fragmentShader=Qn(a.fragmentShader,/if\(bored\(vQ\*[^;]*;/,""),a.fragmentShader=Qn(a.fragmentShader,/if\(uGone>0\.0\)\{\s*float k=[^}]*\}/,""),{chunkMat:t,chunkQuick:a}}import*as kf from"three";import*as _0 from"three";var Gv=$?460:900,Au=$?700:1500,Uv=28,lp={userData:{late:!0},transparent:!0,depthWrite:!1,blending:_0.CustomBlending,blendEquation:_0.AddEquation,blendSrc:_0.OneFactor,blendDst:_0.OneMinusSrcAlphaFactor,blendSrcAlpha:_0.ZeroFactor,blendDstAlpha:_0.OneFactor},up="if(uSceneP.z>0.5 && gl_FragDepth>texture2D(tSceneD,gl_FragCoord.xy*uSceneP.xy).r) discard;",Fy="uniform highp sampler2D tSceneD; uniform vec3 uSceneP;",Hy=e=>{let t=new _0.InstancedBufferGeometry;t.setAttribute("position",new _0.BufferAttribute(new Float32Array([-1,0,0,1,0,0,1,1,0,-1,1,0]),3)),t.setIndex([0,1,2,0,2,3]),t.instanceCount=0,t.at={};for(let[a,o,n]of e){let r=new _0.InstancedBufferAttribute(new Float32Array(n*o),o).setUsage(_0.DynamicDrawUsage);t.setAttribute(a,r),t.at[a]=r}return t},Cy=(e,t,a)=>{let o=new _0.Mesh(e,t);return o.frustumCulled=!1,o.renderOrder=a,o.visible=!1,o},XT=`
uniform float uPx;
varying vec4 vC;
varying vec3 vQ;
void stroke(vec3 a, vec3 b, float wa, float wb, float k, vec3 col){
  vec3 d=b-a;
  float S=length(modelViewMatrix[0].xyz);
  wa*=S;
  wb*=S;
  float L=max(length(d),1e-4), y=position.y, w=mix(wa,wb,y);
  vec3 u=d/L, m=mix(a,b,y);
  float z=max(-m.z,1e-4), thin=uPx*z*1.1, W=max(w,thin);
  vec3 s=cross(u,m);
  s/=max(length(s),1e-6);
  vC=vec4(col,k*min(1.0,w/thin)*(1.0-smoothstep(0.022,0.07,W/z))*step(m.z,-1e-3));
  vQ=vec3(position.x*W,mix(-W,L+W,y),0.0);
  gl_Position=projectionMatrix*vec4(m+s*position.x*W+u*(y*2.0-1.0)*W,1.0);
  vQ.z=W;
}`,gC=()=>new _0.ShaderMaterial({...lp,side:_0.DoubleSide,uniforms:{...rt.U,uPx:{value:.001}},vertexShader:ve+`attribute vec4 iA, iB, iC;
varying float vL;`+XT+`
void main(){
  vec3 a=(modelViewMatrix*vec4(iA.xyz,1.0)).xyz, b=(modelViewMatrix*vec4(iB.xyz,1.0)).xyz;
  vL=length(b-a);
  stroke(a,b,iA.w,iB.w,iC.w,iC.rgb);`+le+"}",fragmentShader:xe+Fy+`
varying vec4 vC;
varying vec3 vQ;
varying float vL;
void main(){ `+de+up+`
  float d=length(vec2(vQ.x,max(max(-vQ.y,vQ.y-vL),0.0)))/vQ.z, f=max(0.0,1.0-d);
  float core=smoothstep(0.66,0.90,f), glow=f*f*0.62, k=vC.a;
  vec3 c=vC.rgb*glow*1.5+mix(vC.rgb,vec3(1.0),0.72)*core*2.4;
  gl_FragColor=vec4(c*k,clamp((glow*0.7+core)*k,0.0,1.0));
}`}),yC=()=>new _0.ShaderMaterial({...lp,side:_0.DoubleSide,uniforms:{...rt.U,uPx:{value:.001},uT:{value:0},uEye:{value:new d}},vertexShader:ve+`attribute vec4 iP, iV, iC;
attribute vec3 iG;
uniform float uT;
uniform vec3 uEye;`+XT+`
vec3 at(float t){
  return iP.xyz+iV.xyz*(1.0-exp(-iG.y*t))/iG.y-normalize(iP.xyz)*0.5*iG.x*t*t;
}
void main(){
  float t=uT-iP.w, h=t/iV.w;
  if(t<0.0 || h>=1.0){
    gl_Position=vec4(2.0,2.0,2.0,1.0);
    vC=vec4(0.0);
    vQ=vec3(0.0,0.0,1.0);
  }
  else {
    vec3 p=at(t), q=at(max(0.0,t-0.035-0.05*h));
    float fell=step(length(iP.xyz)-30.0,length(p)), heat=1.0-h;
    vec3 c=iG.z>0.5 ? mix(vec3(0.75,0.07,0.01),mix(iC.rgb,vec3(1.0,0.86,0.62),smoothstep(0.72,1.0,heat)),smoothstep(0.10,0.62,heat)) : iC.rgb;
    stroke((modelViewMatrix*vec4(q-uEye,1.0)).xyz,(modelViewMatrix*vec4(p-uEye,1.0)).xyz,iC.w*0.25,iC.w*(0.35+0.65*heat),fell*smoothstep(0.0,0.25,heat)*min(1.0,t*30.0),c);
  }`+le+"}",fragmentShader:xe+Fy+`
varying vec4 vC;
varying vec3 vQ;
void main(){ `+de+up+`
  float f=max(0.0,1.0-abs(vQ.x)/vQ.z), k=vC.a;
  gl_FragColor=vec4((vC.rgb*f*1.3+mix(vC.rgb,vec3(1.0),0.5)*f*f*f*1.6)*k,f*k*0.9);
}`}),wC=()=>new _0.ShaderMaterial({...lp,side:_0.DoubleSide,uniforms:{...rt.U,uT:{value:0},tN:{value:zt()}},vertexShader:ve+`attribute vec4 iA, iC;
attribute vec3 iT;
varying vec2 vP;
varying vec4 vC;
varying vec3 vT;
void main(){
  vec4 m=modelViewMatrix*vec4(iA.xyz,1.0);
  float z=max(-m.z,1e-3), W=iA.w*length(modelViewMatrix[0].xyz), near=clamp(1.0-0.45*W/z,0.3,1.0);
  vP=vec2(position.x,position.y*2.0-1.0);
  vC=vec4(iC.rgb,iC.a*(1.0-smoothstep(0.22,0.50,W/z))*step(m.z,-1e-3));
  vT=iT;
  gl_Position=projectionMatrix*vec4((m.xyz+vec3(vP*W,0.0))*near,1.0);`+le+"}",fragmentShader:xe+Fy+`
uniform float uT;
uniform sampler2D tN;
varying vec2 vP;
varying vec4 vC;
varying vec3 vT;
void main(){ `+de+up+`
  float r=length(vP), a=atan(vP.y,vP.x)/6.2831853, s=vT.z, h=vT.y, k=vC.a, al=0.0;
  if(r>1.0) discard;
  vec3 hue=vC.rgb, white=mix(hue,vec3(1.0),0.78), c=vec3(0.0);
  float rim=1.0-smoothstep(0.72,1.0,r);
  if(vT.x<0.5){
    // where a beam bites: tongues of hot gas shoot out all round, never the same length twice
    float n=texture2D(tN,vec2(a*3.0+s,r*0.30-uT*0.9+s)).r, n2=texture2D(tN,vec2(a*7.0-s,r*0.8-uT*2.1)).g;
    float len=0.20+0.95*pow(texture2D(tN,vec2(a*2.0+s*3.0,uT*0.55+s)).g,2.0);
    float body=exp(-r*r*34.0), tongue=(1.0-smoothstep(len*0.15,len,r))*smoothstep(0.30,0.72,n*0.6+n2*0.55+0.22*(1.0-r));
    float ray=pow(max(0.0,texture2D(tN,vec2(a*11.0+s,uT*0.8)).r-0.42)*2.2,3.0)*exp(-r*3.4);
    c=hue*(tongue*1.25+ray*1.1+0.35*exp(-r*r*7.0))+white*(body*2.6+tongue*n2*0.5*exp(-r*5.0));
    al=clamp(body*1.2+tongue*0.75+ray*0.4+0.18*exp(-r*r*7.0),0.0,1.0);
  } else if(vT.x<1.5){
    // a ball of plasma: threads that wind over its face, a bright limb, a skin that tears as it goes out
    float q=r/0.62, z=sqrt(max(0.0,1.0-q*q));
    vec2 w=vP/(0.62*(0.55+0.45*z));
    vec2 o=vec2(texture2D(tN,w*0.21+vec2(uT*0.11,s)).r,texture2D(tN,w*0.21+vec2(s,-uT*0.13)).g)-0.5;
    float v1=1.0-abs(texture2D(tN,w*0.30+o*0.9+vec2(s,uT*0.21)).r*2.0-1.0), v2=1.0-abs(texture2D(tN,w*0.62-o*1.3+vec2(-uT*0.27,s)).g*2.0-1.0);
    float th=pow(v1,13.0)*1.1+pow(v2,17.0)*0.7, inb=1.0-smoothstep(0.94,1.02,q), limb=pow(1.0-z,2.2)*inb;
    float eat=smoothstep(h*1.25-0.22,h*1.25,texture2D(tN,w*0.4+s).r*0.8+0.2*v1);
    float halo=exp(-max(0.0,q-0.9)*5.0)*(1.0-inb)*(0.45+0.5*texture2D(tN,vec2(a*4.0,uT*0.4-r)).r);
    c=(hue*(0.42*inb*(0.5+v1*v1)+1.15*limb+halo*0.9)+mix(hue,vec3(1.0),0.45)*th*inb*1.5)*mix(1.0,eat,inb);
    al=clamp((0.66*inb+th*inb*0.4+limb*0.5+halo*0.45)*mix(1.0,eat,inb),0.0,1.0);
  } else if(vT.x<2.5){
    // everything falls in: a black middle that shrinks, a thin fierce rim, and light drawn inwards along lines
    float R0=0.62*(1.0-h*h), n=texture2D(tN,vec2(a*4.0+s,uT*0.5)).r, e=r-R0*(0.93+0.14*n);
    float hole=1.0-smoothstep(-0.03,0.01,e), edge=exp(-e*e*(900.0+2600.0*h));
    float ln=pow(max(0.0,texture2D(tN,vec2(a*13.0+s,r*0.55+uT*1.7)).g-0.45)*2.0,2.5)*smoothstep(R0,R0+0.16,r)*rim;
    c=(white*edge*(1.4+2.2*h)+hue*(ln*1.9+0.5*exp(-max(e,0.0)*9.0)*(1.0-hole)));
    al=clamp(hole+edge+ln*0.6+0.25*exp(-max(e,0.0)*9.0),0.0,1.0);
  } else if(vT.x<3.5){
    // a small hot star, with a breath of flicker and four faint spikes
    float f=0.88+0.12*sin(uT*47.0+s*9.0), sp=exp(-abs(vP.x)*34.0-abs(vP.y)*4.0)+exp(-abs(vP.y)*34.0-abs(vP.x)*4.0);
    float body=exp(-r*r*90.0), hal=exp(-r*7.5);
    c=(white*body*3.0+hue*(hal*1.0+sp*0.55*rim))*f;
    al=clamp(body*1.4+hal*0.55+sp*0.25*rim,0.0,1.0);
  } else {
    // frost: cold breath rolling outwards, with crystals that catch the light
    float n=texture2D(tN,vP*0.42+vec2(s,uT*0.05)).r, n2=texture2D(tN,vP*0.95-normalize(vP+1e-4)*uT*0.22+s).g;
    float puff=smoothstep(0.30,0.85,n*0.65+n2*0.55+0.35*(1.0-r)-0.35*r)*rim*(1.0-h);
    float gl=pow(texture2D(tN,vP*3.1+s+floor(uT*9.0)*0.37).g,16.0)*30.0*puff;
    c=mix(hue,vec3(0.86,0.95,1.0),0.55)*puff*0.75+vec3(1.0)*min(gl,2.5);
    al=clamp(puff*0.62+gl*0.4,0.0,1.0);
  }
  gl_FragColor=vec4(c*k*rim,clamp(al*k*rim,0.0,1.0));
}`}),Zi=()=>{},bC={meshes:[],line:Zi,bolt:Zi,crawl:Zi,trail:()=>Zi,spark:Zi,flare:Zi,update:Zi,clear:Zi,live:()=>[0,0,0]};function YT(e){if($n)return bC;let t=Hy([["iA",4,Gv],["iB",4,Gv],["iC",4,Gv]]),a=Hy([["iP",4,Au],["iV",4,Au],["iC",4,Au],["iG",3,Au]]),o=Hy([["iA",4,Uv],["iC",4,Uv],["iT",3,Uv]]),n=gC(),r=yC(),s=wC();a.instanceCount=Au,a.at.iV.array.fill(1),a.at.iP.array.fill(-1e6);let l=Cy(t,n,9),u=Cy(a,r,10),i=Cy(o,s,11),c=0,f=0,h=0,p=!1,v=0,g=0,y=[],m=new d,x=new d,b=new d,S=(C,N,G,B,Y,ie)=>{let ne=N*4;C[ne]=G,C[ne+1]=B,C[ne+2]=Y,C[ne+3]=ie};function E(C,N,G,B,Y,ie=1){c>=Gv||ie<.01||(S(t.at.iA.array,c,C.x-e.x,C.y-e.y,C.z-e.z,G),S(t.at.iB.array,c,N.x-e.x,N.y-e.y,N.z-e.z,B),S(t.at.iC.array,c++,Y[0],Y[1],Y[2],ie))}function w(C,N,G,B){let Y=[C.clone(),N.clone()],ie=C.distanceTo(N)*B;for(let ne=0;ne<G;ne++){let _=[Y[0]];for(let P=1;P<Y.length;P++)m.copy(Y[P]).sub(Y[P-1]).normalize(),b.randomDirection(),b.addScaledVector(m,-b.dot(m)).multiplyScalar(ie*D(.3,1)),_.push(new d().copy(Y[P]).add(Y[P-1]).multiplyScalar(.5).add(b),Y[P]);Y=_,ie*=.52}return Y}function k(C){C.ways=[];let N=w(C.a,C.b,C.deep,C.jag),G=C.a.distanceTo(C.b);C.ways.push({p:N,w:1,k:1});for(let B=0;B<C.forks;B++){let Y=Math.floor(N.length*D(.25,.85)),ie=x.copy(C.b).sub(C.a).normalize().multiplyScalar(.8).add(m.randomDirection()).normalize();C.ways.push({p:w(N[Y],N[Y].clone().addScaledVector(ie,G*D(.1,.28)),3,.16),w:.5,k:.6})}}function O(C,N,G,B,Y=.5,ie={}){y.length>34&&y.shift();let ne={a:C.clone(),b:N.clone(),w:G*2.6,col:B,life:Y,t:0,next:0,forks:3,deep:4,jag:.085,...ie};return y.push(ne),ne}let V=(C,N,G,B,Y,ie=.4,ne=6371*1.006)=>{let _=b.randomDirection().cross(C).normalize().multiplyScalar(Math.tan(G*D(.55,1))).add(C).normalize();O(x.copy(C).multiplyScalar(N),m.copy(_).multiplyScalar(ne+B),B,Y,ie,{forks:2,jag:.12})},M=(C,N,G=16)=>{let B=[];return(Y,ie=1)=>{B.unshift(Y.clone()),B.length>G&&B.pop();for(let ne=1;ne<B.length;ne++){let _=1-(ne-1)/G,P=1-ne/G;E(B[ne],B[ne-1],C*P,C*_,N,ie*_*_)}}};function T(C,N,G,B,Y={}){let ie=Y.col||[1,.5,.14],ne=Y.wide??.8,_=Y.g??B*.8;for(let P=0;P<G;P++){let te=h;h=(h+1)%Au,m.randomDirection().multiplyScalar(ne).add(N).normalize();let X=B*D(.25,1)*D(.5,1),J=(Y.life||1.3)*D(.45,1);S(a.at.iP.array,te,C.x,C.y,C.z,g-D(0,.03)),S(a.at.iV.array,te,m.x*X,m.y*X,m.z*X,J),S(a.at.iC.array,te,ie[0],ie[1],ie[2],(Y.size||16)*2.6*D(.5,1)),a.at.iG.array.set([_,Y.drag??.7,Y.cold?0:1],te*3),v=Math.max(v,g+J)}p=!0}function A(C,N,G,B,Y=1,ie=0,ne=0){f>=Uv||Y<.01||(S(o.at.iA.array,f,N.x-e.x,N.y-e.y,N.z-e.z,G),S(o.at.iC.array,f,B[0],B[1],B[2],Y),o.at.iT.array.set([C,ie,ne],f++*3))}return{meshes:[l,u,i],line:E,bolt:O,crawl:V,trail:M,spark:T,flare:A,update(C,N){g+=C;for(let G=y.length-1;G>=0;G--){let B=y[G];if(B.t+=C,B.t>=B.life){y.splice(G,1);continue}(B.next-=C)<=0&&(B.next=D(.035,.085),B.lit=D(.45,1),k(B));let Y=Math.min(1,(1-B.t/B.life)*2.2)*B.lit;for(let ie of B.ways)for(let ne=1;ne<ie.p.length;ne++){let _=ie.w<1?1-.8*ne/ie.p.length:1;E(ie.p[ne-1],ie.p[ne],B.w*ie.w*_,B.w*ie.w*_,B.col,Y*ie.k)}}if(n.uniforms.uPx.value=r.uniforms.uPx.value=N,t.instanceCount=c,l.visible=c>0,c)for(let G of["iA","iB","iC"]){let B=t.at[G];B.clearUpdateRanges(),B.addUpdateRange(0,c*4),B.needsUpdate=!0}if(o.instanceCount=f,i.visible=f>0,f)for(let G of["iA","iC","iT"])o.at[G].needsUpdate=!0;if(u.visible=g<v,r.uniforms.uT.value=g,r.uniforms.uEye.value.copy(e),s.uniforms.uT.value=g%60,p)for(let G of["iP","iV","iC","iG"])a.at[G].needsUpdate=!0;!u.visible&&g>60&&(g=v=0,a.at.iP.array.fill(-1e6),a.at.iP.needsUpdate=!0),p=!1,this.count=[c,u.visible?Au:0,f],c=f=0},clear(){y.length=0,c=f=0,v=0;for(let C of this.meshes)C.visible=!1;a.at.iP.array.fill(-1e6),a.at.iP.needsUpdate=!0},count:[0,0,0],live(){return this.count}}}var Ln={laser:{col:[1,.07,.03],col2:[1,.42,.3],n:2,tw:.42,spin:9,rag:.35,knot:.9,thick:.26,old:[6,1.2,.5]},powerful:{col:[1,.3,.03],col2:[1,.72,.2],n:3,tw:.27,spin:12,rag:.8,knot:.6,thick:.4,old:[6,3,.7]},mega:{col:[1,.46,.06],col2:[1,.12,.05],n:4,tw:.17,spin:7,rag:1.25,knot:1.2,thick:.52,old:[6,4,1.6]},cryo:{col:[.12,.55,1],col2:[.75,.95,1],n:3,tw:.13,spin:4,rag:.55,knot:.3,thick:.34,old:[1.6,4,6]},arc:{col:[.3,.45,1],col2:[.8,.85,1],n:2,tw:.5,spin:20,rag:1.4,knot:.6,thick:.2,old:[1.8,3,6]},drill:{col:[.5,.06,1],col2:[.95,.5,1],n:4,tw:.36,spin:26,rag:.5,knot:.4,thick:.44,old:[1.5,.25,3]},cracker:{col:[.08,1,.42],col2:[.75,1,.55],n:4,tw:.2,spin:15,rag:1.1,knot:1,thick:.5,old:[1.2,6,3.6]},dread:{col:[.05,.62,1],col2:[.55,1,.95],n:3,tw:.24,spin:14,rag:.7,knot:.9,thick:.42,old:[1,4,5]}},EC=()=>new kf.ShaderMaterial({...lp,side:kf.FrontSide,uniforms:{...rt.U,tN:{value:zt()},uK:{value:1},uT:{value:0},uLen:{value:100},uThin:{value:.3},uCol:{value:new d},uCol2:{value:new d},uHow:{value:Je()},uHow2:{value:Je()}},vertexShader:ve+`
uniform float uThin;
varying vec3 vN, vV, vA;
varying float vY;
void main(){
  vY=position.y+0.5;
  float r=mix(uThin,1.0,vY);
  vN=normalMatrix*normal;
  vA=(modelViewMatrix*vec4(0.0,1.0,0.0,0.0)).xyz;
  vec4 mv=modelViewMatrix*vec4(position.x*r,position.y,position.z*r,1.0);
  vV=-mv.xyz;
  gl_Position=projectionMatrix*mv;`+le+"}",fragmentShader:xe+`
uniform highp sampler2D tSceneD;
uniform vec3 uSceneP, uCol, uCol2;
uniform vec4 uHow, uHow2;
uniform sampler2D tN;
uniform float uK, uT, uLen;
varying vec3 vN, vV, vA;
varying float vY;
void main(){ `+de+up+`
  // s: how far off the middle, -1 to 1, as you see it. q: how far along, in widths
  vec3 A=normalize(vA), V=normalize(vV-A*dot(vV,A)), n=normalize(vN);
  float s=dot(n,cross(A,V)), x=abs(s), q=vY*uLen, k=min(uK,1.6), on=min(k,1.0);
  float n1=texture2D(tN,vec2(q*0.013-uT*1.7,s*0.20+uT*0.11)).r, n2=texture2D(tN,vec2(q*0.041-uT*3.9,s*0.45-uT*0.17)).g;
  float fine=fwidth(q);
  float edge=uHow2.y*(1.0+uHow.w*(n1-0.5)*1.7), skin=(1.0-smoothstep(edge*0.35,edge+0.16,x))*(0.35+1.25*n2*n2);
  float core=1.0-smoothstep(0.035,0.105+0.05*n2,x), halo=pow(1.0-x,3.0)*0.20;
  float rope=0.0, clear=1.0-smoothstep(0.5,1.6,fine*uHow.y);
  for(int i=0;i<4;i++){
    if(float(i)>=uHow.x) continue;
    float ph=q*uHow.y+float(i)*6.2831853/uHow.x-uT*uHow.z, at=sin(ph)*(0.24+0.26*uHow2.y+0.20*(n1-0.5)*uHow.w), g=(s-at)/0.062;
    rope+=exp(-g*g)*(0.60+0.40*cos(ph));
  }
  rope=mix(0.25*exp(-x*x*9.0),rope,clear);
  float kn=pow(0.5+0.5*sin(q*0.105-uT*30.0),10.0)*uHow2.x*(1.0-smoothstep(1.5,6.0,fine))*exp(-x*x*22.0);
  vec3 white=mix(uCol2,vec3(1.0),0.7);
  vec3 c=uCol*(halo*1.3+skin*1.5)+uCol2*rope*1.6+white*(core*(1.35+0.45*k)+kn*1.2);
  float a=clamp(halo*0.6+skin*0.72+rope*0.6+core+kn,0.0,1.0);
  gl_FragColor=vec4(c*on*(0.85+0.15*k),a*on);
}`});function Ji(e){let t=new kf.Mesh(qv,$n?KT(1,1,1):EC());return t.frustumCulled=!1,t.renderOrder=7,cp(t,e)}function cp(e,t){if(e.userData.kind===t)return e;e.userData.kind=t;let a=Ln[t]||Ln.laser,o=e.material.uniforms;return $n?(o.uCol.value.set(...a.old),e):(o.uCol.value.set(...a.col),o.uCol2.value.set(...a.col2),o.uHow.value.set(a.n,a.tw,a.spin,a.rag),o.uHow2.value.set(a.knot,a.thick,0,0),e)}var MC=new d(0,1,0),Dy=new d;function el(e,t,a,o,n,r,s,l=.5){let u=Dy.copy(a).sub(t).length(),i=e.material.uniforms;e.visible=u>1&&o>.5&&n>.01,e.visible&&(e.position.copy(t).addScaledVector(Dy,.5).sub(r),e.quaternion.setFromUnitVectors(MC,Dy.divideScalar(u)),e.scale.set(o,u,o),i.uK.value=n,!$n&&(F.ray=F.t,i.uLen.value=u/o,i.uT.value=s%60,i.uThin.value=l))}import*as _n from"three";function ZT(e){let{rockMat:t,group:a,B:o,Earth:n,items:r,_a:s,rel:l,_b:u,ablaze:i,eye:c,struck:f,state:h,touch:p,impactAt:v,BEAMS:g,shielded:y,gnd:m,_bf:x,camQ:b,orbit:S,clearWay:E,SHIELD_R:w,beamEnd:k,shieldHit:O,HOMEW:V,shock:M,Deform:T,Lava:A,Fire:C,Weather:N,hurt:G,later:B,fireball:Y,diskMat:ie,_hs:ne,rubble:_,boom:P,side:te,Billow:X,bolt:J,craft:ae,_be:re,shields:oe,raiseShield:pe,Core:ye,planFracture:ke,crackCrust:$e,Energy:Ce,bite2:kt}=e,Ne=!$n,Dt={laser:1.9,powerful:1.7,mega:1.35,cryo:1.8,arc:1},Ot=1,Ee=new _n.Matrix4,He=W=>W*W*(3-2*W),Ge=(W,Z)=>new d().randomDirection().multiplyScalar(Z*Math.random()).add(W).normalize();return{meteor(W,Z){this.asteroid(W,Z,D(1.2,2),.004)},asteroid(W,Z,me,Le=.07){let _e=new _n.Mesh(Iv(),t.clone());_e.material.uniforms.tRock=ma,_e.material.uniforms.uSun=Dn,_e.material.uniforms.uKind.value=[5,5,7,6,4,1,2,0][Math.random()*8|0],_e.frustumCulled=!1;let Re=me||D(160,260),Ue=Re<10?.08:Re;_e.scale.setScalar(Ue),a.add(_e);let Me=ds("ball");a.add(Me.mesh);let Fe=Re*o.s,We=o.air?Hr(Re<10?{w:.05,grow:.04,life:30,step:.04}:{w:Fe*.3,grow:Fe*.05,life:14,step:.04}):null,Be=new d,dt=new d().randomDirection().cross(W).normalize(),lt=Z?Z.clone():W.clone().multiplyScalar(6371*2.6).addScaledVector(dt,6371*1.4),Pe=W.clone().multiplyScalar(6371+n.groundAt(W)),Ze=0,Ie=new d().randomDirection();r.push({update(h0){Ze+=h0/2.4;let ht=s.copy(lt).lerp(Pe,Ze*Ze);l(_e,ht),_e.rotateOnAxis(Ie,h0*2);let p0=u.copy(Pe).sub(lt).normalize(),Rt=L((1.75-ht.length()/6371)*2.1,me&&me<10?.8:0,1)*(o.air?1:0);_e.material.uniforms.uHot.value=Rt,_e.material.uniforms.uVel.value.copy(p0),i(Me,ht,p0,Math.max(Ue*1.05,ht.distanceTo(c)*.004),Rt),Rt>.02&&(o.toWorld(ht,Be),We&&We.add(Be,Rt*1.2),$0.sky(Be,(Re<10?260:100*Fe*Fe)*Rt,Re<10?2.5:Fe*1.5));let vt=f(ht,Re<10?Re:Re*.9,p0,Re)||h.phase!=="gone"&&p(ht,Re<10?Re*.3:Re);if(vt||Ze>1.7)return a.remove(_e),_e.material.dispose(),Me.free(),We&&We.end(),vt===!0||v(vt||W,Re*(Re>30?3:2.2),Le,Re>30?Re*.85:void 0),!1}})},laser(W,Z,me,Le="laser"){this.beam||(this.beam=Ji(Le),a.add(this.beam));let _e=this.beam;if(_e.visible=!!W,!W)return;let Re=g[Le]||g.laser;Re.jag&&(W=Ge(W,Re.jag));let Ue=y(W),Me=m(W),Fe=Pe=>x.copy(c).addScaledVector(s.set(0,-1,0).applyQuaternion(b),S.dist*.25*Pe).addScaledVector(u.set(.25,0,-1).applyQuaternion(b),S.dist*.05),We=1;if(!Ue&&Me.length()<6331){for(let Pe of[1,.7,.45,.25,.12])if(We=Pe,E(Fe(Pe),Me))break}Ot+=(We-Ot)*Math.min(1,Z*8);let Be=Fe(Ot).clone(),dt=Ue?W.clone().multiplyScalar(w):k(Be,W),lt=(30+8*Math.sin(h.t*50))*Re.w;if(Ue||dt.addScaledVector(s.copy(dt).sub(Be).normalize(),lt*4),Ne&&Le==="arc"?(_e.visible=!1,(this.arcT=(this.arcT||0)-Z)<0&&(this.arcT=.075,J(Be,dt,15,[1.8,3,6],.17,{forks:5,deep:6,jag:.06}),Ue||Ce.crawl(W,Me.length()+12,.16,11,[.45,.62,1],.24))):el(cp(_e,Le),Be,dt,Ne?lt*Dt[Le]:lt,1,c,h.t),h.phase!=="gone"){if(Ue||kt(Me,W,Le,Z),Ue){Math.random()<Z*8&&O(W);return}{let Pe=420*V.s*Re.w,Ze=Re.col,Ie=Math.max(...Ze);$0.sky(V.toWorld(s.copy(W).multiplyScalar(Me.length()+260*Re.w),new d),1.5*Pe*Pe*(.85+.15*Math.sin(h.t*47)),Pe*.55,[Ze[0]/Ie,Ze[1]/Ie,Ze[2]/Ie])}if(e.hitDir.copy(W),Math.random()<Z*5&&M(W,Re.r*3.3,Re.col.map(Pe=>Pe/7),.35),Re.dig){let Pe=T.bore(W,Re.r,Re.dig*Z,h.t);Pe.through&&!Pe.tube&&(Pe.tube=!0,n.addTunnel(Pe))}!Re.cold&&(this.meltT=(this.meltT||0)-Z)<0&&(this.meltT=.4,A.hit(W,Re.r*1.6,.8),C.bleed(W,Re.fire,Re.fire*2.4,h.t,{fuel:1.6,tau:6})),T.mold(W,Re.r*2.6,Re.mold*Z,Re.cold&&Ne?h.t-900:h.t),Re.cold&&Ne&&n.iceAt(W,Re.r*5.5/6371),n.invalidate(W,Re.r*4.4/6371),Re.cold?C.quench(W,.12,Math.min(1,Z*.4)):(C.ignite(W,Re.fire,3*Z,h.t),n.scarAt(W,Re.r*1.1,.5,.25)),N.hit(W,Re.r*1.3,1,!0),G(Re.hurt*Z),h.shake=Math.max(h.shake,.08)}},missile(W,Z={}){let me=new _n.Mesh(e.ball,Yi(...Z.col||[5,2.2,.6]));me.frustumCulled=!1,a.add(me),me.material.uniforms.uK.value=1;let Le=Math.max(...Z.col||[5,2.2,.6]),_e=(Z.col||[5,2.2,.6]).map(lt=>lt/Le),Re=Ce.trail((Z.size||40)*1.4,_e,18),Ue=Math.random(),Me=ds("ball");a.add(Me.mesh);let Fe=new d().randomDirection().cross(W).normalize(),We=c.clone().multiplyScalar(.92).addScaledVector(Fe,6371*.5),Be=W.clone().multiplyScalar(6371+n.groundAt(W)),dt=-(Z.delay||0);r.push({update(lt){if(dt+=lt/1.3,me.visible=dt>0,dt<=0)return;let Pe=s.copy(We).lerp(Be,dt*dt),Ze=Z.size||40;l(me,Pe),me.scale.setScalar(Math.max(Z.size||40,Pe.distanceTo(c)*.006)),Ne&&(me.visible=!1,Re(Pe,.9),Z.orb?(Ce.flare(1,Pe,me.scale.x*3.4,_e,1,0,Ue),Math.random()<lt*22&&Ce.bolt(Pe,u.randomDirection().multiplyScalar(me.scale.x*3.6).add(Pe),7,_e,.16,{forks:1,deep:3,jag:.16})):Ce.flare(3,Pe,me.scale.x*5,_e,1,0,Ue)),i(Me,Pe,u.copy(Be).sub(We).normalize(),me.scale.x*.85,L((1.75-Pe.length()/6371)*2.1,0,1)*(o.air?1:0));let Ie=f(Pe,Ze,u.copy(Be).sub(We).normalize(),(Z.r||260)*.5)||h.phase!=="gone"&&p(Pe,Ze*.5);if(Ie||dt>1.7)return a.remove(me),Me.free(),Ie!==!0&&(Z.hit||(h0=>v(h0,Z.r||260,Z.dmg||.04,Z.depth||90)))(Ie||W),!1}})},warhead(W){this.missile(W,{r:330,dmg:.06,depth:130,hit:Z=>{v(Z,330,.06,130),C.ignite(Z,.16,1,h.t)}})},cluster(W){for(let Z=0;Z<8;Z++)this.missile(Ge(W,.085),{r:110,dmg:.012,depth:45,delay:Z*.07,size:24})},barrage(W){for(let Z=0;Z<12;Z++)this.missile(Ge(W,.2),{r:150,dmg:.015,depth:60,delay:Z*.16,size:28})},storm(W){for(let Z=0;Z<14;Z++)B(Z*.22,()=>this.asteroid(Ge(W,.3),null,D(35,80),.012))},throwmoon(W){h.phase==="alive"&&e.smash(W,{map:"assets/moon_color.webp",r:1737.4})},throwmars(W){h.phase==="alive"&&e.smash(W,{map:"assets/mars_color.webp",r:3389.5})},throwvenus(W){h.phase==="alive"&&e.smash(W,{map:"assets/venus_color.webp",r:6051.8})},comet(W){this.asteroid(W,null,330,.12)},moon(W){this.asteroid(W,null,900,.5)},deepfreeze(W){e.Freeze.on||h.phase!=="alive"||this.missile(W,{col:[1.2,3.4,6],size:90,hit:Z=>{if(y(Z))return O(Z);M(Z,3200,[.4,.8,1.2],.7),o.Waves.pulse(m(Z),.7),e.Freeze.start(Z.clone())}})},peel(W){!e.Peel||e.Peel.busy||h.phase!=="alive"||this.missile(W,{col:[3.4,2.6,5],size:150,hit:Z=>{if(y(Z))return O(Z);if(e.Freeze.brittle){e.Freeze.hit(Z,1);return}e.Peel.hit(Z)||(e.hitDir.copy(Z),Y(Z,1500),h.integ=1e-6,G(1))}})},burnsky(W){if(!e.Ruin.can){v(W,330,.06,130);return}this.missile(W,{col:[5,2.4,1.2],size:80,hit:Z=>{v(Z,420,.05,220),e.Ruin.ignite(Z.clone())}})},spinapart(W){e.Ruin.spin(W.clone())},antimatter(W){this.missile(W,{col:[3.4,1.7,5],size:70,hit:Z=>{if(!Ne||y(Z))return v(Z,750,.3,650);let me=m(Z).addScaledVector(Z,260),Le=[.72,.4,1],_e=Math.random(),Re=0;r.push({update(Ue){Re+=Ue;let Me=Math.min(1,Re/.62);if(Ce.flare(2,me,1500,Le,1,Me,_e),Math.random()<Ue*40&&Ce.bolt(s.copy(me).addScaledVector(u.randomDirection(),1300),me,9,Le,.13,{forks:1,deep:4,jag:.12}),h.shake=Math.max(h.shake,.25*Me),!(Me<1)){v(Z,750,.3,650),Ce.spark(me,Z,130,2300,{col:[.75,.5,1],cold:!0,size:26,life:1.5,wide:2,drag:1.1});for(let Fe=0;Fe<7;Fe++)Ce.crawl(Z,6371*1.01,.5,20,Le,D(.5,1.1));return!1}}})}})},blackhole(W){let Z=new _n.Mesh(e.ball,new _n.MeshBasicMaterial({color:0,transparent:!0})),me=new _n.Mesh(new _n.RingGeometry(.42,1,72,1),ie);me.quaternion.setFromUnitVectors(new d(0,0,1),new d().randomDirection().multiplyScalar(.7).add(W).normalize()),Z.frustumCulled=me.frustumCulled=!1,Z.renderOrder=6,a.add(me,Z);let Le=0,_e=0,Re=new d;r.push({update(Ue){Le+=Ue;let Me=Math.min(1,Le/1.2)*Math.min(1,(7.6-Le)/.6),Fe=T.sample(W.x,W.y,W.z,ne).cut;if(Re.copy(W).multiplyScalar(6371-Fe*.85+80),l(Z,Re),Z.scale.setScalar(Math.max(1,300*Me)),l(me,Re),me.scale.setScalar(Math.max(1,900*Me)),ie.uniforms.uT.value=Le,y(W)||(T.mold(W,900,340*Ue,h.t),G(.05*Ue),N.hit(W,1100,-1,!0)),Ne){let We=new d().copy(W).multiplyScalar(7071);Ce.flare(0,We,2300*Me,[1,.4,.08],.75*Me,0,.4),Ce.flare(2,We,1500*Me,[1,.52,.16],Me,.55+.05*Math.sin(Le*5),.4);for(let Be=0;Be<5;Be++){u.randomDirection().cross(W).normalize();let dt=e._e.copy(u).cross(W).multiplyScalar(.55).sub(u).normalize();Ce.spark(s.copy(We).addScaledVector(u,D(900,2100)).addScaledVector(W,D(0,260)),dt,1,2300,{col:[1,.6,.22],size:15,life:.75,wide:.05,g:0,drag:.2})}}if(h.shake=Math.max(h.shake,.06),_e+=Ue,_e>.2&&(_e=0,n.invalidate(W,900*1.7/6371),n.scarAt(W,700,.3,.6),Math.random()<.6&&_().spawn(s.copy(W).multiplyScalar(6871).addScaledVector(u.randomDirection(),900),e._e.copy(W).multiplyScalar(-260),D(40,110),.6)),Le>7.6)return a.remove(Z,me),M(W,2600,[1,.6,.3]),P(W,1e3),!1}})},heal(W){this.missile(W,{col:[.5,4,1.6],hit:Z=>{let me=0,Le=0,_e=0,Re=new d;r.push({update(Ue){if(me+=Ue,_e-=Ue,_e<0&&me<7){_e=.11;let Me=te(Z,D(0,.26));X.add(m(Me).addScaledVector(Me,D(220,480)),Re.copy(Me).multiplyScalar(D(10,50)).addScaledVector(u.randomDirection(),50),260,D(560,900),D(2.2,3.6),-1,0,.6)}if(Le+=Ue,Le>.4&&h.phase==="alive"&&(Le=0,T.heal(Z,.3,.2),C.quench(Z,.3,.2),n.invalidate(Z,.42),h.integ=Math.min(1,h.integ+.004)),me>8)return!1}})}})},star(W){let Z=new _n.Mesh(e.ball,Yi(5,3.4,1.4)),me=new d,Le=0;Z.frustumCulled=!1,a.add(Z);let _e=new d().randomDirection().cross(W).normalize(),Re=W.clone().multiplyScalar(6371*3).addScaledVector(_e,6371*1.2),Ue=m(W).addScaledVector(W,-6371*.06),Me=0,Fe=0,We=!1;r.push({update(Be){Me+=Be;let dt=Math.min(1,Me/3.2);Ue.copy(W).multiplyScalar(6371*.94+n.groundAt(W));let lt=s.copy(Re).lerp(Ue,dt*dt),Pe=Math.max(0,1-Math.max(0,Me-3.2)/4);if(l(Z,lt),Z.scale.setScalar(Math.max(1,520*Pe)),Ne&&(Z.visible=!1,Ce.flare(1,lt,900*Pe,[1,.42,.06],1,0,.6),Ce.flare(0,lt,1900*Pe,[1,.36,.05],.85,0,.2)),Le-=Be,Le<0&&Pe>.1&&(Le=.05,X.add(u.randomDirection().multiplyScalar(380*Pe).add(lt),me.randomDirection().multiplyScalar(520*Pe),160*Pe,480*Pe,D(.7,1.4),1,1)),Me>2.6){Fe+=Be;let Ze=!y(W);Ze&&(T.mold(W,1e3,330*Be,h.t),G(.09*Be),We||(We=!0,N.hit(W,1e3))),h.shake=Math.max(h.shake,.08),Fe>.2&&(Fe=0,Ze?(n.invalidate(W,1e3*1.7/6371),C.ignite(W,.3,.5,h.t),n.scarAt(W,900,.5,.4)):O(W))}if(Me>7.2)return a.remove(Z),M(W,3e3),P(W,1e3),!1}})},plasma(W){this.missile(W,{col:[.5,1.9,6],size:170,orb:!0,hit:Z=>{if(h.phase!=="gone"){if(y(Z))return O(Z);if(T.mold(Z,620,420,h.t),N.hit(Z,620),P(Z,500),n.invalidate(Z,620*1.8/6371),C.ignite(Z,.1,1,h.t),G(.09),M(Z,2200,[.3,.7,1]),Ne){let me=m(Z).addScaledVector(Z,200),Le=[.06,.3,1],_e=Math.random(),Re=0;Ce.spark(me,Z,90,1500,{col:[.4,.75,1],cold:!0,size:17,life:1.3,wide:1.3}),r.push({update(Ue){Re+=Ue;let Me=Re/1.25;if(Me>=1)return!1;Ce.flare(1,me,700+1500*Math.pow(Me,.55),Le,1,Math.pow(Me,.8),_e),Math.random()<Ue*18&&Ce.crawl(Z,6371*1.01,.3,13,[.4,.7,1],.35)}})}else for(let me=0;me<6;me++)J(m(Z),m(Ge(Z,.25)),14,[1,2.4,6],.7)}}})},ion(W){for(let Z=0;Z<34;Z++)B(Z*.3*D(.8,1.1),()=>{let me=Ge(W,.24),Le=y(me);if(J(Ne?Ge(me,.5).multiplyScalar(6371*1.13):Ge(me,.05).multiplyScalar(6371*1.17),Le?me.clone().multiplyScalar(w):m(me),11,[2.6,1.6,6],.45,{forks:5,deep:5,jag:.08}),Le)return O(me);if(Ne){let _e=m(me),Re=Math.random(),Ue=0;r.push({update(Me){if(Ue+=Me/.4,Ue>=1)return!1;let Fe=(1-Ue)*(.55+.45*Math.random());Ce.flare(0,_e,820,[.55,.32,1],Fe,0,Re),Ce.flare(3,_e,560,[.8,.7,1],Fe,0,Re)}}),Ce.spark(_e,me,14,760,{col:[.72,.6,1],cold:!0,size:11,life:.8,wide:1.2});for(let Me=0;Me<2;Me++)Ce.crawl(me,_e.length()+10,.13,8,[.6,.45,1],.35)}T.mold(me,190,75,h.t),(!Ne||Z%4===0)&&N.hit(me,190),n.invalidate(me,340/6371),C.ignite(me,.04,.8,h.t),G(.004)})},wing(W){let Z=new d().randomDirection().cross(W).normalize();for(let me=0;me<5;me++){let Le=ae(260);if(!Le)return;let _e=(me-2)*.055,Re=Math.abs(me-2)*.05,Ue=W.clone().addScaledVector(Z,_e).normalize(),Me=0,Fe=-.32;r.push({update(We){Me+=We;let Be=-.95+Me*.27-Re,dt=s.copy(Ue).applyAxisAngle(Z,Be),lt=u.copy(dt).multiplyScalar(6371*1.09),Pe=e._c.copy(Z).cross(dt).normalize();if(l(Le,lt),Le.quaternion.setFromRotationMatrix(Ee.lookAt(e._d.set(0,0,0),Pe,dt)),Be>Fe&&Be<.32){Fe=Be+.105;let Ze=dt.clone(),Ie=lt.clone();if(Ne){let h0=m(Ze),ht=0;r.push({update(p0){if(ht+=p0/.25,ht>=1)return!1;Ce.line(s.copy(Ie).lerp(h0,Math.max(0,ht-.4)),u.copy(Ie).lerp(h0,ht),10,38,[1,.32,.06],1)}})}else J(Ie,m(Ze),9,[6,2,.6],.35);B(.25,()=>v(Ze,95,.006,42))}if(Be>.95)return a.remove(Le),!1}})}},dread(W){let Z=ae(1500);if(!Z)return;let me=new d().randomDirection().cross(W).normalize(),Le=new d(.5,.85,0).applyQuaternion(b).addScaledVector(W,0),_e=new d,Re=new d,Ue=Ji("dread");Ue.visible=!1,a.add(Ue);let Me=0;r.push({update(Fe){Me+=Fe;let We=Me<3?-1.1*(1-He(Me/3)):Me>10?1.1*Math.pow((Me-10)/3,2):0,Be=s.copy(W).applyAxisAngle(me,We),dt=u.copy(Be).multiplyScalar(6371*1.42).addScaledVector(Le,Ne?6371*.42:0),lt=e._c.copy(me).cross(Be).normalize();if(l(Z,dt),Z.quaternion.setFromRotationMatrix(Ee.lookAt(e._d.set(0,0,0),lt,Be)),_e.copy(dt).addScaledVector(W,-260),Ne&&Me>1.9&&Me<9.8){let Pe=L((Me-1.9)/1.7,0,1);Ce.flare(1,_e,520*Pe,Ln.dread.col,Pe,0,.3),Me<3.6&&Math.random()<Fe*26&&Ce.bolt(s.copy(_e).addScaledVector(new d().randomDirection(),620),_e,7,[.4,.9,1],.14,{forks:0,deep:3,jag:.14})}if(Ue.visible=Me>3.6&&Me<9.8,Ue.visible){let Pe=y(W),Ze=Pe?w:re.copy(k(e._e.copy(W).multiplyScalar(6371*1.4),W)).dot(W)-200,Ie=60+10*Math.sin(Me*40);if(Re.copy(W).multiplyScalar(Ze),el(Ue,_e,Re,Ie*Math.min(1,(Me-3.6)*5)*Math.min(1,(9.8-Me)*5),1,c,Me,.55),!Pe&&Ne&&(Re.addScaledVector(W,260),Ce.flare(0,Re,950,Ln.dread.col,1,0,.2),Ce.flare(0,Re,520,Ln.dread.col2,1,0,.7),Ce.spark(Re,W,5,1500,{col:[.6,.95,1],size:20,life:1.6,wide:.8}),Math.random()<Fe*7&&Ce.crawl(W,Ze+200,.26,13,[.3,.8,1],.4)),Pe)Math.random()<Fe*6&&O(W);else{let h0=T.bore(W,260,900*Fe,h.t);h0.through&&!h0.tube&&(h0.tube=!0,n.addTunnel(h0)),T.mold(W,650,170*Fe,h.t),N.hit(W,480,1,!0),n.invalidate(W,1150/6371),C.ignite(W,.11,3*Fe,h.t),G(.05*Fe),h.shake=Math.max(h.shake,.06)}}if(Me>13)return a.remove(Z,Ue),!1}})},shield(){oe.some(W=>!W.dir)||pe(null,Math.PI,25,[.5,1.5,2.4])},dome(W){pe(W,.42,30,[2.4,.8,1.9])},drill(W){let me=m(W),Le=me.clone().sub(c).normalize(),_e=me.clone().addScaledVector(Le,-me.dot(Le)),Re=6371-300*1.5;_e.length()>Re&&_e.setLength(Re);let Ue=_e.lengthSq(),Me=!o.solid&&Ue<ye.CORE_R**2,Fe=-Math.sqrt(6371*6371-Ue),We=Me?-Math.sqrt(ye.CORE_R**2-Ue):-Fe,Be=i0=>_e.clone().addScaledVector(Le,i0),dt=c.clone().addScaledVector(s.set(0,-1,0).applyQuaternion(b),S.dist*.16).addScaledVector(u.set(1,0,0).applyQuaternion(b),S.dist*.08),lt=[0,1].map(()=>{let i0=Ji("drill");return a.add(i0),i0}),Pe=(i0,Lt,xt,mo,fa)=>el(i0,Lt,xt,mo,fa,c,ht,i0===lt[1]?1:.3),Ze=Be(Fe),Ie=.9,h0=.8,ht=0,p0=null,Rt=!1,vt=(i0,Lt)=>{let xt=n.isSea(i0);p0.userData.c.mouths.push({x:i0.x,y:i0.y,z:i0.z,a:300/6371,r:300,sea:xt}),xt?o.Sea.hit(i0,300):(T.add(i0,300*1.7,300*.4,h.t,!1,!0).clear=!0,A.hit(i0,300*1.7,.5)),n.invalidate(i0,300*6/6371),n.scarAt(i0,300*1.7,.8,.8),C.ignite(i0,.075,1,h.t),C.bleed(i0,.07,.24,h.t,{fuel:2}),M(i0,300*11,[.6,.12,1.1]),N.hit(i0,300*1.3),P(i0,300);let mo=h.phase==="alive"?_():null;if(mo)for(let fa=0;fa<($?9:16);fa++){let Oa=new d().randomDirection().addScaledVector(i0,1.2).normalize();mo.spawn(s.copy(m(i0)).addScaledVector(i0,30).addScaledVector(Oa,300*.7),e._e.copy(Oa).multiplyScalar(D(Lt?160:90,Lt?460:300)),D(25,95),1)}};r.push({update:i0=>{if(ht+=i0,h.phase==="gone"&&!p0)return lt.forEach(Oa=>a.remove(Oa)),!1;if(ht<Ie){Pe(lt[0],dt,me,10+22*ht,.5+.35*Math.sin(ht*45)),Ce.flare(0,me,260+420*ht,Ln.drill.col,.5+.5*(ht/Ie),0,.5),Math.random()<i0*24&&Ce.crawl(W,me.length()+10,.12+.14*ht,9,[.7,.3,1],.25),lt[1].visible=!1;return}let Lt=L((ht-Ie)/h0,0,1),xt=Math.max(0,1-Math.max(0,ht-Ie-h0-.5)/.7),mo=300*.5*xt*(1+.1*Math.sin(ht*60)),fa=Fe+(We-Fe)*Lt;if(!p0&&!Rt)if(y(W))O(W),Rt=!0,ht=Math.max(ht,Ie+h0+.5);else{e.hitDir.copy(W);let Oa=T.drill(_e,Le,300,We,h.t);Oa.core=Me?ye.CORE_R:0,p0=n.addTunnel(Oa),Me&&n.capTunnel(p0,ye.view()),n.reachTunnel(p0,Fe),vt(Ze.clone().normalize(),!1),h.shake=Math.max(h.shake,.6),G(.5)}if(Pe(lt[0],dt,p0?Ze:me,mo,1.6*xt),p0&&xt>.02&&Ne&&(Ce.flare(0,Ze,1500*xt,Ln.drill.col,xt,0,.5),Ce.flare(0,Ze,800*xt,Ln.drill.col2,xt,0,.9),Ce.spark(Ze,s.copy(Ze).normalize(),6,2100,{col:[1,.55,.9],size:22,life:1.8,wide:.55}),Lt>=1&&!Me&&Math.random()<.7&&Ce.spark(u.copy(Be(-Fe)),s.copy(u).normalize(),6,2400,{col:[1,.6,.9],size:24,life:1.8,wide:.4})),p0&&(Rt||(n.reachTunnel(p0,fa),h.shake=Math.max(h.shake,.3)),Pe(lt[1],Ze,Be(Lt<1?fa:Me?We:-Fe+6371*5*Math.min(1,(ht-Ie-h0)*4)),mo*.8,1.6*xt),Lt>=1&&!Rt)){if(Rt=!0,o.gas){let Oa=p0,li=Ze.clone().normalize(),oc=Be(-Fe).clone().normalize();B(6,()=>{n.closeTunnel(Oa),o.Gas.hit(li,300*1.6,700),Me||o.Gas.hit(oc,300*1.6,700)})}n.reachTunnel(p0,Me?We:1e8),Me||vt(Be(-Fe).normalize(),!0)}if(xt<=0)return lt.forEach(Oa=>{a.remove(Oa),Oa.material.dispose()}),!1}})},cracker(W){h.phase==="alive"&&!e.plan&&!y(W)&&(e.hitDir.copy(W),ke());let Z=Ji("cracker");a.add(Z);let me=y(W)?W.clone().multiplyScalar(w):m(W),Le=W.clone(),_e=c.clone().sub(me).normalize();if(Le.angleTo(_e)<.6){let dt=s.set(0,1,0).applyQuaternion(b).clone();Le.copy(_e).applyAxisAngle(dt,-.6),Le.dot(W)<.3&&Le.copy(_e).applyAxisAngle(dt,.6)}if(me.length()<6331&&!E(e._e.copy(me).addScaledVector(Le,6371*8),me)){let dt=Le.clone();e:for(let lt of[.42,.3])for(let Pe=0;Pe<8;Pe++)if(dt.copy(_e).applyAxisAngle(s.set(0,1,0).applyQuaternion(b).applyAxisAngle(_e,Pe*Math.PI/4),lt),E(e._e.copy(me).addScaledVector(dt,6371*8),me)){Le.copy(dt);break e}}let Ue=me.clone().addScaledVector(Le,6371*8),Me=new d,Fe=y(W),We=0,Be=!1;r.push({update(dt){We+=dt;let lt=We<2?12+We*20:420*Math.max(0,1-(We-2)/1.6);Be&&!Fe&&me.lerp(k(Ue,W),Math.min(1,dt*9));let Pe=e._e.copy(me);if(Fe||Pe.addScaledVector(Me.copy(me).sub(Ue).normalize(),lt*2.5),el(Z,Ue,Pe,lt,We<2?.55+.35*Math.sin(We*30):2,c,We,1),Ne&&!Fe){let Ze=Ln.cracker;if(We<2){let Ie=We/2;Ce.flare(0,me,300+900*Ie*Ie,Ze.col,.4+.6*Ie,0,.3),Ce.flare(1,me,90+420*Ie*Ie,Ze.col,Ie,0,.8),Math.random()<dt*(8+34*Ie)&&Ce.crawl(W,me.length()+20,.1+.42*Ie,9+9*Ie,[.35,1,.6],.3);for(let h0=0;h0<2;h0++)Me.randomDirection().cross(W).normalize(),Ce.spark(s.copy(me).addScaledVector(Me,1500).addScaledVector(W,D(60,700)),Me.negate(),1,2300,{col:Ze.col2,cold:!0,size:13,life:.8,wide:.1,g:0,drag:.1});h.shake=Math.max(h.shake,.12*Ie*Ie)}else{let Ie=L(1-(We-2)/1.6,0,1);Ce.flare(0,me,2300*Math.sqrt(Ie),Ze.col,Ie,0,.3),Math.random()<dt*22*Ie&&Ce.crawl(W,6371*1.01,.75,22,[.35,1,.6],.5)}}if(We>=2&&!Be&&(Be=!0,$e(W),Fe||Ce.spark(me,W,190,2900,{col:[1,.72,.3],size:34,life:2.4,wide:.9})),We>3.6)return a.remove(Z),!1}})}}}import*as ct from"three";import*as z0 from"three";var Kv=`uniform sampler2D tN; vec3 tw(vec3 n){ vec3 w=pow(abs(n),vec3(4.0)); return w/(w.x+w.y+w.z); }
float nz(vec3 p, vec3 w){ return texture2D(tN,p.yz).r*w.x+texture2D(tN,p.zx).r*w.y+texture2D(tN,p.xy).r*w.z; }
vec3 melt(float T){ return vec3(1.9,0.20,0.015)*smoothstep(0.05,0.5,T)+vec3(2.2,0.95,0.08)*smoothstep(0.42,0.9,T)+vec3(1.6,1.6,0.8)*smoothstep(0.85,1.35,T); }
`,JT={},_y=e=>JT[e]||(JT[e]=(()=>{let t=new z0.TextureLoader().load(e);return t.wrapS=z0.RepeatWrapping,t.anisotropy=4,t})()),pp=new z0.SphereGeometry(1,128,96),jv=e=>new z0.ShaderMaterial({uniforms:{t:{value:e},tN:{value:zt()},uSun:{value:at},uTo:{value:new d},uRt:{value:1},uPull:{value:0},uHot:{value:0},uT:{value:0},uGone:{value:0}},vertexShader:ve+`
uniform vec3 uTo;
uniform float uRt, uPull;
varying vec3 vO, vN, vW;
varying float vQ;
void main(){
  vO=position;
  vec3 d=normalize(uTo), p=position;
  float a=dot(p,d);
  vec3 side=p-d*a;
  float k=uPull*(a>0.0 ? 0.55*a*a+0.10 : 0.22*a*a);
  p=side*(1.0-0.20*uPull*(0.4+0.6*a*a))+d*(a+(a>0.0 ? k : -k));                       // drawn out along the line between them
  vec3 q=p-uTo;
  float l=length(q), inn=uRt*1.004-l;
  vQ=0.0;
  if(inn>-0.10){
    vec3 n=q/max(l,1e-5), tn=n+d;
    tn-=n*dot(tn,n);
    float tl=length(tn);
    float push=max(inn,0.0);
    vQ=smoothstep(-0.10,0.12,inn);
    if(push>0.0){
      q=n*(uRt*1.004)+(tl>1e-4 ? tn/tl : vec3(0.0))*push*0.85;
      q=normalize(q)*(uRt*1.004+0.035*push+0.012);
      p=q+uTo;
    }
  }
  // what would be inside the other runs out over it
  vN=normalize(mat3(modelMatrix)*normalize(mix(position,normalize(p-uTo*0.0),0.6)));
  vec4 w=modelMatrix*vec4(p,1.0);
  vW=w.xyz;
  gl_Position=projectionMatrix*viewMatrix*w;`+le+"}",fragmentShader:xe+Kv+"uniform sampler2D t; uniform vec3 uSun, uTo; uniform float uHot, uPull, uT, uGone; varying vec3 vO, vN, vW; varying float vQ; void main(){ "+de+`
 vec3 o=normalize(vO), w=tw(o);
 vec3 c=pow(texture2D(t,vec2(atan(o.y,o.x)/6.2831853+0.5,asin(clamp(o.z,-1.0,1.0))/3.14159265+0.5)).rgb,vec3(2.2));
 float a=nz(o*0.55,w), b=nz(o*1.7+a*0.2,w), e=nz(o*5.0,w);
    float near=0.5+0.5*dot(o,normalize(uTo));
    float cr=1.0-abs(b*2.0-1.0);
    float open=uPull*near*near*1.15+uHot*0.9+vQ*1.1;
    float crack=smoothstep(1.02-0.42*open,1.10-0.30*open,cr+0.10*e);
    float flood=smoothstep(0.75,1.5,open+a*0.7-0.1);
    float flow=nz(o*2.1+vec3(uT*0.012,0.0,-uT*0.010),w);
    float full=clamp(open-0.9,0.0,1.0), T=max(crack*(0.50+0.45*min(open,1.0))*(1.0-0.9*full),flood*(0.02+1.25*smoothstep(0.22,0.78,flow*0.65+e*0.35)));
    float l=max(dot(normalize(vN),uSun),0.0);
    vec3 col=c*(l*2.0+0.006)*(1.0-0.75*clamp(open,0.0,1.0))*(1.0-flood);
    float em=smoothstep(0.1,0.8,T);
    col+=melt(T)*(0.45+0.6*e)*em;
    if(uGone>0.0 && e*0.6+a*0.4<uGone*1.15) discard;
    gl_FragColor=vec4(col,1.0+em*1.2);
    }`}),eR=new z0.CylinderGeometry(1,1,1,120,20,!0);eR.translate(0,.5,0);var SC=()=>new z0.ShaderMaterial({side:z0.DoubleSide,uniforms:{tN:{value:zt()},uK:{value:0},uT:{value:0},uR0:{value:1},uH:{value:1},uSeed:{value:Math.random()*7},uSun:{value:at}},vertexShader:ve+`
uniform sampler2D tN;
uniform float uK, uR0, uH, uSeed;
varying vec2 vU;
varying vec3 vP;
void main(){
  vU=uv;
  float h=position.y, n=texture2D(tN,vec2(uv.x*3.0+uSeed,0.3)).r, m=texture2D(tN,vec2(uv.x*9.0+uSeed,0.7)).g;
  float up=sin(min(uK*1.25,1.0)*3.14159*0.62)*uH*(0.45+0.9*n+0.35*m), r=uR0*(1.0+0.9*uK+h*h*(0.55+1.1*uK)*(0.6+0.8*n));
  vec3 p=vec3(position.x*r,h*up-${6371}.0+sqrt(max(0.0,${6371}.0*${6371}.0-min(r*r,${6371}.0*${6371}.0*0.96)))-uH*0.05,position.z*r);
  vP=vec3(uv.x*8.0,h*2.0,uSeed);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0);`+le+"}",fragmentShader:xe+Kv+"uniform float uK, uT, uSeed; varying vec2 vU; varying vec3 vP; void main(){ "+de+`
 float a=texture2D(tN,vec2(vU.x*6.0,vU.y*0.7-uK*0.5+uSeed)).r, b=texture2D(tN,vec2(vU.x*19.0+a*0.3,vU.y*2.2-uK*1.1)).g, n=a*0.6+b*0.4;
 if(n<vU.y*0.55+uK*0.75-0.18) discard;
 float T=1.0-uK*1.05-vU.y*0.40+(b-0.5)*1.3;
 float em=smoothstep(0.1,0.8,T);
 gl_FragColor=vec4(vec3(0.05,0.035,0.03)*(0.4+a)+melt(T)*(0.16+0.42*b),1.0+em*0.5);
 }`}),Bv=$?700:1500,fp=null;function TC(){fp||(fp=zn({form:"boulder",curve:1,seed:23,size:2,detail:4,facets:8,cut:.5,sharp:.6,lumps:.4,rough:.4,elong:.25,flat:.15}));let e=new z0.InstancedBufferGeometry,t=new Float32Array(Bv*4),a=new Float32Array(Bv*4);e.setAttribute("position",new z0.BufferAttribute(fp.position,3)),e.setAttribute("normal",new z0.BufferAttribute(fp.normal,3)),e.setIndex(new z0.BufferAttribute(fp.index,1));for(let o=0;o<Bv*4;o++)t[o]=Math.random(),a[o]=Math.random();return e.setAttribute("aS",new z0.InstancedBufferAttribute(t,4)),e.setAttribute("aQ",new z0.InstancedBufferAttribute(a,4)),e.instanceCount=Bv,e}var Ly=2.75,hp=13,Wv=24,RC=()=>new z0.ShaderMaterial({uniforms:{tN:{value:zt()},uT:{value:0},uX:{value:new d},uY:{value:new d},uZ:{value:new d},uAt:{value:new d},uSun:{value:at},uMoon:{value:new d},uE:{value:new d}},vertexShader:ve+`attribute vec4 aS, aQ; uniform float uT; uniform vec3 uX, uY, uZ, uAt, uMoon, uE; varying vec3 vN, vO, vP; varying float vH;
void main(){
  float r=mix(1.45,3.5,pow(aS.x,0.8)), w=0.42*pow(r,-1.5), ph=aS.y*0.9-0.45+uT*w*2.2, th=(aS.z-0.5)*0.16*(1.0+2.5*exp(-uT*0.25));
  vec3 orb=(uX*cos(ph)+uY*sin(ph))*r+uZ*th*r;
  float o=min(1.0,uT/(4.0+4.0*aQ.x));
  o=o*o*(3.0-2.0*o);
  vec3 out_=normalize(uAt+(aQ.yzw-0.5)*1.5+uY*0.5);
  vec3 fly=uAt*0.98+out_*(uT*(0.20+0.5*aQ.x))*exp(-uT*0.10);
  vec3 p=mix(fly,orb,o);
  float l=length(p);
  p*=max(l,1.02)/l;
  float g=clamp((uT-${hp.toFixed(1)}-aS.w*${(Wv*.72).toFixed(1)})/5.0,0.0,1.0);
  g=g*g*(3.0-2.0*g);
  p=mix(p,uMoon,g);
  float s=(0.006+0.05*pow(aQ.w,5.0))*min(1.0,uT*2.0)*(1.0-smoothstep(0.75,1.0,g));
  vH=clamp(1.35-uT*0.09-0.3*aQ.y,0.0,1.3)+g*(1.0-g)*1.2;
  float a=uT*(0.6+2.0*aQ.z)+aQ.x*6.0;
  vec3 k=normalize(aQ.xyz-0.5), v=position*s, n=normal;
  v=v*cos(a)+cross(k,v)*sin(a)+k*dot(k,v)*(1.0-cos(a));
  n=n*cos(a)+cross(k,n)*sin(a)+k*dot(k,n)*(1.0-cos(a));
  vN=n;
  vO=position;
  vP=p;
  gl_Position=s>1e-5 ? projectionMatrix*viewMatrix*modelMatrix*vec4((p+v)*${6371}.0-uE,1.0) : vec4(2.0,2.0,2.0,1.0);`+le+"}",fragmentShader:xe+Kv+"uniform vec3 uSun; varying vec3 vN, vO, vP; varying float vH; void main(){ "+de+`
 vec3 n=normalize(vN);
 float a=nz(vO*0.6,tw(n)), b=dot(vP,uSun), sh=b<0.0 ? smoothstep(0.97,1.02,length(vP-uSun*b)) : 1.0;
 float T=vH-0.35+(a-0.5)*1.1, em=smoothstep(0.1,0.8,T);
 gl_FragColor=vec4(vec3(0.17,0.15,0.135)*(0.5+a)*(max(dot(n,uSun),0.0)*2.0*sh+0.03)+melt(T)*0.9,1.0+em*0.6);
 }`}),kC=()=>new z0.ShaderMaterial({uniforms:{tN:{value:zt()},uHot:{value:1},uSun:{value:at},uSeed:{value:Math.random()*5},uC:{value:new d}},vertexShader:ve+`
uniform sampler2D tN;
uniform float uSeed;
varying vec3 vO;
void main(){
  vO=position;
  float a=texture2D(tN,position.xy*0.23+uSeed).r+texture2D(tN,position.yz*0.27+uSeed).r+texture2D(tN,position.zx*0.25+uSeed).r;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position*(0.94+0.09*(a-1.0)),1.0);`+le+"}",fragmentShader:xe+Kv+"uniform vec3 uSun, uC; uniform float uHot, uSeed; varying vec3 vO; void main(){ "+de+`
 vec3 n=normalize(vO), w=tw(n), s=vec3(uSeed);
 float a=nz(n*0.5+s,w), b=nz(n*1.6+s,w), c=nz(n*5.0+s,w);
 float e=0.004, hx=nz(n*1.6+s+vec3(e,0.0,0.0),w)-b, hy=nz(n*1.6+s+vec3(0.0,e,0.0),w)-b, hz=nz(n*1.6+s+vec3(0.0,0.0,e),w)-b;
 vec3 m=normalize(n-vec3(hx,hy,hz)*14.0);
 vec3 rockC=mix(vec3(0.10,0.095,0.09),vec3(0.30,0.28,0.26),smoothstep(0.3,0.7,a*0.6+c*0.4));
 float cr=1.0-abs(b*2.0-1.0), T=uHot*1.6-0.5+(cr-0.6)*1.6*smoothstep(0.0,0.4,uHot)+(c-0.5)*0.4, em=smoothstep(0.1,0.8,T);
 float bb=dot(uC,uSun), sh=bb<0.0 ? smoothstep(0.96,1.03,length(uC-uSun*bb)) : 1.0;
 gl_FragColor=vec4(rockC*(max(dot(m,uSun),0.0)*2.0*sh+0.008)+melt(T)*em,1.0+em);
 }`});function tR(e){let{B:t,group:a,items:o,rel:n,eye:r,state:s}=e,l=null,u=new d,i=new d,c=new d;function f(p,v,g,y){l&&a.remove(l.m);let m=new z0.Mesh(pp,kC());m.frustumCulled=!1,a.add(m);let x=l={m,t:y,X:p,Y:v,size:g,at:new d};return o.push({update(b){if(l!==x)return!1;x.t+=b;let S=q(hp,hp+Wv,x.t);h(x,x.at),m.visible=S>.001,s.phase==="gone"&&(x.t+=b*0),n(m,u.copy(x.at).multiplyScalar(6371)),m.scale.setScalar(6371*g*Math.pow(Math.max(S,1e-4),.34)),m.material.uniforms.uHot.value=Math.min(1,S*4)*Math.exp(-Math.max(0,x.t-hp-Wv*.7)/14),m.material.uniforms.uC.value.copy(x.at),m.rotation.z=x.t*.05}}),x}let h=(p,v)=>{let g=.6+p.t*.42*Math.pow(Ly,-1.5)*2.2;return v.copy(p.X).multiplyScalar(Math.cos(g)*Ly).addScaledVector(p.Y,Math.sin(g)*Ly)};return function(v,g){let y=Math.min(g.r/t.s,6371*1.4),m=y/6371,x=new z0.Mesh(pp,jv(_y(g.map))),b=x.material.uniforms;x.frustumCulled=!1,a.add(x),x.rotation.set(.2,0,D(0,6));let S=u.randomDirection().cross(v).normalize().clone(),E=v.clone().addScaledVector(S,.42).normalize(),w=m>.72||s.integ<.42,k=0,O=!1,V=0,M=null,T=6371*7+y*3,A=4.6,C=6371+y*.96,N=new z0.Matrix4;o.push({update(G){k+=G;let B;if(k<A){let _=k/A;B=T+(C-T)*(.35*_+.65*_*_*_)}else{let _=Math.min(1,(k-A)/5.2);B=C-(C-(6371-y*.62))*(1-Math.pow(1-_,1.8))}k<A+1&&e.orbit.dist<6371*5.2&&(e.orbit.dist+=(6371*5.2-e.orbit.dist)*Math.min(1,G*1.1));let Y=i.copy(E).lerp(v,q(T,C,B)<0?1:1-L((B-C)/(T-C),0,1)).normalize().multiplyScalar(B);n(x,Y),x.scale.setScalar(y),k<A&&x.rotateZ(G*.16),x.updateMatrixWorld(),N.copy(x.matrixWorld).invert(),c.copy(r).negate().multiplyScalar(t.s).applyMatrix4(N),b.uTo.value.copy(c),b.uRt.value=6371/y;let ie=L(1-(B-C)/(6371*2.6),0,1),ne=L((k-A)/5.2,0,1);if(b.uPull.value=ie*ie*(1-.6*ne),b.uHot.value=.25*ie*ie*ie+ne*1.1,b.uT.value=F.t,b.uGone.value=L((k-A-3.4)/2.6,0,1),ie>.3&&(s.shake=Math.max(s.shake,.25*ie+(ne>0?.8*(1-ne):0))),B<C*1.002&&!O){O=!0,e.wound(v,Math.min(1500,y*.82),Math.min(1500,y*.55)),e.shock(v,6371*3,1.5),e.boom(v,Math.min(y*1.6,6371*.4)),e.Fire.order=null,w?e.slay(v):e.hurt(.3+m*1.6),M=new z0.Mesh(eR,SC()),M.frustumCulled=!1,a.add(M),M.quaternion.setFromUnitVectors(u.set(0,1,0),v),M.material.uniforms.uR0.value=y*.72,M.material.uniforms.uH.value=Math.min(6371*.75,y*1.25);for(let _=0;_<($?26:44);_++)u.randomDirection().addScaledVector(v,-u.dot(v)).normalize(),e.Billow.add(i.copy(v).multiplyScalar(6371*1.01).addScaledVector(u,y*D(.5,1)),c.copy(v).multiplyScalar(D(300,1500)).addScaledVector(u,D(500,1900)),y*.12,y*D(.3,.6),D(2,4.5),D(.9,1.3),D(0,1.4),.9,D(0,1.6));if(!w){let _=u.copy(v).cross(S).normalize().clone().addScaledVector(v,.12).normalize(),P=v.clone().addScaledVector(_,-v.dot(_)).normalize(),te=new d().crossVectors(_,P),X=new z0.Mesh(TC(),RC()),J=X.material.uniforms;X.frustumCulled=!1,a.add(X),J.uX.value.copy(P),J.uY.value.copy(te),J.uZ.value.copy(_),J.uAt.value.copy(v);let ae=f(P,te,L(m*.36,.07,.2),0);o.push({update(){if(J.uT.value=ae.t,J.uE.value.copy(r),J.uMoon.value.copy(h(ae,u)),ae.t>hp+Wv+8)return a.remove(X),X.geometry.dispose(),!1}})}}if(O){let _=k-A;for(M.visible=_<4.2,M.visible&&(n(M,u.copy(v).multiplyScalar(6371)),M.material.uniforms.uK.value=_/4.2),!w&&s.phase==="alive"&&!t.gas&&e.Fire.engulf(L(_/5.5,0,1),F.t,!1,v),V+=G*(_<3?26:0);V>1;)V--,u.randomDirection().addScaledVector(v,-u.dot(v)).normalize(),e.Embers.add(i.copy(v).multiplyScalar(6371*1.03).addScaledVector(u,y*D(.4,1.1)),c.copy(v).multiplyScalar(D(400,1800)).addScaledVector(u,D(200,1200)),D(40,110),D(2,5));if(_>6.2)return a.remove(x,M),x.material.dispose(),!1}}})}}import{AnimationClip as rN,AnimationMixer as sN,Matrix4 as iN,Quaternion as lN,QuaternionKeyframeTrack as uN,SkeletonHelper as cN,Vector3 as fN,VectorKeyframeTrack as hN}from"three";function aR(e){let t=new Map,a=new Map,o=e.clone();return oR(e,o,function(n,r){t.set(r,n),a.set(n,r)}),o.traverse(function(n){if(!n.isSkinnedMesh)return;let r=n,s=t.get(n),l=s.skeleton.bones;r.skeleton=s.skeleton.clone(),r.bindMatrix.copy(s.bindMatrix),r.skeleton.bones=l.map(function(u){return a.get(u)}),r.bind(r.skeleton,r.bindMatrix)}),o}function oR(e,t,a){a(e,t);for(let o=0;o<e.children.length;o++)oR(e.children[o],t.children[o],a)}import*as tl from"three";var mp=6371*.5,AC=3,zC=55,HC=`uniform float uPh, uAmp, uLump;
float slosh(vec3 d){
  return sin(dot(d,vec3(1.7,2.3,-1.1))+uPh*1.3)*0.45+sin(dot(d,vec3(-2.9,1.3,2.6))-uPh*1.9+1.7)*0.3+sin(dot(d,vec3(3.1,-4.2,3.7))+uPh*2.7)*0.25;
}
float lump(vec3 d){
  return sin(dot(d,vec3(2.1,-1.4,1.9))+0.6)*0.5+sin(dot(d,vec3(-3.3,2.8,1.2))+2.1)*0.3+sin(dot(d,vec3(1.3,4.6,-3.9)))*0.2;
}
vec3 shape(vec3 d){ return d*(1.0+uAmp*slosh(d)+uLump*lump(d)); }`,CC=new tl.ShaderMaterial({uniforms:{tRock:ma,tNz:yn,...ar,uSun:{value:at},uCool:{value:0},uPh:{value:0},uAmp:{value:0},uLump:{value:.018}},vertexShader:ve+Gc+HC+`uniform vec3 uSun; varying vec3 vP, vN, vV, vL;
void main(){ vec3 d=normalize(position), p=shape(d);
  vec3 t1=normalize(cross(d,abs(d.z)<0.9?vec3(0.0,0.0,1.0):vec3(1.0,0.0,0.0))), t2=cross(d,t1);
  vec3 n=normalize(cross(shape(normalize(d+t1*0.03))-p,shape(normalize(d+t2*0.03))-p));
  mat3 M=mat3(modelMatrix);
  vec4 w=modelMatrix*vec4(p,1.0);
  vSh=(uShM*w).xyz;
  vP=d;
  vN=n;
  vV=(cameraPosition-w.xyz)*M;
  vL=uSun*M; // all in the core's own space, so the relief turns with it
  gl_Position=projectionMatrix*viewMatrix*w; `+le+"}",fragmentShader:xe+_o+Uc+`uniform float uCool, uPh; varying vec3 vP, vN, vV, vL;
float h31(vec3 p){ return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453); }
`+Ar+`
#define vn vno
float fbm(vec3 p){ return vn(p)*0.5+vn(p*2.03+7.1)*0.3+vn(p*4.1+3.7)*0.2; }
// distance to the edge of the cell, and the cell's id (fx-lab's mpVor)
#define h33 rnd3
vec2 vor(vec3 x,out vec3 e){ vec3 i=floor(x), f=fract(x), r1=vec3(0.0), r2=vec3(1.0), at=vec3(0.0); float d1=8.0, d2=8.0;
  for(int z=-1;z<=1;z++) for(int y=-1;y<=1;y++) for(int k=-1;k<=1;k++){
    vec3 g=vec3(float(k),float(y),float(z)), r=g+h33(i+g)-f;
    float d=dot(r,r);
    if(d<d1){ d2=d1; r2=r1; d1=d; r1=r; at=g; } else if(d<d2){ d2=d; r2=r; } }
  e=normalize(r2-r1+1e-5); return vec2(dot(0.5*(r1+r2),e),h31(i+at+5.1)); } // e: which way the nearest crack lies
// fx-lab's blackbody ramp
vec3 bb(float t){
  float x=clamp(t,0.0,1.38);
  vec3 c=mix(vec3(0.0),vec3(0.25,0.006,0.0),smoothstep(0.05,0.22,x));
  c=mix(c,vec3(1.3,0.11,0.0),smoothstep(0.2,0.46,x));
  c=mix(c,vec3(3.0,1.28,0.0),smoothstep(0.44,0.72,x));
  c=mix(c,vec3(7.0,3.8,0.18),smoothstep(0.66,0.96,x));
  return mix(c,vec3(16.0,11.0,2.6),smoothstep(0.96,1.32,x));
  }
// height of the plates at a spot: 0 is the floor of a crack, 1 the top of a plate, with rounded shoulders
float plateH(float d, float gap){ return smoothstep(gap*0.75,gap+0.05,d)*(0.86+0.14*smoothstep(gap,gap+0.3,d)); }
// rock on a ball: the flat material on the two faces the surface leans to most, blended where they meet, so no seam shows
Rk onBall(vec3 p, vec3 n, vec3 V, vec3 L, float layer, float tile, float depth){
  vec3 a=abs(n), s=sign(n); float m1=max(a.x,max(a.y,a.z)), m3=min(a.x,min(a.y,a.z)), m2=a.x+a.y+a.z-m1-m3;
  vec3 A1=a.x>=m1 ? vec3(s.x,0.0,0.0) : a.y>=m1 ? vec3(0.0,s.y,0.0) : vec3(0.0,0.0,s.z);
  Rk r=rkMat(p,A1,V,L,layer,tile,depth); r.n=normalize(n+r.n-A1); float w=0.5*smoothstep(0.68,1.0,m2/m1)*smoothstep(0.0,0.12,(m2-m3)/m1);
  if(w>0.004){ vec3 b=a*(1.0-abs(A1)), A2=b.x>=max(b.y,b.z) ? vec3(s.x,0.0,0.0) : b.y>=b.z ? vec3(0.0,s.y,0.0) : vec3(0.0,0.0,s.z);
    Rk q=rkMat(p,A2,V,L,layer,tile,depth);
    r.alb=mix(r.alb,q.alb,w);
    r.n=normalize(mix(r.n,n+q.n-A2,w));
    r.h=mix(r.h,q.h,w);
    r.sh=mix(r.sh,q.sh,w);
    r.hot=mix(r.hot,q.hot,w);
    }
  return r; }
void main(){ `+de+`
  vec3 p=normalize(vP), n=normalize(vN), V=normalize(vV), L=normalize(vL); float c=uCool;
  vec3 ad=p+vec3(sin(uPh*0.9+p.y*2.1),sin(uPh*0.7+p.z*1.7),sin(uPh*1.1+p.x*1.9))*0.09, q=ad*3.4; // the liquid carries the plates
  vec3 jag=(vec3(fbm(q*1.3),fbm(q*1.3+4.1),fbm(q*1.3+8.7))-0.5)*0.4, e, x=q+jag;
  float T=fbm(ad*1.6+vec3(0.0,uPh*0.25,0.0)), set=smoothstep(0.0,1.0,c*1.4-(T-0.5)*0.7); // how far this spot has set: cold spots first
  float gap=mix(0.62,0.032,pow(set,0.55)); // plates grow from the middle of each cell until only cracks are left
  // parallax: walk the view ray down from the plate tops until it meets the plates or the floor
  float D=0.20*smoothstep(0.02,0.45,c), nv=max(dot(n,V),0.0), fade=smoothstep(0.04,0.22,nv), hs=1.0; vec2 v1=vor(x,e);
  if(D*fade>0.004){ vec3 dv=-(V-n*nv)/max(nv,0.3)*D*fade; float ds=1.0/${$?"6.0":"12.0"}, z=0.0, h=1.0-plateH(v1.x,gap), z0=0.0;
    for(int i=0;i<12;i++){ if(z>=h || z>=1.0) break; z0=z; z+=ds; v1=vor(x+dv*z,e); h=1.0-plateH(v1.x,gap); }
    if(z>0.0){
      float lo=z0, hi=z;
      for(int k=0;k<${$?2:3};k++){
        float m=(lo+hi)*0.5;
        v1=vor(x+dv*m,e);
        if(1.0-plateH(v1.x,gap)>m) lo=m;
        else hi=m;
      }
      z=hi;
      v1=vor(x+dv*z,e);
      x+=dv*z;
    }
    }
  float H=plateH(v1.x,gap); vec3 off=(x-q-jag)/3.4, ph=p+off; // where on the ball the ray really landed
  // and a short walk towards the sun: the plates throw shadows into the cracks
  float nl=dot(n,L);
  if(D>0.004 && nl>0.0 && H<0.9){
    vec3 dl=(L-n*nl)/max(nl,0.25)*D*(1.0-H), et;
    float s=0.0;
    for(int i=1;i<=2;i++){
      float k=float(i)*0.4;
      s=max(s,(plateH(vor(x+dl*k,et).x,gap)-mix(H,1.0,k))*(1.4-k));
    }
    hs=1.0-clamp(s*2.2,0.0,0.9);
  }
  hs*=sunShade();
  float hue=fbm((ad+off)*3.0+vec3(0.0,-uPh*0.5,uPh*0.2)), boil=smoothstep(0.28,0.70,hue);
  float liq=1.0-smoothstep(0.55,0.95,c), vein=1.0; // while it is liquid: a fine web of brighter streams folded through the boiling cells
  if(liq>0.01){
    float w1=fbm((ad+off)*7.0+hue*2.4+vec3(uPh*0.35,0.0,-uPh*0.3)), w2=fbm((ad+off)*15.0-hue*3.0+vec3(0.0,uPh*0.5,0.0));
    vein=mix(1.0,0.52+0.55*pow(1.0-abs(w1*2.0-1.0),3.0)+0.55*(w2-0.35),liq);
  }
  float crust=smoothstep(0.12,0.5,H), molten=1.0-crust;
  float skin=smoothstep(0.5,0.15,hue)*molten*smoothstep(0.05,0.5,c); // a dull skin on liquid that is cooling
  float tm=mix(0.98,0.42,smoothstep(0.0,0.7,c))*(0.5+0.62*boil-0.26*(1.0-smoothstep(0.0,0.16,v1.x))*(1.0-smoothstep(0.0,0.3,c)))*(1.0-skin*0.5)*(1.0-smoothstep(0.82,1.0,c)*0.75)*vein; // boiling cells with darker sinking edges
  vec3 em=bb(tm)*molten*0.17*mix(vec3(1.0),vec3(1.25,0.62,0.9),liq);
  em+=vec3(1.6,0.26,0.012)*(1.0-smoothstep(0.1,1.0,H))*crust*(1.0-c)*(1.0-c)*1.1; // the melt lights the walls of the cracks from below
  em+=bb(0.34*(1.0-set))*crust*0.2; // new crust is still red hot
  // plates: basalt slag at first; each turns to bare iron in its own time
  float metal=smoothstep(0.0,0.40,c-0.40-0.2*v1.y);
  vec3 tilt=normalize(vec3(h31(vec3(v1.y*91.7,1.0,2.0)),h31(vec3(v1.y*13.1,3.0,5.0)),h31(vec3(v1.y*47.3,7.0,1.0)))-0.5), et=e-n*dot(e,n);
  float slope=clamp((plateH(v1.x+0.02,gap)-plateH(v1.x-0.02,gap))/0.04*D,0.0,2.2);
  vec3 nn=normalize(n+(tilt-n*dot(tilt,n))*0.22*crust+et*slope); // the walls face the crack, and each slab is tilted its own way
  // both materials are lit and faded one into the other while a plate is turning; before and after that only one is worked out
  vec3 lit=vec3(0.0), wear=vec3((0.6+0.8*v1.y)*mix(0.45,1.0,H));
  if(metal<0.996){
    Rk rk=onBall(ph+tilt*0.7,n,V,L,5.0,2.1,0.075);
    rk.n=normalize(nn+(rk.n-n));
    rk.sh*=hs;
    rk.alb*=wear*0.9;
    lit+=rockLit(rk,V,L,5.0,0.0,0.07)*(1.0-metal);
  }
  if(metal>0.004){
    Rk rk=onBall(ph+tilt*0.7,n,V,L,2.0,2.1,0.075);
    rk.n=normalize(nn+(rk.n-n));
    rk.sh*=hs;
    rk.alb*=wear*0.42;
    lit+=rockLit(rk,V,L,2.0,0.0,0.07)*metal;
  }
  gl_FragColor=vec4(lit*crust+em,1.0+max(em.r,max(em.g,em.b))); }`});function nR(e){let t=CC.clone();t.uniforms.tRock=ma,t.uniforms.tNz=yn,t.uniforms.uSun.value=at,Object.assign(t.uniforms,ar);let a=null,o=0;function n(f){r(f),o=Math.random()*20,a=new tl.Mesh(new tl.SphereGeometry(1,128,80),t),a.frustumCulled=!1,a.layers.enable(Ai),a.scale.set(mp,mp,mp*.97),f.add(a),l(0,0)}function r(f){a&&(f.remove(a),a.geometry.dispose(),a=null)}let s=f=>{let h=Math.min(1,Math.max(0,(f-AC)/zC));return h*h*(3-2*h)};function l(f,h){if(!a)return;let p=s(f),v=(1-p)*(1-p),g=t.uniforms;o+=h*(.25+1.5*v)*(p<1?1:0)*v,g.uPh.value=o,g.uCool.value=p,g.uAmp.value=.1*Math.exp(-f/9)+.022*v;let y=mp*(1+.07*Math.exp(-f*.45)*Math.cos(f*2.4));a.scale.set(y,y,y*.97),a.rotation.z+=h*.04,a.position.copy(e).negate()}let u=null;return{CORE_R:mp,start:n,stop:r,coolAt:s,update:l,view:()=>(u||(u=t.clone(),u.uniforms.tRock=ma,u.uniforms.tNz=yn,Object.assign(u.uniforms,ar),u.uniforms.uSun.value=at,u.uniforms.uCool.value=0,u.uniforms.uAmp.value=0,u.side=tl.DoubleSide),u),tick:f=>{u&&(u.uniforms.uPh.value+=f*1.2)}}}var Vy=null,rR=e=>{Vy=e},FC=.085,Py=2.2,DC=.032,LC=[3,57,211].map(e=>Qg({form:"boulder",seed:e,facets:0,cut:0,sharp:1,lumps:1,rough:1,elong:0,flat:0}).radius),Oy=[[0,0,0],[7.3,1.9,4.4],[2.6,8.1,5.7]],$v={cut:0,rim:0,burn:0,r:0},Qv=[0,0,0];function sR(e,t,a){let o=Vy.shape;if(!o)return 0;let n=(Math.atan2(t,e)/(2*Math.PI)+.5)*o.w-.5,r=Math.min(o.h-1.001,Math.max(0,(.5-Math.asin(Math.max(-1,Math.min(1,a)))/Math.PI)*o.h-.5)),s=Math.floor(n),l=Math.floor(r),u=n-s,i=r-l,c=(s%o.w+o.w)%o.w+l*o.w,f=((s+1)%o.w+o.w)%o.w+l*o.w,h=o.g;return(h[c]*(1-u)+h[f]*u)*(1-i)+(h[c+o.w]*(1-u)+h[f+o.w]*u)*i}function _C(e,t){let[a,o,n]=e,r=Math.hypot(a,o)||1e-6,s=.012,l=-o/r,u=a/r,i=-n*u,c=n*l,f=a*u-o*l,h=(x,b)=>{let S=a+l*x+i*b,E=o+u*x+c*b,w=n+f*b,k=Math.hypot(S,E,w);return sR(S/k,E/k,w/k)},p=1/(2*s*t),v=(h(s,0)-h(-s,0))*p,g=(h(0,s)-h(0,-s))*p,y=[a-l*v-i*g,o-u*v-c*g,n-f*g],m=Math.hypot(y[0],y[1],y[2]);return[y[0]/m,y[1]/m,y[2]/m]}function PC(e,t,a){let o=Math.hypot(e,t,a)||1e-6,n=e/o,r=t/o,s=a/o;o>.99&&(o=1);let l=n*o,u=r*o,i=s*o;Gm(n,r,s,o,Qv),n=Qv[0],r=Qv[1],s=Qv[2],Vy.sample(n,r,s,$v);let c=1+sR(n,r,s),f=$v.cut/6371,h=Math.max(.03,1+($v.rim/6371-f)/c),p=o>=h,v=o===1?h:Math.min(o,h),g=n*v,y=r*v,m=s*v,x=1-o,b=Math.min(1,Math.max(0,x/.07));b=b*b*(3-2*b);let S=Math.min(1,f/.06);b=Math.max(b*(1-S),p?S*.35:b);let E={x:l,y:u,z:i,g:[n,r,s],rim:!1,l:o,cut:f,burn:$v.burn,top:p,tall:c,q:[g,y,m],v:[g,y,m]};if(b>0)for(let w=0;w<3;w++)E.v[w]+=FC*b*(LC[w](g*Py+Oy[w][0],y*Py+Oy[w][1],m*Py+Oy[w][2])-1);if(c!==1)for(let w=0;w<3;w++)E.v[w]*=c;return E}function iR(e,t,a){let o=e.soup,n=new Map,r=M=>Math.round(M*8192),s=(M,T,A)=>{let C=r(M)+","+r(T)+","+r(A),N=n.get(C);return N||(N=PC(M,T,A),N.id=n.size,n.set(C,N)),N},l=new Map,u=(M,T)=>{let A=M.id<T.id?M.id*1048576+T.id:T.id*1048576+M.id,C=l.get(A);if(C!==void 0)return C;let N=Math.hypot(M.x-T.x,M.y-T.y,M.z-T.z);if(C=null,M.rim&&T.rim){if(N>DC){let G=M.x+T.x,B=M.y+T.y,Y=M.z+T.z,ie=Math.hypot(G,B,Y);C=s(G/ie,B/ie,Y/ie),C.rim=!0}}else if(N>a){let G=s((M.x+T.x)/2,(M.y+T.y)/2,(M.z+T.z)/2);if(N>t)C=G;else if(M.l>.9||T.l>.9){let B=Math.max(M.cut,T.cut,G.cut),Y=Math.min(M.cut,T.cut,G.cut);(B-Y>.02||Math.abs(G.tall*2-M.tall-T.tall)>.1)&&(C=G)}}return C&&(C===M||C===T)&&(C=null),l.set(A,C),C};for(let M=0;M<e.nTri;M++){let T=M*3*v0;if(o[T+8]>=.5&&o[T+v0+8]>=.5&&o[T+2*v0+8]>=.5)for(let A=0;A<3;A++){let C=T+A*v0,N=s(o[C+9],o[C+10],o[C+11]);N.l===1&&(N.rim=!0)}}let i=[],c=(M,T)=>(M.x-T.x)**2+(M.y-T.y)**2+(M.z-T.z)**2,f=(M,T,A,C,N)=>{let G=N>14?null:u(M,T),B=N>14?null:u(T,A),Y=N>14?null:u(A,M),ie=G?c(M,T):-1,ne=B?c(T,A):-1,_=Y?c(A,M):-1,P=Math.max(ie,ne,_);if(P<0){i.push(M,T,A,C);return}P===ie?(f(M,G,A,C,N+1),f(G,T,A,C,N+1)):P===ne?(f(M,T,B,C,N+1),f(M,B,A,C,N+1)):(f(M,T,Y,C,N+1),f(Y,T,A,C,N+1))};for(let M=0;M<e.nTri;M++){let T=M*3*v0,A=N=>{let G=T+N*v0;return s(o[G+9],o[G+10],o[G+11])},C=!(o[T+8]>=.5&&o[T+v0+8]>=.5&&o[T+2*v0+8]>=.5);f(A(0),A(1),A(2),C,0)}let h=i.length/4*3,p=new Float32Array(h*3),v=new Float32Array(h*3),g=new Float32Array(h*3),y=new Float32Array(h),m=new Float32Array(h),x=new Float32Array(h),b=0,S=0;for(let M=0;M<i.length;M+=4){let T=[i[M],i[M+1],i[M+2]],A=i[M+3],[C,N,G]=[T[0].v,T[1].v,T[2].v],B=N[0]-C[0],Y=N[1]-C[1],ie=N[2]-C[2],ne=G[0]-C[0],_=G[1]-C[1],P=G[2]-C[2],te=Y*P-ie*_,X=ie*ne-B*P,J=B*_-Y*ne,ae=Math.hypot(te,X,J);if(!(ae<1e-8)){S+=(C[0]*te+C[1]*X+C[2]*J)/6,te/=ae,X/=ae,J/=ae;for(let re of T)p.set(re.v,b*3),g.set(re.q,b*3),A&&re.cut<8e-4?v.set(re.tall===1?re.g:re.n=re.n||_C(re.g,re.tall),b*3):v.set([te,X,J],b*3),y[b]=A?1+re.cut:0,m[b]=re.burn,x[b]=re.tall,b++}}if(b<12||Math.abs(S)<2e-5)return null;p=p.slice(0,b*3),v=v.slice(0,b*3),g=g.slice(0,b*3),y=y.slice(0,b),m=m.slice(0,b),x=x.slice(0,b);let E={x:0,y:0,z:0},w={x:0,y:0,z:0};for(let M=0;M<b;M++)E.x+=p[M*3]/b,E.y+=p[M*3+1]/b,E.z+=p[M*3+2]/b,w.x+=g[M*3]/b,w.y+=g[M*3+1]/b,w.z+=g[M*3+2]/b;let k=new Float32Array(b*2),O=Math.atan2(g[1],g[0])/(2*Math.PI)+.5;for(let M=0;M<b;M++){let T=g[M*3],A=g[M*3+1],C=g[M*3+2],N=Math.atan2(A,T)/(2*Math.PI)+.5;N-O>.5?N-=1:O-N>.5&&(N+=1),k[M*2]=N,k[M*2+1]=Math.asin(Math.max(-1,Math.min(1,C/(Math.hypot(T,A,C)||1))))/Math.PI+.5}let V=0;for(let M=0;M<b;M++){let T=(p[M*3]-E.x)*6371,A=(p[M*3+1]-E.y)*6371,C=(p[M*3+2]-E.z)*6371;p[M*3]=T,p[M*3+1]=A,p[M*3+2]=C,V=Math.max(V,T*T+A*A+C*C)}return{nv:b,pos:p,nrm:v,q:g,skin:y,burn:m,tall:x,uv:k,c:E,rest:w,rad:Math.sqrt(V)}}function OC(e){let t={soup:e.soup,nTri:e.nTri},a=vv(t,[0,0,0],e.hit,e.n1,e.seed,.55),o=[],n=Xg(t,a).map((r,s)=>{let l=[0,0,0],u=r.nTri*3;for(let h=0;h<u;h++)for(let p=0;p<3;p++)l[p]+=r.soup[h*v0+p]/u;let i=0,c=1e9;a.forEach((h,p)=>{let v=Math.hypot(h[0]-l[0],h[1]-l[1],h[2]-l[2]);v<c&&(c=v,i=p)});let f=r.nTri>30?vv(r,l,[l[0]*.5,l[1]*.5,l[2]*.5],e.per,e.seed+17*(s+1),.5):[];return f.forEach(h=>{o.length<e.n2&&o.push([h[0],h[1],h[2],i])}),{soup:r.soup,nTri:r.nTri,kidSites:f}});return{sites:a,kids:o,parts:n}}function VC(e){let t={soup:e.soup,nTri:e.nTri},a=e.kidSites&&e.kidSites.length>1?e.kidSites:vv(t,e.c,e.c.map(n=>n*.5),4,7+e.nTri,.5),o=Xg(t,a);return o.length<2?[]:o.map(n=>({soup:n.soup,nTri:n.nTri,jag:iR(n,e.edge,e.fine)})).filter(n=>n.jag)}var NC=e=>e.parts.map(t=>iR(t,e.edge,e.fine)),lR={plan:OC,split:VC,build:NC};var Pn=null,dp=!1,qC=0,zu=new Map,Ny={where:"page"},IC=()=>{Pn&&(Pn.terminate(),Pn=null),dp=!1,Ny.where="page";for(let e of zu.values())e.by.local.push(e);zu.clear()};try{Pn=new Worker(new URL("./cut.worker.js",import.meta.url),{type:"module"}),Pn.onerror=IC,Pn.onmessage=e=>{if(e.data.ready){dp=!0,Ny.where="worker";return}let t=zu.get(e.data.id);t&&(zu.delete(e.data.id),e.data.err?t.by.local.push(t):t.epoch===t.by.epoch&&t.cb(e.data.res))}}catch{Pn=null}var uR=e=>({get where(){return Ny.where},epoch:0,sent:!1,local:[],run(t,a,o){let n={op:t,arg:a,cb:o,epoch:this.epoch,by:this};if(Pn&&dp){let r=++qC;zu.set(r,n),Pn.postMessage({id:r,op:t,arg:a,world:e.name})}else this.local.push(n)},sync(){let{Deform:t,Fire:a}=e;Pn&&dp&&Pn.postMessage({op:"state",world:e.name,arg:{shape:this.sent?null:t.shape||null,list:t.list.map(o=>({...o})),melted:t.melted,melt:t.melted?a.shown.slice():null}}),Pn&&dp&&(this.sent=!0)},cancel(){this.epoch++;for(let[t,a]of zu)a.by===this&&zu.delete(t);this.local.length=0},tick(){let t=this.local.shift();t&&t.epoch===this.epoch&&(rR(e.Deform),t.cb(lR[t.op](t.arg)))}});import*as Yr from"three";function cR(e){let t=e.sun,{eye:a,state:o,Deform:n,Fire:r}=e,s=$?240:460,l=ve+`attribute vec4 aA; attribute vec3 aB; uniform float uPx; varying vec4 vA; varying vec3 vB; varying float vF;
void main(){
  vA=aA;
  vB=aB;
  vec4 mv=modelViewMatrix*vec4(position,1.0);
  gl_Position=projectionMatrix*mv;
  float px=aA.x*uPx/max(-mv.z,1.0);
  vF=1.0-smoothstep(180.0,420.0,px);
  gl_PointSize=aA.y>0.0 ? min(px,300.0) : 0.0;`+le+"}",u=xe+`uniform vec3 uSunV; varying vec4 vA; varying vec3 vB; varying float vF;
float h(vec2 p){
  return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);
}
float vn(vec2 p){
  vec2 i=floor(p), f=fract(p);
  f=f*f*(3.0-2.0*f);
  return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);
}
void main(){ `+de+`
 vec2 c=gl_PointCoord*2.0-1.0;
 c.y=-c.y;
 float s=sin(vB.z), k=cos(vB.z);
 vec2 r=mat2(k,s,-s,k)*c;
 float n=vn(r*2.2+vA.z*40.0)*0.55+vn(r*5.0+vA.z*90.0)*0.3+vn(r*11.0+vA.z*17.0)*0.15, d=length(c)+(n-0.5)*0.9;
  float a=smoothstep(1.0,0.2,d)*smoothstep(1.0,0.78,length(c))*vA.y*vF;
  if(a<0.004) discard; /* the noise could carry a puff out to the edge of its square, and steam over the sea came out as a patchwork of squares */
  vec3 nn=normalize(vec3(c+(vec2(vn(r*3.0+9.0),vn(r*3.0+31.0))-0.5)*0.9,sqrt(max(1.0-dot(c,c),0.05))));
  float l=clamp(dot(nn,uSunV)*0.5+0.5,0.0,1.0)*vA.w;      // billows lit from the sun's side
  vec3 alb=mix(vec3(0.060,0.050,0.045)*(0.6+0.9*n),vec3(0.62,0.66,0.70),vB.x), col=alb*(l*1.9+0.10)+vec3(1.3,0.32,0.05)*vB.y*smoothstep(0.75,0.1,d)*(0.35+0.9*n);
  gl_FragColor=vec4(col,a); }`,i=new Float32Array(s*3),c=new Float32Array(s*3),f=new Float32Array(s*3),h=new Float32Array(s*4),p=new Float32Array(s*3),v=new Float32Array(s).fill(9),g=new Float32Array(s).fill(1),y=new Float32Array(s),m=new Float32Array(s),x=new Yr.BufferGeometry;for(let[N,G,B]of[["position",f,3],["aA",h,4],["aB",p,3]])x.setAttribute(N,new Yr.BufferAttribute(G,B).setUsage(Yr.DynamicDrawUsage));let b=new Yr.ShaderMaterial({uniforms:{uSunV:{value:new d},uPx:{value:900}},vertexShader:l,fragmentShader:u,transparent:!0,depthWrite:!1}),S=new Yr.Points(x,b);S.frustumCulled=!1,S.renderOrder=6,S.visible=!1;let E=0,w=0,k=new d,O=new d;function V(N,G,B,Y,ie,ne=.42){if(Y>.3){let ae=Math.asin(N.z),re=Math.atan2(N.y,N.x),oe=r.f[Math.min(127,(ae/Math.PI+.5)*128|0)*256+Math.min(255,(re/Math.PI*.5+.5)*256|0)];ne*=Math.min(1,150/B)*(1-.75*Math.min(1,oe*1.5)),ie=Math.max(ie,Math.min(1,oe)*.6),Y*=1-.5*Math.min(1,oe)}let _=E;E=(_+1)%s;let P=_*3;G+=Math.min(0,e.ground.groundAt(N))*.7,i[P]=N.x*(6371+G),i[P+1]=N.y*(6371+G),i[P+2]=N.z*(6371+G);let te=B*D(.1,.22)+3,X=Math.hypot(N.x,N.y)||1,J=B*D(.05,.12)+2;c[P]=N.x*te-N.y/X*J+D(-1,1)*B*.03,c[P+1]=N.y*te+N.x/X*J+D(-1,1)*B*.03,c[P+2]=N.z*te+D(-1,1)*B*.03,v[_]=0,g[_]=D(8,15),y[_]=B,m[_]=ne,h[_*4+2]=Math.random(),p[P]=Y,p[P+1]=ie,p[P+2]=Math.random()*6}let M=0,T=0;function A(){v.fill(9)}function C(N,G,B,Y){if(b.uniforms.uSunV.value.copy(at).transformDirection(G.matrixWorldInverse),b.uniforms.uPx.value=B*.5*G.projectionMatrix.elements[5]*e.s,o.phase==="alive"){M+=N*($?16:28);let ne=n.list.filter(_=>!_.soft&&!_.clear&&_.r>8&&_.lim!==0&&n.heat(_,o.t)>.2);for(;M>=1;)if(M-=1,ne.length&&Math.random()<.6){let _=ne[Math.random()*ne.length|0],P=n.heat(_,o.t);O.set(D(-1,1),D(-1,1),D(-1,1)).multiplyScalar(_.a*.7),k.set(_.x,_.y,_.z).add(O).normalize(),V(k,2+_.r*.05,Math.min(420,12+_.r*D(.35,.7)),_.sea?.85:0,(_.sea?.25:.7)*P,(_.r>200?.22:.5)*Math.min(1,P*1.6))}else if(r.burning>0)for(let _=0;_<24;_++){let P=Math.random()*256|0,te=Math.random()*128|0;if(r.f[te*256+P]<.35)continue;let X=((te+Math.random())/128-.5)*Math.PI,J=((P+Math.random())/256-.5)*2*Math.PI;k.set(Math.cos(X)*Math.cos(J),Math.cos(X)*Math.sin(J),Math.sin(X)),V(k,4,D(90,260),0,.35,.34);break}if(T+=N*($?9:16),T>=1){let _=n.list.filter(P=>P.sea&&!P.soft&&!P.through&&P.r>40&&(P.floor||P.depth)>260).concat(n.drains());for(;T>=1;){if(T-=1,!_.length){T=0;break}let P=_[Math.random()*_.length|0];for(let te=0;te<6;te++)if(k.set(P.x,P.y,P.z),O.randomDirection().cross(k).normalize(),k.applyAxisAngle(O,P.a*D(.85,1.5)),e.ground.isSea(k)){V(k,6,Math.min(520,60+P.r*.4),1,.05,.4);break}}}if(Y)for(let _ of Y)O.set(D(-1,1),D(-1,1),D(-1,1)).multiplyScalar(_.a*.8),k.set(_.x,_.y,_.z).add(O).normalize(),V(k,3,Math.min(380,14+_.r*.5),1,0,.5)}w=0;let ie=o.phase==="gone"?5:o.phase==="cracking"?3:1;for(let ne=0;ne<s;ne++){let _=ne*3,P=ne*4;if(v[ne]>=1){h[P+1]=0;continue}w++,v[ne]+=N/g[ne]*ie;let te=Math.min(1,v[ne]),X=Math.exp(-te*1.6);for(let ae=0;ae<3;ae++)i[_+ae]+=c[_+ae]*X*N,f[_+ae]=i[_+ae]-(ae===0?a.x:ae===1?a.y:a.z);let J=Math.hypot(i[_],i[_+1],i[_+2]);h[P]=y[ne]*(.8+2.4*Math.sqrt(te)),h[P+1]=m[ne]*Math.min(1,te*8)*(1-te)*(1-te*.4),h[P+3]=Math.min(1,Math.max(0,(i[_]*t.x+i[_+1]*t.y+i[_+2]*t.z)/J*4+.5)),p[_+1]*=Math.exp(-N*.5),p[_+2]+=N*.05}if(S.visible=w>0,w)for(let ne in x.attributes)x.attributes[ne].needsUpdate=!0}return{mesh:S,puff:V,clear:A,update:C}}import*as t0 from"three";var qy={transparent:!0,depthWrite:!1,side:t0.DoubleSide,blending:t0.CustomBlending,blendEquation:t0.AddEquation,blendSrc:t0.OneFactor,blendDst:t0.OneFactor,blendSrcAlpha:t0.ZeroFactor,blendDstAlpha:t0.OneFactor},Iy="uniform highp sampler2D tSceneD; uniform vec3 uSceneP;",Gy=" if(uSceneP.z>0.5 && gl_FragDepth>texture2D(tSceneD,gl_FragCoord.xy*uSceneP.xy).r) discard; ";function fR(e,t){let a=!e.air&&!e.gas,o=$?120:220,n=$?15e3:26e3,r={uE:{value:e.eye},uT:{value:0},uK:{value:0},uS:{value:e.sun},tN:{value:zt()},...rt.U},s=null,l=null,u=null,i=null,c=-1,f=0,h=null,p=[0,0,0],v=new d,g=new d,y=new d,m=new d,x=(w,k)=>{k.randomDirection();let O=G=>(Oh(k.x,k.y,k.z,1,p),Math.hypot(p[0]-G[0],p[1]-G[1],p[2]-G[2])),V=0,M=0,T=9,A=9;w.forEach((G,B)=>{let Y=O(G);Y<T?(A=T,M=V,T=Y,V=B):Y<A&&(A=Y,M=B)});let C=w[V],N=w[M];m.set(N[0]-C[0],N[1]-C[1],N[2]-C[2]).normalize();for(let G=0;G<14;G++){let B=O(N)-O(C);if(Math.abs(B)<.002)break;k.addScaledVector(m,B*.5).normalize()}return k};function b(w){if(h=w,a){let k=u.geometry.attributes.position,O=Array.from({length:220},()=>x(w,new d));for(let V=0;V<n;V++){if(V%5===0)y.randomDirection();else if(y.copy(O[Math.random()*O.length|0]),y.addScaledVector(m.randomDirection(),.1*Math.random()).normalize(),V%5<4){Oh(y.x,y.y,y.z,1,p);let M=0,T=0,A=9,C=9;w.forEach((N,G)=>{let B=Math.hypot(p[0]-N[0],p[1]-N[1],p[2]-N[2]);B<A?(C=A,T=M,A=B,M=G):B<C&&(C=B,T=G)}),m.set(w[T][0]-w[M][0],w[T][1]-w[M][1],w[T][2]-w[M][2]).normalize(),y.addScaledVector(m,(C-A)*.5).normalize()}e.solid&&y.multiplyScalar(1+e.ground.groundAt(y)/6371),k.setXYZ(V,y.x,y.y,y.z)}k.needsUpdate=!0}else{let k=s.geometry.attributes.aP;for(let O=0;O<o;O++)x(w,y),k.setXYZW(O,y.x,y.y,y.z,Math.random());k.needsUpdate=!0}}function S(){if(!a){let w=new t0.InstancedBufferGeometry;w.setAttribute("position",new t0.BufferAttribute(new Float32Array([-1,0,0,1,0,0,-1,.33,0,1,.33,0,-1,.66,0,1,.66,0,-1,1,0,1,1,0]),3)),w.setIndex([0,1,3,0,3,2,2,3,5,2,5,4,4,5,7,4,7,6]),w.setAttribute("aP",new t0.InstancedBufferAttribute(new Float32Array(o*4),4)),w.instanceCount=o,s=new t0.Mesh(w,new t0.ShaderMaterial({...qy,uniforms:{...r,uLen:{value:1}},vertexShader:ve+`
attribute vec4 aP;
uniform vec3 uE;
uniform float uT, uK, uLen;
varying vec2 vC;
varying float vH, vA;
void main(){
  float h=aP.w, y=position.y, on=smoothstep(h*0.85,h*0.85+0.22,uK);
  vec3 P=aP.xyz*(${6371}.0*(0.992+y*(0.16+0.62*h*h)*uLen*on));
  vec3 v=P-uE;
  vec3 s=cross(aP.xyz,v);
  float sl=length(s);
  s/=max(sl,1e-3);
  vA=on*smoothstep(0.02,0.30,sl/max(length(v),1.0)); /* looked straight down upon it is only a glow in the crack */
  v+=s*position.x*${6371}.0*(0.010+0.062*y)*(0.45+h);
  vC=vec2(position.x,y);
  vH=h;
  gl_Position=vA>0.003 ? projectionMatrix*modelViewMatrix*vec4(v,1.0) : vec4(2.0,2.0,2.0,1.0);`+le+"}",fragmentShader:xe+Iy+"uniform sampler2D tN; uniform float uT, uK; varying vec2 vC; varying float vH, vA; void main(){ "+de+Gy+`
 float x=vC.x, y=vC.y;
 float n=texture2D(tN,vec2(x*0.10+vH*7.3,y*0.22-uT*0.16)).r, m=texture2D(tN,vec2(x*0.31+vH*3.1,y*0.08-uT*0.05)).g;
 float f=exp(-x*x*(3.0+9.0*m))*(1.0-x*x)*pow(1.0-y,1.7)*smoothstep(0.0,0.05,y)*(0.35+1.3*n);
 vec3 c=mix(vec3(1.0,0.34,0.06),vec3(1.0,0.78,0.42),pow(1.0-y,3.0)*f);
 gl_FragColor=vec4(c*f*vA*(0.75+0.25*sin(uT*(7.0+9.0*vH)+vH*40.0))*0.62*min(uK*1.4,1.3),1.0);
 }`})),s.renderOrder=7}if(e.air){let O=new t0.PlaneGeometry(1,1,48,34),V=e.air,M=new d(...V.R||[1,1,1]);{let T=Math.max(M.x,M.y,M.z);M.divideScalar(T),e.first||M.lerp(new d(...V.Mc||[1,1,1]),.6)}l=new t0.Mesh(O,new t0.ShaderMaterial({...qy,uniforms:{...r,uC:{value:M},uGrow:{value:0}},vertexShader:ve+`
uniform vec3 uE, uS;
uniform float uT, uGrow;
varying vec2 vC;
varying vec3 vN, vV;
void main(){
  float an=(position.x+0.5)*6.2831853, s=position.y+0.5;
  vec3 e=normalize(abs(uS.z)<0.9 ? cross(uS,vec3(0.0,0.0,1.0)) : cross(uS,vec3(1.0,0.0,0.0))), e2=cross(uS,e), r=e*cos(an)+e2*sin(an);
  vec3 P, N;
  float k=${(6371*1.02).toFixed(1)}*(1.0+uGrow);
          if(s<0.34){
            float f=mix(0.35,1.57,s/0.34);
            N=uS*cos(f)+r*sin(f);
            P=N*k;
          } else {
            float u=(s-0.34)/0.66, w=u*u*(0.5+0.5*u);
            P=-uS*k*5.2*w*(1.0+uGrow)+r*k*(1.0+0.16*u-0.42*u*u+0.10*u*sin(an*3.0+uT*0.7-u*9.0)+0.07*u*sin(an*5.0-uT*0.9-u*15.0));
            N=r;
          }
          vN=N;
          vV=P-uE;
          vC=vec2(position.x+0.5,s);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(vV,1.0);`+le+"}",fragmentShader:xe+Iy+"uniform sampler2D tN; uniform vec3 uC; uniform float uT, uK; varying vec2 vC; varying vec3 vN, vV; void main(){ "+de+Gy+`
 float s=vC.y, u=max(0.0,(s-0.34)/0.66), g=1.0-abs(dot(normalize(vN),normalize(vV)));
 float n=texture2D(tN,vec2(vC.x*2.0+0.04*sin(s*9.0),s*0.55-uT*0.055)).r, m=texture2D(tN,vec2(vC.x*5.0,s*0.8-uT*0.10+n*0.15)).g;
 float f=(0.10+0.90*pow(g,2.2))*smoothstep(0.30,0.78,n*0.62+m*0.38)*smoothstep(0.0,0.22,s)*pow(1.0-u,1.6);
 vec3 c=mix(uC,vec3(1.0,0.45,0.16),0.45*(1.0-smoothstep(0.1,0.5,s))*m);
 gl_FragColor=vec4(c*f*uK*${e.first?"0.85":"0.55"},1.0);
 }`})),l.renderOrder=6}if(a){let w=new t0.BufferGeometry,k=new Float32Array(n*4);for(let O=0;O<k.length;O++)k[O]=Math.random();w.setAttribute("position",new t0.BufferAttribute(new Float32Array(n*3),3)),w.setAttribute("aS",new t0.BufferAttribute(k,4)),u=new t0.Points(w,new t0.ShaderMaterial({transparent:!0,depthWrite:!1,uniforms:{...r,uB:{value:-1},uPx:{value:1}},vertexShader:ve+`
attribute vec4 aS;
uniform vec3 uE, uS;
uniform float uT, uK, uB, uPx;
varying vec4 vC;
void main(){
  vec3 n=position, t=normalize(cross(n,vec3(aS.z-0.5,aS.w-0.5,0.37))), P;
  float al, h=aS.x*aS.x;
          if(uB<0.0){
            float T=2.6+7.5*h, u=fract(uT/T+aS.y), H=${6371}.0*(0.020+0.24*h)*(0.35+0.65*uK);
            P=n*(${6371}.0*1.001+4.0*H*u*(1.0-u))+t*H*1.1*u;
            al=step(aS.w*0.98,uK*uK*0.98)*smoothstep(0.0,0.05,u)*smoothstep(1.0,0.85,u)*0.75;
          }
          else {
            float v=0.045+0.34*h;
            P=n*${6371}.0*(1.0+v*uB)+t*${6371}.0*0.016*uB*(aS.z-0.5);
            al=0.85*exp(-uB/16.0)*smoothstep(0.0,0.4,uB+0.2);
          }
          float d=dot(P,uS);
          float dark=d<0.0 && uB<3.0 ? smoothstep(${(6371*.96).toFixed(1)},${(6371*1.04).toFixed(1)},length(P-uS*d)) : 1.0;
          vec4 mv=modelViewMatrix*vec4(P-uE,1.0);
          vC=vec4(vec3(0.95,0.91,0.86)*(0.03+1.25*dark)*(0.55+0.6*aS.z),al);
          gl_Position=al>0.004 ? projectionMatrix*mv : vec4(2.0,2.0,2.0,1.0);
          gl_PointSize=clamp(uPx*${(6371*.0062).toFixed(1)}*(0.4+aS.w)*length(modelViewMatrix[0].xyz)/max(-mv.z,1e-3),1.35,8.0);`+le+"}",fragmentShader:xe+"varying vec4 vC; void main(){ "+de+" vec2 q=gl_PointCoord*2.0-1.0; float r=dot(q,q); if(r>1.0) discard; gl_FragColor=vec4(vC.rgb,vC.a*(1.0-r)*0.85); }"})),u.renderOrder=6}{let w=new t0.BufferGeometry;w.setAttribute("position",new t0.BufferAttribute(new Float32Array(84),3).setUsage(t0.DynamicDrawUsage)),w.setAttribute("uv",new t0.BufferAttribute(Float32Array.from({length:56},(O,V)=>V%2?Math.floor(V/4)/13:V%4/2),2));let k=[];for(let O=0;O<13;O++)k.push(O*2,O*2+1,O*2+3,O*2,O*2+3,O*2+2);w.setIndex(k),i=new t0.Mesh(w,new t0.ShaderMaterial({...qy,uniforms:{...r,uF:{value:0}},vertexShader:ve+"varying vec2 vC; void main(){ vC=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); "+le+"}",fragmentShader:xe+Iy+"uniform float uF; varying vec2 vC; void main(){ "+de+Gy+`
 float x=vC.x*2.0-1.0;
 float f=exp(-x*x*90.0)*3.2+exp(-x*x*7.0)*0.30*(1.0-x*x);
 gl_FragColor=vec4(vec3(0.66,0.78,1.0)*f*uF*smoothstep(0.0,0.06,vC.y)*smoothstep(1.0,0.94,vC.y),1.0);
 }`})),i.renderOrder=8}for(let w of[s,l,u,i])w&&(w.frustumCulled=!1,w.visible=!1,w.userData.kept=!0,w!==u&&w.layers.set(rt.LAYER),t.add(w))}let E={cold:a,flash:Je(),get parts(){return i||S(),[s,l,u,i].filter(Boolean)},spark:0,next:1.5,path:null,before(w,k,O,V,M,T){i||S(),M&&h!==M&&b(M),r.uT.value=w%900;let A=h?1:0;if(s&&(s.visible=O>.05&&!!A,s.material.uniforms.uK.value=O*(1-.85*V),s.material.uniforms.uLen.value=.35+.65*O+.35*q(.95,1,O)),l){let C=e.eye.length()/6371;f=q(.12,1,O)*q(1.04,1.3,C),l.visible=f>.01,l.material.uniforms.uK.value=f,l.material.uniforms.uGrow.value=0}u&&(u.visible=!!A,u.material.uniforms.uB.value=-1,u.material.uniforms.uK.value=Math.max(k*.45,.45+.55*O*(O>0?1:0))*(k>0?1:0)*Math.min(1,k*2.5),u.material.uniforms.uPx.value=T)},after(w,k,O,V,M){if(i||S(),r.uT.value=w%900,s&&(s.visible=!1),l){let A=Math.exp(-O/5.5)*q(1.04,1.4,e.eye.length()/6371);l.visible=A>.02,l.material.uniforms.uK.value=A,l.material.uniforms.uGrow.value=.16*O}if(u&&(u.visible=!!h&&O<60,u.material.uniforms.uB.value=O,u.material.uniforms.uPx.value=M),E.spark=Math.max(0,E.spark-k*4.2),E.next-=k,E.next<0&&O>1.5&&O<48&&V&&V.length>3){E.next=D(.25,1.1)*(1+O/22);let A=null,C=1e9,N=V[Math.random()*V.length|0];for(let G of V){if(G===N||N.doom||G.doom)continue;let B=G.off.distanceTo(N.off)-(N.rad+G.rad)*.5;B<C&&(C=B,A=G)}if(A&&C<6371*.9){v.copy(N.off).lerp(A.off,N.rad*.55/N.off.distanceTo(A.off)),g.copy(A.off).lerp(N.off,A.rad*.55/N.off.distanceTo(A.off));let G=v.distanceTo(g);E.path=Array.from({length:14},(B,Y)=>{let ie=Y/13;return new d().lerpVectors(v,g,ie).addScaledVector(m.randomDirection(),G*.11*Math.sin(Math.PI*ie)*(.4+Math.random()))}),E.spark=1,E.flash.set((v.x+g.x)/2/6371,(v.y+g.y)/2/6371,(v.z+g.z)/2/6371,0)}}let T=E.spark*(.6+.4*Math.random());if(E.flash.w=T,i.visible=T>.02&&!!E.path,i.visible){i.material.uniforms.uF.value=T;let A=i.geometry.attributes.position;E.path.forEach((C,N)=>{v.copy(C).sub(e.eye),g.copy(E.path[Math.min(13,N+1)]).sub(E.path[Math.max(0,N-1)]),y.crossVectors(g,v).normalize().multiplyScalar(6371*.011+v.length()*.0035),A.setXYZ(N*2,v.x-y.x,v.y-y.y,v.z-y.z),A.setXYZ(N*2+1,v.x+y.x,v.y+y.y,v.z+y.z)}),A.needsUpdate=!0,i.geometry.attributes.uv.needsUpdate=!1}},clear(){h=null,E.path=null,E.spark=0;for(let w of[s,l,u,i])w&&(w.visible=!1)}};return E}import*as qt from"three";var Uy={transparent:!0,depthWrite:!1,side:qt.DoubleSide,blending:qt.CustomBlending,blendEquation:qt.AddEquation,blendSrc:qt.OneFactor,blendDst:qt.OneFactor,blendSrcAlpha:qt.ZeroFactor,blendDstAlpha:qt.OneFactor},hR="uniform highp sampler2D tSceneD; uniform vec3 uSceneP;",pR=" if(uSceneP.z>0.5 && gl_FragDepth>texture2D(tSceneD,gl_FragCoord.xy*uSceneP.xy).r) discard; ",Vn={k:0,t:-1,next:70,way:new d(1,0,0),D:1,tip:null,erupt:null},GC={earth:[.19,.36,300,1,[.45,.3,1],[.1,1,.42],[1,.12,.34]],jupiter:[.17,.27,190,1,[.45,.35,1],[.4,.45,1],[.95,.3,.75]],saturn:[.02,.26,190,.8,[.9,.3,.5],[.85,.25,.65],[.45,.35,1]],uranus:[1.02,.42,190,.6,[.3,.8,1],[.25,.95,.85],[.35,.45,1]],neptune:[.82,.42,190,.6,[.3,.5,1],[.25,.7,1],[.6,.35,1]]},mR=[[1,24],[-3,16],[6,9],[-8,29],[4,-73],[-5,-62],[-12,-55],[9,-74],[-28,-57],[30,-95],[36,-88],[26,-81],[15,-91],[22,88],[27,78],[12,103],[2,102],[-3,113],[-6,143],[-15,131],[31,112],[46,12],[44,40],[-26,28],[-33,148],[18,-76],[8,-45],[5,80],[-10,70],[34,74]].map(([e,t])=>T0(e,t));function vR(e,t){let a=GC[e.name],o={earth:1,mars:2,venus:3}[e.name]||0,n=e.first;if(!a&&!o)return{parts:[],update(){},clear(){}};let r={uE:{value:e.eye},uS:{value:e.sun},uT:{value:0},uK:{value:0},uStorm:{value:0},tN:{value:zt()},...rt.U},s=[],l=null,u=null,i=null;if(a){let v=$?560:900,g=new qt.PlaneGeometry(1,1,v,6),y=new qt.InstancedBufferGeometry;y.index=g.index,y.setAttribute("position",g.attributes.position),y.setAttribute("aI",new qt.InstancedBufferAttribute(new Float32Array([0,1,1,1,2,1,0,-1,1,-1,2,-1]),2)),y.instanceCount=6,l=new qt.Mesh(y,new qt.ShaderMaterial({...Uy,uniforms:{...r,uK:{value:0},uC0:{value:a[1]},uH:{value:a[2]},uL:{value:new d(...a[4])},uM:{value:new d(...a[5])},uU:{value:new d(...a[6])},uLean:{value:new qt.Matrix3().setFromMatrix4(new qt.Matrix4().makeRotationAxis(new d(Math.cos(1),Math.sin(1),0),a[0]))}},vertexShader:ve+`
attribute vec2 aI;
uniform vec3 uE, uS;
uniform mat3 uLean;
uniform float uT, uC0, uH, uStorm;
varying vec2 vC;
varying vec3 vN, vV;
varying float vD, vI;
void main(){
  float u=(position.x+0.5), a=u*6.2831853, v=position.y+0.5, i=aI.x, t=uT+aI.y*31.0;
  float c=uC0+0.17*uStorm+i*(0.030+0.012*sin(a*2.0+i))+0.030*sin(a*4.0+t*0.045+i*2.1)+0.016*sin(a*11.0-t*0.09+i*4.0)+0.0050*sin(a*37.0+t*0.33+i)+0.0016*sin(a*71.0-t*0.61);
  float h=${6371}.0+82.0+uH*v*(0.75+0.35*sin(a*7.0+i*3.0+t*0.1)+0.45*uStorm);
  float sc=sin(c), cc=cos(c)*aI.y;
  vec3 d=uLean*vec3(cos(a)*sc,sin(a)*sc,cc);
  vec3 P=d*h;
  vN=normalize(uLean*vec3(cos(a)*cos(c),sin(a)*cos(c),-sc*aI.y));
  vV=P-uE;
  vD=dot(d,uS);
  vI=i+aI.y*3.0;
  vC=vec2(u,v);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(vV,1.0);`+le+"}",fragmentShader:xe+hR+`
uniform sampler2D tN;
uniform vec3 uL, uM, uU;
uniform float uT, uK, uStorm;
varying vec2 vC;
varying vec3 vN, vV;
varying float vD, vI;
void main(){`+de+pR+`
 float u=vC.x, v=vC.y;
 float big=texture2D(tN,vec2(u*3.0+vI*0.31,uT*0.0045+vI*0.17)).r, ray=texture2D(tN,vec2(u*34.0+uT*0.010,vI*0.23+uT*0.013)).g, fine=texture2D(tN,vec2(u*120.0-uT*0.03,vI*0.41+uT*0.05)).r;
 float body=smoothstep(0.40-0.22*uStorm,0.74,big), str=0.35+1.5*pow(ray,2.0)*(0.45+1.1*fine);
        float top=0.45+0.9*ray, y=v/top;
        float f=smoothstep(0.0,0.035,v)*exp(-y*2.6)*(1.0-smoothstep(0.75,1.0,v));
        vec3 c=mix(uL,uM,smoothstep(0.0,0.07,v));
        c=mix(c,uU,smoothstep(0.22,0.70,y)*(0.55+0.45*uStorm));
        float dist=length(vV), g=abs(dot(normalize(vN),vV/dist));
        float night=mix(0.10,1.0,smoothstep(0.16,-0.18,vD));
        gl_FragColor=vec4(c*c*f*body*str*night*uK*(0.55/(0.30+g))*(0.30+0.70*smoothstep(8.0,160.0,dist)),1.0);
        }`})),l.renderOrder=7,s.push(l)}o&&(u=new qt.Mesh(new qt.SphereGeometry(6801,72,48),new qt.ShaderMaterial({...Uy,side:qt.BackSide,depthTest:!1,uniforms:{...r,uK:{value:0}},vertexShader:"uniform vec3 uE; varying vec3 vP; void main(){ vP=position-uE; gl_Position=projectionMatrix*modelViewMatrix*vec4(vP,1.0); }",fragmentShader:`
uniform sampler2D tN;
uniform vec3 uE, uS;
uniform float uT, uK, uStorm;
varying vec3 vP;
const float R=${6371}.0;
float g1(float x, float m, float w){
  float q=(x-m)/w;
  return exp(-q*q);
}
      // how much of a thin shell a line of sight goes through: 1 straight up, many at the edge
      float shell(float a, float w, float b, float tca, float E, bool hit){
        if(b>=a+w) return 0.0;
        float s1=sqrt(max((a+w)*(a+w)-b*b,0.0)), s0=sqrt(max((a-w)*(a-w)-b*b,0.0)), m=sqrt(max(a*a-b*b,0.0));
        float n=0.0;
        if(E>a && tca>0.0) n+=1.0;
        if(!hit && tca+m>0.0) n+=1.0;
        return (s1-s0)/(2.0*w)*n;
      }
      void main(){
        vec3 rd=normalize(vP);
        float E=length(uE), tca=-dot(uE,rd);
        vec3 C=uE+rd*tca;
        float b=length(C), h=b-R;
        bool hit=b<R-6.0 && tca>0.0;
        float a0=R+92.0;
        vec3 q=E>a0 ? (hit ? uE+rd*(tca-sqrt(max(R*R-b*b,0.0))) : C) : uE+rd*(tca+sqrt(max(a0*a0-b*b,0.0)));
        vec3 n=normalize(q);
        float mu=dot(n,uS), night=smoothstep(0.02,-0.26,mu);
        vec3 c=vec3(0.0);
        ${o===1?`float str=0.7+0.6*texture2D(tN,vec2(atan(n.y,n.x)*1.9,n.z*4.0)+uT*0.002).r; c+=vec3(0.16,1.0,0.36)*shell(a0,5.0,b,tca,E,hit)*0.0016*night*str*(1.0+0.8*uStorm)*(hit ? 0.15 : 1.0); c+=vec3(1.0,0.14,0.10)*shell(R+235.0,55.0,b,tca,E,hit)*0.00055*night*(1.0+1.6*uStorm)*(hit ? 0.0 : 1.0);
        { float a=R+83.0, tw=smoothstep(-0.34,-0.20,mu)*smoothstep(0.02,-0.08,mu)*smoothstep(0.50,0.78,abs(n.z)); if(tw>0.01){ vec2 w=vec2(atan(n.y,n.x)*7.0,n.z*15.0); float r=texture2D(tN,w*0.5+uT*0.0012).r, r2=texture2D(tN,vec2(w.x*0.6+w.y*3.6,w.y*0.8)+r*0.5).g; c+=vec3(0.50,0.80,1.0)*shell(a,1.6,b,tca,E,hit)*0.028*tw*smoothstep(0.42,0.75,r*0.45+r2*0.55); } }
        if(!hit && E>R+40.0 && tca>0.0){ float tw=exp(-pow((mu+0.03)/0.115,2.0)), sd=0.25+0.75*smoothstep(-0.2,0.8,dot(rd,uS)), ln=0.82+0.18*sin(h*1.15+3.0*texture2D(tN,vec2(atan(n.y,n.x)*2.0,0.2)).r); vec3 k=vec3(1.0,0.20,0.03)*g1(h,7.0,5.0)*0.85+vec3(1.0,0.56,0.16)*g1(h,15.5,4.0)*0.62+vec3(1.0,0.92,0.74)*g1(h,24.0,4.5)*0.26+vec3(0.22,0.56,1.0)*g1(h,39.0,9.0)*0.34+vec3(0.16,0.22,0.95)*g1(h,66.0,15.0)*0.20; c+=k*tw*sd*ln*0.85; c+=vec3(0.16,0.42,1.0)*(g1(h,46.0,14.0)*0.09+g1(h,74.0,3.0)*0.05)*smoothstep(-0.05,0.35,mu); }`:o===2?"c+=vec3(0.16,1.0,0.36)*shell(R+165.0,12.0,b,tca,E,hit)*0.0007*night*(hit ? 0.15 : 1.0); if(!hit && E>R+60.0 && tca>0.0){ float tw=exp(-pow((mu+0.02)/0.16,2.0)); c+=(vec3(1.0,0.50,0.26)*g1(h,24.0,20.0)*0.24+vec3(0.35,0.60,1.0)*(g1(h,66.0,7.0)*0.20+g1(h,96.0,5.0)*0.10))*tw+vec3(1.0,0.66,0.42)*(g1(h,60.0,6.0)*0.05+g1(h,92.0,4.0)*0.03)*smoothstep(-0.05,0.35,mu); }":"c+=vec3(0.30,1.0,0.34)*shell(R+105.0,9.0,b,tca,E,hit)*0.0012*night*(hit ? 0.15 : 1.0); if(!hit && E>R+120.0 && tca>0.0){ float tw=exp(-pow((mu+0.04)/0.20,2.0)); c+=(vec3(1.0,0.78,0.40)*g1(h,86.0,12.0)*0.30+vec3(0.9,0.85,1.0)*g1(h,112.0,6.0)*0.10)*tw; }"}
        gl_FragColor=vec4(c*uK,1.0); }`})),u.renderOrder=6,s.push(u));let c=40,f=[];if(n){let v=new qt.InstancedBufferGeometry;v.setAttribute("position",new qt.BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0]),3)),v.setIndex([0,1,2,0,2,3]),v.setAttribute("aD",new qt.InstancedBufferAttribute(new Float32Array(c*4),4).setUsage(qt.DynamicDrawUsage)),v.setAttribute("aL",new qt.InstancedBufferAttribute(new Float32Array(c*2),2).setUsage(qt.DynamicDrawUsage)),v.instanceCount=c;for(let g=0;g<c;g++)f.push({d:new d(1,0,0),t:9,l:1,s:1,r:0});i=new qt.Mesh(v,new qt.ShaderMaterial({...Uy,uniforms:{...r},vertexShader:ve+`
attribute vec4 aD;
attribute vec2 aL;
uniform vec3 uE;
varying vec2 vC;
varying float vK, vS;
void main(){
  vC=position.xy;
  vK=aL.x;
  vS=aL.y;
  vec3 x=normalize(cross(vec3(0.0,0.0,1.0),aD.xyz)), y=cross(aD.xyz,x);
  vec3 P=aD.xyz*${6384}.0+(x*position.x+y*position.y)*aD.w;
  gl_Position=aL.x>0.01 ? projectionMatrix*modelViewMatrix*vec4(P-uE,1.0) : vec4(2.0,2.0,2.0,1.0);`+le+"}",fragmentShader:xe+hR+"uniform sampler2D tN; uniform float uK; varying vec2 vC; varying float vK, vS; void main(){ "+de+pR+`
 float d=dot(vC,vC);
 if(d>1.0) discard;
 float n=texture2D(tN,vC*0.27+vS*7.1).r*0.6+texture2D(tN,vC*0.8+vS*3.7).g*0.4;
 float f=exp(-d*3.2)*(1.0-d)*smoothstep(0.34,0.78,n)*1.7+exp(-d*70.0)*1.5;
 gl_FragColor=vec4(vec3(0.62,0.74,1.0)*f*vK*uK,1.0);
 }`})),i.renderOrder=7,s.push(i)}for(let v of s)v.frustumCulled=!1,v.visible=!1,v.layers.set(rt.LAYER),t.add(v);let h=0,p=new d;return{parts:s,update(v){let g=F.t>=0&&(e.state.phase==="alive"||e.state.phase==="cracking"),y=g?e.state.atmoK*(e.airK??1):0,m=e.eye.length()/6371,x=1-q(14,40,m);if(r.uT.value=F.t%4e3,r.uStorm.value=Vn.k,l){let b=y*x*a[3]*(.34+1.25*Vn.k);l.visible=b>.01&&!(e.gas&&e.state.phase==="cracking"),l.material.uniforms.uK.value=b}if(u&&(u.visible=y*x>.01,u.material.uniforms.uK.value=y*x),i){let b=y*x;r.uK.value=1*b;let S=!1,E=i.geometry.attributes;for(h-=v;b>.05&&h<0;){h+=D(.006,.07);let w=mR[Math.random()*mR.length|0];if(p.copy(w),p.dot(e.sun)>-.02||p.dot(e.eye)<6371*.2)continue;p.addScaledVector(new d().randomDirection(),.055*Math.random()).normalize();let k=f.find(O=>O.t>=O.l);if(!k)break;k.d.copy(p),k.t=0,k.l=D(.12,.55),k.s=D(60,210),k.r=Math.random(),k.k=D(.5,1.5)}for(let w=0;w<c;w++){let k=f[w],O=0;k.t<k.l&&(k.t+=v,S=!0,O=k.k*Math.pow(Math.max(0,1-k.t/k.l),.7)*(Math.sin(k.t*47+k.r*30)*Math.sin(k.t*83+k.r*9)>-.15?1:.18)),E.aL.setXY(w,O,k.r),E.aD.setXYZW(w,k.d.x,k.d.y,k.d.z,k.s)}E.aL.needsUpdate=E.aD.needsUpdate=!0,i.visible=S&&b>.05}},clear(){for(let v of f)v.t=9}}}var On=new qt.Mesh(new qt.SphereGeometry(1,64,26,0,Math.PI*2,0,.62),new qt.ShaderMaterial({transparent:!0,depthWrite:!1,side:qt.DoubleSide,...n0,uniforms:{tN:{value:null},uK:{value:0},uT:{value:0}},vertexShader:ve+`
varying vec3 vN, vV, vP;
void main(){
  vP=position;
  vec4 mv=modelViewMatrix*vec4(position,1.0);
  vN=normalMatrix*normal;
  vV=mv.xyz;
  gl_Position=projectionMatrix*mv;`+le+"}",fragmentShader:xe+"uniform sampler2D tN; uniform float uK, uT; varying vec3 vN, vV, vP; void main(){ "+de+`
 float r=length(vP.xz)/0.58, g=1.0-abs(dot(normalize(vN),normalize(vV)));
 vec2 q=vP.xz;
 float n=texture2D(tN,q*1.7+uT*0.004).r, m=texture2D(tN,q*4.3+n*0.35-uT*0.006).g;
 float th=pow(1.0-abs(m*2.0-1.0),5.0);
 float f=(1.0-smoothstep(0.55,1.0,r+(n-0.5)*0.5))*(0.10+0.16*th*n+0.75*smoothstep(0.38,0.75,n*0.6+m*0.4)*n+0.8*pow(g,3.0)*n);
 gl_FragColor=vec4(mix(vec3(1.0,0.36,0.14),vec3(1.0,0.78,0.52),th*n)*f*uK*0.34,1.0);
 }`}));On.frustumCulled=!1;On.visible=!1;On.renderOrder=4;var xR=On,dR=26,UC=new d,BC=new d(0,1,0);Vn.start=function(){this.t>=0||(this.t=0,this.way.copy(Q).sub(Nt),this.D=this.way.length(),this.way.divideScalar(this.D),this.erupt&&this.erupt(this.way))};Vn.update=function(e,t){if(!t){this.t=-1,this.k*=Math.exp(-e),On.visible=!1;return}this.next-=e,this.next<0&&(this.next=D(150,260),this.start(),!this.told&&this.tip&&(this.told=!0,this.tip()));let a=0;if(this.t>=0){this.t+=e;let o=this.t/dR,n=this.D*Math.pow(o,.85);if(On.visible=o>.02&&o<1.7,On.visible){let r=On.material.uniforms;r.tN.value=zt(),r.uT.value=this.t,r.uK.value=q(.02,.2,o)*(1-q(1.05,1.7,o))*(.4+.6*q(.3,.95,o)),On.position.copy(Nt).sub(Q),On.quaternion.setFromUnitVectors(BC,this.way),On.scale.setScalar(n)}o>1&&(a=1),this.t>dR+48&&(this.t=-1,On.visible=!1)}this.k+=(a-this.k)*(1-Math.exp(-e*(a?.45:.05)))};import*as g0 from"three";var bR={transparent:!0,depthWrite:!1,side:g0.DoubleSide,blending:g0.CustomBlending,blendEquation:g0.AddEquation,blendSrc:g0.OneFactor,blendDst:g0.OneFactor,blendSrcAlpha:g0.ZeroFactor,blendDstAlpha:g0.OneFactor},gR={...bR,blendDst:g0.OneMinusSrcAlphaFactor},yR="uniform highp sampler2D tSceneD; uniform vec3 uSceneP;",wR=" if(uSceneP.z>0.5 && gl_FragDepth>texture2D(tSceneD,gl_FragCoord.xy*uSceneP.xy).r) discard; ";function ER(e){let{B:t,group:a,items:o,state:n,orbit:r}=e,s={uE:{value:t.eye},uS:{value:t.sun},uT:{value:0},uK:{value:0},tN:{value:zt()},uD:{value:new d(1,0,0)},uTh:{value:0},...rt.U},l=null,u=null,i=null,c={...s,uK:{value:0},uA:{value:0},uF:{value:0},uAir:{value:0},uSea:{value:0},uRock:{value:0},uPx:{value:800}},f="vec3 e=normalize(abs(uD.z)<0.9 ? cross(uD,vec3(0.0,0.0,1.0)) : cross(uD,vec3(1.0,0.0,0.0))), e2=cross(uD,e);";function h(){t.air&&(l=new g0.Mesh(new g0.PlaneGeometry(1,1,$?260:420,10),new g0.ShaderMaterial({...gR,uniforms:s,vertexShader:ve+`
uniform vec3 uE, uD;
uniform float uT, uTh;
varying vec2 vC;
varying float vA;
void main(){
  ${f} float a=(position.x+0.5)*6.2831853, v=position.y+0.5;
  float w=0.045*sin(a*5.0+uT*0.5)+0.026*sin(a*13.0-uT*0.9)+0.012*sin(a*31.0+uT*1.7);
  float s=smoothstep(0.0,0.5,uTh)*smoothstep(3.14159,2.6,uTh);
  float th=uTh+w*s-0.055*v*v*(1.0+0.6*sin(a*9.0+uT*1.3));
  float h=(300.0+210.0*sin(a*7.0+uT*0.8)*sin(a*3.0-uT*0.4)+110.0*sin(a*23.0-uT*1.6))*(0.35+0.65*smoothstep(0.05,0.6,uTh));
  vec3 d=uD*cos(th)+(e*cos(a)+e2*sin(a))*sin(th);
  vC=vec2(a/6.2831853*max(0.15,sin(uTh))*9.0,v);
  vA=a;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(d*(${6371}.0+2.0+h*v)-uE,1.0);`+le+"}",fragmentShader:xe+yR+"uniform sampler2D tN; uniform float uT, uK; varying vec2 vC; varying float vA; void main(){ "+de+wR+`
 float v=vC.y;
 float n=texture2D(tN,vec2(vC.x*0.55,v*0.42-uT*0.34)).r, m=texture2D(tN,vec2(vC.x*1.7+n*0.25,v*0.95-uT*0.72)).g, k=texture2D(tN,vec2(vC.x*4.4,v*2.1-uT*1.1)).r;
 float f=n*0.55+m*0.33+k*0.18;
 float a=smoothstep(0.10+0.62*v,0.30+0.66*v,f)*(1.0-smoothstep(0.82,1.0,v));
 float hot=clamp((f-0.28-0.45*v)*3.2,0.0,1.0);
 vec3 c=mix(vec3(0.75,0.10,0.015),vec3(1.0,0.42,0.07),smoothstep(0.0,0.45,hot));
 c=mix(c,vec3(1.0,0.86,0.55),smoothstep(0.45,1.0,hot));
 gl_FragColor=vec4(c*(0.5+3.0*hot*hot)*a*uK,a*0.75*uK);
 }`})),l.renderOrder=8,u=new g0.Mesh(new g0.SphereGeometry(6405,96,64),new g0.ShaderMaterial({...bR,side:g0.FrontSide,uniforms:s,vertexShader:ve+"uniform vec3 uE; varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position-uE,1.0); "+le+"}",fragmentShader:xe+yR+"uniform sampler2D tN; uniform vec3 uD, uE; uniform float uT, uK, uTh; varying vec3 vP; void main(){ "+de+wR+`
 vec3 n=normalize(vP), V=normalize(uE-vP);
 ${f} float d=acos(clamp(dot(n,uD),-1.0,1.0)), a=atan(dot(n,e2),dot(n,e));
 vec2 q=vec2(dot(n,e),dot(n,e2))*2.3+dot(n,uD)*0.9;
 float s=texture2D(tN,q*0.6-normalize(q+0.01)*uT*0.03).r, m=texture2D(tN,q*2.1+s*0.3).g;
 float x=uTh+0.10*(s-0.5)+0.045*sin(a*5.0+uT*0.5)-d;
 if(x<-0.02) discard;
 float g=1.0-max(dot(n,V),0.0);
 float fil=pow(1.0-abs(m*2.0-1.0),4.0);
 float f=exp(-x*3.0)*(0.10+0.8*s*s+1.1*fil*s)+exp(-abs(x)*46.0)*1.6+exp(-x*1.1)*0.10*g*g;
 vec3 c=mix(vec3(0.85,0.12,0.02),vec3(1.0,0.60,0.20),clamp(f*1.1,0.0,1.0));
 gl_FragColor=vec4(c*f*uK*0.85,1.0);
 }`})),u.renderOrder=7);{let y=$?14e3:26e3,m=new g0.BufferGeometry;m.setAttribute("position",new g0.BufferAttribute(new Float32Array(y*3),3)),m.setAttribute("aS",new g0.BufferAttribute(Float32Array.from({length:y*4},()=>Math.random()),4)),i=new g0.Points(m,new g0.ShaderMaterial({...gR,uniforms:c,vertexShader:ve+`
attribute vec4 aS;
uniform vec3 uE, uS;
uniform float uT, uA, uF, uAir, uSea, uRock, uPx;
varying vec4 vC;
varying float vM, vR;
void main(){
  vR=aS.x*50.0+uT*(aS.y-0.5)*9.0;
  float kind=fract(aS.x*7.13), T=3.5+4.5*aS.y, g=fract(uT/T+aS.w), t=g*T;
  float mist=step(kind,0.30), sea=step(0.30,kind)*step(kind,0.66), rock=step(0.66,kind);
  float on=mist*uAir+sea*uSea+rock*uRock;
          float al=aS.x*6.2831853*19.0+aS.z*0.7;
          al=mod(al,6.2831853);
          al=mix(al,floor(al/6.2831853*5.0)/5.0*6.2831853+0.55*(aS.z-0.5)*(0.4+g),0.86); /* it leaves in arms */
          vec2 r=vec2(cos(al),sin(al)), q=vec2(-r.y,r.x);
          float sp=(0.75+0.5*aS.z)*(0.45+0.55*uF), R0=${6371}.0*(1.0+0.27*uF)*(0.985+0.02*mist);
          vec2 p=r*(R0+${6371}.0*(0.050*t+0.020*t*t)*sp)+q*${6371}.0*0.20*t*sp;
          float z=${6371}.0*(aS.y-0.5)*(0.16+0.05*t*(aS.z-0.3))*(0.6+0.4*mist);
          float c=cos(-uA), s=sin(-uA);
          vec3 P=vec3(p.x*c-p.y*s,p.x*s+p.y*c,z);
          float d=dot(P,uS), dark=d<0.0 ? smoothstep(${(6371*.95).toFixed(1)},${(6371*1.05).toFixed(1)},length(P-uS*d)) : 1.0;
          vec4 mv=modelViewMatrix*vec4(P-uE,1.0);
          float lit=0.05+dark;
          float hot=rock*step(0.55,aS.z)*(1.0-g);
          vec3 col=mist*vec3(0.55,0.75,1.0)*lit+sea*mix(vec3(0.35,0.65,1.0),vec3(0.95,0.98,1.0),aS.z)*lit*1.5+rock*(vec3(0.62,0.50,0.40)*lit+vec3(3.4,1.0,0.16)*hot);
          float al_=on*smoothstep(0.0,0.05,g)*(1.0-g)*(mist>0.5 ? 0.11 : 0.85);
          vC=vec4(col,al_);
          vM=mist;
          gl_Position=al_>0.004 ? projectionMatrix*mv : vec4(2.0,2.0,2.0,1.0);
          float px=uPx*length(modelViewMatrix[0].xyz)/max(-mv.z,1e-3);
          gl_PointSize=mist>0.5 ? clamp(px*${6371}.0*(0.05+0.10*g),3.0,46.0) : clamp(px*(46.0+330.0*aS.z*aS.z*aS.z*aS.z*rock+40.0*sea*aS.z),1.7,9.0);`+le+"}",fragmentShader:xe+"varying vec4 vC; varying float vM, vR; void main(){ "+de+`
 vec2 q=gl_PointCoord*2.0-1.0;
 float r=dot(q,q), sh=1.0;
 if(vM<0.5){
   float c=cos(vR), s=sin(vR);
   q=vec2(q.x*c-q.y*s,(q.x*s+q.y*c)*1.5);
   r=max(abs(q.x+0.35*q.y),max(abs(q.y),abs(q.x*0.6-q.y*0.9)));
   r*=1.05;
   sh=0.45+0.95*step(0.1*q.x,q.y);
 }
 if(r>1.0) discard;
 float a=vC.a*(vM>0.5 ? (1.0-r)*(1.0-r) : smoothstep(1.0,0.75,r));
 gl_FragColor=vec4(vC.rgb*sh*a,a);
 }`})),i.renderOrder=6}for(let y of[l,u,i])y&&(y.frustumCulled=!1,y.visible=!1,y!==i&&y.layers.set(rt.LAYER),a.add(y))}let p=null,v=null,g={spinning:!1,flat:0,get parts(){return i||h(),[l,u,i].filter(Boolean)},get can(){return!!t.air&&n.atmoK>.3&&n.phase==="alive"&&!p},ignite(y){if(p||!t.air)return;p={t:0,d:y.clone(),closed:!1},s.uD.value.copy(y),t.Fire.order&&(t.Fire.order=null);let m=p,x=10;o.push({update(b){if(p!==m)return!1;m.t+=b;let S=L(m.t/x,0,1),E=.1+(Math.PI-.1)*(.35*S+.65*S*S*(1.6-.6*S)),w=n.phase==="gone";s.uT.value=m.t,s.uTh.value=E;let k=q(0,.5,m.t)*(w?0:1);if(e.ground.uBurnt.value.set(m.d.x,m.d.y,m.d.z,w?0:E+.6*q(.8,1,S)),s.uK.value=S<1?k:k*Math.exp(-(m.t-x)*.9),l.visible=S<1&&!w,u.visible=s.uK.value>.01,(n.phase==="alive"||n.phase==="cracking")&&(n.atmoK=Math.min(n.atmoK,1-.985*(1-Math.cos(E))/2)),S<1&&n.phase==="alive"){if(!t.gas){let O=E/Math.PI*.99;t.Fire.sweep(m.k||0,O,e.now(),m.d),m.k=O}e.hurt(.42*e.HEALTH*b/x),n.shake=Math.max(n.shake,.16+.25*S)}if(!t.gas&&n.phase==="alive"&&m.t<x+26){let O=t.Fire;if(m.fd=(m.fd||0)+b,m.fd>.2){let V=Math.exp(-m.fd/2.6);m.fd=0;for(let M=0;M<O.f.length;M++)O.f[M]>0&&(O.f[M]=O.f[M]<.03?0:O.f[M]*V*(.9+.1*O.rnd[M]),O.fuel[M]=Math.min(O.fuel[M],.05));O.upload()}}if(S>=1&&!m.closed&&(m.closed=!0,w||e.close(m.d.clone().negate())),m.t>x+6){if(l.visible=u.visible=!1,n.phase!=="alive"||n.atmoK>.5)return p=null,!1;n.atmoK+=b*.004}}})},spin(y){if(v||n.phase!=="alive")return;let m=t.spinA||0,x=v={t:0,w:0,a0:m,hit:!1};g.spinning=!0,o.push({update(b){if(v!==x)return!1;x.t+=b;let S=x.t;if(n.phase==="gone")return g.spinning=!1,e.ground.uFlat.value=0,c.uAir.value*=Math.exp(-b*2),c.uSea.value*=Math.exp(-b),c.uRock.value*=Math.exp(-b*.35),c.uT.value+=b,i.visible=c.uRock.value>.02,i.visible?void 0:(v=null,!1);x.w=2.1*Math.pow(q(0,17,S),1.25)+.12*q(0,1.5,S);let w=x.w*b,k=g.flat=q(3,18,S);e.ground.uFlat.value=k,t.first?fc.earth+=w:t.spinA=(t.spinA||0)+w,x.a=(x.a||0)+w,r.yaw-=w,e.ship&&e.ship(w,x.w),t.air&&(n.atmoK=Math.min(n.atmoK,1-.97*q(2,9,S))),c.uT.value+=b*(.6+.6*k),c.uA.value=x.a%6.2831853,c.uF.value=k,c.uAir.value=t.air?q(1.5,4,S)*(1-q(9,13,S)):0,c.uSea.value=t.first?q(4,8,S)*(1-.6*q(14,18,S)):0,c.uRock.value=q(6,12,S),c.uPx.value=e.px(),i.visible=!0,n.shake=Math.max(n.shake,.05+.3*k),!x.hit&&S>4.5&&(x.hit=!0,e.die(y))}})},throwPieces(y){if(g.flat){for(let m of y){let x=Math.max(60,m.v.length()),b=m.off.length();m.off.x*=1.24,m.off.y*=1.24,m.off.z*=.72,m.v.x*=1.05,m.v.y*=1.05,m.v.z*=.3;let S=1.25*x/Math.max(b,1);m.v.x-=m.off.y*S,m.v.y+=m.off.x*S}g.flat=0}},clear(){(t.first?fc.earth:t.spinA)&&(r.yaw+=(t.first?fc.earth:t.spinA)%6.283185307,t.first?fc.earth=0:t.spinA=0),p=v=null,e.ground.uBurnt.value.set(0,0,0,0),g.spinning=!1,g.flat=0,e.ground.uFlat.value=0;for(let y of[l,u,i])y&&(y.visible=!1);c.uAir.value=c.uSea.value=c.uRock.value=0}};return g}var vp={coming(){},burst(){}},Xv=6.5;function MR(e){let{B:t,items:a,state:o,orbit:n,Deform:r,Billow:s,Embers:l,Fire:u}=e,i=e.ground,c=new d,f=new d,h=new d,p=null,v=(g,y)=>{g.left-=y*g.sp,g.turn+=(Math.random()-.5)*2.4*y,g.h.addScaledVector(g.p,-g.h.dot(g.p)).normalize().applyAxisAngle(g.p,g.turn*y*3),g.p.addScaledVector(g.h,y*g.sp).normalize();let m=L(g.left/g.all,0,1),x=(34+46*m)*g.w;return e.isSea(g.p)?e.scar(g.p,x*1.5,0,0,1):(r.mold(g.p,x,(170+520*m)*g.w,o.t),e.remake(g.p,x*2.4/6371),e.scar(g.p,x*1.5,.3,.3,1)),g.left>0};return{get on(){return!!p},start(g,y){if(p||o.phase!=="alive"||t.small)return;let m=g.clone().normalize(),x=m.clone().negate(),b=L(y/1100,.6,1.25),S=p={t:0,k:b,far:x,burst:!1,tips:[],yaw:null,spit:0};i.uBulge.value.set(x.x,x.y,x.z,0),t.Waves.converge(m,Xv,.55+.35*b),t.watched&&vp.coming(t),a.push({update(E){if(p!==S)return!1;S.t+=E;let w=S.t,k=L(w/Xv,0,1),O=o.phase==="gone";if(t.watched&&w<Xv+1.5){if(S.yaw!==null&&Math.abs(n.yaw-S.yaw)+Math.abs(n.pitch-S.pitch)>.004&&(S.mine=!0),!S.mine&&w>.9){let V=Math.atan2(x.y,x.x),M=L(Math.asin(L(x.z,-1,1))*.8,-1.1,1.1),T=(V+.3-n.yaw)%6.2831853;T>Math.PI&&(T-=6.2831853),T<-Math.PI&&(T+=6.2831853);let A=1-Math.exp(-E*1.15*q(.9,3,w));n.yaw+=T*A,n.pitch+=(M-n.pitch)*A}S.yaw=n.yaw,S.pitch=n.pitch}if(!S.burst){let V=q(.62,1,k);i.uBulge.value.w=260*b*V*(1+.1*Math.sin(w*27)*V),o.shake=Math.max(o.shake,.1+.55*V*V)}if(k>=1&&!S.burst){if(S.burst=!0,O)return p=null,i.uBulge.value.w=0,!1;if(vp.burst(t),e.blow(x,620*b,.16*b,900*b),o.shake=Math.max(o.shake,1.4),!t.gas){f.set(x.y,-x.x,.13).cross(x).normalize();let V=6;for(let T=0;T<V;T++){let A=f.clone().applyAxisAngle(x,T*6.2832/V+D(-.3,.3)),C=D(.34,.72)*b;S.tips.push({p:x.clone().addScaledVector(A,.06).normalize(),h:A,left:C,all:C,sp:D(.24,.38),turn:0,w:D(.75,1.1)})}let M=e.rubble();if(M)for(let T=0;T<($?24:46);T++)h.randomDirection().addScaledVector(x,1.7).normalize(),M.spawn(c.copy(x).multiplyScalar(6411).addScaledVector(h,420*b*Math.random()),f.copy(h).multiplyScalar(D(260,900)),D(60,260)*b,1)}}if(S.burst){i.uBulge.value.w*=Math.exp(-E*9);for(let T=S.tips.length-1;T>=0;T--){let A=S.tips[T];if(A.acc=(A.acc||0)+E,A.acc<.03)continue;let C=v(A,Math.min(A.acc,.12));A.acc=0,C||S.tips.splice(T,1)}let V=w-Xv,M=Math.exp(-V/2.2)*(O?0:1);for(S.spit+=E*($?34:60)*M;S.spit>=1;){S.spit-=1,h.randomDirection().multiplyScalar(.42).addScaledVector(x,1).normalize(),c.copy(e.at(x)).addScaledVector(h,120).addScaledVector(f.randomDirection(),260*b),(t.air||t.gas)&&s.add(c,f.copy(h).multiplyScalar(D(700,2300)*(.5+.5*M)),130*b,D(300,640)*b,D(1.3,2.9),D(.95,1.25),Math.random()<.6?2:0,1.2);for(let T=0;T<3;T++)l.add(c,f.copy(h).addScaledVector(i.uBulge.value,.3).normalize().multiplyScalar(D(500,2100)).addScaledVector(h.randomDirection(),220),D(45,120),D(2,5))}if(V>9&&!S.tips.length)return p=null,i.uBulge.value.w=0,!1}}})},clear(){p=null,i.uBulge.value.w=0}}}import*as Xa from"three";var Hu={start(){},frozen(){},shatter(){}},SR=9;function TR(e){let{B:t,group:a,items:o,state:n,Fire:r}=e,s=e.ground,l=null,u=null,i={uE:{value:t.eye},uS:{value:t.sun},uT:{value:0},uG:{value:0},uK:{value:0},uPx:{value:1},uD:{value:new d(1,0,0)}};function c(){let h=$?9e3:18e3,p=new Xa.BufferGeometry,v=new Float32Array(h*3),g=new Float32Array(h*4),y=new d;for(let m=0;m<h;m++){y.randomDirection(),v.set([y.x,y.y,y.z],m*3);for(let x=0;x<4;x++)g[m*4+x]=Math.random()}p.setAttribute("position",new Xa.BufferAttribute(v,3)),p.setAttribute("aS",new Xa.BufferAttribute(g,4)),u=new Xa.Points(p,new Xa.ShaderMaterial({transparent:!0,depthWrite:!1,blending:Xa.CustomBlending,blendEquation:Xa.AddEquation,blendSrc:Xa.OneFactor,blendDst:Xa.OneFactor,blendSrcAlpha:Xa.ZeroFactor,blendDstAlpha:Xa.OneFactor,uniforms:i,vertexShader:ve+`
attribute vec4 aS;
uniform vec3 uE, uS, uD;
uniform float uT, uG, uK, uPx;
varying vec4 vC;
varying float vF;
void main(){
  float h=aS.x*aS.x, v=0.030+0.26*h+0.10*max(dot(position,uD),0.0), r=0.35+0.66*sqrt(aS.y);
  vec3 P=position*${6371}.0*(r+v*uG)+(aS.wzy-0.5)*${6371}.0*0.022*uG;
  float d=dot(P,uS), dark=d<0.0 && uG<4.0 ? smoothstep(${(6371*.9).toFixed(1)},${(6371*1.1).toFixed(1)},length(P-uS*d)) : 1.0;
      vec4 mv=modelViewMatrix*vec4(P-uE,1.0);
      float tw=pow(max(sin(uT*(1.6+5.0*aS.z)+aS.w*60.0),0.0),26.0); /* it turns, and for a moment catches the sun */
      vF=tw;
      vec3 tint=mix(vec3(0.55,0.75,1.0),vec3(1.0),aS.z);
      vC=vec4(tint*(0.10+5.0*tw)*(0.06+dark),uK*exp(-uG/38.0)*smoothstep(0.0,0.3,uG));
      gl_Position=vC.a>0.004 ? projectionMatrix*mv : vec4(2.0,2.0,2.0,1.0);
      gl_PointSize=clamp(uPx*${(6371*.0055).toFixed(1)}*(0.4+aS.w)*length(modelViewMatrix[0].xyz)/max(-mv.z,1e-3)*(1.0+1.4*tw),1.5,12.0);`+le+"}",fragmentShader:xe+"varying vec4 vC; varying float vF; void main(){ "+de+`
 vec2 q=gl_PointCoord*2.0-1.0;
 float r=length(q);
 if(r>1.0) discard;
 float s=exp(-r*r*5.0)+vF*0.8*(exp(-abs(q.x)*14.0)*(1.0-abs(q.y))+exp(-abs(q.y)*14.0)*(1.0-abs(q.x)));
 gl_FragColor=vec4(vC.rgb*s*vC.a,1.0);
 }`})),u.frustumCulled=!1,u.visible=!1,u.renderOrder=6,a.add(u)}let f={get part(){return u||c(),u},get on(){return!!l},get brittle(){return!!l&&l.t>SR&&n.phase==="alive"},start(h){if(l||n.phase!=="alive")return;let p=l={d:h.clone(),t:0,hp:.1,atmo:n.atmoK,told:!1};s.uFrost.value.set(h.x,h.y,h.z,.001),Hu.start(t),o.push({update(v){if(l!==p)return!1;p.t+=v;let g=L(p.t/SR,0,1),y=.04+(Math.PI+.7)*(.25*g+.75*g*g*(1.5-.5*g));if(s.uFrost.value.w=y,n.phase==="gone")return!1;n.atmoK=Math.min(n.atmoK,p.atmo*(1-.72*q(.2,1,g))),p.q=(p.q||0)+v,p.q>.25&&r.any!==!1&&(p.q=0,r.quench(p.d,Math.min(3.2,y*.95),.35)),g<1&&(n.shake=Math.max(n.shake,.05+.07*g)),g>=1&&!p.told&&(p.told=!0,e.set(),Hu.frozen(t))}})},hit(h,p){return!f.brittle||(l.hp-=p,l.hp>0)?!1:(i.uD.value.copy(h),s.uShat.value.set(h.x,h.y,h.z,.001),Hu.shatter(t),e.shatter(h),!0)},ring(h){s.uShat.value.w=.02+2.6*h},after(h,p,v){u||c(),i.uT.value=h%900,i.uG.value=p,i.uK.value=.9,i.uPx.value=v,u.visible=p<110},clear(){l=null,s.uFrost.value.w=0,s.uShat.value.w=0,u&&(u.visible=!1)}};return f}import*as P0 from"three";var xp={boil(){},still(){}},WC=46,By={transparent:!0,depthWrite:!1,blending:P0.CustomBlending,blendEquation:P0.AddEquation,blendSrc:P0.OneFactor,blendDst:P0.OneMinusSrcAlphaFactor,blendSrcAlpha:P0.ZeroFactor,blendDstAlpha:P0.OneFactor};function RR(e){let{B:t,group:a,state:o}=e,n=e.ground,r={uE:{value:t.eye},uS:{value:t.sun},uT:{value:0},uB:{value:0},uY:{value:0},uPx:{value:1},tN:{value:zt()},uW:{value:new d},uUp:{value:new d(0,0,1)},uF:{value:0},uL:{value:.17/t.s},...rt.U},s=null,l=null,u=null,i=0,c=0,f=0,h=()=>t.first||!!t.wet;function p(){let m=$?9e3:16e3,x=new P0.BufferGeometry,b=new Float32Array(m*3),S=new Float32Array(m*4),E=new d;for(let w=0;w<m;w++){E.randomDirection(),b.set([E.x,E.y,E.z],w*3);for(let k=0;k<4;k++)S[w*4+k]=Math.random()}x.setAttribute("position",new P0.BufferAttribute(b,3)),x.setAttribute("aS",new P0.BufferAttribute(S,4)),s=new P0.Points(x,new P0.ShaderMaterial({...By,uniforms:r,vertexShader:ve+`
attribute vec4 aS;
uniform vec3 uE, uS;
uniform float uT, uB, uY, uPx;
varying vec4 vC;
void main(){
  vec3 n=position, t=normalize(cross(n,vec3(aS.z-0.5,aS.w-0.5,0.37)));
  float mist=step(0.55,aS.z), h=aS.x*aS.x, T=7.0+16.0*h, u=fract(uT/T+aS.y), H=${6371}.0*(0.012+0.105*h);
  vec3 P=n*(${6371}.0+2.0+4.0*H*u*(1.0-u))+t*H*2.2*u;
        float up_=1.0-smoothstep(0.42,0.58,u), k=mix(uB,max(uB,sin(min(uY,1.0)*3.14159)),smoothstep(0.4,0.6,u));
        float al=k*step(aS.w,0.25+0.75*k)*smoothstep(0.0,0.08,u)*smoothstep(1.0,0.86,u)*(mist>0.5 ? 0.055*up_ : 0.55);
        float d=dot(P,uS), dark=d<0.0 ? smoothstep(${(6371*.97).toFixed(1)},${(6371*1.03).toFixed(1)},length(P-uS*d)) : 1.0;
        vec4 mv=modelViewMatrix*vec4(P-uE,1.0);
        float px=uPx*length(modelViewMatrix[0].xyz)/max(-mv.z,1e-3);
        vC=vec4(vec3(0.86,0.93,1.0)*(0.02+1.15*dark),al);
        gl_Position=al>0.004 ? projectionMatrix*mv : vec4(2.0,2.0,2.0,1.0);
        gl_PointSize=mist>0.5 ? clamp(px*${6371}.0*(0.022+0.045*u),2.0,34.0) : clamp(px*${(6371*.002).toFixed(1)}*(0.4+aS.w),1.0,2.6);
        if(mist>0.5) vC.a*=smoothstep(60.0,900.0,length(P-uE));
        vC.a*=mist>0.5 ? -1.0 : 1.0;`+le+"}",fragmentShader:xe+"varying vec4 vC; void main(){ "+de+`
 vec2 q=gl_PointCoord*2.0-1.0;
 float r=dot(q,q);
 if(r>1.0) discard;
 float a=abs(vC.a)*(vC.a<0.0 ? (1.0-r)*(1.0-r) : 1.0-r);
 gl_FragColor=vec4(vC.rgb*a,a);
 }`})),s.renderOrder=6,l=new P0.Mesh(new P0.SphereGeometry(6466,96,64),new P0.ShaderMaterial({...By,uniforms:r,vertexShader:ve+"uniform vec3 uE; varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position-uE,1.0); "+le+"}",fragmentShader:xe+"uniform highp sampler2D tSceneD; uniform vec3 uSceneP, uE, uS; uniform sampler2D tN; uniform float uT, uB; varying vec3 vP; void main(){ "+de+`
 if(uSceneP.z>0.5 && gl_FragDepth>texture2D(tSceneD,gl_FragCoord.xy*uSceneP.xy).r) discard;
 vec3 n=normalize(vP), V=normalize(uE-vP);
 float mu=max(dot(n,V),0.0), g=pow(1.0-mu,3.0)*smoothstep(0.0,0.16,mu);
 vec2 q=vec2(n.x+n.z*0.6,n.y-n.z*0.5);
 float s=texture2D(tN,q*0.7+uT*0.004).r*0.6+texture2D(tN,q*2.3-uT*0.007).g*0.4;
 float a=uB*(g*0.75+0.10*smoothstep(0.45,0.8,s)*smoothstep(0.0,0.3,mu))*(0.35+1.2*s);
 float lit=smoothstep(-0.12,0.35,dot(n,uS));
 gl_FragColor=vec4(vec3(0.80,0.90,1.0)*lit*a,a*0.7);
 }`})),l.renderOrder=6,l.layers.set(rt.LAYER);{let w=$?1500:2600,k=new P0.BufferGeometry,O=new Float32Array(w*3);for(let V=0;V<O.length;V++)O[V]=Math.random();k.setAttribute("position",new P0.BufferAttribute(O,3)),u=new P0.Points(k,new P0.ShaderMaterial({...By,uniforms:r,vertexShader:ve+`
uniform vec3 uW, uUp, uS;
uniform float uF, uPx, uL;
varying float vA;
void main(){
  vec3 p=(fract(position-uW)-0.5)*uL;
  float l=length(p)/uL;
  vA=uF*smoothstep(0.5,0.30,l)*smoothstep(0.004,0.03,l)*(0.10+0.90*smoothstep(-0.05,0.15,dot(uUp,uS)))*(0.5+0.5*fract(position.x*91.0));
  vec4 mv=modelViewMatrix*vec4(p,1.0);
  gl_Position=vA>0.004 ? projectionMatrix*mv : vec4(2.0,2.0,2.0,1.0);
  gl_PointSize=clamp(uPx*0.00011/max(-mv.z,1e-6),1.0,7.0);`+le+"}",fragmentShader:xe+"varying float vA; void main(){ "+de+" vec2 q=gl_PointCoord*2.0-1.0; float r=dot(q,q); if(r>1.0) discard; float a=vA*(1.0-r); gl_FragColor=vec4(vec3(0.92,0.96,1.0)*a,a); }"})),u.renderOrder=7}for(let w of[s,l,u])w.frustumCulled=!1,w.visible=!1,a.add(w)}let v=!1,g=()=>{v=!0;let m=s.geometry.attributes.position,x=new d;for(let b=0;b<m.count;b++){for(let S=0;S<9&&(x.randomDirection(),!e.isSea(x));S++);m.setXYZ(b,x.x,x.y,x.z)}m.needsUpdate=!0},y=m=>{for(let x of[s,l,u])x&&(x.visible=m)};return{get parts(){return s||p(),[s,l,u]},get p(){return i},set p(m){i=m},update(m,x,b){let S=o.atmoK*(t.airK??1)<.14&&h()&&o.phase==="alive"&&!(t.Freeze&&t.Freeze.on),E=i;if(S?i=Math.min(1,i+m/WC):i>0&&(o.atmoK*(t.airK??1)>.45||!h())&&(i=Math.max(0,i-m/12)),!i&&!E)return;S&&c<1&&(c=1,xp.boil(t)),i>=1&&c<2&&(c=2,xp.still(t)),i||(c=0);let w=S?q(0,.07,i)*(1-q(.55,.85,i)):0,k=q(.28,1,i);if(n.uVac.value.set(w,k),o.phase==="gone"){y(!1);return}s||p(),v||g(),r.uT.value=F.t%5e3,r.uB.value=w,r.uY.value=k,r.uPx.value=x,s.visible=S&&i<1,l.visible=w>.01;let O=t.eye.length()-6371,V=b&&S?q(.12,.35,i)*(1-q(.94,1,i))*(1-q(8,26,O)):0;if(r.uF.value=V*.8,u.visible=V>.01,u.visible){let M=.17/t.s,T=r.uUp.value.copy(t.eye).normalize();f+=m*.0055/t.s;let A=r.uW.value.copy(t.eye).addScaledVector(T,f).divideScalar(M);A.set(A.x-Math.floor(A.x),A.y-Math.floor(A.y),A.z-Math.floor(A.z))}},clear(){i=0,c=0,n.uVac.value.set(0,0),y(!1)}}}import*as ln from"three";var Wy={layer(){}},KC=[1,.95,.75,.35,.1],jC=5.2;function kR(e){let{B:t,group:a,items:o,state:n,orbit:r,Earth:s,Ship:l,Billow:u,Embers:i}=e,c=null,f=0,h=null,p={uPeel:{value:0},uFr:{value:new ln.Vector4(1,0,0,0)},uGo:{value:0},uGrown:{value:1},uGsN:{value:0},uOff:{value:new d}},v=new d,g=new d,y=new d;function m(){let S=$?128:192,E=S/2,w=[],k=[],O=[];for(let M=0;M<=E;M++)for(let T=0;T<=S;T++){let A=T/S,C=(M/E-.5)*Math.PI,N=(A-.5)*6.283185307;w.push(Math.cos(C)*Math.cos(N),Math.cos(C)*Math.sin(N),Math.sin(C)),k.push(A,M/E)}for(let M=0;M<E;M++)for(let T=0;T<S;T++){let A=M*(S+1)+T,C=A+S+1;O.push(A,A+1,C,C,A+1,C+1)}let V=new ln.BufferGeometry;V.setAttribute("position",new ln.Float32BufferAttribute(w,3)),V.setAttribute("uv",new ln.Float32BufferAttribute(k,2)),V.setIndex(O),c=new ln.Mesh(V,new ln.ShaderMaterial({side:ln.DoubleSide,uniforms:{...s.U,...p},vertexShader:ve+`
uniform vec4 uFr;
uniform float uGo;
varying vec2 vUv;
varying vec3 vU, vV;
varying float vA;
void main(){
  vUv=uv;
  vU=position;
  float d=acos(clamp(dot(position,uFr.xyz),-1.0,1.0)), a=uFr.w-d;
  vA=a;
  float up_=max(a+0.25,0.0);
  float e=uGo*0.10+0.55*up_*up_+0.10*up_;
  vec3 away=normalize(position-uFr.xyz*0.75*exp(-d*1.5));
  vec3 p=position*(1.0+e)+(away-position)*up_*0.35;
  vec4 w=modelMatrix*vec4(p*${6371}.0,1.0);
  vV=(cameraPosition-w.xyz)*mat3(modelMatrix);
  gl_Position=projectionMatrix*viewMatrix*w;`+le+"}",fragmentShader:xe+s.GROUND_GLSL+`
uniform vec4 uFr;
uniform float uGo;
varying vec2 vUv;
varying vec3 vU, vV;
varying float vA;
void main(){
  vec3 up=normalize(vU);
  vec3 e1=normalize(cross(uFr.xyz,abs(uFr.z)<0.9 ? vec3(0.0,0.0,1.0) : vec3(1.0,0.0,0.0))), e2=cross(uFr.xyz,e1);
  float an=atan(dot(up,e2),dot(up,e1)), d=acos(clamp(dot(up,uFr.xyz),-1.0,1.0));
        vec3 q=vec3(cos(an),sin(an),0.0)*3.2+vec3(0.0,0.0,d*1.6);
        float str=vno(q*1.7+uGo)*0.45+vno(q*5.1)*0.28+vno(up*31.0)*0.17+vno(up*94.0)*0.10;
        float k=vA*0.95+0.10;
        float cut=str-k*0.62-0.06;
        if(cut<0.0) discard;   // it tears along lines that run away from the hit
        `+de+`
 vec3 V=normalize(vV);
 vec3 c=shadeGround(vUv,up*(dot(up,V)<0.0 ? 1.0 : 1.0),up,up*${6371}.0,0.0,16000.0,V,0.0,0.0);
 if(dot(up,V)<0.0) c*=vec3(0.42,0.30,0.24);
 float ed=smoothstep(0.075,0.0,cut)*smoothstep(-0.05,0.15,vA);
 c=mix(c,c*0.35,ed*0.6);
 emit(c,mix(vec3(1.5,0.30,0.04),vec3(3.0,1.5,0.5),ed*ed)*ed*ed*1.1*exp(-uGo*0.22));
 gl_FragColor=vec4(c*exp(-max(uGo-3.5,0.0)*0.35),1.0+gEm);
 }`})),c.frustumCulled=!1,c.visible=!1,a.add(c)}function x(S){let E=t.s;return t.s=t.s0*Ox[S],t.R=6371*t.s,r.dist*=E/t.s,t.airK=KC[S],s.U.uPeel.value=S,t.peeled=S,t.Gas&&t.Gas.clear(),t.Waves.clear(),E/t.s}return{get part(){return c||m(),c},get layer(){return f},get busy(){return!!h},hit(S){if(h||n.phase!=="alive")return!0;if(f>=4)return!1;c||m();let E=h={t:0,d:S.clone(),n:0};p.uPeel.value=f;let w=l.at===t&&l.alt<t.R*.02,k=x(++f);return w&&(l.landed=!1),p.uFr.value.set(S.x,S.y,S.z,0),p.uGo.value=0,c.visible=!0,t.Waves.pulse(v.copy(S).multiplyScalar(6371*k),1.35),n.shake=Math.max(n.shake,1.3),Wy.layer(t,f,Vx[f]),e.hurt(f),o.push({update(O){if(h!==E)return!1;E.t+=O;let V=E.t,M=V/jC,T=.12+3.3*(.3*M+.7*M*M);if(p.uFr.value.w=T,p.uGo.value=V,c.position.copy(t.eye).negate(),c.scale.setScalar(k),n.phase==="gone")return c.visible=!1,h=null,!1;if(n.shake=Math.max(n.shake,.5*Math.exp(-V/3)),V>4.5&&t.watched&&r.dist>6371*3.5&&(r.dist+=(6371*3.5-r.dist)*(1-Math.exp(-O*.55))),M<1.05)for(E.n+=O*($?26:48);E.n>=1;){E.n-=1;let A=L(T-D(0,.22),.02,3.1);v.set(S.y,-S.x,.13).cross(S).normalize().applyAxisAngle(S,Math.random()*6.2832),g.crossVectors(S,v).normalize(),y.copy(S).applyAxisAngle(g,A);let C=k*(1.02+.1*Math.random());u.add(v.copy(y).multiplyScalar(6371*C),g.copy(y).multiplyScalar(D(500,1500)).addScaledVector(S,-350),6371*.05*k,6371*D(.09,.2)*k,D(1.6,3.4),D(.55,1.05),Math.random()<.4?1.8:0,1),Math.random()<.5&&i.add(v,g.copy(y).multiplyScalar(D(400,1900)),D(60,150),D(1.6,4))}if(V>9.5)return c.visible=!1,h=null,!1}}),!0},clear(){h=null,c&&(c.visible=!1),f&&(f=0,x(0),r.dist=Math.max(r.dist,6371*2.8))}}}import*as Nn from"three";function AR(e){let t=$?520:1300,a=new Float32Array(t*3),o=new Float32Array(t*3),n=new Float32Array(t).fill(9),r=new Float32Array(t).fill(1),s=new Float32Array(t*3),l=new Float32Array(t*3),u=new Float32Array(t),i=Float32Array.from({length:t},()=>Math.random()),c=new Nn.BufferGeometry;c.setAttribute("position",new Nn.BufferAttribute(s,3).setUsage(Nn.DynamicDrawUsage)),c.setAttribute("aA",new Nn.BufferAttribute(l,3).setUsage(Nn.DynamicDrawUsage)),c.setDrawRange(0,0);let f=new Nn.ShaderMaterial({uniforms:{uPx:{value:900}},transparent:!0,depthWrite:!1,...n0,vertexShader:ve+`
attribute vec3 aA;
uniform float uPx;
varying vec2 vA;
void main(){
  vec4 mv=modelViewMatrix*vec4(position,1.0);
  gl_Position=projectionMatrix*mv;
  float px=aA.x*uPx/max(-mv.z,1e-3);
  vA=vec2(aA.y,aA.z*min(1.0,px/1.3)*(1.0-smoothstep(14.0,40.0,px)));
  gl_PointSize=clamp(px,2.2,18.0);`+le+"}",fragmentShader:xe+"varying vec2 vA; void main(){ "+de+` float d=length(gl_PointCoord*2.0-1.0), k=smoothstep(1.0,0.1,d); if(k<0.01) discard;
    vec3 c=mix(vec3(1.3,0.10,0.01),vec3(4.2,1.25,0.16),smoothstep(0.15,0.65,vA.x));
    c=mix(c,vec3(6.5,4.0,1.5),smoothstep(0.75,1.0,vA.x)*k);
    gl_FragColor=vec4(c*k*vA.y*1.5,1.0);
    }`}),h=new Nn.Points(c,f);h.frustumCulled=!1,h.renderOrder=8,h.visible=!1;let p=0;return{mesh:h,add(v,g,y,m){let x=p,b=x*3;p=(x+1)%t,a[b]=v.x,a[b+1]=v.y,a[b+2]=v.z,o[b]=g.x,o[b+1]=g.y,o[b+2]=g.z,n[x]=0,r[x]=m,i[x]=Math.random(),l[b]=0,u[x]=y},update(v,g,y){f.uniforms.uPx.value=y;let m=0,x=Math.exp(-v*.28);for(let b=0;b<t;b++){if(n[b]>=1||(n[b]+=v/r[b],n[b]>=1))continue;let S=b*3,E=i[b]*40,w=95*v;o[S]=o[S]*x+Math.sin(a[S+1]*.0011+g*1.3+E)*w,o[S+1]=o[S+1]*x+Math.sin(a[S+2]*.0012-g*1.1+E*1.7)*w,o[S+2]=o[S+2]*x+Math.sin(a[S]*.001+g*.9+E*.6)*w,a[S]+=o[S]*v,a[S+1]+=o[S+1]*v,a[S+2]+=o[S+2]*v;let k=m*3,O=n[b];s[k]=a[S]-e.x,s[k+1]=a[S+1]-e.y,s[k+2]=a[S+2]-e.z,l[k]=u[b],l[k+1]=1-O,l[k+2]=Math.min(1,O*14)*Math.min(1,(1-O)*3)*(.65+.35*Math.sin(g*(9+i[b]*14)+E)),m++}c.setDrawRange(0,m),h.visible=m>0,m&&(c.attributes.position.needsUpdate=!0,c.attributes.aA.needsUpdate=!0)},clear(){n.fill(9),c.setDrawRange(0,0),h.visible=!1},get live(){return c.drawRange.count}}}import*as O0 from"three";function LR(e,t,a,o){let{pos:n,nv:r}=e,s=e.m.geometry.attributes,l=s.normal.array,u=s.aSkin.array,i=t.length()||1,c=t.x/i,f=t.y/i,h=t.z/i,p=a*a,v=!1,g=!1;for(let y=0;y<r;y+=3){let m=!1;for(let C=0;C<3;C++){let N=(y+C)*3,G=n[N],B=n[N+1],Y=n[N+2],ie=(G-t.x)**2+(B-t.y)**2+(Y-t.z)**2;if(ie>=p)continue;let ne=Math.sin(G*12.9898+B*78.233+Y*37.719)*43758.5453,_=o*(1-ie/p)*(.35+.95*(ne-Math.floor(ne)));n[N]-=c*_,n[N+1]-=f*_,n[N+2]-=h*_,m=!0,u[y+C]>=1&&(u[y+C]+=_/6371,g=!0)}if(!m)continue;v=!0;let x=y*3,b=n[x+3]-n[x],S=n[x+4]-n[x+1],E=n[x+5]-n[x+2],w=n[x+6]-n[x],k=n[x+7]-n[x+1],O=n[x+8]-n[x+2],V=S*O-E*k,M=E*w-b*O,T=b*k-S*w,A=Math.hypot(V,M,T)||1;for(let C=0;C<9;C+=3)l[x+C]=V/A,l[x+C+1]=M/A,l[x+C+2]=T/A}return v&&(s.position.needsUpdate=s.normal.needsUpdate=!0,g&&(s.aSkin.needsUpdate=!0)),v}function jy(e,t,a,o){let{pos:n,nv:r}=e,s=a*a,l=!1;for(let u=0;u<r*3;u+=9){if(Yv.fromArray(n,u),Yv.distanceToSquared(t)>(a+2600)**2)continue;zR.set(Yv,PR.fromArray(n,u+3),OR.fromArray(n,u+6)),zR.closestPointToPoint(t,gp);let i=gp.distanceToSquared(t);i<s&&(s=i,o.copy(gp),l=!0)}return l?o:null}function _R(e,t){let{pos:a,nv:o}=e,n=1/0;for(let r=0;r<o*3;r+=9)t.intersectTriangle(Yv.fromArray(a,r),PR.fromArray(a,r+3),OR.fromArray(a,r+6),!1,gp)&&(n=Math.min(n,gp.distanceTo(t.origin)));return n}var Yv=new d,PR=new d,OR=new d,gp=new d,zR=new O0.Triangle,al=$?380:700,Af=class{constructor(t,a,o,n=1){this.eye=o,this.group=t,this.i=0,this.p=new Float32Array(al*3),this.w=new Float32Array(al*3),this.v=new Float32Array(al*3),this.a=new Float32Array(al*3),this.age=new Float32Array(al).fill(9),this.sz=new Float32Array(al);let r=this.g=new O0.BufferGeometry;r.setAttribute("position",new O0.BufferAttribute(this.p,3).setUsage(O0.DynamicDrawUsage)),r.setAttribute("aA",new O0.BufferAttribute(this.a,3).setUsage(O0.DynamicDrawUsage)),this.m=new O0.Points(r,new O0.ShaderMaterial({uniforms:{uSun:{value:a.value},uPx:{value:900*n},uIce:{value:0}},transparent:!0,depthWrite:!1,vertexShader:ve+`
attribute vec3 aA;
uniform float uPx;
varying vec2 vK;
void main(){
  vK=aA.yz;
  vec4 mv=modelViewMatrix*vec4(position,1.0);
  gl_Position=projectionMatrix*mv;
  gl_PointSize=aA.y>0.0 ? clamp(aA.x*uPx/max(-mv.z,1.0),0.0,220.0) : 0.0;`+le+"}",fragmentShader:xe+`
varying vec2 vK;
uniform float uIce;
float h(vec2 p){
  return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);
}
float vn(vec2 p){
  vec2 i=floor(p), f=fract(p);
  f=f*f*(3.0-2.0*f);
  return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);
}
void main(){ `+de+`
 vec2 c=gl_PointCoord*2.0-1.0;
 float n=vn(c*2.6+vK.y*40.0)*0.6+vn(c*6.0+vK.y*70.0)*0.4, a=smoothstep(1.0,0.15,length(c)+(n-0.5)*0.7)*vK.x;
 if(a<0.004) discard;
 gl_FragColor=vec4(mix(mix(vec3(0.09,0.075,0.064),vec3(0.40,0.34,0.29),n),mix(vec3(0.34,0.46,0.56),vec3(0.82,0.90,0.96),n),uIce),a);
 }`})),this.m.frustumCulled=!1,this.m.renderOrder=7,t.add(this.m)}puff(t,a,o){let n=this.i;this.i=(n+1)%al,this.w.set([t.x,t.y,t.z],n*3),this.v.set([a.x,a.y,a.z],n*3),this.age[n]=0,this.sz[n]=o,this.a[n*3+2]=Math.random()}update(t){let{w:a,v:o,p:n,a:r,age:s,sz:l,eye:u}=this;for(let i=0;i<al;i++){let c=i*3;if(s[i]>=1){r[c+1]=0;continue}s[i]+=t/2.4;let f=Math.min(1,s[i]);for(let h=0;h<3;h++)a[c+h]+=o[c+h]*t;n[c]=a[c]-u.x,n[c+1]=a[c+1]-u.y,n[c+2]=a[c+2]-u.z,r[c]=l[i]*(1+2.6*Math.sqrt(f)),r[c+1]=.62*(1-f)*(1-f)*Math.min(1,f*12)}this.g.attributes.position.needsUpdate=this.g.attributes.aA.needsUpdate=!0}dispose(){this.group.remove(this.m),this.g.dispose(),this.m.material.dispose()}},HR=[5,5,5,5,7,7,7,6,6,4,4,1,1,0,0,2,3],$C=$?320:640,Ky=4,CR=new O0.ShaderMaterial({uniforms:{tRock:ma,...ar,uSun:{value:new d(1,0,0)}},vertexShader:ve+Gc+`attribute float aHeat, aKind; uniform vec3 uSun; varying vec3 vO, vNo, vVo, vLo; varying float vHeat, vKind;
void main(){
  vO=position+aKind*3.7;
  vNo=normal;
  vHeat=aHeat;
  vKind=aKind;
  mat4 M=modelMatrix*instanceMatrix;
  mat3 M3=mat3(M);
  vec4 wp4=M*vec4(position,1.0);
  vSh=(uShM*wp4).xyz;
  vVo=(cameraPosition-wp4.xyz)*M3;
  vLo=uSun*M3;
  gl_Position=projectionMatrix*viewMatrix*M*vec4(position,1.0);`+le+"}",fragmentShader:xe+_o+Uc+`varying vec3 vO, vNo, vVo, vLo; varying float vHeat, vKind;
void main(){ `+de+`
 vec3 Vo=normalize(vVo), Lo=normalize(vLo);
 float layer=floor(vKind+0.5);
 Rk rk=rkMat(vO,normalize(vNo),Vo,Lo,layer,0.7,0.075);
 rk.sh*=sunShade();
  if(vHeat<-0.5){
    vec3 Hv=normalize(Vo+Lo);
    float d=max(dot(rk.n,Lo),0.0)*rk.sh;
    gl_FragColor=vec4(mix(vec3(0.16,0.34,0.46),vec3(0.72,0.84,0.92),rk.h)*(d*1.7+0.04)+vec3(1.0)*pow(max(dot(rk.n,Hv),0.0),60.0)*2.2*rk.sh,1.0);
    return;
  }
  // broken ice
  gl_FragColor=vec4(rockLit(rk,Vo,Lo,layer,clamp(0.3+vHeat,0.0,1.0),0.1)+vec3(1.6,0.4,0.05)*vHeat*(1.0-rk.h)*step(1.5,layer),1.0); }`}),FR=new O0.Matrix4,DR=new O0.Quaternion,ol=new d,QC=new d,zf=class{constructor(t,a,o,n,r=$C){this.eye=n;let s=r/Ky;this.cap=r,this.life=new Float32Array(r).fill(1e9),this.onEnd=null,CR.uniforms.uSun=o,this.group=t,this.next=0,this.live=0,this.p=new Float32Array(r*3),this.v=new Float32Array(r*3),this.ax=new Float32Array(r*3),this.ang=new Float32Array(r),this.w=new Float32Array(r),this.size=new Float32Array(r),this.heat=new Float32Array(r),this.kind=Float32Array.from({length:r},()=>HR[Math.random()*HR.length|0]),this.meshes=[],this.small=[];for(let l=0;l<Ky;l++)for(let u of[!0,!1]){let i=zn({form:"boulder",curve:1,seed:301+l*53,size:2,detail:u?$?7:9:$?3:4,facets:9+l*2,cut:.6,sharp:.8,lumps:.5,rough:.5,elong:.1+.15*l,flat:.1*l}),c=new O0.BufferGeometry;c.setAttribute("position",new O0.BufferAttribute(i.position,3)),c.setAttribute("normal",new O0.BufferAttribute(i.normal,3)),c.setIndex(new O0.BufferAttribute(i.index,1));for(let h of["aHeat","aKind"]){let p=new O0.InstancedBufferAttribute(new Float32Array(s),1);p.setUsage(O0.DynamicDrawUsage),c.setAttribute(h,p)}let f=new O0.InstancedMesh(c,CR,s);f.frustumCulled=!1,f.instanceMatrix.setUsage(O0.DynamicDrawUsage),f.instanceMatrix.array.fill(0),f.count=1,t.add(f),(u?this.meshes:this.small).push(f)}}spawn(t,a,o,n=0,r=1e9){let s=this.cap,l=this.next;this.next=(l+1)%s,this.live=Math.min(s,this.live+1),this.life[l]=r,this.iced&&(n=-1),this.p.set([t.x,t.y,t.z],l*3),this.v.set([a.x,a.y,a.z],l*3),ol.randomDirection(),this.ax.set([ol.x,ol.y,ol.z],l*3),this.ang[l]=Math.random()*6,this.w[l]=.2+Math.random()*1.6,this.size[l]=o,this.heat[l]=n}update(t,a,o){let{p:n,v:r,ax:s,ang:l,w:u,size:i,heat:c,life:f,eye:h}=this,p=typeof o=="function",v=[...this.meshes,...this.small];for(let g of v)g.count=0;for(let g=0;g<this.cap;g++){if(!(i[g]>0))continue;let y=g*3,m=g%Ky;{let E=n[y],w=n[y+1],k=n[y+2],O=E*E+w*w+k*k,V=Math.sqrt(O);if(f[g]<1e8&&(f[g]-=t)<=0)this.onEnd&&this.onEnd(g),i[g]=0;else if(p?V<6371*1.01&&V<o(E/V,w/V,k/V):V<o)this.onSwallow&&!p&&this.onSwallow(g),i[g]=0;else{let M=-a/(O*V)*t;r[y]+=E*M,r[y+1]+=w*M,r[y+2]+=k*M,n[y]+=r[y]*t,n[y+1]+=r[y+1]*t,n[y+2]+=r[y+2]*t,l[g]+=u[g]*t,c[g]>0&&(c[g]=Math.max(0,c[g]-t*.12))}}let x=i[g]*(f[g]<.5?f[g]*2:1);if(!(x>0))continue;DR.setFromAxisAngle(ol.set(s[y],s[y+1],s[y+2]),l[g]),ol.set(n[y]-h.x,n[y+1]-h.y,n[y+2]-h.z);let b=(x>ol.length()*.02?this.meshes:this.small)[m],S=b.count++;FR.compose(ol,DR,QC.setScalar(x)),b.setMatrixAt(S,FR),b.geometry.attributes.aHeat.array[S]=c[g],b.geometry.attributes.aKind.array[S]=this.kind[g]}for(let g of v)if(g.visible=g.count>0,!!g.count)for(let[y,m]of[[g.instanceMatrix,16],[g.geometry.attributes.aHeat,1],[g.geometry.attributes.aKind,1]])y.clearUpdateRanges(),y.addUpdateRange(0,g.count*m),y.needsUpdate=!0}dispose(){for(let t of[...this.meshes,...this.small])this.group.remove(t),t.geometry.dispose(),t.dispose();this.meshes=[],this.small=[]}};function VR(e){let{eye:t,state:a,Deform:o,Fire:n,Weather:r,Lava:s}=e,l=e.ground,u=nR(t),i=uR(e),c=cR(e),f=gE(e.eye),h=AR(e.eye),p=YT(e.eye),v=6371+e.top,g=new ct.Group;g.scale.setScalar(e.s);let y=e.name==="comet"?3:1,m={yaw:0,pitch:.3,dist:6371*3.4*y,q:new ct.Quaternion},x=new d,b=new d,S=new ct.Matrix4,E=[],w=(z,I)=>z.position.subVectors(I,t),k=jT(),O=$T(),V=new ct.DirectionalLight(16773341,3);e.first&&(e.lamps=[V,V.target,new ct.AmbientLight(3359846,.6)]);let M=new ct.Quaternion;function T(z){m.pitch=L(m.pitch,-1.45,1.45),m.dist=L(m.dist,6371*1.25,6371*118);let I=Math.cos(m.pitch);if(x.set(Math.cos(m.yaw)*I,Math.sin(m.yaw)*I,Math.sin(m.pitch)).multiplyScalar(m.dist),y>1){let U=Math.max(m.dist,6371*1.3+l.groundAt(b.copy(x).normalize()));m.dist=U,x.setLength(U)}e.setEye(x),z.quaternion.setFromRotationMatrix(S.lookAt(x,b.set(0,0,0),b.set(0,0,1))),M.copy(z.quaternion),e.first||z.quaternion.premultiply(e.Q)}function A(z){let I=z.clone().normalize();m.yaw=Math.atan2(I.y,I.x)+.5,m.pitch=L(Math.asin(I.z)*.6+.15,-1,1),m.dist=6371*3.4*y}let C=(z,I,U)=>6371+l.heightAt(z,I,U,.05);function N(z,I){if(I=e.inw(I),a.phase==="gone"||a.phase==="cut")return null;let U=v,ge=z.dot(I),he=ge*ge-z.lengthSq()+U*U;if(he<0)return null;let ue=-ge+Math.sqrt(he),ce=Math.max(0,-ge-Math.sqrt(he)),De=ce;if(ue<0)return null;let ze=new d,nt=pt=>{ze.copy(z).addScaledVector(I,pt);let It=ze.length()||1;return It-C(ze.x/It,ze.y/It,ze.z/It)};for(let pt=0;pt<260&&ce<=ue;pt++){let It=nt(ce);if(It<=0){let Jt=De,Ut=ce;for(let C0=0;C0<10;C0++){let oo=(Jt+Ut)/2;nt(oo)>0?Jt=oo:Ut=oo}return nt(Ut),ze.normalize()}De=ce,ce+=Math.max(6,It*.35)}return null}function G(z,I){let U=z.length();if(U-I>v&&!Ee.length)return null;if(B.copy(z).divideScalar(U),Ee.length&&He(B)&&U-I<Ot)return B.clone();if(U-I>v)return null;if(U-I*.6<6371+l.groundAt(B))return B.clone();Y.set(B.y,-B.x,.1).cross(B).normalize();for(let ge=0;ge<6;ge++){ie.copy(Y).applyAxisAngle(B,ge*1.0472).multiplyScalar(I*.8).add(z);let he=ie.length();if(ie.divideScalar(he),he<6371+l.groundAt(ie))return ie.clone()}return null}let B=new d,Y=new d,ie=new d,ne=z=>z.clone().multiplyScalar(6371+l.groundAt(z));function _(z,I){let U=ne(I);if(!o.tunnels.length||o.inTunnel(te.copy(U).setLength(Math.min(U.length(),6371*.5)))<0)return U;let ge=U.clone().sub(z).normalize(),he=U.clone();for(let ue=0;ue<260;ue++){he.addScaledVector(ge,60);let ce=he.length();if(ce>6571)return he.addScaledVector(ge,6371*5);if(!(o.inTunnel(he)>=0)&&ce<6371+l.groundAt(te.copy(he).divideScalar(ce)))return he}return he}function P(z,I){let U=z.distanceTo(I);for(let ge=1;ge<=34;ge++){let he=40+(ge/34)**1.6*Math.min(U,6371*2.2);if(he>=U)break;te.copy(I).lerp(z,he/U);let ue=te.length();if(!(ue>v)&&!(o.inTunnel(te)>=0)&&ue<6371+l.groundAt(te.divideScalar(ue))-25)return!1}return!0}let te=new d,X=new d,J=e,ae=5;e.gas||(o.extra=(z,I,U,ge,he)=>n.meltAt(z,I,U,ge,he)),e.gas?xE(e):n.onMelt=(z,I)=>{o.melted=!0,o.maxCut=Math.max(o.maxCut,120),l.invalidate(x.set(z.x,z.y,z.z),I)};function re(z,I=K){if(a.phase==="alive"){if(Kn.brittle){Kn.hit(I,z);return}a.integ=Math.max(0,a.integ-z/ae),a.integ<1e-6&&(a.integ=0,a.phase="cracking",Rt=-(p0=5.2*(1-.5*Math.min(1,n.burning))),n.eat=!1,_t||Mh())}}function oe(z,I,U=[1,.42,.1],ge=.8,he=I*.1){e.Waves.hit(z,he/6371,Math.min(3,I/6371),ge,U,1)}function pe(z,I,U=1){let ge=ne(z),he=Math.max(ge.distanceTo(t)-I,I*.5),ue=ge.dot(x.copy(t).sub(ge))<0?.45:1;e.Waves.pulse(ge,Math.min(1.05,Math.pow(I/he*7.5,.6))*(I/he<.004?0:1)*U*ue)}function ye(z,I){f.hit(ne(z),z,I,L(.55+I/900,.55,1.5))}let ke=new d,$e=new d,Ce=new d;function kt(z,I){ke.set(.31,.74,.59).cross(z),ke.lengthSq()<1e-4&&ke.set(1,0,0).cross(z),ke.normalize(),$e.crossVectors(z,ke);let U=5+Math.floor(D(0,4)),ge=I/6371,he=D(0,6.283),ue=0;for(let ce=0;ce<U;ce++){let De=he+(ce+D(-.32,.32))*6.283/U,ze=D(2.6,5),nt=Math.cos(De),pt=Math.sin(De),It=Jt=>{let Ut=Math.min(ge*Jt,1.5);return Ce.copy(z).multiplyScalar(Math.cos(Ut)).addScaledVector(ke,nt*Math.sin(Ut)).addScaledVector($e,pt*Math.sin(Ut)).normalize()};for(let Jt=1.25;Jt<ze;Jt+=.3)l.scarAt(It(Jt+D(-.05,.05)),I*D(.22,.34)*(1-.5*Jt/ze),0,.9*(1-.6*Jt/ze));for(let Jt=D(1.7,2.2);Jt<ze;Jt+=D(.55,.95)){let Ut=I*D(.11,.2)*(1-.45*Jt/ze),C0=It(Jt).clone();He(C0)||(o.add(C0,Ut,Ut*.3,a.t).sea=l.isSea(C0),l.scarAt(C0,Ut*1.5,.55,1),ue++)}}return ue}function Ne(z,I,U,ge=I*.2,he=!1,ue=!1){if(Kn.brittle&&I>30&&!He(z)){Kn.hit(z,1);return}if(He(z)){Ge(z);return}if(a.phase==="gone")return;K.copy(z);let ce=z;if(ed(e,z,I*.5),l.blackout(z,L(I*7+450,500,4200)),he){let pt=o.sample(z.x,z.y,z.z,Le).cut;pt>250&&(ce=Re(z,I*D(.45,.8)/6371),I*=D(.7,1.05),ge*=L(1-pt/5200,.05,1))}let De=o.add(ce,I,ge,a.t,!1,he);!he&&!De.through&&o.sample(z.x,z.y,z.z,Le).cut>6371*.95&&o.dig(De,6371*2,a.t),De.sea=l.isSea(z),De.through&&!De.tube&&(De.tube=!0,l.addTunnel(De)),I>30&&(o.mold(ce,I*2.2,ge*.35,a.t).sea=De.sea);let ze=0;if(!he&&!ue&&!e.gas&&I>=150&&I<=1e3&&!De.through&&o.list.length<420&&(ze=kt(ce,I)),e.Sea.hit(ce,I),!ue&&I>20){let pt=520*Math.pow(I/100,.42);if(p.spark(ne(ce),ce,Math.min(150,16+I*.2),pt,{size:L(9+I*.035,9,34),life:1.9,wide:1.05,g:pt*.9}),!$n){let It=ne(ce).addScaledVector(ce,I*.4),Jt=L(I*4.2,260,3e3),Ut=Math.random(),C0=0;E.push({update(oo){if(C0+=oo/.42,C0>=1)return!1;let jn=(1-C0)*(1-C0);p.flare(0,It,Jt*(.45+.55*Math.sqrt(C0)),[1,.42,.08],jn,0,Ut),p.flare(0,It,Jt*.5*(.5+.5*C0),[1,.75,.35],jn,0,Ut+.4)}})}}if(I>.8&&e.Lava.hit(ce,I,he?1.2:1),l.invalidate(ce,I*(I>545||ze?5.3:3.7)/6371),n.ignite(z,Math.max(.03,I*1.5/6371),1,a.t),he?n.bleed(ce,I*1.3/6371,1.5,a.t,{fuel:4,sea:!0,tau:11}):I>25&&n.bleed(ce,I*1.3/6371,.05+I*3.6/6371,a.t,{fuel:1.5+I/400,tau:5+I/130}),I>30&&(l.scarAt(z,I,1,1),l.scarAt(z,I*2.2,.35,.5)),I>640&&!ue&&s4.start(z,I),ye(z,I*1.3),oe(z,he?6371*3:I*9,void 0,he?1.3:L(.45+I/700,0,1.1),I*.8),r.hit(z,I),pe(z,I),e.gas)for(let pt=0;pt<14;pt++){let It=b.randomDirection().addScaledVector(z,.9).normalize();f.add(x.copy(ne(z)).addScaledVector(It,I*.5),vo.copy(It).multiplyScalar(D(160,620)),I*.12,I*D(.25,.6),D(1.6,3.6),D(.35,.9),1.1,D(.5,1.3))}else if(I>30&&a.phase==="alive"){let pt=Mr(),It=Math.min($?14:26,6+I/25);for(let Jt=0;Jt<It;Jt++){let Ut=b.randomDirection().addScaledVector(z,1.1).normalize();pt.spawn(x.copy(z).multiplyScalar(6391+Math.max(-6371*.9,l.groundAt(z))).addScaledVector(Ut,I*.5),vo.copy(Ut).multiplyScalar(D(90,330)),Math.min(210,I*D(.07,.24)),1)}}let nt=L(1-(t.distanceTo(ne(z))-I)/(I*40+200),0,1);a.shake=Math.max(a.shake,.7*nt),re(U)}let Dt={laser:{col:[6,1.2,.5],w:1,r:150,dig:1100,mold:130,fire:.06,hurt:.02},powerful:{col:[6,3,.7],w:1.9,r:250,dig:1300,mold:210,fire:.09,hurt:.033},mega:{col:[6,4,1.6],w:3.2,r:380,dig:1500,mold:300,fire:.13,hurt:.05},cryo:{col:[1.6,4,6],w:1.4,r:170,dig:0,mold:70,cold:!0,hurt:.01},arc:{col:[1.8,3,6],w:.8,r:90,dig:0,mold:420,fire:.04,hurt:.02,jag:.09}},Ot=6371*1.06,Ee=[],He=z=>Ee.some(I=>!I.dir||I.dir.dot(z)>I.cos);function Ge(z){let I=z.clone().multiplyScalar(Ot*1.002);p.spark(I,z,26,900,{col:[.35,.8,1],cold:!0,size:13,life:.8,wide:1.6});for(let ue=0;ue<3;ue++)p.crawl(z,Ot*1.003,.16,12,[.35,.8,1],.4,Ot*1.003);let U=new ct.Mesh(new ct.RingGeometry(.9,1,64),Yi(1.2,3.4,5));U.quaternion.setFromUnitVectors(new d(0,0,1),z),g.add(U);let ge=z.clone().multiplyScalar(Ot*1.004),he=0;E.push({update(ue){if(he+=ue/.9,U.scale.setScalar(900*(.15+he)),w(U,ge),U.material.uniforms.uK.value=(1-he)*(1-he),he>=1)return g.remove(U),!1}})}function Ye(z,I,U,ge){let he=new ct.Mesh(new ct.SphereGeometry(1,64,40,0,Math.PI*2,0,I),new ct.ShaderMaterial({uniforms:{uK:{value:0},uCol:{value:new d(...ge)},uT:{value:0},uEdge:{value:I}},transparent:!0,depthWrite:!1,...n0,side:ct.FrontSide,vertexShader:ve+`
varying vec3 vP, vN, vV;
void main(){
  vP=position;
  vN=normalMatrix*normal;
  vec4 mv=modelViewMatrix*vec4(position,1.0);
  vV=-mv.xyz;
  gl_Position=projectionMatrix*mv;`+le+"}",fragmentShader:xe+"uniform float uK, uT, uEdge; uniform vec3 uCol; varying vec3 vP, vN, vV; void main(){ "+de+` float f=1.0-abs(dot(normalize(vN),normalize(vV))), th=acos(clamp(normalize(vP).y,-1.0,1.0));
  float bands=smoothstep(0.9,1.0,abs(sin(th*26.0-uT*1.5)))*0.12, edge=uEdge<3.0 ? smoothstep(uEdge-0.05,uEdge,th) : 0.0;
  gl_FragColor=vec4(uCol*(0.05+pow(f,3.0)*0.8+bands+edge)*uK,1.0);
  }`}));he.frustumCulled=!1,he.renderOrder=5,z&&he.quaternion.setFromUnitVectors(new d(0,1,0),z),g.add(he);let ue={dir:z&&z.clone(),cos:Math.cos(I)};Ee.push(ue);let ce=0;E.push({update(De){if(ce+=De,he.position.copy(t).negate(),he.scale.setScalar(Ot),he.material.uniforms.uT.value=ce,he.material.uniforms.uK.value=Math.min(1,ce*2,Math.max(0,(U-ce)/1.5)),ce>U||a.phase!=="alive")return Ee.splice(Ee.indexOf(ue),1),g.remove(he),!1}})}function W(z,I,U,ge,he,ue){if(!$n){let Ut=Math.max(...ge);return p.bolt(z,I,U,ge.map(C0=>C0/Ut),he,ue)}let ce=new ct.Group,De=9,ze=[],nt=I.clone().sub(z),pt=nt.length();for(let Ut=0;Ut<=De;Ut++)ze.push(z.clone().addScaledVector(nt,Ut/De).addScaledVector(new d().randomDirection(),Ut&&Ut<De?pt*.06:0));let It=Yi(...ge);for(let Ut=0;Ut<De;Ut++){let C0=new ct.Mesh(Z,It),oo=ze[Ut+1].clone().sub(ze[Ut]),jn=oo.length();C0.frustumCulled=!1,C0.position.copy(ze[Ut]).addScaledVector(oo,.5).sub(z),C0.quaternion.setFromUnitVectors(new d(0,1,0),oo.normalize()),C0.scale.set(U,jn,U),ce.add(C0)}g.add(ce);let Jt=0;E.push({update(Ut){if(Jt+=Ut/he,w(ce,z),It.uniforms.uK.value=(1-Jt)*(.6+.4*Math.random()),Jt>=1)return g.remove(ce),!1}})}let Z=new ct.CylinderGeometry(1,1,1,6,1,!0);function me(z){if(!H.model)return null;let I=new ct.Group,U=aR(H.model);U.traverse(ue=>{ue.frustumCulled=!1}),U.updateMatrixWorld(!0);let ge=new ct.Box3().setFromObject(U),he=ge.getSize(new d);return I.add(U),U.position.set(0,0,0),I.scale.setScalar(z/Math.max(he.x,he.y,he.z)),U.add($m(1.6,1)),g.add(I),I}let Le={cut:0,rim:0,burn:0,r:0},_e=BT({Earth:l,Deform:o,Fire:n,Cutter:i,state:a,items:E,shielded:He,shieldHit:Ge,impactAt:Ne,planFracture:Mh,get plan(){return _t},get iced(){return ht}}),Re=(z,I)=>{let U=new d().randomDirection().cross(z).normalize();return z.clone().applyAxisAngle(U,I)},Ue=(z,I)=>E.push({update(U){if(!((z-=U)>0))return I(),!1}});function Me(z,I,U,ge,he){z.set(he),!(he<=.015)&&(w(z.mesh,I),z.mesh.quaternion.setFromUnitVectors(Fe,U),z.mesh.scale.setScalar(ge))}let Fe=new d(0,0,1),We=ZT({Energy:p,bite2:Ra,rockMat:k,group:g,B:e,Earth:l,items:E,_a:x,rel:w,_b:b,ablaze:Me,eye:t,struck:S0,state:a,touch:G,impactAt:Ne,BEAMS:Dt,shielded:He,gnd:ne,_bf:X,camQ:M,orbit:m,clearWay:P,SHIELD_R:Ot,beamEnd:_,shieldHit:Ge,HOMEW:J,shock:oe,Deform:o,Lava:s,Fire:n,Weather:r,hurt:re,later:Ue,fireball:ye,diskMat:O,_hs:Le,rubble:Mr,boom:pe,side:Re,Billow:f,bolt:W,craft:me,_be:te,shields:Ee,raiseShield:Ye,Core:u,planFracture:Mh,crackCrust:_e,get hitDir(){return K},get ball(){return Be},get smash(){return Pz},get Freeze(){return Kn},get Peel(){return ui},get Ruin(){return Sm},get _e(){return vo},get _c(){return mn},get _d(){return io},get plan(){return _t}}),Be=new ct.SphereGeometry(1,48,32);function dt(){if(ht){e.Waves.pulse(x.set(0,0,0),.8);return}if(Ie){e.Waves.pulse(x.set(0,0,0),.45);return}x.set(0,0,0),e.Waves.pulse(x,1.5),e.Waves.pulse(x,1,.5);let z=new d,I=new d,U=new d,ge=$?50:84,he=0,ue=ge,ce=(De,ze,nt,pt)=>{if(!vt||!vt.length)return;let It=vt[Math.random()*vt.length|0],Jt=null,Ut=-2;z.copy(It.off).normalize();for(let C0=0;C0<7;C0++){let oo=vt[Math.random()*vt.length|0];if(oo===It)continue;let jn=U.copy(oo.off).normalize().dot(z);jn>Ut&&jn<.995&&(Ut=jn,Jt=oo)}Jt&&z.add(U.copy(Jt.off).normalize()).normalize(),z.addScaledVector(U.randomDirection(),.12).normalize(),I.copy(z).multiplyScalar(6371*De),U.copy(z).multiplyScalar(6371*ze),nt?f.add(I,U,6371*.05,6371*D(.13,.22),D(1.3,2.4),D(.95,1.25),D(1.6,2.8),1.1,pt):f.add(I,U,6371*D(.07,.12),6371*D(.24,.42),D(2.2,4.6),D(.75,1.1),0,1.3,pt)};for(let De=0;De<ge;De++)ce(D(.8,1),De&1?D(.9,1.7):D(.35,.8),De&1,D(0,.35));E.push({update(De){for(he+=De,ue+=De*($?16:28)*Math.exp(-he/2.2);ue>=ge+1;)ue-=1,ce(D(.35,.85),D(.2,.7),Math.random()<.35,0);if(he>7)return!1}})}let lt=new ct.Mesh(new ct.SphereGeometry(1,16,12),new ct.MeshBasicMaterial({color:5111688}));lt.visible=!1,g.add(lt);function Pe(z,I){if(lt.visible=I,!I)return;let U=e.toLocal(z,mn);lt.position.subVectors(U,t),lt.scale.setScalar(lt.position.length()*.008*(1+.25*Math.sin(a.t*5)))}let Ze=fR(e,g),Ie=Ze.cold,h0=9.2;e.solid&&(e.Lava.hit=()=>{}),l.U.uCold.value=Ie?1:0;let ht=!1,p0=5.2,Rt=0,vt=null,i0=null,Lt=0,xt=null,mo=6371*22,fa=e.solid,Oa=fa?0:u.CORE_R,li=fa?0:75e7,oc=$?105:220,mn=new d;function Mr(){return xt||(xt=new zf(g,l.U.tGround,Dn,t),xt.iced=ht,xt.onEnd=z=>{l0&&l0.puff(io.fromArray(xt.p,z*3),vo.fromArray(xt.v,z*3).multiplyScalar(.8),xt.size[z]*3.2)},xt.onSwallow=z=>{if(!(a.phase!=="gone"||xt.size[z]<50)){io.fromArray(xt.p,z*3);for(let I=0;I<2;I++)h.add(io,vo.copy(io).normalize().multiplyScalar(D(80,420)).addScaledVector(mn.randomDirection(),200),D(28,60),D(.8,2.2))}}),xt}let nc=7,Em={core:0,dust:0};function us(z,I,U,ge){z.doom||(Em[U>.5?"core":"dust"]++,z.splitAt=1e9,z.doom={t:0,k:0,secs:I,hot:U,spit:0,dir:ge.clone(),D:Je()})}function x3(z){let I=0;for(let U of vt)U!==z&&!U.doom&&U.rad>=z.rad&&I++;return I<nc}function rc(z,I){let U=z.doom;if(U.t+=I,U.k=U.t/U.secs,U.k>=1)return!1;U.k>.35&&z.m.layers.disable(Ai),U.hot>.5&&U.dir.copy(z.off).normalize().negate();let ge=Ve.copy(U.dir).applyQuaternion(tt.copy(z.m.quaternion).invert()).multiplyScalar(6371/z.rad);for(U.D.set(ge.x,ge.y,ge.z,ge.dot(z.c)),z.m.scale.setScalar(1-.22*U.k*U.k),U.spit+=I*(U.hot>.5?16:26)*L(z.rad/1500,.5,2);U.spit>=1;){U.spit-=1;let he=(Math.random()*z.nv|0)*3;Ve.set(z.pos[he],z.pos[he+1],z.pos[he+2]).applyQuaternion(z.m.quaternion);let ue=ut.copy(Ve).normalize();if(Ve.add(z.off),U.hot>.5){let ce=io.copy(z.off).normalize();if(Ve.dot(ce)>u.CORE_R+z.rad*.7)continue;Ve.setLength(Math.max(Ve.length(),u.CORE_R*1.01)),f.add(Ve,vo.copy(ce).multiplyScalar(D(150,520)).addScaledVector(mn.randomDirection(),260),z.rad*.1,z.rad*D(.22,.42)+60,D(.7,1.5),D(.8,1.15),Math.random()<.4?1.3:0,1.6);for(let De=0;De<3;De++)h.add(Ve,vo.copy(ce).multiplyScalar(D(120,700)).addScaledVector(mn.randomDirection(),300),D(32,80),D(1.4,3.6))}else l0.puff(Ve,vo.copy(z.v).addScaledVector(ue,D(20,110)),z.rad*D(.16,.3)+60),m0&&Math.random()<.5&&m0.spawn(Ve,vo.copy(z.v).addScaledVector(ue,D(30,160)).addScaledVector(mn.randomDirection(),40),D(18,70),Math.max(0,.6-Lt/14),D(.6,1.6))}return!0}function Mm(){let z=this.userData.P.doom,I=t.distanceTo(this.userData.P.off)<this.userData.P.rad*1.6;this.material=z||I||o.tunnels.length?Yo:lc;let U=Yo.uniforms,ge=z?Math.max(1e-4,z.k):0;U.uGone.value!==ge&&(U.uGone.value=ge,z&&(U.uGoneHot.value=z.hot,U.uGoneD.value.copy(z.D)),Yo.uniformsNeedUpdate=lc.uniformsNeedUpdate=!0)}function sc(z){z.doom||z.gen<5&&z.part.nTri>24&&vt.length<oc&&(z.kidSites=z.gen<2?z.kidSites:null,z.splitAt=0)}function ic(z,I,U,ge,he){for(let ue=0;ue<ge;ue++){let ce=new d().randomDirection().addScaledVector(I,.3).normalize();xt.spawn(io.copy(z).addScaledVector(ce,40),vo.copy(U).addScaledVector(ce,D(40,220)),D(40,170),he,D(3.5,10))}}let io=new d,vo=new d,{chunkMat:Yo,chunkQuick:lc}=QT(l),K=new d(1,0,0),se=20,we=100;function be(z,I,U,ge){return LR(z,I,U,ge)?(z.dents.push({at:I.clone().divideScalar(6371).add(z.c),rr:U,depth:ge}),z.dents.length>40&&z.dents.shift(),!0):!1}let tt=new ct.Quaternion,Ve=new d,ut=new d,a0=(z,I,U)=>U.copy(I).sub(z.off).applyQuaternion(tt.copy(z.m.quaternion).invert());function At(z,I,U,ge){a0(z,I,Ve),jy(z,Ve,U*2,ut)&&be(z,ut,U,ge)}function S0(z,I,U,ge){if(!vt||a.phase!=="gone")return!1;for(let he of vt){if(he.doom||he.off.distanceTo(z)>he.rad+I||(a0(he,z,Ve),!jy(he,Ve,I,ut)))continue;let ue=ut.clone(),ce=ue.clone().applyQuaternion(he.m.quaternion).add(he.off),De=ce.clone().sub(he.off).normalize();be(he,ue,Math.max(500,ge*3),Math.min(he.rad*.35,ge*1.6)),he.v.addScaledVector(U,90+ge*.6),he.w=Math.min(1.2,he.w+.2),ic(ce,De,he.v,12,1),y3(ce,Math.min(900,200+ge*2));for(let ze=0;ze<5;ze++)l0.puff(ce,vo.copy(he.v).addScaledVector(De,D(30,160)).addScaledVector(io.randomDirection(),60),D(150,320));return ge>90&&sc(he),!0}return!1}function Et(z,I){if(I=e.inw(I),!vt)return null;let U=1/0,ge=new ct.Ray;for(let he of vt){if(he.doom)continue;Ve.copy(he.off).sub(z);let ue=Ve.dot(I);if(ue<0||Ve.lengthSq()-ue*ue>he.rad*he.rad)continue;a0(he,z,ge.origin),ge.direction.copy(I).applyQuaternion(tt);let ce=_R(he,ge);ce<U&&(U=ce,ya.P=he)}return U<1/0?{P:ya.P,at:z.clone().addScaledVector(I,U)}:null}let ya={P:null};function Ta(z,I=160){let U=new ct.Mesh(Iv(),k.clone());U.material.uniforms.tRock=ma,U.material.uniforms.uSun=Dn,U.material.uniforms.uHot.value=.6,U.frustumCulled=!1,U.scale.setScalar(I),g.add(U);let ge=1.1,he=t.clone().addScaledVector(new d().randomDirection(),700).addScaledVector(x.copy(z.at).sub(t).normalize(),900),ue=z.at.clone().addScaledVector(z.P.v,ge).sub(he).divideScalar(ge),ce=ue.clone().normalize(),De=0;U.material.uniforms.uVel.value.copy(ce),E.push({update(ze){De+=ze;let nt=!1,pt=Math.max(1,Math.ceil(ue.length()*ze/(I*1.5)));for(let It=0;It<pt&&!nt;It++)he.addScaledVector(ue,ze/pt),nt=S0(he,I,ce,I);if(w(U,he),U.rotateX(ze*3),nt||De>4)return g.remove(U),U.material.dispose(),!1}})}let wa=0;function Ra(z,I,U,ge){let he=Dt[U],ue=Ln[U],ce=280+he.r*(he.cold?2:2.8),De=ba.copy(z).addScaledVector(I,he.r*.25);if(p.flare(0,De,ce*(.92+.16*Math.random()),ue.col,1,0,.13),p.flare(0,De,ce*.55,ue.col2,.9,0,.61),he.cold)for(let pt=0;pt<2;pt++){let It=(a.t*.55+pt*.5)%1;p.flare(4,De,ce*(1.1+1.6*It),[.45,.8,1],.4,It,pt*.37)}wa+=ge*(he.cold?60:110+40*he.w);let ze=Math.floor(wa),nt=1e3+he.r*3;wa-=ze,ze&&(he.cold?p.spark(De,I,ze,nt*.8,{col:[.7,.93,1],cold:!0,size:14,life:1.4,wide:1.3,g:nt*.5}):U==="arc"?p.spark(De,I,ze,nt*1.2,{col:[.55,.7,1],cold:!0,size:13,life:.7,wide:1.5}):p.spark(De,I,ze,nt,{col:ue.col2,size:13+4*he.w,life:1.5,wide:.8,g:nt*.8}))}let ba=new d;function R0(z,I){z&&(z.P.burnT=(z.P.burnT||0)+I,z.P.bAcc=(z.P.bAcc||0)+I,!(z.P.bAcc<.1)&&(z.P.bAcc=0,At(z.P,z.at,520,70),l0.puff(z.at,z.P.v,160),Math.random()<.3&&ic(z.at,io.copy(z.at).sub(z.P.off).normalize(),z.P.v,2,1),z.P.burnT>2.2&&(z.P.burnT=0,sc(z.P))))}function Zt(z,I,U,ge){let he=We.beam;if(!z){he&&(he.visible=!1);return}if(!he){We.laser(new d(1,0,0),0,U,ge);return}let ue=Dt[ge],ce=t.clone().addScaledVector(x.set(0,-1,0).applyQuaternion(M),m.dist*.25),De=z.at.clone().sub(ce),ze=34*ue.w;el(cp(he,ge),ce,z.at,ze,1,t,a.t),Ra(z.at,De.normalize().negate(),ge,I),R0(z,I*ue.w)}let l0=null,m0=null,dn=0;function bh(z){dn+=z*($?135:210)*(.2+Math.exp(-Lt/18));let I=$?3:5,U=Math.min(5,dn|0);for(dn=Math.min(dn-U,5);U-- >0&&vt.length;){let ge=vt[Math.random()*vt.length|0],he=vt[Math.random()*vt.length|0];if(he.rad>ge.rad&&(ge=he),ge.doom)continue;let ue=0,ce=-1;for(let It=0;It<3;It++){let Jt=(Math.random()*ge.nv|0)*3,Ut=ge.pos[Jt]**2+ge.pos[Jt+1]**2+ge.pos[Jt+2]**2;Ut>ce&&(ce=Ut,ue=Jt)}let De=Ve.set(ge.pos[ue],ge.pos[ue+1],ge.pos[ue+2]).clone(),ze=D(22,80),nt=io.copy(De).normalize().applyQuaternion(ge.m.quaternion),pt=vo.copy(De).applyQuaternion(ge.m.quaternion).add(ge.off);m0.spawn(pt,mn.copy(ge.v).addScaledVector(nt,D(25,130)).addScaledVector(b.randomDirection(),30),ze,Math.max(0,.7-Lt/14),D(.7,1.9)),Math.random()<.5&&l0.puff(pt,mn,ze*3),I-- >0&&be(ge,De,Math.max(380,ge.rad*D(.14,.3)),ge.rad*D(.03,.085)+15)}m0.update(z,li,Oa*.97),l0.update(z)}function Yb(z,I){let U=z.jag,ge=U.nv,he=new d(U.c.x,U.c.y,U.c.z),ue=new d(U.rest.x,U.rest.y,U.rest.z),ce=U.uv;z.jag=null;let De=new ct.BufferGeometry;De.setAttribute("position",new ct.BufferAttribute(U.pos,3)),De.setAttribute("normal",new ct.BufferAttribute(U.nrm,3)),De.setAttribute("uv",new ct.BufferAttribute(ce,2)),De.setAttribute("aSkin",new ct.BufferAttribute(U.skin,1)),De.setAttribute("aQ",new ct.BufferAttribute(U.q,3)),De.setAttribute("aBurn",new ct.BufferAttribute(U.burn,1)),De.setAttribute("aTall",new ct.BufferAttribute(U.tall,1));let ze=new ct.Mesh(De,Yo);ze.frustumCulled=!1,ze.layers.enable(Ai),g.add(ze);let nt={m:ze,part:z,c:he,rest:ue,off:new d,v:new d,spin:new d().randomDirection(),w:D(.05,.4),gen:I?I.gen+1:1,splitAt:1e9,rad:U.rad,pos:U.pos,nv:ge,shed:Math.random(),safe:0,dents:[]};if(I){nt.safe=Lt+.8,ze.quaternion.copy(I.m.quaternion);let pt=he.clone().sub(I.c).multiplyScalar(6371).applyQuaternion(I.m.quaternion);nt.off.copy(I.off).add(pt),nt.v.copy(I.v).addScaledVector(pt.normalize(),D(60,260)),nt.w=I.w*D(.8,2.2)}else{nt.off.copy(he).multiplyScalar(6371);let pt=ue.clone().normalize(),It=Math.max(0,pt.dot(K));nt.v.copy(pt).multiplyScalar(D(500,1500)*(.35+ue.length())*(1+It)).addScaledVector(new d().randomDirection(),220)}if(I)for(let pt of I.dents){let It=pt.at.clone().sub(he).multiplyScalar(6371);It.length()<nt.rad+pt.rr&&be(nt,It,pt.rr,pt.depth)}return ze.position.subVectors(nt.off,t),ze.userData.P=nt,ze.onBeforeRender=Mm,De.boundingSphere=new ct.Sphere(new d,nt.rad*1.1),ze.frustumCulled=!!I,nt.dieAt=Lt+(2.2+34*nt.rad/6371)*D(.7,1.35),nt.gen<3&&z.nTri>(nt.gen===1?30:160)&&(nt.splitAt=Lt+(nt.gen===1?D(.4,2.2):D(1.2,3.6)),nt.gen>1&&g3(nt)),nt}let _t=null,Eh=null,Zb=$?.27:.18,Jb=$?.065:.045;function Mh(){let z=new ct.IcosahedronGeometry(1,$?4:6),I=z.attributes.position.array,U=I.length/9,ge=new Float32Array(U*3*v0);z.dispose();for(let ue=0;ue<U*3;ue++){let ce=I[ue*3],De=I[ue*3+1],ze=I[ue*3+2];ge.set([ce,De,ze,ce,De,ze,0,0,0,ce,De,ze],ue*v0)}let he=1+(Math.round(K.x*40)*73856093^Math.round(K.y*40)*19349663^Math.round(K.z*40)*83492791)%99991;_t={sites:null,kidsOf:null,open:new Set,idle:[],parts:null,jags:null,ver:-1,asked:-1,wait:0},i.run("plan",{soup:ge,nTri:U,hit:K.clone().multiplyScalar(.92).toArray(),seed:he,n1:Math.min(se,$?18:20),n2:we,per:5},ue=>{if(!_t)return;_t.parts=ue.parts,_t.sites=ue.sites,_t.kidsOf=ue.sites.map((ze,nt)=>ue.kids.filter(pt=>pt[3]===nt));let ce=l.U;ue.sites.forEach((ze,nt)=>ce.uS1.value[nt].set(ze[0],ze[1],ze[2])),[...ue.kids].sort((ze,nt)=>ze[3]-nt[3]).forEach((ze,nt)=>ce.uS2.value[nt].set(ze[0],ze[1],ze[2],ze[3]));let De=0;for(let ze=0;ze<20;ze++)ce.uKid.value[ze*2]=De,De+=ue.kids.filter(nt=>nt[3]===ze).length,ce.uKid.value[ze*2+1]=De;ce.uN1.value=ue.sites.length})}function e4(z){if(i.tick(),_t||Mh(),!_t.parts||(_t.wait-=z,_t.asked===o.version||_t.wait>0))return;let I=_t.asked=o.version;_t.wait=.4,i.sync(),i.run("build",{parts:_t.parts.map(U=>({soup:U.soup,nTri:U.nTri})),edge:Zb,fine:Jb},U=>{_t&&(t4(),_t.jags=U,_t.ver=I)})}function t4(){_t&&_t.ahead&&_t.ahead.forEach(z=>{z&&(g.remove(z.m),z.m.geometry.dispose())}),_t&&(_t.ahead=[])}function a4(z){let I=_t.parts[z];if(!_t.jags[z])return null;I.jag=_t.jags[z];let U=Yb(I,null);return U.kidSites=I.kidSites,g3(U),U}function o4(){if(!(!_t||!_t.jags||_t.ver!==o.version))if(_t.ahead||(_t.ahead=[]),_t.ahead.length<_t.parts.length){let z=a4(_t.ahead.length);z&&(z.m.geometry.setDrawRange(0,0),z.m.position.copy(z.off).sub(t)),_t.ahead.push(z)}else xt?l0?m0||n4():l0=new Af(g,Dn,t,e.s):Mr()}function n4(){m0=new zf(g,l.U.tGround,Dn,t,$?200:400),m0.iced=ht,m0.onEnd=z=>l0.puff(io.fromArray(m0.p,z*3),vo.fromArray(m0.v,z*3).multiplyScalar(.7),m0.size[z]*5)}let r4=()=>ht?2.9:h0,Az=()=>_t&&_t.jags&&(_t.ver===o.version||Rt>r4()+1.6);function zz(){let z=_t.ahead||[];return _t.ahead=null,_t.parts.map((I,U)=>U<z.length?(z[U]&&(z[U].m.geometry.setDrawRange(0,1/0),z[U].m.frustumCulled=!0),z[U]):a4(U)).filter(Boolean)}function g3(z){z.asked||(z.asked=!0,i.run("split",{soup:z.part.soup,nTri:z.part.nTri,c:z.c.toArray(),kidSites:z.kidSites,edge:Zb,fine:Jb},I=>{z.kids=I}))}function Hz(z){return z.kids.length<2?[z]:(g.remove(z.m),z.m.geometry.dispose(),y3(z.off,6371*.12*Math.cbrt(z.part.nTri/200)),z.kids.map(I=>Yb(I,z)))}function y3(z,I){if(Ie||ht){l0&&l0.puff(z,x.copy(z).normalize().multiplyScalar(60),I*1.6);return}f.crack(z,x.copy(z).normalize(),I)}let w3=0,Sl=0,Sh=new d,Th=new d;function Cz(z){if(Ie||ht)return;let I=1+Rt/p0;if(I<1)for(w3+=z*($?17:30);w3>=1;){w3-=1;let U=L((I-D(.04,.16))/.74,.02,1)*Math.PI,ge=Re(K,U);f.add(Sh.copy(ne(ge)).addScaledVector(ge,60),Th.copy(ge).multiplyScalar(D(180,520)).addScaledVector(io.randomDirection(),160),110,D(330,620),D(1.1,2.1),D(.7,1.05),Math.random()<.5?1.1:0,1.2)}for(Sl+=z*($?80:200)*L(I,0,1);Sl>=1;){Sl-=1;let U=Sh.randomDirection();U.angleTo(K)>I*Math.PI*1.2||(Th.copy(U).multiplyScalar(D(90,420)).addScaledVector(io.randomDirection(),120),h.add(U.multiplyScalar(6391+l.groundAt(U)),Th,D(38,95),D(2.2,5)))}}function Fz(z){if(Ie||ht)return;let I=Math.exp(-Lt/16);if(!(I<.03||!vt.length))for(Sl=Math.min(40,Sl+z*($?130:330)*I);Sl>=1;){Sl-=1;let U=vt[Math.random()*vt.length|0],ge=(Math.random()*U.nv|0)*3;Sh.set(U.pos[ge],U.pos[ge+1],U.pos[ge+2]).applyQuaternion(U.m.quaternion),Th.copy(Sh).normalize().multiplyScalar(D(40,260)).addScaledVector(io.randomDirection(),130).add(U.v),h.add(Sh.add(U.off),Th,D(32,92),D(2.5,6.5))}}function Dz(z,I){a.shake=Math.max(0,a.shake-z*1.2),i4.update(z),l.lamps(z),e.gas||E3.update(z,Rh(I),H.at===e&&a.mode==="flight");for(let U=E.length-1;U>=0;U--)E[U].update(z)===!1&&E.splice(U,1);if(V.position.copy(e.sun).multiplyScalar(10),u.tick(z),e.Waves.update(z),e.Gas&&e.Gas.update(z),l.coolScars(z),l.setHeat(o.list,a.t),a.phase!=="gone"?n.update(z,a.t):n.fade(z),f.update(z,I),p.update(z,1/Rh(I)),l.thaw(z),h.update(z,a.t,innerHeight*Math.min(devicePixelRatio,1.5)*.5*I.projectionMatrix.elements[5]*e.s),a.phase==="alive"&&(Eh=o.flood(z)),Eh)for(let U of Eh)l.invalidate(x.set(U.x,U.y,U.z),U.a*2.2);for(let U of g.children)U.material&&U.material.userData.late&&U.layers.set(rt.LAYER);if(c.update(z,I,innerHeight*Math.min(devicePixelRatio,1.5),Eh),Eh=null,xt&&a.phase!=="gone"&&xt.update(z,4e8,C),a.phase==="cracking"){if(ht)(_t&&_t.parts||Rt>0)&&(Rt||Vz(),Rt+=z),a.crack=L(.02+Rt/2.4,0,1),Kn.ring(Rt),e4(z),o4(),a.shake=Math.max(a.shake,.25+.4*a.crack);else{Rt+=z,a.crack=L(Rt/5,0,1),e4(z),o4(),Ie||n.engulf(L(1+Rt/p0,0,1),a.t,!1,K),a.shake=Math.max(a.shake,a.crack*(Ie?.5:.8),.12),Cz(z);{let U=L((Rt-(h0-.75))/.6,0,1),ge=L(Rt/2.5,0,1)*(1-U);l.U.uHeave.value=(Ie?34:105)*ge*ge*(.35+.65*L((Rt-3)/4,0,1)),a.shake*=1-.7*U,Ze.before(a.t,L(1+Rt/p0,0,1),a.crack,U,_t&&_t.sites,Rh(I)),e.air&&(a.atmoK=Math.min(a.atmoK,1-.55*a.crack))}}if(Rt>r4()&&Az()){if(l.U.uHeave.value=0,!Ie&&!ht&&(n.engulf(1,a.t,!0,K),n.upload()),a.phase="gone",Lt=0,vt=zz(),Mr(),l0||(l0=new Af(g,Dn,t,e.s)),m0||n4(),Ie||ht)for(let U of vt)U.v.multiplyScalar(ht?.5:.62);if(l0.m.material.uniforms.uIce.value=ht?1:0,ht)for(let U of vt)U.w*=1.8;Sm.throwPieces(vt),e.wreck={g:0,chunks:vt,flash:Ze.flash,cold:Ie||ht,solid:fa},fa||u.start(g),i0=!0,dt()}}if(a.phase==="gone"){Lt+=z,e.wreck&&(e.wreck.g=Lt,e.wreck.chunks=vt),ht?Kn.after(a.t,Lt,Rh(I)):Ze.after(a.t,z,Lt,vt,Rh(I)),a.atmoK=Math.min(a.atmoK,Math.max(0,1-Lt/1.5));let U=ht?0:Math.max(0,1-Lt/14)*(fa?.08:Ie?.3:1);Yo.uniforms.uHot.value=U,Yo.uniforms.uWarm.value=ht?0:.05+.95*Math.exp(-Lt/32)*(Ie?.3:1),fa&&(Yo.uniforms.uWarm.value=0);{let ue=ht?0:L((Lt-5)/45,0,1);Yo.uniforms.uSkinCool.value=fa?0:ue*ue*(3-2*ue)}Yo.uniforms.uCrack.value=Lt<14?Math.max(0,1-Lt/14):0,i.tick();let ge=0;for(let ue=vt.length-1;ue>=0;ue--){let ce=vt[ue];if(ce.doom){rc(ce,z)||(g.remove(ce.m),ce.m.geometry.dispose(),vt.splice(ue,1));continue}if(!(Lt>ce.dieAt&&!ge&&(ce.v.dot(ce.off)<-30*ce.off.length()&&ce.off.length()<6371*(ce.rad>6371*.2?5:1.9)?ce.dieAt=Lt+1:x3(ce)?ce.dieAt=Lt+5:ce.splitAt>1e8||ce.rad<6371*.16?us(ce,D(1.5,2.7),.22,x.randomDirection()):ce.dieAt=Lt+1,ce.doom))){if(Lt>ce.splitAt&&!ce.kids)g3(ce);else if(Lt>ce.splitAt&&!ge){ge=1;let De=Hz(ce);if(De[0]!==ce){vt.splice(ue,1,...De);continue}ce.splitAt=1e9}ce.splitAt>0&&ce.splitAt<1e8&&vt.length>=oc*.6&&(ce.splitAt=1e9),ce.off.lengthSq()>mo*mo&&(g.remove(ce.m),ce.m.geometry.dispose(),vt.splice(ue,1))}}let he=z*Math.min(1,.15+Lt*.5);for(let ue of vt){let ce=ue.off.length(),De=x.copy(ue.off).divideScalar(ce||1),ze=Oa+ue.rad*.4;li&&ue.v.addScaledVector(De,-li/Math.max(ce*ce,u.CORE_R*u.CORE_R)*he);let nt=ue.v.dot(De);if(!fa&&Lt>1.2&&ce<ze&&nt<0)if(ue.doom&&ue.doom.hot>.5)ue.v.addScaledVector(De,-nt*Math.min(1,z*1.5));else{let pt=L(ue.rad/6371*2.6,.45,1.5);if(ue.doom){let It=ue.doom.k;ue.doom=null,us(ue,pt,1,De),ue.doom.t=It*pt}else us(ue,pt,1,De);ue.v.addScaledVector(De,-nt-Math.min(-nt,ue.rad*.9/pt)),ic(b.copy(De).multiplyScalar(u.CORE_R*1.02),De,vo.set(0,0,0),5,1),f.crack(b.copy(De).multiplyScalar(u.CORE_R),De,L(ue.rad*.35,120,900),1.4)}if(ue.off.addScaledVector(ue.v,he),ue.m.position.subVectors(ue.off,t),ue.m.rotateOnAxis(ue.spin,ue.w*z),!ue.doom)for(ue.shed+=z*(ue.rad/6371)*2.6*(.15+Math.exp(-Lt/12));ue.shed>=1;){ue.shed-=1;let pt=(Math.random()*ue.nv|0)*3;x.set(ue.pos[pt],ue.pos[pt+1],ue.pos[pt+2]).applyQuaternion(ue.m.quaternion);let It=b.copy(x).normalize();x.add(ue.off),xt.spawn(x,mn.copy(ue.v).addScaledVector(It,D(15,90)),D(45,190)*(Math.random()<.1?2.2:1),U*.5,D(4,12))}}if(Lt>1.2)for(let ue=0;ue<vt.length;ue++){let ce=vt[ue];if(!(ce.safe>Lt||ce.doom))for(let De=ue+1;De<vt.length;De++){let ze=vt[De];if(ze.safe>Lt||ze.doom)continue;let nt=(ce.rad+ze.rad)*.5,pt=x.subVectors(ce.off,ze.off),It=pt.lengthSq();if(It>nt*nt)continue;let Jt=pt.divideScalar(Math.sqrt(It)||1),Ut=b.subVectors(ce.v,ze.v).dot(Jt);if(Ut>-25)continue;let C0=ce.rad**3,oo=ze.rad**3,jn=-1.35*Ut/(1/C0+1/oo);ce.v.addScaledVector(Jt,jn/C0),ze.v.addScaledVector(Jt,-jn/oo);let kh=mn.copy(ze.off).addScaledVector(Jt,ze.rad*.5);ic(kh,Jt,b.copy(ce.v).add(ze.v).multiplyScalar(.5),Math.min(12,3+-Ut/40),U*.6),y3(kh.clone(),Math.min(ce.rad,ze.rad)*.22),At(ce,kh,ce.rad*.4,ce.rad*.09),At(ze,kh,ze.rad*.4,ze.rad*.09),l0.puff(kh,b,260),ce.safe=ze.safe=Lt+.8,sc(C0<oo?ce:ze),Ut<-150&&sc(C0<oo?ze:ce),ce.w=Math.min(1.2,ce.w+D(0,.3)),ze.w=Math.min(1.2,ze.w+D(0,.3));break}}xt.update(he,li,Oa*.97),bh(he),u.update(Lt+(ht?90:Ie?24:0),z),Fz(z)}}function Lz(){a.phase!=="gone"&&(a.integ=0,a.phase="cracking",Rt=h0+.1)}let Rh=z=>innerHeight*Math.min(devicePixelRatio,1.5)*.5*z.projectionMatrix.elements[5],_z=()=>({pieces:vt?vt.length:0,tris:vt?vt.reduce((z,I)=>z+I.nv/3,0):0,debris:xt?xt.live:0,cutOn:i.where,ends:Em});g.add(c.mesh,f.mesh,h.mesh,...p.meshes);let Pz=tR({B:e,group:g,items:E,rel:w,eye:t,state:a,hurt:re,shock:(z,I,U)=>oe(z,I,void 0,U),boom:pe,Billow:f,Embers:h,Fire:n,orbit:m,wound(z,I,U){K.copy(z),ed(e,z,I),o.add(z,I,U,a.t,!1,!0),o.mold(z,Math.min(2600,I*1.9),U*.35,a.t),e.Lava.hit(z,I,1.3),l.invalidate(z,I*5.3/6371),l.scarAt(z,I,1,1),r.hit(z,I*1.2),n.ignite(z,I*1.4/6371,2,a.t)},slay(z){K.copy(z),a.integ=1e-6,re(1)}}),b3=cE({Ship:H,B:e,group:g,items:E,eye:t,state:a,orbit:m,Earth:l,Deform:o,Fire:n,Billow:f,Embers:h,Weather:r,hurt:re,rubble:Mr,makeRay:Ji,layRay:el,Energy:p,camQ:()=>M,watched:()=>e.watched,shock:(z,I,U)=>oe(z,I,void 0,U),pulse:(z,I)=>e.Waves.pulse(ne(z),I),hit(z){K.copy(z)}});function Oz(z,I){let U=L(I/e.s*9,380,1450);if(He(z)){Ge(z);return}Ne(z,U,.42,U*.55),oe(z,6371*3,void 0,1.4),n.bleed(z,.5,2.6,a.t,{fuel:4,sea:!0,tau:14}),a.shake=1.6}let Vz=()=>{Kn.crackle&&Kn.crackle()},s4=MR({B:e,items:E,state:a,orbit:m,Deform:o,Billow:f,Embers:h,Fire:n,ground:l.U,rubble:Mr,at:ne,isSea:z=>l.isSea(z),scar:l.scarAt,remake:l.invalidate,blow:(z,I,U,ge)=>Ne(z,I,U,ge,!1,!0)}),Kn=e.Freeze=TR({B:e,group:g,items:E,state:a,Fire:n,ground:l.U,set(){e.Lava.clear(),l.blackout(K,1)},shatter(z){K.copy(z),ht=e.iced=!0,_t=null,n.quench(z,3.3,1),xt&&(xt.iced=!0),m0&&(m0.iced=!0),a.integ=0,a.phase="cracking",Rt=0,p0=.001,Mh(),oe(z,6371*3,[.6,.85,1.1],1.2),e.Waves.pulse(ne(z),1.2),a.shake=1.2}}),ui=e.gas?kR({B:e,group:g,items:E,state:a,orbit:m,Earth:l,Ship:H,Billow:f,Embers:h,hurt(){a.integ=Math.max(.1,a.integ-.19)}}):null,E3=e.Vacuum=RR({B:e,group:g,state:a,ground:l.U,isSea:z=>l.isSea(z)}),i4=vR(e,g),Sm=ER({B:e,group:g,items:E,state:a,orbit:m,HEALTH:ae,ground:l.U,now:()=>a.t,px:()=>innerHeight*Math.min(devicePixelRatio,1.5)*.5/Math.tan(.52),hurt:re,die(z){K.copy(z),n.order=null,a.integ=1e-6,re(1)},close(z){oe(z,6371*3,[1,.5,.15],1.3),e.Waves.pulse(ne(z),1.1),a.shake=Math.max(a.shake,1.3),e.closed&&e.closed();for(let I=0;I<($?26:44);I++){let U=new d().randomDirection().multiplyScalar(.55).addScaledVector(z,1).normalize();f.add(ne(z).clone().addScaledVector(z,60),U.multiplyScalar(D(500,1900)),160,D(420,900),D(1.6,3.4),D(.9,1.25),I&1?1.8:0,1.3,D(0,.35))}},ship(z,I){H.at===e&&H.alt<60&&I>.35&&!H.toss&&H.blast(.9,H.pos.clone().sub(e.C).normalize(),e.R*.12)}});Sm.parts,Ze.parts,Kn.part,ui&&ui.part,e.gas||E3.parts;let Nz=new Set(g.children);function qz(){b3.clear(),E.length=0,Ee.length=0,We.beam=null,vt&&(vt.forEach(z=>{g.remove(z.m),z.m.geometry.dispose()}),vt=null),i0&&(u.stop(g),i0=null),xt&&(xt.dispose(),xt=null),m0&&(m0.dispose(),m0=null),s4.clear(),ui&&ui.clear(),Kn.clear(),E3.clear(),ht=e.iced=!1,Ze.clear(),Sm.clear(),i4.clear(),l.blackout(null),e.wreck=null,l.U.uHeave.value=0,t4(),l0&&(l0.dispose(),l0=null),f.clear(),h.clear(),p.clear(),l.noIce(),_t=null,i.cancel(),l.U.uN1.value=0,a.integ=1,a.phase="alive",a.crack=0,a.atmoK=1,r.clear(),c.clear(),l.restore();for(let z of[...g.children])Nz.has(z)||g.remove(z)}let vn=null;function Iz(){vn=new ct.Group;let z=new ct.BufferGeometry;for(let[U,ge]of[["position",3],["normal",3],["uv",2],["aSkin",1],["aQ",3],["aBurn",1],["aTall",1]])z.setAttribute(U,new ct.BufferAttribute(new Float32Array(3*ge).fill(.5),ge));let I=(U,ge)=>{let he=new ct.Mesh(U,ge);he.layers.enable(Ai),vn.add(he)};I(z,Yo),I(z,lc),I(z,l.quick),I(f.mesh.geometry,f.mesh.material),vn.add(new ct.Points(z,h.mesh.material)),I(Be,O),I(Be,Yi(1,1,1)),I(Be,k);for(let U of["ship","ball"]){let ge=ds(U);ge.set(1),ge.mesh.traverse(he=>he.layers.enable(Ai)),vn.add(ge.mesh)}I(new ct.CylinderGeometry(1,1,1,6,1,!0),Yi(1,1,1)),I(qv,Ji("laser").material);for(let U of p.meshes)I(U.geometry,U.material);if(ui){let U=new ct.Mesh(ui.part.geometry,ui.part.material);vn.add(U)}return b3.warm(vn),new zf(vn,l.U.tGround,Dn,t),new Af(vn,Dn,t,e.s),u.start(vn),vn.traverse(U=>{U.frustumCulled=!1}),vn}return{slicer:b3,fullMat:Yo,warmKit:Iz,warmDone:()=>u.stop(vn),get busy(){return E.length>0||Ee.length>0||!!We.beam},group:g,orbit:m,cameraUpdate:T,startOrbitFrom:A,pick:N,impactAt:Ne,cometHit:Oz,Weapons:We,showShip:Pe,pickPiece:Et,shootPiece:Ta,burnPiece:R0,beamPiece:Zt,update:Dz,blowUp:Lz,stats:_z,rebuild:qz}}var es={};j0(es,{Front:()=>Bs,debug:()=>mw,events:()=>Ho,kit:()=>fw,pair:()=>hw,update:()=>cw,warmPair:()=>pw,works:()=>h2});import*as K0 from"three";var Hf={};j0(Hf,{can:()=>Jv,cold:()=>Fu,make:()=>Qy,reset:()=>Yy,setCold:()=>e2,update:()=>Xy});var XC=["air","cloud","sea","ice","life"],$y=-1e4,Cu=(e,t,a)=>e+(t-e)*a,Jv=e=>!e.gas&&!e.small&&!e.star&&!e.far,Zv=e=>e.born?{...e.born}:e===Ae?{air:1,cloud:1,sea:0,ice:0,life:0}:e.name==="mars"?{air:.12,cloud:0,sea:0,ice:0,life:0}:e.name==="venus"?{air:1,cloud:1,sea:0,ice:0,life:0}:{air:0,cloud:0,sea:0,ice:0,life:0};for(let e of Ht)Jv(e)&&(e.terra=Zv(e),e.want=Zv(e),e.air0=e.air?{...e.air}:null,e.airK=1);var YC=e=>{let t=Math.min(15,8/e.s),a=8/t;return{R:[.0058*a,.0135*a,.0331*a],M:[.004*a,.004*a,.004*a],Mc:[1,1,1],H:[t,t*.15],ms:[.055,.085,.14]}},ZC={live:{name:"Bring it to life",set:e=>e===Ae?{air:1,cloud:1,sea:0,ice:0,life:0}:{air:1,cloud:.85,sea:.46,ice:.3,life:1}},freeze:{name:"Freeze it",set:e=>({...e.want,ice:1,life:0,cloud:Math.min(e.want.cloud,.35)})},drown:{name:"Drown it",set:e=>({...e.want,sea:1,ice:Math.min(e.want.ice,.2),air:Math.max(.6,e.want.air),cloud:1.25})},strip:{name:"Strip the air",set:()=>({air:0,cloud:0,sea:0,ice:0,life:0})},undo:{name:"As it was",set:e=>Zv(e)}},Qy=(e,t)=>{Object.assign(e.want,ZC[t].set(e))};function JC(e,t){if(t<=.004)return $y;let a=e.ground;if(e===Ae)return .004+Math.pow(t,1.6)*7.5;if(!a.levels){let r=[];for(let s=0;s<4e3;s++){let l=1-2*(s+.5)/4e3,u=Math.sqrt(1-l*l),i=s*2.399963;r.push(a.natural(Math.cos(i)*u,Math.sin(i)*u,l))}r.sort((s,l)=>s-l),a.levels=r}let o=L(t,0,1)*.86*(a.levels.length-1),n=Math.floor(o);return Cu(a.levels[n],a.levels[Math.min(n+1,a.levels.length-1)],o-n)}var Fu=0,e2=e=>{Fu=e};function Xy(e,t,a){for(let n of Wa()){if(!n.terra||!n.ground.setSea)continue;let r=n.terra,s=n.want,l=!1;for(let c of XC){let f=s[c];Fu>0&&(c==="ice"&&(f=Math.max(f,Fu)),c==="life"&&(f*=1-Fu),c==="cloud"&&(f*=1-.8*Fu));let h=f-r[c];if(!h)continue;l=!0;let p=(c==="air"||c==="cloud"?.14:c==="life"?.075:.085)*e*(n===Ae&&c==="ice"&&Fu>0?.4:1);r[c]=Math.abs(h)<=p?f:r[c]+Math.sign(h)*p}if(l||n.fresh!==r.sea){n.fresh=r.sea;let c=n.ground.U.uTe.value,f=JC(n,r.sea);c.set(f,r.ice,r.life,n===Ae?1:n.name==="venus"?L(Math.max(r.life*1.1,r.sea*1.5),0,1):L((r.air-(n.air0?.12:0))/.88,0,1)),n.wet=f>$y,n!==Ae&&eF(n,c.w),(n===Ae||n.name==="venus")&&(n.airK=r.air)}let u=n.ground.U.uTe.value,i=n.ground.sea;n.state.phase==="alive"&&Math.abs(u.x-i)>(r.sea===s.sea||u.x<-9e3?1e-4:.16)&&(!n.ground.stats.building||n!==t||u.x<-9e3)&&(n.ground.setSea(u.x),a(n))}let o=t.air?t:Ae;ta.uCov.value=o.terra?o.terra.cloud:1}function eF(e,t){let a=e.air0,o=YC(e),n=e.terra;if(!a&&n.air<.004){e.air=null,e.airK=1;return}let r=e.air||(e.air={low:"Thin air"}),s=a?1:n.air,l=(i,c)=>c.map((f,h)=>a?Cu(i[h],f,t):f*s);r.R=l(a&&a.R,o.R),r.M=l(a&&a.M,o.M),r.Mc=o.Mc.map((i,c)=>a?Cu(a.Mc[c],i,t):i),r.ms=o.ms.map((i,c)=>a?Cu(a.ms[c],i,t):i),r.H=o.H.map((i,c)=>a?Cu(a.H[c],i,Math.sqrt(t)):i);let u=e.ground.U.uTe.value.x;r.base=Math.max(Cu(a?a.base:-10*1.5/e.s,Math.max(u,-40)-1.5,t),-60),r.km=a?Cu(a.km,100,t):90,r.clouds=n.cloud>.03&&t>.2?1:0,r.ozone=t>.4?1:0,r.lift=u>$y?Math.max(0,u):0,a&&a.shell&&(r.shell=t>.001?{...a.shell,k:a.shell.k*(1-L(t*1.6,0,1))}:a.shell),e.airK=1}function Yy(e){e.terra&&Object.assign(e.want,Zv(e))}import*as Ao from"three";var a2=$?110:200,tF=.085,o2=Array.from({length:a2},()=>({on:!1,p:new d,v:new d,s:0,t:0,seed:0})),Zy=0,pr=null,Cf=0,Du=new Ao.InstancedBufferGeometry;Du.setAttribute("position",new Ao.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));Du.setIndex([0,1,2,0,2,3]);var Ff=new Ao.InstancedBufferAttribute(new Float32Array(a2*4),4).setUsage(Ao.DynamicDrawUsage),Df=new Ao.InstancedBufferAttribute(new Float32Array(a2*4),4).setUsage(Ao.DynamicDrawUsage);Du.setAttribute("aP",Ff);Du.setAttribute("aV",Df);Du.instanceCount=0;function NR(e){pr=new Ao.Mesh(Du,new Ao.ShaderMaterial({transparent:!0,depthWrite:!1,depthTest:!1,side:Ao.DoubleSide,...n0,uniforms:{...rt.U,tS:tr,uStar:s1},vertexShader:ve+`
attribute vec4 aP, aV;
varying vec2 q;
varying vec2 k;
varying float nf;
void main(){
  q=position.xy;
  k=vec2(aV.w,fract(aP.w*77.0));
  vec4 c=modelViewMatrix*vec4(aP.xyz,1.0);
  vec3 v=(modelViewMatrix*vec4(aV.xyz,0.0)).xyz, e=normalize(c.xyz), a=v-e*dot(v,e);
  float l=length(a);
  a=l>1e-4*length(v) ? a/l : vec3(0.0,1.0,0.0);
  vec3 s=normalize(cross(a,e));
  float w=aP.w*length(modelViewMatrix[0].xyz), long_=1.0+2.6*min(l/max(length(v),1e-6),1.0);
  nf=smoothstep(2.5,9.0,-c.z/max(w,1e-9)); /* a blob thrown at the camera fades out before it gets there: one used to fill the whole screen with red cloud */
  c.xyz+=w*(a*q.y*long_+s*q.x);
  gl_Position=projectionMatrix*c;`+le+"}",fragmentShader:xe+`
uniform highp sampler2D tSceneD;
uniform sampler2D tS;
uniform vec3 uSceneP, uStar;
varying vec2 q;
varying vec2 k;
varying float nf;
void main(){`+de+`
 if(uSceneP.z<0.5 || gl_FragDepth*0.9998>texture2D(tSceneD,gl_FragCoord.xy*uSceneP.xy).r) discard;
 vec3 n=texture2D(tS,vec2(q.x*0.16+k.y,q.y*0.24+k.y*3.7)).rgb;
 float y=q.y*0.5+0.5, wide=0.25+0.75*smoothstep(0.0,0.8,y);
 float r=length(vec2(q.x/wide,q.y<0.35 ? 0.0 : (q.y-0.35)/0.65))+(n.g-0.5)*0.9;
 float b=(1.0-smoothstep(0.25,0.95,r))*smoothstep(0.0,0.35,y);
 b*=(0.25+1.3*n.b*n.g+0.7*pow(n.g,2.0))*nf;
 if(b<0.004) discard;
 float h=b*0.95*k.x;
 vec3 c=mix(vec3(0.95,0.16,0.02),vec3(1.0,0.50,0.10),smoothstep(0.05,0.45,h));
 c=mix(c,vec3(1.0,0.86,0.58),smoothstep(0.45,1.1,h));
 b=b/(1.0+b*0.9);
 gl_FragColor=vec4(c*vec3(1.0,0.82,0.66)*b*0.95*k.x*uStar,1.0);
 }`})),pr.frustumCulled=!1,pr.renderOrder=7,pr.layers.set(rt.LAYER),pr.visible=!1,e.add(pr)}var yp=new d,t2=new d;function Lu(e,t,a,o=.05){for(let n=0;n<t;n++){let r=o2[Zy];Zy=(Zy+1)%a2,yp.randomDirection(),yp.addScaledVector(e,-yp.dot(e)).normalize(),r.on=!0,r.t=0,r.seed=Math.random(),r.p.copy(e).addScaledVector(yp,o*D(.4,1)).normalize().multiplyScalar(1),r.v.copy(r.p).multiplyScalar((.13+.22*a)*D(.45,1.15)).addScaledVector(yp,D(.02,.1+.05*a)),r.s=D(.01,.026)*(.8+.7*a)}}function qR(e,t,a,o){if(pr){Cf=0;for(let n of o2){if(!n.on)continue;n.t+=e;let r=n.p.length();n.v.addScaledVector(n.p,-tF*e/(r*r*r)),n.p.addScaledVector(n.v,e);let s=n.v.dot(n.p)<0;if(!o||n.t>16||s&&n.p.length()<1+Nc(n.p)){n.on=!1,o&&n.s>.023&&Ss(n.p,.1+n.s*3);continue}let l=Cf++*4;t2.copy(n.p).multiplyScalar(a).sub(t),Ff.array[l]=t2.x,Ff.array[l+1]=t2.y,Ff.array[l+2]=t2.z,Ff.array[l+3]=n.s*a*Math.min(1,.3+n.t*2),Df.array[l]=n.v.x,Df.array[l+1]=n.v.y,Df.array[l+2]=n.v.z,Df.array[l+3]=Math.max(.35,1.25-n.t*.11)}Du.instanceCount=Cf,pr.visible=Cf>0,Cf&&(Ff.needsUpdate=Df.needsUpdate=!0)}}function Jy(){for(let e of o2)e.on=!1;pr&&(pr.visible=!1)}var ew={get live(){return Cf},get mesh(){return pr},list:o2};import*as Ha from"three";var aF={throwmoon:{map:"assets/moon_color.webp",r:.04,grow:.006},throwmars:{map:"assets/mars_color.webp",r:.052,grow:.01},throwvenus:{map:"assets/venus_color.webp",r:.064,grow:.015},throwearth:{map:"assets/earth_day.jpg",r:.068,grow:.017},throwjupiter:{map:"assets/jupiter_color.webp",r:.125,grow:.05}},_u=56,nl=4.4,rl=6.6,Lf=2.5,tw=4,oF=new d,qo=new d,Zr=new d,GR=new d,UR=new Ha.Matrix4;function BR(){let e=new Ha.BufferGeometry,t=[],a=[];for(let n=0;n<=_u;n++)t.push(n/_u,-1,n/_u,1);for(let n=0;n<_u;n++){let r=n*2;a.push(r,r+1,r+2,r+1,r+3,r+2)}e.setAttribute("position",new Ha.BufferAttribute(new Float32Array((_u+1)*6),3).setUsage(Ha.DynamicDrawUsage)),e.setAttribute("uv",new Ha.Float32BufferAttribute(t,2)),e.setIndex(a),e.boundingSphere=new Ha.Sphere(new d,1e9);let o=new Ha.Mesh(e,new Ha.ShaderMaterial({transparent:!0,depthWrite:!1,depthTest:!1,side:Ha.DoubleSide,...n0,uniforms:{...rt.U,tS:tr,uK:{value:0},uT:{value:0},uLen:{value:1}},vertexShader:ve+"varying vec2 q; void main(){ q=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); "+le+"}",fragmentShader:xe+"uniform highp sampler2D tSceneD; uniform sampler2D tS; uniform vec3 uSceneP; uniform float uK, uT, uLen; varying vec2 q; void main(){ "+de+`
 if(uSceneP.z<0.5 || gl_FragDepth*0.9997>texture2D(tSceneD,gl_FragCoord.xy*uSceneP.xy).r) discard;
 float s=q.x*uLen;
 vec3 a=texture2D(tS,vec2(s*0.42-uT*0.34,q.y*0.16+0.2)).rgb, b=texture2D(tS,vec2(s*1.1-uT*0.75,q.y*0.40+0.6+a.b*0.10)).rgb;
 float y=abs(q.y+(a.g-0.5)*0.5), body=1.0-smoothstep(0.25,0.98,y), d=body*(0.25+1.7*a.g*b.g+0.7*b.b*b.b)*smoothstep(0.0,0.06,q.x)*(1.0-smoothstep(0.97,1.0,q.x));
 float core=exp(-y*y*14.0);
 vec3 c=mix(vec3(0.95,0.20,0.03),vec3(1.2,0.62,0.16),smoothstep(0.05,0.5,d));
 c=mix(c,vec3(1.3,1.08,0.76),smoothstep(0.55,1.2,d+core*0.4));
 gl_FragColor=vec4(c*(d+core*0.25*body)*uK,1.0);
 }`}));return o.frustumCulled=!1,o.renderOrder=7,o.layers.set(rt.LAYER),o}var WR=()=>[BR(),new Ha.Mesh(pp,jv(null))];function KR(e){let{SUN:t,group:a,items:o}=e;return function(r,s){let l=aF[s],u=new Ha.Mesh(pp,jv(_y(l.map))),i=u.material.uniforms,c=BR(),f=oF.set(D(-.5,.5),Math.random()<.7?1:-1,0).applyQuaternion(e.camQ()).addScaledVector(r,0).clone();f.addScaledVector(r,-f.dot(r)).normalize(),u.frustumCulled=!1,a.add(u,c),i.uSun.value=new d,u.rotation.set(.3,0,D(0,6));let h=0,p=0,v=!1,g=0,y=t.eye.clone().normalize();f.dot(y)<0&&f.negate(),r.dot(y)<.9&&f.addScaledVector(y,.8).addScaledVector(r,-f.dot(r)).normalize();let m=(x,b)=>{let S=1+1.35*(1-x),E=1.25*Math.pow(S-1,.85);return b.copy(r).multiplyScalar(Math.cos(E)).addScaledVector(f,Math.sin(E)).multiplyScalar(S*e.size())};o.push({update(x){h+=x;let b=e.size(),S=h<nl?.8*Math.pow(h/nl,1.35):.8+.22*Math.min(1,(h-nl)/(rl-nl)),E=Math.max(S,h<Lf?S:S+(1-S)*q(Lf,tw,h)),w=L((S-.3)/.45,0,1),k=q(nl-.9,rl,h),O=l.r*6371*(1-.55*k);m(S,qo),u.position.copy(qo).sub(t.eye),u.scale.setScalar(O),u.rotateZ(x*.35*(1-w)),u.updateMatrixWorld(),i.uSun.value.copy(qo).normalize().negate(),UR.copy(u.matrixWorld).invert(),Zr.copy(t.eye).negate().multiplyScalar(t.s).applyMatrix4(UR),i.uTo.value.copy(Zr),i.uRt.value=b/O,i.uPull.value=w*w*1.1,i.uHot.value=.3*w*w+k*.9,i.uT.value=F.t,i.uGone.value=L((h-nl-.7)/.9,0,1),u.visible=h<nl+1.7,e.orbit.dist<6371*3.8*t.G&&h<nl&&(e.orbit.dist+=(6371*3.8*t.G-e.orbit.dist)*(1-Math.exp(-x*1.3)));let V=Math.max(0,S-.05*w),M=h>Lf-.4&&h<rl-.25;if(c.visible=M,M){let T=c.geometry.attributes.position,A=0;for(let C=0;C<=_u;C++){let N=C/_u,G=V+(E-V)*N;m(G,qo),m(Math.min(1.02,G+.01),Zr).sub(qo),C&&(A+=GR.distanceTo(qo)),GR.copy(qo),qo.sub(t.eye),Zr.cross(qo).normalize();let B=l.r*6371*(.95*Math.pow(1-N,1.6)+.42+.35*N*N)*(.4+.6*q(Lf-.4,tw,h))*1;T.setXYZ(C*2,qo.x-Zr.x*B,qo.y-Zr.y*B,qo.z-Zr.z*B),T.setXYZ(C*2+1,qo.x+Zr.x*B,qo.y+Zr.y*B,qo.z+Zr.z*B)}T.needsUpdate=!0,c.material.uniforms.uLen.value=A/6371,c.material.uniforms.uT.value=F.t%500,c.material.uniforms.uK.value=q(Lf-.4,Lf+.5,h)*(1-q(rl-1,rl-.25,h))}if(h>tw&&h<rl){for(g-=x,g<0&&(g=.2,ki(r,l.r*330,.4,!0)),p+=x*9;p>1;)p--,Lu(r,1,.35+l.r*4,l.r*.6);F.shake=Math.max(F.shake,.18+l.r)}if(!v&&h>rl-.5){v=!0;let T=L(.55+l.r*4,0,1.1);ki(r,420*l.r+38,T),Pr(r,.8+T),Lu(r,Math.round(16+190*l.r),.55+l.r*5,l.r*.9),F.shake=Math.max(F.shake,.5+3*l.r),t.Waves.pulse(r.clone().multiplyScalar(b),.5+4*l.r),e.fall(.5+3*l.r),e.grow(l.grow);for(let[A,C]of[[.9,.75],[1.9,.5]]){let N=A;o.push({update(G){if(!((N-=G)>0))return Ss(r,T*C),C>.6&&Lu(r,Math.round(8+60*l.r),.5+l.r*3,l.r*.5),!1}})}}if(h>rl+1.2)return a.remove(u,c),u.material.dispose(),c.geometry.dispose(),c.material.dispose(),!1},stop(){a.remove(u,c)}})}}import*as Ma from"three";var Gs=w4,aw=Gs?$?130:240:$?900:1700,jR={value:0},Jr=null,n2=null,Us=null,nF=xe+"uniform highp sampler2D tSceneD; uniform sampler2D tS; uniform vec3 uSceneP; uniform float uT;",ow=de+" if(uSceneP.z<0.5 || gl_FragDepth*0.9999>texture2D(tSceneD,gl_FragCoord.xy*uSceneP.xy).r) discard;";function $R(e){if(Jr)return;let t=new Ma.InstancedBufferGeometry,a=[],o=[],n=10,r=new Float32Array(aw*4);for(let l=0;l<=n;l++)a.push(l/n,-1,0,l/n,1,0);for(let l=0;l<n;l++){let u=l*2;o.push(u,u+1,u+2,u+1,u+3,u+2)}for(let l=0;l<aw*4;l++)r[l]=Math.random();t.setAttribute("position",new Ma.Float32BufferAttribute(a,3)),t.setIndex(o),t.setAttribute("aS",new Ma.InstancedBufferAttribute(r,4)),t.instanceCount=aw,t.boundingSphere=new Ma.Sphere(new d,1e9);let s=(l,u,i,c,f)=>{let h=new Ma.Mesh(l,new Ma.ShaderMaterial({transparent:!0,depthWrite:!1,depthTest:!1,side:f,...n0,uniforms:{...rt.U,tS:tr,uT:jR,uStar:s1,...u},vertexShader:ve+i,fragmentShader:nF+c}));return h.frustumCulled=!1,h.visible=!1,h.layers.set(rt.LAYER),e.add(h),h};Jr=s(t,{uR:{value:1},uK:{value:0},uHot:{value:0},uFall:{value:0},uE:{value:new d}},`
attribute vec4 aS;
uniform float uR, uFall;
uniform vec3 uE;
varying vec3 q;
varying float k;
vec3 at(vec3 d, vec3 s, float f){
  float r=mix(1.55+0.9*aS.w,0.0,f*f), a=${Gs?"0.9":"1.7"}*f*f*(0.4+aS.z);
  return normalize(d*cos(a)+s*sin(a))*(uR+r*max(uR,0.10));
}
void main(){
  float z=aS.x*2.0-1.0, ph=aS.y*6.2831853, w=sqrt(max(0.0,1.0-z*z));
  vec3 d=vec3(w*cos(ph),w*sin(ph),z), s=normalize(cross(vec3(0.21,0.13,0.97),d));
  float life=fract(uFall*(0.75+0.5*aS.z)+aS.w*7.3), f=clamp(life+position.x*${Gs?"0.20":"0.36"}*(0.4+life),0.0,1.0);
  vec3 p=at(d,s,f), t=at(d,s,min(f+0.02,1.001))-at(d,s,max(f-0.02,0.0));
  vec3 v=p-uE, side=normalize(cross(t,v));
  float wide=max(uR,0.10)*${Gs?"(0.036+0.055*aS.z)":"(0.0045+0.014*aS.z*aS.z)"}*(1.0-0.45*life);
  q=vec3(position.x,position.y,aS.w);
  k=smoothstep(0.0,0.25,life)*(1.0-smoothstep(0.93,1.0,life))*smoothstep(0.30,0.95,length(v));
  gl_Position=projectionMatrix*modelViewMatrix*vec4(v+side*position.y*wide,1.0);`+le+"}","uniform float uK, uHot; uniform vec3 uStar; varying vec3 q; varying float k; void main(){ "+ow+`
 float n=texture2D(tS,vec2(q.x*0.30+q.z*5.0-uT*0.35,q.y*0.10+q.z*3.1)).g, m=texture2D(tS,vec2(q.x*0.9+q.z*9.0-uT*0.7,q.y*0.25)).b, y=abs(q.y+(n-0.5)*0.9);
 float b=${Gs?"(1.0-smoothstep(0.10,0.95,y))*sin(3.14159*clamp(q.x,0.0,1.0))*(0.25+1.6*n*m+0.4*n)*k":"pow(max(1.0-q.y*q.y,0.0),2.0)*pow(sin(3.14159*clamp(q.x,0.0,1.0)),0.7)*(0.45+0.9*n)*k*0.62"};
 vec3 c=mix(mix(vec3(0.95,0.22,0.03),vec3(1.1,0.66,0.20),smoothstep(0.1,0.7,b)),mix(vec3(0.35,0.55,1.15),vec3(0.9,1.0,1.2),smoothstep(0.1,0.7,b)),uHot);
 b=b*0.75;
 gl_FragColor=vec4(c*uStar*b*uK,1.0);
 }`,Ma.DoubleSide),Jr.renderOrder=7,n2=[0,1].map(l=>{let u=s(new Ma.SphereGeometry(1,64,40),{uK:{value:0},uC:{value:new d},uGo:{value:0}},`
varying vec3 vN, vV, vO;
void main(){
  vO=position;
  vN=normalMatrix*normal;
  vec4 mv=modelViewMatrix*vec4(position,1.0);
  vV=-mv.xyz;
  gl_Position=projectionMatrix*mv;`+le+"}","uniform float uK, uGo; uniform vec3 uC; varying vec3 vN, vV, vO; void main(){ "+ow+`
 float f=1.0-abs(dot(normalize(vN),normalize(vV)));
 vec3 w=pow(abs(vO),vec3(4.0));
 w/=w.x+w.y+w.z;
 vec3 p=vO*0.55;
 float n=texture2D(tS,p.yz+uT*0.006).g*w.x+texture2D(tS,p.zx+uT*0.006).g*w.y+texture2D(tS,p.xy+uT*0.006).g*w.z;
 p=vO*1.9+n*0.12;
 float m=texture2D(tS,p.yz).b*w.x+texture2D(tS,p.zx).b*w.y+texture2D(tS,p.xy).b*w.z;
 float hole=smoothstep(uGo-0.12,uGo+0.22,n*0.6+m*0.5+0.10);
 float b=${Gs?"(pow(f,3.2)*1.1+0.10*f)*(0.25+1.6*n*m+0.35*n)*hole*smoothstep(1.0,0.90,f)":"pow(f,1.8)*pow(clamp(n*m*2.6,0.0,1.4),1.6)*hole*smoothstep(1.0,0.62,f)*0.8"};
 gl_FragColor=vec4(uC*b*uK,1.0);
 }`,Ma.FrontSide);return u.renderOrder=5+l,u}),Us=s(new Ma.PlaneGeometry(2,2),{uS:{value:1},uR:{value:1},uK:{value:0},uHot:{value:0},uFall:{value:0},uCore:{value:0},uRing:{value:0},uWide:{value:1}},`
uniform float uS;
varying vec2 vQ;
void main(){
  vQ=position.xy;
  vec4 mv=modelViewMatrix*vec4(0.0,0.0,0.0,1.0);
  mv.xy+=position.xy*length(modelViewMatrix[0].xyz);
  gl_Position=projectionMatrix*mv;`+le+"}","uniform float uK, uHot, uR, uFall, uCore, uRing, uWide; uniform vec3 uStar; varying vec2 vQ; void main(){ "+ow+` vec2 p=vQ*3.4; float r=length(p), a=atan(p.y,p.x)/6.2831853, x=max(r-uR,0.0), lr=log(max(r,0.02));
      float tw=a+0.16*lr, t1=texture2D(tS,vec2(tw*9.0,lr*0.16+uFall*0.30)).g, t2=texture2D(tS,vec2(tw*23.0+0.3,lr*0.30+uFall*0.55)).g, t3=texture2D(tS,vec2(tw*3.0+0.6,lr*0.2+uFall*0.12)).b;
      float thr=pow(clamp(t1*0.6+t2*0.5,0.0,1.0),4.0)*1.5*(0.15+1.3*t3*t3), fall=exp(-x*1.25)*smoothstep(3.4,2.2,r)*smoothstep(uR*0.96,uR*1.08,r);
      vec3 c=mix(mix(vec3(0.95,0.24,0.04),vec3(1.1,0.62,0.20),thr),mix(vec3(0.30,0.48,1.10),vec3(0.85,0.95,1.2),thr),uHot)*uStar*thr*fall*uK*(0.16+0.5*exp(-x*3.0));
      /* the last moment: all its light in one point, a ring closing on it */ float cr=r/(0.9*uWide);
      c+=vec3(0.96,1.0,1.12)*uCore*(exp(-cr*cr*90.0)*5.0+exp(-cr*14.0)*0.9+(exp(-abs(p.y)*70.0)+exp(-abs(p.x)*70.0))*exp(-r*7.5)*0.7);
      c+=vec3(0.65,0.80,1.25)*uRing*exp(-pow((r-uRing*1.9)/(0.02+0.045*uRing),2.0))*(0.25+0.6*t1)*smoothstep(0.0,0.15,uRing);
      gl_FragColor=vec4(c,1.0);
      }`,Ma.DoubleSide),Us.renderOrder=4}function QR(e){return $R(e),[Jr,n2[0],Us]}function XR(e,t,a,o,n,r,s){$R(e),jR.value=s%500;let l=Jr.material.uniforms,u=o*r;Jr.visible=t.k>.01,Jr.visible&&(l.uR.value=t.r,l.uK.value=t.k,l.uHot.value=t.hot,l.uFall.value=t.fall,l.uE.value.copy(a).multiplyScalar(n/u),Jr.scale.setScalar(u));{let i=Us.material.uniforms;Us.visible=!Gs&&(t.k>.01||(t.core||0)>.01||(t.ring||0)>.01),Us.visible&&(Us.position.copy(a).multiplyScalar(-n),Us.scale.setScalar(u*3.4),i.uR.value=t.r,i.uK.value=t.k*.85,i.uHot.value=t.hot,i.uFall.value=t.fall,i.uCore.value=t.core||0,i.uWide.value=t.wide||1,i.uRing.value=t.ring||0)}n2.forEach((i,c)=>{let f=t.shells[c];i.visible=!!f&&f[1]>.01,i.visible&&(i.position.copy(a).multiplyScalar(-n),i.scale.setScalar(u*f[0]),i.material.uniforms.uK.value=f[1]*(1-q(.62,.9,u*f[0]/(a.length()*n))),i.material.uniforms.uGo.value=f[2],i.material.uniforms.uC.value.set(...f[3]))})}function r2(){if(Jr)for(let e of[Jr,Us,...n2])e.visible=!1}var Bs={};j0(Bs,{Front:()=>zo,events:()=>YR,group:()=>l2,update:()=>u2});import*as qn from"three";var zo={r:0,on:!1,k:0,at:Nt},YR={reach(){}},l2=new qn.Group,Mp=new Map,wp=!1,Ep=[],bp=new d,s2=new d,nw=new d,sF=new qn.Matrix4,iF=e=>15e7*Math.pow(Math.max(0,e)/14,1.3),i2=[0,1].map(()=>{let e=new qn.Mesh(new qn.PlaneGeometry(1,2),new qn.ShaderMaterial({transparent:!0,depthWrite:!1,depthTest:!1,side:qn.DoubleSide,...n0,uniforms:{...rt.U,tS:tr,uK:{value:0},uT:{value:0},uC:{value:new d(1,1,1)},uG:{value:0}},vertexShader:ve+"varying vec2 q; void main(){ q=vec2(position.x+0.5,position.y); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); "+le+"}",fragmentShader:xe+"uniform highp sampler2D tSceneD; uniform sampler2D tS; uniform vec3 uSceneP, uC; uniform float uK, uT, uG; varying vec2 q; void main(){ "+de+`
 if(uSceneP.z<0.5 || gl_FragDepth*0.9999>texture2D(tSceneD,gl_FragCoord.xy*uSceneP.xy).r) discard;
 float x=q.x, y=q.y, w=0.42+0.5*x, e=abs(y)/w;
 if(x>uG || e>1.0) discard;
 float n=texture2D(tS,vec2(x*0.55-uT*0.42,y*0.33+0.1)).g, m=texture2D(tS,vec2(x*1.3-uT*0.9,y*0.9+n*0.12)).b;
 float skin=exp(-pow((e-0.78+0.30*x)/0.17,2.0)), body=(1.0-smoothstep(0.55,1.0,e));
 float d=(skin*1.1+body*0.35)*(0.15+1.7*n*m+0.5*pow(n,3.0))*smoothstep(0.0,0.05,x)*pow(1.0-x,1.4)*(1.0-smoothstep(uG-0.18,uG,x));
 gl_FragColor=vec4(mix(uC,vec3(1.0,0.72,0.42),0.30*(1.0-x))*d*uK*0.95,1.0);
 }`}));return e.frustumCulled=!1,e.visible=!1,e.renderOrder=6,e.layers.set(rt.LAYER),l2.add(e),{m:e,w:null,t:0}});function lF(e,t,a){let o=e.sun.clone();if(e.state.phase!=="alive")return;if(Mp.set(e,!0),e.state.integ=Math.max(.06,e.state.integ-.25),e.gas?(e.Gas.hit(o,4300,620),e.Gas.ripple(o,110)):e.Fire.bleed(o,.04,1.35,F.t,{fuel:4,sea:!0,tau:3.2}),e.Weather.hit(o,1400),a){e.state.atmoK=.1;return}e.Waves.hit(o,0,3.1,1.5,[.7,.8,1.2],1);let n=0;if(Ep.push(r=>(n+=r,e.state.phase!=="alive"||!Mp.has(e)?!1:(e.state.atmoK=Math.min(e.state.atmoK,1-.9*q(0,5,n)),n<5.2))),!e.small){let r=i2.find(s=>!s.w)||i2[0];r.w=e,r.t=0,r.m.material.uniforms.uC.value.set(...e.air?e.name==="earth"?[.28,.58,1.25]:e.air.Mc:[.75,.62,.5])}e===t&&YR.reach(e)}function u2(e,t,a){for(let r=Ep.length-1;r>=0;r--)Ep[r](e)===!1&&Ep.splice(r,1);if(t<0){if(zo.on){zo.on=!1;for(let r of Mp.keys())r.state.phase==="alive"&&(r.state.atmoK=1);Mp=new Map,Ep.length=0;for(let r of i2)r.w=null,r.m.visible=!1}zo.k=0;return}zo.on||(zo.on=!0,wp=!1,zo.r=0);let o=zo.r;zo.r=iF(t),zo.k=Math.min(1,t/1.2)*(1-q(35e8,55e8,zo.r));for(let r of Ht){if(r.star||r.far||!G0(r)||Mp.has(r)||!r.awake||r.state.phase!=="alive")continue;let s=r.C.distanceTo(Nt);zo.r>=s&&lF(r,a,zo.r>s*1.6&&o>s)}let n=Q.distanceTo(Nt);!wp&&zo.r>=n?(wp=!0,o>0&&zo.r<n*1.5&&!a.far&&(a.star||(a.Waves.pulse(a.toLocal(Nt,new d),1.1),F.shake=Math.max(F.shake,.6)))):wp&&zo.r<n&&(wp=!1);for(let r of i2){if(!r.w)continue;r.t+=e;let s=r.w,l=s.C.distanceTo(Q),u=r.m.material.uniforms;if(r.t>16||s.state.phase!=="alive"){r.w=null,r.m.visible=!1;continue}r.m.visible=l<38e7,bp.copy(s.C).sub(Nt).normalize(),s2.copy(s.C).sub(Q),nw.crossVectors(bp,s2).normalize();let i=s.R*13;r.m.position.copy(s2).addScaledVector(bp,i*.5-s.R*.35),r.m.quaternion.setFromRotationMatrix(sF.makeBasis(bp,nw,s2.crossVectors(bp,nw))),r.m.scale.set(i,s.R*2.6,1),u.uT.value=F.t%500,u.uG.value=Math.min(1.2,r.t/2.6),u.uK.value=q(0,.6,r.t)*(1-q(6,16,r.t))*(s.air?1:.4)}}var Wt=Se.state,Gn=Se.end.group;Gn.scale.setScalar(Se.s);var D0={yaw:0,pitch:.15,dist:6371*3.4},In=[],aa=new d,uF=new K0.Quaternion,un=new d,ak=new d,ok=new K0.Matrix4,Vf=new K0.Quaternion,cF=new d(0,1,0),ZR=161,_f=4.5,mr=34,Sp=3,fF=8.5;NR(Gn);var sw=e=>6371*(1+Nc(e)),Of=3,Sa=0,Ws=0,kp=[],Ho={burst(){},fall(){},eat(){}},hF=new K0.PlaneGeometry(2,2),Ou=(e,t,a,o)=>{let n=new K0.Mesh(hF,new K0.ShaderMaterial({transparent:!0,depthWrite:!1,depthTest:!1,...e===2?{blending:K0.CustomBlending,blendEquation:K0.AddEquation,blendSrc:K0.OneFactor,blendDst:K0.OneMinusSrcAlphaFactor,blendSrcAlpha:K0.ZeroFactor,blendDstAlpha:K0.OneFactor}:n0,uniforms:{...rt.U,uCol:{value:new d(t,a,o)},uK:{value:1},uT:{value:0}},vertexShader:ve+"varying vec2 q; void main(){ q=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); "+le+"}",fragmentShader:xe+"uniform highp sampler2D tSceneD; uniform vec3 uSceneP, uCol; uniform float uK, uT; varying vec2 q; void main(){ "+de+` if(uSceneP.z<0.5 || gl_FragDepth*0.997>texture2D(tSceneD,gl_FragCoord.xy*uSceneP.xy).r) discard; float r=length(q); if(r>1.0) discard; float e=1.0-smoothstep(0.7,1.0,r);
`+(e===0?"gl_FragColor=vec4(uCol*(exp(-r*r*60.0)*3.0+0.35*exp(-r*6.0))*e*uK,1.0);":e===1?`
vec2 a=abs(q);
float s=exp(-a.y*60.0)*exp(-a.x*2.6)+0.5*exp(-a.x*60.0)*exp(-a.y*3.4);
gl_FragColor=vec4(uCol*(exp(-r*r*240.0)*5.0+0.30*exp(-r*5.0)+s*0.8)*e*uK,1.0);`:`
float an=atan(q.y,q.x), y=q.y*3.4+q.x*0.25, rd=length(vec2(q.x,y)), hole=smoothstep(0.235,0.215,r), ring=exp(-pow((r-0.245)/0.016,2.0))*2.4, disk=smoothstep(0.30,0.40,rd)*smoothstep(1.0,0.55,rd)*(0.55+0.45*sin(rd*38.0-uT*7.0+an*2.0))*(1.0+0.7*q.x)*(q.y>0.0 && r<0.23 ? 0.0 : 1.0), arc=exp(-pow((r-0.31)/0.045,2.0))*0.8;
vec3 c=vec3(1.0,0.62,0.28)*(ring+disk*1.5+arc);
gl_FragColor=vec4(c*uK*e,hole*uK);`)+" }"}));return n.frustumCulled=!1,n.renderOrder=8+e,n.layers.set(rt.LAYER),Gn.add(n),n},Io=new K0.Mesh(new K0.PlaneGeometry(2,1),new K0.ShaderMaterial({transparent:!0,depthWrite:!1,depthTest:!1,side:K0.DoubleSide,...n0,uniforms:{uCol:{value:new d},uT:{value:0}},vertexShader:"varying vec2 q; void main(){ q=vec2(position.x,uv.y); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }",fragmentShader:`
uniform vec3 uCol;
uniform float uT;
varying vec2 q;
void main(){
  float x=abs(q.x), k=0.9+0.1*sin(uT*40.0+q.y*30.0);
  gl_FragColor=vec4((uCol*pow(1.0-x,2.0)*0.9+vec3(1.0)*smoothstep(0.24,0.05,x)*1.6)*k,1.0);
}`}));Io.visible=!1;Io.frustumCulled=!1;Io.layers.set(rt.LAYER);Gn.add(Io);var uw=(e,t)=>{e.position.subVectors(t,Se.eye),e.quaternion.copy(Vf)},Rp=e=>{Wt.phase==="alive"&&(Wt.integ=Math.max(0,Wt.integ-e),Wt.integ<=5e-4&&(Wt.integ=0,Wt.phase="cracking",Sa=0,kp=[]))};function f2(e,t,a,o){let n=1-Wt.integ;ki(e,t,a),Lu(e,Math.round((5+16*a)*(1+1.4*n)),Math.min(1.5,a+.7*n),t/700),Pr(e,.6+a),n>.3&&(Of=Math.min(Of,D(.6,1.6))),F.shake=Math.max(F.shake,.25+a*.5),Se.Waves.pulse(e.clone().multiplyScalar(6371),.35+.5*a),Rp(o),Ho.fall(a)}function Pu(e,t){let a=Ou(0,...t.col||[2.4,1.6,.9]),o=aa.randomDirection().cross(e).normalize().clone(),n=e.clone().multiplyScalar(6371*2.3).addScaledVector(o,6371*.9),r=new d,s=-(t.delay||0);a.visible=!1,In.push({update(l){if(s+=l/(t.secs||2.2),s<0)return;a.visible=!0;let u=Math.min(1,s);if(r.copy(n).lerp(un.copy(e).multiplyScalar(sw(e)*1.004),u*u),uw(a,r),a.scale.setScalar(6371*(.05+.05*u)*(t.size||1)),s>=1)return Gn.remove(a),a.material.dispose(),Wt.phase==="alive"&&f2(e,t.r,t.power,t.dmg),!1}})}var pF=(e,t)=>aa.randomDirection().multiplyScalar(t).add(e).normalize().clone(),iw={laser:[[3,.5,.2],1,.02],powerful:[[3,.9,.2],1.4,.034],mega:[[.6,1.4,3.4],2.1,.058],cryo:[[.5,1.8,3.2],1.2,.03],arc:[[1.7,.8,3.2],1.1,.038]},rw=0,Tp=KR({SUN:Se,group:Gn,orbit:D0,camQ:()=>Vf,items:In,size:()=>6371*Se.G,fall:e=>Ho.fall(e),grow:e=>{sl=Math.min(.45,sl+e),Ho.fed&&Ho.fed(sl)}}),nk={asteroid(e){Pu(e,{r:34,power:.35,dmg:.03})},comet(e){Pu(e,{r:40,power:.45,dmg:.04,col:[1,2,2.6]})},moon(e){Pu(e,{r:70,power:.8,dmg:.08,size:1.7,secs:2.8})},storm(e){for(let t=0;t<12;t++)Pu(pF(e,.35),{r:24,power:.25,dmg:.009,delay:t*.12,size:.8})},warhead(e){Pu(e,{r:46,power:.5,dmg:.045,col:[3,2.4,1.6],secs:1.6})},antimatter(e){Pu(e,{r:100,power:1,dmg:.14,col:[2.6,1.8,3.4],secs:1.8,size:1.3})},star(e){Pu(e,{r:125,power:1,dmg:.17,col:[3.4,2.6,1.4],secs:3,size:3})},cracker(e){let t=0,a=!1;In.push({update(o){t+=o;let n=Se.eye.clone().addScaledVector(aa.set(0,-1,0).applyQuaternion(Vf),D0.dist*.22);if(JR(n,e.clone().multiplyScalar(sw(e)),260*Math.min(1,t*3)*Math.min(1,(3.4-t)*2),[.6,3.2,.9]),t>.5&&!a&&(a=!0,f2(e,130,1,.12)),t>.5&&Rp(.055*o),t>3.4||Wt.phase!=="alive")return Io.visible=!1,!1}})},blackhole(e){let t=Ou(2,1,1,1),a=0,o=0;In.push({update(n){a+=n;let r=Math.min(1,a/1.4)*Math.min(1,(9-a)/.8);if(uw(t,un.copy(e).multiplyScalar(6371*1.1)),t.scale.setScalar(6371*.42*Math.max(.01,r)),t.material.uniforms.uT.value=a,t.material.uniforms.uK.value=r,F.shake=Math.max(F.shake,.1),Rp(.028*n),o-=n,o<0&&(o=.9,ki(e,30+a*5,.6,!0),Ss(e,.5)),a>9||Wt.phase!=="alive")return Gn.remove(t),t.material.dispose(),Wt.phase==="alive"&&f2(e,110,.9,.02),!1}})},throwmoon(e){Tp(e,"throwmoon")},throwmars(e){Tp(e,"throwmars")},throwvenus(e){Tp(e,"throwvenus")},throwearth(e){Tp(e,"throwearth")},throwjupiter(e){Tp(e,"throwjupiter")},throwstar(){Wt.phase!=="alive"||E0.on||(fS(Gn,Se.eye,q5()),Wt.phase="cracking",Sa=0,kp=[],Io.visible=!1)},laser(e,t=0,a,o="laser"){if(!e||Wt.phase!=="alive"){(!In.length||!t)&&(Io.visible=!1);return}let n=iw[o]||iw.laser;JR(Se.eye.clone().addScaledVector(aa.set(0,-1,0).applyQuaternion(Vf),D0.dist*.25),e.clone().multiplyScalar(sw(e)),55*n[1]*(D0.dist/6371/3.4),n[0]),Rp(n[2]*t),rw-=t,rw<0&&(rw=.22,ki(e,17*n[1],.35,!0)),F.shake=Math.max(F.shake,.05)}};function JR(e,t,a,o){let n=un.copy(t).sub(e),r=n.length(),s=ak.copy(e).addScaledVector(n,.5);n.divideScalar(r);let l=s.clone().sub(Se.eye).normalize(),u=n.clone().cross(l).normalize(),i=u.clone().cross(n).normalize();Io.position.copy(s).sub(Se.eye),Io.quaternion.setFromRotationMatrix(ok.makeBasis(u,n,i)),Io.scale.set(a,r,1),Io.material.uniforms.uCol.value.set(...o),Io.material.uniforms.uT.value=F.t%100,Io.visible=!0}var h2=e=>!!nk[e]||e in iw,mF=(e,t)=>{if(Wt.phase!=="alive")return null;let a=6371*Se.G,o=e.dot(t),n=o*o-e.lengthSq()+a*a;return n<0||o>0?null:e.clone().addScaledVector(t,-o-Math.sqrt(n)).normalize()},rk=()=>{for(let e=In.length-1;e>=0;e--)In[e].stop&&(In[e].stop(),In.splice(e,1))},so=null,Nf=0,sl=0,sk=0,Ks=()=>(Se.G0||1)*(1+Nf),dF=()=>Math.max(Math.min(ZR*Math.max(Ks(),.3),ZR*1.2),Ks()*1.4);function vF(e){D0.pitch=L(D0.pitch,-1.45,1.45),D0.dist=L(D0.dist,6371*1.3*Math.max(1,Se.G),6371*(Wt.phase==="alive"?118:12)*Math.max(1,Se.G,Wt.phase!=="alive"?60*Math.max(1,Ks()):1));let t=Math.cos(D0.pitch);aa.set(Math.cos(D0.yaw)*t,Math.sin(D0.yaw)*t,Math.sin(D0.pitch)).multiplyScalar(D0.dist),Se.setEye(aa),e.quaternion.setFromRotationMatrix(ok.lookAt(aa,un.set(0,0,0),un.clone().set(0,0,1)))}function xF(e){for(let t of Ht)t.star||!G0(t)||t.state.phase!=="alive"||t===Ae||t.C.distanceTo(Nt)<e&&(t.state.phase="gone",t.state.integ=0,t.state.atmoK=0,kp.push(t),Ho.eat(t))}var ik=0;Se.leave=e=>{Ya=null,r2(),qc(0),rk(),e&&(sk=sl),Nf=sl=0,u2(0,-1),Jy(),Ed(),E0.on&&(Wt.phase="gone",Wt.integ=0,Ws=60,Se.G=.03,e0.gold=1,e0.axis.copy(E0.axis),e0.from=ra),e&&(ik=Wt.phase==="gone"?e0.gold:0),Vd(),e0.k=0,e0.gold=0,so&&(so.visible=!1)};Se.back=()=>{Nf=sl=sk,Vd(),e0.k=0,e0.gold=ik,e0.from=ra,so&&(so.visible=!1)};var ek=()=>{let e=Q.distanceTo(Nt),t=Q.distanceTo(ka)/e;return Wt.phase==="gone"?[Math.min(1,16e7/e),Math.min(1,16e7/e)]:[t,Q0.scale/Se.G]},c2=!1,Pf=0,tk=e=>{if(aa.copy(ka).sub(Q),aa.applyQuaternion(uF.copy(e.quaternion).invert()),aa.z>=0)return!1;let t=Math.tan(e.fov*Math.PI/360),a=.5-.5*aa.x/(aa.z*t*e.aspect),o=.5-.5*aa.y/(aa.z*t),n=Math.min(a*e.aspect,(1-a)*e.aspect,o,1-o);return n<=.04?!1:(ex(a,o,Math.min(n*.98,.46)),!0)},lw=!1,Ya=null;function cw(e,t,a,o=Se){Vf.copy(t.quaternion),$M(e),Se.Waves.update(e);for(let s=In.length-1;s>=0;s--)In[s].update(e)===!1&&In.splice(s,1);let n=Wt.phase==="alive"?1-Wt.integ:Wt.phase==="cracking"&&!E0.on?Gs?1:1-.95*q(mr-1.5,mr+Sp,Sa):0;if(n>.1&&(Of-=e,Of<0)){Of=D(.7,1.3)*(.75+9*(1-n)**2);let s=Math.random()<.7?aa.copy(Se.eye).normalize().multiplyScalar(.8).add(un.randomDirection()).normalize():aa.randomDirection(),l=D(26,46)+44*n;N5(s,l,u=>{Wt.phase!=="gone"&&(Lu(u,Math.round(6+14*n),.35+.8*n,l/800),Pr(u,.5+n),F.shake=Math.max(F.shake,.08+.2*n),n>.5&&Se.Waves.pulse(u.clone().multiplyScalar(6371),.18*n),Ho.fall(.15+.35*n))})}Wt.phase==="alive"&&(Nf+=(sl-Nf)*(1-Math.exp(-e*.55)),Se.G=Ks()),u2(e,Wt.phase==="gone"?Ws:-1,o),qR(e,Se.eye,6371*Se.G,Wt.phase!=="gone"&&!E0.on),I5(1-Wt.integ);let r=F0.col;if(Wt.phase==="cracking"&&E0.on){Sa+=e;let s=mS(e),l=q(.7,1,Sa/y1),u=Ks();r.set(1+.25*l,1+.22*l,1+.35*l),Se.G=u;{let i=6371*u*L(2.95/(.554*Math.min(1.6,innerWidth/innerHeight)),6,12.5);D0.dist<i&&(D0.dist+=(i-D0.dist)*(1-Math.exp(-e*.9)))}{let i=ra*u*(1.3+3.6*q(0,5,Sa));aa.subVectors(a.pos,Nt);let c=aa.length();c<i&&a.at!==Ae&&(un.copy(aa).multiplyScalar(i/c-1),a.pos.add(un),a.camPos.add(un),a.landed=!1)}s&&(Wt.integ=0,vS(),Wt.phase="gone",Ws=0,e0.gold=1,e0.axis.copy(E0.axis),e0.from=ra*u,Se.G=.03,so=so||Ou(1,1,1,1),F.shake=1.8,Ho.burst())}else if(Wt.phase==="cracking"){Sa+=e,Io.visible=!1;let s=Se.G,l=dF(),u=Ks();if(c2||(c2=!0,Pf=_f*.6,jM(),Ms||TM()),!Ms&&Sa<mr+Sp){let f=L((Sa-_f)/(mr-_f),0,1),h=Sa>mr;if(Pf-=e,Pf<0){Pf=h?D(.45,.7):D(1.5,2.5);let p=h?.9:.75+.7*f;RM(p,un.copy(Se.eye).normalize()),tk(t)&&tx(.1+.16*f),F.shake=Math.max(F.shake,.15+.3*p),Ho.fall(.2+.3*f)}kM(e)}if(Sa<mr){let f=L((Sa-_f)/(mr-_f),0,1),h=1-Math.pow(1-Math.pow(f,1.75),1.35),p=Math.sin(Sa*1.35)*.55+Math.sin(Sa*.83+1)*.45;Se.G=u*Math.exp(Math.log(l/u)*h)*(1+(.01*q(0,_f,Sa)+.03*Math.sin(Math.PI*Math.min(1,f*1.1)))*p*(Ms?1:.3));let v=q(0,mr*.6,Sa);r.set(1+.55*v,1-.3*v,1-.66*v),l1(v,0),F.shake=Math.max(F.shake,.03+.18*f)}else if(Sa<mr+Sp){let f=(Sa-mr)/Sp;if(Se.G=l*(1+.016*Math.sin(f*9)+.022*f*Math.sin(f*f*34)),F.shake=Math.max(F.shake,.18+.4*f),!lw){lw=!0;for(let h of Wa())h.state.phase==="alive"&&!h.gas&&!h.small&&h.C.distanceTo(Nt)<3e8&&h.Fire.bleed(h.sun.clone(),.95,.42,F.t,{fuel:5,sea:!1,tau:13})}}else{let f=Math.min(1,(Sa-mr-Sp)/fF);(!Ya||Ya.back)&&(Ya={dist:D0.dist,rain:0,wave:0,boom:!1,near:bo});let h=m=>m<.1?1-.015*(m/.1)**2:m<.6?.985-.665*Math.pow((m-.1)/.5,2.1):m<.76?.32+.075*Math.sin(Math.PI*Math.pow((m-.6)/.16,.8)):m<.955?Vr?.32*Math.pow(1-Math.pow((m-.76)/.195,1.7),.9):.32*(1-(Ms?.45:.2)*Math.pow((m-.76)/.195,1.7))*(1-(Ms?.8:.99)*q(Ms?.92:.895,Ms?.955:.94,m)):0,p=h(f);Ms||AM(h,f),Se.G=Math.max(.03,l*p+.03)*(1+.012*Math.sin(Sa*31)*q(.1,.5,f));let v=q(.42,.9,f),g=1-q(.8,.96,f);r.set((1.55-.75*v)*g+.03,(.7+.22*v)*g+.03,(.34+1*v)*g+.05),l1(1-q(.25,.66,f),v),qc(Ya.near),D0.dist=Ya.dist*(1-.5*q(.08,.66,f)),F.shake=Math.max(F.shake,.15+.55*q(.1,.6,f)),Ya.rain+=e*(.1+.75*q(.05,.75,f)),f<.9&&(Ya.wave-=e)<0&&(Ya.wave=.55,Ss(aa.randomDirection(),.7)),!Ya.boom&&f>.6&&(Ya.boom=!0,F.shake=1.3,Se.Waves.pulse(aa.set(0,0,0),.9),Ho.fall(1));let y=L((f-.6)/.36,0,1);XR(Gn,{r:Se.G/l,fall:Ya.rain,k:1.5*q(.03,.22,f)*(1-(Vr?q(.88,.97,f):q(.84,.965,f))),hot:q(.35,.8,f),shells:[[1-.2*f,.95*q(.1,.24,f)*(1-q(.55,.95,f)),.1+.75*f,[1.05,.36,.08]],[.36+1.5*Math.pow(y,.75),1.5*q(0,.08,y)*(1-q(.35,1,y)),.05+.55*y,[.5,.72,1.25]]],wide:(1+.5*YM())*(Vr?1:1-.72*q(.945,1,f)),core:q(.8,.955,f)*(1-(Vr?.75:.35)*q(.975,1,f)),ring:Vr?q(.76,.8,f)*(1-q(.8,.985,f)):0},Se.eye,6371*l,...ek(),F.t),!Vr&&tk(t)&&(f>.68?XM(L((f-.68)/.275,0,1)):f>.12&&(Pf-=e)<0&&(Pf=D(.35,.6),tx(.22+.25*f))),f>=1&&(Wt.phase="gone",Ws=0,c2=!1,H5(),e0.gold=0,Se.G=.03,r2(),qc(0),Ya={back:Ya.dist},so=so||Ou(1,1,1,1),F.shake=1.8,Ho.burst())}Se.G>s&&xF(ra*Se.G),!Ya&&Se.G>u*1.02&&(D0.dist*=Math.pow(Se.G/s,.93));let i=ra*Se.G*1.35;aa.subVectors(a.pos,Nt);let c=aa.length();c<i&&a.at!==Ae&&(un.copy(aa).multiplyScalar(i/c-1),a.pos.add(un),a.camPos.add(un),a.landed=!1)}if(Wt.phase==="gone"){Ws+=e,Se.dead=Ws;let s=Ws;Ya&&Ya.back&&s<7&&(D0.dist+=(Math.max(Ya.back,D0.dist)-D0.dist)*(1-Math.exp(-e*.9))),e0.r=25e5+23e7*(1-Math.exp(-s/17))*Math.min(1,.4+s/5)+25e4*s,e0.heat=Math.exp(-s/3.2),e0.k=Math.min(1,s/.7)*(.17+1.05*Math.exp(-s/5.5))*(.6+.4*Math.exp(-Math.max(0,s-40)/80));let l=Math.min(1,s/.9)*Math.exp(-Math.max(0,s-.9)/5),u=Math.exp(-s/40);if(r.set((.12+.72*l)*u,(.13+.8*l)*u,(.17+1.05*l)*u),s>110&&r.set(.008,.009,.012),e0.gold&&(e0.r=e0.from*(.9+1.5*Math.min(s,40))+15e7*(1-Math.exp(-(s**1.35)/34))+2e5*s,e0.heat=Math.exp(-s/2.4),e0.k=Math.min(1,s/.5)*(.42+.75*Math.exp(-s/9))*(.6+.4*Math.exp(-Math.max(0,s-40)/80)),s<110&&r.set((.12+.95*l)*u,(.13+.74*l)*u,(.17+.42*l)*u),s<15)){let i=6371*e0.r/ra*2.7;D0.dist<i&&(D0.dist+=(Math.min(i,6371*Math.max(480,62*Ks()))-D0.dist)*(1-Math.exp(-e*.8)))}if(e2(q(10,60,s)),so){let i=Math.min(1,s/.5)*Math.exp(-s/2.6);so.visible=i>.01,so.visible&&(uw(so,ak.set(0,0,0)),so.scale.setScalar(so.position.length()*.34*(.6+.4*i)),so.material.uniforms.uCol.value.set(...e0.gold?[1.6,1.3,.85]:[1.2,1.35,1.7]),so.material.uniforms.uK.value=i*.75)}}else Wt.phase==="alive"&&e0.k>0&&(e0.k=Math.max(0,e0.k-e*.7),e0.k||(e0.gold=0));dS(Se.eye,Vf,6371*Ks(),Wt.phase==="gone"?Ws:-1,Wt.phase==="gone"?e0.r/ra/Ks():0,...ek())}function gF(){Nf=sl=0,rk(),Vd(),Jy(),Of=3,Wt.phase="alive",c2=!1,H5(),Wt.integ=1,Se.G=Se.G0||1,F0.col.set(1,1,1),e2(0),l1(0,0),Ed(),lw=!1,Ya=null,r2(),qc(0),so&&(so.visible=!1),D0.dist=6371*3.4;for(let e of kp)e.state.phase="alive",e.state.integ=1,e.state.atmoK=1,e.awake&&e.end.rebuild();kp=[]}Object.assign(Se.end,{orbit:D0,Weapons:nk,cameraUpdate:vF,pick:mF,rebuild:gF,startOrbitFrom(e){let t=e.clone().normalize();D0.yaw=Math.atan2(t.y,t.x)+.35,D0.pitch=L(Math.asin(t.z)*.6+.1,-1,1),D0.dist=6371*(Wt.phase==="gone"?470:3.4*Math.max(1,Se.G))},cometHit:e=>{Wt.phase==="alive"&&f2(e,60,.8,.06)},beamPiece(){},shootPiece(){},update(){}});var fw=()=>{let e=[Ou(0,1,1,1),Ou(1,1,1,1),Ou(2,1,1,1)];for(let t of e)Gn.remove(t);return[...e,...QR(Gn),Io,ew.mesh,...WR(),l2.children[0]]},hw=E0,pw=()=>hS(Gn),mw={splash:ew,end(){Wt.integ=1e-4,Rp(1)},get t(){return Wt.phase==="gone"?Ws:Sa}};import*as Fa from"three";var Ca=-.72,yF=18.35,wF=110,Gf=e=>Math.log10(wF*e.R*(e.star?Math.max(1,e.G||1):1)),vw=new d(0,0,1),bF=new Fa.Matrix4,EF=new d,lk=new d,If=new d,dw=new Fa.Quaternion,Vu=new d,dr=new d,qf=new d,p2=new d,uk=(e,t,a,o)=>{let n=L(t.dot(a),-1,1),r=Math.acos(n);if(r<1e-4)return e.copy(a);if(r>3.1)return e.copy(t).lerp(If.set(a.y,-a.x,a.z).normalize(),o<.5?o*2:2-o*2).normalize();let s=Math.sin(r),l=Math.sin((1-o)*r)/s,u=Math.sin(o*r)/s;return e.set(t.x*l+a.x*u,t.y*l+a.y*u,t.z*l+a.z*u).normalize()},MF=e=>e.set(ha.x,ha.y,ha.z).applyAxisAngle(vw,-Va(je.jd)),ck=e=>e.applyAxisAngle(vw,Va(je.jd)),fk=e=>e.applyAxisAngle(vw,-Va(je.jd)),Kt={S:Ca,to:Ca,v:0,on:!1,hand:!1,far:new d,aimed:!1,seat:!1,start(e){this.on||(this.on=!0,this.S=Nu.S0,this.v=0,this.aimed=!1,this.seat=Nu.s.inside,Nu.s.inside=!1),this.to=L(e,Ca,yF)},pinch(e){this.hand=!0,this.start((this.on?this.to:Ca)-Math.log10(e)*1.25)},reset(){this.on&&this.seat&&(Nu.s.inside=!0),this.on=this.aimed=!1,this.S=this.to=Ca,this.v=0},back(e,t){this.on||(this.seat=Nu.s.inside,Nu.s.inside=!1),this.on=!0,this.S=e,this.to=Math.min(this.to,e-.01),this.v=0,this.far.copy(t),this.aimed=!0},drag(e,t){this.ox=(this.ox||0)-e*.006,this.oy=L((this.oy||0)+t*.006,-1.2,1.2)},update(e,t,a){if(!this.on)return!1;let o=a.at,n=Gf(o),r=this.hand?7:2.7,s=L((this.to-this.S)*(this.hand?6:1.7),-r,r);if(this.v+=(s-this.v)*(1-Math.exp(-e*(this.hand?16:3.2))),this.S+=this.v*e,this.to<=Ca&&this.S<Ca+.012)return this.reset(),this.ox=this.oy=0,!1;this.S=Math.max(Ca,this.S),qf.copy(a.pos).sub(o.C);let l=qf.length(),u=qf.divideScalar(l||1),i=this.S,c=Math.min(n-.7,Math.log10(2.6*o.R));p2.copy(a.camPos).sub(a.pos);let f=p2.length();p2.divideScalar(f);let h=Math.pow(10,i)*(1+(f/.19055-1)*(1-q(Ca,.6,i))),p=q(c,n,i);this.aimed||this.far.copy(u);let v=q(-.45,Math.min(1.5,c),i);uk(Vu,p2,u,v),p>0&&uk(Vu,u,this.far,p),MF(lk),dr.copy(a.u).lerp(a.f,v),dr.lengthSq()<.01&&dr.copy(a.f),dr.normalize();let g=q(Math.max(1.6,c-1.6),n-.15,i);if(dr.lerp(lk.addScaledVector(dr,.02),g).normalize(),this.ox||this.oy){if(!this.to||this.to<=Ca){let m=Math.exp(-e*2);this.ox*=m,this.oy*=m}Vu.applyAxisAngle(dr,this.ox||0),If.crossVectors(dr,Vu).normalize(),Vu.applyAxisAngle(If,-(this.oy||0)*(i<1.5?.4:1))}if(p>0?(Q.copy(o.C).addScaledVector(Vu,l+h),qf.copy(o.C)):(Q.copy(a.pos).addScaledVector(Vu,h),qf.copy(a.pos).addScaledVector(a.f,.6*(1-q(Ca,.4,i)))),i<3&&o.state.phase!=="gone"){let m=o.altitude(Q),x=Math.min(.02,h*.1);m<x&&Q.addScaledVector(u,x-m)}If.copy(qf).sub(Q).normalize(),Math.abs(dr.dot(If))>.995&&dr.addScaledVector(a.r,.2),dw.setFromRotationMatrix(bF.lookAt(EF,If,dr));let y=q(Ca,Ca+.45,i);return y<1?t.quaternion.copy(a.camQ).slerp(dw,y):t.quaternion.copy(dw),i>=n}},Nu={s:null,S0:Ca},hk=e=>{Nu.s=e},xw=new Fa.Mesh(new Fa.PlaneGeometry(2,2),new Fa.ShaderMaterial({transparent:!0,depthTest:!1,depthWrite:!1,uniforms:{t:{value:null},uK:{value:0},uZ:{value:1}},vertexShader:"varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }",fragmentShader:"uniform sampler2D t; uniform float uK, uZ; varying vec2 vUv; void main(){ vec2 p=(vUv-0.5)/uZ+0.5; gl_FragColor=vec4(texture2D(t,p).rgb,uK); }"}));xw.frustumCulled=!1;var pk=new Fa.Scene,SF=new Fa.OrthographicCamera(-1,1,1,-1,0,1),Ap=new Fa.Vector2;pk.add(xw);var zp={k:0,tex:null,S0:0,last:0,take(e,t){e.setRenderTarget(null),e.getDrawingBufferSize(Ap),(!this.tex||this.tex.image.width!==Ap.x||this.tex.image.height!==Ap.y)&&(this.tex&&this.tex.dispose(),this.tex=new Fa.FramebufferTexture(Ap.x,Ap.y),this.tex.minFilter=this.tex.magFilter=Fa.LinearFilter),e.copyFramebufferToTexture(this.tex),this.k=1,this.S0=t,this.last=F.now||0},draw(e,t,a){if(this.k<=0||(this.k=Math.max(0,this.k-a/.4),this.k<=0))return;let o=xw.material.uniforms;o.t.value=this.tex,o.uK.value=this.k*this.k*(3-2*this.k),o.uZ.value=1;let n=e.autoClear;e.autoClear=!1,e.setRenderTarget(null),e.render(pk,SF),e.autoClear=n}};import*as Bf from"three";var mk=400,Uf=new Bf.Quaternion,gw=new Bf.Quaternion,m2=new Bf.Quaternion,TF=new Bf.Matrix4,d2=new d,dk=new d,RF=new d,vk=new d(1,0,0),xk=new d(0,1,0),V0={z:1,to:1,w:null,ox:0,oy:0,k:0,get on(){return this.to>1.02||this.z>1.05},at(e,t){this.w=e,this.ox=this.oy=0,this.to=L(t,1,mk)},pinch(e){this.to=L(this.to*e,1,mk),this.to<1.03&&(this.to=1)},close(){this.to=1},drag(e,t,a,o){let n=2*Math.tan(o*Math.PI/360)/a;this.w?(this.ox+=e*n,this.oy+=t*n):Uf.multiply(m2.setFromAxisAngle(xk,e*n)).multiply(m2.setFromAxisAngle(vk,t*n)).normalize()},update(e,t,a,o){if(F.mode!=="flight"){this.z=this.to=1,this.w=null,this.k=0,F.zoom=1;return}let n=this.k;this.z=Math.exp(Math.log(this.z)+(Math.log(this.to)-Math.log(this.z))*(1-Math.exp(-e*4.5))),this.to===1&&this.z<1.01&&(this.z=1);let r=this.to>1.02;if(this.k=L(this.k+(r?e*2.2:-e*2.2),0,1),!n&&r&&Uf.copy(t.quaternion),!this.k){this.w=null,F.zoom=1;return}if(this.w){let l=this.w==="sun"?dk.copy(Q).add(o.sun):dk.copy(this.w.C);l.sub(Q).normalize(),d2.copy(a),Math.abs(d2.dot(l))>.98&&d2.set(0,1,0).applyQuaternion(t.quaternion),gw.setFromRotationMatrix(TF.lookAt(RF,l,d2)).multiply(m2.setFromAxisAngle(xk,this.ox)).multiply(m2.setFromAxisAngle(vk,this.oy));let u=Uf.angleTo(gw);Uf.slerp(gw,u<.02/this.z?1:1-Math.exp(-e*7))}let s=this.k*this.k*(3-2*this.k);t.quaternion.slerp(Uf,s),F.zoom=this.z,F.look.set(0,0,-1).applyQuaternion(t.quaternion)},carried(e){this.k&&!this.w&&Uf.premultiply(e)}};var fe={resized:!1,swap:null,dive:null,aim:null,weapon:"asteroid",tookDt:.016666666666666666,failed:null,Sharp:null,scale:1,milky:null};import*as ga from"three";import*as Z0 from"three";var Un=$?110:200,$s=new Float64Array(Un*3),Cp=new Float32Array(Un*3),qu=new Float32Array(Un).fill(9),gk=new Float32Array(Un).fill(1),yk=new Float32Array(Un),wk=new Float32Array(Un),bk=new Float32Array(Un),v2=new Float32Array(Un*3),Sk=new Float32Array(Un*4),Xs=new Z0.InstancedBufferGeometry;Xs.setAttribute("position",new Z0.BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0]),3));Xs.setIndex([0,1,2,0,2,3]);Xs.setAttribute("iP",new Z0.InstancedBufferAttribute(v2,3).setUsage(Z0.DynamicDrawUsage));Xs.setAttribute("iA",new Z0.InstancedBufferAttribute(Sk,4).setUsage(Z0.DynamicDrawUsage));Xs.instanceCount=0;var Hp=new Z0.ShaderMaterial({uniforms:{tN:{value:null},uCol:{value:new d},uSpray:{value:new d(.8,.86,.9)},uDay:{value:1},uGlow:{value:0}},transparent:!0,depthWrite:!1,vertexShader:ve+`
attribute vec3 iP;
attribute vec4 iA;
varying vec2 vC;
varying vec4 vA;
varying float vNr;
void main(){
  vC=position.xy;
  vA=iA;
  vec4 mv=modelViewMatrix*vec4(iP,1.0);
  float an=iA.z*40.0+iA.y*(fract(iA.z*7.0)-0.5)*1.5, c=cos(an), s=sin(an);
  mv.xy+=vec2(c*position.x-s*position.y,s*position.x+c*position.y)*iA.x;
  vNr=smoothstep(0.05,0.17,-mv.z)*smoothstep(0.0,0.012,iA.x);
  gl_Position=projectionMatrix*mv;`+le+"}",fragmentShader:xe+`
uniform sampler2D tN;
uniform vec3 uCol, uSpray;
uniform float uDay, uGlow;
varying vec2 vC;
varying vec4 vA;
varying float vNr;
void main(){`+de+`
 float t=vA.y, spray=floor(vA.w), k=fract(vA.w);
 vec2 q=vC*0.22+vec2(vA.z*5.0,vA.z*3.0);
 float n=texture2D(tN,q-t*0.04).r*0.6+texture2D(tN,q*2.6+t*0.07).g*0.4;
    float d=length(vC), a=vNr*smoothstep(0.0,0.6,1.0-d+(n-0.5)*1.3-t*0.25)*(1.0-t)*(1.0-t)*smoothstep(0.0,0.06,t)*k;
    if(a<0.004) discard;
    vec3 c=mix(uCol,uSpray,spray)*(uDay*(0.55+0.7*n)+0.015);
    c+=vec3(0.62,0.34,1.0)*uGlow*exp(-t*9.0)*0.10;
    gl_FragColor=vec4(c*a,a);
    }`,blending:Z0.CustomBlending,blendEquation:Z0.AddEquation,blendSrc:Z0.OneFactor,blendDst:Z0.OneMinusSrcAlphaFactor,blendSrcAlpha:Z0.ZeroFactor,blendDstAlpha:Z0.OneFactor}),Ys=new Z0.Mesh(Xs,Hp);Ys.frustumCulled=!1;Ys.renderOrder=6;Ys.visible=!1;var Ek={earth:[.4,.34,.26],moon:[.34,.33,.32],mars:[.56,.31,.18],comet:[.62,.7,.76],ceres:[.3,.29,.28],exo:[.4,.33,.27]},Mk=0,Wf=0,il=new d,js=new d,Qs=new d,kF=new d;Rr.push((e,t,a)=>{if(Ys.visible)for(let o=0;o<Un;o++){if(qu[o]>=1)continue;let n=o*3;Qs.fromArray($s,n).sub(e).applyQuaternion(a).add(e).add(t),$s[n]=Qs.x,$s[n+1]=Qs.y,$s[n+2]=Qs.z,Qs.fromArray(Cp,n).applyQuaternion(a).toArray(Cp,n)}});function Tk(e,t,a,o,n){Hp.uniforms.tN.value=zt(),il.copy(t.pos).sub(t.at.C).normalize(),Hp.uniforms.uDay.value=L(il.dot(at)*3+.2,0,1),Hp.uniforms.uGlow.value=a,Hp.uniforms.uCol.value.fromArray(Ek[t.at.name]||Ek.earth);let r=L(1-(o-n)/.13,0,1)*L(a-.35,0,1.6)*L(1.3-t.speed/.5,0,1);if(Wf+=e*r*($?46:80),Wf=Math.min(Wf,6),r>0){let u=t.at.ground.isSea(t.at.toLocal(t.pos,kF).normalize())?1:0;for(;Wf>=1;){Wf-=1;let i=Mk;Mk=(i+1)%Un;let c=D(0,6.2832);js.copy(t.r).multiplyScalar(Math.cos(c)).addScaledVector(t.f,Math.sin(c)*.8-.75),js.addScaledVector(il,-js.dot(il));let f=js.length()||1;js.divideScalar(f),Qs.copy(t.pos).addScaledVector(t.f,-.038).addScaledVector(il,-o+.006).addScaledVector(t.r,D(-.012,.012)).addScaledVector(js,D(.01,.035)),$s.set([Qs.x,Qs.y,Qs.z],i*3);let h=D(.05,.13)*(.5+.5*r)*Math.min(1.4,f);Cp.set([js.x*h+il.x*h*.12,js.y*h+il.y*h*.12,js.z*h+il.z*h*.12],i*3),qu[i]=0,gk[i]=D(1.6,3.6),yk[i]=D(.012,.026)*(.6+.6*r),wk[i]=Math.random(),bk[i]=u+Math.min(.95,.35+.5*r)}}else Wf=0;let s=0,l=Math.exp(-e*1.5);for(let u=0;u<Un;u++){if(qu[u]>=1||(qu[u]+=e/gk[u],qu[u]>=1))continue;let i=u*3;for(let c=0;c<3;c++)$s[i+c]+=Cp[i+c]*e,Cp[i+c]*=l;v2[s*3]=$s[i]-Q.x,v2[s*3+1]=$s[i+1]-Q.y,v2[s*3+2]=$s[i+2]-Q.z,Sk.set([yk[u]*(1+2.6*Math.pow(qu[u],.6)),qu[u],wk[u],bk[u]],s*4),s++}Xs.instanceCount=s,Ys.visible=s>0,s&&(Xs.attributes.iP.needsUpdate=!0,Xs.attributes.iA.needsUpdate=!0)}var Js={};j0(Js,{carry:()=>Hw,dbg:()=>LF,debug:()=>PF,events:()=>b2,group:()=>ns,line:()=>Aw,riding:()=>M2,steer:()=>zw,steering:()=>rs,turn:()=>FF,update:()=>Fw,watch:()=>Cw});import*as y0 from"three";var w2=Nt,Lk=.32,vr=.8,Mw=Lk/(1-vr),AF=300,zF=Xe.C.clone(),Op=zF.clone().sub(w2),Tw=Op.length()/o0;Op.normalize();var jf=new d().crossVectors(Op,new d(.3,.2,1)).normalize(),_k=-Math.acos(L((Lk*(1+vr)/Tw-1)/vr,-1,1)),Rw=Op.clone().applyAxisAngle(jf,-_k),Pk=new d().crossVectors(jf,Rw),Rk=2*Math.atan(Math.sqrt((1-vr)/(1+vr))*Math.tan(_k/2)),Ok=Rk-vr*Math.sin(Rk),os=Ok,_p=(e,t)=>{let a=e;for(let o=0;o<12;o++)a-=(a-vr*Math.sin(a)-e)/(1-vr*Math.cos(a));return t.copy(Rw).multiplyScalar((Math.cos(a)-vr)*Mw*o0).addScaledVector(Pk,Math.sqrt(1-vr*vr)*Math.sin(a)*Mw*o0).add(w2)},$o=new d,Bn=new d,ul=new d,Xf=new d,ll=new d,ts=new d,g2=Xe.C.clone(),ns=new y0.Group,Qo=null,Sw=null,Vk=0,Fp=0,Za=null,Zs=0,Dp=1,as=0,Lp=Tw,Kf=Xe.R/65,b2={hit(){},tip(){}},Nk=new y0.CylinderGeometry(1,1,1,20,6,!1);Nk.translate(0,.5,0);var Pp=new y0.Mesh(Nk,new y0.ShaderMaterial({side:y0.BackSide,transparent:!0,depthWrite:!1,depthTest:!1,...n0,uniforms:{...rt.U,tN:{value:null},uC:{value:new d},uAx:{value:new d},uCv:{value:new d},uFw:{value:new d},uFar:{value:6e8},uL:{value:1},uK:{value:0},uT:{value:0},uHead:{value:2500},uNear:{value:1}},vertexShader:`
uniform vec3 uC, uAx, uCv;
uniform float uL, uHead;
varying vec3 vD;
void main(){
  vec3 s=normalize(cross(uAx,uCv)), v=cross(s,uAx);
  float x=position.y*position.y*uL*1.15;
  vec3 p=uC+uAx*(x-uHead*14.0*(1.0-position.y))+(s*position.x+v*position.z)*(uHead*14.0+max(x,0.0)*0.68);
  vD=normalize(p)*1000.0;
  gl_Position=projectionMatrix*viewMatrix*vec4(vD,1.0);
}`,fragmentShader:`
uniform highp sampler2D tSceneD;
uniform sampler2D tN;
uniform vec3 uSceneP, uC, uAx, uCv, uFw;
uniform float uFar, uL, uK, uT, uHead, uNear;
varying vec3 vD;
void main(){
  if(uSceneP.z<0.5) discard;
  vec3 d=normalize(vD);
  float z=texture2D(tSceneD,gl_FragCoord.xy*uSceneP.xy).r, lim=z>0.9995 ? 1e10 : (exp2(z*log2(uFar+1.0))-1.0)/max(dot(d,uFw),0.05);
  float tn=dot(uC,d);
  vec3 q=d*tn-uC;
  float s=sqrt(uHead*uHead+dot(q,q));
  vec3 col=vec3(0.62,0.86,0.80)*0.30*uHead/s*(atan((min(lim,1e9)-tn)/s)+atan(tn/s))*uNear*pow(max(0.0,1.0-length(q)/(uHead*13.0)),2.0);   // the head: light falling off all round it
  float da=dot(d,uAx);
  vec3 dp=d-uAx*da, cp=uC-uAx*dot(uC,uAx);
  float tc=clamp(dot(cp,dp)/max(dot(dp,dp),1e-7),0.0,4e9), xe=-dot(uC,uAx);
  if(da>1e-4) tc=min(tc,max(0.0,(0.4*uL-xe)/da));
  else if(da<-1e-4) tc=min(tc,max(0.0,xe/-da));
  float xc=clamp(dot(d*tc-uC,uAx),0.0,uL), h=0.45*(uHead*0.5+0.040*xc), a0=-min(log(tc/h+sqrt(tc*tc/h/h+1.0)),3.4), m=uL*1.6/h, a1=log(m+sqrt(m*m+1.0)), st=(a1-a0)/20.0;
  float ion=0.0, dust=0.0;
  for(int i=0;i<20;i++){
    float u=a0+(float(i)+0.5)*st, e=exp(u), t=tc+h*0.5*(e-1.0/e);
    if(t<0.0 || t>lim) continue;
    float dt=h*0.5*(e+1.0/e)*st;
    vec3 p=d*t-uC;
    float x=dot(p,uAx);
    if(x<-uHead || x>uL*1.1) continue;
    float X=max(x,0.0), f=X/uL, on=smoothstep(-uHead,uHead*0.8,x); // it gathers round the head, it does not start at a wall
    dt*=on;
    vec3 o=p-uAx*x;
    float w=uHead*0.5+0.040*X, r2=dot(o,o)/(w*w);
    if(r2<16.0) ion+=min(dt/w,1.6)*exp(-r2)*(1.0-smoothstep(0.35,1.0,f))*(0.35+0.65*exp(-f*5.0));
    vec3 od=o-uCv*0.20*X*X/uL;
    float wd=uHead*0.7+0.13*X, r3=dot(od,od)/(wd*wd);
    if(r3<16.0) dust+=min(dt/wd,1.1)*exp(-r3)*pow(max(0.0,1.0-f/0.85),1.5)*(0.25+0.75*exp(-f*7.0));
    }
  vec3 pc=d*tc-uC;
  vec3 sd=normalize(cross(uAx,uCv));
  vec3 vv=cross(sd,uAx);
  float lx=log(max(xc,uHead)/uHead), wi=uHead*0.5+0.040*xc;
  float ang=dot(pc,vv)/wi+dot(pc,sd)/wi*0.6;
  float n1=texture2D(tN,vec2(ang*0.16,lx*0.10-uT*0.010)).r, n2=texture2D(tN,vec2(ang*0.40+n1*0.12,lx*0.21-uT*0.022)).g, n3=texture2D(tN,vec2(dot(pc,vv)/(uHead+0.13*xc)*0.30,lx*0.05-uT*0.003)).r;
  float fil=mix(1.0,0.25+1.9*smoothstep(0.30,0.85,n1*0.5+n2*0.5),smoothstep(0.3,1.6,lx));
  col+=vec3(0.20,0.46,1.0)*ion*0.30*fil*mix(0.06,1.0,uNear)+vec3(1.0,0.86,0.64)*dust*0.24*(0.6+0.8*n3)*mix(0.035,1.0,uNear);
  col*=uK*(1.0-0.8*smoothstep(0.90,0.999,da)); // looking straight down the tail it would pile up into a bright plug
  gl_FragColor=vec4(col/(1.0+max(col.r,max(col.g,col.b))*0.9),1.0);
  }`}));Pp.frustumCulled=!1;Pp.renderOrder=4;ns.add(Pp);var HF=$?48:84,y2=[],qk=new y0.ShaderMaterial({uniforms:{uSun:{value:new d(0,0,1)}},vertexShader:ve+`
varying vec3 vN, vP;
void main(){
  vec4 mv=modelViewMatrix*instanceMatrix*vec4(position,1.0);
  vN=normalize(mat3(instanceMatrix)*normal);
  vP=position;
  gl_Position=projectionMatrix*mv;`+le+" }",fragmentShader:xe+"uniform vec3 uSun; varying vec3 vN, vP; void main(){ "+de+`
 vec3 n=normalize(vN);
 float d=max(dot(n,uSun),0.0), s=sin(vP.x*4.2+sin(vP.y*3.4)*2.0)*sin(vP.y*3.9+sin(vP.z*3.0)*2.0)*sin(vP.z*4.6+sin(vP.x*2.6)*2.0), seam=smoothstep(0.035,0.0,abs(s));
 vec3 c=vec3(0.030,0.033,0.045)*(0.12+1.7*d)+vec3(0.05,0.10,0.22)*pow(d,6.0)*0.25;
 c=mix(c,vec3(1.0,0.40,0.07)*1.1,seam*0.6);
 gl_FragColor=vec4(c,1.0);
 }`}),CF=new y0.Matrix4,kk=new y0.Quaternion,Ak=new d,zk=new d,ww=new d,Hk=new d;{let e=91,t=()=>(e=e*16807%2147483647)/2147483647;for(let a=0;a<3;a++){let o=zn({form:"boulder",curve:1,seed:[11,37,83][a],size:2,detail:2,facets:[9,13,7][a],cut:.55,sharp:.6,lumps:[.75,.6,.95][a],rough:.5,elong:[.5,.2,.7][a],flat:[.55,.4,.65][a]}),n=new y0.BufferGeometry,r=0;for(let i=0;i<o.position.length;i+=3)r=Math.max(r,Math.hypot(o.position[i],o.position[i+1],o.position[i+2]));for(let i=0;i<o.position.length;i++)o.position[i]/=r;n.setAttribute("position",new y0.BufferAttribute(o.position,3)),n.setAttribute("normal",new y0.BufferAttribute(o.normal,3)),n.setIndex(new y0.BufferAttribute(o.index,1));let s=Math.ceil(HF/3),l=new y0.InstancedMesh(n,qk,s);l.frustumCulled=!1,l.visible=!1,ns.add(l);let u=[];for(let i=0;i<s;i++){let c=Math.pow(t(),1.6);u.push({u:c,a:t()*6.283,w:.25+t(),s:(.035+.15*Math.pow(t(),3))*(1-.5*c),ax:new d(t()-.5,t()-.5,t()-.5).normalize(),sp:(t()-.5)*.5,ph:t()*6.283})}y2.push({m:l,list:u})}}var Ik=new y0.CylinderGeometry(1,.05,1,28,10,!0);Ik.translate(0,.5,0);var Gk=[];for(let e=0;e<9;e++){let t=new y0.Mesh(Ik,new y0.ShaderMaterial({side:y0.DoubleSide,transparent:!0,depthWrite:!1,...n0,uniforms:{...rt.U,tN:{value:null},uK:{value:0},uT:{value:0},uSeed:{value:e*.37}},vertexShader:ve+`
varying vec2 vU;
varying vec3 vN, vV;
void main(){
  vU=uv;
  vN=normalMatrix*normalize(vec3(position.x,0.0,position.z));
  vec4 p=modelViewMatrix*vec4(position,1.0);
  vV=-p.xyz;
  gl_Position=projectionMatrix*p;`+le+"}",fragmentShader:xe+`
uniform highp sampler2D tSceneD;
uniform vec3 uSceneP;
uniform sampler2D tN;
uniform float uK, uT, uSeed;
varying vec2 vU;
varying vec3 vN, vV;
void main(){`+de+`
 if(uSceneP.z<0.5 || gl_FragDepth>texture2D(tSceneD,gl_FragCoord.xy*uSceneP.xy).r) discard;
 float f=pow(abs(dot(normalize(vN),normalize(vV))),2.2), y=vU.y;
 float n=texture2D(tN,vec2(vU.x*3.0+uSeed,pow(y,0.6)*0.8-uT*0.10)).r*0.6+texture2D(tN,vec2(vU.x*7.0-uSeed,pow(y,0.6)*2.0-uT*0.21)).g*0.4;
 gl_FragColor=vec4(vec3(0.86,0.95,1.0)*f*pow(clamp(1.0-y,0.0,1.0),1.7)*(0.15+1.3*smoothstep(0.25,0.8,n))*uK,1.0);
 }`}));t.frustumCulled=!1,t.renderOrder=5,ns.add(t);let a=new d(Math.cos(e*2.4)*Math.sqrt(1-(e/4.5-.89)**2),Math.sin(e*2.4)*Math.sqrt(1-(e/4.5-.89)**2),e/4.5-.89);Gk.push({m:t,v:a,h:Kf*(70+60*(e*.618%1)),w:Kf*(16+14*(e*.38%1))}),t.quaternion.setFromUnitVectors(new d(0,1,0),a)}var E2=$?420:800,$f=.5,kw=new y0.BufferGeometry,Uk=new Float32Array(E2*3),Bk=new Float32Array(E2);for(let e=0;e<E2*3;e++)Uk[e]=Math.random();for(let e=0;e<E2;e++)Bk[e]=Math.random();kw.setAttribute("position",new y0.BufferAttribute(Uk,3));kw.setAttribute("aS",new y0.BufferAttribute(Bk,1));var Qf=new y0.Points(kw,new y0.ShaderMaterial({transparent:!0,depthWrite:!1,...n0,uniforms:{...rt.U,uE:{value:new d},uK:{value:0},uPx:{value:1}},vertexShader:ve+`
attribute float aS;
uniform vec3 uE;
uniform float uK, uPx;
varying float vA;
void main(){
  vec3 c=(fract(position-uE)-0.5)*${$f.toFixed(2)};
  float d=length(c);
  vA=uK*(1.0-smoothstep(${($f*.3).toFixed(2)},${($f*.5).toFixed(2)},d))*smoothstep(0.003,0.02,d)*(0.35+0.65*aS);
  gl_Position=projectionMatrix*viewMatrix*vec4(c,1.0);
  gl_PointSize=clamp((0.00025+0.0006*aS*aS)*uPx/d,1.2,9.0);`+le+"}",fragmentShader:xe+"uniform highp sampler2D tSceneD; uniform vec3 uSceneP; varying float vA; void main(){ "+de+`
 if(uSceneP.z<0.5 || gl_FragDepth>texture2D(tSceneD,gl_FragCoord.xy*uSceneP.xy).r) discard;
 vec2 q=gl_PointCoord*2.0-1.0;
 float a=max(0.0,1.0-dot(q,q))*vA;
 gl_FragColor=vec4(vec3(0.80,0.92,1.0)*a,1.0);
 }`}));Qf.frustumCulled=!1;Qf.renderOrder=6;ns.add(Qf);var Ck=new d;ns.traverse(e=>e.layers.set(rt.LAYER));function FF(e){let t=DF.set(0,0,1);for(let a of[Op,jf,Rw,Pk])a.applyAxisAngle(t,e);if(Za){for(let a of[Za.way,Za.from,Za.side])a&&a.applyAxisAngle(t,e);return}Xf.copy(Xe.C),_p(os,Xe.C),Qo&&Qo.at===Xe&&($o.copy(Xe.C).sub(Xf),Qo.pos.add($o),Qo.camPos.add($o)),as||g2.copy(Xe.C)}var DF=new d,M2=e=>e.at===Xe&&Xe.state.phase!=="gone"&&!e.goal()||!!Za,rs=()=>Za&&Za.w;function Aw(){return Lp.toFixed(2)+" AU from the sun, "+Math.round(29.78*Math.sqrt(Math.max(0,2/Lp-1/Mw)))+" km/s"}function zw(e,t){if(Za||e===Xe||e.state.phase!=="alive")return!1;let a=e.C.clone().sub(Xe.C);return Za={w:e,D:a.length(),way:a.normalize(),t:0,from:t.at===Xe?t.pos.clone().sub(Xe.C):null},Za.from&&(t.landed=!1,t.auto=null,t.throttle=0,Za.side=new d().crossVectors(Za.way,new d(0,0,1)).normalize()),!0}function Hw(e,t,a){if(Qo=t,Xf.copy(Xe.C),Dc.w=null,Za){let n=Za,r=n.w;n.t+=e;let s=r.R+Xe.R*.5;n.D-=Math.max((n.D-s)*1.15,r.R*.34)*q(0,2.5,n.t)*e;let l=n.D<r.R*3.2+Xe.R*6;if(Xe.C.copy(r.C).addScaledVector(n.way,-Math.max(n.D,s)),n.from){if(Dc.w=l?r:Xe,l)n.held&&(n.held=!1,t.speed=0);else{let u=q(0,3.5,n.t);$o.copy(n.way).multiplyScalar(-Xe.R*5.2).addScaledVector(n.side,Xe.R*1.7);let i=n.from.length(),c=$o.length();Bn.copy(n.from).lerp($o,u),Bn.setLength(i+(c-i)*u),ul.copy(Xe.C).add(Bn);let f=$o.copy(ul).sub(t.pos);t.pos.copy(ul),t.camPos.add(f),t.speed=0,n.held=!0}n.look=r.C}if(n.D<=s){n.from&&(Sw=r,Vk=F.t+9),Za=null;let u=n.way.clone().negate();g2.copy(Xe.C),as=1,os=Ok,_p(os,Xe.C),Fp=0,Dc.w=null,r.end.cometHit(u,Xe.R),b2.hit(r,u)}return}let o=M2(t)&&!a;Fp+=((o?1:0)-Fp)*Math.min(1,e*.5),Fp>.002&&(os+=Fp*e*2*Math.PI/AF,os>Math.PI&&(os-=2*Math.PI),_p(os,Xe.C),t.at===Xe&&($o.copy(Xe.C).sub(Xf),t.pos.add($o),t.camPos.add($o)))}var LF=()=>({on:y2[0].m.visible,n:y2[0].list.length,back:ts.toArray(),act:Zs,shown:Dp,gone:as}),Cw=()=>Za&&Za.from?Za.w.C:Qo&&Qo.at===Sw&&F.t<Vk&&!Qo.throttle?Sw.C:null;function Fw(e,t,a,o){as=Math.max(0,as-e/3),as||g2.copy(Xe.C);let n=g2;ll.copy(w2).sub(n),Lp=ll.length()/o0,ll.normalize(),Xe.au=Lp,Qo&&Qo.at===Xe&&!Qo.auto&&--Fk<0&&(Fk=40,_F(Xe.home.copy(Q).sub(Xe.C).normalize())),Xe.from.copy(ll).applyAxisAngle(jf,.95),Dp+=((Xe.state.phase==="gone"?0:1)-Dp)*Math.min(1,e*.6),Zs=L(Math.pow(.55/Lp,1.3),.45,1.6)*(Za?1.1:1)*Dp*(as||1);let r=Pp.material.uniforms,s=$o.copy(n).sub(Q),l=s.length(),u=zt();r.tN.value=u,r.uC.value.copy(s),ts.copy(ll).negate(),r.uAx.value.copy(ts),Bn.crossVectors(jf,ts).normalize().negate(),r.uCv.value.copy(Bn.addScaledVector(ts,-Bn.dot(ts)).normalize()),r.uL.value=12e5+26e6*Math.min(1.2,Zs),r.uHead.value=Math.max(2500*2.4,l*.0024),r.uK.value=Math.min(1.25,.25+Zs)*Math.min(1,Zs*6)*(1-.8*o)*(1-.93*bo)*(.22+.78*q(9*Xe.R,70*Xe.R,l)),r.uNear.value=.05+.95*q(400*Kf,3e4*Kf,l),r.uT.value=F.t%1e3,r.uFar.value=t.far,r.uFw.value.set(0,0,-1).applyQuaternion(t.quaternion),Pp.visible=Zs>.004;{let f=Dp>.5&&!as&&l<4e5*Kf,h=Xe.R;qk.uniforms.uSun.value.copy(ll),ww.crossVectors(ts,jf).normalize(),Hk.crossVectors(ts,ww).normalize();for(let p of y2)p.m.visible=f,f&&(p.list.forEach((v,g)=>{let y=h*(2.2+v.u*22),m=h*(.5+2.6*v.u)*v.w,x=v.a+F.t*.01*(1-v.u);zk.copy(s).addScaledVector(ts,y).addScaledVector(ww,Math.cos(x)*m).addScaledVector(Hk,Math.sin(x)*m*.45),kk.setFromAxisAngle(v.ax,v.ph+F.t*v.sp),Ak.setScalar(h*v.s),p.m.setMatrixAt(g,CF.compose(zk,kk,Ak))}),p.m.instanceMatrix.needsUpdate=!0)}let i=l<6e3*Kf&&!as&&Xe.awake&&Xe.state.phase!=="gone";for(let f of Gk){let h=i?q(-.15,.6,f.v.dot(ll))*Math.min(1.2,.25+Zs):0;if(f.m.visible=h>.01,!f.m.visible)continue;f.m.position.copy(f.v).multiplyScalar(Xe.R+Xe.groundAt(f.v)-.4).add(s),f.m.scale.set(f.w,f.h,f.w);let p=f.m.material.uniforms;p.uK.value=h*.16,p.uT.value=F.t%1e3,p.tN.value=u}let c=l-Xe.R;if(Qf.visible=i&&c<200+Xe.groundAt(Bn.copy(s).normalize().negate()),Qf.visible){Bn.copy(s).normalize().negate(),Ck.addScaledVector(Bn,e*.03/$f).addScaledVector(ts,e*.012/$f),ul.copy(Q).sub(Xe.C).divideScalar($f).sub(Ck);let f=Qf.material.uniforms;f.uE.value.set(ul.x%1,ul.y%1,ul.z%1),f.uK.value=(1-q(20,200,c-Xe.groundAt(Bn)))*Math.min(1,.3+Zs)*(.12+.88*q(-.2,.3,Bn.dot(ll))),f.uPx.value=a}}var Fk=0,x2=new d,bw=new d,Dk=new d,Ew=new d;function _F(e){if(!Xe.awake)return;let t=(r,s,l)=>(Dk.copy(Ew).addScaledVector(x2,r*l).addScaledVector(bw,s*l).normalize(),Xe.R+Xe.groundAt(Dk)),a=1e9,o=ul.copy(e),n=Bn.copy(e);x2.set(-e.y,e.x,.01).normalize(),bw.crossVectors(e,x2);for(let r=0;r<40;r++){let s=.45*Math.sqrt(r/40),l=r*2.39996;Ew.copy(n).addScaledVector(x2,Math.cos(l)*s).addScaledVector(bw,Math.sin(l)*s).normalize();let u=.012,i=t(0,0,u),c=(Math.abs(t(1,0,u)-i)+Math.abs(t(-1,0,u)-i)+Math.abs(t(0,1,u)-i)+Math.abs(t(0,-1,u)-i))/(i*u*4)+s*.5;c<a&&(a=c,o.copy(Ew))}e.copy(o)}var PF={get M(){return os},set M(e){os=e,Xf.copy(Xe.C),_p(os,Xe.C),Qo.at===Xe&&($o.copy(Xe.C).sub(Xf),Qo.pos.add($o),Qo.camPos.add($o))},get act(){return Zs},SUN:w2,nearest(){let e=1e30,t="",a=new d;for(let o=0;o<2e3;o++){_p(o/2e3*2*Math.PI,a);for(let n of Ht)if(n!==Xe){let r=a.distanceTo(n.C);r<e&&(e=r,t=n.name)}}return[t,e]},r0:Tw,EARTH:Ae};var Np={};j0(Np,{REL_GLSL:()=>Vp,U:()=>Jf,now:()=>Yf,update:()=>Dw});import*as Zf from"three";var OF=299792,Wk=new Zf.Quaternion,S2=new Zf.Vector3,Jf={uRel:{value:new Zf.Vector4(0,0,-1,0)}},Yf={k:0},Vp=`uniform vec4 uRel; float relShift(vec3 d){ return sqrt(1.0-uRel.w*uRel.w)/(1.0-uRel.w*dot(d,uRel.xyz)); }
vec3 relBend(vec3 d, float b){
  float c=dot(d,uRel.xyz);
  vec3 s=d-uRel.xyz*c;
  float l=length(s);
  if(l<1e-5) return d;
  float k=clamp((c+b)/(1.0+b*c),-1.0,1.0);
  return uRel.xyz*k+s*(sqrt(max(1.0-k*k,0.0))/l);
}
vec3 relTint(float D){
  float x=log2(D);
  return pow(D,1.1)*(x>0.0 ? mix(vec3(1.0),vec3(0.50,0.74,1.45),min(x*0.55,1.0)) : mix(vec3(1.0),vec3(1.35,0.50,0.26),min(-x*0.55,1.0)));
}
`;function Dw(e,t,a){let o=F.mode==="flight",n=j.near!==null?.85*j.rush:j.on?.9*Math.pow(j.push,1.3)*(j.phase==="tunnel"?0:1):0,r=o?Math.max(n,Math.min(.92,t.speed/OF)):0;Yf.k+=(r-Yf.k)*(1-Math.exp(-e*(j.on?14:2.5))),Yf.k<.004&&(Yf.k=0),a.getWorldQuaternion(Wk).invert(),S2.copy(t.f).applyQuaternion(Wk),Jf.uRel.value.set(S2.x,S2.y,S2.z,Yf.k)}import*as wt from"three";var Gu=new wt.Group;Gu.visible=!1;var k2={beat:null},VF=3.2,NF=1.08,A2=Ua.R,qF=new d(0,0,1),xr={uT:{value:0},tN:{value:null},uIn:{value:0},uE:{value:new d},uPx:{value:1}},Gp={transparent:!0,depthWrite:!1,...n0},Kk=new d,T2=new wt.Quaternion,IF=new wt.Quaternion().setFromAxisAngle(new d(0,1,0),NF),qp=new d,eh=new d,th=`uniform sampler2D tN; float nz(vec2 p){ return texture2D(tN,p).r; }
`,GF=new wt.Mesh(new wt.SphereGeometry(A2,64,40),new wt.ShaderMaterial({uniforms:xr,vertexShader:ve+`
varying vec3 vP, vV;
void main(){
  vP=position;
  vec4 w=modelMatrix*vec4(position,1.0);
  vV=(-w.xyz)*mat3(modelMatrix);
  gl_Position=projectionMatrix*viewMatrix*w;`+le+"}",fragmentShader:xe+th+`
uniform float uT;
varying vec3 vP, vV;
vec3 hs(vec3 p){
  return fract(sin(vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6))))*43758.5453);
}
float plates(vec3 x){
  vec3 i=floor(x), f=fract(x);
  float a=9.0, b=9.0;
  for(int z=-1;z<=1;z++) for(int y=-1;y<=1;y++) for(int w=-1;w<=1;w++){
    vec3 g=vec3(float(w),float(y),float(z));
    vec3 r=g+hs(i+g)-f;
    float d=dot(r,r);
    if(d<a){
      b=a;
      a=d;
    } else if(d<b) b=d;
  }
  return sqrt(b)-sqrt(a);
}
void main(){ `+de+`
 vec3 n=normalize(vP), v=normalize(vV);
 float mu=max(dot(n,v),0.0), c1=plates(n*5.0), c2=plates(n*17.0), crack=1.0-smoothstep(0.0,0.05,c1), fine=1.0-smoothstep(0.0,0.09,c2);
 float pole=max(exp(-(1.0-abs(n.z))*26.0),0.0);
 float flow=nz(vec2(atan(n.y,n.x)*0.6,n.z*1.4-uT*0.02));
  vec3 c=vec3(0.20,0.36,0.85)*(0.30+0.55*flow+0.25*c1)*(0.4+0.6*mu);
  c+=vec3(0.75,0.90,1.35)*(crack*1.6+fine*0.35);
  c+=vec3(2.2,2.5,3.2)*pole*(1.2+flow);
  c+=vec3(0.35,0.55,1.3)*pow(1.0-mu,3.0)*1.4;
  gl_FragColor=vec4(c*1.25,1.0);
  }`})),R2=48,UF=[[34,10,1],[90,12,.8],[230,14,.62],[620,14,.42],[1700,12,.24]],Ip=new wt.InstancedBufferGeometry;{let e=[],t=[];for(let o=0;o<=R2;o++)e.push(o/R2,-1,0,o/R2,1,0);for(let o=0;o<R2;o++){let n=o*2;t.push(n,n+1,n+2,n+1,n+3,n+2)}Ip.setAttribute("position",new wt.Float32BufferAttribute(e,3)),Ip.setIndex(t);let a=[];UF.forEach(([o,n,r],s)=>{for(let l=0;l<n;l++)a.push(o*(.93+.14*Math.random()),(l+.5*(s%2)+Math.random()*.25)/n*Math.PI*2,r,Math.random())}),Ip.setAttribute("aA",new wt.InstancedBufferAttribute(new Float32Array(a),4)),Ip.instanceCount=a.length/4}var BF=new wt.Mesh(Ip,new wt.ShaderMaterial({...Gp,side:wt.DoubleSide,uniforms:xr,vertexShader:ve+`
attribute vec4 aA;
uniform vec3 uE;
uniform float uT, uPx, uIn;
varying vec4 vA;
varying float vS;
vec3 at(float s){
  float lim=asin(sqrt(${(A2*.98).toFixed(2)}/aA.x)), th=lim+(3.14159265-2.0*lim)*s, r=aA.x*sin(th)*sin(th);
  r*=1.0+0.03*sin(uT*1.3+aA.w*30.0+s*9.0);
  float ph=aA.y+0.25*(r/1700.0);
  return r*vec3(sin(th)*cos(ph),sin(th)*sin(ph),cos(th));
}
void main(){
  float s=position.x;
  vec3 p=at(s), t=at(min(s+0.01,1.0))-at(max(s-0.01,0.0)), v=p-uE;
  float d=length(v);
  vec3 side=normalize(cross(t,v));
  float w=aA.x*0.0055+0.10, least=d*uPx*1.1, k=min(1.0,w/least);
  w=max(w,least);
  k*=smoothstep(0.02,0.12,d/aA.x)*(1.0-0.55*uIn);
  vA=vec4(s,position.y,aA.z*k,aA.w);
  vS=length(p)/aA.x;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p+side*position.y*w,1.0);`+le+"}",fragmentShader:xe+th+"uniform float uT; varying vec4 vA; varying float vS; void main(){ "+de+`
 float x=1.0-vA.y*vA.y, s=vA.x, run=nz(vec2(s*1.3-uT*0.21*(vA.w>0.5 ? 1.0 : -1.0)+vA.w*7.0,vA.w*13.0)), low=1.0-smoothstep(0.05,0.9,vS);
 float a=x*x*(0.18+1.5*smoothstep(0.50,0.85,run)+low*0.55)*vA.z*0.8;
 gl_FragColor=vec4(mix(vec3(0.40,0.34,1.0),vec3(0.42,0.80,1.0),low)*a*1.25,1.0);
 }`})),Lw=new wt.PlaneGeometry(2,1,1,60);Lw.translate(0,.5,0);var jk=e=>new wt.Mesh(Lw,new wt.ShaderMaterial({...Gp,side:wt.DoubleSide,uniforms:{...xr,uS:{value:e}},vertexShader:ve+`
uniform vec3 uE;
uniform float uS;
varying vec2 vC;
varying float vL, vF;
void main(){
  float l=${(A2*.9).toFixed(1)}*exp(position.y*${Math.log(6e4/(A2*.9)).toFixed(4)});
  vec3 ax=vec3(0.0,0.0,uS), p=ax*l;
  vec3 side=normalize(cross(ax,uE)+vec3(1e-6,0.0,0.0));
  float w=1.2+l*0.125;
  vC=vec2(position.x,position.y);
  vL=l;
  vec3 q=p+side*position.x*w;
  vF=abs(dot(normalize(uE-p),ax));
  gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.0);`+le+"}",fragmentShader:xe+th+"uniform float uT, uS, uIn; varying vec2 vC; varying float vL, vF; void main(){ "+de+`
 float x=vC.x, k=exp(-x*x*5.5)*(1.0-x*x);
 float n=nz(vec2(x*0.35+uS*0.3,log(vL)*0.33-uT*0.55)), f=nz(vec2(x*1.1,log(vL)*0.12-uT*0.25));
 float a=k*(0.35+0.9*n)*(0.65+0.7*f)*pow(60.0/(vL+60.0),0.36)*(1.0-smoothstep(0.72,1.0,vC.y))*(1.0-0.75*smoothstep(0.90,0.995,vF));
 vec3 c=mix(vec3(0.34,0.44,1.0),vec3(0.80,0.92,1.0),exp(-x*x*24.0));
 gl_FragColor=vec4(c*a*1.9+vec3(1.0)*exp(-x*x*160.0)*0.9*a,1.0);
 gl_FragColor.rgb*=(0.16+0.84*smoothstep(12.0,260.0,vL))*(1.0-0.88*uIn); /* from inside it the eye is spared */
 }`})),Xk=[jk(1),jk(-1)],Yk=new wt.Mesh(new wt.RingGeometry(1,700,96,40),new wt.ShaderMaterial({...Gp,side:wt.DoubleSide,uniforms:{...xr},vertexShader:ve+`
varying vec3 vP;
varying float vD;
void main(){
  vec2 d=normalize(position.xy);
  float r=900.0*pow(200.0,(length(position.xy)-1.0)/699.0);
  vP=vec3(d,r);
  vec4 mv=modelViewMatrix*vec4(d*r,0.0,1.0);
  vD=abs(mv.y/length(mv.xyz));
  gl_Position=projectionMatrix*mv;`+le+"}",fragmentShader:xe+th+"uniform float uT; uniform vec3 uE; varying vec3 vP; varying float vD; void main(){ "+de+`
 float r=vP.z, l=log(r), a=atan(vP.y,vP.x)/6.2831853;
 float n=nz(vec2(a*3.0,l*0.35-uT*0.012)), n2=nz(vec2(a*9.0+n*0.15,l*1.0-uT*0.03));
 float w=sin(l*13.0-uT*1.1+n*5.0), ring=pow(0.5+0.5*w,5.0);
 float inn=smoothstep(900.0,2600.0,r), out_=1.0-smoothstep(45000.0,175000.0,r);
 vec3 q=vec3(vP.xy*r,0.0)-uE;
 float g=abs(q.z)/length(q), thin=clamp(0.10/max(g,0.05),0.12,1.0);
 float arc=exp(-pow((l-log(9000.0)-0.25*(n-0.5))/0.10,2.0))+0.7*exp(-pow((l-log(23000.0)-0.3*(n-0.5))/0.13,2.0));
 float k=(0.10+0.55*ring*(0.3+n2)+0.9*arc*(0.35+n2))*(0.35+0.9*n)*inn*out_*thin*1.4;
 k*=smoothstep(200.0,2500.0,length(q));
 gl_FragColor=vec4(mix(vec3(0.62,0.42,1.0),vec3(0.32,0.62,1.0),clamp(arc,0.0,1.0))*k*0.62,1.0);
 }`})),$k=e=>new wt.Mesh(Lw,new wt.ShaderMaterial({...Gp,side:wt.DoubleSide,uniforms:{...xr,uS:{value:e}},vertexShader:ve+`
uniform vec3 uE;
uniform float uS, uT;
varying vec2 vC;
varying float vL;
void main(){
  float l=300.0*exp(position.y*6.2);
  vec3 ax=vec3(0.0,0.0,uS);
  float bend=pow(l/150000.0,2.0)*30000.0;
  vec3 p=ax*l+vec3(sin(l/30000.0-uT*0.05)*bend*0.5,bend*0.6,0.0), side=normalize(cross(ax,uE-p)+vec3(1e-5,0.0,0.0));
  float w=90.0+l*0.075;
  vC=position.xy;
  vL=l;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p+side*position.x*w,1.0);`+le+"}",fragmentShader:xe+th+"uniform float uT; varying vec2 vC; varying float vL; void main(){ "+de+`
 float x=vC.x, n=nz(vec2(x*0.3,log(vL)*0.5-uT*0.05)), n2=nz(vec2(x*0.8+n*0.2,log(vL)*1.4-uT*0.11)), k=exp(-x*x*4.0)*(1.0-x*x)*(0.25+1.3*n2*n2)*(0.4+n)*(1.0-smoothstep(0.55,1.0,vC.y))*smoothstep(0.0,0.2,vC.y);
 gl_FragColor=vec4(vec3(0.50,0.52,1.0)*k*0.40,1.0);
 }`})),Zk=[$k(1),$k(-1)],Iu=new wt.Mesh(new wt.PlaneGeometry(2,2),new wt.ShaderMaterial({...Gp,depthTest:!1,uniforms:{uK:{value:0},uF:{value:0}},vertexShader:ve+"varying vec2 vC; void main(){ vC=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); "+le+"}",fragmentShader:xe+"uniform float uK, uF; varying vec2 vC; void main(){ "+de+`
 float r=length(vC);
 if(r>1.0) discard;
 float e=(1.0-r)*(1.0-r), g=exp(-r*r*900.0)*2.0+0.010/(r*r+0.012)*e;
 vec2 a=abs(vC);
 float st=(exp(-a.y*70.0)*exp(-a.x*3.0)+exp(-a.x*70.0)*exp(-a.y*4.5))*e;
 gl_FragColor=vec4(vec3(0.55,0.72,1.0)*(g*(0.35+1.1*uK)+st*(0.10+0.8*uK))+vec3(0.55,0.70,1.0)*uF*e,1.0);
 }`}));Iu.renderOrder=8;var _w=new wt.Mesh(new wt.SphereGeometry(10,32,20),new wt.ShaderMaterial({side:wt.BackSide,depthWrite:!1,blending:wt.CustomBlending,blendEquation:wt.AddEquation,blendSrc:wt.OneFactor,blendDst:wt.OneFactor,blendSrcAlpha:wt.ZeroFactor,blendDstAlpha:wt.OneFactor,uniforms:{tN:xr.tN},vertexShader:`varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); ${mc} }`,fragmentShader:th+`
varying vec3 vD;
float t3(vec3 d, float s){
  vec3 w=pow(abs(d),vec3(6.0));
  w/=w.x+w.y+w.z;
  return nz(d.yz*s)*w.x+nz(d.zx*s+0.37)*w.y+nz(d.xy*s+0.71)*w.z;
}
void main(){
  vec3 d=normalize(vD);
  float a=t3(d,0.21), b=t3(d+a*0.35,0.45), c=t3(d+b*0.22,0.95), e=t3(d+c*0.10,2.2);
  float f1=1.0-abs(b*2.0-1.0), f2=1.0-abs(c*2.0-1.0);
  float r=pow(smoothstep(0.80,1.0,f1*0.75+f2*0.25),2.0)*smoothstep(0.35,0.65,a)+0.6*pow(smoothstep(0.86,1.0,f2),2.0)*smoothstep(0.42,0.7,b), g=pow(smoothstep(0.82,1.0,1.0-abs(e*0.4+b*1.6-1.0)),2.0)*smoothstep(0.4,0.7,1.0-a);
  float fil=0.35+1.1*t3(d+c*0.08,5.1)*t3(d+e*0.05,9.7)*2.0;
  vec3 col=vec3(0.85,0.20,0.15)*r*r*fil*0.34+vec3(0.10,0.55,0.60)*g*fil*0.22+vec3(0.07,0.05,0.16)*smoothstep(0.35,0.75,a)*0.30;
  gl_FragColor=vec4(col,1.0);
}`}));_w.renderOrder=dc+2;_w.frustumCulled=!1;var z2=new wt.Group,Pw=new wt.Group;z2.add(GF,BF,...Xk);Pw.add(Yk,...Zk);Gu.add(_w,z2,Pw,Iu);Gu.traverse(e=>{e.frustumCulled=!1});var ei={k:0,near:0},Qk=0;function Jk(e,t,a,o){if(Gu.visible=e===Ua,!Gu.visible){ei.k=0;return}let n=F.t;xr.uT.value=n%3e3,xr.tN.value=zt(),xr.uPx.value=o;let r=n/VF*Math.PI*2;T2.setFromAxisAngle(qF,r).multiply(IF),Kk.set(0,0,1).applyQuaternion(T2),qp.copy(Ua.C).sub(Q),z2.position.copy(qp),z2.quaternion.copy(T2),Pw.position.copy(qp),eh.copy(qp).negate();let s=eh.length();xr.uE.value.copy(eh).applyQuaternion(T2.clone().invert()),Yk.material.uniforms.uE={value:eh.clone()};for(let f of Zk)f.material.uniforms.uE={value:eh.clone()};let l=Math.abs(eh.dot(Kk))/s,u=Math.acos(L(l,0,1));ei.k=Math.exp(-Math.pow(u/.16,2)),ei.near=u,xr.uIn.value=Math.exp(-Math.pow(u/.3,2)),Iu.position.copy(qp),Iu.quaternion.copy(a.quaternion),Iu.scale.setScalar(s*.55),Iu.material.uniforms.uK.value=ei.k,Iu.material.uniforms.uF.value=.05*ei.k;for(let f of Xk)f.visible=!0;let i=Math.sin(r*2),c=ei.k>.5;c&&!Qk&&k2.beat&&k2.beat(L(1-Math.log10(s/300)*.22,.15,.7)),Qk=c}import*as oa from"three";var WF="Sirius,6.752,-16.716,-1.46,8.6,A1|Canopus,6.399,-52.696,-.74,310,A9|Alpha Centauri,14.66,-60.834,-.27,4.37,G2|Arcturus,14.261,19.182,-.05,36.7,K1|Vega,18.616,38.784,.03,25,A0|Capella,5.278,45.998,.08,42.9,G3|Rigel,5.242,-8.202,.13,860,B8|Procyon,7.655,5.225,.34,11.5,F5|Achernar,1.629,-57.237,.46,139,B6|Betelgeuse,5.919,7.407,.5,550,M1|Hadar,14.064,-60.373,.61,390,B1|Altair,19.846,8.868,.76,16.7,A7|Acrux,12.443,-63.099,.76,320,B0|Aldebaran,4.599,16.509,.86,65,K5|Antares,16.49,-26.432,.96,550,M1|Spica,13.42,-11.161,.97,250,B1|Pollux,7.755,28.026,1.14,33.8,K0|Fomalhaut,22.961,-29.622,1.16,25,A3|Deneb,20.69,45.28,1.25,2600,A2|Mimosa,12.795,-59.689,1.25,280,B0|Regulus,10.14,11.967,1.36,79,B8|Adhara,6.977,-28.972,1.5,430,B2|Castor,7.577,31.888,1.58,51,A1|Gacrux,12.519,-57.113,1.63,88,M3|Shaula,17.56,-37.104,1.62,570,B2|Bellatrix,5.419,6.35,1.64,250,B2|Elnath,5.438,28.608,1.65,134,B7|Miaplacidus,9.22,-69.717,1.69,113,A1|Alnilam,5.604,-1.202,1.69,2000,B0|Alnitak,5.679,-1.943,1.74,1260,O9|Alnair,22.137,-46.961,1.74,101,B6|Alioth,12.9,55.96,1.77,83,A1|Dubhe,11.062,61.751,1.79,123,K0|Mirfak,3.405,49.861,1.8,510,F5|Wezen,7.14,-26.393,1.84,1600,F8|Kaus Australis,18.403,-34.385,1.85,143,B9|Alkaid,13.792,49.313,1.86,104,B3|Avior,8.375,-59.51,1.86,605,K3|Sargas,17.622,-42.998,1.87,300,F1|Menkalinan,5.992,44.947,1.9,81,A1|Atria,16.811,-69.028,1.91,391,K2|Alhena,6.629,16.399,1.92,109,A1|Peacock,20.427,-56.735,1.94,179,B2|Alsephina,8.745,-54.709,1.96,80,A1|Mirzam,6.378,-17.956,1.98,490,B1|Alphard,9.46,-8.659,1.98,180,K3|Polaris,2.53,89.264,1.98,433,F7|Hamal,2.12,23.462,2,66,K2|Diphda,.726,-17.987,2.04,96,K0|Mizar,13.399,54.925,2.04,83,A2|Nunki,18.921,-26.297,2.05,228,B2|Mirach,1.162,35.621,2.05,197,M0|Alpheratz,.14,29.09,2.06,97,B8|Rasalhague,17.582,12.56,2.07,49,A5|Kochab,14.845,74.156,2.08,131,K4|Saiph,5.796,-9.67,2.09,650,B0|Algieba,10.333,19.842,2.1,130,K1|Algol,3.136,40.956,2.12,90,B8|Denebola,11.818,14.572,2.13,36,A3|Almach,2.065,42.33,2.17,350,K3|Suhail,9.133,-43.433,2.21,545,K4|Sadr,20.37,40.257,2.23,1800,F8|Mintaka,5.533,-.299,2.23,1200,O9|Alphecca,15.578,26.715,2.23,75,A0|Eltanin,17.943,51.489,2.23,154,K5|Schedar,.675,56.537,2.24,228,K0|Naos,8.06,-40.003,2.25,1080,O4|Caph,.153,59.15,2.27,54,F2|Larawag,16.836,-34.293,2.29,64,K1|Dschubba,16.006,-22.622,2.32,440,B0|Merak,11.031,56.382,2.37,79,A1|Ankaa,.438,-42.306,2.38,85,K0|Enif,21.736,9.875,2.39,690,K2|Izar,14.75,27.074,2.4,203,K0|Scheat,23.063,28.083,2.42,196,M2|Phecda,11.897,53.695,2.44,83,A0|Aludra,7.402,-29.303,2.45,2000,B5|Gamma Cassiopeiae,.945,60.717,2.47,550,B0|Markab,23.079,15.205,2.48,133,B9|Gienah Cygni,20.77,33.97,2.48,73,K0|Menkar,3.038,4.09,2.53,250,M1|Zosma,11.235,20.524,2.56,58,A4|Arneb,5.546,-17.822,2.58,2200,F0|Gienah,12.263,-17.542,2.59,154,B8|Acrab,16.091,-19.805,2.62,400,B1|Kraz,12.573,-23.397,2.65,146,G5|Phact,5.661,-34.074,2.65,260,B7|Ruchbah,1.43,60.235,2.68,99,A5|Tarazed,19.771,10.613,2.72,395,K3|Algenib,.221,15.184,2.84,390,B2|Alcyone,3.791,24.105,2.87,440,B7|Fawaris,19.75,45.131,2.87,165,B9|Algorab,12.498,-16.515,2.95,87,B9|Minkar,12.169,-22.62,3,318,K2|Albireo,19.512,27.96,3.05,430,K3|Sulafat,18.982,32.69,3.25,620,B9|Megrez,12.257,57.033,3.31,80,A3|Segin,1.907,63.67,3.37,410,B3|Tau Ceti,1.734,-15.937,3.5,11.9,G8|Meissa,5.586,9.934,3.5,1100,O8|Sheliak,18.835,33.363,3.5,960,B7|Atlas,3.819,24.053,3.63,440,B8|Electra,3.748,24.113,3.7,440,B6|Epsilon Eridani,3.549,-9.458,3.73,10.5,K2|Maia,3.763,24.368,3.87,440,B8|Merope,3.772,23.948,4.18,440,B6|Taygeta,3.753,24.467,4.3,440,B6|61 Cygni,21.115,38.749,5.2,11.4,K5|51 Pegasi,22.958,20.769,5.5,50.5,G5|55 Cancri,8.876,28.331,5.95,41,K0|Lalande 21185,11.056,35.97,7.5,8.3,M2|HD 209458,22.053,18.884,7.65,159,G0|Barnard's Star,17.963,4.693,9.5,5.96,M4|Luyten's Star,7.457,5.226,9.87,12.2,M3|Gliese 581,15.324,-7.722,10.6,20.5,M3|Proxima Centauri,14.495,-62.679,11.1,4.24,M5|Ross 128,11.796,.804,11.1,11,M4|Kepler-452,19.737,44.279,13.4,1800,G2|Wolf 359,10.941,7.015,13.5,7.9,M6|Kepler-186,19.91,43.955,14.6,580,M1|Teegarden's Star,2.884,16.881,15.1,12.5,M7|TRAPPIST-1,23.108,-5.041,18.8,40.7,M8",Up=Math.PI/180,H2=(e,t)=>new oa.Vector3(Math.cos(t*Up)*Math.cos(e*15*Up),Math.cos(t*Up)*Math.sin(e*15*Up),Math.sin(t*Up)),KF={O:[4e4,33e3],B:[3e4,10500],A:[9900,7500],F:[7300,6050],G:[5950,5300],K:[5250,3950],M:[3850,2300]},jF=e=>{let[t,a]=KF[e[0]];return t+(a-t)*(+e.slice(1)/10)};function ah(e,t=new oa.Vector3){let a=e/100,o=a<=66?1:1.293*Math.pow(a-60,-.1332),n=a<=66?.3901*Math.log(a)-.6318:1.1299*Math.pow(a-60,-.0755),r=a>=66?1:a<=19?0:.5432*Math.log(a-10)-1.1963,s=Math.max(o,n,r);return t.set(Math.pow(o/s,1.6),Math.pow(Math.max(n,0)/s,1.6),Math.pow(Math.max(r,0)/s,1.6))}var Bp=WF.split("|").map(e=>{let[t,a,o,n,r,s]=e.split(","),l=+n,u=+r,i=jF(s),c=Math.pow(10,(4.83-(l-5*Math.log10(u/32.6)))/2.5);return{name:t,ra:+a,dec:+o,mag:l,ly:u,cls:s,T:i,lum:c,dir:H2(+a,+o)}});function eA(){let e=Bp.filter(u=>u.mag<5.6),t=e.length,a=new Float32Array(t*3),o=new Float32Array(t*3),n=new Float32Array(t),r=new oa.Vector3;e.forEach((u,i)=>{u.dir.toArray(a,i*3),ah(u.T,r).toArray(o,i*3),n[i]=u.mag});let s=new oa.BufferGeometry;s.setAttribute("position",new oa.BufferAttribute(a,3)),s.setAttribute("aC",new oa.BufferAttribute(o,3)),s.setAttribute("aM",new oa.BufferAttribute(n,1));let l=new oa.Points(s,new oa.ShaderMaterial({depthWrite:!1,blending:oa.CustomBlending,blendEquation:oa.AddEquation,blendSrc:oa.OneFactor,blendDst:oa.OneFactor,blendSrcAlpha:oa.ZeroFactor,blendDstAlpha:oa.OneFactor,uniforms:{...Jf,uK:{value:1},uPx:{value:1},uT:{value:0},uTw:{value:0}},vertexShader:Vp+`
attribute vec3 aC;
attribute float aM;
uniform float uK, uPx, uT, uTw;
varying vec3 vC;
void main(){
  vec3 dd=normalize(position);
  if(uRel.w>0.0) dd=relBend(dd,uRel.w);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(dd*length(position)*9.0,1.0);
  `+mc+`
  float b=pow(10.0,-0.4*(aM-1.0)*0.62), tw=1.0-uTw*0.4*(0.5+0.5*sin(uT*(6.0+fract(aM*7.3)*7.0)+aM*50.0));
  vC=aC*uK*tw*(0.45+1.5*b);
  if(uRel.w>0.0) vC*=min(relTint(relShift(dd)),vec3(6.0));
  gl_PointSize=uPx*(4.2+4.4*min(b,2.6));
}`,fragmentShader:`
varying vec3 vC;
void main(){
  vec2 q=gl_PointCoord*2.0-1.0;
  float r=dot(q,q);
  if(r>1.0) discard;
  float a=exp(-r*13.0)*2.0+0.14*(1.0-r)*(1.0-r);
  gl_FragColor=vec4(vC*a,1.0);
}`}));return l.frustumCulled=!1,l.renderOrder=dc+1,l}var Ku={};j0(Ku,{debug:()=>XF,events:()=>cn,group:()=>rh,hull:()=>Bu,now:()=>H0,radiation:()=>cA,update:()=>Kw});import*as jt from"three";var rh=new jt.Group,Bu=new jt.Group,H0={gale:0,wind:0,rad:0,hail:0,note:""},cn={tick:null,ping:null,tip:null},_2={transparent:!0,depthWrite:!1,...n0},nA=$?420:800,oh=3.2,Wu=new jt.InstancedBufferGeometry;Wu.setAttribute("position",new jt.BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0]),3));Wu.setIndex([0,1,2,0,2,3]);Wu.setAttribute("aS",new jt.InstancedBufferAttribute(Float32Array.from({length:nA*4},()=>Math.random()),4));Wu.instanceCount=nA;var fl=new jt.Mesh(Wu,new jt.ShaderMaterial({..._2,side:jt.DoubleSide,uniforms:{uE:{value:new d},uW:{value:new d(1,0,0)},uK:{value:0},uPx:{value:.001}},vertexShader:ve+`
attribute vec4 aS;
uniform vec3 uE, uW;
uniform float uK, uPx;
varying vec2 vC;
varying float vA;
void main(){
  vec3 c=(fract(aS.xyz-uE+0.5)-0.5)*${oh.toFixed(2)};
  float d=length(c);
  vec3 s=normalize(cross(uW,c));
  float l=0.05+0.16*aS.w*aS.w, w=max(0.00035,d*uPx*0.8);
  vC=position.xy;
  vA=step(fract(aS.w*7.7),0.25+0.75*uK)*(1.0-smoothstep(${(oh*.3).toFixed(2)},${(oh*.48).toFixed(2)},d))*smoothstep(0.10,0.35,d)*uK*(0.4+0.6*aS.w);
  gl_Position=projectionMatrix*viewMatrix*vec4(c+uW*position.x*l+s*position.y*w,1.0);`+le+"}",fragmentShader:xe+"varying vec2 vC; varying float vA; void main(){ "+de+`
 float t=vC.x*0.5+0.5;
 float a=(1.0-vC.y*vC.y)*t*t*(1.0-smoothstep(0.92,1.0,t))*vA;
 if(a<0.003) discard;
 gl_FragColor=vec4(mix(vec3(1.0,0.55,0.25),vec3(1.0,0.92,0.78),t)*a*0.85,1.0);
 }`}));fl.frustumCulled=!1;fl.renderOrder=6;fl.visible=!1;rh.add(fl);var Kp=[{w:e1,tilt:.17,k:1,L:[[1.75,.9,[1,.34,.42]],[2.7,.75,[.86,.3,.75]],[4.2,.5,[.52,.32,1]],[6.2,.3,[.3,.42,1]]],in_:1.25,out:7},{w:Ae,tilt:.19,k:.22,L:[[1.6,.8,[1,.62,.28]],[2,.4,[1,.48,.3]],[4.3,.55,[.35,.72,1]],[5.4,.4,[.34,.48,1]]],in_:1.3,out:6.6},{w:I0,tilt:.01,k:.3,L:[[2.9,.6,[.55,.62,1]],[4.6,.45,[.42,.45,1]]],in_:2.4,out:5.6},{w:M5,tilt:1.02,k:.28,L:[[2.4,.6,[.35,.95,.95]],[4,.4,[.35,.6,1]]],in_:1.5,out:5},{w:S5,tilt:.82,k:.28,L:[[2.4,.6,[.45,.5,1]],[4,.4,[.62,.4,1]]],in_:1.5,out:5}],$F=new jt.PlaneGeometry(1,1,72,34),QF=[];for(let e of Kp){e.g=new jt.Group,e.lean=new jt.Quaternion().setFromAxisAngle(new d(Math.cos(1),Math.sin(1),0),e.tilt),e.leanI=e.lean.clone().invert();for(let[t,a,o]of e.L){let n=new jt.Mesh($F,new jt.ShaderMaterial({..._2,side:jt.DoubleSide,uniforms:{tN:{value:null},uL:{value:t*e.w.R},uR:{value:e.w.R},uK:{value:0},uT:{value:0},uC:{value:new d(...o)},uB:{value:a}},vertexShader:ve+`
uniform float uL, uR;
varying vec3 vN, vV;
varying vec2 vU;
varying float vR;
void main(){
  float lim=asin(sqrt(min(0.999,uR*1.02/uL))), th=lim+(3.14159265-2.0*lim)*(position.y+0.5), a=(position.x+0.5)*6.2831853, st=sin(th), ct=cos(th), r=uL*st*st;
  vec3 e=vec3(cos(a),sin(a),0.0), p=e*(r*st)+vec3(0.0,0.0,r*ct);
  vec2 t=vec2(3.0*st*st*ct,2.0*st*ct*ct-st*st*st);
  vec3 n=normalize(e*(-t.y)+vec3(0.0,0.0,t.x));
  vU=vec2(a,th);
  vR=r/uR;
  vec4 w=modelMatrix*vec4(p,1.0);
  vN=mat3(modelMatrix)*n;
  vV=-w.xyz;
  gl_Position=projectionMatrix*viewMatrix*w;`+le+"}",fragmentShader:xe+"uniform sampler2D tN; uniform vec3 uC; uniform float uK, uT, uB, uR; varying vec3 vN, vV; varying vec2 vU; varying float vR; void main(){ "+de+`
 vec3 v=normalize(vV);
 float f=1.0-abs(dot(normalize(vN),v));
 float lat=abs(vU.y-1.5708);
 float a1=vU.x/6.2831853, n=texture2D(tN,vec2(a1*3.0+uT*0.010,vU.y*0.10)).r, n2=texture2D(tN,vec2(a1*11.0-uT*0.021,vU.y*0.22+n*0.2)).g, line=pow(0.5+0.5*sin(vU.x*46.0+n*9.0),6.0);
 float a=(0.05+0.95*pow(f,2.6))*(0.30+0.85*n*n2*2.0)*exp(-lat*lat*2.2)*(1.0+0.55*line*(1.0-f))*uB*uK;
 a*=smoothstep(0.0,0.20,1.0-f)*smoothstep(0.02,0.25,length(vV)/uR)*smoothstep(1.02,1.25,vR);
 gl_FragColor=vec4(uC*a,1.0);
 }`}));n.frustumCulled=!1,n.renderOrder=5,e.g.add(n),QF.push(n.material)}e.g.visible=!1,rh.add(e.g)}var sh=$?90:160,rA=Array.from({length:sh},()=>({on:!1,p:new d,v:new d,t:0,life:1,c:0})),nh=new jt.BufferGeometry,Ww=new Float32Array(sh*12),sA=new Float32Array(sh*16);nh.setAttribute("position",new jt.BufferAttribute(Ww,3).setUsage(jt.DynamicDrawUsage));nh.setAttribute("aC",new jt.BufferAttribute(sA,4).setUsage(jt.DynamicDrawUsage));{let e=[];for(let t=0;t<sh;t++){let a=t*4;e.push(a,a+1,a+2,a+2,a+1,a+3)}nh.setIndex(e)}var P2=new jt.Mesh(nh,new jt.ShaderMaterial({..._2,side:jt.DoubleSide,vertexShader:ve+"attribute vec4 aC; varying vec4 vC; void main(){ vC=aC; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); "+le+"}",fragmentShader:xe+"varying vec4 vC; void main(){ "+de+" float x=1.0-vC.a*vC.a; gl_FragColor=vec4(vC.rgb*x,1.0); }"}));P2.frustumCulled=!1;P2.visible=!1;Bu.add(P2);var aA=0,iA=$?60:120,$p=new jt.InstancedBufferGeometry;$p.setAttribute("position",Wu.attributes.position);$p.setIndex(Wu.index);$p.setAttribute("aS",new jt.InstancedBufferAttribute(Float32Array.from({length:iA*4},()=>Math.random()),4));$p.instanceCount=iA;var hl=new jt.Mesh($p,fl.material.clone());hl.material.uniforms={uE:{value:new d},uW:{value:new d},uK:{value:0},uPx:{value:.001}};hl.frustumCulled=!1;hl.visible=!1;hl.renderOrder=6;rh.add(hl);var lA=40,D2=new Float32Array(lA*3),L2=new jt.BufferGeometry;L2.setAttribute("position",new jt.BufferAttribute(D2,3).setUsage(jt.DynamicDrawUsage));var jp=new jt.Points(L2,new jt.ShaderMaterial({..._2,depthTest:!1,uniforms:{uS:{value:2}},vertexShader:"uniform float uS; void main(){ gl_Position=vec4(position.xy,0.0,1.0); gl_PointSize=uS*(1.0+position.z*1.6); }",fragmentShader:"void main(){ vec2 q=gl_PointCoord*2.0-1.0; float a=1.0-dot(q,q); if(a<0.0) discard; gl_FragColor=vec4(vec3(0.75,0.85,1.0)*a*1.1,1.0); }"}));jp.frustumCulled=!1;jp.visible=!1;Bu.add(jp);var gr=new d,uA=new d,Uu=new d,Vw=new d,Nw=new d,qw=new d(1,0,0),C2=new jt.Quaternion,Iw=0,cl=0,Gw=45,Uw=0,Bw=0,F2={};function cA(e){let t=0;if(bt.star||!F.fields)return 0;for(let a of Kp){let o=a.w;if(o.state.phase==="gone")continue;gr.copy(e).sub(o.C);let n=gr.length()/o.R;if(n>a.out||n<1.05)continue;gr.applyQuaternion(o.Qi).applyQuaternion(a.leanI).normalize();let r=Math.max(.02,1-gr.z*gr.z),s=n/r;if(s<a.in_||s>a.out)continue;let l=0;for(let[u,i]of a.L)l=Math.max(l,i*Math.exp(-Math.pow((s-u)/(.22*u),2)));t=Math.max(t,l*q(.03,.4,r)*(.25+.75*a.k))}return L(t*1.1,0,1)}function oA(e,t,a,o){for(let n=0;n<e;n++){let r=rA[aA=(aA+1)%sh];r.on=!0,r.t=0,r.life=D(.25,.75),n||(Uu.set(D(-1,1),0,D(-1,1)),Uu.set(Uu.x*.03,D(5e-4,.004)*(1-Math.abs(Uu.x)),-.018+.034*Math.abs(Uu.x)+D(0,.018))),r.p.copy(Uu),r.v.randomDirection().multiplyScalar(D(.02,.09)*o).add(uA.copy(a).multiplyScalar(.05*o)),r.v.y=Math.abs(r.v.y),r.c=t}}function Kw(e,t,a,o,n,r,s){let l=!bt.star&&!a.far,u=t.alt,i=o&&!n&&!a.far&&(!a.air||u>a.air.km*2.2)&&u>15?q(15,400,a.air?u-a.air.km*2.2:u):0,c=F.t;H0.rad+=((i&&l?cA(t.pos):0)-H0.rad)*Math.min(1,e*2);{let p=Q.distanceTo(Nt)/o0/(bt.star?Math.max(.05,Math.sqrt(bt.plan.L)):1);Iw+=(.5+.5*Math.sin(c*.13)*Math.sin(c*.047+2)-Iw)*Math.min(1,e);let v=1;if(l)for(let g of Kp){let y=Q.distanceTo(g.w.C)/g.w.R;v=Math.min(v,q(g.out*.9,g.out*1.5,y))}if(H0.wind=i*L(.2/Math.pow(Math.max(p,.05),1.15),0,1)*(.45+.75*Iw)*v*(a.star&&u<3e5?u/3e5:1),l&&(H0.wind=Math.max(H0.wind,i*.85*H0.gale)),fl.visible=H0.wind>.012,fl.visible){let g=fl.material.uniforms;qw.copy(at).negate(),g.uW.value.copy(qw),Vw.addScaledVector(qw,e*(1.6+2.4*H0.wind)/oh).addScaledVector(t.f,-e*Math.min(t.speed,6)*.6/oh);for(let y of["x","y","z"])Vw[y]%=1,g.uE.value[y]=(-Vw[y]%1+1)%1;g.uK.value=H0.wind,g.uPx.value=r}}for(let p of Kp){let v=Q.distanceTo(p.w.C)/p.w.R,g=p.k*(1-q(24,60,v))*q(1.05,1.5,v)*(!F.fields||bt.star||!G0(p.w)||p.w.state.phase==="gone"||n==="full"||a.far?0:1)*(F.mode==="flight"?1:.45);if(p.g.visible=g>.01,!!p.g.visible){p.g.position.copy(p.w.C).sub(Q),p.w.first?p.g.quaternion.copy(p.lean):p.g.quaternion.copy(p.w.Q).multiply(p.lean);for(let y of p.g.children){let m=y.material.uniforms;m.uK.value=g*.62,m.uT.value=c%2e3,m.tN.value=zt()}}}if(i>.5&&!a.star?(Gw-=e*(1+2.5*s),Gw<0&&cl<=0&&(cl=D(6,11),Gw=D(70,150),gr.randomDirection(),Wp.copy(gr).addScaledVector(t.f,-gr.dot(t.f)-.6).normalize(),!F2.h&&cn.tip&&(F2.h=1,cn.tip("Micrometeors: grains of dust, hitting the hull.")))):cl>.6&&(cl=.6),cl=Math.max(0,cl-e),H0.hail=i*Math.min(1,cl/1.2),hl.visible=H0.hail>.02,hl.visible){let p=hl.material.uniforms;p.uW.value.copy(Wp),Nw.addScaledVector(Wp,e*9/oh);for(let v of["x","y","z"])Nw[v]%=1,p.uE.value[v]=(-Nw[v]%1+1)%1;for(p.uK.value=.9*H0.hail,p.uPx.value=r,Uw+=e*7*H0.hail;Uw>1;)Uw-=1,Math.random()<.75&&(C2.copy(t.q).invert(),oA(Math.floor(D(4,9)),0,gr.copy(Wp).applyQuaternion(C2),1),F.shake=Math.max(F.shake,.07),cn.ping&&cn.ping(D(.25,1)))}if(H0.rad>.06){for(Bw+=e*(2+26*H0.rad*H0.rad);Bw>1;)Bw-=D(.4,1.6),cn.tick&&cn.tick(.25+.5*H0.rad);Math.random()<e*5*H0.rad&&oA(3,1,gr.set(0,0,0),.35),!F2.r&&H0.rad>.3&&cn.tip&&(F2.r=1,cn.tip("You are in the radiation belt of "+a.the+". The specks are particles going straight through the camera."))}{let p=Math.round(lA*H0.rad*H0.rad*D(.3,1));if(jp.visible=p>0,p){for(let v=0;v<p;v++)D2[v*3]=D(-1,1),D2[v*3+1]=D(-1,1),D2[v*3+2]=Math.random()**4;L2.setDrawRange(0,p),L2.attributes.position.needsUpdate=!0,jp.material.uniforms.uS.value=2.2*innerHeight/844}}Bu.position.subVectors(t.pos,Q),Bu.quaternion.copy(t.q),C2.copy(t.q).invert();let f=uA.copy(Q).sub(t.pos).applyQuaternion(C2).clone(),h=!1;for(let p=0;p<sh;p++){let v=rA[p],g=p*12;if(v.on&&(v.t+=e,v.t>v.life&&(v.on=!1)),!v.on){Ww.fill(0,g,g+12);continue}h=!0,v.p.addScaledVector(v.v,e);let y=1-v.t/v.life,m=gr.copy(v.v).multiplyScalar(.03+.03*y),x=Uu.copy(v.p).sub(f).cross(m).normalize().multiplyScalar(22e-5+2e-4*y);Ww.set([v.p.x-x.x,v.p.y-x.y,v.p.z-x.z,v.p.x+x.x,v.p.y+x.y,v.p.z+x.z,v.p.x-m.x-x.x,v.p.y-m.y-x.y,v.p.z-m.z-x.z,v.p.x-m.x+x.x,v.p.y-m.y+x.y,v.p.z-m.z+x.z],g);let b=v.c?[1.6,1.4,4.2]:[4,2.4,1];for(let S=0;S<4;S++){let E=(S<2?1:.1)*y*y;sA.set([b[0]*E,b[1]*E,b[2]*E,S&1?1:-1],p*16+S*4)}}P2.visible=h&&!t.inside,h&&(nh.attributes.position.needsUpdate=nh.attributes.aC.needsUpdate=!0),H0.note=H0.hail>.3?"Micrometeor shower":H0.rad>.22?"In the radiation belt":H0.wind>.5&&!a.star?"Strong solar wind":""}var Wp=new d(0,0,1),XF={hail(e=8){cl=e,Wp.randomDirection()},BELTS:Kp};var fA=new d,Co=new d,Xo=new d,jw=new ga.Quaternion,hA=new ga.Euler;for(let e of Ht)e.deep&&e.name!=="pulsar"&&(e.lamp=l6[e.deep],e.lightAt=h6(e,new d));fe.aim=Ae;var Vt=()=>F.mode==="flight"?H.at:fe.aim,ee=e=>document.getElementById(e),Qp=!!window.__efManual,ti=ee("c"),qe=new ga.WebGLRenderer({canvas:ti,antialias:!1,logarithmicDepthBuffer:!0,powerPreference:"high-performance"});qe.debug.checkShaderErrors=Qp;qe.outputColorSpace=ga.LinearSRGBColorSpace;var ft=new ga.PerspectiveCamera(58,1,8e-4,6e8);A3.flatFC.value=2/Math.log2(600000001);var fn=new ga.Scene,Ja=new ga.Mesh(new ga.SphereGeometry(10,24,16),new ga.ShaderMaterial({side:ga.BackSide,depthWrite:!1,uniforms:{...Jf,uDeep:{value:0},uZ:{value:1},uK:{value:1},uT:{value:0},uTw:{value:0},tMw:{value:new ga.DataTexture(new Uint8Array(4),1,1)}},vertexShader:"varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); "+mc+"}",fragmentShader:Vp+`varying vec3 vD; uniform float uK, uT, uTw, uZ, uDeep; uniform sampler2D tMw; float gSh=1.0;
float h3(vec3 p){ p=fract(p*vec3(0.1031,0.1030,0.0973)); p+=dot(p,p.yzx+33.33); return fract((p.x+p.y)*p.z); }
// one star at most in a cell: most are faint, a few are bright; hot blue ones and cool orange ones. Near the ground they twinkle
vec3 stars(vec3 d, float s, float thr, float big){
  vec3 p=d*s, i=floor(p), f=fract(p)-0.5;
  float r=h3(i);
  if(r<thr) return vec3(0.0);
  vec3 o=(vec3(h3(i+17.3),h3(i+42.7),h3(i+91.1))-0.5)*0.62;
  float dd=length(f-o)/s*900.0*uZ/gSh, m=pow(h3(i+5.7),7.0), t=h3(i+63.9);
  vec3 c=t<0.5 ? mix(vec3(0.62,0.74,1.0),vec3(1.0),t*2.0) : mix(vec3(1.0),vec3(1.0,0.66,0.38),(t-0.5)*2.0);
  float tw=1.0-uTw*0.55*(0.5+0.5*sin(uT*(5.0+9.0*t)+t*60.0));
  return c*(0.16+5.0*m*big)*tw*(exp(-dd*dd*1.4)+0.05*m*big*exp(-dd*0.9));
  }
void main(){
 vec3 d=normalize(vD);
 if(uRel.w>0.0){
   gSh=relShift(d);
   d=relBend(d,-uRel.w);
 }
 const mat3 T=mat3(-0.0548756,0.4941094,-0.8676661, -0.8734371,-0.4448296,-0.1980764, -0.4838350,0.7469822,0.4559838);
 vec3 g=T*d;                // where the galaxy truly lies: its middle in Sagittarius
  vec3 mw=textureLod(tMw,vec2(0.5-atan(g.y,g.x)/6.2831853,0.5-asin(clamp(g.z,-1.0,1.0))/3.14159265),0.0).rgb;
  mw=mix(mw,vec3(0.87,0.80,0.85)*(0.96+0.16*exp(-(g.y*g.y*30.0+g.z*g.z*90.0))),smoothstep(0.72,0.92,mw.g)*step(0.0,g.x)); /* the picture is burnt out round the middle: shape it into a glow */
  float band=exp(-g.z*g.z*14.0);
  vec3 c=stars(d,46.0,0.95,0.45)*0.7+stars(d,95.0,0.90,0.4)*0.7+stars(d,210.0,1.0-0.03-0.22*band,0.3)*0.55;
  c+=pow(mw,vec3(1.5))*vec3(0.62,0.58,0.58)*0.26+vec3(0.013,0.012,0.017)*band;
  if(uDeep>0.01){
    /* the eye has opened: fainter stars come out, and the galaxy shows its structure */ vec3 m2=pow(mw,vec3(2.1));
    c+=uDeep*(stars(d,150.0,0.80,0.10)*0.55+stars(d,300.0,1.0-0.10-0.34*band,0.12)*0.62+m2*vec3(0.80,0.66,0.62)*0.42);
    c*=1.0+0.25*uDeep;
  }
  if(uRel.w>0.0) c*=relTint(gSh);
  gl_FragColor=vec4(c*uK,1.0);
  }`}));Ja.renderOrder=dc;Ja.frustumCulled=!1;var O2=eA();Ja.add(O2);fn.add(xR,Ja,er,xs,Jm,Ys,pd,fr,jo,Vs,ys,ns,Se.end.group,Bs.group,Di,Gu,rh,Sd);hr.add(Bu);var eo={sunAngR:.04,rays:1,flare:1,heat:0,exposure:1},Xp=58;function Yp(){let e=Math.min(devicePixelRatio||1,$?1.25:1.5)*fe.scale,t=innerWidth,a=innerHeight;qe.setPixelRatio(e),qe.setSize(t,a,!1),ft.aspect=t/a,ft.fov=Xp=t<a?72:58,ft.updateProjectionMatrix(),za.resize(Math.max(2,Math.round(t*e)),Math.max(2,Math.round(a*e)))}addEventListener("resize",()=>{Qp?Yp():fe.resized=!0});import*as Qt from"three";var yl={};j0(yl,{CLOSE:()=>uh,M_S:()=>DA,Map:()=>Oe,across:()=>Q2,choose:()=>gl,close:()=>im,debug:()=>mb,drag:()=>sb,find:()=>$2,from:()=>cb,hit:()=>lb,lookFrom:()=>fb,mineNow:()=>hb,open:()=>sm,render:()=>pb,update:()=>ub,view:()=>lh,zoom:()=>ib});import*as Ft from"three";import*as $t from"three";var q2=1227e4,mA=19,Qw=new $t.PlaneGeometry(2,2),YF=new $t.OrthographicCamera(-1,1,1,-1,0,1),Xw=new $t.Mesh(Qw);Xw.frustumCulled=!1;var dA=new $t.Scene;dA.add(Xw);var Yw="varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }",ZF=`
varying vec2 vUv;
float h2(vec2 p){
  p=fract(p*vec2(123.34,456.21));
  p+=dot(p,p+45.32);
  return fract(p.x*p.y);
}
float n2(vec2 x){
  vec2 i=floor(x), f=fract(x);
  f=f*f*(3.0-2.0*f);
  return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);
}
float fb(vec2 p){
  float s=0.0,a=0.5;
  for(int i=0;i<6;i++){
    s+=a*n2(p);
    p=mat2(1.6,1.2,-1.2,1.6)*p+3.7;
    a*=0.5;
  }
  return s;
}
float arm(float a, float r, float ph, float w){
  float l=log(max(r,0.3)/3.0)/0.235;
  float d=mod(a-l-ph+3.14159265,6.2831853)-3.14159265;
  return exp(-d*d*r*r/(w*w));
}
void main(){
  vec2 p=(vUv*2.0-1.0)*${mA.toFixed(1)};
  float r=length(p), a=atan(p.y,p.x);
  float n=fb(p*0.75), m=fb(p*2.3+7.0), f=fb(p*6.5+n*2.0);
  float w=1.25+r*0.10;
  a+=(n-0.5)*0.55+(m-0.5)*0.18;
  float A=arm(a,r,0.35,w)+arm(a,r,3.49,w), B=0.55*(arm(a,r,1.92,w*0.8)+arm(a,r,5.06,w*0.8));
  float D=arm(a,r,0.19,w*0.30)+arm(a,r,3.33,w*0.30)+0.5*(arm(a,r,1.80,w*0.22)+arm(a,r,4.94,w*0.22));
  float edge=1.0-smoothstep(12.5,18.0,r+(n-0.5)*5.0), in_=smoothstep(2.4,4.2,r);
  vec2 q=mat2(0.90,-0.44,0.44,0.90)*p;
  float bar=exp(-pow(abs(q.x)/3.4,3.0)-q.y*q.y/0.75), core=exp(-r*r/0.5);
  float knot=smoothstep(0.38,0.72,fb(p*4.3+21.0));
  float young=(A+B)*in_*edge*(0.07+1.15*m*m*m+0.35*f*f)*(0.45+1.1*knot)*(0.35+1.7*exp(-r/6.5))+smoothstep(0.70,0.86,fb(p*11.0+3.0))*(A+B)*in_*edge*0.5, old=exp(-r/4.6)*1.1*(0.35+0.5*m)*edge;
  float hii=smoothstep(0.66,0.80,f)*smoothstep(0.35,0.9,A+B)*in_*edge, web=smoothstep(0.50,0.68,fb(p*1.7+11.0));
  float du=D*in_*edge*(0.35+1.1*f)+0.55*bar*(1.0-core)*smoothstep(0.42,0.68,m)+edge*in_*(0.10+0.30*web*f)*exp(-r/16.0);
  gl_FragColor=vec4(young,old,max(du,0.0),hii); }`;function JF(){let t=new Uint8Array(131072),a=i=>{let c=new Float32Array(i*i*i*3);for(let f=0;f<c.length;f++)c[f]=Math.random();return c},o=i=>{let c=a(i);return(f,h,p)=>{f*=i,h*=i,p*=i;let v=Math.floor(f),g=Math.floor(h),y=Math.floor(p),m=9;for(let x=-1;x<2;x++)for(let b=-1;b<2;b++)for(let S=-1;S<2;S++){let E=((y+x+i)%i*i*i+(g+b+i)%i*i+(v+S+i)%i)*3,w=v+S+c[E]-f,k=g+b+c[E+1]-h,O=y+x+c[E+2]-p,V=w*w+k*k+O*O;V<m&&(m=V)}return 1-Math.min(1,Math.sqrt(m))}},n=o(4),r=o(8),s=o(11),l=0;for(let i=0;i<32;i++)for(let c=0;c<32;c++)for(let f=0;f<32;f++){let h=f/32,p=c/32,v=i/32,g=n(h,p,v),y=r(h,p,v),m=6.2831853;t[l++]=255*(g*.65+y*.35),t[l++]=255*(y*.5+s(h,p,v)*.5),t[l++]=127+60*Math.sin(m*(h+2*p))*Math.sin(m*(2*v-p)+1)+60*Math.sin(m*(p+v)+2)*Math.sin(m*(h*2-v)),t[l++]=255}let u=new $t.Data3DTexture(t,32,32,32);return u.minFilter=u.magFilter=$t.LinearFilter,u.wrapS=u.wrapT=u.wrapR=$t.RepeatWrapping,u.needsUpdate=!0,u}var $w=$?44:72,vA=(e,t)=>{let a=Math.hypot(e,t);return a>8?.01*(a-8)**2*(t/a):0},eD=`
precision highp sampler3D;
varying vec2 vUv;
uniform sampler2D tMap;
uniform sampler3D tN;
uniform vec3 uO, uX, uY, uF;
uniform float uK, uNear;
void main(){
  vec2 c=vUv*2.0-1.0;
  vec3 rd=normalize(uF+uX*c.x+uY*c.y);
  if(abs(rd.z)<0.0015) rd.z=rd.z<0.0 ? -0.0015 : 0.0015;
  float zm=2.7;
  gl_FragColor=vec4(0.0,0.0,0.0,1.0);
  float t0=(-zm-uO.z)/rd.z, t1=(zm-uO.z)/rd.z, ta=max(min(t0,t1),0.0), tb=max(t0,t1);
  float b=dot(uO,rd), q=dot(uO,uO)-18.2*18.2, h=b*b-q;
  if(h<0.0) return;
  h=sqrt(h);
  ta=max(ta,-b-h);
  tb=min(tb,-b+h);
  if(tb<=ta) return;
  const float H=0.16;
  float sa=asinh((uO.z+ta*rd.z)/H), sb=asinh((uO.z+tb*rd.z)/H), j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715)))); // the steps crowd together near the middle plane, where everything is
  vec3 L=vec3(0.0), T=vec3(1.0); float pt=ta;
  for(int i=0;i<${$w};i++){
    float s=mix(sa,sb,(float(i)+j)/float(${$w})), se=mix(sa,sb,(float(i)+1.0)/float(${$w}));
    float t=(H*sinh(s)-uO.z)/rd.z, te=(H*sinh(se)-uO.z)/rd.z, dt=te-pt;
    pt=te;
    vec3 p=uO+rd*t;
    float r=length(p.xy);
    vec4 m=texture2D(tMap,p.xy/${(mA*2).toFixed(1)}+0.5);
    vec3 n=textureLod(tN,vec3(p.xy*0.21,p.z*0.55),0.0).rgb, n2=textureLod(tN,vec3(p.yx*0.83,p.z*1.9)+0.37,0.0).rgb;
    float w=max(r-8.0,0.0), z=p.z-0.010*w*w*p.y/max(r,0.01)-(n.b-0.5)*0.10*smoothstep(2.0,5.0,r), az=abs(z); float puff=n.r*0.6+n2.g*0.4;
    float hy=0.075+0.15*puff+0.010*w, ho=0.24+0.02*w; float ey=exp(-az/hy)/(2.0*hy)*(0.15+1.9*puff*puff+0.4*puff), eo=exp(-az/ho)/(2.0*ho);
    vec2 k=mat2(0.90,-0.44,0.44,0.90)*p.xy;
    float x2=k.x*k.x/4.4+k.y*k.y/0.85, bu=sqrt(x2+p.z*p.z/(0.42+0.16*min(k.x*k.x,2.2))), bulge=4.6*exp(-bu*2.1)+5.0*exp(-dot(p,p)*6.0);
    vec3 e=vec3(0.50,0.66,1.0)*pow(m.r,1.35)*ey*2.5+vec3(0.90,0.79,0.70)*m.g*eo*1.0+vec3(1.0,0.80,0.55)*bulge*0.80+vec3(1.0,0.26,0.42)*m.a*exp(-az/0.05)*8.0;
    float hd=0.050+0.070*n.r, eat=clamp(exp(-az/hd)*1.5-(1.0-puff)*0.85,0.0,1.0), du=m.b*eat/(1.6*hd)*0.95;
    e+=vec3(0.30,0.20,0.16)*du*0.10*(bulge*0.6+m.g+m.r); // what the dust throws back of the light round it
    vec2 us=p.xy+vec2(7.97,0.0); e*=1.0-0.9*uNear*exp(-dot(us,us)*6.0);
    vec3 a=exp(-du*dt*vec3(0.95,1.35,1.85)); L+=T*e*dt*0.5*(1.0+a); T*=a; }
  L*=uK; gl_FragColor=vec4(L,(T.r+T.g+T.b)/3.0); }`,tD=`
varying vec2 vUv;
uniform sampler2D t;
uniform vec2 px;
vec3 gal(vec2 u){ return texture2D(t,u).rgb; } void main(){
  vec2 o=px*0.5;
  vec3 c=0.25*(gal(vUv+o)+gal(vUv-o)+gal(vUv+vec2(o.x,-o.y))+gal(vUv+vec2(-o.x,o.y)));
  float l=max(c.r,max(c.g,c.b));
  c*=(1.0-exp(-l*1.25))/max(l,1e-4);
  c=mix(c,vec3(1.0),0.30*smoothstep(1.6,6.0,l));
  gl_FragColor=vec4(pow(c,vec3(0.90)),1.0);
}`,xA={transparent:!0,depthTest:!1,depthWrite:!1,blending:$t.CustomBlending,blendEquation:$t.AddEquation,blendSrc:$t.OneFactor,blendDst:$t.OneFactor},aD={...xA,blendDst:$t.OneMinusSrcAlphaFactor},N2=new $t.ShaderMaterial({depthTest:!1,depthWrite:!1,uniforms:{tMap:{value:null},tN:{value:null},uO:{value:new d},uX:{value:new d},uY:{value:new d},uF:{value:new d},uK:{value:0},uNear:{value:0}},vertexShader:Yw,fragmentShader:eD}),ml=new $t.Mesh(Qw,new $t.ShaderMaterial({...xA,uniforms:{t:{value:null},px:{value:new $t.Vector2}},vertexShader:Yw,fragmentShader:tD}));ml.frustumCulled=!1;ml.renderOrder=-2;var pA=(e,t,a)=>{Xw.material=t,e.setRenderTarget(a),e.render(dA,YF)},V2=null,pl=null;function gA(e,t,a,o,n,r,s){let l=N2.uniforms;if(!V2){let v=$?1024:1536;V2=new $t.WebGLRenderTarget(v,v,{type:$t.HalfFloatType,depthBuffer:!1,generateMipmaps:!0,minFilter:$t.LinearMipmapLinearFilter}),pA(e,new $t.ShaderMaterial({depthTest:!1,depthWrite:!1,vertexShader:Yw,fragmentShader:ZF}),V2),l.tMap.value=V2.texture,l.tN.value=JF()}let u=$?.5:.6,i=Math.max(2,Math.round(r*u)),c=Math.max(2,Math.round(s*u));(!pl||pl.width!==i||pl.height!==c)&&(pl&&pl.dispose(),pl=new $t.WebGLRenderTarget(i,c,{type:$t.HalfFloatType,depthBuffer:!1}));let f=(v,g)=>g.set(v.dot(n[0]),v.dot(n[1]),v.dot(n[2])),h=t.matrixWorld.elements,p=Math.tan(t.fov*Math.PI/360);f(t.position.clone().sub(a).divideScalar(o),l.uO.value),f(new d(h[0],h[1],h[2]).multiplyScalar(p*t.aspect),l.uX.value),f(new d(h[4],h[5],h[6]).multiplyScalar(p),l.uY.value),f(new d(-h[8],-h[9],-h[10]),l.uF.value),pA(e,N2,pl),ml.material.uniforms.t.value=hn.material.uniforms.tG.value=pl.texture,ml.material.uniforms.px.value.set(1/i,1/c)}var Zp=15,oD=$?100:160,nD=e=>`
varying vec3 vP;
uniform vec3 uC, uAx, uAy, uAz;
uniform float uR, uT, uLive, uG;
uniform sampler2D tG;
uniform mat4 uV;
uniform vec2 uTan;
${e}`+C3(oD,Zp)+`
void main(){
  vec3 rd=normalize(vP-cameraPosition), o=(cameraPosition-uC)/uR;
  float b=dot(o,rd), q=dot(o,o)-${(Zp*Zp).toFixed(1)}, h=b*b-q;
  if(h<0.0) discard;
  float imp=sqrt(max(dot(o,o)-b*b,0.0)), T, dead;
  vec3 col, d;
  holeTrace(o,rd,col,T,d,dead); /* v77: the bending and the disc are in blackhole.js, shared with the place you can fly to */
  float fade=1.0-smoothstep(6.0,${(Zp-1).toFixed(1)},imp);
  vec3 sky_=vec3(0.0);
  if(dead<0.5){
    sky_=skyAt(d);
    vec3 c=(uV*vec4(d,0.0)).xyz;
    if(uG>0.01 && c.z<-0.05){
      vec2 u=c.xy/(-c.z*uTan)*0.5+0.5;
      vec3 c0=(uV*vec4(rd,0.0)).xyz;
      vec2 u0=c0.xy/(-c0.z*uTan)*0.5+0.5;
      u=u0+(u-u0)*0.07; /* from out here it is drawn far too large, so it may bend the galaxy only a little */
      vec3 g=texture2D(tG,u).rgb;
      float l=max(g.r,max(g.g,g.b));
      sky_+=pow(g*(1.0-exp(-l*1.25))/max(l,1e-4),vec3(0.90));
    }
  }
  float halo=0.05*exp(-max(imp-2.6,0.0)*0.55);
  col+=vec3(1.0,0.62,0.34)*halo*T*(1.0-dead);
  col=1.0-exp(-col*1.15);
  float A=max(fade,1.0-T);
  gl_FragColor=vec4((col+T*sky_*fade)*uLive,A*uLive);
  }`,hn=new $t.Mesh(Qw,null);hn.frustumCulled=!1;hn.renderOrder=3;hn.visible=!1;function yA(e,t){return hn.material=new $t.ShaderMaterial({...aD,uniforms:{...t,tBends:xc,uC:{value:new d},uR:{value:1},uAx:{value:new d(1,0,0)},uAy:{value:new d(0,1,0)},uAz:{value:new d(0,0,1)},uT:{value:0},uLive:{value:1},uG:{value:0},tG:{value:null},uV:{value:new $t.Matrix4},uTan:{value:new $t.Vector2(1,1)}},vertexShader:"varying vec3 vP; void main(){ vec4 w=modelMatrix*vec4(position,1.0); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }",fragmentShader:nD(e)}),hn}function wA(e,t,a,o,n,r){if(hn.visible=n>.01,!hn.visible)return;gc();let s=hn.material.uniforms,l=e.position.distanceTo(t),u=a*Zp;hn.position.copy(t),hn.quaternion.copy(e.quaternion),hn.scale.setScalar(l>u*1.05?u*l/Math.sqrt(l*l-u*u)*1.02:u*6),l<=u*1.05&&hn.position.copy(e.position).addScaledVector(new d(0,0,-1).applyQuaternion(e.quaternion),u),s.uC.value.copy(t),s.uR.value=a,s.uT.value=o,s.uLive.value=n,s.uG.value=r,s.uV.value.copy(e.matrixWorldInverse);let i=Math.tan(e.fov*Math.PI/360);s.uTan.value.set(i*e.aspect,i)}import*as et from"three";var dl={transparent:!0,depthTest:!1,depthWrite:!1,blending:et.CustomBlending,blendEquation:et.AddEquation,blendSrc:et.OneFactor,blendDst:et.OneFactor},sD={...dl,blendDst:et.OneMinusSrcAlphaFactor},I2=new et.PlaneGeometry(2,2),Zw="varying vec2 vQ; void main(){ vQ=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }",Jw=`float h3(vec3 p){ p=fract(p*vec3(0.1031,0.1030,0.0973)); p+=dot(p,p.yzx+33.33); return fract((p.x+p.y)*p.z); }
float v3(vec3 x){
  vec3 i=floor(x), f=fract(x);
  f=f*f*(3.0-2.0*f);
  return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);
}
float fb3(vec3 p){ return 0.5*v3(p)+0.3*v3(p*2.1+7.0)+0.2*v3(p*4.3+3.0); }`,iD=Jw+`
uniform sampler2D tMap;
uniform vec3 uL, uAir, uC0, uC1, uC2, uRn, uFx, uFy, uFz;
uniform vec2 uAt;
uniform vec4 uRing;
uniform float uMode, uSpin, uM, uK, uSeed, uBands;
varying vec2 vQ;
void main(){
  vec2 q=vQ*uM;
  float r2=dot(q,q), r=sqrt(r2);
  vec4 o=vec4(0.0);
  vec3 glow=vec3(0.0); /* o: the ball and rings, colour not yet multiplied by cover. glow: light added on top, which must reach nothing at the square's edge */
  if(uMode>2.5){
    vec2 l=normalize(uL.xy+vec2(1e-4,0.0));
    float al=-dot(q,l), ac=dot(q,vec2(-l.y,l.x));
    float tail=step(0.0,al)*exp(-al*0.9)*exp(-ac*ac*(26.0/(1.0+al*3.0)))*0.8;
    float head=exp(-r2*26.0)*1.6+exp(-r2*5.0)*0.25;
    gl_FragColor=vec4((vec3(0.75,0.9,1.0)*tail+vec3(1.0,0.95,0.85)*head)*uK*smoothstep(uM,uM*0.7,r),0.0); return; }
  if(r2<1.0){
    vec3 n=vec3(q,sqrt(1.0-r2));
    vec3 b=vec3(dot(n,uFx),dot(n,uFy),dot(n,uFz));
    float lon=atan(b.y,b.x)+uSpin, lat=asin(clamp(b.z,-1.0,1.0));
    vec3 c;
    if(uMode<0.5){
      vec2 uv=vec2(fract(lon/6.2831853+0.5),lat/3.14159265+0.5);
      c=pow(texture2D(tMap,(uAt+clamp(uv,vec2(0.004,0.008),vec2(0.996,0.992)))/3.0).rgb,vec3(2.2));
    }
    else { vec3 p=vec3(cos(lon)*cos(lat),sin(lon)*cos(lat),sin(lat));
      if(uMode<1.5){
        float f=fb3(p*2.3+uSeed);
        c=mix(uC0,uC1,smoothstep(0.36,0.62,f));
        c=mix(c,uC2,smoothstep(0.55,0.8,fb3(p*5.5+uSeed+9.0)));
        c*=0.75+0.5*v3(p*14.0+uSeed);
      }
      else {
        float s=lat*uBands+1.1*fb3(vec3(p.xy*2.5,p.z*7.0)+uSeed);
        c=mix(uC0,uC1,0.5+0.5*sin(s));
        c=mix(c,uC2,smoothstep(0.5,0.9,fb3(vec3(p.xy*3.0,p.z*14.0)+uSeed+4.0))*0.7);
      }
      }
    float d=dot(n,uL), lit=smoothstep(-0.10,0.30,d)*(0.25+0.75*max(d,0.0));
    vec3 col=c*(lit*1.9+0.022)+uAir*pow(1.0-n.z,2.5)*max(d+0.35,0.0)*1.5;
    float a=smoothstep(1.0,1.0-2.5*fwidth(r),r); o=vec4(col,a); }
  if(dot(uAir,uAir)>0.0 && r>=0.97){
    float h=exp(-(r-1.0)*11.0)*max(dot(normalize(q),uL.xy)+0.45,0.0);
    glow=uAir*h*0.75*(1.0-o.a)*smoothstep(uM,mix(1.0,uM,0.55),r);
  }
  if(uRing.z>0.5){ float rz=sign(uRn.z)*max(abs(uRn.z),0.06); float z=-(q.x*uRn.x+q.y*uRn.y)/rz; vec3 p=vec3(q,z); float rr=length(p);
    if(rr>uRing.x && rr<uRing.y && (r2>=1.0 || z>sqrt(max(1.0-r2,0.0)))){ float u=(rr-uRing.x)/(uRing.y-uRing.x);
      float dens=(0.30+0.70*smoothstep(0.24,0.30,u))*(1.0-0.9*smoothstep(0.035,0.0,abs(u-0.60)))*smoothstep(0.0,0.04,u)*smoothstep(1.0,0.95,u)*(0.8+0.2*sin(u*90.0));
      float al=dot(p,uL), off=length(p-uL*al), sh=al<0.0 ? mix(0.10,1.0,smoothstep(0.92,1.06,off)) : 1.0; /* the world's own shadow across them */
      vec3 rc=vec3(0.86,0.76,0.60)*(0.10+1.25*sh*(0.45+0.55*abs(dot(uRn,uL))));
      float a=dens*0.88, na=o.a+(1.0-o.a)*a;
      o.rgb=(o.rgb*o.a*(1.0-a)+rc*a)/max(na,1e-4);
      o.a=na;
      }
      }
  gl_FragColor=vec4(pow(max(o.rgb,0.0),vec3(0.4545))*o.a+sqrt(max(glow,0.0)),o.a)*uK; }`,lD=Jw+`uniform vec3 uC; uniform float uT, uK, uCore; varying vec2 vQ;
void main(){ vec2 q=vQ; float r=length(q), a=atan(q.y,q.x), core=smoothstep(uCore,uCore*0.86,r), u=r/uCore;
  float gran=0.80+0.40*v3(vec3(q/uCore*5.0,uT*0.5)), limb=sqrt(max(1.0-u*u,0.0)); vec3 hot=mix(uC,vec3(1.0),0.55);
  vec3 c=mix(uC,vec3(1.0),0.30+0.35*limb)*core*(0.42+0.58*limb)*gran*1.02; float x=max(u-0.9,0.0);
  float rays=0.55+0.45*v3(vec3(cos(a)*2.5,sin(a)*2.5,uT*0.12))+0.30*v3(vec3(cos(a)*8.0,sin(a)*8.0,uT*0.25+4.0));
  c+=uC*(exp(-x*1.5)*0.60+exp(-x*0.42)*0.17*rays+exp(-x*0.13)*0.045)*(1.0-core);
  c+=hot*(exp(-abs(q.y)*70.0)+exp(-abs(q.x)*70.0))*exp(-r*3.2)*0.45;
  gl_FragColor=vec4(c*uK*smoothstep(1.0,0.6,r),1.0); }`,uD=`attribute vec3 aN; attribute float aSide, aU; uniform vec2 uPx; uniform float uPh, uW, uTrail; varying float vS, vG, vU;
void main(){
  vec4 a=projectionMatrix*viewMatrix*vec4(position,1.0), b=projectionMatrix*viewMatrix*vec4(aN,1.0);
  vec2 d=(b.xy/b.w-a.xy/a.w)/uPx;
  d=normalize(d+vec2(1e-5,0.0));
  float f=fract(uPh-aU);
  vG=uTrail*exp(-f*6.5);
  float w=uW*(1.0+1.8*vG);
  if(a.w<=0.0 || b.w<=0.0) w=0.0;
  a.xy+=vec2(-d.y,d.x)*aSide*w*uPx*a.w;
  vS=aSide;
  vU=aU;
  gl_Position=a;
  }`,cD=`
uniform vec3 uC;
uniform float uK, uDash, uT;
varying float vS, vG, vU;
void main(){
  float e=1.0-abs(vS), k=smoothstep(0.0,0.7,e)*(1.0+3.2*vG);
  if(uDash>0.0) k*=step(0.42,fract(vU*uDash-uT));
  gl_FragColor=vec4(mix(uC,vec3(1.0),0.35*vG)*uK*k,1.0);
}`,fD="uniform vec2 uCen; uniform float uH; varying vec2 vP; void main(){ vP=uCen+position.xy*uH; gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.0); }",hD=`uniform float uD, uK, uHz0, uHz1, uZod; uniform vec3 uC; varying vec2 vP;
float ring(float r, float s){
  float x=r/s, w=fwidth(x);
  return (1.0-smoothstep(0.0,1.6*w,abs(fract(x+0.5)-0.5)))*step(0.5*s,r)*clamp(1.0-w*2.5,0.0,1.0); /* where the rings crowd together (seen edge on, or far off) they fade instead of fusing into a bar */
}
void main(){ float r=length(vP), l=log(uD*0.55)/2.302585, s=pow(10.0,floor(l)), f=fract(l), px=length(fwidth(vP))+1e-9;
  float g=ring(r,s)*(1.0-f)*0.45+ring(r,s*10.0)*(0.45+0.55*f)+ring(r,s*100.0)*f*0.6;
  float ang=atan(vP.y,vP.x), sp=(1.0-smoothstep(0.0,1.6*px,abs(fract(ang/0.5235988+0.5)-0.5)*0.5235988*r))*smoothstep(s*2.0,s*8.0,r)*0.35;
  float far=smoothstep(uD*5.0,uD*1.2,r);
  float band=smoothstep(uHz0*0.88,uHz0,r)*smoothstep(uHz1*1.12,uHz1,r)*step(1e-6,uHz1), zod=uZod>0.0 ? exp(-r/uZod)*0.11+exp(-r/(uZod*5.0))*0.035 : 0.0;
  gl_FragColor=vec4((uC*(g+sp)*0.42+vec3(0.16,0.75,0.36)*band*(0.050+0.05*g)+vec3(1.0,0.80,0.55)*zod)*uK*far,1.0); }`,pD="attribute float aB; uniform vec3 uO; uniform float uD, uK, uT, uSz; varying vec4 vC; uniform vec3 uCol; void main(){ vC=vec4(uCol,uK*aB*(0.72+0.28*sin(uT*1.7+aB*97.0))); gl_Position=projectionMatrix*viewMatrix*vec4((position-uO)*uD,1.0); gl_PointSize=uSz*(0.6+aB); }",mD="varying vec4 vC; void main(){ vec2 q=gl_PointCoord*2.0-1.0; float r=dot(q,q); if(r>1.0) discard; gl_FragColor=vec4(vC.rgb*vC.a*exp(-r*3.5),1.0); }",dD="uniform float uT; varying vec3 vN, vV, vP; void main(){ vec3 p=position; float t=max(-p.x,0.0); p.x-=t*t*2.2; p.yz*=1.0+0.22*t; vP=position; vN=normalize(mat3(modelMatrix)*vec3(position.x*(1.0-0.6*t),position.yz)); vec4 w=modelMatrix*vec4(p,1.0); vV=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }",vD=Jw+"uniform float uT, uK; varying vec3 vN, vV, vP; void main(){ float f=pow(1.0-abs(dot(normalize(vN),normalize(vV))),2.4), fl=0.55+0.45*v3(vP*3.2+vec3(-uT*0.22,0.0,0.0))+0.25*v3(vP*9.0+vec3(-uT*0.5,2.0,0.0)), nose=smoothstep(-0.3,1.0,vP.x); gl_FragColor=vec4(mix(vec3(0.30,0.34,1.0),vec3(1.0,0.50,0.85),nose*0.7)*f*fl*(0.35+0.9*nose)*uK,1.0); }",xD=`uniform float uT, uMode, uK; uniform vec3 uC; varying vec2 vQ; void main(){ float r=length(vQ), a=0.0;
  if(uMode<0.5){
    for(int i=0;i<2;i++){
      float ph=fract(uT*0.45+0.5*float(i));
      a+=smoothstep(0.05,0.0,abs(r-(0.34+0.62*ph)))*(1.0-ph)*0.9;
    }
    a+=smoothstep(0.035,0.0,abs(r-0.34))*0.8;
  }
  else { float ang=atan(vQ.y,vQ.x)+uT*0.5, g=smoothstep(0.10,0.20,abs(fract(ang/1.5707963)-0.5)); a=smoothstep(0.04,0.0,abs(r-0.80))*g; }
  gl_FragColor=vec4(uC*a*uK,1.0); }`,Tt=e=>({value:e}),G2=new d,bA=new d,EA=new et.Matrix4;function MA(e){let t=Tt(null);new et.TextureLoader().load("assets/orbs.webp",E=>{E.generateMipmaps=!1,E.minFilter=et.LinearFilter,t.value=E});let a=null,o=new Map,n=new Map,r=[],s=[],l=new Map,u=E=>a.px/Math.max(E,1e-4),i=(E,w)=>w.copy(E).applyMatrix3(a.inv);function c(E,w,k=!0){let O=k?E+1:E,V=new et.BufferGeometry,M=new Float32Array(O*6),T=new Float32Array(O*6),A=new Float32Array(O*2),C=new Float32Array(O*2),N=[];for(let Y=0;Y<O;Y++)A[Y*2]=-1,A[Y*2+1]=1,C[Y*2]=C[Y*2+1]=Y/(k?E:E-1),Y<O-1&&N.push(Y*2,Y*2+1,Y*2+2,Y*2+1,Y*2+3,Y*2+2);V.setAttribute("position",new et.BufferAttribute(M,3).setUsage(et.DynamicDrawUsage)),V.setAttribute("aN",new et.BufferAttribute(T,3).setUsage(et.DynamicDrawUsage)),V.setAttribute("aSide",new et.BufferAttribute(A,1)),V.setAttribute("aU",new et.BufferAttribute(C,1)),V.setIndex(N);let G=new et.Mesh(V,new et.ShaderMaterial({...dl,side:et.DoubleSide,uniforms:{uC:Tt(new d(...w)),uK:Tt(0),uPx:Tt(new et.Vector2),uPh:Tt(0),uW:Tt(1.3),uTrail:Tt(1),uDash:Tt(0),uT:Tt(0)},vertexShader:uD,fragmentShader:cD}));G.frustumCulled=!1,G.visible=!1,G.renderOrder=1,e.add(G);let B={mesh:G,n:E,U:G.material.uniforms,put(Y,ie,ne){let _=(P,te,X)=>{let J=k?P%E:Math.min(P,E-1);if(typeof Y=="function"){let ae=Y(J);te[X]=(ae.x-ie.x)/ne,te[X+1]=(ae.y-ie.y)/ne,te[X+2]=(ae.z-ie.z)/ne}else te[X]=(Y[J*3]-ie.x)/ne,te[X+1]=(Y[J*3+1]-ie.y)/ne,te[X+2]=(Y[J*3+2]-ie.z)/ne};for(let P=0;P<O;P++)_(P,M,P*6),M[P*6+3]=M[P*6],M[P*6+4]=M[P*6+1],M[P*6+5]=M[P*6+2];for(let P=0;P<O;P++){let te=P<O-1?P+1:k?1:P,X=P<O-1||k?1:-1;for(let J=0;J<3;J++){let ae=X>0?M[te*6+J]:2*M[P*6+J]-M[(P-1)*6+J];T[P*6+J]=T[P*6+3+J]=ae}}V.attributes.position.needsUpdate=V.attributes.aN.needsUpdate=!0}};return s.push(B),B}function f(E){let w=o.get(E);if(w)return w;let k=new et.Mesh(I2,new et.ShaderMaterial({...sD,uniforms:{tMap:t,uL:Tt(new d(0,0,1)),uAir:Tt(new d),uC0:Tt(new d(1,1,1)),uC1:Tt(new d(1,1,1)),uC2:Tt(new d(1,1,1)),uRn:Tt(new d(0,1,0)),uFx:Tt(new d(1,0,0)),uFy:Tt(new d(0,1,0)),uFz:Tt(new d(0,0,1)),uAt:Tt(new et.Vector2),uRing:Tt(new et.Vector4(0,0,0,0)),uMode:Tt(0),uSpin:Tt(0),uM:Tt(1.5),uK:Tt(1),uSeed:Tt(0),uBands:Tt(9)},vertexShader:Zw,fragmentShader:iD}));return k.frustumCulled=!1,k.renderOrder=6,e.add(k),w={m:k,U:k.material.uniforms,used:!1},o.set(E,w),w}function h(E){let w=n.get(E);if(w)return w;let k=new et.Mesh(I2,new et.ShaderMaterial({...dl,uniforms:{uC:Tt(new d(1,1,1)),uT:Tt(0),uK:Tt(1),uCore:Tt(.13)},vertexShader:Zw,fragmentShader:lD}));return k.frustumCulled=!1,k.renderOrder=4,e.add(k),w={m:k,U:k.material.uniforms,used:!1},n.set(E,w),w}function p(E){let w=l.get(E);if(w)return w;let k=new et.Mesh(I2,new et.ShaderMaterial({...dl,side:et.DoubleSide,uniforms:{uCen:Tt(new et.Vector2),uH:Tt(1),uD:Tt(1),uK:Tt(0),uHz0:Tt(0),uHz1:Tt(0),uZod:Tt(0),uC:Tt(new d(.45,.62,1))},vertexShader:fD,fragmentShader:hD}));return k.frustumCulled=!1,k.matrixAutoUpdate=!1,k.renderOrder=0,e.add(k),w={m:k,U:k.material.uniforms,used:!1},l.set(E,w),w}let v=(E,w,k,O)=>{let V=new Float32Array(E*3),M=new Float32Array(E);for(let C=0;C<E;C++){let N=w(C);V.set([N.x,N.y,N.z],C*3),M[C]=.25+.75*Math.random()**2}let T=new et.BufferGeometry;T.setAttribute("position",new et.BufferAttribute(V,3)),T.setAttribute("aB",new et.BufferAttribute(M,1));let A=new et.Points(T,new et.ShaderMaterial({...dl,uniforms:{uO:Tt(new d),uD:Tt(1),uK:Tt(0),uT:Tt(0),uSz:Tt(O),uCol:Tt(new d(...k))},vertexShader:pD,fragmentShader:mD}));return A.frustumCulled=!1,A.visible=!1,e.add(A),A},g=null,y=null,m=null,x=null,b=null;for(let E=0;E<2;E++){let w=new et.Mesh(I2,new et.ShaderMaterial({...dl,uniforms:{uT:Tt(0),uMode:Tt(E),uK:Tt(0),uC:Tt(new d(...E?[1,.72,.3]:[.35,1,.75]))},vertexShader:Zw,fragmentShader:xD}));w.frustumCulled=!1,w.visible=!1,w.renderOrder=8,e.add(w),r.push(w)}let S=(E,w,k)=>{E.position.copy(w),E.quaternion.copy(a.cam.quaternion),E.scale.setScalar(k),E.visible=!0};return{ribbon:c,begin(E){a=E,a.inv=new et.Matrix3().setFromMatrix4(E.cam.matrixWorldInverse);for(let w of[o,n,l])for(let k of w.values())k.used=!1;for(let w of r)w.visible=!1;for(let w of s)w.U.uPx.value.set(2/E.w,2/E.h);x&&(x.mesh.visible=!1),b&&(b.visible=!1)},star(E,w,k,O,V,M){let T=h(E),A=Math.max(O/a.D,7.5/u(k)),C=A/.13;return T.used=!0,S(T.m,w,Math.min(C,60)),T.U.uCore.value=.13*C/Math.min(C,60),T.U.uC.value.set(V[0],V[1],V[2]),T.U.uT.value=a.t,T.U.uK.value=M,A*u(k)},body(E,w,k,O,V,M){let T=f(E),A=T.U,C=Math.max(w.R/a.D,w.min/u(O)),N=w.mode===3?7:w.ring?w.ring[1]*1.08:w.air?1.5:1.15;if(T.used=!0,S(T.m,k,C*N),A.uM.value=N,A.uK.value=M,A.uMode.value=w.mode,A.uSpin.value=a.t*(w.spin||.12)+(w.seed||0),i(G2.copy(V).sub(k).normalize(),A.uL.value).normalize(),i(a.side,A.uFx.value),i(a.fwd,A.uFy.value),i(a.up,A.uFz.value),w.at&&A.uAt.value.set(w.at[0],w.at[1]),w.cols&&(A.uC0.value.fromArray(w.cols[0]),A.uC1.value.fromArray(w.cols[1]||w.cols[0]),A.uC2.value.fromArray(w.cols[2]||w.cols[0])),A.uSeed.value=w.seed||0,A.uBands.value=w.bands||9,w.air?A.uAir.value.fromArray(w.air):A.uAir.value.set(0,0,0),w.ring){A.uRing.value.set(w.ring[0],w.ring[1],1,0);let G=w.tilt||.466;i(bA.copy(a.up).multiplyScalar(Math.cos(G)).addScaledVector(a.side,Math.sin(G)),A.uRn.value).normalize()}else A.uRing.value.z=0;return C*u(O)},grid(E,w,k,O,V,M,T,A,C,N){let G=p(E);if(T*=et.MathUtils.smoothstep(Math.abs(G2.copy(a.cam.position).normalize().dot(k)),.1,.4),G.used=!0,G.m.visible=T>.004,!G.m.visible)return;let B=G2.copy(w).sub(a.O).divideScalar(a.D),Y=bA.copy(k).multiplyScalar(B.dot(k)),ie=9;EA.makeBasis(new d().copy(O).multiplyScalar(ie),new d().copy(V).multiplyScalar(ie),k).setPosition(Y),G.m.matrix.copy(EA),G.m.matrixWorldNeedsUpdate=!0;let ne=G.U,_=Y.clone().sub(B);ne.uCen.value.set(_.dot(O)*a.D/M,_.dot(V)*a.D/M),ne.uH.value=ie*a.D/M,ne.uD.value=a.D/M,ne.uK.value=T,ne.uHz0.value=A?A[0]:0,ne.uHz1.value=A?A[1]:0,ne.uZod.value=C||0,N&&ne.uC.value.fromArray(N)},outer(E,w,k){g||(g=v($?1400:2800,()=>{let O=Math.random()*6.283,V=30+20*Math.random()**.8+(Math.random()<.12?25*Math.random():0),M=(Math.random()+Math.random()-1)*V*.16;return new d().addScaledVector(a.side,Math.cos(O)*V).addScaledVector(a.fwd,Math.sin(O)*V).addScaledVector(a.up,M)},[.62,.78,1],3),y=v($?1600:3200,()=>{let O=new d(Math.random()-.5,Math.random()-.5,Math.random()-.5).normalize(),V=2*Math.pow(25,Math.random()),M=V<12?.35:1;return O.z*=M,O.multiplyScalar(V)},[.55,.66,1],3.4)),g.visible=w>.01,y.visible=k>.01;for(let[O,V,M]of[[g,w,E],[y,k,E*1e3]]){let T=O.material.uniforms;T.uK.value=V,T.uT.value=a.t,T.uD.value=M/a.D,T.uO.value.copy(a.O).divideScalar(M)}},helio(E,w,k){m||(m=new et.Mesh(new et.SphereGeometry(1,56,36),new et.ShaderMaterial({...dl,side:et.DoubleSide,uniforms:{uT:Tt(0),uK:Tt(0)},vertexShader:dD,fragmentShader:vD})),m.frustumCulled=!1,m.renderOrder=2,e.add(m));let O=w/a.D;m.visible=k>.01&&O<120,m.visible&&(m.position.copy(a.O).multiplyScalar(-1/a.D),m.scale.setScalar(O),m.quaternion.setFromUnitVectors(G2.set(1,0,0),E),m.material.uniforms.uT.value=a.t,m.material.uniforms.uK.value=k)},mark(E,w,k,O,V){let M=r[E];S(M,w,O/u(k)),M.material.uniforms.uT.value=a.t,M.material.uniforms.uK.value=V},route(E,w,k,O){x||(x=c(2,[1,.72,.3],!1),x.U.uTrail.value=0,x.U.uW.value=1.2,x.mesh.renderOrder=7);let V=[E,w];x.put(M=>V[M],a.O,a.D),x.U.uDash.value=k/16,x.U.uT.value=a.t*1.6,x.U.uK.value=O,x.mesh.visible=O>.01},stalks(E,w){if(!b){let V=new et.BufferGeometry;V.setAttribute("position",new et.BufferAttribute(new Float32Array(960),3).setUsage(et.DynamicDrawUsage)),b=new et.LineSegments(V,new et.ShaderMaterial({...dl,uniforms:{uK:Tt(0)},vertexShader:"void main(){ gl_Position=projectionMatrix*viewMatrix*vec4(position,1.0); }",fragmentShader:"uniform float uK; void main(){ gl_FragColor=vec4(vec3(0.40,0.55,0.95)*uK,1.0); }"})),b.frustumCulled=!1,e.add(b)}let k=b.geometry.attributes.position,O=Math.min(E.length,160);for(let V=0;V<O;V++)k.setXYZ(V*2,E[V][0].x,E[V][0].y,E[V][0].z),k.setXYZ(V*2+1,E[V][1].x,E[V][1].y,E[V][1].z);k.needsUpdate=!0,b.geometry.setDrawRange(0,O*2),b.material.uniforms.uK.value=w,b.visible=w>.01&&O>0},end(){for(let E of[o,n,l])for(let w of E.values())w.used||(w.m.visible=!1)},clamp:L}}var vl=94607e8,fo=e=>document.getElementById(e),zA=new d(0,0,1),oi=new d(-.0548755604,-.8734370902,-.4838350155),rm=new d(.4941094279,-.44482963,.7469822445),$u=new d(-.867666149,-.1980763734,.4559837762),Jp=26e3*vl,SA=(e,t,a)=>new d().addScaledVector(oi,e).addScaledVector(rm,t).addScaledVector($u,a),Da=new Ft.PerspectiveCamera(50,1,.001,1e3),ai=new Ft.Scene,HA={transparent:!0,depthTest:!1,depthWrite:!1,blending:Ft.CustomBlending,blendEquation:Ft.AddEquation,blendSrc:Ft.OneFactor,blendDst:Ft.OneFactor},U2={sun:[1,.92,.7],mercury:[.75,.68,.6],venus:[1,.9,.66],earth:[.45,.72,1],mars:[1,.5,.3],ceres:[.7,.68,.64],jupiter:[.95,.78,.58],saturn:[.98,.86,.6],uranus:[.58,.92,.95],neptune:[.4,.55,1],moon:[.8,.8,.8]},am,ho=[],CA=!1,K2=[],ih,om,is,xl,eb=null,tb=1,j2=b4,La=null,ss=null,B2=[],rb=[],FA=null,ni=new d(ha.x,ha.y,ha.z),nm=new d(1,0,0).addScaledVector(ni,-ni.x).normalize(),W2=new d().crossVectors(ni,nm),ab=new d,TA={},gD=e=>TA[e.name]||(TA[e.name]=(t=>({R:e.R,min:(5+5*Math.log10(Math.max(1,e.R/1700)))*1.15,mode:t>8?1:0,at:[t%3,2-Math.floor(t/3)],cols:[[.3,.29,.27],[.46,.44,.41],[.62,.6,.56]],seed:3.7,air:e.air&&!e.gas?e.air.Mc.map(a=>a*.55):null,ring:e.rings?[e.rings.r0,e.rings.r1]:null,spin:e.gas?.3:.1}))(e.orb??Ht.indexOf(e)));function yD(e){if(ss===e)return;for(let a of B2)ho.splice(ho.indexOf(a),1);if(B2=[],ss=e,!e)return;let t=Wn.plan(e.s);e.plan=t;for(let[a,o,n,r]of[["rock",t.d1,t.au,t.rock],["gas",t.d2,t.far,t.gas]]){let s=new d().addScaledVector(nm,Math.cos(o[0])*Math.cos(o[1])).addScaledVector(W2,Math.sin(o[0])*Math.cos(o[1])).addScaledVector(ni,Math.sin(o[1])),l=ni.clone().addScaledVector(s,-ni.dot(s)).normalize(),u=new d().crossVectors(l,s),i=n*o0,c={kind:"exo",star:e,which:a,name:r.title,a:i,dir:s,tan:u,p:e.p.clone().addScaledVector(s,i),col:r.col[1]||r.col[0],big:0,rank:-1,spec:a==="rock"?{R:6371,min:8.5,mode:1,cols:(f=>[f[2]>.5?[.04,.13,.34]:r.col[0],f[4]>.5?[.1,.26,.08]:r.col[1],f[3]>.5?[.8,.86,.92]:f[1]>.8?[.7,.72,.74]:r.col[2]])(r.terra||[0,0,0,0,0]),seed:r.seed[0],air:r.terra&&r.terra[0]>.3?[.25,.42,.75]:null,spin:.1}:{R:62e3,min:13,mode:2,cols:r.col,seed:r.seed[0],bands:r.k[0],ring:r.k[3]>.45?[1.35,2.25]:null,tilt:.2+r.k[3]*.5,spin:.3}};B2.push(c),ho.push(c)}}var Oe={on:!1,S:9,to:9,yaw:.6,pitch:.9,C:new d,want:new d,pick:null,U:{uK:{value:1}}},ob=(e,t,a="")=>new Ft.ShaderMaterial({...HA,uniforms:t,vertexShader:e,fragmentShader:`
varying vec4 vC;
void main(){
  vec2 q=gl_PointCoord*2.0-1.0;
  float r=dot(q,q);
  if(r>1.0) discard;
  ${a||"float a=exp(-r*9.0)*1.25+0.18*(1.0-r)*(1.0-r);"} gl_FragColor=vec4(vC.rgb*a*vC.a,1.0);
}`}),RA=`
uniform sampler2D t;
uniform float uK, uFar, uMid;
float h3(vec3 p){
  p=fract(p*vec3(0.1031,0.1030,0.0973));
  p+=dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
}
float v3(vec3 x){
  vec3 i=floor(x), f=fract(x);
  f=f*f*(3.0-2.0*f);
  return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);
}
/* in the very middle of the galaxy: stars crowd on all sides, old and golden, with torn dust between them */
vec3 crowd(vec3 d, vec3 g){
  vec3 c=vec3(0.0);
  for(int k=0;k<4;k++){
    float s=k==0 ? 34.0 : k==1 ? 62.0 : k==2 ? 118.0 : 210.0;
    vec3 p=d*s, i=floor(p), f=fract(p)-0.5;
    float r=h3(i);
    if(r>0.80){
      vec3 o=f-(vec3(h3(i+3.0),h3(i+5.0),h3(i+8.0))-0.5)*0.55;
      float b=pow(h3(i+7.0),4.0);
      c+=mix(vec3(1.0,0.62,0.34),vec3(0.75,0.86,1.0),smoothstep(0.62,0.9,h3(i+11.0)))*exp(-dot(o,o)*(k==0 ? 520.0 : k==1 ? 210.0 : k==2 ? 90.0 : 40.0))*(0.35+4.5*b);
    }
  }
  float a=v3(g*3.0), n=0.5*a+0.3*v3(g*7.0+a)+0.2*v3(g*17.0), band=exp(-g.z*g.z*3.5);
  float du=smoothstep(0.46,0.70,n+0.10*band);
  c*=1.0-0.75*du;
  return c+vec3(0.62,0.38,0.23)*(0.22+0.60*band)*(0.25+1.3*n*n)*(1.0-0.7*du);
}
vec3 skyAt(vec3 d){
  vec3 g=vec3(dot(d,vec3(${oi.toArray()})),dot(d,vec3(${rm.toArray()})),dot(d,vec3(${$u.toArray()})));
  vec3 mw=texture2D(t,vec2(0.5-atan(g.y,g.x)/6.2831853,0.5-asin(clamp(g.z,-1.0,1.0))/3.14159265)).rgb;
  mw=mix(mw,vec3(0.87,0.80,0.85)*(0.96+0.16*exp(-(g.y*g.y*30.0+g.z*g.z*90.0))),smoothstep(0.72,0.92,mw.g)*step(0.0,g.x));
  vec3 c=pow(mw,vec3(1.3))*0.30*uK;
    for(int k=0;k<2;k++){
      float s=k==0 ? 70.0 : 160.0;
      vec3 p=d*s, i=floor(p), f=fract(p)-0.5;
      float r=h3(i);
      if(r>0.94) c+=vec3(0.8,0.85,1.0)*exp(-dot(f,f)*(k==0 ? 240.0 : 60.0))*h3(i+7.0)*0.5*uK;
    }
    /* the far galaxies: small smudges */ vec3 p=d*9.0, i=floor(p), f=fract(p)-0.5;
    float r=h3(i+3.0);
    if(r>0.72){
      vec3 ax=normalize(vec3(h3(i+1.0),h3(i+2.0),h3(i+4.0))-0.5), o=f-(vec3(h3(i+5.0),h3(i+6.0),h3(i+8.0))-0.5)*0.5;
      float e=dot(o,ax), q=dot(o,o)-e*e*0.75;
      c+=mix(vec3(1.0,0.82,0.62),vec3(0.65,0.78,1.0),h3(i+9.0))*exp(-q*900.0)*0.75*uFar*(0.3+h3(i+11.0));
    }
    c=pow(c,vec3(0.85));
    if(uMid>0.004) c=mix(c,crowd(d,g)*uK,uMid);
    return c;
    }`;function wD(e){CA=!0,La=MA(ai);let t=je.jd;for(let o of["mercury","venus","earth","mars","ceres","jupiter","saturn","uranus","neptune"]){let r=new Float64Array(768),s={};for(let c=0;c<256;c++)go(o,t,s,c/256*Math.PI*2),r[c*3]=s.x,r[c*3+1]=s.y,r[c*3+2]=s.z;let l=new Ft.BufferGeometry,u=new Float32Array(256*3);l.setAttribute("position",new Ft.BufferAttribute(u,3).setUsage(Ft.DynamicDrawUsage));let i=new Ft.LineLoop(l,new Ft.ShaderMaterial({...HA,uniforms:{uC:{value:new d(...U2[o])},uK:{value:0}},vertexShader:"void main(){ gl_Position=projectionMatrix*viewMatrix*vec4(position,1.0); }",fragmentShader:"uniform vec3 uC; uniform float uK; void main(){ gl_FragColor=vec4(uC*uK,1.0); }"}));i.frustumCulled=!1,ai.add(i),K2.push({k:o,P:r,A:u,g:l,m:i,a:zh(o)*o0,n:256,ph:0,rib:La.ribbon(256,U2[o])})}rb=[La.ribbon(160,[.8,.7,.6]),La.ribbon(160,[.7,.78,.95])];let a=260;{let o=new Ft.BufferGeometry;o.setAttribute("position",new Ft.BufferAttribute(new Float32Array(a*3),3).setUsage(Ft.DynamicDrawUsage)),o.setAttribute("aC",new Ft.BufferAttribute(new Float32Array(a*4),4).setUsage(Ft.DynamicDrawUsage)),o.setAttribute("aS",new Ft.BufferAttribute(new Float32Array(a),1).setUsage(Ft.DynamicDrawUsage)),ih=new Ft.Points(o,ob("attribute vec4 aC; attribute float aS; varying vec4 vC; void main(){ vC=aC; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.0); gl_PointSize=aS; }",{},j2?"":"float a=exp(-r*9.0)*1.25+0.18*(1.0-r)*(1.0-r)+(exp(-abs(q.y)*16.0)+exp(-abs(q.x)*16.0))*(1.0-r)*(1.0-r)*0.30;")),ih.frustumCulled=!1,ih.renderOrder=5,ai.add(ih)}{let o=$?1500:3e3,n=new Float32Array(o*3),r={};for(let l=0;l<o;l++){go("ceres",t,r,Math.random()*6.283);let u=.78+.42*Math.random();n.set([r.x/o0*u,r.y/o0*u,r.z/o0*u].map(i=>i+(Math.random()-.5)*.35),l*3)}let s=new Ft.BufferGeometry;s.setAttribute("position",new Ft.BufferAttribute(n,3)),om=new Ft.Points(s,ob("uniform vec3 uO; uniform float uD, uK; varying vec4 vC; void main(){ vC=vec4(0.75,0.68,0.58,uK); gl_Position=projectionMatrix*viewMatrix*vec4((position-uO)*uD,1.0); gl_PointSize=2.0; }",{uO:{value:new d},uD:{value:1},uK:{value:0}})),om.frustumCulled=!1,ai.add(om)}ml.visible=!1,ai.add(ml);{let o=$?9e3:18e3,n=new Float32Array(o*3),r=new Float32Array(o*4);for(let l=0;l<o;l++){let u,i,c,f;if(Math.random()<.22)u=Math.abs(ju())*1.5,i=Math.random()*6.283,c=ju()*.55*Math.exp(-u*.25),f=[1,.8,.55];else{u=2.6+12.5*Math.pow(Math.random(),1.25);let v=[.35,3.49,1.92,5.06][Math.floor(Math.random()*(Math.random()<.7?2:4))];i=Math.log(u/3)/.235+v+ju()*(1.5/u+.1),c=ju()*.11,f=Math.random()<.6?[.62,.76,1]:[1,.88,.74]}if(l<150){let v=new d(ju(),ju(),ju()).normalize().multiplyScalar(1.2+11*Math.random()**2);n.set([v.x,v.y,v.z],l*3),r.set([1,.84,.6,1.25],l*4);continue}{let v=Math.cos(i)*u,g=Math.sin(i)*u;n.set([v,g,c+vA(v,g)],l*3)}let p=.15+.85*Math.random()**3;r.set([...f,p],l*4)}let s=new Ft.BufferGeometry;s.setAttribute("position",new Ft.BufferAttribute(n,3)),s.setAttribute("aC",new Ft.BufferAttribute(r,4)),is=new Ft.Points(s,ob("attribute vec4 aC; uniform float uK, uEdge; varying vec4 vC; void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); float d=gl_Position.w; float ed=1.0-smoothstep(0.05,0.45,uEdge); vC=vec4(aC.rgb,aC.a*uK*mix(1.0,smoothstep(0.03,0.20,abs(position.z)),ed)); /* from the side the dust hides those in the middle plane */ gl_PointSize=clamp(2.2*aC.a+0.9,1.2,3.5); void_(d); }".replace(" void_(d);"," if(d<0.0) gl_PointSize=0.0;"),{uK:{value:0},uEdge:{value:1}})),is.frustumCulled=!1,is.quaternion.setFromRotationMatrix(new Ft.Matrix4().makeBasis(oi,rm,$u)),is.renderOrder=-1,ai.add(is)}{xl=new Ft.Mesh(new Ft.SphereGeometry(500,32,20),new Ft.ShaderMaterial({side:Ft.BackSide,depthTest:!1,depthWrite:!1,uniforms:{t:{value:e},uK:{value:1},uFar:{value:0},uMid:{value:0}},vertexShader:"varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.0); }",fragmentShader:"varying vec3 vD; "+RA+" void main(){ gl_FragColor=vec4(skyAt(normalize(vD)),1.0); }"})),xl.renderOrder=-10,xl.frustumCulled=!1,ai.add(xl);let o=yA(RA,xl.material.uniforms),n=$u.clone().multiplyScalar(.86).addScaledVector(oi,.32).addScaledVector(rm,-.4).normalize(),r=oi.clone().addScaledVector(n,-oi.dot(n)).normalize();o.material.uniforms.uAz.value.copy(n),o.material.uniforms.uAx.value.copy(r),o.material.uniforms.uAy.value.crossVectors(n,r),ai.add(o)}ho=Bp.map(o=>({kind:"star",s:o,name:o.name,p:o.dir.clone().multiplyScalar(o.ly*vl),col:ah(o.T,new d).toArray(),big:3.2+1.5*L(Math.log10(o.lum+1e-4)*.35+1,0,2.6),rank:Math.min(o.ly*.5,8+Math.max(0,o.mag+1.5)*25)})),ho.push({kind:"far",w:Ua,name:"Vela pulsar",p:H2(8.589,-45.176).multiplyScalar(950*vl),col:[.55,.65,1],big:6.5,rank:0},{kind:"far",w:Zn,name:"Edge of the sun's reach",p:H2(254.4/15,-17.5).multiplyScalar(18e9),col:[.6,.45,1],big:6,rank:0},FA={kind:"far",w:Xe,comet:!0,name:"Comet",p:new d,col:[.75,.9,1],big:5,rank:9,spec:{R:1600,min:24,mode:3}},{kind:"far",w:k0,name:"Nebula",p:SA(6200*vl,2600*vl,-110*vl),col:[1,.35,.5],big:8,rank:0},am={kind:"hole",w:id,name:"Sagittarius A*",p:SA(Jp,0,0),col:[1,.85,.6],big:0,rank:-1});for(let o of Ht)U2[o.name]&&o!==Ae.none&&ho.push({kind:"world",w:o,name:o.title,p:new d,col:U2[o.name],big:o.star?11:o===d0?4:6,rank:o.star?-2:{earth:0,jupiter:1,saturn:2,mars:3,neptune:4,uranus:5,venus:6,mercury:7,ceres:8,moon:20}[o.name]||0})}var ju=()=>(Math.random()+Math.random()+Math.random()+Math.random()-2)*.9;function bD(){let e=go("earth",je.jd,{});for(let t of ho)if(t.kind==="world")if(t.w.star)t.p.set(0,0,0);else if(t.w===d0){let a=cc(je.jd,{});t.p.set(e.x+a.x,e.y+a.y,e.z+a.z)}else{let a=go(t.w.name,je.jd,{});t.p.set(a.x,a.y,a.z)}bt.star||FA.p.copy(Xe.C).sub(Nt).applyAxisAngle(zA,Va(je.jd));for(let t of K2){let a=ho.find(r=>r.w&&r.w.name===t.k);if(!a)continue;let o=0,n=1e99;for(let r=0;r<t.n;r++){let s=(t.P[r*3]-a.p.x)**2+(t.P[r*3+1]-a.p.y)**2+(t.P[r*3+2]-a.p.z)**2;s<n&&(n=s,o=r)}t.ph=o/t.n}}function ED(e){return bt.star?ho.find(t=>t.s===bt.star):ho.find(t=>t.w===e)||ho.find(t=>t.w&&t.w.star)}var na=null,em=[],Wn=null;function sm(e,t,a){Wn=a,CA?t&&(xl.material.uniforms.t.value=t):wD(t),bD(),Oe.on=!0,na=ED(e);let o=e===Xe?e.R*110:e.edge?6e9:e.far?3e13:(e.star?7e5:e.R||6371)*9;Oe.C.copy(na.p),e===Xe&&Oe.C.copy(Xe.C).sub(Nt).applyAxisAngle(zA,Va(je.jd)),Oe.want.copy(Oe.C),Oe.S=Math.log10(bt.star?2e9:o),Oe.glide=0,e===id?Oe.to=uh:e.edge?Oe.to=10.7:bt.star&&!j2&&na&&na.s?Oe.to=Math.log10(Wn.plan(na.s).far*o0*3.4):e.far||bt.star?Oe.to=14.6:Oe.to=9.75,Oe.focus=na,Oe.yaw=.5,Oe.pitch=.95,Oe.t=0,gl(null),fo("map").hidden=!1,fo("mapFind").value="";let n=fo("mapNames");if(!n.children.length)for(let r of ho.filter(s=>s.kind!=="none").sort((s,l)=>s.name.localeCompare(l.name))){let s=document.createElement("option");s.value=r.name,n.append(s)}}function im(){Oe.on=!1,fo("map").hidden=!0;for(let e of em)e.hidden=!0}function lh(e,t){Oe.to=e,t===am&&e===uh&&(Oe.pitch=.2),t&&(Oe.focus=t,Oe.want.copy(t.p)),Oe.hand=!0}var $2=e=>ho.find(t=>t.name.toLowerCase()===e.trim().toLowerCase()),sb=(e,t)=>{Oe.yaw-=e*.006,Oe.pitch=L(Oe.pitch+t*.006,-1.5,1.5)},ib=e=>{Oe.to=L(Oe.to-Math.log10(e),Oe.focus&&(Oe.focus.kind==="world"||Oe.focus.comet)?-.72:4.8,18.35),Oe.hand=!0,e>1&&Oe.pick&&Oe.pick!==Oe.focus&&Oe.to<13&&(Oe.focus=Oe.pick,Oe.want.copy(Oe.pick.p)),Oe.to>13&&Oe.focus&&Oe.focus.kind==="world"&&Oe.want.set(0,0,0)},tm=e=>{let t=e/vl;return t<.01?e<1e6?Math.round(e).toLocaleString("en-US")+" km":e<1e9?(e/1e6).toFixed(e<1e7?1:0)+" million km":(e/1e9).toFixed(e<1e10?1:0)+" billion km":t<10?t.toFixed(t<1?2:1)+" light years":Math.round(t<1e3?t:t/100*1)*(t<1e3?1:100)<1e3?Math.round(t)+" light years":(Math.round(t/100)*100).toLocaleString("en-US")+" light years"},kA={O:"Blue giant",B:"Blue-white star",A:"White star",F:"Yellow-white star",G:"Yellow star",K:"Orange star",M:"Red star"};function gl(e){Oe.pick=e;let t=fo("mapCard");if(t.hidden=!e,!e)return;fo("mapName").textContent=e.name;let a=fo("mapGo");a.textContent="";let o=(s,l,u)=>{let i=document.createElement("button");i.textContent=s,u&&(i.className="hot"),i.onclick=l,a.append(i)},n=na?na.p.distanceTo(e.p):0,r=e===na;if(e.kind==="star"){let s=Wn.plan(e.s),l=s.size<.7&&e.s.T<4e3;fo("mapNote").textContent=(l?"Red dwarf":s.size>60?e.s.T<4500?"Red supergiant":"Supergiant":s.size>7?kA[e.s.cls[0]].replace(" star","").replace(" giant","")+" giant":kA[e.s.cls[0]])+", "+(s.size<10?s.size.toFixed(s.size<1?2:1):Math.round(s.size))+" times as wide as the sun. "+(r?"You are here.":tm(n)+" away.")+" "+s.say+(s.rock.real?" is a guess: "+s.rock.title+" is real, but nobody has seen it up close.":s.gas.real?". "+s.gas.title+" is real, the rest is made up.":". Its planets are made up."),o("Go to its planet",()=>Wn.go(e,"rock"),!0),o("Its giant",()=>Wn.go(e,"gas")),o("The star",()=>Wn.go(e,"star"))}else if(e.kind==="world"){let s=e.w;fo("mapNote").textContent=(r?"You are here. ":tm(n)+" from you. ")+(s.star?"Our own star.":(s.R*2/12742).toFixed(s.R>6e3?1:2)+" times as wide as the Earth."),r||o("Jump there",()=>Wn.go(e),!0)}else if(e.kind==="exo"){let s=e.star.plan,l=s[e.which];fo("mapNote").textContent=(e.which==="rock"?s.say+". ":"A giant of gas. ")+(l.real?l.title+" is real, but nobody has seen it up close: its look and its place on this map are guesses.":"Made up."),o("Go there",()=>Wn.go(e.star,e.which),!0)}else e.kind==="far"?(fo("mapNote").textContent=(r?"You are here. ":e.w.edge?"18 billion km from the sun. ":tm(n)+" away. ")+(e.comet?"A slab of dark rock 5,000 km long, with light deep in its cracks. Its tail always points away from the sun.":e.w.edge?"Where the solar wind is stopped by the gas between the stars. It is invisible in life.":e.w===Ua?"A dead star whose beams sweep round like a lighthouse.":"A cloud of gas where stars are being born."),r||o("Jump there",()=>Wn.go(e),!0)):(r||o("Jump there",()=>Wn.go(e),!0),fo("mapNote").textContent="The black hole in the middle of the Milky Way: as heavy as four million suns, and "+(r?"you are beside it.":tm(n)+" from you.")+" The ring of hot gas round it is shown brighter than it is."+(DA()>15?" It is drawn far larger than life from out here.":""));o("Close up",()=>{lh(e.kind==="hole"?uh:e.kind==="star"?j2?13.2:Math.log10(Wn.plan(e.s).far*o0*3.4):e.kind==="exo"?Math.log10(e.a*3.2):e.comet?Math.log10(e.w.R*60):e.kind==="world"?Math.log10((e.w.star?7e5:e.w.R)*14):e.kind==="far"?e.w.edge?10.6:14.5:17.2,e)})}var uh=Math.log10(q2*19),DA=()=>Oe.S,nb=new d,AA=new d,pn=new d;function lb(e,t){let a=null,o=34;for(let n of ho){if(!n.shown)continue;let r=Math.hypot(n.x-e,n.y-t)-Math.max(Math.min(8,n.big),Math.min(n.lab||0,60));r<o&&(o=r,a=n)}return a}function ub(e,t,a,o){let n=Oe;n.t+=e;let r=1-Math.exp(-e*(n.hand?4.5:.85));n.S+=(n.to-n.S)*r,n.C.lerp(n.want,1-Math.exp(-e*(3.2+3*Math.log10(1+n.C.distanceTo(n.want)/Math.pow(10,n.S))))),n.S>11.5&&n.focus&&n.focus.kind==="world"&&!n.hand&&n.want.set(0,0,0),n.focus&&(n.focus.kind==="world"||n.focus.comet)&&n.to<9.9&&n.hand&&n.want.copy(n.focus.p),!n.held&&!n.home&&(n.yaw+=e*.02*q(6.5,9.5,n.S));{let M=n.S,T=q(16.6,18,M);nb.copy(oi).multiplyScalar((Jp-n.C.dot(oi))*T),n.shift=nb.clone()}let s=Math.pow(10,n.S),l=Math.cos(n.pitch);tb=t/a,Da.aspect=tb,Da.fov=t<a?62:48,Da.updateProjectionMatrix();let u=AA.set(ha.x,ha.y,ha.z).lerp($u,Math.max(q(13.5,16.5,n.S),1-q(.03,.25,n.C.distanceTo(am.p)/Jp))).normalize().clone(),i=new d(1,0,0).addScaledVector(u,-u.x).normalize(),c=new d().crossVectors(u,i);Da.position.copy(i).multiplyScalar(Math.cos(n.yaw)*l).addScaledVector(c,Math.sin(n.yaw)*l).addScaledVector(u,Math.sin(n.pitch)),Da.up.copy(u),Da.lookAt(0,0,0);let f=Da.position.clone();Da.updateMatrixWorld();let h=nb.copy(n.C).add(n.shift).clone(),p=M=>pn.copy(M).sub(h).divideScalar(s),v=a*.5/Math.tan(Da.fov*Math.PI/360),g=!j2;for(let M of K2)M.rib.mesh.visible=!1;La.begin({cam:Da,px:v,t:n.t,w:t,h:a,D:s,O:h,up:ni,side:nm,fwd:W2});{let M=[n.pick,n.focus,na].find(A=>A&&(A.kind==="star"||A.kind==="exo")),T=M&&(M.kind==="exo"?M.star:M);yD(g&&T&&n.S<12.9?T:ss&&n.S<12.9&&g?ss:null)}for(let M of K2){let T=M.k==="ceres"?0:q(.02,.09,M.a/s)*(1-q(60,400,M.a/s))*(Sr.sun?.35:1);if(M.m.visible=T>.01,!!M.m.visible){for(let A=0;A<M.A.length;A+=3)M.A[A]=(M.P[A]-h.x)/s,M.A[A+1]=(M.P[A+1]-h.y)/s,M.A[A+2]=(M.P[A+2]-h.z)/s;M.g.attributes.position.needsUpdate=!0,M.m.material.uniforms.uK.value=.42*T,g&&(M.m.visible=!1,M.rib.mesh.visible=!0,M.rib.put(M.P,h,s),M.rib.U.uK.value=.34*T,M.rib.U.uPh.value=M.ph,M.rib.U.uTrail.value=1-.8*q(3,12,M.a/s))}}for(let M of rb)M.mesh.visible=!1;{let M=om.material.uniforms,T=2.77*o0/s,A=q(.05,.2,T)*(1-q(8,40,T));om.visible=A>.01,M.uK.value=.42*A,M.uD.value=o0/s,M.uO.value.copy(h).divideScalar(o0)}{let T=q(15.3,17.2,n.S),A=30857e12/s;p(am.p),ml.visible=is.visible=T>.004,is.position.copy(pn),is.scale.setScalar(A),n.gal=T>.004?{at:pn.clone(),s:A,k:T}:null,is.material.uniforms.uK.value=T*.5,is.material.uniforms.uEdge.value=Math.abs(Da.position.clone().sub(pn).normalize().dot($u));let C=xl.material.uniforms,N=n.C.distanceTo(am.p)/Jp;C.uK.value=1-q(15.6,17.4,n.S),C.uFar.value=T,C.uMid.value=1-q(.03,.25,N);let G=pn.clone(),B=G.distanceTo(f)*2*Math.tan(Da.fov*Math.PI/360)/a,Y=Math.max(q(16.6,17.3,n.S),1-q(.02,.15,N));wA(Da,G,Math.max(q2/s,B*2.7),n.t,G.clone().sub(f).dot(Da.position)<0?Y:0,T),xl.position.copy(Da.position)}let y=ih.geometry.attributes,m=0,x=[],b=p(ab).clone(),S=[],E=q(12.9,13.5,n.S)*(1-q(15,15.8,n.S)),w=1-q(12.3,12.9,n.S);for(let M of ho){p(M.p);let T=pn.distanceTo(f),A=pn.clone();pn.project(Da);let C=(pn.x*.5+.5)*t,N=(.5-pn.y*.5)*a;M.x=C,M.y=N;let G=1;if(M.kind==="world"){let Y=M.w.star?1:M.w===d0?0:zh(M.w.name)*o0/s;G=M.w.star?1:M.w===d0?1-q(6.6,7.3,n.S):q(.025,.07,Y),bt.star&&M.w}else M.kind==="star"?G=q(12.4,13.4,n.S)*(1-.97*q(16.3,17.4,n.S))*L(.22+3.2*Math.min(1,s/Math.max(1,M.p.length())),0,1):M.kind==="far"?G=M.w.edge?q(9.95,10.3,n.S)*(1-q(11.5,12.3,n.S)):q(14.2,15.2,n.S):G=Math.max(q(16.6,17.2,n.S),1-q(.02,.15,n.C.distanceTo(M.p)/Jp));M===ss&&(G=Math.max(G,w)),M.kind==="exo"&&(G=q(.02,.06,M.a/s)*w),M.comet&&(G=bt.star?0:q(.02,.06,M.p.length()/s)*(1-q(40,200,M.p.length()/s)));let B=pn.z<1&&C>-20&&C<t+20&&N>-20&&N<a+20&&G>.05&&T>.01;if(M.shown=B&&G>(M.kind==="star"&&n.S<15.4?.62:.2),M.lab=0,!!B){if(g&&(M.kind==="world"?M.w.star?w>.5&&(M.lab=La.star("sun",A,T,695700,M.col,G*w)):M.lab=La.body(M.w.name,gD(M.w),A,T,b,G):M===ss&&w>.5?M.lab=La.star("host",A,T,695700*M.plan.size,M.col,G*w):M.kind==="exo"?M.lab=La.body("exo"+M.which,M.spec,A,T,p(M.star.p).clone(),G):M.comet?M.lab=La.body("comet",M.spec,A,T,b,G)*.5:M.kind==="star"&&M.shown&&E>.01&&S.length<160&&S.push([A,p(AA.copy(M.p).addScaledVector(u,-M.p.dot(u))).clone()])),M.big&&!M.lab){let Y=M.kind==="world"?M.w.R/s/T*v:0,ie=Math.max(M.big*(M===na?1.25:1),Y*2.2);y.position.setXYZ(m,A.x,A.y,A.z),y.aC.setXYZW(m,M.col[0],M.col[1],M.col[2],G*(M===n.pick?1.6:1.1)),y.aS.setX(m,Math.min(ie,260)*o*(M.kind==="star"?1.9:2)),m++}M.shown&&x.push([M,G])}}if(g){let M=q(7,8,n.S)*(1-q(11.9,12.7,n.S));if(La.grid("home",ab,ni,nm,W2,o0,bt.star?M*.4:M,[.95,1.4],1.3),ss){let N=ss.plan,G=Math.sqrt(N.L),B=new d;La.grid("host",ss.p,ni,nm,W2,o0,M,[.95*G,1.4*G],Math.max(N.au*.8,.02)),B2.forEach((Y,ie)=>{let ne=rb[ie],_=q(.02,.06,Y.a/s)*(1-q(60,400,Y.a/s));_<.01||(ne.mesh.visible=!0,ne.put(P=>{let te=P/160*6.2831853;return B.copy(ss.p).addScaledVector(Y.dir,Math.cos(te)*Y.a).addScaledVector(Y.tan,Math.sin(te)*Y.a)},h,s),ne.U.uK.value=.34*_,ne.U.uPh.value=0)})}La.grid("ly",ab,u,i,c,vl,E*.8,null,0,[.36,.46,.95]),La.stalks(S,E*.34);let T=40*o0/s;La.outer(o0,q(.1,.35,T)*(1-q(6,25,T))*.8,q(.04,.2,T*500)*(1-q(4,14,T*500))*.9),La.helio(ho.find(N=>N.w===Zn).p.clone().normalize(),18e9,q(9.9,10.3,n.S)*(1-q(11.5,12.3,n.S))*.5);let A=N=>(p(N.p),[pn.clone(),pn.distanceTo(f)]),C=1-q(16.4,17.2,n.S);if(na){let[N,G]=A(na);La.mark(0,N,G,Math.max(17,(na.lab||0)+9),.85*C)}if(n.pick&&n.pick.kind!=="hole"){let[N,G]=A(n.pick);La.mark(1,N,G,Math.max(20,(n.pick.lab||0)+12),C),na&&n.pick!==na&&n.pick.star!==na&&La.route(na.p,n.pick.p,Math.hypot(na.x-n.pick.x,na.y-n.pick.y),.5*C)}La.end()}ih.geometry.setDrawRange(0,m),y.position.needsUpdate=y.aC.needsUpdate=y.aS.needsUpdate=!0,eb||(eb=fo("mapLabels")),x.sort((M,T)=>(M[0]===n.pick?-99:M[0]===na?-9:M[0].rank)-(T[0]===n.pick?-99:T[0]===na?-9:T[0].rank));let k=[],O=0;for(let[M,T]of x){if(O>21)break;let A=M.name.length*7.4+14,C=M.x,N=M.y+(M.kind==="hole"?Math.max(24,Math.min(a*.24,q2/s*v*9)):M.lab?Math.min(M.lab,a*.3)+9:8+Math.min(20,M.big*.5));if(k.some(B=>Math.abs(B[0]-C)<(B[2]+A)/2&&Math.abs(B[1]-N)<19)||N>a-150&&!fo("mapCard").hidden)continue;k.push([C,N,A]);let G=em[O];G||(G=em[O]=document.createElement("span"),eb.append(G)),O++,G.textContent!==M.name&&(G.textContent=M.name),G.hidden=!1,G.classList.toggle("me",M===na),G.classList.toggle("sel",M===n.pick),G.style.opacity=Math.min(1,T*1.2).toFixed(2),G.style.transform=`translate(${C.toFixed(1)}px,${N.toFixed(1)}px) translate(-50%,0)`}for(let M=O;M<em.length;M++)em[M].hidden=!0;Q2(2*Math.tan(Da.fov*Math.PI/360)*tb*s);let V=fo("mapZoom");(document.activeElement!==V||!n.held)&&(V.value=String(Math.round((n.to+.72)/19.07*1e3)))}function Q2(e){let t="Across: "+(e<1?Math.round(e*1e3)+" m":e<20?e.toFixed(1)+" km":tm(e));fo("mapScale").textContent!==t&&(fo("mapScale").textContent=t)}var cb=e=>e.copy(Da.position).normalize();function fb(e){let t=new d(ha.x,ha.y,ha.z),a=new d(1,0,0).addScaledVector(t,-t.x).normalize(),o=new d().crossVectors(t,a);Oe.pitch=Math.asin(L(e.dot(t),-1,1)),Oe.yaw=Math.atan2(e.dot(o),e.dot(a))}var hb=()=>na;function pb(e){if(Oe.gal){let t=e.getDrawingBufferSize(new Ft.Vector2),a=N2.uniforms;a.uK.value=Oe.gal.k,a.uNear.value=1-Oe.gal.k,gA(e,Da,Oe.gal.at,Oe.gal.s,[oi,rm,$u],t.x,t.y)}e.setRenderTarget(null),e.setClearColor(0,1),e.clear(),e.render(ai,Da)}var mb={get things(){return ho}};async function MD(e,t,a){let o=new Qt.Scene,n=new Qt.Scene,r=new Qt.PerspectiveCamera().copy(a),s=new Set;r.layers.enableAll(),o.add(new Qt.DirectionalLight);for(let i of e)i.traverse(c=>{if(!(!c.material||!c.geometry||c.isInstancedMesh||c.isSprite))for(let f of[].concat(c.material))s.has(f)||(s.add(f),(c.layers.isEnabled(rt.LAYER)&&!c.layers.isEnabled(0)?n:o).add(c.isPoints?new Qt.Points(c.geometry,f):new Qt.Mesh(c.geometry,f)))});let l=qe.getRenderTarget();qe.setRenderTarget(t);let u=Promise.all([qe.compileAsync(o,r),qe.compileAsync(n,r)]);qe.setRenderTarget(l);try{await u}catch{}}var vb=0;for(let e of["pointerdown","pointerup","keydown","wheel"])addEventListener(e,()=>{vb=performance.now()},{capture:!0,passive:!0});addEventListener("pointermove",e=>{(e.buttons||e.pointerType==="touch")&&(vb=performance.now())},{capture:!0,passive:!0});var SD=()=>performance.now()-vb>2e3&&!Oe.on&&(F.mode==="flight"?H.landed&&!H.auto:(()=>{let e=Vt();return!e.awake||e.state.phase==="alive"&&!e.end.busy&&F.shake<.02})()),LA=e=>!j.on&&!document.hidden&&(j.wait?j.wait===e:F.primeAlways||SD()||!!e&&(e===H.at||e===H.goal())),ch=async e=>{for(;!LA(e);)await new Promise(t=>setTimeout(t,200))};async function X2(e,t,a=!1){if(e.warmed){await e.warmed,await ch(e),e.Lava.warm(qe),await new Promise(n=>setTimeout(n,30)),await ch(e),e.Sea.warm(qe),e.kitted=!0;return}let o;e.warmed=new Promise(n=>o=n);try{await TD(e,t,a)}finally{o(),a||(e.kitted=!0)}}async function TD(e,t,a){let o=async()=>{await new Promise(s=>setTimeout(s,30)),t||await ch(e)},n=new Qt.WebGLRenderTarget(8,8,{type:Qt.HalfFloatType});n.depthTexture=new Qt.DepthTexture(8,8),n.depthTexture.type=Qt.UnsignedIntType;let r=new Qt.PerspectiveCamera(50,1,.01,ft.far);r.position.z=5,r.updateMatrixWorld(),t||await ch(e);{let s=new Qt.Scene,l=e.end.warmKit();s.add(l,new Qt.DirectionalLight),await o();let u=qe.getRenderTarget();qe.setRenderTarget(n);let i=qe.compileAsync(s,r);qe.setRenderTarget(u);try{await i}catch{}for(let c of l.children)c.visible=!1;for(let c of[...l.children]){c.visible=!0;let f=qe.getRenderTarget();qe.setRenderTarget(n),qe.render(s,r),qe.setRenderTarget(f),c.visible=!1,await o()}await MD(t?[e.end.group,fn]:[e.end.group],n,r),await o(),l.children[0].visible=!0,NM(qe,s),e.end.warmDone(),await o(),a||(e.Lava.warm(qe),await o(),e.Sea.warm(qe),await o())}if(e.rings||e.name==="mars"||e.name==="venus"){let s=new Qt.Scene;s.add(new Qt.DirectionalLight),(e.rings?gy():ys).traverse(c=>{if(c.isMesh){let f=new Qt.Mesh(c.geometry,c.material);f.frustumCulled=!1,s.add(f)}});let u=qe.getRenderTarget();qe.setRenderTarget(n);let i=qe.compileAsync(s,r);qe.setRenderTarget(u);try{await i}catch{}}if(t){let s=new Qt.Scene;s.add(new Qt.DirectionalLight);for(let v of[xs,Ys]){let g=new Qt.Mesh(v.geometry,v.material);g.frustumCulled=!1,s.add(g)}let l=qe.getRenderTarget();qe.setRenderTarget(n),qe.render(s,r),qe.setRenderTarget(l),await o();let u=new Qt.Scene,i=new Qt.PerspectiveCamera().copy(r);i.layers.enableAll();let c=new Qt.Scene;c.add(new Qt.DirectionalLight);let f=[...fw(),...Q5()].map(v=>{let g=new Qt.Mesh(v.geometry,v.material);return g.frustumCulled=!1,(v.layers.isEnabled(rt.LAYER)?u:c).add(g),g});qe.setRenderTarget(n);let h=Promise.all([qe.compileAsync(u,i),qe.compileAsync(c,i)]);qe.setRenderTarget(l);try{await h}catch{}for(let v of f)v.visible=!1;for(let v of f){v.visible=!0;let g=qe.getRenderTarget();qe.setRenderTarget(n),qe.render(v.parent,i),qe.setRenderTarget(g),v.visible=!1,await o()}let p=qe.getRenderTarget();za.warm(n),i1(qe,!0),qe.setRenderTarget(p),await o()}t&&await H.warm(qe,r,n),n.dispose()}async function Y2(e,t=!1){let a=new Qt.WebGLRenderTarget(8,8,{type:Qt.HalfFloatType});a.depthTexture=new Qt.DepthTexture(8,8),a.depthTexture.type=Qt.UnsignedIntType;let o=new Qt.PerspectiveCamera(50,1,.01,ft.far);o.position.z=5,o.updateMatrixWorld();let n=new Qt.Scene,r=new Qt.PlaneGeometry(1,1),s=[...e.ground.slim||[],e.ground.material,e.ground.quick].map(c=>{let f=new Qt.Mesh(r,c);return f.frustumCulled=!1,n.add(f),f});n.add(new Qt.DirectionalLight);let l=()=>{let c=qe.getRenderTarget();return qe.setRenderTarget(a),()=>qe.setRenderTarget(c)};t&&await ch(e);let u=l(),i=qe.compileAsync(n,o);u();try{await i}catch{}for(let c of s){t&&await ch(e);for(let f of s)f.visible=f===c;u=l(),qe.render(n,o),u(),await new Promise(f=>setTimeout(f,40))}a.dispose(),r.dispose(),t||(e.fit=!0)}var db=Promise.resolve(),_A=e=>(Y2(e).catch(()=>{e.fit=!0}),Promise.resolve(window.__ef&&window.__ef.warm).then(()=>X2(e,!1)).catch(t=>{e.kitted=!0,console.warn("warm-up",t)}),Promise.resolve()),xb=()=>new Promise(e=>{let t=()=>LA(null)&&!Oe.on?e():setTimeout(t,F.primeAlways?4e3:500);setTimeout(t,F.primeAlways?2500:300)});async function Z2(){for(let e of[e1,w5,E5,I0,b5])await xb(),!(e.coming||!e.prime())&&(db=db.then(()=>Y2(e,!0)).then(()=>X2(e,!1,!0)).catch(t=>console.warn("early warm-up",t)),await db)}var PA=(e,t,a)=>Math.min(a,Math.max(t,e)),gb=(e,t,a)=>e+(t-e)*a;function yb(e){let t=e.sampleRate,a=()=>e.currentTime,o=(Ee=0)=>{let He=e.createGain();return He.gain.value=Ee,He},n=(Ee,He,Ge=.7)=>{let Ye=e.createBiquadFilter();return Ye.type=Ee,Ye.frequency.value=He,Ye.Q.value=Ge,Ye},r=o(.9),s=e.createDynamicsCompressor();s.threshold.value=-16,s.ratio.value=6,s.attack.value=.004,s.release.value=.22;let l=e.createWaveShaper(),u=new Float32Array(1025);for(let Ee=0;Ee<1025;Ee++)u[Ee]=Math.tanh((Ee/512-1)*1.7)*.86;l.curve=u,r.connect(s),s.connect(l),l.connect(e.destination);let i=n("lowpass",18e3,.3),c=o(1);i.connect(c),c.connect(r);let f=(Ee,He)=>{let Ge=e.createBuffer(1,t*Ee,t),Ye=Ge.getChannelData(0),W=0,Z=Ye.length;for(let Le=0;Le<Z;Le++){let _e=Math.random()*2-1;He?(W=(W+.022*_e)/1.022,Ye[Le]=W*3.4):Ye[Le]=_e*.6}let me=t*.25|0;for(let Le=0;Le<me;Le++){let _e=Le/me;Ye[Le]=Ye[Le]*_e+Ye[Z-me+Le]*(1-_e)}return{b:Ge,end:(Z-me)/t}},h=f(3),p=f(5,!0),v=(()=>{let Ee=e.createBuffer(1,t*4,t),He=Ee.getChannelData(0);for(let Ge=0;Ge<150;Ge++){let Ye=Math.random()*(He.length-900)|0,W=Math.pow(Math.random(),3),Z=60+Math.random()*700;for(let me=0;me<Z;me++)He[Ye+me]+=(Math.random()*2-1)*W*Math.exp(-me/Z*5)}return{b:Ee,end:4}})(),g=(Ee,He=1)=>{let Ge=e.createBufferSource();return Ge.buffer=Ee.b,Ge.loop=!0,Ge.loopEnd=Ee.end,Ge.playbackRate.value=He,Ge.start(),Ge},y=(Ee,He,Ge=0)=>{let Ye=e.createOscillator();return Ye.type=Ee,Ye.frequency.value=He,Ye.detune.value=Ge,Ye.start(),Ye},m=(Ee,He,Ge=.08)=>Ee.setTargetAtTime(He,a(),Ge),x=(...Ee)=>{for(let He=1;He<Ee.length;He++)Ee[He-1].connect(Ee[He]);return Ee[Ee.length-1]},b=n("lowpass",300,.6),S=o(),E=n("lowpass",210,1.2),w=o(),k=y("sawtooth",46),O=y("sawtooth",46,9),V=y("triangle",92,-6);x(g(p),b,S,i),k.connect(E),O.connect(E),V.connect(E),x(E,w,r);let M=n("bandpass",900,.8),T=o();x(g(h,.9),M,T,i);let A=n("bandpass",600,.6),C=o();x(g(h,.7),A,C,i);let N=n("lowpass",420,.5),G=o(),B=o(),Y=n("highpass",700);x(g(p,1.4),N,G,r),x(g(v,.8),Y,B,r);let ie=y("sawtooth",88),ne=y("square",131),_=n("lowpass",900,3),P=o(),te=y("sine",11),X=o(160);ie.connect(_),ne.connect(_),te.connect(X),X.connect(_.frequency),x(_,P,r);let J=n("lowpass",95,.8),ae=o(),re=o(),oe=n("lowpass",1400);x(g(p,.7),J,ae,r),x(g(v,.33),oe,re,r);let pe=[y("sawtooth",60),y("sawtooth",60,11),y("triangle",120,-7)],ye=n("lowpass",200,5),ke=o(),$e=n("bandpass",300,1.4),Ce=o(),kt=y("sine",.7),Ne=o(180);pe.forEach(Ee=>Ee.connect(ye)),kt.connect(Ne),Ne.connect(ye.frequency),x(ye,ke,r),x(g(h),$e,Ce,r);let Dt=0,Ot=null;return{master:r,get on(){return e.state==="running"},update(Ee){Dt=1-Ee.air,m(i.frequency,gb(18e3,260,Math.pow(Dt,.6)),.3),m(c.gain,gb(1,.55,Dt),.3);let He=PA((Ee.burn-.3)/1.4,0,1.9),Ge=uc?1:PA(Ee.burn/.25,0,1),Ye=Ee.fly;m(b.frequency,130+520*He),m(S.gain,Ye*Ge*(.05+.6*He)*(Ee.landed?.35:1)),m(E.frequency,120+260*He),m(w.gain,Ye*(.009+.013*Ge+.055*He));for(let[Le,_e]of[[k,40],[O,40],[V,80]])m(Le.frequency,_e*(1+.55*He),.15);m(M.frequency,500+1500*He),m(T.gain,Ye*.085*He*He),m(A.frequency,260+1300*Ee.wind),m(C.gain,Ye*.24*Ee.wind),m(N.frequency,180+620*Ee.heat),m(G.gain,Ye*.95*Ee.heat),m(B.gain,Ye*.42*Ee.heat*Ee.heat);let W=Ee.beam;W&&(m(ie.frequency,88*W,.05),m(ne.frequency,131.5*W,.05),m(_.frequency,700*W+300,.05)),m(P.gain,W?.1:0,W?.03:.12),m(J.frequency,60+120*Ee.crack+30*Ee.fire),m(ae.gain,.45*Ee.fire+.75*Ee.crack,.3),m(re.gain,.25*Ee.fire+.6*Ee.crack,.3);let Z=Ee.jump,me=Ee.push;if(Z){let Le=Z==="charge"?55*Math.pow(9,me):Z==="tunnel"?110:110*Math.pow(.4,1-me);pe.forEach((_e,Re)=>m(_e.frequency,Le*(Re===2?2:Re?1.004:1),Z==="charge"?.06:.25)),m(ye.frequency,Z==="charge"?200+2600*me*me:Z==="tunnel"?520:200+400*me,.15),m(ke.gain,Z==="charge"?.02+.13*me:Z==="tunnel"?.13:.12*me,.1),m($e.frequency,Z==="charge"?300+2400*me:Z==="tunnel"?900:300+900*me,.2),m(Ce.gain,Z==="charge"?.25*me*me:Z==="tunnel"?.34:.3*me,.12)}else m(ke.gain,0,.2),m(Ce.gain,0,.25);Z!==Ot&&(Z==="tunnel"&&this.boom(.75,1.6,.4),Z==="out"&&this.boom(.95,2.6,.5),Ot=Z)},boom(Ee,He=2,Ge=.3,Ye=0){let W=a()+Ye,Z=e.createBufferSource();Z.buffer=p.b,Z.loop=!0,Z.loopEnd=p.end;let me=n("lowpass",2400*(1-Ge)+160,.5),Le=o(0);me.frequency.setValueAtTime(2800*(1-Ge)+420,W),me.frequency.exponentialRampToValueAtTime(105,W+He),Le.gain.setValueAtTime(1e-4,W),Le.gain.exponentialRampToValueAtTime(1.7*Ee,W+.012+.1*Ge),Le.gain.exponentialRampToValueAtTime(8e-4,W+He),x(Z,me,Le,r),Z.start(W,Math.random()*3),Z.stop(W+He+.05);let _e=e.createOscillator(),Re=o(0);if(_e.frequency.setValueAtTime(gb(95,58,Ge),W),_e.frequency.exponentialRampToValueAtTime(24,W+He*.7),Re.gain.setValueAtTime(1e-4,W),Re.gain.exponentialRampToValueAtTime(.8*Ee,W+.02),Re.gain.exponentialRampToValueAtTime(8e-4,W+He*.75),x(_e,Re,r),_e.start(W),_e.stop(W+He),Ge<.6){let Ue=e.createBufferSource(),Me=n("highpass",500),Fe=o(0);Ue.buffer=v.b,Fe.gain.setValueAtTime(.5*Ee*(1-Ge),W),Fe.gain.exponentialRampToValueAtTime(8e-4,W+He*.8),x(Ue,Me,Fe,r),Ue.start(W,Math.random()*2),Ue.stop(W+He)}},sonic(){this.boom(.8,.9,.12),this.boom(.65,1.4,.25,.13)},tick(Ee=.3,He=0){let Ge=a(),Ye=e.createBufferSource(),W=n(He?"bandpass":"highpass",He?1500+3800*He:2600,He?9:.7),Z=o(0),me=He?.16:.018;Ye.buffer=h.b,Ye.loop=!0,Z.gain.setValueAtTime(Ee*(He?1.1:.45),Ge),Z.gain.exponentialRampToValueAtTime(8e-4,Ge+me),x(Ye,W,Z,r),Ye.start(Ge,Math.random()),Ye.stop(Ge+me+.02)},whoosh(Ee=.3,He=1.2){let Ge=a(),Ye=e.createBufferSource(),W=n("bandpass",1600,1.1),Z=o(0);Ye.buffer=h.b,Ye.loop=!0,W.frequency.setValueAtTime(1900,Ge),W.frequency.exponentialRampToValueAtTime(240,Ge+He),Z.gain.setValueAtTime(1e-4,Ge),Z.gain.exponentialRampToValueAtTime(Ee,Ge+He*.25),Z.gain.exponentialRampToValueAtTime(8e-4,Ge+He),x(Ye,W,Z,r),Ye.start(Ge,Math.random()),Ye.stop(Ge+He+.05)}}}var wl=null,yr=null,ri=!1;ri=h4;var wb=()=>{if(!(ri||document.hidden)){if(!yr){let e=window.AudioContext||window.webkitAudioContext;if(!e)return;try{yr=new e,wl=yb(yr)}catch{yr=wl=null;return}}yr.state!=="running"&&yr.resume().catch(()=>{})}};for(let e of["pointerdown","pointerup","touchend","keydown"])addEventListener(e,wb,{passive:!0});addEventListener("visibilitychange",()=>{yr&&(document.hidden?yr.suspend():wb())});var lm=e=>(...t)=>{wl&&!ri&&yr.state==="running"&&e(...t)},yt={get muted(){return ri},toggle(){return ri=!ri,Tl("mute",ri?"1":"0"),ri?yr&&yr.suspend():wb(),ri},update:lm(e=>wl.update(e)),boom:lm((...e)=>wl.boom(...e)),sonic:lm(()=>wl.sonic()),whoosh:lm((...e)=>wl.whoosh(...e)),tick:lm((...e)=>wl.tick(...e))};var t3={};j0(t3,{enter:()=>Sb,leave:()=>Tb,paint:()=>Mb,plan:()=>hh,prepare:()=>um});import*as _a from"three";var RD=e=>{let t=2166136261;for(let a of e)t=Math.imul(t^a.charCodeAt(0),16777619);return t>>>0},kD=e=>()=>(e=Math.imul(e,1664525)+1013904223>>>0,e/4294967296),IA=`
precision highp float;
varying vec2 vUv;
uniform vec3 uSeed;
uniform float uMode;
vec3 h3(vec3 p){
  p=fract(p*vec3(0.1031,0.1030,0.0973));
  p+=dot(p,p.yxz+33.33);
  return fract((p.xxy+p.yxx)*p.zyx)*2.0-1.0;
}
float gn(vec3 x){
  vec3 i=floor(x), f=fract(x), u=f*f*f*(f*(f*6.0-15.0)+10.0);
  return mix(mix(mix(dot(h3(i),f),dot(h3(i+vec3(1,0,0)),f-vec3(1,0,0)),u.x),mix(dot(h3(i+vec3(0,1,0)),f-vec3(0,1,0)),dot(h3(i+vec3(1,1,0)),f-vec3(1,1,0)),u.x),u.y),mix(mix(dot(h3(i+vec3(0,0,1)),f-vec3(0,0,1)),dot(h3(i+vec3(1,0,1)),f-vec3(1,0,1)),u.x),mix(dot(h3(i+vec3(0,1,1)),f-vec3(0,1,1)),dot(h3(i+vec3(1,1,1)),f-vec3(1,1,1)),u.x),u.y),u.z);
}
float fbm(vec3 p, int n){
  float s=0.0, a=0.5;
  for(int i=0;i<9;i++){
    if(i>=n) break;
    s+=a*gn(p);
    p=p*2.03+vec3(1.7,9.2,3.1);
    a*=0.5;
  }
  return s;
}
float rid(vec3 p, int n){
  float s=0.0, a=0.5, w=1.0;
  for(int i=0;i<8;i++){
    if(i>=n) break;
    float r=1.0-abs(gn(p))*1.7;
    r*=r*w;
    w=clamp(r*1.6,0.0,1.0);
    s+=a*r;
    p=p*2.07+vec3(5.1,1.3,7.7);
    a*=0.5;
  }
  return s;
}
vec3 dirOf(){ float lo=(vUv.x-0.5)*6.2831853, la=(vUv.y-0.5)*3.14159265; return vec3(cos(la)*cos(lo),cos(la)*sin(lo),sin(la)); }
`,AD=IA+`uniform vec4 uK; uniform vec3 uA, uB, uC, uD; // uK: continents, mountains, craters, rivers. colours: low, middle, high, dust
float pit(vec3 d, float f, float dens){
  vec3 p=d*f, i=floor(p);
  float s=0.0;
  for(int z=-1;z<=1;z++) for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){
    vec3 c=i+vec3(float(x),float(y),float(z)), o=h3(c+uSeed.zxy)*0.5+0.5;
    if(o.x>dens) continue;
    float r=0.18+0.32*o.y*o.y, q=length(p-c-0.5-(o-0.5)*0.6)/r;
    if(q<2.0) s+=(q<1.0 ? -1.0+1.25*q*q*q : 0.25*exp(-(q-1.0)*4.0))*r*2.2;
  }
  return s;
}
float height(vec3 d){
  vec3 p=d*1.35+uSeed;
  vec3 w=vec3(fbm(p+3.1,4),fbm(p+7.7,4),fbm(p+11.3,4));
  float c=fbm(p+w*1.1,7)*uK.x;
  float m=rid(d*2.6+uSeed.yzx+w*0.5,7), belt=smoothstep(-0.05,0.30,fbm(d*1.8+uSeed.zyx,4));
  float h=0.46+c*0.62+uK.y*belt*(m-0.35)*0.42;
  float cr=pit(d,3.0,0.5)*0.30+pit(d,7.0,0.45)*0.13+pit(d,17.0,0.45)*0.05;
  h+=uK.z*cr*0.55;
  h-=uK.w*0.10*pow(rid(d*4.2+uSeed.zyx+w*0.8,5),3.0);
  return clamp(h+0.02*fbm(d*24.0+uSeed,4),0.0,1.0);
}
void main(){
  vec3 d=dirOf();
  float h=height(d);
  if(uMode<0.5){
    float v=floor(h*65535.0);
    gl_FragColor=vec4(floor(v/256.0)/255.0,mod(v,256.0)/255.0,0.0,1.0);
    return;
  }
  float a=fbm(d*3.1+uSeed*1.7,6), b=fbm(d*17.0+uSeed,6), e=fbm(d*70.0+uSeed.yxz,4), str=0.5+0.5*sin(h*46.0+a*7.0);
  vec3 c=mix(uA,uB,smoothstep(0.34,0.52,h+a*0.18));
  c=mix(c,uC,smoothstep(0.56,0.80,h+b*0.10));
  c=mix(c,uD,smoothstep(0.02,0.30,a+0.25*b)*0.62);
  c*=0.86+0.16*str*smoothstep(0.4,0.7,h);
  c*=1.0+b*0.9+e*0.7;
  c*=1.0+uK.z*0.25*pit(d,17.0,0.45);
  gl_FragColor=vec4(pow(clamp(c,0.0,1.0),vec3(1.0/2.2)),1.0);
  }`,zD=IA+`
uniform vec4 uK;
uniform vec3 uA, uB, uC, uD;
void main(){
  vec3 d=dirOf();
  float z=d.z;
  vec3 q=vec3(d.xy*1.2,z*3.0)+uSeed;
  float w=fbm(q*1.6,6);
  float jet=gn(vec3(z*uK.x,1.3,uSeed.x))*0.5;
  float a=atan(d.y,d.x);
  vec3 r=vec3(cos(a+jet*3.0)*cos(asin(z)),sin(a+jet*3.0)*cos(asin(z)),z);
  vec3 tw=vec3(fbm(r*vec3(4.0,4.0,9.0)+uSeed,6),fbm(r*vec3(4.0,4.0,9.0)+uSeed.yzx,6),0.0);
  float zz=z+tw.x*uK.y*0.11+w*0.02;
  float b1=gn(vec3(zz*uK.x,uSeed.y,2.0))*1.4, b2=gn(vec3(zz*uK.x*2.7,uSeed.z,5.0)), fine=fbm(r*vec3(9.0,9.0,46.0)+tw*2.6+uSeed,6);
  float k=b1+b2*0.45+fine*0.55*uK.z;
  vec3 c=mix(uA,uB,smoothstep(-0.45,0.10,k));
  c=mix(c,uC,smoothstep(0.08,0.62,k));
  c=mix(c,uD,smoothstep(0.10,0.42,tw.y+0.4*fine)*0.55*(1.0-abs(z)));
  vec3 s=normalize(vec3(cos(uSeed.x),sin(uSeed.x),-0.38+0.2*sin(uSeed.y)));
  vec3 dv=d-s;
  dv.z*=1.9;
  float sd=length(dv)/(0.10+0.12*uK.w);
  if(uK.w>0.0 && sd<1.7){
    float ring=sin(sd*13.0+tw.x*7.0+atan(dv.z,dv.x*s.y-dv.y*s.x)*1.0)*0.5+0.5;
    c=mix(c,mix(uD*1.1,uC,ring*0.55),1.0-smoothstep(0.75,1.25,sd+tw.x*0.4));
  }
  c*=1.0+fine*0.35; c*=mix(1.0,0.72,smoothstep(0.75,1.0,abs(z))); gl_FragColor=vec4(pow(clamp(c,0.0,1.0),vec3(1.0/2.2)),1.0); }`,OA=()=>({uSeed:{value:new d},uMode:{value:0},uK:{value:Je()},uA:{value:new d},uB:{value:new d},uC:{value:new d},uD:{value:new d}}),VA=new _a.Camera,bb=new _a.Scene,Eb=new _a.Mesh(new _a.PlaneGeometry(2,2));Eb.frustumCulled=!1;bb.add(Eb);var J2=null;function Mb(e,t){let a=t.recipe,o=t.gas;if(!J2){let p="varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }";J2={rock:new _a.ShaderMaterial({uniforms:OA(),vertexShader:p,fragmentShader:AD,depthTest:!1}),gas:new _a.ShaderMaterial({uniforms:OA(),vertexShader:p,fragmentShader:zD,depthTest:!1})}}let n=o?J2.gas:J2.rock,r=n.uniforms;r.uSeed.value.set(...a.seed),r.uK.value.set(...a.k);for(let[p,v]of["uA","uB","uC","uD"].entries())r[v].value.set(...a.col[p]);Eb.material=n;let s=e.getRenderTarget(),l=t.painted,u=o?1024:2048,i=new _a.WebGLRenderTarget(u,u/2,{depthBuffer:!1,generateMipmaps:!0,minFilter:_a.LinearMipmapLinearFilter});i.texture.wrapS=_a.RepeatWrapping,i.texture.anisotropy=8,r.uMode.value=1,e.setRenderTarget(i),e.render(bb,VA);let c=new Uint16Array(2),f=1,h=1;if(!o){f=1024,h=512;let p=new _a.WebGLRenderTarget(f,h,{depthBuffer:!1}),v=new Uint8Array(f*h*4);r.uMode.value=0,e.setRenderTarget(p),e.render(bb,VA),e.readRenderTargetPixels(p,0,0,f,h,v),c=new Uint16Array(f*h);for(let g=0;g<h;g++)for(let y=0;y<f;y++){let m=((h-1-g)*f+y)*4;c[g*f+y]=v[m]*256+v[m+1]}p.dispose()}return e.setRenderTarget(s),t.painted=i,l&&l.dispose(),{day:i.texture,elev:c,w:f,h}}var NA={living:{terra:[1,.9,.55,.32,1],k:[1.1,1,0,.6],col:[[.3,.22,.13],[.36,.28,.17],[.34,.31,.28],[.44,.33,.18]],say:"Seas, clouds and something green"},ocean:{terra:[1,1.15,.86,.22,.45],k:[1,.9,0,.3],col:[[.16,.13,.11],[.26,.22,.17],[.32,.29,.25],[.34,.27,.18]],say:"Almost all ocean"},ice:{terra:[.7,.45,.4,1,0],k:[.9,1.1,.25,.2],col:[[.28,.32,.38],[.44,.48,.54],[.6,.65,.7],[.36,.38,.4]],say:"Frozen over"},desert:{terra:[.55,.12,0,.05,0],k:[1,1,.25,1],col:[[.33,.14,.06],[.5,.27,.12],[.58,.4,.24],[.62,.42,.2]],say:"Dry, dusty and wide open"},violet:{terra:[.6,.3,.16,.1,0],k:[1.1,1,.15,.8],col:[[.13,.1,.17],[.27,.2,.3],[.4,.33,.38],[.42,.26,.24]],say:"Purple rock and shallow lakes"},scorched:{terra:[.1,0,0,0,0],k:[.9,1.3,.5,.4],col:[[.045,.035,.035],[.12,.07,.05],[.3,.13,.05],[.42,.22,.06]],say:"Scorched black, close to its star"},barren:{terra:[0,0,0,0,0],k:[.7,.7,1,0],col:[[.13,.125,.12],[.24,.225,.21],[.36,.34,.32],[.2,.17,.14]],say:"Bare, cratered rock"}},qA=[[[.42,.24,.13],[.72,.55,.38],[.86,.78,.66],[.6,.24,.1]],[[.08,.18,.42],[.18,.4,.66],[.55,.74,.84],[.85,.88,.9]],[[.1,.26,.24],[.26,.52,.44],[.66,.8,.62],[.2,.34,.5]],[[.22,.1,.26],[.48,.28,.46],[.78,.62,.7],[.86,.5,.32]],[[.05,.05,.09],[.14,.13,.24],[.34,.24,.32],[.6,.22,.12]]],HD={"Proxima Centauri":["b","violet"],"Alpha Centauri":[null,"living"],"Barnard's Star":["b","scorched"],"Lalande 21185":["b","desert"],"Epsilon Eridani":[null,"ice","b"],"Ross 128":["b","ocean"],"Tau Ceti":["e","desert"],"Luyten's Star":["b","living"],"Teegarden's Star":["b","ocean"],"Gliese 581":["c","violet","b"],"TRAPPIST-1":["e","living"],"51 Pegasi":[null,"barren","b"],"55 Cancri":["e","scorched","d"],"HD 209458":[null,"desert","b"],"Kepler-186":["f","ice"],"Kepler-452":["b","living"],Pollux:[null,"scorched","b"],"Wolf 359":[null,"barren"],Fomalhaut:[null,"ice"],Vega:[null,"desert"],Sirius:[null,"barren"]};function hh(e){let t=kD(RD(e.name));t(),t();let a=HD[e.name]||[],o=e.T,n=o<4500?1.3*((4500-o)/1e3)**2:o>1e4?6*Math.log10(o/1e4):0,r=e.lum*Math.pow(10,.4*n),s=L(Math.sqrt(r)*(5772/o)**2,.12,900),l=Object.keys(NA),u=a[1]||l[Math.floor(t()*l.length)],i=u==="scorched"?.35:u==="ice"?1.7:1,c=L(Math.sqrt(r)*i,.012,60),f=qA[Math.floor(t()*qA.length)],h=.8+.4*t(),p=()=>[t()*60+3,t()*60+3,t()*60+3],v=NA[u],g=y=>y.map(m=>m*(.85+.3*t()));return{star:e,size:s,T:o,L:r,au:c,kind:u,say:v.say,rock:{real:!!a[0],title:e.name+" "+(a[0]||"b"),seed:p(),k:v.k,col:v.col.map(g),terra:v.terra},gas:{real:!!a[2],title:e.name+" "+(a[2]||"c"),seed:p(),k:[7+t()*9,.5+t(),.6+.7*t(),t()<.6?t():0],col:f.map(y=>y.map(m=>m*h))},d1:[t()*6.28,(t()-.5)*.3],d2:[t()*6.28,(t()-.5)*.3],far:c*(2.6+3*t()),tilt:[t()*.8,t()*6.28,t()*.5,t()*6.28]}}function um(e){Ba.next=e.rock,Go.next=e.gas;for(let t of[Ba,Go])!t.awake&&!t.coming&&(t.recipe=t.next)}Ba.paint=e=>Mb(e,Ba);Go.paint=e=>Mb(e,Go);var fh=null,CD=new _a.Quaternion,e3=new d;function Sb(e,t){Se.leave(!bt.star),bt.star||(fh={phase:Se.state.phase,integ:Se.state.integ,G:Se.G,light:F0.col.clone(),title:Se.title}),bt.star=e.star,bt.plan=e,Nt.copy(bt.at),Se.title=e.star.name,Se.the=e.star.name,Se.state.phase="alive",Se.state.integ=1,Se.G=Se.G0=e.size;let a=ah(e.T,new d),o=ah(5772,new d);a.divide(o),a.divideScalar(Math.max(a.x,a.y,a.z)),F0.col.copy(a).lerp(e3.set(1,1,1),.35),bd(a,e.T);let n=(r,s,l)=>{r.C.copy(bt.at).add(e3.set(Math.cos(l[1])*Math.cos(l[0]),Math.cos(l[1])*Math.sin(l[0]),Math.sin(l[1])).multiplyScalar(s*o0)),r.au=s/Math.max(1e-6,Math.sqrt(e.L))};n(Ba,Math.max(e.au,e.size*ra*6/o0),e.d1),n(Go,Math.max(e.far,e.size*ra*14/o0),e.d2);for(let[r,s]of[[Ba,0],[Go,2]])r.Q.setFromAxisAngle(e3.set(0,0,1),e.tilt[s+1]).multiply(CD.setFromAxisAngle(e3.set(1,0,0),e.tilt[s])),r.Qi.copy(r.Q).invert(),r.pole.set(0,0,1).applyQuaternion(r.Q),r.title=r.the=r.next.title,r.look=[r.gas?.5:.35,...e[r.gas?"gas":"rock"].col[2].map((l,u,i)=>l/Math.max(...i))];{let r=e.rock.terra,s={air:r[0],cloud:r[1],sea:r[2],ice:r[3],life:r[4]};Ba.born=s,Object.assign(Ba.terra,s),Object.assign(Ba.want,s),Ba.fresh=null}for(let r of[Ba,Go])r.seen=!1,r.awake&&r.recipe!==r.next?(r.recipe=r.next,r.ground.remake(t),r.end.rebuild()):r.recipe=r.next,r.tint=e[r.gas?"gas":"rock"].col[1],r.track()}function Tb(){bt.star&&(bt.star=bt.plan=null,Se.title=fh.title,Se.the="the sun",Se.state.phase=fh.phase,Se.state.integ=fh.integ,Se.G=fh.G,Se.G0=1,F0.col.copy(fh.light),bd(null),Se.back())}var Qu={};j0(Qu,{draw:()=>Hb,far:()=>bl,fmtKm:()=>si,init:()=>Cb,line:()=>zb,more:()=>n3,panel:()=>mh,place:()=>Ab,swell:()=>hm,target:()=>pm});var o3=e=>document.getElementById(e),ph=new d,FD=new d,DD=new d,si=e=>e<1e3?Math.round(e)+" km":e<1e6?Math.round(e).toLocaleString("en-US")+" km":e<1e9?(e/1e6).toFixed(e<1e8?2:1)+" million km":(e/1e9).toFixed(2)+" billion km",WA=e=>!isFinite(e)||e>86400*3?"":e<90?Math.max(1,Math.round(e))+" s":e<5400?Math.round(e/60)+" min":(e/3600).toFixed(1)+" h",bl=(e,t=H.pos)=>Math.max(0,t.distanceTo(e.C)-e.R),LD=e=>e===Ae||e===d0;function hm(e,t=Q.distanceTo(e.C)){if(e.star)return T5(t);if(!F.big)return 1;let a=q(2e6,3e7,Q.distanceTo(Ae.C)),o=e===d0?e.sky*(1-a)+.0012*a:LD(e)?e.sky*(1-a)+.0085*a:e.sky;return Math.max(1,o*t/e.R)}function Ab(e){let t=hm(e),a=1-t,o=e.ground.extra,n=e===d0&&F.mode==="flight"?sT(Q0.size,e.R*t/e.C.distanceTo(Q)):null;n&&n.k>.002?(t*=n.grow,a=1-t):n&&(n.k=0),o&&o.userData.place();for(let r of o?[e.ground.group,e.end.group,o]:[e.ground.group,e.end.group])r.scale.setScalar(e.s*t),t>1?r.position.subVectors(e.C,Q).multiplyScalar(a):r.position.set(0,0,0),e.first||r.quaternion.copy(e.Q),n&&n.k&&r.position.add(n.dir)}var GA=new Map,Rb=0,a3=0,kb=0,cm=0,UA=null,fm=null;function pm(){return j.to||j.wait||H.goal()||null}var n3={line:()=>""};function zb(){let e=pm();if(!e)return n3.line();if(e.far||H.at.far||!G0(e))return j.name||e.title;let t=bl(e),a=F.t;if(e!==UA||a-cm>4)UA=e,kb=t,cm=a,a3=0;else if(a-cm>.6){let o=(kb-t)/(a-cm);a3=o>1?t/o:0,kb=t,cm=a}if(j.phase==="tunnel"){fm||(fm={d:Math.max(t,1e3)}),j.moved||(fm.d=t);let o=Math.min(1,j.t/5.6);return e.title+" "+si(fm.d*Math.pow(1-o,2.2)+(j.moved?t:0))}return fm=null,e.title+" "+si(t)+(a3&&!j.on&&H.auto===e.name?", "+WA(a3):"")}function Hb(e,t){let a=F.mode==="flight"&&!j.on,o=o3("tags");Rb+=t;let n=Rb>.25;n&&(Rb=0);let r=pm(),s=H.at;for(let l of Ht){let u=GA.get(l);u||(u=document.createElement("div"),u.className="tag",u.append(document.createElement("b"),document.createElement("span")),u.firstChild.textContent=u.dataset.w=l.title,o.append(u),GA.set(l,u));let i=Q.distanceTo(l.C),c=l.R*hm(l,i)/i,f=a&&!s.far&&G0(l)&&l!==s&&l.state.phase!=="gone"&&c<.2&&!(l===d0&&s!==Ae&&l!==r);if(f){ph.subVectors(l.C,Q);let h=FD.copy(ph).normalize();if(s.state.phase!=="gone"){let p=s.eye,v=p.dot(s.inw(h,DD)),g=p.lengthSq()-6371*6371;f=!(v<0&&v*v-g>0)&&g>-1e7}if(f||l===r){ph.multiplyScalar(1/i).applyQuaternion(KA.copy(e.quaternion).invert());let p=1/Math.tan(e.fov*Math.PI/360),v=-ph.z,g=ph.x*p/e.aspect/Math.abs(v||1e-6),y=ph.y*p/Math.abs(v||1e-6),m=v<=0||Math.abs(g)>.97||Math.abs(y)>.97;if(m&&l!==r)f=!1;else{if(f=a,m){v<=0&&Math.abs(g)<1&&Math.abs(y)<1&&(y=-1);let S=Math.max(Math.abs(g)/.86,Math.abs(y)/.42);g/=S,y/=S}let x=(g*.5+.5)*innerWidth,b=(.5-y*.5)*innerHeight+(m?0:Math.min(60,c*p*innerHeight*.5)+6);u.style.transform=`translate(${x.toFixed(1)}px,${b.toFixed(1)}px) translate(-50%,0)`,u.classList.toggle("aim",l===r),u.classList.toggle("off",m)}}}u.dataset.w!==l.title&&(u.firstChild.textContent=u.dataset.w=l.title),u.hidden===f&&(u.hidden=!f),f&&(n||!u.lastChild.textContent)&&(u.lastChild.textContent=l===r||s!==l&&H.alt>20?si(bl(l)):"")}}var KA=null;function Cb(e){KA=new e}function mh(e,t,a=null,o=!0,n=!1){let r=o3("dest");if(r.hidden=!e,!e)return;let s=o3("destRows");s.textContent="",o3("destTitle").textContent=n?"Hit which world?":o?"Where to?":"Which world?",r.classList.toggle("pick",!o||n);for(let[l,u]of Ht.filter(i=>i!==a&&(i.far?o&&!n:a&&a.far||o&&!n&&bt.star&&!i.sys&&!i.star&&i===Ae||G0(i))&&!(i.sys&&!bt.star)).map(i=>[i.far?1e18:G0(i)||!bt.star?bl(i):1e17,i]).sort((i,c)=>i[0]-c[0])){let i=document.createElement("div");i.className="drow";let c=document.createElement("div"),f=document.createElement("b"),h=document.createElement("span");f.textContent=u.title,h.textContent=u.far?u.where:a&&a.far||!G0(u)?"back in the solar system":si(l),c.append(f,h),i.append(c);for(let[p,v,g]of n?[["steer","Hit it",""]]:o?u.far||a&&a.far?[["","",""],["jump","Jump","seconds"]]:G0(u)?[["fly","Fly",_D(l)],["jump","Jump","seconds"]]:[["","",""],["jump","Jump","seconds"]]:[["look","View",""]]){if(!p){i.append(document.createElement("span"));continue}let y=document.createElement("button");if(y.dataset.go=p,y.append(v),g){let m=document.createElement("i");m.textContent=g,y.append(m)}p!=="fly"&&(y.className="hot"),y.onclick=()=>{r.hidden=!0,t(p,u)},i.append(y)}s.append(i),o&&!n&&(u.rings||u.belt)&&s.append(BA(u,r,t))}o&&!n&&a&&(a.rings||a.belt)&&s.prepend(BA(a,r,t))}function BA(e,t,a){let o=document.createElement("div");o.className="drow";let n=document.createElement("div"),r=document.createElement("b"),s=document.createElement("span"),l=document.createElement("button"),u=document.createElement("i");return r.textContent=e.belt?"Asteroid belt":e.title+"'s rings",s.textContent=e.belt?"weave through, land, blast, throw":"fly among the ice",n.append(r,s),u.textContent="seconds",l.append("Jump",u),l.className="hot",l.onclick=()=>{t.hidden=!0,a("jump",e,e.belt?"belt":"rings")},o.append(n,document.createElement("span"),l),o}var _D=e=>{let t=e>5e6?27e4:6e4;return"about "+WA(e/t+(e>5e6?90:25))};function Lb(){let e=fe.aim,t=e.want;ee("terraName").textContent="Terraform "+e.title;for(let a of ee("terra").querySelectorAll("input"))a.value=Math.round(t[a.dataset.k]*100);ee("terra").querySelector("[data-m=live]").textContent=e===Ae?"Heal it":"Bring it to life",ee("lifeRow").hidden=e===Ae,ee("seaName").textContent=e===Ae?"Sea rise":"Sea"}function Xu(){let e=Vt(),t=e.eye.clone().normalize(),a=nT(e,t),o=Math.floor(a*60);ee("tNow").textContent=String(Math.floor(o/60)).padStart(2,"0")+":"+String(o%60).padStart(2,"0"),ee("tDay").textContent=iT().toLocaleDateString("en-US",{day:"numeric",month:"short",year:"numeric",timeZone:e===Ae?"America/New_York":"UTC"})+", "+(F.mode==="flight"?"where you are":"below you");for(let n of ee("tRate").children)n.classList.toggle("on",+n.dataset.r===je.rate)}function s3(e){if(je.to)return;let t=Vt(),a=t.eye.clone().normalize();if(t.far){it("The sun is too far away to tell the time by here.");return}if(e==="now"){je.nod=0,je.rate=1,pv(lT(),3,null),it("This is the sky as it is right now."),Xu();return}if(e==="eclipse"){if(t!==Ae){it("Eclipses are seen from the Earth. Go back there and try again.");return}let o=aT(a);if(!o){it("The sun never gets high enough here for an eclipse. Try nearer the equator.");return}let n=.03;je.rate=1,pv(o.t-n,5,()=>{je.show=!0,F.mode==="flight"&&V0.at("sun",24),Xu()}),je.to.nod=o.nod,je.to.nod0=je.nod,it((F.mode==="flight"?"Here it comes: the Moon will slide across the sun. ":"Watch the shadow of the Moon cross the ground. ")+"A true new moon, its path nudged so that the shadow passes over you.")}else pv(oT(t,a,e==="noon"?2:e==="night"?-2:.02,e==="rise"),4,null),je.rate>1&&(je.rate=1);Xu()}function wr(e){if(j.on)return;F.mode=e;let t=e==="flight";for(let a of["bView","auto","stick","thr","boost","read","bFire"])ee(a).hidden=!t;if(ee("weap").hidden=ee("integ").hidden=t,!t){let a=ee("wrow").querySelector(".on"),o=ee("wrow");o.scrollLeft=a.offsetLeft-o.offsetLeft-(o.clientWidth-a.offsetWidth)/2}ee("bMode").textContent=t?"Strike view":"Flight view",t||Yu(H.at.far?Ae:H.at),ee("dest").hidden=ee("time").hidden=ee("terra").hidden=!0,ee("bTime").classList.toggle("low",!t),ee("hud").classList.toggle("strike",!t),_b(),it(t?$?"Left stick steers. Slide the throttle up to take off, or tap Launch to orbit. Fire drops a rock where you point. Drag to look around.":"W/S pitch, A/D turn, Shift/Ctrl throttle, Space boost, F fire, C cockpit, drag to look around. L launches to orbit, R returns and lands.":"Same world, seen from orbit. Drag to turn, pinch to zoom, tap "+fe.aim.the+" to fire. The green dot is your ship.")}async function Yu(e){if(!e.awake){it("Loading "+e.the+"…");try{await e.raise()}catch{it("Could not load "+e.the+". Check the connection and try again.");return}if(F.mode==="flight")return;e.ground.settle()}Wa().forEach(t=>t.end.Weapons.laser(null)),Se.end.Weapons.laser(null),fe.aim=e;for(let t of ee("wrow").children)t.hidden=e.star?!h2(t.dataset.w):Db.includes(t.dataset.w)||t.dataset.w==="burnsky"&&!e.air||t.dataset.w==="peel"&&!e.gas;if(fe.weapon==="peel"&&!e.gas){fe.weapon="asteroid";for(let t of ee("wrow").children)t.classList.toggle("on",t.dataset.w===fe.weapon)}if(fe.weapon==="burnsky"&&!e.star&&!e.air){fe.weapon="asteroid";for(let t of ee("wrow").children)t.classList.toggle("on",t.dataset.w===fe.weapon)}if(!e.star&&Db.includes(fe.weapon)){fe.weapon="asteroid";for(let t of ee("wrow").children)t.classList.toggle("on",t.dataset.w===fe.weapon)}if(e.star&&!h2(fe.weapon)){fe.weapon="asteroid";for(let t of ee("wrow").children)t.classList.toggle("on",t.dataset.w===fe.weapon)}H.at===e?e.end.startOrbitFrom(e.toLocal(H.pos,new d)):e.seen||(e.end.startOrbitFrom(e.first?Ae.home:e.star?e.C.clone().negate():e.sun.clone().applyAxisAngle(new d(0,0,1),-1.1)),e.star||(e.end.orbit.dist=6371*3.4)),e.seen=!0,ee("terra").hidden=!0,_b()}function _b(){let e=Vt();ee("bWorld").textContent=F.mode==="flight"?"Fly to…":"Other worlds",ee("bWorld").classList.toggle("low",F.mode!=="flight"),ee("integ").firstChild.nodeValue=e.title+" integrity",ee("bRebuild").textContent="Rebuild "+e.title,ee("bTerra").hidden=F.mode==="flight"||!Jv(e)}var jA=0;function it(e){let t=ee("tip");t.textContent=e,t.style.opacity=1,clearTimeout(jA),jA=setTimeout(()=>t.style.opacity=0,9e3)}function r3(e){return e>=1e6?(e/1e6).toFixed(e<1e7?2:1)+"M km":e<-.5?"−"+Math.round(-e).toLocaleString()+" km":e<1?Math.max(0,Math.round(e*1e3))+" m":e<100?e.toFixed(1)+" km":Math.round(e).toLocaleString()+" km"}function mm(e){return e>3e4?(e/299792*100).toFixed(0)+"% light speed":e<1?Math.round(e*3600).toLocaleString()+" km/h":e<1e3?e.toFixed(1)+" km/s":Math.round(e).toLocaleString()+" km/s"}var Fb=0,$A=null;function QA(e){if(Fb+=e,Fb<.1)return;Fb=0,Pa(),ee("time").hidden||Xu();let t=Vt();t!==$A&&($A=t,_b()),ee("integ").firstElementChild.firstElementChild.style.width=t.state.integ*100+"%",ee("bRebuild").hidden=t.state.phase==="alive"&&!t.Deform.list.length,F.mode==="flight"&&(ee("read").classList.toggle("long",H.alt>99999||H.speed>9999),ee("alt").textContent=H.sh&&H.sh.inside?"-"+r3(-H.sh.x*H.at.s):r3(H.alt),ee("spd").textContent=mm(H.speed),ee("far").textContent=zb(),(j.phase==="tunnel"||H.at===k0)&&(ee("alt").textContent="–"),j.on&&(ee("spd").textContent=j.phase==="charge"?mm(H.speed):j.phase==="tunnel"?"Hyperspace":mm(H.speed)),ee("regime").textContent=j.on?j.phase==="charge"?"Jump drive: charging":j.phase==="tunnel"?"Jumping to "+(j.name||j.to.the):"Arriving at "+j.to.the:j.wait?H.alt<dh(H.at)?"Climbing, then jumping":"Plotting the jump to "+(j.name||j.wait.the):H.goal()?"Autopilot: flying to "+H.goal().the:rs()?"On the way to "+rs().the:H.auto?H.auto==="launch"?"Autopilot: climbing to orbit":H.auto==="land"?"Autopilot: landing":H.auto==="dive"||H.under?H.regime():"Autopilot: returning home":H0.note&&!H.landed?H0.note:H.regime(),ee("thr").lastElementChild.style.height=H.throttle*100+"%")}var dm={moon(){},planets(){}},PD=3500,OD=850,XA=["mercury","venus","earth","mars","jupiter","saturn","uranus","neptune","ceres"],Fo=Sr,i3={},l3={},YA=(e,t)=>(e(t-.02,i3),e(t+.02,l3),{x:(l3.x-i3.x)/.04,y:(l3.y-i3.y)/.04,z:(l3.z-i3.z)/.04}),Pb=0,Ob=0;function ZA(e,t){let a=Se.state.phase==="gone"&&!bt.star,o=Ae.state.phase==="gone"&&d0.state.phase!=="gone";if(a&&!Fo.sun){let r=je.jd;Fo.sun=r;for(let s of XA)Fo.v[s]=YA((l,u)=>go(s,l,u,void 0,!0),r);Pb=0,dm.planets()}else!a&&Fo.sun&&(Fo.sun=0);o&&!Fo.moonAt?(Fo.moonAt=je.jd,Fo.v.moon=YA((r,s)=>cc(r,s,!0),je.jd),Ob=0,dm.moon()):!o&&Fo.moonAt&&Ae.state.phase!=="gone"&&(Fo.moonAt=0);let n=(r,s,l,u)=>{let i=Fo.d[r];if(s){let c=Fo.v[r],f=t+e/86400*u*q(0,12,l);i.x+=c.x*f,i.y+=c.y*f,i.z+=c.z*f}else if(i.x||i.y||i.z){let c=Math.exp(-e*1.3);i.x*=c,i.y*=c,i.z*=c,Math.hypot(i.x,i.y,i.z)<400&&(i.x=i.y=i.z=0)}};Fo.sun&&(Pb+=e),Fo.moonAt&&(Ob+=e);for(let r of XA)n(r,Fo.sun,Pb,PD);n("moon",Fo.moonAt,Ob,OD)}var ez=!0;Ho.fall=e=>yt.boom(.35+.45*e,3.5,.5,.1);Ho.burst=()=>{for(let[t,a,o,n]of[[1,7,.2,0],[.8,6,.45,.7],[.6,7,.6,1.8]])yt.boom(t,a,o,n);let e=Vt();e.Waves.pulse(e.toLocal(Co.copy(ka),Xo).clone(),1.3)};hw.events.touch=()=>{yt.boom(.9,5,.4,0),yt.boom(.6,6,.6,.6)};Ho.fed=e=>it("It grows: "+(e*100).toFixed(e<.1?1:0)+"% bigger than it was.");Bs.events.reach=e=>it("The blast has reached "+e.the+". It is losing its air.");ks.events.bang=(e,t)=>{k0.Waves.pulse(e.clone().multiplyScalar(6371),1.15),F.shake=Math.max(F.shake,.6),yt.boom(.7,6,.55,.15)};Ho.eat=e=>it(e.title+" is gone.");vp.coming=e=>it("The shock is running through "+e.the+". Watch the far side.");vp.burst=e=>{e===Vt()&&(yt.boom(1,6,e.air||e.gas?.25:.95,0),yt.boom(.7,5,.6,.5))};Hu.start=e=>it("The cold is spreading round "+e.the+".");Hu.frozen=e=>it(e.title+" is frozen to the core, and brittle as glass. Hit it.");Hu.shatter=e=>{if(e===Vt()){yt.boom(.8,1.2,.05);for(let t=0;t<46;t++){let a=2.9*Math.pow(Math.random(),.6);setTimeout(()=>yt.tick(.1+.5*Math.random(),.35+.65*Math.random()),a*1e3)}}};xp.boil=e=>{e===Vt()&&it("With no air to hold it down, the sea is boiling away.")};xp.still=e=>{e===Vt()&&it("The sea has frozen over, under its own snow.")};Wy.layer=(e,t,a)=>{if(e===Vt()){it(t<4?"A layer is gone. Under it: "+a+".":"Nothing is left of "+e.the+" but its core.");for(let[o,n,r,s]of[[1,7,.2,0],[.8,8,.5,.8]])yt.boom(o,n,r,s)}};var Nb=()=>{let e=Zx(Ht.filter(a=>["pillars","disc","jets","shells","out","wreck"].includes(a.deep))),t=qe.getRenderTarget();za.throatWarm(e,za.probeRT),qe.setRenderTarget(t)};Gr.start=()=>{Mt.fresh||Nb(),Mt.fresh=!1,it("It has you. Pull out while you can."),Pa()};Gr.held=()=>{it("Too late. From here every way leads down, even for light."),yt.boom(.8,5,.9),Pa()};Gr.creak=e=>yt.boom(.15+.4*e,1+1.6*Math.random(),.95-.15*Math.random());Gr.through=()=>{let e=Mt.to;j.spot=j.next=j.aim=null,j.name=null,j.throat(e,H.at),yt.boom(1,7,.95),Pa(),setTimeout(()=>it("Out again: "+e.the+", "+e.where+" away. Nobody knows what is inside a real one. This part is made up."),7500)};Mf.touch=(e,t)=>{Q1(.55,e.f.clone().negate()),yt.boom(.85,2.6,.35),yt.boom(.5,1.2,.12,.08),e.at.Waves.pulse(e.at.toLocal(e.pos,Co).clone(),.22),t===1&&e.auto!=="skip"&&it("You are skipping off the air. Push the nose down to go in, or up to leave.")};Mf.over=()=>{it("That was the last one. The ship is yours."),Pa()};Yd.layer=e=>it(["You are inside "+H.at.the+". Hot gas rises in columns, cools, and sinks again. Pull up to climb out.","Here the inside and the outside of "+H.at.the+" turn at different speeds. The rubbing makes its magnetism.","Nothing boils here. Light bounces from atom to atom for tens of thousands of years before it gets out.","The core. Every spark is hydrogen turning into helium."][e]);qr.creak=e=>yt.boom(.16+.42*e,.8+1.6*Math.random(),.93-.2*Math.random());qr.thunder=e=>yt.boom(L(1.1/e,.12,.6),3.4,.55,e*.35);qr.metal=e=>it(e.name==="uranus"||e.name==="neptune"?"Below you: a hot, dense ocean of water and ammonia. Nothing could go further.":"Below you: hydrogen squeezed until it is liquid metal. This is as deep as anything could go.");av.cross=e=>{let t=Vt();t.Waves.pulse(t.toLocal(H.pos,Co).clone(),1),yt.boom(.8,6,.8,0),F.shake=1,it(e>0?"You have left the sun's bubble. Only Voyager 1 and 2 have ever come this far and still told us about it.":"Back inside the sun's bubble.")};dm.moon=()=>it("With nothing left to go round, the Moon is drifting off on its own.");dm.planets=()=>it("Nothing holds the planets any more. Each goes on in a straight line.");b2.hit=(e,t)=>{e.star&&(Pr(t,1.6),F.shake=1,yt.boom(.9,4,.6,1))};n3.line=()=>H.under&&ot.k>.5?Ix():rs()?rs().title+" "+si(bl(rs())):M2(H)?Aw():"";var Vb="alive",tz=null;function az(){let e=Vt(),t=F.mode==="flight",a=t&&e.air&&e.state.phase!=="gone"?Math.exp(-Math.max(0,H.alt)/(e===Ae?14:9))*(e===Ae?1:.55):0,o=e.state.phase,n={laser:1,powerful:.8,mega:.6,cryo:1.7,arc:1.3};if(e!==tz&&(tz=e,Vb=o),o!==Vb){if(o==="gone"&&!e.air&&!e.gas&&!e.star)yt.boom(.55,6,.97,0);else if(o==="gone")for(let[r,s,l,u]of[[1,5.5,.3,0],[.7,4,.55,.5],[.6,5,.6,1.3],[.45,5,.7,2.6]])yt.boom(r,s,l,u);Vb=o}t&&H.burn>.05&&!ez&&!Rl&&yt.boom(.14,.7,.2),ez=H.burn>.05,yt.update({fly:t?1:0,burn:H.burn,landed:H.landed,air:t?a:0,wind:Math.max(H.under?.3+.25*Math.sin(F.t*.7)**2:a*L(H.speed/1.2,0,1),t?Ga.wind*1.3:0),heat:t?Math.max(H.heat,.4*x0.sun):0,beam:!t&&ls&&br&&El(fe.weapon)?n[fe.weapon]:null,fire:e.far||e.star&&o==="gone"?0:e.star?.75*(1-q(1e4,25e5,H.alt)):o==="alive"?L(e.Fire.burning*2,0,.5)*(t?.4:1):o==="cracking"?e.air||e.gas||e.star?.6:.05:0,crack:o==="cracking"?(.25+.75*e.state.crack)*(e.air||e.gas||e.star?1:.22):0,jump:j.phase,push:j.push})}Vn.tip=()=>it("A storm has left the sun. Watch the poles of the Earth when it arrives.");Vn.erupt=e=>Pr(Se.inw?Se.inw(e.clone()):e,1.5);Ua.lamp=new d(1,1,1);Ua.beat=0;k2.beat=e=>yt.boom(e*.55,.5,.72);cn.tick=e=>yt.tick(e);cn.ping=e=>{yt.tick(.35*e,VD()),H.scuff=Math.min(1,H.scuff+.05*e)};cn.tip=e=>it(e);var VD=()=>.1+.9*Math.random();Uh.thunder=e=>yt.boom(L(9/e,.1,.6),3.6,L(e/90,.25,.75),Math.min(7,e/12));Gh.bang=e=>yt.boom(L(26/e,.08,.6),3.4,.6,Math.min(6,e/22));var dh=e=>e.air?130:25;async function f3(e){if(!e.awake){it("Setting course for "+e.the+"…");try{await e.raise()}catch{it("Could not load "+e.the+". Check the connection and try again.");return}}F.mode!=="flight"||j.on||(j.wait=null,zw(e,H)?(Pa(),it("The comet is on course for "+e.the+". You let go just before it hits.")):it("There is nothing left of "+e.the+" to hit."))}var Zu=null;async function h3(e){let t=H.rock,a=t||K1(H.pos,H.f,8,40);if(!a||F.mode!=="flight"||j.on||Zu){it("No rock near enough. Fly in among the bigger ones.");return}let o=a.P.S[a.i*4+3]*2;t&&(j1(),H.rock=null,H.landed=!1,H.pos.addScaledVector(H.u,.02)),H.auto=null,H.throttle=0,it("A rock "+Math.round(o)+" km across is on its way to "+e.the+". Jumping after it."),Zu={w:e,r:a,km:o,t:0,off:t?2.6:0,up:H.u.clone(),went:!1};try{e.awake||await e.raise()}catch{Zu=null,it("Could not load "+e.the+". Check the connection and try again.")}}function nz(e){let t=Zu;if(t){if(t.off>0){t.off-=e,H.speed=0,H.pos.addScaledVector(t.up,t.km*.62*e*Math.sin(Math.PI*L(t.off/2.6,0,1))*1.4),H.turnTo(Sv(t.r,Co),e,1.6,!1);return}if(!t.sent){t.sent=!0;let a=Sv(t.r,new d);if(!sy(t.r,t.w.C.clone().sub(a).normalize())){Zu=null;return}}if(t.t+=e,!t.went){if(t.t<4.2||!t.w.awake){let a=ry(Co);a&&t.t<4.2&&H.turnTo(a,e,1.6,!1);return}t.went=!0,j.spot="day",j.start(t.w,H.at);return}if(!j.on){if(H.at!==t.w){Zu=null;return}if(t.hit===void 0){t.hit=0;let a=t.w,o=a.toLocal(H.pos,new d).normalize(),n=a.inw(H.r).addScaledVector(o,-a.inw(H.r).dot(o)).normalize(),r=o.clone().addScaledVector(n,.34).normalize(),s=t.km/a.s;(a.state.phase==="alive"||a.state.phase==="cracking")&&a.end.Weapons.asteroid(r,a.star?void 0:r.clone().multiplyScalar(6371*2.4).addScaledVector(n,6371*1.2),a.star?void 0:L(s,3,420),L(.05*Math.pow(s/30,1.3),.004,.9)),yt.whoosh(.2,2.2)}Zu=null}}}function Ib(e,t){if(F.mode!=="flight"||j.on)return;let a=hh(e);if(bt.star===e){c3("jump",t==="gas"?Go:t==="star"?Se:Ba,null);return}um(a),c3("jump",t==="gas"?Go:t==="star"?Se:Ba,null,a)}function vm(e,t){j.next?(Sb(j.next,qe),Mi(je.jd,je.nod)):bt.star&&!G0(e)&&(Tb(),Mi(je.jd,je.nod)),j.next=j.aim=null;for(let a of Ht)a.track();H.arrive(e,t),F.shake=0}hk(H);var vh=e=>!!e.far||!!bt.star,qb={plan:hh,go(e,t){fe.swap=null,im(),Kt.reset(),Ju=!1,F.mode!=="flight"&&wr("flight"),ee("hud").hidden=!1,e.kind==="star"?Ib(e.s,t||"rock"):xm("jump",e.w)}};function xh(){j.on||F.mode!=="flight"||(ee("dest").hidden=!0,V0.close(),Kt.reset(),sm(H.at,fe.milky,qb),ee("map").classList.remove("near"),Ju=!1,Oe.from=null,Oe.home=!1,ee("hud").hidden=!0,rz())}var rz=()=>yt.update({fly:0,burn:0,landed:!0,air:0,wind:0,heat:0,beam:null,fire:0,crack:0,jump:null,push:0});function p3(){if(!(j.on||F.mode!=="flight")){if(ee("dest").hidden=!0,V0.close(),vh(H.at)){fe.swap=xh;return}Kt.hand=!1,Kt.start(9.75)}}function Gb(e,t){let a=Oe,o=t?Math.max(Gf(e)+.35,a.next||0):Kt.to,n=t||Kt.hand,r=Q.clone().sub(e.C),s=Math.log10(r.length());if(vh(e)){t?(sm(e,fe.milky,qb),a.from="strike",ee("hud").hidden=!0):xh();return}ee("dest").hidden=!0,sm(e,fe.milky,qb),a.from=t?"strike":null,a.home=!1,a.S=s,a.to=Math.max(o,s+.02),a.hand=n,fb(ck(r.normalize())),t||(Kt.S=s),ee("hud").hidden=!0,ee("map").classList.remove("near"),Ju=!1,rz()}var u3=null;function sz(){let e=Oe,t=e.focus;if(!e.on||!t||t.kind!=="world"&&!t.comet||fe.swap)return;let a=t.w,o=Gf(a)-.02;if(e.to>o)return;let n=a===H.at&&e.from!=="strike";if(bt.star&&!(n&&vh(a))){e.to=Math.max(e.to,9.3);return}if(!a.awake){e.S=Math.max(e.S,o),u3!==a&&(u3=a,it("Loading "+a.the+"…"),a.raise().catch(()=>{u3=null,e.to=o+.6,it("Could not load "+a.the+". Check the connection and try again.")}));return}if(u3=null,e.S>o||e.C.distanceTo(t.p)>a.R*.5){e.S<o&&(e.S=o);return}let r=e.S,s=e.to,l=fk(cb(new d));fe.swap=()=>{if(im(),n){Kt.to=s,Kt.hand=!e.home,Kt.back(r,l),Ub();return}Kt.reset(),F.mode!=="strike"&&wr("strike"),Yu(a);let u=a.end.orbit,i=a.inw(l.clone());u.yaw=Math.atan2(i.y,i.x),u.pitch=L(Math.asin(L(i.z,-1,1)),-1.4,1.4),u.dist=Math.pow(10,r)/a.s,fe.dive={w:a,to:6371*L(Math.pow(10,s)/a.R,3.4,60)},Ju=!1,ee("hud").hidden=!1,it("Drag to turn, tap "+a.the+" to fire. Pull back out for the map.")}}function m3(){let e=Oe;if(!e.on){Kt.hand=!1,Kt.to=Ca;return}let t=e.from==="strike"?fe.aim:H.at;if(vh(t)||e.home){e.home=!1,fe.swap=()=>{im(),Kt.reset(),Ju=!1,ee("hud").hidden=!1};return}gl(null),e.home=!0,e.focus=mb.things.find(a=>a.w===t)||hb(),e.want.copy(e.focus.p),e.to=e.from==="strike"?Math.log10(t.R*3.4):Ca,e.hand=!0}var Ju=!1;function Ub(){let e=Kt.on&&Kt.S>-.1;if(e){Q2(2*Math.tan(ft.fov*Math.PI/360)*ft.aspect*Math.pow(10,Kt.S));let t=ee("mapZoom");document.activeElement!==t&&(t.value=String(Math.round((Kt.to-Ca)/19.07*1e3)))}e!==Ju&&(Ju=e,ee("map").hidden=!e,ee("map").classList.toggle("near",e),ee("hud").hidden=e,e&&(ee("mapCard").hidden=!0))}var Ml=e=>{Oe.on?(Oe.home=!1,ib(e)):Kt.pinch(e)},iz=(e,t)=>{Oe.on?sb(e,t):Kt.drag(e,t)};function xm(e,t,a=null){if(!(F.mode!=="flight"||j.on)){if(t.far){it("Setting course for "+t.the+"…"),(t===k0?p1():Promise.resolve()).then(()=>{F.mode==="flight"&&!j.on&&c3(e,t,a)},()=>it("Could not load "+t.the+". Check the connection and try again."));return}c3(e,t,a)}}function c3(e,t,a,o=null){if(t&&t.deep==="hole"){let n=qe.getRenderTarget();za.holeWarm(za.probeRT),qe.setRenderTarget(n),!lf&&!Mt.fresh&&Nb()}if(j.spot=a,j.next=o,j.name=o?o.star.name:null,j.aim=o?o.star.dir.clone().applyAxisAngle(new d(0,0,1),je.skyAngle).multiplyScalar(1e13):null,e==="fly"){j.wait=null,H.auto!==t.name&&Er(t.name);return}H.landed||H.alt<dh(H.at)?(j.wait=t,j.held=0,H.auto!=="launch"&&Er("launch"),it("Climbing clear of "+H.at.the+", then jumping to "+(j.name||t.the)+".")):gm(t)?j.start(t,H.at):(H.auto=null,j.wait=t,j.held=0,it("Plotting the jump to "+(j.name||t.the)+". Tap Fly to… to call it off."),Pa())}var gm=e=>e.star||e.far||e.awake&&!!e.fit&&!!e.kitted;function Er(e){if(!(F.mode!=="flight"||j.on)){if(H.at.far){it("There is nothing to land on here. Jump back from the Fly to… panel.");return}e!=="launch"&&(j.wait=null),H.auto=H.auto===e?null:e,H.auto&&(H.landed=!1),Pa()}}var oz=!1;function Pa(){!oz&&F.mode==="flight"&&H.at.star&&!j.on&&!H.auto&&!H.under&&H.alt<4e4&&H.soft(H.at)&&(oz=!0,it("Fly straight down and you go in, all the way to the core."));{let t=F.mode==="flight"&&!j.on&&!j.wait,a=H.at.deep==="hole"&&!lf,o=!a&&(H.auto==="skip"||!H.auto&&ip(H)),n=t&&(a?!Mt.held:o||H.soft(H.at)&&!H.at.star&&(H.under||H.alt<900)),r=ee("bDive");r.hidden===n&&(r.hidden=!n);let s=a?Mt.on?"Pull out":"Fall in":o?H.auto==="skip"?"Stop skipping":"Skip the air":H.under||H.auto==="dive"?"Climb out":"Dive in";r.textContent!==s&&(r.textContent=s)}let e=F.mode==="flight"&&H.at===Xe&&Xe.state.phase==="alive"&&!j.on&&!j.wait&&!rs()&&H.alt<5e3;ee("bSteer").hidden===e&&(ee("bSteer").hidden=!e);{let t=F.mode!=="flight"||!!H.at.star||!!H.at.far&&H.at!==k0;ee("bFire").hidden!==t&&(ee("bFire").hidden=t);let a=!!bt.star||F.mode==="flight"&&!!H.at.far;ee("bTime").hidden!==a&&(ee("bTime").hidden=a,a&&(ee("time").hidden=!0)),H.at.star&&!H.auto&&H.at.home.copy(H.pos).sub(H.at.C).normalize()}ee("bWorld").classList.toggle("on",F.mode==="flight"&&!!(H.goal()||j.wait||j.on)),ee("hud").classList.toggle("jumping",j.on);{let t=F.mode==="flight"&&!!H.belt&&jr(H.pos)>.2&&!j.on&&!j.wait&&!H.goal();ee("bRocks").hidden===t&&(ee("bRocks").hidden=!t),ee("bRock").textContent=H.auto==="rock"?"Never mind":H.rock?"Lift off":"Land on a rock"}ee("bLaunch").classList.toggle("on",H.auto==="launch"),ee("bReturn").classList.toggle("on",H.auto==="return"||H.auto==="land")}var Bb={};addEventListener("keydown",e=>{e.target.tagName!=="INPUT"&&(Bb[e.key.toLowerCase()]=!0,e.key==="l"&&Er("launch"),e.key==="r"&&Er("return"),e.key==="m"&&wr(F.mode==="flight"?"strike":"flight"),e.key==="f"&&F.mode==="flight"&&wm(),e.key==="c"&&F.mode==="flight"&&ee("bView").click())});addEventListener("keyup",e=>{Bb[e.key.toLowerCase()]=!1});var gh={x:0,y:0};function lz(){let e=ee("stick"),t=e.firstElementChild,a=null,o=i=>{let c=e.getBoundingClientRect(),f=(i.clientX-c.left)/c.width*2-1,h=(i.clientY-c.top)/c.height*2-1,p=Math.hypot(f,h);p>1&&(f/=p,h/=p),gh.x=f,gh.y=-h,t.style.transform=`translate(${f*40}px,${h*40}px)`};e.addEventListener("pointerdown",i=>{a=i.pointerId,e.setPointerCapture(a),H.auto=null,Pa(),o(i)}),e.addEventListener("pointermove",i=>{i.pointerId===a&&o(i)});let n=i=>{i.pointerId===a&&(a=null,gh.x=gh.y=0,t.style.transform="")};e.addEventListener("pointerup",n),e.addEventListener("pointercancel",n);let r=ee("thr"),s=i=>{let c=r.getBoundingClientRect();H.throttle=L(1-(i.clientY-c.top-8)/(c.height-16),0,1),H.auto=null,Pa()};r.addEventListener("pointerdown",i=>{r.setPointerCapture(i.pointerId),s(i)}),r.addEventListener("pointermove",i=>{(i.buttons||i.pointerType==="touch")&&s(i)});let l=ee("boost");l.addEventListener("pointerdown",i=>{l.setPointerCapture(i.pointerId),H.boost=!0,l.classList.add("on")});let u=()=>{H.boost=!1,l.classList.remove("on")};l.addEventListener("pointerup",u),l.addEventListener("pointercancel",u)}function uz(e){let t=Bb,a=(t.d||t.arrowright?1:0)-(t.a||t.arrowleft?1:0),o=(t.s||t.arrowdown?1:0)-(t.w||t.arrowup?1:0);(a||o||t.shift||t.control)&&(H.auto=H.auto&&!(a||o)?H.auto:null),H.stick.x=L(gh.x+a,-1,1),H.stick.y=L(gh.y+o,-1,1),t.shift&&(H.throttle=Math.min(1,H.throttle+e*.6)),(t.control||t.z)&&(H.throttle=Math.max(0,H.throttle-e*.8)),$||(H.boost=!!t[" "])}var ec=null,Wb=(e,t)=>{let a=ee("cutline");if(a.hidden=!e,!e)return;let o=t.x-e.x,n=t.y-e.y,r=Math.hypot(o,n);a.style.width=r+"px",a.style.transform=`translate(${e.x}px,${e.y}px) rotate(${Math.atan2(n,o)}rad)`},Db=["throwstar","throwearth","throwjupiter"],br=null,ls=!1,El=e=>["laser","powerful","mega","cryo","arc"].includes(e),to=new Map,ii=0,ym=0;function tc(e,t){let a=e/innerWidth*2-1,o=1-t/innerHeight*2,n=Math.tan(ft.fov*Math.PI/360);return new d(a*n*ft.aspect,o*n,-1).normalize().applyQuaternion(ft.quaternion)}var po=null,d3=1;ti.addEventListener("pointerdown",e=>{if(F.mode==="flight"){to.set(e.pointerId,{x:e.clientX,y:e.clientY}),to.size===2?(po=null,ii=0):to.size===1&&(po={id:e.pointerId,x:e.clientX,y:e.clientY}),ti.setPointerCapture(e.pointerId);return}F.mode==="strike"&&(ti.setPointerCapture(e.pointerId),to.set(e.pointerId,{x:e.clientX,y:e.clientY}),ym=0,!(fe.weapon==="slice"&&fe.aim.state.phase!=="gone"&&(ec=to.size===1?{x:e.clientX,y:e.clientY}:null,Wb(null),ec))&&(ls=to.size===1,br=fe.aim.end.pick(fe.aim.eye,tc(e.clientX,e.clientY))))});ti.addEventListener("pointermove",e=>{if(F.mode==="flight"&&to.size===2&&to.has(e.pointerId)){let n=to.get(e.pointerId);n.x=e.clientX,n.y=e.clientY;let[r,s]=[...to.values()],l=Math.max(20,Math.hypot(r.x-s.x,r.y-s.y));if(ii&&!j.on){let u=Math.pow(l/ii,1.7);if(Oe.on||Kt.on||!V0.on&&u<1&&!H.at.far)Ml(Math.pow(u,1.3));else if(!V0.on&&u<1){if(d3*=u,d3<.42){d3=1,to.clear(),fe.swap=xh;return}}else d3=1,V0.pinch(u)}ii=l;return}if(po&&e.pointerId===po.id&&V0.on){V0.drag(e.clientX-po.x,e.clientY-po.y,innerHeight,ft.fov),po.x=e.clientX,po.y=e.clientY;return}if(po&&e.pointerId===po.id){let n=H.inside?.0042:.0062,r=H.inside?1:-1;H.lookX=L(H.lookX+(e.clientX-po.x)*n*(H.inside?1:r),H.inside?-2.4:-6.4,H.inside?2.4:6.4),H.lookY=L(H.lookY+(e.clientY-po.y)*n*(H.inside?1:-1),-1.2,1.2),po.x=e.clientX,po.y=e.clientY,H.lookT=0;return}let t=to.get(e.pointerId);if(!t)return;let a=e.clientX-t.x,o=e.clientY-t.y;if(t.x=e.clientX,t.y=e.clientY,ec&&to.size===1){Wb(ec,t);return}if(to.size===2){let[n,r]=[...to.values()],s=Math.hypot(n.x-r.x,n.y-r.y);ii&&(fe.dive=null,fe.aim.end.orbit.dist*=ii/s),ii=s,ls=!1,fe.weapon==="slice"&&(fe.aim.end.orbit.yaw-=a*.003,fe.aim.end.orbit.pitch+=o*.003);return}if(ym+=Math.abs(a)+Math.abs(o),El(fe.weapon)&&br){br=fe.aim.end.pick(fe.aim.eye,tc(e.clientX,e.clientY));return}ym>8&&(fe.aim.end.orbit.yaw-=a*.005,fe.aim.end.orbit.pitch+=o*.005,ls=!1)});var cz=e=>{if(F.mode==="flight"){to.delete(e.pointerId),ii=0,po&&e.pointerId===po.id&&(po=null);return}if(to.delete(e.pointerId)){if(ii=0,ec){let t=ec;if(ec=null,Wb(null),ls=!1,br=null,e.type!=="pointerup")return;Math.hypot(e.clientX-t.x,e.clientY-t.y)<50?it("Draw a line right across "+fe.aim.the+" to cut it in two."):fe.aim.state.phase==="cut"?it("It is already cut. Wait for the halves to come back."):(fe.aim.end.slicer.sound=a=>{if(a==="cut")yt.whoosh(.25,1.4);else if(a==="open")yt.boom(.7,6,.35,0),yt.boom(.4,8,.6,1.5);else for(let[o,n,r,s]of[[1,7,.15,0],[.8,6,.4,.5],[.5,8,.6,1.6]])yt.boom(o,n,r,s)},fe.aim.end.slicer).start(fe.aim.eye,tc(t.x,t.y),tc(e.clientX,e.clientY))||it("Draw the line across the middle of "+fe.aim.the+".");return}if(F.mode==="strike"&&fe.aim.state.phase==="gone"&&ym<9){let t=fe.aim.end.pickPiece(fe.aim.eye,tc(e.clientX,e.clientY));t&&!El(fe.weapon)&&fe.aim.end.shootPiece(t,fe.weapon==="moon"?420:fe.weapon==="meteor"?90:190)}else F.mode==="strike"&&ym<9&&br&&!El(fe.weapon)&&(fe.aim.end.Weapons[fe.weapon](br),yt.whoosh(.16,1.6));ls=!1,br=null}};ti.addEventListener("pointerup",cz);ti.addEventListener("pointercancel",cz);ti.addEventListener("wheel",e=>{if(F.mode==="flight"&&!j.on){let t=Math.exp(-e.deltaY*.0016);Kt.on||!V0.on&&t<1&&!vh(H.at)?Ml(t):V0.pinch(t)}F.mode==="strike"&&(fe.dive=null,fe.aim.end.orbit.dist*=Math.exp(e.deltaY*.001))},{passive:!0});function wm(){if(H.belt&&!(H.alt<60)){let i=ty(H.pos,H.f);if(i){ay(H,i);return}}if(H.at.deep==="hole"){it("Nothing you fire at it comes back.");return}if(H.at.deep&&H.at.deep!=="dwarf"&&H.at.deep!=="out"){C1.start(H.at,Xo.copy(H.pos).addScaledVector(H.f,(H.at.deepR||H.at.R)*.05))&&(yt.boom(.5,3,.6,0),it("The gas catches: a front of light is spreading through it."));return}if(H.at===k0){ks.shoot(Xo.copy(H.pos).sub(k0.C).divideScalar(k0.R),H.f);return}let e=H.at,t=e.s,a=e.end;if(e.state.phase!=="alive"||e.star)return;let o=e.toLocal(H.pos,new d),n=H.f,r=a.pick(o,n),s=r?r.multiplyScalar(6371+e.ground.groundAt(r)):o.clone().addScaledVector(n,Math.max(20,H.alt*6)/t),l=o.clone().addScaledVector(H.u,.02/t).addScaledVector(n,.1/t);l.distanceTo(s)*t>2500?a.Weapons.asteroid(s.normalize(),l,60/t):a.Weapons.asteroid(s.normalize(),l,(1.2+Math.random()*.8)/t,.004)}import*as yh from"three";import*as dz from"three";var bm=Ae.ground,fz="https://cdn.jsdelivr.net/npm/3d-tiles-renderer@0.5.5/build/",hz="https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png",pz={satellite:{url:"https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",credit:"Imagery © Esri, Maxar, Earthstar Geographics",levels:18},roads:{url:"https://tile.openstreetmap.org/{z}/{x}/{y}.png",credit:"© OpenStreetMap contributors",levels:19}},mz=6378.137,ND=6356.752,ac={tiles:null,on:!1,credit:"",status:"",async probe(){try{return(await fetch(hz.replace("{z}/{x}/{y}","0/0/0"),{mode:"cors"})).ok}catch{return!1}},async start({scene:e,camera:t,renderer:a,googleKey:o,cesiumToken:n,layer:r="satellite"}){this.stop(e);let[{TilesRenderer:s},l]=await Promise.all([import(fz+"index.js"),import(fz+"index.plugins.js")]);if(!this.quiet){this.quiet=!0;let i=console.warn;console.warn=(...c)=>{String(c[0]).includes("Non uniform scale")||i.apply(console,c)}}let u=new s;if(o)u.registerPlugin(new l.GoogleCloudAuthPlugin({apiToken:o,autoRefreshToken:!0})),this.credit="Google Photorealistic 3D Tiles";else if(n)u.registerPlugin(new l.CesiumIonAuthPlugin({apiToken:n,assetId:"2275207",autoRefreshToken:!0})),this.credit="Google Photorealistic 3D Tiles via Cesium ion";else{let i=pz[r]||pz.satellite;this.terrain=new l.TerrariumMeshPlugin({url:hz,maxZoom:15,overlay:new l.XYZTilesOverlay({url:i.url,levels:i.levels}),applyOverlayTexture:!0}),u.registerPlugin(this.terrain),this.credit=i.credit+" · Elevation: Mapzen/AWS Terrain Tiles"}l.TilesFadePlugin&&u.registerPlugin(new l.TilesFadePlugin),l.UpdateOnChangePlugin&&u.registerPlugin(new l.UpdateOnChangePlugin),u.setCamera(t),u.setResolutionFromRenderer(t,a),u.group.scale.set(6371/mz/1e3,6371/mz/1e3,6371/ND/1e3),e.add(u.group),this.tiles=u,this.on=!0,this.camera=t,this.renderer=a,this.ray=new dz.Raycaster,this.ray.firstHitOnly=!0,bm.group.visible=!1,bm.setSurface(i=>this.surface(i))},surface(e){if(this.terrain){let o=this.terrain.sampleCartographicElevation(Math.asin(L(e.z,-1,1)),Math.atan2(e.y,e.x));return o==null?0:o/1e3}let t=qD.copy(e).multiplyScalar(6383).sub(Q);this.ray.set(t,ID.copy(e).negate()),this.ray.far=14;let a=this.ray.intersectObject(this.tiles.group,!0)[0];return a?12-a.distance:0},update(){this.on&&(bm.group.visible=!1,this.tiles.group.position.copy(Q).negate(),this.tiles.group.updateMatrixWorld(!0),this.tiles.setResolutionFromRenderer(this.camera,this.renderer),this.camera.updateMatrixWorld(),this.tiles.update())},stop(e){this.tiles&&(e.remove(this.tiles.group),this.tiles.dispose(),this.tiles=null,this.terrain=null,this.on=!1,bm.group.visible=!0,bm.setSurface(null))}},qD=new d,ID=new d;function vz(){ee("bMode").onclick=()=>wr(F.mode==="flight"?"strike":"flight"),ee("bView").onclick=()=>{H.inside=!H.inside,H.lookX=H.lookY=0,ee("bView").textContent=H.inside?"Outside":"Cockpit",j.on||H.snapCamera()},ee("bFire").onclick=()=>{wm(),yt.whoosh(.22,1)};{let o=ee("bSound"),n=()=>{o.classList.toggle("mute",yt.muted),o.setAttribute("aria-label",yt.muted?"Sound is off":"Sound is on"),o.setAttribute("aria-pressed",String(!yt.muted))};o.onclick=()=>{yt.toggle(),n()},n()}ee("weap").addEventListener("click",o=>{let n=o.target.dataset.w;if(n){if(fe.weapon=n,n==="throwstar"){let r=new yh.Scene;for(let s of pw()){let l=new yh.Mesh(s.geometry,s.material);r.add(l)}qe.compileAsync(r,ft).catch(()=>{}),it("Tap "+fe.aim.the+" to throw another star at it.")}n==="slice"&&it("Draw a line across "+fe.aim.the+" to cut it in two. Use two fingers to turn or zoom.");for(let r of ee("weap").querySelectorAll("[data-w]"))r.classList.toggle("on",r===o.target)}}),ee("bRebuild").onclick=()=>{let o=Vt();o.end.rebuild(),Yy(o),H.at===o&&H.reground()},ee("bTime").onclick=()=>{let o=ee("time");o.hidden=!o.hidden,ee("dest").hidden=!0,ee("bTime").setAttribute("aria-expanded",String(!o.hidden)),Xu()},ee("tClose").onclick=()=>{ee("time").hidden=!0},ee("tRate").onclick=o=>{o.target.dataset.r!==void 0&&(je.rate=+o.target.dataset.r,Xu())},ee("time").addEventListener("click",o=>{o.target.dataset.t&&(s3(o.target.dataset.t),ee("time").hidden=!0)}),ee("bTerra").onclick=()=>{let o=ee("terra");o.hidden=!o.hidden,ee("time").hidden=ee("dest").hidden=!0,o.hidden||Lb()},ee("terraClose").onclick=()=>{ee("terra").hidden=!0},ee("terra").addEventListener("input",o=>{o.target.dataset.k&&(fe.aim.want[o.target.dataset.k]=o.target.value/100)}),ee("terra").addEventListener("click",o=>{let n=o.target.dataset.m;n&&(Qy(fe.aim,n),Lb())}),vu.boom=(o,n)=>yt.boom(o,n,.45),ee("bRock").onclick=()=>{if(H.rock){H.throttle=.3;return}if(H.auto==="rock"){H.auto=null;return}let o=K1(H.pos,H.f);if(!o){it("No rock near enough. Fly in among the bigger ones.");return}H.aimRock=o,H.auto="rock",Pa()},ee("bDive").onclick=()=>{if(H.at.deep==="hole"){Mt.on?Yx(H):Jd(H),Pa();return}if(H.auto==="skip"||!H.auto&&ip(H)){sp(),H.auto=H.auto==="skip"?null:"skip",H.auto&&it("Coming in fast and shallow. The air will throw you back."),Pa();return}H.under||H.auto==="dive"?H.auto=H.under?"launch":null:(H.landed=!1,H.auto="dive",it(H.at.star?"Down into "+H.at.the+", all the way to the core. Climb out whenever you like.":"Down through the clouds. Climb out whenever you like.")),Pa()},ee("bThrow").onclick=()=>mh(ee("dest").hidden,(o,n)=>h3(n),Tn,!0,!0),ee("bSteer").onclick=()=>mh(ee("dest").hidden,(o,n)=>f3(n),Xe,!0,!0),ee("bWorld").onclick=()=>{F.mode==="flight"&&(H.goal()||j.wait)?(j.wait=null,Er(H.auto)):mh(ee("dest").hidden,F.mode==="flight"?xm:(o,n)=>Yu(n),F.mode==="flight"?H.at:fe.aim,F.mode==="flight")},ee("bScope").onclick=()=>V0.close(),ee("tags").addEventListener("click",o=>{let n=o.target.closest(".tag"),r=n&&Ht.find(s=>s.title===n.dataset.w);if(r&&!j.on){let s=Q.distanceTo(r.C)/r.R;V0.at(r,L(s*.16*Math.tan(Xp*Math.PI/360),3,400)),it("Pinch to zoom, drag to look round. Tap Zoom to go back.")}});{let o=ee("bLens"),n=()=>{o.textContent=F.dirty?"Lens: dirty":"Lens: clean",o.setAttribute("aria-pressed",String(F.dirty))};o.onclick=()=>{F.dirty=!F.dirty,Tl("lens",F.dirty?"dirty":"clean"),n()},n()}{let o=ee("bSharp"),n=()=>{o.textContent=F.sharp?"Sharper Earth: on":"Sharper Earth: off",o.setAttribute("aria-pressed",String(F.sharp))};o.onclick=()=>{F.sharp=!F.sharp,Tl("sharp",F.sharp?"on":"off"),n()},n()}{let o=ee("bFields"),n=()=>{o.textContent=F.fields?"Magnetic fields: on":"Magnetic fields: off",o.setAttribute("aria-pressed",String(F.fields))};o.onclick=()=>{F.fields=!F.fields,Tl("fields",F.fields?"on":"off"),n()},n()}{let o=ee("bBig"),n=()=>{o.textContent=F.big?"Larger than life":"True size",o.setAttribute("aria-pressed",String(F.big))};o.onclick=()=>{F.big=!F.big,Tl("sky",F.big?"big":"true"),n()},n()}{let o=ee("mapDrag"),n=new globalThis.Map,r=0,s=0;o.addEventListener("pointerdown",u=>{o.setPointerCapture(u.pointerId),n.set(u.pointerId,{x:u.clientX,y:u.clientY}),n.size===1&&(s=0),r=0,Oe.held=!0}),o.addEventListener("pointermove",u=>{let i=n.get(u.pointerId);if(!i)return;let c=u.clientX-i.x,f=u.clientY-i.y;if(i.x=u.clientX,i.y=u.clientY,s+=Math.abs(c)+Math.abs(f),n.size===2){let[h,p]=[...n.values()],v=Math.max(20,Math.hypot(h.x-p.x,h.y-p.y));r&&Ml(Math.pow(v/r,2.2)),r=v,s=99;return}iz(c,f)});let l=u=>{n.delete(u.pointerId)&&(r=0,n.size||(Oe.held=!1),s<9&&!n.size&&u.type==="pointerup"&&Oe.on&&gl(lb(u.clientX,u.clientY)))};o.addEventListener("pointerup",l),o.addEventListener("pointercancel",l),o.addEventListener("wheel",u=>Ml(Math.exp(-u.deltaY*.003)),{passive:!0}),ee("mapZoom").addEventListener("input",u=>{let i=Ca+u.target.value/1e3*19.07;if(Oe.on){Oe.home=!1;let c=Oe.focus;lh(c&&c.kind==="world"?i:Math.max(4.8,i)),Oe.held=!0}else Kt.hand=!0,Kt.start(i)}),ee("mapZoom").addEventListener("change",()=>{Oe.held=!1}),ee("mapClose").onclick=m3,ee("mapSteps").addEventListener("click",u=>{let i=u.target.dataset.s;i&&!Oe.on?(Kt.hand=!1,Kt.start(+i)):i&&(Oe.home=!1,gl(null),lh(+i,+i>17?null:$2("Sun")))}),ee("mapFind").addEventListener("change",u=>{let i=$2(u.target.value);i&&(lh(i.kind==="star"?14.2:i.kind==="far"?i.w.edge?10.6:15.6:i.kind==="hole"?uh:9,i),gl(i),u.target.blur())}),ee("destMap").onclick=p3}ee("destClose").onclick=()=>mh(!1),Cb(yh.Quaternion),ee("bLaunch").onclick=()=>Er("launch"),ee("bReturn").onclick=()=>Er("return"),ee("bMenu").onclick=async()=>{ee("menu").hidden=!1,ee("menuMsg").textContent="Checking the connection to the map servers…";let o=await ac.probe();ee("menuMsg").textContent=o?"Stream real terrain as you fly. Satellite and Roads need no key. For 3D cities, paste your own Google Maps key (Map Tiles API on) or your Cesium ion token. Keys stay in this browser.":"This page is not allowed to reach outside map servers, so the built-in Earth is used. Open the GitHub Pages copy of Earthfall to stream live maps.";for(let n of["mSat","mRoads","mGoogle","mCesium","gkey","ckey"])ee(n).disabled=!o};let e=async o=>{ee("menuMsg").textContent="Starting…";try{await ac.start({scene:fn,camera:ft,renderer:qe,...o}),ee("credit").textContent=ac.credit,ee("menu").hidden=!0}catch(n){ee("menuMsg").textContent="Could not start live maps: "+n.message}};ee("mSat").onclick=()=>e({layer:"satellite"}),ee("mRoads").onclick=()=>e({layer:"roads"});let t={gkey:"earthfall-google-key",ckey:"earthfall-cesium-token"};for(let o in t)try{ee(o).value=localStorage.getItem(t[o])||""}catch{}let a=o=>{let n=ee(o).value.trim();try{n?localStorage.setItem(t[o],n):localStorage.removeItem(t[o])}catch{}return n};ee("mGoogle").onclick=()=>{let o=a("gkey");if(!o){ee("menuMsg").textContent="Paste your Google Maps API key first.";return}e({googleKey:o})},ee("mCesium").onclick=()=>{let o=a("ckey");if(!o){ee("menuMsg").textContent="Paste your Cesium ion access token first.";return}e({cesiumToken:o})},ee("mForget").onclick=()=>{for(let o in t)ee(o).value="",a(o);ee("menuMsg").textContent="Saved keys removed from this browser."},ee("mOff").onclick=()=>{ac.stop(fn),ee("credit").textContent="",ee("menu").hidden=!0},ee("mClose").onclick=()=>ee("menu").hidden=!0}var xz=Math.PI/180,gz={over:[0,0,2.8],close:[0,0,1.45],near:[0,0,1.9],wide:[0,0,6],rim:[72,0,2.6],side:[40,12,2.4],far:[180,0,2.8],pole:[0,80,3]};function yz(e){return function(a,o=0,n=0){let r=gz[a]||gz.over,s=e().end.orbit,l=6371;return s.yaw=(n+r[0])*xz,s.pitch=Math.max(-1.45,Math.min(1.45,(a==="far"?-o:o+r[1])*xz)),s.dist=l*r[2],a}}import*as Xb from"three";import*as J0 from"three";var GD="https://cdn.jsdelivr.net/npm/@freetiler/nasa-bluemarble@1.0.17/tiles/",ao=$?8:12,Kb=256,wz=ao*Kb,UD=$?110:220,BD=$?3:6,bz=new J0.Color;function Ez(e,t){let a=()=>new J0.WebGLRenderTarget(wz,wz,{depthBuffer:!1,generateMipmaps:!1,minFilter:J0.LinearFilter,magFilter:J0.LinearFilter}),o=a(),n=a(),r=new J0.Mesh(new J0.PlaneGeometry(2,2),new J0.ShaderMaterial({uniforms:{t:{value:null},o:{value:new J0.Vector2}},depthTest:!1,depthWrite:!1,blending:J0.NoBlending,toneMapped:!1,vertexShader:"varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.0,1.0); }",fragmentShader:"uniform sampler2D t; uniform vec2 o; varying vec2 v; void main(){ vec2 q=v+o; gl_FragColor=(q.x<0.0||q.y<0.0||q.x>1.0||q.y>1.0)?vec4(0.0):texture2D(t,q); }"})),s=new J0.Scene,l=new J0.Camera;r.frustumCulled=!1,s.add(r);let u=(O,V,M)=>{let T=e.getRenderTarget(),A=e.getClearAlpha();if(e.getClearColor(bz),e.setRenderTarget(n),e.setClearColor(0,0),e.clear(!0,!1,!1),!M){r.material.uniforms.t.value=o.texture,r.material.uniforms.o.value.set(O/ao,V/ao);let N=e.autoClear;e.autoClear=!1,e.render(s,l),e.autoClear=N}e.setClearColor(bz,A),e.setRenderTarget(T);let C=o;o=n,n=C,t.tSharp.value=o.texture};u(0,0,!0),u(0,0,!1);let i=new Map,c=new Set,f=new Set,h={got:0,failed:0,z:0,moved:0,slid:0,laid:0},p=-1,v=0,g=0,y=0,m=0,x=0,b=!1,S=[],E=[],w=(O,V,M)=>{let T=((V-v)%(1<<p)+(1<<p))%(1<<p),A=M-g;T>=ao||A<0||A>=ao||(e.copyTextureToTexture(O,o.texture,null,new J0.Vector2(T*Kb,A*Kb)),f.add(p+"/"+V+"/"+M),h.laid++)};function k(){for(;y<6&&S.length;){let O=S.shift(),V=O.z+"/"+O.x+"/"+O.y;if(O.z!==p){c.delete(V);continue}y++,fetch(GD+V+".jpeg").then(M=>M.ok?M.blob():Promise.reject(M.status)).then(M=>createImageBitmap(M)).then(M=>{let T=new J0.Texture(M);if(T.flipY=!1,T.generateMipmaps=!1,T.minFilter=T.magFilter=J0.LinearFilter,T.needsUpdate=!0,i.set(V,T),h.got++,i.size>UD){let A=i.keys().next().value,C=i.get(A);E=E.filter(N=>N.t!==C),C.image&&C.image.close&&C.image.close(),C.dispose(),i.delete(A),c.delete(A)}O.z===p&&E.push({t:T,z:O.z,x:O.x,y:O.y})}).catch(()=>{h.failed++,c.delete(V),++m>12&&(m=1e9)}).finally(()=>{y--,k()})}}return{info:h,get tex(){return o.texture},update(O,V,M){let T=M&&m<1e8&&V<(b?9900:9e3)?V<(b&&p===7?990:900)?7:V<(b&&p>=6?2860:2600)?6:5:-1;if(x+=((T<0?0:1)-x)*.08,t.uShC.value.w=x<.003?0:x,T<0){b=!1;return}let A=1<<T,C=L(Math.asin(L(O.z,-1,1)),-1.46,1.46),N=Math.atan2(O.y,O.x)/(2*Math.PI)+.5,G=.5-Math.log(Math.tan(Math.PI/4+C/2))/(2*Math.PI),B=Math.floor(N*A-ao/2+.5),Y=L(Math.floor(G*A-ao/2+.5),0,Math.max(0,A-ao)),ie=(B-v+A*1.5)%A-A/2,ne=Y-g;if(T!==p||Math.abs(ie)>ao/4||Math.abs(ne)>ao/4){let _=T===p&&Math.abs(ie)<ao&&Math.abs(ne)<ao;u(ie,ne,!_),_?h.slid++:f.clear(),p=T,v=(B%A+A)%A,g=Y,h.z=p,h.moved++,S.length=0,E=[];let P=[],te=[];for(let X=0;X<ao;X++)for(let J=0;J<ao;J++){let ae=(v+J)%A,re=g+X;if(re>=A)continue;let oe=p+"/"+ae+"/"+re,pe=i.get(oe),ye=(J-ao/2+.5)**2+(X-ao/2+.5)**2;f.has(oe)||(pe?te.push({t:pe,z:p,x:ae,y:re,d:ye}):c.has(oe)||(c.add(oe),P.push({z:p,x:ae,y:re,d:ye})))}if(_)for(let X of[...f]){let[,J,ae]=X.split("/").map(Number),re=((J-v)%A+A)%A,oe=ae-g;(re>=ao||oe<0||oe>=ao)&&f.delete(X)}te.sort((X,J)=>X.d-J.d),E=te,P.sort((X,J)=>X.d-J.d).forEach(X=>S.push(X)),k()}b=!0;for(let _=0;_<BD&&E.length;_++){let P=E.shift();P.z===p?w(P.t,P.x,P.y):_--}t.uShC.value.set(v/A,g/A,ao/A,t.uShC.value.w)}}}function v3(e){if(fe.tookDt=e,F.t+=e,Dh.update(e),$0.begin(),F.mode==="flight"&&uz(e),j.wait){if(H.auto!=="launch"&&H.alt<dh(H.at))j.wait=null;else if(H.alt>=dh(H.at)){let i=j.wait;H.auto=null,j.held=(j.held||0)+e,i===fe.failed?(j.wait=null,it("Could not load "+i.the+". Check the connection and try again."),Pa()):(gm(i)||i.awake&&j.held>25)&&j.start(i,H.at)}}if(j.on){if(j.update(e,vm,()=>H.at.awake&&H.at.ground.ready()),j.phase==="charge"){if(F.shake=Math.max(F.shake,.55*j.push),j.t>2.8&&!j.went){j.went=!0;let i=H.at,c=i.toLocal(Co.copy(H.camPos).addScaledVector(H.f,1.7),Xo).clone();i.Waves.pulse(c,1.25),i.Waves.pulse(c,.7,.28),yt.boom(.8,3,.7,0),F.shake=1}j.t<1&&(j.went=!1)}else if(j.phase==="tunnel")F.shake=Math.max(F.shake,.1+.6*Math.exp(-j.t*3));else if(j.phase==="out"&&!j.rang){j.rang=!0,F.shake=.6;let i=H.at;i.Waves.pulse(i.toLocal(Co.copy(H.pos).addScaledVector(H.f,2),Xo).clone(),.55),Z5(H.pos.clone(),H.u,L(H.speed*.13,1,4e5),j.U.uTint.value,j.U.uFrom.value)}j.phase!=="out"&&(j.rang=!1)}{let i=je.skyAngle;ZA(e,je.rate*e/86400);let c=rT(e,H,F.mode==="flight"?null:{w:fe.aim,orbit:fe.aim.end.orbit},Js);$h.copy(d0.C).normalize(),Ja.rotation.z=je.skyAngle,c&&V0.carried(jw.setFromAxisAngle(Xo.set(0,0,1),je.skyAngle-i)),Math.abs(c)>2e-4&&Dh.hurry(c,e)}for(let i of Wa())i.cut&&i.cut.tick(e);nz(e),Hw(e,H,j.on&&j.phase!=="out"),H.update(e);{let i=Cw();i&&H.turnTo(i,e,1.2,!1)}if(F.mode==="flight")Q.copy(H.camPos),ft.quaternion.copy(H.camQ),j.on&&Kt.on&&Kt.reset(),Kt.update(e,ft,H)&&(fe.swap=()=>Gb(H.at,!1)),Ub();else{let i=fe.aim.end;if(fe.dive&&fe.dive.w===fe.aim?(i.orbit.dist=Math.exp(Math.log(i.orbit.dist)+(Math.log(fe.dive.to)-Math.log(i.orbit.dist))*(1-Math.exp(-e*2.4))),Math.abs(i.orbit.dist/fe.dive.to-1)<.02&&(fe.dive=null)):fe.dive=null,!fe.dive&&!fe.swap&&fe.aim.state.phase!=="cut"&&!(fe.aim.star&&fe.aim.state.phase!=="alive")&&i.orbit.dist>6371*109*(fe.aim.star?Math.max(1,fe.aim.G):1)&&!j.on){let c=fe.aim;fe.swap=()=>Gb(c,!0)}if(i.cameraUpdate(ft),ft.updateMatrixWorld(),El(fe.weapon)&&fe.aim.state.phase==="gone"){let c=ls&&[...to.values()][0];i.beamPiece(c?i.pickPiece(fe.aim.eye,tc(c.x,c.y)):null,e,ft,fe.weapon)}else El(fe.weapon)?i.Weapons.laser(ls?br:null,e,ft,fe.weapon):i.Weapons.laser(null)}H.anchor();for(let i of Ht)i.track(),i.watched=F.mode!=="flight"&&i===fe.aim;for(let i of Wa())i.end.showShip(H.pos,F.mode!=="flight"&&i===fe.aim&&H.at===i),i.end.update(e,ft);cw(e,ft,H,Vt()),fM(e),F.shake>.001&&ft.quaternion.multiply(jw.setFromEuler(hA.set((Math.random()-.5)*.012*F.shake,(Math.random()-.5)*.012*F.shake,0))),Dw(e,H,Ja),j.on&&V0.close(),V0.update(e,ft,Co.copy(Q).sub(Vt().C).normalize(),{sun:at});{let i=V0.z>1.03;if(ee("bScope").hidden===i&&(ee("bScope").hidden=!i),i){let c="Zoom "+(V0.z<10?V0.z.toFixed(1):Math.round(V0.z))+"×";ee("bScope").firstChild.nodeValue!==c&&(ee("bScope").firstChild.nodeValue=c)}H.setVisible(F.mode==="flight"?V0.z<1.25&&Kt.S<2.7:H.pos.distanceTo(Q)<1500)}{let i=Xp+(F.mode==="flight"?30*j.push*j.push+9*(Ea.sling-1)+(H.inside?.5:1)*H.fovK:0);Kt.on?i+=((innerWidth<innerHeight?62:48)-i)*q(1.5,Gf(H.at),Kt.S):F.mode!=="flight"&&!fe.aim.star&&(i+=((innerWidth<innerHeight?62:48)-i)*q(20,100,fe.aim.end.orbit.dist/6371)),F.zoom>1&&(i=Math.atan(Math.tan(i*Math.PI/360)/F.zoom)*360/Math.PI),Math.abs(ft.fov-i)>i*1e-4&&(ft.fov=i,ft.updateProjectionMatrix())}if(ft.position.set(0,0,0),ft.updateMatrixWorld(!0),j.on){let i=Co.copy(H.f).multiplyScalar(1e4).applyMatrix4(ft.matrixWorldInverse),c=j.U.uMid.value;i.z<-1e3&&(i.applyMatrix4(ft.projectionMatrix),c.set(L(i.x*.5+.5,.05,.95),L(i.y*.5+.5,.05,.95)))}J5(e,j,H,ft,F.mode==="flight"),qx(e,H,ft,F.mode==="flight"),$x(e,H,ft,F.mode==="flight"),F.mode==="flight"&&eg(ft,H),sg(e,Vt(),H,ft,F.mode==="flight");for(let i of Wa())Ab(i);dM(hm,H.at.far&&F.mode==="flight");{let i=H.at,c=j.to||j.wait||H.goal()||i;for(let f of[i,c])!f.awake&&!f.coming&&f!==fe.failed&&f.raise().catch(()=>{fe.failed=f,setTimeout(()=>fe.failed=null,8e3)})}Xy(e,Vt(),i=>{H.at===i&&F.mode==="flight"&&!H.landed||H.at===i&&H.reground()});{let i=Vt();for(let c of Wa())(c.ground.group.visible||c===i)&&c.ground.update(c===i?j.full?14:$?4:6:.5)}ac.update();{let i=F.mode==="flight",c=H.at,f=Xo.set(0,0,-1).applyQuaternion(ft.quaternion);if(u5(e,c,H.alt,f,i&&!j.on),c5(e,(h,p,v)=>{i&&!j.on&&(F.shake=Math.max(F.shake,1.1*h));let g=!i,y=g?L(.25+p/500,.25,.9):L(h*1.3,.05,1);j.on||yt.boom(y,L(1.2+Math.log10(1+p*4)*1.3,1.2,5),g?.62:L(Math.log10(1+v)*.38,.05,.85))},!i),c.awake&&m5(e,c,H,i),c.state.phase!=="gone"?yy(e):fr.visible=!1,Zg(e,!!Vt().far||!!bt.star),H.scuff=Math.max(0,H.scuff-e/28),H.struck){let h=H.struck;H.scuff=Math.min(1,H.scuff+.5),H.struck=0,F.shake=Math.max(F.shake,.9),yt.boom(L(.25+h*2,.25,.8),.8,.35)}Vn.update(e,!bt.star&&!c.far&&Se.state.phase==="alive"&&!j.on),H0.gale=Vn.k,Kw(e,H,c,i,j.on?j.full?"full":"on":!1,1/(qe.domElement.height*.5/Math.tan(ft.fov*Math.PI/360)),Math.max(W1()?.6:0,c===Xe?1:0)),Tk(e,H,i?H.burn:0,H.alt,.006),o5(innerHeight*.5/Math.tan(ft.fov*Math.PI/360));for(let h of Wa()){if(h.star||h.far)continue;if(h.state.phase!=="gone"){h.front=0;continue}if(h.front===void 0&&(h.front=1e9),h.front>9)continue;h.front+=e;let p=H.pos.distanceTo(h.C)/h.R;if(h.front<9&&1+h.front*.95>=p&&(h.front=1e9,i&&!j.on)){let v=L(1.12-p/9,.12,1)*(h.air||h.gas?1:.7);H.blast(v,Xo.copy(H.pos).sub(h.C).normalize().clone(),h.R*.3*v),F.shake=Math.max(F.shake,1+1.1*v),h.Waves.pulse(new d(0,0,0),.9*v),yt.boom(.35+.6*v,3.4,h.air?.72:.9,0)}}{let h=i&&c.air&&c.state.phase!=="gone"&&!j.on?Math.exp(-Math.max(0,H.alt)/(c===Ae?16:11))*c.state.atmoK*(c.airK??1):0,p=Hx(e,H,h>.05&&!H.under?Math.min(1,h*1.25):0,Math.min(1,Math.max(F0.col.x,F0.col.z))*q(-.12,.2,c.eye.clone().normalize().dot(c.sun)),ft.aspect,H.inside);h>.05&&(H.boom=0),p&&(yt.sonic(),H.vapour(),F.shake=Math.max(F.shake,.75*Math.min(1,h*1.5)),c.Waves.pulse(c.toLocal(H.pos,Co).clone(),.3+.35*h))}H.boom&&(H.boom=0,i&&(yt.sonic(),H.vapour(),F.shake=Math.max(F.shake,.6),c.Waves.pulse(c.toLocal(H.pos,Co).clone(),.5)))}{let i=Vt(),c=Math.max(0,(i.eye.length()-6371)*i.s),f=i.air?Math.min(1,Math.exp(-c/30)*i.state.atmoK*(i.airK??1)*1.3):0;Fw(e,ft,qe.domElement.height*.5/Math.tan(ft.fov*Math.PI/360),f*q(-.22,.15,i.eye.clone().normalize().dot(i.sun)))}C1.update(e);{let i=Vt();if(i.ball&&i.deep!=="hole"){let c=Xo.copy(H.pos).sub(i.C),f=c.length(),h=i.R*i.ball*1.06;f<h&&H.pos.copy(i.C).addScaledVector(c.divideScalar(f||1),h)}}{let i=Vt().far;ns.visible=!i&&!bt.star,Vt()===k0&&(ks.update(e,Xo.copy(F.mode==="flight"?H.pos:Q).sub(k0.C).divideScalar(k0.R),H.f),k0.Waves.update(e)),vx(Vt(),qe.domElement.height*.5/Math.tan(ft.fov*Math.PI/360));{let c=1/(qe.domElement.height*.5/Math.tan(ft.fov*Math.PI/360));Jk(Vt(),e,ft,c),Ua.beat=ei.k,Ua.lamp.set(.5,.62,1).multiplyScalar(.35+1.5*ei.k),O2.visible=!i&&!bt.star}!i&&j.to===k0&&p1().catch(()=>{})}{let i=qe.domElement.height*.5/Math.tan(ft.fov*Math.PI/360);Q0.least=1.3/i}lM(Vt()),U5(e,qe.domElement.height);for(let i of Ht)i.track();let t=Math.max(F0.col.x,F0.col.y,F0.col.z),a=mv(Vt(),Q),o=Vt(),n=Math.max(0,(o.eye.length()-6371)*o.s),r=o.air?Math.exp(-n/30)*o.state.atmoK*(o.airK??1):0,s=Math.min(1,t)*(.04+.96*a),l=q(-.1,.2,o.eye.clone().normalize().dot(o.sun))*s;Ja.material.uniforms.uK.value=1-.985*Math.min(1,r*1.4)*q(-.32,.02,o.eye.clone().normalize().dot(o.sun))*q(.02,.5,s),o.deep==="out"&&(Ja.material.uniforms.uK.value*=.05),o.deep==="hole"&&(Ja.material.uniforms.uK.value=0),Ja.material.uniforms.uT.value=F.t%1e3,Ja.material.uniforms.uTw.value=r,Ja.material.uniforms.uZ.value=F.zoom;{let i=F.mode==="flight",c=o.air&&o.state.phase!=="gone"?q(o.air.km*.6,o.air.km*1.6,n):1;dy(e,H,o,c,i&&!Kt.on,qe.domElement.height*.5/Math.tan(ft.fov*Math.PI/360),Co.set(0,0,-1).applyQuaternion(ft.quaternion),a*Math.min(1,t),j.on);let f=o.air?Math.max(c,1-q(-.3,-.1,o.eye.clone().normalize().dot(o.sun))):1;Ja.material.uniforms.uDeep.value=Ea.dark*f*(1-bo),Ja.material.uniforms.uK.value*=1-.3*(Ea.glare||0)*c}eo.dirt=F.dirty?1:F.mode==="flight"?Math.min(1,H.scuff):0,eo.sunAngR=_r,eo.flare=eo.rays=(1-q(.1,.32,_r*(F.zoom>1?Math.pow(F.zoom,.8):1)))*(Se.state.phase==="gone"?Math.exp(-mw.t/2):1)*(o.far?.5:1),eo.heat=F.mode==="flight"?H.heat*.3:0;let u=Math.max(0,Co.set(0,0,-1).applyQuaternion(ft.quaternion).dot(Xo.subVectors(ka,Q).normalize()));eo.air=r,ot.k>0&&(eo.flare*=1-ot.k,eo.rays*=1-ot.k),eo.dim=o.far||Se.state.phase==="gone"?0:1,eo.hot=F.mode==="flight"&&!j.full?x0.sun*(H.inside?.6:1)*(1-ot.k):0,eo.exposure=(1-.25*r*l+.9*(1-l)*Math.exp(-n/200)*(o.air?1:o.star||o.far?0:.4))*(F.mode==="flight"?1-.42*Ga.wind:1)/(1+Math.pow(Math.min(eo.sunAngR,.06)*11*u,2)),eo.exposure+=(1-eo.exposure)*Math.max(bo,ot.as?ot.k:0),Ja.material.uniforms.uK.value*=1-.86*bo;{let i=O2.material.uniforms,c=Ja.material.uniforms;i.uK.value=c.uK.value,i.uT.value=c.uT.value,i.uTw.value=r,i.uPx.value=qe.domElement.height/844,yM(ft,c.uK.value,qe.domElement.height)}for(let i of Wa())i!==Vt()&&i.eye.length()>i.R*80||(i.Lava.update(e,qe),i.Sea.update(e,qe));if(Ae.ground&&Ae.ground.U.tDay.value){fe.Sharp||(fe.Sharp=Ez(qe,Ae.ground.U));let i=Ae.eye,c=i.length();fe.Sharp.update(fA.copy(i).divideScalar(c||1),c-Ae.R,F.sharp&&Ae.state.phase==="alive"&&!j.on&&G0(Ae))}if(F.mode==="flight"&&H.inside){let i=pm();H.dash(e,{alt:r3(H.alt),spd:j.phase==="tunnel"?"Hyper":mm(H.speed),regime:H.regime(),target:i?i.title:"",dist:i?si(bl(i)):"",burn:H.burn,heat:H.glow,ship:H,jump:j.on})}QA(e),Hb(ft,e),az()}var Mz=()=>Oe.on?Oe.S:F.mode==="flight"?Kt.S:Math.log10(fe.aim.end.orbit.dist*fe.aim.s);function Rz(e){if(zp.draw(qe,Mz(),e),fe.swap){let t=fe.swap;fe.swap=null,zp.take(qe,Mz()),t()}}function jb(){za.render(fn,hr,ft,eo,Vt()),Rz(fe.tookDt)}var Sz=0,Tz=()=>F.mode+":"+Vt().name+":"+(F.mode==="flight"?Math.floor(Math.log2(Math.max(1,H.alt))/2):0),WD={slow:0,fast:0,sum:0,n:0,wait:400,since:1e9,was:0,limit:.03,bad:new Set,rose:!1,tick(e){if(this.sum+=e,this.n++,this.since++,e>this.limit?(this.slow++,this.fast=0):(e<.019&&this.fast++,this.slow=Math.max(0,this.slow-1)),this.was&&this.since===32&&fe.scale<.75){let t=this.sum/this.n,a=this.was;if(this.was=0,a>.031&&a<.0365&&t>a*.94)return this.limit=.042,this.slow=0,fe.scale=Math.min(1,fe.scale/.7225),!0}return this.slow>40&&fe.scale>.55?(this.was=this.was||this.sum/this.n,this.since<900&&(this.wait=Math.min(12e3,this.wait*2),this.rose&&this.bad.add(Tz())),this.rose=!1,fe.scale*=.85,this.reset(),!0):this.fast>(F.paceOld?this.wait:this.bad.has(Tz())?12e3:400)&&fe.scale<1?(this.was=0,this.rose=!0,fe.scale=Math.min(1,fe.scale/.9),this.reset(),!0):(this.n>240&&(this.sum*=.5,this.n*=.5),!1)},reset(){this.slow=this.fast=this.sum=this.n=this.since=0}};function $b(e){requestAnimationFrame($b);let t=(e-Sz)/1e3||.016,a=Math.min(.05,t);Sz=e,t<.5&&!Oe.on&&WD.tick(t)&&(fe.resized=!0),fe.resized&&(fe.resized=!1,Yp()),Oe.on?Qb(a):(v3(a),jb())}function Qb(e){ub(e,innerWidth,innerHeight,qe.getPixelRatio()),sz(e),pb(qe),Rz(e)}function kz(){let e=Ae.end,t=Ae.ground,a=Ae.Deform;window.__ef={get Sharp(){return fe.Sharp},airInfo:Fs,view:yz(Vt),primeAll:Z2,fit:gm,mapInfo:Ul,Depths:Ls,SunDive:nu,Plunge:Oi,Skip:Ru,Edge:ru,Rift:jc,Storm:Vn,Feel:ap,Zoom:Kt,Veil:zp,pullBack:p3,homewards:m3,zoomBy:Ml,Shed:yu,Swift:Np,Mach:af,Wx:Ku,visit(o,n){let r=hh(Bp.find(l=>l.name===o));um(r);let s=n==="gas"?Go:n==="star"?Se:Ba;return s.raise().then(()=>(j.next=r,vm(s),JSON.stringify([s.title,r.size,r.au,r.kind])))},landfall:vm,Galaxy:yl,Exo:t3,Sys:bt,goStar:Ib,openMap:xh,mapFrame:Qb,Belt:$r,hurl:h3,Scope:V0,Star:es,Neb:As,Terra:Hf,Clock:je,timeTo:s3,Light:F0,share:mv,Sun:Eo,Comet:Js,steer:f3,noiseInfo:W3,squashInfo:Gl,squashTest:XE,renderer:qe,V3:d,THREE:Xb,eye:Q,camera:ft,WORLDS:Ht,look:Yu,here:Vt,face(o){H.q.setFromRotationMatrix(new Xb.Matrix4().lookAt(H.pos,o,H.pos.clone().sub(H.at.C).normalize())),H.snapCamera()},place(o,n,r,s=Ae){let l=new d(Math.cos(o*Math.PI/180)*Math.cos(n*Math.PI/180),Math.cos(o*Math.PI/180)*Math.sin(n*Math.PI/180),Math.sin(o*Math.PI/180)),u=s.R+s.groundAt(l)+r;H.pos.copy(s.outw(l)).multiplyScalar(u).add(s.C),H.at=s,H.landed=!1,H.speed=0,H.snapCamera()},step(o=1,n=1/60){for(let r=0;r<o;r++)v3(n)},render:jb,settle:()=>{Ht.forEach(o=>o.track()),Wa().forEach(o=>o.ground.settle())},raise:async o=>{await Ht[o].raise(),Ht[o].track(),Ht[o].ground.settle()},Ship:H,state:F,Destroy:e,Earth:t,Post:za,fx:eo,world:fn,front:hr,setMode:wr,auto:Er,go:xm,Jump:j,Nav:Qu,Skyfall:kc,Trails:Cr,Ice:Tu,Storms:Vl,Sound:yt,makeSound:yb,sunPos:ka,fire:(o,n)=>Vt().end.Weapons[o](n||Vt().eye.clone().normalize()),fireFromShip:wm,Deform:a,info:()=>({alt:H.alt,spd:H.speed,regime:H.regime(),auto:H.auto,landed:H.landed,patches:Vt().ground.stats.patches,building:Vt().ground.stats.building,phase:Vt().state.phase,integ:Vt().state.integ,vis:za.vis})}}async function KD(){let e=0,t=9,a=()=>{ee("bar").firstElementChild.style.width=++e/t*100+"%"};try{rM({renderer:qe,scene:fn,end:VR,warm:r=>_A(r)});let o=Promise.all([Ae.raise(a),G5(a),H.init(a),mM()]),[{cloud:n}]=await o;fn.add(...Ae.lamps),za.ring=Bs.Front,za.bendShip=r=>H.bendAt(r),za.shadeShip=r=>F.mode!=="flight"||H.inside||V0.z>1.25||Kt.S>2?!1:(H.bendAt(r),!0),za.init(qe,n),Yp()}catch(o){ee("loadMsg").textContent="Could not start: "+o.message,console.error(o);return}lz(),vz(),wr("flight"),Q.copy(H.camPos),Ht.forEach(o=>o.track()),Ae.ground.settle(),ee("hud").hidden=!1,ee("load").style.opacity=0,setTimeout(()=>ee("load").hidden=!0,900),kz(),window.__ef.warm=new Promise(o=>setTimeout(()=>Y2(Ae).catch(n=>console.warn("ground",n)).then(()=>X2(Ae,!0)).catch(n=>console.warn("warm-up",n)).then(()=>{Ae.fit=Ae.kitted=!0,o()}),600)),window.__ef.warm.then(()=>{new wh.TextureLoader().load("assets/milkyway.webp",o=>{o.generateMipmaps=!1,o.minFilter=wh.LinearFilter,o.wrapS=wh.RepeatWrapping,Ja.material.uniforms.tMw.value=fe.milky=o}),Qp||setTimeout(()=>xb().then(()=>d0.raise()).catch(()=>{}).then(Z2),1500)}),Qp||requestAnimationFrame($b)}KD();
