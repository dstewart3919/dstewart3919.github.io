/* Predator Engine · the effect object: the effects themselves (GE_ORBFX), one recipe each (effects/orbfx_list.js, split out of effects/ge_orbfx.js in v136; the build joins the files in manifest order, so the code runs exactly as before) */
const GE_ORBFX = [
  { name: 'Chrome mirror (static cube map)', from: 'FXR reflections (static cube map)', blend: 'opaque', glsl: `
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ vec3 R=reflect(V,n); gEm=(R.y>0.?skyC(R,0.):skyC(vec3(R.x,-R.y,R.z),1.)*vec3(.3,.45,.55))*vec3(.94,.96,1.)+uSunC*pow(max(dot(R,uSunL),0.),700.)*10.;   /* below the horizon it sees the sea, which mirrors the sky */ return vec4(0.,0.,0.,1.); }` },
  { name: 'Energy shield (hex cells)', from: 'Hex Shield Bubble (force field)', blend: 'add', glsl: `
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
  { name: 'Fire orb', from: 'Fire Orb Shield (its flame layers, without the glass)', blend: 'premul', pad: 1.3, glsl: `${GE_FOS_GLSL}
      vec4 fx(vec3 p,vec3 n,vec3 V,float T){ return foShield(V,T,uK.x,uK.y,0.,0.,0.); }` },
  { name: 'Vortex shield (ribbons)', from: 'Vortex Shield', blend: 'premul', pad: 1.5, glsl: `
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
  { name: 'Plasma lightning', from: 'Chroma Lightning', blend: 'premul', core: 1.4, halo: 1, glsl: `
      /* ported from Chroma Lightning (new_effects38): the bolts are the example's own (midpoint displacement with forks, re-strikes, its Rainbow mix colours, impact
         flares and sparks, drawn with its core-and-halo ribbon shader); its storm mix becomes arcs between two points of the surface and strikes from the core.
         Its ground pools become the glass: light samples along each live bolt light the inside of the globe with the example's falloff. */
      uniform vec4 uLP[12], uLC[12]; uniform int uNL;
      vec4 fx(vec3 p,vec3 n,vec3 V,float T){ vec3 L=vec3(0.), pn=normalize(p); for(int i=0;i<12;i++){ if(i>=uNL) break; vec3 d=uLP[i].xyz-p; float r2=dot(d,d);
          L+=uLC[i].rgb*uLP[i].w*max(dot(-pn,d),.05)*inversesqrt(r2+1e-5)/(r2*40.+.35); }
        float f=fres(n,V,3.); gLit=0.; gEm=L*.07+vec3(.01,.012,.02)*f; return vec4(0.,0.,0.,.15+.3*f); }`,
    uni(S) {
      return { uLP: { v4: S.LP || new Float32Array(48) }, uLC: { v4: S.LC || new Float32Array(48) }, uNL: { i: S.nl || 0 } };
    },
    strips(S, dt, P, K, seg) {
      const R = geRnd, rate = 2.2 * K[0], I = 1.6 * K[1], W = .022 * K[2], BO = { chaos: .22, gens: 6, branch: .45, blen: .55, lim: 1.02 };
      if (!S.pal) {
        S.pal = GE_CL_PAL.map(pr => pr.map(hex2lin));
        S.bolts = [];
        S.sparks = [];
        S.LP = new Float32Array(48);
        S.LC = new Float32Array(48);
      }
      const onS = () => {
        const z = R() * 2 - 1, t = R() * 6.283, r = Math.sqrt(1 - z * z);
        return [r * Math.cos(t), z, r * Math.sin(t)];
      };
      const strike = (a, b) => {
        const c = S.pal[(R() * S.pal.length) | 0];
        S.bolts.push({ a, b, c, segs: geBolt(a, b, BO), age: 0, life: .45 * (.7 + R() * .6), next: 0, strikes: 3 });
        for (let i = 0; i < 30; i++) {
          const sp = .5 + R() * 1.25, v = V3.nrm([b[0] + (R() - .5) * 1.6, b[1] + (R() - .5) * 1.6, b[2] + (R() - .5) * 1.6]);
          S.sparks.push({ p: b.slice(), v: [v[0] * sp, v[1] * sp, v[2] * sp], age: 0, life: .3 + R() * .6, c: R() < .5 ? c[1] : [1, 1, 1] });
        }
      };
      const spawn = () => {
        if (R() < .65) {
          const a = onS();
          let b = onS();
          for (let j = 0; j < 8 && V3.dot(a, b) < -.2; j++)
            b = onS();
          strike(a, b);
        }
        else
          strike([(R() - .5) * .2, (R() - .5) * .2, (R() - .5) * .2], onS());
      };
      S.acc = (S.acc || 0) + dt * rate;
      while (S.acc >= 1) {
        S.acc -= 1;
        spawn();
      }
      if (R() < dt * rate)
        spawn();
      for (const b of S.bolts) {
        b.age += dt;
        b.next -= dt;
        if (b.strikes > 0 && b.next <= 0 && b.age < b.life) {
          b.segs = geBolt(b.a, b.b, BO);
          b.strikes--;
          b.next = b.life / 4;
          b.flash = 1;
        }
        b.flash = (b.flash || 1) * Math.exp(-dt * 12);
      }
      S.bolts = S.bolts.filter(b => b.age < b.life);
      for (const s of S.sparks) {
        s.age += dt;
        s.v[1] -= 2.4 * dt;
        s.p = [s.p[0] + s.v[0] * dt, s.p[1] + s.v[1] * dt, s.p[2] + s.v[2] * dt];
      }
      S.sparks = S.sparks.filter(s => s.age < s.life);
      let nl = 0;
      const mixc = (c, u) => c[0].map((v, k) => v + (c[1][k] - v) * u);
      for (const b of S.bolts) {
        const fl = (.55 + .45 * R()) * Math.pow(1 - b.age / b.life, .6) * (1 + (b.flash || 0) * .8) * I;
        for (const [a, q, w, it, t0, t1] of b.segs)
          seg(a, q, W * w * (.6 + .4 * it) * (1 + .15 * (1 - t0)), mixc(b.c, t0), mixc(b.c, t1), fl * it, false);
        const g = b.b, fs = (.35 + .4 * R()) * .2;
        seg([g[0] * (1 - fs * .5), g[1] * (1 - fs * .5), g[2] * (1 - fs * .5)], [g[0] * (1 + fs * 1.1), g[1] * (1 + fs * 1.1), g[2] * (1 + fs * 1.1)], fs * 1.2, b.c[1], b.c[1], fl * .9, true); /* the flare where it lands */
        const fade = Math.pow(1 - b.age / b.life, 1.5) * (.55 + .45 * R()) * (1 + (b.flash || 0));
        for (const u of [1, .6, .25]) {
          if (nl >= 12)
            break;
          S.LP.set([b.a[0] + (b.b[0] - b.a[0]) * u, b.a[1] + (b.b[1] - b.a[1]) * u, b.a[2] + (b.b[2] - b.a[2]) * u, fade * I * (u === 1 ? 2.2 : 1)], nl * 4);
          S.LC.set([...mixc(b.c, u), 1], nl * 4);
          nl++;
        }
      }
      S.nl = nl;
      for (const s of S.sparks) {
        const k = 1 - s.age / s.life;
        seg([s.p[0] - s.v[0] * .025, s.p[1] - s.v[1] * .025, s.p[2] - s.v[2] * .025], s.p, .0045, s.c, [1, 1, 1], k * 2 * I, false);
      }
    } },
  { name: 'Magma (lit crust, glowing cracks)', from: 'Lava Flow', blend: 'opaque', glsl: `
      /* ported from Lava Flow (new_effects30, LAVA_GLSL lava()): its crust is Voronoi plates carried by the flow, read twice at two phases of the flow and cross-faded (the
         flow-map trick), cracks between plates glowing, a temperature that decides where the crust has set, its three-colour heat ramp, and bubbles that swell and pop in the
         molten parts. On the object there is no fluid simulation: the flow turns round the vertical axis and the temperature is slow noise. uK: crust, flow, heat, plates */
      vec3 lvRamp(float x){ x=clamp(x,0.,1.); vec3 cl=vec3(.042,.002,.0006), md=vec3(1.,.1,.005), ht=vec3(1.,.89,.43); return x<.5?mix(cl,md,x*2.):mix(md,ht,(x-.5)*2.); }
      vec3 lvTurn(vec3 p,float a){ float c=cos(a), s=sin(a); return vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z); }
      vec4 lvCrust(vec3 p){ vec3 v=vor(p*uK.w); return vec4(1.-smoothstep(0.,.08,v.y),fbm(p*uK.w*3.+v.z*9.,2),v.z,0.); }
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ float sp=.06*uK.y, fa=fract(t*sp), wa=1.-abs(1.-2.*fa);
        vec4 ca=lvCrust(lvTurn(p,fa*1.4)), cb=lvCrust(lvTurn(p,fract(fa+.5)*1.4+3.)), cr=mix(cb,ca,wa);
        float T=clamp(fbm(p*1.4+vec3(0.,t*.03,0.),4)*1.6-.55,0.,1.), crust=clamp((.75-T)*1.8*uK.x+(cr.z-.5)*.4,0.,1.), heat=uK.z, solid=crust*(1.-cr.x);
        vec3 molten=lvRamp(.45+T*.6)*heat*(1.2+.4*cr.y), plate=vec3(.05,.035,.03)*(.6+.8*cr.y);
        vec3 em=molten*(1.-solid)+lvRamp(.3)*.12*heat*solid+lvRamp(.6+T*.4)*cr.x*crust*heat*1.4;
        vec3 b=vor(lvTurn(p,fa*1.4)*9.); float ph=fract(t*.45+b.z*7.), br=.12+.25*ph;
        em+=lvRamp(1.)*(smoothstep(br,br-.05,b.x)*step(ph,.9)*(1.-crust)*.6+exp(-pow((b.x-br-.04)/.02,2.))*step(.9,ph)*2.)*heat*T;   /* bubbles swell, then pop in a bright ring */
        gLit=solid; gEm=em*.7; return vec4(plate,1.); }` },
  { name: 'Reflect (glossy gradient)', from: 'Reflect (Codevember 2022)', blend: 'premul', glsl: `
      /* ported from Reflect (new_effects53, codevember-2022/3/main.js): a clear glossy torus knot (radius .5, tube .075, p=2 q=3) cut by a plane through the centre, its other
         half drawn as the mirror image across that plane, the plane turning to a new random direction every 10 s (eased in-out) while both halves take new colours from the
         sketch's 'natural2' palette. Folding space across the plane is the same picture as the sketch's two clipped meshes, so it is ray-marched here.
         uK: seconds per new mirror, spin speed, self shadow, reflections */
      const vec3 rfPal[7]=vec3[7](vec3(.937,.125,.024),vec3(.208,0.,0.),vec3(.631,.067,.016),vec3(.929,.349,.063),vec3(.945,.71,.18),vec3(.482,.337,.078),vec3(.969,.945,.675));
      vec3 rfGrad(float x){ float f=clamp(x,0.,1.)*6.9993; int a=int(f), b=min(a+1,6); return pow(mix(rfPal[a],rfPal[b],fract(f)),vec3(2.2)); }   /* GradientLinear.getAt */
      vec3 rfRnd(float c){ return normalize(vec3(h31(vec3(c,1.,2.)),h31(vec3(c,5.,9.)),h31(vec3(c,7.,3.)))*2.-1.+1e-3); }
      vec3 rfW(vec3 v){ return v+2.*cross(uQ.xyz,cross(uQ.xyz,v)+uQ.w*v); }   /* object space to world */
      vec3 rfPl, rfOff; mat3 rfM;
      float rfKnot(vec3 q){ float r=length(q.xy), a=atan(q.y,q.x), d=9.; vec2 w=vec2(r-.5,q.z);
        for(int k=0;k<2;k++){ float b=1.5*(a+6.2832*float(k)); d=min(d,length(w-.25*vec2(cos(b),sin(b)))); } return d-.075; }   /* the knot passes each angle twice (p=2) */
      float rfMap(vec3 p,out float side){ side=dot(p,rfPl)>=0.?0.:1.; if(side>.5) p=reflect(p,rfPl); return rfKnot((p/.8-rfOff)*rfM)*.8*.7; }
      vec4 fx(vec3 p,vec3 n,vec3 V,float T){ vec3 ro,rd; gLit=0.; gEm=vec3(0.); if(!orbRay(V,ro,rd)) return vec4(0.);
        float b=dot(ro,rd), h=b*b-dot(ro,ro)+1.; if(h<0.) return vec4(0.); h=sqrt(h); float t=max(-b-h,0.), t1=-b+h;
        float cy=T/max(uK.x,.5), ci=floor(cy), f=fract(cy), e=f<.5?2.*f*f:1.-.5*(2.-2.*f)*(2.-2.*f);
        rfPl=normalize(mix(rfRnd(ci),rfRnd(ci+1.),e)+1e-4); float S=T*uK.y; rfOff=vec3(cos(S),cos(S/1.1),cos(S/.9))*.25;
        vec3 a=vec3(S/.9,S,S/.8), c=cos(a), s=sin(a); rfM=mat3(1.,0.,0.,0.,c.x,s.x,0.,-s.x,c.x)*mat3(c.y,0.,-s.y,0.,1.,0.,s.y,0.,c.y)*mat3(c.z,s.z,0.,-s.z,c.z,0.,0.,0.,1.);   /* three.js Euler XYZ */
        vec3 cA=mix(rfGrad(h31(vec3(ci,3.,1.))),rfGrad(h31(vec3(ci+1.,3.,1.))),e), cB=mix(rfGrad(h31(vec3(ci,8.,4.))),rfGrad(h31(vec3(ci+1.,8.,4.))),e);
        float side=0., s2; bool hit=false;
        for(int i=0;i<80;i++){ float d=rfMap(ro+rd*t,side); if(d<.0012){ hit=true; break; } t+=d; if(t>t1) break; }
        if(!hit) return vec4(0.);
        vec3 q=ro+rd*t; vec2 k=vec2(.0015,0.); float d0=rfMap(q,s2);
        vec3 nl=normalize(vec3(rfMap(q+k.xyy,s2),rfMap(q+k.yxy,s2),rfMap(q+k.yyx,s2))-d0);
        vec3 Ls=toL(uSunL); float sh=1., st=.02;
        for(int i=0;i<24;i++){ float d=rfMap(q+nl*.004+Ls*st,s2); sh=min(sh,12.*d/st); st+=clamp(d,.015,.12); if(sh<.01||st>2.2) break; }   /* soft shadow of the knot on itself */
        sh=mix(1.,clamp(sh,0.,1.),uK.z);
        vec3 nW=rfW(nl), vd=rfW(rd), R=reflect(vd,nW), wp=uC+rfW(q)*uRad; int cc; float es=geShadow(wp,nW,cc)*sh;
        float F=.04+.96*pow(1.-max(dot(nW,-vd),0.),5.);   /* roughness 0, metalness 0: a clear coat over the colour */
        vec3 col=side>.5?cB:cA, dif=col*(uSunC*max(dot(nW,uSunL),0.)*es+geSpot(wp,nW)+mix(uAmbG,uAmbS,nW.y*.5+.5)), spec=(skyC(R,0.)*F+uSunC*pow(max(dot(R,uSunL),0.),700.)*es*6.)*uK.w;
        gEm=(dif*(1.-F)+spec)/(1.+uDayB*dot(uAmbS,vec3(.2126,.7152,.0722)));   /* a lit surface, so take back the glow boost the wrapper adds */
        return vec4(0.,0.,0.,1.); }` },
  { name: 'Magma (cracked plates)', from: 'Magma (Codevember #23), its Cracked Plates style', blend: 'opaque', glsl: `
      /* ported from Magma's Cracked Plates style (new_effects50: the MagmaTextureBaker 'uStyle == 0' branch and createMagmaMaterial): angular basalt slabs, each tilted its
         own way, parted by hairline cracks that open into wide lava rivers with crust rafts floating in them; a deep red at the fissure walls rising to a hot core, its
         blackbody ramp, blue-black basalt with the rim scorched, and the lava's flowing skin. Here the plates drift with slow noise instead of the sketch's fluid sim, and the
         slab tilt bends the lighting normal instead of a baked height map. uK: crust, flow, heat, scale */
      vec3 mpW(vec3 v){ return v+2.*cross(uQ.xyz,cross(uQ.xyz,v)+uQ.w*v); }
      vec3 mpVor(vec3 x,out vec3 rc){ vec3 i=floor(x), f=fract(x), r1=vec3(0.), r2=vec3(1.); float d1=8., d2=8., id=0.;
        for(int z=-1;z<=1;z++) for(int y=-1;y<=1;y++) for(int k=-1;k<=1;k++){ vec3 g=vec3(k,y,z), r=g+vec3(h31(i+g),h31(i+g+17.3),h31(i+g+41.9))-f; float d=dot(r,r);
          if(d<d1){ d2=d1; r2=r1; d1=d; r1=r; id=h31(i+g+5.1); } else if(d<d2){ d2=d; r2=r; } }
        rc=r1; return vec3(dot(.5*(r1+r2),normalize(r2-r1+1e-5)),0.,id); }   /* distance to the cell's edge, its centre, its id (voronoi3D) */
      vec3 mpBB(float t){ float x=clamp(t,0.,1.38); vec3 c=mix(vec3(0.),vec3(.25,.006,0.),smoothstep(.05,.22,x)); c=mix(c,vec3(1.3,.11,0.),smoothstep(.2,.46,x));
        c=mix(c,vec3(3.,1.28,0.),smoothstep(.44,.72,x)); c=mix(c,vec3(7.,3.8,.18),smoothstep(.66,.96,x)); return mix(c,vec3(16.,11.,2.6),smoothstep(.96,1.32,x)); }   /* blackbody() */
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ float fl=uK.y; vec3 ad=p+vec3(sin(t*.11+p.y*2.1),sin(t*.09+p.z*1.7),sin(t*.13+p.x*1.9))*.06*fl, q=ad*uK.w*2.;
        vec3 jag=vec3(fbm(q*1.3,3),fbm(q*1.3+4.1,3),fbm(q*1.3+8.7,3))*.2-.1, rc, rs, r3;
        vec3 v1=mpVor(q+jag,rc), v2=mpVor(q*2.7+jag*1.2+vec3(2.3,6.7,4.1),rs);
        float open=smoothstep(-.25,.45,fbm(q*.55+3.3,3)*2.-1.), gap=mix(.075,.014,uK.x)*(.35+1.2*open+2.6*open*open*open);   /* hairlines over most of the rock, wide rivers where it opens up */
        float across=clamp(1.-v1.x/gap,0.,1.), bevel=smoothstep(gap*.7,gap+.045,v1.x), shoulder=pow(bevel,.45);
        float subCrack=(1.-smoothstep(0.,.014,v2.x))*bevel, subGlow=smoothstep(.1,.5,fbm(q*1.7+9.1,3)*2.-1.);
        vec3 v3=mpVor(q*6.+jag*2.+vec3(5.1,1.7,8.3),r3); float raft=smoothstep(.035,.075,v3.x)*smoothstep(.45,.85,open)*smoothstep(.2,.55,across)*step(.35,fract(v3.z*5.7));
        float wall=smoothstep(gap*.75,gap*1.05+.006,v1.x), crust=clamp(max(wall*(1.-subCrack*.5*subGlow),raft),0.,1.), molten=1.-crust;   /* the lava fills the gap; the bevel beyond it is the slab's shoulder (shading only) */
        float heat=(.34+.5*pow(across,2.5))*step(.001,across)+(1.-bevel)*.1+subCrack*subGlow*.4; heat+=(1.-smoothstep(0.,gap*.35,v1.x))*(.3+.35*open); heat*=1.-raft;
        float pid=mix(v1.z,v3.z,raft), hue=fbm(ad*3.+vec3(0.,-t*.12*fl,t*.05),3), skin=smoothstep(.5,.15,hue)*molten;   /* the lava's flowing skin */
        float temp=heat*mix(.58,mix(.28,1.38,hue),molten)*(1.-skin*.55); temp=max(temp,smoothstep(0.,.5,molten)*.45*(1.-skin*.5));
        temp+=smoothstep(.7,1.05,heat)*(.45+.5*hue)*molten*(1.-skin); temp*=mix(.32,1.24,uK.z);
        vec3 tilt=normalize(vec3(h31(vec3(v1.z*91.7,1.,2.)),h31(vec3(v1.z*13.1,3.,5.)),h31(vec3(v1.z*47.3,7.,1.)))-.5), tw=mpW(tilt);
        vec3 nn=normalize(n+(tw-n*dot(tw,n))*.45*shoulder*crust+(mpW(rs)-n*dot(mpW(rs),n))*.12*subCrack);   /* each slab tilted its own way */
        float crest=smoothstep(.55,.92,.6+(v1.z-.5)*.16+dot(rc,tilt)*.2)*crust*.8;
        vec3 alb=vec3(.011,.013,.018)*3.*(.72+.56*pid)+vec3(.054,.051,.051)*crest; alb*=mix(1.,.75,smoothstep(.16,.62,heat)*crust); alb=mix(alb,vec3(.012,.004,.002),molten);
        int cc; float sh=geShadow(vW,nn,cc); vec3 L=uSunL, Rr=reflect(V,nn);
        vec3 lit=alb*(uSunC*max(dot(nn,L),0.)*sh+geSpot(vW,nn)+mix(uAmbG,uAmbS,nn.y*.5+.5))+(uSunC*pow(max(dot(Rr,L),0.),40.)*sh*.12+skyC(Rr,3.)*.03)*crust;
        vec3 em=mpBB(temp)*.55+vec3(1.2,.2,.01)*smoothstep(.1,.65,heat)*crust*uK.z*.5*shoulder;   /* lava light on the crack walls */
        gLit=0.; gEm=em+lit/(1.+uDayB*dot(uAmbS,vec3(.2126,.7152,.0722))); return vec4(alb,1.); }` },
  { name: 'Volumetric light (core through a cage)', from: 'Volumetric Light (Codevember 2022 #1)', blend: 'premul', glsl: `
      /* ported from Volumetric Light (new_effects53, codevember-2022/1): a torus or one of its seven torus knots (radius 1, tube .4; torus tube .5), its surface the
         sketch's animated cells (Worley over the knot's own uv, 4 cells, red green and blue each drifting at their own speed, raised to the 4th power, times 2) darkened by
         a studio matcap raised to a power; the glow round it is the sketch's radial blur of the bare cell colours, gathered here along the ray through the air around it.
         uK: shape (0 torus, 1-7 knots), matcap power, glow, brightness */
      vec2 vlH(vec2 p){ return vec2(h31(vec3(p,1.)),h31(vec3(p,7.))); }
      float vlCell(vec2 p){ float d=1e9; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 tp=floor(p)+vec2(x,y), r=p-tp-vlH(mod(tp,4.)); d=min(d,dot(r,r)); } return sqrt(d); }   /* Cells(), tiling */
      vec3 vlCol(vec2 uv,float t){ vec3 c=.5+.5*vec3(vlCell((uv+.9*t)*4.),vlCell((uv+1.1*t)*4.),vlCell((uv+.8*t)*4.)); return 2.*pow(c,vec3(4.)); }
      vec3 vlW(vec3 v){ return v+2.*cross(uQ.xyz,cross(uQ.xyz,v)+uQ.w*v); }
      float vlP, vlQ, vlA, vlR; mat3 vlM;
      float vlMap(vec3 x,out vec2 uv){ const float sc=.62/1.9; vec3 q=vlM*x/sc; float r=length(q.xy), a=atan(q.y,q.x), bd=9.; vec2 w=vec2(r-1.,q.z); uv=vec2(0.);
        for(int k=0;k<3;k++){ if(float(k)>=vlP) break; float u=a+6.2832*float(k), b=vlQ/vlP*u; vec2 e=w-vlA*vec2(cos(b),sin(b)); float d=length(e);
          if(d<bd){ bd=d; uv=vec2(fract(u/(6.2832*vlP)),fract(atan(e.y,e.x)/6.2832)); } }   /* a (p,q) knot passes each angle round the axis p times */
        return (bd-vlR)*sc*.6; }
      vec4 fx(vec3 p,vec3 n,vec3 V,float T){ vec3 ro,rd; gLit=0.; gEm=vec3(0.); if(!orbRay(V,ro,rd)) return vec4(0.);
        float b=dot(ro,rd), h=b*b-dot(ro,ro)+1.; if(h<0.) return vec4(0.); h=sqrt(h); float t0=max(-b-h,0.), t1=-b+h;
        int sh=int(clamp(uK.x,0.,7.)+.5); vec2 pq=sh==0?vec2(1.,0.):sh==1?vec2(3.,1.):sh==2?vec2(3.,2.):sh==3?vec2(2.,1.):sh==4?vec2(2.,3.):sh==5?vec2(1.,2.):sh==6?vec2(1.,3.):vec2(1.,4.);
        vlP=pq.x; vlQ=pq.y; vlA=sh==0?0.:.5; vlR=sh==0?.5:.4;
        float ax=T*.1, ay=T*.066; vlM=mat3(1.,0.,0.,0.,cos(ax),sin(ax),0.,-sin(ax),cos(ax))*mat3(cos(ay),0.,-sin(ay),0.,1.,0.,sin(ay),0.,cos(ay));   /* the sketch's slow turn */
        float ct=T*.1; vec2 uv; float t=t0, d=1.; bool hit=false;
        for(int i=0;i<90;i++){ d=vlMap(ro+rd*t,uv); if(d<.001){ hit=true; break; } t+=d; if(t>t1) break; }
        vec3 col=vec3(0.);
        if(hit){ vec3 x=ro+rd*t; vec2 k=vec2(.001,0.), u2; float d0=vlMap(x,u2); vec3 nl=normalize(vec3(vlMap(x+k.xyy,u2),vlMap(x+k.yxy,u2),vlMap(x+k.yyx,u2))-d0), nW=vlW(nl);
          float lum=clamp(.3+.7*max(dot(nW,normalize(-V+vec3(0.,.55,0.)+cross(V,vec3(0.,1.,0.))*.35)),0.),0.,1.);   /* the studio matcap: lit from the viewer's upper left, dark at the rim */
          col=vlCol(uv,ct)*clamp(pow(lum,uK.y),0.,1.); }
        if(uK.z>.01){ float te=hit?t:t1, st=(te-t0)/20., j=h31(vec3(gl_FragCoord.xy,fract(T)))*st; vec3 hl=vec3(0.);
          for(int i=0;i<20;i++){ float s=t0+j+st*float(i); if(s>te) break; vec2 u3; vec3 sp=ro+rd*s; float dd=max(vlMap(sp,u3),0.); hl+=vlCol(u3,ct)*exp(-dd*14.)*st*smoothstep(1.,.55,length(sp)); }   /* light in the air near the surface: the radial blur's halo */
          col+=hl*uK.z*1.6; }
        gEm=col*uK.w; return vec4(0.,0.,0.,hit?1.:0.); }` },
  { name: 'Glitch art (torus knot)', from: 'Glitch Art (Genuary 2023 #3)', blend: 'premul', glsl: `
      /* ported from Glitch Art (new_effects56, genuary-2023/3/object.js): the shape cut into 32 horizontal lines; for each colour channel on its own, runs of lines take
         the same slice number (new runs about 6 times a second) and each slice is pushed by its own random, mostly sideways vector (new every frame, spread .01-.1); the
         three channels are drawn apart and added, so they tear into red, green and blue. Studio shading as in the sketch: half-lit from the camera's upper right, a rim
         term and a thin rim highlight. Ray-marched, one march per channel. uK: shape (0 knot 4,2  1 knot 2,4  2 sphere  3 torus), RGB split, spread, brightness */
      float glR, glA, glT, glP, glQ; int glS; float glFo, glFr, glSp;
      float glBase(vec3 q){ if(glS==2) return length(q)-.75; float r=length(q.xy), a=atan(q.y,q.x), bd=9.; vec2 w=vec2(r-glR,q.z);
        for(int k=0;k<4;k++){ if(float(k)>=glP) break; float b=glQ/glP*(a+6.2832*float(k)); bd=min(bd,length(w-glA*vec2(cos(b),sin(b)))); } return bd-glT; }
      vec3 glVec(float L,float ch){ float h1=h31(vec3(glFo,ch,1.)), h2=h31(vec3(glFo,ch,2.)), g=floor((L+h1*9.)/(1.+floor(h2*h2*12.)));   /* runs of lines share a slice */
        float sl=floor(h31(vec3(g,glFo,ch+3.))*32.); return normalize(vec3(h31(vec3(sl,glFr,4.))*2.-1.,(h31(vec3(sl,glFr,5.))*2.-1.)*.1,h31(vec3(sl,glFr,6.))*2.-1.)+1e-4)*glSp; }
      float glMap(vec3 p,float ch){ float L=clamp(floor((p.y*.85+1.)*16.),0.,31.); return glBase((p-glVec(L,ch))/.85)*.85*.8; }
      float glMarch(vec3 ro,vec3 rd,float t0,float t1,float ch,out vec3 nrm){ float t=t0; nrm=vec3(0.);
        for(int i=0;i<90;i++){ vec3 p=ro+rd*t; float d=glMap(p,ch); if(d<.001){ vec2 k=vec2(.0015,0.); nrm=normalize(vec3(glMap(p+k.xyy,ch),glMap(p+k.yxy,ch),glMap(p+k.yyx,ch))-d); return t; }
          float by=(p.y*.85+1.)*16., nb=rd.y>0.?floor(by)+1.:ceil(by)-1., tb=abs(rd.y)>1e-4?abs((nb-by)/(16.*.85*rd.y))+2e-4:9.; t+=min(d,tb); if(t>t1) break; }   /* never step across a line edge */
        return -1.; }
      vec3 glW(vec3 v){ return v+2.*cross(uQ.xyz,cross(uQ.xyz,v)+uQ.w*v); }
      vec4 fx(vec3 p,vec3 n,vec3 V,float T){ vec3 ro,rd; gLit=0.; gEm=vec3(0.); if(!orbRay(V,ro,rd)) return vec4(0.);
        float b=dot(ro,rd), h=b*b-dot(ro,ro)+1.; if(h<0.) return vec4(0.); h=sqrt(h); float t0=max(-b-h,0.), t1=-b+h;
        glS=int(clamp(uK.x,0.,3.)+.5); glR=.5; glA=glS==3?0.:.25; glT=glS==3?.2:.15; glP=glS==1?2.:glS==3?1.:4.; glQ=glS==1?4.:glS==3?0.:2.;
        glFo=floor(T*6.); glFr=floor(T*60.); glSp=mix(.01,.1,h31(vec3(glFr,9.,9.)))*uK.z;
        vec3 fw=V, rt=normalize(cross(fw,vec3(0.,1.,0.))+1e-5), up=cross(rt,fw), Lw=normalize(rt+up-fw);   /* the sketch's light, fixed to the camera */
        vec3 col=vec3(0.); bool any=false; int nc=uK.y>.5?3:1;
        for(int c=0;c<3;c++){ if(c>=nc) break; vec3 nl; float th=glMarch(ro,rd,t0,t1,float(c),nl); if(th<0.) continue; any=true;
          vec3 nW=glW(nl); float rim=.2+.8*max(dot(nW,-V),0.); float sh=(.5+.5*max(dot(nW,Lw),0.))*rim; sh=.9*sh+.1*pow(rim,20.);
          col+=sh*(nc==1?vec3(1.):c==0?vec3(1.,0.,0.):c==1?vec3(0.,1.,0.):vec3(0.,0.,1.)); }
        if(!any) return vec4(0.);
        gEm=col*uK.w/(1.+uDayB*dot(uAmbS,vec3(.2126,.7152,.0722))); return vec4(0.,0.,0.,1.); }` },
  { name: 'Dissolve (burn to ash)', from: 'Dissolve & Burn; burn directions from Dissolve (Codevember #30)', blend: 'opaque', twoSided: true, glsl: `
      /* ported from Dissolve & Burn (index.html objectFX 'dissolve'): dis = mix(fbm(q*noise scale, 4), the height sweep, .5), the surface kept where dis > progress*1.1-.05,
         progress ping-ponging .5-.5cos(t*speed); the plain surface lit, and within the edge width (.05) a glow from #ff6a10 to #fff0c0 (e squared) times the edge glow.
         The sweep's direction is Codevember Dissolve's 'Dissolve mode': 0 from the top (Dissolve & Burn's), 1 from the bottom, 2 from the centre out, 3 windward (from the
         side the wind blows on), 4 organic (noise only). uK: speed, noise scale, edge glow, mode */
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ int md=int(clamp(uK.w,0.,4.)+.5); float sw=md==0?1.-(p.y*.5+.5):md==1?p.y*.5+.5:md==2?length(p)/1.05:md==3?.5-.5*dot(normalize(p+1e-4),normalize(vec3(.8,.15,.6)))*length(p):.5;
        float dis=mix(fbm(p*uK.y,4),clamp(sw,0.,1.),md==4?0.:.5), prog=.5-.5*cos(t*uK.x), dd=dis-(prog*1.1-.05); if(dd<0.) discard;
        float e=1.-smoothstep(0.,.05,dd); vec3 ec=pow(mix(vec3(1.,.416,.063),vec3(1.,.941,.753),e*e),vec3(2.2));   /* the edge colours, sRGB to linear */
        gLit=1.-e; gEm=ec*e*uK.z*1.4; return vec4(vec3(.55,.5,.46)*(.85+.15*fbm(p*7.,2)),1.); }` },
  { name: "Will-o'-the-wisp", from: "Will-o'-the-wisp (Codevember 2022)", blend: 'add', glsl: `
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ float h=p.y*.5+.5, f=fbm(vec3(p.x*2.,p.y*2.-t*1.6,p.z*2.)+fbm(p*3.+t*.5,2)*.6,4), core=pow(max(dot(n,-V),0.),2.);
        float fl=smoothstep(.38,.8,f+(1.-h)*.45-.2)*core, sp=step(.985,h31(floor(p*30.+vec3(0.,-t*4.,0.))))*core;
        gEm=mix(vec3(.1,.45,1.6),vec3(.9,1.9,2.4),fl*fl)*fl*1.1+vec3(1.2,2.,2.6)*sp*1.6; return vec4(0.,0.,0.,clamp(max(fl,sp),0.,1.)); }` },
  { name: 'Pigment clouds', from: 'Pigment Clouds (Codevember 2022 #7)', blend: 'premul', glsl: `
      /* ported from Pigment Clouds (new_effects53, codevember-2022/7/smoke.js): the sketch is a ball of opaque dots carried by curl noise. Each 20 s a palette is built:
         one of its 8 lists, 3-6 colours picked along it, lightness capped at .5, sorted dark to light, the background its darkest at half saturation and lightness; the
         palettes cross-fade over the 20 s. A dot takes the palette entry at .5+noise3d(time+origin*.5) (nearest), and a dot in shadow gets +.2 saturation, -.2 value and
         goes halfway to the background. Here the dots are a ray-marched density carried by warped noise, shadowed by a short march toward the sun.
         uK: density, flow speed, shadow, brightness */
      const vec3 pgPal[64]=vec3[64](vec3(1.000,0.427,0.000),vec3(0.984,0.973,0.922),vec3(0.000,0.545,0.600),vec3(0.973,0.882,0.651),vec3(0.992,0.659,0.122),vec3(0.722,0.039,0.004),vec3(0.282,0.051,0.027),vec3(0.282,0.051,0.027),vec3(0.937,0.125,0.024),vec3(0.208,0.000,0.000),vec3(0.631,0.067,0.016),vec3(0.929,0.349,0.063),vec3(0.945,0.710,0.180),vec3(0.482,0.337,0.078),vec3(0.969,0.945,0.675),vec3(0.969,0.945,0.675),vec3(1.000,0.125,0.000),vec3(1.000,0.349,0.000),vec3(0.996,0.569,0.000),vec3(0.996,0.992,0.988),vec3(0.996,0.757,0.580),vec3(0.996,0.624,0.357),vec3(0.996,0.624,0.357),vec3(0.996,0.624,0.357),vec3(1.000,0.996,0.996),vec3(0.051,0.008,0.067),vec3(0.984,0.808,0.627),vec3(1.000,0.678,0.365),vec3(0.325,0.055,0.114),vec3(0.996,0.573,0.196),vec3(0.725,0.220,0.063),vec3(0.565,0.475,0.588),vec3(0.929,0.922,0.906),vec3(0.075,0.349,0.353),vec3(0.871,0.078,0.031),vec3(0.086,0.094,0.078),vec3(0.882,0.380,0.039),vec3(0.718,0.741,0.702),vec3(0.624,0.592,0.447),vec3(0.624,0.592,0.447),vec3(0.996,0.690,0.098),vec3(0.957,0.376,0.008),vec3(0.882,0.906,0.945),vec3(0.039,0.114,0.412),vec3(0.075,0.561,0.886),vec3(0.024,0.322,0.769),vec3(0.824,0.204,0.004),vec3(0.690,0.631,0.184),vec3(0.965,0.176,0.384),vec3(1.000,1.000,1.000),vec3(0.992,0.714,0.000),vec3(0.957,0.176,0.176),vec3(0.329,0.298,0.596),vec3(0.925,0.675,0.737),vec3(0.925,0.675,0.737),vec3(0.925,0.675,0.737),vec3(0.965,0.176,0.384),vec3(1.000,1.000,1.000),vec3(0.992,0.714,0.000),vec3(0.957,0.176,0.176),vec3(0.329,0.298,0.596),vec3(0.925,0.675,0.737),vec3(0.925,0.675,0.737),vec3(0.925,0.675,0.737));
      const float pgLen[8]=float[8](7.,7.,6.,8.,7.,8.,6.,6.);
      vec3 pgGrad(int pi,float x){ int n=int(pgLen[pi]); float f=clamp(x,0.,1.)*float(n)*.9999; int a=int(f), b=min(a+1,n-1); return mix(pgPal[pi*8+a],pgPal[pi*8+b],fract(f)); }   /* GradientLinear.getAt */
      vec3 pgHsl(vec3 c){ float mx=max(c.r,max(c.g,c.b)), mn=min(c.r,min(c.g,c.b)), l=(mx+mn)*.5, d=mx-mn; if(d<1e-5) return vec3(0.,0.,l);
        float s=l>.5?d/(2.-mx-mn):d/(mx+mn), h=mx==c.r?(c.g-c.b)/d+(c.g<c.b?6.:0.):mx==c.g?(c.b-c.r)/d+2.:(c.r-c.g)/d+4.; return vec3(h/6.,s,l); }
      vec3 pgRgb(vec3 h){ vec3 k=clamp(abs(mod(h.x*6.+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.); return h.z+h.y*(k-.5)*(1.-abs(2.*h.z-1.)); }
      vec3 pgHsv2(vec3 c){ vec4 K=vec4(0.,-1./3.,2./3.,-1.), p=mix(vec4(c.bg,K.wz),vec4(c.gb,K.xy),step(c.b,c.g)), q=mix(vec4(p.xyw,c.r),vec4(c.r,p.yzx),step(p.x,c.r)); float d=q.x-min(q.w,q.y);
        return vec3(abs(q.z+(q.w-q.y)/(6.*d+1e-10)),d/(q.x+1e-10),q.x); }
      vec3 pgRgb2(vec3 c){ vec3 p=abs(fract(c.xxx+vec3(1.,2./3.,1./3.))*6.-3.); return c.z*mix(vec3(1.),clamp(p-1.,0.,1.),c.y); }
      void pgBuild(float cy,out vec3 C[6],out int n,out vec3 bk){ int pi=int(h31(vec3(cy,1.,7.))*7.999); n=3+int(h31(vec3(cy,2.,7.))*3.999);   /* randomizePalette() */
        for(int i=0;i<6;i++){ vec3 h=pgHsl(pgGrad(pi,h31(vec3(cy,float(i)+3.,7.)))); h.z=min(h.z,.5); C[i]=pgRgb(h); }
        for(int i=0;i<6;i++) for(int j=0;j<5;j++){ if(j+1>=n) break; if(pgHsl(C[j]).z>pgHsl(C[j+1]).z){ vec3 x=C[j]; C[j]=C[j+1]; C[j+1]=x; } }   /* dark to light */
        vec3 b=pgHsl(C[0]); b.yz*=.5; bk=pgRgb(b); }
      vec3 pgPick(vec3 C[6],int n,float x){ int k=int(clamp(x,0.,.9999)*float(n)); vec3 c=C[0]; for(int i=1;i<6;i++) if(i==k) c=C[i]; return c; }
      float pgD(vec3 x,float T){ vec3 w=vec3(fbm(x*1.2+vec3(0.,T*.05,0.),2),fbm(x*1.2+vec3(5.2,-T*.04,1.3),2),fbm(x*1.2+vec3(9.1,2.8,T*.03),2))-.5;   /* carried along, as the curl noise carries the dots */
        float f=fbm(x*1.7+w*1.8+vec3(0.,T*.06,0.),4); return f+(.92-length(x))*.95-.88+uK.x*.25; }
      vec3 pgW(vec3 v){ return v+2.*cross(uQ.xyz,cross(uQ.xyz,v)+uQ.w*v); }
      vec4 fx(vec3 p,vec3 n,vec3 V,float T){ vec3 ro,rd; gLit=0.; gEm=vec3(0.); if(!orbRay(V,ro,rd)) return vec4(0.);
        float b=dot(ro,rd), h=b*b-dot(ro,ro)+1.; if(h<0.) return vec4(0.); h=sqrt(h); float t=max(-b-h,0.), t1=-b+h, Tf=T*uK.y, d=-1.; bool hit=false;
        for(int i=0;i<64;i++){ d=pgD(ro+rd*t,Tf); if(d>0.){ hit=true; break; } t+=max(.018,-d*.3); if(t>t1) break; }
        if(!hit) return vec4(0.);
        float ta=t-max(.018,-d*.3), tb=t; for(int i=0;i<4;i++){ float tm=.5*(ta+tb); if(pgD(ro+rd*tm,Tf)>0.) tb=tm; else ta=tm; } t=tb;   /* refine the edge */
        vec3 x=ro+rd*t, Ls=toL(uSunL); float occ=0.;
        for(int i=1;i<=6;i++) occ+=max(pgD(x+Ls*(.07*float(i)),Tf),0.);   /* dots between this one and the sun */
        float lit=clamp(1.-occ*3.5,0.,1.); lit=mix(1.,lit,uK.z); if(dot(pgW(Ls),uSunL)<-2.) lit=0.;
        float cyc=T/20., ci=floor(cyc), it=fract(cyc); vec3 A[6], B[6], bA, bB; int nA, nB; pgBuild(ci,A,nA,bA); pgBuild(ci+1.,B,nB,bB);
        float cu=.5+(noise(vec3(T*.25)+x*3.)*2.-1.)*1.3;   /* .5+noise3d(time+origin*.5) */
        vec3 col=mix(pgPick(A,nA,cu),pgPick(B,nB,cu),it), bk=mix(bA,bB,it);
        vec3 hv=pgHsv2(col); hv.y+=.2*(1.-lit); hv.z-=.2*(1.-lit); col=mix(pgRgb2(clamp(hv,0.,1.)),bk,.5*(1.-lit));   /* the sketch's shadowed dot */
        col=pow(col,vec3(2.2))*(.88+.24*h31(floor(x*70.)));   /* the dots: each a touch lighter or darker */
        float day=dot(uSunC*max(uSunL.y,0.)*.35+uAmbS,vec3(.2126,.7152,.0722));   /* painted, but only as bright as the scene's light */
        gEm=col*uK.w*clamp(day,.04,1.6)/(1.+uDayB*dot(uAmbS,vec3(.2126,.7152,.0722))); return vec4(0.,0.,0.,1.); }` },
  { name: 'Glow cube (popping tiles)', from: 'Glow Cube (new_effects34)', blend: 'opaque', shape: 'cube', glsl: `
      /* ported from Glow Cube (GC_ACT, GC_FS): 8 tiles a face; a tile's activity is two octaves of drifting noise (.72/.28) plus its own random offset, through a smoothstep at
         the threshold, and now and then a single tile flashes (6% a slot, 1.7 slots a second, a sine envelope). Lit tiles glow #3a8cff to a #eaf4ff core with bright rims, dark
         glossy tiles (#0c0e13) between them with a key light, reflections and lit bevels. The sketch pushes lit tiles out; here their light spills into the gaps.
         uK: threshold, drift speed, glow, cluster scale */
      float gcAct(vec3 c,float T,out float rnd){ rnd=h31(c*7.31+3.7); vec3 q=c*uK.w+vec3(0.,T*uK.y,T*uK.y*.6); float nz=noise(q)*.72+noise(q*2.3-vec3(T*uK.y*1.3))*.28;
        float a=smoothstep(uK.x,uK.x+.1,nz+(rnd-.5)*.22), sl=floor(T*1.7+rnd*9.), pop=step(.94,h31(c*3.13+sl)), env=sin(fract(T*1.7+rnd*9.)*3.14159); return clamp(max(a,pop*env),0.,1.); }
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ vec3 ln=toL(n), a3=abs(ln), q=p/.78; int ax=a3.x>a3.y&&a3.x>a3.z?0:a3.y>a3.z?1:2; vec3 fn=ax==0?vec3(sign(ln.x),0.,0.):ax==1?vec3(0.,sign(ln.y),0.):vec3(0.,0.,sign(ln.z));
        vec2 uv=ax==0?q.yz:ax==1?q.xz:q.xy; const float N=8., cell=2./N; vec2 ij=clamp(floor((uv+1.)/cell),0.,N-1.), cu=-1.+cell*(ij+.5), fc=(uv-cu)/cell;
        vec3 c=ax==0?vec3(fn.x,cu):ax==1?vec3(cu.x,fn.y,cu.y):vec3(cu,fn.z); float rnd, act=gcAct(c,t,rnd), edge=max(abs(fc.x),abs(fc.y))*2./.9, inT=step(edge,1.);
        vec3 gc=vec3(.042,.262,1.), hot=vec3(.823,.905,1.), base=vec3(.0037,.0044,.0065);
        float core=1.-smoothstep(.2,.95,edge); vec3 em=(mix(gc,hot,core*act)*(.55+.45*core)*act*act+gc*smoothstep(.8,.98,edge)*act*.8)*inT;
        em+=gc*act*(1.-inT)*.6*(.4+.6*act);   /* in the gap: the lit tile's sides, pushed out */
        float nv=max(dot(n,-V),0.), fr=.04+.96*pow(1.-nv,5.); vec3 R=reflect(V,n), L=uSunL, H=normalize(L-V);
        vec3 col=(skyC(R,1.)*fr*1.3+uSunC*pow(max(dot(n,H),0.),120.)*.3+vec3(.8,.9,1.)*smoothstep(.86,.98,edge)*fr*.35*inT)*(1.-act*.6);
        gLit=inT*(1.-act*.6); gEm=em*uK.z*.6+col; return vec4(base*8.*(.5+.5*inT),1.); }` },
  { name: 'Glass caustics (morphing)', from: 'Glass Caustics (morphing) (new_effects35)', blend: 'premul', glsl: `
      /* ported from Glass Caustics: its glass SDF (rounded cube .25/.05, sphere .3, round cone drop, noisy blob, blended by weight) with two octaves of surface wobble, the
         morph cycle through its nine keys (1.25 s a stage, holding 45% then easing), refraction in, a march through the glass, per-channel refraction out (dispersion),
         thickness absorption toward the tint, Fresnel reflection and a sun glint. What it refracts and reflects here is the engine's sky, not the gallery room; the caustics
         it casts on the room's floor are not part of the object. uK: morph speed, index of refraction, dispersion, colour depth */
      const vec4 gsW[9]=vec4[9](vec4(1.,0.,0.,0.),vec4(1.,0.,0.,0.),vec4(0.,1.,0.,0.),vec4(0.,1.,0.,0.),vec4(0.,1.,0.,0.),vec4(0.,0.,1.,0.),vec4(0.,0.,1.,0.),vec4(0.,0.,0.,1.),vec4(0.,0.,0.,1.));
      const vec3 gsC[9]=vec3[9](vec3(0.114,0.672,0.254),vec3(1.000,0.644,0.042),vec3(1.000,0.644,0.042),vec3(0.888,0.863,0.791),vec3(0.159,0.328,1.000),vec3(0.159,0.328,1.000),vec3(1.000,0.332,0.578),vec3(1.000,0.332,0.578),vec3(0.114,0.672,0.254));
      vec4 gsWt; vec3 gsTint; float gsT;
      float gsRB(vec3 p,vec3 b,float r){ vec3 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r; }
      float gsRC(vec3 p,float r1,float r2,float h){ vec2 q=vec2(length(p.xz),p.y); float b=(r1-r2)/h, a=sqrt(1.-b*b), k=dot(q,vec2(-b,a)); if(k<0.) return length(q)-r1; if(k>a*h) return length(q-vec2(0.,h))-r2; return dot(q,vec2(a,b))-r1; }
      float gsG(vec3 x){ vec3 q=x*.5; float c=cos(gsT*.25), s=sin(gsT*.25); q.xz=mat2(c,-s,s,c)*q.xz; float d=0.;
        if(gsWt.x>0.) d+=gsWt.x*gsRB(q,vec3(.25),.05); if(gsWt.y>0.) d+=gsWt.y*(length(q)-.3); if(gsWt.z>0.) d+=gsWt.z*gsRC(q-vec3(0.,-.02,0.),.265,.015,.38);
        if(gsWt.w>0.) d+=gsWt.w*(length(q*vec3(1.,1.12,1.))-.29-(noise(q*2.6+vec3(0.,gsT*.5,0.))-.5)*.16);
        d+=1.5*(noise(q*3.6+vec3(gsT*.35,gsT*.6,0.))-.5)*.05+1.5*(noise(q*8.28-vec3(0.,gsT*.4,gsT*.3))-.5)*.018; return d*2.; }
      vec3 gsN(vec3 p){ vec2 e=vec2(.003,-.003); return normalize(e.xyy*gsG(p+e.xyy)+e.yyx*gsG(p+e.yyx)+e.yxy*gsG(p+e.yxy)+e.xxx*gsG(p+e.xxx)); }
      vec3 gsToW(vec3 v){ return v+2.*cross(uQ.xyz,cross(uQ.xyz,v)+uQ.w*v); }
      vec3 gsEnv(vec3 dl){ return skyC(gsToW(dl),.5); }
      vec4 fx(vec3 p,vec3 n,vec3 V,float T){ vec3 ro,rd; gLit=0.; gEm=vec3(0.); if(!orbRay(V,ro,rd)) return vec4(0.);
        float b=dot(ro,rd), h=b*b-dot(ro,ro)+1.; if(h<0.) return vec4(0.); h=sqrt(h); float t=max(-b-h,0.), t1=-b+h; gsT=T;
        float x=mod(T*uK.x/1.25,8.); int i=int(x); float f=x-float(i), sg=f<.45?0.:min(1.,(f-.45)/.55), e=sg*sg*(3.-2.*sg);   /* GlassCaustics.stage() */
        vec4 wa=gsW[0], wb=gsW[1]; vec3 ca=gsC[0], cb=gsC[1]; for(int k=1;k<8;k++) if(k==i){ wa=gsW[k]; wb=gsW[k+1]; ca=gsC[k]; cb=gsC[k+1]; }
        gsWt=mix(wa,wb,e); gsTint=mix(ca,cb,e); bool hit=false;
        for(int k=0;k<80;k++){ float d=gsG(ro+rd*t); if(d<.0016){ hit=true; break; } t+=d; if(t>t1) break; }
        if(!hit) return vec4(0.);
        vec3 q0=ro+rd*t, nn=gsN(q0); float c=max(dot(-rd,nn),0.), F=.04+.96*pow(1.-c,5.); vec3 rl=reflect(rd,nn), Ls=toL(uSunL);
        vec3 col=gsEnv(rl)*F+uSunC*pow(max(dot(rl,Ls),0.),400.)*6.;   /* reflection and the sun glint */
        vec3 r1=refract(rd,nn,1./uK.y); float th=.008; for(int k=0;k<48;k++){ float d=-gsG(q0-nn*.008+r1*th); if(d<.0016) break; th+=max(d,.008); if(th>3.2) break; }   /* through the glass */
        vec3 q1=q0-nn*.008+r1*th, nb=-gsN(q1), tc=vec3(0.);
        for(int k=0;k<3;k++){ float ior=uK.y*(1.+(float(k)-1.)*uK.z); vec3 r2=refract(r1,nb,ior); if(dot(r2,r2)<.5) r2=reflect(r1,nb); vec3 rw=gsToW(r2); rw.y=abs(rw.y)*.7+.15; tc[k]=skyC(normalize(rw),.5)[k]*1.15; }   /* light through the glass from the bright surroundings, as the sketch's sunlit room */   /* each colour leaves at its own angle */
        vec3 ab=exp(-th*.5*uK.w*(1.-gsTint)); col+=tc*ab*(1.-F)+gsTint*.04;
        gEm=col/(1.+uDayB*dot(uAmbS,vec3(.2126,.7152,.0722))); return vec4(0.,0.,0.,1.); }` },
  { name: 'Tesseract (infinity mirror)', from: 'Tesseract (Codevember #8)', blend: 'opaque', shape: 'cube', glsl: `
      /* ported from Tesseract (new_effects50): a box of two-way mirrors (inner mirror .82, see-through .25) with frosted light tubes along every edge and, inside, a
         tesseract (16 corners, 32 edges, turning in 4D: inside size .5, inside spin .3) drawn in the same tubes; the ray bounces between the panes (each pane tilted a
         little, the sketch's tilt .15) so the tubes repeat into the distance. White frosted tubes, solid pattern. Here: no room, haze or floor.
         uK: inner mirror, bounces, inside spin, brightness */
      float tsE(vec3 q){ vec3 e=uHalf-abs(q); return e.x+e.y+e.z-min(e.x,min(e.y,e.z))-max(e.x,max(e.y,e.z)); }   /* distance to the nearest edge of the face q is on */
      vec3 tsV[16];
      void tsBuild(float T){ float a=T*uK.z*.8, b=T*uK.z*.53, ca=cos(a), sa=sin(a), cb=cos(b), sb=sin(b); float k=min(uHalf.x,min(uHalf.y,uHalf.z))*.5*1.7;
        for(int i=0;i<16;i++){ vec4 v=vec4((i&1)!=0?1.:-1.,(i&2)!=0?1.:-1.,(i&4)!=0?1.:-1.,(i&8)!=0?1.:-1.); v=vec4(ca*v.x-sa*v.w,v.y,v.z,sa*v.x+ca*v.w); v=vec4(v.x,cb*v.y-sb*v.z,sb*v.y+cb*v.z,v.w);   /* turning in xw and yz */
          tsV[i]=v.xyz/(3.-v.w)*k; } }   /* seen from the 4th dimension */
      float tsSeg(vec3 ro,vec3 rd,float tl,vec3 a,vec3 b,out float tr){ vec3 ba=b-a, oa=ro-a; float bb=dot(ba,ba), rb=dot(rd,ba), ob=dot(oa,ba), orr=dot(oa,rd), den=bb-rb*rb;
        float s=clamp(den>1e-6?(ob*1.-orr*rb)/den:0.,0.,1.); tr=clamp(dot(a+ba*s-ro,rd),0.,tl); s=clamp(dot(ro+rd*tr-a,ba)/bb,0.,1.); return length(ro+rd*tr-a-ba*s); }   /* ray piece to edge */
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ vec3 rd=toL(V), ro=clamp(p,-uHalf*.999,uHalf*.999), acc=vec3(0.), tube=vec3(1.,.97,.92); float w=1., r=min(uHalf.x,min(uHalf.y,uHalf.z));
        tsBuild(t); float tr0=r*.016, tri=r*.009; int nb=int(clamp(uK.y,2.,16.));
        float e0=tsE(p); vec3 front=tube*smoothstep(tr0*1.4,tr0*.6,e0)*2.2;   /* the tubes on the outer edges */
        if(e0>tr0){ vec3 tw=vec3(.25);   /* through the see-through pane */
          for(int bnc=0;bnc<16;bnc++){ if(bnc>=nb) break; vec3 tx=(sign(rd)*uHalf-ro)/rd; float tt=min(tx.x,min(tx.y,tx.z)); vec3 h=ro+rd*tt;
            float best=9., btr=0.;
            for(int ax=0;ax<4;ax++) for(int i=0;i<16;i++){ int bit=1<<ax; if((i&bit)!=0) continue; float trr; float dd=tsSeg(ro,rd,tt,tsV[i],tsV[i|bit],trr); if(dd<best){ best=dd; btr=trr; } }
            acc+=w*tube*(smoothstep(tri*1.3,tri*.5,best)*1.5+exp(-best/(r*.04))*.06);   /* the tesseract's tubes and their glow in the air */
            if(best<tri*.6) break;   /* a tube is solid */
            float ed=tsE(h); acc+=w*tube*(smoothstep(tr0*1.3,tr0*.5,ed)*1.6+exp(-ed/(r*.04))*.06); if(ed<tr0*.6) break;
            vec3 m=1.-step(vec3(tt+1e-4),tx), fn=-sign(rd)*m; float fs=dot(fn,vec3(1.,2.,3.));
            vec3 nn=normalize(fn+(vec3(h31(vec3(fs,1.,1.)),h31(vec3(fs,2.,1.)),h31(vec3(fs,3.,1.)))-.5)*.03);   /* each pane tilted a little */
            rd=reflect(rd,nn); ro=h+nn*1e-4; w*=uK.x; }
          acc*=tw; }
        gLit=.15; gEm=(acc+front)*uK.w+skyC(reflect(V,n),1.)*fres(n,V,4.)*.6+skyC(reflect(V,n),2.)*.05; return vec4(vec3(.02),1.); }` },
  { name: 'Hollow (cut shells)', from: 'Hollow (Codevember #7)', blend: 'opaque', twoSided: true, glsl: `
      /* ported from Hollow (new_effects50): a porcelain shell hollowed into about 240 rounded cells (variation .6, roundness .75) that open over the hollow time (12 s), leaving
         struts (.2) between them; a warm lamp inside (2700 K, flicker .35) lights the inner wall and glows through the translucent shell (translucency .5), brightest
         toward the hole rims. The cells are 3D cells cut through the surface. uK: hollow time (s), strut, translucency, lamp brightness */
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ bool outer=uSide>.5; vec3 v=vor(p*4.2+3.7); float ed=v.y*.5;   /* distance to the cell's edge */
        float cyc=t/max(uK.x,1.), ph=fract(cyc), open=smoothstep(0.,.5,ph)*(1.-smoothstep(.96,1.,ph));   /* open over the hollow time, hold, close */
        float lim=mix(.3,uK.y*.15,open*(1.-.6*.6*h31(vec3(v.z*31.,floor(cyc),2.))));   /* how far from the edge the hole starts, per cell */
        if(ed>lim) discard;
        float fl=1.-.35*.5*(noise(vec3(t*7.,0.,0.))+noise(vec3(t*13.,5.,0.)))+.12, lamp=uK.w*fl; vec3 warm=vec3(1.,.62,.3);
        float rimk=smoothstep(lim-.04*.75,lim,ed);   /* the rounded lip of each hole */
        if(!outer){ float g=1./(.35+dot(p,p)); gLit=.25; gEm=warm*lamp*g*1.6; return vec4(vec3(.96,.93,.88),1.); }   /* the inner wall, lit by the lamp */
        float sub=uK.z*(.35+.9*rimk);   /* light through the porcelain, strongest at the thin rims */
        gLit=1.-rimk*.3; gEm=warm*lamp*sub*.55+vec3(1.)*pow(rimk,3.)*max(dot(n,uSunL),0.)*.08; return vec4(vec3(.93,.92,.9)*(1.-.25*rimk),1.); }` },
  { name: 'Fibonacci strands (torus)', from: 'Fibonacci Strands (Genuary 2026 #3)', blend: 'premul', glsl: `
      /* ported from Fibonacci Strands (new_effects52): levels 1-7 hold fibonacci(i) = 1,2,3,5,8,13,21 strands. A strand is a flat loop (a torus .1/.05, 1.5 wide, scale .5)
         laid along half of a unit circle (start 0, length .5), sliding round it from its own random offset at 1 radian a second, held off the circle by its level's
         distance (each level .1 further out) at the angle startAngle + j/strands*2pi + a*frequency (1 to 2 by level); rainbow by level, metalness .7, roughness .1, lit
         by the environment, with ambient occlusion. Ray-marched; each level tests only its nearest strands. uK: frequency (x), slide speed, levels, roughness */
      const vec3 fbCol[7]=vec3[7](vec3(0.863,0.058,0.058),vec3(0.924,0.277,0.005),vec3(0.110,0.563,0.042),vec3(0.002,0.468,0.658),vec3(0.163,0.140,0.922),vec3(0.761,0.057,0.519),vec3(0.905,0.050,0.112));
      float fbT; vec3 fbHitCol;
      float fbMap(vec3 x,bool wantCol){ vec3 P=x*1.75; float a=atan(P.y,P.x), r=length(P.xy), dm=9.; int nl=int(clamp(uK.z,1.,7.)+.5);
        for(int L=1;L<=7;L++){ if(L>nl) break; float fl=float(L), N=L==1?1.:L==2?2.:L==3?3.:L==4?5.:L==5?8.:L==6?13.:21., d=(fl-1.)*.1, fr=(1.+(fl-1.)/7.)*uK.x, sa=3.14159/N;
          vec2 w0=vec2(r-1.,P.z); float base=sa+a*fr, ph=atan(w0.y,w0.x), jc=floor((ph-base)/(6.2832/N)+.5);
          for(int k=-1;k<=1;k++){ float j=jc+float(k); if(N<2.5&&k!=0&&N<1.5) continue; float jj=mod(j,N), b=base+jj*6.2832/N; vec2 nb=vec2(cos(b),sin(b)), lt=vec2(-nb.y,nb.x), w=w0-d*nb;
            float lat=dot(w,lt), th=dot(w,nb), off=h31(vec3(fl,jj,3.))*6.2832+fbT, as=mod(a-off,6.2832), ov=as<3.14159?0.:min(as-3.14159,6.2832-as)*(1.+d);   /* outside its half of the circle */
            float dd=length(vec2(length(vec2(ov,lat*1.))-.075,th*1.5))/1.5-.025;   /* the loop's two rails and rounded ends */
            if(dd<dm){ dm=dd; if(wantCol) fbHitCol=fbCol[L-1]; } } }
        return dm/1.75*.8; }
      vec3 fbW(vec3 v){ return v+2.*cross(uQ.xyz,cross(uQ.xyz,v)+uQ.w*v); }
      vec4 fx(vec3 p,vec3 n,vec3 V,float T){ vec3 ro,rd; gLit=0.; gEm=vec3(0.); if(!orbRay(V,ro,rd)) return vec4(0.);
        float b=dot(ro,rd), h=b*b-dot(ro,ro)+1.; if(h<0.) return vec4(0.); h=sqrt(h); float t=max(-b-h,0.), t1=-b+h; fbT=T*uK.y; bool hit=false;
        for(int i=0;i<90;i++){ float d=fbMap(ro+rd*t,false); if(d<.0008){ hit=true; break; } t+=d; if(t>t1) break; }
        if(!hit) return vec4(0.);
        vec3 x=ro+rd*t; float d0=fbMap(x,true); vec3 alb=fbHitCol; vec2 k=vec2(.001,0.);
        vec3 nl=normalize(vec3(fbMap(x+k.xyy,false),fbMap(x+k.yxy,false),fbMap(x+k.yyx,false))-d0), nW=fbW(nl), vd=fbW(rd);
        float ao=1.; for(int i=1;i<=4;i++){ float hh=.012*float(i); ao-=(hh-fbMap(x+nl*hh,false))*(4.-float(i))*2.2; } ao=clamp(ao,.15,1.);   /* the sketch's ambient occlusion */
        vec3 R=reflect(vd,nW); float F=.04+.96*pow(1.-max(dot(nW,-vd),0.),5.), met=.7; vec3 f0=mix(vec3(.04),alb,met);
        int cc; vec3 wp=uC+fbW(x)*uRad; float sh=geShadow(wp,nW,cc);
        vec3 dif=alb*(1.-met)*(uSunC*max(dot(nW,uSunL),0.)*sh+mix(uAmbG,uAmbS,nW.y*.5+.5));
        vec3 spec=skyC(R,uK.w*6.)*mix(f0,vec3(1.),F)+uSunC*pow(max(dot(R,uSunL),0.),mix(400.,30.,uK.w))*f0*sh*2.;
        gEm=(dif+spec)*ao/(1.+uDayB*dot(uAmbS,vec3(.2126,.7152,.0722))); return vec4(0.,0.,0.,1.); }` },
  { name: 'Mirage card (holographic foil)', from: 'Mirage (Codevember #15), the card; colour by its Bragg replay', blend: 'opaque', shape: 'card', sway: true, glsl: `
      vec3 wl(float l){ return clamp(vec3(exp(-pow((l-605.)/48.,2.))+.35*exp(-pow((l-420.)/22.,2.)),exp(-pow((l-545.)/42.,2.)),exp(-pow((l-455.)/34.,2.))),0.,1.); }   /* a wavelength (nm) as a colour */
      float gear(vec2 q,float r,float k,float a){ float an=atan(q.y,q.x), l=length(q); return max(l-r*(1.+.12*smoothstep(-.2,.2,sin(an*k+a))),r*.38-l); }   /* a toothed ring */
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ vec3 ln=toL(n), lv=toL(V); vec2 uv=p.xy/vec2(.62,1.);
        if(uHalf.z<.1&&abs(ln.z)<.5){ gLit=1.; return vec4(.75,.72,.68,1.); }   /* the card's edge */
        bool front=ln.z>0.; vec2 par=lv.xy/max(abs(lv.z),.25); float bd=uK.y, inner=step(max(abs(uv.x),abs(uv.y)),1.-bd);
        vec3 Rf=reflect(lv,ln); float ang=dot(Rf.xy,vec2(.45,.9));
        vec3 foil=wl(430.+260.*fract(ang*1.3+dot(uv,vec2(.35,.6))*.8+length(uv)*.4))*(.6+.4*fres(n,V,1.));   /* the border: a diffraction grating, the colour turns with the tilt */
        if(!front||inner<.5){ float rings=.5+.5*sin(length(uv)*60.-ang*20.); gLit=.4; gEm=foil*(.5+.5*rings)*uK.z; return vec4(.08,.08,.09,1.); }
        /* the sketch's replay: fringes half way between the plate normal and a reference beam from the front and above, in gelatin (n 1.52); each light is mirrored toward
           the eye brightest near the mirror direction, at lambda0 cos(theta) inside; the gelatin swelled unevenly (toward gold and red, more at the edges); grazing views
           slide the colour and spread the layers; outside the 80 degree viewing zone it fades */
        vec3 Np=vec3(0.,0.,1.), Bp=vec3(0.,1.,0.), Rp=normalize(Np+Bp), nf=normalize(Np+Rp), Ls=toL(uSunL), Ve=-lv; float n2=2.3104, cR=dot(Rp,nf), cosRec=sqrt(1.-(1.-cR*cR)/n2);
        float lob=0., lb=0.; for(int li=0;li<2;li++){ vec3 Lq=li==0?Ls:normalize(vec3(0.,1.,.6)); float pw=li==0?max(dot(uSunC,vec3(.3)),.05):.35;
          float lo=pw*(.15+.85*exp((dot(normalize(Lq+Ve),nf)-1.)/.3))*step(0.,dot(Lq,Np)), c=clamp(dot(Lq,nf),0.,1.); lb+=uK.x*sqrt(1.-(1.-c*c)/n2)/cosRec*lo; lob+=lo; }
        float lamB=lob>1e-4?lb/lob:uK.x; vec2 sw2=p.xy*1.4; float swell=noise(vec3(sw2,1.3))*.65+noise(vec3(sw2*2.1+7.3,2.))*.35, rimS=smoothstep(.35,1.15,length(uv));
        lamB*=1.+(.03+.12*swell+.1*rimS); if(lamB>600.) lamB=600.+48.*tanh((lamB-600.)/48.);
        float graze=.8*(1.-smoothstep(.3,.95,-lv.z)); par*=1.+1.5*graze*graze;
        float zone=1.-smoothstep(80.*.75,80.,degrees(acos(clamp(-lv.z,-1.,1.)))), lam=lamB-graze*60., h=0.;   /* the hologram: gears at three depths behind the surface, seen with parallax, lit in one band of colour that slides with the angle */
        vec3 holo=vec3(0.);
        for(int k=0;k<3;k++){ float z=.1+.14*float(k); vec2 q=uv*vec2(.62,1.)+par*z; float sp=(k%2==0?1.:-1.)*t*.5;
          float g=min(min(gear(q-vec2(-.18,.32),.2,12.,sp),gear(q-vec2(.17,.02),.16,10.,-sp*1.2+.3)),gear(q-vec2(-.06,-.36),.13,8.,sp*1.5));
          float on=smoothstep(.012,-.004,g); holo+=wl(lam+(float(k)-1.)*35.)*on*(1.-float(k)*.25);   /* bandwidth 35 nm across the depth */ h+=on; }
        vec2 pr=uv*vec2(.62,1.); float rr=length(pr), rc=rr*9./.62, ri=floor(rc), rf=fract(rc), od=mod(ri,2.), th=atan(pr.y,pr.x)+t*.05*(od*2.-1.)+ri*.37;
        float dsh=step(abs(fract(th/6.2832*floor((ri+1.)*11.))-.5),.3), bnd=1.-smoothstep(.2,.25,abs(rf-.5)), th2=h31(vec3(ri*1.37+3.1,1.,1.)), trk=th2<.35?0.:th2<.75?.6:2.;
        float rings=bnd*mix(trk,1.,dsh)*smoothstep(.12,.3,rr)*.45*.6;   /* the bowl of dashed rings, each turning its own way, each with its own track */
        gLit=.25; gEm=(holo*.8+wl(lam+ri*3.)*rings)*zone*uK.z+foil*.08; return vec4(vec3(.03,.03,.035),1.); }` },
  { name: 'Melt (glossy drips)', from: 'Melt (Codevember #3)', blend: 'opaque', glsl: `
      /* ported from Melt (new_effects50): blobs of the body's own finish seep out, grow, sag and run downhill, leaving a wet trail behind that narrows toward its tail;
         film thickness bends the surface and wets it (rougher dry, glossier wet); finishes Lacquer (default), Blueberry, Candy, Mercury, Wax as the sketch defines them
         (colour, dry and wet roughness, metal, specular). The sketch simulates the blobs on the CPU; here up to 46 blobs move by formula, each restarting at its own time.
         uK: amount, viscosity, drip length, finish (0-4) */
      const vec3 mlC[5]=vec3[5](vec3(0.0033,0.0033,0.0037),vec3(0.0284,0.1144,0.3419),vec3(0.1946,0.0030,0.0060),vec3(0.6584,0.6584,0.6724),vec3(0.6724,0.5395,0.3325));
      const vec4 mlF[5]=vec4[5](vec4(0.06,0.03,0,1.3),vec4(0.38,0.06,0,1.1),vec4(0.08,0.03,0,1.3),vec4(0.05,0.035,1,1),vec4(0.5,0.12,0,0.9));
      vec3 mlDir(float k,float c){ return normalize(vec3(h31(vec3(k,c,1.))*2.-1.,h31(vec3(k,c,2.))*1.7-.7,h31(vec3(k,c,3.))*2.-1.)); }
      float mlArc(vec3 q,vec3 a,vec3 b,out float u){ vec3 ab=b-a; float l2=max(dot(ab,ab),1e-6); u=clamp(dot(q-a,ab)/l2,0.,1.); vec3 c=normalize(a+ab*u); return length(q-c); }
      float mlH(vec3 q,float T){ float h=0.; int nb=int(6.+uK.x*40.);
        for(int k=0;k<46;k++){ if(k>=nb) break; float fk=float(k), per=9.+6.*h31(vec3(fk,9.,9.)), tk=T+h31(vec3(fk,8.,8.))*per, c=floor(tk/per), ag=fract(tk/per);
          vec3 s0=mlDir(fk,c); float run=smoothstep(.15,1.,ag)*(.25+1.1*uK.z)*(1.15-uK.y), ang=min(run,acos(clamp(-s0.y,-1.,1.))-.05);
          vec3 ax=normalize(cross(s0,vec3(0.,-1.,0.))+1e-4), s1=s0*cos(ang)+cross(ax,s0)*sin(ang);   /* rolled downhill along its great circle */
          float r=(.07+.14*sqrt(smoothstep(0.,.3,ag)))*(.7+.6*h31(vec3(fk,4.,4.))), fade=1.-smoothstep(.85,1.,ag);
          float db=length(q-s1); h=max(h,sqrt(max(1.-db*db/(r*r),0.))*r*.55*fade);   /* the blob, a dome */
          float u, dt=mlArc(q,s0,s1,u), th=r*.35*(.35+.65*u), hw=r*.8*sqrt(.35+.65*u); h=max(h,sqrt(max(1.-dt*dt/(hw*hw),0.))*th*fade); }   /* its trail, thinner toward the tail */
        return max(h,0.); }
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ vec3 q=normalize(p); float h=mlH(q,t); vec3 ln=toL(n), ta=normalize(cross(ln,vec3(.31,1.,.17))), tb=cross(ln,ta); float e=.012;
        vec2 g=vec2(mlH(normalize(q+ta*e),t)-h,mlH(normalize(q+tb*e),t)-h)/e;
        vec3 nl=normalize(ln-(ta*g.x+tb*g.y)*1.6), nw=n+2.*cross(uQ.xyz,cross(uQ.xyz,nl-ln)+uQ.w*(nl-ln));   /* the film bends the surface */
        nw=normalize(nw); int fi=int(clamp(uK.w,0.,4.)+.5); vec3 bc=mlC[fi]; vec4 bf=mlF[fi]; float wet=smoothstep(0.,.006,h), rg=mix(bf.x,bf.y,wet)+.05*(noise(p*30.)-.5)*(1.-.6*wet);
        vec3 R=reflect(V,nw); float F0=mix(.04*bf.w,1.,bf.z), F=F0+(1.-F0)*pow(1.-max(dot(nw,-V),0.),5.); vec3 sc=mix(vec3(1.),bc,bf.z);
        float men=smoothstep(0.,.003,h)*(1.-smoothstep(.003,.018,h));   /* the meniscus where the film meets the dry body */
        F=min(F+men*.35,1.); bc*=1.-men*.45; int cc; float sh=geShadow(vW,nw,cc);
        vec3 dif=bc*(1.-F)*(1.-bf.z)*(uSunC*max(dot(nw,uSunL),0.)*sh+geSpot(vW,nw)+mix(uAmbG,uAmbS,nw.y*.5+.5));   /* lit with the bent normal, so the blobs show */
        gLit=0.; gEm=(dif+skyC(R,rg*8.)*F*sc+uSunC*pow(max(dot(R,uSunL),0.),mix(900.,20.,rg))*F*sc*3.*sh)/(1.+uDayB*dot(uAmbS,vec3(.2126,.7152,.0722))); return vec4(0.,0.,0.,1.); }` },
  { name: 'Tension (clinging water)', from: 'Tension (Codevember #14): water film, IOR, striped plastic finish, taps', blend: 'opaque', glsl: `
      vec3 ry(vec3 q,float a){ float c=cos(a), s=sin(a); return vec3(c*q.x+s*q.z,q.y,-s*q.x+c*q.z); }
      float box(vec3 q){ vec3 b=abs(q)-vec3(.4); return length(max(b,0.))+min(max(b.x,max(b.y,b.z)),0.)-.08; }   /* the floating object inside the water */
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ float tper=10./max(uK.z,.1), k=floor(t/tper), ag=fract(t/tper)*tper;   /* random taps: the sketch's 2.5 per 10 s */ vec3 tp=normalize(vec3(sin(k*12.9),cos(k*7.3),sin(k*4.1)));   /* a tap every 3 s rings the water */
        float d=acos(clamp(dot(normalize(p),tp),-1.,1.)), rip=sin(d*28.-ag*9.)*exp(-ag*1.2*uK.x)*exp(-d*1.5); vec3 ln=toL(n); ln=normalize(ln+rip*.15*normalize(cross(ln,vec3(.3,1.,.2))));
        vec3 rr=refract(toL(V),ln,1./uK.y), q=p;   /* the water's IOR (sketch 1.2) */ float tt=0., an=t*.2; bool hit=false;
        for(int i=0;i<28;i++){ q=p+rr*tt; float sd=box(ry(q,an)); if(sd<.003){ hit=true; break; } tt+=sd; if(tt>2.2) break; }
        vec3 L=toL(uSunL), inner=skyC(rr,1.)*vec3(.7,.85,.9);
        if(hit){ vec2 e=vec2(.003,0.); vec3 on=normalize(vec3(box(ry(q+e.xyy,an))-box(ry(q-e.xyy,an)),box(ry(q+e.yxy,an))-box(ry(q-e.yxy,an)),box(ry(q+e.yyx,an))-box(ry(q-e.yyx,an))));
          vec3 oq=ry(q,an); float sw=1.-smoothstep(-.03,.03,abs(fract(oq.y*6.*.5)-.5)-.25);   /* Striped plastic: square(s.y/2), #f2efe8 and #1d4f8f */
          vec3 alb=mix(vec3(.887,.862,.807),vec3(.012,.078,.275),sw); vec3 hv=normalize(L-rr);
          inner=(alb*(uSunC*max(dot(on,L),0.)*.8+uAmbS*.6)+uSunC*pow(max(dot(on,hv),0.),40.)*.15)*vec3(.85,.93,.97); }   /* seen through the water, a little tinted */   /* seen through the water, tinted */
        float F=.03+.97*fres(n,V,5.); gLit=0.; gEm=mix(inner,skyC(reflect(V,n),0.),F)+vec3(.8,.9,1.)*max(rip,0.)*.3+uSunC*pow(max(dot(reflect(V,n),uSunL),0.),300.)*3.; return vec4(0.,0.,0.,1.); }` },
  { name: 'Neural sphere (firing nodes)', from: 'Neural Sphere (new_effects36)', blend: 'premul', glsl: `
      /* ported from Neural Sphere: its icosphere lattice (detail 2: 162 nodes, 480 links), dark glossy balls (#0c0d11, node size .085 of radius 1.2) joined by thin links
         (#7f9cc8); sparks (2.2 a second) fire a node, pulses run along its links at the pulse speed (2.2) and fire neighbours with probability .45 a hop for 2 hops; every
         4 s a burst cascades 5 hops; firing nodes glow #4f8dff to #f2f7ff and fade (3.2 a second). The sketch runs the graph on the CPU; here the firing is replayed as
         spreading waves (hops counted by angle, .30 rad a link), each node and link deciding by its own hash. uK: sparks a second, propagation, burst every (s), glow */
      const vec3 nsV[162]=vec3[162](vec3(-0.5257,0.8507,0.0000),vec3(0.5257,0.8507,0.0000),vec3(-0.5257,-0.8507,0.0000),vec3(0.5257,-0.8507,0.0000),vec3(0.0000,-0.5257,0.8507),vec3(0.0000,0.5257,0.8507),vec3(0.0000,-0.5257,-0.8507),vec3(0.0000,0.5257,-0.8507),vec3(0.8507,0.0000,-0.5257),vec3(0.8507,0.0000,0.5257),vec3(-0.8507,0.0000,-0.5257),vec3(-0.8507,0.0000,0.5257),vec3(-0.8090,0.5000,0.3090),vec3(-0.5000,0.3090,0.8090),vec3(-0.3090,0.8090,0.5000),vec3(0.3090,0.8090,0.5000),vec3(0.0000,1.0000,0.0000),vec3(0.3090,0.8090,-0.5000),vec3(-0.3090,0.8090,-0.5000),vec3(-0.5000,0.3090,-0.8090),vec3(-0.8090,0.5000,-0.3090),vec3(-1.0000,0.0000,0.0000),vec3(0.5000,0.3090,0.8090),vec3(0.8090,0.5000,0.3090),vec3(-0.5000,-0.3090,0.8090),vec3(0.0000,0.0000,1.0000),vec3(-0.8090,-0.5000,-0.3090),vec3(-0.8090,-0.5000,0.3090),vec3(0.0000,0.0000,-1.0000),vec3(-0.5000,-0.3090,-0.8090),vec3(0.8090,0.5000,-0.3090),vec3(0.5000,0.3090,-0.8090),vec3(0.8090,-0.5000,0.3090),vec3(0.5000,-0.3090,0.8090),vec3(0.3090,-0.8090,0.5000),vec3(-0.3090,-0.8090,0.5000),vec3(0.0000,-1.0000,0.0000),vec3(-0.3090,-0.8090,-0.5000),vec3(0.3090,-0.8090,-0.5000),vec3(0.5000,-0.3090,-0.8090),vec3(0.8090,-0.5000,-0.3090),vec3(1.0000,0.0000,0.0000),vec3(-0.6938,0.7020,0.1606),vec3(-0.5878,0.6882,0.4253),vec3(-0.4339,0.8627,0.2599),vec3(-0.7020,0.1606,0.6938),vec3(-0.6882,0.4253,0.5878),vec3(-0.8627,0.2599,0.4339),vec3(-0.1606,0.6938,0.7020),vec3(-0.4253,0.5878,0.6882),vec3(-0.2599,0.4339,0.8627),vec3(-0.1625,0.9511,0.2629),vec3(-0.2733,0.9619,0.0000),vec3(0.1606,0.6938,0.7020),vec3(0.0000,0.8507,0.5257),vec3(0.2733,0.9619,0.0000),vec3(0.1625,0.9511,0.2629),vec3(0.4339,0.8627,0.2599),vec3(-0.1625,0.9511,-0.2629),vec3(-0.4339,0.8627,-0.2599),vec3(0.4339,0.8627,-0.2599),vec3(0.1625,0.9511,-0.2629),vec3(-0.1606,0.6938,-0.7020),vec3(0.0000,0.8507,-0.5257),vec3(0.1606,0.6938,-0.7020),vec3(-0.5878,0.6882,-0.4253),vec3(-0.6938,0.7020,-0.1606),vec3(-0.2599,0.4339,-0.8627),vec3(-0.4253,0.5878,-0.6882),vec3(-0.8627,0.2599,-0.4339),vec3(-0.6882,0.4253,-0.5878),vec3(-0.7020,0.1606,-0.6938),vec3(-0.8507,0.5257,0.0000),vec3(-0.9619,0.0000,-0.2733),vec3(-0.9511,0.2629,-0.1625),vec3(-0.9511,0.2629,0.1625),vec3(-0.9619,0.0000,0.2733),vec3(0.5878,0.6882,0.4253),vec3(0.6938,0.7020,0.1606),vec3(0.2599,0.4339,0.8627),vec3(0.4253,0.5878,0.6882),vec3(0.8627,0.2599,0.4339),vec3(0.6882,0.4253,0.5878),vec3(0.7020,0.1606,0.6938),vec3(-0.2629,0.1625,0.9511),vec3(0.0000,0.2733,0.9619),vec3(-0.7020,-0.1606,0.6938),vec3(-0.5257,0.0000,0.8507),vec3(0.0000,-0.2733,0.9619),vec3(-0.2629,-0.1625,0.9511),vec3(-0.2599,-0.4339,0.8627),vec3(-0.9511,-0.2629,0.1625),vec3(-0.8627,-0.2599,0.4339),vec3(-0.8627,-0.2599,-0.4339),vec3(-0.9511,-0.2629,-0.1625),vec3(-0.6938,-0.7020,0.1606),vec3(-0.8507,-0.5257,0.0000),vec3(-0.6938,-0.7020,-0.1606),vec3(-0.5257,0.0000,-0.8507),vec3(-0.7020,-0.1606,-0.6938),vec3(0.0000,0.2733,-0.9619),vec3(-0.2629,0.1625,-0.9511),vec3(-0.2599,-0.4339,-0.8627),vec3(-0.2629,-0.1625,-0.9511),vec3(0.0000,-0.2733,-0.9619),vec3(0.4253,0.5878,-0.6882),vec3(0.2599,0.4339,-0.8627),vec3(0.6938,0.7020,-0.1606),vec3(0.5878,0.6882,-0.4253),vec3(0.7020,0.1606,-0.6938),vec3(0.6882,0.4253,-0.5878),vec3(0.8627,0.2599,-0.4339),vec3(0.6938,-0.7020,0.1606),vec3(0.5878,-0.6882,0.4253),vec3(0.4339,-0.8627,0.2599),vec3(0.7020,-0.1606,0.6938),vec3(0.6882,-0.4253,0.5878),vec3(0.8627,-0.2599,0.4339),vec3(0.1606,-0.6938,0.7020),vec3(0.4253,-0.5878,0.6882),vec3(0.2599,-0.4339,0.8627),vec3(0.1625,-0.9511,0.2629),vec3(0.2733,-0.9619,0.0000),vec3(-0.1606,-0.6938,0.7020),vec3(0.0000,-0.8507,0.5257),vec3(-0.2733,-0.9619,0.0000),vec3(-0.1625,-0.9511,0.2629),vec3(-0.4339,-0.8627,0.2599),vec3(0.1625,-0.9511,-0.2629),vec3(0.4339,-0.8627,-0.2599),vec3(-0.4339,-0.8627,-0.2599),vec3(-0.1625,-0.9511,-0.2629),vec3(0.1606,-0.6938,-0.7020),vec3(0.0000,-0.8507,-0.5257),vec3(-0.1606,-0.6938,-0.7020),vec3(0.5878,-0.6882,-0.4253),vec3(0.6938,-0.7020,-0.1606),vec3(0.2599,-0.4339,-0.8627),vec3(0.4253,-0.5878,-0.6882),vec3(0.8627,-0.2599,-0.4339),vec3(0.6882,-0.4253,-0.5878),vec3(0.7020,-0.1606,-0.6938),vec3(0.8507,-0.5257,0.0000),vec3(0.9619,0.0000,-0.2733),vec3(0.9511,-0.2629,-0.1625),vec3(0.9511,-0.2629,0.1625),vec3(0.9619,0.0000,0.2733),vec3(0.2629,-0.1625,0.9511),vec3(0.5257,0.0000,0.8507),vec3(0.2629,0.1625,0.9511),vec3(-0.5878,-0.6882,0.4253),vec3(-0.4253,-0.5878,0.6882),vec3(-0.6882,-0.4253,0.5878),vec3(-0.4253,-0.5878,-0.6882),vec3(-0.5878,-0.6882,-0.4253),vec3(-0.6882,-0.4253,-0.5878),vec3(0.5257,0.0000,-0.8507),vec3(0.2629,-0.1625,-0.9511),vec3(0.2629,0.1625,-0.9511),vec3(0.9511,0.2629,0.1625),vec3(0.9511,0.2629,-0.1625),vec3(0.8507,0.5257,0.0000));
      const ivec2 nsE[480]=ivec2[480](ivec2(0,42),ivec2(0,44),ivec2(0,52),ivec2(0,59),ivec2(0,66),ivec2(1,55),ivec2(1,57),ivec2(1,60),ivec2(1,78),ivec2(1,107),ivec2(2,95),ivec2(2,97),ivec2(2,125),ivec2(2,127),ivec2(2,130),ivec2(3,112),ivec2(3,114),ivec2(3,122),ivec2(3,129),ivec2(3,136),ivec2(4,88),ivec2(4,90),ivec2(4,118),ivec2(4,120),ivec2(4,123),ivec2(5,48),ivec2(5,50),ivec2(5,53),ivec2(5,79),ivec2(5,85),ivec2(6,102),ivec2(6,104),ivec2(6,132),ivec2(6,134),ivec2(6,137),ivec2(7,62),ivec2(7,64),ivec2(7,67),ivec2(7,100),ivec2(7,106),ivec2(8,109),ivec2(8,111),ivec2(8,139),ivec2(8,141),ivec2(8,143),ivec2(9,81),ivec2(9,83),ivec2(9,115),ivec2(9,117),ivec2(9,146),ivec2(10,69),ivec2(10,71),ivec2(10,73),ivec2(10,93),ivec2(10,99),ivec2(11,45),ivec2(11,47),ivec2(11,76),ivec2(11,86),ivec2(11,92),ivec2(12,42),ivec2(12,43),ivec2(12,46),ivec2(12,47),ivec2(12,72),ivec2(12,75),ivec2(13,45),ivec2(13,46),ivec2(13,49),ivec2(13,50),ivec2(13,84),ivec2(13,87),ivec2(14,43),ivec2(14,44),ivec2(14,48),ivec2(14,49),ivec2(14,51),ivec2(14,54),ivec2(15,53),ivec2(15,54),ivec2(15,56),ivec2(15,57),ivec2(15,77),ivec2(15,80),ivec2(16,51),ivec2(16,52),ivec2(16,55),ivec2(16,56),ivec2(16,58),ivec2(16,61),ivec2(17,60),ivec2(17,61),ivec2(17,63),ivec2(17,64),ivec2(17,105),ivec2(17,108),ivec2(18,58),ivec2(18,59),ivec2(18,62),ivec2(18,63),ivec2(18,65),ivec2(18,68),ivec2(19,67),ivec2(19,68),ivec2(19,70),ivec2(19,71),ivec2(19,98),ivec2(19,101),ivec2(20,65),ivec2(20,66),ivec2(20,69),ivec2(20,70),ivec2(20,72),ivec2(20,74),ivec2(21,73),ivec2(21,74),ivec2(21,75),ivec2(21,76),ivec2(21,91),ivec2(21,94),ivec2(22,79),ivec2(22,80),ivec2(22,82),ivec2(22,83),ivec2(22,148),ivec2(22,149),ivec2(23,77),ivec2(23,78),ivec2(23,81),ivec2(23,82),ivec2(23,159),ivec2(23,161),ivec2(24,86),ivec2(24,87),ivec2(24,89),ivec2(24,90),ivec2(24,151),ivec2(24,152),ivec2(25,84),ivec2(25,85),ivec2(25,88),ivec2(25,89),ivec2(25,147),ivec2(25,149),ivec2(26,93),ivec2(26,94),ivec2(26,96),ivec2(26,97),ivec2(26,154),ivec2(26,155),ivec2(27,91),ivec2(27,92),ivec2(27,95),ivec2(27,96),ivec2(27,150),ivec2(27,152),ivec2(28,100),ivec2(28,101),ivec2(28,103),ivec2(28,104),ivec2(28,157),ivec2(28,158),ivec2(29,98),ivec2(29,99),ivec2(29,102),ivec2(29,103),ivec2(29,153),ivec2(29,155),ivec2(30,107),ivec2(30,108),ivec2(30,110),ivec2(30,111),ivec2(30,160),ivec2(30,161),ivec2(31,105),ivec2(31,106),ivec2(31,109),ivec2(31,110),ivec2(31,156),ivec2(31,158),ivec2(32,112),ivec2(32,113),ivec2(32,116),ivec2(32,117),ivec2(32,142),ivec2(32,145),ivec2(33,115),ivec2(33,116),ivec2(33,119),ivec2(33,120),ivec2(33,147),ivec2(33,148),ivec2(34,113),ivec2(34,114),ivec2(34,118),ivec2(34,119),ivec2(34,121),ivec2(34,124),ivec2(35,123),ivec2(35,124),ivec2(35,126),ivec2(35,127),ivec2(35,150),ivec2(35,151),ivec2(36,121),ivec2(36,122),ivec2(36,125),ivec2(36,126),ivec2(36,128),ivec2(36,131),ivec2(37,130),ivec2(37,131),ivec2(37,133),ivec2(37,134),ivec2(37,153),ivec2(37,154),ivec2(38,128),ivec2(38,129),ivec2(38,132),ivec2(38,133),ivec2(38,135),ivec2(38,138),ivec2(39,137),ivec2(39,138),ivec2(39,140),ivec2(39,141),ivec2(39,156),ivec2(39,157),ivec2(40,135),ivec2(40,136),ivec2(40,139),ivec2(40,140),ivec2(40,142),ivec2(40,144),ivec2(41,143),ivec2(41,144),ivec2(41,145),ivec2(41,146),ivec2(41,159),ivec2(41,160),ivec2(42,43),ivec2(42,44),ivec2(42,66),ivec2(42,72),ivec2(43,44),ivec2(43,46),ivec2(43,49),ivec2(44,51),ivec2(44,52),ivec2(45,46),ivec2(45,47),ivec2(45,86),ivec2(45,87),ivec2(46,47),ivec2(46,49),ivec2(47,75),ivec2(47,76),ivec2(48,49),ivec2(48,50),ivec2(48,53),ivec2(48,54),ivec2(49,50),ivec2(50,84),ivec2(50,85),ivec2(51,52),ivec2(51,54),ivec2(51,56),ivec2(52,58),ivec2(52,59),ivec2(53,54),ivec2(53,79),ivec2(53,80),ivec2(54,56),ivec2(55,56),ivec2(55,57),ivec2(55,60),ivec2(55,61),ivec2(56,57),ivec2(57,77),ivec2(57,78),ivec2(58,59),ivec2(58,61),ivec2(58,63),ivec2(59,65),ivec2(59,66),ivec2(60,61),ivec2(60,107),ivec2(60,108),ivec2(61,63),ivec2(62,63),ivec2(62,64),ivec2(62,67),ivec2(62,68),ivec2(63,64),ivec2(64,105),ivec2(64,106),ivec2(65,66),ivec2(65,68),ivec2(65,70),ivec2(66,72),ivec2(67,68),ivec2(67,100),ivec2(67,101),ivec2(68,70),ivec2(69,70),ivec2(69,71),ivec2(69,73),ivec2(69,74),ivec2(70,71),ivec2(71,98),ivec2(71,99),ivec2(72,74),ivec2(72,75),ivec2(73,74),ivec2(73,93),ivec2(73,94),ivec2(74,75),ivec2(75,76),ivec2(76,91),ivec2(76,92),ivec2(77,78),ivec2(77,80),ivec2(77,82),ivec2(78,107),ivec2(78,161),ivec2(79,80),ivec2(79,85),ivec2(79,149),ivec2(80,82),ivec2(81,82),ivec2(81,83),ivec2(81,146),ivec2(81,159),ivec2(82,83),ivec2(83,115),ivec2(83,148),ivec2(84,85),ivec2(84,87),ivec2(84,89),ivec2(85,149),ivec2(86,87),ivec2(86,92),ivec2(86,152),ivec2(87,89),ivec2(88,89),ivec2(88,90),ivec2(88,120),ivec2(88,147),ivec2(89,90),ivec2(90,123),ivec2(90,151),ivec2(91,92),ivec2(91,94),ivec2(91,96),ivec2(92,152),ivec2(93,94),ivec2(93,99),ivec2(93,155),ivec2(94,96),ivec2(95,96),ivec2(95,97),ivec2(95,127),ivec2(95,150),ivec2(96,97),ivec2(97,130),ivec2(97,154),ivec2(98,99),ivec2(98,101),ivec2(98,103),ivec2(99,155),ivec2(100,101),ivec2(100,106),ivec2(100,158),ivec2(101,103),ivec2(102,103),ivec2(102,104),ivec2(102,134),ivec2(102,153),ivec2(103,104),ivec2(104,137),ivec2(104,157),ivec2(105,106),ivec2(105,108),ivec2(105,110),ivec2(106,158),ivec2(107,108),ivec2(107,161),ivec2(108,110),ivec2(109,110),ivec2(109,111),ivec2(109,141),ivec2(109,156),ivec2(110,111),ivec2(111,143),ivec2(111,160),ivec2(112,113),ivec2(112,114),ivec2(112,136),ivec2(112,142),ivec2(113,114),ivec2(113,116),ivec2(113,119),ivec2(114,121),ivec2(114,122),ivec2(115,116),ivec2(115,117),ivec2(115,148),ivec2(116,117),ivec2(116,119),ivec2(117,145),ivec2(117,146),ivec2(118,119),ivec2(118,120),ivec2(118,123),ivec2(118,124),ivec2(119,120),ivec2(120,147),ivec2(121,122),ivec2(121,124),ivec2(121,126),ivec2(122,128),ivec2(122,129),ivec2(123,124),ivec2(123,151),ivec2(124,126),ivec2(125,126),ivec2(125,127),ivec2(125,130),ivec2(125,131),ivec2(126,127),ivec2(127,150),ivec2(128,129),ivec2(128,131),ivec2(128,133),ivec2(129,135),ivec2(129,136),ivec2(130,131),ivec2(130,154),ivec2(131,133),ivec2(132,133),ivec2(132,134),ivec2(132,137),ivec2(132,138),ivec2(133,134),ivec2(134,153),ivec2(135,136),ivec2(135,138),ivec2(135,140),ivec2(136,142),ivec2(137,138),ivec2(137,157),ivec2(138,140),ivec2(139,140),ivec2(139,141),ivec2(139,143),ivec2(139,144),ivec2(140,141),ivec2(141,156),ivec2(142,144),ivec2(142,145),ivec2(143,144),ivec2(143,160),ivec2(144,145),ivec2(145,146),ivec2(146,159),ivec2(147,148),ivec2(147,149),ivec2(148,149),ivec2(150,151),ivec2(150,152),ivec2(151,152),ivec2(153,154),ivec2(153,155),ivec2(154,155),ivec2(156,157),ivec2(156,158),ivec2(157,158),ivec2(159,160),ivec2(159,161),ivec2(160,161));
      vec3 nsW(vec3 v){ return v+2.*cross(uQ.xyz,cross(uQ.xyz,v)+uQ.w*v); }
      const float nsR=.78, nsEA=.3005, nsSp=2.2;   /* sphere radius here, angle of one link, pulse speed (links a second at radius 1.2: 2.2/.36) */
      vec4 nsEv(int e,float T){ float per=e<5?1./max(uK.x,.05):max(uK.z,.5), k=floor(T/per)-float(e<5?e:e-5), ts=k*per; float src=floor(h31(vec3(k,e<5?1.:2.,7.))*161.99);   /* source node and time of an event */
        return vec4(float(src),ts,e<5?2.:5.,e<5?uK.y:1.); }
      float nsAct(int ni,float T){ vec3 v=nsV[ni]; float a=0.;
        for(int e=0;e<7;e++){ if(e>=5&&uK.z<=0.) break; vec4 ev=nsEv(e,T); vec3 sv=nsV[int(ev.x)]; float hop=floor(acos(clamp(dot(v,sv),-1.,1.))/nsEA+.5); if(hop>ev.z) continue;
          if(hop>0.&&h31(vec3(float(ni),ev.y,3.))>pow(ev.w,hop)) continue; float ta=ev.y+hop*.36/nsSp*1.2, dt=T-ta; if(dt>=0.) a=max(a,exp(-3.2*dt)); }
        return a; }
      vec4 fx(vec3 p,vec3 n,vec3 V,float T){ vec3 ro,rd; gLit=0.; gEm=vec3(0.); if(!orbRay(V,ro,rd)) return vec4(0.);
        float sp=T*.12, cs=cos(sp), sn=sin(sp); mat3 Rm=mat3(cs,0.,-sn,0.,1.,0.,sn,0.,cs); ro=Rm*ro; rd=Rm*rd;   /* the sketch's slow spin */
        float br=.085/1.2*nsR, tb=1e9; int hi=-1;
        for(int i=0;i<162;i++){ vec3 c=nsV[i]*nsR, oc=ro-c; float b=dot(oc,rd), h=b*b-dot(oc,oc)+br*br; if(h<0.) continue; float tt=-b-sqrt(h); if(tt>0.&&tt<tb){ tb=tt; hi=i; } }
        vec3 col=vec3(0.), glow=vec3(.078,.266,1.), hot=vec3(.888,.930,1.), lc=vec3(.212,.332,.578); float a=0.;
        if(hi>=0){ vec3 x=ro+rd*tb, nl=normalize(x-nsV[hi]*nsR), nw=nsW(transpose(Rm)*nl), vd=nsW(transpose(Rm)*rd); float nv=max(dot(nw,-vd),0.), fr=.04+.96*pow(1.-nv,5.); vec3 R=reflect(vd,nw), H=normalize(uSunL-vd);
          vec3 base=vec3(.0037,.0040,.0056); col=base*(uSunC*max(dot(nw,uSunL),0.)+mix(uAmbG,uAmbS,nw.y*.5+.5))*2.+skyC(R,1.)*fr*1.5+uSunC*pow(max(dot(nw,H),0.),90.)*.15;
          float ac=nsAct(hi,T); col=mix(col,mix(glow,hot,smoothstep(.2,.9,ac))*uK.w*(.6+.4*pow(nv,.5)),smoothstep(.02,.5,ac)); a=1.; }
        float lw=.0035;   /* the links: thin lines, faint, lit by the pulses running along them */
        for(int e=0;e<480;e++){ vec3 A=nsV[nsE[e].x]*nsR, B=nsV[nsE[e].y]*nsR, ba=B-A, oa=ro-A; float bb=dot(ba,ba), rb=dot(rd,ba), den=bb-rb*rb; if(den<1e-7) continue;
          float s=clamp((dot(oa,ba)-dot(oa,rd)*rb)/den,0.,1.), tr=dot(A+ba*s-ro,rd); if(tr<0.||tr>tb) continue; float dd=length(ro+rd*tr-A-ba*s); if(dd>lw*4.) continue;
          float on=exp(-dd*dd/(lw*lw)), pl=0.;
          for(int k=0;k<7;k++){ if(k>=5&&uK.z<=0.) break; vec4 ev=nsEv(k,T); vec3 sv=nsV[int(ev.x)]; float ha=acos(clamp(dot(normalize(A),sv),-1.,1.))/nsEA, hb=acos(clamp(dot(normalize(B),sv),-1.,1.))/nsEA;
            float h0=min(ha,hb); if(floor(h0+.5)>=ev.z||abs(ha-hb)<.3) continue; float fr2=(T-ev.y)*nsSp/1.2/.36-floor(h0+.5);   /* how far the pulse has come along this link */
            if(fr2<0.||fr2>1.) continue; float alongS=ha<hb?s:1.-s; pl=max(pl,smoothstep(.15,0.,abs(alongS-fr2))); }
          col+=(lc*.12+mix(glow,hot,.5)*pl*uK.w*.6)*on; a=max(a,on*.8); }
        gEm=col/(1.+uDayB*dot(uAmbS,vec3(.2126,.7152,.0722))*(hi>=0?1.:0.)); return vec4(0.,0.,0.,a); }` },
  { name: 'Bolt (lightning in glass)', from: 'Bolt (Codevember 2026 #21, Jaume Sanchez)', blend: 'premul', glsl: `
      /* ported from Bolt (new_effects45): a clear glass ball (refraction 1.5). Each object gets 12 s (Change every) and is struck 5 s before the end: for a second the
         charge gathers and filaments arc over the glass as in a plasma ball, then the return stroke flashes white with a restrike or two inside a quarter second, and the
         discharge is left frozen in the glass as a Lichtenberg figure running out from the strike point, white-hot, cooling to white fractures lit by the warm lamp
         below (lamp .6). Here the figure is a branching tree (5 fronds splitting three times, grown along its paths) instead of the sketch's
         space-colonisation growth. uK: change every (s), refraction, figure density, lamp */
      vec3 btA[75], btB[75]; float btD[75];
      void btTree(vec3 S,float cy){ for(int f=0;f<5;f++) for(int k=0;k<15;k++){ int id=f*15+k; float fk=float(id), lv=k<1?0.:k<3?1.:k<7?2.:3.;   /* 5 fronds, each splitting in two, three times */
          vec3 rn=vec3(h31(vec3(fk,cy,1.)),h31(vec3(fk,cy,2.)),h31(vec3(fk,cy,3.)))-.5; vec3 a, d0; float dist;
          if(k==0){ a=S; d0=normalize(-S*.9+rn*(1.1+uK.z*.6)); dist=0.; } else { int pi=f*15+(k-1)/2; a=btB[pi]; d0=normalize(normalize(btB[pi]-btA[pi])+rn*(.9+uK.z*.8)); dist=btD[pi]+length(btB[pi]-btA[pi]); }
          float len=.42*pow(.66,lv)*(.7+.6*h31(vec3(fk,cy,4.))); vec3 b=a+d0*len; float lb=length(b); if(lb>.94) b*=.94/lb;
          btA[id]=a; btB[id]=b; btD[id]=dist; } }
      vec4 fx(vec3 p,vec3 n,vec3 V,float T){ vec3 ro,rd; gLit=0.; gEm=vec3(0.); if(!orbRay(V,ro,rd)) return vec4(0.);
        float b=dot(ro,rd), h=b*b-dot(ro,ro)+.97*.97; if(h<0.) return vec4(0.); h=sqrt(h); float t0=max(-b-h,0.), t1=-b+h;
        float per=max(uK.x,5.), cy=floor(T/per), lt=T-cy*per, ts=per-5., ds=lt-ts;   /* time since the strike (negative: before it) */
        vec3 S=normalize(vec3(h31(vec3(cy,1.,1.))-.5,.6+.4*h31(vec3(cy,2.,1.)),h31(vec3(cy,3.,1.))-.5))*.97;   /* struck from above */
        float charge=smoothstep(-1.,-.1,ds)*(1.-step(0.,ds)), flash=ds>=0.&&ds<.25?(exp(-ds*40.)+.6*exp(-pow((ds-.09)*90.,2.))+.4*exp(-pow((ds-.17)*90.,2.))):0.;
        float grown=ds<0.?0.:min(2.2,ds*9.), cool=ds<0.?0.:clamp(ds/2.5,0.,1.);
        vec3 col=vec3(0.), lampC=vec3(1.,.6,.3)*uK.w;
        if(grown>0.){ btTree(S,cy); vec3 hot=mix(vec3(2.4,2.3,2.1)*3.,vec3(.85,.88,.95),cool);
          for(int e=0;e<75;e++){ float lv=float(e%15<1?0:e%15<3?1:e%15<7?2:3); if(btD[e]>grown) continue; vec3 A=btA[e], ba=btB[e]-A, oa=ro-A; float bl=length(ba), bb=bl*bl, rb=dot(rd,ba), den=bb-rb*rb; if(den<1e-8) continue;
            float s=clamp((dot(oa,ba)-dot(oa,rd)*rb)/den,0.,min(1.,(grown-btD[e])/bl)), tr=clamp(dot(A+ba*s-ro,rd),t0,t1); vec3 q=A+ba*s; float dd=length(ro+rd*tr-q), w=.007*pow(.75,lv);
            col+=(hot+lampC*smoothstep(.3,-1.,q.y)*1.6*cool)*(exp(-dd*dd/(w*w))+exp(-dd/(w*6.))*.08)*(1.-lv*.15); } }   /* the Lichtenberg figure: white-hot as it runs out, then cool white fractures lit from below */
        vec3 nn=normalize(ro+rd*t0);
        if(charge>0.){ float f1=abs(noise(nn*3.+vec3(0.,T*3.,0.))-.5), f2=abs(noise(nn*5.-vec3(T*2.,0.,0.))-.5); col+=vec3(.6,.7,1.6)*(exp(-f1*f1*3000.)+exp(-f2*f2*5000.)*.6)*charge*2.5; }   /* arcs over the glass while the charge gathers */
        col+=vec3(2.5,2.6,3.)*flash*2.;   /* the return stroke and its restrikes */
        float F=.04+.96*pow(1.-max(dot(n,-V),0.),5.); vec3 rf=skyC(refract(V,n,1./uK.y),1.)*.9;
        gEm=(mix(rf,skyC(reflect(V,n),0.),F)+col)/(1.+uDayB*dot(uAmbS,vec3(.2126,.7152,.0722))*.5); return vec4(0.,0.,0.,1.); }` },
  { name: 'Plasma globe', from: 'Plasma Globe (acher249/codevember-2026 #21 Bolt, plasma)', blend: 'premul', glsl: `
      /* ported from Plasma Globe (new_effects59, its filaments.ts model): lasting filaments from the electrode (radius .085) to the glass (inner .972); each foot lives
         2.5-10 s, rises with the hot gas and is pushed lazily aside, dies near the top and strikes again lower down; its line leaves the electrode, slerps over to the
         foot and undulates (the sketch's wave(): two broad sines and a faint third), pinched at both ends; white-hot core, gas halo from inner to outer colour, splash
         where it meets the glass, the gas glowing toward the middle, the electrode. Gas Classic. Here: one strand, no touch, no forked tips.
         uK: storm, halo, core width, brightness */
      vec3 pgIn=vec3(0.175,0.246,1.000), pgOut=vec3(1.000,0.040,0.456), pgCo=vec3(0.839,0.855,1.000);
      float pgWave(vec3 s,float x,float t){ return sin(x*(2.+s.x*1.6)+t*(.45+s.y*.5)+s.z*6.28)*.65+sin(x*(4.4+s.y*2.2)-t*(.8+s.z*.6)+s.x*6.28)*.28+sin(x*(8.+s.z*3.)+t*(1.6+s.x)+s.y*6.28)*.05; }
      vec3 pgSl(vec3 a,vec3 b,float t){ float c=clamp(dot(a,b),-1.,1.), th=acos(c)*t; vec3 r=normalize(b-a*c+1e-5); return a*cos(th)+r*sin(th); }
      vec3 pgFoot(float f,float T,out float shown,out vec3 sd){ float sp=2.5+h31(vec3(f,1.,1.))*8., ph=h31(vec3(f,2.,1.))*sp, tc=T+ph, c=floor(tc/sp), u=fract(tc/sp);
        float y0=mix(-.85,.45,h31(vec3(f,c,3.))), sp2=.35+uK.x*.7, y=min(y0+u*sp*.06*sp2,.95), a=h31(vec3(f,c,4.))*6.2832+sin(T*.3*sp2+f)*.15, r=sqrt(max(1.-y*y,0.));
        shown=smoothstep(0.,.04,u)*(1.-smoothstep(.85,1.,u))*(1.-smoothstep(.8,.95,y)); sd=normalize(vec3(h31(vec3(f,c,5.)),h31(vec3(f,c,6.)),h31(vec3(f,c,7.)))-.5+1e-3);
        return vec3(cos(a)*r,y,sin(a)*r); }
      vec4 fx(vec3 p,vec3 n,vec3 V,float T){ vec3 ro,rd; gLit=0.; gEm=vec3(0.); if(!orbRay(V,ro,rd)) return vec4(0.);
        float b=dot(ro,rd), h=b*b-dot(ro,ro)+1.; if(h<0.) return vec4(0.); h=sqrt(h); float t0=max(-b-h,0.), t1=-b+h, te=1e9;
        { float be=dot(ro,rd), he=be*be-dot(ro,ro)+.085*.085; if(he>0.) te=-be-sqrt(he); }
        vec3 col=vec3(0.); int cnt=int(40.*.62*(.5+uK.x*.5)); float cw=.006*uK.z, hw=.035*uK.y;
        for(int f=0;f<40;f++){ if(f>=cnt) break; float ff=float(f), sh; vec3 sd, ft=pgFoot(ff,T,sh,sd); if(sh<=.01) continue; vec3 d0=normalize(ft+sd*.9), s3=vec3(h31(vec3(ff,8.,1.)),h31(vec3(ff,9.,1.)),h31(vec3(ff,10.,1.)));
          vec3 prev=d0*.085; float best=9., bx=0.;
          for(int k=1;k<=12;k++){ float x=float(k)/12.; vec3 dir=pgSl(d0,ft,smoothstep(0.,1.,x)); vec3 sd2=normalize(sd-dir*dot(sd,dir)), bn=cross(dir,sd2); float pin=sin(3.14159*x);
            vec3 cur=dir*mix(.085,.972,x)+(sd2*pgWave(s3,x*3.,T)+bn*pgWave(s3.yzx,x*3.+1.7,T*1.1))*.09*pin;   /* the line, writhing, pinched at the ends */
            vec3 ba=cur-prev, oa=ro-prev; float bb=dot(ba,ba), rb=dot(rd,ba), den=bb-rb*rb; if(den>1e-8){ float s=clamp((dot(oa,ba)-dot(oa,rd)*rb)/den,0.,1.), tr=clamp(dot(prev+ba*s-ro,rd),t0,min(t1,te)); float dd=length(ro+rd*tr-prev-ba*s); if(dd<best){ best=dd; bx=x; } }
            prev=cur; }
          vec3 hc=mix(pgIn,pgOut,smoothstep(.3,1.,bx)); col+=(hc*exp(-best*best/(hw*hw))*.35+mix(pgCo,hc,.25)*exp(-best*best/(cw*cw))*2.2)*sh;
          vec3 nn=normalize(ro+rd*t1); float c=dot(nn,normalize(ft)); col+=mix(pgOut,pgCo,.3)*sh*(exp((c-1.)*600.)*1.4+exp((c-1.)*60.)*.12); }   /* the splash on the glass */
        float tcn=-dot(ro,rd); vec3 pc=ro+rd*tcn; float dc=length(pc); col+=mix(pgIn,pgOut,.4)*.035/(dc*dc+.02)*smoothstep(1.,.2,dc);   /* the gas glowing toward the middle */
        if(te<1e8){ vec3 en=normalize(ro+rd*te); float m=.6+.4*sin(en.x*23.+T*3.)*sin(en.y*19.-T*2.)*sin(en.z*21.); col=pgCo*(1.5+m)*1.4+pgIn*.8; }
        vec3 nw=n; float fr=.04+.96*pow(1.-max(dot(nw,-V),0.),5.); col+=skyC(reflect(V,nw),0.)*fr*.6;
        gEm=col*uK.w; return vec4(0.,0.,0.,clamp(fr*.6+.05,0.,1.)); }` },
  { name: 'Fire orb shield (flames in glass)', from: 'Fire Orb Shield', blend: 'premul', pad: 1.3, glsl: `${GE_FOS_GLSL}
      /* ported from Fire Orb Shield: three flame layers seen through the glass (the back wall, an inner shell and the front at grazing angles), a dark soot pool in the
         lower half with a glowing line where it meets the flames, the glass rim flickering with the flames, a key-light highlight, crackles that race over the glass,
         and a halo. Left out: the floor, its smoke ring, the embers and the cast and burn-out cycle, which belong to the example's stage. */
      vec4 fx(vec3 p,vec3 n,vec3 V,float T){ return foShield(V,T,uK.x,uK.y,uK.z,uK.w,1.); }` },
  { name: 'Shatter (high-speed burst)', from: 'Shatter (Codevember 2026 #2, Jaume Sanchez), subject Shell', blend: 'premul', glsl: `
      /* ported from Shatter (new_effects47): the surface torn along warped 3D Voronoi cracks into about 70 pieces with real thickness (.07), burst from one side, every
         piece at start + velocity*t so the moment plays as a high-speed photograph run slowly; subject Shell: matte #e9e8e4 outside (roughness .55), #1b1b1e inside,
         a lighter rim, a dark glossy core (#141416, roughness .35), chips flying out. Pieces fly straight out along their own direction (no tumble) and each burst
         replays every burst length. uK: burst length (s), explosion (0 = playing, else fixed), spray, side (0 radial .. 1 side burst) */
      vec3 shB; float shE, shCy;
      vec3 shCell(vec3 u,out float edge,out float id){ vec3 q=u*2.25+(vec3(noise(u*3.+11.),noise(u*3.+23.),noise(u*3.+37.))-.5)*.5+shCy*7.13; vec3 v=vor(q); edge=v.y*.5/2.25; id=v.z; return q; }   /* warped cells */
      float shOff(float id){ vec3 c=normalize(vec3(h31(vec3(id*91.,shCy,1.)),h31(vec3(id*37.,shCy,2.)),h31(vec3(id*53.,shCy,3.)))-.5); float side=mix(1.,pow(max(dot(c,shB)*.5+.5,0.),2.)*2.,uK.w);
        return shE*(.04+.42*side*(.6+.8*h31(vec3(id,shCy,5.)))); }   /* how far this piece has flown */
      float shMap(vec3 x,out int kind){ float r=length(x); vec3 u=x/max(r,1e-4); float edge, id; shCell(u,edge,id); float R=.58, th=.07*.6, d=shOff(id), gap=.006+shE*.035;
        float rad=abs(r-(R+d-th*.5))-th*.5, side=(gap-edge)*r*.9; float sh=max(rad,side), core=length(x)-(R-th)*.92; kind=sh<core?0:1;
        float ch=9.; if(uK.z>0.&&shE>.05){ for(int k=0;k<10;k++){ vec3 cd=normalize(vec3(h31(vec3(float(k),shCy,8.)),h31(vec3(float(k),shCy,9.)),h31(vec3(float(k),shCy,10.)))-.5+shB*uK.w*.6);
            vec3 cp=cd*(R+shE*(.2+.6*h31(vec3(float(k),shCy,11.)))*1.3); ch=min(ch,length(x-cp)-.018*uK.z); } }   /* chips of shell flying out */
        if(ch<min(sh,core)) kind=2; return min(min(sh,core),ch); }
      vec3 shW(vec3 v){ return v+2.*cross(uQ.xyz,cross(uQ.xyz,v)+uQ.w*v); }
      vec4 fx(vec3 p,vec3 n,vec3 V,float T){ vec3 ro,rd; gLit=0.; gEm=vec3(0.); if(!orbRay(V,ro,rd)) return vec4(0.);
        float b=dot(ro,rd), h=b*b-dot(ro,ro)+1.; if(h<0.) return vec4(0.); h=sqrt(h); float t=max(-b-h,0.), t1=-b+h;
        float pl=max(uK.x,1.), per=pl+2.; shCy=floor(T/per); float lt=T-shCy*per; shE=uK.y>0.?uK.y:smoothstep(0.,pl,lt)*(1.-smoothstep(pl+1.5,per,lt));   /* the burst, then intact again for the next */
        shB=normalize(vec3(h31(vec3(shCy,1.,4.))-.5,h31(vec3(shCy,2.,4.))-.3,h31(vec3(shCy,3.,4.))-.5)); int kind=0; bool hit=false;
        for(int i=0;i<110;i++){ float d=shMap(ro+rd*t,kind); if(d<.0012){ hit=true; break; } t+=clamp(d*.6,.002,.03); if(t>t1) break; }
        if(!hit) return vec4(0.);
        vec3 x=ro+rd*t; int kk; vec2 e=vec2(.0015,0.); float d0=shMap(x,kk); vec3 nl=normalize(vec3(shMap(x+e.xyy,kk),shMap(x+e.yxy,kk),shMap(x+e.yyx,kk))-d0), u=normalize(x), nw=shW(nl), vd=shW(rd);
        float fu=dot(nl,u); vec3 alb; float rg; if(kind==1){ alb=vec3(.007); rg=.35; } else if(fu>.55||kind==2){ alb=vec3(.815,.807,.776); rg=.55; } else if(fu<-.55){ alb=vec3(.011); rg=.45; } else { alb=vec3(.815,.807,.776)*.35; rg=.5; }
        int cc; vec3 wp=uC+shW(x)*uRad; float sh=geShadow(wp,nw,cc); vec3 R=reflect(vd,nw); float F=.04+.96*pow(1.-max(dot(nw,-vd),0.),5.);
        vec3 col=alb*(uSunC*max(dot(nw,uSunL),0.)*sh+geSpot(wp,nw)+mix(uAmbG,uAmbS,nw.y*.5+.5))+skyC(R,rg*7.)*F+uSunC*pow(max(dot(R,uSunL),0.),mix(500.,20.,rg))*F*sh;
        gEm=col/(1.+uDayB*dot(uAmbS,vec3(.2126,.7152,.0722))); return vec4(0.,0.,0.,1.); }` },
  { name: 'Gravity well (lensing void)', from: 'Gravity Well (index.html particleFX gravwell)', blend: 'premul', glsl: `
      /* ported from Gravity Well: rays bend toward the orb by lensing*radius/max(miss distance, radius/2)*.6 (its bend()); inside the horizon black but for a sharp rim
         (#c070ff, (b/r)^8), outside a rim band and a soft halo (its lensPost()); the particles are pulled in (pull 2) and swirled about a tilted axis (.2,1,.1) (swirl 2.5),
         coloured by age #c070ff, #ff70c0, white, and swallowed at the horizon. The 65k particles are drawn here as streaks gathered along the ray; the edge fades out
         where the bending is small so the scene shows through. uK: orb radius (x), lensing, swirl, particle brightness */
      vec3 gwW(vec3 v){ return v+2.*cross(uQ.xyz,cross(uQ.xyz,v)+uQ.w*v); }
      vec4 fx(vec3 p,vec3 n,vec3 V,float T){ vec3 ro,rd; gLit=0.; gEm=vec3(0.); if(!orbRay(V,ro,rd)) return vec4(0.);
        vec3 rim=vec3(0.527,0.162,1.000), c0=vec3(0.527,0.162,1.000), c1=vec3(1.000,0.162,0.527); float OR=.14*uK.x;
        float tc=dot(-ro,rd); vec3 cp=ro+rd*tc, v=-cp; float b=length(v); float la=tc>0.?b:1e9;
        vec3 d=tc<0.?rd:normalize(rd+v/max(b,1e-4)*uK.y*OR/max(b,OR*.5)*.6);   /* bend() */
        vec3 col; float a;
        if(la<OR){ col=rim*pow(la/OR,8.)*2.; a=1.; }   /* the horizon */
        else { a=clamp(uK.y*OR/max(la,1e-3)*.6*1.6-.05,0.,1.)*smoothstep(.9,.4,la); col=skyC(gwW(d),0.)*a+rim*exp(-pow((la-OR)/(OR*.12),2.))*1.5+rim*.15*exp(-(la-OR)/OR)*smoothstep(.9,.3,la); }   /* lensPost(); bent sky where it bends */
        vec3 A=normalize(vec3(.2,1.,.1)); float h=b*b; float hb=dot(ro,rd); float hh=hb*hb-dot(ro,ro)+1.; vec3 sw=vec3(0.);
        if(hh>0.){ hh=sqrt(hh); float t0=max(-hb-hh,0.), t1=-hb+hh; if(la<OR) t1=min(t1,tc-sqrt(max(OR*OR-la*la,0.))); float st=(t1-t0)/28.;
          for(int i=0;i<28;i++){ vec3 q=ro+rd*(t0+st*(float(i)+.5)); float r=length(q); if(r<OR*1.05) continue; vec3 ax=normalize(cross(A,vec3(1.,0.,0.))), ay=cross(A,ax);
            float ph=atan(dot(q,ay),dot(q,ax)), hz=dot(q,A), om=uK.z*.9/pow(r,1.5), age=clamp(1.-r,0.,1.);   /* faster close in, as the swirl term 1.5/sqrt(d) */
            float n1=noise(vec3((ph-T*om)*6.,r*22.-T*2.*uK.y,hz*24.)), n2=noise(vec3((ph-T*om)*11.+3.,r*40.,hz*40.)); float sp=smoothstep(.8,.97,n1)*.5+smoothstep(.9,.99,n2);
            vec3 cc=age<.5?mix(c0,c1,age*2.):mix(c1,vec3(1.),(age-.5)*2.); sw+=cc*sp*st*exp(-hz*hz*1.5)*smoothstep(1.,.8,r)*(1.+1./(r*4.)); } }   /* the swarm, coloured by age */
        col+=sw*uK.w*.9; a=max(a,clamp(length(sw)*uK.w*2.,0.,1.));
        gEm=col/(1.+uDayB*dot(uAmbS,vec3(.2126,.7152,.0722))*a); return vec4(0.,0.,0.,a); }` },
  { name: 'Stencil worlds cube', from: 'Stencil Worlds Cube (new_effects29 WbStencil)', blend: 'opaque', shape: 'cube', glsl: `
      /* ported from Stencil Worlds Cube: each face is a window into its own world, ray-marched inside the cube so the parallax is right as it turns: desert with dunes and
         two pyramids (+x), ocean with ice floes (-x), deep space with a ringed planet and a moon (+z), a neon grid with a spinning torus and pillars (-z), a crystal cave
         (top and bottom); each world its own sky, sun, soft shadows and ambient occlusion, its scene W() and shading wShade() as written; frame glow #cfe6ff on the edges.
         uK: world brightness, frame glow, march steps (x80), stencil mask view (0/1) */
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
        if(uK.w>.5) col=gW==0?vec3(1,.5,.1):gW==1?vec3(.1,.5,1):gW==2?vec3(.5,.2,1):gW==3?vec3(1,.1,.6):vec3(.2,1,.6);
        else { vec3 tx=(sign(ld)-lo)/ld; float tf=min(tx.x,min(tx.y,tx.z)), tt=.003; bool hit=false; int ns=int(80.*clamp(uK.z,.25,1.5));
          for(int i=0;i<120;i++){ if(i>=ns) break; float d=sW(lo+ld*tt); if(d<.0015){ hit=true; break; } tt+=d; if(tt>tf) break; }
          if(hit){ vec3 q=lo+ld*tt; sW(q); int m=gM; col=sShade(q,sNrm(q),ld,m); } else col=sSky(ld); }
        vec2 e2=fn.x!=0.?a.yz:fn.y!=0.?a.xz:a.xy; float fr=smoothstep(.955,.985,max(e2.x,e2.y));
        col=mix(col*uK.x,vec3(.604,.791,1.)*(.25+uK.y*1.4),fr);
        gLit=0.; gEm=col; return vec4(0.,0.,0.,1.); }` },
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
