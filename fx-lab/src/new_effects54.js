/* =====================================================================
   v34 — Screen FX, Clouds, Lightning Lab (FX Lab's own code, written from scratch)
   ===================================================================== */

/* ---------------------------------------------------------------------------------------------
   Screen FX — full-screen gameplay effects in one shader, chosen with a Mode picker (plus an optional
   second layer to stack). The picture underneath is a built-in courtyard or ANY other FX Lab effect
   rendered to a full-screen target first (Underlay), so every effect can be tested behind every
   screen effect. Event-style modes (hits, slashes, strikes) fire on a timer and on tap.
   --------------------------------------------------------------------------------------------- */
const SFX_MODES=['Shake','Blood Splat','Claw Slash','Ice Edges','Water on Screen','Fog','Heat Wave','Dizzy','Fire','Acid','Lightning','Underwater','Speed Lines','Night Vision'];
const ScreenFX={
  id:'screen_fx', name:'Screen FX', tag:'Full-screen gameplay effects · any effect as underlay',
  blurb:'Full-screen effects for games, switchable by Mode: camera shake, blood splats, claw slashes, frost creeping in from the edges, rain on the lens, fog, heat haze, dizziness, burning edges, acid, lightning flashes, underwater, speed lines and night vision. Stack a second layer, and put any FX Lab effect underneath. Tap to trigger hits, slashes and strikes.',
  schema:{
    Mode:{ mode:{v:'Blood Splat',options:SFX_MODES,label:'Mode'}, mode2:{v:'None',options:['None',...SFX_MODES],label:'Layer 2 (stack)'}, amount:[1,0,2,.01,'Intensity'],
      auto:[1.6,0,8,.05,'Auto trigger every (s, 0 = tap only)'], under:{v:'Courtyard (built-in)',options:['Courtyard (built-in)'],label:'Underlay'}, pan:[.08,0,.5,.005,'Courtyard camera drift'] },
    'Shake & Dizzy':{ trauma:[.8,0,1,.01,'Shake per hit'], shakeFreq:[14,1,40,.5,'Shake frequency'], shakeMove:[.035,0,.15,.001,'Shake move'], shakeRot:[3,0,15,.1,'Shake roll°'], shakeBlur:[.6,0,2,.02,'Shake blur'],
      dizzyWarp:[.012,0,.06,.001,'Dizzy wobble'], dizzyDouble:[.018,0,.06,.001,'Double vision'], dizzySwirl:[.25,0,1.5,.01,'Swirl'], dizzySpeed:[.6,.05,3,.05,'Dizzy speed'] },
    'Blood & Claws':{ blood:'#6a0206', splatSize:[1,.3,2.5,.01,'Splat size'], drips:[1,0,3,.05,'Drips'], life:[5,1,20,.1,'Fade time (s)'], refr:[1,0,3,.05,'Refraction'],
      claws:{v:4,min:1,max:5,step:1,label:'Claw marks'}, clawWidth:[1,.3,3,.05,'Gash width'], clawGlow:'#ff2a10' },
    'Ice & Water':{ frost:[.75,0,1,.01,'Frost reach'], frostCycle:[8,0,30,.5,'Frost creep cycle (s, 0 = hold)'], frostCol:'#bfe6ff', crystal:[1,.2,3,.05,'Crystal scale'],
      rain:[.6,0,1,.01,'Rain amount'], dropSize:[1,.4,2.5,.01,'Drop size'], lensBlur:[2.5,0,5,.05,'Wet blur'], slide:[1,0,3,.05,'Slide speed'] },
    'Fog & Heat':{ fog:[.65,0,1,.01,'Fog density'], fogCol:'#b8c2cc', fogScale:[1,.2,4,.05,'Fog scale'], wind:[.04,-.3,.3,.005,'Wind'], groundFog:[.6,0,1,.01,'Low fog bias'],
      heat:[.012,0,.05,.0005,'Heat refraction'], heatScale:[1,.2,4,.05,'Heat scale'], heatRise:[.5,0,3,.05,'Heat rise speed'], heatLow:[.7,0,1,.01,'Heat from bottom'] },
    'Fire & Acid':{ fireH:[.32,0,1,.01,'Flame reach'], fireSpeed:[1.2,0,4,.05,'Flame speed'], fireTemp:[1,.3,2,.01,'Flame temperature'], embers:[1,0,3,.05,'Embers'],
      acidCol:'#7dff1e', acidEat:[.45,0,1,.01,'Corrosion'], acidDrip:[1,0,3,.05,'Acid drips'], acidWarp:[.01,0,.05,.0005,'Acid warp'] },
    'Lightning & More':{ boltCol:'#c8d8ff', flash:[1.2,0,4,.05,'Flash strength'], bolts:{v:2,min:1,max:4,step:1,label:'Bolts per strike'}, afterimage:[.5,0,1,.01,'Afterimage'],
      waterCol:'#0b5a6e', caustics:[1,0,3,.05,'Caustics'], speedLines:[1,0,3,.05,'Speed lines'], speedBlur:[.5,0,2,.02,'Radial blur'], nvGain:[2.2,.5,6,.05,'Night vision gain'] }
  },
  postDefaults:{bloom:.45,bloomThresh:1.1,vignette:.15,grain:.02},
  presets:{
    'Blood splat':{}, 'Claw slash':{mode:'Claw Slash',auto:1.4}, 'Hit + shake':{mode:'Blood Splat',mode2:'Shake'}, 'Frozen':{mode:'Ice Edges',frostCycle:0,frost:.9}, 'Rain on lens':{mode:'Water on Screen',rain:.8},
    'Fog':{mode:'Fog'}, 'Heat wave':{mode:'Heat Wave'}, 'Dizzy / drunk':{mode:'Dizzy'}, 'On fire':{mode:'Fire',mode2:'Heat Wave'}, 'Acid burn':{mode:'Acid'},
    'Lightning storm':{mode:'Lightning',mode2:'Water on Screen',rain:.5}, 'Underwater':{mode:'Underwater'}, 'Speed boost':{mode:'Speed Lines',mode2:'Shake',trauma:.25,auto:.8}, 'Night vision':{mode:'Night Vision'},
    'Near death':{mode:'Blood Splat',mode2:'Dizzy',dizzyWarp:.02,auto:.9}, 'Frostbite + shake':{mode:'Ice Edges',mode2:'Shake',trauma:.4}
  },
  init(){
    const LIBX=`
      float h1(float n){ return fract(sin(n)*43758.5453123); } float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      vec2 h22(vec2 p){ return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453); }
      float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
      float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*vn(p); p=p*2.03+vec2(1.7,9.2); a*=.5; } return s; }
      vec3 vor(vec2 p){ vec2 i=floor(p),f=fract(p); float d1=8.,d2=8.; vec2 id=vec2(0); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y), o=h22(i+g), r=g+o-f; float d=dot(r,r); if(d<d1){ d2=d1; d1=d; id=i+g; } else if(d<d2) d2=d; } return vec3(sqrt(d1),sqrt(d2),h2(id)); }
      mat2 rot(float a){ float c=cos(a),s=sin(a); return mat2(c,-s,s,c); }`;
    const p=this.p={};
    p.court=frag(LIBX+`uniform float uT,uAspect,uPan;
      float sdBox(vec3 p,vec3 b){ vec3 q=abs(p)-b; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.); }
      vec2 map(vec3 p){ vec2 r=vec2(p.y,0.); vec3 q=p; q.x=mod(q.x+2.,4.)-2.; float col=sdBox(q-vec3(0,1.6,6.),vec3(.35,1.6,.35)); if(col<r.x) r=vec2(col,1.);
        float wall=sdBox(p-vec3(0,2.,9.),vec3(30.,2.,.3)); if(wall<r.x) r=vec2(wall,2.); float b=length(p-vec3(sin(uT*.5)*2.,.6,3.))-.6; if(b<r.x) r=vec2(b,3.);
        float c=sdBox(p-vec3(-2.5,.5,2.5),vec3(.5))-.04; if(c<r.x) r=vec2(c,4.); return r; }
      vec3 nrm(vec3 p){ vec2 e=vec2(.002,0); return normalize(vec3(map(p+e.xyy).x-map(p-e.xyy).x,map(p+e.yxy).x-map(p-e.yxy).x,map(p+e.yyx).x-map(p-e.yyx).x)); }
      void main(){ vec2 uv=(vUv-.5)*vec2(uAspect,1.); float a=sin(uT*uPan)*.5; vec3 ro=vec3(sin(a)*1.5,1.6,-4.), ta=vec3(0,1.2,4.);
        vec3 f=normalize(ta-ro), r=normalize(cross(f,vec3(0,1,0))), u=cross(r,f), rd=normalize(f*1.5+uv.x*r+uv.y*u);
        vec3 L=normalize(vec3(-.5,.8,-.3)), sky=mix(vec3(.42,.5,.62),vec3(.12,.24,.5),max(rd.y,0.)); vec3 col=sky; float d=0.; vec2 h;
        for(int i=0;i<90;i++){ h=map(ro+rd*d); if(h.x<.001*d) break; d+=h.x; if(d>60.) break; }
        if(d<60.){ vec3 p=ro+rd*d, n=nrm(p); float dif=max(dot(n,L),0.); float sh=1.; float t=.05; for(int i=0;i<32;i++){ float hh=map(p+n*.01+L*t).x; sh=min(sh,10.*hh/t); t+=clamp(hh,.02,.5); if(t>12.) break; } sh=clamp(sh,0.,1.);
          vec3 alb=h.y<.5?mix(vec3(.45,.42,.38),vec3(.32,.3,.28),step(.5,fract(floor(p.x*.5)*.5+floor(p.z*.5)*.5)*2.)):h.y<1.5?vec3(.75,.72,.66):h.y<2.5?vec3(.55,.36,.28)*(.8+.2*vn(p.xy*6.)):h.y<3.5?vec3(.15,.4,.8):vec3(.8,.55,.2);
          col=alb*(dif*sh*vec3(1.05,.95,.82)+sky*.28*(.5+.5*n.y)); col=mix(col,sky,1.-exp(-d*.012)); }
        o=vec4(col,1.); }`);
    p.fx=frag(LIBX+`uniform sampler2D uS; uniform float uT,uAspect,uAmt,uM1,uM2,uLod;
      uniform vec3 uShake; uniform vec2 uShakeV; uniform float uShakeBlur;
      uniform float uDWarp,uDDouble,uDSwirl,uDSpeed;
      uniform vec4 uSplat[8]; uniform float uSplatLife,uSplatSize,uDrips,uRefr; uniform vec3 uBlood;
      uniform vec4 uClaw[2]; uniform float uClawN,uClawW; uniform vec3 uClawGlow;
      uniform float uFrost,uCrystal; uniform vec3 uFrostCol;
      uniform float uRain,uDrop,uLensBlur,uSlide;
      uniform float uFog,uFogScale,uWind,uGroundFog; uniform vec3 uFogCol;
      uniform float uHeat,uHeatScale,uHeatRise,uHeatLow;
      uniform float uFireH,uFireSpeed,uFireTemp,uEmbers;
      uniform vec3 uAcidCol; uniform float uAcidEat,uAcidDrip,uAcidWarp;
      uniform vec3 uBoltCol; uniform float uFlash,uBolts,uAfter; uniform vec4 uStrike;
      uniform vec3 uWaterCol; uniform float uCaust,uSpeedL,uSpeedBlur,uNV;
      vec2 asp(vec2 uv){ return (uv-.5)*vec2(uAspect,1.); }
      vec2 unasp(vec2 p){ return p/vec2(uAspect,1.)+.5; }
      // ---- blood: blobs with satellite droplets and drips, as a height field ----
      float bloodH(vec2 uv){ float hsum=0.; for(int i=0;i<8;i++){ vec4 s=uSplat[i]; if(s.z<0.) continue; float age=uT-s.z; if(age<0.||age>uSplatLife) continue;
          float k=s.w*91.7, fade=1.-smoothstep(uSplatLife*.6,uSplatLife,age), grow=1.-exp(-age*14.); vec2 p=asp(uv)-asp(s.xy); float r=(.07+.06*h1(k))*uSplatSize*grow;
          float an=atan(p.y,p.x), rr=r*(1.+.28*(vn(vec2(an*2.,k))-.5)+.18*(vn(vec2(an*7.,k+3.))-.5));
          float b=smoothstep(rr,rr*.55,length(p));
          for(int j=0;j<7;j++){ float fj=float(j); vec2 dd=vec2(cos(fj*2.1+k),sin(fj*2.1+k))*(r*(1.25+1.3*h1(k+fj)))*grow; float sr=r*(.08+.14*h1(k+fj*3.)); b=max(b,smoothstep(sr,sr*.4,length(p-dd))); }
          for(int j=0;j<4;j++){ float fj=float(j); if(fj>=uDrips*2.) break; float x=(h1(k+fj*7.)-.5)*r*1.4; float len=min(age*(.05+.05*h1(k+fj)),.35*h1(k+fj*5.)+.05)*uDrips;
            float w=r*(.07+.05*h1(k+fj*11.)); float y0=-r*.4; float inx=smoothstep(w,w*.3,abs(p.x-x)); float iny=step(y0-len,p.y)*step(p.y,y0); float tip=smoothstep(w*1.6,w*.6,length(p-vec2(x,y0-len)));
            b=max(b,max(inx*iny,tip)); }
          hsum=max(hsum,b*fade); } return hsum; }
      // ---- claws: parallel curved gashes revealed along their length ----
      float clawD(vec2 uv,out float glow){ float m=0.; glow=0.; for(int i=0;i<2;i++){ vec4 c=uClaw[i]; if(c.z<0.) continue; float age=uT-c.z; if(age<0.||age>uSplatLife) continue;
          float fade=1.-smoothstep(uSplatLife*.5,uSplatLife,age), rev=clamp(age/.12,0.,1.); vec2 p=asp(uv)-asp(c.xy); p=rot(c.w)*p;
          for(int j=0;j<5;j++){ float fj=float(j); if(fj>=uClawN) break; float off=(fj-(uClawN-1.)*.5)*.075; float s=p.x/(.42+.05*h1(fj+c.w)); if(s<-1.||s>-1.+2.*rev) continue;
            float yc=off*(1.-.35*s)+.13*s*s+.02*sin(s*5.+fj); float tap=pow(max(1.-s*s,0.),.7); float w=(.002+.016*tap)*uClawW*(1.+.5*(vn(vec2(p.x*60.,fj*3.))-.5));
            float d=abs(p.y-yc); m=max(m,smoothstep(w,w*.35,d)*fade); glow=max(glow,smoothstep(w*1.8,w,d)*tap*fade); } } return m; }
      // ---- frost from the edges ----
      float frostH(vec2 uv,out float mask){ vec2 q=asp(uv); float e=min(min(uv.x,1.-uv.x)*uAspect,min(uv.y,1.-uv.y)); float n=fbm(q*3.*uCrystal)*.25+fbm(q*11.*uCrystal)*.08;
        mask=smoothstep(uFrost*.55+.02,uFrost*.55-.08,e+n-.12); vec3 v=vor(q*9.*uCrystal); float fern=pow(abs(sin((q.x+q.y*1.7)*60.*uCrystal+fbm(q*20.)*8.)),12.);
        return mask*(.5+.35*(1.-v.x)+.25*fern+.3*fbm(q*40.*uCrystal)); }
      // ---- water drops: static beads + sliding drops with trails ----
      vec3 drops(vec2 uv){ vec2 q=asp(uv)*vec2(1.,1.)*(5./uDrop); vec3 res=vec3(0);
        // static beads
        vec2 g=q*2.5; vec2 id=floor(g); vec2 f=fract(g)-.5; float pr=h2(id+7.); if(pr<uRain){ vec2 c=(h22(id)-.5)*.6; float r=.08+.12*h2(id+3.); vec2 d=f-c; float l=length(d); if(l<r){ res.xy+=d/r*.6; res.z=max(res.z,smoothstep(r,r*.7,l)); } }
        // sliding drops
        for(int L=0;L<2;L++){ float fl=float(L); vec2 a=q*vec2(1.,.35)*(1.+fl*.6)+vec2(fl*3.1,0); vec2 cid=floor(a); if(h2(cid+11.)>uRain*.9) continue;
          float sp=(.6+h2(cid)*.8)*uSlide; float t=uT*sp*.25+h2(cid+5.); float y=1.-fract(t); vec2 fc=fract(a); float wob=.25*sin(t*20.+fc.y*8.)*.15;
          vec2 c=vec2(.5+(h2(cid+9.)-.5)*.5+wob,y); vec2 d=(fc-c)*vec2(1.,2.85); float r=.12; float l=length(d);
          if(l<r){ res.xy+=d/r*.8; res.z=max(res.z,smoothstep(r,r*.6,l)); }
          float trail=smoothstep(.035,.0,abs(fc.x-c.x))*step(c.y,fc.y)*smoothstep(1.,0.,(fc.y-c.y)*2.); res.z=max(res.z,trail*.55);
          vec2 tf=vec2(fc.x,fract(fc.y*8.)); vec2 td=(tf-vec2(c.x,.5))*vec2(1.,.4); if(fc.y>c.y&&length(td)<.03&&h2(floor(fc.y*8.)+cid)<.6){ res.xy+=td*8.; res.z=max(res.z,.8); } }
        return res; }
      // ---- 2D bolt across the screen ----
      float bolt(vec2 p,vec2 a,vec2 b,float seed,out float core){ float d=1e3; vec2 prev=a; for(int i=1;i<=20;i++){ float s=float(i)/20.; vec2 n=normalize(vec2(b.y-a.y,a.x-b.x));
          vec2 q=mix(a,b,s)+n*(fbm(vec2(s*6.,seed))-.5)*.35*sin(3.14159*s); vec2 pa=p-prev, ba=q-prev; float hh=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); d=min(d,length(pa-ba*hh)); prev=q; }
        core=d; return d; }
      vec3 sfxBB(float t){ t=clamp(t,0.,1.5); return vec3(1.,.35,.06)*smoothstep(.0,.35,t)*3.+vec3(0.,.45,.25)*smoothstep(.35,.8,t)*3.+vec3(0,0,.5)*smoothstep(.8,1.3,t)*3.; }

      vec2 warp(float m,vec2 uv){
        if(m==0.){ vec2 c=uv-.5; c=rot(uShake.z)*(c*vec2(uAspect,1.))/vec2(uAspect,1.); return c+.5+uShake.xy; }
        if(m==1.){ float e=.002; float h=bloodH(uv); vec2 g=vec2(bloodH(uv+vec2(e,0))-h,bloodH(uv+vec2(0,e))-h)/e; return uv-g*.004*uRefr*uAmt; }
        if(m==3.){ float mk; float e=.002, h=frostH(uv,mk); vec2 g=vec2(frostH(uv+vec2(e,0),mk)-h,frostH(uv+vec2(0,e),mk)-h)/e; return uv+g*.0015*uAmt; }
        if(m==4.){ vec3 d=drops(uv); return uv+d.xy*.03*uAmt; }
        if(m==6.){ float mk=mix(1.,smoothstep(1.,.0,uv.y),uHeatLow); vec2 q=asp(uv)*8.*uHeatScale; vec2 off=vec2(fbm(q+vec2(0,-uT*uHeatRise*3.))-.5,fbm(q*1.3+vec2(4.,-uT*uHeatRise*3.7))-.5); return uv+off*uHeat*4.*mk*uAmt; }
        if(m==7.){ float t=uT*uDSpeed; uv+=vec2(sin(uv.y*7.+t*2.3),cos(uv.x*6.+t*1.9))*uDWarp*uAmt; vec2 c=asp(uv); float r=length(c); c=rot(uDSwirl*uAmt*sin(t*.7)*exp(-r*2.)*.6)*c; return unasp(c); }
        if(m==8.){ float y=uv.y; float mk=smoothstep(uFireH*.9+.15,0.,y); vec2 q=asp(uv)*6.; return uv+vec2(fbm(q+vec2(0,-uT*2.))-.5,fbm(q*1.2-vec2(0,uT*2.6))-.5)*.02*mk*uAmt; }
        if(m==9.){ vec2 q=asp(uv)*4.; return uv+vec2(fbm(q+uT*.3)-.5,fbm(q*1.3-uT*.25)-.5)*uAcidWarp*2.*uAmt; }
        if(m==11.){ vec2 q=asp(uv); return uv+vec2(sin(q.y*12.+uT*1.7),cos(q.x*10.+uT*1.3))*.006*uAmt; }
        if(m==12.){ return uv; }
        return uv; }
      vec3 sampleScene(vec2 uv,float m1,float m2){ vec3 c=vec3(0);
        bool shk=m1==0.||m2==0., diz=m1==7.||m2==7., spd=m1==12.||m2==12.;
        float lod=0.; if(m1==4.||m2==4.) lod=uLensBlur; if(m1==3.||m2==3.){ float mk; frostH(uv,mk); lod=max(lod,mk*3.5*uAmt); }
        if(m1==4.||m2==4.){ vec3 d=drops(uv); lod*=1.-clamp(d.z*1.4,0.,1.); }
        if(shk&&length(uShakeV)>1e-5){ for(int i=0;i<6;i++){ float s=float(i)/5.-.5; c+=textureLod(uS,uv+uShakeV*s*uShakeBlur,lod).rgb; } c/=6.; }
        else if(spd){ vec2 dv=(uv-.5); for(int i=0;i<8;i++){ float s=float(i)/7.; c+=textureLod(uS,uv-dv*s*.08*uSpeedBlur*uAmt,lod).rgb; } c/=8.; }
        else c=textureLod(uS,uv,lod).rgb;
        if(diz){ float t=uT*uDSpeed; vec2 off=vec2(sin(t*1.3),cos(t*.9))*uDDouble*uAmt; c=mix(c,textureLod(uS,uv+off,lod).rgb,.45); }
        if(shk){ float ca=length(uShakeV)*2.; if(ca>0.){ c.r=mix(c.r,textureLod(uS,uv+uShakeV*.6,lod).r,.7); c.b=mix(c.b,textureLod(uS,uv-uShakeV*.6,lod).b,.7); } }
        return c; }
      vec3 comp(float m,vec2 uv,vec3 c){
        float A=uAmt;
        if(m==1.){ float h=bloodH(uv); float e=.002; vec2 g=vec2(bloodH(uv+vec2(e,0))-h,bloodH(uv+vec2(0,e))-h)/e; vec3 n=normalize(vec3(-g*.02,1.));
          float spec=pow(max(dot(n,normalize(vec3(-.4,.5,1.))),0.),40.); vec3 bl=uBlood*(.25+.75*c)*1.2; c=mix(c,bl,clamp(h*1.4,0.,1.)*min(A,1.)); c+=spec*h*.8*A;
          float dmg=0.; for(int i=0;i<8;i++){ if(uSplat[i].z<0.) continue; float age=uT-uSplat[i].z; if(age>=0.) dmg=max(dmg,exp(-age*1.2)); } vec2 q=asp(uv); c*=1.-dmg*.55*smoothstep(.3,.9,length(q))*A; c=mix(c,c*uBlood*3.,dmg*.25*A); }
        if(m==2.){ float gl; float d=clawD(uv,gl); c=mix(c,c*uClawGlow*.9,clamp(gl-d,0.,1.)*min(A,1.)); c=mix(c,uBlood*(.45+.3*vn(uv*90.)),d*min(A,1.)); c+=uClawGlow*.25*(gl-d)*A; }
        if(m==3.){ float mk; float h=frostH(uv,mk); vec3 fc=uFrostCol*(.55+.6*h); float sp=pow(h2(floor(uv*vec2(uAspect,1.)*400.)),40.)*mk; c=mix(c,fc,clamp(mk*(.35+.5*h),0.,1.)*min(A,1.)); c+=sp*2.*A; c=mix(c,c*vec3(.85,.95,1.1),mk*.5); }
        if(m==4.){ vec3 d=drops(uv); float sp=pow(max(dot(normalize(d.xy+1e-4),normalize(vec2(-.5,.7))),0.),6.)*d.z; c+=sp*(.15+.6*dot(c,vec3(.3,.5,.2)))*A; }
        if(m==5.){ vec2 q=asp(uv)*2.*uFogScale; float f1=fbm(q+vec2(uT*uWind*3.,0)), f2=fbm(q*2.3+vec2(uT*uWind*5.+3.,1.)), f3=fbm(q*.6+vec2(uT*uWind*1.5,4.));
          float dens=(f1*.5+f2*.3+f3*.4)*mix(1.,smoothstep(1.05,0.,uv.y)*1.6,uGroundFog); dens=clamp((dens-.25)*1.6,0.,1.)*uFog*A; c=mix(c,uFogCol*(.8+.4*f2),dens); }
        if(m==6.){ float mk=mix(1.,smoothstep(1.,.0,uv.y),uHeatLow); c=mix(c,c*vec3(1.08,1.,.9),mk*A*.5); }
        if(m==7.){ float t=uT*uDSpeed; float r=length(asp(uv)); c*=1.-.45*A*smoothstep(.2,.8,r)*(.6+.4*sin(t*2.)); c=mix(c,c.gbr,.12*A*(.5+.5*sin(t*.8))); }
        if(m==8.){ float y=uv.y; vec2 q=asp(uv); float e=min(min(uv.x,1.-uv.x)*uAspect*.7,y);
          float n=fbm(vec2(q.x*4.,y*3.-uT*uFireSpeed*1.5)), n2=fbm(vec2(q.x*9.,y*7.-uT*uFireSpeed*2.6));
          float fl=(uFireH*A)-(e-.0)-(n*.35+n2*.2)+.25; fl=clamp(fl*3.,0.,1.5); vec3 fire=sfxBB(fl*uFireTemp)*fl;
          float emb=0.; vec2 eg=vec2(q.x*20.,y*20.-uT*uFireSpeed*6.); vec2 ei=floor(eg); vec2 ef=fract(eg)-.5-(h22(ei)-.5)*.6; if(h2(ei)<.05*uEmbers) emb=smoothstep(.12,.0,length(ef))*smoothstep(.7,0.,y);
          c=c*(1.-clamp(fl,0.,1.)*.8)+fire+vec3(1.,.5,.15)*emb*3.*A; c+=vec3(1.,.4,.1)*smoothstep(.6,0.,e)*.15*A; }
        if(m==9.){ vec2 q=asp(uv); float e=min(min(uv.x,1.-uv.x)*uAspect,min(uv.y,1.-uv.y)); vec3 v=vor(q*7.+vec2(0,uT*.1)); float n=fbm(q*4.+uT*.05);
          float eat=smoothstep(uAcidEat*.4*A+.02,uAcidEat*.4*A-.06,e+n*.25-.1); float rim=smoothstep(.0,.04,abs(e+n*.25-.1-uAcidEat*.4*A+.02))*0.; float edge=exp(-abs(e+n*.25-.1-(uAcidEat*.4*A-.02))*60.);
          float bub=smoothstep(.12,.0,v.x)*eat*(.5+.5*sin(uT*6.+v.z*40.));
          float drip=0.; for(int j=0;j<10;j++){ float fj=float(j); float x=h1(fj*3.7)*1.; float len=fract(uT*.07*(.5+h1(fj))+h1(fj*9.))*.6*uAcidDrip; drip=max(drip,smoothstep(.006,.0,abs(uv.x-x))*step(1.-len,uv.y)+smoothstep(.014,.0,length((uv-vec2(x,1.-len))*vec2(uAspect,1.)))); }
          c=mix(c,c*uAcidCol*.6,.3*A); c=mix(c,uAcidCol*.08+uAcidCol*bub*.6,eat); c+=uAcidCol*(edge*1.5+drip*1.2)*A; }
        if(m==10.){ float age=uT-uStrike.z; if(uStrike.z>=0.&&age>=0.&&age<1.5){ float fl=(exp(-age*9.)+.7*exp(-max(age-.09,0.)*14.)*step(.09,age)+.5*exp(-max(age-.22,0.)*16.)*step(.22,age));
            vec2 p=asp(uv); float g=0.; for(int b=0;b<4;b++){ float fb=float(b); if(fb>=uBolts) break; float sd=uStrike.w+fb*13.1; vec2 a=vec2((h1(sd)-.5)*uAspect*.9,.55), bb=vec2((h1(sd+2.)-.5)*uAspect*.6,-.1-h1(sd+4.)*.4); float cr;
              float d=bolt(p,a,bb,sd,cr); g+=exp(-d*160.)*2.+exp(-d*25.)*.25; vec2 m2=mix(a,bb,.4+.2*h1(sd+6.)); float d2=bolt(p,m2,m2+vec2((h1(sd+8.)-.5)*.6,-.3),sd+50.,cr); g+=exp(-d2*220.)*1.+exp(-d2*35.)*.12; }
            c=c*(1.+fl*uFlash*A*1.5)+uBoltCol*g*fl*A*1.4+uBoltCol*fl*uFlash*A*.15; c=mix(c,vec3(dot(c,vec3(.3,.5,.2)))*uBoltCol,exp(-age*3.)*uAfter*.4*A); } }
        if(m==11.){ vec2 q=asp(uv); float depth=uv.y; vec3 w=uWaterCol; c=mix(c*w*2.2,w*(.3+.4*depth),.45*A);
          vec3 v1=vor(q*5.+vec2(uT*.2,uT*.13)), v2=vor(q*7.-vec2(uT*.15,0.)); float ca=pow(1.-v1.y+v1.x,6.)*.0+pow(clamp(v1.y-v1.x,0.,1.),.0)*0.+exp(-(v1.y-v1.x)*12.)+exp(-(v2.y-v2.x)*14.)*.7; c+=w*vec3(1.6,2.,2.)*ca*.35*uCaust*A*depth;
          vec2 bg=q*vec2(14.,6.)+vec2(0,-uT*1.2); vec2 bi=floor(bg); vec2 bf=fract(bg)-.5-(h22(bi)-.5)*.5; if(h2(bi)<.06){ float r=.12+h2(bi+1.)*.12; float l=length(bf*vec2(1.,2.)); c+=vec3(.7,.9,1.)*smoothstep(r,r*.7,l)*smoothstep(r*.5,r,l)*.8*A; }
          c*=1.-.5*smoothstep(.4,1.,length(q))*A; }
        if(m==12.){ vec2 q=asp(uv); float a=atan(q.y,q.x), r=length(q); float lines=pow(vn(vec2(a*60.,uT*20.)),6.)*smoothstep(.15,.7,r); c+=vec3(1.)*lines*uSpeedL*A*1.2; c*=1.-.25*smoothstep(.4,.9,r)*A; }
        if(m==13.){ float l=dot(c,vec3(.3,.59,.11))*uNV; l=l/(1.+l*.25); float n=h2(uv*vec2(731.,513.)+fract(uT*13.)*vec2(17.,29.)); l+=(n-.5)*.18; l*=.9+.1*sin(uv.y*900.);
          vec2 q=asp(uv); float scope=smoothstep(.62,.58,length(q-vec2(-.24,0)))+smoothstep(.62,.58,length(q-vec2(.24,0))); scope=clamp(scope,0.,1.);
          c=mix(c,vec3(.12,1.,.25)*l*scope,min(A,1.)); }
        return c; }
      void main(){ vec2 uv=warp(uM1,vUv); if(uM2>=0.) uv=warp(uM2,uv); vec3 c=sampleScene(uv,uM1,uM2); c=comp(uM1,vUv,c); if(uM2>=0.) c=comp(uM2,vUv,c); o=vec4(max(c,0.),1.); }`);
    this.ev={splat:[],claw:[],strike:{t:-1,s:0},timer:0}; this.trauma=0; this.shakeSeed=Math.random()*100; this.uT=0;
  },
  build(){},
  dispose(){ if(this.A){ this.A.dispose(); this.A=null; } if(this.uFx&&this.uFx.dispose) this.uFx.dispose(); this.uFx=null; },
  ensure(){ if(!this.A||this.A.w!==rw||this.A.h!==rh){ if(this.A) this.A.dispose(); this.A=fbo(rw,rh,{fmt:HALF}); this.uSize=0; }
    gl.bindTexture(gl.TEXTURE_2D,this.A.tex); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR); },
  underFx(P){ if(!P.under||P.under.startsWith('Courtyard')) return null; return EFFECTS.find(e=>e.name===P.under&&e.id!=='screen_fx')||null; },
  modeIdx(m){ return SFX_MODES.indexOf(m); },
  trigger(P,x,y){ const t=this.uT, m=[P.mode,P.mode2]; const r=Math.random;
    if(m.includes('Blood Splat')){ this.ev.splat.push([x??(.15+r()*.7),y??(.2+r()*.65),t,r()*10]); if(this.ev.splat.length>8) this.ev.splat.shift(); }
    if(m.includes('Claw Slash')){ this.ev.claw.push([x??(.35+r()*.3),y??(.35+r()*.3),t,(r()-.5)*1.4+(r()<.5?0:Math.PI)]); if(this.ev.claw.length>2) this.ev.claw.shift(); this.trauma=Math.min(1,this.trauma+.35); }
    if(m.includes('Lightning')) this.ev.strike={t,s:r()*100};
    if(m.includes('Shake')||m.includes('Blood Splat')) this.trauma=Math.min(1,this.trauma+P.trauma*(m.includes('Shake')?1:.4)); },
  update(dt,t,P){ this.uT+=dt; const ev=this.ev;
    if(P.auto>0){ ev.timer+=dt; if(ev.timer>=P.auto){ ev.timer=0; this.trigger(P); } }
    this.trauma=Math.max(0,this.trauma-dt*1.1);
    const u=this.underFx(P); if(u!==this.uFx){ if(this.uFx&&this.uFx.dispose) this.uFx.dispose(); this.uFx=u; this.uSize=0; if(u){ if(!u._ready){ u.init(); u._ready=true; } u.build&&u.build(state[u.id].fx); this.uSize=rw*rh; } }
    if(u&&u.update) u.update(dt,t,state[u.id].fx); },
  render(out,P,t){ this.ensure(); gl.disable(gl.BLEND); const asp=rw/rh, T=this.uT;
    const u=this.uFx; if(u){ if(this.uSize!==rw*rh){ this.uSize=rw*rh; u.build&&u.build(state[u.id].fx); } u.render(this.A,state[u.id].fx,t); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); }
    else pass(this.p.court,{uT:T,uAspect:asp,uPan:P.pan},this.A);
    gl.bindTexture(gl.TEXTURE_2D,this.A.tex); gl.generateMipmap(gl.TEXTURE_2D);
    // trauma-based shake (squared so small hits stay subtle)
    const s=this.trauma*this.trauma*P.amount, n=(k)=>Math.sin(T*P.shakeFreq*(1+k*.37)+k*12.9+this.shakeSeed)*.6+Math.sin(T*P.shakeFreq*2.13*(1+k*.21)+k*4.1)*.4;
    const sh=[n(1)*P.shakeMove*s,n(2)*P.shakeMove*s,n(3)*P.shakeRot*Math.PI/180*s]; const pv=this.prevSh||sh; this.prevSh=sh;
    const sp=this.ev.splat, cl=this.ev.claw, flat=(a,k)=>{ const r=[]; for(let i=0;i<k;i++){ const e=a[i]; r.push(...(e?e:[0,0,-1,0])); } return r; };
    const D=Math.PI/180; const m2=P.mode2==='None'?-1:this.modeIdx(P.mode2);
    // frost creeps in and out on its cycle
    const fr=P.frostCycle>0?P.frost*(.5-.5*Math.cos(T*2*Math.PI/P.frostCycle)):P.frost;
    pass(this.p.fx,{uS:this.A,uT:T,uAspect:asp,uAmt:P.amount,uM1:this.modeIdx(P.mode),uM2:m2,
      uShake:sh,uShakeV:[sh[0]-pv[0],sh[1]-pv[1]].map(v=>v*4),uShakeBlur:P.shakeBlur,uDWarp:P.dizzyWarp,uDDouble:P.dizzyDouble,uDSwirl:P.dizzySwirl,uDSpeed:P.dizzySpeed,
      uSplat:{v4:flat(sp,8)},uSplatLife:P.life,uSplatSize:P.splatSize,uDrips:P.drips,uRefr:P.refr,uBlood:hex2lin(P.blood),uClaw:{v4:flat(cl,2)},uClawN:P.claws,uClawW:P.clawWidth,uClawGlow:hex2lin(P.clawGlow),
      uFrost:fr,uCrystal:P.crystal,uFrostCol:hex2lin(P.frostCol),uRain:P.rain,uDrop:P.dropSize,uLensBlur:P.lensBlur,uSlide:P.slide,
      uFog:P.fog,uFogScale:P.fogScale,uWind:P.wind,uGroundFog:P.groundFog,uFogCol:hex2lin(P.fogCol),uHeat:P.heat,uHeatScale:P.heatScale,uHeatRise:P.heatRise,uHeatLow:P.heatLow,
      uFireH:P.fireH,uFireSpeed:P.fireSpeed,uFireTemp:P.fireTemp,uEmbers:P.embers,uAcidCol:hex2lin(P.acidCol),uAcidEat:P.acidEat,uAcidDrip:P.acidDrip,uAcidWarp:P.acidWarp,
      uBoltCol:hex2lin(P.boltCol),uFlash:P.flash,uBolts:P.bolts,uAfter:P.afterimage,uStrike:[0,0,this.ev.strike.t,this.ev.strike.s],
      uWaterCol:hex2lin(P.waterCol),uCaust:P.caustics,uSpeedL:P.speedLines,uSpeedBlur:P.speedBlur,uNV:P.nvGain},out); },
  pointer(e,P){ if(e.first) this.trigger(P,e.x,e.y); return []; },
  hud(){ return this.uFx?'underlay: '+this.uFx.name:''; }
};

/* ---------------------------------------------------------------------------------------------
   Clouds — one volumetric cloud renderer (after Schneider, "The Real-time Volumetric Cloudscapes of
   Horizon Zero Dawn", 2015, and Hillaire's energy-conserving integration), many examples.
   A tileable 64³ noise volume (Perlin-Worley + 3 Worley octaves) is baked on the CPU once; clouds are
   ray-marched at half resolution in a height slab (coverage from a 2D weather field, height profile per
   cloud type, detail erosion), lit by a short march toward the sun (Beer + powder, dual-lobe HG phase),
   ambient by height, aerial perspective, cirrus as a 2D sky layer, optional in-cloud lightning and rain shafts.
   --------------------------------------------------------------------------------------------- */
const CLOUD3D=(()=>{ let tex=null; return ()=>{ if(tex) return tex; const N=64, data=new Uint8Array(N*N*N*4);
  const rnd=(i,j,k,s)=>{ let h=(i*374761393+j*668265263+k*2147483647+s*144269)|0; h=Math.imul(h^(h>>>13),1274126177); return ((h^(h>>>16))>>>0)/4294967296; };
  const worley=(x,y,z,c)=>{ // tileable, c cells per side
    const fx=x*c, fy=y*c, fz=z*c, ix=Math.floor(fx), iy=Math.floor(fy), iz=Math.floor(fz); let d=9;
    for(let a=-1;a<=1;a++) for(let b=-1;b<=1;b++) for(let e=-1;e<=1;e++){ const cx=ix+a, cy=iy+b, cz=iz+e, wx=((cx%c)+c)%c, wy=((cy%c)+c)%c, wz=((cz%c)+c)%c;
      const px=cx+rnd(wx,wy,wz,c), py=cy+rnd(wx,wy,wz,c+7), pz=cz+rnd(wx,wy,wz,c+13); const dd=(px-fx)**2+(py-fy)**2+(pz-fz)**2; if(dd<d) d=dd; }
    return 1-Math.min(1,Math.sqrt(d)); };
  const vnoise=(x,y,z,c)=>{ const fx=x*c, fy=y*c, fz=z*c, ix=Math.floor(fx), iy=Math.floor(fy), iz=Math.floor(fz), tx=fx-ix, ty=fy-iy, tz=fz-iz, sx=tx*tx*(3-2*tx), sy=ty*ty*(3-2*ty), sz=tz*tz*(3-2*tz);
    const g=(a,b,e)=>rnd(((ix+a)%c+c)%c,((iy+b)%c+c)%c,((iz+e)%c+c)%c,99), L=(a,b,t)=>a+(b-a)*t;
    return L(L(L(g(0,0,0),g(1,0,0),sx),L(g(0,1,0),g(1,1,0),sx),sy),L(L(g(0,0,1),g(1,0,1),sx),L(g(0,1,1),g(1,1,1),sx),sy),sz); };
  for(let k=0;k<N;k++) for(let j=0;j<N;j++) for(let i=0;i<N;i++){ const x=i/N, y=j/N, z=k/N;
    const pf=vnoise(x,y,z,4)*.5+vnoise(x,y,z,8)*.25+vnoise(x,y,z,16)*.125+vnoise(x,y,z,32)*.0625;
    const w1=worley(x,y,z,4), w2=worley(x,y,z,8), w3=worley(x,y,z,16), w4=worley(x,y,z,32);
    const wf=w1*.625+w2*.25+w3*.125; const pw=Math.min(1,Math.max(0,pf/.9375*(.35+wf*.9))); // Perlin-Worley: perlin fbm shaped by inverted worley fbm (billowy)
    const o=(i+j*N+k*N*N)*4; data[o]=pw*255; data[o+1]=(w2*.625+w3*.25+w4*.125)*255; data[o+2]=(w3*.625+w4*.25+w2*.125)*255; data[o+3]=(w4*.75+w3*.25)*255; }
  const t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D,t); gl.texImage3D(gl.TEXTURE_3D,0,gl.RGBA8,N,N,N,0,gl.RGBA,gl.UNSIGNED_BYTE,data);
  for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.REPEAT],[gl.TEXTURE_WRAP_T,gl.REPEAT],[gl.TEXTURE_WRAP_R,gl.REPEAT]]) gl.texParameteri(gl.TEXTURE_3D,k,v);
  return tex=t; }; })();
/* the nine volumetric cloud tabs, Toon Clouds and Sky Scroll now live in Cloud Lab 3D / 2D (new_effects57.js) */

/* ---------------------------------------------------------------------------------------------
   Lightning Lab — bolts generated on the CPU (midpoint displacement + recursive branching, stepped-leader
   reveal, return stroke, re-strikes) and drawn as screen-aligned glow quads (one instanced draw, segment
   data in a float texture), over a ray-marched scene lit by the bolts as point lights.
   Modes: storm strike (tap the ground to aim), spider lightning, Lichtenberg figure (field-biased growth
   burnt into a plank), Jacob's ladder, ball lightning and a plasma globe (touch it).
   --------------------------------------------------------------------------------------------- */
const LL_MODES=['Storm Strike','Spider Lightning','Lichtenberg Figure',"Jacob's Ladder",'Ball Lightning','Plasma Globe'];
const LightningLab={
  id:'lightning_lab', name:'Lightning Lab', tag:'Branching bolts · leader + return stroke · lit scene',
  blurb:'Better lightning, six ways: cloud-to-ground strikes with a stepped leader, branches and re-strikes (tap the ground to aim), spider lightning crawling under the cloud base, a Lichtenberg figure burning into wood, a Jacob\'s ladder, ball lightning and a plasma globe you can touch. The bolts light the scene.',
  schema:{
    Mode:{ mode:{v:'Storm Strike',options:LL_MODES,label:'Mode'}, rate:[.7,0,4,.05,'Strikes / s (auto)'], seedLock:{v:false,label:'Same bolt each time'} },
    Bolt:{ color:'#b9c6ff', core:'#ffffff', intensity:[1,0,4,.02,'Brightness'], width:[1,.2,4,.05,'Width'], jag:[1,0,3,.02,'Jaggedness'], branches:[1,0,3,.05,'Branching'], depth:{v:3,min:0,max:4,step:1,label:'Branch levels'},
      leader:[.18,0,1,.01,'Stepped leader (s)'], restrikes:{v:3,min:0,max:6,step:1,label:'Re-strikes'}, afterglow:[.35,0,2,.02,'Afterglow (s)'] },
    Scene:{ flashLight:[1,0,4,.05,'Scene lighting'], skyFlash:[.6,0,2,.02,'Sky flash'], ground:'#2a2e2a', rainy:{v:true,label:'Wet ground'}, yaw:[0,-60,60,1,'Yaw°'], pitch:[6,-10,40,.5,'Pitch°'] },
    Lichtenberg:{ growRate:[1,.1,4,.05,'Growth speed'], spread:[1,.3,3,.05,'Spread (field bias)'], wood:'#a0703c', ember:'#ff7a1a' }
  },
  postDefaults:{bloom:1,bloomThresh:.9,vignette:.4,grain:.03},
  presets:{ 'Storm strike':{}, 'Purple storm':{color:'#c79bff',rate:1.2}, 'Spider lightning':{mode:'Spider Lightning'}, 'Lichtenberg figure':{mode:'Lichtenberg Figure'},
    "Jacob's ladder":{mode:"Jacob's Ladder",color:'#d2b8ff'}, 'Ball lightning':{mode:'Ball Lightning',color:'#ffd38a'}, 'Plasma globe':{mode:'Plasma Globe',color:'#ff6ad5'}, 'Red sprite storm':{color:'#ff5a6a',branches:2,rate:.4} },
  init(){
    const MAXS=this.MAXS=4096; this.segTex=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,this.segTex); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,1024,MAXS*2/1024,0,gl.RGBA,gl.FLOAT,null);
    for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.NEAREST],[gl.TEXTURE_MAG_FILTER,gl.NEAREST]]) gl.texParameteri(gl.TEXTURE_2D,k,v); this.segBuf=new Float32Array(MAXS*8);
    this.LW=256; this.LH=96; this.burnTex=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,this.burnTex); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,this.LW,this.LH,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D,k,v); this.burnBuf=new Uint8Array(this.LW*this.LH*4);
    this.bg=frag(`uniform float uT,uAspect,uMode,uFlash,uWet; uniform vec3 uRo,uF,uR,uU,uGround,uBolt,uWood,uEmber; uniform vec4 uL[4]; uniform sampler2D uBurn; uniform vec2 uTouch;
      float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
      float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*vn(p); p=p*2.03+1.7; a*=.5; } return s; }
      float sdBox(vec3 p,vec3 b){ vec3 q=abs(p)-b; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.); }
      float sdCap(vec3 p,vec3 a,vec3 b,float r){ vec3 pa=p-a,ba=b-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); return length(pa-ba*h)-r; }
      vec2 map(vec3 p){ vec2 r=vec2(p.y,0.);
        if(uMode==2.){ float d=sdBox(p-vec3(0,.12,0),vec3(1.6,.08,.6))-.01; if(d<r.x) r=vec2(d,2.); }
        if(uMode==3.){ float d=min(sdCap(p,vec3(-.1,.3,0),vec3(-.6,2.7,0),.025),sdCap(p,vec3(.1,.3,0),vec3(.6,2.7,0),.025)); if(d<r.x) r=vec2(d,3.); float b=sdBox(p-vec3(0,.15,0),vec3(.5,.15,.3)); if(b<r.x) r=vec2(b,4.); }
        if(uMode==5.){ float b=sdBox(p-vec3(0,.2,0),vec3(.45,.2,.45))-.05; if(b<r.x) r=vec2(b,4.); float e=length(p-vec3(0,1.3,0))-.12; if(e<r.x) r=vec2(e,5.); float s=sdCap(p,vec3(0,.4,0),vec3(0,1.3,0),.04); if(s<r.x) r=vec2(s,5.); }
        if(uMode==4.){ float pst=sdCap(p,vec3(1.8,0,1.),vec3(1.8,2.6,1.),.06); if(pst<r.x) r=vec2(pst,4.); }
        return r; }
      vec3 lightAt(vec3 p,vec3 n){ vec3 c=vec3(0); for(int i=0;i<4;i++){ vec4 L=uL[i]; if(L.w<=0.) continue; vec3 d=L.xyz-p; float l2=dot(d,d); c+=uBolt*L.w*max(dot(n,d*inversesqrt(l2)),0.)/(1.+l2); } return c; }
      void main(){ vec2 uv=(vUv-.5)*vec2(uAspect,1.); vec3 ro=uRo, rd=normalize(uF*1.5+uv.x*uR+uv.y*uU);
        vec3 col=mix(vec3(.012,.014,.03),vec3(.003,.004,.01),max(rd.y,0.));
        if(rd.y>0.&&uMode<2.){ float cy=uMode==1.?14.:22.; float t=(cy-ro.y)/rd.y; vec3 p=ro+rd*t; float c=fbm(p.xz*.035+vec2(uT*.02,0))*.8+fbm(p.xz*.11)*.3;
          vec3 lc=vec3(0); for(int i=0;i<4;i++){ vec4 L=uL[i]; if(L.w<=0.) continue; vec3 d=L.xyz-p; lc+=uBolt*L.w*.15/(1.+dot(d,d)*.01); }
          vec3 cc=vec3(.02,.022,.035)*(.4+c)+lc*c*c*.6+uBolt*uFlash*c*.5; col=mix(col,cc,smoothstep(.0,.15,rd.y)*clamp(1.-t*.002,0.,1.)); }
        col+=uBolt*uFlash*.05*(1.-max(rd.y,0.));
        float t=0.; vec2 h; bool hit=false; for(int i=0;i<100;i++){ h=map(ro+rd*t); if(h.x<.001*t){ hit=true; break; } t+=h.x; if(t>200.) break; }
        if(hit){ vec3 p=ro+rd*t; vec2 e=vec2(.002,0); vec3 n=normalize(vec3(map(p+e.xyy).x-map(p-e.xyy).x,map(p+e.yxy).x-map(p-e.yxy).x,map(p+e.yyx).x-map(p-e.yyx).x));
          vec3 alb=uGround*(.6+.6*fbm(p.xz*.8)); float spec=0.;
          if(h.y<.5&&uWet>.5){ alb*=.6; spec=1.; } if(h.y==2.){ vec2 q=vec2((p.x+1.6)/3.2,(p.z+.6)/1.2); vec4 b=texture(uBurn,q); float grain=.75+.25*sin(p.x*40.+fbm(p.xz*vec2(2.,20.))*6.);
            alb=mix(uWood*grain,vec3(.02,.012,.008),b.r); }
          if(h.y==3.||h.y==5.) { alb=vec3(.6); spec=1.; } if(h.y==4.) alb=vec3(.05);
          vec3 li=lightAt(p+n*.01,n); col=alb*(li*2.+vec3(.01,.012,.02)+uBolt*uFlash*.15*max(n.y,0.)+(uMode==2.?vec3(.35,.3,.26)*max(dot(n,normalize(vec3(.3,1.,-.4))),0.):vec3(0)));
          if(spec>0.){ vec3 rf=reflect(rd,n); for(int i=0;i<4;i++){ vec4 L=uL[i]; if(L.w<=0.) continue; vec3 d=normalize(L.xyz-p); col+=uBolt*L.w/(1.+dot(L.xyz-p,L.xyz-p))*pow(max(dot(rf,d),0.),40.)*3.; } }
          if(h.y==2.){ vec2 q=vec2((p.x+1.6)/3.2,(p.z+.6)/1.2); col+=uEmber*texture(uBurn,q).g*2.5; }
          col=mix(col,vec3(.006,.007,.015),1.-exp(-t*.012)); }
        if(uMode==5.){ vec3 c=vec3(0,1.3,0); vec3 oc=ro-c; float b=dot(oc,rd), cc=dot(oc,oc)-1.; float dsc=b*b-cc; if(dsc>0.){ float ts=-b-sqrt(dsc); if(ts>0.&&(!hit||ts<t)){ vec3 p=ro+rd*ts, n=normalize(p-c);
            float fr=pow(1.-max(dot(n,-rd),0.),3.); col=col*.85+uBolt*.04+vec3(.6,.7,1.)*fr*.25; float sp=pow(max(dot(reflect(rd,n),normalize(vec3(-.5,.7,-.5))),0.),80.); col+=sp*.6; } } }
        o=vec4(col,1.); }`);
    const VSB=`#version 300 es
      precision highp float; precision highp sampler2D; uniform sampler2D uSeg; uniform vec3 uRo,uF,uR,uU; uniform float uAspect,uZoom,uH,uWidth;
      out vec2 vQ; out float vI; out vec2 vUv; out float vA; flat out float vLw;
      vec4 proj(vec3 p){ vec3 v=p-uRo; float z=dot(v,uF); return vec4(dot(v,uR)*uZoom/uAspect,dot(v,uU)*uZoom,0.,z); }
      void main(){ int s=gl_VertexID/6, k=gl_VertexID%6; ivec2 c=ivec2((s%512)*2,s/512); vec4 A=texelFetch(uSeg,c,0), B=texelFetch(uSeg,c+ivec2(1,0),0);
        vec4 pa=proj(A.xyz), pb=proj(B.xyz); vUv=vec2(0); vI=A.w; if(A.w<=0.||pa.w<.05||pb.w<.05){ gl_Position=vec4(2,2,2,1); vQ=vec2(0); return; }
        vec2 na=pa.xy/pa.w, nb=pb.xy/pb.w; vec2 d=(nb-na)*vec2(uAspect,1.); float L=length(d); vec2 dir=L>1e-6?d/L:vec2(1,0); vec2 nrm=vec2(-dir.y,dir.x);
        float w=B.w*uWidth*2./uH*(1.+.6/max(min(pa.w,pb.w),.3));
        float end=(k==1||k==3||k==4)?1.:0., side=(k==2||k==4||k==5)?1.:-1.;
        vec2 P=mix(na,nb,end)+(nrm*side*w+dir*(end*2.-1.)*w)/vec2(uAspect,1.); vQ=vec2(side,end); vLw=L/w; vA=end*(vLw+2.)-1.; gl_Position=vec4(P,0.,1.); }`;
    this.seg=program(`#version 300 es
      precision highp float; in vec2 vQ; in float vI; in vec2 vUv; in float vA; flat in float vLw; out vec4 o; uniform vec3 uCol,uCore;
      void main(){ float ax=vA<0.?-vA:vA>vLw?vA-vLw:0.; float x=length(vec2(vQ.x,ax)); if(x>1.) discard; float g=exp(-x*x*5.)*.35, c=exp(-x*x*70.); o=vec4((uCol*g+uCore*c)*vI,1.); }`,VSB);
    this.ev=[]; this.timer=0; this.T=0; this.nseg=0; this.lights=[];
  },
  build(){ this.lich=null; this.ev=[]; },
  dispose(){ if(this.A){ this.A.dispose(); this.A=null; } },
  rng(seed){ let a=(seed*1e4)|0||1; return ()=>{ a=(a+0x6d2b79f5)|0; let t=Math.imul(a^(a>>>15),1|a); t=(t+Math.imul(t^(t>>>7),61|t))^t; return ((t^(t>>>14))>>>0)/4294967296; }; },
  /* polyline from a to b by midpoint displacement; returns points with arc-length param */
  channel(a,b,disp,levels,r){ let pts=[a,b]; const L=Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]); let d=L*disp;
    for(let g=0;g<levels;g++){ const np=[pts[0]]; for(let i=0;i<pts.length-1;i++){ const p=pts[i], q=pts[i+1]; const m=[(p[0]+q[0])/2+(r()-.5)*d,(p[1]+q[1])/2+(r()-.5)*d*.6,(p[2]+q[2])/2+(r()-.5)*d]; np.push(m,q); } pts=np; d*=.52; }
    return pts; },
  /* main channel + recursive branches → segments with (path distance from origin, level) */
  boltTree(a,b,P,r,opt={}){ const out=[]; const jag=P.jag*(opt.jag||1);
    const grow=(a,b,lvl,int,s0,depth)=>{ const pts=this.channel(a,b,.22*jag,lvl===0?7:5,r); let s=s0;
      for(let i=0;i<pts.length-1;i++){ const p=pts[i], q=pts[i+1], sl=Math.hypot(q[0]-p[0],q[1]-p[1],q[2]-p[2]); out.push({a:p,b:q,s,lvl,int}); s+=sl;
        if(depth>0&&r()<.06*P.branches*(lvl===0?1:.7)){ const dir=[q[0]-a[0],q[1]-a[1],q[2]-a[2]], len=Math.hypot(...dir)*(.15+r()*.35)*(opt.branchLen||1);
          const nd=[dir[0]/Math.hypot(...dir)+(r()-.5)*1.4,dir[1]/Math.hypot(...dir)+(r()-.5)*(opt.flat?0.2:.8),dir[2]/Math.hypot(...dir)+(r()-.5)*1.4], nl=Math.hypot(...nd);
          const e=[q[0]+nd[0]/nl*len,q[1]+nd[1]/nl*len,q[2]+nd[2]/nl*len]; if(!opt.noGround) e[1]=Math.max(e[1],.05); grow(q,e,lvl+1,int*.45,s,depth-1); } }
      return s; };
    const total=grow(a,b,0,1,0,P.depth); return {segs:out,total}; },
  strike(P,target){ const seed=P.seedLock?7.7:Math.random()*1000, r=this.rng(seed), c=this.cam;
    if(P.mode==='Storm Strike'){ const g=target||[ (r()-.5)*60, 0, 35+r()*45 ]; const a=[g[0]+(r()-.5)*20,22,g[2]+(r()-.5)*15];
      const B=this.boltTree(a,g,P,r); this.ev.push({t:this.T,...B,dur:P.leader,ground:g,kind:0}); }
    if(P.mode==='Spider Lightning'){ const a=[(r()-.5)*80,13+r()*2,40+r()*40], ang=r()*Math.PI*2, b=[a[0]+Math.cos(ang)*70,13.5,a[2]+Math.sin(ang)*30+10];
      const B=this.boltTree(a,b,{...P,branches:P.branches*2.5},r,{flat:true,noGround:true,branchLen:1.4}); B.segs.forEach(s=>{ s.a[1]=Math.max(11,Math.min(16,s.a[1])); s.b[1]=Math.max(11,Math.min(16,s.b[1])); });
      this.ev.push({t:this.T,...B,dur:Math.max(P.leader,.05)*4,kind:1}); }
    if(this.ev.length>4) this.ev.shift(); },
  /* Lichtenberg: two trees grow from the plank's ends, biased toward each other (a cheap dielectric-breakdown stand-in) */
  lichStep(P,dt){ const W=this.LW, H=this.LH; let L=this.lich;
    if(!L||L.done>2.5){ L=this.lich={arr:new Float32Array(W*H).fill(1e9),owner:new Int8Array(W*H),front:[],t:0,done:0,met:false};
      for(const [x,o] of [[4,1],[W-5,2]]){ const i=(H>>1)*W+x; L.arr[i]=0; L.owner[i]=o; L.front.push(i); } }
    L.t+=dt*P.growRate; if(L.met){ L.done+=dt; return; }
    const n=Math.round(30*P.growRate*Math.min(dt*60,3)); const r=Math.random;
    for(let k=0;k<n&&L.front.length;k++){ // pick a frontier cell, weighted toward the far electrode
      let best=-1,bw=-1; for(let s=0;s<12;s++){ const i=L.front[(r()*L.front.length)|0], x=i%W, o=L.owner[i]; const tx=o===1?W-5:4; const w=Math.pow(1-Math.abs(tx-x)/W,P.spread*3)*r(); if(w>bw){ bw=w; best=i; } }
      const x=best%W, y=(best/W)|0, o=L.owner[best]; const nb=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]; const tx=o===1?W-5:4; let [dx,dy]=nb[(r()*8)|0]; if(r()<.45){ dx=Math.sign(tx-x); dy=(r()*3|0)-1; } const X=x+dx, Y=y+dy;
      if(X<1||X>=W-1||Y<1||Y>=H-1) continue; const j=Y*W+X; if(L.owner[j]===o) continue;
      if(L.owner[j]&&L.owner[j]!==o){ L.met=true; L.metT=L.t; break; }
      let cnt=0; for(const [ex,ey] of nb){ const q=(Y+ey)*W+X+ex; if(L.owner[q]===o) cnt++; } if(cnt>1) continue; // keep it branchy
      L.arr[j]=L.t; L.owner[j]=o; L.front.push(j); if(L.front.length>3000) L.front.splice(0,500); } },
  update(dt,t,P){ this.T+=dt; if(P.rate>0&&P.mode!=='Lichtenberg Figure'){ this.timer+=dt; const per=1/P.rate; if(this.timer>=per){ this.timer=0; if(P.mode==='Storm Strike'||P.mode==='Spider Lightning') this.strike(P); } }
    if(P.mode==='Lichtenberg Figure') this.lichStep(P,dt); },
  render(out,P,t){ const T=this.T, D=Math.PI/180, mode=LL_MODES.indexOf(P.mode); let segs=[]; const lights=[]; let flash=0;
    const ro=mode<2?[0,2,0]:mode===2?[0,2.6,-2.4]:[0,1.6,-4.2], ta=mode<2?[Math.sin(P.yaw*D)*40,2+Math.tan(P.pitch*D)*40+(mode===1?10:6),40]:mode===2?[0,.1,0]:[0,1.3,0];
    let r0=ro; if(mode>=3){ const y=P.yaw*D*2, p=P.pitch*D; r0=[Math.sin(y)*4.2*Math.cos(p),1.6+Math.sin(p)*3,-Math.cos(y)*4.2*Math.cos(p)]; }
    const c=this.cam=camBasis(r0,ta);
    const push=(a,b,int,w)=>{ if(int>.002) segs.push([a,b,int,w]); };
    if(mode<2){ for(const e of this.ev){ const age=T-e.t; const lead=e.dur, kind=e.kind;
        const tail=Math.max(0,age-lead); let I=0; if(age>=lead){ I=Math.exp(-tail*14)*1.6; for(let k=1;k<=P.restrikes;k++){ const tk=k*(.07+.05*((k*7.3+e.t*13)%1)); if(tail>tk) I=Math.max(I,Math.exp(-(tail-tk)*18)*(1-.12*k)); } I+=Math.max(0,P.afterglow>0?Math.exp(-tail/Math.max(P.afterglow,.01)*3)*.15:0); }
        if(age>lead+P.afterglow+P.restrikes*.15+.5) continue;
        const front=Math.min(1,age/Math.max(lead,1e-3))*e.total;
        for(const s of e.segs){ if(s.s>front) continue; const leaderGlow=age<lead?.35*(s.s>front-2?1.6:.5):0; const main=s.lvl===0?1:.35*s.int;
          push(s.a,s.b,(I*main+leaderGlow*(s.lvl===0?1:.5))*P.intensity,(s.lvl===0?3.2:1.7)*(1+I*.6)); }
        if(I>0){ const L=kind===0?e.ground:e.segs[e.segs.length>>1].a; lights.push([L[0],L[1]+(kind===0?3:0),L[2],I*60*P.flashLight]); flash=Math.max(flash,I*P.skyFlash); } } }
    else if(mode===3){ const per=2.2, ph=(T/per)%1, h=.35+ph*2.25, sp=.1+(h-.3)/2.4*.5; const r=this.rng(Math.floor(T*30)+1);
      const a=[-sp,h,0], b=[sp,h,0]; const pts=this.channel(a,[0,h+.15+ph*.25,0],.25*P.jag,4,r).concat(this.channel([0,h+.15+ph*.25,0],b,.25*P.jag,4,r).slice(1));
      const I=(ph>.97?0:1)*(.8+.4*r())*P.intensity; for(let i=0;i<pts.length-1;i++) push(pts[i],pts[i+1],I,1.4); lights.push([0,h+.2,0,I*3*P.flashLight]); }
    else if(mode===4){ const cx=Math.sin(T*.37)*1.1, cy=1.25+Math.sin(T*.71)*.25, cz=Math.cos(T*.29)*.6, C=[cx,cy,cz]; const r=this.rng(Math.floor(T*20)+3), I=P.intensity*(.85+.3*Math.sin(T*23));
      push(C,[cx+.001,cy,cz],I*1.6,26); for(let k=0;k<7;k++){ const th=r()*Math.PI*2, ph=Math.acos(2*r()-1), d=[Math.sin(ph)*Math.cos(th),Math.cos(ph),Math.sin(ph)*Math.sin(th)];
        const a=[cx+d[0]*.2,cy+d[1]*.2,cz+d[2]*.2], b=[cx+d[0]*(.45+r()*.35),cy+d[1]*(.45+r()*.35),cz+d[2]*(.45+r()*.35)]; const pts=this.channel(a,b,.3*P.jag,3,r); for(let i=0;i<pts.length-1;i++) push(pts[i],pts[i+1],I*.7,.8); }
      lights.push([cx,cy,cz,I*4*P.flashLight]); }
    else if(mode===5){ const C=[0,1.3,0]; const touch=this.touch&&T-this.touch.t<.4?this.touch.d:null;
      for(let k=0;k<8;k++){ let th=k*.785+Math.sin(T*.3+k*1.7)*.9, ph=1.2+Math.sin(T*.23+k*2.3)*.9; let d=[Math.sin(ph)*Math.cos(th),Math.cos(ph),Math.sin(ph)*Math.sin(th)];
        if(touch&&k<5) d=V3.nrm([touch[0]+(Math.random()-.5)*.08,touch[1]+(Math.random()-.5)*.08,touch[2]+(Math.random()-.5)*.08]);
        const r=this.rng(Math.floor(T*24)*13+k+1); const pts=this.channel([C[0]+d[0]*.12,C[1]+d[1]*.12,C[2]+d[2]*.12],[C[0]+d[0]*.99,C[1]+d[1]*.99,C[2]+d[2]*.99],.14*P.jag,4,r);
        for(let i=0;i<pts.length-1;i++) push(pts[i],pts[i+1],P.intensity*.8*(touch&&k<5?1.6:1),.9); }
      push(C,[C[0]+.001,C[1],C[2]],P.intensity,18); lights.push([0,1.3,0,P.intensity*2*P.flashLight]); }
    // Lichtenberg burn texture
    if(mode===2&&this.lich){ const L=this.lich, W=this.LW, H=this.LH, b=this.burnBuf, now=L.t;
      for(let i=0;i<W*H;i++){ const a=L.arr[i]; const burnt=a<=now?1:0; b[i*4]=burnt*255; b[i*4+1]=burnt?Math.min(255,Math.exp(-(now-a)*2.5)*255):0; b[i*4+2]=0; b[i*4+3]=255; }
      if(L.met){ const age=L.done; flash=Math.exp(-age*4)*P.skyFlash; lights.push([0,.6,0,Math.exp(-age*5)*6*P.flashLight]); for(let i=0;i<W*H;i++) if(L.arr[i]<=now) b[i*4+1]=Math.min(255,b[i*4+1]+Math.exp(-age*2)*200); }
      gl.bindTexture(gl.TEXTURE_2D,this.burnTex); gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,b); }
    // background
    const Lu=[]; lights.sort((a,b)=>b[3]-a[3]); for(let i=0;i<4;i++){ const l=lights[i]; Lu.push(...(l?l:[0,0,0,0])); }
    gl.disable(gl.BLEND); use(this.bg,{uT:T,uAspect:rw/rh,uMode:mode,uFlash:flash,uWet:P.rainy?1:0,uRo:c.ro,uF:c.f,uR:c.r,uU:c.u,uGround:hex2lin(P.ground),uBolt:hex2lin(P.color),uWood:hex2lin(P.wood),uEmber:hex2lin(P.ember),uL:{v4:Lu}});
    gl.activeTexture(gl.TEXTURE0+6); gl.bindTexture(gl.TEXTURE_2D,this.burnTex); gl.uniform1i(this.bg.u.uBurn,6); target(out); gl.bindVertexArray(quadVAO); gl.drawArrays(gl.TRIANGLES,0,3);
    // bolts
    const n=Math.min(segs.length,this.MAXS); if(n){ const B=this.segBuf; for(let i=0;i<n;i++){ const [a,b,I,w]=segs[i], o=i*8; B[o]=a[0];B[o+1]=a[1];B[o+2]=a[2];B[o+3]=I;B[o+4]=b[0];B[o+5]=b[1];B[o+6]=b[2];B[o+7]=w*P.width; }
      gl.bindTexture(gl.TEXTURE_2D,this.segTex); gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,1024,Math.ceil(n*2/1024),gl.RGBA,gl.FLOAT,B.subarray(0,Math.ceil(n*2/1024)*1024*4));
      use(this.seg,{uRo:c.ro,uF:c.f,uR:c.r,uU:c.u,uAspect:rw/rh,uZoom:1.5,uH:rh,uWidth:rh/540,uCol:hex2lin(P.color),uCore:hex2lin(P.core)});
      gl.activeTexture(gl.TEXTURE0+6); gl.bindTexture(gl.TEXTURE_2D,this.segTex); gl.uniform1i(this.seg.u.uSeg,6);
      target(out); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE); gl.bindVertexArray(emptyVAO); gl.drawArrays(gl.TRIANGLES,0,n*6); gl.disable(gl.BLEND); gl.bindVertexArray(quadVAO); }
    this.nseg=n; },
  pointer(e,P){ const mode=LL_MODES.indexOf(P.mode), c=this.cam; if(!c) return [];
    const sx=(e.x-.5)*rw/rh, sy=e.y-.5, rd=V3.nrm([0,1,2].map(i=>c.f[i]*1.5+c.r[i]*sx+c.u[i]*sy));
    if(mode===0&&e.first&&rd[1]<0){ const t=-c.ro[1]/rd[1]; this.strike(P,[c.ro[0]+rd[0]*t,0,c.ro[2]+rd[2]*t]); return []; }
    if(mode===5){ const C=[0,1.3,0], oc=V3.sub(c.ro,C), b=V3.dot(oc,rd), cc=V3.dot(oc,oc)-1, d=b*b-cc; if(d>0){ const t=-b-Math.sqrt(d); const p=[0,1,2].map(i=>c.ro[i]+rd[i]*t); this.touch={t:this.T,d:V3.nrm(V3.sub(p,C))}; return []; } }
    if(mode>=3&&!e.first){ P.yaw=clamp(P.yaw-e.dx*80,-60,60); P.pitch=clamp(P.pitch-e.dy*50,-10,40); return ['yaw','pitch']; }
    if(mode===1&&e.first){ this.strike(P); } return []; },
  hud(){ return this.nseg+' bolt segments'; }
};
