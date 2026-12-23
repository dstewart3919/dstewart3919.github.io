/* Predator Engine · the effect object · Reflect (glossy gradient) (effects/fx/reflect_gloss.js). v188. Ported from the library's Reflect (Codevember 2022 #3).
   What it shows: a clear glossy torus knot (radius .5, tube .075, p=2 q=3) cut by a plane through the centre, its other half drawn as the mirror image across
   that plane; every 10 s the plane turns to a new random direction (eased in and out) while both halves take new colours from the sketch's 'natural2' palette.
   Folding space across the plane gives the same picture as the sketch's two clipped meshes, so it is ray-marched here.
   The example has no sliders: it has a pause (space bar / button) and it picks a new mirror and colours by itself. Pause is a tick box here, 'New mirror and
   colours' steps the random sequence by hand; the four sliders this effect already had stay (seconds per mirror, spin speed, self shadow, reflections).
   Engine systems: the knot is lit by the world: sun with the shared shadows (geShadow) plus its own soft shadow, local lights and light probes (geSpot), sky and
   ground light, and it mirrors the sky cube map (the sketch's studio picture is not used: the object stands in the world); fog and the emissive layer through
   the object wrapper. Not here: the sketch's backdrop colour (the world is the backdrop), full screen. */
fxaOrbFx({ name:'Reflect (glossy gradient)', from:'Reflect (Codevember 2022)', blend:'premul', glsl:`
      uniform vec4 uFxA; uniform vec2 uFxT;   /* A: seconds per new mirror, spin speed, self shadow, reflections · T: the effect's own clock (stops on pause), the hand-stepped seed */
      const vec3 rfPal[7]=vec3[7](vec3(.937,.125,.024),vec3(.208,0.,0.),vec3(.631,.067,.016),vec3(.929,.349,.063),vec3(.945,.71,.18),vec3(.482,.337,.078),vec3(.969,.945,.675));
      vec3 rfGrad(float x){ float f=clamp(x,0.,1.)*6.9993; int a=int(f), b=min(a+1,6); return pow(mix(rfPal[a],rfPal[b],fract(f)),vec3(2.2)); }   /* GradientLinear.getAt */
      vec3 rfRnd(float c){ return normalize(vec3(h31(vec3(c,1.,2.)),h31(vec3(c,5.,9.)),h31(vec3(c,7.,3.)))*2.-1.+1e-3); }
      vec3 rfW(vec3 v){ return v+2.*cross(uQ.xyz,cross(uQ.xyz,v)+uQ.w*v); }   /* object space to world */
      vec3 rfPl, rfOff; mat3 rfM;
      float rfKnot(vec3 q){ float r=length(q.xy), a=atan(q.y,q.x), d=9.; vec2 w=vec2(r-.5,q.z);
        for(int k=0;k<2;k++){ float b=1.5*(a+6.2832*float(k)); d=min(d,length(w-.25*vec2(cos(b),sin(b)))); } return d-.075; }   /* the knot passes each angle twice (p=2) */
      float rfMap(vec3 p,out float side){ side=dot(p,rfPl)>=0.?0.:1.; if(side>.5) p=reflect(p,rfPl); return rfKnot((p/.8-rfOff)*rfM)*.8*.7; }
      vec4 fx(vec3 p,vec3 n,vec3 V,float T0){ vec3 ro,rd; gLit=0.; gEm=vec3(0.); if(!orbRay(V,ro,rd)) return vec4(0.);
        float T=uFxT.x, b=dot(ro,rd), h=b*b-dot(ro,ro)+1.; if(h<0.) return vec4(0.); h=sqrt(h); float t=max(-b-h,0.), t1=-b+h;
        float cy=T/max(uFxA.x,.5), ci=floor(cy)+uFxT.y*17., f=fract(cy), e=f<.5?2.*f*f:1.-.5*(2.-2.*f)*(2.-2.*f);
        rfPl=normalize(mix(rfRnd(ci),rfRnd(ci+1.),e)+1e-4); float S=T*uFxA.y; rfOff=vec3(cos(S),cos(S/1.1),cos(S/.9))*.25;
        vec3 a=vec3(S/.9,S,S/.8), c=cos(a), s=sin(a); rfM=mat3(1.,0.,0.,0.,c.x,s.x,0.,-s.x,c.x)*mat3(c.y,0.,-s.y,0.,1.,0.,s.y,0.,c.y)*mat3(c.z,s.z,0.,-s.z,c.z,0.,0.,0.,1.);   /* three.js Euler XYZ */
        vec3 cA=mix(rfGrad(h31(vec3(ci,3.,1.))),rfGrad(h31(vec3(ci+1.,3.,1.))),e), cB=mix(rfGrad(h31(vec3(ci,8.,4.))),rfGrad(h31(vec3(ci+1.,8.,4.))),e);
        float side=0., s2; bool hit=false;
        for(int i=0;i<80;i++){ float d=rfMap(ro+rd*t,side); if(d<.0012){ hit=true; break; } t+=d; if(t>t1) break; }
        if(!hit) return vec4(0.);
        vec3 q=ro+rd*t; vec2 k=vec2(.0015,0.); float d0=rfMap(q,s2);
        vec3 nl=normalize(vec3(rfMap(q+k.xyy,s2),rfMap(q+k.yxy,s2),rfMap(q+k.yyx,s2))-d0);
        vec3 Ls=toL(uSunL); float sh=1., st=.02;
        for(int i=0;i<24;i++){ float d=rfMap(q+nl*.004+Ls*st,s2); sh=min(sh,12.*d/st); st+=clamp(d,.015,.12); if(sh<.01||st>2.2) break; }   /* soft shadow of the knot on itself */
        sh=mix(1.,clamp(sh,0.,1.),uFxA.z);
        vec3 nW=rfW(nl), vd=rfW(rd), R=reflect(vd,nW), wp=uC+rfW(q)*uRad; int cc; float es=geShadow(wp,nW,cc)*sh;
        float F=.04+.96*pow(1.-max(dot(nW,-vd),0.),5.);   /* roughness 0, metalness 0: a clear coat over the colour */
        vec3 col=side>.5?cB:cA, dif=col*(uSunC*max(dot(nW,uSunL),0.)*es+geSpot(wp,nW)+mix(uAmbG,uAmbS,nW.y*.5+.5)), spec=(skyC(R,0.)*F+uSunC*pow(max(dot(R,uSunL),0.),700.)*es*6.)*uFxA.w;
        gEm=(dif*(1.-F)+spec)/(1.+uDayB*dot(uAmbS,vec3(.2126,.7152,.0722)));   /* a lit surface, so take back the glow boost the wrapper adds */
        return vec4(0.,0.,0.,1.); }`,
    tick(S,dt,P,V,seg){ if(S.tt===undefined) S.tt=(Predator.R.effects&&Predator.R.effects.orbET)||0; if(!V.rfPause) S.tt+=dt; },   /* starts on the system's effect clock, so the default picture is the one it was */
    u(S,P,V){ return {uFxA:[V.rfCycle,V.rfSpeed,V.rfShadow,V.rfGloss],uFxT:[S.tt||0,V.rfSeed]}; } },
  { rfPause:{v:false,label:'Reflect: Pause'}, rfSeed:[0,0,99,1,'Reflect: New mirror and colours (step)'],
    rfCycle:[10,2,40,.5,'Reflect: seconds per new mirror'], rfSpeed:[1,0,3,.05,'Reflect: spin speed'], rfShadow:[1,0,1,.01,'Reflect: self shadow'], rfGloss:[1,0,2,.05,'Reflect: reflections'] });
