/* =====================================================================
   v41 — REFLECTION LAB: every real-time reflection technique on one scene, switchable per surface or all at once.
   Built on FXR.refl (fxr_lib.js) so Render Lab and other examples can use the same pieces.
   Scene: a polished marble court at sunset — a freestanding mirror you can turn and tilt, a chrome sphere,
   a gold ring, a red and a blue glossy object, pillars, neon on the back wall.
   Techniques (each surface can use any of them; "All at once" mixes them the way an engine does):
   1 Planar — the "upside-down double render": the scene is drawn again through a mirror matrix (the camera
     reflected in the surface's plane), clipped at the plane with Lengyel's oblique near plane (or a shader
     discard, or no clip to show why it matters), into a mip-mapped texture sampled in screen space.
     Works for any plane direction (floor, the turnable/tiltable mirror) and any camera direction.
     Roughness = mip level; water/ripples distort the lookup.
   2 SSR — screen-space reflection march (after David Lettier, BSD-3): pixel-stride march of the depth buffer
     with perspective-correct depth, binary refinement, visibility fades, roughness jitter + temporal filter;
     misses fall back to the sky cubemap (or black, to show what SSR cannot see).
   3 Static cubemap — the sky rendered once into a mip-mapped cubemap, sampled with the reflected vector
     (LearnOpenGL's environment mapping); roughness picks the mip.
   4 Live probes — the scene rendered into a cubemap from each object's centre (6 × 90° cameras), optionally
     time-sliced; objects see each other, and reflections of reflections build up over frames.
   5 Box-projected cubemap — one room probe, corrected for parallax against the court's box (Lagarde / Bjorke),
     so flat surfaces reflect the room in the right place.
   6 Ray-traced — reflection rays cast against the analytic scene (spheres, boxes, cylinders, torus) from the
     G-buffer, up to 4 bounces (mirror-in-mirror), shadowed with the sun's shadow map, temporally filtered.
   7 Matcap / sphere map — one 2D image indexed by the view-space normal: the cheapest, and it turns with the camera.
   ===================================================================== */
const RL_TECH=['Off','Planar (mirrored camera)','SSR (screen space)','Cubemap · static sky','Cubemap · live probe','Cubemap · box-projected','Ray-traced','Matcap (sphere map)'];
const RL_MODES=['All at once (per surface)','Planar only','SSR only','Static cubemap only','Live probes only','Box-projected only','Ray-traced only','Matcap only','All off'];
const RL_VIEWS=['Final','Technique map','Split: chosen | ray-traced reference','Reflections only','Planar · floor camera (upside-down view)','Planar · mirror camera','Probe · unfolded cubemap','SSR · hit mask','Normals','Depth'];
const RL_ENVS=['Sunset','Midday','Night neon','Studio softboxes'];
const RL_FLOORS=['Polished marble','Wet tiles (puddles)','Water (ripples)','Black mirror'];
const RL_CLIP=['Oblique near plane (Lengyel)','Discard below the plane','Off (shows why clipping matters)'];
const RL_UPD=['All faces every frame','6 faces / frame','2 faces / frame','Frozen'];
const RL_PROBES=['One per object','One shared (chrome sphere)'];
const RL_COMMON=`
  uniform vec3 uSunL,uSunC,uAmbS,uAmbG; uniform float uTime,uObjRough,uRipple; uniform int uFloorType;
  uniform vec4 uMA[12],uMB[12],uME[12]; uniform vec3 uNeonP[3],uNeonC[3];
  uniform highp sampler2DShadow uShadow; uniform mat4 uSVP;
  struct Mat{ vec3 alb; float rough; vec3 F0; vec3 emis; };
  float shadowAt(vec3 p,vec3 n){ vec4 l=uSVP*vec4(p+n*.03,1.); vec3 q=l.xyz/l.w*.5+.5; if(any(lessThan(q,vec3(0.)))||any(greaterThan(q,vec3(1.)))) return 1.;
    float s=0.; vec2 tx=vec2(1.3/2048.); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++) s+=texture(uShadow,vec3(q.xy+vec2(x,y)*tx,q.z-.0012)); return s/9.; }
  vec3 fresnelR(vec3 F0,float nv,float r){ return F0+(max(vec3(1.-r),F0)-F0)*pow(1.-nv,5.); }
  Mat getMat(int id,vec3 p,inout vec3 n){ Mat m; m.alb=uMA[id].rgb; m.rough=uMA[id].a; m.F0=uMB[id].rgb; m.emis=uME[id].rgb;
    if(id==0){ vec2 g=p.xz/1.25, c=floor(g); float chk=mod(c.x+c.y,2.), vn=fbm(vec3(p.xz*.9+chk*13.,chk),4);
      float vein=smoothstep(.06,0.,abs(sin((p.x+p.z*.6)*2.3+vn*7.)));
      m.alb=mix(vec3(.035,.035,.04)*(1.+vein*2.5),vec3(.62,.58,.52)*(1.-vein*.45),chk)*(.85+.3*vn);
      float gr=smoothstep(.475,.5,max(abs(fract(g.x)-.5),abs(fract(g.y)-.5))); m.alb=mix(m.alb,vec3(.16,.15,.14),gr); m.rough=mix(m.rough,.55,gr);
      if(uFloorType==1){ float pud=smoothstep(.47,.56,fbm(vec3(p.xz*.35,3.),4)); m.rough=mix(min(m.rough+.3,1.),0.,pud); m.alb*=1.-.5*pud;
        if(pud>.05&&uRipple>0.){ vec2 rp=p.xz*2., rc=floor(rp), dn=vec2(0.);
          for(int j=0;j<4;j++){ vec2 cc=rc+vec2(float(j&1),float(j>>1)); float ph=fract(uTime*.7+hash(vec3(cc,9.))); vec2 off=rp-cc-vec2(hash(vec3(cc,1.)),hash(vec3(cc,2.)));
            float r=length(off), w=sin((r-ph*.9)*40.)*exp(-pow((r-ph*.9)*6.,2.))*(1.-ph); dn+=off/max(r,1e-3)*w; }
          n=normalize(n+vec3(dn.x,0.,dn.y)*.6*uRipple*pud); } }
      else if(uFloorType==2){ m.alb=vec3(.006,.018,.024); m.F0=vec3(.02); m.rough*=.25; vec2 q=p.xz, gs=vec2(0.);
        for(int i=0;i<5;i++){ float a=float(i)*2.39, f=1.1+float(i)*.85; vec2 d=vec2(cos(a),sin(a)); gs+=d*cos(dot(d,q)*f+uTime*(1.1+float(i)*.4))*.06; }
        gs+=(vec2(noise(vec3(q*3.,uTime*.6)),noise(vec3(q*3.+7.,uTime*.6)))-.5)*.25; n=normalize(vec3(-gs.x*uRipple,1.,-gs.y*uRipple)); }
      else if(uFloorType==3){ m.alb=vec3(.004); m.F0=vec3(.8); m.rough=min(m.rough,.6); } }
    if(id>=5&&id<=8) m.rough=clamp(m.rough+uObjRough,0.,1.);
    return m; }
  vec3 lightAt(Mat m,vec3 p,vec3 n,float sh){ vec3 L=uSunC*max(dot(n,uSunL),0.)*sh+mix(uAmbG,uAmbS,n.y*.5+.5);
    for(int i=0;i<3;i++){ vec3 d=uNeonP[i]-p; float dd=dot(d,d); L+=uNeonC[i]*max(dot(n,d*inversesqrt(dd)),0.)/(1.+dd*1.2); }
    return m.alb*L+m.emis; }
  vec3 sunSpec(Mat m,vec3 n,vec3 v,float sh){ vec3 h=normalize(uSunL+v); float nh=max(dot(n,h),0.), a=max(m.rough*m.rough,.003), a2=a*a, d=nh*nh*(a2-1.)+1.;
    vec3 F=m.F0+(1.-m.F0)*pow(1.-max(dot(h,v),0.),5.); return uSunC*a2/(3.14159*d*d)*F*.25*max(dot(n,uSunL),0.)*sh; }`;
const RL_SKY=`
  uniform vec3 uSkyT,uSkyH,uGnd,uCloud; uniform int uEnv;
  float softbox(vec3 d,vec3 a,vec2 s){ vec3 t1=normalize(cross(a,abs(a.y)>.9?vec3(1,0,0):vec3(0,1,0))), t2=cross(a,t1); float w=dot(d,a); if(w<=0.) return 0.;
    vec2 q=vec2(dot(d,t1),dot(d,t2))/w; return smoothstep(s.x,s.x*.9,abs(q.x))*smoothstep(s.y,s.y*.9,abs(q.y)); }
  vec3 skyCol(vec3 d){
    if(uEnv==3){ vec3 c=mix(vec3(.008),vec3(.03),clamp(d.y*.5+.5,0.,1.)); c+=softbox(d,uSunL,vec2(.32,.2))*vec3(3.);
      c+=softbox(d,normalize(vec3(-uSunL.x,.25,-uSunL.z)),vec2(.55,.12))*vec3(1.4,1.6,2.); c+=softbox(d,vec3(0.,1.,0.),vec2(.9,.06))*vec3(3.); return c; }
    float h=d.y; vec3 c=h>0.?mix(uSkyH,uSkyT,pow(h,.45)):mix(uSkyH*.8,uGnd,smoothstep(0.,.2,-h));
    if(h>.005){ vec2 cp=d.xz/(h+.12)*1.4; float cl=smoothstep(.5,.85,fbm(vec3(cp,1.7),5)); c=mix(c,uCloud*(.7+.5*fbm(vec3(cp*2.,4.),3)),cl*smoothstep(0.,.18,h)*.85); }
    float sd=max(dot(d,uSunL),0.); if(h>-.03) c+=uSunC*(pow(sd,uEnv==2?3000.:1400.)*(uEnv==2?6.:28.)+pow(sd,24.)*.15+pow(sd,4.)*.05);
    if(uEnv==2){ vec3 q=d*260.; c+=vec3(step(.9975,hash(floor(q))))*1.6*smoothstep(0.,.12,h); }
    return c; }`;
const RL_HEAD=`#version 300 es
  precision highp float; precision highp int; precision highp sampler2D; precision highp samplerCube;
  ${NOISE}`;
const ReflectionLab={
  id:'reflection_lab', name:'Reflection Lab', tag:'Planar · SSR · cubemaps (static, live, box-projected) · ray-traced · matcap',
  blurb:'Every real-time reflection technique on one marble court, per surface or all at once. Planar reflections redraw the scene through a mirrored camera (any plane direction — turn and tilt the mirror), clipped at the plane. Screen-space reflections march the depth buffer. Cubemaps come static (sky), live (a probe per object) or box-projected for flat surfaces. Ray-traced reflections cast rays at the analytic scene with up to 4 bounces, and a matcap shows the cheapest trick. Use View to see the technique map, the mirrored camera’s upside-down view, the unfolded probe, the SSR hit mask, or a split against the ray-traced reference. Drag to orbit.',
  schema:{
    Technique:{ mode:{v:RL_MODES[0],options:RL_MODES,label:'Technique'}, view:{v:RL_VIEWS[0],options:RL_VIEWS,label:'View'},
      fallback:{v:true,label:'Sky fallback on misses'} },
    'Per surface (All at once)':{ tFloor:{v:RL_TECH[1],options:RL_TECH,label:'Floor'}, tMirror:{v:RL_TECH[1],options:RL_TECH,label:'Mirror'},
      tChrome:{v:RL_TECH[4],options:RL_TECH,label:'Chrome sphere'}, tGold:{v:RL_TECH[6],options:RL_TECH,label:'Gold ring'}, tRed:{v:RL_TECH[2],options:RL_TECH,label:'Red sphere'},
      tBlue:{v:RL_TECH[5],options:RL_TECH,label:'Blue cube'}, tWalls:{v:RL_TECH[3],options:RL_TECH,label:'Walls & pillars'} },
    Planar:{ planarRes:{v:'50%',options:['100%','50%','25%'],label:'Mirror-pass resolution',keep:true}, clip:{v:RL_CLIP[0],options:RL_CLIP,label:'Clip at the plane'},
      planarBlur:{v:true,label:'Blur by roughness (mip chain)'}, distort:[.12,0,.5,.01,'Ripple distortion'], mirrorYaw:[32,-80,80,1,'Mirror turn°'], mirrorTilt:[0,-35,35,1,'Mirror tilt°'] },
    SSR:{ ssrDist:[24,1,60,.5,'Max distance (m)'], ssrStride:[.5,.1,1,.05,'Pixel stride (1 = every pixel)'], ssrSteps:[320,16,800,1,'Max steps'], ssrRefine:[6,0,12,1,'Binary refine steps'],
      ssrThick:[.6,.02,2,.01,'Thickness (m)'] },
    Cubemaps:{ probeRes:{v:'128',options:['64','128','256','512'],label:'Probe size',keep:true}, probeUpdate:{v:RL_UPD[0],options:RL_UPD,label:'Probe updates',keep:true},
      probeMode:{v:RL_PROBES[0],options:RL_PROBES,label:'Live probes'} },
    'Ray tracing':{ bounces:[2,1,4,1,'Bounces'] },
    Filter:{ temporal:{v:true,label:'Temporal filter (SSR + ray-traced)'}, tBlend:[.2,.03,1,.01,'History blend'] },
    Materials:{ floorType:{v:RL_FLOORS[0],options:RL_FLOORS,label:'Floor'}, floorRough:[.04,0,.7,.01,'Floor roughness'], floorF0:[.06,.02,1,.01,'Floor reflectivity (F0)'],
      ripple:[.5,0,2,.01,'Ripples'], objRough:[0,0,.6,.01,'Extra roughness (objects)'], animate:{v:true,label:'Animate objects'} },
    Light:{ env:{v:RL_ENVS[0],options:RL_ENVS,label:'Environment'}, sunTurn:[-28,-180,180,1,'Sun direction°'], neonI:[2.5,0,10,.1,'Neon'] },
    Camera:{ aa:{v:true,label:'Anti-aliasing (FXAA)',keep:true}, camDist:[9,3.5,18,.05,'Distance'], orbit:[.35,-3.14,3.14,.01,'Orbit'], camHeight:[2.3,.25,7,.01,'Height'], autoOrbit:[.04,0,.4,.005,'Auto orbit'], fov:[52,25,95,1,'Field of view°'] }
  },
  postDefaults:{bloom:.45,bloomThresh:1.6,vignette:.25},
  presets:{
    'All at once (hybrid, like an engine)':{},
    'Technique map':{view:RL_VIEWS[1]},
    'Compare: SSR | ray-traced':{mode:RL_MODES[2],view:RL_VIEWS[2]},
    'Compare: live probes | ray-traced':{mode:RL_MODES[4],view:RL_VIEWS[2]},
    'Planar · mirrored camera':{mode:RL_MODES[1]},
    'Planar · upside-down camera view':{mode:RL_MODES[1],view:RL_VIEWS[4]},
    'Planar · tilted mirror':{mode:RL_MODES[1],mirrorYaw:-18,mirrorTilt:-22,orbit:-.2},
    'Planar · no clip plane (artifact)':{mode:RL_MODES[1],clip:RL_CLIP[2]},
    'Planar · water ripples':{mode:RL_MODES[1],floorType:RL_FLOORS[2],ripple:1,distort:.25,env:RL_ENVS[0]},
    'SSR · raw (no fallback)':{mode:RL_MODES[2],fallback:false},
    'SSR · hit mask':{mode:RL_MODES[2],view:RL_VIEWS[7]},
    'Cubemap · static sky':{mode:RL_MODES[3]},
    'Cubemap · live probes':{mode:RL_MODES[4]},
    'Cubemap · unfolded probe':{mode:RL_MODES[4],view:RL_VIEWS[6]},
    'Cubemap · box-projected':{mode:RL_MODES[5]},
    'Ray-traced · 4 bounces':{mode:RL_MODES[6],bounces:4},
    'Matcap (cheap, view-locked)':{mode:RL_MODES[7]},
    'Glossy everywhere':{floorRough:.28,objRough:.22},
    'Wet night neon':{env:RL_ENVS[2],floorType:RL_FLOORS[1],neonI:5,ripple:.8,post:{bloom:.8}},
    'Studio chrome':{env:RL_ENVS[3],floorType:RL_FLOORS[3],floorRough:.06,camHeight:1.6,camDist:7.5}
  },
  init(){
    const VS=`#version 300 es
      precision highp float; layout(location=0) in vec3 aP; layout(location=1) in vec3 aN;
      uniform mat4 uVP,uModel,uNrmM; out vec3 vW,vN;
      void main(){ vec4 w=uModel*vec4(aP,1.); vW=w.xyz; vN=mat3(uNrmM)*aN; gl_Position=uVP*w; }`;
    const R=FXR.refl.glsl, FS_HEAD=RL_HEAD+`precision highp sampler2DShadow;`;
    this.p={
      depth:program(`#version 300 es
        precision highp float; in vec3 vW,vN; out vec4 o; void main(){ o=vec4(0.); }`,VS),
      scene:program(FS_HEAD+`
        in vec3 vW,vN; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
        ${RL_COMMON} ${R.boxProject}
        uniform int uMat,uTech,uProbe,uPlanarI,uSub,uSplit,uClipOn,uPlanarBlur,uFallback,uSkipProbe;
        uniform vec3 uEye,uCamR,uCamU,uCamF,uBoxMin,uBoxMax,uRoomP; uniform vec2 uRes; uniform vec4 uClip; uniform float uSkyLod,uProbeLod,uPlanarLod,uDistort;
        uniform sampler2D uPlanar0,uPlanar1,uMatcap; uniform samplerCube uSkyCube,uProbe0,uProbe1,uProbe2,uProbe3,uRoom;
        vec3 probe(int k,vec3 d,float l){ return k==0?textureLod(uProbe0,d,l).rgb:k==1?textureLod(uProbe1,d,l).rgb:k==2?textureLod(uProbe2,d,l).rgb:textureLod(uProbe3,d,l).rgb; }
        void main(){
          if(uClipOn==1&&dot(vec4(vW,1.),uClip)<0.) discard;
          vec3 ng=normalize(vN), n=ng; Mat m=getMat(uMat,vW,n); vec3 v=normalize(uEye-vW); if(dot(n,v)<0.&&uMat!=0) n=-n;
          float nv=max(dot(n,v),1e-3); vec3 Rv=reflect(-v,n); float sh=shadowAt(vW,ng); vec3 F=fresnelR(m.F0,nv,m.rough);
          int tech=uTech; if(uSplit==1&&uSub==0&&gl_FragCoord.x>uRes.x*.5) tech=6;
          bool fb=(uSub>0&&(tech==2||tech==6))||(tech==1&&(uSub>0||uPlanarI<0))||(tech==4&&uProbe==uSkipProbe)||(tech==5&&uSkipProbe==9);
          int shown=tech; vec3 refl=vec3(0.); bool def=false;
          if(fb){ shown=uFallback==1?3:0; if(uFallback==1) refl=textureLod(uSkyCube,Rv,m.rough*uSkyLod).rgb; }
          else if(tech==1){ vec2 uv=gl_FragCoord.xy/uRes; vec3 dn=n-ng; uv+=vec2(dot(dn,uCamR),dot(dn,uCamU))*uDistort; float l=uPlanarBlur==1?m.rough*uPlanarLod:0.;
            refl=uPlanarI==0?textureLod(uPlanar0,uv,l).rgb:textureLod(uPlanar1,uv,l).rgb; }
          else if(tech==2||tech==6) def=true;
          else if(tech==3) refl=textureLod(uSkyCube,Rv,m.rough*uSkyLod).rgb;
          else if(tech==4) refl=probe(uProbe,Rv,m.rough*uProbeLod);
          else if(tech==5) refl=textureLod(uRoom,fxrBoxProject(vW,Rv,uBoxMin,uBoxMax,uRoomP),m.rough*uProbeLod).rgb;
          else if(tech==7){ vec3 vn=vec3(dot(n,uCamR),dot(n,uCamU),dot(n,-uCamF)); refl=textureLod(uMatcap,vn.xy*.48+.5,m.rough*7.).rgb; }
          vec3 col=lightAt(m,vW,n,sh)*(vec3(1.)-F); if(shown==0) col+=sunSpec(m,n,v,sh); if(!def) col+=F*refl;
          o0=vec4(col,length(vW-uEye)); o1=vec4(n,m.rough); o2=def?vec4(F,(float(tech)+.5)/8.):vec4(F*refl,(float(shown)+.5)/8.); }`,VS),
      skyGen:program(RL_HEAD+`in vec2 vUv; out vec4 o; uniform vec3 uSunL,uSunC; ${FXR.glsl.cam} ${RL_SKY}
        void main(){ o=vec4(skyCol(rayDir(vUv)),1.); }`),
      skyBlit:program(RL_HEAD+`in vec2 vUv; out vec4 o; ${FXR.glsl.cam} uniform samplerCube uSkyCube; uniform vec3 uPN; uniform int uRefl;
        void main(){ vec3 d=rayDir(vUv); if(uRefl==1) d=reflect(d,uPN); o=vec4(textureLod(uSkyCube,d,0.).rgb,0.); }`),
      matcap:program(RL_HEAD+`in vec2 vUv; out vec4 o; uniform samplerCube uSkyCube;
        void main(){ vec2 q=(vUv-.5)/.48; float r2=dot(q,q); if(r2>1.) q/=sqrt(r2); vec3 n=vec3(q,sqrt(max(1.-dot(q,q),0.)));
          vec3 R=reflect(vec3(0.,0.,-1.),n); o=vec4(textureLod(uSkyCube,normalize(vec3(R.x,R.y-.12,R.z)),0.).rgb,1.); }`),
      refl:program(FS_HEAD+`in vec2 vUv; out vec4 o; ${FXR.glsl.cam} ${RL_COMMON} ${R.isect} ${R.ssr}
        uniform sampler2D uG0,uG1,uG2; uniform samplerCube uSkyCube; uniform vec4 uPA[32],uPB[32],uPC[32]; uniform int uNP,uBounces,uFallback;
        uniform float uSkyLod,uFrame,uMaxDist,uStride,uMaxSteps,uRefine,uThick;
        bool hitScene(vec3 ro,vec3 rd,out float tH,out vec3 nH,out int mH){ tH=80.; bool any=false;
          for(int i=0;i<32;i++){ if(i>=uNP) break; vec4 A=uPA[i], B=uPB[i], C=uPC[i]; int ty=int(A.w+.5); mat3 Rm=fxrRotYX(C.x,C.y);
            vec3 lo=(ro-A.xyz)*Rm, ld=rd*Rm, ln=vec3(0.,1.,0.); float t=-1.;
            if(ty==0) t=fxrSph(lo,ld,B.x,ln); else if(ty==1) t=fxrBox(lo,ld,B.xyz,ln); else if(ty==2) t=fxrCyl(lo,ld,B.x,B.y,ln); else t=fxrTor(lo,ld,B.x,B.y,ln);
            if(t>0.&&t<tH){ tH=t; nH=Rm*ln; mH=int(B.w+.5); any=true; } }
          return any; }
        vec3 trace(vec3 ro,vec3 rd){ vec3 acc=vec3(0.), w=vec3(1.);
          for(int b=0;b<4;b++){ float t; vec3 nh; int mh;
            if(!hitScene(ro,rd,t,nh,mh)){ acc+=w*textureLod(uSkyCube,rd,0.).rgb; return acc; }
            vec3 p=ro+rd*t; if(dot(nh,nh)<.5) nh=-rd; nh=normalize(nh); if(dot(nh,rd)>0.) nh=-nh; vec3 n=nh; Mat m=getMat(mh,p,n); vec3 v=-rd; if(dot(n,v)<0.) n=nh;
            vec3 F=fresnelR(m.F0,max(dot(n,v),1e-3),m.rough); acc+=w*(vec3(1.)-F)*lightAt(m,p,n,shadowAt(p,nh)); vec3 r=reflect(rd,n);
            if(b+1>=uBounces||max(F.r,max(F.g,F.b))<.02){ acc+=w*F*textureLod(uSkyCube,r,m.rough*uSkyLod).rgb; return acc; }
            w*=F; ro=p+nh*2e-3; rd=r; }
          return acc; }
        void main(){ vec4 g0=texture(uG0,vUv), g1=texture(uG1,vUv), g2=texture(uG2,vUv); int tech=int(g2.a*8.);
          if(g0.a<=0.||(tech!=2&&tech!=6)){ o=vec4(0.); return; }
          vec3 V=rayDir(vUv), P=uRo+V*g0.a, N=g1.xyz; float rough=g1.a;
          vec3 h3=vec3(hash(vec3(gl_FragCoord.xy,uFrame)),hash(vec3(gl_FragCoord.yx,uFrame+3.1)),hash(vec3(gl_FragCoord.xy*.7,uFrame+7.7)))-.5;
          vec3 Rr=normalize(reflect(V,N)+h3*rough*rough*1.5); if(dot(Rr,N)<0.) Rr=reflect(Rr,N);
          if(tech==6){ vec3 c=trace(P+N*3e-3,Rr); o=vec4(any(isnan(c))||any(isinf(c))?vec3(0.):min(c,vec3(200.)),1.); return; }
          vec2 huv; float vis=fxrSSR(uG0,P+N*.02,Rr,uMaxDist,uStride,uMaxSteps,uRefine,uThick,h3.x+.5,huv);
          vec3 fbk=uFallback==1?textureLod(uSkyCube,Rr,rough*uSkyLod).rgb:vec3(0.);
          o=vec4(mix(fbk,texture(uG0,huv).rgb,vis),.002+vis*.998); }`),
      temporal:program(RL_HEAD+`in vec2 vUv; out vec4 o; ${FXR.glsl.cam} uniform sampler2D uCur,uHist,uG0,uG2; uniform vec3 uPRo,uPF,uPR,uPU; uniform float uBlend,uValid;
        void main(){ vec4 c=texture(uCur,vUv); int tech=int(texture(uG2,vUv).a*8.); float t=texture(uG0,vUv).a; if(uValid<.5||t<=0.||(tech!=2&&tech!=6)){ o=c; return; }
          vec3 P=uRo+rayDir(vUv)*t, v=P-uPRo; float z=dot(v,uPF); vec2 pu=vec2(dot(v,uPR)/uAspect,dot(v,uPU))/max(z,1e-4)*uZoom*.5+.5;
          if(z<.05||any(lessThan(pu,vec2(0.)))||any(greaterThan(pu,vec2(1.)))){ o=c; return; }
          vec2 tx=1./vec2(textureSize(uCur,0)); vec4 mn=c, mx=c; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec4 s=texture(uCur,vUv+vec2(x,y)*tx); mn=min(mn,s); mx=max(mx,s); }
          o=mix(clamp(texture(uHist,pu),mn,mx),c,uBlend); }`),
      comp:program(RL_HEAD+`in vec2 vUv; out vec4 o; ${FXR.glsl.cam}
        uniform sampler2D uG0,uG1,uG2,uRef,uRaw,uPl0,uPl1; uniform samplerCube uSkyCube,uPV; uniform int uView; uniform vec2 uRes;
        const vec3 TC[8]=vec3[8](vec3(.3),vec3(0.,.9,1.),vec3(1.,.2,.8),vec3(.25,.45,1.),vec3(1.,.55,.1),vec3(.2,1.,.35),vec3(1.,.92,.15),vec3(.65,.35,1.));
        vec3 cross6(vec2 px,out bool ok){ float s=floor(min(uRes.x/4.,uRes.y/3.)); vec2 o0=(uRes-vec2(4.,3.)*s)*.5, c=(px-o0)/s, cell=floor(c), q=(fract(c)*2.-1.); ok=false;
          vec3 f,u; if(cell.y==1.&&cell.x>=0.&&cell.x<4.){ int k=int(cell.x); f=k==0?vec3(-1,0,0):k==1?vec3(0,0,-1):k==2?vec3(1,0,0):vec3(0,0,1); u=vec3(0,1,0); }
          else if(cell.x==1.&&cell.y==2.){ f=vec3(0,1,0); u=vec3(0,0,1); } else if(cell.x==1.&&cell.y==0.){ f=vec3(0,-1,0); u=vec3(0,0,-1); } else return vec3(0.);
          ok=true; return normalize(f+q.x*normalize(cross(f,u))+q.y*u); }
        void main(){ vec4 g0=texture(uG0,vUv), g1=texture(uG1,vUv), g2=texture(uG2,vUv); int tech=int(g2.a*8.); bool bg=g0.a<=0.;
          vec3 sky=textureLod(uSkyCube,rayDir(vUv),0.).rgb; bool def=!bg&&(tech==2||tech==6);
          vec3 refl=def?g2.rgb*texture(uRef,vUv).rgb:g2.rgb, fin=bg?sky:g0.rgb+(def?refl:vec3(0.)); vec3 c=fin; float lum=dot(fin,vec3(.25,.6,.15));
          if(uView==1) c=bg?sky*.2:mix(vec3(lum)*.6,TC[tech]*(.35+.65*clamp(lum*1.5,0.,1.)),.7);
          else if(uView==2) c=mix(fin,vec3(1.),smoothstep(2.,.5,abs(gl_FragCoord.x-uRes.x*.5))*.85);
          else if(uView==3) c=bg?vec3(0.):refl;
          else if(uView==4) c=texture(uPl0,vec2(vUv.x,1.-vUv.y)).rgb;
          else if(uView==5) c=texture(uPl1,vec2(1.-vUv.x,vUv.y)).rgb;
          else if(uView==6){ bool ok; vec3 d=cross6(gl_FragCoord.xy,ok); c=ok?textureLod(uPV,d,0.).rgb:vec3(.015); }
          else if(uView==7){ if(bg) c=vec3(0.); else if(tech==2){ float vis=texture(uRaw,vUv).a; c=mix(vec3(.9,.08,.06),vec3(.1,.95,.25),vis)*.9; } else c=vec3(lum*.25); }
          else if(uView==8) c=bg?vec3(0.):g1.xyz*.5+.5;
          else if(uView==9) c=bg?vec3(0.):vec3(exp(-g0.a*.1));
          o=vec4(max(c,0.),1.); }`),
      fxaa:frag(`uniform sampler2D uT; uniform vec2 uPx; float L(vec3 c){ return dot(c/(1.+c),vec3(.299,.587,.114)); }
        void main(){ vec3 nw=texture(uT,vUv+vec2(-1.,-1.)*uPx).rgb, ne=texture(uT,vUv+vec2(1.,-1.)*uPx).rgb, sw=texture(uT,vUv+vec2(-1.,1.)*uPx).rgb, se=texture(uT,vUv+vec2(1.,1.)*uPx).rgb, m=texture(uT,vUv).rgb;
          float a=L(nw), b=L(ne), c=L(sw), d=L(se), e=L(m), mn=min(e,min(min(a,b),min(c,d))), mx=max(e,max(max(a,b),max(c,d)));
          vec2 dir=vec2(-((a+b)-(c+d)),(a+c)-(b+d)); float red=max((a+b+c+d)*.03125,1./128.), rc=1./(min(abs(dir.x),abs(dir.y))+red); dir=clamp(dir*rc,vec2(-8.),vec2(8.))*uPx;
          vec3 A=.5*(texture(uT,vUv+dir*(1./3.-.5)).rgb+texture(uT,vUv+dir*(2./3.-.5)).rgb), B=A*.5+.25*(texture(uT,vUv-dir*.5).rgb+texture(uT,vUv+dir*.5).rgb);
          float lb=L(B); o=vec4((lb<mn||lb>mx)?A:B,1.); }`)
    };
    const G=FXR.geo, sh=(g,dy,s)=>({P:g.P.map((v,i)=>(i%3===1?v+dy:v)*s),N:g.N,I:g.I});
    const mk=g=>{ const vao=gl.createVertexArray(); gl.bindVertexArray(vao); const V=new Float32Array(g.P.length*2);
      for(let i=0;i<g.P.length/3;i++){ V.set(g.P.slice(i*3,i*3+3),i*6); V.set(g.N.slice(i*3,i*3+3),i*6+3); }
      const vb=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,vb); gl.bufferData(gl.ARRAY_BUFFER,V,gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,3,gl.FLOAT,false,24,0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1,3,gl.FLOAT,false,24,12);
      const ib=gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(g.I),gl.STATIC_DRAW); gl.bindVertexArray(quadVAO);
      return {vao,n:g.I.length}; };
    this.mesh={box:mk(sh(G.box(),-.5,2)),sph:mk(sh(G.sph(40,28),-.5,2)),cyl:mk(sh(G.cyl(40),-.5,2)),torG:mk(G.torus(1,.22/.62,64,24)),torN:mk(G.torus(1,.05/.95,64,10))};
    this.frame=0; this.at=0; this.ot=0; this.envSig=''; this.faceCursor=0; this.cubes={}; this.valid=false; this.stat='';
  },
  build(){}, dispose(){ ['g','reflF','hist','compF','pl0','pl1','sky','matcapT','atlas'].forEach(k=>{ if(this[k]){ this[k].dispose(); this[k]=null; } });
    Object.values(this.cubes||{}).forEach(c=>c.dispose()); this.cubes={}; this.ow=0; this.envSig=''; },
  update(dt,t,P){ if(P.animate) this.at+=dt; this.ot+=dt*P.autoOrbit; this.time=(this.time||0)+dt; },
  env(P){ const D=Math.PI/180, az=P.sunTurn*D, E={
      'Sunset':{el:7,sunC:[3.4,1.7,.75],skyT:[.1,.16,.36],skyH:[.95,.48,.26],gnd:[.07,.055,.05],cloud:[1,.55,.42],amb:.8},
      'Midday':{el:55,sunC:[3.2,3,2.75],skyT:[.12,.28,.72],skyH:[.6,.72,.9],gnd:[.12,.11,.1],cloud:[1.2,1.2,1.25],amb:1},
      'Night neon':{el:35,sunC:[.1,.12,.2],skyT:[.002,.004,.012],skyH:[.018,.022,.045],gnd:[.01,.01,.012],cloud:[.03,.035,.06],amb:.6},
      'Studio softboxes':{el:38,sunC:[2.6,2.5,2.4],skyT:[.03,.03,.03],skyH:[.02,.02,.02],gnd:[.01,.01,.01],cloud:[0,0,0],amb:.5}}[P.env]||{};
    const el=E.el*D; return {...E,sunL:[Math.cos(el)*Math.sin(az),Math.sin(el),-Math.cos(el)*Math.cos(az)],ambS:E.skyT.map((v,i)=>(v*1.2+E.skyH[i]*.35)*E.amb),ambG:E.gnd.map(v=>v*2*E.amb),idx:RL_ENVS.indexOf(P.env)}; },
  /* the scene: one list drives the raster passes and the ray tracer. type 0 sphere · 1 box · 2 cylinder · 3 torus; s = half sizes (torus: R, r) */
  scene(P){ const D=Math.PI/180, a=this.at, O=[]; const add=(o)=>{ O.push(o); return o; };
    add({mesh:'box',type:1,pos:[0,-.15,0],s:[12,.15,12],mat:0,surf:0});
    add({mesh:'box',type:1,pos:[0,2.5,-7.4],s:[8.4,2.5,.2],mat:1,surf:6});
    for(const x of [-8.2,8.2]) add({mesh:'box',type:1,pos:[x,1.2,-.6],s:[.2,1.2,6.8],mat:1,surf:6});
    for(const x of [-5.8,5.8]) for(const z of [-5,-2,1,4]) add({mesh:'cyl',type:2,pos:[x,2.2,z],s:[.32,2.2,.32],mat:2,surf:6});
    add({mesh:'box',type:1,pos:[3.9,.25,-3.6],s:[1.2,.25,.35],yaw:.35,mat:1,surf:6});
    add({mesh:'cyl',type:2,pos:[-2.7,1.9,-7.14],s:[.05,1.5,.05],mat:9,surf:7}); add({mesh:'cyl',type:2,pos:[2.7,1.9,-7.14],s:[.05,1.5,.05],mat:10,surf:7});
    add({mesh:'torN',type:3,pos:[0,3.75,-7.14],s:[.95,.05,0],pitch:Math.PI/2,mat:11,surf:7});
    const my=P.mirrorYaw*D, mt=P.mirrorTilt*D, mc=[-3.3,1.65,-3.2];
    this.mirrorObj=add({mesh:'box',type:1,pos:mc,s:[1,1.45,.02],yaw:my,pitch:mt,mat:3,surf:1,planar:1});
    const mn=this.rot(my,mt).map(r=>r[2]); add({mesh:'box',type:1,pos:[mc[0]-mn[0]*.045,mc[1]-mn[1]*.045,mc[2]-mn[2]*.045],s:[1.1,1.55,.03],yaw:my,pitch:mt,mat:4,surf:6});
    add({mesh:'sph',type:0,pos:[1.1,.82+.14*Math.sin(a*1.3),-.9],s:[.8,.8,.8],mat:5,surf:2,owner:0});
    add({mesh:'torG',type:3,pos:[-1.3,.86,.5],s:[.62,.22,0],yaw:.4+a*.55,pitch:Math.PI/2,mat:6,surf:3,owner:1});
    add({mesh:'sph',type:0,pos:[2.5,.55,1.5],s:[.55,.55,.55],mat:7,surf:4,owner:2});
    add({mesh:'box',type:1,pos:[-2.7,.5,2.1],s:[.5,.5,.5],yaw:.6+a*.25,mat:8,surf:5,owner:3});
    O[0].planar=0; return O; },
  rot(y,p){ const cy=Math.cos(y),sy=Math.sin(y),cp=Math.cos(p),sp=Math.sin(p); // Ry·Rx, rows
    return [[cy,sy*sp,sy*cp],[0,cp,-sp],[-sy,cy*sp,cy*cp]]; },
  mats(P){ const L=hex2lin, ME=[], MA=[], MB=[], n=P.neonI;
    const m=(alb,rough,F0,emis)=>{ MA.push(...alb,rough); MB.push(...F0,0); ME.push(...(emis||[0,0,0]),0); };
    m([0,0,0],P.floorRough,[P.floorF0,P.floorF0,P.floorF0]); m(L('#c9b9a6'),.34,[.04,.04,.04]); m(L('#d8d2c8'),.26,[.04,.04,.04]);
    m([0,0,0],0,[.95,.95,.95]); m([.02,.02,.02],.35,[.35,.3,.25]); m([0,0,0],.02,[.96,.96,.97]); m([0,0,0],.1,[1,.71,.29]);
    m(L('#a8070c'),.05,[.05,.05,.05]); m(L('#0a2f9c'),.08,[.05,.05,.05]);
    m([0,0,0],1,[0,0,0],[4*n,.5*n,2.2*n]); m([0,0,0],1,[0,0,0],[.4*n,2.6*n,4*n]); m([0,0,0],1,[0,0,0],[4*n,2*n,.5*n]);
    this.neonP=[-2.7,1.9,-6.9, 2.7,1.9,-6.9, 0,3.75,-6.9]; this.neonC=[1,.12,.55, .1,.65,1, 1,.5,.12].map(v=>v*n*.35);
    return {uMA:{v4:MA},uMB:{v4:MB},uME:{v4:ME}}; },
  techOf(P,surf,split){ const mi=RL_MODES.indexOf(P.mode); if(surf===7) return 0;
    if(mi>0) return mi===8?0:mi;
    return RL_TECH.indexOf([P.tFloor,P.tMirror,P.tChrome,P.tGold,P.tRed,P.tBlue,P.tWalls][surf]); },
  sized(out,P){ const w=out.w,h=out.h, sc={'100%':1,'50%':.5,'25%':.25}[P.planarRes]||.5, pw=Math.max(16,Math.round(w*sc)), ph=Math.max(16,Math.round(h*sc));
    if(this.ow!==w||this.oh!==h){ ['g','reflF','hist'].forEach(k=>{ if(this[k]){ this[k].dispose(); this[k]=null; } });
      this.g=FXR.gbuffer(w,h,[{fmt:FULL,filter:gl.NEAREST},{filter:gl.NEAREST},{filter:gl.NEAREST}]); this.reflF=fbo(w,h); if(this.compF) this.compF.dispose(); this.compF=fbo(w,h); this.hist=dfbo(w,h); this.ow=w; this.oh=h; this.valid=false; }
    if(!this.pl0||this.pl0.w!==pw||this.pl0.h!==ph){ ['pl0','pl1'].forEach(k=>{ if(this[k]) this[k].dispose(); }); this.pl0=FXR.refl.planar(pw,ph); this.pl1=FXR.refl.planar(pw,ph); }
    if(!this.atlas) this.atlas=FXR.shadowAtlas(2048); },
  cube(key,size){ let c=this.cubes[key]; if(!c||c.size!==size){ if(c) c.dispose(); c=this.cubes[key]=FXR.refl.cube(size); c.fresh=true; } return c; },
  /* draw the scene list with the uber shader (or the depth shader). o: {VP,eye,camB,res,sub,clip,exclude,skipProbe,cubes,planars} */
  draw(prog,U,O,o,P){ use(prog,U); const u=prog.u, RF=FXR.refl, dc=RF.dummyCube();
    if(o.cubes){ let unit=8; for(const [k,t] of Object.entries(o.cubes)) RF.bindCube(prog,k,t||dc,unit++); }
    let n=0;
    for(let i=0;i<O.length;i++){ const ob=O[i]; if(o.exclude&&o.exclude.has(i)) continue;
      const R=this.rot(ob.yaw||0,ob.pitch||0), s=ob.type===3?[ob.s[0],ob.s[0],ob.s[0]]:ob.s, M=new Float32Array(16), N=new Float32Array(16);
      for(let c=0;c<3;c++) for(let r=0;r<3;r++){ M[c*4+r]=R[r][c]*s[c]; N[c*4+r]=R[r][c]/s[c]; } M[12]=ob.pos[0]; M[13]=ob.pos[1]; M[14]=ob.pos[2]; M[15]=1; N[15]=1;
      gl.uniformMatrix4fv(u.uModel,false,M); if(u.uNrmM) gl.uniformMatrix4fv(u.uNrmM,false,N);
      if(u.uMat){ gl.uniform1i(u.uMat,ob.mat); gl.uniform1i(u.uTech,ob.tech); gl.uniform1i(u.uProbe,ob.probe); gl.uniform1i(u.uPlanarI,ob.planar??-1); }
      const m=this.mesh[ob.mesh]; gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES,m.n,gl.UNSIGNED_SHORT,0); n++; }
    gl.bindVertexArray(quadVAO); this.draws+=n; },
  render(out,P,t){
    this.sized(out,P); this.frame=(this.frame+1)%4096; this.draws=0; let passes=0;
    const D=Math.PI/180, RF=FXR.refl, E=this.env(P), O=this.scene(P), split=P.view===RL_VIEWS[2], dc=RF.dummyCube(), d2=RF.dummy2D();
    const shared=P.probeMode===RL_PROBES[1];
    O.forEach(ob=>{ ob.tech=this.techOf(P,ob.surf); ob.probe=shared?0:(ob.owner??0); });
    // which extra passes are needed
    const used=new Set(O.map(o=>o.tech)), useProbe=new Set(); O.forEach(o=>{ if(o.tech===4) useProbe.add(o.probe); });
    if(P.view===RL_VIEWS[6]&&!useProbe.size&&!used.has(5)) useProbe.add(0);
    const floor=O[0], mirror=this.mirrorObj;
    // camera
    const a=P.orbit+this.ot, ta=[0,1.1,-.6], eye=[ta[0]+Math.sin(a)*P.camDist,P.camHeight,ta[2]+Math.cos(a)*P.camDist], fov=P.fov*D, aspect=out.w/out.h;
    const V=M4.look(eye,ta,[0,1,0]), Pm=M4.persp(fov,aspect,.05,120), VP=M4.mul(Pm,V), cam=camBasis(eye,ta), zoom=1/Math.tan(fov/2); this.cam=cam; this.zoom=zoom; this.sunL=E.sunL;
    // environment: static sky cubemap + matcap, rebuilt when the sky changes
    const envU={uSunL:E.sunL,uSunC:E.sunC,uSkyT:E.skyT,uSkyH:E.skyH,uGnd:E.gnd,uCloud:E.cloud,uEnv:{i:E.idx}};
    const sig=JSON.stringify(envU); if(!this.sky) this.sky=RF.cube(256);
    if(sig!==this.envSig){ this.envSig=sig; gl.disable(gl.DEPTH_TEST);
      for(let i=0;i<6;i++){ const b=RF.faceBasis(i); pass(this.p.skyGen,{...envU,uRo:[0,0,0],uF:b.f,uR:b.r,uU:b.u,uAspect:1,uZoom:1},this.sky.faces[i]); }
      this.sky.mip(); if(!this.matcapT) this.matcapT=RF.planar(256,256);
      use(this.p.matcap,{}); RF.bindCube(this.p.matcap,'uSkyCube',this.sky.tex,8); target(this.matcapT); gl.bindVertexArray(quadVAO); gl.drawArrays(gl.TRIANGLES,0,3); this.matcapT.mip(); }
    // sun shadow map (orthographic, fitted to the court)
    const sc=[0,1,-1], LV=M4.look([sc[0]+E.sunL[0]*30,sc[1]+E.sunL[1]*30,sc[2]+E.sunL[2]*30],sc,Math.abs(E.sunL[1])>.97?[1,0,0]:[0,1,0]), SVP=M4.mul(RF.ortho(-13,13,-13,13,1,70),LV);
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.atlas.fb); gl.viewport(0,0,2048,2048); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST);
    this.draw(this.p.depth,{uVP:SVP},O,{},P); passes++;
    // shared uniforms for the uber shader
    const probeRes=+P.probeRes, roomP=[0,1.7,1.2];
    const base={...this.mats(P),uSunL:E.sunL,uSunC:E.sunC,uAmbS:E.ambS,uAmbG:E.ambG,uTime:this.time||0,uObjRough:P.objRough,uRipple:P.ripple,uFloorType:{i:RL_FLOORS.indexOf(P.floorType)},
      uNeonP:this.neonP,uNeonC:this.neonC,uShadow:{tex:this.atlas.tex},uSVP:SVP,uFallback:{i:P.fallback?1:0},uPlanarBlur:{i:P.planarBlur?1:0},
      uSkyLod:7,uProbeLod:Math.log2(probeRes),uPlanarLod:Math.log2(Math.max(this.pl0.w,this.pl0.h))*.75,uDistort:P.distort,
      uBoxMin:[-8,0,-7.2],uBoxMax:[8,30,9],uRoomP:roomP,uMatcap:{tex:this.matcapT.tex}};
    // gl.uniform3fv for arrays: use() only sets 3-vectors, so neon arrays go in after use() inside draw → set via a hook
    const cubesFor=(skip)=>{ const c={uSkyCube:this.sky.tex}; for(let k=0;k<4;k++) c['uProbe'+k]=(this.cubes['p'+k]&&skip!=='p'+k)?this.cubes['p'+k].tex:dc; c.uRoom=(this.cubes.room&&skip!=='room')?this.cubes.room.tex:dc; return c; };
    const sceneU=(o)=>({...base,uVP:o.VP,uEye:o.eye,uCamR:o.b.r,uCamU:o.b.u,uCamF:o.b.f,uRes:o.res,uSub:{i:o.sub},uSplit:{i:split&&o.sub===0?1:0},
      uClipOn:{i:o.clipOn?1:0},uClip:o.clip||[0,0,0,0],uSkipProbe:{i:o.skipProbe??-1},
      uPlanar0:{tex:(o.sub===0&&this.pl0Ready)?this.pl0.tex:d2.tex},uPlanar1:{tex:(o.sub===0&&this.pl1Ready)?this.pl1.tex:d2.tex}});
    const drawU=(U,O2,o)=>{ this.draw(this.p.scene,U,O2,{...o,cubes:cubesFor(o.skip)},P); };
    const neonHook=()=>{ const u=this.p.scene.u; gl.useProgram(this.p.scene.p); if(u.uNeonP) gl.uniform3fv(u.uNeonP,this.neonP); if(u.uNeonC) gl.uniform3fv(u.uNeonC,this.neonC); };
    // ---- live probes (cube cameras at each object's centre) + the room probe for box projection ----
    const probeJobs=[]; useProbe.forEach(k=>probeJobs.push({key:'p'+k,pos:O.find(o=>o.owner===k).pos,exclude:new Set(O.map((o,i)=>o.owner===k?i:-1).filter(i=>i>=0)),skipProbe:k}));
    if(used.has(5)||(P.view===RL_VIEWS[6]&&!useProbe.size)) probeJobs.push({key:'room',pos:roomP,exclude:new Set(),skipProbe:9});
    const budget={'All faces every frame':1e9,'6 faces / frame':6,'2 faces / frame':2,'Frozen':0}[P.probeUpdate]??1e9; let faces=0;
    const CP=M4.persp(Math.PI/2,1,.04,80);
    const allFaces=[]; probeJobs.forEach(j=>{ const c=this.cube(j.key,probeRes); for(let f=0;f<6;f++) allFaces.push({j,c,f,force:c.fresh}); });
    const todo=allFaces.filter(x=>x.force); const rest=allFaces.filter(x=>!x.force);
    if(budget>=1e9) todo.push(...rest); else if(rest.length){ for(let n=0;n<Math.min(budget,rest.length);n++) todo.push(rest[(this.faceCursor+n)%rest.length]); this.faceCursor=(this.faceCursor+Math.min(budget,rest.length))%rest.length; }
    const touched=new Set();
    for(const x of todo){ const b=RF.faceBasis(x.f), fbo_=x.c.faces[x.f];
      gl.disable(gl.DEPTH_TEST); pass(this.p.skyBlit,{uRo:x.j.pos,uF:b.f,uR:b.r,uU:b.u,uAspect:1,uZoom:1,uRefl:{i:0},uPN:[0,1,0]},fbo_);
      RF.bindCube(this.p.skyBlit,'uSkyCube',this.sky.tex,8); gl.drawArrays(gl.TRIANGLES,0,3);
      target(fbo_); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST);
      neonHook(); drawU(sceneU({VP:M4.mul(CP,RF.faceView(x.j.pos,x.f)),eye:x.j.pos,b,res:[x.c.size,x.c.size],sub:2,skipProbe:x.j.skipProbe}),O,{exclude:x.j.exclude,skip:x.j.key});
      touched.add(x.c); faces++; passes++; }
    touched.forEach(c=>{ c.mip(); c.fresh=false; });
    // ---- planar reflections: the scene through a mirror matrix, clipped at the plane ----
    this.pl0Ready=false; this.pl1Ready=false;
    const planarPass=(plane,tgt,excludeIdx)=>{ const [n,d]=plane; if(V3.dot(n,eye)-d<.01) return false;
      const Rm=RF.mirror(n,d), VR=M4.mul(V,Rm), eyeM=RF.mirrorPoint(eye,n,d), p0=[n[0]*(d-.02),n[1]*(d-.02),n[2]*(d-.02)];
      const clipMode=RL_CLIP.indexOf(P.clip); let PV=Pm, clipOn=false;
      if(clipMode===0) PV=RF.oblique(Pm,RF.planeView(VR,n,p0)); else if(clipMode===1) clipOn=true;
      const refl=v=>{ const s=2*V3.dot(v,n); return [v[0]-s*n[0],v[1]-s*n[1],v[2]-s*n[2]]; }, bM={f:refl(cam.f),r:refl(cam.r),u:refl(cam.u)};
      gl.disable(gl.DEPTH_TEST); use(this.p.skyBlit,{...FXR.camU(eye,cam,zoom,aspect),uRefl:{i:1},uPN:n}); RF.bindCube(this.p.skyBlit,'uSkyCube',this.sky.tex,8); target(tgt); gl.bindVertexArray(quadVAO); gl.drawArrays(gl.TRIANGLES,0,3);
      gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST);
      neonHook(); drawU(sceneU({VP:M4.mul(PV,VR),eye:eyeM,b:bM,res:[tgt.w,tgt.h],sub:1,clipOn,clip:[n[0],n[1],n[2],-(d-.02)]}),O,{exclude:new Set(clipMode===2?[]:[excludeIdx])});
      tgt.mip(); passes++; return true; };
    if(floor.tech===1||P.view===RL_VIEWS[4]) this.pl0Ready=planarPass([[0,1,0],0],this.pl0,0);
    if(mirror.tech===1||P.view===RL_VIEWS[5]){ const R=this.rot(mirror.yaw,mirror.pitch), n=[R[0][2],R[1][2],R[2][2]], c=mirror.pos, f=[c[0]+n[0]*.02,c[1]+n[1]*.02,c[2]+n[2]*.02];
      this.pl1Ready=planarPass([n,V3.dot(n,f)],this.pl1,O.indexOf(mirror)); }
    // ---- main pass → G-buffer (lit colour + distance | normal + roughness | reflectance + technique) ----
    const g=this.g; gl.bindFramebuffer(gl.FRAMEBUFFER,g.fb); gl.viewport(0,0,g.w,g.h); for(let i=0;i<3;i++) gl.clearBufferfv(gl.COLOR,i,[0,0,0,0]); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST);
    neonHook(); drawU(sceneU({VP,eye,b:cam,res:[g.w,g.h],sub:0}),O,{}); passes++;
    gl.disable(gl.DEPTH_TEST);
    // ---- deferred reflections: SSR march / ray tracing, then the temporal filter ----
    const C=FXR.camU(eye,cam,zoom,aspect), needDef=used.has(2)||used.has(6)||split;
    if(needDef){ const PA=[],PB=[],PC=[]; O.forEach(o=>{ PA.push(...o.pos,o.type); PB.push(o.s[0],o.s[1],o.s[2],o.mat); PC.push(o.yaw||0,o.pitch||0,0,0); });
      const U={...base,...C,uG0:g.T[0],uG1:g.T[1],uG2:g.T[2],uPA:{v4:PA},uPB:{v4:PB},uPC:{v4:PC},uNP:{i:O.length},uBounces:{i:P.bounces},uFrame:this.frame,
        uMaxDist:P.ssrDist,uStride:P.ssrStride,uMaxSteps:P.ssrSteps,uRefine:P.ssrRefine,uThick:P.ssrThick};
      use(this.p.refl,U); const u=this.p.refl.u; if(u.uNeonP) gl.uniform3fv(u.uNeonP,this.neonP); if(u.uNeonC) gl.uniform3fv(u.uNeonC,this.neonC);
      RF.bindCube(this.p.refl,'uSkyCube',this.sky.tex,8); target(this.reflF); gl.bindVertexArray(quadVAO); gl.drawArrays(gl.TRIANGLES,0,3); passes++;
      const pc=this.prevCam||cam;
      if(P.temporal){ pass(this.p.temporal,{...C,uCur:this.reflF,uHist:this.hist.read,uG0:g.T[0],uG2:g.T[2],uPRo:pc.ro,uPF:pc.f,uPR:pc.r,uPU:pc.u,uBlend:P.tBlend,uValid:this.valid?1:0},this.hist.write); this.hist.swap(); this.valid=true; }
      else this.valid=false; }
    this.prevCam=cam;
    // ---- composite + views ----
    const pv=this.cubes.p0&&useProbe.has(0)?this.cubes.p0:this.cubes.room||[...useProbe].map(k=>this.cubes['p'+k]).find(Boolean)||this.sky;
    use(this.p.comp,{...C,uG0:g.T[0],uG1:g.T[1],uG2:g.T[2],uRef:(needDef&&P.temporal)?this.hist.read:this.reflF,uRaw:this.reflF,uPl0:this.pl0,uPl1:this.pl1,uView:{i:RL_VIEWS.indexOf(P.view)},uRes:[out.w,out.h]});
    RF.bindCube(this.p.comp,'uSkyCube',this.sky.tex,8); RF.bindCube(this.p.comp,'uPV',pv.tex,9); target(P.aa?this.compF:out); gl.bindVertexArray(quadVAO); gl.drawArrays(gl.TRIANGLES,0,3);
    if(P.aa) pass(this.p.fxaa,{uT:this.compF,uPx:[1/out.w,1/out.h]},out);
    const names=['off','planar','SSR','sky cube','live probe','box-proj','ray-traced','matcap'];
    this.stat=`${passes} scene passes · ${this.draws} draws · probe faces ${faces}/frame`+(this.pl0Ready||this.pl1Ready?` · mirror pass ${this.pl0.w}×${this.pl0.h}`:'')+
      (P.view===RL_VIEWS[1]?' · map: grey off · cyan planar · magenta SSR · blue sky cube · orange live probe · green box-projected · yellow ray-traced · violet matcap':'')+
      (P.view===RL_VIEWS[6]?` · showing ${pv===this.cubes.room?'room probe':pv===this.sky?'sky cubemap':'chrome-sphere probe'}`:'');
  },
  light(){ if(!this.cam||!this.sunL) return [.5,.6]; const r=this.cam.ro; return camProject(this.cam,[r[0]+this.sunL[0]*100,r[1]+this.sunL[1]*100,r[2]+this.sunL[2]*100],this.zoom||1.8); },
  pointer(e,P){ P.orbit=clamp(P.orbit-e.dx*3,-3.14,3.14); P.camHeight=clamp(P.camHeight-e.dy*5,.25,7); return ['orbit','camHeight']; },
  hud(){ return this.stat||''; }
};
CREDITS[0][1].push(['Reflection Lab techniques','Planar reflections with a mirror matrix and clipping (after ThinMatrix’s OpenGL water tutorial; oblique near-plane clipping after Eric Lengyel, 2005). Cubemap environment mapping after LearnOpenGL (Joey de Vries). Screen-space reflection march ported from David Lettier’s 3D Game Shaders For Beginners (BSD-3-Clause © 2019 David Lettier). Box-projected cubemaps after Sébastien Lagarde and Kevin Bjorke. Written for FX Lab’s renderer.','https://github.com/lettier/3d-game-shaders-for-beginners','Reflection Lab']);
