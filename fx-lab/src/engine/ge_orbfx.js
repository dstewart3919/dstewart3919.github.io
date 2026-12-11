/* GAME ENGINE — effect object: FX Lab's object effects, shown one at a time on a large floating object (the effect's own model, or a standard sphere, cube or torus).
   ---------------------------------------------------------------------
   HOW TO ADD AN EFFECT   Push one entry onto GE_ORBFX:
       { name, from, blend, glsl }
     name   what the dropdown shows
     from   the FX Lab effect it comes from (for the credits and the index)
     blend  'opaque' (writes depth), 'alpha' (see-through, back faces drawn first), 'add' (pure light)
     glsl   one function:  vec4 fx(vec3 p, vec3 n, vec3 V, float t)
              p = the point on the unit sphere in the sphere's own (turning) space      n = world normal      V = view direction (eye to point)      t = seconds
            Return rgb = surface colour that the sun and sky light (only used when gLit > 0) and a = opacity.
            Set  gEm  to the light the surface gives off (HDR: above about 1.4 it blooms)  and  gLit  to how much of the returned colour is lit (0..1).
            Helpers: noise(vec3), fbm(vec3,int), skyC(dir,lod) = the static sky cube map, fres(n,V,power), hexEdge(vec2) = distance to the nearest hexagon edge,
                     tri(p) weights for laying a 2D pattern on from three sides, uSunL, uSunC.
   RULES   No latitude / longitude textures (they pinch at the poles): use 3D patterns in p, or a 2D pattern laid on from three sides. An angle round the axis is fine when the
           pattern repeats a whole number of times. One mesh, one call per pass. A program is compiled the first time its effect is shown, so unused effects cost nothing.
   ===================================================================== */
const GE_ORBFX_OFF='Off (plain material)';
const GE_ORBFX=[
  { name:'Chrome mirror (static cube map)', from:'FXR reflections (static cube map)', blend:'opaque', glsl:`
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ vec3 R=reflect(V,n); gEm=(R.y>0.?skyC(R,0.):skyC(vec3(R.x,-R.y,R.z),1.)*vec3(.3,.45,.55))*vec3(.94,.96,1.)+uSunC*pow(max(dot(R,uSunL),0.),700.)*10.;   /* below the horizon it sees the sea, which mirrors the sky */ return vec4(0.,0.,0.,1.); }` },
  { name:'Energy shield (hex cells)', from:'Rune Shield / shield studies', blend:'alpha', glsl:`
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ vec3 w=tri(p); float sc=4.5, d=hexEdge(p.zy*sc)*w.x+hexEdge(p.xz*sc)*w.y+hexEdge(p.xy*sc)*w.z, edge=1.-smoothstep(0.,.035,d), f=fres(n,V,2.5);
        float sweep=smoothstep(.93,1.,.5+.5*sin(dot(p,normalize(vec3(.3,1.,.2)))*5.-t*2.2)), cell=noise(floor(p*sc*.6)+floor(t*1.5)*7.3);   /* a band of light sweeps over the cells; single cells flicker */
        vec3 c=mix(vec3(.08,.45,1.),vec3(.5,.9,1.),f); gEm=c*(edge*(.9+2.5*sweep)+f*1.1+.2*step(.86,cell)*(1.-edge))*.7; return vec4(0.,0.,0.,clamp(edge*.6+f*.55+.03+.22*step(.86,cell),0.,1.)); }` },
  { name:'Fire orb', from:'Fire Orb Shield', blend:'opaque', glsl:`
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ vec3 q=p*2.4; q.y-=t*1.25; float f1=fbm(q+vec3(0.,0.,t*.2),4)/.94, f2=fbm(q*2.3+7.,3)/.875, h=p.y*.5+.5;
        float fl=smoothstep(.38+.3*h,.86,f1*.75+f2*.35+(1.-h)*.22), fr=fres(n,V,3.);   /* tongues of flame climb the shell: thick at the foot, breaking up toward the top */
        gEm=mix(vec3(1.7,.22,.02),vec3(3.,1.5,.3),fl)*fl*2.+vec3(1.5,.5,.12)*fr*1.3+vec3(.06,.012,0.); return vec4(0.,0.,0.,1.); }` },
  { name:'Vortex shield (ribbons)', from:'Vortex Shield', blend:'alpha', glsl:`
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ float az=atan(p.z,p.x), el=asin(clamp(p.y,-1.,1.)), wp=fbm(p*2.2+vec3(0.,-t*.3,0.),3)/.875-.5, a=0., cr=0.;
        for(int i=0;i<2;i++){ float k=float(i), s=.5+.5*sin(3.*(az-el*(2.2+k*.8)-t*(1.1-k*.5))+wp*5.+k*2.1); a+=pow(s,3.)*(.7-.25*k); cr+=pow(s,24.); }   /* ribbons on helices that climb the ball: three to a turn, so there is no seam */
        float f=fres(n,V,2.); gEm=(mix(vec3(.12,.3,1.),vec3(.25,.7,1.),a)+vec3(.9,1.,1.)*cr*1.5)*(a*1.3+f*1.2+cr); return vec4(0.,0.,0.,clamp(a*.75+f*.6+cr,0.,1.)); }` },
  { name:'Plasma lightning', from:'Chroma Lightning', blend:'alpha', glsl:`
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ float a=0.; vec3 q=p*2.; for(int i=0;i<3;i++){ float k=float(i), nz=fbm(q*(1.5+k)+vec3(0.,t*(.6+.3*k),k*7.),4)/.94; a+=.006/(abs(nz-.5)+.006)*(.6-.15*k); }   /* arcs run where a moving noise field crosses its middle value */
        a=min(a,3.); float f=fres(n,V,3.); gEm=mix(vec3(.5,.3,1.),vec3(.8,.9,1.2),min(a*.4,1.))*(a*1.1+f*.6)+vec3(.02,.01,.06); return vec4(0.,0.,0.,clamp(a*.5+f*.45+.04,0.,1.)); }` },
  /* ---- v67: twelve more from the Effects list. shape: the shared mesh it is drawn on (sphere, cube, card, torus, knot); morph: the sphere mesh eases into a cube and back;
          sway: the card tilts to show its foil; twoSided: holes show the inside wall. Helpers: vor() = 3D cells (F1, F2-F1, id), h31() = hash, toL() = world to the shape's own frame */
  { name:'Magma (lit crust, glowing cracks)', from:'Lava Flow', blend:'opaque', glsl:`
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ vec3 q=p*3.; float cr=abs(fbm(q+fbm(q*1.7+t*.03,3),4)/.94-.5)*2., crack=1.-smoothstep(0.,.13+.05*sin(t*.7),cr);
        gLit=1.; gEm=mix(vec3(2.4,.5,.05),vec3(3.4,1.7,.4),crack)*crack*(1.4+.5*sin(t*1.3+q.x*2.)); return vec4(vec3(.05,.045,.04)*(.6+.8*fbm(q*5.,3)),1.); }` },
  { name:'Reflect (glossy gradient)', from:'Reflect (Codevember 2022)', blend:'opaque', glsl:`
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ vec3 R=reflect(V,n); float g=toL(n).y*.5+.5; vec3 pal=mix(vec3(.95,.35,.55),vec3(.25,.45,1.),g); pal=mix(pal,vec3(1.,.8,.35),smoothstep(.6,1.,fres(n,V,1.5)));   /* gradient paint under a clear glossy coat */
        float F=.08+.92*fres(n,V,4.); gLit=.7; gEm=skyC(R,.5)*F*1.2+uSunC*pow(max(dot(R,uSunL),0.),400.)*3.; return vec4(pal,1.); }` },
  { name:'Magma (cracked plates)', from:'Magma (Codevember)', blend:'opaque', glsl:`
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ vec3 v=vor(p*3.2); float crack=1.-smoothstep(0.,.09,v.y), pulse=.75+.25*sin(t*1.6+v.z*6.28);
        gLit=1.; gEm=mix(vec3(3.,.6,.06),vec3(4.,2.,.5),crack*crack)*crack*pulse*1.5+vec3(1.2,.2,.02)*smoothstep(.25,0.,v.y)*.25*pulse;
        return vec4(mix(vec3(.06,.05,.045),vec3(.16,.12,.1),fbm(p*9.,3))*(1.-.5*smoothstep(.2,0.,v.y)),1.); }` },
  { name:'Volumetric light (core through a cage)', from:'Volumetric Light (Codevember 2022)', blend:'opaque', glsl:`
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ float a=atan(p.z,p.x), slat=smoothstep(.3,.5,abs(fract(a*1.5/3.14159+t*.04)-.5)*2.), lat=smoothstep(0.,.08,abs(fract(p.y*3.5)-.5)-.22), gap=slat*lat;
        gLit=1.-gap; gEm=vec3(3.6,2.6,1.5)*gap*(1.+.7*fres(n,V,2.))*(.92+.08*sin(t*3.)); return vec4(vec3(.035,.03,.028),1.); }` },
  { name:'Glitch art (torus knot)', from:'Glitch Art (Generative 2023)', blend:'opaque', shape:'knot', glsl:`
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ float sl=floor(gl_FragCoord.y/7.), r=h31(vec3(sl,floor(t*6.),1.)); if(r>.94) discard;
        float sh=r>.72?(r-.72)*4.:0.; vec3 b=.5+.5*cos(6.2832*(p.y*.6+t*.1+vec3(0.,.33,.67)));
        vec3 c=vec3(b.r*(.6+.4*sin(p.x*20.+sh*30.)),b.g,b.b*(.6+.4*sin(p.x*20.-sh*30.)))*(.8+.2*step(.5,fract(gl_FragCoord.y*.5)));
        float blk=step(.975,h31(vec3(floor(gl_FragCoord.xy/12.),floor(t*10.)))); gLit=.6; gEm=(vec3(c.r,0.,c.b)*sh*2.+vec3(0.,1.,.8)*blk)*1.5+c*fres(n,V,2.)*.8; return vec4(c,1.); }` },
  { name:'Dissolve (burn to ash)', from:'Dissolve & Burn, Dissolve (Codevember)', blend:'opaque', twoSided:true, glsl:`
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ float th=max(fract(t*.06)*2.-1.,0.)*1.35-.15, k=fbm(p*2.5,4)*.55+(p.y*.5+.5)*.45-th; if(k<0.) discard;
        float e=1.-smoothstep(0.,.06,k); gLit=1.-e; gEm=mix(vec3(4.,1.2,.2),vec3(5.,3.5,1.5),e*e)*e*2.+vec3(1.,.25,.03)*(1.-smoothstep(.06,.16,k))*.6;
        return vec4(mix(vec3(.55,.5,.46)*(.7+.3*fbm(p*7.,3)),vec3(.08,.06,.05),1.-smoothstep(.06,.2,k)),1.); }` },
  { name:"Will-o'-the-wisp", from:"Will-o'-the-wisp (Codevember 2022)", blend:'add', glsl:`
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ float h=p.y*.5+.5, f=fbm(vec3(p.x*2.,p.y*2.-t*1.6,p.z*2.)+fbm(p*3.+t*.5,2)*.6,4), core=pow(max(dot(n,-V),0.),2.);
        float fl=smoothstep(.38,.8,f+(1.-h)*.45-.2)*core, sp=step(.985,h31(floor(p*30.+vec3(0.,-t*4.,0.))))*core;
        gEm=mix(vec3(.1,.45,1.6),vec3(.9,1.9,2.4),fl*fl)*fl*1.1+vec3(1.2,2.,2.6)*sp*1.6; return vec4(0.,0.,0.,clamp(max(fl,sp),0.,1.)); }` },
  { name:'Pigment clouds', from:'Pigment Clouds (Codevember 2022)', blend:'alpha', glsl:`
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ vec3 q=p*1.6, w=vec3(fbm(q+t*.05,3),fbm(q+5.2-t*.04,3),fbm(q+9.1+t*.03,3)); float d=fbm(q+w*1.8+t*.03,4);
        vec3 c=.5+.5*cos(6.2832*(w.x*1.6+w.y*.7+vec3(0.,.3,.6)+t*.01)); c*=c*1.3; float a=smoothstep(.28,.62,d)*(.45+.55*pow(max(dot(n,-V),0.),.6));   /* saturated pigment, denser toward the middle */
        gLit=.8; gEm=c*a*.35; return vec4(c,min(a*1.25,.95)); }` },
  { name:'Glow cube (popping tiles)', from:'Glow Cube', blend:'opaque', shape:'cube', glsl:`
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ vec3 a=abs(toL(n)); vec2 uv=a.x>.5?p.yz:a.y>.5?p.xz:p.xy; vec2 f=fract(uv/.78*5.)-.5; vec3 cid=floor(p/.78*4.999)+.5;
        float pop=smoothstep(.6,.7,noise(cid*.35+vec3(0.,0.,t*.25)))+step(.995,h31(cid+floor(t*3.))), bev=smoothstep(.5,.42,max(abs(f.x),abs(f.y)));
        gLit=.4; gEm=vec3(.5,.8,1.6)*pop*bev*(1.2+1.5*smoothstep(.35,0.,length(f)))+skyC(reflect(V,n),2.)*fres(n,V,3.)*.6; return vec4(vec3(.02,.025,.035)*bev,1.); }` },
  { name:'Glass caustics (morphing)', from:'Glass Caustics (morphing)', blend:'alpha', morph:true, glsl:`
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ vec3 hue=.5+.5*cos(6.2832*(t*.03+vec3(0.,.33,.67))); float th=max(dot(n,-V),0.);
        vec3 rf=vec3(skyC(refract(V,n,.69),1.).r,skyC(refract(V,n,.68),1.).g,skyC(refract(V,n,.667),1.).b)*mix(vec3(1.),hue,.6+.3*th);
        float F=.04+.96*fres(n,V,5.), cs=pow(max(noise(p*6.+t*.3)*.5+noise(p*13.-t*.2)*.5,0.),4.)*6.; gEm=mix(rf*(1.+cs*hue),skyC(reflect(V,n),0.),F); return vec4(0.,0.,0.,.88); }` },
  { name:'Tesseract (infinity mirror)', from:'Tesseract (Codevember)', blend:'opaque', shape:'cube', glsl:`
      float e2(vec3 q){ vec3 e=uHalf-abs(q); return e.x+e.y+e.z-min(e.x,min(e.y,e.z))-max(e.x,max(e.y,e.z)); }   /* distance to the nearest edge on the face q lies on */
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ vec3 rd=toL(V), ro=clamp(p,-uHalf*.999,uHalf*.999), acc=vec3(0.); float w=1.;   /* any model is a window into a mirrored box its own size */
        for(int b=0;b<6;b++){ vec3 tx=(sign(rd)*uHalf-ro)/rd; float tt=min(tx.x,min(tx.y,tx.z)); vec3 h=ro+rd*tt; float ed=e2(h);
          acc+=w*(.5+.5*cos(6.2832*(float(b)*.13+t*.05+vec3(0.,.33,.67))))*exp(-ed*ed*1500.)*2.5; vec3 m=1.-step(vec3(tt+1e-4),tx); rd*=1.-2.*m; ro=h; w*=.7; }
        float ed0=max(uHalf.x-abs(p.x),max(uHalf.y-abs(p.y),uHalf.z-abs(p.z)))<.01?e2(p):1.; gLit=.3; gEm=acc+vec3(2.4,2.,3.)*exp(-ed0*ed0*2500.)*1.5+skyC(reflect(V,n),1.)*fres(n,V,4.)*.5; return vec4(vec3(.02),1.); }` },
  { name:'Hollow (cut shells)', from:'Hollow (Codevember)', blend:'opaque', twoSided:true, glsl:`
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ vec3 v=vor(p*2.2); if(v.x<.3) discard; float lines=0.;
        for(int i=0;i<4;i++){ vec3 ax=normalize(vec3(h31(vec3(i,1,1))-.5,h31(vec3(i,2,1))-.5,h31(vec3(i,3,1))-.5)); lines=max(lines,1.-smoothstep(0.,.006,abs(dot(p,ax)))); }
        if(uSide<.5){ gLit=.3; gEm=vec3(3.,1.8,.8)*(.5+.5*sqrt(max(-p.y,0.)))*.8; return vec4(.9,.7,.5,1.); }   /* inside: lit volume */
        gLit=1.; gEm=vec3(2.5,1.5,.6)*(1.-smoothstep(.3,.36,v.x))*.8; return vec4(vec3(.85,.84,.8)*(1.-.75*lines),1.); }` },
  { name:'Fibonacci strands (torus)', from:'Fibonacci Strands (Generative 2026)', blend:'opaque', shape:'torus', glsl:`
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ float u=atan(p.z,p.x); vec2 q=vec2(length(p.xz)-.68,p.y); float v=atan(q.y,q.x), a1=(v+3.*u+t*.1)/6.2832*34., a2=(v-2.*u-t*.07)/6.2832*21.;
        float f1=2.*fract(a1)-1., f2=2.*fract(a2)-1., p1=sqrt(max(1.-f1*f1,0.)), p2=sqrt(max(1.-f2*f2,0.)); bool top=p1>p2*.9; float sid=top?floor(a1):floor(a2)+50.;
        gLit=1.; return vec4((.55+.45*cos(6.2832*(fract(sid*.618034)+vec3(0.,.33,.67))))*(.35+.65*(top?p1:p2))*(top?1.:.7),1.); }` },
  { name:'Mirage card (holographic foil)', from:'Mirage (Codevember), the card only', blend:'opaque', shape:'card', sway:true, glsl:`
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ vec3 ln=toL(n), lv=toL(V); vec2 uv=p.xy/vec2(.62,1.);
        vec3 foil=.5+.5*cos(6.2832*(dot(reflect(lv,ln),vec3(.3,.5,.8))*1.5+uv.y*.6+uv.x*.3+vec3(0.,.33,.67))); float spk=step(.985,h31(vec3(floor(uv*60.),floor(t*4.))));
        if(uHalf.z<.1&&abs(ln.z)<.5){ gLit=1.; return vec4(.8,.75,.6,1.); }   /* the card's edge */
        if(ln.z>0.){ vec2 s=uv-vec2(0.,.15); float sun=smoothstep(.42,.4,length(s))*clamp(step(.5,fract(s.y*14.-t*.3))+step(0.,s.y),0.,1.);
          vec3 art=mix(mix(vec3(.9,.2,.6),vec3(.1,.05,.3),uv.y*.5+.5),mix(vec3(1.,.85,.2),vec3(1.,.2,.5),clamp(.5-s.y*1.2,0.,1.)),sun);
          if(uv.y<-.25){ vec2 g=vec2(uv.x/(-uv.y+.05),1./(-uv.y+.05)+t*1.5); art=mix(vec3(.05,0.,.12),vec3(1.,.2,.9),max(1.-smoothstep(0.,.08,abs(fract(g.x*2.)-.5)),1.-smoothstep(0.,.08,abs(fract(g.y)-.5)))); }
          float fr=step(.9,max(abs(uv.x),abs(uv.y)*.97)); gLit=.5; gEm=foil*(.25*fres(n,V,2.)+spk*2.)+art*.35; return vec4(mix(art,foil,.28+.4*fr),1.); }   /* front: synthwave art under foil */
        gLit=.6; gEm=foil*(.6+spk*2.); return vec4(foil*.5,1.); }` },
  { name:'Melt (glossy drips)', from:'Melt (Codevember)', blend:'opaque', glsl:`
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ float run=fbm(vec3(p.x*3.,p.y*.9+t*.25,p.z*3.),4), cov=smoothstep(.45,.55,run+p.y*.35); vec3 R=reflect(V,n);   /* the coat runs downhill: noise stretched and sliding in y */
        gLit=1.; gEm=skyC(R,mix(4.,.4,cov))*mix(.05,.9,cov)*(.04+.96*fres(n,V,5.))+uSunC*pow(max(dot(R,uSunL),0.),120.)*cov*.6;
        return vec4(mix(vec3(.12,.11,.1)*(.7+.3*fbm(p*8.,3)),vec3(.9,.25,.35)*(.6+.4*run),cov),1.); }` },
  { name:'Tension (clinging water)', from:'Tension (Codevember)', blend:'alpha', glsl:`
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ float k=floor(t/3.), ag=fract(t/3.)*3.; vec3 tp=normalize(vec3(sin(k*12.9),cos(k*7.3),sin(k*4.1)));   /* a tap every 3 s rings the surface */
        float d=acos(clamp(dot(normalize(p),tp),-1.,1.)), rip=sin(d*28.-ag*9.)*exp(-ag*1.2)*exp(-d*1.5)+.05*sin(dot(p,vec3(5.,7.,3.))+t*2.);
        vec3 rf=skyC(refract(V,normalize(n+rip*.25*normalize(cross(n,vec3(.3,1.,.2)))),.75),1.); float F=.04+.96*fres(n,V,5.);
        gEm=mix(rf*vec3(.85,.95,1.),skyC(reflect(V,n),0.),F)+vec3(.8,.9,1.)*max(rip,0.)*.35; return vec4(0.,0.,0.,.55+.4*F); }` },
  { name:'Neural sphere (firing nodes)', from:'Neural Sphere', blend:'opaque', twoSided:true, glsl:`
      float segD(vec3 p,vec3 a,vec3 b){ vec3 pa=p-a, ba=b-a; return length(pa-ba*clamp(dot(pa,ba)/dot(ba,ba),0.,1.)); }
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ vec3 ln=toL(n)*(uSide>.5?1.:-1.), q=p*3., i=floor(q), c1=vec3(0.), c2=vec3(0.); float d1=9., d2=9., id=0., id2=0.;   /* the two nearest nodes, on the sphere, and the link between them */
        for(int z=-1;z<=1;z++) for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec3 g=i+vec3(x,y,z), c=g+vec3(h31(g),h31(g+17.3),h31(g+41.9))*.8+.1; c-=ln*dot(c-q,ln); float d=dot(q-c,q-c);   /* each node laid onto the surface here, so every model carries them */
          if(d<d1){ d2=d1; c2=c1; id2=id; d1=d; c1=c; id=h31(g+5.1); } else if(d<d2){ d2=d; c2=c; id2=h31(g+5.1); } }
        float node=1.-smoothstep(.16,.2,sqrt(d1)), ld=segD(q,c1,c2), link=1.-smoothstep(.05,.08,ld); if(node<.5&&link<.5) discard;
        float f1=pow(max(sin(t*.8+id*60.),0.),30.), f2=pow(max(sin(t*.8+id2*60.),0.),30.), along=clamp(dot(q-c2,c1-c2)/dot(c1-c2,c1-c2),0.,1.);
        float pulse=link*(f2*smoothstep(.15,0.,abs(along-fract(t*1.5)))+f1*smoothstep(.15,0.,abs(1.-along-fract(t*1.5))));   /* a firing node sends pulses down its link */
        gLit=node>.5?1.:.5; gEm=vec3(.6,.85,1.6)*(node*f1*3.+pulse*2.5)+skyC(reflect(V,n),1.)*node*fres(n,V,3.)*.6; return vec4(node>.5?vec3(.03,.035,.045):vec3(.25,.3,.4),1.); }` },
  { name:'Bolt (lightning in glass)', from:'Bolt (Codevember 2026)', blend:'alpha', glsl:`
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ float s=fract(t*.25), ch=smoothstep(0.,.25,s)*(1.-smoothstep(.3,.45,s)), fl=exp(-pow((s-.27)*30.,2.));   /* charge, strike, fade: every 4 s */
        float f1=abs(noise(p*3.+vec3(0.,t*3.,0.))-.5), f2=abs(noise(p*5.-vec3(t*2.,0.,0.))-.5), arc=(exp(-f1*f1*3000.)+exp(-f2*f2*5000.)*.6)*max(ch,.2);
        float F=.04+.96*fres(n,V,5.); gEm=mix(skyC(refract(V,n,.7),1.)*.9,skyC(reflect(V,n),0.),F)+vec3(.6,.7,1.6)*arc*3.+vec3(2.5,2.6,3.)*fl*1.5; return vec4(0.,0.,0.,.8+.2*fl); }` },
  { name:'Plasma globe', from:'Plasma Globe, Plasma Dome', blend:'alpha', glsl:`
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ vec3 rd=toL(V), acc=vec3(0.); float tE=max(-2.*dot(p,rd),0.);   /* march the chord through the globe: filaments are zero-crossings of noise over direction, so they radiate from the core */
        for(int i=1;i<=14;i++){ vec3 q=p+rd*tE*float(i)/15.; float r=length(q), f=abs(noise(q/max(r,1e-3)*3.5+vec3(0.,t*.8,t*.3)+r*.6)-.5);
          acc+=vec3(1.,.35,1.6)*exp(-f*f*1800.)*smoothstep(.12,.3,r)*(1.2-r)+vec3(1.6,.8,2.)*exp(-r*r*40.)*.15; }
        float c=abs(noise(normalize(p)*3.5+vec3(0.,t*.8,t*.3)+.6)-.5); gEm=acc*.25+vec3(1.4,.6,2.)*exp(-c*c*1800.)*1.5+skyC(reflect(V,n),0.)*fres(n,V,4.)*.5; return vec4(0.,0.,0.,.85); }` },
];
GameEngine.schema['Effect object'].orbFx.options=[GE_ORBFX_OFF,...GE_ORBFX.map(e=>e.name)];
Object.assign(GameEngine,{
  /* shared meshes, built once each and only when an effect needs them; all are in the shape's own frame, about one unit across */
  orbShape(k){ const G=this.orbG||(this.orbG={sh:{},progs:{}}); if(G.sh[k]) return G.sh[k]; const P=[], N=[], I=[];
    const grid=(nu,nv,f)=>{ const b=P.length/3; for(let j=0;j<=nv;j++) for(let i=0;i<=nu;i++){ const r=f(i/nu,j/nv); P.push(...r[0]); N.push(...r[1]); }
      for(let j=0;j<nv;j++) for(let i=0;i<nu;i++){ const a=b+j*(nu+1)+i; I.push(a,a+1,a+nu+2,a,a+nu+2,a+nu+1); } };
    const box=(hx,hy,hz,s)=>{ const H=[hx,hy,hz]; for(let ax=0;ax<3;ax++) for(const sg of [-1,1]){ const u=(ax+1)%3, v=(ax+2)%3;
        grid(s,s,(a,b)=>{ const q=[0,0,0], nn=[0,0,0]; q[ax]=sg*H[ax]; q[u]=(a*2-1)*H[u]*sg; q[v]=(b*2-1)*H[v]; nn[ax]=sg; return [q,nn]; }); } };
    const tube=(c,nu,nv,r)=>grid(nu,nv,(a,b)=>{ const t=a*Math.PI*2, e=1e-3, p0=c(t), p1=c(t+e), T=V3.nrm(V3.sub(p1,p0)), Nn=V3.nrm(V3.crs(T,Math.abs(T[1])<.95?[0,1,0]:[1,0,0])), B=V3.crs(T,Nn), w=b*Math.PI*2, d=[Nn[0]*Math.cos(w)+B[0]*Math.sin(w),Nn[1]*Math.cos(w)+B[1]*Math.sin(w),Nn[2]*Math.cos(w)+B[2]*Math.sin(w)];
      return [[p0[0]+d[0]*r,p0[1]+d[1]*r,p0[2]+d[2]*r],d]; });
    if(k==='cube') box(.78,.78,.78,6); else if(k==='card') box(.62,1,.025,4);
    else if(k==='torus') tube(t=>[Math.cos(t)*.68,0,Math.sin(t)*.68],128,32,.3);
    else if(k==='knot') tube(t=>{ const r=(Math.cos(3*t)+2)*.27; return [r*Math.cos(2*t),-Math.sin(3*t)*.27,r*Math.sin(2*t)]; },384,20,.16);
    else { const g=FXR.geo.sph(128,80); for(let i=0;i<g.P.length;i+=3){ P.push(g.P[i]*2,(g.P[i+1]-.5)*2,g.P[i+2]*2); N.push(g.N[i],g.N[i+1],g.N[i+2]); } I.push(...g.I); }
    const vao=gl.createVertexArray(); gl.bindVertexArray(vao); const nv=P.length/3, VB=new Float32Array(nv*6); for(let i=0;i<nv;i++){ VB.set(P.slice(i*3,i*3+3),i*6); VB.set(N.slice(i*3,i*3+3),i*6+3); }
    const vb=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,vb); gl.bufferData(gl.ARRAY_BUFFER,VB,gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,3,gl.FLOAT,false,24,0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1,3,gl.FLOAT,false,24,12);
    const eb=gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,eb); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(I),gl.STATIC_DRAW); gl.bindVertexArray(quadVAO); return G.sh[k]={vao,count:I.length}; },
  orbProg(i){ const G=this.orbG; if(G.progs[i]) return G.progs[i];
    return G.progs[i]=program(GE_HEAD+`in vec3 vW,vN,vL; layout(location=0) out vec4 o0; ${GE_COMMON} uniform samplerCube uSkyCube; uniform float uOrbT,uOpaque,uGlow,uSide,uAOnly; uniform vec4 uQ; uniform vec3 uHalf; vec3 gEm=vec3(0.); float gLit=0.;
      vec3 skyC(vec3 d,float lod){ return textureLod(uSkyCube,d,lod).rgb; }
      float fres(vec3 n,vec3 V,float p){ return pow(1.-max(dot(n,-V),0.),p); }
      vec3 tri(vec3 p){ vec3 w=pow(abs(p),vec3(6.)); return w/(w.x+w.y+w.z); }
      vec3 toL(vec3 v){ vec3 q=-uQ.xyz; return v+2.*cross(q,cross(q,v)+uQ.w*v); }
      float h31(vec3 p){ return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453); }
      vec3 vor(vec3 p){ vec3 i=floor(p), f=fract(p); float d1=8., d2=8., id=0.;
        for(int z=-1;z<=1;z++) for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec3 g=vec3(x,y,z), r=g+vec3(h31(i+g),h31(i+g+17.3),h31(i+g+41.9))-f; float d=dot(r,r); if(d<d1){ d2=d1; d1=d; id=h31(i+g+5.1); } else if(d<d2) d2=d; }
        return vec3(sqrt(d1),sqrt(d2)-sqrt(d1),id); }
      float hexEdge(vec2 uv){ vec2 r=vec2(1.,1.7320508), h=r*.5, a=mod(uv,r)-h, b=mod(uv-h,r)-h, g=dot(a,a)<dot(b,b)?a:b; g=abs(g); return .5-max(dot(g,normalize(r)),g.x); }
      ${GE_ORBFX[i].glsl}
      void main(){ vec3 n=normalize(vN); float dist=length(vW-uEye); vec3 V=(vW-uEye)/dist; bool nearWall=dot(n,V)<0.;
        /* which wall this is comes from the shape's own outward normal, not from triangle winding: uSide 1 = the wall facing us, 0 = the far wall seen from inside (normal turned to face us) */
        if(nearWall!=(uSide>.5)) discard; if(!nearWall) n=-n; vec4 c=fx(vL,n,V,uOrbT); vec3 col=gEm*uGlow;
        if(gLit>0.){ int ci; float sh=geShadow(vW,n,ci); col+=c.rgb*(uSunC*max(dot(n,uSunL),0.)*sh+geSpot(vW,n)+mix(uAmbG,uAmbS,n.y*.5+.5))*gLit; }
        if(uAOnly>.5){ o0=vec4(0.,0.,0.,c.a>.35?min(dist,4.9e4):6.5e4); return; }   /* distance-only pass for see-through effects */
        o0=vec4(geFog(col*uExp,V,dist),uOpaque>.5?min(dist,4.9e4):c.a); }`,`#version 300 es
      precision highp float; layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; uniform mat4 uVP; uniform vec3 uC; uniform float uRad,uMorph; uniform vec4 uQ; ${GE_BEND} out vec3 vW,vN,vL;
      vec3 rot(vec4 q,vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
      void main(){ vec3 l=aP, nn=aN;
        if(uMorph>0.){ vec3 a=abs(aP); float m=max(a.x,max(a.y,a.z)); l=mix(aP,aP/m*.8,uMorph); vec3 cn=a.x>=a.y&&a.x>=a.z?vec3(sign(aP.x),0.,0.):a.y>=a.z?vec3(0.,sign(aP.y),0.):vec3(0.,0.,sign(aP.z)); nn=normalize(mix(aN,cn,uMorph*uMorph)); }   /* the sphere eased into a cube */
        vL=l; vW=uC+rot(uQ,l)*uRad; vN=rot(uQ,nn); gl_Position=uVP*vec4(geBend(vW),1.); }`); },
  /* drawn after the water, into the finished scene: see-through effects then sit over whatever is behind them, sea included */
  orbDraw(P,U){ const o=this.orb, i=GE_ORBFX.findIndex(e=>e.name===P.orbFx); if(!o||i<0) return; const E=GE_ORBFX[i], sk=['','sphere','cube','torus'][Math.max(0,GE_ORB_SHAPES.indexOf(P.orbShape))]||E.shape||'sphere', G=this.orbShape(sk), pr=this.orbProg(i), sp=P.orbSpin??1, T=this.time||0;
    const a=(this.orbA=(this.orbA||0)+(this.lastDt||.016)*.07*sp)*1, opq=E.blend==='opaque', yaw=E.sway?a*.3+.7*Math.sin(T*.4):a, tl=E.sway?.3*Math.sin(T*.7):0,
      cy=Math.cos(yaw*.5), sy=Math.sin(yaw*.5), cx=Math.cos(tl*.5), sx=Math.sin(tl*.5), q=[cy*sx,sy*cx,-sy*sx,cy*cx];   /* turn about up, then (the card) a tilt about its own x */
    use(pr,{...U,uC:o.c,uRad:o.s,uQ:q,uOrbT:T,uOpaque:opq?1:0,uGlow:P.orbGlow??1,uMorph:E.morph&&sk==='sphere'?.5-.5*Math.cos(T*.35):0,uHalf:{cube:[.78,.78,.78],card:[.62,1,.025],torus:[.98,.3,.98],knot:[.9,.3,.9]}[sk]||[1,1,1]});   /* uHalf: the model's half-size, for effects that need its box */ FXR.refl.bindCube(pr,'uSkyCube',this.sky.tex,12); gl.activeTexture(gl.TEXTURE0);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.bindVertexArray(G.vao);
    gl.disable(gl.CULL_FACE); const side=v=>gl.uniform1f(pr.u.uSide,v);
    if(opq){ gl.disable(gl.BLEND); gl.depthMask(true); if(E.twoSided){ side(0); gl.drawElements(gl.TRIANGLES,G.count,gl.UNSIGNED_SHORT,0); } side(1); gl.drawElements(gl.TRIANGLES,G.count,gl.UNSIGNED_SHORT,0); }   /* with holes, the inside wall first */
    else { gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA,E.blend==='add'?gl.ONE:gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE); gl.uniform1f(pr.u.uAOnly,0);
      side(0); gl.drawElements(gl.TRIANGLES,G.count,gl.UNSIGNED_SHORT,0); side(1); gl.drawElements(gl.TRIANGLES,G.count,gl.UNSIGNED_SHORT,0); gl.colorMask(false,false,false,true); gl.blendEquation(gl.MIN); gl.uniform1f(pr.u.uAOnly,1); gl.drawElements(gl.TRIANGLES,G.count,gl.UNSIGNED_SHORT,0); gl.uniform1f(pr.u.uAOnly,0); gl.blendEquation(gl.FUNC_ADD); gl.colorMask(true,true,true,true);
      gl.disable(gl.BLEND); gl.depthMask(true); }   /* inside of the far wall first, then the near wall; then, where the effect is dense, its distance (kept if nearer), so fog and light shafts treat it as the near object it is */
    gl.disable(gl.CULL_FACE); gl.bindVertexArray(quadVAO); },
  orbNext(P,d){ const L=GE_ORBFX.map(e=>e.name), i=L.indexOf(P.orbFx); P.orbFx=L[((i<0?-1:i)+d+L.length)%L.length]; if(typeof refresh==='function'){ refresh(['orbFx']); save(); } },
  orbTick(dt,P){ if(P.orbCycle>0&&P.orbFx!==GE_ORBFX_OFF){ this.orbCT=(this.orbCT||0)+dt; if(this.orbCT>=P.orbCycle){ this.orbCT=0; this.orbNext(P,1); } }
    /* once per browser: give saved settings the bloom and god rays the engine now ships with (new visitors get them from the defaults) */
    if(!this._pm){ this._pm=1; try{ if(!localStorage.getItem('ge_post_v63')){ localStorage.setItem('ge_post_v63','1'); const S=state.game_engine.post; S.bloom=Math.max(S.bloom,.5); S.bloomThresh=Math.min(S.bloomThresh,1.35); if(!(S.rays>0)){ S.rays=.15; S.raySamples=40; } refresh(['bloom','bloomThresh','rays','raySamples'],'post.'); save(); } }catch(e){} } }
});
CREDITS[0][1].push(['Game Engine effect viewer','Surface versions of FX Lab effects (energy shield, Fire Orb Shield, Vortex Shield, Chroma Lightning, Lava Flow, Magma, Reflect, Volumetric Light, Glitch Art, Dissolve, Will-o\'-the-wisp, Pigment Clouds, Glow Cube, Glass Caustics, Tesseract, Hollow, Fibonacci Strands, the Mirage card, Melt, Tension, Neural Sphere, Bolt, Plasma Globe) and a static cube-map mirror, shown one at a time on shared floating shapes (sphere, cube, card, torus, knot). Written for FX Lab; inspired by the original examples, no code copied from the Codevember sources.','','Game Engine']);
