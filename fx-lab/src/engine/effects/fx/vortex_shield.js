/* Predator Engine · the effect object · Vortex shield (ribbons) (effects/fx/vortex_shield.js). v188. Ported from the library's Vortex Shield.
   What it shows: up to four nested shells (each 7.5% smaller), each carrying ribbons on helices whose phase is broken up by noise into watery strokes, a bright
   crest on each ribbon, streaks, a Fresnel edge and a denser band at the base; the shells are composited back to front as the example does (each dims what is
   behind it by 40% of its opacity and adds its light); sparks orbit and climb round it. With Animation on Loop the shield rises from the bottom with a bright leading
   edge, holds, then fades, on the example's timeline.
   Engine systems: glow to the emissive layer and through the fog (the object wrapper's geEm / geFog), a light in the ribbons' mid colour through the light manager
   (it takes the place of the example's light pool on the floor and follows the fade).
   Changes from the example: the dome becomes the whole ball (the helices carry on below the equator, the base band is mirrored, the rise runs from the bottom pole to
   the top). Not here, with the reason: Radius and Dome height (the object's own size and model); Refraction (this pass cannot read the scene behind the object);
   Ground swirl, the floor colours, Grid and Light pool (the example's floor; the object floats); Defender (the figure inside); the camera. Animation starts on Hold
   here (the example starts on Loop), so the object does not vanish by default. */
fxaOrbFx({ name:'Vortex shield (ribbons)', from:'Vortex Shield', blend:'premul', pad:1.5, glsl:`
      uniform vec4 uFxA,uFxB,uFxC; uniform vec3 uFxDeep,uFxMid,uFxCrest; uniform int uFxLay,uFxSpk;   /* A: spin, twist, ribbons, turbulence · B: sharpness, intensity, opacity, edge boost · C: base density, rise, fade */
      vec4 vsRibbon(vec3 q,float R,float k,vec3 n,vec3 rd,float T){ float y=q.y, el=asin(clamp(y/R,-1.,1.)), az=atan(q.z,q.x), e2=(el+1.5708)*.5, rise=uFxC.y*1.5708;
        if(e2>rise+.02) return vec4(0.);
        vec3 wq=vec3(cos(az),el*1.6,sin(az))*2.2+vec3(0.,-T*.35,k*3.1); float w=fbm(wq+vec3(T*.15,0.,0.),4)-.5;
        float ph=az*uFxA.z-el*uFxA.y*uFxA.z-T*uFxA.x*(1.+.18*k)+k*1.9+w*uFxA.w*3., s=.5+.5*sin(ph), band=pow(smoothstep(.35,1.,s),uFxB.x*2.2), crest=exp(-pow((s-.95)*12./uFxB.x,2.));
        float streak=.6+.4*noise(vec3(ph*3.,el*24.,k*7.)), fr=pow(1.-abs(dot(n,rd)),2.), base=1.+uFxC.x*exp(-abs(y)*4.5/R), lead=uFxC.y<.999?exp(-pow((e2-rise)*14.,2.))*1.5:0.;
        float a=clamp((band*streak*(.12+uFxB.w*fr*.8)+crest*.35)*base*uFxB.z+lead*.5,0.,1.)*uFxC.z;
        return vec4((mix(uFxDeep,uFxMid,band*.85)*(.6+.6*fr)+uFxCrest*(crest*.45+lead*.7)+uFxMid*w*.1)*uFxB.y*.55,a); }
      vec4 fx(vec3 p,vec3 n,vec3 V,float T){ vec3 ro,rd; gLit=0.; gEm=vec3(0.); if(!orbRay(V,ro,rd)) return vec4(0.);
        float b=dot(ro,rd), bb=dot(ro,ro), T0[4], T1[4], M=1.; vec3 P=vec3(0.);
        for(int k=0;k<4;k++){ float Rk=1.-float(k)*.075, h=b*b-bb+Rk*Rk; T0[k]=-1.; T1[k]=-1.; if(k>=uFxLay||h<0.) continue; h=sqrt(h); T0[k]=-b-h; T1[k]=-b+h; }
        for(int pass=0;pass<2;pass++) for(int j=0;j<4;j++){ int k=pass==0?j:3-j; float t=pass==0?T1[k]:T0[k]; if(t<=0.) continue; float Rk=1.-float(k)*.075; vec3 q=ro+rd*t;
          vec4 r=vsRibbon(q,Rk,float(k),q/Rk,rd,T); if(pass==0) r.a*=.55; float m=1.-r.a*.4; P=P*m+r.rgb*r.a; M*=m; }   /* back walls outer to inner, then front walls inner to outer */
        float sg=uFxA.x<0.?-1.:1.;
        for(int i=0;i<24;i++){ if(i>=uFxSpk) break; float sd=h31(vec3(float(i),12.9,4.)), ph=fract(T*(.18+.15*sd)+sd), a=T*(1.4+sd)*sg+sd*6.28+ph*3., rr=1.02+.35*ph*ph;
          vec3 sp=vec3(cos(a)*rr,-1.+ph*2.3,sin(a)*rr), ba=-normalize(vec3(-sin(a),.35,cos(a))*sg)*.133, oa=ro-sp, cb=cross(rd,ba);
          float x=clamp(dot(cb,cross(rd,oa))/max(dot(cb,cb),1e-6),0.,1.); vec3 q=sp+ba*x; if(dot(q-ro,rd)<=0.) continue; float dl=length(cross(q-ro,rd));
          P+=(uFxCrest*exp(-dl*dl*10890.)*1.6*sin(ph*3.1416)*uFxB.y+uFxMid*exp(-dl*dl*817.)*.15)*(1.-x)*uFxC.z; }   /* sparks: a bright streak with a soft glow, fading in and out as they climb */
        gEm=P; return vec4(0.,0.,0.,1.-M); }`,
    tick(S,dt,P,V,seg){ S.tt=(S.tt||0)+dt; let rise=1, fade=1;
      if(V.vsAnim==='Loop'){ const k=(S.tt*V.vsAnimSpeed*.12)%1; rise=k<.22?k/.22:1; rise=1-Math.pow(1-rise,3); fade=k<.82?1:Math.max(0,1-(k-.82)/.14); }   /* the example's timeline */
      S.rf=[rise,fade]; const m=FXA.lin(V.vsMid), d=FXA.lin(V.vsDeep), k=9*V.vsGlow*fade*rise;
      FXA.light(this,P,k>.01?[{l:[0,0,0],c:[(m[0]+d[0])*.5*k,(m[1]+d[1])*.5*k,(m[2]+d[2])*.5*k],r:7}]:null); },
    u(S,P,V){ const rf=S.rf||[1,1]; return {uFxA:[V.vsSpin,V.vsTwist,V.vsBands,V.vsWarp],uFxB:[V.vsSharp,V.vsGlow,V.vsOpacity,V.vsFresnel],uFxC:[V.vsBase,rf[0],rf[1],0],
      uFxDeep:FXA.lin(V.vsDeep),uFxMid:FXA.lin(V.vsMid),uFxCrest:FXA.lin(V.vsCrest),uFxLay:{i:V.vsLayers|0},uFxSpk:{i:V.vsSparks|0}}; } },
  { vsPreset:{v:'Air vortex',options:['Air vortex','Water dome','Fire whirl','Jade wind','Violet storm','Calm barrier (hold)','Tall cyclone','Loop (rise, hold, fade)'],label:'Vortex: Preset',
      presets:{'Air vortex':{},'Water dome':{vsDeep:'#0838c8',vsMid:'#28a0ff',vsCrest:'#d0f4ff',vsWarp:1.8,vsBands:4,vsOpacity:.95},'Fire whirl':{vsDeep:'#ff3a08',vsMid:'#ffa030',vsCrest:'#fff2c8',vsSpin:1.8,vsTwist:2.8},
        'Jade wind':{vsDeep:'#0a8a4a',vsMid:'#3dffa0',vsCrest:'#eafff2'},'Violet storm':{vsDeep:'#5a18ff',vsMid:'#b070ff',vsCrest:'#f6eaff',vsSpin:2.2,vsSparks:20},'Calm barrier (hold)':{vsAnim:'Hold',vsSpin:.5,vsWarp:.6,vsSharp:.7},
        'Tall cyclone':{vsTwist:4,vsBands:5},'Loop (rise, hold, fade)':{vsAnim:'Loop'}}},
    vsAnim:{v:'Hold',options:['Loop','Hold'],label:'Vortex: Animation'}, vsAnimSpeed:[1,.1,3,.05,'Vortex: Loop speed'], vsLayers:[4,1,4,1,'Vortex: Layers'],
    vsSpin:[1.1,-4,4,.05,'Vortex: Spin'], vsTwist:[2.2,0,6,.05,'Vortex: Twist'], vsBands:[3,1,7,1,'Vortex: Ribbons'], vsWarp:[1.2,0,3,.05,'Vortex: Turbulence'], vsSharp:[1,.3,3,.05,'Vortex: Ribbon sharpness'],
    vsDeep:{v:'#1f4fff',type:'color',label:'Vortex: Deep colour'}, vsMid:{v:'#3fb4ff',type:'color',label:'Vortex: Mid colour'}, vsCrest:{v:'#e8fbff',type:'color',label:'Vortex: Crest colour'},
    vsGlow:[1.2,0,5,.05,'Vortex: Intensity'], vsOpacity:[.7,0,1.5,.01,'Vortex: Opacity'], vsFresnel:[1.2,0,3,.05,'Vortex: Edge boost'], vsBase:[1.4,0,4,.05,'Vortex: Base density'], vsSparks:[10,0,24,1,'Vortex: Sparks'] });
