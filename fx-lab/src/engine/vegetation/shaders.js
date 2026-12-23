/* Predator Engine · vegetation · its core shader programs (split out of the core's init in v105). Each is built once, at the engine's init: GE_PROG.<name>() -> this.p.<name> */
GE_PROG.pBake = () => geProgram(`#version 300 es
        precision highp float; in vec3 vN,vC; in vec2 vUv; out vec4 o; uniform sampler2D uTex; uniform int uMode;
        void main(){ vec3 alb=vC; if(uMode>0){ vec4 t=texture(uTex,vUv); if(uMode==2&&t.a<.35) discard; alb*=pow(t.rgb,vec3(2.2)); } o=vec4(sqrt(alb*(.5+.5*clamp(normalize(vN).y*.5+.5,0.,1.))),1.); }`, `#version 300 es
        precision highp float; layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec3 aC; layout(location=3) in vec2 aUV; uniform vec2 uBx; out vec3 vN,vC; out vec2 vUv;
        void main(){ vN=aN; vC=aC; vUv=aUV; gl_Position=vec4(aP.x/uBx.x,aP.y/uBx.y*2.-1.,-aP.z/uBx.x*.5,1.); }`);
GE_PROG.pSprite = () => geProgram(GE_HEAD + GE_LM_ON + `in vec3 vW; in vec2 vUv; layout(location=0) out vec4 o0; uniform sampler2D uTex; ${GE_COMMON} ${GE_WIN_PLANT}
        void main(){ geLmIn=1.; vec4 t=texture(uTex,vUv); if(t.a<geAc(.45)) discard; vec3 alb=t.rgb*t.rgb; winLeaf(vW,vec3(0.,.4,0.),1.,alb); float dist=length(vW-uEye); int ci; float sh=geShadow(vW,vec3(0.,1.,0.),ci);
          vec3 c=alb*(uSunC*(.5+.3*max(uSunL.y,0.))*sh+geSpot(vW,normalize(uEye-vW))*.8+mix(uAmbG,uAmbS,.75)); geGB(normalize(uEye-vW),alb); o0=vec4(geFog(c*uExp,(vW-uEye)/dist,dist),min(dist,4.9e4)); }`, `#version 300 es
        precision highp float; layout(location=0) in vec3 aP; layout(location=3) in vec2 aUV; layout(location=5) in vec4 aI0; layout(location=6) in vec4 aI1; uniform mat4 uVP; uniform vec3 uEye; uniform vec2 uSpr; ${GE_BEND} out vec3 vW; out vec2 vUv;
        void main(){ vec3 d=uEye-aI0.xyz; vec2 r=normalize(vec2(d.z,-d.x)+1e-5); vec3 p=aI0.xyz+vec3(r.x,0.,r.y)*(aP.x*uSpr.x*aI1.x)+vec3(0.,aP.y*uSpr.y*aI1.x,0.); vW=p; vUv=aUV; gl_Position=uVP*vec4(geBend(p),1.); }`);
GE_PROG.pDepth = () => geProgram(GE_HEAD + `in vec2 vUv; uniform sampler2D uTex; uniform int uMode; void main(){ if(uMode==2&&texture(uTex,vUv).a<.4) discard; }`, GE_PVS);
GE_PROG.plant = () => geProgram(GE_HEAD + GE_LM_ON + `in vec3 vW,vN,vC; in vec2 vUv; in float vH; layout(location=0) out vec4 o0; uniform sampler2D uTex,uMac; uniform vec2 uGB; uniform int uMode,uClip; uniform float uClipY,uLeafT,uGI,uPSpec,uBarkP; uniform sampler2D uTex2; ${GE_COMMON}
        ${GE_WIN_PLANT} uniform vec4 uSeas;   /* the season's leaf and blade tint: rgb, amount (worldgen/terrain_rules.js) */
        void main(){ geLmIn=1.; if(uClip==1&&vW.y<uClipY) discard; vec2 uv=vUv; vec3 nG=normalize(vN); if(!gl_FrontFacing) nG=-nG; float dE=length(vW-uEye); mat3 TBN=mat3(1.); bool bk=uMode==1&&uBarkP>0.&&dE<45.;
          if(bk){ vec3 dp1=dFdx(vW), dp2=dFdy(vW); vec2 du1=dFdx(vUv), du2=dFdy(vUv); vec3 a2=cross(dp2,nG), a1=cross(nG,dp1), T=a2*du1.x+a1*du2.x, B=a2*du1.y+a1*du2.y; float iv=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-12)); TBN=mat3(T*iv,B*iv,nG);
            vec3 Ve=normalize(uEye-vW), Vt=vec3(dot(Ve,TBN[0]),dot(Ve,TBN[1]),dot(Ve,nG)); float fd=1.-smoothstep(25.,45.,dE);
            for(int i=0;i<2;i++){ float hh=texture(uTex2,uv).a; uv+=Vt.xy/max(Vt.z,.35)*(hh-.5)*.035*uBarkP*fd; } }   /* v161: bark parallax (DynamicPlants' bark height), two steps, fading out past 25 m */
          vec3 alb=vC; if(uMode>0){ vec4 t=texture(uTex,uv); if(uMode==2&&t.a<geAc(mix(.4,.1,smoothstep(30.,140.,length(vW-uEye))))) discard; alb*=pow(t.rgb,vec3(2.2)); }
          if(uMode!=1&&uSeas.a>0.){ float lm=dot(alb,vec3(.3,.59,.11)); alb=mix(alb,lm*uSeas.rgb,uSeas.a*smoothstep(0.,.2,(alb.g-max(alb.r,alb.b)*.8)/max(alb.g,1e-3))); }   /* season: green leaves and blades turn (flowers keep their colour) */
          /* where a plant meets the ground it takes the ground's own colour (from the baked ground texture) and a little contact shade, so trunks and blades grow out of the land instead of cutting into it */
          if(uGB.y>0.&&vH<uGB.x){ vec3 g=texture(uMac,vW.xz/uS+.5).rgb; float k=1.-smoothstep(0.,uGB.x,vH); alb=mix(alb,g*g,k*uGB.y*(1.-min(uWinP.x*2.,1.)))*(1.-.3*k*k); }
          winLeaf(vW,nG,uMode==1?.8:1.,alb);   /* snow on it (worldgen/pe_winter.js) */
          vec3 n=nG; if(bk){ vec3 tn=texture(uTex2,uv).xyz*2.-1.; tn.xy*=uBarkP; n=normalize(mix(nG,normalize(TBN*tn),1.-smoothstep(25.,45.,dE))); } int ci; float sh=geShadow(vW,n,ci), dist=length(vW-uEye), nl=max(dot(n,uSunL),0.);
          if(uMode!=1) nl=nl*.7+.3*max(dot(-n,uSunL),0.)+.08;   /* leaves and blades let some light through */
          vec3 gb=vec3(0.); if(uGI>0.&&uGB.y>0.){ vec3 mc=textureLod(uMac,vW.xz/uS+.5,4.).rgb; gb=mc*mc*uSunC*max(uSunL.y,0.)*uGI*.45; }   /* v146: one bounce off the ground below (trunks and the undersides of leaves) */
          vec3 c=alb*(uSunC*nl*sh+geSpot(vW,n)+mix(uAmbG+gb,uAmbS,n.y*.5+.5));
          if(uMode!=1&&uPSpec>0.){ vec3 V=(uEye-vW)/dist, Hh=normalize(uSunL+V); float nh=max(dot(n,Hh),0.), fr=.04+.96*pow(1.-max(dot(n,V),0.),5.);
            float ms=uMode==0?20.:36., sp=pow(nh,ms)*(ms+8.)/25.;   /* v148: Blinn-Phong highlight on blades and leaves (their waxy skin catches the sun); stronger at grazing angles */
            c+=uSunC*sh*nl*sp*mix(.12,.6,fr)*uPSpec*vec3(1.,1.,.92)*(1.-smoothstep(60.,160.,dist)); }
          if(uMode!=1&&uLeafT>0.){ float bk=pow(max(dot((vW-uEye)/dist,uSunL),0.),3.)*(.35+.65*sh); c+=alb*vec3(1.05,1.25,.55)*uSunC*bk*uLeafT*1.6; }   /* v144: backlit leaves and blades glow, the sun shining through them (subsurface scattering); trunks do not */
          geGB(n,alb); o0=vec4(geFog(c*uExp,(vW-uEye)/dist,dist),min(dist,4.9e4)); }`, GE_PVS);
