// GLSL, assembled per system. KIND picks the geometry, SHADE the light model, SHADOW the self-shadow method, BLEND the coverage method.
const GL={
head:`#version 300 es
precision highp float;precision highp int;precision highp sampler2D;precision highp sampler3D;
#define PI 3.14159265
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float hash3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vnoise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hash3(i),hash3(i+vec3(1,0,0)),f.x),mix(hash3(i+vec3(0,1,0)),hash3(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash3(i+vec3(0,0,1)),hash3(i+vec3(1,0,1)),f.x),mix(hash3(i+vec3(0,1,1)),hash3(i+vec3(1,1,1)),f.x),f.y),f.z);}
`,
// the bust turns above the neck and stays still below it
skin:`uniform mat4 uH,uHi;uniform vec2 uNeck;
vec3 toWorld(vec3 p){return mix(p,(uH*vec4(p,1.)).xyz,smoothstep(uNeck.x,uNeck.y,p.y));}
vec3 dirWorld(vec3 d,float y){return normalize(mix(d,mat3(uH)*d,smoothstep(uNeck.x,uNeck.y,y)));}
vec3 toRest(vec3 p){return mix(p,(uHi*vec4(p,1.)).xyz,smoothstep(uNeck.x,uNeck.y,p.y));}
uniform sampler3D uSdf;uniform vec3 uSO,uSS;
float sdf(vec3 rest){return (texture(uSdf,(rest-uSO)/uSS).r*255.-127.)/127.*.6;}
`,
light:`uniform vec3 uKey,uRim,uKeyC,uRimC,uEye,uSkyT,uSkyB;uniform float uFill;
vec3 fin(vec3 c){c*=1.05;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);return pow(clamp(c,0.,1.),vec3(1./2.2));}
vec3 amb(vec3 n){return mix(uSkyB,uSkyT,n.y*.5+.5);}
`,
// how much hair lies between a point and the key light
shadow:`uniform mat4 uLV;uniform sampler2D uBodyZ,uHairZ,uOp0,uOp1;uniform sampler3D uVox;uniform vec3 uVO,uVS;uniform float uOpac;
const float LR=9.;
float bodyVis(vec3 s,float bias){float z=s.z*LR-bias,v=0.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 q=(s.xy+vec2(x,y)*.0021)*1024.-.5,f=fract(q);ivec2 i=ivec2(floor(q));vec4 d=vec4(texelFetch(uBodyZ,i,0).r,texelFetch(uBodyZ,i+ivec2(1,0),0).r,texelFetch(uBodyZ,i+ivec2(0,1),0).r,texelFetch(uBodyZ,i+ivec2(1),0).r)*LR;d=step(vec4(z),d);v+=mix(mix(d.x,d.y,f.x),mix(d.z,d.w,f.x),f.y);}return v/9.;}
float hairDepth(vec3 P,vec3 s){
#if SHADOW==0
 return 0.;
#elif SHADOW==1
 return step(texture(uHairZ,s.xy).r*LR+.05,s.z*LR)*2.2;
#elif SHADOW==2
 float d=0.;const vec2 px=vec2(2.4/1024.);for(int i=0;i<9;i++)d+=max(0.,s.z*LR-texture(uHairZ,s.xy+(vec2(i%3,i/3)-1.)*px).r*LR);return d/9.*4.6;
#elif SHADOW==3
 vec2 m=vec2(0);vec2 px=vec2(2./1024.);for(int x=-2;x<3;x++)for(int y=-2;y<3;y++)m+=texture(uHairZ,s.xy+vec2(x,y)*px).rg;m/=25.;float d=s.z*LR-m.x*LR-.02,v=max((m.y-m.x*m.x)*LR*LR,.0008);float p=d<=0.?1.:v/(v+d*d);return -log(max(smoothstep(.12,1.,p),.09));
#elif SHADOW==4
 float z=clamp((s.z*LR-2.6)/4.4,0.,1.)*4.;vec4 v=texture(uOp0,s.xy);float a=z<1.?mix(0.,v.x,z):z<2.?mix(v.x,v.y,z-1.):z<3.?mix(v.y,v.z,z-2.):mix(v.z,v.w,z-3.);return a*uOpac;
#elif SHADOW==5
 float a=0.;const vec2 px=vec2(2.2/1024.);for(int i=0;i<9;i++){vec2 q=s.xy+(vec2(i%3,i/3)-1.)*px;float d=s.z*LR-texture(uHairZ,q).r*LR;vec4 v=texture(uOp0,q);a+=d<=0.?0.:d<.05?mix(0.,v.x,d/.05):d<.15?mix(v.x,v.y,(d-.05)/.1):d<.4?mix(v.y,v.z,(d-.15)/.25):mix(v.z,v.w,min(1.,(d-.4)/.8));}return a/9.*uOpac;
#elif SHADOW==6
 float zn=clamp((s.z*LR-2.4)/4.6,0.,1.),d=zn*2.*PI;vec4 a=texture(uOp0,s.xy),b=texture(uOp1,s.xy);float o=a.x*.5*zn+(a.y*sin(d)+a.z*(1.-cos(d)))/(2.*PI)+(a.w*sin(2.*d)+b.x*(1.-cos(2.*d)))/(4.*PI)+(b.y*sin(3.*d)+b.z*(1.-cos(3.*d)))/(6.*PI);return max(0.,o)*uOpac;
#else
 float o=0.,t=.06;for(int i=0;i<11;i++){vec3 q=(P+uKey*t-uVO)/uVS;o+=texture(uVox,q).a*.14;t+=.13;}return o*4.2;
#endif
}
vec3 ls(vec3 P){vec4 p=uLV*vec4(P,1.);return p.xyz*.5+.5;}
`,
strand:`uniform sampler2D uG,uF;uniform vec4 uCurl;/* radius, turns per unit, flatness, frizz */uniform vec4 uClump;/* clump, power, wisp, flyaway */uniform vec4 uLoc;/* radius, braid turns, twist turns, where a tie grips */uniform float uSingle,uTime,uCoil;
void strand(vec4 a0,vec4 a1,vec4 a2,vec4 a3,float u,out vec3 P,out vec3 T,out vec3 N,out float arc){
 float c=clamp(u*a0.w,0.,.9999)*64.;int i=int(c);float f=c-float(i);ivec3 g=ivec3(a1.xyz+.5);vec3 w=vec3(a2.xy,1.-a2.x-a2.y);if(uSingle>.5)w=vec3(1,0,0);
 vec4 p0=texelFetch(uG,ivec2(i,g.x),0);vec3 q0=texelFetch(uG,ivec2(i+1,g.x),0).xyz;vec3 pg=mix(p0.xyz,q0,f),d=(q0-p0.xyz)*w.x;P=pg*w.x;
 if(w.x<.999){vec3 a=texelFetch(uG,ivec2(i,g.y),0).xyz,b=texelFetch(uG,ivec2(i+1,g.y),0).xyz;P+=mix(a,b,f)*w.y;d+=(b-a)*w.y;a=texelFetch(uG,ivec2(i,g.z),0).xyz;b=texelFetch(uG,ivec2(i+1,g.z),0).xyz;P+=mix(a,b,f)*w.z;d+=(b-a)*w.z;}
 N=normalize(mix(texelFetch(uF,ivec2(i,g.x),0).xyz,texelFetch(uF,ivec2(i+1,g.x),0).xyz,f));arc=u*a0.w*p0.w;T=normalize(d+1e-6);N=normalize(N-T*dot(N,T));vec3 B=cross(T,N);
 float fly=step(1.-uClump.w,a2.w),s=u*(1.-fly*.75);
 float cl=uClump.x*pow(s,uClump.y);if(uSingle>.5&&uLoc.x<=0.)cl=max(cl,.92*pow(s,.6));
 vec3 off=mat3(uH)*a0.xyz;float free=1.;if(uLoc.w>0.){free=1.-smoothstep(0.,uLoc.w,u*a0.w);float q=a2.w*6.2832;off=off*free+(N*cos(q)+B*sin(q))*sqrt(a2.z)*.03*(1.-free);cl*=free;}
 if(uLoc.x>0.){float ph=a2.w*6.2832,r=sqrt(a2.z),k=smoothstep(0.,.11,u),b=floor(fract(a2.z*17.)*3.)*2.0944+arc*uLoc.y*6.2832;vec2 o=vec2(cos(ph+arc*uLoc.z*6.2832),sin(ph+arc*uLoc.z*6.2832))*r*uLoc.x;if(uLoc.y>0.)o=o*.62+vec2(sin(b*2.)*.55,sin(b))*uLoc.x*.95;o*=1.-.35*u;P=mix(P+off*.5,pg+N*o.x+B*o.y,k);
 }else P=mix(P+off,pg+off*.12,cl);
 P+=mat3(uH)*a3.xyz*uClump.z*smoothstep(0.,.45,s)*(1.-cl)*free;
 if(uCoil>0.){/* tight coils: separate at the root, locked in step further out, some skip a turn, some reverse their winding */
  float h1=fract(a1.w*91.7),h2=fract(a2.z*37.3),own=fract(a2.w*13.7)-.5,lock=smoothstep(.03,.34,u),L=p0.w,k=uCurl.y*6.2832,s0=L*(.3+.5*h1),x=arc-s0,sw=step(.45,fract(a1.w*17.1)),ax=sqrt(x*x+.0004);
  float s1=L*(.35+.5*h2),sk=step(fract(a2.w*5.3),.22),g=smoothstep(s1,s1+.9/uCurl.y,arc),bump=4.*g*(1.-g)*sk,a=(a1.w+own*(1.-lock))*6.2832+k*mix(arc,ax,sw)-6.2832*g*sk,sg=mix(1.,x/ax,sw);
  float r=uCurl.x*smoothstep(0.,.1,u)*(.75+.5*h1)*mix(1.,mix(.3,1.,smoothstep(0.,.5/uCurl.y,abs(x))),sw)*(1.+bump*1.1)*(1.-.25*(1.-lock));vec2 o=vec2(cos(a),sin(a));P+=r*(o.x*N+o.y*B);T=normalize(T+r*k*sg*(-o.y*N+o.x*B));
 }else if(uCurl.x>0.){float ph=a1.w*6.2832+a2.z*.9,r=uCurl.x*smoothstep(0.,.28,u)*(.65+.7*a1.w)*(1.+fly*.8),k=uCurl.y*(.85+.3*a1.w)*6.2832,a=ph+arc*k;P+=r*(cos(a)*N*mix(.45,1.,uCurl.z)+sin(a)*B);T=normalize(T+r*k*(-sin(a)*N*mix(.45,1.,uCurl.z)+cos(a)*B));}
 float z=uCurl.w*u*(1.+fly*5.);P+=z*(sin(arc*9.+a2.z*43.)*N+sin(arc*7.+a2.w*61.)*B);T=normalize(T+z*(9.*cos(arc*9.+a2.z*43.)*N+7.*cos(arc*7.+a2.w*61.)*B));
 // keep blended strands outside the skin
 vec3 r=toRest(P);float sd=sdf(r);if(sd<.012){float e=.05;vec3 g=vec3(sdf(r+vec3(e,0,0)),sdf(r+vec3(0,e,0)),sdf(r+vec3(0,0,e)))-sd;P+=dirWorld(normalize(g+1e-5),r.y)*min(.012-sd,.12)*smoothstep(0.,.08,u);}
}
`,
hairVS:`uniform mat4 uVP;uniform vec2 uPix;/* world size of a pixel at unit distance, smallest width in pixels */uniform float uWidth,uSegs,uHull;

#ifdef FETCH
layout(location=5)in vec3 aId;uniform sampler2D uS;
#else
layout(location=0)in vec4 a0;layout(location=1)in vec4 a1;layout(location=2)in vec4 a2;layout(location=3)in vec4 a3;layout(location=4)in vec4 a4;
#endif
out vec3 vP,vT,vN;out vec4 vA;/* u, across, random, tone */out vec4 vB;/* coverage, arc, atlas column, occlusion */flat out float vId;
void main(){vec3 P,T,N;float arc;vId=float(gl_InstanceID);
#ifdef FETCH
 int sid=int(aId.x+.5)*4;ivec2 sq=ivec2(sid%1024,sid/1024);vec4 a0=texelFetch(uS,sq,0),a1=texelFetch(uS,sq+ivec2(1,0),0),a2=texelFetch(uS,sq+ivec2(2,0),0),a3=texelFetch(uS,sq+ivec2(3,0),0),a4=vec4(aId.y,aId.z,0,0);vId=aId.x;
#endif
#if KIND==0 /* camera-facing ribbon */
 float u=float(gl_VertexID>>1)/uSegs,x=float(gl_VertexID&1)*2.-1.;strand(a0,a1,a2,a3,u,P,T,N,arc);vec3 V=uEye-P;float d=length(V);V/=d;vec3 S=normalize(cross(T,V));float w0=uWidth*(.75+.5*a2.z)*mix(1.,.4,u*u*u)*smoothstep(-.02,.04,u),w=max(w0,uPix.x*d*uPix.y);P+=S*x*w*.5;vB=vec4(min(1.,w0/w*1.5),arc,0,0);vA=vec4(u,x,a2.z,a3.w);
#elif KIND==1 /* one-pixel line */
 float u=float(gl_VertexID)/uSegs;strand(a0,a1,a2,a3,u,P,T,N,arc);vB=vec4(1,arc,0,0);vA=vec4(u,0,a2.z,a3.w);
#elif KIND==2 /* card: three points across, slightly bowed */
 int rw=gl_VertexID/3;float x=float(gl_VertexID%3)-1.,u=float(rw)/uSegs;strand(a0,a1,a2,a3,u,P,T,N,arc);vec3 B=cross(T,N);float ti=a4.z;vec3 S=B*cos(ti)+N*sin(ti),M=N*cos(ti)-B*sin(ti);float w=a4.x*uWidth*mix(.75,1.,smoothstep(0.,.2,u))*mix(1.,.72,u*u);P+=S*x*w*.5+M*(.012+a4.w*.02+a2.z*.022+(1.-x*x)*w*.13);N=normalize(M+S*x*.45);vB=vec4(1,arc,a4.y,0);vA=vec4(u,x,a2.z,a3.w);
#elif KIND==3||KIND==4 /* tube round the hair: 3 = lock, closed; 4 = open sleeve with strand texture */
 int R=int(RING);int rw=gl_VertexID/(R+1);float az=float(gl_VertexID%(R+1))/float(R),u=float(rw)/uSegs;strand(a0,a1,a2,a3,u,P,T,N,arc);vec3 B=cross(T,N);float a=az*6.2832+a2.z*6.,cs=cos(az*6.2832),sn=sin(az*6.2832);
 float w=uWidth*a4.x*(KIND==3?smoothstep(-.12,.16,u)*pow(max(0.,1.-u*u*u),.75):smoothstep(-.1,.12,u)*(1.-.35*u))+uHull;P+=(B*cs+N*sn*.55)*w*.5+N*w*.12;N=normalize(B*cs*.6+N*sn+1e-4);vB=vec4(1,arc,a4.y,0);vA=vec4(u,az*2.-1.,a2.z,a3.w);
#elif KIND==5 /* particles */
 float u=(float(gl_VertexID)+a2.z)/uSegs;strand(a0,a1,a2,a3,min(u,1.),P,T,N,arc);float d=length(uEye-P);gl_PointSize=clamp(uWidth*(1.-.4*u)/(uPix.x*d),1.,40.);vB=vec4(1,arc,0,0);vA=vec4(u,0,a2.z,a3.w);
#elif KIND==6 /* Gaussian: a stretched blob covering one length of hair */
 float u=(a4.x+.5)/uSegs;strand(a0,a1,a2,a3,u,P,T,N,arc);vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vec3 V=normalize(uEye-P),S=normalize(cross(T,V)),L=normalize(cross(V,S));float lt=max(abs(dot(L,T)),.15);P+=S*q.x*uWidth*2.4+L*q.y*a4.y*2.2*lt;vB=vec4(q,arc,0);vA=vec4(u,0,a2.z,a3.w);
#endif
 vP=P;vT=T;vN=N;vec3 r=toRest(P);vB.w=smoothstep(-.02,.42,sdf(r))*.75+.25;gl_Position=uVP*vec4(P,1.);
}`,
shadeFn:`uniform vec3 uCol,uTip;uniform vec4 uMat;/* roughness, wet, tone spread, specular */uniform sampler2D uLut;
float gAA=0.;uniform float uAgg;
float gau(float b,float x){return exp(-.5*x*x/(b*b))/(2.5066*b);}
float fres(float c){c=clamp(1.-c,0.,1.);float c2=c*c;return .0465+.9535*c2*c2*c;}
vec3 multi(vec3 T,vec3 V,vec3 L,vec3 C,float vis){vec3 f=normalize(V-T*dot(V,T)+1e-4);float w=clamp((dot(f,L)+1.)*.25,0.,1.);float lum=max(dot(C,vec3(.3,.59,.11)),1e-3);return pow(C,vec3(.64))*pow(C/lum,vec3(clamp(1.-vis,0.,1.)*.8))*w*.36;}
float bes(float x){float s=1.,v=1.;x=x*x*.25;for(int i=1;i<9;i++){v*=x/float(i*i);s+=v;}return s;}
float lbes(float x){return x>10.?x+.5*(-log(6.2832)+log(1./x)+1./(8.*x)):log(bes(x));}
float Mdeon(float si,float so,float ci,float co,float v){float a=ci*co/v,b=si*so/v;return v<=.1?exp(lbes(a)-b-1./v+.6931+log(1./(2.*v))):exp(-b)*bes(a)/((1.-exp(-2./v))*exp(1./v)*v);}
float logis(float x,float s){x=abs(x);float e=exp(-x/s);return e/(s*(1.+e)*(1.+e));}
// light scattered toward the eye by one hair, per unit of light arriving
vec3 fibre(vec3 T,vec3 N,vec3 V,vec3 L,vec3 C,float h,float rnd,float arc,float vis,float tau){
 float sl=clamp(dot(T,L),-1.,1.),sv=clamp(dot(T,V),-1.,1.),cl=sqrt(1.-sl*sl),cv=sqrt(1.-sv*sv),cd=cos(.5*abs(asin(sv)-asin(sl)));
 vec3 Lp=L-sl*T,Vp=V-sv*T;float cp=clamp(dot(Lp,Vp)*inversesqrt(dot(Lp,Lp)*dot(Vp,Vp)+1e-4),-1.,1.),ch=sqrt(clamp(.5+.5*cp,0.,1.)),B=uMat.x*uMat.x*1.15+.03+.07*gAA,sp=uMat.w;
#if SHADE==1 /* Lambert plus a round highlight, as if hair were cloth */
 vec3 H=normalize(L+V);return C*max(dot(N,L),0.)*.62+sp*.16*pow(max(dot(N,H),0.),28.)*step(0.,dot(N,L));
#elif SHADE==2 /* Kajiya-Kay */
 return C*cl*.34+sp*.2*pow(max(cl*cv-sl*sv,0.),mix(120.,24.,uMat.x));
#elif SHADE==3 /* Scheuermann: two shifted highlights */
 float j=(rnd-.5)*.16;vec3 H=normalize(L+V),T1=normalize(T+N*(-.09+j)),T2=normalize(T+N*(.13+j));float a=dot(T1,H),b=dot(T2,H);float s1=smoothstep(-1.,0.,a)*pow(sqrt(max(0.,1.-a*a)),mix(420.,70.,uMat.x)),s2=smoothstep(-1.,0.,b)*pow(sqrt(max(0.,1.-b*b)),mix(90.,18.,uMat.x));
 return C*clamp(mix(.25,1.,dot(N,L)),0.,1.)*.46+sp*(s1*.2+s2*.55*sqrt(C)*(.35+rnd));
#elif SHADE==4 /* Marschner: R, TT and TRT from a table of the round-fibre integral */
 vec4 t=texture(uLut,vec2(acos(cp)/PI,cd));float th=sl+sv;vec3 A=-log(max(C,vec3(.002)))*.42;vec3 r=vec3(gau(B,th+.12)*t.x)*sp+gau(B*.5,th-.06)*t.y*exp(-A*t.w*1.05)+gau(B*2.,th-.18)*t.z*exp(-A*3.1)*sp;return r*cl*.9+multi(T,V,L,C,vis);
#elif SHADE==5||SHADE==7||SHADE==11||SHADE==9 /* Karis' closed forms, reused by four models below */
 float al=.07,nn=1.19/cd+.36*cd;
#if SHADE==9 /* oval fibre that twists along its length */
 float tw=arc*5.+rnd*6.28,ec=mix(.62,1.5,.5+.5*sin(tw));cp=clamp(cos(acos(cp)*ec),-1.,1.);ch=sqrt(clamp(.5+.5*cp,0.,1.));
#endif
 float Rr=gau(B*1.414*ch+.004,sl+sv+al*2.*(ch*sqrt(max(0.,1.-sv*sv))+al*sv))*.25*ch*fres(sqrt(clamp(.5+.5*dot(V,L),0.,1.)));
 float a=1./nn,hh=ch*(1.+a*(.6-.8*cp)),f=fres(cd*sqrt(max(0.,1.-hh*hh)));vec3 Tt=pow(C,vec3(.5*sqrt(max(0.,1.-hh*hh*a*a))/cd));vec3 TT=gau(B*.5,sl+sv-al)*exp(-3.65*cp-3.98)*(1.-f)*(1.-f)*Tt;
 f=fres(cd*.5);vec3 TRT=gau(B*2.,sl+sv-al*4.)*exp(17.*cp-16.78)*(1.-f)*(1.-f)*f*pow(C,vec3(.8/cd));
#if SHADE==11 /* wave optics: the smooth lobe breaks into fine coloured grains */
 vec3 gr=vec3(vnoise(vec3(arc*26.+rnd*90.,h*5.,cp*30.+sv*14.)),vnoise(vec3(arc*29.+rnd*90.,h*5.6,cp*33.+sv*14.)+7.),vnoise(vec3(arc*32.+rnd*90.,h*6.2,cp*36.+sv*14.)+13.));gr=mix(pow(gr,vec3(3.))*4.2,vec3(1),clamp(gAA*1.3,0.,.8));Rr*=1.;vec3 q=vec3(Rr)*gr*1.5;return (q*sp+TT*mix(vec3(1),gr,.35)+TRT*gr*sp)*PI*1.05+multi(T,V,L,C,vis);
#elif SHADE==7 /* dual scattering: light through n hairs widens and takes colour, and nearby hairs bounce it back */
 float n=tau*2.1,sf=B*B*(1.+n*.7);vec3 af=mix(pow(C,vec3(.42)),vec3(1),.12),Tf=pow(af,vec3(n))*exp(-n*.1),ab=.06+pow(C,vec3(.72))*.5;vec3 Ab=ab*af*af/(1.-af*af*.92);float w=smoothstep(0.,1.2,n);
 vec3 dir=(vec3(Rr)*sp+TT+TRT*sp)*PI*1.05*exp(-tau),sc=Tf*(gau(sqrt(sf)+B,sl+sv)*.09*(.35+.65*(1.-ch)))*w,back=Ab*gau(sqrt(sf)+.22,sl+sv)*cl*.17*(exp(-tau)+Tf*w);return dir+sc+back+multi(T,V,L,C,exp(-tau*.6))*.55*exp(-tau*.35);
#else
 return (vec3(Rr)*sp+TT+TRT*sp)*PI*1.05+multi(T,V,L,C,vis);
#endif
#elif SHADE==6 /* near-field principled hair: each ray through the fibre followed at its own offset */
 vec3 sum=vec3(0);for(int j=0;j<3;j++){float hx=clamp(float(j-1)*.62+h*.22,-.9,.9),eta=1.55,bm=clamp(uMat.x*.56+.09*gAA,.08,.9),bn=.38,q=.726*bm+.812*bm*bm+3.7*pow(bm,20.),s=.626657*(.265*bn+1.194*bn*bn+5.372*pow(bn,22.));float v0=q*q;
 float bb=5.969-.215*bn+2.532*bn*bn-10.73*bn*bn*bn+5.574*pow(bn,4.)+.245*pow(bn,5.);vec3 sg=log(max(C,vec3(.003)))/bb;sg*=sg;
 float st=sv/eta,ct=sqrt(1.-st*st),ep=sqrt(eta*eta-sv*sv)/max(cv,.05),sg2=hx/ep,cg=sqrt(max(0.,1.-sg2*sg2)),go=asin(hx),gt=asin(clamp(sg2,-1.,1.));vec3 Tr=exp(-sg*2.*cg/ct);float f=fres(cv*sqrt(1.-hx*hx));
 vec3 A0=vec3(f),A1=(1.-f)*(1.-f)*Tr,A2=A1*Tr*f,A3=A2*f*Tr/(1.-Tr*f+1e-4);float phi=acos(cp)*sign(dot(cross(Vp,Lp),T)+1e-5);
 float s1=sin(.07),c1=cos(.07),s2=sin(.14),c2=cos(.14),s4=sin(.28),c4=cos(.28);vec3 o=vec3(0);for(int p=0;p<3;p++){float so=p==0?sv*c2-cv*s2:p==1?sv*c1+cv*s1:sv*c4+cv*s4,co=sqrt(max(0.,1.-so*so)),v=p==0?v0:p==1?.25*v0:4.*v0;float d=phi-(2.*float(p)*gt-2.*go+float(p)*PI);d=mod(d+PI,2.*PI)-PI;o+=Mdeon(sl,so,cl,co,max(v,.004))*(p==0?A0*sp:p==1?A1:A2*sp)*logis(d,s);}
 o+=Mdeon(sl,sv,cl,cv,4.*v0)*A3/(2.*PI);sum+=o/3.;}return sum*cl*1.25+multi(T,V,L,C,vis)*.9;
#elif SHADE==8 /* Sadeghi: the three lobes and a glint, each with its own colour, width and strength */
 float th=sl+sv;vec3 r=vec3(1.,.97,.92)*gau(B*1.1,th+.1)*(.07*ch)*sp;r+=mix(C,vec3(1.,.55,.3),.25)*gau(B*.7,th-.05)*exp(-3.*(cp+1.))*.22;vec3 k=pow(C,vec3(.55));r+=k*gau(B*2.1,th-.2)*ch*.16*sp;float g=exp(-pow((acos(cp)-(.55+.5*rnd))/.16,2.));r+=k*g*gau(B*1.4,th-.2)*.55*sp;return r*1.2+multi(T,V,L,C,vis);
#elif SHADE==10 /* fur: a second cylinder, the medulla, inside the fibre scatters light sideways */
 float th=sl+sv,med=.72;vec4 t=texture(uLut,vec2(acos(cp)/PI,cd));vec3 A=-log(max(C,vec3(.004)))*.3;vec3 r=vec3(gau(B,th+.1)*t.x)*sp*.9+(1.-med)*gau(B*.5,th-.05)*t.y*exp(-A*t.w)+(1.-med)*gau(B*2.,th-.15)*t.z*exp(-A*3.)*sp;vec3 mc=pow(C,vec3(.55));r+=med*mc*gau(.42,th)*(.16+.1*ch)*exp(-A*.7);r+=med*mc*gau(.6,th)*.05;return r*cl*.95+multi(T,V,L,C,vis)*1.15;
#elif SHADE==13 /* thick hair: one drawn strand answers for a whole bundle */
 float th=sl+sv,n=max(1.,sqrt(uAgg)),rho=.55,bw=sqrt(B*B+(n-1.)*.006),ph=acos(cp);vec3 aF=mix(pow(C,vec3(.34)),vec3(1),.06)*.97,aB=pow(C,vec3(.7))*.42,A=pow(aF,vec3((n-1.)*.5));
 vec3 q=A*gau(bw,th+.1)*(.03+.05*ch)*sp+A*aF*(gau(bw,th-.05)*gau(.55,PI-ph)*.16+.035);
 vec3 se=.6*aF*(1.-pow(aF,vec3(2.*n)))/(1.-aF*aF+1e-3);q+=aB*(1.+se)*gau(bw+.16,th)*smoothstep(-.3,.35,cp)*.11;
 float ps=(1.-rho)*(1.-max(cp,0.)),pm=(1.-rho)*.2;vec3 Sm=cp>0.?ps*aF+vec3(1.-pm-ps):vec3(1.-pm);return q*Sm*cl*1.5+multi(T,V,L,C,vis);
#elif SHADE==14 /* microfacets: GGX facets on scales tilted along an oval fibre, summed round its visible side */
 vec3 H=normalize(L+V),n0=normalize(H-T*dot(H,T)+1e-4),b0=cross(T,n0);float al2=pow(clamp(uMat.x*uMat.x*1.3+.05+.1*gAA,.05,.9),2.),R=0.,oval=.75+.35*sin(arc*5.+rnd*6.28);
 for(int i=-3;i<4;i++){float g=float(i)*.36;vec3 m=normalize(n0*cos(g)*oval+b0*sin(g));m=normalize(m*.9976+T*.0698);float nl=dot(m,L),nv=dot(m,V);if(nl<=0.||nv<=0.)continue;float nh=dot(m,H),e=nh*nh*(al2-1.)+1.,D=al2/(PI*e*e),G=2.*nl*nv/(nl*sqrt(al2+(1.-al2)*nv*nv)+nv*sqrt(al2+(1.-al2)*nl*nl)+1e-4);R+=D*G*fres(dot(V,H))/(4.*nl*nv+1e-3)*nl*cos(g)*.36;}
 float nn=1.19/cd+.36*cd,a=1./nn,hh=ch*(1.+a*(.6-.8*cp)),f=fres(cd*sqrt(max(0.,1.-hh*hh))),sh=.07*ch;vec3 q=vec3(R*.5)*sp+gau(B*.5+.03*ch,sl+sv-sh)*exp(-3.65*cp-3.98)*(1.-f)*(1.-f)*pow(C,vec3(.5/cd))*PI;f=fres(cd*.5);q+=gau(B*2.,sl+sv-4.*sh)*exp(17.*cp-16.78)*(1.-f)*(1.-f)*f*pow(C,vec3(.8/cd))*PI*sp;return q+multi(T,V,L,C,vis);
#elif SHADE==12 /* cel */
 float d=dot(N,L)*.5+.5;d*=mix(.55,1.,vis);float hl=step(.982,cl*cv-sl*sv-abs(fract(h*2.+rnd)-.5)*.016)*step(.3,dot(N,V));return C*(d>.62?.62:d>.38?.36:.17)+hl*mix(C,vec3(1),.72)*.42;
#else
 return C*.5;
#endif
}
vec3 hairLit(vec3 P,vec3 T,vec3 N,vec3 C,float h,float rnd,float arc,float ao){vec3 V=normalize(uEye-P);
#if SHADE==0
 return C;
#endif
 vec3 s=ls(P);float tau=hairDepth(P,s),bv=mix(.06,1.,bodyVis(s,.07)),vis=exp(-tau)*bv;
#if SHADE==12
 vis=step(.32,vis);return fibre(T,N,V,uKey,C,h,rnd,arc,vis,tau)*uKeyC*.52+C*.12;
#else
 vec3 c=fibre(T,N,V,uKey,C,h,rnd,arc,vis,tau)*uKeyC*max(vis,.0);
#if SHADE==7
 c=fibre(T,N,V,uKey,C,h,rnd,arc,1.,tau)*uKeyC*bv;
#endif
 float rv=smoothstep(-.42,.3,dot(N,uRim))*ao*ao;c+=fibre(T,N,V,uRim,C,h,rnd,arc,rv,.35)*uRimC*rv;
 vec3 F=normalize(N+V*.6);c+=pow(C,vec3(.8))*amb(F)*ao*ao*uFill*.62;return c;
#endif
}
uniform vec3 uPalW,uPalK;
vec3 tone(float u,float t,float arc){float g=floor(t*.5+.001);t-=g*2.;vec3 c=g<.5?mix(uCol,uTip,smoothstep(.25,.95,u)):g<1.5?uPalW:uPalK;c*=mix(1.-uMat.z,1.+uMat.z*1.3,t);c*=mix(.62,1.,smoothstep(0.,.3,arc));return mix(c,c*c*.8+c*.12,uMat.y*.75);}
`,
hairFS:`in vec3 vP,vT,vN;in vec4 vA,vB;flat in float vId;uniform sampler2D uAtlas,uPeel;uniform vec2 uRes;uniform float uFrame,uDebug,uFade,uDist;uniform vec3 uInk;uniform mat4 uVPf;
#if BLEND==5||BLEND==9
layout(location=0)out vec4 o0;layout(location=1)out vec4 o1;
#else
out vec4 o0;
#endif
void main(){vec3 T=normalize(vT),N=normalize(vN),P=vP;float a=1.,h=vA.y,rnd=vA.z,t=vA.w,ao=vB.w;
#if KIND==0
#ifdef ROUND
 vec3 V=normalize(uEye-P),S=normalize(cross(T,V));float z=sqrt(max(0.,1.-h*h));N=normalize(S*h+cross(S,T)*z);if(dot(N,V)<0.)N=-N;ao*=.55+.45*z;gl_FragDepth=gl_FragCoord.z-z*.00012;
#else
 a=vB.x*(1.-smoothstep(.72,1.,abs(h))*.35);
#endif
#elif KIND==2||KIND==4
#if KIND==4
 vec4 x=texture(uAtlas,vec2((floor(vB.z)+fract((h*.5+.5)*1.5)*.92+.04)/8.,vA.x));
#else
 vec4 x=texture(uAtlas,vec2((vB.z+.5+h*.48)/8.,vA.x));
#endif
 a=x.r;rnd=x.g;{float g=floor(t*.5+.001)*2.;t=g+mix(t-g,x.g,.55);}ao*=.5+.5*x.b;vec3 B=normalize(cross(T,N));T=normalize(T+B*(x.a-.5)*.9);if(!gl_FrontFacing)N=-N;
#elif KIND==3
 float k=h*3.1416*2.;float n1=vnoise(vec3(h*26.+rnd*70.,vA.x*2.2,rnd*9.)),n2=vnoise(vec3(h*60.+rnd*70.,vA.x*3.,rnd*9.));vec3 B=normalize(cross(T,N));
#ifndef HULL
#if SHADE!=12
 N=normalize(N+B*(n1-.5)*1.7+B*(n2-.5)*.9);{float g=floor(t*.5+.001)*2.;t=g+mix(t-g,n1*.6+n2*.4,.6);}rnd=n2;ao*=.2+.8*smoothstep(.15,.7,n1);
#endif
#endif
#elif KIND==5
 vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);if(r>1.)discard;a=1.-smoothstep(.55,1.,r);
#elif KIND==6
 float g=exp(-dot(vB.xy,vB.xy)*2.6);a=g*.62;h=vB.x;ao=smoothstep(-.02,.42,sdf(toRest(P)))*.75+.25;
#endif
#ifdef HULL
 o0=vec4(fin(uInk),1.);return;
#endif
 if(uFade<1.&&hash(gl_FragCoord.xy+vId*.37)>uFade)discard;
#if BLEND==0
#if KIND==2||KIND==4
 if(a<.08)discard;
#endif
 a=1.;
#elif BLEND==1
 if(a<.5)discard;a=1.;
#elif BLEND==2
#if KIND==2||KIND==4
 a=clamp((a-.45)/max(fwidth(a)*1.3,.02)+.5,0.,1.);
#endif
 if(a<.05)discard;
#elif BLEND==3
 if(a<hash(gl_FragCoord.xy*1.13+vec2(vId*.618+uFrame*17.,rnd*31.+uFrame*5.)))discard;a=1.;
#elif BLEND==9
 if(a<.4)discard;a=1.;
#elif BLEND==8
 if(a<.93)discard;a=1.;
#else
 if(a<.02)discard;
#endif
#if BLEND==6
 if(gl_FragCoord.z<=texelFetch(uPeel,ivec2(gl_FragCoord.xy),0).r+.000002)discard;
#endif

#if KIND==0
 gAA=1.-vB.x*.8;
#endif
 vec3 C=tone(vA.x,t,vB.y);
#if KIND==6
 C=tone(vA.x,t,1.);
#endif
 vec3 c;if(uDebug>.5){c=uDebug<1.5?vec3(hash(vec2(vId,3.)),hash(vec2(vId,7.)),hash(vec2(vId,11.))):uDebug<2.5?T*.5+.5:uDebug<3.5?vec3(exp(-hairDepth(P,ls(P)))):uInk;c=pow(c,vec3(2.2));}else c=hairLit(P,T,N,C,h,rnd,vB.y,ao);
 c=fin(c);
#if BLEND==5
 float w=a*clamp(exp(-(length(uEye-P)-uDist)*9.),1e-3,3e3);o0=vec4(c*a*w,a);o1=vec4(a*w,0.,0.,a);
#elif BLEND==9
 {vec4 p=uVPf*vec4(P,1.),q=uVPf*vec4(P+T*.02,1.);o0=vec4(c,1.);vec2 d=(q.xy/q.w-p.xy/p.w)*uRes;o1=vec4(normalize(d+1e-6),length(uEye-P),1.);}
#elif BLEND==4||BLEND==6||KIND==6
 o0=vec4(c*a,a);
#else
 o0=vec4(c,a);
#endif
}`,
// light's view of the hair: nearest depth, then layered or Fourier opacity
opacFS:`in vec3 vP;in vec4 vA,vB;uniform sampler2D uHairZ;uniform vec2 uRes;layout(location=0)out vec4 o0;
#if SHADOW==6
layout(location=1)out vec4 o1;
#endif
const float LR=9.;void main(){float z=gl_FragCoord.z;
#ifdef FRONT
 o0=vec4(z,z*z,0,1);
#elif SHADOW==4
 float s=clamp((z*LR-2.6)/4.4,0.,1.)*4.;o0=vec4(step(s,1.),step(s,2.),step(s,3.),1.);
#elif SHADOW==6
 float d=clamp((z*LR-2.4)/4.6,0.,1.)*2.*PI;o0=vec4(2.,2.*cos(d),2.*sin(d),2.*cos(2.*d));o1=vec4(2.*sin(2.*d),2.*cos(3.*d),2.*sin(3.*d),0.);
#else
 float d=z*LR-texelFetch(uHairZ,ivec2(gl_FragCoord.xy),0).r*LR;o0=vec4(step(d,.05),step(d,.15),step(d,.4),1.);
#endif
}`,
bodyVS:`uniform mat4 uVP;uniform float uGrow,uLenS,uLayers;uniform vec3 uSway;layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in float aM;layout(location=3)in vec3 aC;layout(location=4)in vec3 aD;layout(location=5)in float aO;
out vec3 vP,vN,vR,vRN,vC,vD,vDR;out float vM,vH,vO;
void main(){vec3 p=aP;vH=0.;vDR=aD;vO=aO;
#ifdef SHELL
 vH=(float(gl_InstanceID)+1.)/uLayers;float L=uLenS*aM;vec3 d=aD+uSway*(.4+.6*vH);p+=aN*L*vH*(1.-.3*vH)+d*L*vH*vH*.85;
#endif
#ifdef OUTER
 vH=1.;p+=aN*uLenS*aM*.82;
#endif
 vR=aP;vRN=aN;vC=aC;vM=aM;vP=toWorld(p);vN=dirWorld(aN,aP.y);
#ifdef SHELL
 vD=dirWorld(normalize(aN*(1.-.5*vH)+(aD+uSway)*(.3+1.5*vH)),aP.y);
#else
 vD=dirWorld(normalize(aD+aN*.15),aP.y);
#endif
 gl_Position=uVP*vec4(vP,1.);}`,
bodyFS:`in vec3 vP,vN,vR,vRN,vC,vD,vDR;in float vM,vH,vO;out vec4 o0;uniform vec3 uSkin,uLip,uCut;uniform float uPaint,uScalp,uFox,uLenS;uniform sampler2D uFur;uniform vec2 uRes;
vec2 plane(vec3 p,vec3 n){vec3 a=abs(n);return a.y>max(a.x,a.z)?p.xz:a.x>a.z?p.zy:p.xy;}
void main(){vec3 N=normalize(vN),V=normalize(uEye-vP);
#ifndef DEPTH
 if(uFox<.5){vec2 q=vec2(max(abs(vR.x)-.95,0.),max(-vR.y-1.95,0.));if(length(q)>.52)discard;if(!gl_FrontFacing){o0=vec4(fin(uCut),1.);return;}}
 vec3 s=ls(vP+N*.02);float tau=hairDepth(vP,s),bv=bodyVis(s,.03),vis=exp(-tau*1.15)*bv;
 if(uFox>.5){vec3 c=vC*.55;vec3 T=normalize(vD);float w=max(dot(N,uKey)*.5+.5,0.);c=c*(w*w*vis*uKeyC*.42+amb(N)*uFill*.5);o0=vec4(fin(c),1.);return;}
 float n=vnoise(vR*70.)*.5+vnoise(vR*150.)*.5;vec3 Nn=normalize(N+(vec3(vnoise(vR*90.),vnoise(vR*90.+7.),vnoise(vR*90.+13.))-.5)*.07);
 vec3 al=uSkin*(.94+.12*vnoise(vR*9.));al=mix(al,al*vec3(1.06,.9,.87),vC.y*.5);al=mix(al,al*vec3(.86,.74,.72),vC.z*.5);al=mix(al,uLip,vC.x*.85);al*=mix(.95,1.03,n);float op=smoothstep(.12,.95,vO);al*=mix(vec3(.16,.05,.045),vec3(1),smoothstep(.04,.42,vO));
 float nl=dot(Nn,uKey);vec3 wrap=clamp((nl+vec3(.3,.18,.14))/(1.+vec3(.3,.18,.14)),0.,1.);wrap*=mix(vec3(vis),vec3(sqrt(vis),vis,vis),.35)*mix(vec3(.55,.42,.4),vec3(1),op);
 vec3 H=normalize(uKey+V);float nh=max(dot(Nn,H),0.),nv=max(dot(Nn,V),0.),F=.035+.5*pow(1.-max(dot(V,H),0.),5.);float ro=mix(1.,2.2,vC.x);float rop=mix(.1,1.,op);vec3 c=al*wrap*uKeyC*.335+uKeyC*vis*op*max(nl,0.)*F*(pow(nh,26.)*.9+pow(nh,90.*ro)*2.2*(.3+vC.x));
 float rl=max(dot(Nn,uRim),0.);c+=rop*uRimC*(al*rl*.26+.05*pow(max(dot(Nn,normalize(uRim+V)),0.),18.)+pow(1.-nv,4.)*.1*smoothstep(-.3,.5,dot(N,uRim)));
 float ao=mix(1.,.42,vM)*mix(.25,1.,op);c+=al*amb(Nn)*uFill*.62*ao*mix(.55,1.,exp(-tau));
 if(uScalp>0.){vec3 T=normalize(vD);vec2 q=plane(vR,vRN);float st=texture(uFur,q*1.9).r;float m=smoothstep(.12,.75,vM+(st-.5)*.5*uPaint);vec3 hc;if(uPaint>.5){vec3 dr=normalize(vDR+1e-4);float k=0.;for(int i=0;i<5;i++)k+=texture(uFur,plane(vR-dr*float(i)*.022,vRN)*1.35).r;k=smoothstep(.25,.75,k/5.);hc=hairLit(vP,T,normalize(N+(k-.5)*.5*cross(T,N)),tone(.1,k,.3)*(.35+.9*k),k*2.-1.,k,.3,.35+.45*k);}else hc=uCol*.22*(wrap*uKeyC*.3*vis+amb(N)*.3);c=mix(c,hc,m*uScalp);}
 o0=vec4(fin(c),1.);
#else
 if(uFox<.5){vec2 q=vec2(max(abs(vR.x)-.95,0.),max(-vR.y-1.95,0.));if(length(q)>.52)discard;}o0=vec4(1);
#endif
}`,
// shells: stacked copies of the skin, each keeping only the dots where a hair is still that tall
shellFS:`in vec3 vP,vN,vR,vRN,vC,vD;in float vM,vH;out vec4 o0;uniform sampler2D uFur;uniform float uDens,uFox,uLenS;uniform vec2 uRes;
vec2 plane(vec3 p,vec3 n){vec3 a=abs(n);return a.y>max(a.x,a.z)?p.xz:a.x>a.z?p.zy:p.xy;}
void main(){if(vM<.03)discard;vec4 f=texture(uFur,plane(vR,vRN)*uDens);float hgt=mix(.45,1.,f.g)*mix(.35,1.,smoothstep(0.,.5,vM));float k=1.-vH/hgt;float a=clamp((f.r-(1.-k)*.85-.06)/max(fwidth(f.r)*1.2,.05)+.5,0.,1.);if(vH<.09)a=1.;
#if BLEND==1||BLEND==0
 if(a<.5)discard;a=1.;
#elif BLEND==3
 if(a<hash(gl_FragCoord.xy+vH*77.))discard;a=1.;
#else
 if(a<.04)discard;
#endif
 vec3 C=uFox>.5?vC*(.6+.7*f.b):tone(vH*.4,f.b,.3);float ao=mix(.28,.8,vH);vec3 c=hairLit(vP,normalize(vD),normalize(vN),C,f.b*2.-1.,f.b,.3,ao)*mix(.45,1.,vH);
#if BLEND==4
 o0=vec4(fin(c)*a,a);
#else
 o0=vec4(fin(c),a);
#endif
}`,
finVS:`uniform mat4 uVP;uniform float uLenS;uniform vec3 uSway;layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in float aM;layout(location=3)in vec3 aC;layout(location=4)in vec3 aD;layout(location=5)in vec2 aUV;
out vec3 vP,vN,vC,vD;out vec2 vU;out float vM;void main(){float h=aUV.y,L=uLenS*aM;vec3 p=aP+aN*L*h*(1.-.3*h)*1.12+(aD+uSway)*L*h*h*.9;vP=toWorld(p);vN=dirWorld(aN,aP.y);vD=dirWorld(normalize(aN*(1.-.5*h)+(aD+uSway)*(.3+1.5*h)),aP.y);vC=aC;vU=aUV;vM=aM;gl_Position=uVP*vec4(vP,1.);}`,
finFS:`in vec3 vP,vN,vC,vD;in vec2 vU;in float vM;out vec4 o0;uniform sampler2D uAtlas;uniform float uFox;void main(){if(vM<.05)discard;vec3 V=normalize(uEye-vP),N=normalize(vN);float e=1.-smoothstep(.25,.55,abs(dot(N,V)));vec4 x=texture(uAtlas,vec2((3.+fract(vU.x))/8.,.1+vU.y*.88));float a=x.r*e;if(a<.3)discard;vec3 C=uFox>.5?vC*(.6+.7*x.g):tone(vU.y*.4,x.g,.3);vec3 c=hairLit(vP,normalize(vD),N,C,0.,x.g,.3,mix(.3,.75,vU.y));o0=vec4(fin(c),clamp((a-.45)/max(fwidth(a),.05)+.5,0.,1.));}`,
// fur looked up inside the pixel: walk the view ray down through a layer of hair height
reliefFS:`in vec3 vP,vN,vR,vRN,vC,vD;in float vM,vH;out vec4 o0;uniform sampler2D uFur;uniform float uDens,uFox,uLenS;uniform vec3 uEyeR;uniform vec3 uSway;in vec3 vDR;
vec2 plane(vec3 p,vec3 n){vec3 a=abs(n);return a.y>max(a.x,a.z)?p.xz:a.x>a.z?p.zy:p.xy;}
void main(){if(vM<.05)discard;float L=uLenS*vM*.82;vec3 N=normalize(vRN),top=vR+N*L,D=normalize(top-uEyeR);float dn=max(-dot(D,N),.12);vec3 lat=(D+N*dot(-D,N))/dn;float h=1.;bool hit=false;vec4 f;float j=hash(gl_FragCoord.xy)*.03;
 for(int i=0;i<34;i++){h=1.-(float(i)+j*30.)/34.;vec3 p=vR+lat*L*(1.-h)-(vDR+uSway)*L*h*h*.8;f=texture(uFur,plane(p,N)*uDens);float k=h/(mix(.45,1.,f.g));if(f.r>k*.85+.08){hit=true;break;}}
 if(!hit){if(dn<.3)discard;h=0.;}vec3 C=uFox>.5?vC*(.6+.7*f.b):tone(h*.4,f.b,.3);vec3 c=hairLit(vP-normalize(vN)*L*(1.-h),normalize(vD+normalize(vN)*.4),normalize(vN),C,f.b*2.-1.,f.b,.3,mix(.25,.75,h))*mix(.42,1.,h);o0=vec4(fin(c),1.);}`,
// a solid helmet cut from the hair's density
helmFS:`in vec3 vP,vN,vR,vRN,vC,vD,vDR;in float vM,vH;out vec4 o0;uniform float uFox,uFade;void main(){if(uFade<1.&&hash(gl_FragCoord.xy)>uFade)discard;vec3 N=normalize(vN),T=normalize(vD-N*dot(vD,N)+1e-4);vec3 q=uFox>.5?vR-vDR*dot(vR,vDR)*.8:vC;float a=vnoise(q*24.),b=vnoise(q*60.);a=smoothstep(.15,.85,a);N=normalize(N+cross(T,N)*((a-.5)*1.2+(b-.5)*.7));vec3 C=uFox>.5?vC:tone(.4,a*.6+b*.4,1.);vec3 c=hairLit(vP,T,N,C*(.55+.6*a),b*2.-1.,b,1.,(.25+.75*a)*.9);o0=vec4(fin(c),1.);}`,
// hair as a cloud: density and direction in a grid, walked by the view ray
volVS:`uniform mat4 uVP;uniform vec3 uVO,uVS;out vec3 vP;void main(){int i=gl_VertexID;vec3 c=vec3(ivec3(0x287A,0x02AF,0x31E3)>>(i)&1);vP=uVO+c*uVS;gl_Position=uVP*vec4(vP,1.);}`,
volFS:`in vec3 vP;out vec4 o0;uniform sampler3D uVoxC;uniform float uFrame,uFox;uniform vec2 uRes;
void main(){vec3 D=normalize(vP-uEye),inv=1./D,a=(uVO-uEye)*inv,b=(uVO+uVS-uEye)*inv,lo=min(a,b),hi=max(a,b);float t0=max(max(lo.x,max(lo.y,lo.z)),0.),t1=min(hi.x,min(hi.y,hi.z)),st=.05,t=t0+hash(gl_FragCoord.xy)*st;vec3 c=vec3(0);float T=1.;
 for(int i=0;i<110;i++){if(t>t1||T<.02)break;vec3 p=uEye+D*t;vec3 r=toRest(p);float s=sdf(r);if(s<-.01)break;vec4 v=texture(uVox,(p-uVO)/uVS);if(v.a>.02){vec3 dir=normalize(v.xyz*2.-1.+1e-3);vec3 q=uFox>.5?r*1.3:(texture(uVoxC,(p-uVO)/uVS).rgb-.5)*2.2;float n=vnoise(q*44.),n2=vnoise(q*83.);float k=smoothstep(.03,.4,v.a*(.45+n*1.1))*(.35+.65*smoothstep(.3,.65,n*.6+n2*.4));float al=1.-exp(-k*st*42.);if(al>.003){vec3 N=normalize(p-(uH*vec4(0,-.15,-.05,1)).xyz);vec3 l=hairLit(p,dir,N,uFox>.5?pow(texture(uVoxC,(p-uVO)/uVS).rgb,vec3(2.2))*(.6+.7*n):tone(.5,n,1.),n2*2.-1.,n2,1.,smoothstep(0.,.4,s)*.7+.3);c+=T*al*fin(l);T*=1.-al;}t+=st;}else t+=st*1.6;}
 o0=vec4(c,1.-T);}`,
eyeVS:`uniform mat4 uVP;uniform vec3 uC,uR;layout(location=0)in vec3 aP;out vec3 vP,vN,vO;void main(){vO=aP;vec3 p=uC+aP*uR*(1.+.035*smoothstep(.86,1.,aP.z));vP=toWorld(p);vN=dirWorld(normalize(aP/uR),0.);gl_Position=uVP*vec4(vP,1.);}`,
eyeFS:`in vec3 vP,vN,vO;out vec4 o0;uniform vec3 uGaze,uIris;uniform float uFox;void main(){vec3 N=normalize(vN),V=normalize(uEye-vP);vec3 s=ls(vP+N*.03);float vis=exp(-hairDepth(vP,s))*bodyVis(s,.03);vec3 o=normalize(vO);float d=acos(clamp(dot(o,normalize(uGaze)),-1.,1.));vec3 a=normalize(o-uGaze*dot(o,uGaze)+1e-4);float ang=atan(a.y,a.x);vec3 c;
 if(uFox>.5){float ir=smoothstep(1.02,.9,d),pu=smoothstep(.7,.62,d);c=mix(vec3(.012),mix(uIris*(.6+.8*vnoise(vec3(ang*7.,d*6.,1.))),vec3(.003),pu),ir);if(uIris.r>.05){float lid=max(smoothstep(.3,.36,o.y+abs(o.x+.1)*.35),smoothstep(.42,.5,-o.y+abs(o.x)*.3));c=mix(c,vec3(.03,.02,.016),lid);}}
 else{float ir=smoothstep(.47,.43,d),pu=smoothstep(.19,.165,d),fb=vnoise(vec3(ang*9.,d*9.,2.));c=mix(vec3(.72,.66,.63)*(1.-.25*smoothstep(.5,1.2,d)),uIris*(.45+1.1*fb)*mix(1.,.35,smoothstep(.36,.45,d)),ir);c=mix(c,vec3(.004),pu);c*=mix(.35,1.,smoothstep(.62,.1,o.y+.12));}
 float nl=max(dot(N,uKey),0.);vec3 H=normalize(uKey+V),H2=normalize(uRim+V);vec3 r=c*(nl*.8+.25)*uKeyC*.3*mix(.35,1.,vis)+c*amb(N)*uFill*.4*mix(.35,1.,vis);r+=uKeyC*(pow(max(dot(N,H),0.),420.)*2.6+pow(max(dot(N,H),0.),60.)*.05)*mix(.3,1.,vis)+uRimC*pow(max(dot(N,H2),0.),200.)*.3;r+=amb(reflect(-V,N))*.05;o0=vec4(fin(r),1.);}`,
faceVS:`uniform mat4 uVP;uniform vec2 uPix;uniform vec2 uFW;layout(location=0)in vec3 aA;layout(location=1)in vec3 aB;layout(location=2)in vec2 aU;out float vA;out vec3 vP,vT;void main(){vec3 A=toWorld(aA),B=toWorld(aB);float e=float(gl_VertexID>>1),x=float(gl_VertexID&1)*2.-1.;vec3 P=mix(A,B,e),T=normalize(B-A),V=uEye-P;float d=length(V);vec3 S=normalize(cross(T,V));float u=mix(aU.x,aU.x+.3334,e),w0=(aU.y>.5?uFW.y:uFW.x)*(1.-.75*u),w=max(w0,uPix.x*d);P+=S*x*w*.5;vA=w0/w;vP=P;vT=T;gl_Position=uVP*vec4(P,1.);gl_Position.z-=.0006*gl_Position.w*aU.y;}`,
faceFS:`in float vA;in vec3 vP,vT;out vec4 o0;uniform vec3 uBrow;void main(){vec3 s=ls(vP);float v=exp(-hairDepth(vP,s))*bodyVis(s,.06);float c=sqrt(max(0.,1.-pow(dot(normalize(vT),uKey),2.)));o0=vec4(fin(uBrow*(c*.3*uKeyC*v+amb(vec3(0,.3,.9))*uFill*.5)),vA);}`,
wireVS:`uniform mat4 uVP;uniform sampler2D uG,uF;layout(location=0)in vec2 a;out float vU;void main(){ivec2 t=ivec2(int(a.y+.5),int(a.x+.5));vec4 p=texelFetch(uG,t,0);vec3 n=texelFetch(uF,t,0).xyz,q=p.xyz+n*.03;vU=smoothstep(-.05,.35,dot(n,normalize(uEye-q)));gl_Position=uVP*vec4(q,1.);}`,
wireFS:`in float vU;out vec4 o0;uniform vec4 uTint;void main(){o0=vec4(uTint.rgb,uTint.a*vU);}`,
quadVS:`#version 300 es
out vec2 vU;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);vU=p;gl_Position=vec4(p*2.-1.,0.,1.);}`,
backFS:`in vec2 vU;out vec4 o0;uniform vec3 uBackA,uBackB;uniform vec2 uRes;void main(){vec2 p=vU-vec2(.5,.56);p.x*=uRes.x/uRes.y;float r=length(p*vec2(.9,.8));vec3 c=mix(uBackA,uBackB,smoothstep(.05,.95,r));c*=1.-.18*smoothstep(.35,0.,vU.y);c+=(hash(gl_FragCoord.xy)-.5)/255.;o0=vec4(c,1.);}`,
copyFS:`in vec2 vU;out vec4 o0;uniform sampler2D uT;void main(){vec4 c=texture(uT,vU);o0=vec4(c.rgb,1.);}`,
oitFS:`in vec2 vU;out vec4 o0;uniform sampler2D uT,uT2;void main(){ivec2 q=ivec2(gl_FragCoord.xy);vec4 a=texelFetch(uT,q,0);float w=texelFetch(uT2,q,0).r;if(a.a>.9999)discard;o0=vec4(a.rgb/max(w,1e-5),1.-a.a);}`,
// rebuild strands from one sample a pixel: average along each neighbour's own direction, never across depth gaps
filtFS:`in vec2 vU;out vec4 o0;uniform sampler2D uT,uT2;void main(){ivec2 q=ivec2(gl_FragCoord.xy);vec3 c=texelFetch(uT,q,0).rgb;vec4 a=texelFetch(uT2,q,0);vec3 s=vec3(0),b=vec3(0);float w=0.,wb=0.,cov=0.;
 for(int y=-3;y<4;y++)for(int x=-3;x<4;x++){vec4 n=texelFetch(uT2,q+ivec2(x,y),0);vec3 k=texelFetch(uT,q+ivec2(x,y),0).rgb;vec2 d=vec2(x,y);if(n.w<.5){float e=exp(-dot(d,d)*.7);b+=k*e;wb+=e;continue;}vec2 t=a.w>.5?normalize(n.xy*sign(dot(n.xy,a.xy)+1e-5)+a.xy):n.xy;float l=dot(d,t),r2=max(0.,dot(d,d)-l*l),e=exp(-l*l/9.-r2/.5);cov+=e;if(a.w>.5){if(abs(n.z-a.z)>.12)continue;vec3 dc=k-c;e*=exp(-dot(dc,dc)/.81);}s+=k*e;w+=e;}
 if(w<1e-4){o0=vec4(c,1.);return;}s/=w;vec3 bg=a.w>.5?(wb>0.?b/wb:s):c;o0=vec4(mix(bg,s,clamp(cov/(a.w>.5?3.4:4.8),0.,1.)),1.);}`,
taaFS:`in vec2 vU;out vec4 o0;uniform sampler2D uT,uT2;uniform float uK;void main(){ivec2 q=ivec2(gl_FragCoord.xy);vec3 c=texelFetch(uT,q,0).rgb,lo=c,hi=c;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec3 n=texelFetch(uT,q+ivec2(x,y),0).rgb;lo=min(lo,n);hi=max(hi,n);}vec3 h=clamp(texelFetch(uT2,q,0).rgb,lo,hi);o0=vec4(mix(h,c,uK),1.);}`
};
// Table for the round-fibre models: how much light leaves by each path (reflect, pass through, bounce once inside) for each angle round the hair
function marschnerTable(){const W=64,H=64,o=new Float32Array(W*H*4),N=500;for(let y=0;y<H;y++){const cd=Math.max(.06,(y+.5)/H),sd=Math.sqrt(1-cd*cd),eta=1.55,ne=Math.sqrt(eta*eta-sd*sd)/cd,acc=[0,1,2].map(()=>new Float32Array(W)),path=new Float32Array(W),pw=new Float32Array(W);
  for(let k=0;k<N;k++){const h=-1+2*(k+.5)/N,gi=Math.asin(h),gt=Math.asin(h/ne),c=cd*Math.sqrt(1-h*h),F=.0465+.9535*Math.pow(1-c,5),att=[F,(1-F)**2,(1-F)**2*F],len=2*Math.cos(gt)/Math.sqrt(1-(sd/eta)**2);
    for(let p=0;p<3;p++){let f=2*p*gt-2*gi+p*Math.PI;f=Math.abs(((f+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI);const s=[.18,.2,.24][p],c0=f/Math.PI*W;for(let x=Math.max(0,(c0-14)|0);x<Math.min(W,c0+14);x++){const d=(x+.5-c0)/W*Math.PI,g=Math.exp(-.5*d*d/(s*s))/(2.5066*s)*att[p]/N;acc[p][x]+=g;if(p===1){path[x]+=g*len;pw[x]+=g}}}}
  for(let x=0;x<W;x++){const i=(y*W+x)*4;o[i]=acc[0][x];o[i+1]=acc[1][x];o[i+2]=acc[2][x];o[i+3]=pw[x]>1e-6?path[x]/pw[x]:1.5}}return o}
// Strand texture for cards: 8 columns, dense to wispy. Red coverage, green strand id, blue depth, alpha sideways slope.
function cardAtlas(){const W=1024,H=512,cw=128,D=new Uint8Array(W*H*4),r=Rng(21);for(let i=0;i<D.length;i+=4){D[i+1]=128;D[i+2]=90;D[i+3]=128}for(let c=0;c<8;c++){const n=[70,62,54,46,40,32,13,9][c],L=[];for(let s=0;s<n;s++)L.push({x:.07+.86*r(),e:(r()-.5)*.16,w:(r()-.5)*.05,f:1+r()*2.5,p:r()*6.28,t0:r()*.05-.02,t1:c<6?.78+.24*r():.55+.45*r(),d:r(),id:r(),k:(c>5?.9:1.15)+.8*r()});L.sort((a,b)=>a.d-b.d);
    for(const s of L)for(let y=0;y<H;y++){const v=(y+.5)/H;if(v<s.t0||v>s.t1)continue;const pinch=1-.32*smooth(.35,1,v),fx=v=>.5+(s.x-.5)*(1-.32*smooth(.35,1,v))+s.e*v*v+s.w*Math.sin(v*s.f*6.28+s.p)*v,x=fx(v)*cw,sl=(fx(v+.01)-fx(v))/.01*.17*1.6,hw=s.k*(1-.72*smooth(.55,1,(v-s.t0)/(s.t1-s.t0)));for(let i=Math.max(1,Math.floor(x-hw-1));i<=Math.min(cw-2,Math.ceil(x+hw+1));i++){const a=clamp(hw+.5-Math.abs(i+.5-x));if(a<=0)continue;const o=(y*W+c*cw+i)*4,A=a*255;if(a>.4){D[o+1]=s.id*255;D[o+2]=70+s.d*185;D[o+3]=clamp(.5+sl)*255}if(A>D[o])D[o]=A}}}return{W,H,D}}
// Fur dots: red is height of a cone round each hair root, green its length, blue a random tone. Wraps at the edges.
function furTile(){const S=256,n=46,D=new Uint8Array(S*S*4),B=new Float32Array(S*S),r=Rng(5),c=S/n;for(let j=0;j<n;j++)for(let i=0;i<n;i++){const x=(i+.15+.7*r())*c,y=(j+.15+.7*r())*c,l=r(),t=r(),R=c*.78;for(let v=Math.floor(y-R);v<=y+R;v++)for(let u=Math.floor(x-R);u<=x+R;u++){const h=1-Math.hypot(u+.5-x,v+.5-y)/R,o=((v+S)%S*S+(u+S)%S);if(h>B[o]){B[o]=h;D[o*4]=h*255;D[o*4+1]=l*255;D[o*4+2]=t*255;D[o*4+3]=255}}}return{S,D}}
