/* =====================================================================
   78–82 — Full-body object effects (objectFX): Electrocuted, On Fire,
   Acid Corrosion, Nature Harvest, Holy Healing.
   Shared helpers (OBJX): body-surface sampler per subject shape, ray↔segment
   and ray↔point distance for 3D arcs / streams / motes drawn in postFX with
   occlusion against the subject.
   ===================================================================== */
const OBJX=`
  vec3 toWorld(vec3 q){ return rotY(uTime*uSpin)*(q*uScale)+vec3(0.,1.2,0.); }
  vec3 bodyPt(vec3 r){ float a=r.y*6.2832; vec3 d=vec3(cos(a),0.,sin(a));
    if(uShape<.5){ vec3 c; float rad=.2;
      if(r.x<.35){ c=vec3(0.,mix(-.58,.02,r.z),0.); }
      else if(r.x<.55){ c=vec3(r.x<.45?-.1:.1,mix(-1.15,-.58,r.z),0.); rad=.085; }
      else if(r.x<.8){ c=vec3(r.x<.675?-.28:.28,mix(-.48,-.02,r.z),0.); rad=.07; }
      else { c=vec3(0.,.36,0.); rad=.14; d=normalize(vec3(cos(a),r.z*2.-1.,sin(a))); }
      return c+d*rad*1.08; }
    if(uShape<1.5){ float z=r.z*2.-1., s=sqrt(max(1.-z*z,0.)); return vec3(s*cos(a),z,s*sin(a))*.83; }
    if(uShape<2.5){ float b=r.z*6.2832; return vec3(cos(a)*(.7+.27*cos(b)),sin(a)*(.7+.27*cos(b)),.27*sin(b)); }
    float f=floor(r.x*6.); vec3 p=vec3(r.y,r.z,fract(r.x*6.))*1.26-.63; float s=mod(f,2.)<.5?-.645:.645; float ax=floor(f/2.);
    if(ax<.5) p.x=s; else if(ax<1.5) p.y=s; else p.z=s; return p; }
  float segRay(vec3 ro,vec3 rd,vec3 a,vec3 b,out float tr,out float sp){ vec3 ba=b-a, oa=ro-a; float bb=max(dot(ba,ba),1e-6), rb=dot(rd,ba), rdo=dot(rd,oa), bo=dot(ba,oa);
    sp=clamp((bo-rdo*rb)/max(bb-rb*rb,1e-6),0.,1.); tr=max(sp*rb-rdo,0.); return length(oa+rd*tr-ba*sp); }
  float ptGlow(vec3 ro,vec3 rd,vec3 p,float tH,float sz){ vec3 w=p-ro; float tp=dot(w,rd); if(tp<0.) return 0.; float d=length(w-rd*tp), s=sz*tp; return exp(-d*d/(s*s))*(tp<tH?1.:.08); }
  vec3 h3(float a,float b,float c){ return vec3(hash(vec3(a,b,c)),hash(vec3(b+.37,c+1.7,a+3.1)),hash(vec3(c+5.3,a+2.9,b+.71))); }
  vec3 vor3(vec3 p){ vec3 ip=floor(p), fp=fract(p); float d1=9.; float id=0.;
    for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec3 g=vec3(x,y,z), r=g+h3(ip.x+g.x,ip.y+g.y,ip.z+g.z)-fp; float d=dot(r,r); if(d<d1){ d1=d; id=hash(ip+g+7.7); } }
    return vec3(sqrt(d1),0.,id); }`;
const loopS=(t,P)=>P.anim==='Loop'?((t*P.animSpeed*.25)%1):P.progress;

/* 78 — Electrocuted */
const Electrocute = objectFX({ id:'electrocute', name:'Electrocuted', tag:'Full-body electric arcs · game VFX',
  blurb:'The subject is wrapped in live electricity: jagged 3D arcs re-strike across the body and leap to the floor (leaving glowing strike points), while bright crackle lines and a flickering blue rim run over the surface — shock trap, taser, lightning-spell hit. Drag to orbit.',
  fieldName:'Electricity',
  field:{ arcN:[8,0,12,1,'Arcs'], rate:[6,.5,20,.1,'Re-strike rate'], chaos:[.16,0,.5,.005,'Jaggedness'], groundF:[.35,0,1,.01,'Arcs to ground'],
    arcW:[1.6,.3,5,.05,'Arc width'], arcI:[1.6,0,6,.05,'Arc intensity'], crack:[1,0,4,.05,'Surface crackle'], crackScale:[4,1,12,.1,'Crackle scale'], flash:[1,0,4,.05,'Room flash'], arcCol:'#8fc4ff' },
  glsl:OBJX+`uniform float uArcN,uRate,uChaos,uGroundF,uArcW,uArcI,uCrack,uNS,uFlash; uniform vec3 uArcCol,uBase;
    void arcEnds(int i,out vec3 A,out vec3 B,out float env,out float gnd,out float sd){
      float fi=float(i), ph=uTime*uRate*(.7+.6*hash(vec3(fi,1.,1.)))+hash(vec3(fi,7.,1.)), st=floor(ph), s=fract(ph); sd=hash(vec3(fi,st,3.));
      A=toWorld(bodyPt(h3(fi,st,11.))); gnd=step(sd,uGroundF); vec3 r2=h3(fi,st,21.);
      if(gnd>.5){ float a=r2.x*6.2832, rr=(.5+r2.y*.9)*uScale; B=vec3(cos(a)*rr,.005,sin(a)*rr); } else B=toWorld(bodyPt(r2));
      env=step(s,.8)*(.45+.55*step(.3,hash(vec3(fi,floor(uTime*45.),5.)))); }
    bool keep(vec3 q){ return true; }
    vec4 shadeHit(vec3 p,vec3 q,vec3 n,vec3 rd){ float dif=max(dot(n,uLight),0.)*.7+.12, fr=pow(1.-abs(dot(n,rd)),2.5);
      float n1=noise(q*uNS+vec3(0.,0.,uTime*2.)), n2=noise(q*uNS*2.3+vec3(uTime*3.,0.,0.));
      float l=(1.-smoothstep(0.,.04,abs(n1-.5)))+.6*(1.-smoothstep(0.,.03,abs(n2-.5)));
      float fl=step(.4,hash(floor(q*5.)+floor(uTime*18.))), pulse=.55+.45*hash(vec3(floor(uTime*25.),2.,2.));
      return vec4(uBase*dif*.75+uArcCol*(l*fl*uCrack*2.2+fr*1.1*pulse),1.); }
    #define GROUND
    vec3 ground(vec3 c,vec3 g){ vec3 acc=vec3(0.);
      for(int i=0;i<12;i++){ if(float(i)>=uArcN) break; vec3 A,B; float env,gn,sd; arcEnds(i,A,B,env,gn,sd); if(gn<.5||env<=0.) continue;
        float d=length(g.xz-B.xz); acc+=uArcCol*env*(.5/(1.+d*d*150.)+exp(-d*d*4000.)*2.); }
      float r=length(g.xz); return c*(1.-.45*smoothstep(1.4,.3,r)*fbm(vec3(g.xz*3.,0.),3))+acc+uArcCol*uFlash*.004*(.6+.4*hash(vec3(floor(uTime*30.),1.,1.))); }
    vec3 postFX(vec3 c,vec3 ro,vec3 rd,float tH,vec2 uv){ vec3 acc=vec3(0.); float fl=0.;
      for(int i=0;i<12;i++){ if(float(i)>=uArcN) break; vec3 A,B; float env,g,sd; arcEnds(i,A,B,env,g,sd); if(env<=0.) continue; fl+=env;
        float L=length(B-A), fi=float(i); vec3 prev=A;
        for(int k=1;k<=10;k++){ float u=float(k)/10., fk=float(k);
          vec3 J=(h3(fi,fk,sd*91.)-.5)*2.+.35*vec3(sin(uTime*23.+fk*1.3+fi),sin(uTime*19.+fk*2.1),sin(uTime*29.+fk*.7));
          vec3 Pk=k==10?B:mix(A,B,u)+J*L*uChaos*sin(3.1416*u);
          float tr,sp; float d=segRay(ro,rd,prev,Pk,tr,sp); float w=uArcW*.0016*tr, occ=tr<tH?1.:.1;
          acc+=occ*env*(mix(uArcCol,vec3(1.),.7)*exp(-d*d/(w*w))*2.2+uArcCol*.25*w*w*16./(d*d+w*w*16.)); prev=Pk; } }
      return c+acc*uArcI+uArcCol*uFlash*.004*fl*(.6+.4*hash(vec3(floor(uTime*30.),1.,1.))); }`,
  uniforms:P=>({uArcN:P.arcN,uRate:P.rate,uChaos:P.chaos,uGroundF:P.groundF,uArcW:P.arcW,uArcI:P.arcI,uCrack:P.crack,uNS:P.crackScale,uFlash:P.flash,uArcCol:hex2lin(P.arcCol)}),
  defaults:{base:'#5a5e68',spin:.15,ground:'#14161c',bgTop:'#03040a',bgBottom:'#0a0d18'},
  postDefaults:{bloom:1.2,bloomThresh:.7,grain:.03},
  presets:{ 'Electrocuted':{}, 'Overload (purple)':{arcCol:'#b98aff',arcN:12,rate:10,chaos:.22,flash:2}, 'Shock trap':{groundF:.8,arcN:10,rate:4},
    'Static charge':{arcN:4,arcW:.8,rate:12,chaos:.1,crack:2,arcCol:'#d8f0ff'}, 'Charged orb':{shape:'Orb',groundF:.5,arcN:10}, 'Red lightning':{arcCol:'#ff4a3a',chaos:.25,flash:2} } });

/* 79 — On Fire (volumetric flames from the body surface, FlameWorks-style blackbody shading) */
const OnFire = objectFX({ id:'onfire', name:'On Fire', tag:'Full-body volumetric flames · FlameWorks-style',
  blurb:'The subject is engulfed: turbulent flames are ray-marched as a volume that rises off the whole body (noise-displaced distance field + blackbody temperature colour, as in the Volumetric Flame effect), the surface chars with pulsing ember cracks, sparks climb out of the fire and firelight flickers on the floor. Drag to orbit.',
  fieldName:'Fire',
  field:{ flameH:[.55,0,1.5,.01,'Flame height'], flameI:[1.2,0,4,.05,'Intensity'], flameSpd:[2.4,.2,6,.05,'Flame speed'], tMin:[900,500,2500,10,'Temp min (K)'], tRange:[2100,300,6000,50,'Temp range (K)'],
    char:[.75,0,1,.01,'Char'], embers:[1,0,4,.05,'Ember cracks'], sparks:[1,0,4,.05,'Sparks'], tint:'#ffffff' },
  glsl:OBJX+`uniform float uFH,uFI,uFS,uTMin,uTR,uChar,uEmb,uSpk; uniform vec3 uTint,uBase;
    float flick(){ return .82+.18*noise(vec3(uTime*7.,0.,3.)); }
    bool keep(vec3 q){ return true; }
    vec4 shadeHit(vec3 p,vec3 q,vec3 n,vec3 rd){ float dif=max(dot(n,uLight),0.)*.5+.08;
      vec3 base=uBase*mix(1.,.1,uChar)*dif;
      float cr=(1.-smoothstep(0.,.06,abs(noise(q*7.)-.5)))*smoothstep(.35,.65,noise(q*2.+vec3(0.,uTime*.3,0.)));
      vec3 emb=lin(blackbody(900.+500.*noise(q*9.+uTime)))*uTint*cr*uEmb*uChar*(.55+.45*sin(uTime*3.+q.y*9.))*3.;
      vec3 fl=lin(blackbody(1500.))*uTint*flick()*uFI*.22*(.6-.4*n.y);
      return vec4(base+emb+fl,1.); }
    #define GROUND
    vec3 ground(vec3 c,vec3 g){ float r=length(g.xz); return c*(1.-.7*smoothstep(1.1,.25,r)*uChar)+lin(blackbody(1600.))*uTint*uFI*flick()*.45*exp(-r*r*1.1); }
    vec3 postFX(vec3 c,vec3 ro,vec3 rd,float tH,vec2 uv){
      vec3 ce=vec3(0.,1.2+uFH*.45,0.); float R=1.3*uScale+uFH*.7; vec3 oc=ro-ce; float b=dot(oc,rd), h=b*b-dot(oc,oc)+R*R; vec3 em=vec3(0.); float T=1.;
      if(h>0.){ float t0=max(-b-sqrt(h),0.), t1=min(-b+sqrt(h),tH), dt=(t1-t0)/44., t=t0+dt*hash(vec3(gl_FragCoord.xy,fract(uTime)));
        for(int i=0;i<44;i++){ if(t>t1) break; vec3 p=ro+rd*t; float nz=fbm(vec3(p.x*2.6,p.y*1.5-uTime*uFS,p.z*2.6),4);
          float d=sdObj(p-vec3(0.,uFH*nz*nz*1.7,0.));
          float dens=smoothstep(.13,-.03,d-(nz-.5)*.22)*smoothstep(.22,.5,nz), heat=dens*smoothstep(.25,.85,nz);
          em+=lin(blackbody(uTMin+heat*uTR))*uTint*heat*T*dt*uFI*7.; T*=exp(-dens*dt*1.2); t+=dt; } }
      vec3 sp=vec3(0.);
      for(int i=0;i<28;i++){ float fi=float(i), hh=hash(vec3(fi,4.,4.)), life=fract(uTime*(.3+.35*hh)+hash(vec3(fi,5.,5.)));
        float a=hh*6.2832+uTime*.4, rr=(.15+.45*hash(vec3(fi,6.,6.)))*uScale;
        vec3 P=vec3(cos(a)*rr+sin(uTime*2.3+fi)*.12,.25+life*(1.7*uScale+uFH*1.6),sin(a)*rr+cos(uTime*1.9+fi)*.12);
        sp+=lin(blackbody(1700.+800.*(1.-life)))*uTint*(1.-life)*ptGlow(ro,rd,P,tH,.0045)*3.; }
      return c*T+em+sp*uSpk; }`,
  uniforms:P=>({uFH:P.flameH,uFI:P.flameI,uFS:P.flameSpd,uTMin:P.tMin,uTR:P.tRange,uChar:P.char,uEmb:P.embers,uSpk:P.sparks,uTint:hex2lin(P.tint)}),
  defaults:{base:'#6a5a4c',spin:.12,ground:'#16120f',bgTop:'#040304',bgBottom:'#100b08',quality:.55},
  postDefaults:{bloom:.9,bloomThresh:.8,heat:.4},
  presets:{ 'On fire':{}, 'Inferno':{flameH:1,flameI:2,flameSpd:3,sparks:2,char:1}, 'Smouldering':{flameH:.2,flameI:.6,embers:2.5,sparks:.4},
    'Blue flame':{tMin:2200,tRange:5500,tint:'#9ab8ff',char:.4}, 'Hellfire':{tint:'#ff5a20',tMin:700,tRange:1500,flameH:.9,base:'#2a1a14'}, 'Burning orb':{shape:'Orb',flameH:.8} } });

/* 80 — Acid Corrosion */
const AcidBurn = objectFX({ id:'acid', name:'Acid Corrosion', tag:'Full-body acid · drip, bubble, eat-through',
  blurb:'Acid pours over the subject from the top down — dripping streaks, glossy toxic coating with bubbles that swell and pop — then eats holes through it with hot green edges while fumes rise and a bubbling puddle spreads across the floor. Drag to orbit.',
  fieldName:'Acid',
  field:{ anim:{v:'Loop',options:['Loop','Manual'],label:'Animation'}, animSpeed:[.7,.05,3,.01,'Speed'], progress:[.6,0,1,.005,'Progress (manual)'],
    eat:[.42,0,.7,.01,'Max corrosion'], eatScale:[3.2,.5,10,.05,'Hole scale'], bubbles:[1,0,3,.05,'Bubbles'], fumes:[1,0,3,.05,'Fumes'], glowI:[1,0,4,.05,'Glow'], acid:'#4cff2a', acidHot:'#d8ff70' },
  glsl:OBJX+`uniform float uCov,uEat,uNS,uBub,uFume,uGlowI; uniform vec3 uAcid,uAcidHot,uBase;
    float acidF(vec3 q){ float drip=pow(noise(vec3(q.x*9.,q.z*9.,1.)),3.)*.7; return uCov*1.5-(1.-wy(q))-fbm(q*2.5,3)*.3+drip*min(uCov*2.,1.); }
    float eatAmt(float f){ return uEat*smoothstep(.2,.7,f); }
    bool keep(vec3 q){ float f=acidF(q); return fbm(q*uNS,4)>eatAmt(f)*1.25; }
    vec4 shadeHit(vec3 p,vec3 q,vec3 n,vec3 rd){ float f=acidF(q), cov=smoothstep(0.,.06,f), dif=max(dot(n,uLight),0.)*.7+.15, fr=pow(1.-abs(dot(n,rd)),3.);
      float e=fbm(q*uNS,4)-eatAmt(f)*1.25, edge=(1.-smoothstep(0.,.06,e))*step(.2,f);
      vec3 v=vor3(q*8.+vec3(0.,uTime*.12,0.)); float ph=fract(uTime*.55+v.z*3.), br=.18+.3*ph, bub=smoothstep(br,br-.06,v.x)*step(ph,.92)*uBub*cov;
      vec3 H=normalize(uLight-rd); float spec=pow(max(dot(n,H),0.),90.)*(1.+bub*3.);
      vec3 under=uBase*dif*mix(1.,.3,cov);
      vec3 acid=uAcid*(.05+.22*dif)+uAcidHot*(fr*.35+bub*.3)+vec3(1.)*spec*.8+uAcid*uGlowI*.06;
      vec3 col=mix(under,acid,cov*.92)+uAcidHot*edge*uGlowI*1.4+uAcid*exp(-pow(f/.04,2.))*.35*uGlowI;
      return vec4(col,1.); }
    #define GROUND
    vec3 ground(vec3 c,vec3 g){ float r=length(g.xz), R=max(uCov-.2,0.)*2.*uScale, n=fbm(vec3(g.xz*2.5,0.),4), f=R-r-n*.5, m=smoothstep(0.,.04,f);
      vec3 v=vor3(vec3(g.xz*7.,uTime*.25)); float ph=fract(uTime*.5+v.z*3.), bub=smoothstep(.3,.18,v.x)*step(ph,.85)*(1.-ph);
      return mix(c*(1.-.6*smoothstep(.35,0.,f)),uAcid*.07+uAcidHot*bub*.25,m)+uAcidHot*exp(-pow(f/.03,2.))*.25*uGlowI; }
    vec3 postFX(vec3 c,vec3 ro,vec3 rd,float tH,vec2 uv){ if(uFume<=0.||uCov<.1) return c;
      vec3 ce=vec3(0.,1.7,0.); float R=1.5*uScale+.8; vec3 oc=ro-ce; float b=dot(oc,rd), h=b*b-dot(oc,oc)+R*R; if(h<0.) return c;
      float t0=max(-b-sqrt(h),0.), t1=min(-b+sqrt(h),tH), dt=(t1-t0)/22., t=t0+dt*hash(vec3(gl_FragCoord.xy,2.)); vec3 acc=vec3(0.); float T=1.;
      for(int i=0;i<22;i++){ vec3 p=ro+rd*t; float d=sdObj(p), nz=fbm(vec3(p.x*2.2,p.y*1.3-uTime*.55,p.z*2.2),3);
        float den=smoothstep(.6,.05,d)*smoothstep(0.,.06,d)*max(nz-.45,0.)*uFume*smoothstep(.1,.5,uCov)*1.6;
        acc+=uAcid*den*dt*T*.45; T*=exp(-den*dt*.7); t+=dt; }
      return c*T+acc; }`,
  uniforms:(P,t)=>{ const s=loopS(t,P); const cov=P.anim==='Loop'?Math.min(1,s/.3)*(s>.93?Math.max(0,1-(s-.93)/.07):1):s;
    return {uCov:cov,uEat:P.eat*(P.anim==='Loop'?Math.max(0,Math.min(1,(s-.3)/.45)):Math.max(0,(s-.35)/.65)),uNS:P.eatScale,uBub:P.bubbles,uFume:P.fumes,uGlowI:P.glowI,uAcid:hex2lin(P.acid),uAcidHot:hex2lin(P.acidHot)}; },
  defaults:{base:'#8a8a90',spin:.12,ground:'#141814',bgTop:'#030604',bgBottom:'#0b120c'},
  postDefaults:{bloom:.5,bloomThresh:1.1},
  presets:{ 'Acid bath':{}, 'Xeno blood':{acid:'#d8ff20',acidHot:'#ffffa0',eat:.55}, 'Corrosive purple':{acid:'#b040ff',acidHot:'#ffb0ff'},
    'Slow drip':{animSpeed:.3,bubbles:2,eat:.25}, 'Melting crate':{shape:'Crate',eat:.6}, 'Coating only':{eat:0,fumes:.4} } });

/* 81 — Nature Harvest (life energy drained into an orb; body dissolves) */
const Harvest = objectFX({ id:'harvest', name:'Nature Harvest', tag:'Life-energy drain · dissolve into motes',
  blurb:'A druid harvest: glowing green veins spread up the subject, then its life force is pulled out — spiralling energy streams and motes flow up into a harvest orb while the body dissolves from the feet up with a bright green edge, over a leafy rune circle. Drag to orbit.',
  fieldName:'Harvest',
  field:{ anim:{v:'Loop',options:['Loop','Manual'],label:'Animation'}, animSpeed:[.5,.05,3,.01,'Speed'], progress:[.6,0,1,.005,'Progress (manual)'],
    streams:[5,0,8,1,'Energy streams'], streamI:[1.2,0,4,.05,'Stream intensity'], motes:[1,0,3,.05,'Motes'], orbH:[.15,0,2,.01,'Orb height'], noiseScale:[3,.5,10,.05,'Dissolve noise'],
    life:'#54ff7a', lifeHot:'#e8ffb0' },
  glsl:OBJX+`uniform float uVeins,uDis,uOrbH,uStreamN,uStreamI,uMotes,uNS,uFlow; uniform vec3 uLife,uLifeHot,uBase;
    vec3 orbP(){ return vec3(0.,1.2+1.25*uScale+uOrbH,0.); }
    float hgt(vec3 q){ return wy(q)+(fbm(q*uNS,3)-.5)*.25; }
    bool keep(vec3 q){ return hgt(q)>uDis; }
    vec4 shadeHit(vec3 p,vec3 q,vec3 n,vec3 rd){ float dif=max(dot(n,uLight),0.)*.7+.15, fr=pow(1.-abs(dot(n,rd)),2.5), y=wy(q);
      float vn=1.-smoothstep(0.,.045,abs(noise(q*4.+vec3(0.,-uTime*.6,0.))-.5)), vn2=1.-smoothstep(0.,.03,abs(noise(q*9.-vec3(0.,uTime*.9,0.))-.5));
      float grow=smoothstep(y+.06,y-.06,uVeins*1.15), pulse=.6+.4*sin(uTime*4.-y*14.);
      float e=1.-smoothstep(0.,.07,hgt(q)-uDis);
      vec3 col=uBase*dif*mix(1.,.55,uVeins)+uLife*(vn+vn2*.6)*grow*pulse*1.7+uLife*fr*.6*uVeins+mix(uLife,uLifeHot,e)*e*3.5*step(.001,uDis);
      return vec4(col,1.); }
    #define GROUND
    vec3 ground(vec3 c,vec3 g){ float r=length(g.xz), a=atan(g.z,g.x);
      float ring=exp(-pow((r-1.15)/.014,2.))+exp(-pow((r-1.)/.01,2.)), petals=exp(-pow((r-(.72+.14*cos(a*6.+uTime*.3)))/.013,2.));
      float leaf=0.; for(int k=0;k<6;k++){ float ak=float(k)*1.0472+uTime*.1; vec2 lc=vec2(cos(ak),sin(ak))*1.075; vec2 d=g.xz-lc; d=mat2(cos(ak),-sin(ak),sin(ak),cos(ak))*d; leaf+=exp(-pow(length(d*vec2(1.,2.6))/.06,2.)); }
      return c+uLife*(ring*1.1+petals*.8+leaf*.9)*(.45+.55*uVeins)+uLife*.12*exp(-r*r*2.)*uFlow; }
    vec3 postFX(vec3 c,vec3 ro,vec3 rd,float tH,vec2 uv){ vec3 O=orbP(), acc=vec3(0.);
      for(int i=0;i<8;i++){ if(float(i)>=uStreamN) break; float fi=float(i); vec3 S=toWorld(bodyPt(vec3(hash(vec3(fi,1.,1.)),hash(vec3(fi,2.,1.)),mix(.15,.9,hash(vec3(fi,3.,1.))))));
        float ph=hash(vec3(fi,4.,1.))*6.2832, rad=(.35+.3*hash(vec3(fi,5.,1.)))*uScale; vec3 prev=S;
        for(int k=1;k<=18;k++){ float s=float(k)/18.; vec3 Pk=mix(S,O,s*s*(3.-2.*s))+vec3(cos(ph+s*7.+uTime*1.6),0.,sin(ph+s*7.+uTime*1.6))*rad*sin(3.1416*s);
          float tr,sp; float d=segRay(ro,rd,prev,Pk,tr,sp); float sm=(float(k)-1.+sp)/18., w=.0022*tr, occ=tr<tH?1.:.12;
          float pulse=.25+1.2*pow(.5+.5*sin(sm*10.-uTime*5.+fi),6.);
          acc+=occ*uFlow*pulse*(mix(uLifeHot,uLife,sm)*exp(-d*d/(w*w))*.9+uLife*.1*w*w*16./(d*d+w*w*16.)); prev=Pk; } }
      for(int i=0;i<40;i++){ float fi=float(i), f=fract(uTime*(.22+.15*hash(vec3(fi,9.,9.)))+hash(vec3(fi,8.,8.)));
        vec3 S=toWorld(bodyPt(h3(fi,3.3,floor(uTime*(.22+.15*hash(vec3(fi,9.,9.)))+hash(vec3(fi,8.,8.)))))), a=vec3(cos(f*9.+fi),0.,sin(f*9.+fi))*.3*(1.-f)*uScale;
        acc+=mix(uLifeHot,uLife,f)*ptGlow(ro,rd,mix(S,O,f*f)+a,tH,.0055)*uMotes*uFlow*1.6*sin(3.1416*f); }
      float og=ptGlow(ro,rd,O,1e9,.012+.006*uFlow); acc+=(uLifeHot*og*2.5+uLife*ptGlow(ro,rd,O,1e9,.045)*.35)*(.3+uFlow);
      return c+acc*uStreamI; }`,
  uniforms:(P,t)=>{ const s=loopS(t,P); const veins=Math.min(1,s/.25), flow=s<.2?0:s>.95?Math.max(0,1-(s-.95)/.05):Math.min(1,(s-.2)/.1), dis=s<.35?0:Math.min(1.15,(s-.35)/.55*1.15);
    return {uVeins:veins,uDis:P.anim==='Loop'?dis:Math.max(0,(s-.35)/.65*1.15),uFlow:flow,uOrbH:P.orbH,uStreamN:P.streams,uStreamI:P.streamI,uMotes:P.motes,uNS:P.noiseScale,uLife:hex2lin(P.life),uLifeHot:hex2lin(P.lifeHot)}; },
  defaults:{base:'#7a6a58',spin:.1,ground:'#0e140e',bgTop:'#020604',bgBottom:'#08120a',camDist:6.6,camHeight:2.1},
  postDefaults:{bloom:.7,bloomThresh:.9},
  presets:{ 'Nature harvest':{}, 'Soul siphon':{life:'#7ad8ff',lifeHot:'#e8f8ff',base:'#5a5e68'}, 'Blood harvest':{life:'#ff2a3a',lifeHot:'#ffb0a0',base:'#4a3a38'},
    'Golden pollen':{life:'#ffd84a',lifeHot:'#fff8d0',streams:8,motes:2.5}, 'Drain orb':{shape:'Orb',streams:8} } });

/* 82 — Holy Healing */
const HolyHeal = objectFX({ id:'healing', name:'Holy Healing', tag:'Full-body light heal · restoration wave',
  blurb:'A white-gold healing light: a soft column descends on the subject, halo rings rise around it, motes spiral upward, and a bright restoration band sweeps up the body — wounds and bruises below the band are healed into clean glowing skin. A rotating healing sigil glows underfoot. Drag to orbit.',
  fieldName:'Healing',
  field:{ anim:{v:'Loop',options:['Loop','Manual'],label:'Animation'}, animSpeed:[.6,.05,3,.01,'Speed'], progress:[.5,0,1,.005,'Heal (manual)'],
    columnI:[1,0,4,.05,'Light column'], ringI:[1,0,4,.05,'Halo rings'], motes:[1,0,3,.05,'Motes'], glowB:[1,0,3,.05,'Body glow'], wounds:[1,0,1,.01,'Wounds'],
    heal:'#fff4d6', healWarm:'#ffcf6a', wound:'#5a1a1a' },
  glsl:OBJX+`uniform float uBand,uColI,uRingI,uMoteI,uGlowB,uWounds; uniform vec3 uHeal,uHealWarm,uWound,uBase;
    bool keep(vec3 q){ return true; }
    vec4 shadeHit(vec3 p,vec3 q,vec3 n,vec3 rd){ float dif=max(dot(n,uLight),0.)*.7+.22, fr=pow(1.-abs(dot(n,rd)),2.5), y=wy(q);
      float healed=smoothstep(uBand+.03,uBand-.03,y), wound=smoothstep(.4,.55,fbm(q*3.2,3))*(1.-healed)*uWounds;
      vec3 skin=mix(uBase*dif,uWound*dif*(.6+.4*noise(q*20.)),wound*.9);
      float band=exp(-pow((y-uBand)/.035,2.)), glint=step(.992,hash(floor(q*55.)+floor(uTime*5.)))*healed;
      return vec4(skin+uHeal*(fr*.8*uGlowB*(.4+.6*healed)+band*2.6+glint*4.)+uHealWarm*healed*.15*uGlowB,1.); }
    #define GROUND
    vec3 ground(vec3 c,vec3 g){ float r=length(g.xz), a=atan(g.z,g.x)+uTime*.25;
      float rings=exp(-pow((r-1.1)/.012,2.))+exp(-pow((r-.95)/.008,2.))+exp(-pow((r-.5)/.01,2.))*.6;
      float pet=exp(-pow((r-(.72+.08*cos(a*8.)))/.012,2.));
      vec2 cr=vec2(cos(a*4.),sin(a*4.)); float cross_=exp(-pow((r-1.025)/.05,2.))*smoothstep(.97,1.,abs(cos(a*4.)))*.8;
      return c*(1.+uColI*.6*exp(-r*r*1.5))+uHeal*(rings+pet*.7+cross_)*(.5+.5*uColI)+uHealWarm*exp(-r*r*2.)*.18*uColI; }
    vec3 postFX(vec3 c,vec3 ro,vec3 rd,float tH,vec2 uv){ vec3 acc=vec3(0.);
      // descending light column (closest approach of the view ray to the y axis)
      vec2 o2=ro.xz, r2=rd.xz; float tt=-dot(o2,r2)/max(dot(r2,r2),1e-5);
      if(tt>0.){ float dd=length(o2+r2*tt), y=ro.y+rd.y*tt, R=.75*uScale; if(y>0.&&y<6.){ float k=exp(-dd*dd/(R*R))*smoothstep(6.,1.5,y)*(tt<tH?1.:.35);
        float sh=pow(noise(vec3(atan(o2.y+r2.y*tt,o2.x+r2.x*tt)*3.,y*.8+uTime*1.5,0.)),4.)*1.5; acc+=uHeal*uColI*k*(.18+sh*.4); } }
      // rising halo rings
      for(int k=0;k<3;k++){ float ph=fract(uTime*.28+float(k)/3.), yk=.05+ph*2.4*uScale, Rk=mix(.95,.3,ph)*uScale, tp=(yk-ro.y)/rd.y;
        if(tp>0.){ vec3 pp=ro+rd*tp; float d=abs(length(pp.xz)-Rk); acc+=mix(uHeal,uHealWarm,ph)*uRingI*sin(3.1416*ph)*(exp(-pow(d/.018,2.))*1.6+.25*exp(-d/.07))*(tp<tH?1.:.12); } }
      // spiralling motes
      for(int i=0;i<40;i++){ float fi=float(i), f=fract(uTime*(.18+.12*hash(vec3(fi,2.,2.)))+hash(vec3(fi,1.,1.))), a=fi*2.4+f*7.+uTime*.6, rr=(.45+.3*hash(vec3(fi,3.,3.)))*uScale*(1.-.4*f);
        acc+=mix(uHealWarm,uHeal,f)*ptGlow(ro,rd,vec3(cos(a)*rr,.1+f*2.6*uScale,sin(a)*rr),tH,.005)*uMoteI*2.*sin(3.1416*f); }
      return c+acc; }`,
  uniforms:(P,t)=>{ const s=loopS(t,P); return {uBand:P.anim==='Loop'?s*1.35-.15:P.progress*1.2-.1,uColI:P.columnI,uRingI:P.ringI,uMoteI:P.motes,uGlowB:P.glowB,uWounds:P.wounds,
    uHeal:hex2lin(P.heal),uHealWarm:hex2lin(P.healWarm),uWound:hex2lin(P.wound)}; },
  defaults:{base:'#c8a88a',spin:.1,ground:'#1a1c22',bgTop:'#0a0c16',bgBottom:'#20222e',camDist:5.4},
  postDefaults:{bloom:1.1,bloomThresh:.75},
  presets:{ 'Holy healing':{}, 'Divine judgement':{heal:'#ffffff',healWarm:'#ffe08a',columnI:3,ringI:2}, 'Nature mend':{heal:'#e0ffd0',healWarm:'#7aff8a',wound:'#4a2a10'},
    'Moonlight':{heal:'#d8e8ff',healWarm:'#8ab0ff',bgTop:'#02040c',bgBottom:'#0a1020'}, 'Resurrection':{columnI:3.5,ringI:2.5,motes:2.5,glowB:2} } });
