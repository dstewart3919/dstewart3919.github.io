/* GAME ENGINE — effect object: FX Lab's object effects, shown one at a time on a large floating object (the effect's own model, or a standard sphere, cube or torus).
   ---------------------------------------------------------------------
   HOW TO ADD AN EFFECT   Push one entry onto GE_ORBFX:
       { name, from, blend, glsl }
     name   what the dropdown shows
     from   the FX Lab effect it comes from (for the credits and the index)
     blend  'opaque' (writes depth), 'alpha' (see-through, back faces drawn first), 'add' (pure light: rgb is added as it is, and a is only the density that fog and light shafts see),
            'premul' (gEm is added and a is how much of what is behind it is covered: it can dim the background and add light, like the examples' own compositing)
     pad    optional: draw the mesh this much larger than the object (halos, lensing), with orbRay() to march the effect's own ray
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
/* Fire Orb Shield (new_effects37), shared by the two fire orbs: its flame layers, colour ramp (cool, mid, hot), soot pool, rim, crackles and halo, in the object's own space */
const GE_FOS_GLSL=`
      const vec3 foMid=vec3(1.,.101,.0023), foHot=vec3(1.,.797,.358);
      vec3 foRamp(float t){ t=clamp(t,0.,1.6); return t<.3?mix(vec3(0.),vec3(.198,.0008,0.),t/.3):t<.68?mix(vec3(.198,.0008,0.),foMid,(t-.3)/.38):mix(foMid,foHot,min((t-.68)/.6,1.)); }
      vec3 foFlame(vec3 dir,float seed,float T,float spd){ vec3 fq=dir*vec3(2.6,1.3,2.6)+vec3(seed,-T*spd*.6,seed*.7);
        vec3 w=vec3(noise(fq*.7+vec3(T*.15,0.,0.)),noise(fq*.7+vec3(5.2,T*.11,1.3)),noise(fq*.7+vec3(2.,7.,T*.13)))-.5;
        float n=fbm(fq+w*1.5,4), d=n+.3*(.5-dir.y*.5)-.53, fil=exp(-d*d/.00018), dens=smoothstep(0.,.05,d)+fil*.35; return foRamp(clamp(d*3.,0.,1.5)+fil*.8)*dens*1.3; }
      /* glass = 1: the whole shield (soot, rim, crackles, dark glass); 0: the flame layers alone */
      vec4 foShield(vec3 V,float T,float spd,float Int,float Soot,float Shell,float glass){ vec3 ro,rd; gLit=0.; gEm=vec3(0.); if(!orbRay(V,ro,rd)) return vec4(0.);
        float b=dot(ro,rd), bb=dot(ro,ro), h=b*b-bb+1., dmin=sqrt(max(bb-b*b,0.)), a=0.; vec3 col=vec3(0.);
        if(h>0.){ h=sqrt(h); float t0=max(-b-h,0.), t1=-b+h, trS=1., dt=(t1-t0)/16.; vec3 arc=vec3(0.), nn=normalize(ro+rd*t0);
          if(glass>.5) for(int i=0;i<16;i++){ vec3 q=ro+rd*(t0+dt*(float(i)+.5)); float y=q.y, r=length(q);
            float soot=smoothstep(-.02,-.3,y)*(.55+.6*noise(q*2.4+vec3(0.,T*.25,0.)))*Soot;
            arc+=trS*mix(foMid,foHot,.25)*exp(-pow((y+.04+.03*noise(q*3.+T*.3))/.016,2.))*smoothstep(.84,.95,r)*(1.-smoothstep(.97,1.,r))*smoothstep(.35,-.25,dot(q,-rd)/max(r,1e-4))*dt*2.6;
            trS*=exp(-soot*35.*dt); if(trS<.02) break; }
          vec3 acc=arc*Int*Soot;
          for(int L=0;L<3;L++){ float k=L==1?.8:.97, hk=b*b-bb+k*k; if(hk<=0.) continue; float tk=L==2?-b-sqrt(hk):-b+sqrt(hk); if(tk<=0.) continue;
            vec3 dir=normalize(ro+rd*tk), e=foFlame(dir,float(L)*3.1,T,spd)*Int; if(L==0) acc+=e*trS*1.25; else if(L==1) acc+=e*trS*.5; else acc+=e*.8*pow(1.-max(dot(dir,-rd),0.),2.2); }
          col=acc;
          if(glass>.5){ float nv=max(dot(nn,-rd),0.), fn=fbm(nn*3.64+vec3(0.,-T*spd*1.2,0.),3), rim=(pow(1.-nv,9.)*1.4+pow(1.-nv,3.)*.07)*(.45+.9*smoothstep(.42,.7,fn));
            vec3 Lk=toL(normalize(vec3(-.45,.85,.35))); float rl=max(dot(reflect(rd,nn),Lk),0.), sp=pow(rl,260.)*.32+pow(rl,14.)*.035, ck=0.;
            for(int j=0;j<2;j++){ float ph=T*1.7+float(j)*.5, tw=floor(ph), life=fract(ph); vec3 o=vec3(hash(vec3(tw,float(j),1.)),hash(vec3(tw,float(j),2.)),hash(vec3(tw,float(j),3.)))*20.;
              vec3 cq=nn*2.2+o+.22*(vec3(noise(nn*9.+o),noise(nn*9.+o+5.1),noise(nn*9.+o+9.7))-.5); float l=abs(noise(cq)-.5), lw=fwidth(l)*1.3+1e-4;
              ck+=step(.6,hash(vec3(tw,float(j),4.)))*smoothstep(0.,.04,life)*(1.-smoothstep(.12,.24,life))*(1.-smoothstep(lw*.25,lw*.9,l))*smoothstep(.5,.62,noise(nn*1.3+o.yzx)); }
            col+=vec3(1.,.198,.025)*rim*Shell*Int*.85+vec3(1.,.92,.8)*sp*Shell+vec3(1.,.86,.6)*ck*Int*.75; a=.85-.25*trS; } }   /* the glass dims what is behind it to 15-40% */
        col+=foMid*Int*.06*exp(-max(dmin-1.,0.)/.07)*step(1.,dmin);   /* the halo just outside the glass */
        gEm=col; return vec4(0.,0.,0.,a); }`;
/* Chroma Lightning (new_effects38): its 'Rainbow mix' palette and its bolt: recursive midpoint displacement with forks. Segments [a, b, width scale, intensity, t0, t1];
   o = {chaos, gens, branch, blen, lim}: lim keeps every point inside that radius (the example keeps them above the ground) */
const GE_CL_PAL=[['#3fffe0','#ffe94a'],['#ff3fd0','#ff9a2a'],['#c04dff','#ff5ad8'],['#8cff4a','#fff27a'],['#4ab8ff','#d0f4ff'],['#ff4a7a','#ffd04a']];
function geBolt(a,b,o){ const R=geRnd, add=(x,y)=>[x[0]+y[0],x[1]+y[1],x[2]+y[2]], scl=(x,k)=>[x[0]*k,x[1]*k,x[2]*k], len=x=>Math.hypot(x[0],x[1],x[2]), keep=q=>{ const l=len(q); return l>o.lim?scl(q,o.lim/l):q; };
  let segs=[[a,b,1,1,0,1]], off=o.chaos*len(V3.sub(b,a));
  for(let g=0;g<o.gens;g++){ const ns=[]; for(const [p,q,w,it,t0,t1] of segs){ const d=V3.sub(q,p), l=len(d)||1e-6, pr=V3.nrm(V3.crs(scl(d,1/l),[R()-.5,R()-.5,R()-.5])), m=keep(add(scl(add(p,q),.5),scl(pr,(R()*2-1)*off))), tm=(t0+t1)/2;
      ns.push([p,m,w,it,t0,tm],[m,q,w,it,tm,t1]);
      if(g<o.gens-1&&R()<o.branch*(it>.5?.45:.2)){ const bd=V3.nrm(add(scl(V3.sub(m,p),1/(l*.5)),scl([R()-.5,R()-.5,R()-.5],.9))); ns.push([m,keep(add(m,scl(bd,l*o.blen*(1.5+R()*1.5)))),w*.55,it*.6,tm,Math.min(1,tm+.35)]); } }
    segs=ns; off*=.5; } return segs; }
const GE_ORBFX=[
  { name:'Chrome mirror (static cube map)', from:'FXR reflections (static cube map)', blend:'opaque', glsl:`
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ vec3 R=reflect(V,n); gEm=(R.y>0.?skyC(R,0.):skyC(vec3(R.x,-R.y,R.z),1.)*vec3(.3,.45,.55))*vec3(.94,.96,1.)+uSunC*pow(max(dot(R,uSunL),0.),700.)*10.;   /* below the horizon it sees the sea, which mirrors the sky */ return vec4(0.,0.,0.,1.); }` },
  { name:'Energy shield (hex cells)', from:'Hex Shield Bubble (force field)', blend:'add', glsl:`
      /* ported from Hex Shield Bubble (FF_GLSL, type 0): hex lattice with twinkling cells, Fresnel rim, base glow, pulse, a scan band rising over it, and bolts that strike at random
         points, each lighting the cells near it and sending a ripple round the bubble. Changes: the lattice is laid on from three sides (the original wraps it in latitude and
         longitude, which pinches at the top), and the bolts are timed by a hash instead of being fired from the scene. */
      float ffHexD(vec2 p){ p=abs(p); return max(dot(p,vec2(.5,.8660254)),p.x); }
      vec3 ffHex(vec2 uv){ const vec2 r=vec2(1.,1.7320508), h=r*.5; vec2 a=mod(uv,r)-h, b=mod(uv-h,r)-h; vec2 g=dot(a,a)<dot(b,b)?a:b; return vec3(.5-ffHexD(g),uv-g); }
      vec4 fx(vec3 p,vec3 n,vec3 V,float T){ float PL=1.+.15*sin(T*3.), N=max(floor(uK.x*4.),3.), fr=pow(1.-abs(dot(n,V)),2.5), rip=0., flash=0.;
        if(uK.w>0.){ float i0=floor(T*uK.w); for(int j=0;j<4;j++){ float i=i0-float(j), a=T-(i+.6*h31(vec3(i,3.,1.)))/uK.w; if(a<0.) continue;
          vec3 hp=normalize(vec3(h31(vec3(i,1.,7.)),h31(vec3(i,2.,7.)),h31(vec3(i,4.,7.)))-.5); float d=length(p-hp);
          rip+=exp(-pow((d-a*1.5)/.1,2.))*exp(-a*1.6); flash+=exp(-d*d*66.7)*exp(-a*6.)*2.+exp(-d*3.2)*exp(-a*2.5)*.5; } }
        vec3 w=tri(p); vec2 Q[3]; Q[0]=p.zy; Q[1]=p.xz; Q[2]=p.xy; float pat=0.;
        for(int k=0;k<3;k++){ if(w[k]<.01) continue; vec3 h=ffHex(Q[k]*N/6.2832); float cell=h31(vec3(h.yz,1.+float(k))), tw=.5+.5*sin(T*2.+cell*40.);
          pat+=w[k]*(smoothstep(.07,0.,h.x)*(.45+.55*tw)+smoothstep(.06,.25,h.x)*(flash+rip)*.7+smoothstep(.06,.2,h.x)*step(.93,h31(vec3(h.yz,floor(T*3.)+float(k)*7.)))*.35); }
        float sy=(fract(T*.22)*1.3-.15)*1.8-.8, scan=exp(-pow((p.y-sy)/.144,2.))*uK.z;
        gEm=(vec3(.04,.43,1.)*(.05+fr*uK.y+pat*.8*(.35+fr)+scan)*PL+(rip+flash*1.4)*2.)*(uSide>.5?1.:.45); gLit=0.;   /* the far wall shows through at .45, as in the original */
        return vec4(0.,0.,0.,clamp(fr*uK.y*.5+pat*.6+rip,0.,1.)); }` },
  { name:'Fire orb', from:'Fire Orb Shield (its flame layers, without the glass)', blend:'premul', pad:1.3, glsl:`${GE_FOS_GLSL}
      vec4 fx(vec3 p,vec3 n,vec3 V,float T){ return foShield(V,T,uK.x,uK.y,0.,0.,0.); }` },
  { name:'Vortex shield (ribbons)', from:'Vortex Shield', blend:'premul', pad:1.5, glsl:`
      /* ported from Vortex Shield (new_effects37): four nested shells (each 7.5% smaller), each with ribbons on helices whose phase is broken up by fbm into watery strokes,
         a bright crest on each ribbon, streaks, a Fresnel edge and a denser band at the base; shells composited back to front exactly as the example does
         (each dims what is behind it by 40% of its opacity and adds its light); sparks orbit and climb round it. Changes: the dome becomes the whole sphere (the helices carry on
         below the equator and the base band is mirrored), and the refraction of the background is left out (this pass cannot read the scene behind it). */
      const vec3 vsDeep=vec3(.0097,.0759,1.), vsMid=vec3(.0462,.465,1.), vsCrest=vec3(.812,.966,1.);
      vec4 vsRibbon(vec3 q,float R,float k,vec3 n,vec3 rd,float T){ float y=q.y, el=asin(clamp(y/R,-1.,1.)), az=atan(q.z,q.x);
        vec3 wq=vec3(cos(az),el*1.6,sin(az))*2.2+vec3(0.,-T*.35,k*3.1); float w=fbm(wq+vec3(T*.15,0.,0.),4)-.5;
        float ph=az*uK.z-el*uK.y*uK.z-T*uK.x*(1.+.18*k)+k*1.9+w*uK.w*3., s=.5+.5*sin(ph), band=pow(smoothstep(.35,1.,s),2.2), crest=exp(-pow((s-.95)*12.,2.));
        float streak=.6+.4*noise(vec3(ph*3.,el*24.,k*7.)), fr=pow(1.-abs(dot(n,rd)),2.), base=1.+1.4*exp(-abs(y)*4.5/R), a=clamp((band*streak*(.12+.96*fr)+crest*.35)*base*.7,0.,1.);
        return vec4((mix(vsDeep,vsMid,band*.85)*(.6+.6*fr)+vsCrest*crest*.45+vsMid*w*.1)*.66,a); }
      vec4 fx(vec3 p,vec3 n,vec3 V,float T){ vec3 ro,rd; gLit=0.; gEm=vec3(0.); if(!orbRay(V,ro,rd)) return vec4(0.);
        float b=dot(ro,rd), bb=dot(ro,ro), T0[4], T1[4], M=1.; vec3 P=vec3(0.);
        for(int k=0;k<4;k++){ float Rk=1.-float(k)*.075, h=b*b-bb+Rk*Rk; T0[k]=-1.; T1[k]=-1.; if(h<0.) continue; h=sqrt(h); T0[k]=-b-h; T1[k]=-b+h; }
        for(int pass=0;pass<2;pass++) for(int j=0;j<4;j++){ int k=pass==0?j:3-j; float t=pass==0?T1[k]:T0[k]; if(t<=0.) continue; float Rk=1.-float(k)*.075; vec3 q=ro+rd*t;
          vec4 r=vsRibbon(q,Rk,float(k),q/Rk,rd,T); if(pass==0) r.a*=.55; float m=1.-r.a*.4; P=P*m+r.rgb*r.a; M*=m; }   /* back walls outer to inner, then front walls inner to outer */
        float sg=uK.x<0.?-1.:1.;
        for(int i=0;i<10;i++){ float sd=hash(vec3(float(i),12.9,4.)), ph=fract(T*(.18+.15*sd)+sd), a=T*(1.4+sd)*sg+sd*6.28+ph*3., rr=1.02+.35*ph*ph;
          vec3 sp=vec3(cos(a)*rr,-1.+ph*2.3,sin(a)*rr), ba=-normalize(vec3(-sin(a),.35,cos(a))*sg)*.133, oa=ro-sp, cb=cross(rd,ba);
          float x=clamp(dot(cb,cross(rd,oa))/max(dot(cb,cb),1e-6),0.,1.); vec3 q=sp+ba*x; if(dot(q-ro,rd)<=0.) continue; float dl=length(cross(q-ro,rd));
          P+=(vsCrest*exp(-dl*dl*10890.)*1.92*sin(ph*3.1416)+vsMid*exp(-dl*dl*817.)*.15)*(1.-x); }   /* sparks: a bright streak with a soft glow, fading in and out as they climb */
        gEm=P; return vec4(0.,0.,0.,1.-M); }` },
  { name:'Plasma lightning', from:'Chroma Lightning', blend:'premul', core:1.4, halo:1, glsl:`
      /* ported from Chroma Lightning (new_effects38): the bolts are the example's own (midpoint displacement with forks, re-strikes, its Rainbow mix colours, impact
         flares and sparks, drawn with its core-and-halo ribbon shader); its storm mix becomes arcs between two points of the surface and strikes from the core.
         Its ground pools become the glass: light samples along each live bolt light the inside of the globe with the example's falloff. */
      uniform vec4 uLP[12], uLC[12]; uniform int uNL;
      vec4 fx(vec3 p,vec3 n,vec3 V,float T){ vec3 L=vec3(0.), pn=normalize(p); for(int i=0;i<12;i++){ if(i>=uNL) break; vec3 d=uLP[i].xyz-p; float r2=dot(d,d);
          L+=uLC[i].rgb*uLP[i].w*max(dot(-pn,d),.05)*inversesqrt(r2+1e-5)/(r2*40.+.35); }
        float f=fres(n,V,3.); gLit=0.; gEm=L*.07+vec3(.01,.012,.02)*f; return vec4(0.,0.,0.,.15+.3*f); }`,
    uni(S){ return {uLP:{v4:S.LP||new Float32Array(48)},uLC:{v4:S.LC||new Float32Array(48)},uNL:{i:S.nl||0}}; },
    strips(S,dt,P,K,seg){ const R=geRnd, rate=2.2*K[0], I=1.6*K[1], W=.022*K[2], BO={chaos:.22,gens:6,branch:.45,blen:.55,lim:1.02};
      if(!S.pal){ S.pal=GE_CL_PAL.map(pr=>pr.map(hex2lin)); S.bolts=[]; S.sparks=[]; S.LP=new Float32Array(48); S.LC=new Float32Array(48); }
      const onS=()=>{ const z=R()*2-1, t=R()*6.283, r=Math.sqrt(1-z*z); return [r*Math.cos(t),z,r*Math.sin(t)]; };
      const strike=(a,b)=>{ const c=S.pal[(R()*S.pal.length)|0]; S.bolts.push({a,b,c,segs:geBolt(a,b,BO),age:0,life:.45*(.7+R()*.6),next:0,strikes:3});
        for(let i=0;i<30;i++){ const sp=.5+R()*1.25, v=V3.nrm([b[0]+(R()-.5)*1.6,b[1]+(R()-.5)*1.6,b[2]+(R()-.5)*1.6]); S.sparks.push({p:b.slice(),v:[v[0]*sp,v[1]*sp,v[2]*sp],age:0,life:.3+R()*.6,c:R()<.5?c[1]:[1,1,1]}); } };
      const spawn=()=>{ if(R()<.65){ const a=onS(); let b=onS(); for(let j=0;j<8&&V3.dot(a,b)<-.2;j++) b=onS(); strike(a,b); } else strike([(R()-.5)*.2,(R()-.5)*.2,(R()-.5)*.2],onS()); };
      S.acc=(S.acc||0)+dt*rate; while(S.acc>=1){ S.acc-=1; spawn(); } if(R()<dt*rate) spawn();
      for(const b of S.bolts){ b.age+=dt; b.next-=dt; if(b.strikes>0&&b.next<=0&&b.age<b.life){ b.segs=geBolt(b.a,b.b,BO); b.strikes--; b.next=b.life/4; b.flash=1; } b.flash=(b.flash||1)*Math.exp(-dt*12); }
      S.bolts=S.bolts.filter(b=>b.age<b.life);
      for(const s of S.sparks){ s.age+=dt; s.v[1]-=2.4*dt; s.p=[s.p[0]+s.v[0]*dt,s.p[1]+s.v[1]*dt,s.p[2]+s.v[2]*dt]; } S.sparks=S.sparks.filter(s=>s.age<s.life);
      let nl=0; const mixc=(c,u)=>c[0].map((v,k)=>v+(c[1][k]-v)*u);
      for(const b of S.bolts){ const fl=(.55+.45*R())*Math.pow(1-b.age/b.life,.6)*(1+(b.flash||0)*.8)*I;
        for(const [a,q,w,it,t0,t1] of b.segs) seg(a,q,W*w*(.6+.4*it)*(1+.15*(1-t0)),mixc(b.c,t0),mixc(b.c,t1),fl*it,false);
        const g=b.b, fs=(.35+.4*R())*.2; seg([g[0]*(1-fs*.5),g[1]*(1-fs*.5),g[2]*(1-fs*.5)],[g[0]*(1+fs*1.1),g[1]*(1+fs*1.1),g[2]*(1+fs*1.1)],fs*1.2,b.c[1],b.c[1],fl*.9,true);   /* the flare where it lands */
        const fade=Math.pow(1-b.age/b.life,1.5)*(.55+.45*R())*(1+(b.flash||0));
        for(const u of [1,.6,.25]){ if(nl>=12) break; S.LP.set([b.a[0]+(b.b[0]-b.a[0])*u,b.a[1]+(b.b[1]-b.a[1])*u,b.a[2]+(b.b[2]-b.a[2])*u,fade*I*(u===1?2.2:1)],nl*4); S.LC.set([...mixc(b.c,u),1],nl*4); nl++; } }
      S.nl=nl;
      for(const s of S.sparks){ const k=1-s.age/s.life; seg([s.p[0]-s.v[0]*.025,s.p[1]-s.v[1]*.025,s.p[2]-s.v[2]*.025],s.p,.0045,s.c,[1,1,1],k*2*I,false); } } },
  { name:'Magma (lit crust, glowing cracks)', from:'Lava Flow', blend:'opaque', glsl:`
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ vec3 q=p*3.; float cr=abs(fbm(q+fbm(q*1.7+t*.03,3),4)/.94-.5)*2., crack=1.-smoothstep(0.,.13+.05*sin(t*.7),cr);
        gLit=1.; gEm=mix(vec3(2.4,.5,.05),vec3(3.4,1.7,.4),crack)*crack*(1.4+.5*sin(t*1.3+q.x*2.)); return vec4(vec3(.05,.045,.04)*(.6+.8*fbm(q*5.,3)),1.); }` },
  { name:'Reflect (glossy gradient)', from:'Reflect (Codevember 2022)', blend:'opaque', glsl:`
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ vec3 R=reflect(V,n); float g=toL(n).y*.5+.5; vec3 pal=mix(vec3(.95,.35,.55),vec3(.25,.45,1.),g); pal=mix(pal,vec3(1.,.8,.35),smoothstep(.6,1.,fres(n,V,1.5)));   /* gradient paint under a clear glossy coat */
        float F=.08+.92*fres(n,V,4.); gLit=.7; gEm=skyC(R,.5)*F*1.2+uSunC*pow(max(dot(R,uSunL),0.),400.)*3.; return vec4(pal,1.); }` },
  { name:'Magma (cracked plates)', from:'Magma (Codevember)', blend:'opaque', glsl:`
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ vec3 v=vor(p*uK.w); float crack=1.-smoothstep(0.,uK.x,v.y), pulse=.75+.25*sin(t*uK.y+v.z*6.28);
        gLit=1.; gEm=(mix(vec3(3.,.6,.06),vec3(4.,2.,.5),crack*crack)*crack*1.5+vec3(1.2,.2,.02)*smoothstep(uK.x*2.8,0.,v.y)*.25)*pulse*uK.z;
        return vec4(mix(vec3(.06,.05,.045),vec3(.16,.12,.1),fbm(p*9.,3))*(1.-.5*smoothstep(.2,0.,v.y)),1.); }` },
  { name:'Volumetric light (core through a cage)', from:'Volumetric Light (Codevember 2022)', blend:'opaque', shafts:true, glsl:`
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ float a=atan(p.z,p.x), op=uK.y, slat=smoothstep(.55-op*.45,.7-op*.45,abs(fract(a*1.5/3.14159+t*.04)-.5)*2.), lat=smoothstep(.0,.05,abs(fract(p.y*3.5+.5)-.5)-(.3-op*.25)), gap=slat*lat;
        float core=.85+.15*sin(t*2.3)+.1*noise(p*4.+t);   /* the light inside flickers a little */
        gLit=1.-gap; gEm=vec3(3.6,2.6,1.5)*gap*uK.x*core*(1.+.7*fres(n,V,2.)); return vec4(vec3(.035,.03,.028)*(.7+.3*fbm(p*12.,2)),1.); }` },
  { name:'Glitch art (torus knot)', from:'Glitch Art (Generative 2023)', blend:'opaque', shape:'knot', glsl:`
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ float sl=floor(gl_FragCoord.y/7.), r=h31(vec3(sl,floor(t*6.),1.)); if(r>.94) discard;
        float sh=r>.72?(r-.72)*4.:0.; vec3 b=.5+.5*cos(6.2832*(p.y*.6+t*.1+vec3(0.,.33,.67)));
        vec3 c=vec3(b.r*(.6+.4*sin(p.x*20.+sh*30.)),b.g,b.b*(.6+.4*sin(p.x*20.-sh*30.)))*(.8+.2*step(.5,fract(gl_FragCoord.y*.5)));
        float blk=step(.975,h31(vec3(floor(gl_FragCoord.xy/12.),floor(t*10.)))); gLit=.6; gEm=(vec3(c.r,0.,c.b)*sh*2.+vec3(0.,1.,.8)*blk)*1.5+c*fres(n,V,2.)*.8; return vec4(c,1.); }` },
  { name:'Dissolve (burn to ash)', from:'Dissolve & Burn, Dissolve (Codevember)', blend:'opaque', twoSided:true, glsl:`
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ float th=max(fract(t*uK.x)*2.-1.,0.)*1.35-.15, k=fbm(p*2.5,4)*.55+(p.y*.5+.5)*.45-th; if(k<0.) discard;
        float e=1.-smoothstep(0.,uK.y,k); gLit=1.-e; gEm=mix(vec3(4.,1.2,.2),vec3(5.,3.5,1.5),e*e)*e*2.+vec3(1.,.25,.03)*(1.-smoothstep(.06,.16,k))*.6;
        return vec4(mix(vec3(.55,.5,.46)*(.7+.3*fbm(p*7.,3)),vec3(.08,.06,.05),1.-smoothstep(.06,.2,k)),1.); }` },
  { name:"Will-o'-the-wisp", from:"Will-o'-the-wisp (Codevember 2022)", blend:'add', glsl:`
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ float h=p.y*.5+.5, f=fbm(vec3(p.x*2.,p.y*2.-t*1.6,p.z*2.)+fbm(p*3.+t*.5,2)*.6,4), core=pow(max(dot(n,-V),0.),2.);
        float fl=smoothstep(.38,.8,f+(1.-h)*.45-.2)*core, sp=step(.985,h31(floor(p*30.+vec3(0.,-t*4.,0.))))*core;
        gEm=mix(vec3(.1,.45,1.6),vec3(.9,1.9,2.4),fl*fl)*fl*1.1+vec3(1.2,2.,2.6)*sp*1.6; return vec4(0.,0.,0.,clamp(max(fl,sp),0.,1.)); }` },
  { name:'Pigment clouds', from:'Pigment Clouds (Codevember 2022)', blend:'alpha', glsl:`
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ vec3 q=p*1.6, w=vec3(fbm(q+t*.05,3),fbm(q+5.2-t*.04,3),fbm(q+9.1+t*.03,3)); float d=fbm(q+w*1.8+t*.03,4);
        vec3 c=.5+.5*cos(6.2832*(w.x*1.6+w.y*.7+vec3(0.,.3,.6)+t*.01)); c*=c*1.3; float a=smoothstep(uK.x,uK.x+.34,d)*(.45+.55*pow(max(dot(n,-V),0.),.6));   /* saturated pigment, denser toward the middle */
        gLit=.8; gEm=c*a*.35; return vec4(c,min(a*1.25,.95)); }` },
  { name:'Glow cube (popping tiles)', from:'Glow Cube', blend:'opaque', shape:'cube', glsl:`
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ vec3 a=abs(toL(n)); vec2 uv=a.x>.5?p.yz:a.y>.5?p.xz:p.xy; vec2 f=fract(uv/.78*5.)-.5; vec3 cid=floor(p/.78*4.999)+.5;
        float pop=smoothstep(uK.x,uK.x+.1,noise(cid*.35+vec3(0.,0.,t*.25)))+step(.995,h31(cid+floor(t*3.))), bev=smoothstep(.5,.42,max(abs(f.x),abs(f.y)));
        gLit=.4; gEm=vec3(.5,.8,1.6)*pop*bev*(1.2+1.5*smoothstep(.35,0.,length(f)))+skyC(reflect(V,n),2.)*fres(n,V,3.)*.6; return vec4(vec3(.02,.025,.035)*bev,1.); }` },
  { name:'Glass caustics (morphing)', from:'Glass Caustics (morphing)', blend:'alpha', morph:true, glsl:`
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ vec3 hue=.5+.5*cos(6.2832*(t*.03+vec3(0.,.33,.67))); float th=max(dot(n,-V),0.);
        vec3 rf=vec3(skyC(refract(V,n,.69),1.).r,skyC(refract(V,n,.68),1.).g,skyC(refract(V,n,.667),1.).b)*mix(vec3(1.),hue,.6+.3*th);
        float F=.04+.96*fres(n,V,5.), cs=pow(max(noise(p*6.+t*.3)*.5+noise(p*13.-t*.2)*.5,0.),4.)*6.; gEm=mix(rf*(1.+cs*hue),skyC(reflect(V,n),0.),F); return vec4(0.,0.,0.,.88); }` },
  { name:'Tesseract (infinity mirror)', from:'Tesseract (Codevember)', blend:'opaque', shape:'cube', glsl:`
      float e2(vec3 q){ vec3 e=uHalf-abs(q); return e.x+e.y+e.z-min(e.x,min(e.y,e.z))-max(e.x,max(e.y,e.z)); }   /* distance to the nearest edge on the face q lies on */
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ vec3 rd=toL(V), ro=clamp(p,-uHalf*.999,uHalf*.999), acc=vec3(0.); float w=1.;   /* any model is a window into a mirrored box its own size */
        for(int b=0;b<6;b++){ vec3 tx=(sign(rd)*uHalf-ro)/rd; float tt=min(tx.x,min(tx.y,tx.z)); vec3 h=ro+rd*tt; float ed=e2(h);
          acc+=w*(.5+.5*cos(6.2832*(float(b)*.13+t*.05+vec3(0.,.33,.67))))*exp(-ed*ed*1500.)*2.5; vec3 m=1.-step(vec3(tt+1e-4),tx); rd*=1.-2.*m; ro=h; w*=uK.x; }
        float ed0=max(uHalf.x-abs(p.x),max(uHalf.y-abs(p.y),uHalf.z-abs(p.z)))<.01?e2(p):1.; gLit=.3; gEm=acc+vec3(2.4,2.,3.)*exp(-ed0*ed0*2500.)*1.5+skyC(reflect(V,n),1.)*fres(n,V,4.)*.5; return vec4(vec3(.02),1.); }` },
  { name:'Hollow (cut shells)', from:'Hollow (Codevember)', blend:'opaque', twoSided:true, glsl:`
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ bool outer=uSide>.5; vec3 v=vor(p*2.2+3.7);
        if(!outer){ float g=.55+.45*sqrt(max(.4-p.y*.8,0.)); gLit=.2; gEm=vec3(3.2,1.9,.9)*g*uK.x; return vec4(.9,.7,.5,1.); }   /* the lit volume inside, seen through the cuts */
        if(v.x<uK.y) discard;   /* windows cut in the outer shell only */
        float lines=0.; for(int i=0;i<5;i++){ vec3 ax=normalize(vec3(h31(vec3(i,1,1))-.5,h31(vec3(i,2,1))-.5,h31(vec3(i,3,1))-.5)); lines=max(lines,1.-smoothstep(.004,.012,abs(dot(p,ax)))); }   /* sketched construction lines */
        float hatch=step(.5,fract((p.x+p.y)*70.))*.14*(1.-max(dot(n,uSunL),0.)), rim=1.-smoothstep(uK.y,uK.y+.05,v.x);
        gLit=1.; gEm=vec3(2.8,1.6,.7)*rim*.6*uK.x; return vec4(vec3(.9,.89,.86)*(1.-.7*lines)*(1.-hatch),1.); }` },
  { name:'Fibonacci strands (torus)', from:'Fibonacci Strands (Generative 2026)', blend:'opaque', shape:'torus', glsl:`
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ float u=atan(p.z,p.x); vec2 q=vec2(length(p.xz)-.68,p.y); float v=atan(q.y,q.x), best=-1., ao=1., sid=0., pb=0.;
        for(int L=0;L<4;L++){ float N=(L==0?8.:L==1?13.:L==2?21.:34.)*uK.x, sg=L%2==0?1.:-1., a=(v+sg*(1.+float(L)*.5)*u+t*.04*sg)/6.2832*floor(N+.5), f=2.*fract(a)-1., pr=sqrt(max(1.-f*f,0.)), h=pr*(1.-float(L)*.16);   /* nested layers, wound both ways, in Fibonacci counts */
          if(h>best){ best=h; pb=pr; sid=floor(a)+float(L)*100.; } else ao*=1.-.4*smoothstep(best-.3,best,h); }   /* where strands cross, the lower ones fall into shadow */
        gLit=1.; return vec4(mix(vec3(.93,.89,.82),vec3(.74,.82,.92),fract(sid*.618034))*ao*(.35+.65*pb),1.); }` },
  { name:'Mirage card (holographic foil)', from:'Mirage (Codevember), the card only', blend:'opaque', shape:'card', sway:true, glsl:`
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
  { name:'Melt (glossy drips)', from:'Melt (Codevember)', blend:'opaque', glsl:`
      float sm(float e,float x){ return smoothstep(e-.012,e+.012,x); }
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ float a=atan(p.z,p.x)*14./6.2832, id=floor(a), fk=fract(a)-.5, y0=.3+.12*noise(vec3(p.xz*2.,1.)), r1=h31(vec3(id,1.,7.)), r2=h31(vec3(id,2.,7.));
        float tip=y0-(.25+.9*r1)*(.55+.45*sin(t*uK.x*(.4+r2)+r2*6.)), w=.2*(.6+.4*r2)*mix(1.,.45,clamp((y0-p.y)/max(y0-tip,.01),0.,1.));   /* drips run down from the coat, thinning, with a bead at the tip */
        float drip=sm(abs(fk),w)*sm(tip,p.y)*sm(p.y,y0), bead=1.-sm(w*1.4+.04,length(vec2(fk*1.3,(p.y-tip)*2.2))), cov=max(max(sm(y0,p.y),drip),bead);
        vec3 R=reflect(V,n); float F=.04+.96*fres(n,V,5.); gLit=1.; gEm=(skyC(R,.4)*mix(.25,1.,F)+uSunC*pow(max(dot(R,uSunL),0.),200.)*2.)*cov*.8;
        return vec4(mix(vec3(.16,.15,.14)*(.7+.3*fbm(p*8.,3)),vec3(.85,.18,.3)*(.75+.25*fbm(p*3.+t*.1,2)),cov),1.); }` },
  { name:'Tension (clinging water)', from:'Tension (Codevember)', blend:'opaque', glsl:`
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
  { name:'Neural sphere (firing nodes)', from:'Neural Sphere', blend:'opaque', twoSided:true, glsl:`
      vec3 toW(vec3 v){ return v+2.*cross(uQ.xyz,cross(uQ.xyz,v)+uQ.w*v); }
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ vec3 ln=toL(n)*(uSide>.5?1.:-1.), q=p*3., i=floor(q), c1=vec3(0.), c2=vec3(0.); float d1=9., d2=9., id=0., id2=0.;
        for(int z=-1;z<=1;z++) for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec3 g=i+vec3(x,y,z), c=g+vec3(h31(g),h31(g+17.3),h31(g+41.9))*.8+.1; c-=ln*dot(c-q,ln); float d=dot(q-c,q-c);   /* nodes laid onto the surface here */
          if(d<d1){ d2=d1; c2=c1; id2=id; d1=d; c1=c; id=h31(g+5.1); } else if(d<d2){ d2=d; c2=c; id2=h31(g+5.1); } }
        vec3 ba=c1-c2; float al=clamp(dot(q-c2,ba)/dot(ba,ba),0.,1.); vec3 lp=c2+ba*al; float nr=.2, lr=.055, nd=sqrt(d1)/nr, ld=length(q-lp)/lr; if(nd>1.&&ld>1.) discard;
        bool isN=nd<=1.; vec3 off=isN?(q-c1)/nr:(q-lp)/lr; float bu=sqrt(max(1.-dot(off,off),0.)); vec3 nw=toW(normalize(ln*bu+off*.9));   /* rounded: a ball or a tube, not a flat disc */
        float f1=pow(max(sin(t*uK.x+id*60.),0.),30.), f2=pow(max(sin(t*uK.x+id2*60.),0.),30.), pulse=isN?0.:f2*smoothstep(.15,0.,abs(al-fract(t*1.5)))+f1*smoothstep(.15,0.,abs(1.-al-fract(t*1.5)));
        vec3 R=reflect(V,nw), alb=isN?vec3(.03,.035,.045):vec3(.2,.24,.3);
        gLit=0.; gEm=alb*(uSunC*max(dot(nw,uSunL),0.)+uAmbS*.6)+skyC(R,1.)*(.06+.94*fres(nw,V,4.))*.7+uSunC*pow(max(dot(R,uSunL),0.),150.)*1.5+vec3(.6,.85,1.6)*((isN?f1*3.:0.)+pulse*2.5); return vec4(0.,0.,0.,1.); }` },
  { name:'Bolt (lightning in glass)', from:'Bolt (Codevember 2026)', blend:'alpha', glsl:`
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ float s=fract(t/uK.x), ch=smoothstep(0.,.25,s)*(1.-smoothstep(.3,.45,s)), fl=exp(-pow((s-.27)*30.,2.));   /* charge, strike, fade: every 4 s */
        float f1=abs(noise(p*3.+vec3(0.,t*3.,0.))-.5), f2=abs(noise(p*5.-vec3(t*2.,0.,0.))-.5), arc=(exp(-f1*f1*3000.)+exp(-f2*f2*5000.)*.6)*max(ch,.2);
        float F=.04+.96*fres(n,V,5.); gEm=mix(skyC(refract(V,n,.7),1.)*.9,skyC(reflect(V,n),0.),F)+vec3(.6,.7,1.6)*arc*3.+vec3(2.5,2.6,3.)*fl*1.5; return vec4(0.,0.,0.,.8+.2*fl); }` },
  { name:'Plasma globe', from:'Plasma Globe, Plasma Dome', blend:'alpha', glsl:`
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ vec3 rd=toL(V), acc=vec3(0.); float tE=max(-2.*dot(p,rd),0.);   /* march the chord through the globe: filaments are zero-crossings of noise over direction, so they radiate from the core */
        for(int i=1;i<=14;i++){ vec3 q=p+rd*tE*float(i)/15.; float r=length(q), f=abs(noise(q/max(r,1e-3)*3.5+vec3(0.,t*.8,t*.3)+r*.6)-.5);
          acc+=vec3(1.,.35,1.6)*exp(-f*f*uK.x*1000.)*smoothstep(.12,.3,r)*(1.2-r)+vec3(1.6,.8,2.)*exp(-r*r*40.)*.15; }
        float c=abs(noise(normalize(p)*3.5+vec3(0.,t*.8,t*.3)+.6)-.5); gEm=acc*.25+vec3(1.4,.6,2.)*exp(-c*c*1800.)*1.5+skyC(reflect(V,n),0.)*fres(n,V,4.)*.5; return vec4(0.,0.,0.,.85); }` },
  { name:'Fire orb shield (flames in glass)', from:'Fire Orb Shield', blend:'premul', pad:1.3, glsl:`${GE_FOS_GLSL}
      /* ported from Fire Orb Shield: three flame layers seen through the glass (the back wall, an inner shell and the front at grazing angles), a dark soot pool in the
         lower half with a glowing line where it meets the flames, the glass rim flickering with the flames, a key-light highlight, crackles that race over the glass,
         and a halo. Left out: the floor, its smoke ring, the embers and the cast and burn-out cycle, which belong to the example's stage. */
      vec4 fx(vec3 p,vec3 n,vec3 V,float T){ return foShield(V,T,uK.x,uK.y,uK.z,uK.w,1.); }` },
  { name:'Shatter (high-speed burst)', from:'Shatter — High-Speed Burst', blend:'opaque', twoSided:true, glsl:`
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ float ph=fract(t*.12*uK.x), op=smoothstep(.15,.85,ph); vec3 v=vor(p*2.6+vec3(0.,0.,floor(t*.12*uK.x)*3.1));   /* pieces open along wandering cracks, then mend for the next burst */
        float cw=.015+op*.22*(.6+.8*fbm(p*5.,2)); if(uSide>.5&&v.y<cw) discard;   /* the cracks, wider as it bursts: you see the filling through them */
        if(uSide<.5){ gLit=.3; gEm=mix(vec3(3.,1.4,.4),vec3(1.2,.25,.06),op)*(1.2-op*.6); return vec4(.9,.6,.3,1.); }
        float edge=1.-smoothstep(cw,cw+.05,v.y); gLit=1.; gEm=vec3(2.,.9,.3)*edge*(1.-op*.5)*1.5+skyC(reflect(V,n),1.)*fres(n,V,4.)*.5;   /* hot torn edges */
        return vec4(mix(vec3(.75,.78,.82),vec3(.5,.55,.6),v.z)*(.85+.15*h31(vec3(v.z*99.))),1.); }` },
  { name:'Gravity well (lensing void)', from:'Gravity Well', blend:'opaque', glsl:`
      vec3 toW2(vec3 v){ return v+2.*cross(uQ.xyz,cross(uQ.xyz,v)+uQ.w*v); }
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ vec3 rd=toL(V); float b=length(cross(p,rd)), rh=.3*uK.x;   /* b: how close the line of sight passes the centre */
        if(b<rh){ gLit=0.; gEm=vec3(0.); return vec4(0.,0.,0.,1.); }   /* the event horizon */
        vec3 c=normalize(-(p-rd*dot(p,rd))); float bend=min(.25*uK.x/(b-rh*.8),2.5); vec3 d=normalize(rd+c*bend);   /* light bent toward the centre: the sky behind is warped into rings */
        vec3 col=skyC(toW2(d),0.)*(1.-exp(-(b-rh)*12.));
        float ty=-p.y/rd.y; if(ty>0.){ vec3 h=p+rd*ty; float r=length(h.xz); if(r>rh*1.4&&r<.95){ float a=atan(h.z,h.x)+t*1.2/r, sw=fbm(vec3(cos(a)*3.,r*9.,sin(a)*3.),3);   /* the accretion swarm, faster near the centre */
          col+=mix(vec3(2.4,.9,.25),vec3(3.,2.,1.2),smoothstep(.6,.2,r))*smoothstep(.45,.8,sw)*smoothstep(.95,.7,r)*1.4; } }
        gLit=0.; gEm=col; return vec4(0.,0.,0.,1.); }` },
  { name:'Stencil worlds cube', from:'Stencil Worlds Cube', blend:'opaque', shape:'cube', glsl:`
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
const GE_ORBCTL={
  'Plasma lightning':{ plRate:[1,0,4,.05,'Lightning: strikes (\u00d7)'], plInt:[1,0,3,.05,'Lightning: intensity (\u00d7)'], plWidth:[1,.3,3,.05,'Lightning: width (\u00d7)'] },
  'Vortex shield (ribbons)':{ vsSpin:[1.1,-4,4,.05,'Vortex: spin'], vsTwist:[2.2,0,6,.05,'Vortex: twist'], vsBands:[3,1,7,1,'Vortex: ribbons'], vsWarp:[1.2,0,3,.05,'Vortex: turbulence'] },
  'Fire orb':{ foSpeed:[1.5,0,5,.05,'Fire orb: flame speed'], foHeat:[1.45,0,6,.05,'Fire orb: fire intensity'] },
  'Energy shield (hex cells)':{ esScale:[5,1,12,.1,'Shield: pattern scale'], esRim:[1.2,0,6,.05,'Shield: rim'], esScan:[.5,0,3,.05,'Shield: scan band'], esRate:[1.5,0,8,.1,'Shield: impacts per second'] },
  'Magma (cracked plates)':{ mgCrack:[.09,.02,.3,.005,'Magma: crack width'], mgPulse:[1.6,0,6,.1,'Magma: pulse speed'], mgGlow:[1.5,0,4,.05,'Magma: crack glow'], mgSize:[3.2,1,8,.1,'Magma: plate count'] },
  'Volumetric light (core through a cage)':{ vlGlow:[1.6,0,5,.05,'Light: core brightness'], vlOpen:[.5,0,1,.01,'Light: cage openness'], vlShaft:[.45,0,3,.05,'Light: shaft strength'], vlLen:[.7,.1,1.5,.05,'Light: shaft length'] },
  'Dissolve (burn to ash)':{ dsSpeed:[.06,.01,.3,.005,'Dissolve: cycles per second'], dsEdge:[.06,.01,.2,.005,'Dissolve: burning edge width'] },
  'Plasma globe':{ pgSharp:[1.8,.3,5,.05,'Plasma: filament sharpness'] },
  'Bolt (lightning in glass)':{ btEvery:[4,1,12,.5,'Bolt: strike every (s)'] },
  'Glow cube (popping tiles)':{ gcPop:[.6,.3,.9,.01,'Glow cube: how few tiles pop'] },
  'Tesseract (infinity mirror)':{ tsFade:[.7,.3,.95,.01,'Tesseract: mirror reflectivity'] },
  'Neural sphere (firing nodes)':{ nsRate:[.8,.1,4,.05,'Neural: firing rate'] },
  'Fire orb shield (flames in glass)':{ fsSpeed:[1.5,0,5,.05,'Fire shield: flame speed'], fsHeat:[1.45,0,6,.05,'Fire shield: fire intensity'], fsSoot:[1,0,2,.01,'Fire shield: soot pool'], fsRim:[1,0,3,.05,'Fire shield: glass rim'] },
  'Shatter (high-speed burst)':{ shRate:[1,.2,3,.05,'Shatter: bursts per cycle (\u00d7)'] },
  'Gravity well (lensing void)':{ gwMass:[1,.3,2,.05,'Gravity well: mass'] },
  'Stencil worlds cube':{ swBright:[1,.2,2,.05,'Stencil cube: world brightness'] },
  'Hollow (cut shells)':{ hwGlow:[1,0,3,.05,'Hollow: inner light'], hwCut:[.32,.1,.6,.01,'Hollow: window size'] },
  'Fibonacci strands (torus)':{ fbCount:[1,.5,2,.05,'Fibonacci: strand count (\u00d7)'] },
  'Mirage card (holographic foil)':{ mgNm:[575,500,640,1,'Mirage: hologram colour (nm)'], mgBorder:[.08,.02,.2,.005,'Mirage: border'], mgBright:[1,.2,2,.05,'Mirage: brightness'] },
  'Melt (glossy drips)':{ mtSpeed:[1,0,4,.05,'Melt: drip speed'] },
  'Tension (clinging water)':{ tnDamp:[1,.2,3,.05,'Tension: how fast the ringing settles'] },
  'Pigment clouds':{ pcDens:[.28,0,.6,.01,'Pigment: thinness'] } };
{ const G=GameEngine.schema['Effect object'];
  G.orbColA={type:'color',v:'#ffffff',label:'Glow colour (tints the light)'}; G.orbColB={type:'color',v:'#ffffff',label:'Surface colour (tints the material)'}; G.orbSpeed=[1,0,4,.05,'Effect speed (×)']; G.orbDay=[3,0,12,.1,'Glow boost in daylight (the examples are lit for a dark scene)'];
  for(const E of GE_ORBFX){ const C=GE_ORBCTL[E.name]; if(!C) continue; E.ctl=Object.keys(C); for(const k of E.ctl){ const d=C[k]; G[k]={v:d[0],min:d[1],max:d[2],step:d[3],label:d[4],when:P=>P.orbFx===E.name}; } } }
GameEngine.schema['Effect object'].orbFx.options=[GE_ORBFX_OFF,...GE_ORBFX.map(e=>e.name)];
/* the effect object, a system of its own (v130): its state is the system's; the engine's old names read and write through to it (Predator.part) */
Predator.part('effects',{fields:['orbS','orbCT','orbG','orbLast','orbET','orbA','_pm'],methods:{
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
    return G.progs[i]=geProgram(GE_HEAD+`in vec3 vW,vN,vL; layout(location=0) out vec4 o0; ${GE_COMMON} uniform samplerCube uSkyCube; uniform float uOrbT,uOpaque,uGlow,uSide,uAOnly,uAdd,uDayB,uPre,uRad,uPad; uniform vec3 uC; uniform vec4 uQ,uK; uniform vec3 uHalf,uCA,uCB;   /* uK: the effect's own controls; uCA / uCB: glow and surface colour */ vec3 gEm=vec3(0.); float gLit=0.;
      vec3 skyC(vec3 d,float lod){ return textureLod(uSkyCube,d,lod).rgb; }
      float fres(vec3 n,vec3 V,float p){ return pow(1.-max(dot(n,-V),0.),p); }
      vec3 tri(vec3 p){ vec3 w=pow(abs(p),vec3(6.)); return w/(w.x+w.y+w.z); }
      vec3 toL(vec3 v){ vec3 q=-uQ.xyz; return v+2.*cross(q,cross(q,v)+uQ.w*v); }
      vec3 orbEye(){ return toL(uEye-uC)/uRad; }   /* the camera in the object's own space (the object's radius = 1) */
      /* for effects that march their own ray: the ray in the object's own space. False on the wall that should draw nothing: the far wall while the camera is outside the
         (padded) mesh, the near wall while it is inside, so the whole ray is handled once. */
      bool orbRay(vec3 V,out vec3 ro,out vec3 rd){ ro=orbEye(); rd=normalize(toL(V)); bool inside=dot(ro,ro)<uPad*uPad; return (uSide>.5)!=inside; }
      float h31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }   /* no sine: the sine hash falls apart on many phone GPUs */
      vec3 vor(vec3 p){ vec3 i=floor(p), f=fract(p); float d1=8., d2=8., id=0.;
        for(int z=-1;z<=1;z++) for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec3 g=vec3(x,y,z), r=g+vec3(h31(i+g),h31(i+g+17.3),h31(i+g+41.9))-f; float d=dot(r,r); if(d<d1){ d2=d1; d1=d; id=h31(i+g+5.1); } else if(d<d2) d2=d; }
        return vec3(sqrt(d1),sqrt(d2)-sqrt(d1),id); }
      float hexEdge(vec2 uv){ vec2 r=vec2(1.,1.7320508), h=r*.5, a=mod(uv,r)-h, b=mod(uv-h,r)-h, g=dot(a,a)<dot(b,b)?a:b; g=abs(g); return .5-max(dot(g,normalize(r)),g.x); }
      ${GE_ORBFX[i].glsl}
      void main(){ vec3 n=normalize(vN); float dist=length(vW-uEye); vec3 V=(vW-uEye)/dist; bool nearWall=dot(n,V)<0.;
        /* which wall this is comes from the shape's own outward normal, not from triangle winding: uSide 1 = the wall facing us, 0 = the far wall seen from inside (normal turned to face us) */
        if(nearWall!=(uSide>.5)) discard; if(!nearWall) n=-n; vec4 c=fx(vL,n,V,uOrbT); vec3 col=gEm*uGlow*uCA*(1.+uDayB*dot(uAmbS,vec3(.2126,.7152,.0722)));   /* glows are boosted by how bright the sky is: none at night */
        if(gLit>0.){ int ci; float sh=geShadow(vW,n,ci); col+=c.rgb*uCB*(uSunC*max(dot(n,uSunL),0.)*sh+geSpot(vW,n)+mix(uAmbG,uAmbS,n.y*.5+.5))*gLit; }
        if(uAOnly>.5){ o0=vec4(0.,0.,0.,c.a>.35?min(dist,4.9e4):6.5e4); return; }   /* distance-only pass for see-through effects */
        vec3 fc=geFog(col*uExp,V,dist); if(uAdd>.5) fc-=geFog(vec3(0.),V,dist); else if(uPre>.5) fc-=(1.-c.a)*geFog(vec3(0.),V,dist);   /* premultiplied: the light it adds, plus fog only over what it covers */   /* light that is added: only what the fog lets through, no second helping of fog */
        o0=vec4(fc,uOpaque>.5?min(dist,4.9e4):c.a); }`,`#version 300 es
      precision highp float; layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; uniform mat4 uVP; uniform vec3 uC; uniform float uRad,uMorph,uPad; uniform vec4 uQ; ${GE_BEND} out vec3 vW,vN,vL;
      vec3 rot(vec4 q,vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
      void main(){ vec3 l=aP, nn=aN;
        if(uMorph>0.){ vec3 a=abs(aP); float m=max(a.x,max(a.y,a.z)); l=mix(aP,aP/m*.8,uMorph); vec3 cn=a.x>=a.y&&a.x>=a.z?vec3(sign(aP.x),0.,0.):a.y>=a.z?vec3(0.,sign(aP.y),0.):vec3(0.,0.,sign(aP.z)); nn=normalize(mix(aN,cn,uMorph*uMorph)); }   /* the sphere eased into a cube */
        l*=uPad; vL=l; vW=uC+rot(uQ,l)*uRad;   /* uPad > 1: the mesh is drawn larger than the object, for halos and lensing outside its edge */ vN=rot(uQ,nn); gl_Position=uVP*vec4(geBend(vW),1.); }`); },
  /* drawn after the water, into the finished scene: see-through effects then sit over whatever is behind them, sea included */
  orbDraw(P,U){ const o=this.G.orb, i=GE_ORBFX.findIndex(e=>e.name===P.orbFx); if(!o||i<0) return; if(this.orbLast!==P.orbFx){ if(this.orbLast!==undefined&&P.orbShape!==GE_ORB_SHAPES[0]){ P.orbShape=GE_ORB_SHAPES[0]; if(typeof refresh==='function'){ refresh(['orbShape']); save(); } } this.orbLast=P.orbFx; }   /* a new effect starts on its own model */
    const E=GE_ORBFX[i], ET=(this.orbET=(this.orbET||0)+(this.G.lastDt||.016)*(P.orbSpeed??1)), sk=['','sphere','cube','torus'][Math.max(0,GE_ORB_SHAPES.indexOf(P.orbShape))]||E.shape||'sphere', G=this.G.orbShape(sk), pr=this.G.orbProg(i), sp=P.orbSpin??1, T=this.G.time||0;
    const a=(this.orbA=(this.orbA||0)+(this.G.lastDt||.016)*.07*sp)*1, opq=E.blend==='opaque', yaw=E.sway?a*.3+.7*Math.sin(T*.4):a, tl=E.sway?.3*Math.sin(T*.7):0,
      cy=Math.cos(yaw*.5), sy=Math.sin(yaw*.5), cx=Math.cos(tl*.5), sx=Math.sin(tl*.5), q=[cy*sx,sy*cx,-sy*sx,cy*cx];   /* turn about up, then (the card) a tilt about its own x */
    const K=(E.ctl||[]).map(k=>+(P[k]??GE_ORBCTL[E.name][k][0])); while(K.length<4) K.push(1);
    const S=E.strips?(this.orbS&&this.orbS.E===E?this.orbS:(this.orbS={E,segs:[]})):null;   /* effects made of lines (bolts, strands): the entry makes segments in the object's own space each frame */
    if(S){ S.segs.length=0; E.strips(S,Math.min(this.G.lastDt||.016,.1)*(P.orbSpeed??1),P,K,(a,b,w,ca,cb,al,fl)=>S.segs.push([a,b,w,ca,cb,al,fl])); }
    geUse(pr,{...U,uC:o.c,uRad:o.s,uQ:q,uOrbT:ET,uK:K,uCA:hex2lin(P.orbColA||'#ffffff'),uCB:hex2lin(P.orbColB||'#ffffff'),uOpaque:opq?1:0,uAdd:E.blend==='add'?1:0,uPre:E.blend==='premul'?1:0,uPad:E.pad||1,uDayB:P.orbDay??3,uGlow:P.orbGlow??1,uMorph:E.morph&&sk==='sphere'?.5-.5*Math.cos(T*.35):0,uHalf:{cube:[.78,.78,.78],card:[.62,1,.025],torus:[.98,.3,.98],knot:[.9,.3,.9]}[sk]||[1,1,1],...(E.uni&&S?E.uni(S,P,K):{})});   /* uHalf: the model's half-size, for effects that need its box */ FXR.refl.bindCube(pr,'uSkyCube',this.G.sky.tex,12); gl.activeTexture(gl.TEXTURE0);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.bindVertexArray(G.vao);
    gl.disable(gl.CULL_FACE); const side=v=>gl.uniform1f(pr.u.uSide,v);
    if(opq){ gl.disable(gl.BLEND); gl.depthMask(true); if(E.twoSided){ side(0); gl.drawElements(gl.TRIANGLES,G.count,gl.UNSIGNED_SHORT,0); } side(1); gl.drawElements(gl.TRIANGLES,G.count,gl.UNSIGNED_SHORT,0); }   /* with holes, the inside wall first */
    else { gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFuncSeparate(E.blend==='add'||E.blend==='premul'?gl.ONE:gl.SRC_ALPHA,E.blend==='add'?gl.ONE:gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE); gl.uniform1f(pr.u.uAOnly,0);
      side(0); gl.drawElements(gl.TRIANGLES,G.count,gl.UNSIGNED_SHORT,0); side(1); gl.drawElements(gl.TRIANGLES,G.count,gl.UNSIGNED_SHORT,0); gl.colorMask(false,false,false,true); gl.blendEquation(gl.MIN); gl.uniform1f(pr.u.uAOnly,1); gl.drawElements(gl.TRIANGLES,G.count,gl.UNSIGNED_SHORT,0); gl.uniform1f(pr.u.uAOnly,0); gl.blendEquation(gl.FUNC_ADD); gl.colorMask(true,true,true,true);
      gl.disable(gl.BLEND); gl.depthMask(true); }   /* inside of the far wall first, then the near wall; then, where the effect is dense, its distance (kept if nearer), so fog and light shafts treat it as the near object it is */
    if(S&&S.segs.length) this.G.orbStrips(S.segs,o,q,U,P,E);
    gl.disable(gl.CULL_FACE); gl.bindVertexArray(quadVAO); },
  /* glowing strips, after Chroma Lightning's ribbons: each segment becomes a quad facing the camera, shaded with the example's core-and-halo profile and added to the scene
     through the fog. Segments [a, b, half-width, colour at a, colour at b, intensity, flare] are in the object's own space (radius 1) and turn with it. One draw. */
  orbStrips(segs,o,q,U,P,E){ const G=this.orbG, n=Math.min(segs.length,4000);
    if(!G.st){ const vao=gl.createVertexArray(); gl.bindVertexArray(vao); const mk=(loc,size)=>{ const b=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,b); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc,size,gl.FLOAT,false,0,0); return b; };
      G.st={vao,pb:mk(0,3),nb:mk(1,3),cb:mk(2,4),P:new Float32Array(24000*3),N:new Float32Array(24000*3),C:new Float32Array(24000*4),
        prog:geProgram(GE_HEAD+`in vec3 vN,vW; in vec4 vC; layout(location=0) out vec4 o0; ${GE_COMMON} uniform float uCore,uHalo,uDayB,uGlow; uniform vec3 uCA;
          void main(){ float u=abs(vN.x), halo=(exp(-u*u*2.2)-.11)*uHalo*1.1, core=exp(-u*u*45.)*uCore; vec3 c=vC.rgb*max(halo,0.)+mix(vC.rgb,vec3(1.),.55)*core;
            c*=vC.a*(vN.z>1.5?exp(-vN.y*vN.y*3.):1.)*uGlow*uCA*(1.+uDayB*dot(uAmbS,vec3(.2126,.7152,.0722))); float dist=length(vW-uEye); vec3 V=(vW-uEye)/dist;
            o0=vec4(geFog(c*uExp,V,dist)-geFog(vec3(0.),V,dist),0.); }`,`#version 300 es
          precision highp float; layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aC; uniform mat4 uVP; ${GE_BEND} out vec3 vN,vW; out vec4 vC;
          void main(){ vN=aN; vC=aC; vW=aP; gl_Position=uVP*vec4(geBend(aP),1.); }`)}; gl.bindVertexArray(quadVAO); }
    const T=G.st, Pa=T.P, Na=T.N, Ca=T.C, eye=U.uEye, R=o.s, c=o.c, x=q, w4=q[3];
    const W=l=>{ const u=[x[1]*l[2]-x[2]*l[1]+w4*l[0],x[2]*l[0]-x[0]*l[2]+w4*l[1],x[0]*l[1]-x[1]*l[0]+w4*l[2]]; return [c[0]+(l[0]+2*(x[1]*u[2]-x[2]*u[1]))*R,c[1]+(l[1]+2*(x[2]*u[0]-x[0]*u[2]))*R,c[2]+(l[2]+2*(x[0]*u[1]-x[1]*u[0]))*R]; };
    let k=0; for(let i=0;i<n;i++){ const sg=segs[i], a=W(sg[0]), b=W(sg[1]), d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]], m=[eye[0]-(a[0]+b[0])*.5,eye[1]-(a[1]+b[1])*.5,eye[2]-(a[2]+b[2])*.5];
      let s=[d[1]*m[2]-d[2]*m[1],d[2]*m[0]-d[0]*m[2],d[0]*m[1]-d[1]*m[0]]; const f=sg[2]*R/(Math.hypot(s[0],s[1],s[2])||1); s=[s[0]*f,s[1]*f,s[2]*f];
      const A0=[a[0]-s[0],a[1]-s[1],a[2]-s[2]], A1=[a[0]+s[0],a[1]+s[1],a[2]+s[2]], B0=[b[0]-s[0],b[1]-s[1],b[2]-s[2]], B1=[b[0]+s[0],b[1]+s[1],b[2]+s[2]], ca=sg[3], cb=sg[4], al=sg[5], fl=sg[6]?2:1;
      for(const [pp,uu,cc,vv] of [[A0,-1,ca,-1],[A1,1,ca,-1],[B1,1,cb,1],[A0,-1,ca,-1],[B1,1,cb,1],[B0,-1,cb,1]]){ Pa.set(pp,k*3); Na[k*3]=uu; Na[k*3+1]=vv; Na[k*3+2]=fl; Ca[k*4]=cc[0]; Ca[k*4+1]=cc[1]; Ca[k*4+2]=cc[2]; Ca[k*4+3]=al; k++; } }
    gl.bindVertexArray(T.vao); gl.bindBuffer(gl.ARRAY_BUFFER,T.pb); gl.bufferData(gl.ARRAY_BUFFER,Pa.subarray(0,k*3),gl.DYNAMIC_DRAW); gl.bindBuffer(gl.ARRAY_BUFFER,T.nb); gl.bufferData(gl.ARRAY_BUFFER,Na.subarray(0,k*3),gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER,T.cb); gl.bufferData(gl.ARRAY_BUFFER,Ca.subarray(0,k*4),gl.DYNAMIC_DRAW);
    geUse(T.prog,{...U,uCore:E.core??1.4,uHalo:E.halo??1,uDayB:P.orbDay??3,uGlow:P.orbGlow??1,uCA:hex2lin(P.orbColA||'#ffffff')});
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(false); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE,gl.ONE,gl.ZERO,gl.ONE);
    gl.drawArrays(gl.TRIANGLES,0,k); gl.disable(gl.BLEND); gl.depthMask(true); },
  orbNext(P,d){ const L=GE_ORBFX.map(e=>e.name), i=L.indexOf(P.orbFx); P.orbFx=L[((i<0?-1:i)+d+L.length)%L.length]; if(typeof refresh==='function'){ refresh(['orbFx']); save(); } },
  orbTick(dt,P){ if(P.orbCycle>0&&P.orbFx!==GE_ORBFX_OFF){ this.orbCT=(this.orbCT||0)+dt; if(this.orbCT>=P.orbCycle){ this.orbCT=0; this.G.orbNext(P,1); } }
    /* once per browser: give saved settings the bloom and god rays the engine now ships with (new visitors get them from the defaults) */
    if(!this._pm){ this._pm=1; try{ if(!localStorage.getItem('ge_post_v63')){ localStorage.setItem('ge_post_v63','1'); const S=state.game_engine.post; S.bloom=Math.max(S.bloom,.5); S.bloomThresh=Math.min(S.bloomThresh,1.35); if(!(S.rays>0)){ S.rays=.15; S.raySamples=40; } refresh(['bloom','bloomThresh','rays','raySamples'],'post.'); save(); } }catch(e){} } }
}});
CREDITS[0][1].push(['Game Engine effect viewer','Surface versions of FX Lab effects (energy shield, Fire Orb Shield, Vortex Shield, Chroma Lightning, Lava Flow, Magma, Reflect, Volumetric Light, Glitch Art, Dissolve, Will-o\'-the-wisp, Pigment Clouds, Glow Cube, Glass Caustics, Tesseract, Hollow, Fibonacci Strands, the Mirage card, Melt, Tension, Neural Sphere, Bolt, Plasma Globe, Fire Orb Shield, Shatter, Gravity Well, Stencil Worlds Cube) and a static cube-map mirror, shown one at a time on shared floating shapes (sphere, cube, card, torus, knot). Written for FX Lab; inspired by the original examples, no code copied from the Codevember sources.','','Game Engine']);
Predator.step('effects','effect object',function(dt,t,P){ this.orbTick(dt,P); },90);
Predator.keep('effects',['orbET','orbA','orbCT','orbS']);
Predator.freshIf('effects',function(){ this.orbET=0; this.orbA=0; this.orbCT=0; this.orbS=null; });
