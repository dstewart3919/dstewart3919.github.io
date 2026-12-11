/* =====================================================================
   Vortex Shield — study of the user's reference stills (airbender-style vortex dome). One full-screen pass:
   a grey grid floor and a dark silhouette figure (SDF, cyan rim), seen through up to four nested
   hemispherical shells. Each shell carries helical ribbons (azimuth − elevation·twist − time·spin, warped
   by fbm) with bright crest highlights, Fresnel-weighted opacity and extra density near the ground; back
   faces are composited first, then front faces inner → outer. Everything behind the outer shell is seen
   through a refracted ray, a swirling ring churns on the ground at the base, and spark streaks spiral off.
   Loop mode raises the dome from the ground (bright leading edge), holds, then dissolves.
   ===================================================================== */
const VortexShield={ id:'vortex_shield', name:'Vortex Shield', tag:'swirling ribbon dome · refraction · ground swirl · sparks',
  blurb:'An air- or water-bender\'s vortex dome. Translucent blue ribbons spiral up and over the defender in four nested layers with bright crest highlights, thicker and denser near the ground, where a swirling ring churns on the floor. Everything behind the dome bends through it, sparks spiral off the surface, and the figure inside is silhouetted by the shield\'s light. Loop raises the dome from the ground, holds it, then lets it dissolve. Drag to orbit.',
  schema:{
    Shield:{ anim:{v:'Loop',options:['Loop','Hold'],label:'Animation'}, animSpeed:[1,.1,3,.05,'Loop speed'], radius:[1.65,.8,3,.01,'Radius'], flat:[1.18,.5,1.5,.01,'Dome height'], layers:{v:4,min:1,max:4,step:1,label:'Layers'},
      spin:[1.1,-4,4,.05,'Spin'], twist:[2.2,0,6,.05,'Twist'], bands:{v:3,min:1,max:7,step:1,label:'Ribbons'}, warp:[1.2,0,3,.05,'Turbulence'], sharp:[1,.3,3,.05,'Ribbon sharpness'],
      _note:'Ribbons follow helices that climb the dome; Twist sets how steeply they wrap, Turbulence breaks them into watery strokes.' },
    Look:{ deep:'#1f4fff', mid:'#3fb4ff', crest:'#e8fbff', glow:[1.2,0,5,.05,'Intensity'], opacity:[.7,0,1.5,.01,'Opacity'], fresnel:[1.2,0,3,.05,'Edge boost'], baseBoost:[1.4,0,4,.05,'Base density'],
      refract:[1,0,3,.05,'Refraction'], ring:[1,0,3,.05,'Ground swirl'], sparks:{v:10,min:0,max:24,step:1,label:'Sparks'}, figure:{v:true,label:'Defender'} },
    Floor:{ floorCol:'#6c6e72', lineCol:'#1a1c20', grid:[1,.25,3,.05,'Grid size'], pool:[1,0,3,.05,'Light pool'] },
    Camera:RZ.look({d:6.2,h:1.7,o:0,a:0,dMin:2.5,dMax:20}) },
  postDefaults:{bloom:.9,bloomThresh:.85,vignette:.45,grain:.015},
  presets:{ 'Air vortex':{}, 'Water dome':{deep:'#0838c8',mid:'#28a0ff',crest:'#d0f4ff',warp:1.8,bands:4,opacity:.95}, 'Fire whirl':{deep:'#ff3a08',mid:'#ffa030',crest:'#fff2c8',spin:1.8,twist:2.8},
    'Jade wind':{deep:'#0a8a4a',mid:'#3dffa0',crest:'#eafff2'}, 'Violet storm':{deep:'#5a18ff',mid:'#b070ff',crest:'#f6eaff',spin:2.2,sparks:20}, 'Calm barrier (hold)':{anim:'Hold',spin:.5,warp:.6,sharp:.7},
    'Tall cyclone':{flat:1.45,twist:4,bands:5}, 'Empty dome':{figure:false} },
  init(){ this.p=frag(`uniform vec3 uRo,uF,uR,uU,uDeep,uMid,uCrest,uFloor,uLine; uniform float uAspect,uZoom,uT,uRad,uFlat,uSpin,uTwist,uBands,uWarp,uSharp,uGlow,uOp,uFres,uBase,uRefr,uRing,uGrid,uPool,uRise,uFade,uFig; uniform int uLayers,uSparks;
      float cap(vec3 p,vec3 a,vec3 b,float r){ vec3 pa=p-a,ba=b-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); return length(pa-ba*h)-r; }
      float smn(float a,float b,float k){ float h=clamp(.5+.5*(b-a)/k,0.,1.); return mix(b,a,h)-k*h*(1.-h); }
      /* defender in a braced stance */
      float fig(vec3 q){ float d=cap(q,vec3(0,.95,.02),vec3(0,1.38,0),.15); d=smn(d,length(q-vec3(0,1.62,0))-.12,.05);
        d=smn(d,cap(q,vec3(-.1,.95,0),vec3(-.28,.5,.08),.08),.04); d=smn(d,cap(q,vec3(-.28,.5,.08),vec3(-.32,.06,0),.07),.03);
        d=smn(d,cap(q,vec3(.1,.95,0),vec3(.24,.52,-.1),.08),.04); d=smn(d,cap(q,vec3(.24,.52,-.1),vec3(.3,.06,-.05),.07),.03);
        d=smn(d,cap(q,vec3(-.2,1.36,0),vec3(-.36,1.12,.25),.06),.03); d=smn(d,cap(q,vec3(-.36,1.12,.25),vec3(-.18,1.2,.42),.05),.02);
        d=smn(d,cap(q,vec3(.2,1.36,0),vec3(.42,1.2,.12),.06),.03); return smn(d,cap(q,vec3(.42,1.2,.12),vec3(.5,1.35,.3),.05),.02); }
      vec3 figN(vec3 p){ vec2 e=vec2(.002,-.002); return normalize(e.xyy*fig(p+e.xyy)+e.yyx*fig(p+e.yyx)+e.yxy*fig(p+e.yxy)+e.xxx*fig(p+e.xxx)); }
      /* floor + figure seen along a ray; returns colour, writes hit distance */
      vec3 scene(vec3 ro,vec3 rd,out float tHit){ vec3 bg=mix(vec3(.004,.006,.01),vec3(.012,.016,.024),smoothstep(-.2,.4,rd.y)); tHit=1e4; vec3 col=bg;
        if(rd.y<0.){ float t=-ro.y/rd.y; vec3 p=ro+rd*t; tHit=t; vec2 g=p.xz/uGrid; vec2 f=abs(fract(g)-.5); float ln=1.-smoothstep(.47,.495,max(f.x,f.y));
          vec2 f2=abs(fract(g*5.)-.5); float tick=(1.-smoothstep(.44,.5,max(f2.x,f2.y)))*.0; float r=length(p.xz);
          vec3 c=uFloor*(.85+.15*noise(p*4.)); c=mix(uLine,c,ln); float sh=1.-.55*exp(-r*r/(uRad*uRad*.35))*uFig*0.;
          vec3 pool=mix(uDeep,uMid,.5)*uGlow*uPool*(exp(-r*r/(uRad*uRad))*.35+.25*exp(-pow((r-uRad)/(.18*uRad),2.)))*uFade;
          col=mix(bg,c*.55+pool,exp(-t*.045)*smoothstep(-.02,-.25,rd.y)); }
        if(uFig>.5){ vec3 oc=ro-vec3(0.,.9,0.); float b=dot(oc,rd), h=b*b-dot(oc,oc)+1.1; if(h>0.){ float t=max(-b-sqrt(h),0.), te=-b+sqrt(h);
          for(int i=0;i<64;i++){ vec3 p=ro+rd*t; float d=fig(p); if(d<.002){ if(t<tHit){ tHit=t; vec3 n=figN(p); float fr=pow(1.-max(dot(n,-rd),0.),2.5);
                col=vec3(.012,.016,.022)*(.6+.4*n.y)+mix(uMid,uCrest,.5)*fr*uGlow*.55*uFade+uMid*max(n.y,0.)*.04*uGlow; } break; } t+=d; if(t>te) break; } } }
        return col; }
      /* ribbon pattern on a shell point (q = point on unit-ish dome, k = layer) */
      vec4 ribbon(vec3 p,float R,float k,vec3 n,vec3 rd){ float y=p.y/uFlat, el=asin(clamp(y/R,0.,1.)), az=atan(p.z,p.x);
        if(el>uRise*1.5708+.02) return vec4(0.);
        vec3 wq=vec3(cos(az),el*1.6,sin(az))*2.2+vec3(0.,-uT*.35,k*3.1); float w=fbm(wq+vec3(uT*.15,0.,0.),4)-.5;
        float ph=az*uBands-el*uTwist*uBands-uT*uSpin*(1.+.18*k)+k*1.9+w*uWarp*3.;
        float s=.5+.5*sin(ph); float band=pow(smoothstep(.35,1.,s),uSharp*2.2); float crest=exp(-pow((s-.95)*12./uSharp,2.));
        float streak=.6+.4*noise(vec3(ph*3.,el*24.,k*7.)); float fr=pow(1.-abs(dot(n,rd)),2.);
        float base=1.+uBase*exp(-y*4.5/R); float edgeFade=smoothstep(.0,.06,el+.0)*(el<.01?1.:1.);
        float lead=uRise<.999?exp(-pow((el-uRise*1.5708)*14.,2.))*1.5:0.;
        float a=clamp((band*streak*(.12+uFres*fr*.8)+crest*.35)*base*uOp+lead*.5,0.,1.)*uFade;
        vec3 c=mix(uDeep,uMid,band*.85)*(.6+.6*fr)+uCrest*(crest*.45+lead*.7)+uMid*w*.1; return vec4(c*uGlow*.55,a); }
      void main(){ vec2 qv=(vUv*2.-1.)*vec2(uAspect,1.); vec3 ro=uRo, rd=normalize(uF*uZoom+qv.x*uR+qv.y*uU);
        /* intersections with each scaled hemisphere shell: |(x, y/flat, z)| = Rk */
        vec3 sc=vec3(1.,1./uFlat,1.); vec3 oo=ro*sc, d=rd*sc; float dd=dot(d,d);
        float T0[4], T1[4]; for(int k=0;k<4;k++){ T0[k]=-1.; T1[k]=-1.; if(k>=uLayers) continue; float Rk=uRad*(1.-float(k)*.075), b=dot(oo,d), c=dot(oo,oo)-Rk*Rk, h=b*b-dd*c; if(h<0.) continue; h=sqrt(h); T0[k]=(-b-h)/dd; T1[k]=(-b+h)/dd; }
        /* refract the view through the outer front shell */
        vec3 brd=rd; if(T0[0]>0.){ vec3 p=ro+rd*T0[0]; if(p.y>0.){ vec3 n=normalize(p*sc*sc); brd=normalize(rd-n*.12*uRefr*uFade); } }
        float tS; vec3 col=scene(ro,brd,tS); float tLim=tS; float tS0; scene(ro,rd,tS0); tLim=tS0;
        /* back faces (outer → inner), then front faces (inner → outer) */
        for(int pass=0;pass<2;pass++) for(int j=0;j<4;j++){ int k=pass==0?j:3-j; float t=pass==0?T1[k]:T0[k]; if(t<=0.||t>tLim) continue; vec3 p=ro+rd*t; if(p.y<0.) continue;
          float Rk=uRad*(1.-float(k)*.075); vec3 n=normalize(p*sc*sc); vec4 r=ribbon(p,Rk,float(k),pass==0?-n:n,rd); if(pass==0) r.a*=.55; col=col*(1.-r.a*.4)+r.rgb*r.a; }
        /* swirling ring churning on the ground at the dome base */
        if(rd.y<0.){ float t=-ro.y/rd.y; if(t<tLim+.01){ vec3 p=ro+rd*t; float r=length(p.xz)/uRad, az=atan(p.z,p.x); float w=fbm(vec3(p.xz*1.8,uT*.4),3);
            float sw=.5+.5*sin(az*uBands*2.-r*9.-uT*uSpin*2.2+w*4.); float ring=exp(-pow((r-1.)/.16,2.))*pow(sw,2.)+exp(-pow((r-.92)/.05,2.))*.6;
            col+=mix(uDeep,uMid,sw)*ring*uRing*uGlow*.6*uFade*smoothstep(0.,.3,uRise); } }
        /* sparks spiralling off the surface */
        for(int i=0;i<24;i++){ if(i>=uSparks) break; float fi=float(i), sd=fract(sin(fi*12.9898)*43758.5453), ph=fract(uT*(.18+.15*sd)+sd);
          float a=uT*(1.4+sd)*sign(uSpin)+sd*6.28+ph*3.; float h=ph*uRad*uFlat*1.25, rr=uRad*(1.02+.35*ph*ph);
          vec3 sp=vec3(cos(a)*rr,h,sin(a)*rr), tg=normalize(vec3(-sin(a),.35,cos(a))*sign(uSpin)); vec3 sa=sp-tg*.22;
          vec3 ba=sa-sp, oa=ro-sp; float bb=dot(ba,ba), x=clamp(dot(cross(rd,ba),cross(rd,oa))/max(dot(cross(rd,ba),cross(rd,ba)),1e-6),0.,1.); vec3 q=sp+ba*x; float tq=dot(q-ro,rd);
          if(tq>0.&&tq<tLim){ float dl=length(cross(q-ro,rd)); col+=uCrest*exp(-dl*dl*4000.)*(1.-x)*sin(ph*3.1416)*1.6*uGlow*uFade+uMid*exp(-dl*dl*300.)*(1.-x)*.15*uFade; } }
        o=vec4(col,1.); }`); },
  build(){},
  update(dt,t,P){ this.tt=(this.tt||0)+Math.max(0,Math.min(dt,.1)); },
  render(out,P,t){ const C=GP.camera(P,t,[0,.95,0],40*Math.PI/180,out.w/out.h,.05,200); let rise=1, fade=1;
    if(P.anim==='Loop'){ const k=((this.tt||0)*P.animSpeed*.12)%1; rise=k<.22?k/.22:1; rise=1-Math.pow(1-rise,3); fade=k<.82?1:Math.max(0,1-(k-.82)/.14); }
    pass(this.p,{uRo:C.eye,uF:C.cam.f,uR:C.cam.r,uU:C.cam.u,uAspect:C.aspect,uZoom:C.zoom,uT:this.tt||0,uDeep:hex2lin(P.deep),uMid:hex2lin(P.mid),uCrest:hex2lin(P.crest),uFloor:hex2lin(P.floorCol),uLine:hex2lin(P.lineCol),
      uRad:P.radius,uFlat:P.flat,uSpin:P.spin,uTwist:P.twist,uBands:P.bands,uWarp:P.warp,uSharp:P.sharp,uGlow:P.glow,uOp:P.opacity,uFres:P.fresnel,uBase:P.baseBoost,uRefr:P.refract,uRing:P.ring,uGrid:P.grid,uPool:P.pool,
      uRise:rise,uFade:fade,uFig:P.figure?1:0,uLayers:{i:P.layers|0},uSparks:{i:P.sparks|0}},out); },
  pointer:GP.orbitPointer,
  hud(){ return 'ribbon shells · refraction · ground swirl'; },
  dispose(){} };

/* =====================================================================
   Fire Orb Shield — study of the user's fire-sphere clip (v25 rework after re-reviewing it frame by frame).
   Cast: a thin red ring opens on the floor, then the orb pops in with an orange flash, a shockwave halo and
   a burst of dark debris and embers. Hold: flame tongues scroll up a shell that hugs the inside wall (3D
   noise on the direction, domain-warped, tongues start low and reach over the top), so the middle stays
   dark; a soot pool fills the lower interior and its top edge reads as a bright arc where the far-wall
   flames meet it. The glass shell has a crisp, flame-jagged rim, a small specular highlight and brief
   electric crackles. Black smoke hugs the floor around the base and drifts outward, lit orange from below.
   Burn-out: the shell breaks into cells from the bottom up, each glowing at its edges before it goes,
   leaving smoke and a fading scorch ring.
   ===================================================================== */
const FireOrbShield={ id:'fire_orb_shield', name:'Fire Orb Shield', tag:'flame-tongue sphere · crisp glass rim · floor smoke · shard burn-out',
  blurb:'A fire mage\'s orb shield, matched to the reference clip. A red ring opens on the floor and the orb flashes into being with a shockwave and a burst of debris. Flame tongues lick up the inside of the glass shell around a dark core, with a soot pool in the bottom half, electric crackles across the surface and black smoke hugging the floor around its base. When it breaks, the shell burns away in shards from the bottom up, each glowing at its edges. Loop plays cast → hold → burn-out; Hold keeps it up. Drag to orbit.',
  schema:{
    Orb:{ anim:{v:'Loop',options:['Loop','Hold'],label:'Animation'}, animSpeed:[1,.1,3,.05,'Loop speed'], radius:[1.1,.5,2.2,.01,'Radius'], flameSpeed:[1.5,0,5,.05,'Flame speed'], flameScale:[2.6,.5,6,.05,'Flame scale'],
      density:[1.3,0,4,.05,'Flame density'], soot:[1,0,2,.01,'Soot pool'], shell:[1,0,3,.05,'Glass rim'], crackle:[1,0,3,.05,'Crackles'], dissolveScale:[3.2,1,8,.05,'Shard size (burn-out)'], steps:{v:16,min:4,max:48,step:1,label:'Soot steps'} },
    Look:{ hot:'#ffe6a0', mid:'#ff5a10', cool:'#7a0a02', rim:'#ff7a30', intensity:[1.45,0,6,.05,'Fire intensity'], halo:[1,0,3,.05,'Halo'], smoke:[1.2,0,3,.05,'Floor smoke'], smokeCol:'#0d0b0a',
      embers:{v:18,min:0,max:30,step:1,label:'Embers'}, debris:{v:12,min:0,max:24,step:1,label:'Cast debris'}, flash:[1,0,3,.05,'Cast flash'] },
    Floor:{ floorCol:'#44474e', lineCol:'#82919b', grid:[.6,.2,2,.05,'Grid size'], pool:[.6,0,3,.05,'Light pool'], scorch:[1,0,2,.05,'Scorch mark'], column:[.7,0,2,.05,'Back light column'] },
    Camera:RZ.look({d:6.8,h:1.9,o:0,a:0,dMin:2.5,dMax:20}) },
  postDefaults:{bloom:.55,bloomThresh:1.05,vignette:.4,grain:.015},
  presets:{ 'Fire orb':{}, 'Hold (no burn-out)':{anim:'Hold'}, 'Blue flame':{hot:'#e8f6ff',mid:'#2f7bff',cool:'#06104a',rim:'#8ac8ff',smokeCol:'#0a0c12'}, 'Hellfire':{mid:'#ff2a08',cool:'#3a0000',soot:1.5,smoke:2},
    'Toxic flame':{hot:'#f0ffd0',mid:'#58ff20',cool:'#0a3a00',rim:'#b0ff70',smokeCol:'#0a1208'}, 'Small & fierce':{radius:.7,flameSpeed:2.6,density:1.8}, 'Gentle glow':{flameSpeed:.8,density:.9,soot:.4,smoke:.5,crackle:0} },
  init(){ this.p=frag(`uniform vec3 uRo,uF,uR,uU,uHot,uMid,uCool,uRim,uSmokeC,uFloor,uLine; uniform float uAspect,uZoom,uT,uRad,uFSpd,uFSc,uDen,uSoot,uShell,uCrack,uDisS,uInt,uHalo,uSmoke,uFlash,uGrid,uPool,uScorch,uCol,uScale,uDis,uAlive,uFlashT,uScorchA,uRingT,uDebT;
      uniform int uSteps,uEmb,uDeb;
      vec3 ramp(float t){ t=clamp(t,0.,1.6); return t<.3?mix(vec3(0.),uCool,t/.3):t<.68?mix(uCool,uMid,(t-.3)/.38):mix(uMid,uHot,min((t-.68)/.6,1.)); }
      float h1(vec3 p){ return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453); }
      /* burn-out shards: Voronoi cells on the shell direction; x = cell's random value, y = distance to the cell border */
      vec2 cells(vec3 p){ vec3 c=floor(p), f=fract(p); float d1=9., d2=9., id=0.; for(int k=0;k<27;k++){ vec3 o=vec3(k%3,(k/3)%3,k/9)-1.; vec3 h=vec3(h1(c+o),h1(c+o+17.3),h1(c+o+41.1)); vec3 d=o+h-f; float l=dot(d,d);
          if(l<d1){ d2=d1; d1=l; id=h.x; } else if(l<d2) d2=l; } return vec2(id,sqrt(d2)-sqrt(d1)); }
      float disVal(vec3 dir,out float edge){ vec2 c=cells(dir*uDisS); edge=c.y; return c.x*.5+(dir.y*.5+.5)*.8; }   /* low cells break first */
      /* flame tongues as an emissive layer on a direction: 3D noise on the direction scrolled up and stretched vertically, domain-warped;
         tongues start low and reach over the top; thin bright filaments trace their edges */
      vec3 flameL(vec3 dir,float seed){ vec3 fq=dir*vec3(uFSc,uFSc*.5,uFSc)+vec3(seed,-uT*uFSpd*.6,seed*.7);
        vec3 w=vec3(noise(fq*.7+vec3(uT*.15,0.,0.)),noise(fq*.7+vec3(5.2,uT*.11,1.3)),noise(fq*.7+vec3(2.,7.,uT*.13)))-.5;
        float n=fbm(fq+w*1.5,4), d=n+.3*(.5-dir.y*.5)-.53, fil=exp(-d*d/.00018); float dens=smoothstep(0.,.05,d)+fil*.35;
        return ramp(clamp(d*3.,0.,1.5)+fil*.8)*dens*uDen; }
      vec3 floorCol(vec3 ro,vec3 rd,out float tH){ vec3 bg=mix(vec3(.035,.038,.044),vec3(.12,.125,.135),smoothstep(-.1,.6,rd.y)); float cx=atan(rd.x,-rd.z)+.18;
        bg+=vec3(.2,.21,.23)*uCol*exp(-cx*cx*60.)*smoothstep(-.05,.45,rd.y); tH=1e4; if(rd.y>=0.) return bg;
        float t=-ro.y/rd.y; tH=t; vec3 p=ro+rd*t; vec2 g=abs(fract(p.xz/uGrid)-.5); float fw=fwidth(p.x/uGrid)+fwidth(p.z/uGrid); float ln=smoothstep(.5-fw*1.2-.006,.5-.002,max(g.x,g.y));
        float r=length(p.xz); vec3 c=mix(uFloor,uLine,ln*.45)*(.85+.15*noise(p*3.))*(1.-.35*smoothstep(3.,14.,r));
        float sc=exp(-r*r/(uRad*uRad*1.8))*uScorch*(uScorchA*.8+uAlive*.4); c*=1.-.7*min(sc,1.)*(.7+.3*noise(p*6.));
        c+=uMid*uPool*uInt*.12*exp(-r*r/(uRad*uRad*1.3))*uAlive*uScale;
        float rr=uRad*mix(.25,1.05,uRingT); c+=vec3(1.,.08,.03)*exp(-pow((r-rr)/(.025*uRad),2.))*(1.-smoothstep(.6,1.,uRingT))*step(.001,uRingT)*2.2;   /* cast ring */
        c+=uHot*uFlash*uFlashT*exp(-pow((r-uRad*(1.+2.2*(1.-uFlashT)))/(.2*uRad),2.))*.6;
        return mix(bg,c,exp(-t*.05)); }
      /* black smoke hugging the floor round the base, drifting outward */
      float smokeD(vec3 p){ float r=length(p.xz)/uRad; if(p.y>.85*uRad||p.y<0.||r>2.2) return 0.; float az=atan(p.z,p.x);
        vec3 sp=vec3(cos(az)*r*2.6,p.y/uRad*3.2-uT*.3,sin(az)*r*2.6)+vec3(0.,0.,0.);                       /* radial coordinates: wisps stream outward */
        vec3 w=vec3(noise(sp*.9+vec3(uT*.11,0.,0.)),noise(sp*.9+vec3(3.1,uT*.09,0.)),noise(sp*.9+vec3(0.,1.7,uT*.1)))-.5;
        float n=fbm(sp*1.4+w*2.2-vec3(0.,0.,0.)+vec3(r*-.9+uT*.25,0.,0.),5);
        float band=smoothstep(.7,.97,r)*(1.-smoothstep(1.05,1.6,r))*(1.-smoothstep(.04*uRad,.7*uRad,p.y))*(.55+.45*smoothstep(-.3,.6,-dot(normalize(p.xz),normalize(uRo.xz))));
        return smoothstep(.46,.64,n)*band*8.*uSmoke*uAlive; }
      void main(){ vec2 qv=(vUv*2.-1.)*vec2(uAspect,1.); vec3 ro=uRo, rd=normalize(uF*uZoom+qv.x*uR+qv.y*uU);
        float tF; vec3 col=floorCol(ro,rd,tF); float R=uRad*uScale; vec3 C=vec3(0.,uRad,0.);
        vec3 oc=ro-C; float b=dot(oc,rd), h=b*b-dot(oc,oc)+R*R; float t0=1e4,t1=1e4; if(h>0.&&uScale>.01){ h=sqrt(h); t0=-b-h; t1=min(-b+h,tF); }
        float dmin=length(oc-rd*b);   /* closest approach of the ray to the centre (halo, shockwave) */
        vec4 smF=vec4(0.), smB=vec4(0.); { float ta=0., tb=tF; if(rd.y<0.){ ta=max((.85*uRad-ro.y)/rd.y,0.); } else tb=0.; float dt=(tb-ta)/24.;
          for(int i=0;i<24;i++){ if(dt<=0.) break; float t=ta+dt*(float(i)+.5); vec3 p=ro+rd*t; float d=smokeD(p); if(d<=0.) continue; float a=1.-exp(-d*dt*2.6); float r=length(p.xz)/uRad;
            vec3 c=uSmokeC*(.55+.45*noise(p*3.))+uMid*uInt*.05*exp(-max(r-.95,0.)*6.)*exp(-p.y*4./uRad)*uScale;
            if(t<t0){ smF.rgb+=(1.-smF.a)*c*a; smF.a+=(1.-smF.a)*a; } else { smB.rgb+=(1.-smB.a)*c*a; smB.a+=(1.-smB.a)*a; } } }
        col=col*(1.-smB.a)+smB.rgb;
        if(t0<1e3&&t0>0.){ vec3 pe=ro+rd*t0, n=normalize(pe-C); float eS=1., dvS=9.; if(uDis>.001) dvS=disVal(n,eS); float aliveS=step(uDis,dvS)*step(.001,uScale);
          /* soot pool in the lower interior: transmittance along the chord; its top surface glows (the bright arc in the clip) */
          float trS=1.; vec3 arc=vec3(0.); float dt=(t1-t0)/float(uSteps);
          for(int i=0;i<64;i++){ if(i>=uSteps) break; vec3 q=ro+rd*(t0+dt*(float(i)+.5))-C; float y=q.y/R, r=length(q)/R;
            float soot=smoothstep(-.02,-.3,y)*(.55+.6*noise(q*2.4/R+vec3(0.,uT*.25,0.)))*uSoot; arc+=trS*mix(uMid,uHot,.25)*exp(-pow((y+.04+.03*noise(q*3./R+uT*.3))/.016,2.))*smoothstep(.84,.95,r)*(1.-smoothstep(.97,1.,r))*smoothstep(.35,-.25,dot(q,-rd)/max(length(q),1e-4))*dt*2.6/R;
            trS*=exp(-soot*5.*dt*7./R); if(trS<.02) break; }
          /* flame layers: far wall, an inner far layer for depth, and the near wall only at grazing angles */
          vec3 acc=arc*uInt*uSoot*(1.-smoothstep(.15,.55,uDis)); float bb=dot(oc,oc);
          for(int L=0;L<3;L++){ float k=L==1?.8:.97, hk=b*b-bb+k*k*R*R; if(hk<=0.) continue; float tk=L==2?-b-sqrt(hk):-b+sqrt(hk); if(tk<=0.||tk>tF) continue;
            vec3 dir=normalize(ro+rd*tk-C); if(uDis>.001){ float ed; if(disVal(dir,ed)<uDis) continue; } vec3 e=flameL(dir,float(L)*3.1)*uInt;
            if(L==0) acc+=e*trS*1.25; else if(L==1) acc+=e*trS*.5; else acc+=e*.8*pow(1.-max(dot(dir,-rd),0.),2.2); }
          float tr=trS;
          /* the glass: crisp flame-jagged rim, small highlight, crackles; burning shard edges in the burn-out */
          float nv=max(dot(n,-rd),0.), fn=fbm(n*uFSc*1.4+vec3(0.,-uT*uFSpd*1.2,0.),3), rim=(pow(1.-nv,9.)*1.4+pow(1.-nv,3.)*.07)*(.45+.9*smoothstep(.42,.7,fn));
          vec3 L=normalize(vec3(-.45,.85,.35)); float sp=pow(max(dot(reflect(rd,n),L),0.),260.)*.32+pow(max(dot(reflect(rd,n),L),0.),14.)*.035;
          float ck=0.; for(int j=0;j<2;j++){ float ph=uT*1.7+float(j)*.5, tw=floor(ph), life=fract(ph); vec3 o=vec3(h1(vec3(tw,j,1.)),h1(vec3(tw,j,2.)),h1(vec3(tw,j,3.)))*20.;
            vec3 cq=n*2.2+o; cq+=.22*(vec3(noise(n*9.+o),noise(n*9.+o+5.1),noise(n*9.+o+9.7))-.5); float l=abs(noise(cq)-.5), lw=fwidth(l)*1.3+1e-4; float on=step(.6,h1(vec3(tw,j,4.)))*smoothstep(0.,.04,life)*(1.-smoothstep(.12,.24,life));
            ck+=on*(1.-smoothstep(lw*.25,lw*.9,l))*smoothstep(.5,.62,noise(n*1.3+o.yzx)); }
          float heat=(1.-smoothstep(0.,.14,dvS-uDis))*step(.001,uDis), edge=(1.-smoothstep(0.,.06,eS))*heat;
          vec3 shell=uRim*rim*uShell*uInt*.85+vec3(1.,.92,.8)*sp*uShell+vec3(1.,.86,.6)*ck*uCrack*uInt*.75+uMid*heat*.25*uInt+mix(uMid,uHot,.6)*edge*uInt*2.2;
          col=col*mix(1.,.15+tr*.25,aliveS)+acc+shell*aliveS+mix(uMid,uHot,.45)*uFlash*uFlashT*.45*aliveS; }
        /* halo and cast shockwave round the silhouette */
        float out_=max(dmin-R,0.); col+=uMid*uHalo*uInt*.06*exp(-out_/(uRad*.07))*step(R,dmin)*uScale*(uDis>.001?max(0.,1.-uDis):1.);
        col+=mix(uMid,uHot,.5)*uFlash*uFlashT*uFlashT*exp(-pow((dmin-uRad*(1.04+.3*(1.-uFlashT)))/(uRad*.03),2.))*1.1+uMid*uFlash*uFlashT*exp(-out_/(uRad*.25))*.35*step(R,dmin);
        col=col*(1.-smF.a)+smF.rgb;
        /* embers spiralling up and out (more of them while the shell is burning away) */
        for(int i=0;i<30;i++){ if(i>=uEmb) break; float fi=float(i), sd=fract(sin(fi*91.17)*43758.5), ph=fract(uT*(.25+.2*sd)+sd);
          float a=sd*6.28+uT*(.6+sd)*(sd>.5?1.:-1.); float rr=uRad*(.85+ph*1.2), hh=uRad*(.08+ph*1.7*sd);
          vec3 sp=vec3(cos(a)*rr,hh,sin(a)*rr), dv=normalize(vec3(cos(a)*.6,.8,sin(a)*.6)), sa=sp-dv*.09; vec3 ba=sa-sp, oa=ro-sp;
          float x=clamp(dot(cross(rd,ba),cross(rd,oa))/max(dot(cross(rd,ba),cross(rd,ba)),1e-6),0.,1.); vec3 q=sp+ba*x; float tq=dot(q-ro,rd);
          if(tq>0.&&tq<tF){ float dl=length(cross(q-ro,rd)); col+=mix(uHot,uMid,ph)*exp(-dl*dl*9000.)*(1.-x)*sin(ph*3.1416)*2.2*max(uAlive,uDis>.001?1.:0.)*(1.+step(.001,uDis)); } }
        for(int i=0;i<16;i++){ if(float(i)>=float(uEmb)*.8) break; float fi=float(i)+40., sd=fract(sin(fi*57.31)*43758.5), ph=fract(uT*(.45+.3*sd)+sd), a=sd*6.28+ph*(sd>.5?1.6:-1.6);
          float rr=uRad*(.95+ph*.7), hh=uRad*(.04+.35*sin(ph*3.1416)*sd); vec3 sp=vec3(cos(a)*rr,hh,sin(a)*rr), op=sp-ro; float tq=dot(op,rd); if(tq<=0.||tq>tF) continue;
          float dl=length(op-rd*tq), fl=step(.3,fract(sd*13.+uT*7.)); col+=mix(uMid,uHot,sd*.6)*exp(-dl*dl*14000./(uRad*uRad))*sin(ph*3.1416)*1.8*fl*uAlive; }
        /* cast debris: dark chunks thrown out and falling */
        if(uDebT>0.&&uDebT<1.) for(int i=0;i<24;i++){ if(i>=uDeb) break; float fi=float(i), s1=h1(vec3(fi,1.,7.)), s2=h1(vec3(fi,2.,7.)), s3=h1(vec3(fi,3.,7.));
          float a=s1*6.283, tt=uDebT*1.3, vh=uRad*(1.2+1.6*s2), vy=uRad*(1.+2.2*s3); vec3 p=vec3(cos(a)*(uRad*.9+vh*tt),max(uRad*.25+vy*tt-4.9*tt*tt*uRad*.55,0.),sin(a)*(uRad*.9+vh*tt));
          vec3 op=p-ro; float tq=dot(op,rd); if(tq<=0.||tq>tF) continue; float dl=length(op-rd*tq), sz=uRad*(.022+.02*s1)*(1.-uDebT*.4);
          float m=1.-smoothstep(sz*.6,sz,dl); col=mix(col,vec3(.03,.025,.02)+uMid*.08*uInt,m*(1.-smoothstep(.7,1.,uDebT))); }
        o=vec4(col,1.); }`); },
  build(){},
  update(dt,t,P){ this.tt=(this.tt||0)+Math.max(0,Math.min(dt,.1)); },
  render(out,P,t){ const C=GP.camera(P,t,[0,P.radius*.8,0],38*Math.PI/180,out.w/out.h,.05,200); let scale=1, dis=0, alive=1, flashT=0, scorchA=0, ringT=0, debT=0;
    if(P.anim==='Loop'){ const k=((this.tt||0)*P.animSpeed*.1)%1, ease=u=>1-Math.pow(1-u,3);
      ringT=Math.min(1,k/.07); debT=k<.025?0:Math.min(1,(k-.025)/.12);
      if(k<.025){ scale=0; alive=0; }
      else if(k<.07){ const u=(k-.025)/.045; scale=.45+.55*ease(u); flashT=1-u; alive=u; }
      else if(k<.8){ scale=1; }
      else if(k<.93){ dis=(k-.8)/.13*1.4; }
      else { scale=0; dis=1.4; alive=Math.max(0,1-(k-.93)/.07); }
      scorchA=k<.93?Math.min(1,k/.15):Math.max(0,1-(k-.93)/.07); }
    pass(this.p,{uRo:C.eye,uF:C.cam.f,uR:C.cam.r,uU:C.cam.u,uAspect:C.aspect,uZoom:C.zoom,uT:this.tt||0,uHot:hex2lin(P.hot),uMid:hex2lin(P.mid),uCool:hex2lin(P.cool),uRim:hex2lin(P.rim),uSmokeC:hex2lin(P.smokeCol),uFloor:hex2lin(P.floorCol),uLine:hex2lin(P.lineCol),
      uRad:P.radius,uFSpd:P.flameSpeed,uFSc:P.flameScale,uDen:P.density,uSoot:P.soot,uShell:P.shell,uCrack:P.crackle,uDisS:P.dissolveScale,uInt:P.intensity,uHalo:P.halo,uSmoke:P.smoke,uFlash:P.flash,uGrid:P.grid,uPool:P.pool,uScorch:P.scorch,uCol:P.column,
      uScale:scale,uDis:dis,uAlive:alive,uFlashT:flashT,uScorchA:scorchA,uRingT:ringT,uDebT:debT,uSteps:{i:P.steps|0},uEmb:{i:P.embers|0},uDeb:{i:P.debris|0}},out); },
  pointer:GP.orbitPointer,
  hud(){ return 'flame-tongue shell · soot pool · crisp rim & crackles · floor smoke · shard burn-out'; },
  dispose(){} };
