/* Predator Engine · the effect object · Stencil worlds cube (effects/fx/stencil_worlds_cube.js). v188: moved out of effects/orbfx_list.js into its own file.
   From FX Lab's "Stencil Worlds Cube" (new_effects29.js, WbStencil, id wb_stencil): a cube whose every face is a window into its own world, ray-marched inside
   the cube so the parallax is right as it turns: desert with dunes and two pyramids (+x), ocean with ice floes (-x), deep space with a ringed planet and a moon
   (+z), a neon grid with a spinning torus and pillars (-z), a crystal cave (top and bottom); each world has its own sky, sun, soft shadows and ambient occlusion
   (the example's W() and wShade() as written). The stencil value of a pixel is the face it looks through.
   Controls, named as the example's: Frame glow, Frame colour, View (Worlds / Show stencil mask). Kept from the first port: World brightness, March steps.
   The example's Spin is the effect object's "Object spin", its Cube size the object's own size, its Sim speed "Effect speed"; its dust motes, sprite, particle
   size, brightness and blending belong to the example's particle stage and are not here.
   Engine systems: the frame is a glow on the emissive layer (geEm, through gEm), fog and exposure through the shared pass, the shape and velocity from the
   effect object. The worlds are self-lit pictures, so the sun, shadows and lamps of the engine do not light them (they would flatten the windows). */
geOrbFxD({ name: 'Stencil worlds cube', from: 'Stencil Worlds Cube (new_effects29 WbStencil)', blend: 'opaque', shape: 'cube', glsl: `
      int gW, gM; float gT;
      mat2 sRot(float a){ float c=cos(a), s=sin(a); return mat2(c,s,-s,c); }
      float sTor(vec3 p,vec2 t){ return length(vec2(length(p.xz)-t.x,p.y))-t.y; }
      float sBox(vec3 p,vec3 b){ vec3 q=abs(p)-b; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.); }
      float sN3(vec3 p){ return noise(p); }
      float sW(vec3 p){ float d=1e9; gM=0;
        if(gW==0){ d=p.y+.72-.06*sin(p.x*5.+sin(p.z*3.))-.04*sN3(p*7.); gM=1; vec3 q=p-vec3(.15,-.72,-.15); float pyr=max(dot(vec3(abs(q.x),q.y,abs(q.z)),normalize(vec3(1,.75,1)))-.3,-q.y); if(pyr<d){ d=pyr; gM=2; }
          vec3 q2=p-vec3(-.45,-.72,.35); float p2=max(dot(vec3(abs(q2.x),q2.y,abs(q2.z)),normalize(vec3(1,.75,1)))-.14,-q2.y); if(p2<d){ d=p2; gM=2; } }
        else if(gW==1){ d=p.y+.5+.025*sin(p.x*9.+gT*2.)*sin(p.z*7.+gT*1.6); gM=3; float ice=length((p-vec3(-.15,-.5,.1))*vec3(1,1.6,1))-.32+.05*sN3(p*9.); if(ice<d){ d=ice; gM=4; }
          float ice2=length((p-vec3(.45,-.5,-.35))*vec3(1,1.4,1))-.15; if(ice2<d){ d=ice2; gM=4; } }
        else if(gW==2){ d=length(p)-.36; gM=5; vec3 q=p; q.xy*=sRot(.45); float ring=max(abs(q.y)-.006,abs(length(q.xz)-.6)-.13); if(ring<d){ d=ring; gM=6; } float moon=length(p-vec3(.55,.4,-.35))-.08; if(moon<d){ d=moon; gM=7; } }
        else if(gW==3){ d=p.y+.8; gM=8; vec3 q=p-vec3(0,-.12,0); q.xz*=sRot(gT*.8); q.xy*=sRot(gT*.5); float tor=sTor(q,vec2(.33,.09)); if(tor<d){ d=tor; gM=9; }
          float pil=sBox(vec3(abs(p.x)-.55,p.y+.5,abs(p.z)-.55),vec3(.06,.3,.06)); if(pil<d){ d=pil; gM=8; } }
        else { d=p.y+.72+.1*sN3(p*5.); gM=10; for(int i=0;i<5;i++){ float a=float(i)*1.2566+.3; vec3 q=p-vec3(cos(a)*.38,-.72,sin(a)*.38); q.xy*=sRot(.25*sin(a*3.)); float cr=max(length(q.xz)-.08*(1.-q.y*1.5),abs(q.y-.28)-.3); if(cr<d){ d=cr; gM=11; } }
          float big=max(length(p.xz)-.12*(1.-(p.y+.72)*.9),abs(p.y+.2)-.55); if(big<d){ d=big; gM=11; } }
        return d; }
      vec3 sNrm(vec3 p){ vec2 e=vec2(.002,0.); return normalize(vec3(sW(p+e.xyy)-sW(p-e.xyy),sW(p+e.yxy)-sW(p-e.yxy),sW(p+e.yyx)-sW(p-e.yyx))); }
      float sAO(vec3 p,vec3 n){ float o=0.; for(int i=1;i<=4;i++){ float h=.04*float(i); o+=(h-sW(p+n*h))*(1./float(i)); } return clamp(1.-o*2.,0.,1.); }
      float sSh(vec3 p,vec3 L){ float r=1., t=.02; for(int i=0;i<20;i++){ float d=sW(p+L*t); r=min(r,10.*d/t); t+=clamp(d,.02,.15); if(r<.01||t>2.5) break; } return clamp(r,0.,1.); }
      vec3 sSky(vec3 rd){ if(gW==0) return mix(vec3(1.,.55,.25),vec3(.25,.45,.9),clamp(rd.y*1.4+.3,0.,1.))+vec3(1.,.8,.5)*pow(max(dot(rd,normalize(vec3(-.6,.25,.4))),0.),60.)*4.;
        if(gW==1) return mix(vec3(.75,.88,1.),vec3(.15,.4,.85),clamp(rd.y*1.5+.2,0.,1.));
        if(gW==2){ float s=step(.997,h31(floor(rd*180.))); return vec3(.005,.006,.02)+vec3(s)+vec3(.25,.1,.4)*pow(fbm(rd*3.,3),3.)*.6; }
        if(gW==3) return mix(vec3(.9,.1,.6),vec3(.02,0.,.08),clamp(rd.y*3.+.2,0.,1.));
        return mix(vec3(.12,.02,.25),vec3(0.,0.,.02),clamp(rd.y+.5,0.,1.)); }
      vec3 sShade(vec3 p,vec3 n,vec3 rd,int m){ vec3 L=gW==0?normalize(vec3(-.6,.5,.4)):gW==2?normalize(vec3(-1.,.3,.4)):normalize(vec3(.4,.8,.3)); float dif=max(dot(n,L),0.), ao=sAO(p,n), sh=sSh(p+n*.01,L);
        vec3 sk=sSky(n), alb=vec3(.5), em=vec3(0.); float sp=0.;
        if(m==1) alb=vec3(.85,.62,.36); else if(m==2) alb=vec3(.8,.66,.42)*(.85+.15*step(.5,fract(p.y*28.)));
        else if(m==3){ alb=vec3(.02,.12,.25); sp=1.; } else if(m==4) alb=vec3(.85,.95,1.);
        else if(m==5) alb=mix(vec3(.75,.45,.25),vec3(.95,.85,.6),fbm(vec3(p.y*14.,p.x*2.,1.),3)); else if(m==6) alb=vec3(.8,.72,.55)*(.6+.4*sin(length(p.xz)*90.)); else if(m==7) alb=vec3(.6);
        else if(m==8){ vec2 g=abs(fract(p.xz*8.)-.5); alb=vec3(.02,.01,.05); em=vec3(.9,.2,1.)*smoothstep(.45,.5,max(g.x,g.y))*1.5; } else if(m==9){ alb=vec3(.05); em=vec3(.2,1.,1.)*2.5; }
        else if(m==10){ alb=vec3(.08,.06,.1); em=vec3(1.,.3,.05)*pow(sN3(p*14.),6.)*6.; } else if(m==11){ alb=vec3(.1,.3,.5); em=vec3(.3,.8,1.)*(.6+.6*pow(1.-abs(dot(n,rd)),2.)); }
        vec3 c=alb*(dif*sh*(gW==2?1.6:1.2)+sk*.35*ao)+em; if(sp>0.){ vec3 h=normalize(L-rd); c+=pow(max(dot(n,h),0.),80.)*vec3(1.)+sSky(reflect(rd,n))*.3; } return c; }
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ gT=t; vec3 lo=p/uHalf, ld=normalize(toL(V)/uHalf), a=abs(lo); vec3 fn=a.x>a.y&&a.x>a.z?vec3(sign(lo.x),0,0):a.y>a.z?vec3(0,sign(lo.y),0):vec3(0,0,sign(lo.z));
        gW=fn.x>.5?0:fn.x<-.5?1:fn.z>.5?2:fn.z<-.5?3:4;   /* the stencil value: the face this pixel looks through */
        vec3 col;
        if(u_swView>.5) col=gW==0?vec3(1,.5,.1):gW==1?vec3(.1,.5,1):gW==2?vec3(.5,.2,1):gW==3?vec3(1,.1,.6):vec3(.2,1,.6);
        else { vec3 tx=(sign(ld)-lo)/ld; float tf=min(tx.x,min(tx.y,tx.z)), tt=.003; bool hit=false; int ns=int(80.*clamp(u_swSteps,.25,1.5));
          for(int i=0;i<120;i++){ if(i>=ns) break; float d=sW(lo+ld*tt); if(d<.0015){ hit=true; break; } tt+=d; if(tt>tf) break; }
          if(hit){ vec3 q=lo+ld*tt; sW(q); int m=gM; col=sShade(q,sNrm(q),ld,m); } else col=sSky(ld); }
        vec2 e2=fn.x!=0.?a.yz:fn.y!=0.?a.xz:a.xy; float fr=smoothstep(.955,.985,max(e2.x,e2.y));
        col=mix(col*u_swWorldB,u_swFrameCol*(.25+u_swFrame*1.4),fr);
        /* the worlds are pictures with their own suns: shown as they are (the day boost for glows taken back out), the frame alone is a glow */
        gLit=0.; gEm=col/mix(1.+uDayB*dot(uAmbS,vec3(.2126,.7152,.0722)),1.,fr*step(.01,u_swFrame)); return vec4(0.,0.,0.,1.); }` }, { swFrame: [1, 0, 3, .01, 'Stencil cube: Frame glow'], swFrameCol: { color: '#cfe6ff', label: 'Stencil cube: Frame colour' },
  swView: { v: 'Worlds', options: ['Worlds', 'Show stencil mask'], label: 'Stencil cube: View' },
  swWorldB: [1, .2, 2, .05, 'Stencil cube: World brightness'], swSteps: [1, .25, 1.5, .05, 'Stencil cube: March steps (\u00d780)'] });
