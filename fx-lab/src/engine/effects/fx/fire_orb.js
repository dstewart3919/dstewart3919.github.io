/* Predator Engine · the effect object · Fire orb (effects/fx/fire_orb.js). v188. Ported from the library's Fire Orb Shield: its flame layers, without the glass.
   What it shows: flame tongues licking up three shells of the ball (far wall, an inner layer, the near wall at grazing angles), the example's three-colour heat ramp,
   a halo just outside, embers spiralling up and out, and, with Animation on Loop, the example's cast (the orb pops in with a flash and a shock ring), hold and
   burn-out (the flames go out cell by cell from the bottom up, each cell's edge glowing before it goes).
   Engine systems: the light is pure glow, handed to the emissive layer and through the fog by the object wrapper (geEm / geFog); the embers lean with the global
   wind (core/pe_wind.js); the fire gives a flickering light in its own mid colour through the light manager, which follows the cast and burn-out.
   Not here, with the reason: Radius (the object's own size); Soot pool, Glass rim, Crackles, Soot steps and the rim colour (they belong to the glass: see the effect
   'Fire orb shield (flames in glass)'); Floor smoke and its colour, Cast debris, the floor colours, Grid, Scorch mark, Back light column (the example's floor and
   backdrop; the object floats in the world); Light pool (the light manager's light takes its place); the camera. Animation starts on Hold here (the example starts on
   Loop): an object in a world should not vanish by default. */
fxaOrbFx({ name:'Fire orb', from:'Fire Orb Shield (its flame layers, without the glass)', blend:'premul', pad:2.1, glsl:`
      uniform vec4 uFxA,uFxB,uFxC; uniform vec3 uFxHot,uFxMid,uFxCool,uFxWind; uniform int uFxEmb;   /* A: flame speed, flame scale, density, intensity · B: halo, cast flash, shard size · C: scale, burn-out, alive, flash time */
      vec3 f2Ramp(float t){ t=clamp(t,0.,1.6); return t<.3?mix(vec3(0.),uFxCool,t/.3):t<.68?mix(uFxCool,uFxMid,(t-.3)/.38):mix(uFxMid,uFxHot,min((t-.68)/.6,1.)); }
      float f2Dis(vec3 dir,out float edge){ vec3 c=vor(dir*uFxB.z); edge=c.y; return c.z*.5+(dir.y*.5+.5)*.8; }   /* burn-out: low cells break first */
      vec3 f2Flame(vec3 dir,float seed,float T){ vec3 fq=dir*vec3(uFxA.y,uFxA.y*.5,uFxA.y)+vec3(seed,-T*uFxA.x*.6,seed*.7);
        vec3 w=vec3(noise(fq*.7+vec3(T*.15,0.,0.)),noise(fq*.7+vec3(5.2,T*.11,1.3)),noise(fq*.7+vec3(2.,7.,T*.13)))-.5;
        float n=fbm(fq+w*1.5,4), d=n+.3*(.5-dir.y*.5)-.53, fil=exp(-d*d/.00018), dens=smoothstep(0.,.05,d)+fil*.35; return f2Ramp(clamp(d*3.,0.,1.5)+fil*.8)*dens*uFxA.z; }
      vec4 fx(vec3 p,vec3 n,vec3 V,float T){ vec3 ro,rd; gLit=0.; gEm=vec3(0.); if(!orbRay(V,ro,rd)) return vec4(0.);
        float R=uFxC.x, dis=uFxC.y, Int=uFxA.w, b=dot(ro,rd), bb=dot(ro,ro), dmin=sqrt(max(bb-b*b,0.)), h=b*b-bb+R*R; vec3 col=vec3(0.);
        if(h>0.&&R>.01){ h=sqrt(h);
          for(int L=0;L<3;L++){ float k=(L==1?.8:.97)*R, hk=b*b-bb+k*k; if(hk<=0.) continue; float tk=L==2?-b-sqrt(hk):-b+sqrt(hk); if(tk<=0.) continue;
            vec3 dir=normalize(ro+rd*tk); if(dis>.001){ float ed; if(f2Dis(dir,ed)<dis) continue; } vec3 e=f2Flame(dir,float(L)*3.1,T)*Int;
            if(L==0) col+=e*1.25; else if(L==1) col+=e*.5; else col+=e*.8*pow(1.-max(dot(dir,-rd),0.),2.2); }
          float t0=-b-h; if(t0>0.){ vec3 nn=normalize(ro+rd*t0); float eS=1., dvS=9.; if(dis>.001) dvS=f2Dis(nn,eS); float alive=step(dis,dvS);
            float heat=(1.-smoothstep(0.,.14,dvS-dis))*step(.001,dis), edge=(1.-smoothstep(0.,.06,eS))*heat;   /* burning cell edges in the burn-out */
            col+=(uFxMid*heat*.25*Int+mix(uFxMid,uFxHot,.6)*edge*Int*2.2+mix(uFxMid,uFxHot,.45)*uFxB.y*uFxC.w*.45)*alive; } }
        float out_=max(dmin-R,0.); col+=uFxMid*uFxB.x*Int*.06*exp(-out_/.07)*step(R,dmin)*R*(dis>.001?max(0.,1.-dis):1.);   /* the halo just outside */
        col+=mix(uFxMid,uFxHot,.5)*uFxB.y*uFxC.w*uFxC.w*exp(-pow((dmin-(1.04+.3*(1.-uFxC.w)))/.03,2.))*1.1+uFxMid*uFxB.y*uFxC.w*exp(-out_/.25)*.35*step(R,dmin);   /* the cast's shock ring */
        float em=max(uFxC.z,dis>.001?1.:0.)*(1.+step(.001,dis));   /* more embers while it burns away */
        if(em>0.) for(int i=0;i<30;i++){ if(i>=uFxEmb) break; float fi=float(i), sd=h31(vec3(fi,91.17,3.)), ph=fract(T*(.25+.2*sd)+sd), a=sd*6.28+T*(.6+sd)*(sd>.5?1.:-1.), rr=.85+ph*1.2;
          vec3 sp=vec3(cos(a)*rr,-.92+ph*1.7*sd,sin(a)*rr)+uFxWind*ph*ph, ba=-normalize(vec3(cos(a)*.6,.8,sin(a)*.6)+uFxWind*ph)*.082, oa=ro-sp, cb=cross(rd,ba);
          float x=clamp(dot(cb,cross(rd,oa))/max(dot(cb,cb),1e-6),0.,1.); vec3 q=sp+ba*x; if(dot(q-ro,rd)<=0.) continue; float dl=length(cross(q-ro,rd));
          col+=mix(uFxHot,uFxMid,ph)*exp(-dl*dl*10890.)*(1.-x)*sin(ph*3.1416)*2.2*em; }
        gEm=col; return vec4(0.); }`,
    tick(S,dt,P,V,seg){ S.tt=(S.tt||0)+dt; let scale=1, dis=0, alive=1, flashT=0;
      if(V.foAnim==='Loop'){ const k=(S.tt*V.foAnimSpeed*.1)%1, ease=u=>1-Math.pow(1-u,3);   /* the example's timeline: cast, hold, burn-out */
        if(k<.025){ scale=0; alive=0; } else if(k<.07){ const u=(k-.025)/.045; scale=.45+.55*ease(u); flashT=1-u; alive=u; } else if(k<.8){ scale=1; } else if(k<.93){ dis=(k-.8)/.13*1.4; } else { scale=0; dis=1.4; alive=Math.max(0,1-(k-.93)/.07); } }
      S.st=[scale,dis,alive,flashT]; const w=FXA.wind(); S.w=[w[0]*.02,0,w[2]*.02];   /* 14 m/s leans the oldest embers about a quarter of a radius */
      const m=FXA.lin(V.foMid), t=S.tt, fl=.78+.22*Math.sin(t*17.3)*Math.sin(t*7.1+1.3)+.08*Math.sin(t*31.7), k=12*V.foHeat*fl*scale*Math.max(0,1-dis)+30*V.foFlash*flashT;
      FXA.light(this,P,k>.01?[{l:[0,0,0],c:[m[0]*k,m[1]*k,m[2]*k],r:8}]:null); },
    u(S,P,V){ return {uFxA:[V.foSpeed,V.foScale,V.foDens,V.foHeat],uFxB:[V.foHalo,V.foFlash,V.foShard,0],uFxC:S.st||[1,0,1,0],uFxHot:FXA.lin(V.foHot),uFxMid:FXA.lin(V.foMid),uFxCool:FXA.lin(V.foCool),uFxWind:S.w||[0,0,0],uFxEmb:{i:V.foEmbers|0}}; } },
  { foPreset:{v:'Hold (no burn-out)',options:['Fire orb','Hold (no burn-out)','Blue flame','Hellfire','Toxic flame','Small & fierce','Gentle glow'],label:'Fire orb: Preset',
      presets:{'Fire orb':{foAnim:'Loop'},'Hold (no burn-out)':{},'Blue flame':{foHot:'#e8f6ff',foMid:'#2f7bff',foCool:'#06104a'},'Hellfire':{foMid:'#ff2a08',foCool:'#3a0000'},
        'Toxic flame':{foHot:'#f0ffd0',foMid:'#58ff20',foCool:'#0a3a00'},'Small & fierce':{foSpeed:2.6,foDens:1.8},'Gentle glow':{foSpeed:.8,foDens:.9}}},
    foAnim:{v:'Hold',options:['Loop','Hold'],label:'Fire orb: Animation'}, foAnimSpeed:[1,.1,3,.05,'Fire orb: Loop speed'],
    foSpeed:[1.5,0,5,.05,'Fire orb: Flame speed'], foScale:[2.6,.5,6,.05,'Fire orb: Flame scale'], foDens:[1.3,0,4,.05,'Fire orb: Flame density'], foShard:[3.2,1,8,.05,'Fire orb: Shard size (burn-out)'],
    foHot:{v:'#ffe6a0',type:'color',label:'Fire orb: Hot colour'}, foMid:{v:'#ff5a10',type:'color',label:'Fire orb: Mid colour'}, foCool:{v:'#7a0a02',type:'color',label:'Fire orb: Cool colour'},
    foHeat:[1.45,0,6,.05,'Fire orb: Fire intensity'], foHalo:[1,0,3,.05,'Fire orb: Halo'], foEmbers:[18,0,30,1,'Fire orb: Embers'], foFlash:[1,0,3,.05,'Fire orb: Cast flash'] });
