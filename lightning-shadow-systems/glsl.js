// Shared shader code: scene description, ray tracing, distance fields, BRDFs, shadow-map helpers.
// Every technique in techniques.js is compiled as COMMON + lighting code + shadow code + MAIN.
const NP = 48;
const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler3D;
precision highp samplerCube; precision highp sampler2DShadow; precision highp usampler2D;
#define PI 3.14159265
layout(std140) uniform Scene { vec4 pA[${NP}]; vec4 pB[${NP}]; vec4 pC[${NP}]; vec4 pD[${NP}]; };
`;

const VS_FULL = `#version 300 es
void main(){ vec2 p=vec2((gl_VertexID<<1)&2, gl_VertexID&2); gl_Position=vec4(p*2.-1.,0.,1.); }`;

const COMMON = HEAD + `
uniform int uN, uFrame, uView, uLT, uCasc;
uniform float uTime, uLS, uAmb, uBias, uNB, uDist, uAcc, uFoc, uNear, uFar, uSpin, uCone;
uniform float uP[6], uQ[6];
uniform vec2 uRes;
uniform vec3 uCam, uL, uLP, uLD, uLC, uZen, uHor, uGrd, uSunG, uBB0, uBB1, uRt, uUp, uFw, uLB, uPrbP;
uniform vec3 uSH[9];
uniform mat4 uVP, uIVP, uLM[4], uRM, uIRM;
uniform vec4 uLR[4], uLW[4], uRW;
uniform vec4 uSplit;
uniform vec4 uBA[24], uBB[24];
uniform float uFlash;
uniform sampler2D tAlb,tNrm,tVtx,tDep,tSM,tMom,tPrev,tFlux,tRN,tMask,tLm,tMir,tP0,tP1,tP2,tLi;
uniform sampler2DShadow tSMC;
uniform samplerCube tCube,tEnv,tPrb;
uniform sampler3D tSDF,tVox;

float sat(float x){return clamp(x,0.,1.);}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
uint seed;
float rnd(){ seed=seed*747796405u+2891336453u; uint w=((seed>>((seed>>28u)+4u))^seed)*277803737u; w=(w>>22u)^w; return float(w)*2.3283064e-10; }
vec2 vogel(int i,int n,float r){ float a=float(i)*2.39996323+r*6.2831853; return sqrt((float(i)+.5)/float(n))*vec2(cos(a),sin(a)); }
void basis(vec3 n,out vec3 t,out vec3 b){ float s=n.z>=0.?1.:-1.,a=-1./(s+n.z),c=n.x*n.y*a; t=vec3(1.+s*n.x*n.x*a,s*c,-s*n.x); b=vec3(c,s+n.y*n.y*a,-n.y); }
vec3 cosDir(vec3 n,vec2 r){ vec3 t,b; basis(n,t,b); float a=6.2831853*r.x,q=sqrt(r.y); return normalize(t*cos(a)*q+b*sin(a)*q+n*sqrt(max(0.,1.-r.y))); }
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*vn(p); p=p*2.03+17.1; a*=.5; } return s; }

// ---------- sky ----------
vec3 sky(vec3 d){ vec3 c=mix(uHor,uZen,sqrt(sat(d.y))); c=mix(c,uGrd,smoothstep(0.,-.25,d.y)); float s=max(dot(d,uL),0.); return c+uSunG*(pow(s,8.)*.2+pow(s,90.)*.8); }
vec3 hemi(vec3 n){ return mix(uGrd,mix(uZen,uHor,.45),n.y*.5+.5); }

// ---------- scene primitives: 0 box, 1 sphere, 2 cylinder, 3 capsule, 4 ring ----------
vec3 ry(vec3 p,float a){ float c=cos(a),s=sin(a); return vec3(c*p.x-s*p.z,p.y,s*p.x+c*p.z); }
float sdP(int i,vec3 p){ vec4 A=pA[i],B=pB[i]; int ty=int(A.w); vec3 q=p-A.xyz;
 if(ty==0){ q=abs(ry(q,B.w))-B.xyz; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.); }
 if(ty==1) return length(q)-B.x;
 if(ty==2){ vec2 d=vec2(length(q.xz)-B.x,abs(q.y)-B.y); return min(max(d.x,d.y),0.)+length(max(d,0.)); }
 if(ty==3){ vec3 ba=B.xyz-A.xyz; return length(q-ba*sat(dot(q,ba)/dot(ba,ba)))-B.w; }
 q=ry(q,B.w); return length(vec2(length(q.xy)-B.x,q.z))-B.y; }
vec3 nrmP(int i,vec3 p){ vec4 A=pA[i],B=pB[i]; int ty=int(A.w); vec3 q=p-A.xyz;
 if(ty==0){ q=ry(q,B.w); vec3 d=abs(q)-B.xyz; vec3 n=d.x>d.y&&d.x>d.z?vec3(sign(q.x),0,0):d.y>d.z?vec3(0,sign(q.y),0):vec3(0,0,sign(q.z)); return ry(n,-B.w); }
 if(ty==1) return normalize(q);
 if(ty==2) return abs(q.y)-B.y>length(q.xz)-B.x?vec3(0,sign(q.y),0):normalize(vec3(q.x,0,q.z));
 if(ty==3){ vec3 ba=B.xyz-A.xyz; return normalize(q-ba*sat(dot(q,ba)/dot(ba,ba))); }
 q=ry(q,B.w); vec2 c=normalize(q.xy)*B.x; return ry(normalize(vec3(q.xy-c,q.z)),-B.w); }
float iT(int i,vec3 ro,vec3 rd){ vec4 A=pA[i],B=pB[i]; int ty=int(A.w); vec3 o=ro-A.xyz,d=rd;
 if(ty==0){ if(B.w!=0.){o=ry(o,B.w);d=ry(d,B.w);} d+=vec3(lessThan(abs(d),vec3(1e-6)))*1e-6; vec3 m=1./d,k=abs(m)*B.xyz,a=-m*o-k,b=-m*o+k; float tn=max(max(a.x,a.y),a.z),tf=min(min(b.x,b.y),b.z); if(tn>tf||tf<0.)return -1.; return tn>0.?tn:tf; }
 if(ty==1){ float b=dot(o,d),c=dot(o,o)-B.x*B.x,h=b*b-c; if(h<0.)return -1.; h=sqrt(h); return -b-h>0.?-b-h:-b+h; }
 if(ty==2){ float a=dot(d.xz,d.xz)+1e-9,b=dot(o.xz,d.xz),c=dot(o.xz,o.xz)-B.x*B.x,h=b*b-a*c; if(h<0.)return -1.; h=sqrt(h); float t=(-b-h)/a; if(t>0.&&abs(o.y+t*d.y)<B.y)return t; if(abs(d.y)<1e-5)return -1.; t=(-sign(d.y)*B.y-o.y)/d.y; vec2 e=o.xz+d.xz*t; return t>0.&&dot(e,e)<B.x*B.x?t:-1.; }
 if(ty==3){ vec3 ba=B.xyz-A.xyz; float r=B.w,baba=dot(ba,ba),bard=dot(ba,d),baoa=dot(ba,o),rdoa=dot(d,o),oaoa=dot(o,o); float a=baba-bard*bard,b=baba*rdoa-baoa*bard,c=baba*oaoa-baoa*baoa-r*r*baba,h=b*b-a*c; if(h<0.)return -1.; float t=(-b-sqrt(h))/max(a,1e-6),y=baoa+t*bard; if(y>0.&&y<baba)return t; vec3 oc=y<=0.?o:o-ba; b=dot(d,oc); c=dot(oc,oc)-r*r; h=b*b-c; return h>0.?-b-sqrt(h):-1.; }
 float R=B.x+B.y+.02,b=dot(o,d),h=b*b-dot(o,o)+R*R; if(h<0.)return -1.; h=sqrt(h); if(-b+h<0.)return -1.;
 float t=max(-b-h,0.),te=-b+h; o=ry(o,B.w); d=ry(d,B.w);
 for(int k=0;k<40;k++){ vec3 q=o+d*t; float s=length(vec2(length(q.xy)-B.x,q.z))-B.y; if(s<.002)return max(t,1e-3); t+=s; if(t>te)break; } return -1.; }
float trace(vec3 ro,vec3 rd,float tm,out int id){ id=-1; for(int i=0;i<uN;i++){ float t=iT(i,ro,rd); if(t>1e-3&&t<tm){tm=t;id=i;} } return tm; }
float occ(vec3 ro,vec3 rd,float tm){ for(int i=0;i<uN;i++){ if(pD[i].y>0.)continue; float t=iT(i,ro,rd); if(t>1e-3&&t<tm)return 0.; } return 1.; }
vec3 occ3(vec3 ro,vec3 rd,float tm){ vec3 v=vec3(1); for(int i=0;i<uN;i++){ if(pD[i].y>0.)continue; float t=iT(i,ro,rd); if(t>1e-3&&t<tm){ if(pD[i].z>0.) v*=pC[i].rgb*pC[i].rgb; else return vec3(0); } } return v; }
// patterns: 1 = paving, 2 = brick
vec3 albedo(int i,vec3 p,vec3 n){ vec3 c=pC[i].rgb; float pt=pD[i].w;
 if(pt==1.&&n.y>.5){ vec2 q=p.xz; vec2 f=abs(fract(q)-.5); float e=max(f.x,f.y); c*=mix(.9,1.03,h21(floor(q)))*mix(1.,.72,smoothstep(.478,.492,e)); }
 if(pt==3.) c*=mix(.65,1.3,h21(floor(p.xz*46.+p.y*3.)));
 if(pt==2.){ vec2 q=abs(n.x)>.5?p.zy:p.xy; q*=vec2(1.6,3.2); q.x+=mod(floor(q.y),2.)*.5; vec2 f=abs(fract(q)-.5); c*=mix(.84,1.04,h21(floor(q)+3.))*mix(1.,.78,smoothstep(.45,.475,max(f.x*1.02,f.y))); }
 return c; }

// ---------- surface + key light ----------
struct G{ vec3 p,n,v,alb,l,lc,em; float ro,me,ld,nz,z; int id; vec2 px,uv; };
void key(vec3 p,out vec3 l,out vec3 c,out float d){
 if(uLT==0){ l=uL;c=uLC;d=1e3;return; }
 vec3 q=uLP-p; d=length(q); l=q/d; c=uLC/(d*d+.15);
 if(uLT==2) c*=smoothstep(uCone,mix(uCone,1.,.25),dot(-l,uLD)); }
float lin(float z){ return 2.*uNear*uFar/(uFar+uNear-(2.*z-1.)*(uFar-uNear)); }
vec3 wp(vec2 uv){ vec4 q=uIVP*vec4(vec3(uv,textureLod(tDep,uv,0.).r)*2.-1.,1.); return q.xyz/q.w; }
vec3 proj(vec3 p){ vec4 q=uVP*vec4(p,1.); return vec3(q.xy/q.w*.5+.5,q.w); }

// ---------- BRDFs. All return f * pi * n.l, so a white Lambert surface facing the light returns 1 ----------
vec3 F0(G g){ return mix(vec3(.04),g.alb,g.me); }
vec3 schlick(vec3 f,float c){ return f+(1.-f)*pow(1.-sat(c),5.); }
float Dggx(float nh,float a){ float a2=a*a,d=nh*nh*(a2-1.)+1.; return a2/(d*d); }
float Vsm(float nl,float nv,float a){ float a2=a*a; return .5/(nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2)+1e-5); }
vec3 ggx(G g,vec3 L){ float nl=dot(g.n,L); if(nl<=0.)return vec3(0); vec3 H=normalize(L+g.v); float nv=max(dot(g.n,g.v),1e-3),a=max(g.ro*g.ro,.003); vec3 F=schlick(F0(g),dot(L,H)); return (g.alb*(1.-g.me)*(1.-F)+F*min(Dggx(sat(dot(g.n,H)),a)*Vsm(nl,nv,a),80.))*nl; }
vec2 envB(float ro,float nv){ vec4 r=ro*vec4(-1,-.0275,-.572,.022)+vec4(1,.0425,1.04,-.04); float a=min(r.x*r.x,exp2(-9.28*nv))*r.x+r.y; return vec2(-1.04,1.04)*a+r.zw; }
vec3 envF(G g){ vec2 b=envB(g.ro,max(dot(g.n,g.v),0.)); return F0(g)*b.x+b.y; }
vec3 amb(G g){ return g.alb*(1.-g.me*.7)*hemi(g.n)*uAmb; }
vec3 ambP(G g){ vec3 r=reflect(-g.v,g.n); return (g.alb*(1.-g.me)*hemi(g.n)+envF(g)*mix(sky(r),hemi(r),g.ro))*uAmb; }
vec3 hitRad(int id,vec3 p,vec3 n){ vec3 l,c;float d; key(p,l,c,d); float v=max(dot(n,l),0.); if(v>0.) v*=occ(p+n*.01,l,d); vec3 a=albedo(id,p,n); return a*(c*v+hemi(n)*uAmb*.25)+pC[id].rgb*pD[id].y; }

// ---------- shadow-map helpers ----------
vec3 lproj(int c,vec3 p){ vec4 q=uLM[c]*vec4(p,1.); vec3 s=q.xyz/q.w; if(uDist>0.) s.xy/=1.-uDist+uDist*length(s.xy); return s*.5+.5; }
// ground size of one map texel; a radially bent map has bigger texels toward its edge
float tw(int c,vec3 p){ if(uDist<=0.)return uLW[c].z; vec4 q=uLM[c]*vec4(p,1.); float f=1.-uDist+uDist*length(q.xy); return uLW[c].z*f*f/(1.-uDist); }
vec3 toS(G g,int c){ float nl=max(dot(g.n,g.l),0.); vec3 s=lproj(c,g.p+g.n*uNB*tw(c,g.p)*1.5*sqrt(1.-nl*nl)); s.z-=uBias/uLW[c].y; return s; }
// wide blurs need the lookup lifted off the surface by the blur radius (r, in texels), or the surface shadows itself
vec3 toSr(G g,int c,float r){ float nl=max(dot(g.n,g.l),0.); vec3 s=lproj(c,g.p+g.n*min(tw(c,g.p)*(uNB*.75+.8*r),.4)*sqrt(1.-nl*nl)); s.z-=uBias/uLW[c].y; return s; }
float sm(int c,vec2 uv){ return textureLod(tSM,uLR[c].xy+clamp(uv,vec2(.001),vec2(.999))*uLR[c].zw,0.).r; }
bool inS(vec3 s){ return all(lessThan(abs(s.xy-.5),vec2(.5)))&&s.z<1.; }
float cmp(int c,vec3 s){ return !inS(s)||s.z<=sm(c,s.xy)?1.:0.; }
float tap(int c,vec3 s){ if(!inS(s))return 1.; return textureLod(tSMC,vec3(uLR[c].xy+clamp(s.xy,vec2(.002),vec2(.998))*uLR[c].zw,s.z),0.); }
float px1(int c){ return 1./(float(textureSize(tSM,0).x)*uLR[c].z); }
float texel(int c){ return uLW[c].z/uLW[c].x; }
float vpcf(int c,vec3 s,float r,int n,float nz){ float v=0.; for(int i=0;i<n;i++) v+=tap(c,vec3(s.xy+vogel(i,n,nz)*r,s.z)); return v/float(n); }
float rtHard(G g){ if(dot(g.n,g.l)<=0.)return 0.; return occ(g.p+g.n*.012,g.l,g.ld); }
vec3 softDir(G g,vec2 r){ vec3 t,b; basis(g.l,t,b); float a=6.2831853*r.x,q=sqrt(r.y)*uLS; if(uLT!=0) q=q*4./max(g.ld,.3); return normalize(g.l+(t*cos(a)+b*sin(a))*q); }
float sdf(vec3 p){ vec3 u=(p-uBB0)/(uBB1-uBB0); vec3 c=clamp(u,0.,1.); return textureLod(tSDF,c,0.).r+length((u-c)*(uBB1-uBB0)); }
vec4 voxS(vec3 p,float lod){ vec3 u=(p-uBB0)/(uBB1-uBB0); if(any(greaterThan(abs(u-.5),vec3(.5))))return vec4(0); return textureLod(tVox,u,lod); }
float voxW(){ return (uBB1.x-uBB0.x)/64.; }
vec4 cone(vec3 o,vec3 d,float ap,float tm){ vec4 a=vec4(0); float w=voxW(),t=w*1.5; for(int i=0;i<34;i++){ float r=max(w,2.*ap*t); vec4 s=voxS(o+d*t,log2(r/w)); s=min(s*1.0,vec4(20,20,20,1)); a+=(1.-a.a)*s; t+=r*.55; if(a.a>.97||t>tm)break; } return a; }
`;

const NO_PRE = `void pre(inout G g){}`;
const NO_LOVER = `vec3 lover(vec3 c,vec3 ro,vec3 rd,float t,G g){return c;}`;
const NO_SOVER = `vec3 sover(vec3 c,vec3 ro,vec3 rd,float t,G g){return c;}`;

const MAIN = `
layout(location=0) out vec4 o;
void main(){
 vec2 px=gl_FragCoord.xy,uv=px/uRes; seed=uint(px.x)*1973u+uint(px.y)*9277u+uint(uFrame)*26699u*uint(uAcc)+1u; rnd();
 float z=texelFetch(tDep,ivec2(px),0).r; vec4 q=uIVP*vec4(vec3(uv,z)*2.-1.,1.); vec3 p=q.xyz/q.w,rd=normalize(p-uCam),col; float t=1e3;
 G g; g.px=px; g.uv=uv; g.nz=ign(px+5.588238*float(uFrame%64)*uAcc); g.id=-1; g.p=p; g.v=-rd; g.n=vec3(0,1,0); g.l=uL; g.lc=vec3(0); g.ld=1e3; g.z=1e3;
 if(z<1.){ vec4 a=texelFetch(tAlb,ivec2(px),0),n=texelFetch(tNrm,ivec2(px),0); int id=int(a.a*255.+.5); g.id=id; g.alb=uView==2?vec3(.72):a.rgb*a.rgb; g.n=normalize(n.xyz); g.ro=pC[id].w; g.me=uView==2?0.:pD[id].x; g.em=pC[id].rgb*pD[id].y; g.z=dot(p-uCam,uFw); t=length(p-uCam);
  pre(g); key(g.p,g.l,g.lc,g.ld);
  vec3 sh=shadow(g);
  if(pD[id].z>0.) g.em+=g.alb*uLC*(uLT==0?.35:.02);
  if(uView==1) col=sh*mix(.25,1.,step(0.,dot(g.n,g.l)))*.8;
  else if(uView==3) col=pow(g.n*.5+.5,vec3(2.2));
  else if(uView==5) col=dot(g.n,g.l)>0.?sh*sat(dot(g.n,g.l))*(uLT==2?smoothstep(uCone,mix(uCone,1.,.25),dot(-g.l,uLD)):1.):vec3(1);
  else if(uView==4) col=vec3(pow(sat(g.z/40.),1.2));
  else col=shade(g,sh);
 } else { col=sky(rd); if(uLT==0) col+=uLC*smoothstep(.9992,.9996,dot(rd,uL))*4.; if(uView==1||uView>2) col=vec3(uView==5?1.:.12); }
 if(uView==0||uView==2){
  if(uLT>0){ vec3 lq=uLP-uCam; float tt=dot(lq,rd); float d=length(lq-rd*tt); if(tt<t&&tt>0.) col+=uLC*.04*(smoothstep(.13,.1,d)+.012/(d*d*9.+.05)*.4); }
  col=lover(col,uCam,rd,t,g); col=sover(col,uCam,rd,t,g); }
 if(!(dot(col,col)<1e9)) col=vec3(0);
 o=vec4(min(col,vec3(60)),1);
}`;

// ---------- geometry passes ----------
const VS_G = HEAD + `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in float aI;
uniform mat4 uVP; uniform vec3 uCam,uL,uLP,uLC,uLD,uZen,uGrd; uniform int uLT; uniform float uAmb,uShin,uCone;
out vec3 vP,vN,vL; flat out int vI; invariant gl_Position;
void main(){ vP=aP; vN=aN; vI=int(aI+.5); gl_Position=uVP*vec4(aP,1.);
 vec3 l=uL,c=uLC; if(uLT>0){ vec3 q=uLP-aP; float d=length(q); l=q/d; c=uLC/(d*d+.15); if(uLT==2) c*=smoothstep(uCone,1.,dot(-l,uLD)); }
 vec3 h=normalize(l+normalize(uCam-aP)); float nl=max(dot(aN,l),0.); vL=c*(pC[vI].rgb*nl+.5*step(1e-4,nl)*pow(max(dot(aN,h),0.),uShin)); }`;
const COMMON_ALB = COMMON.slice(COMMON.indexOf('float h21'), COMMON.indexOf('float vn(')) + COMMON.slice(COMMON.indexOf('// patterns'), COMMON.indexOf('// ---------- surface'));
const FS_G = HEAD + COMMON_ALB + `
in vec3 vP,vN,vL; flat in int vI; uniform int uFlat;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
void main(){ vec3 n=normalize(vN); vec3 a=albedo(vI,vP,n); if(uFlat==1) n=normalize(cross(dFdx(vP),dFdy(vP)));
 o0=vec4(sqrt(a),float(vI)/255.); o1=vec4(n,1); o2=vec4(vL,1); }`;
const VS_D = HEAD + `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in float aI;
uniform mat4 uM; uniform int uMode; uniform float uDist; uniform vec3 uLP; out vec3 vP; out vec3 vN; flat out int vI; out float vC;
void main(){ vP=aP; vN=aN; vI=int(aI+.5); vC=1.; gl_Position=uM*vec4(aP,1.);
 if(uDist>0.) gl_Position.xy/=1.-uDist+uDist*length(gl_Position.xy);
 if(uMode>0){ vec3 q=aP-uLP; float d=length(q),s=uMode==1?1.:-1.; q/=d; vC=q.y*s; gl_Position=vec4(vec2(q.x*s,q.z)/(1.+max(q.y*s,-.6)),d/30.*2.-1.,1.); } }`;
const FS_D = HEAD + `in float vC; void main(){ if(vC<-.05) discard; }`;
const FS_CD = HEAD + `in vec3 vP; uniform vec3 uLP; out vec4 o; void main(){ o=vec4(length(vP-uLP)); }`;
const FS_RSM = HEAD + COMMON_ALB + `in vec3 vP,vN; flat in int vI; uniform vec3 uL,uLC; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
void main(){ vec3 n=normalize(vN); o0=vec4(albedo(vI,vP,n)*uLC,1); o1=vec4(n,gl_FragCoord.z); }`;
const FS_FWD = HEAD + COMMON_ALB + `in vec3 vP,vN; flat in int vI; uniform vec3 uL,uLC,uZen,uHor,uGrd,uLP; uniform float uAmb,uClip; uniform int uLT; uniform mat4 uSMM; uniform sampler2D tSM; uniform vec4 uSMR; out vec4 o;
void main(){ if(vP.y<uClip) discard; vec3 n=normalize(vN),l=uL,c=uLC; if(uLT>0){ vec3 q=uLP-vP; float d=length(q); l=q/d; c=uLC/(d*d+.15);} vec3 s=(uSMM*vec4(vP+n*.05,1.)).xyz*.5+.5; float v=1.; if(uSMR.z>0.) v=step(s.z-.004,texture(tSM,uSMR.xy+s.xy*uSMR.zw).r);
 o=vec4(albedo(vI,vP,n)*(c*max(dot(n,l),0.)*v+mix(uGrd,mix(uZen,uHor,.45),n.y*.5+.5)*uAmb)+pC[vI].rgb*pD[vI].y,1); }`;
const FS_SKY = COMMON + `uniform mat4 uIV2; out vec4 o; void main(){ vec4 q=uIV2*vec4(gl_FragCoord.xy/uRes*2.-1.,1.,1.); o=vec4(sky(normalize(q.xyz/q.w-uPrbP)),1); }`;
// stencil shadow volumes and flattened planar shadows
const VS_V = `#version 300 es
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; uniform mat4 uVP; uniform vec3 uL,uLP; uniform int uLT,uMode; uniform float uExt; invariant gl_Position;
void main(){ vec3 l=uLT==0?uL:normalize(uLP-aP); vec3 p=aP;
 if(uMode==1){ p=aP-l*(aP.y/max(l.y,.05)); p.y=.002; }
 else if(dot(aN,uLT==0?uL:uLP-aP)<=0.) p-=l*uExt;
 gl_Position=uVP*vec4(p,1.); }`;
const FS_ONE = `#version 300 es
precision highp float; uniform vec4 uCol; out vec4 o; void main(){ o=uCol; }`;

// ---------- image passes ----------
const FS_MOM = HEAD + `uniform sampler2D tSM; uniform vec2 uRes; uniform vec4 uSMR; uniform int uMode; uniform float uC; out vec4 o;
void main(){ float d=0.; vec4 s=vec4(0); vec2 uv=gl_FragCoord.xy/uRes,e=.25/uRes; if(uMode==1){ o=vec4(textureLod(tSM,uSMR.xy+uv*uSMR.zw,0.).r); return; }
 for(int i=0;i<4;i++){ d=textureLod(tSM,uSMR.xy+(uv+e*(vec2(i&1,i>>1)*2.-1.))*uSMR.zw,0.).r;
  if(uMode==0) s+=vec4(d,d*d,0,0); else if(uMode==2){ float a=exp(uC*(2.*d-1.)),b=-exp(-uC*(2.*d-1.)); s+=vec4(a,a*a,b,b*b); } else { float q=d*d; s+=vec4(d,q,q*d,q*q); } } o=s*.25; }`;
const FS_BLUR = HEAD + `uniform sampler2D tSrc; uniform vec2 uDir; uniform vec2 uRes; uniform int uMode; uniform float uR,uC; out vec4 o;
void main(){ vec2 uv=gl_FragCoord.xy/uRes; vec4 s=vec4(0); float w=0.; vec4 c0=textureLod(tSrc,uv,0.); float e=0.; for(int i=-7;i<=7;i++){ float x=float(i)/7.,k=exp(-x*x*2.5); vec4 v=textureLod(tSrc,uv+uDir*x*uR,0.); if(uMode==1) e+=k*exp(clamp(uC*(v.r-c0.r),-60.,60.)); else s+=v*k; w+=k; } o=uMode==1?vec4(c0.r+log(e/w)/uC):s/w; }`;
const FS_SDF = COMMON + `uniform float uSl; uniform vec3 uDim; out vec4 o; void main(){ vec3 p=mix(uBB0,uBB1,vec3(gl_FragCoord.xy,uSl)/uDim); float d=1e3; for(int i=0;i<uN;i++){ if(pD[i].y>0.)continue; d=min(d,sdP(i,p)-(int(pA[i].w)==0?max(0.,.12-min(pB[i].x,min(pB[i].y,pB[i].z))):0.)); } o=vec4(d); }`;
const FS_VOX = COMMON + `uniform float uSl; uniform vec3 uDim; out vec4 o; void main(){ vec3 p=mix(uBB0,uBB1,vec3(gl_FragCoord.xy,uSl)/uDim); float d=1e3; int id=0; for(int i=0;i<uN;i++){ float s=sdP(i,p); if(s<d){d=s;id=i;} }
 if(d>voxW()*.5){ o=vec4(0); return; } vec3 n=nrmP(id,p); if(d<-voxW()){ o=vec4(0,0,0,1); return; } o=vec4(min(hitRad(id,p-n*(d-.01),n),vec3(20)),1); }`;
const FS_ENV = COMMON + `uniform mat3 uFace; uniform float uRo; out vec4 o; void main(){ vec3 n=normalize(uFace*vec3(gl_FragCoord.xy/uRes*2.-1.,1.)),t,b; basis(n,t,b); vec3 s=vec3(0); float w=0.,a=uRo*uRo; for(int i=0;i<48;i++){ vec2 r=vec2((float(i)+.5)/48.,fract(float(i)*.618034)); float c=sqrt((1.-r.x)/(1.+(a*a-1.)*r.x)),q=sqrt(1.-c*c),f=6.2831853*r.y; vec3 h=t*cos(f)*q+b*sin(f)*q+n*c,l=reflect(-n,h); float nl=dot(n,l); if(nl>0.){ s+=sky(l)*nl; w+=nl; } } o=vec4(s/w,1); }`;
const FS_LM = COMMON + `out vec4 o; void main(){ ivec2 px=ivec2(gl_FragCoord.xy); ivec2 tl=px/48; int k=tl.y*16+tl.x,id=k/6,f=k%6; if(id>=uN||int(pA[id].w)!=0) discard;
 seed=uint(px.x)*1973u+uint(px.y)*9277u+uint(uFrame)*26699u; rnd(); vec2 u=(vec2(px-tl*48)+vec2(rnd(),rnd()))/48.*2.-1.; u=clamp(u*48./46.,-1.,1.);
 float s=(f&1)==0?1.:-1.; vec3 q,n; if(f<2){q=vec3(s,u);n=vec3(s,0,0);} else if(f<4){q=vec3(u.x,s,u.y);n=vec3(0,s,0);} else {q=vec3(u,s);n=vec3(0,0,s);}
 vec3 p=pA[id].xyz+ry(q*pB[id].xyz,-pB[id].w); n=ry(n,-pB[id].w); p+=n*.012;
 G g; g.n=n; g.p=p; key(p,g.l,g.lc,g.ld); g.l=uLB; vec3 d=softDir(g,vec2(rnd(),rnd())); float v=occ(p,d,g.ld);
 vec3 e=vec3(0),thr=vec3(1),ro=p; d=cosDir(n,vec2(rnd(),rnd())); for(int b=0;b<2;b++){ int h; float t=trace(ro,d,60.,h); if(h<0){ e+=thr*sky(d)*uAmb; break; } vec3 hp=ro+d*t,hn=nrmP(h,hp); vec3 l,c;float ld; key(hp,l,c,ld); l=uLB; float nl=max(dot(hn,l),0.); vec3 al=albedo(h,hp,hn); if(nl>0.) nl*=occ(hp+hn*.01,l,ld); e+=thr*(pC[h].rgb*pD[h].y+al*c*nl); thr*=al; ro=hp+hn*.01; d=cosDir(hn,vec2(rnd(),rnd())); }
 o=vec4(min(e,vec3(12)),v); }`;
const PG = [10, 5, 10];
const FS_PROBE = COMMON + `layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; void main(){ ivec2 px=ivec2(gl_FragCoord.xy); vec3 c=vec3(px.x%10,px.y,px.x/10); vec3 p=mix(uBB0,uBB1,(c+.5)/vec3(10,5,10));
 seed=uint(px.x)*1973u+uint(px.y)*9277u+uint(uFrame)*26699u; rnd(); vec4 R=vec4(0),Gg=vec4(0),B=vec4(0); float a0=rnd(),b0=rnd(); const int M=40;
 for(int i=0;i<M;i++){ float y=1.-2.*(float(i)+b0)/float(M),r=sqrt(max(0.,1.-y*y)),f=(float(i)+a0)*2.39996323; vec3 d=vec3(cos(f)*r,y,sin(f)*r); int h; float t=trace(p,d,60.,h); vec3 e; if(h<0) e=sky(d)*uAmb; else { vec3 hp=p+d*t,hn=nrmP(h,hp); e=dot(hn,d)>0.?vec3(0):hitRad(h,hp,hn); }
  vec4 s=vec4(.282095,.488603*d); R+=e.r*s; Gg+=e.g*s; B+=e.b*s; } float k=12.56637/float(M); o0=R*k;o1=Gg*k;o2=B*k; }`;
const FS_COPY = HEAD + `uniform sampler2D tSrc; uniform vec2 uRes; out vec4 o; void main(){ o=min(textureLod(tSrc,gl_FragCoord.xy/uRes,0.),vec4(30)); }`;
const FS_POST = HEAD + `uniform sampler2D tHdr,tBl,tDep,tSM,tMom,tFlux; uniform samplerCube tCube; uniform vec2 uRes,uORes; uniform sampler2D tLu; uniform float uExp,uBloom,uThr,uGod,uTime,uAsp,uFlare,uAE,uKey; uniform vec2 uLX; float EX=1.; uniform int uTM,uIns; uniform vec3 uSunUV; uniform vec4 uIR,uSMR; uniform vec4 uSide; out vec4 o;
vec3 aces(vec3 v){ v=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*v; vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.432951)+.238081; return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/b),0.,1.); }
vec3 agx(vec3 v){ v=mat3(.842479,.0423282,.0423757,.0784336,.8784686,.0784336,.0792237,.0791661,.879143)*v; v=clamp((log2(max(v,1e-10))+12.47393)/16.5,0.,1.); vec3 x2=v*v,x4=x2*x2; v=15.5*x4*x2-40.14*x4*v+31.96*x4-6.868*x2*v+.4298*x2+.1191*v-.00232; v=mat3(1.196879,-.0528969,-.0529716,-.0980209,1.151903,-.0980434,-.0990297,-.0989612,1.151074)*v; return pow(clamp(v,0.,1.),vec3(2.2)); }
vec3 uc(vec3 x){ return (x*(.15*x+.05)+.004)/(x*(.15*x+.5)+.06)-.0666667; }
vec3 tm(vec3 c){ c*=uExp*EX; if(uTM==1) c=c/(1.+c); else if(uTM==2) c=c*(1.+c/16.)/(1.+c); else if(uTM==3) c=uc(c*2.)/uc(vec3(11.2)); else if(uTM==4) c=agx(c); else if(uTM==5) c=clamp(c,0.,1.); else c=aces(c*1.15); return pow(clamp(c,0.,1.),vec3(1./2.2)); }
vec3 H(vec2 uv){ return textureLod(tHdr,uv,0.).rgb; }
void main(){ vec2 uv=gl_FragCoord.xy/uORes,e=1./uRes; bool on=uv.x>=uSide.x&&uv.x<uSide.y;
 if(on&&(uAE>0.||uLX.x+uLX.y>0.)){ float av=textureLod(tLu,vec2(.5),8.).r; if(uAE>0.) EX=mix(1.,clamp(uKey/exp(av),.08,12.),uAE); if(uLX.x+uLX.y>0.){ float b=0.; for(int i=0;i<12;i++){ float a=float(i)*2.4,r=sqrt(float(i)+.5)*.022; b+=textureLod(tLu,uv+vec2(cos(a),sin(a))*r,3.5).r; } b=b/12.-av; EX*=exp(-b*(b>0.?uLX.y:uLX.x)*.85); } }
 vec3 m=tm(H(uv)),a=tm(H(uv+e*vec2(-.5,-.5))),b=tm(H(uv+e*vec2(.5,-.5))),c=tm(H(uv+e*vec2(-.5,.5))),d=tm(H(uv+e*vec2(.5,.5))); const vec3 L=vec3(.3,.59,.11); float la=dot(a,L),lb=dot(b,L),lc=dot(c,L),ld=dot(d,L),lm=dot(m,L),mn=min(lm,min(min(la,lb),min(lc,ld))),mx=max(lm,max(max(la,lb),max(lc,ld)));
 vec3 col=m; if(mx-mn>max(.03,mx*.1)){ vec2 g=vec2((lc+ld)-(la+lb),(la+lc)-(lb+ld)); g/=min(abs(g.x),abs(g.y))+.03; g=clamp(g,-6.,6.)*e; vec3 A=.5*(tm(H(uv+g*(1./3.-.5)))+tm(H(uv+g*(2./3.-.5)))),B=A*.5+.25*(tm(H(uv-g*.5))+tm(H(uv+g*.5))); float l=dot(B,L); col=l<mn||l>mx?A:B; }
 if(on&&(uBloom>0.||uGod>0.||uFlare>0.)){ vec3 h=H(uv); if(uBloom>0.){ vec3 s=vec3(0); for(int l=0;l<6;l++){ vec2 q=.6*exp2(float(l))/vec2(textureSize(tBl,0)); s+=(textureLod(tBl,uv+q,float(l)).rgb+textureLod(tBl,uv-q,float(l)).rgb+textureLod(tBl,uv+q*vec2(1,-1),float(l)).rgb+textureLod(tBl,uv-q*vec2(1,-1),float(l)).rgb)*.25; } h+=s*uBloom*.16; }
  if(uFlare>0.){ vec2 f=1.-uv,g=(.5-f)*.42; vec3 s=vec3(0); for(int i=0;i<6;i++){ vec2 q=f+g*float(i)*(i%2==0?1.:-.8); float w=pow(max(1.-length(.5-q)/.72,0.),3.); vec3 k=.5+.5*cos(float(i)*1.3+vec3(0,2.1,4.2)); s+=vec3(textureLod(tBl,q+g*.02,1.5).r,textureLod(tBl,q,1.5).g,textureLod(tBl,q-g*.02,1.5).b)*k*w; } vec2 d=normalize(g+1e-5)*.44; vec2 q=f+d*vec2(uORes.y/uORes.x,1.); s+=textureLod(tBl,q,2.5).rgb*pow(max(1.-abs(length(.5-uv)-.42)*6.,0.),2.)*vec3(.6,.8,1.2); h+=s*uFlare*.9; }
  if(uGod>0.&&uSunUV.z>0.){ vec2 dl=(uSunUV.xy-uv)/60.; vec2 q=uv+dl*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))); vec3 s=vec3(0); float w=1.; for(int i=0;i<60;i++){ if(all(lessThan(abs(q-.5),vec2(.5)))&&textureLod(tDep,q,0.).r>=1.) s+=min(H(q),vec3(9))*w; w*=.965; q+=dl; } h+=s*uGod*.012; }
  col=tm(h); }
 vec2 iq=(gl_FragCoord.xy-uIR.xy)/uIR.zw; if(uIns>0&&all(greaterThan(iq,vec2(-.012)))&&all(lessThan(iq,vec2(1.012)))){ vec2 q=clamp(iq,0.,1.); float v=0.; vec3 k=vec3(0);
  if(uIns==1){ v=textureLod(tSM,uSMR.xy+q*uSMR.zw,0.).r; k=vec3(v>=1.?.95:smoothstep(.15,.85,v)*.85); } else if(uIns==2){ vec2 f=vec2(q.x*6.2831,(q.y-.5)*3.14159); v=textureLod(tCube,vec3(cos(f.x)*cos(f.y),sin(f.y),sin(f.x)*cos(f.y)),0.).r; k=vec3(clamp(v/12.,0.,1.)); } else if(uIns==3){ vec4 r=textureLod(tMom,q,0.); k=vec3(smoothstep(.15,.85,r.r)); } else k=pow(textureLod(tFlux,q,0.).rgb*.3,vec3(.45));
  if(any(lessThan(iq,vec2(0)))||any(greaterThan(iq,vec2(1)))) k=vec3(1); col=k; }
 o=vec4(col,1); }`;
