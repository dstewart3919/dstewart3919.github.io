/* =====================================================================
   WORLD BENDING — eight game-rendering techniques, built on the lab's quarksFX / nebulaFX scene:
   each effect ray-marches its own SDF world inside qkExtra (writing depth, so the three-nebula particles
   soft-fade against it), and the render-to-texture ones use the multi-camera view() system
   (explicit eye/target/up cameras rendering scene + particles into textures).
   References (techniques only, no code copied): bryce-evans/webgl-portals (cube of portal faces),
   Alan Zucconi "Impossible Geometry: Non-Euclidean Cubes" (stencil masking), ishamf "Implementing the camera
   mechanic from Viewfinder" (frustum cut + paste), torinmr "Rendering Portal" / JMit-dev GL_Portal
   (recursive stencil portals, oblique near-plane clipping).
   ===================================================================== */
const WB_LIB=`
  float wbH(vec3 p){ return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453); }
  float wbN3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(wbH(i),wbH(i+vec3(1,0,0)),f.x),mix(wbH(i+vec3(0,1,0)),wbH(i+vec3(1,1,0)),f.x),f.y),mix(mix(wbH(i+vec3(0,0,1)),wbH(i+vec3(1,0,1)),f.x),mix(wbH(i+vec3(0,1,1)),wbH(i+1.),f.x),f.y),f.z); }
  float wbF(vec3 p){ float v=0.,a=.5; for(int i=0;i<4;i++){ v+=a*wbN3(p); p*=2.02; a*=.5; } return v; }
  float wbBox(vec3 p,vec3 b){ vec3 q=abs(p)-b; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.); }
  float wbTor(vec3 p,vec2 t){ return length(vec2(length(p.xz)-t.x,p.y))-t.y; }
  float wbCyl(vec3 p,float r,float h){ vec2 d=abs(vec2(length(p.xz),p.y))-vec2(r,h); return min(max(d.x,d.y),0.)+length(max(d,0.)); }
  mat2 wbRot(float a){ float c=cos(a),s=sin(a); return mat2(c,-s,s,c); }
  vec2 wbAABB(vec3 ro,vec3 rd,vec3 lo,vec3 hi){ vec3 iv=1./rd, a=(lo-ro)*iv, b=(hi-ro)*iv, mn=min(a,b), mx=max(a,b); return vec2(max(max(mn.x,mn.y),mn.z),min(min(mx.x,mx.y),mx.z)); }
  int gM;
`;
/* march / normal / AO / soft shadow for a map function M (GLSL has no function pointers, so it is generated per map) */
const wbMarch=(M,N=100,K=.9)=>`
  float ${M}T(vec3 ro,vec3 rd,float t0,float t1){ float t=t0; for(int i=0;i<${N};i++){ float h=${M}(ro+rd*t); if(h<.0005*t+.0006) return t; t+=h*${K}; if(t>t1) return -1.; } return -1.; }
  vec3 ${M}N(vec3 p){ vec2 e=vec2(.0015,0.); return normalize(vec3(${M}(p+e.xyy)-${M}(p-e.xyy),${M}(p+e.yxy)-${M}(p-e.yxy),${M}(p+e.yyx)-${M}(p-e.yyx))); }
  float ${M}AO(vec3 p,vec3 n){ float o=0.,s=1.; for(int i=1;i<5;i++){ float h=.05*float(i); o+=(h-${M}(p+n*h))*s; s*=.6; } return clamp(1.-o*2.2,0.,1.); }
  float ${M}S(vec3 p,vec3 l,float k){ float r=1.,t=.03; for(int i=0;i<28;i++){ float h=${M}(p+l*t); r=min(r,k*h/t); t+=clamp(h,.03,.4); if(r<.01||t>10.) break; } return clamp(r,0.,1.); }`;
/* a QKR batch of instanced lit boxes (for CPU-driven rigid blocks) */
const wbBoxSys=(mat)=>({parts:[],renderMode:2,renderOrder:0,worldSpace:true,M:QK.m4(),speedFactor:0,lengthFactor:0,uT:1,vT:1,geo:{type:'box'},mat:mat||{tex:'white',blend:0,lit:true},update(){}});
const wbQuat=(ax,an)=>{ const s=Math.sin(an/2); return [ax[0]*s,ax[1]*s,ax[2]*s,Math.cos(an/2)]; };
const wbQmul=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
const wbDust=(n=4,R=300,col='#ffffff',y=100)=>new NEB.System().add(nE([[n,n+2],[.05,.08]],[NI.Mass(1),NI.Life(3,5),NI.Radius(2,4),NI.Position(NZ.Box(0,y,0,R*2,R,R*2))],[NB.RandomDrift(3,3,3,.2),NB.Alpha(0,.6),NB.Color(col,col)],{body:nbody('dot')}).emit());

/* ---------------------------------------------------------------- 1. Stencil window masking */
const WbStencil=nebulaFX({ id:'wb_stencil', name:'Stencil Worlds Cube', tag:'stencil / window masking · one pass',
  blurb:'A cube whose every face is a window into a different world — desert, ocean, deep space, neon grid and a crystal cave. Like a stencil-buffer portal, each pixel is masked by the face it sees through and only that world is drawn there, in the same single camera pass: no extra cameras or render targets. Each world has its own sky, sun and objects and lives inside the cube\'s volume, so the parallax is correct as it turns.',
  fieldName:'Cube', field:{ spin:[.25,-2,2,.01,'Spin'], size:[1,.4,2,.01,'Cube size'], frame:[1,0,3,.01,'Frame glow'], frameCol:'#cfe6ff', mask:{v:'Worlds',options:['Worlds','Show stencil mask'],label:'View'} },
  build:()=>wbDust(3,250,'#cfe6ff',150),
  sceneGLSL:WB_LIB+`#define QKEXTRA
    uniform float uYaw,uTilt; uniform vec3 uCC,uFC; uniform float uCS,uFrame; uniform int uMask; int gW;
    float W(vec3 p){ float d=1e9; gM=0;
      if(gW==0){ d=p.y+.72-.06*sin(p.x*5.+sin(p.z*3.))-.04*wbN3(p*7.); gM=1; vec3 q=p-vec3(.15,-.72,-.15); float pyr=max(dot(vec3(abs(q.x),q.y,abs(q.z)),normalize(vec3(1,.75,1)))-.3,-q.y); if(pyr<d){ d=pyr; gM=2; }
        vec3 q2=p-vec3(-.45,-.72,.35); float p2=max(dot(vec3(abs(q2.x),q2.y,abs(q2.z)),normalize(vec3(1,.75,1)))-.14,-q2.y); if(p2<d){ d=p2; gM=2; } }
      else if(gW==1){ d=p.y+.5+.025*sin(p.x*9.+uT*2.)*sin(p.z*7.+uT*1.6); gM=3; float ice=length((p-vec3(-.15,-.5,.1))*vec3(1,1.6,1))-.32+.05*wbN3(p*9.); if(ice<d){ d=ice; gM=4; }
        float ice2=length((p-vec3(.45,-.5,-.35))*vec3(1,1.4,1))-.15; if(ice2<d){ d=ice2; gM=4; } }
      else if(gW==2){ d=length(p)-.36; gM=5; vec3 q=p; q.xy*=wbRot(.45); float ring=max(abs(q.y)-.006,abs(length(q.xz)-.6)-.13); if(ring<d){ d=ring; gM=6; } float moon=length(p-vec3(.55,.4,-.35))-.08; if(moon<d){ d=moon; gM=7; } }
      else if(gW==3){ d=p.y+.8; gM=8; vec3 q=p-vec3(0,-.12,0); q.xz*=wbRot(uT*.8); q.xy*=wbRot(uT*.5); float tor=wbTor(q,vec2(.33,.09)); if(tor<d){ d=tor; gM=9; }
        float pil=wbBox(vec3(abs(p.x)-.55,p.y+.5,abs(p.z)-.55),vec3(.06,.3,.06)); if(pil<d){ d=pil; gM=8; } }
      else { d=p.y+.72+.1*wbN3(p*5.); gM=10; for(int i=0;i<5;i++){ float a=float(i)*1.2566+.3; vec3 q=p-vec3(cos(a)*.38,-.72,sin(a)*.38); q.xy*=wbRot(.25*sin(a*3.)); float cr=max(length(q.xz)-.08*(1.-q.y*1.5),abs(q.y-.28)-.3); if(cr<d){ d=cr; gM=11; } }
        float big=max(length(p.xz)-.12*(1.-(p.y+.72)*.9),abs(p.y+.2)-.55); if(big<d){ d=big; gM=11; } }
      return d; }`+wbMarch('W',80)+`
    vec3 wSky(vec3 rd){ if(gW==0) return mix(vec3(1.,.55,.25),vec3(.25,.45,.9),clamp(rd.y*1.4+.3,0.,1.))+vec3(1.,.8,.5)*pow(max(dot(rd,normalize(vec3(-.6,.25,.4))),0.),60.)*4.;
      if(gW==1) return mix(vec3(.75,.88,1.),vec3(.15,.4,.85),clamp(rd.y*1.5+.2,0.,1.));
      if(gW==2){ float s=step(.997,wbH(floor(rd*180.))); return vec3(.005,.006,.02)+vec3(s)+vec3(.25,.1,.4)*pow(wbF(rd*3.),3.)*.6; }
      if(gW==3) return mix(vec3(.9,.1,.6),vec3(.02,.0,.08),clamp(rd.y*3.+.2,0.,1.));
      return mix(vec3(.12,.02,.25),vec3(.0,.0,.02),clamp(rd.y+.5,0.,1.)); }
    vec3 wShade(vec3 p,vec3 n,vec3 rd,int m){ vec3 L=gW==0?normalize(vec3(-.6,.5,.4)):gW==2?normalize(vec3(-1.,.3,.4)):normalize(vec3(.4,.8,.3)); float dif=max(dot(n,L),0.), ao=WAO(p,n), sh=WS(p+n*.01,L,10.);
      vec3 sk=wSky(n), alb=vec3(.5), em=vec3(0.); float sp=0.;
      if(m==1) alb=vec3(.85,.62,.36); else if(m==2) alb=vec3(.8,.66,.42)*(.85+.15*step(.5,fract(p.y*28.)));
      else if(m==3){ alb=vec3(.02,.12,.25); sp=1.; } else if(m==4) alb=vec3(.85,.95,1.);
      else if(m==5) alb=mix(vec3(.75,.45,.25),vec3(.95,.85,.6),wbF(vec3(p.y*14.,p.x*2.,1.))); else if(m==6) alb=vec3(.8,.72,.55)*(.6+.4*sin(length(p.xz)*90.)); else if(m==7) alb=vec3(.6);
      else if(m==8){ vec2 g=abs(fract(p.xz*8.)-.5); alb=vec3(.02,.01,.05); em=vec3(.9,.2,1.)*smoothstep(.45,.5,max(g.x,g.y))*1.5; } else if(m==9){ alb=vec3(.05); em=vec3(.2,1.,1.)*2.5; }
      else if(m==10){ alb=vec3(.08,.06,.1); em=vec3(1.,.3,.05)*pow(wbN3(p*14.),6.)*6.; } else if(m==11){ alb=vec3(.1,.3,.5); em=vec3(.3,.8,1.)*(.6+.6*pow(1.-abs(dot(n,rd)),2.)); }
      vec3 c=alb*(dif*sh*(gW==2?1.6:1.2)+sk*.35*ao)+em; if(sp>0.){ vec3 h=normalize(L-rd); c+=pow(max(dot(n,h),0.),80.)*vec3(1.)+wSky(reflect(rd,n))*.3; } return c; }
    void qkExtra(vec3 ro,vec3 rd,inout vec3 c,inout float dist){ float cy=cos(uYaw),sy=sin(uYaw),cb=cos(uTilt),sb=sin(uTilt); mat3 R=mat3(1,0,0,0,cb,sb,0,-sb,cb)*mat3(cy,0,-sy,0,1,0,sy,0,cy); mat3 iR=transpose(R); vec3 lo=iR*(ro-uCC)/uCS, ld=iR*rd; vec2 tb=wbAABB(lo,ld,vec3(-1.),vec3(1.));
      if(tb.x>max(tb.y*0.,0.)&&tb.x<tb.y&&tb.x*uCS<dist){ vec3 q=lo+ld*tb.x, a=abs(q); vec3 n=a.x>a.y&&a.x>a.z?vec3(sign(q.x),0,0):a.y>a.z?vec3(0,sign(q.y),0):vec3(0,0,sign(q.z));
        /* the stencil value of this pixel = the face it looks through */
        gW=n.x>.5?0:n.x<-.5?1:n.z>.5?2:n.z<-.5?3:4;
        vec3 col;
        if(uMask==1) col=gW==0?vec3(1,.5,.1):gW==1?vec3(.1,.5,1):gW==2?vec3(.5,.2,1):gW==3?vec3(1,.1,.6):vec3(.2,1,.6);
        else { float t=WT(lo,ld,tb.x,tb.y); if(t>0.){ vec3 p=lo+ld*t; W(p); int m=gM; col=wShade(p,WN(p),ld,m); } else col=wSky(ld); }
        vec2 e2=n.x!=0.?a.yz:n.y!=0.?a.xz:a.xy; float edge=max(e2.x,e2.y); float fr=smoothstep(.955,.985,edge);
        c=mix(col,uFC*(.25+uFrame*1.4),fr); dist=tb.x*uCS; } }`,
  uniforms:(self,P,t)=>{ /* yaw, then a fixed tilt so the top face shows too */
    return {uYaw:t*P.spin,uTilt:.35,uCC:[0,1.35,0],uCS:.6*P.size,uFrame:P.frame,uFC:hex2lin(P.frameCol),uMask:{i:P.mask==='Show stencil mask'?1:0}}; },
  camDist:3.4, camHeight:1.75, orbit:.35, autoOrbit:0, target:[0,1.3,0], groundY:0, bgTop:'#0a0c14', bgBottom:'#262a36', ground:'#3a3e48', post:{bloom:.6,bloomThresh:1},
  presets:{ 'Stencil worlds':{}, 'Show the stencil mask':{mask:'Show stencil mask'}, 'Big slow cube':{size:1.5,spin:.1}, 'Fast spin':{spin:1.2} } });
WbStencil.schema.Look.camDist[1]=1.2;

/* ---------------------------------------------------------------- 2. Viewfinder photo → world */
const WbViewfinder=nebulaFX({ id:'wb_viewfinder', name:'Viewfinder Photo', tag:'photo-to-world projection',
  blurb:'Viewfinder\'s mechanic: a photograph of a bridge (rendered live by a second camera somewhere else in the world) is raised, lined up with your view and placed — everything inside the photo\'s view frustum is cut out of the world and replaced with the geometry the photo saw, now solid. The chasm gets a bridge, a ball rolls across it, then the world resets. The cut is a real frustum CSG on the distance field, so the photo becomes physical geometry, cut faces and all.',
  fieldName:'Photo', field:{ loop:[11,6,20,.1,'Loop (s)'], photoStyle:{v:'Autumn',options:['Autumn','Snow','Same palette'],label:'Photo world'} },
  build:()=>wbDust(2,400,'#fff2d0',100),
  sceneGLSL:WB_LIB+`#define QKEXTRA
    uniform vec3 uPE,uPR,uPU,uPF,uS; uniform float uPlaced,uTanX,uTanY,uCardA,uFlash; uniform vec4 uCard; uniform sampler2D uPhotoT; uniform int uPal;
    float plats(vec3 p){ float a=wbBox(p-vec3(-4.4,-3.,0.),vec3(3.2,3.,3.5)), b=wbBox(p-vec3(4.4,-3.,0.),vec3(3.2,3.,3.5)); return min(a,b)-.02*wbN3(p*4.); }
    float WA(vec3 p){ float d=plats(p); gM=1; float pi=min(wbCyl(p-vec3(-2.,.7,-2.2),.2,.7),wbCyl(p-vec3(2.,.7,-2.2),.2,.7)); if(pi<d){ d=pi; gM=2; }
      float st=wbBox(p-vec3(-3.2,.25,1.6),vec3(.25,.25,.25)); if(st<d){ d=st; gM=2; } return d; }
    /* the photographed place: same cliffs, different season, and a stone arch bridge over the gap */
    float WS2(vec3 q){ float d=plats(q); gM=11; float deck=wbBox(q-vec3(0.,-.12,0.),vec3(1.9,.12,.55)); float arch=max(wbBox(q-vec3(0.,-.55,0.),vec3(1.5,.45,.5)),-wbCyl((q-vec3(0.,-1.3,0.)).xzy,1.25,.6));
      float br=min(deck,arch); float rail=wbBox(vec3(q.x,q.y-.18,abs(q.z)-.5),vec3(1.9,.18,.05)); rail=max(rail,-wbBox(vec3(mod(q.x+.15,.3)-.15,q.y-.16,q.z),vec3(.09,.1,1.))); br=min(br,rail); if(br<d){ d=br; gM=12; }
      float tr=wbCyl(q-vec3(3.,.6,-1.8),.12,.6); if(tr<d){ d=tr; gM=13; } float cr=length(q-vec3(3.,1.5,-1.8))-.6+.1*wbN3(q*4.); if(cr<d){ d=cr; gM=14; } return d; }
    float frust(vec3 c){ float k1=(abs(c.x)-c.z*uTanX)/sqrt(1.+uTanX*uTanX), k2=(abs(c.y)-c.z*uTanY)/sqrt(1.+uTanY*uTanY); return max(max(k1,k2),.6-c.z); }
    float W(vec3 p){ float d=WA(p); int m=gM; float far=WS2(p-uS); if(far<d){ d=far; m=gM; } gM=m; if(uPlaced<.5) return d;
      vec3 c=vec3(dot(p-uPE,uPR),dot(p-uPE,uPU),dot(p-uPE,uPF)); float fr=frust(c), dO=max(d,-fr); float ds=WS2(p); int ms=gM; float dI=max(ds,fr);
      if(dI<dO){ gM=ms; return dI; } gM=m; return dO; }`+wbMarch('W',110)+`
    vec3 alb(int m,vec3 p,vec3 n){ if(m==1) return mix(vec3(.22,.19,.17),vec3(.25,.55,.2),smoothstep(.5,.8,n.y))*(.8+.3*wbN3(p*3.));
      if(m==2) return vec3(.62,.6,.56); if(m==11) return mix(vec3(.24,.2,.17),uPal==1?vec3(.95,.97,1.):uPal==0?vec3(.85,.45,.12):vec3(.25,.55,.2),smoothstep(.5,.8,n.y))*(.8+.3*wbN3(p*3.));
      if(m==12) return vec3(.7,.62,.52)*(.85+.15*step(.08,fract(p.x*3.3))); if(m==13) return vec3(.3,.2,.12); return uPal==1?vec3(.9,.95,1.):uPal==0?vec3(.95,.45,.1):vec3(.25,.6,.2); }
    void qkExtra(vec3 ro,vec3 rd,inout vec3 c,inout float dist){ float t=WT(ro,rd,QK_T0+.01,min(dist,90.));
      if(t>0.){ vec3 p=ro+rd*t; W(p); int m=gM; vec3 n=WN(p); vec3 L=normalize(vec3(.5,.8,.3)); float dif=max(dot(n,L),0.), sh=WS(p+n*.02,L,12.), ao=WAO(p,n);
        vec3 col=alb(m,p,n)*(dif*sh*vec3(1.,.95,.88)+vec3(.2,.25,.34)*ao*(.6+.4*n.y)); col=mix(col,vec3(.62,.7,.85),1.-exp(-t*.008)); c=col; dist=t; }
      c+=vec3(1.)*uFlash;
      if(uCardA>0.){ vec2 lo=uCard.xy-uCard.zw, uv=(vUv-lo)/(2.*uCard.zw); vec2 b=step(vec2(0.),uv)*step(uv,vec2(1.));
        vec2 sh2=(vUv-lo-vec2(.006,-.008))/(2.*uCard.zw); float shadow=step(0.,sh2.x)*step(sh2.x,1.)*step(0.,sh2.y)*step(sh2.y,1.);
        c=mix(c,c*.4,shadow*uCardA*.6); if(b.x*b.y>0.){ float brd=step(min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y)),.07*(.5-uCard.z)); vec3 ph=texture(uPhotoT,uv).rgb; c=mix(c,mix(ph,vec3(.96,.95,.9),brd),uCardA); } } }`,
  views:(self,out,P,t)=>{ const a=P.orbit, E=[Math.sin(a)*P.camDist,P.camHeight,Math.cos(a)*P.camDist]; self.eye=self.eye||E; self.target=self.target||[0,0,0]; const w=Math.round(out.w*.6), h=Math.round(out.h*.6); if(!self.photo||self.photo.w!==w||self.photo.h!==h){ if(self.photo) self.photo.dispose(); self.photo=fbo(w,h,{fmt:HALF}); }
    const S=self.S||[0,-150,0]; self.view(self.photo,P,t,{key:'photo',eye:self.eye.map((v,i)=>v+S[i]),target:self.target.map((v,i)=>v+S[i]),u:{uPlaced:0,uCardA:0,uFlash:0,uPhotoT:QKR.texOf('white')}}); },
  anim:(self,P,h,T)=>{ self.S=[0,-150,0]; const L=P.loop, f=(T%L)/L*L; const prev=self.ph; let ph=f<1.5?0:f<3.5?1:f<L-1.2?2:3; self.ph=ph;
    if(ph===2&&prev!==2){ /* lock the placement frustum to the current camera */ const a=P.orbit, e=[Math.sin(a)*P.camDist,P.camHeight,Math.cos(a)*P.camDist], f=V3.nrm(e.map(v=>-v)), r=V3.nrm(V3.crs(f,[0,1,0])); self.pc={e,r,u:V3.crs(r,f),f}; self.flash=1; }
    if(ph===0&&prev===3) self.flash=.7; self.flash=Math.max(0,(self.flash||0)-h*2.5); self.f=f; },
  objects:(self,P)=>{ if(self.ph!==2) return []; const L=P.loop, k=Math.min(1,Math.max(0,(self.f-4.2)/(L-6.2))); return [{c:[-5+10*k,.22,0],r:.22,col:'#d83a2a'}]; },
  uniforms:(self,P)=>{ const L=P.loop, f=self.f||0, ease=x=>x*x*(3-2*x); let card=[.82,.2,.12,.075], ca=0;
    if(f<1.5){ ca=Math.min(1,f/.5); } else if(f<3.5){ const k=ease((f-1.5)/2); card=[.82+(.5-.82)*k,.2+(.5-.2)*k,.12+(.5-.12)*k,.075+(.5-.075)*k]; ca=1; }
    const pc=self.pc, tY=Math.tan(.4), tX=tY*(self.aspect||1.6);
    return {uPlaced:self.ph===2&&pc?1:0,uPE:pc?pc.e:[0,0,0],uPR:pc?pc.r:[1,0,0],uPU:pc?pc.u:[0,1,0],uPF:pc?pc.f:[0,0,1],uS:self.S||[0,-150,0],uTanX:tX,uTanY:tY,uCard:card,uCardA:ca,uFlash:self.flash||0,
      uPhotoT:self.photo||QKR.texOf('white'),uPal:{i:['Autumn','Snow','Same palette'].indexOf(P.photoStyle)}}; },
  camDist:8.5, camHeight:3.4, orbit:.42, autoOrbit:0, target:[0,0,0], groundY:-400, bgTop:'#5a7fb0', bgBottom:'#c8d4e0', ground:'#404858', post:{bloom:.3,bloomThresh:1.2,exposure:.8,contrast:1.25,saturation:1.2},
  presets:{ 'Viewfinder':{}, 'Snowy photo':{photoStyle:'Snow'}, 'Seamless (same palette)':{photoStyle:'Same palette'}, 'Slow':{loop:16} } });
WbViewfinder.hud=function(){ return ['photo in hand','lining up the photo','placed — the photo is now geometry','resetting'][this.ph||0]; };

/* ---------------------------------------------------------------- 3. Recursive nesting (Parabox) */
const WbParabox=nebulaFX({ id:'wb_parabox', name:'Recursive Box', tag:'recursive world nesting · infinite zoom',
  blurb:'Patrick\'s Parabox-style recursion: the box in this room contains the room — including the box, which contains the room again. Rays that enter the box are transformed into the room\'s own coordinates (scaled by k) and keep marching, up to 8 levels deep. The camera dives into the box along the similarity transform\'s fixed point, so one dive lands on an identical view one level down: a seamless infinite zoom.',
  fieldName:'Recursion', field:{ dive:[6,2,20,.1,'Dive time (s)'], levels:{v:7,min:1,max:8,step:1,label:'Max depth'}, tint:[.25,0,.6,.01,'Depth tint'], zoom:{v:'Dive',options:['Dive','Still'],label:'Camera'} },
  build:()=>new NEB.System(),
  sceneGLSL:WB_LIB+`#define QKEXTRA
    uniform float uK,uLv,uTint,uDiveF; uniform vec3 uBO,uBL,uBH;
    float W(vec3 p){ float d=1e9; gM=0;
      float fl=max(wbBox(p-vec3(0.,-.25,0.),vec3(2.3,.25,2.3)),-1.); d=fl; gM=1;
      float wall=max(wbBox(p-vec3(0.,.25,0.),vec3(2.3,.25,2.3)),-wbBox(p-vec3(0.,.25,0.),vec3(2.,.4,2.))); if(wall<d){ d=wall; gM=2; }
      float inner=min(wbBox(p-vec3(-1.25,.25,.75),vec3(.25,.25,.75)),wbBox(p-vec3(.25,.25,1.25),vec3(.75,.25,.25))); if(inner<d){ d=inner; gM=2; }
      float pl=wbBox(p-vec3(-1.25,.2,-1.25),vec3(.2,.2,.2))-.04; if(pl<d){ d=pl; gM=3; }
      float goal=max(wbBox(p-vec3(1.25,0.,1.25),vec3(.22,.01,.22)),-wbBox(p-vec3(1.25,0.,1.25),vec3(.17,.1,.17))); if(goal<d){ d=goal; gM=4; }
      /* the box: solid up to its inner floor; the top slab is the recursive window volume */
      float bx=wbBox(p-vec3(uBO.x,(uBL.y)*.5,uBO.z),vec3((uBH.x-uBL.x)*.5,uBL.y*.5,(uBH.z-uBL.z)*.5)); if(bx<d){ d=bx; gM=5; }
      return d; }`+wbMarch('W',90)+`
    vec3 albedo(int m,vec3 p){ if(m==1){ vec2 g=floor(p.xz*2.); return mix(vec3(.36,.62,.52),vec3(.32,.56,.47),mod(g.x+g.y,2.)); } if(m==2) return vec3(.2,.32,.3); if(m==3) return vec3(.95,.45,.6); if(m==4) return vec3(.9,.95,.9); return vec3(.95,.62,.25); }
    void qkExtra(vec3 ro,vec3 rd,inout vec3 c,inout float dist){ float tmax=min(dist,80.); vec3 tau=mix(vec3(1.),vec3(.75,.85,1.),uTint); vec3 tc=pow(tau,vec3(-uDiveF)); bool done=false;
      for(int lv=0;lv<8;lv++){ if(float(lv)>=uLv) break;
        vec2 tb=wbAABB(ro,rd,uBL,uBH); float tw=(tb.x<tb.y&&tb.y>0.)?max(tb.x,0.):1e9;
        float t=WT(ro,rd,0.,min(tw,tmax));
        if(t>0.){ vec3 p=ro+rd*t; W(p); int m=gM; vec3 n=WN(p); vec3 L=normalize(vec3(.4,.9,.3)); float dif=max(dot(n,L),0.), ao=WAO(p,n), sh=WS(p+n*.01,L,8.);
          vec3 col=albedo(m,p)*(dif*sh*1.1+.45*ao); if(m==5){ float e=max(max(abs(p.x-uBO.x)/(uBH.x-uBL.x),abs(p.z-uBO.z)/(uBH.z-uBL.z))*2.,0.); col*=.75+.25*n.y; col=mix(col,vec3(.4,.2,.05),smoothstep(.93,.98,e)*.6); }
          c=col*tc; if(lv==0) dist=t; done=true; break; }
        if(tw>=1e9||tw>tmax){ break; }
        /* enter the box: map this ray into the room's own coordinates one level down */
        vec3 pe=ro+rd*(tw+1e-4); ro=(pe-uBO)*uK; tmax=(tmax-tw)*uK; tc*=tau; if(lv==0) dist=tw; }
      if(!done&&dist<1e3) c=c*tc; }`,
  cam:(self,P,t)=>{ self.T0p=t/P.dive; const k=self.k||4.6, f=P.zoom==='Dive'?((t/P.dive)%1):0, O=self.O||[.8,0,-.6], X=O.map(v=>v*k/(k-1)), E0=[2.4,5.4,4.2], T0=[0,0,0], s=Math.pow(k,-f);
    return {eye:E0.map((v,i)=>X[i]+(v-X[i])*s),target:T0.map((v,i)=>X[i]+(v-X[i])*s),fov:.9}; },
  uniforms:(self,P)=>{ const k=4.6, hw=2.3/k, top=.5/k, s=.95, O=[.8,s-top,-.6]; self.k=k; self.O=O;
    return {uDiveF:P.zoom==='Dive'?((self.T0p||0)%1):0,uK:k,uLv:P.levels,uTint:P.tint,uBO:O,uBL:[O[0]-hw,s-top,O[2]-hw],uBH:[O[0]+hw,s+.002,O[2]+hw]}; },
  near:.002, groundY:-60, bgTop:'#0e1a1c', bgBottom:'#1c2c2e', ground:'#1c2c2e', post:{bloom:.2,bloomThresh:1.4,vignette:.35},
  presets:{ 'Recursive box':{}, 'Slow dive':{dive:12}, 'Still (look in)':{zoom:'Still'}, 'Shallow (2 levels)':{levels:2,zoom:'Still'} } });

/* ---------------------------------------------------------------- 4. Non-Euclidean looping geometry */
const WbManifold=nebulaFX({ id:'wb_manifold', name:'Infinite Fall (Manifold)', tag:'looping geometry · gravity shifts',
  blurb:'Manifold Garden\'s endless world: the architecture repeats in every direction (domain repetition), so falling off an edge just drops you back into the same space — the camera follows a falling cube forever without a seam. Every few seconds gravity swings to another axis: the camera rolls to the new "down", and surfaces are coloured by which way they face, the way Manifold Garden marks the walkable floor for each gravity.',
  fieldName:'World', field:{ period:{v:9,min:6,max:16,step:.1,label:'Repeat period'}, fall:[5,0,14,.1,'Fall speed'], shift:[6,2,20,.1,'Gravity shift every (s)'], fog:[.012,0,.12,.001,'Fog'] },
  build:()=>new NEB.System(),
  sceneGLSL:WB_LIB+`#define QKEXTRA
    uniform float uL,uWFog; uniform vec3 uUp,uBody; uniform vec3 uWSky;
    float W(vec3 p){ vec3 q=mod(p+uL*.5,uL)-uL*.5; float d=wbBox(q,vec3(2.2,.18,2.2)); gM=1;
      float pil=wbBox(vec3(abs(q.x)-1.9,q.y-1.4,abs(q.z)-1.9),vec3(.18,1.4,.18)); if(pil<d){ d=pil; gM=2; }
      float roof=max(wbBox(q-vec3(0.,2.85,0.),vec3(2.1,.12,2.1)),-wbBox(q-vec3(0.,2.85,0.),vec3(1.2,.5,1.2))); if(roof<d){ d=roof; gM=2; }
      vec3 s=q-vec3(0.,0.,-3.); float stair=1e9; for(int i=0;i<5;i++){ stair=min(stair,wbBox(s-vec3(0.,float(i)*.35-1.6,float(i)*.35),vec3(.5,.06,.2))); } if(stair<d){ d=stair; gM=3; }
      float arch=max(wbBox(q-vec3(3.,1.,0.),vec3(.25,1.,1.)),-wbBox(q-vec3(3.,.7,0.),vec3(.4,.75,.6))); if(arch<d){ d=arch; gM=2; }
      float cube=wbBox(q-vec3(-.9,.62,.8),vec3(.42))-.02; if(cube<d){ d=cube; gM=4; } return d; }`+wbMarch('W',110)+`
    void qkExtra(vec3 ro,vec3 rd,inout vec3 c,inout float dist){ vec3 sky=uWSky*(1.+.2*dot(rd,uUp)); c=sky;
      float t=WT(ro,rd,.05,120.);
      if(t>0.){ vec3 p=ro+rd*t; W(p); int m=gM; vec3 n=WN(p); vec3 an=abs(n);
        vec3 alb=an.x>.6?vec3(.95,.42,.32):an.y>.6?vec3(.25,.62,.72):vec3(.95,.78,.35); float floorness=max(dot(n,uUp),0.);
        alb=mix(alb*.75,alb*1.15+.1,floorness); if(m==4) alb=vec3(.95,.3,.25);
        vec3 L=normalize(uUp+vec3(.3,.2,.4)); float dif=max(dot(n,L),0.)*.7+.3, ao=WAO(p,n);
        vec3 col=alb*dif*ao; col=mix(col,sky,1.-exp(-t*uWFog)); c=col; dist=t; }
      /* the falling cube (not repeated) */
      vec2 tb=wbAABB(ro,rd,uBody-vec3(.3),uBody+vec3(.3)); if(tb.x<tb.y&&tb.x>0.&&tb.x<dist){ vec3 p=ro+rd*tb.x-uBody, a=abs(p); vec3 n=a.x>a.y&&a.x>a.z?vec3(sign(p.x),0,0):a.y>a.z?vec3(0,sign(p.y),0):vec3(0,0,sign(p.z));
        c=vec3(1.,.85,.4)*(.75+.35*dot(n,normalize(uUp+vec3(.3)))); dist=tb.x; } }`,
  anim:(self,P,h,T)=>{ const axes=[[0,-1,0],[-1,0,0],[0,0,-1],[1,0,0],[0,1,0],[0,0,1]]; const i=Math.floor(T/P.shift)%axes.length, j=(i+1)%axes.length, f=(T/P.shift)%1, k=Math.min(1,Math.max(0,(f-.82)/.18)), e=k*k*(3-2*k);
    const g=V3.nrm(axes[i].map((v,q)=>v+(axes[j][q]-v)*e)); self.g=g; const L=P.period, off=L/2;
    /* the body stays on the clear lines (coordinates ≡ L/2 mod L) and wraps along the fall axis — the world repeats, so the wrap is invisible */
    self.b=(self.b||[off,off,off]).map((v,q)=>{ const w=v+g[q]*P.fall*h; return Math.abs(g[q])>.3?((w%L)+L)%L:off; }); },
  cam:(self,P)=>{ const g=self.g||[0,-1,0], b=self.b||[P.period/2,P.period/2,P.period/2], up=g.map(v=>-v), side=Math.abs(g[1])>.5?[1,0,0]:[0,1,0], s2=V3.nrm(V3.crs(up,side));
    return {eye:[b[0]+up[0]*3.2+s2[0]*2.6+side[0]*1.2,b[1]+up[1]*3.2+s2[1]*2.6+side[1]*1.2,b[2]+up[2]*3.2+s2[2]*2.6+side[2]*1.2],target:[b[0]+g[0]*2.5,b[1]+g[1]*2.5,b[2]+g[2]*2.5],up:s2,fov:1.05}; },
  uniforms:(self,P)=>({uL:P.period,uWFog:P.fog,uUp:(self.g||[0,-1,0]).map(v=>-v),uBody:self.b||[0,0,0],uWSky:[.82,.8,.77]}),
  groundY:-1e4, bgTop:'#eeeae4', bgBottom:'#eeeae4', post:{bloom:.15,bloomThresh:1.5,vignette:.2,contrast:1.15,saturation:1.15},
  presets:{ 'Infinite fall':{}, 'Dense lattice':{period:6.5}, 'Slow drift':{fall:1.5,shift:10}, 'Clear air':{fog:.012} } });
WbManifold.hud=function(){ const g=this.g||[0,-1,0]; const n=['x','y','z'][g.map(Math.abs).indexOf(Math.max(...g.map(Math.abs)))]; return 'gravity → '+(g[['x','y','z'].indexOf(n)]<0?'−':'+')+n; };

/* ---------------------------------------------------------------- 5. Time rewind on objects */
const WbRewind=nebulaFX({ id:'wb_rewind', name:'Time Rewind', tag:'per-object time reversal',
  blurb:'The Entropy Centre\'s trick: a stone bridge is shattered by a projectile and its blocks tumble and scatter under real (CPU) rigid-block physics while every frame is recorded — then the bridge is rewound, each block flying back along its own recorded path with afterimage ghosts and time sparks, until it is whole again. The little orange walker keeps moving forward the whole time: only the objects are rewound, not you.',
  fieldName:'Rewind', field:{ rewindSpeed:[1.8,.5,4,.05,'Rewind speed ×'], force:[9,2,20,.1,'Impact force'], ghosts:{v:3,min:0,max:6,step:1,label:'Afterimages'}, stone:'#a89c8c', timeCol:'#40d0ff' },
  build:(P,self)=>{ const s=new NEB.System();
    self.comet=nE([[3,4],[.008,.012]],[NI.Mass(1),NI.Life(.25,.4),NI.Radius(18,28)],[NB.Color('#ffd27a','#ff4a10'),NB.Alpha(1,0),NB.Scale(1,.2)],{body:nbody('glow')});
    self.boom=nE([[70,90],[.01,.01]],[NI.Mass(1),NI.Life(.5,1.1),NI.Radius(6,14),NI.Velocity(NS(150,420),[0,1,0],180)],[NB.Color('#fff2a0','#ff3b00'),NB.Alpha(1,0),NB.Scale(1,.2),NB.Gravity(2)],{body:nbody('dot')});
    self.spark=nE([[6,9],[.01,.015]],[NI.Mass(1),NI.Life(.35,.7),NI.Radius(4,8),NI.Position(NZ.Sphere(25)),NI.Velocity(NS(20,60),[0,1,0],180)],[NB.Color('#ffffff',P.timeCol),NB.Alpha(1,0),NB.Scale(1,.1)],{body:nbody('dot')});
    s.add(self.comet).add(self.boom).add(self.spark); self.reset=true; return s; },
  anim:(self,P,h,T)=>{ const rnd=Math.random;
    if(self.reset){ self.reset=false; self.B=[]; const add=(p,e,c)=>self.B.push({p0:p.slice(),e,c:c||rnd()*.15});
      [-1.5,1.5].forEach(x=>{ for(let i=0;i<4;i++) add([x,.25+i*.5,0],[.25,.25,.3]); }); for(let i=0;i<7;i++) add([-1.5+i*.5,2.125,0],[.25,.125,.38]); for(let i=0;i<5;i++) add([-1+i*.5,2.5,0],[.22,.25,.22]);
      self.B.forEach(b=>{ b.p=b.p0.slice(); b.v=[0,0,0]; b.q=[0,0,0,1]; b.w=[0,0,0]; }); self.rec=[]; self.state='intact'; self.st=0; self.acc=0; }
    self.st+=h; const B=self.B, N=B.length; const snap=()=>{ const f=new Float32Array(N*7); B.forEach((b,i)=>{ f.set(b.p,i*7); f.set(b.q,i*7+3); }); self.rec.push(f); };
    const step=dt=>{ for(const b of B){ b.v[1]-=9.8*dt; for(let k=0;k<3;k++) b.p[k]+=b.v[k]*dt; const wl=Math.hypot(...b.w); if(wl>1e-4) b.q=wbQmul(wbQuat(b.w.map(x=>x/wl),wl*dt),b.q);
        /* lowest corner against the ground */ let lo=1e9; for(let c=0;c<8;c++){ const v=[(c&1?1:-1)*b.e[0],(c&2?1:-1)*b.e[1],(c&4?1:-1)*b.e[2]], q=b.q, ix=q[3]*v[0]+q[1]*v[2]-q[2]*v[1], iy=q[3]*v[1]+q[2]*v[0]-q[0]*v[2], iz=q[3]*v[2]+q[0]*v[1]-q[1]*v[0], iw=-q[0]*v[0]-q[1]*v[1]-q[2]*v[2];
          lo=Math.min(lo,iy*q[3]+iw*-q[1]+iz*-q[0]-ix*-q[2]); }
        if(b.p[1]+lo<0){ b.p[1]-=b.p[1]+lo; if(b.v[1]<0) b.v[1]*=-.25; b.v[0]*=.85; b.v[2]*=.85; b.w=b.w.map(x=>x*.8); if(Math.abs(b.v[1])<.4) b.v[1]=0; } }
      for(let i=0;i<N;i++) for(let j=i+1;j<N;j++){ const a=B[i], c=B[j], d=[c.p[0]-a.p[0],c.p[1]-a.p[1],c.p[2]-a.p[2]], l=Math.hypot(...d)||1e-4, r=(a.e[0]+a.e[1]+a.e[2]+c.e[0]+c.e[1]+c.e[2])/3*1.05;
        if(l<r){ const k=(r-l)/2/l; for(let q=0;q<3;q++){ a.p[q]-=d[q]*k; c.p[q]+=d[q]*k; } const rv=(c.v[0]-a.v[0])*d[0]/l+(c.v[1]-a.v[1])*d[1]/l+(c.v[2]-a.v[2])*d[2]/l; if(rv<0) for(let q=0;q<3;q++){ const im=rv*d[q]/l*.5; a.v[q]+=im; c.v[q]-=im; } } } };
    const fly=.7, hit=1.3; self.proj=null;
    if(self.state==='intact'){ if(self.st>fly&&self.st<hit){ const k=(self.st-fly)/(hit-fly); self.proj=[-7+7*k,2.6-.3*k,0]; self.comet.pos=self.proj.map(v=>v*100); if(!self.comet.emitting) self.comet.emit(); }
      if(self.st>=hit){ self.comet.stop(); self.boom.pos=[0,230,0]; self.boom.emit(1); const imp=[0,2.3,0]; for(const b of B){ const d=b.p.map((v,k)=>v-imp[k]), l=Math.hypot(...d)||1e-3, s=P.force*Math.exp(-l*.55);
          b.v=[d[0]/l*s+(rnd()-.5)*2,d[1]/l*s*.6+rnd()*3,d[2]/l*s+(rnd()-.5)*3]; b.w=[(rnd()-.5)*9,(rnd()-.5)*9,(rnd()-.5)*9]; } self.state='collapse'; self.st=0; self.rec=[]; snap(); } }
    else if(self.state==='collapse'){ self.acc+=h; while(self.acc>=1/60){ self.acc-=1/60; step(1/60); snap(); } if(self.st>3){ self.state='hold'; self.st=0; } }
    else if(self.state==='hold'){ if(self.st>.5){ self.state='rewind'; self.st=0; self.ri=self.rec.length-1; } }
    else if(self.state==='rewind'){ self.ri-=h*60*P.rewindSpeed; const i=Math.max(0,Math.round(self.ri)), f=self.rec[i]; B.forEach((b,j)=>{ b.p=Array.from(f.subarray(j*7,j*7+3)); b.q=Array.from(f.subarray(j*7+3,j*7+7)); });
      const b=B[Math.floor(rnd()*N)]; self.spark.pos=b.p.map(v=>v*100); if(!self.spark.emitting) self.spark.emit(); if(i===0){ self.spark.stop(); self.state='restored'; self.st=0; } }
    else if(self.state==='restored'){ if(self.st>1){ self.reset=true; } }
    self.walker=[Math.sin(T*.5)*3.2,.22,1.8]; },
  draw2:(self,ctx,P)=>{ if(!self.B) return; if(!self.bs){ self.bs=wbBoxSys(); self.gs=wbBoxSys({tex:'white',blend:2,lit:false}); }
    const stone=hex2lin(P.stone), tc=hex2lin(P.timeCol), rw=self.state==='rewind'; const qn=q=>{ const l=Math.hypot(...q)||1; return q.map(x=>x/l); };
    self.bs.parts=self.B.map(b=>({pos:b.p,size:[b.e[0]*2,b.e[1]*2,b.e[2]*2],q:qn(b.q),col:[stone[0]*(.85+b.c)+(rw?tc[0]*.25:0),stone[1]*(.85+b.c)+(rw?tc[1]*.25:0),stone[2]*(.85+b.c)+(rw?tc[2]*.25:0),1],tile:0,rot:0,vel:[0,0,0],age:0,life:1}));
    self.gs.parts=[]; if(rw&&self.rec.length) for(let g=1;g<=P.ghosts;g++){ const i=Math.min(self.rec.length-1,Math.round(self.ri)+g*9), f=self.rec[i], a=.28*(1-g/(P.ghosts+1));
      self.B.forEach((b,j)=>self.gs.parts.push({pos:Array.from(f.subarray(j*7,j*7+3)),size:[b.e[0]*2,b.e[1]*2,b.e[2]*2],q:qn(Array.from(f.subarray(j*7+3,j*7+7))),col:[tc[0]*a,tc[1]*a,tc[2]*a,1],tile:0,rot:0,vel:[0,0,0],age:0,life:1})); }
    QKR.draw({systems:[self.bs,self.gs]},ctx); },
  objects:self=>self.walker?[{c:self.walker,r:.22,col:'#ff8a20'}]:[],
  sceneGLSL:WB_LIB+`#define QKGROUND
    #define QKEXTRA
    uniform vec4 uBlk[24]; uniform float uRw; uniform vec3 uTC;
    vec3 qkGround(vec3 p,vec3 rd,vec3 alb,vec3 lit){ float s=0.; for(int i=0;i<24;i++){ vec4 b=uBlk[i]; if(b.w<=0.) continue; vec2 d=p.xz-b.xz; s+=exp(-dot(d,d)/(b.w*b.w*2.))*.55*exp(-b.y*.35); }
      vec3 c=lit*(1.-clamp(s,0.,.75)); vec2 g=abs(fract(p.xz*2.-vec2(0.,uT*3.))-.5); c+=uTC*smoothstep(.46,.5,max(g.x,g.y))*uRw*.35; return c; }
    void qkExtra(vec3 ro,vec3 rd,inout vec3 c,inout float dist){ if(uRw>0.){ float l=dot(c,vec3(.3,.5,.2)); c=mix(c,vec3(l)*mix(vec3(1.),uTC,.6),.45*uRw)*(.92+.08*sin(vUv.y*600.+uT*40.)); } }`,
  uniforms:(self,P)=>{ const a=new Float32Array(96); (self.B||[]).slice(0,24).forEach((b,i)=>a.set([b.p[0],b.p[1],b.p[2],(b.e[0]+b.e[2])*.9],i*4)); return {uBlk:{v4:a},uRw:self.state==='rewind'?1:0,uTC:hex2lin(P.timeCol)}; },
  camDist:7.5, camHeight:3, orbit:.5, autoOrbit:.03, target:[0,1.2,0], groundY:0, bgTop:'#0d1220', bgBottom:'#2a3040', ground:'#4a4e58', post:{bloom:.7,bloomThresh:.9},
  presets:{ 'Time rewind':{}, 'Slow rewind':{rewindSpeed:.8}, 'Big blast':{force:16}, 'Golden time':{timeCol:'#ffc840',stone:'#7c8494'} } });
WbRewind.hud=function(){ return ({intact:'intact',collapse:'● RECORDING — collapse',hold:'paused',rewind:'◀◀ REWINDING objects — the walker is unaffected',restored:'restored'})[this.state]||''; };

/* ---------------------------------------------------------------- 6. Era shifting */
const WbEra=nebulaFX({ id:'wb_era', name:'Era Shift', tag:'two timelines in one pass',
  blurb:'Titanfall 2\'s "Effect and Cause" and Dishonored 2\'s timepiece: the same hall exists twice — the gleaming past (lit lamps, banners, polished floor) and the ruined present (collapsed ceiling open to the moon, rubble, moss) — and both are in the shader at once. Swap mode jumps between them instantly with a flash; Timepiece mode shows the other era through a handheld lens; Wipe mode sweeps a time front across the screen.',
  fieldName:'Timelines', field:{ mode:{v:'Swap',options:['Swap','Timepiece lens','Wipe'],label:'Mode'}, swapEvery:[2.6,.8,8,.05,'Swap every (s)'], walk:[1.2,0,4,.01,'Walk speed'], lensR:[.22,.1,.45,.005,'Lens size'] },
  build:()=>wbDust(5,180,'#ffe8c8',160),
  sceneGLSL:WB_LIB+`#define QKEXTRA
    uniform int uMode; uniform float uEraA,uWipe,uFlash,uLensR; uniform vec2 uLensC; float gEra;
    float W(vec3 p){ float d=p.y; gM=1; float ce=3.4-p.y; if(ce<d){ d=ce; gM=2; } float wl=2.7-abs(p.x); if(wl<d){ d=wl; gM=3; }
      float zc=mod(p.z+1.75,3.5)-1.75; float pil=wbBox(vec3(abs(p.x)-2.35,p.y-1.7,zc),vec3(.3,1.7,.32)); if(pil<d){ d=pil; gM=4; }
      float beam=wbBox(vec3(p.x,p.y-3.15,zc),vec3(2.7,.22,.26)); if(beam<d){ d=beam; gM=4; }
      if(gEra<.5){ float ban=wbBox(vec3(abs(p.x)-2.02,p.y-2.1,zc),vec3(.02,.75,.24)); if(ban<d){ d=ban; gM=6; } float lamp=wbBox(vec3(p.x,p.y-2.88,zc),vec3(.35,.05,.12)); if(lamp<d){ d=lamp; gM=7; } }
      else { float carve=(wbF(p*vec3(.45,.6,.3)+2.)-.56)*3.; carve*=smoothstep(1.,2.2,p.y); d=max(d,-carve);
        vec2 cell=floor(p.xz/.9); float hh=wbH(vec3(cell,3.)); if(hh>.45&&abs(p.x)<2.){ vec3 q=vec3(fract(p.x/.9)-.5,p.y,fract(p.z/.9)-.5)*.9; q.xz*=wbRot(hh*6.); float r=wbBox(q-vec3(0.,.08,0.),vec3(.1+.18*hh,.08+.12*fract(hh*7.),.12+.1*fract(hh*13.))); if(r<d){ d=r; gM=5; } } }
      return d; }`+wbMarch('W',100,.85)+`
    vec3 shade(vec3 p,vec3 n,vec3 rd,int m){ vec3 alb=m==1?vec3(.55,.5,.45):m==2?vec3(.5,.48,.45):m==3?vec3(.62,.58,.52):m==4?vec3(.7,.66,.6):m==5?vec3(.42,.4,.38):m==6?vec3(.6,.06,.05):vec3(1.);
      float ao=WAO(p,n), z=p.z, lz=floor(z/3.5+.5)*3.5; vec3 c;
      if(gEra<.5){ vec3 lp=vec3(0.,2.75,lz), d=lp-p; float att=1./(1.+dot(d,d)*.25); c=alb*(vec3(1.,.8,.55)*max(dot(n,normalize(d)),0.)*att*1.7+vec3(.1,.08,.06)*ao);
        if(m==7) c=vec3(1.,.9,.7)*3.; if(m==1){ vec3 r=reflect(rd,n); c+=vec3(1.,.85,.6)*pow(max(dot(r,normalize(lp-p)),0.),40.)*.8; vec2 tg=abs(fract(p.xz*1.)-.5); c*=.85+.15*step(.48,max(tg.x,tg.y)); } }
      else { vec3 L=normalize(vec3(-.3,1.,-.4)); float sh=WS(p+n*.02,L,10.); alb=mix(alb,vec3(.25,.4,.18),smoothstep(.55,.75,wbF(p*2.))*(m==3||m==4?1.:.4)); c=alb*(vec3(.55,.65,.95)*max(dot(n,L),0.)*sh*1.1+vec3(.05,.07,.12)*ao); }
      return c; }
    vec3 sky(vec3 rd){ return gEra<.5?vec3(.05,.04,.03):mix(vec3(.02,.03,.07),vec3(.12,.16,.3),rd.y)+vec3(.9,.95,1.)*pow(max(dot(rd,normalize(vec3(-.3,1.,-.4))),0.),400.)*6.; }
    void qkExtra(vec3 ro,vec3 rd,inout vec3 c,inout float dist){ vec2 sp=(vUv-.5)*vec2(1.6,1.); float lens=length((vUv-uLensC)*vec2(1.6,1.));
      gEra=uMode==0?uEraA:uMode==1?(lens<uLensR?1.-uEraA:uEraA):(vUv.x<uWipe?1.:0.);
      vec3 rd2=rd; if(uMode==1&&lens<uLensR) rd2=normalize(rd+(vec3(0.)));
      float t=WT(ro,rd2,.02,60.); vec3 col; if(t>0.){ vec3 p=ro+rd2*t; W(p); int m=gM; col=shade(p,WN(p),rd2,m); col=mix(col,sky(rd2)*.5+(gEra<.5?vec3(.06,.05,.04):vec3(.03,.04,.08)),1.-exp(-t*.06)); dist=t; } else col=sky(rd2);
      if(uMode==1){ float rim=smoothstep(uLensR+.018,uLensR+.006,lens)*smoothstep(uLensR-.004,uLensR+.004,lens); col=mix(col,vec3(.75,.55,.22)*(.6+.6*sin(atan(vUv.y-uLensC.y,vUv.x-uLensC.x)*30.)),rim);
        if(lens<uLensR) col+=vec3(.1,.15,.2)*pow(lens/uLensR,6.); }
      if(uMode==2){ col+=vec3(.6,.85,1.)*exp(-pow((vUv.x-uWipe)*90.,2.))*2.; }
      c=col+vec3(.85,.9,1.)*uFlash; }`,
  anim:(self,P,h,T)=>{ self.z=(self.z||0)-P.walk*h; if(self.z<-350) self.z+=350; const e=Math.floor(T/P.swapEvery)%2; if(e!==self.era){ if(self.era!=null&&P.mode==='Swap') self.flash=1; self.era=e; } self.flash=Math.max(0,(self.flash||0)-h*3.5); self.T=T; },
  cam:(self,P,t)=>{ const z=self.z||0, sw=Math.sin(t*.35)*.5; return {eye:[sw*.6,1.65+Math.sin(t*1.7)*.03,z],target:[sw*1.2,1.55,z-5]}; },
  uniforms:(self,P,t)=>({uMode:{i:['Swap','Timepiece lens','Wipe'].indexOf(P.mode)},uEraA:self.era||0,uWipe:.5+.45*Math.sin(t*.6),uFlash:self.flash||0,uLensR:P.lensR,uLensC:[.68+.04*Math.sin(t*.9),.36+.03*Math.sin(t*1.3)]}),
  groundY:-60, bgTop:'#000000', bgBottom:'#000000', post:{bloom:.7,bloomThresh:.9,vignette:.35},
  presets:{ 'Era swap':{}, 'Timepiece lens':{mode:'Timepiece lens'}, 'Time wipe':{mode:'Wipe'}, 'Rapid jumps':{swapEvery:1} } });
WbEra.hud=function(){ return this.era?'present (ruins)':'past'; };

/* ---------------------------------------------------------------- 7. Reality lens sphere */
const WbLens=nebulaFX({ id:'wb_lens', name:'Reality Lens', tag:'localized parallel-world sphere',
  blurb:'Control / The Medium: a sphere of altered reality drifts through a town square. Rays are refracted as they cross its skin, and inside it the world is the spirit dimension — inverted, hue-shifted colours, glowing edge lines, and geometry that only exists there (floating shards and rings). Switch to Split-screen for The Medium\'s side-by-side view of both realities from one camera.',
  fieldName:'Lens', field:{ mode:{v:'Sphere',options:['Sphere','Split-screen'],label:'Mode'}, radius:[1.6,.5,3.5,.01,'Sphere radius'], ior:[1.12,1,1.6,.005,'Refraction'], drift:[.35,0,1.5,.01,'Drift speed'], spirit:'#60e8ff' },
  build:(P,self)=>{ const s=new NEB.System(); self.mote=nE([[3,5],[.03,.05]],[NI.Mass(1),NI.Life(1.5,2.5),NI.Radius(3,6),NI.Position(NZ.Sphere(120))],[NB.RandomDrift(8,8,8,.1),NB.Color(P.spirit,'#ffffff'),NB.Alpha(1,0),NB.Scale(1,.2)],{body:nbody('dot')}); s.add(self.mote.emit()); return s; },
  sceneGLSL:WB_LIB+`#define QKEXTRA
    uniform vec3 uLC,uSC; uniform float uLR,uIor,uSplit; uniform int uMode; float gS;
    float W(vec3 p){ float d=p.y; gM=1; vec3 q=p; q.xz=abs(q.xz);
      float b1=wbBox(p-vec3(-5.,1.6,-4.),vec3(1.6,1.6,1.4)), b2=wbBox(p-vec3(4.5,2.2,-4.5),vec3(1.4,2.2,1.6)), b3=wbBox(p-vec3(5.5,1.2,2.5),vec3(1.2,1.2,1.4)), b4=wbBox(p-vec3(-5.5,1.,3.),vec3(1.,1.,1.6));
      float bb=min(min(b1,b2),min(b3,b4)); if(bb<d){ d=bb; gM=2; }
      float fo=max(wbCyl(p-vec3(0.,.25,0.),1.2,.25),-wbCyl(p-vec3(0.,.4,0.),1.,.25)); fo=min(fo,wbCyl(p-vec3(0.,.8,0.),.15,.8)); if(fo<d){ d=fo; gM=3; }
      float lp=wbCyl(vec3(q.x-3.,p.y-1.2,q.z-3.),.05,1.2); if(lp<d){ d=lp; gM=4; }
      if(gS>.5){ for(int i=0;i<6;i++){ float a=float(i)*1.047+uT*.3; vec3 c=vec3(cos(a)*2.6,1.6+.5*sin(uT+float(i)),sin(a)*2.6); vec3 r=p-c; r.xy*=wbRot(uT+float(i)); r.yz*=wbRot(uT*.7); float sh=(abs(r.x)+abs(r.y)*.5+abs(r.z))-.28; if(sh<d){ d=sh; gM=5; } }
        vec3 r=p-vec3(0.,2.6,0.); r.xy*=wbRot(uT*.4); float ring=wbTor(r,vec2(1.4,.04)); r.yz*=wbRot(1.57); ring=min(ring,wbTor(r,vec2(1.1,.03))); if(ring<d){ d=ring; gM=6; } }
      return d; }`+wbMarch('W',90)+`
    vec3 shade(vec3 p,vec3 n,vec3 rd,int m){ vec3 alb=m==1?vec3(.5,.48,.44)*(.85+.15*step(.5,fract(p.x*.8)+fract(p.z*.8)*0.)):m==2?vec3(.75,.55,.42):m==3?vec3(.62,.62,.66):m==4?vec3(.15):vec3(1.);
      if(m==2){ vec3 w=abs(fract(p*vec3(1.25,1.,1.25))-.5); alb*=1.-.6*step(.3,min(max(w.x,w.z),.5))*step(w.y,.3)*step(.4,p.y); }
      vec3 L=normalize(vec3(.5,.8,.3)); float dif=max(dot(n,L),0.), ao=WAO(p,n), sh=WS(p+n*.02,L,10.); vec3 c=alb*(vec3(1.15,1.05,.95)*dif*sh+vec3(.3,.36,.45)*ao);
      if(gS>.5){ c=vec3(1.)-c*1.15; c=mix(c,uSC*dot(c,vec3(.4)),.55); vec3 g=abs(fract(p*2.)-.5); float e=smoothstep(.46,.5,max(max(g.x,g.y),g.z)); c+=uSC*e*.8+uSC*pow(1.-abs(dot(n,rd)),3.)*.8; if(m==5||m==6) c=uSC*2.5+vec3(1.)*.5; }
      return c; }
    vec3 sky(vec3 rd){ return gS>.5?mix(vec3(.02,.0,.05),uSC*.25,clamp(rd.y+.3,0.,1.)):mix(vec3(.8,.82,.85),vec3(.35,.55,.85),clamp(rd.y*1.5,0.,1.)); }
    vec3 trace(vec3 ro,vec3 rd,float t0,float t1,inout float th){ float t=WT(ro,rd,t0,t1); if(t>0.){ vec3 p=ro+rd*t; W(p); int m=gM; th=t; vec3 c=shade(p,WN(p),rd,m); return mix(c,sky(rd),1.-exp(-t*.012)); } th=-1.; return sky(rd); }
    void qkExtra(vec3 ro,vec3 rd,inout vec3 c,inout float dist){ float th;
      if(uMode==1){ gS=vUv.x>uSplit?1.:0.; c=trace(ro,rd,.02,80.,th); if(th>0.) dist=th; c+=uSC*exp(-pow((vUv.x-uSplit)*160.,2.))*1.5; return; }
      vec3 oc=ro-uLC; float b=dot(oc,rd), h=b*b-dot(oc,oc)+uLR*uLR; gS=0.;
      if(h<=0.){ c=trace(ro,rd,.02,80.,th); if(th>0.) dist=th; return; }
      h=sqrt(h); float t0=-b-h, t1=-b+h; bool inside=t0<0.;
      if(!inside){ c=trace(ro,rd,.02,t0,th); if(th>0.){ dist=th; return; } }
      /* inside the sphere: refract at the skin, march the other reality until we leave it */
      vec3 pe=inside?ro:ro+rd*t0, ne=normalize(pe-uLC), rd2=inside?rd:refract(rd,ne,1./uIor); if(dot(rd2,rd2)<.5) rd2=rd;
      vec3 oc2=pe-uLC; float b2=dot(oc2,rd2), h2=max(b2*b2-dot(oc2,oc2)+uLR*uLR,0.); float tx=-b2+sqrt(h2);
      gS=1.; vec3 ci=trace(pe,rd2,.001,tx,th); float fr=inside?0.:pow(1.-abs(dot(ne,rd)),3.);
      if(th>0.){ c=ci; dist=(inside?0.:t0)+th; }
      else { vec3 px=pe+rd2*tx, nx=normalize(px-uLC); vec3 rd3=refract(rd2,-nx,uIor); if(dot(rd3,rd3)<.5) rd3=rd2; gS=0.; c=trace(px,rd3,.01,80.,th); if(th>0.) dist=(inside?0.:t0)+tx+th; c=mix(c,c*uSC*1.4,.25); }
      c+=uSC*(fr*1.6+.04); }`,
  anim:(self,P,h,T)=>{ const a=T*P.drift; self.lc=[Math.sin(a)*3.4,1.5+.3*Math.sin(a*1.7),Math.sin(a*2.)*1.8]; if(self.mote) self.mote.pos=self.lc.map(v=>v*100); },
  uniforms:(self,P,t)=>({uLC:self.lc||[0,1.5,0],uLR:P.radius,uIor:P.ior,uSC:hex2lin(P.spirit),uMode:{i:P.mode==='Split-screen'?1:0},uSplit:.5+.18*Math.sin(t*.4)}),
  camDist:9, camHeight:3.2, orbit:.3, autoOrbit:.02, target:[0,1.2,0], groundY:-60, bgTop:'#5a7fb0', bgBottom:'#c8d4e0', post:{bloom:.6,bloomThresh:1,exposure:.8,contrast:1.25,saturation:1.2},
  presets:{ 'Reality lens':{}, 'Split-screen (The Medium)':{mode:'Split-screen'}, 'Big bubble':{radius:3}, 'Strong lens':{ior:1.45}, 'Crimson otherworld':{spirit:'#ff3060'} } });

/* ---------------------------------------------------------------- 8. CCTV monitors */
const WbCCTV=nebulaFX({ id:'wb_cctv', name:'CCTV Monitors', tag:'live remote cameras → screen textures',
  blurb:'A security room whose four monitors are live feeds from four sweeping cameras: an infrared vault (the laser grid is invisible to the eye but shows up on IR), a server corridor with a patrolling drone, a lobby, and the security room itself — a true video-feedback loop, since that feed contains the monitors (one frame behind, double-buffered). Each feed is a full render into a texture, then shown with CRT scanlines, barrel distortion and noise. Tap a monitor to view that feed full-screen; tap again to go back.',
  fieldName:'Security', field:{ feedRes:[.4,.15,1,.01,'Feed resolution'], sweep:[1,0,3,.01,'Camera sweep'], crt:[1,0,2,.01,'CRT effect'], laserCol:'#ff2030' },
  build:()=>wbDust(4,150,'#d0e0ff',200),
  sceneGLSL:WB_LIB+`#define QKEXTRA
    uniform int uIR,uSel; uniform float uCrt; uniform vec3 uDrone,uLaser; uniform sampler2D uF0,uF1,uF2,uF3;
    float room(vec3 p,vec3 c,vec3 h){ return max(-wbBox(p-c,h),wbBox(p-c,h+.3)); }
    float W(vec3 p){ float d=1e9; gM=1;
      d=min(min(room(p,vec3(0.,2.,0.),vec3(4.,2.,4.)),room(p,vec3(30.,2.,0.),vec3(4.,2.,4.))),min(room(p,vec3(60.,2.,0.),vec3(2.2,2.,8.)),room(p,vec3(90.,2.,0.),vec3(5.,2.,5.))));
      float desk=wbBox(p-vec3(0.,.75,-2.4),vec3(2.2,.05,.6)); desk=min(desk,wbBox(vec3(abs(p.x)-2.,p.y-.37,p.z+2.4),vec3(.05,.37,.55))); if(desk<d){ d=desk; gM=2; }
      float ch=wbBox(p-vec3(.3,.5,-1.2),vec3(.3,.05,.3)); ch=min(ch,wbBox(p-vec3(.3,.85,-.92),vec3(.3,.35,.04))); if(ch<d){ d=ch; gM=3; }
      float frame=wbBox(p-vec3(0.,1.75,-3.78),vec3(1.55,1.,.08)); if(frame<d){ d=frame; gM=4; }
      float ped=wbCyl(p-vec3(30.,.5,0.),.5,.5); if(ped<d){ d=ped; gM=5; } vec3 g=p-vec3(30.,1.45,0.); g.xz*=wbRot(uT); float gem=(abs(g.x)+abs(g.y)*.7+abs(g.z))-.38; if(gem<d){ d=gem; gM=6; }
      vec3 r=vec3(abs(p.x-60.)-1.6,p.y-1.3,mod(p.z+1.,2.)-1.); float rack=wbBox(r,vec3(.4,1.3,.7)); if(rack<d){ d=rack; gM=7; }
      vec3 l=vec3(abs(p.x-90.)-2.5,p.y-2.,abs(p.z)-2.5); float pil=wbCyl(l,.35,2.); if(pil<d){ d=pil; gM=8; } float pl=length(p-vec3(90.,.6,0.))-.6; if(pl<d){ d=pl; gM=9; }
      return d; }`+wbMarch('W',90)+`
    vec3 feed(int i,vec2 uv){ return i==0?texture(uF0,uv).rgb:i==1?texture(uF1,uv).rgb:i==2?texture(uF2,uv).rgb:texture(uF3,uv).rgb; }
    vec3 crt(int i,vec2 uv,float strength){ vec2 q=uv-.5; q*=1.+dot(q,q)*.18*strength; vec2 u=q+.5; if(any(lessThan(u,vec2(0.)))||any(greaterThan(u,vec2(1.)))) return vec3(0.);
      vec3 c=feed(i,u); if(i==1) c=vec3(dot(c,vec3(.3,.55,.15))); float sl=.85+.15*sin(u.y*300.); float nz=wbH(vec3(u*400.,floor(uT*24.))); c=c*mix(1.,sl,strength)+vec3(nz)*.06*strength; c*=1.-dot(q,q)*1.2*strength;
      if(length((u-vec2(.08,.9))*vec2(1.6,1.))<.025&&fract(uT*.8)<.5) c=vec3(1.,.1,.1)*2.; if(u.y>.05&&u.y<.09&&u.x>.05&&u.x<.05+.06*float(i+1)) c=vec3(.9); return c; }
    void qkExtra(vec3 ro,vec3 rd,inout vec3 c,inout float dist){
      if(uSel>=0&&uIR==0){ c=crt(uSel,vUv,uCrt)*1.2; dist=1.; return; }
      float t=WT(ro,rd,.02,min(dist,40.)); vec3 col=vec3(0.);
      if(t>0.){ vec3 p=ro+rd*t; W(p); int m=gM; vec3 n=WN(p); float ao=WAO(p,n);
        vec3 alb=m==1?(p.x>80.?vec3(.7,.66,.6):p.x>50.?vec3(.25,.28,.32):p.x>20.?vec3(.4,.38,.36):vec3(.32,.34,.38)):m==2?vec3(.35,.25,.18):m==3?vec3(.1):m==4?vec3(.05):m==5?vec3(.5):m==6?vec3(.3,.9,1.):m==7?vec3(.06,.07,.08):m==8?vec3(.85,.82,.78):vec3(.2,.5,.2);
        vec3 lp=vec3(floor((p.x+15.)/30.)*30.,3.7,0.), dl=lp-p; float li=(p.x<10.?.75:1.4)/(1.+dot(dl,dl)*.08); col=alb*(max(dot(n,normalize(dl)),0.)*li*vec3(1.,.95,.85)+.12*ao);
        if(m==6) col+=vec3(.3,.9,1.)*.8; if(m==7){ vec2 led=fract(vec2(p.y*6.,p.z*5.)); col+=vec3(.2,1.,.4)*step(.85,led.x)*step(.8,led.y)*step(.5,fract(wbH(floor(p*vec3(1,6,5)))+uT*.7))*3.; }
        if(p.x<10.&&p.z<-2.){ col+=vec3(.3,.45,.55)*.5*exp(-(p.z+3.7)*1.2)*smoothstep(4.,0.,abs(p.x)); }
        dist=t; } else col=vec3(.01);
      /* monitors on the security-room wall: 2×2 screens sampling the feed textures */
      float tz=(-3.69-ro.z)/rd.z; if(rd.z<0.&&tz>0.&&tz<dist+.01){ vec3 p=ro+rd*tz; vec2 s=(p.xy-vec2(0.,1.75)); for(int i=0;i<4;i++){ vec2 cc=vec2(i%2==0?-.74:.74,i<2?.47:-.47), u=(s-cc)/vec2(.68,.42)*.5+.5;
          if(all(greaterThan(u,vec2(0.)))&&all(lessThan(u,vec2(1.)))){ col=crt(i,u,uCrt)*1.1; dist=tz; } } }
      /* IR-only lasers in the vault */
      if(uIR==1){ for(int i=0;i<5;i++){ float y=.4+float(i)*.32; vec3 a=vec3(26.,y,-1.2+float(i)*.6), b=vec3(34.,y+.15*sin(uT+float(i)),1.2-float(i)*.6); vec3 ba=b-a, oa=ro-a; float rb=dot(rd,ba), bb=dot(ba,ba), rdo=dot(rd,oa), bo=dot(ba,oa); float sp=clamp((bo-rdo*rb)/max(bb-rb*rb,1e-5),0.,1.), tr=max(sp*rb-rdo,0.); float dd=length(oa+rd*tr-ba*sp);
          if(tr<dist) col+=uLaser*(exp(-dd*dd*4000.)*3.+exp(-dd*dd*200.)*.2); } col=vec3(dot(col,vec3(.3,.5,.2)))*vec3(.4,1.,.5)*1.6; }
      if(uIR!=1){ vec3 oc=ro-uDrone; float b=dot(oc,rd), h=b*b-dot(oc,oc)+.04; if(h>0.){ float td=-b-sqrt(h); if(td>0.&&td<dist){ col=vec3(.2)+vec3(1.,.2,.2)*step(.5,fract(uT*2.))*.8; dist=td; } } }
      c=col; }`,
  views:(self,out,P,t)=>{ const w=Math.max(32,Math.round(out.w*P.feedRes)), h=Math.max(20,Math.round(out.w*P.feedRes*.62)); self.fb=self.fb||[[],[],[],[]]; self.cur=1-(self.cur||0); const cur=self.cur, prv=1-cur;
    for(let i=0;i<4;i++) for(let k=0;k<2;k++){ const f=self.fb[i][k]; if(!f||f.w!==w||f.h!==h){ if(f) f.dispose(); self.fb[i][k]=fbo(w,h,{fmt:HALF}); } }
    const sw=P.sweep, cams=[{eye:[33.6,3.6,3.6],target:[30+Math.sin(t*.5)*2.5*sw,.9,Math.cos(t*.5)*1.5*sw]},{eye:[60,3.6,7.6],target:[60+Math.sin(t*.4)*1.2*sw,1.2,-2]},
      {eye:[86,3.6,-4.6],target:[90+Math.sin(t*.35)*3*sw,1,1.5]},{eye:[3.6,3.6,3.6],target:[-.4+Math.sin(t*.3)*.8*sw,1.4,-3.2]}];
    const prev={uF0:self.fb[0][prv],uF1:self.fb[1][prv],uF2:self.fb[2][prv],uF3:self.fb[3][prv]};
    cams.forEach((c,i)=>self.view(self.fb[i][cur],P,t,{key:'cam'+i,eye:c.eye,target:c.target,fov:1.1,u:{...prev,uIR:{i:i===0?1:0},uSel:{i:-1}}})); },
  cam:(self,P,t)=>({eye:[Math.sin(t*.2)*.3,1.7,2.6],target:[Math.sin(t*.2)*.1,1.65,-3.7],fov:.9}),
  anim:(self,P,h,T)=>{ self.drone=[60+Math.sin(T*.7)*.6,1.6+Math.sin(T*2.)*.15,Math.sin(T*.35)*6]; },
  pointer:(self,e)=>{ if(!e.first) return null; if(self.sel>=0){ self.sel=-1; return null; } const r=self.ray(e); if(r.rd[2]>=0) return null; const tz=(-3.69-r.ro[2])/r.rd[2], x=r.ro[0]+r.rd[0]*tz, y=r.ro[1]+r.rd[1]*tz-1.75;
    if(Math.abs(x)<1.45&&Math.abs(y)<.9) self.sel=(y>0?0:2)+(x>0?1:0); return null; },
  uniforms:(self,P)=>{ const cur=self.cur||0, F=self.fb&&self.fb[0][cur]?{uF0:self.fb[0][cur],uF1:self.fb[1][cur],uF2:self.fb[2][cur],uF3:self.fb[3][cur]}:{uF0:QKR.texOf('white'),uF1:QKR.texOf('white'),uF2:QKR.texOf('white'),uF3:QKR.texOf('white')};
    return {...F,uIR:{i:0},uSel:{i:self.sel>=0?self.sel:-1},uCrt:P.crt,uDrone:self.drone||[60,1.6,0],uLaser:hex2lin(P.laserCol)}; },
  groundY:-60, bgTop:'#000000', bgBottom:'#000000', post:{bloom:.5,bloomThresh:.9,vignette:.3},
  presets:{ 'CCTV room':{}, 'Sharp feeds':{feedRes:.8,crt:.4}, 'Old tubes':{crt:2,feedRes:.25}, 'Still cameras':{sweep:0} } });
WbCCTV.sel=-1; WbCCTV.hud=function(){ return this.sel>=0?['CAM 1 · VAULT (IR)','CAM 2 · SERVER CORRIDOR','CAM 3 · LOBBY','CAM 4 · SECURITY (feedback)'][this.sel]+' — tap to return':'tap a monitor to open its feed'; };
