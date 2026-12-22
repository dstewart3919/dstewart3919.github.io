/* Predator Engine · the effect object: the effects themselves (GE_ORBFX), one recipe each (effects/orbfx_list.js, split out of effects/ge_orbfx.js in v136; the build joins the files in manifest order, so the code runs exactly as before) */
const GE_ORBFX = [
  { name: "Chrome mirror (static cube map)" },
  { name: "Energy shield (hex cells)" },
  { name: "Fire orb" },
  { name: "Vortex shield (ribbons)" },
  { name: "Plasma lightning" },
  { name: "Magma (lit crust, glowing cracks)" },
  { name: "Reflect (glossy gradient)" },
  { name: "Magma (cracked plates)" },
  { name: "Volumetric light (core through a cage)" },
  { name: "Glitch art (torus knot)" },
  { name: "Dissolve (burn to ash)" },
  { name: "Will-o'-the-wisp", from: "Will-o'-the-wisp (Codevember 2022)", blend: 'add', glsl: `
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ float h=p.y*.5+.5, f=fbm(vec3(p.x*2.,p.y*2.-t*1.6,p.z*2.)+fbm(p*3.+t*.5,2)*.6,4), core=pow(max(dot(n,-V),0.),2.);
        float fl=smoothstep(.38,.8,f+(1.-h)*.45-.2)*core, sp=step(.985,h31(floor(p*30.+vec3(0.,-t*4.,0.))))*core;
        gEm=mix(vec3(.1,.45,1.6),vec3(.9,1.9,2.4),fl*fl)*fl*1.1+vec3(1.2,2.,2.6)*sp*1.6; return vec4(0.,0.,0.,clamp(max(fl,sp),0.,1.)); }` },
  { name: "Pigment clouds" },
  { name: "Glow cube (popping tiles)" },
  { name: "Glass caustics (morphing)" },
  { name: "Tesseract (infinity mirror)" },
  { name: "Hollow (cut shells)" },
  { name: "Fibonacci strands (torus)" },
  { name: "Mirage card (holographic foil)" },
  { name: "Melt (glossy drips)" },
  { name: "Tension (clinging water)" },
  { name: "Neural sphere (firing nodes)" },
  { name: "Bolt (lightning in glass)" },
  { name: "Plasma globe" },
  { name: "Fire orb shield (flames in glass)" },
  { name: "Shatter (high-speed burst)" },
  { name: "Gravity well (lensing void)" },
  { name: "Stencil worlds cube" },
  /* v164: the earlier simple versions of the re-ported effects, kept as options */
  { name: 'Magma (simple, lit crust, glowing cracks)', from: 'Lava Flow', blend: 'opaque', glsl: `
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ vec3 q=p*3.; float cr=abs(fbm(q+fbm(q*1.7+t*.03,3),4)/.94-.5)*2., crack=1.-smoothstep(0.,.13+.05*sin(t*.7),cr);
        gLit=1.; gEm=mix(vec3(2.4,.5,.05),vec3(3.4,1.7,.4),crack)*crack*(1.4+.5*sin(t*1.3+q.x*2.)); return vec4(vec3(.05,.045,.04)*(.6+.8*fbm(q*5.,3)),1.); }` },
  { name: 'Reflect (simple)', from: 'Reflect (Codevember 2022)', blend: 'opaque', glsl: `
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ vec3 R=reflect(V,n); float g=toL(n).y*.5+.5; vec3 pal=mix(vec3(.95,.35,.55),vec3(.25,.45,1.),g); pal=mix(pal,vec3(1.,.8,.35),smoothstep(.6,1.,fres(n,V,1.5)));   /* gradient paint under a clear glossy coat */
        float F=.08+.92*fres(n,V,4.); gLit=.7; gEm=skyC(R,.5)*F*1.2+uSunC*pow(max(dot(R,uSunL),0.),400.)*3.; return vec4(pal,1.); }` },
  { name: 'Magma (simple, cracked plates)', from: 'Magma (Codevember)', blend: 'opaque', glsl: `
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ vec3 v=vor(p*uK.w); float crack=1.-smoothstep(0.,uK.x,v.y), pulse=.75+.25*sin(t*uK.y+v.z*6.28);
        gLit=1.; gEm=(mix(vec3(3.,.6,.06),vec3(4.,2.,.5),crack*crack)*crack*1.5+vec3(1.2,.2,.02)*smoothstep(uK.x*2.8,0.,v.y)*.25)*pulse*uK.z;
        return vec4(mix(vec3(.06,.05,.045),vec3(.16,.12,.1),fbm(p*9.,3))*(1.-.5*smoothstep(.2,0.,v.y)),1.); }` },
  { name: 'Volumetric light (simple, core through a cage)', from: 'Volumetric Light (Codevember 2022)', blend: 'opaque', shafts: true, glsl: `
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ float a=atan(p.z,p.x), op=uK.y, slat=smoothstep(.55-op*.45,.7-op*.45,abs(fract(a*1.5/3.14159+t*.04)-.5)*2.), lat=smoothstep(.0,.05,abs(fract(p.y*3.5+.5)-.5)-(.3-op*.25)), gap=slat*lat;
        float core=.85+.15*sin(t*2.3)+.1*noise(p*4.+t);   /* the light inside flickers a little */
        gLit=1.-gap; gEm=vec3(3.6,2.6,1.5)*gap*uK.x*core*(1.+.7*fres(n,V,2.)); return vec4(vec3(.035,.03,.028)*(.7+.3*fbm(p*12.,2)),1.); }` },
  { name: 'Glitch art (simple, torus knot)', from: 'Glitch Art (Generative 2023)', blend: 'opaque', shape: 'knot', glsl: `
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ float sl=floor(gl_FragCoord.y/7.), r=h31(vec3(sl,floor(t*6.),1.)); if(r>.94) discard;
        float sh=r>.72?(r-.72)*4.:0.; vec3 b=.5+.5*cos(6.2832*(p.y*.6+t*.1+vec3(0.,.33,.67)));
        vec3 c=vec3(b.r*(.6+.4*sin(p.x*20.+sh*30.)),b.g,b.b*(.6+.4*sin(p.x*20.-sh*30.)))*(.8+.2*step(.5,fract(gl_FragCoord.y*.5)));
        float blk=step(.975,h31(vec3(floor(gl_FragCoord.xy/12.),floor(t*10.)))); gLit=.6; gEm=(vec3(c.r,0.,c.b)*sh*2.+vec3(0.,1.,.8)*blk)*1.5+c*fres(n,V,2.)*.8; return vec4(c,1.); }` },
  { name: 'Dissolve (simple, burn to ash)', from: 'Dissolve & Burn, Dissolve (Codevember)', blend: 'opaque', twoSided: true, glsl: `
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ float th=max(fract(t*uK.x)*2.-1.,0.)*1.35-.15, k=fbm(p*2.5,4)*.55+(p.y*.5+.5)*.45-th; if(k<0.) discard;
        float e=1.-smoothstep(0.,uK.y,k); gLit=1.-e; gEm=mix(vec3(4.,1.2,.2),vec3(5.,3.5,1.5),e*e)*e*2.+vec3(1.,.25,.03)*(1.-smoothstep(.06,.16,k))*.6;
        return vec4(mix(vec3(.55,.5,.46)*(.7+.3*fbm(p*7.,3)),vec3(.08,.06,.05),1.-smoothstep(.06,.2,k)),1.); }` },
  { name: 'Pigment clouds (simple)', from: 'Pigment Clouds (Codevember 2022)', blend: 'alpha', glsl: `
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ vec3 q=p*1.6, w=vec3(fbm(q+t*.05,3),fbm(q+5.2-t*.04,3),fbm(q+9.1+t*.03,3)); float d=fbm(q+w*1.8+t*.03,4);
        vec3 c=.5+.5*cos(6.2832*(w.x*1.6+w.y*.7+vec3(0.,.3,.6)+t*.01)); c*=c*1.3; float a=smoothstep(uK.x,uK.x+.34,d)*(.45+.55*pow(max(dot(n,-V),0.),.6));   /* saturated pigment, denser toward the middle */
        gLit=.8; gEm=c*a*.35; return vec4(c,min(a*1.25,.95)); }` },
  { name: 'Glow cube (simple, popping tiles)', from: 'Glow Cube', blend: 'opaque', shape: 'cube', glsl: `
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ vec3 a=abs(toL(n)); vec2 uv=a.x>.5?p.yz:a.y>.5?p.xz:p.xy; vec2 f=fract(uv/.78*5.)-.5; vec3 cid=floor(p/.78*4.999)+.5;
        float pop=smoothstep(uK.x,uK.x+.1,noise(cid*.35+vec3(0.,0.,t*.25)))+step(.995,h31(cid+floor(t*3.))), bev=smoothstep(.5,.42,max(abs(f.x),abs(f.y)));
        gLit=.4; gEm=vec3(.5,.8,1.6)*pop*bev*(1.2+1.5*smoothstep(.35,0.,length(f)))+skyC(reflect(V,n),2.)*fres(n,V,3.)*.6; return vec4(vec3(.02,.025,.035)*bev,1.); }` },
  { name: 'Glass caustics (simple, morphing)', from: 'Glass Caustics (morphing)', blend: 'alpha', morph: true, glsl: `
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ vec3 hue=.5+.5*cos(6.2832*(t*.03+vec3(0.,.33,.67))); float th=max(dot(n,-V),0.);
        vec3 rf=vec3(skyC(refract(V,n,.69),1.).r,skyC(refract(V,n,.68),1.).g,skyC(refract(V,n,.667),1.).b)*mix(vec3(1.),hue,.6+.3*th);
        float F=.04+.96*fres(n,V,5.), cs=pow(max(noise(p*6.+t*.3)*.5+noise(p*13.-t*.2)*.5,0.),4.)*6.; gEm=mix(rf*(1.+cs*hue),skyC(reflect(V,n),0.),F); return vec4(0.,0.,0.,.88); }` },
  { name: 'Tesseract (simple, infinity mirror)', from: 'Tesseract (Codevember)', blend: 'opaque', shape: 'cube', glsl: `
      float e2(vec3 q){ vec3 e=uHalf-abs(q); return e.x+e.y+e.z-min(e.x,min(e.y,e.z))-max(e.x,max(e.y,e.z)); }   /* distance to the nearest edge on the face q lies on */
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ vec3 rd=toL(V), ro=clamp(p,-uHalf*.999,uHalf*.999), acc=vec3(0.); float w=1.;   /* any model is a window into a mirrored box its own size */
        for(int b=0;b<6;b++){ vec3 tx=(sign(rd)*uHalf-ro)/rd; float tt=min(tx.x,min(tx.y,tx.z)); vec3 h=ro+rd*tt; float ed=e2(h);
          acc+=w*(.5+.5*cos(6.2832*(float(b)*.13+t*.05+vec3(0.,.33,.67))))*exp(-ed*ed*1500.)*2.5; vec3 m=1.-step(vec3(tt+1e-4),tx); rd*=1.-2.*m; ro=h; w*=uK.x; }
        float ed0=max(uHalf.x-abs(p.x),max(uHalf.y-abs(p.y),uHalf.z-abs(p.z)))<.01?e2(p):1.; gLit=.3; gEm=acc+vec3(2.4,2.,3.)*exp(-ed0*ed0*2500.)*1.5+skyC(reflect(V,n),1.)*fres(n,V,4.)*.5; return vec4(vec3(.02),1.); }` },
  { name: 'Hollow (simple, cut shells)', from: 'Hollow (Codevember)', blend: 'opaque', twoSided: true, glsl: `
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ bool outer=uSide>.5; vec3 v=vor(p*2.2+3.7);
        if(!outer){ float g=.55+.45*sqrt(max(.4-p.y*.8,0.)); gLit=.2; gEm=vec3(3.2,1.9,.9)*g*uK.x; return vec4(.9,.7,.5,1.); }   /* the lit volume inside, seen through the cuts */
        if(v.x<uK.y) discard;   /* windows cut in the outer shell only */
        float lines=0.; for(int i=0;i<5;i++){ vec3 ax=normalize(vec3(h31(vec3(i,1,1))-.5,h31(vec3(i,2,1))-.5,h31(vec3(i,3,1))-.5)); lines=max(lines,1.-smoothstep(.004,.012,abs(dot(p,ax)))); }   /* sketched construction lines */
        float hatch=step(.5,fract((p.x+p.y)*70.))*.14*(1.-max(dot(n,uSunL),0.)), rim=1.-smoothstep(uK.y,uK.y+.05,v.x);
        gLit=1.; gEm=vec3(2.8,1.6,.7)*rim*.6*uK.x; return vec4(vec3(.9,.89,.86)*(1.-.7*lines)*(1.-hatch),1.); }` },
  { name: 'Fibonacci strands (simple, torus)', from: 'Fibonacci Strands (Generative 2026)', blend: 'opaque', shape: 'torus', glsl: `
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ float u=atan(p.z,p.x); vec2 q=vec2(length(p.xz)-.68,p.y); float v=atan(q.y,q.x), best=-1., ao=1., sid=0., pb=0.;
        for(int L=0;L<4;L++){ float N=(L==0?8.:L==1?13.:L==2?21.:34.)*uK.x, sg=L%2==0?1.:-1., a=(v+sg*(1.+float(L)*.5)*u+t*.04*sg)/6.2832*floor(N+.5), f=2.*fract(a)-1., pr=sqrt(max(1.-f*f,0.)), h=pr*(1.-float(L)*.16);   /* nested layers, wound both ways, in Fibonacci counts */
          if(h>best){ best=h; pb=pr; sid=floor(a)+float(L)*100.; } else ao*=1.-.4*smoothstep(best-.3,best,h); }   /* where strands cross, the lower ones fall into shadow */
        gLit=1.; return vec4(mix(vec3(.93,.89,.82),vec3(.74,.82,.92),fract(sid*.618034))*ao*(.35+.65*pb),1.); }` },
  { name: 'Mirage card (simple, holographic foil)', from: 'Mirage (Codevember), the card only', blend: 'opaque', shape: 'card', sway: true, glsl: `
      vec3 wl(float l){ return clamp(vec3(exp(-pow((l-605.)/48.,2.))+.35*exp(-pow((l-420.)/22.,2.)),exp(-pow((l-545.)/42.,2.)),exp(-pow((l-455.)/34.,2.))),0.,1.); }   /* a wavelength (nm) as a colour */
      float gear(vec2 q,float r,float k,float a){ float an=atan(q.y,q.x), l=length(q); return max(l-r*(1.+.12*smoothstep(-.2,.2,sin(an*k+a))),r*.38-l); }   /* a toothed ring */
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ vec3 ln=toL(n), lv=toL(V); vec2 uv=p.xy/vec2(.62,1.);
        if(uHalf.z<.1&&abs(ln.z)<.5){ gLit=1.; return vec4(.75,.72,.68,1.); }   /* the card's edge */
        bool front=ln.z>0.; vec2 par=lv.xy/max(abs(lv.z),.25); float bd=uK.y, inner=step(max(abs(uv.x),abs(uv.y)),1.-bd);
        vec3 Rf=reflect(lv,ln); float ang=dot(Rf.xy,vec2(.45,.9));
        vec3 foil=wl(430.+260.*fract(ang*1.3+dot(uv,vec2(.35,.6))*.8+length(uv)*.4))*(.6+.4*fres(n,V,1.));   /* the border: a diffraction grating, the colour turns with the tilt */
        if(!front||inner<.5){ float rings=.5+.5*sin(length(uv)*60.-ang*20.); gLit=.4; gEm=foil*(.5+.5*rings)*uK.z; return vec4(.08,.08,.09,1.); }
        float zone=smoothstep(.15,.6,-lv.z), lam=uK.x+120.*ang, h=0.;   /* the hologram: gears at three depths behind the surface, seen with parallax, lit in one band of colour that slides with the angle */
        vec3 holo=vec3(0.);
        for(int k=0;k<3;k++){ float z=.1+.14*float(k); vec2 q=uv*vec2(.62,1.)+par*z; float sp=(k%2==0?1.:-1.)*t*.5;
          float g=min(min(gear(q-vec2(-.18,.32),.2,12.,sp),gear(q-vec2(.17,.02),.16,10.,-sp*1.2+.3)),gear(q-vec2(-.06,-.36),.13,8.,sp*1.5));
          float on=smoothstep(.012,-.004,g); holo+=wl(lam+float(k)*22.)*on*(1.-float(k)*.25); h+=on; }
        float rings=.25+.25*sin(length(uv*vec2(.62,1.))*90.+ang*30.);
        gLit=.25; gEm=(holo*1.6+wl(lam-40.)*rings*.25)*zone*uK.z+foil*.08; return vec4(vec3(.03,.03,.035),1.); }` },
  { name: 'Melt (simple, glossy drips)', from: 'Melt (Codevember)', blend: 'opaque', glsl: `
      float sm(float e,float x){ return smoothstep(e-.012,e+.012,x); }
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ float a=atan(p.z,p.x)*14./6.2832, id=floor(a), fk=fract(a)-.5, y0=.3+.12*noise(vec3(p.xz*2.,1.)), r1=h31(vec3(id,1.,7.)), r2=h31(vec3(id,2.,7.));
        float tip=y0-(.25+.9*r1)*(.55+.45*sin(t*uK.x*(.4+r2)+r2*6.)), w=.2*(.6+.4*r2)*mix(1.,.45,clamp((y0-p.y)/max(y0-tip,.01),0.,1.));   /* drips run down from the coat, thinning, with a bead at the tip */
        float drip=sm(abs(fk),w)*sm(tip,p.y)*sm(p.y,y0), bead=1.-sm(w*1.4+.04,length(vec2(fk*1.3,(p.y-tip)*2.2))), cov=max(max(sm(y0,p.y),drip),bead);
        vec3 R=reflect(V,n); float F=.04+.96*fres(n,V,5.); gLit=1.; gEm=(skyC(R,.4)*mix(.25,1.,F)+uSunC*pow(max(dot(R,uSunL),0.),200.)*2.)*cov*.8;
        return vec4(mix(vec3(.16,.15,.14)*(.7+.3*fbm(p*8.,3)),vec3(.85,.18,.3)*(.75+.25*fbm(p*3.+t*.1,2)),cov),1.); }` },
  { name: 'Tension (simple, clinging water)', from: 'Tension (Codevember)', blend: 'opaque', glsl: `
      vec3 ry(vec3 q,float a){ float c=cos(a), s=sin(a); return vec3(c*q.x+s*q.z,q.y,-s*q.x+c*q.z); }
      float box(vec3 q){ vec3 b=abs(q)-vec3(.4); return length(max(b,0.))+min(max(b.x,max(b.y,b.z)),0.)-.08; }   /* the floating object inside the water */
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ float k=floor(t/3.), ag=fract(t/3.)*3.; vec3 tp=normalize(vec3(sin(k*12.9),cos(k*7.3),sin(k*4.1)));   /* a tap every 3 s rings the water */
        float d=acos(clamp(dot(normalize(p),tp),-1.,1.)), rip=sin(d*28.-ag*9.)*exp(-ag*1.2*uK.x)*exp(-d*1.5); vec3 ln=toL(n); ln=normalize(ln+rip*.15*normalize(cross(ln,vec3(.3,1.,.2))));
        vec3 rr=refract(toL(V),ln,.75), q=p; float tt=0., an=t*.2; bool hit=false;
        for(int i=0;i<28;i++){ q=p+rr*tt; float sd=box(ry(q,an)); if(sd<.003){ hit=true; break; } tt+=sd; if(tt>2.2) break; }
        vec3 L=toL(uSunL), inner=skyC(rr,1.)*vec3(.7,.85,.9);
        if(hit){ vec2 e=vec2(.003,0.); vec3 on=normalize(vec3(box(ry(q+e.xyy,an))-box(ry(q-e.xyy,an)),box(ry(q+e.yxy,an))-box(ry(q-e.yxy,an)),box(ry(q+e.yyx,an))-box(ry(q-e.yyx,an))));
          inner=vec3(.9,.45,.12)*(uSunC*max(dot(on,L),0.)*.8+uAmbS*.6)*vec3(.75,.9,.95); }   /* seen through the water, tinted */
        float F=.03+.97*fres(n,V,5.); gLit=0.; gEm=mix(inner,skyC(reflect(V,n),0.),F)+vec3(.8,.9,1.)*max(rip,0.)*.3+uSunC*pow(max(dot(reflect(V,n),uSunL),0.),300.)*3.; return vec4(0.,0.,0.,1.); }` },
  { name: 'Neural sphere (simple, firing nodes)', from: 'Neural Sphere', blend: 'opaque', twoSided: true, glsl: `
      vec3 toW(vec3 v){ return v+2.*cross(uQ.xyz,cross(uQ.xyz,v)+uQ.w*v); }
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ vec3 ln=toL(n)*(uSide>.5?1.:-1.), q=p*3., i=floor(q), c1=vec3(0.), c2=vec3(0.); float d1=9., d2=9., id=0., id2=0.;
        for(int z=-1;z<=1;z++) for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec3 g=i+vec3(x,y,z), c=g+vec3(h31(g),h31(g+17.3),h31(g+41.9))*.8+.1; c-=ln*dot(c-q,ln); float d=dot(q-c,q-c);   /* nodes laid onto the surface here */
          if(d<d1){ d2=d1; c2=c1; id2=id; d1=d; c1=c; id=h31(g+5.1); } else if(d<d2){ d2=d; c2=c; id2=h31(g+5.1); } }
        vec3 ba=c1-c2; float al=clamp(dot(q-c2,ba)/dot(ba,ba),0.,1.); vec3 lp=c2+ba*al; float nr=.2, lr=.055, nd=sqrt(d1)/nr, ld=length(q-lp)/lr; if(nd>1.&&ld>1.) discard;
        bool isN=nd<=1.; vec3 off=isN?(q-c1)/nr:(q-lp)/lr; float bu=sqrt(max(1.-dot(off,off),0.)); vec3 nw=toW(normalize(ln*bu+off*.9));   /* rounded: a ball or a tube, not a flat disc */
        float f1=pow(max(sin(t*uK.x+id*60.),0.),30.), f2=pow(max(sin(t*uK.x+id2*60.),0.),30.), pulse=isN?0.:f2*smoothstep(.15,0.,abs(al-fract(t*1.5)))+f1*smoothstep(.15,0.,abs(1.-al-fract(t*1.5)));
        vec3 R=reflect(V,nw), alb=isN?vec3(.03,.035,.045):vec3(.2,.24,.3);
        gLit=0.; gEm=alb*(uSunC*max(dot(nw,uSunL),0.)+uAmbS*.6)+skyC(R,1.)*(.06+.94*fres(nw,V,4.))*.7+uSunC*pow(max(dot(R,uSunL),0.),150.)*1.5+vec3(.6,.85,1.6)*((isN?f1*3.:0.)+pulse*2.5); return vec4(0.,0.,0.,1.); }` },
  { name: 'Plasma globe (simple)', from: 'Plasma Globe, Plasma Dome', blend: 'alpha', glsl: `
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ vec3 rd=toL(V), acc=vec3(0.); float tE=max(-2.*dot(p,rd),0.);   /* march the chord through the globe: filaments are zero-crossings of noise over direction, so they radiate from the core */
        for(int i=1;i<=14;i++){ vec3 q=p+rd*tE*float(i)/15.; float r=length(q), f=abs(noise(q/max(r,1e-3)*3.5+vec3(0.,t*.8,t*.3)+r*.6)-.5);
          acc+=vec3(1.,.35,1.6)*exp(-f*f*uK.x*1000.)*smoothstep(.12,.3,r)*(1.2-r)+vec3(1.6,.8,2.)*exp(-r*r*40.)*.15; }
        float c=abs(noise(normalize(p)*3.5+vec3(0.,t*.8,t*.3)+.6)-.5); gEm=acc*.25+vec3(1.4,.6,2.)*exp(-c*c*1800.)*1.5+skyC(reflect(V,n),0.)*fres(n,V,4.)*.5; return vec4(0.,0.,0.,.85); }` },
  { name: 'Bolt (simple, lightning in glass)', from: 'Bolt (Codevember 2026)', blend: 'alpha', glsl: `
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ float s=fract(t/uK.x), ch=smoothstep(0.,.25,s)*(1.-smoothstep(.3,.45,s)), fl=exp(-pow((s-.27)*30.,2.));   /* charge, strike, fade: every 4 s */
        float f1=abs(noise(p*3.+vec3(0.,t*3.,0.))-.5), f2=abs(noise(p*5.-vec3(t*2.,0.,0.))-.5), arc=(exp(-f1*f1*3000.)+exp(-f2*f2*5000.)*.6)*max(ch,.2);
        float F=.04+.96*fres(n,V,5.); gEm=mix(skyC(refract(V,n,.7),1.)*.9,skyC(reflect(V,n),0.),F)+vec3(.6,.7,1.6)*arc*3.+vec3(2.5,2.6,3.)*fl*1.5; return vec4(0.,0.,0.,.8+.2*fl); }` },
  { name: 'Shatter (simple, high-speed burst)', from: 'Shatter — High-Speed Burst', blend: 'opaque', twoSided: true, glsl: `
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ float ph=fract(t*.12*uK.x), op=smoothstep(.15,.85,ph); vec3 v=vor(p*2.6+vec3(0.,0.,floor(t*.12*uK.x)*3.1));   /* pieces open along wandering cracks, then mend for the next burst */
        float cw=.015+op*.22*(.6+.8*fbm(p*5.,2)); if(uSide>.5&&v.y<cw) discard;   /* the cracks, wider as it bursts: you see the filling through them */
        if(uSide<.5){ gLit=.3; gEm=mix(vec3(3.,1.4,.4),vec3(1.2,.25,.06),op)*(1.2-op*.6); return vec4(.9,.6,.3,1.); }
        float edge=1.-smoothstep(cw,cw+.05,v.y); gLit=1.; gEm=vec3(2.,.9,.3)*edge*(1.-op*.5)*1.5+skyC(reflect(V,n),1.)*fres(n,V,4.)*.5;   /* hot torn edges */
        return vec4(mix(vec3(.75,.78,.82),vec3(.5,.55,.6),v.z)*(.85+.15*h31(vec3(v.z*99.))),1.); }` },
  { name: 'Gravity well (simple, lensing void)', from: 'Gravity Well', blend: 'opaque', glsl: `
      vec3 toW2(vec3 v){ return v+2.*cross(uQ.xyz,cross(uQ.xyz,v)+uQ.w*v); }
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ vec3 rd=toL(V); float b=length(cross(p,rd)), rh=.3*uK.x;   /* b: how close the line of sight passes the centre */
        if(b<rh){ gLit=0.; gEm=vec3(0.); return vec4(0.,0.,0.,1.); }   /* the event horizon */
        vec3 c=normalize(-(p-rd*dot(p,rd))); float bend=min(.25*uK.x/(b-rh*.8),2.5); vec3 d=normalize(rd+c*bend);   /* light bent toward the centre: the sky behind is warped into rings */
        vec3 col=skyC(toW2(d),0.)*(1.-exp(-(b-rh)*12.));
        float ty=-p.y/rd.y; if(ty>0.){ vec3 h=p+rd*ty; float r=length(h.xz); if(r>rh*1.4&&r<.95){ float a=atan(h.z,h.x)+t*1.2/r, sw=fbm(vec3(cos(a)*3.,r*9.,sin(a)*3.),3);   /* the accretion swarm, faster near the centre */
          col+=mix(vec3(2.4,.9,.25),vec3(3.,2.,1.2),smoothstep(.6,.2,r))*smoothstep(.45,.8,sw)*smoothstep(.95,.7,r)*1.4; } }
        gLit=0.; gEm=col; return vec4(0.,0.,0.,1.); }` },
  { name: 'Stencil worlds cube (simple)', from: 'Stencil Worlds Cube', blend: 'opaque', shape: 'cube', glsl: `
      vec3 worldC(int w,vec3 d,float t){ float sky=d.y*.5+.5;   /* each face is a window into its own world */
        if(w==0){ float du=.05*sin(d.x*9.+1.)+.03*sin(d.z*17.); return d.y<du-.05?vec3(.85,.6,.32)*(.7+.3*sin(d.x*40.+d.z*20.)):mix(vec3(1.,.75,.45),vec3(.35,.55,.9),sky)+vec3(3.,2.4,1.5)*pow(max(dot(d,normalize(vec3(.4,.25,.8))),0.),200.); }   /* desert */
        if(w==1){ if(d.y<0.){ vec2 s=d.xz/(-d.y+.02); return vec3(.03,.18,.3)*(.8+.4*noise(vec3(s*3.,t)))+vec3(1.)*step(.97,noise(vec3(s*8.,t*2.))); } return mix(vec3(.75,.85,.95),vec3(.2,.45,.85),sky); }   /* ocean */
        if(w==2) return vec3(.01,.01,.03)+vec3(1.)*step(.996,h31(floor(d*300.)))+vec3(.5,.2,.8)*smoothstep(.55,.9,fbm(d*3.,4))*.5;   /* deep space */
        if(w==3){ if(d.y<-.02){ vec2 g=d.xz/(-d.y)*2.+vec2(0.,t); vec2 f=abs(fract(g)-.5); return vec3(.05,0.,.1)+vec3(1.,.2,.9)*smoothstep(.45,.5,max(f.x,f.y))*2.; } return mix(vec3(.9,.2,.5),vec3(.05,.02,.15),sky*1.5)+vec3(2.,1.,.3)*smoothstep(.2,.18,length(d.xy-vec2(0.,.15)))*step(.5,fract(d.y*30.)); }   /* neon grid */
        vec3 v=vor(d*6.); return vec3(.05,.12,.25)*(.5+v.y*3.)+vec3(.4,.8,1.4)*(1.-smoothstep(0.,.05,v.y))*.6; }   /* crystal cave */
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ vec3 ln=toL(n), a=abs(ln); int w=a.x>.5?(ln.x>0.?0:1):a.y>.5?(ln.y>0.?2:2):(ln.z>0.?3:4);
        vec3 col=worldC(w,toL(V),t); vec2 fp=a.x>.5?p.yz:a.y>.5?p.xz:p.xy; float fr=1.-smoothstep(.0,.03,uHalf.x-max(abs(fp.x),abs(fp.y)));   /* a thin frame on the cube's edges */
        gLit=fr; gEm=col*(1.-fr)*uK.x; return vec4(vec3(.15),1.); }` },
];
/* each effect's own controls (after the original examples): shown in the panel only while that effect is on; up to four, passed as uK */
