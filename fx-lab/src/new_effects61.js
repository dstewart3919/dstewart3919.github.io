/* =====================================================================
   v42 — ENERGY BEAM: an anime-style channelled beam (after the user's reference clip: a caster firing a thick
   blue, then gold, beam made of streaming filaments, with sparks, a starburst on release and glowing ground cracks).
   Original FX Lab shader work, one full-screen pass + one instanced spark pass:
   - Beam: a flaring volume around the beam axis, ray-marched inside its bounding cylinder. In beam coordinates
     (distance along the axis, angle round it, radius) the density is a white-hot core plus layers of ridged noise
     stretched along the axis and scrolled outward — the streaming "noodle" filaments — plus loose wisps that peel
     off outside the main body. The head of the beam travels out when it fires.
   - Charge and release: an orb with in-rushing streaks while charging, a screen-space starburst on release.
   - Ground: stone tiles lit by the beam (nearest point on the beam as a line light), glowing cracks and
     flickering arcs that spread from the caster with the beam's power.
   - Caster: a simple robed figure (signed distance field) rim-lit by the beam, with arcs crawling over it.
   - Sparks: streak quads built in the vertex shader from gl_VertexID (ballistic, no CPU simulation).
   ===================================================================== */
const EB_CYCLE=['Loop: charge → fire → fade','Hold (continuous beam)'];
const EnergyBeam={
  id:'energy_beam', name:'Energy Beam', tag:'Channelled beam · streaming filaments · sparks · ground cracks',
  blurb:'A caster charges, then fires a thick beam of streaming energy filaments: white-hot core, ridged strands scrolling along the beam, loose wisps peeling off, a starburst on release, sparks, and glowing cracks and arcs spreading across the stone. Colours, thickness, flare, strand count and sharpness, twist, speed and timing are all controls; "Alternate" swaps between two palettes each shot (blue, then gold). Drag to orbit.',
  schema:{
    Beam:{ radius:[.3,.06,.9,.01,'Thickness'], flare:[.28,0,.8,.01,'Flare along the beam'], length:[14,3,30,.1,'Length'], speed:[9,0,30,.1,'Flow speed'],
      strands:[4.2,1,10,.1,'Strand count'], sharp:[5,1.5,14,.1,'Strand sharpness'], twist:[.12,-1,1,.01,'Twist'], turb:[1.2,0,4,.01,'Turbulence'],
      coreI:[1.6,0,4,.01,'Core brightness'], wisps:[.8,0,3,.01,'Loose wisps'], gain:[1.5,.2,5,.01,'Brightness'] },
    Colour:{ colCore:'#ffffff', colMid:'#3a8cff', colEdge:'#0a2cff', alternate:{v:true,label:'Alternate with a second palette'}, colMid2:'#ffb028', colEdge2:'#ff5a08' },
    Timing:{ cycle:{v:EB_CYCLE[0],options:EB_CYCLE,label:'Cycle'}, chargeT:[1.1,.2,4,.05,'Charge time (s)'], holdT:[3.6,.5,12,.1,'Fire time (s)'], timeScale:[1,.1,2,.01,'Time scale'] },
    Extras:{ sparks:[260,0,600,1,'Sparks'], sparkSpeed:[1,.2,3,.01,'Spark speed'], cracks:[1,0,3,.01,'Ground cracks'], arcs:[1,0,3,.01,'Arcs'], burst:[1,0,3,.01,'Release starburst'], glow:[1,0,3,.01,'Light on the ground'],
      caster:{v:true,label:'Show the caster'}, shake:[.5,0,2,.01,'Camera shake'] },
    Aim:{ aimYaw:[14,-60,60,1,'Aim turn°'], aimPitch:[3,-10,35,1,'Aim lift°'] },
    Camera:{ camDist:[6.4,2.5,16,.05,'Distance'], orbit:[.2,-3.14,3.14,.01,'Orbit'], camHeight:[1.5,.2,6,.01,'Height'], autoOrbit:[0,0,.4,.005,'Auto orbit'],
      steps:{v:30,min:12,max:64,step:1,label:'Beam samples',keep:true} }
  },
  postDefaults:{bloom:1.15,bloomThresh:.9,vignette:.3},
  presets:{
    'Blue, then gold (like the clip)':{},
    'Azure beam (hold)':{cycle:EB_CYCLE[1],alternate:false},
    'Solar beam (hold)':{cycle:EB_CYCLE[1],alternate:false,colMid:'#ffb028',colEdge:'#ff5a08'},
    'Crimson ruin':{alternate:false,colMid:'#ff2a3a',colEdge:'#8a0010',strands:5.5,sharp:7,turb:2},
    'Emerald torrent':{alternate:false,colMid:'#3aff8c',colEdge:'#00a050',wisps:1.6,flare:.4},
    'Violet lance (thin)':{alternate:false,colMid:'#b46aff',colEdge:'#5a10ff',radius:.12,flare:.05,strands:3,coreI:2.6,wisps:.3,speed:16},
    'Wide blast':{radius:.6,flare:.5,strands:6,holdT:2.4,sparks:500,cracks:2,camDist:8},
    'Braided (strong twist)':{alternate:false,twist:.7,strands:3,sharp:8,turb:.5},
    'Down the barrel':{cycle:EB_CYCLE[1],alternate:false,orbit:-1.25,camDist:7,camHeight:1.7,aimYaw:0},
    'Slow motion':{timeScale:.3,chargeT:1.6}
  },
  init(){
    this.p=frag(FXR.glsl.cam+`
      uniform vec3 uO,uD,uB1,uB2,uCMid,uCEdge,uCCore; uniform vec2 uOs;
      uniform float uT,uL,uR0,uFlare,uPow,uCharge,uBurst,uHead,uSpeed,uStrands,uSharp,uTwist,uTurb,uCoreI,uWisp,uCrack,uArcs,uSteps,uGlow,uFrame,uGain,uCaster,uBurstI;
      float ridge(float n,float k){ return pow(max(1.-abs(2.*n-1.),0.),k); }
      float sdCap(vec3 p,vec3 a,vec3 b,float r){ vec3 pa=p-a,ba=b-a; return length(pa-ba*clamp(dot(pa,ba)/dot(ba,ba),0.,1.))-r; }
      float smin(float a,float b,float k){ float h=clamp(.5+.5*(b-a)/k,0.,1.); return mix(b,a,h)-k*h*(1.-h); }
      float fig(vec3 p){ float robe=max(length(p.xz)-mix(.36,.16,clamp(p.y/.98,0.,1.)),max(p.y-1.,-p.y));
        float d=smin(robe,sdCap(p,vec3(0.,.98,0.),vec3(0.,1.36,0.),.17),.12); d=smin(d,length(p-vec3(0.,1.66,0.))-.13,.05);
        vec3 h=uO-uD*.1, sd=uB1*.17; d=smin(d,sdCap(p,vec3(0.,1.36,0.)+sd,h+sd*.3,.055),.06); d=smin(d,sdCap(p,vec3(0.,1.36,0.)-sd,h-sd*.3,.055),.06); return d; }
      /* emission (rgb) of the beam at a point */
      vec3 beamAt(vec3 p){ vec3 v=p-uO; float s=dot(v,uD), sh=uL*uHead; if(s<-.3||s>sh+.6) return vec3(0.);
        vec3 rad=v-uD*s; float rho=length(rad), R=uR0*(1.+uFlare*max(s,0.))*(1.+.07*sin(s*2.6-uT*13.)), x=rho/R; if(x>2.3) return vec3(0.);
        vec2 cs=rho>1e-4?vec2(dot(rad,uB1),dot(rad,uB2))/rho:vec2(1.,0.); float tw=uTwist*s, ct=cos(tw), sn=sin(tw); cs=vec2(ct*cs.x-sn*cs.y,sn*cs.x+ct*cs.y);
        float z=s*.5-uT*uSpeed*.5, wv=noise(vec3(cs*1.7,z*.35))*uTurb;
        float n1=noise(vec3(cs*uStrands+wv,z)), n2=noise(vec3(cs*uStrands*1.9+7.-wv,z*1.7+3.)), n3=noise(vec3(cs*uStrands*.7+3.,z*.55+5.));
        float st=ridge(n1,uSharp)*exp(-pow((x-.55)/.5,2.))+ridge(n2,uSharp*1.4)*exp(-pow((x-.28)/.34,2.))*.8;
        float wisp=ridge(n3,uSharp*1.8)*exp(-pow((x-1.2-.5*(n2-.5))/.42,2.))*uWisp;
        float core=exp(-x*x*15.)*uCoreI, ends=smoothstep(-.3,.3,s)*(1.-smoothstep(sh-.5,sh+.5,s));
        float head=exp(-pow((s-sh)/.55,2.))*exp(-x*x*1.5)*step(uHead,.995)*4.;
        float d=(core*.5+st*.5+wisp*.4)*ends+head;
        return (mix(uCEdge,uCMid,clamp(st*.8+core,0.,1.))*d+uCCore*pow(clamp(core*.75+st*st*.6,0.,3.)*ends+head*.4,1.6))*uPow; }
      /* crisp filaments: ridged noise in (distance along the beam, sideways offset as seen from the camera), evaluated where the view ray passes closest to the axis */
      vec3 streaks(vec3 ro,vec3 rd,float dist){ vec3 w0=ro-uO; float b=dot(rd,uD), d=dot(rd,w0), e=dot(uD,w0), den=1.-b*b; if(den<1e-4) return vec3(0.);
        float tr=(b*e-d)/den, s=(e-b*d)/den, sh=uL*uHead; if(tr<0.||tr>dist||s<-.3||s>sh+.6) return vec3(0.);
        float R=uR0*(1.+uFlare*max(s,0.)), y=dot(ro+rd*tr-(uO+uD*s),normalize(cross(uD,rd)))/R; if(abs(y)>2.6) return vec3(0.);
        float ends=smoothstep(-.3,.4,s)*(1.-smoothstep(sh-.5,sh+.5,s)), u=s*.42-uT*uSpeed*.42, acc=0., hot=0.;
        for(int i=0;i<6;i++){ float fi=float(i), sp=1.+fi*.37;
          float yy=y+(noise(vec3(u*.35*sp,fi*3.1,1.))-.5)*uTurb*.55+uTwist*1.5*sin(s*1.4-uT*5.+fi*1.9);
          float r=ridge(noise(vec3(u*sp*.9+fi*11.,yy*uStrands*(.8+fi*.35),fi*5.)),uSharp*(1.+fi*.3));
          float env=i<4?exp(-yy*yy*(1.3+fi*.8)):exp(-pow((abs(yy)-1.15)/.55,2.))*uWisp*.8; acc+=r*env; hot+=r*r*env*(i<2?1.:.25); }
        float core=exp(-y*y*10.)*uCoreI;
        return (mix(uCEdge,uCMid,clamp(acc*.7,0.,1.))*acc*1.5+uCCore*(hot*1.05+core*.55)+uCMid*core*.9)*ends*uPow; }
      vec3 lineLight(vec3 p,vec3 n){ float s=clamp(dot(p-uO,uD),0.,uL*uHead); vec3 d=uO+uD*s-p; float dd=dot(d,d);
        vec3 c=uCMid*uPow*2.2*max(dot(n,d*inversesqrt(dd)),0.)/(.25+dd); vec3 e=uO-p; float ee=dot(e,e); return (c+uCMid*(uCharge*1.4+uBurst*5.)*max(dot(n,e*inversesqrt(ee)),0.)/(.2+ee))*uGlow; }
      void main(){ vec3 ro=uRo, rd=rayDir(vUv); float dist=1e3; vec3 col=mix(vec3(.012,.014,.022),vec3(.03,.035,.055),smoothstep(-.1,.5,rd.y));
        float pw=uPow+uCharge*.5+uBurst;
        if(rd.y<-1e-4){ float t=-ro.y/rd.y; vec3 p=ro+rd*t; dist=t; vec2 g=p.xz*.8; vec2 gi=floor(g), gf=fract(g); float tile=.7+.3*hash(vec3(gi,3.)), grout=smoothstep(.46,.5,max(abs(gf.x-.5),abs(gf.y-.5)));
          vec3 alb=vec3(.085,.085,.1)*tile*(1.-.6*grout)*(.75+.5*fbm(vec3(p.xz*3.,1.),3));
          float sh=1.; if(uCaster>.5){ vec3 l=normalize(uO-p); float tt=.05; for(int i=0;i<12;i++){ float h=fig(p+vec3(0.,.02,0.)+l*tt); sh=min(sh,6.*h/tt); tt+=clamp(h,.04,.3); if(tt>2.5) break; } sh=clamp(sh,.15,1.); }
          col=alb*(vec3(.06,.07,.1)+lineLight(p,vec3(0.,1.,0.))*sh);
          /* cracks and arcs: spread from the caster, and under the first stretch of the beam */
          float rr=length(p.xz), s=clamp(dot(p-uO,uD),0.,5.), under=length(p.xz-(uO+uD*s).xz);
          float reach=smoothstep(1.,0.,rr/(.5+3.1*pw))+.7*smoothstep(1.,0.,under/(.5+1.2*pw))*step(.01,uPow);
          vec2 w=p.xz+vec2(fbm(vec3(p.xz*1.3,2.),3),fbm(vec3(p.xz*1.3,7.),3))*.9;
          float an=atan(p.z,p.x), wr=fbm(vec3(p.xz*1.1,2.),3)*1.7;
          float cr=ridge(noise(vec3(cos(an)*2.3+wr,sin(an)*2.3-wr,log(rr+.15)*1.2)),24.)+.55*ridge(noise(vec3(w*1.3,1.)),30.)*step(.52,noise(vec3(p.xz*.6,3.)));
          float arc=ridge(noise(vec3(p.xz*2.2+floor(uT*16.)*.61,floor(uT*16.)*.37)),36.)*step(.6,noise(vec3(p.xz*.8,floor(uT*9.))));
          col+=uCMid*(cr*uCrack*(2.2+.8*sin(rr*5.-uT*10.))+arc*uArcs*3.5)*reach*pw+uCCore*cr*cr*uCrack*reach*pw*1.5;
          col=mix(col,vec3(.014,.016,.024),1.-exp(-t*.035)); }
        if(uCaster>.5){ vec3 oc=ro-vec3(0.,.95,0.); float b=dot(oc,rd), h=b*b-dot(oc,oc)+1.3*1.3;
          if(h>0.){ float t=max(-b-sqrt(h),0.), te=min(-b+sqrt(h),dist); bool hit=false;
            for(int i=0;i<56;i++){ if(t>te) break; float d=fig(ro+rd*t); if(d<.0015){ hit=true; break; } t+=d; }
            if(hit){ vec3 p=ro+rd*t; vec2 e=vec2(.002,0.); vec3 n=normalize(vec3(fig(p+e.xyy)-fig(p-e.xyy),fig(p+e.yxy)-fig(p-e.yxy),fig(p+e.yyx)-fig(p-e.yyx)));
              vec3 alb=p.y>1.5?vec3(.2,.13,.1):mix(vec3(.16,.05,.05),vec3(.2,.12,.07),step(.5,fract(p.y*7.))); float rim=pow(1.-max(dot(n,-rd),0.),3.);
              float arc=ridge(noise(vec3(p*5.+floor(uT*18.)*.7)),44.)*step(.62,noise(p*1.6+floor(uT*10.)*.31));
              col=alb*(vec3(.05,.055,.07)+lineLight(p,n)*1.4)+uCMid*rim*(pw*1.6+.05)*uGlow+(uCMid*3.+uCCore)*arc*uArcs*pw*.8; dist=t; } } }
        /* beam: march inside its bounding cylinder */
        if(uPow>.001){ float Rb=uR0*(1.+uFlare*uL)*2.3; vec3 v=ro-uO; float dv=dot(v,uD), dr=dot(rd,uD), a=1.-dr*dr, b=dot(v,rd)-dv*dr, c=dot(v,v)-dv*dv-Rb*Rb, t0=0., t1=dist;
          bool ok=true; if(a>1e-5){ float h=b*b-a*c; if(h<0.) ok=false; else { h=sqrt(h); t0=max((-b-h)/a,0.); t1=min((-b+h)/a,dist); } } else if(c>0.) ok=false;
          if(ok&&t1>t0){ float dt=(t1-t0)/uSteps, t=t0+dt*hash(vec3(gl_FragCoord.xy,uFrame)); vec3 acc=vec3(0.);
            for(int i=0;i<64;i++){ if(float(i)>=uSteps) break; acc+=beamAt(ro+rd*t); t+=dt; }
            col+=acc*dt*uGain*.62; } }
        if(uPow>.001) col+=streaks(ro,rd,dist)*uGain*.8;
        /* charge orb, in-rushing streaks, release starburst (screen space, centred on the hands) */
        vec3 w=uO-ro; float tp=dot(w,rd); if(tp>0.){ float occ=tp<dist?1.:.2; float d2=dot(w-rd*tp,w-rd*tp);
          col+=(uCMid*(exp(-d2/.012)*3.+exp(-d2/.12)*.5)+uCCore*exp(-d2/.004)*4.)*(uCharge*uCharge*1.6+uPow*.7+uBurst*2.)*occ;
          vec2 q=(vUv-uOs)*vec2(uAspect,1.); float rr=length(q), an=atan(q.y,q.x);
          float inr=pow(noise(vec3(an*11.,rr*9.+uT*7.,2.)),5.)*exp(-rr*5.)*smoothstep(.02,.1,rr)*uCharge*(1.-step(.01,uPow))*26.;
          float sb=(pow(noise(vec3(an*7.,uT*2.,5.)),3.)*3.+pow(noise(vec3(an*23.,uT*4.,9.)),6.)*10.)*exp(-rr*(2.2+6.*(1.-uBurst)))+exp(-rr*rr*14.)*2.;
          col+=(uCMid*inr+mix(uCMid,uCCore,.45)*sb*uBurst*uBurstI*2.2)*occ; }
        o=vec4(max(col,0.),1.); }`);
    this.spark=program(`#version 300 es
      precision highp float; in vec2 vQ; in float vA; uniform vec3 uCMid,uCCore; out vec4 o;
      void main(){ float f=exp(-vQ.y*vQ.y*5.)*(1.-vQ.x*.85); o=vec4((uCMid*2.5+uCCore*f)*f*vA,1.); }`,`#version 300 es
      precision highp float; uniform mat4 uVP; uniform vec3 uO,uD,uB1,uB2; uniform float uT,uL,uPow,uCharge,uHead,uR0,uFlare,uAspect,uSS; out vec2 vQ; out float vA;
      float h1(float n){ return fract(sin(n*127.1+3.7)*43758.5453); }
      void main(){ int id=gl_VertexID/6, k=gl_VertexID%6; float f=float(id)+1., cx=(k==1||k==2||k==4)?1.:0., cy=(k==2||k==4||k==5)?1.:0.;
        float life=.45+h1(f)*.9, ph=uT*uSS/life+h1(f*1.7), cyc=floor(ph), fr=fract(ph), age=fr*life/uSS, sd=f+cyc*17.3;
        float a=h1(sd*2.3)*6.2832, h2=h1(sd*3.1), h3=h1(sd*4.7); vec3 p0,v; float amp;
        if(h1(f*5.3)<.72){ float s=h2*h2*uL*uHead*.75, R=uR0*(1.+uFlare*s); vec3 rdl=uB1*cos(a)+uB2*sin(a); p0=uO+uD*s+rdl*R*.8; v=rdl*(1.2+3.5*h3)+uD*(3.+9.*h2)+vec3(0.,1.2,0.); amp=uPow; }
        else { p0=vec3(cos(a)*.45,.04,sin(a)*.45); v=vec3(cos(a)*(1.+2.5*h3),1.6+2.6*h2,sin(a)*(1.+2.5*h3)); amp=max(uPow,uCharge*.8); }
        v*=uSS; vec3 g=vec3(0.,-4.5,0.)*uSS*uSS; float a0=max(age-.045/uSS,0.);
        vec3 pa=p0+v*age+.5*g*age*age, pb=p0+v*a0+.5*g*a0*a0; if(pa.y<.01) amp=0.;
        vec4 ca=uVP*vec4(pa,1.), cb=uVP*vec4(pb,1.); if(ca.w<.05||cb.w<.05||amp<.001){ gl_Position=vec4(2.,2.,2.,1.); vA=0.; vQ=vec2(0.); return; }
        vec2 na=ca.xy/ca.w, nb=cb.xy/cb.w, d=(na-nb)*vec2(uAspect,1.); float l=max(length(d),1e-4); d/=l; vec2 pp=vec2(-d.y,d.x), wdt=vec2(.0035/uAspect,.0035)*(.6+h3);
        vec2 pos=mix(na,nb,cx)+pp*vec2(1./uAspect,1.)*(cy*2.-1.)*wdt.y; vQ=vec2(cx,cy*2.-1.); vA=amp*(1.-fr)*(.5+h2); gl_Position=vec4(pos,0.,1.); }`);
    this.tl=0; this.time=0; this.frame=0; this.ot=0; this.st={pow:0,charge:0,burst:0,head:0,alt:0,name:''};
  },
  build(){}, dispose(){},
  update(dt,t,P){ const h=dt*P.timeScale; this.time+=h; this.tl+=h; this.ot+=dt*P.autoOrbit; const S=this.st, C=P.chargeT, H=P.holdT, F=.7, G=.45, tot=C+H+F+G;
    if(P.cycle===EB_CYCLE[1]){ S.pow=1; S.charge=.25; S.head=Math.min(1,S.head+h*3); S.burst=Math.max(0,S.burst-h*3); S.alt=0; S.name='holding'; return; }
    const tt=this.tl%tot; S.alt=P.alternate?Math.floor(this.tl/tot)%2:0;
    if(tt<C){ const u=tt/C; S.charge=u*u; S.pow=0; S.head=0; S.burst=0; S.name='charging'; }
    else if(tt<C+H){ const u=tt-C; S.charge=Math.max(0,1-u*3); S.pow=Math.min(1,u*7); S.head=Math.min(1,u/.3); S.burst=Math.exp(-u*3.2); S.name='firing'; }
    else if(tt<C+H+F){ const u=(tt-C-H)/F; S.pow=(1-u)*(1-u); S.charge=0; S.burst=0; S.head=1; S.name='fading'; }
    else { S.pow=0; S.charge=0; S.burst=0; S.head=0; S.name=''; } },
  render(out,P,t){ this.frame=(this.frame+1)%1024; const D=Math.PI/180, S=this.st, ay=P.aimYaw*D, ap=P.aimPitch*D;
    const Dv=V3.nrm([-Math.cos(ap)*Math.cos(ay),Math.sin(ap),Math.cos(ap)*Math.sin(ay)]), B1=V3.nrm(V3.crs(Dv,[0,1,0])), B2=V3.crs(B1,Dv), O=[Dv[0]*.5,1.3+Dv[1]*.5,Dv[2]*.5];
    const sk=P.shake*(S.burst*.06+S.pow*.008), jit=k=>(Math.sin(this.time*(61+k*17))+Math.sin(this.time*(97+k*29)))*sk;
    const a=P.orbit+this.ot, ta=[-1.6+jit(1),1.15+jit(2),0], eye=[ta[0]+Math.sin(a)*P.camDist,P.camHeight+jit(3),ta[2]+Math.cos(a)*P.camDist], cam=camBasis(eye,ta), fov=.95, zoom=1/Math.tan(fov/2), aspect=out.w/out.h;
    this.cam=cam; this.zoom=zoom; this.O=O; const os=camProject(cam,O,zoom), mid=hex2lin(S.alt?P.colMid2:P.colMid), edge=hex2lin(S.alt?P.colEdge2:P.colEdge);
    const U={...FXR.camU(eye,cam,zoom,aspect),uO:O,uD:Dv,uB1:B1,uB2:B2,uCMid:mid,uCEdge:edge,uCCore:hex2lin(P.colCore),uOs:[(os[0]-.5)*(rw/rh)/aspect+.5,os[1]],
      uT:this.time,uL:P.length,uR0:P.radius,uFlare:P.flare,uPow:S.pow,uCharge:S.charge,uBurst:S.burst,uHead:S.head,uSpeed:P.speed,uStrands:P.strands,uSharp:P.sharp,uTwist:P.twist,uTurb:P.turb,
      uCoreI:P.coreI,uWisp:P.wisps,uCrack:P.cracks,uArcs:P.arcs,uSteps:P.steps,uGlow:P.glow,uFrame:this.frame,uGain:P.gain,uCaster:P.caster?1:0,uBurstI:P.burst};
    pass(this.p,U,out);
    const n=Math.round(P.sparks); if(n>0&&(S.pow>.001||S.charge>.001)){ const VP=M4.mul(M4.persp(fov,aspect,.05,200),M4.look(eye,ta,[0,1,0]));
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE); use(this.spark,{...U,uVP:VP,uAspect:aspect,uSS:P.sparkSpeed}); target(out); gl.bindVertexArray(emptyVAO); gl.drawArrays(gl.TRIANGLES,0,n*6); gl.bindVertexArray(quadVAO); gl.disable(gl.BLEND); } },
  light(){ return this.cam&&this.O?camProject(this.cam,this.O,this.zoom||1.8):[.6,.5]; },
  pointer(e,P){ P.orbit=clamp(P.orbit-e.dx*3,-3.14,3.14); P.camHeight=clamp(P.camHeight-e.dy*4,.2,6); return ['orbit','camHeight']; },
  hud(){ return this.st.name+(this.st.name&&state[this.id].fx.alternate&&state[this.id].fx.cycle===EB_CYCLE[0]?' · palette '+(this.st.alt?'2':'1'):''); }
};
