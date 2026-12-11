/* =====================================================================
   Glass Caustics — study of the user's "sunlit glass on a pedestal" clip. A ray-marched gallery room:
   sun through a mullioned window (projected light mask with distance-growing penumbra), a pedestal and a
   glass object that morphs cube → sphere → drop while its colour cycles. The glass refracts the room
   (thickness-based absorption, per-channel exit refraction for dispersion, Fresnel reflection and a sun
   glint). Caustics in its shadow use the light-mapping Jacobian: for every lit pixel the sun ray is traced
   back through the glass (refract in, refract out) to where that light actually lands; the ratio of the
   pixel's footprint to the landing footprint (screen-space derivatives) is the light concentration, so
   the shadow fills with bright moving filaments as the surface wobbles. Glossy floor with a reflection pass.
   ===================================================================== */
const GLASS_KEYS=[ // [cube, sphere, drop, blob] weights + colour, one key per stage of the morph cycle
  [[1,0,0,0],'#5fd68a'],[[1,0,0,0],'#ffd23a'],[[0,1,0,0],'#ffd23a'],[[0,1,0,0],'#f2efe6'],[[0,1,0,0],'#6f9bff'],[[0,0,1,0],'#6f9bff'],[[0,0,1,0],'#ff9cc8'],[[0,0,0,1],'#ff9cc8'],[[0,0,0,1],'#5fd68a'] ];
const GlassCaustics={ id:'glass_caustics', name:'Glass Caustics (morphing)', tag:'ray-marched glass · refraction + dispersion · Jacobian caustics · window light',
  blurb:'A glass object on a pedestal in a sunlit gallery morphs from cube to sphere to drop while its colour cycles. Sun pours through a mullioned window onto the wall. The glass refracts the room with colour that deepens where it is thicker and a slight rainbow split. Its shadow fills with bright, moving caustic filaments: each sunlit pixel traces the sun ray back through the glass and measures how much the glass focuses the light. The glossy floor reflects the whole scene. Drag to orbit.',
  schema:{
    Glass:{ shape:{v:'Morph cycle',options:['Morph cycle','Cube','Sphere','Drop','Blob'],label:'Shape'}, cycle:[1,.1,4,.05,'Morph speed'], glassCol:'#6f9bff', size:[1,.5,1.6,.01,'Size'],
      ior:[1.45,1,2.2,.005,'Index of refraction'], disp:[.03,0,.12,.002,'Dispersion'], absorb:[2.2,0,8,.05,'Colour depth'], wobble:[1.5,0,3,.05,'Surface wobble'], wobScale:[3.6,.5,8,.05,'Wobble scale'], spin:[.25,-2,2,.01,'Spin'],
      _note:'Morph cycle loops cube → sphere → drop → blob through green, yellow, clear, blue and pink; the fixed shapes use the glass colour above.' },
    Light:{ sunI:[2.3,0,8,.05,'Sun'], sunCol:'#fff4e2', caus:[1.5,0,4,.05,'Caustics'], causMax:[14,1,30,.5,'Caustic peak'], sunAz:[1.02,.3,1.45,.01,'Sun angle'], sunEl:[.28,.1,.8,.01,'Sun height'], window:{v:true,label:'Window frame'}, soft:[1,0,4,.05,'Penumbra'], amb:[.42,0,1.5,.01,'Ambient'] },
    Room:{ wall:'#e8e3da', floorCol:'#d6d2cc', pedestal:'#ebe7e0', refl:[.38,0,1,.01,'Floor reflection'] },
    Camera:RZ.look({d:7,h:.25,o:0,a:0,dMin:2,dMax:16}) },
  postDefaults:{bloom:.3,bloomThresh:1.6,vignette:.15,grain:.012},
  presets:{ 'Morph cycle':{}, 'Blue drop':{shape:'Drop',glassCol:'#6f9bff'}, 'Emerald cube':{shape:'Cube',glassCol:'#4fd07e',wobble:1.6}, 'Crystal ball':{shape:'Sphere',glassCol:'#f4f2ea',absorb:.6,disp:.06},
    'Rose jelly':{shape:'Blob',glassCol:'#ff8cc0',wobble:2.2,ior:1.33}, 'Diamond fire':{shape:'Sphere',glassCol:'#ffffff',ior:2.1,disp:.11,absorb:.2}, 'Golden hour':{sunCol:'#ffc98a',sunEl:.2,sunI:2.4,wall:'#efe0cc'}, 'No window frame':{window:false} },
  init(){ this.p=frag(`uniform vec3 uRo,uF,uR,uU,uL,uSunC,uTint,uWall,uFloor,uPed; uniform float uAspect,uZoom,uT,uIor,uDisp,uAbs,uWob,uWobS,uSpin,uSize,uSunI,uCaus,uCausMax,uWin,uSoft,uAmb,uRefl; uniform vec4 uW;
      const vec3 OC=vec3(-.45,1.28,1.); const vec3 PC=vec3(-.45,.5,1.), PH=vec3(.3,.5,.3);
      /* ---- glass SDF ---- */
      float sdRB(vec3 p,vec3 b,float r){ vec3 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r; }
      float sdRC(vec3 p,float r1,float r2,float h){ vec2 q=vec2(length(p.xz),p.y); float b=(r1-r2)/h, a=sqrt(1.-b*b), k=dot(q,vec2(-b,a)); if(k<0.) return length(q)-r1; if(k>a*h) return length(q-vec2(0.,h))-r2; return dot(q,vec2(a,b))-r1; }
      float G(vec3 p){ vec3 q=(p-OC)/uSize; float c=cos(uT*uSpin), s=sin(uT*uSpin); q.xz=mat2(c,-s,s,c)*q.xz;
        float d=0.; if(uW.x>0.) d+=uW.x*sdRB(q,vec3(.25),.05); if(uW.y>0.) d+=uW.y*(length(q)-.3); if(uW.z>0.) d+=uW.z*sdRC(q-vec3(0.,-.02,0.),.265,.015,.38);
        if(uW.w>0.) d+=uW.w*(length(q*vec3(1.,1.12,1.))-.29-(noise(q*2.6+vec3(0.,uT*.5,0.))-.5)*.16);
        d+=uWob*(noise(q*uWobS+vec3(uT*.35,uT*.6,0.))-.5)*.05+uWob*(noise(q*uWobS*2.3-vec3(0.,uT*.4,uT*.3))-.5)*.018; return d*uSize; }
      vec3 GN(vec3 p){ vec2 e=vec2(.0015,-.0015); return normalize(e.xyy*G(p+e.xyy)+e.yyx*G(p+e.yyx)+e.yxy*G(p+e.yxy)+e.xxx*G(p+e.xxx)); }
      bool bsph(vec3 ro,vec3 rd,out float t0,out float t1){ vec3 oc=ro-OC; float R=.62*uSize, b=dot(oc,rd), h=b*b-dot(oc,oc)+R*R; if(h<0.) return false; h=sqrt(h); t0=max(-b-h,0.); t1=-b+h; return t1>0.; }
      float marchG(vec3 ro,vec3 rd,float tmax){ float t0,t1; if(!bsph(ro,rd,t0,t1)) return -1.; float t=t0; t1=min(t1,tmax); for(int i=0;i<72;i++){ float d=G(ro+rd*t); if(d<.0008) return t; t+=d; if(t>t1) break; } return -1.; }
      /* march inside the glass from an entry point to the exit */
      float inside(vec3 ro,vec3 rd){ float t=.004; for(int i=0;i<48;i++){ float d=-G(ro+rd*t); if(d<.0008) return t; t+=max(d,.004); if(t>1.6) break; } return t; }
      /* ---- room (analytic): back wall z=0, floor y=0, pedestal box ---- */
      float boxT(vec3 ro,vec3 rd,vec3 c,vec3 h,out vec3 n){ vec3 m=1./rd, o=ro-c, k=abs(m)*h, a=-m*o-k, b=-m*o+k; float tn=max(max(a.x,a.y),a.z), tf=min(min(b.x,b.y),b.z); if(tn>tf||tf<0.) return -1.;
        n=-sign(rd)*step(a.yzx,a.xyz)*step(a.zxy,a.xyz); return tn>0.?tn:-1.; }
      float roomT(vec3 ro,vec3 rd,out vec3 n,out int id){ float t=1e9; id=0; if(rd.z<0.){ float tw=-ro.z/rd.z; if(tw>0.&&tw<t){ t=tw; n=vec3(0,0,1); id=1; } }
        if(rd.y<0.){ float tf=-ro.y/rd.y; if(tf>0.&&tf<t){ t=tf; n=vec3(0,1,0); id=2; } } vec3 nb; float tb=boxT(ro,rd,PC,PH,nb); if(tb>0.&&tb<t){ t=tb; n=nb; id=3; } return t; }
      /* sun through the window: project along L onto the window plane, rectangular opening + mullions, penumbra grows with distance */
      /* window in the left wall (plane x=-4): opening z∈[3.94,10.5], y∈[-.2,4.94], two vertical mullions and a transom */
      float winMask(vec3 p){ if(uL.x>-.02) return 0.; float t=(-4.-p.x)/uL.x; vec2 w=(p+uL*t).zy; float s=.01+t*.004*uSoft;
        float m=smoothstep(-s,s,w.x-3.94)*smoothstep(-s,s,10.5-w.x)*smoothstep(-s,s,w.y+.2)*smoothstep(-s,s,4.94-w.y);
        if(uWin>.5){ float bw=.05; m*=smoothstep(bw-s,bw+s,abs(w.x-6.4))*smoothstep(bw-s,bw+s,abs(w.x-8.69))*smoothstep(bw-s,bw+s,abs(w.y-4.34)); } return m; }
      float pedShadow(vec3 p){ vec3 n; return boxT(p+uL*.002,uL,PC,PH,n)>0.?0.:1.; }
      float aoRoom(vec3 p){ float a=1.-.45*exp(-min(p.y,p.z)*5.); vec3 q=abs(p-PC)-PH; float db=length(max(q,0.)); return a*(1.-.35*exp(-db*7.)*step(p.y,1.)); }
      vec3 albedo(int id){ return id==1?uWall:id==2?uFloor:uPed; }
      /* lighting of a room point, glass treated as a tinted occluder (used in refraction/reflection lookups) */
      vec3 roomSimple(vec3 p,vec3 n,int id){ float sv=winMask(p)*pedShadow(p); float tg=marchG(p+n*.003,uL,6.); vec3 tr=tg>0.?uTint*.35:vec3(1.);
        return albedo(id)*(uSunC*uSunI*max(dot(n,uL),0.)*sv*tr+vec3(.93,.95,1.)*uAmb*aoRoom(p)); }
      vec3 traceRoom(vec3 ro,vec3 rd){ vec3 n; int id; float t=roomT(ro,rd,n,id); if(id==0) return vec3(.9,.92,.95)*uAmb*1.4; return roomSimple(ro+rd*t,n,id); }
      vec3 glassShade(vec3 p,vec3 rd){ vec3 n=GN(p); float c=max(dot(-rd,n),0.), F=.04+.96*pow(1.-c,5.);
        vec3 rl=reflect(rd,n), col=traceRoom(p+n*.004,rl)*F; col+=uSunC*uSunI*pow(max(dot(rl,uL),0.),400.)*winMask(p)*6.;
        vec3 r1=refract(rd,n,1./uIor); float th=inside(p-n*.004,r1); vec3 q=p-n*.004+r1*th, nb=-GN(q); vec3 tc=vec3(0.);
        for(int k=0;k<3;k++){ float ior=uIor*(1.+(float(k)-1.)*uDisp); vec3 r2=refract(r1,nb,ior); if(dot(r2,r2)<.5) r2=reflect(r1,nb); tc[k]=traceRoom(q-nb*.004,r2)[k]; }
        vec3 ab=exp(-th/uSize*uAbs*(1.-uTint)); return col+tc*ab*(1.-F)+uTint*.04; }
      void main(){ vec2 qv=(vUv*2.-1.)*vec2(uAspect,1.); vec3 ro=uRo, rd=normalize(uF*uZoom+qv.x*uR+qv.y*uU);
        vec3 n; int id; float tr=roomT(ro,rd,n,id); float tg=marchG(ro,rd,tr); vec3 col=vec3(0.), P=ro+rd*tr, wp=P; float lit=0.; vec3 trans=vec3(1.); bool room=tg<0.&&id>0;
        if(room){ /* sun visibility + caustic landing point */
          float sv=winMask(P)*pedShadow(P); lit=sv; float ts=marchG(P+n*.003,uL,6.);
          if(ts>0.&&sv>0.){ vec3 B=P+n*.003+uL*ts, nB=GN(B); float th=inside(B-nB*.004,uL); vec3 A=B-nB*.004+uL*th, nA=GN(A);
            vec3 D=-uL, d1=refract(D,nA,1./uIor); if(dot(d1,d1)<.5) d1=D; vec3 d2=refract(d1,-nB,uIor); if(dot(d2,d2)<.5) d2=reflect(d1,-nB);
            float L=length(P-B); wp=B+d2*L; trans=exp(-th/uSize*uAbs*(1.-uTint)*.5)*mix(vec3(1.),uTint,.7); lit=sv; } else trans=vec3(1.); }
        /* light concentration from screen-space footprints (uniform control flow) */
        vec3 dPx=dFdx(P), dPy=dFdy(P), dWx=dFdx(wp), dWy=dFdy(wp); float aP=length(cross(dPx,dPy)), aW=length(cross(dWx,dWy)), conc=clamp(aP/max(aW,aP*.02),0.,uCausMax);
        if(tg>0.){ col=glassShade(ro+rd*tg,rd); }
        else if(id==0) col=vec3(.9,.92,.95)*uAmb*1.4;
        else { bool inSh=length(wp-P)>1e-5; vec3 sunL=uSunC*uSunI*max(dot(n,uL),0.)*lit*(inSh?trans*(.42+uCaus*1.6*max(conc-.8,0.)+.15*uCaus*min(conc,1.)):vec3(1.));
          col=albedo(id)*(sunL+vec3(.93,.95,1.)*uAmb*aoRoom(P));
          if(id==2&&uRefl>0.){ vec3 rr=reflect(rd,n); float tg2=marchG(P+n*.002,rr,8.); vec3 rc; if(tg2>0.){ vec3 q=P+rr*tg2, gn=GN(q); rc=traceRoom(q,refract(rr,gn,1./uIor))*mix(vec3(1.),uTint,.7)+uTint*.05; } else rc=traceRoom(P+n*.002,rr);
            float F=.25+.75*pow(1.-max(dot(-rd,n),0.),4.); col=mix(col,rc,uRefl*F); } }
        o=vec4(col,1.); }`); },
  build(){},
  update(dt,t,P){ this.tt=(this.tt||0)+Math.min(dt,.1); this.ph=(this.ph||0)+Math.max(0,Math.min(dt,.1))*P.cycle; },
  stage(P){ const fixed={Cube:[1,0,0,0],Sphere:[0,1,0,0],Drop:[0,0,1,0],Blob:[0,0,0,1]}[P.shape]; if(fixed) return {w:fixed,c:hex2lin(P.glassCol)};
    const K=GLASS_KEYS, n=K.length-1, seg=1.25, x=(((this.ph||0)/seg)%n+n)%n, i=Math.floor(x), f=x-i, s=f<.45?0:Math.min(1,(f-.45)/.55), e=s*s*(3-2*s), a=K[i], b=K[i+1];
    const ca=hex2lin(a[1]), cb=hex2lin(b[1]); return {w:a[0].map((v,k)=>v+(b[0][k]-v)*e),c:ca.map((v,k)=>v+(cb[k]-v)*e)}; },
  render(out,P,t){ const C=GP.camera(P,t,[.35,1.45,.4],34*Math.PI/180,out.w/out.h,.05,100), S=this.stage(P), ce=Math.cos(P.sunEl);
    const L=V3.nrm([-Math.cos(P.sunAz)*ce,Math.sin(P.sunEl),Math.sin(P.sunAz)*ce]);
    pass(this.p,{uRo:C.eye,uF:C.cam.f,uR:C.cam.r,uU:C.cam.u,uAspect:C.aspect,uZoom:C.zoom,uT:this.tt||0,uL:L,uSunC:hex2lin(P.sunCol),uTint:S.c,uWall:hex2lin(P.wall),uFloor:hex2lin(P.floorCol),uPed:hex2lin(P.pedestal),
      uIor:P.ior,uDisp:P.disp,uAbs:P.absorb,uWob:P.wobble,uWobS:P.wobScale,uSpin:P.spin,uSize:P.size,uSunI:P.sunI,uCaus:P.caus,uCausMax:P.causMax,uWin:P.window?1:0,uSoft:P.soft,uAmb:P.amb,uRefl:P.refl,uW:S.w},out); },
  pointer:GP.orbitPointer,
  hud(){ return 'Jacobian caustics · refraction with dispersion · window light'; },
  dispose(){} };
