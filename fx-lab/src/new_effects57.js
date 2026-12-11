
/* =====================================================================
   v40 — CLOUD LAB 3D: one volumetric cloud system. Its engine is Cloud Surfing (Aurélien / Lumaris, MIT; new_effects58.js),
   the best-looking and smoothest of everything tried (v36–v39 measured it against FX Lab's own ray-marcher, now removed).
   Every control here drives it:
   - Clouds: coverage, towers, decks, density, erosion, shape and detail scale, edge sharpness (its uK constants), the
     layer's base and top altitude (its BASE/TOP constants made uniforms), the altostratus deck, wind speed and direction,
     how fast the clouds evolve.
   - Colour: sun-light, sky (with the ambient it throws on the clouds), cloud and ground tints, injected into its shaders.
   - Light: time of day (sun and moon from it), letting the day run, exposure, its film grade or FX Lab's post.
   - Storm: lightning that lights the cloud mass from inside.
   - Camera: its fly mode (drag to steer, wheel or W/S speed, arrows or A/D), level glide, or a fixed view.
   - Performance: quality tier (its pixel budget, march length and sun taps), cloud resolution, ray steps, temporal
     blend, procedural or image ground.
   ===================================================================== */
const CL3_CAM=['Fly (steer, climbs with pitch)','Glide (level, drag to steer)','Fixed view (drag to look)'];
const CL3_GRADE=['FX Lab post (HDR)','Original film grade'];
const CL3_RES=['Auto (quality budget)','100%','75%','50%','35%'];
const CloudLab3D={
  id:'clouds_3d', name:'Cloud Lab 3D', tag:'Volumetric clouds · Cloud Surfing engine (Lumaris, MIT)',
  blurb:'Photoreal volumetric clouds you can fly through, with every look and cost exposed: coverage, towers, decks, density, erosion, altitude, wind, colour tints for sun, sky, cloud and ground, time of day, lightning, and the quality settings. Drag to steer, wheel or W/S for speed, arrows or A/D to turn and climb.',
  schema:{
    Clouds:{ coverage:[.32,0,1,.01,'Coverage'], towers:[.9,0,2,.01,'Towers (cumulus)'], decks:[.8,0,2,.01,'Decks (stratocumulus)'], density:[1,.2,3,.01,'Density'],
      erosion:[1,0,2,.01,'Edge erosion'], sharp:[1,.3,2.5,.01,'Edge sharpness'], shapeKm:[6,2,16,.1,'Shape scale (km)'], detailM:[820,250,2500,10,'Detail scale (m)'],
      base:[1400,100,6000,10,'Cloud base (m)'], top:[9400,1500,10000,10,'Cloud tops (m)'], layers:{v:false,label:'Altostratus deck above'},
      wind:[9,0,80,.5,'Wind (m/s)'], windDir:[19,-180,180,1,'Wind direction°'], evolve:[1,0,5,.01,'Evolution speed'] },
    Colour:{ sunTint:'#ffffff', skyTint:'#ffffff', cloudTint:'#ffffff', groundTint:'#ffffff' },
    Light:{ hour:[18.3,0,24,.05,'Time of day (h)'], dayRun:{v:false,label:'Let the day run'}, daySpeed:[.22,.01,3,.01,'Day speed (h/s)'], ev:[0,-3,3,.05,'Exposure (EV)'],
      grade:{v:CL3_GRADE[0],options:CL3_GRADE,label:'Grade'} },
    Storm:{ flashRate:[0,0,3,.05,'Lightning flashes / s'], flashCol:'#b8c8ff', flashI:[1,0,4,.05,'Flash brightness'] },
    Ground:{ ground:{v:CS_GROUND[1],options:CS_GROUND,label:'Ground'} },
    Camera:{ camMode:{v:CL3_CAM[0],options:CL3_CAM,label:'Camera'}, height:[2420,0,26000,10,'Start altitude (m)'], yaw:[-30,-180,180,1,'Heading°'], pitch:[0,-60,70,.5,'Pitch°'],
      fly:[203,0,3000,1,'Speed (m/s) · wheel or W/S'], fov:[62,30,100,1,'Field of view°'], posX:[21000,-200000,200000,100,'Start X (m)'], posZ:[7750,-200000,200000,100,'Start Z (m)'], autopilot:{v:true,label:'Autopilot when idle'} },
    Performance:{ quality:{v:'High',options:['Low','Medium','High','Ultra'],label:'Quality',keep:true}, res:{v:CL3_RES[0],options:CL3_RES,label:'Cloud resolution',keep:true},
      steps:{v:1,min:.5,max:1.5,step:.05,label:'Ray steps (× quality, up to 128)',keep:true}, temporal:{v:.06,min:.02,max:.5,step:.01,label:'Temporal blend (lower = smoother)',keep:true} }
  },
  postDefaults:{bloom:.25,bloomThresh:1.6,rays:0},
  init(){
    this.out=frag(`uniform sampler2D uS,uM; uniform float uMode,uNight,uDeep,uWB,uEV,uTM,uPE;
      vec3 invAces(vec3 y){ y=clamp(y,0.,.985); vec3 a=2.51-2.43*y, b=.03-.59*y, c=-.14*y; return (-b+sqrt(max(b*b-4.*a*c,0.)))/(2.*a); }
      void main(){ if(uMode>.5){ vec3 c=pow(max(texture(uS,vUv).rgb,0.),vec3(2.2)); if(uTM<1.5||uTM>2.5) c=invAces(c); o=vec4(c/max(uPE,1e-3),1.); return; }
        vec3 c=texture(uS,vUv).rgb; float avg=exp(texture(uM,vec2(.5)).r); float ex=.33/pow(max(avg,1e-4),.8);
        ex=clamp(ex,.004,mix(mix(60.,600.,uNight),16.,uDeep))*exp2(uEV); c*=ex*mix(vec3(1.),vec3(.93,1.,1.09),uWB);
        float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(c,vec3(l)*vec3(.66,.84,1.16),uNight*.45);
        o=vec4(max(c*1.35*.6,0.),1.); if(any(isnan(o))) o=vec4(0,0,0,1); }`);   // its exposure + white balance; *.6 maps its fitted ACES onto FX Lab's
    this.flash=0; this.ft=0; this.flashP=[.5,.5]; this.camSig=null; this.keys={}; this.lastInput=-1e9; this.clock=0; this.evo=0; this.wind=0;
    // fly controls (Cloud Surfing's): wheel / W,S = speed, arrows / A,D = turn and climb
    const mine=()=>cur===CloudLab3D, typing=e=>/INPUT|SELECT|TEXTAREA/.test((e.target&&e.target.tagName)||'');
    addEventListener('keydown',e=>{ if(!mine()||typing(e)) return; if(/^(Arrow|Key[WASD]$)/.test(e.code)){ this.keys[e.code]=true; this.lastInput=this.clock; if(e.code.startsWith('Arrow')) e.preventDefault(); } });
    addEventListener('keyup',e=>{ this.keys[e.code]=false; });
    gl.canvas.addEventListener('wheel',e=>{ if(!mine()) return; e.preventDefault(); const P=state[cur.id].fx; P.fly=Math.min(3000,Math.max(0,(P.fly+12)*Math.exp(-e.deltaY*.0012)-12)); this.lastInput=this.clock; },{passive:false}); },
  build(){}, dispose(){},
  update(dt,t,P){ this.clock+=dt; this.evo+=dt*P.evolve; this.wind+=dt*P.wind; this.lastDt=dt; this.flyStep(dt,P);
    if(P.dayRun) P.hour=(P.hour+dt*P.daySpeed)%24;
    if(P.flashRate>0){ this.ft-=dt; if(this.ft<=0){ this.ft=-Math.log(Math.random()+1e-4)/P.flashRate; this.flash=1; this.flashP=[.15+Math.random()*.7,.35+Math.random()*.45]; } }
    this.flash=Math.max(0,this.flash-dt*(this.flash>.5?7:3)); },
  flyStep(dt,P){ const D=Math.PI/180, sig=[P.height,P.yaw,P.pitch,P.posX,P.posZ,P.camMode].join('|');
    if(sig!==this.camSig){ this.camSig=sig; this.F={x:P.posX,z:P.posZ,alt:Math.max(P.height,2),yaw:P.yaw*D,pitch:P.pitch*D,roll:0,yawV:0,pitchV:0}; this.teleport=true; }
    const F=this.F, K=this.keys, fixed=P.camMode===CL3_CAM[2], level=P.camMode===CL3_CAM[1];
    if(fixed){ F.yaw=P.yaw*D; F.pitch=P.pitch*D; F.roll=0; return; }
    const kx=(K.ArrowRight||K.KeyD?1:0)-(K.ArrowLeft||K.KeyA?1:0), ky=(K.ArrowUp?1:0)-(K.ArrowDown?1:0); F.yawV+=kx*dt*2.4; F.pitchV+=ky*dt*1.6;
    if(K.KeyW) P.fly=Math.min(3000,(P.fly+15)*Math.exp(dt*1.2)-15); if(K.KeyS) P.fly=Math.max(0,(P.fly+15)*Math.exp(-dt*1.2)-15);
    // idle: a slow drift, and (flying) a gentle pitch toward a cruising attitude
    if(P.autopilot&&this.clock-this.lastInput>9){ F.yawV+=Math.sin(this.clock*.07)*dt*.05; if(!level){ const tg=F.alt>9000?-.12:F.alt<2500?.06:-.03+.05*Math.sin(this.clock*.045); F.pitchV+=(tg-F.pitch)*dt*.25; } }
    F.yaw+=F.yawV*dt; F.pitch=Math.max(-1.45,Math.min(1.45,F.pitch+F.pitchV*dt)); F.roll+=((-F.yawV*.42)-F.roll)*Math.min(1,dt*2.5);
    const damp=Math.exp(-dt*3.2); F.yawV*=damp; F.pitchV*=damp;
    const v=P.fly, cp=Math.cos(F.pitch), f=level?[Math.sin(F.yaw),0,Math.cos(F.yaw)]:[Math.sin(F.yaw)*cp,Math.sin(F.pitch),Math.cos(F.yaw)*cp];
    F.x+=f[0]*v*dt; F.z+=f[2]*v*dt; F.alt=Math.max(level?2:160,Math.min(26000,F.alt+f[1]*v*dt)); },
  basis(){ const F=this.F, cy=Math.cos(F.yaw), sy=Math.sin(F.yaw), cp=Math.cos(F.pitch), sp=Math.sin(F.pitch), f=[sy*cp,sp,cy*cp], r=[cy,0,-sy];
    const u=[f[1]*r[2]-f[2]*r[1],f[2]*r[0]-f[0]*r[2],f[0]*r[1]-f[1]*r[0]], cr=Math.cos(F.roll), sr=Math.sin(F.roll);
    return {f, r:[r[0]*cr+u[0]*sr,r[1]*cr+u[1]*sr,r[2]*cr+u[2]*sr], u:[u[0]*cr-r[0]*sr,u[1]*cr-r[1]*sr,u[2]*cr-r[2]*sr]}; },
  render(out,P,t){ if(!this.F) this.flyStep(0,P); CloudSurf.init();
    if(!CloudSurf.ok){ target(out); gl.clearColor(.05,0,0,1); gl.clear(gl.COLOR_BUFFER_BIT); gl.clearColor(0,0,0,1); return; }
    const D=Math.PI/180, B=this.basis(), F=this.F, top=Math.max(P.top,P.base+800), fl=this.flash>0?this.flash*(.6+.4*Math.sin(this.clock*90)):0;
    const sc={'100%':1,'75%':.75,'50%':.5,'35%':.35}[P.res]||0;
    const r=CloudSurf.render({x:F.x,z:F.z,alt:F.alt,B,fov:P.fov*D},{cov:P.coverage,hour:P.hour,ev:P.ev,qv:{Low:0,Medium:1,High:2,Ultra:2.5}[P.quality]??2,layers:P.layers,
      ground:Math.max(0,CS_GROUND.indexOf(P.ground)),time:this.evo,wind:this.wind,windDir:P.windDir*D,dt:this.lastDt||.016,grade:P.grade===CL3_GRADE[1],teleport:this.teleport,temporalMin:P.temporal,
      scale:sc,steps:P.steps,base:P.base,top,
      // its shape constants: [0] top variation, [1] tower top profile, [2] decks, [3] towers, [4,5] edge sharpness near/far, [6] extinction, [7] shape mix, [8] erosion, [9] detail mix, [10] shape scale, [11] detail scale
      K:{2:.8*P.decks,3:.9*P.towers,4:2.2*P.sharp,5:4*P.sharp,6:.06*P.density,8:.48*P.erosion,10:P.shapeKm*1000,11:P.detailM},
      tint:{sun:hex2lin(P.sunTint),sky:hex2lin(P.skyTint),cloud:hex2lin(P.cloudTint),ground:hex2lin(P.groundTint)},
      flashC:hex2lin(P.flashCol).map(v=>v*fl*P.flashI*30*(1-.96*(this.night||0))),flashP:this.flashP});
    this.teleport=false; this.night=r.night; const po=state[this.id].post, orig=P.grade===CL3_GRADE[1];
    pass(this.out,{uS:{tex:orig?r.ldr:r.hdr},uM:{tex:r.meter},uMode:orig?1:0,uNight:r.night,uDeep:r.deep,uWB:r.wb,uEV:P.ev,
      uTM:Math.max(0,['ACES','PBR Neutral','None','AgX'].indexOf(po.tonemap||'ACES')),uPE:po.exposure||1},out);
    this.cam={ro:[F.x,F.alt,F.z],f:B.f,r:B.r,u:B.u}; this.zoom=1/Math.tan(P.fov*D/2); this.sun=CloudSurf.L; this.stat={w:CloudSurf.CW,h:CloudSurf.CH,q:P.quality}; },
  light(){ if(!this.cam||!this.sun) return [.5,.5]; const r=this.cam.ro; return camProject(this.cam,[r[0]+this.sun[0]*1e5,r[1]+this.sun[1]*1e5,r[2]+this.sun[2]*1e5],this.zoom||1.6); },
  pointer(e,P){ this.lastInput=this.clock;
    if(P.camMode===CL3_CAM[2]){ P.yaw=clamp(P.yaw-e.dx*140,-180,180); P.pitch=clamp(P.pitch-e.dy*70,-60,70); this.camSig=null; return ['yaw','pitch']; }
    if(this.F){ this.F.yawV+=e.dx*7; this.F.pitchV+=e.dy*7; } return []; },   // drag steers, like Cloud Surfing
  hud(){ const s=this.stat, F=this.F, P=state[this.id]&&state[this.id].fx; if(CloudSurf.err) return 'Cloud engine failed: '+CloudSurf.err.message; if(!s) return '';
    return `clouds ${s.w}×${s.h} · ${s.q}`+(F&&P?` · ${Math.round(F.alt)} m · ${Math.round(P.fly*3.6)} km/h`:''); }
};
{ // presets: Cloud Surfing's places, then looks built from the controls (Performance is kept across presets)
  const P0={hour:18.3,coverage:.32,fly:203,posX:21000,posZ:9000,camMode:CL3_CAM[0]}, put=(o)=>({...P0,...o});
  CloudLab3D.presets={
    'Golden hour':put({height:2420,pitch:0,yaw:-30,coverage:.32,fly:730/3.6,posX:21000,posZ:7750}),
    'Sea of clouds':put({height:4300,pitch:-4,yaw:25,hour:17.6,coverage:.62,fly:260}),
    'Between the towers':put({height:5600,pitch:1,yaw:-33,hour:9.2,coverage:.6,fly:220,posX:98000,posZ:64000}),
    'Between the layers':put({height:3900,pitch:4,yaw:-90,hour:15,coverage:.62,fly:220,posX:17000,posZ:13000,layers:true}),
    'Stratosphere':put({height:12600,pitch:-11,yaw:40,hour:13,coverage:.66,fly:420}),
    'Under the ceiling':put({height:800,pitch:6,yaw:10,hour:16.3,coverage:.7,fly:160}),
    'Fair-weather cumulus':put({height:1750,pitch:3,yaw:-5,hour:13,coverage:.32,fly:120,posX:14700,posZ:68020}),
    'Dawn':put({height:3600,pitch:-1,yaw:118,hour:6.15,coverage:.6,fly:220}),
    'Full moon':put({height:4700,pitch:-2,yaw:-150,hour:.6,coverage:.58,fly:220}),
    'Storm towers':put({height:2400,pitch:6,yaw:-35,hour:18.6,coverage:.52,towers:1.8,decks:.35,density:1.8,fly:110,sunTint:'#ffd8b8',skyTint:'#8c98b0',flashRate:.8,flashI:2,camMode:CL3_CAM[1]}),
    'Night storm':put({height:2600,pitch:4,yaw:-150,hour:.8,coverage:.52,towers:1.8,decks:.4,density:1.6,fly:100,flashRate:1.4,flashI:1.5,camMode:CL3_CAM[1]}),
    'Overcast':put({height:600,pitch:10,yaw:0,hour:12,coverage:.9,towers:.3,decks:1.6,fly:90,camMode:CL3_CAM[1]}),
    'Low deck at sunrise':put({height:1500,pitch:-3,yaw:95,hour:5.5,coverage:.75,base:300,top:2600,towers:.2,decks:1.5,fly:150,camMode:CL3_CAM[1]}),
    'Towering cumulus':put({height:2200,pitch:9,yaw:-35,hour:14,coverage:.45,towers:1.7,decks:.3,fly:150,camMode:CL3_CAM[1]}),
    'Soft wisps':put({height:3000,pitch:2,yaw:10,hour:15.5,coverage:.4,erosion:1.8,sharp:.5,density:.6}),
    'Time-lapse day':put({height:600,pitch:16,yaw:0,hour:6,coverage:.45,dayRun:true,daySpeed:.6,evolve:4,wind:40,fly:0,camMode:CL3_CAM[2]}),
    'Candy sky':put({height:3000,pitch:2,yaw:-40,hour:17,coverage:.55,cloudTint:'#ffc2e0',skyTint:'#ffb3d9',sunTint:'#ffe0f0',groundTint:'#c8a0ff'}),
    'Alien world':put({height:3500,pitch:0,yaw:60,hour:15,coverage:.6,towers:1.3,skyTint:'#9cffb0',sunTint:'#ffb070',cloudTint:'#b0fff0',groundTint:'#6040a0',ground:CS_GROUND[0]}),
    'Mars dust':put({height:2500,pitch:-2,yaw:20,hour:16,coverage:.4,skyTint:'#e8a070',sunTint:'#ffd0a0',cloudTint:'#f0c8a8',groundTint:'#d06030',ground:CS_GROUND[0]}),
    'Toxic haze':put({height:3600,pitch:-3,yaw:0,hour:12.5,coverage:.6,decks:1.4,skyTint:'#c8ff70',cloudTint:'#d8ff90',sunTint:'#e8ffb0',camMode:CL3_CAM[1],fly:80})
  }; }

/* =====================================================================
   CLOUD LAB 2D: every flat cloud technique in one pass, for backdrops, mobile, menus and stylised games.
   Types: parallax layers, domain-warped sky, perspective plane with self-shadow (fake volumetric), cirrus streaks,
   altocumulus cells, toon puffs (2D SDF, cel bands + outline), pixel art (Bayer-dithered palette), painted/anime
   (posterised + rim), top-down with ground shadows. Cost: octaves, light samples, horizon LOD.
   ===================================================================== */
const CL2_TYPES=['Parallax layers','Domain-warped sky','Perspective plane (fake volumetric)','Cirrus streaks','Altocumulus cells','Toon puffs','Pixel art','Painted / anime','Top-down with shadows'];
const CloudLab2D={
  id:'clouds_2d', name:'Cloud Lab 2D', tag:'2D clouds · nine techniques in one cheap pass',
  blurb:'All the flat cloud techniques in one tool: parallax layers for side-scrollers, domain-warped skies, a perspective cloud plane with self-shadowing, cirrus, altocumulus cells, cel-shaded toon puffs, Bayer-dithered pixel art, a painted anime look and top-down clouds with ground shadows. Octaves, light samples and horizon LOD set the cost.',
  schema:{
    Clouds:{ type:{v:CL2_TYPES[1],options:CL2_TYPES,label:'Technique'}, coverage:[.5,0,1,.01,'Coverage'], soft:[.25,.02,.8,.01,'Edge softness'], scale:[1,.2,4,.01,'Scale'],
      speed:[.03,0,.4,.002,'Wind speed'], windDir:[0,-180,180,1,'Wind direction°'], warp:[.6,0,2,.01,'Domain warp'], layers:{v:4,min:1,max:8,step:1,label:'Layers / cloud count'}, seed:[1,0,50,1,'Seed'] },
    Shading:{ light:[1,0,3,.01,'Self-shadow strength'], thick:[.5,0,1,.01,'Thickness darkening'], bands:{v:3,min:2,max:8,step:1,label:'Bands (toon / pixel / painted)'}, outline:[0,0,1,.01,'Outline'],
      rim:[.6,0,2,.01,'Rim / silver lining'], lit:'#ffffff', shade:'#8fa4c8', outlineCol:'#26324a' },
    Sky:{ top:'#2f6fd6', bottom:'#bfe1ff', sunX:[.75,0,1,.01,'Sun x'], sunY:[.78,0,1,.01,'Sun y'], sunGlow:[.8,0,3,.02,'Sun glow'], horizon:[.35,0,.9,.01,'Horizon height (perspective)'],
      groundA:'#5f8a4a', groundB:'#3c5e32', shadowOff:[.06,0,.3,.005,'Shadow offset (top-down)'], shadow:[.45,0,1,.01,'Ground shadow'] },
    Performance:{ octaves:{v:5,min:1,max:8,step:1,label:'Noise octaves',keep:true}, lsamples:{v:4,min:0,max:8,step:1,label:'Light samples (plane)',keep:true},
      lod:{v:true,label:'Fewer octaves toward horizon',keep:true}, pixel:{v:4,min:1,max:16,step:1,label:'Pixel size (pixel art)'} }
  },
  postDefaults:{bloom:.15,vignette:0,tonemap:'None'},
  init(){ this.p=frag(`uniform float uT,uAspect,uType,uCov,uSoft,uScale,uSpeed,uDir,uWarp,uLayers,uSeed,uLight,uThick,uBands,uOutline,uRim,uSunGlow,uHorizon,uShOff,uShadow,uOct,uLS,uLod,uPixel;
      uniform vec2 uSunP,uRes; uniform vec3 uLit,uShade,uOutCol,uTop,uBot,uGA,uGB;
      float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
      float fbm(vec2 p,float oct){ float s=0.,a=.5,n=0.; for(int i=0;i<8;i++){ if(float(i)>=oct) break; s+=a*vn(p); n+=a; p=mat2(1.6,1.2,-1.2,1.6)*p+vec2(1.3,7.1); a*=.5; } return s/max(n,1e-3); }
      float dens(vec2 p,float oct){ vec2 q=p+uSeed*13.1; if(uWarp>0.) q+=uWarp*(vec2(fbm(q+vec2(0,uT*.02),min(oct,4.)),fbm(q+vec2(5.2,1.3),min(oct,4.)))-.5)*1.5; return fbm(q,oct); }
      float cover(float n){ float th=.66-uCov*.42; return smoothstep(th,th+uSoft*.6,n); }
      float worley(vec2 p){ vec2 i=floor(p),f=fract(p); float d=9.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y), o=vec2(h2(i+g+uSeed),h2(i+g+uSeed+7.)); d=min(d,length(g+o-f)); } return d; }
      float bayer(vec2 p){ ivec2 q=ivec2(mod(p,4.)); int M[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5); return float(M[q.y*4+q.x])/16.; }
      vec3 skyCol(vec2 uv){ vec3 c=mix(uBot,uTop,smoothstep(0.,1.,uv.y)); float sd=length((uv-uSunP)*vec2(uAspect,1.)); return c+uLit*uSunGlow*(exp(-sd*6.)*.35+exp(-sd*40.)*.8); }
      vec2 wind(){ float a=uDir*.01745; return vec2(cos(a),sin(a))*uT*uSpeed; }
      // shared shading of a density field n at p: self-shadow from a sample toward the sun, thickness darkening, rim at the edge
      vec3 shadeN(vec2 p,float n,float a,vec2 sd,float oct){ float n2=dens(p+sd*.06,max(oct-2.,1.)); float lit=clamp(.6+(n-n2)*6.*uLight,0.,1.);
        vec3 c=mix(uShade,uLit,lit)*(1.-uThick*.5*smoothstep(.5,1.,n)); c+=uLit*uRim*.35*(1.-a)*a*4.*lit; return c; }
      void main(){ vec2 uv=vUv; vec2 P=uv*vec2(uAspect,1.); vec3 col=skyCol(uv); vec2 W=wind(); float oct=uOct; vec2 sd=normalize((uSunP-uv)*vec2(uAspect,1.)+1e-4);
        int ty=int(uType+.5);
        if(ty==0){ // parallax layers (far → near)
          for(int i=7;i>=0;i--){ float fi=float(i); if(fi>=uLayers) continue; float sc=(1.6+fi*.9)*uScale; vec2 q=P*vec2(sc*.7,sc*1.6)+vec2(W.x*(1.+fi*.8)*20.+fi*17.,fi*3.+W.y*10.);
            float band=smoothstep(.0,.25,uv.y-.08*fi)*smoothstep(1.1,.55,uv.y+fi*.05); float n=fbm(q,oct)*band; float th=.74-uCov*.45;
            float a=smoothstep(th,th+uSoft,n); float sh=smoothstep(th,th+uSoft,fbm(q+sd*.08*uLight,max(oct-1.,1.))*band);
            vec3 c=mix(uLit,uShade,clamp((a-sh)*2.*uLight+.25-fi*.04,0.,1.)); c=mix(c,skyCol(uv),fi*.08); col=mix(col,c,a); } }
        else if(ty==1||ty==7){ // domain-warped sky / painted
          vec2 p=P*2.*uScale+W*20.; float n=dens(p,oct), a=cover(n); vec3 c=shadeN(p,n,a,sd,oct);
          if(ty==7){ float L=dot(c,vec3(.33)); float k=floor(L*uBands)/uBands, fr=fract(L*uBands); k+=smoothstep(.4,.6,fr)/uBands; c=mix(uShade,uLit,clamp(k,0.,1.)); c+=uLit*uRim*.4*smoothstep(.0,.3,a)*smoothstep(.6,.3,a);
            a=smoothstep(.15,.35,a); c*=.97+.06*vn(gl_FragCoord.xy*.5); col=mix(col,c,a); col=mix(col,uOutCol,uOutline*smoothstep(.02,0.,abs(a-.5)-.02)); }
          else col=mix(col,c,a); }
        else if(ty==2||ty==3||ty==4){ // perspective plane
          float y=uv.y-uHorizon;
          if(y>.002){ float inv=1./y; vec2 p=vec2((uv.x-.5)*uAspect*inv,inv)*.6*uScale+W*20.; float fade=smoothstep(0.,.12,y); float o2=uLod>.5?max(1.,oct-floor(clamp(inv*.04,0.,1.)*4.)):oct;
            vec2 sdir=normalize(vec2(uSunP.x-.5,1.)+1e-4)*(uSunP.y<uHorizon?-1.:1.);
            float n,a; if(ty==3){ vec2 q=p*vec2(.25,1.2); q+=uWarp*.5*vec2(fbm(q*.5,3.),0.); n=fbm(q,o2); a=smoothstep(.6-uCov*.4,.8-uCov*.35+uSoft*.3,n)*.9; }
            else if(ty==4){ vec2 q=p*vec2(1.,2.)*3.; float wl=worley(q+vec2(sin(q.y*.7)*.4,0.)); float m=smoothstep(.7-uCov*.6,.95-uCov*.5,fbm(p*.3,3.)); n=smoothstep(.75,.15,wl)*m; a=smoothstep(.05,.05+uSoft,n); }
            else { n=dens(p,o2); a=cover(n); }
            float od=0.; for(int k=1;k<=8;k++){ if(float(k)>uLS) break; od+=ty==4?0.:max(dens(p+sdir*float(k)*.08,max(o2-2.,1.))-.45,0.); }
            float E=exp(-od*uLight*2.5); if(ty==4) E=.4+.6*smoothstep(.0,.7,n);
            vec3 c=mix(uShade,uLit,E)*(1.-uThick*.4*smoothstep(.5,1.,n)); float fw=pow(max(dot(normalize(vec2((uv.x-uSunP.x)*uAspect,uv.y-uSunP.y)),vec2(0,-1)),0.),2.)*0.;
            c+=uLit*uRim*.5*exp(-length((uv-uSunP)*vec2(uAspect,1.))*4.)*(1.-a*.5);
            col=mix(col,c,a*fade); }
          else { vec3 g=mix(uBot,uGB,smoothstep(0.,.4,-y*3.)); col=mix(g,uBot,exp(-abs(y)*30.)); } }
        else if(ty==5){ // toon puffs: 2D SDF clouds, cel bands, outline
          float best=1e3; float bi=0.;
          for(int i=0;i<8;i++){ float fi=float(i); if(fi>=uLayers) break; float s=(.055+.04*h2(vec2(fi,uSeed)))*uScale;
            vec2 c=vec2(mod(h2(vec2(fi,3.+uSeed))*(uAspect+.8)+W.x*(.5+.5*h2(vec2(fi,9.)))*40.,uAspect+.8)-.4, .45+.4*h2(vec2(fi,5.+uSeed)));
            vec2 q=P-c; float d=1e3; for(int k=0;k<5;k++){ float fk=float(k); vec2 o=vec2((fk-2.)*.55*s,(k==0||k==4)?0.:(.25+.35*h2(vec2(fi*7.+fk,1.)))*s); float r=s*(k==0||k==4?.55:.75+.25*h2(vec2(fi,fk)));
              float dk=length(q-o)-r; float h=clamp(.5+.5*(dk-d)/(.3*s),0.,1.); d=mix(dk,d,h)-.3*s*h*(1.-h); }
            d=max(d,-(q.y+.15*s)); if(d<best){ best=d; bi=fi; } }
          if(best<0.){ float hgt=sqrt(clamp(-best*12.,0.,1.)); vec2 g=vec2(dFdx(hgt),dFdy(hgt))/max(fwidth(P.x),1e-5)*.02;
            vec3 n3=normalize(vec3(-g,1.)); float lam=clamp(dot(n3,normalize(vec3(sd,.8)))*.5+.5,0.,1.); lam=floor(lam*uBands+.5)/uBands;
            vec3 c=mix(uShade,uLit,lam); c+=uLit*uRim*.3*pow(1.-hgt,3.); col=c; }
          col=mix(col,uOutCol,uOutline*smoothstep(.006,.0,abs(best))); }
        else if(ty==6){ // pixel art
          vec2 px=floor(gl_FragCoord.xy/uPixel)*uPixel; vec2 puv=px/uRes; vec2 pP=puv*vec2(uAspect,1.);
          vec3 sk=mix(uBot,uTop,floor(puv.y*uBands*1.5+bayer(px/uPixel))/(uBands*1.5));
          vec2 p=pP*2.*uScale+W*20.; float n=dens(p,min(oct,4.)), a=cover(n); float n2=dens(p+sd*.06,2.); float lit=clamp(.6+(n-n2)*6.*uLight,0.,1.);
          float dith=bayer(px/uPixel); float lv=floor(lit*(uBands-1.)+dith)/(uBands-1.); vec3 c=mix(uShade,uLit,lv);
          float on=step(dith*.9+.05,a); col=mix(sk,c,on); float edge=step(dith*.9+.05,cover(dens(p+vec2(0,.02*uPixel),min(oct,4.))));
          col=mix(col,uOutCol,uOutline*on*(1.-edge)); }
        else { // top-down with ground shadows
          vec2 p=P*6.*uScale; float t1=fbm(p*.6+3.,4.), t2=vn(p*14.); vec3 g=mix(uGA,uGB,smoothstep(.35,.65,t1)); g*=.82+.3*h2(floor(p*1.3+vec2(fbm(p*.4,2.)*2.)))*.8+.1*t2;
          g=mix(g,vec3(.85,.78,.6),smoothstep(.015,.0,abs(fbm(p*.25+5.,3.)-.5))*.7); g=mix(g,vec3(.2,.36,.5),smoothstep(.6,.62,fbm(p*.3+9.,4.))*.85);
          vec2 cp=P*2.4*uScale+W*20.; float n=dens(cp,oct), a=cover(n); float ns=dens(cp-sd*uShOff*4.,max(oct-1.,1.)), as=cover(ns);
          g*=1.-uShadow*as; vec3 c=mix(uShade,uLit,clamp(.6+(n-dens(cp+sd*.05,max(oct-2.,1.)))*6.*uLight,0.,1.));
          col=mix(g,c,a*.92); }
        o=vec4(col,1.); }`); },
  build(){}, dispose(){},
  render(out,P,t){ pass(this.p,{uT:t,uAspect:rw/rh,uType:Math.max(0,CL2_TYPES.indexOf(P.type)),uCov:P.coverage,uSoft:P.soft,uScale:P.scale,uSpeed:P.speed,uDir:P.windDir,uWarp:P.warp,uLayers:P.layers,uSeed:P.seed,
      uLight:P.light,uThick:P.thick,uBands:P.bands,uOutline:P.outline,uRim:P.rim,uSunGlow:P.sunGlow,uHorizon:P.horizon,uShOff:P.shadowOff,uShadow:P.shadow,uOct:P.octaves,uLS:P.lsamples,uLod:P.lod?1:0,uPixel:P.pixel,
      uSunP:[P.sunX,P.sunY],uRes:[rw,rh],uLit:hex2lin(P.lit),uShade:hex2lin(P.shade),uOutCol:hex2lin(P.outlineCol),uTop:hex2lin(P.top),uBot:hex2lin(P.bottom),uGA:hex2lin(P.groundA),uGB:hex2lin(P.groundB)},out); },
  pointer(e,P){ P.sunX=clamp(e.x,0,1); P.sunY=clamp(e.y,0,1); return ['sunX','sunY']; },
  presets:{
    'Domain-warped sky':{},
    'Overcast':{coverage:.95,soft:.5,top:'#7d8a99',bottom:'#c3cad2',lit:'#e4e8ec',shade:'#7c8794',sunGlow:0,light:.6},
    'Storm deck':{coverage:.9,warp:1.2,top:'#2b333d',bottom:'#5e6670',lit:'#b4bbc3',shade:'#4a525c',thick:.6,light:.7,sunGlow:0,speed:.08},
    'Parallax layers (mobile)':{type:CL2_TYPES[0],layers:4,coverage:.5,soft:.25},
    'Parallax · stormy':{type:CL2_TYPES[0],top:'#33404f',bottom:'#7d8a96',lit:'#c9cfd6',shade:'#4a5562',coverage:.8,speed:.08,sunGlow:0},
    'Parallax · dusk':{type:CL2_TYPES[0],top:'#2b2d6e',bottom:'#ff9e7a',lit:'#ffd2b0',shade:'#8a5a80',sunY:.3},
    'Perspective plane':{type:CL2_TYPES[2],horizon:.3,sunY:.7},
    'Perspective · sunset':{type:CL2_TYPES[2],horizon:.32,sunX:.5,sunY:.36,top:'#2a2f66',bottom:'#ff9a6a',lit:'#ffd0a0',shade:'#6a4a70',rim:1.4,sunGlow:1.6,groundB:'#2a1f2a'},
    'Cirrus streaks':{type:CL2_TYPES[3],coverage:.45,horizon:.2,warp:1,top:'#1f5fc8',bottom:'#a9d2ff',sunY:.85},
    'Altocumulus / mackerel':{type:CL2_TYPES[4],coverage:.65,horizon:.15,soft:.2,scale:1.3},
    'Toon puffs':{type:CL2_TYPES[5],layers:6,bands:2,shade:'#a9bde0',top:'#4fa3ff',bottom:'#bfe6ff',rim:.6,speed:.02},
    'Toon · sunset':{type:CL2_TYPES[5],layers:6,bands:2,lit:'#ffe2b8',shade:'#c08aa8',top:'#6a5acd',bottom:'#ffb38a'},
    'Toon · inked':{type:CL2_TYPES[5],layers:7,bands:3,outline:.9},
    'Pixel art':{type:CL2_TYPES[6],pixel:5,bands:4,outline:.6,top:'#3a7bd5',bottom:'#9fd3ff',shade:'#9aaed6',coverage:.55},
    'Pixel · dusk':{type:CL2_TYPES[6],pixel:6,bands:3,top:'#2d1b4e',bottom:'#e0735a',lit:'#ffcf9c',shade:'#8a4a72',outlineCol:'#1a0f2a',outline:.5},
    'Painted anime':{type:CL2_TYPES[7],bands:3,rim:1.2,warp:.9,scale:1.6,coverage:.45,top:'#1e63d6',bottom:'#9ed8ff',shade:'#9db4e0',outline:.25},
    'Top-down with shadows':{type:CL2_TYPES[8],coverage:.45,soft:.2,shadow:.5,speed:.02},
    'Moonlit':{coverage:.55,top:'#05081a',bottom:'#1a2448',lit:'#b8c8e8',shade:'#20283e',sunX:.3,sunY:.8,sunGlow:.6,rim:1.2} }
};
CloudLab2D.presets['Domain-warped sky']={};
const CLOUD_LABS=[CloudLab3D,CloudLab2D];
// old cloud tabs → the tool and preset that reproduces them (old links keep working)
const FX_ALIAS={ cl_cumulus:['clouds_3d','Fair-weather cumulus'], cl_sunset:['clouds_3d','Golden hour'], cl_storm:['clouds_3d','Storm towers'], cl_sea:['clouds_3d','Sea of clouds'],
  cl_fly:['clouds_3d','Between the towers'], cl_valley:['clouds_3d','Low deck at sunrise'], cl_cirrus:['clouds_3d','Soft wisps'], cl_timelapse:['clouds_3d','Time-lapse day'], cl_night:['clouds_3d','Full moon'],
  cl_toon:['clouds_2d','Toon puffs'], cl_scroll:['clouds_2d','Parallax layers (mobile)'] };
CREDITS[0][1].push(['Cloud Surfing by Aurélien (Lumaris)','MIT © 2026 Lumaris — its cloud, atmosphere and ground shaders run as written; its frame pipeline and fly controls are ported into Cloud Lab 3D, with FX Lab colour, shape, altitude, wind and lightning controls added to it. Ground: NASA Blue Marble crops (public domain).','https://github.com/Aureliengmz/cloud-surfing','Cloud Lab 3D · Cloud Surfing engine']);
