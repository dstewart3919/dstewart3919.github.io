/* Predator Engine · the effect object · Fibonacci strands (torus) (effects/fx/fibonacci_strands.js). v188: moved out of effects/orbfx_list.js into its own file.
   From the library's Fibonacci Strands (Genuary 2026 #3, example id g26_fibonacci): nested levels of flat loops wound round a circle, 1, 2, 3, 5, 8, 13 and 21
   to a level, sliding round it; rainbow by level, metal, lit by the surroundings.
   Controls: the example's own, by its names, ranges and defaults (Levels, Inner / Outer size, start, length and frequency, Roughness, Metalness), and the two this
   effect had before (winding and slide speed, both 1 = the example).
   Engine systems: every strand is lit by the engine (sun through the shadow map, lamps, spot light, light probes, the sky cube as the example's environment map;
   effects/fx/_glsl_fxc.js); fog and the emissive layer through the system's wrapper (nothing here glows, so nothing goes to the bloom). */
const GE_FB_COL = (() => {
  const R = ['#ef4444', '#f97316', '#f59e0b', '#84cc16', '#10b981', '#06b6d4', '#3b82f6', '#8b5cf6', '#d946ef', '#f43f5e'].map(hex2lin), n = R.length, o = [];
  for (let i = 1; i <= 7; i++) {
    const t = (i - 1) / 6, a = Math.floor(t * n * .9999), b = Math.min(a + 1, n - 1), p = (t - a / n) * n;
    o.push([0, 1, 2].map(k => R[a][k] + (R[b][k] - R[a][k]) * p));
  }
  return o;
})(); /* the example's gradient.getAt per level */
geOrbFxC({ name: 'Fibonacci strands (torus)', from: 'Fibonacci Strands (Genuary 2026 #3)', blend: 'premul', pad: 1.2, glsl: `${GE_FXC_GLSL}
      /* ported from Fibonacci Strands (new_effects52). Level i (1..7) holds fibonacci(i) strands. A strand is the example's mesh, a torus (.1 / .05, 1.5 wide)
         bent along a unit circle: its length covers the part [start, start + length] of the circle, counted from the strand's own sliding offset; its cross-section
         is scaled by the level's size; it is held off the circle by the level's distance (each level .1 further out) at the angle
         startAngle + j/strands*2pi + a*frequency, a = the angle along the circle counted on from the offset. Size, start, length and frequency run from their Inner
         to their Outer value by level, as the example maps them. Ray-marched: the torus's own distance, turned into a world distance by how the bend stretches it. */
      const vec3 fbCol[7]=vec3[7](${GE_FB_COL.map(c => `vec3(${c.map(v => v.toFixed(4)).join(',')})`).join(',')});
      float fbT; vec3 fbHitCol;
      float fbMap(vec3 x,bool wantCol){ vec3 P=x*1.75; float th=atan(P.y,P.x), r=length(P.xy), dm=9.; int nl=min(int(fbLevels+.5),7); vec2 w0=vec2(r-1.,P.z);
        float lb=length(w0)-(float(nl-1)*.1+.24*max(fbInSize,fbOutSize)); if(lb>.06) return lb/1.75;   /* outside the tube that holds every strand: no strand is looked at */
        for(int L=1;L<=7;L++){ if(L>nl) break; float fl=float(L), lv=(fl-1.)/7., d=(fl-1.)*.1, sc=mix(fbInSize,fbOutSize,lv), st=mix(fbInStart,fbOutStart,lv), ln=max(mix(fbInLen,fbOutLen,lv),.01), fr=mix(fbInFreq,fbOutFreq,lv)*fbFreq;
          if(length(w0)-d-.24*sc>dm) continue;   /* the whole level is further than what is already found */
          int N=L==1?1:L==2?2:L==3?3:L==4?5:L==5?8:L==6?13:21; float sa=3.14159265/float(N), kz=ln*6.2832*max(r,.2)/.3;
          for(int j=0;j<21;j++){ if(j>=N) break; float off=h31(vec3(fl,float(j),3.))*6.2832+fbT, m=fract((th-off)/6.2832), g=fract(m-st); if(g>ln+(1.-ln)*.5) g-=1.;
            float Z=(g/ln-.5)*.3; if((abs(Z)-.15)*kz>dm) continue;   /* past its end by more than what is already found */
            float b0=sa+float(j)*6.2832/float(N)+off*fr, db=(g+st)*6.2832*fr, b=b0+db, cs=inversesqrt(1.+d*d*fr*fr); vec2 cb=vec2(cos(b),sin(b)), w=w0-d*cb;
            if(length(w)*cs-.24*sc>dm) continue;   /* this strand is further than what is already found */
            /* the example carries the strand's cross-section along its winding path without turning it: the wide side starts along the circle's axis and turns by the
               path's own twist, db*cs (the closed form for a helix; cs = how far the path leans off the circle). All in (radius, along, axis). */
            vec3 tg=normalize(vec3(-d*fr*cb.y,1.+d*cb.x,d*fr*cb.x)), v3=vec3(w.x,0.,w.y), u3=vec3(cb.x,0.,cb.y); v3-=tg*dot(v3,tg); u3=normalize(u3-tg*dot(u3,tg)); vec3 w3=cross(tg,u3);
            float ph=b0-1.5708+db*cs, cp=cos(ph), sp=sin(ph), vu=dot(v3,u3), vw=dot(v3,w3), X=(vu*cp+vw*sp)/sc/1.5, Y=(vw*cp-vu*sp)/sc;
            float lq=max(length(vec2(X,Z)),1e-5), dC=lq-.1, len=max(length(vec2(dC,Y)),1e-5), d0=len-.05;
            vec3 gr=vec3(dC/len*X/lq/(1.5*sc),Y/len/sc,dC/len*Z/lq/kz*cs); float dd=d0/max(length(gr),1e-4);   /* the mesh's distance over how fast it changes in the world */
            if(dd<dm){ dm=dd; if(wantCol) fbHitCol=fbCol[L-1]; } } }
        return dm/1.75*.7; }
      vec4 fx(vec3 p,vec3 n,vec3 V,float T){ vec3 ro,rd; gLit=0.; gEm=vec3(0.); if(!orbRay(V,ro,rd)) return vec4(0.);
        float b=dot(ro,rd), h=b*b-dot(ro,ro)+uPad*uPad; if(h<0.) return vec4(0.); h=sqrt(h); float t=max(-b-h,0.), t1=-b+h; fbT=T*fbSlide; bool hit=false;
        for(int i=0;i<110;i++){ float d=fbMap(ro+rd*t,false); if(d<.0007){ hit=true; break; } t+=d; if(t>t1) break; }
        if(!hit) return vec4(0.);
        vec3 x=ro+rd*t; float d0=fbMap(x,true); vec3 alb=fbHitCol; vec2 k=vec2(.0012,0.);
        vec3 nl=normalize(vec3(fbMap(x+k.xyy,false),fbMap(x+k.yxy,false),fbMap(x+k.yyx,false))-d0), nW=fcW(nl), vd=fcW(rd);
        float ao=1.; for(int i=1;i<=4;i++){ float hh=.012*float(i); ao-=(hh-fbMap(x+nl*hh,false)/.7)*(4.-float(i))*2.2; } ao=clamp(ao,.15,1.);   /* the example's ambient occlusion */
        fcDone(vec3(0.),fcPbr(fcPos(x),nW,vd,alb,fbRough,fbMetal,1.)*ao); return vec4(0.,0.,0.,1.); }` }, [['fbLevels', [8, 1, 8, 1, 'Fibonacci: Levels']], ['fbInSize', [.5, .1, 2, .01, 'Fibonacci: Inner size']], ['fbOutSize', [.5, .1, 2, .01, 'Fibonacci: Outer size']], ['fbInStart', [0, 0, .5, .01, 'Fibonacci: Inner start']], ['fbOutStart', [0, 0, .5, .01, 'Fibonacci: Outer start']],
  ['fbInLen', [.5, .01, .5, .01, 'Fibonacci: Inner length']], ['fbOutLen', [.5, .01, .5, .01, 'Fibonacci: Outer length']], ['fbInFreq', [1, 0, 5, .01, 'Fibonacci: Inner frequency']], ['fbOutFreq', [2, 0, 5, .01, 'Fibonacci: Outer frequency']],
  ['fbRough', [.1, 0, 1, .01, 'Fibonacci: Roughness']], ['fbMetal', [.7, 0, 1, .01, 'Fibonacci: Metalness']], ['fbFreq', [1, 0, 3, .05, 'Fibonacci: winding (\u00d7)']], ['fbSlide', [1, 0, 3, .05, 'Fibonacci: slide speed']]]);
