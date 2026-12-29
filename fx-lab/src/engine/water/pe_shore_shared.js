/* =====================================================================
   Predator Engine · water · the simulated shore wash: its shader text (water/pe_shore_shared.js). v222. No system in here: used by water/pe_shore.js, and one line of it (GE_SHORE_W) by the
   ground's and the sea's shaders. From the user's Shoreline Systems app (dstewart3919/shoreline-systems), fitted to the engine's own coast.
   The window     a square of sea and beach, N x N cells. A place in the world always lands on the same texel (the textures repeat), so the window moves without copying anything; only what
    comes into it is started afresh.
   uShR           middle x and z, 1 / size, half the size.   uShO  how far faded in, foam pattern blend, cell size, N.
   Bed            ground height (the same triangles the ground is drawn with), top of a rock there, metres out from the waterline, 0
   State          depth, momentum x and z, how hard it is breaking
   Kept (4 layers of one array, written in one pass)
   0 surface height, depth, speed x and z (smoothed for drawing)      1 foam, bubbles, sand stirred up, breaking
   2 wetness, film, foam left on the sand, line of grit               3 how far the flow has carried the foam pattern (two copies, renewed in turn)
   ===================================================================== */
/* how much of the shore here belongs to the wash: fades at the window's rim and over deeper water, where the engine's own sea takes over. d = depth under the still sea */
const GE_SHORE_W = `uniform vec4 uShR,uShO; float geShW(vec2 p,float d){ if(uShO.x<=0.) return 0.; vec2 e=abs(p-uShR.xy)/uShR.w; return uShO.x*(1.-smoothstep(.84,.98,max(e.x,e.y)))*(1.-smoothstep(1.25,2.1,d)); }
  /* where the engine's sea is left out: well inside what the wash covers, or a low look over a wave would find neither */
  bool geShCut(vec2 p,float d){ vec2 e=abs(p-uShR.xy)/uShR.w; return uShO.x>.996&&max(e.x,e.y)<.78&&d<.95; }`;
const GE_SHORE_COM = `
  #define SHG 9.81
  uniform vec4 uShR,uShO,uShB; uniform vec4 uShS[6]; uniform float uShP[6]; uniform vec2 uShWd; uniform float uDt;   /* uShB: the window's middle a step ago, 1 = all of it new, sea level */
  vec2 shPos(ivec2 c){ float L=uShO.z*uShO.w; vec2 p=(vec2(c)+.5)*uShO.z; return uShR.xy+(fract((p-uShR.xy)/L+.5)-.5)*L; }
  bool shNew(vec2 p){ vec2 e=abs(p-uShB.xy); return uShB.z>.5||max(e.x,e.y)>uShR.w; }
  float shRim(vec2 p){ vec2 e=abs(p-uShR.xy); return smoothstep(uShR.w-2.6,uShR.w-.5,max(e.x,e.y)); }
  float h11s(float n){ return fract(sin(n*127.1)*43758.5453); }
  vec2 h22s(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
  /* the waves coming in: six that run toward the shore (s = metres out), a little askew by their second number. Height; v = speed toward the land */
  float shSwell(vec2 p,float s,out float v){ float e=0., c0=sqrt(SHG*2.4); float al=dot(p,uShWd); for(int i=0;i<6;i++){ vec4 q=uShS[i]; e+=q.x*cos(uShP[i]+q.z*s+q.y*al); } v=e*c0/2.4; return e; }`;
/* the ground under the window */
const GE_SHORE_BED = () => GE_HEAD + GE_SHORE_COM + `out vec4 o; uniform sampler2D uT,uShSd; uniform float uS; uniform vec4 uShRk[24]; uniform int uShRn;
  float hT(vec2 xz){ float n=float(textureSize(uT,0).x); vec2 g=(xz/uS+.5)*n-.5; ivec2 c=ivec2(clamp(floor(g),0.,n-2.)); vec2 f=clamp(g-vec2(c),0.,1.);
    float a=texelFetch(uT,c,0).r, b=texelFetch(uT,c+ivec2(1,0),0).r, d=texelFetch(uT,c+ivec2(1,1),0).r, e=texelFetch(uT,c+ivec2(0,1),0).r; return f.x>=f.y?a+(b-a)*f.x+(d-b)*f.y:a+(d-e)*f.x+(e-a)*f.y; }
  void main(){ vec2 p=shPos(ivec2(gl_FragCoord.xy)); float h=hT(p), rk=-40.; for(int i=0;i<24;i++){ if(i>=uShRn) break; vec4 r=uShRk[i]; vec2 d=(p-r.xy)/r.z; float q=dot(d,d); if(q<1.) rk=max(rk,mix(h,r.w,sqrt(1.-q))); }
    o=vec4(h,rk,texture(uShSd,clamp(p/uS+.5,0.,1.)).r,0.); }`;
/* one step of the shallow-water equations: second order in space, still water stays perfectly still (HLL fluxes, minmod slopes, hydrostatic reconstruction) */
const GE_SHORE_SWE = () => GE_HEAD + GE_SHORE_COM + `out vec4 o; uniform sampler2D uShSt,uShBd; uniform vec4 uShPk[4];
  struct P{float e,u,v,h;};
  ivec2 W(ivec2 c){ int n=int(uShO.w); return (c+n)%n; }
  P at(ivec2 c){ c=W(c); vec4 s=texelFetch(uShSt,c,0), b=texelFetch(uShBd,c,0); float h=s.x, q=2.*h/(h*h+max(h*h,1e-6)); P p; p.h=h; p.u=s.y*q; p.v=s.z*q; p.e=h+max(b.r,b.g); return p; }
  float mm(float a,float b){ return a*b<=0.?0.:(abs(a)<abs(b)?a:b); }
  P sl(P a,P b,P c){ P r; float k=b.h<.012?0.:.5; r.e=k*mm(b.e-a.e,c.e-b.e); r.u=k*mm(b.u-a.u,c.u-b.u); r.v=k*mm(b.v-a.v,c.v-b.v); r.h=k*mm(b.h-a.h,c.h-b.h); return r; }
  P ad(P a,P s,float k){ a.e+=s.e*k; a.u+=s.u*k; a.v+=s.v*k; a.h=max(0.,a.h+s.h*k); return a; }
  P sw(P a){ float t=a.u; a.u=a.v; a.v=t; return a; }
  vec3 hll(P l,P r,out float hl,out float hr){ float b=max(l.e-l.h,r.e-r.h); hl=max(0.,l.e-b); hr=max(0.,r.e-b); if(hl<1e-5&&hr<1e-5) return vec3(0.);
    float cl=sqrt(SHG*hl), cr=sqrt(SHG*hr), s0=min(l.u-cl,r.u-cr), s1=max(l.u+cl,r.u+cr); if(hl<1e-5){ s0=r.u-2.*cr; s1=r.u+cr; } if(hr<1e-5){ s0=l.u-cl; s1=l.u+2.*cl; }
    vec3 ul=vec3(hl,hl*l.u,hl*l.v), ur=vec3(hr,hr*r.u,hr*r.v), fl=vec3(ul.y,ul.y*l.u+.5*SHG*hl*hl,ul.y*l.v), fr=vec3(ur.y,ur.y*r.u+.5*SHG*hr*hr,ur.y*r.v);
    if(s0>=0.) return fl; if(s1<=0.) return fr; return (s1*fl-s0*fr+s0*s1*(ur-ul))/(s1-s0); }
  void main(){ ivec2 c=ivec2(gl_FragCoord.xy); vec4 b=texelFetch(uShBd,c,0); vec2 p=shPos(c); float dx=uShO.z, g=max(b.r,b.g), sea=uShB.w, dep=sea-g;
    float a=max(shRim(p),max(smoothstep(15.,21.,b.z),smoothstep(2.6,3.6,dep))), e=0., vs=0.; bool nw=shNew(p);
    if(a>0.||nw) e=shSwell(p,b.z,vs)*smoothstep(-.1,1.2,dep);
    vec2 dir=vec2(0.); if(a>0.){ dir=-vec2(texelFetch(uShBd,W(c+ivec2(1,0)),0).z-texelFetch(uShBd,W(c-ivec2(1,0)),0).z,texelFetch(uShBd,W(c+ivec2(0,1)),0).z-texelFetch(uShBd,W(c-ivec2(0,1)),0).z); dir/=max(length(dir),1e-4); }
    if(nw||a>.995){ float h=max(0.,sea+e-g); if(b.z<-1.&&nw) h=0.; o=vec4(h,dir*vs*h*step(.05,h),0.); return; }
    vec4 s=texelFetch(uShSt,c,0); P m=at(c), x1=at(c-ivec2(1,0)), x2=at(c+ivec2(1,0)), z1=at(c-ivec2(0,1)), z2=at(c+ivec2(0,1));
    if(m.h+x1.h+x2.h+z1.h+z2.h<1e-5){ o=vec4(0.,0.,0.,s.w*exp(-uDt*3.6)); return; }   /* dry all round */
    vec3 U=vec3(m.h,m.h*m.u,m.h*m.v), d=vec3(0.); float hl, hr, r=uDt/dx;
    { P zz1=at(c-ivec2(0,2)), zz2=at(c+ivec2(0,2)); P A=sl(z1,m,z2), B=sl(zz1,z1,m), E=sl(m,z2,zz2), mL=ad(m,A,-1.), mR=ad(m,A,1.);
      vec3 f1=hll(sw(ad(z1,B,1.)),sw(mL),hl,hr); d+=vec3(f1.x,f1.z,f1.y+.5*SHG*(mL.h*mL.h-hr*hr)); vec3 f2=hll(sw(mR),sw(ad(z2,E,-1.)),hl,hr); d-=vec3(f2.x,f2.z,f2.y+.5*SHG*(mR.h*mR.h-hl*hl)); d.z+=SHG*.5*(mL.h+mR.h)*((mL.e-mL.h)-(mR.e-mR.h)); }
    { P zz1=at(c-ivec2(2,0)), zz2=at(c+ivec2(2,0)); P A=sl(x1,m,x2), B=sl(zz1,x1,m), E=sl(m,x2,zz2), mL=ad(m,A,-1.), mR=ad(m,A,1.);
      vec3 f1=hll(ad(x1,B,1.),mL,hl,hr); d+=vec3(f1.x,f1.y+.5*SHG*(mL.h*mL.h-hr*hr),f1.z); vec3 f2=hll(mR,ad(x2,E,-1.),hl,hr); d-=vec3(f2.x,f2.y+.5*SHG*(mR.h*mR.h-hl*hl),f2.z); d.y+=SHG*.5*(mL.h+mR.h)*((mL.e-mL.h)-(mR.e-mR.h)); }
    U+=r*d; float h=max(U.x,0.); vec2 v=h>1e-4?U.yz/h:vec2(0.); float sp=length(v); v/=1.+uDt*SHG*.0005*sp/pow(max(h,.004),1.3333); v*=min(1.,7./max(sp,1e-3));
    /* breaking: the flow squeezes together, or the front is too steep */
    float sq=-((z2.v-z1.v)+(x2.u-x1.u))/(2.*dx), st=length(vec2(x2.h>.01&&x1.h>.01?x2.e-x1.e:0.,z2.h>.01&&z1.h>.01?z2.e-z1.e:0.))/(2.*dx);
    float k=smoothstep(.7,2.6,sq)*smoothstep(.015,.10,h)+smoothstep(.22,.5,st)*smoothstep(.05,.2,h); k=max(min(k,1.),s.w*exp(-uDt*3.6));
    h=max(0.,h-uDt*.0022*smoothstep(sea,sea+.15,g)*(1.-smoothstep(.02,.06,h)));   /* the sand drinks a little of the thinnest water */
    for(int i=0;i<4;i++){ vec4 q=uShPk[i]; if(q.z<=0.) continue; vec2 D=p-q.xy; float l=length(D)/q.z, G=exp(-l*l*2.); if(h>.004){ h=max(0.,h+q.w*G*min(1.,h*6.)); v+=normalize(D+1e-4)*G*l*abs(q.w)*7.; k=max(k,min(abs(q.w)*5.,.9)*G); } }   /* a step, a stone, a shot */
    if(a>0.){ float w=1.-exp(-uDt*9.*a*a); h=mix(h,max(0.,sea+e-g),w); v=mix(v,dir*vs,w); k*=1.-w; } if(h<2e-4) v=vec2(0.); o=vec4(h,v*h,k); }`;
/* everything that is remembered, in one pass */
const GE_SHORE_KEEP = () => GE_HEAD + GE_SHORE_COM + `layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; layout(location=3) out vec4 o3; uniform sampler2D uShSt,uShBd; uniform sampler2DArray uShK; uniform vec4 uShM;   /* uShM: drying speed, renew copy 1, renew copy 2, rock splash */
  ivec2 W(ivec2 c){ int n=int(uShO.w); return (c+n)%n; }
  bool rk(vec4 b){ return b.g>b.r+.01; }
  float rh(vec2 p){ vec4 b=texture(uShBd,p*uShR.z); return clamp(b.g-b.r,0.,1.); }
  void main(){ ivec2 c=ivec2(gl_FragCoord.xy); vec2 p=shPos(c); vec4 b=texelFetch(uShBd,c,0), s=texelFetch(uShSt,c,0); float g=max(b.r,b.g), dx=uShO.z; bool R=rk(b), nw=shNew(p);
    /* a smooth surface to draw: the neighbours' water, not their ground */
    vec4 A=vec4(0.); float w=0., hmin=9., eo=0., wo=0.; for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ ivec2 q=W(c+ivec2(i,j)); vec4 n=texelFetch(uShSt,q,0), nb=texelFetch(uShBd,q,0); hmin=min(hmin,n.x); if(n.x>.003&&!rk(nb)){ float k=(i==0?2.:1.)*(j==0?2.:1.); A+=k*vec4(n.x+max(nb.r,nb.g),n.x,n.yz/max(n.x,.004)); w+=k; if(i!=0||j!=0){ eo+=k*(n.x+max(nb.r,nb.g)); wo+=k; } } }
    vec4 d; if(s.x>.003&&w>0.){ A/=w; float t=smoothstep(.01,.08,s.x)*.75; d=vec4(mix(g+s.x,A.x,t),0.,mix(s.yz/max(s.x,.004),A.zw,t)); if(wo>0.) d.x=min(d.x,eo/wo+.22); d.y=max(0.,d.x-g); }   /* no lone needle where a wave runs up a rock */
    else d=vec4(g+s.x,s.x,vec2(0.)); if(R) d=w>0.?vec4(A.x,max(0.,A.x-b.r),A.zw*.3):vec4(b.r,0.,0.,0.);
    o0=d; float h=d.y, sp=length(d.zw), lvl=g-uShB.w, low=1.-smoothstep(.02,.28,lvl), in_=smoothstep(.003,.009,h);
    if(nw){ o1=vec4(0.); o2=vec4(max(in_,low*.85),in_,0.,0.); o3=vec4(0.); return; }
    vec2 q=(p-d.zw*uDt)*uShR.z; vec4 f=textureLod(uShK,vec3(q,1.),0.); float k=s.w, wet=smoothstep(.002,.008,h), thin=1.-smoothstep(.02,.15,h);
    f.r=min(f.r*exp(-uDt/mix(2.6,4.2,thin))+k*uDt*1.9*(1.-.45*thin),1.1)*wet; f.g=min(1.,f.g*exp(-uDt/1.7)+k*uDt*2.2*smoothstep(.1,.5,h))*wet;
    float lift=smoothstep(.6,2.2,sp)*smoothstep(1.1,.1,h)*smoothstep(.01,.05,h); f.b=min(1.,f.b*exp(-uDt/3.)+(lift*.55+k*.35*smoothstep(1.6,.3,h))*uDt)*wet;
    if(uShM.w>0.&&wet>0.){ vec2 n=-vec2(rh(p+vec2(.45,0.))-rh(p-vec2(.45,0.)),rh(p+vec2(0.,.45))-rh(p-vec2(0.,.45))); float l=length(n); if(l>.03){ float I=max(0.,-dot(d.zw,n/l))*smoothstep(.015,.16,h)*smoothstep(.02,.2,l)*uShM.w; f.r=min(1.1,f.r+smoothstep(.35,1.8,I)*uDt*5.); f.g=min(1.,f.g+smoothstep(.4,1.8,I)*uDt*3.5); k=max(k,min(I,1.)); } }
    f.a=k; float rim=max(shRim(p),smoothstep(15.,20.,b.z)); f.rgb*=mix(1.,exp(-uDt*2.),rim); o1=f;
    vec4 t=texelFetch(uShK,ivec3(c,2),0); t.r=max(t.r*exp(-uDt*uShM.x/mix(38.,400.,low)),max(in_,low*.85)); t.g=max(t.g-uDt*uShM.x/mix(4.2,9.,low),in_); t.b=mix(t.b*exp(-uDt/7.),f.r*.95,in_);
    float edge=smoothstep(.004,.012,h)*(1.-smoothstep(.004,.02,hmin))*(1.-smoothstep(.06,.4,sp))*step(.1,lvl); t.a=max(t.a*exp(-uDt/70.)*mix(1.,exp(-uDt*5.),smoothstep(.018,.045,h)),edge); o2=t;
    vec2 m=d.zw*uDt; vec4 a=textureLod(uShK,vec3((p-m)*uShR.z,3.),0.)+m.xyxy; a=clamp(a,-24.,24.); if(uShM.y>.5) a.xy=vec2(0.); if(uShM.z>.5) a.zw=vec2(0.); if(h<.004) a*=exp(-uDt*.4); o3=a; }`;
/* lace, small bubbles, soft noise, light net / ripple slopes, height, grain: made once */
const GE_SHORE_TEX = () => GE_HEAD + `in vec2 vUv; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
  float h12(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); } vec2 h22(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
  vec2 wor(vec2 p,float n,float s){ vec2 i=floor(p), f=fract(p); float a=9., b=9.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y), q=mod(i+g,n), r=g+.12+.76*h22(q+s)-f; float d=dot(r,r); if(d<a){ b=a; a=d; } else if(d<b) b=d; } return sqrt(vec2(a,b)); }
  float pn(vec2 p,float n){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h12(mod(i,n)),h12(mod(i+vec2(1,0),n)),f.x),mix(h12(mod(i+vec2(0,1),n)),h12(mod(i+vec2(1,1),n)),f.x),f.y); }
  float fb(vec2 u,float n){ float a=.5, s=0.; for(int i=0;i<5;i++){ s+=a*pn(u*n,n); n*=2.; a*=.5; } return s/.97; }
  void main(){ vec2 u=vUv, wp=u+.035*(vec2(fb(u,4.),fb(u+.37,4.))-.5)*2., a=wor(wp*7.,7.,1.), b=wor(wp*17.,17.,5.), c=wor(u*46.,46.,9.), d=wor(u*92.,92.,3.);
    float w1=1.-smoothstep(0.,.42,a.y-a.x), w2=1.-smoothstep(0.,.40,b.y-b.x), n=fb(u,6.), lace=max(w1*.95,w2*.72)*(.62+.6*n)+.14*n, bub=smoothstep(.5,.12,c.x)*.6+smoothstep(.45,.1,d.x)*.5;
    vec2 cw=u+.05*(vec2(fb(u+.11,5.),fb(u+.63,5.))-.5)*2., k=wor(cw*8.,8.,21.); float cau=pow(1.-smoothstep(0.,.55,k.y-k.x),2.4); o0=vec4(clamp(lace,0.,1.),clamp(bub,0.,1.),n,cau);
    vec2 g=vec2(0.); float h=0.; for(int i=0;i<44;i++){ float f=float(i); vec2 r=h22(vec2(f,3.)); float t=r.x*6.28, m=2.+floor(pow(r.y,1.5)*26.); vec2 q=floor(vec2(cos(t),sin(t)*1.3)*m+.5); float l=max(length(q),1.), A=1./pow(l,1.25), p=dot(q,u)*6.2831853+f*2.4; h+=A*sin(p); g+=A*cos(p)*q; }
    vec2 q=u*256.; o1=vec4(g*.045+.5,h*.12+.5,h12(floor(q))*.6+h12(floor(q*.5)+9.)*.4); }`;
/* the wash and the wet sand as one surface: a grid over the window, at the water's height or on the sand */
const GE_SHORE_VS = () => `#version 300 es
  precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DArray; uniform sampler2DArray uShK; uniform mat4 uVP; uniform vec3 uEye; uniform vec4 uShL[4]; uniform float uShCells,uShPart,uTime,uS; uniform sampler2D uT; ${GE_SHORE_W} ${GE_BEND}
  out vec3 vP; out vec2 vQ; out float vK,vC; out vec4 vG; uniform sampler2D uW;
  vec4 D(vec2 p,float l){ return textureLod(uShK,vec3(p*uShR.z,l),0.); }
  float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); vec4 h=fract(sin(vec4(dot(i,vec2(127.1,311.7)),dot(i+vec2(1.,0.),vec2(127.1,311.7)),dot(i+vec2(0.,1.),vec2(127.1,311.7)),dot(i+1.,vec2(127.1,311.7))))*43758.5453); return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y); }
  void main(){ vec2 q=vec2(float(gl_VertexID>>1),float(gl_InstanceID+(gl_VertexID&1))), p=uShR.xy+(q/uShCells*2.-1.)*uShR.w; vec4 d=D(p,0.), f=D(p,1.); vec3 P=vec3(p.x,d.r,p.y); vec2 uv=clamp(p/uS+.5,0.,1.), tx=1./vec2(textureSize(uT,0)); vec4 t=textureLod(uT,uv,0.); float sw=geShW(p,-t.r), c4=uShR.w/uShCells;
    /* what every pixel would ask again, asked once a corner: how much of this place is the wash's, whether there is anything to draw, the lie of the ground */
    float act=0.; for(int i=0;i<2;i++){ vec2 o=p+c4*(i==0?vec2(.7,.7):vec2(-.7,.7)); vec4 a=D(o,2.); act=max(act,max(max(a.r-.02,a.a),max(a.b-.02,(D(o,0.).g-.0008)*20.))); } act=max(act,(d.g-.0008)*20.); if(textureLod(uW,uv,0.).r>.08&&t.a<.2) act=-1.; if(sw<=0.) act=-1.;   /* a river or lake keeps its own water */
    vG=vec4(sw,act,vec2(textureLod(uT,uv+vec2(tx.x,0.),0.).r-textureLod(uT,uv-vec2(tx.x,0.),0.).r,textureLod(uT,uv+vec2(0.,tx.y),0.).r-textureLod(uT,uv-vec2(0.,tx.y),0.).r)/(2.*tx.x*uS));
    float k=f.a*smoothstep(.02,.4,d.g)*smoothstep(.5,1.,sw); vC=0.;
    if(k>.02){ float sp=length(d.ba); vec2 dr=sp>.05?d.ba/sp:vec2(0.); float lump=vn(p*2.6+vec2(0.,-uTime*1.5))+.5*vn(p*6.+uTime*2.); P.y+=uShL[3].w*k*(lump-.55)*min(.55*d.g,.20);   /* the tumbling roller */
      float ahead=max(0.,d.r-D(p+dr*.55,0.).r), c=uShL[3].z*smoothstep(.15,.6,k)*smoothstep(.12,.34,ahead)*smoothstep(.35,.7,d.g); vC=c; P.xz+=dr*c*(.40+ahead*1.7); P.y+=c*ahead*.12; }   /* the lip thrown forward */
    vK=k; vP=P; vQ=p; vec3 E=uEye-P; float l=length(E); vec4 a=uVP*vec4(geBend(P),1.), n=uVP*vec4(geBend(P+E/l*mix(min(.12+l*.004,l*.2),min(1.1/max(E.y/l,.05),l*.45),max(uShPart,max(smoothstep(.72,.78,max(abs(p.x-uShR.x),abs(p.y-uShR.y))/uShR.w),smoothstep(.75,.95,-t.r))))),1.); a.z=n.z/n.w*a.w; gl_Position=a; }`; /* a hand's width toward the eye, in depth only: the sheet is millimetres over the sand; the rim is brought in front of any wave of the engine's sea, which lies whole under it there */
/* its look: built on the sea's own shader (light, shadow, sky, mirror, fog), whose main() is replaced. src = the engine's water shader */
function geShoreFs(src) {
  const at = src.indexOf('void main(){');
  return src.slice(0, at).replace('in vec2 vQ;', 'in vec2 vQ; in float vK,vC; in vec4 vG; uniform sampler2DArray uShK,uShTx; uniform vec4 uShL[4]; uniform float uShDry,uShPart;') + `
  vec4 K(vec2 p,float l){ return texture(uShK,vec3(p*uShR.z,l)); }
  #define TA(q) texture(uShTx,vec3(q,0.))
  #define TR(q) texture(uShTx,vec3(q,1.))
  #define R2(q) (TR(q).xy*2.-1.)
  /* false = nothing here. The answer comes back instead of a discard on the spot: after a discard many chips still work the rest of the pixel out */
  bool wash(){ float w=vG.x; if(vG.y<=0.||(uShPart<.5?w<.995:(w<.01||w>=.995))||dot(vP-uEye,uCamF)<.9) return false;
    float up_=abs(normalize(cross(dFdx(vP),dFdy(vP))).y); if(up_<.5&&vK<.12) return false;   /* no sheet of water hangs on a wall or a boulder's side */
    vec2 p=vQ, uv=clamp(p/uS+.5,0.,1.); vec4 wt=K(p,2.), d=K(p,0.); if(d.g<.0015&&wt.r<.03&&wt.a<.02&&wt.b<.03) return false;   /* dry sand */
    float dist=length(vP-uEye); vec3 V=(vP-uEye)/dist; vec2 suv=gl_FragCoord.xy/uRes; vec4 sc0=texture(uScene,suv); if(sc0.a<dist-.35-dist*.004) return false;   /* something stands in front */
    float h=d.g, dx=uShO.z, near=1./(1.+dist*dist*.004), tm=uTime; vec4 f=K(p,1.); vec2 vel=d.ba; float sp=length(vel);
    float en=TA(p*.37).b-.5, thr=.0065+.007*en, wm=smoothstep(thr,thr+.0045,h);   /* a ragged edge */
    int ci; float shd=geShadow(vP,vec3(0.,1.,0.),ci), ny=max(uSunL.y,0.); vec3 sunW=uSunC*(.25+.75*shd);
    /* the pattern carried by the flow: two copies that take turns */
    vec4 A=K(p,3.); vec2 q1=p-A.xy, q2=p-A.zw+vec2(3.1,7.7); float ph=uShO.y;
    vec2 ge=vec2(0.); if(wm>0.){ { vec2 e=vec2(dx*1.25,0.); ge=vec2(K(p+e,0.).r-K(p-e,0.).r,K(p+e.yx,0.).r-K(p-e.yx,0.).r)/(2.5*dx); } float ch=uShL[3].x*smoothstep(.01,.25,h), cf=1./(1.+dist*dist*.0009);
      ge+=(mix(R2(q1*.21+vec2(.013,.021)*tm),R2(q2*.21+vec2(.013,.021)*tm+.4),ph)+.8*R2(p*.47+vec2(-.03,.024)*tm)+.7*R2(p*.083+vec2(.008,.012)*tm))*ch*.34*mix(.45,1.,cf); if(vK>.02) ge+=uShL[3].w*vK*(vec2(noise(vec3(p*5.,tm)),noise(vec3(p*5.+9.,tm)))-.5)*1.6; ge*=min(1.,1.6/max(length(ge),1e-3)); }
    ge*=mix(1.,.5,smoothstep(8.,30.,dist)); vec3 N=normalize(vec3(-ge.x,1.,-ge.y));
    /* the sand as the ground's shader lit it, seen through the water */
    float fade=1./(1.+dist*.006); vec2 ruv=suv+N.xz*uRefr*min(h*2.,1.)*fade; vec4 sc=texture(uScene,ruv); if(sc.a<dist-.35) sc=sc0; vec3 sand=wm>0.?sc.rgb:sc0.rgb;
    /* wet sand: darker and richer, gritty lines where a wash ended, diamonds cut by the backwash */
    vec4 ta=TA(p*.06); float damp=max(smoothstep(.18,.62,wt.r+(ta.b-.5)*.35),wm); { float l=dot(sand,vec3(.3,.6,.1)); vec3 soaked=mix(vec3(l),sand,1.22)*vec3(.60,.565,.545); sand=mix(sand,max(soaked,0.),damp*uShDry*(1.-.85*smoothstep(.15,1.3,h))); }
    vec2 gb=vG.zw, gs=gb; float gl=length(gb); vec2 up=gb/max(gl,1e-4), pq=vec2(dot(p,vec2(-up.y,up.x)),dot(p,up));
    float rz=smoothstep(.03,.07,gl)*smoothstep(.55,.95,wt.r)*(1.-smoothstep(.03,.09,h))*uShL[2].x; if(rz>0.&&near>.1){ vec2 q=(pq+(vec2(TA(p*.13).b,TA(p*.13+.5).b)-.5)*.55)*vec2(8.6,3.5); float r1=abs(fract(q.x+q.y)-.5)*2., r2=abs(fract(q.x-q.y)-.5)*2., br=smoothstep(.36,.62,TA(p*.21+.3).b), r=max(smoothstep(.55,1.,r1)*br,smoothstep(.55,1.,r2)*(1.-br*.7)), am=rz*smoothstep(.46,.60,TA(p*.045+.2).b)*near; sand*=1.-.13*r*am; gs+=vec2(r1-r2,-(r1+r2-1.))*.09*am; }
    if(uShL[1].w>0.){ float mk=smoothstep(.16,.55,wt.a*(.45+TA(p*.9).b)), gr=smoothstep(.35,.62,TR(p*2.3).a*.7+TA(p*1.7).g*.5); sand*=1.-.55*mk*gr*uShL[1].w*(1.-wm); }
    float under=wm*smoothstep(0.,.05,h); if(uCaust>0.&&under>0.){ vec2 cp=p+uSunL.xz/max(uSunL.y,.3)*h*.6; float c1=TA(cp*.16+vec2(.017,.011)*tm+ge*.02).a, c2=TA(cp*.19-vec2(.013,.019)*tm+.37).a, cc=min(c1,c2)*5.+.275*(c1+c2), pa=smoothstep(.30,.68,TA(cp*.037+vec2(.004,-.003)*tm).b); sand*=mix(1.,mix(.95,.82,pa)+cc*mix(.2,.75,pa),min(uCaust,1.)*shd*smoothstep(.02,.35,h)*(1.-.7*smoothstep(1.2,2.,h))); }
    /* foam: born at the break, opening into lace as it ages, pulled into streaks by the backwash; a bead along the front; clumps left on the sand */
    vec4 l1=mix(TA(q1*.21),TA(q2*.21),ph); float pat=l1.r, back=-dot(vel,up), st=uShL[0].z*smoothstep(-.25,-1.1,-back)*smoothstep(.35,.06,h); if(st>.01){ vec2 a1=vec2(dot(q1,vec2(-up.y,up.x)),dot(q1,up)), a2=vec2(dot(q2,vec2(-up.y,up.x)),dot(q2,up)); pat=mix(pat,mix(TA(a1*vec2(.52,.07)).r,TA(a2*vec2(.52,.07)).r,ph)*1.15,st); }
    float dens=min(1.1,f.r+vC*.75)*uShL[0].x*wm, rise=smoothstep(-.1,.5,-back); dens=max(dens,uShL[0].y*wm*(1.-smoothstep(.018,.052,h))*(.30+.80*rise)*(.55+.7*TA(p*.33).b));
    float cov=smoothstep(1.02-dens,1.02-dens+.20+.25*dens,pat*.86+l1.g*.16)*smoothstep(0.,.10,dens); if(uShL[0].w>0.){ float sd=wt.b*uShL[0].w*uShL[0].x*(1.-wm), s2=TA(p*.23).r*.9+TA(p*.61).g*.22; cov=max(cov,smoothstep(1.-sd,1.18-sd,s2)*smoothstep(.03,.12,sd)*.92); }
    if(uShL[1].x>0.&&under>0.&&dens>.02){ vec2 o2=uSunL.xz/max(uSunL.y,.35)*h*.75; float s=mix(TA((q1+o2)*.21).r,TA((q2+o2)*.21).r,ph), dn=K(p+o2,1.).r; sand*=1.-.5*shd*uShL[1].x*smoothstep(1.-dn,1.35-dn,s*.95); }
    vec3 col=sand, glt=vec3(0.);
    if(wm>0.&&cov<.985){ vec3 rr=refract(V,N,.75); float path=h*(1./max(-rr.y,.35)+.6), silt=f.b*uShL[2].z; vec3 T=exp(-path*uAbs*vec3(1.,.22,.12)-silt*vec3(.5,.9,1.6)*min(path,1.2)*1.3), li=(sunW*ny*.35+uAmbS*.6)*uExp;
      vec3 sca=uWCol*li*(1.-exp(-path*uAbs*.9))*(1.+2.2*smoothstep(.02,.5,d.r-uSea))+uWCol*uAmbS*uExp*.5*smoothstep(.02,.4,d.r-uSea)*smoothstep(.35,1.,h); { float sl=dot(sc0.rgb,vec3(.33)); sca=mix(sca,vec3(1.25,.98,.62)*sl*.8,clamp(silt*1.1*(1.-exp(-path*2.2)),0.,.8)); }
      float bb=f.g*uShL[1].y*smoothstep(.03,.4,h)*(.75+.5*l1.b); sca+=vec3(.34,.62,.62)*li*bb*.62; T*=1.-.72*min(bb,1.);
      if(uShL[1].z>0.){ float tall=.8*smoothstep(.05,.8,d.r-uSea), bk=pow(max(dot(V,normalize(vec3(uSunL.x,-.15,uSunL.z))),0.),2.5); sca+=uShL[1].z*(uWCol*1.6+vec3(.02,.10,.075))*uSunC*shd*uExp*tall*(.05+.5*bk)*(.35+.9*smoothstep(.08,.6,length(ge))); }   /* low sun through the thin top of a wave */
      vec3 wc=sand*T+sca, R=reflect(V,N); R.y=abs(R.y)+.02; R=normalize(R); float F=(.02+.98*pow(1.-max(dot(N,-V),0.),5.))*mix(.85,1.,smoothstep(0.,.05,h))*.9; vec3 rf=skyRefl(R); if(uPlanar>.5){ vec4 pr=textureLod(uPl,suv+N.xz*.16*fade,0.); rf=mix(rf,pr.rgb,.7/(1.+dist*.05)*smoothstep(.15,.85,pr.a)*smoothstep(1.5,.4,abs(vP.y-uSea))); }
      wc=mix(wc,rf,F*uShL[2].w); { vec2 sg=ge+(R2(p*1.9+tm*.07)+R2(p*2.7-tm*.05))*.16*uShL[3].x; float nh=max(dot(normalize(vec3(-sg.x,1.,-sg.y)),normalize(uSunL-V)),0.), sh_=mix(900.,240.,clamp(dist*.012,0.,1.)); vec3 g_=uSunC*shd*pow(nh,sh_)*sh_*.012*(.04+F)*2.2*smoothstep(.004,.03,h); glt+=g_; wc+=g_*uExp; }
      float bead=smoothstep(thr,thr+.008,h)*(1.-smoothstep(.014,.034,h)); wc+=bead*(.05*uAmbS+.10*sunW*max(uSunL.y,.2))*uExp*near; col=mix(col,wc,wm); }
    if(wm<1.) col*=1.-.38*smoothstep(.0012,thr,h)*(1.-wm);   /* the dark line in front of the rounded edge */
    /* the film left behind: a mirror that sinks into the sand in patches */
    float film=smoothstep(.10,.36,wt.g-(TA(p*.13).b*.55+TA(p*.53).b*.3-.12))*uShL[2].y*(1.-wm)*smoothstep(.62,.9,up_), sheen=max(film,damp*(1.-wm)*.16); if(sheen>.01){ vec3 Nf=normalize(vec3(-gb.x,1.,-gb.y)+vec3(-(gs.x-gb.x),0.,-(gs.y-gb.y))*.4+vec3(R2(p*.9)*.05,0.).xzy*(1.-.8*film)); float fr=.025+.975*pow(1.-max(dot(Nf,-V),0.),4.6); vec3 R=reflect(V,Nf); R.y=abs(R.y)+.01; R=normalize(R);
      col=mix(col,mix(textureLod(uSkyCube,R,4.).rgb,skyRefl(R),film),fr*sheen); col+=uSunC*shd*uExp*pow(max(dot(Nf,normalize(uSunL-V)),0.),mix(40.,420.,film))*mix(.05,1.6,film)*sheen*(.05+fr); }
    if(wt.g>.05&&wt.g<.98&&wm<.5&&dist<9.){ vec2 q=p*11., i=floor(q), r=fract(sin(vec2(dot(i,vec2(127.1,311.7)),dot(i,vec2(269.5,183.3))))*43758.5453); if(r.x>.90){ float tt=fract(tm*(.5+r.y)+r.x*9.), rr=length(fract(q)-.3-.4*r)*2.6, rad=.22+.5*tt*step(tt,.7); col=mix(col,col*.35,smoothstep(.16,.05,rr)*.9); col+=smoothstep(.12,0.,abs(rr-rad))*step(tt,.7)*.045*(uAmbS+sunW*.4)*uExp*near; } }   /* air bubbling out of the sand */
    if(cov>.003){ vec2 so=uSunL.xz*.035; float a1=mix(TA((q1+so)*.21).r,TA((q2+so)*.21).r,ph)*.8+TA((p+so)*.61).g*.1, a0=pat*.8+TA(p*.61).g*.1, em=(a0-a1); vec3 Nn=normalize(vec3(-ge.x*.8,1.,-ge.y*.8)); float nd=max(dot(Nn,uSunL),0.)*.72+.28*max(uSunL.y,.15);
      vec3 fc=vec3(.93,.95,.95)*(uSunC*nd*(.25+.75*shd)*.34*(1.+em*2.4)+uAmbS*(.86+em*.9))*uExp*mix(.94,.88+.18*l1.g,near); col=mix(col,fc,clamp(cov,0.,1.)*mix(mix(.95,.86,wm),1.,smoothstep(.85,.985,cov))); }
    geGlintOut(glt*(1.-cov),V,dist); o0=vec4(col,uShPart>.5?w:min(wm>0.?dist:sc0.a,4.9e4)); return true; }
  void main(){ if(!wash()) discard; }   /* the sand came fogged from the scene; within the window the haze over the water itself is nothing */`;
}
/* spray: thrown up where the water breaks and where it hits a rock. Two textures of points, moved on the GPU */
const GE_SHORE_SPR = () => GE_HEAD + GE_SHORE_COM + `layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; uniform sampler2D uShPp,uShPv; uniform sampler2DArray uShK; uniform float uTime; uniform vec4 uShQ;   /* uShQ: spray, mist, wind x and z */
  void main(){ ivec2 c=ivec2(gl_FragCoord.xy); vec4 p=texelFetch(uShPp,c,0), v=texelFetch(uShPv,c,0); float id=float(c.x)+float(c.y)*64., L=1./uShR.z;
    if(p.w>0.){ float m=step(1.5,v.w); v.y-=uDt*mix(9.81,.5,m); v.xyz*=exp(-uDt*mix(.35,1.6,m)); v.xz+=uShQ.zw*uDt*m; p.xyz+=v.xyz*uDt; p.w-=uDt/mix(1.1,2.6,m); if(p.y<textureLod(uShK,vec3(p.xz*uShR.z,0.),0.).r-.02) p.w=0.; }
    else { vec2 r=h22s(vec2(id*1.37,fract(uTime*.731)*917.)), r2=h22s(vec2(fract(uTime*.517)*811.,id*2.11)), q=uShR.xy+(r-.5)*L*.94; vec4 d=textureLod(uShK,vec3(q*uShR.z,0.),0.), f=textureLod(uShK,vec3(q*uShR.z,1.),0.); float sp=length(d.ba), k=f.a*smoothstep(.12,.45,d.g)*smoothstep(1.,2.4,sp)*uShQ.x, m=step(.72,r2.x)*uShQ.y; p.w=0.;
      if(r2.y<k*.85){ vec2 a=h22s(r2*713.+id); p=vec4(q.x,d.r+.03,q.y,1.); v=vec4(d.b*1.15+(a.y-.5)*1.3,(.7+2.4*a.x*a.x+.5*sp)*mix(1.,.7,m),d.a*1.15+(h11s(id+uTime)-.5)*1.1,m*2.+h11s(id*3.1)*.9); } }
    o0=p; o1=v; }`;
const GE_SHORE_SPV = () => `#version 300 es
  precision highp float; precision highp sampler2D; uniform sampler2D uShPp,uShPv; uniform mat4 uVP; uniform float uShPx; ${GE_BEND} out float vA,vM; out vec3 vP;
  void main(){ ivec2 c=ivec2(gl_VertexID%64,gl_VertexID/64); vec4 p=texelFetch(uShPp,c,0), v=texelFetch(uShPv,c,0); vP=p.xyz; gl_Position=uVP*vec4(geBend(vP),1.); vM=step(1.5,v.w); float r=fract(v.w), s=mix(mix(.016,.06,r*r*r),mix(.45,1.5,1.-p.w),vM), px=s*uShPx/gl_Position.w; gl_PointSize=clamp(px,1.,160.); vA=mix(min(px,1.)*smoothstep(0.,.2,p.w)*.95,.05*smoothstep(0.,.5,p.w)*smoothstep(1.,.8,p.w),vM); if(p.w<=0.||gl_Position.w<.4) gl_Position=vec4(2.,2.,2.,0.); }`;
const GE_SHORE_SPF = () => GE_HEAD + `in float vA,vM; in vec3 vP; layout(location=0) out vec4 o0; ${GE_COMMON}
  void main(){ vec2 q=gl_PointCoord*2.-1.; float r=dot(q,q); if(r>1.) discard; vec3 V=vP-uEye; float dist=length(V); V/=dist; float fw=pow(max(dot(V,uSunL),0.),6.), a=vA*mix(smoothstep(1.,.3,r),exp(-r*3.2)*(1.-r),vM); o0=vec4(geFog(vec3(.95,.97,.98)*(uSunC*(.24+fw*.6)+uAmbS*.9)*uExp,V,dist)*a,a); }`;
