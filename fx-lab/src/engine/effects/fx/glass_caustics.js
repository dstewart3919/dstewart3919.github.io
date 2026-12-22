/* Predator Engine · the effect object · Glass caustics (morphing) (effects/fx/glass_caustics.js). v188: moved out of effects/orbfx_list.js into its own file.
   From the library's Glass Caustics (morphing) (new_effects35, example id glass_caustics): a piece of wobbling glass that morphs cube, sphere, drop, blob through
   green, yellow, clear, blue and pink, refracting with dispersion.
   Controls: the example's Glass group by its names and ranges (Shape, Morph speed, glass colour, Index of refraction, Dispersion, Colour depth, Surface wobble,
   Wobble scale, Spin) and its Caustics strength.
   Engine systems: what it refracts and reflects is the engine's sky cube, its glint the engine's sun (uSunL, uSunC); the pool of light it throws on the ground
   (the example's caustics) is a light of the light manager, placed where the sun's ray through the glass meets the ground, in the glass's colour, by day only;
   fog and the emissive layer through the system's wrapper (geFog, geEm). */
const GE_GS_SHAPES = ['Morph cycle', 'Cube', 'Sphere', 'Drop', 'Blob'];
/* the morph cycle's weights and colours, as the shader's (for the light on the ground) */
const GE_GS_KEYS = [[0, [.114, .672, .254]], [0, [1, .644, .042]], [1, [1, .644, .042]], [1, [.888, .863, .791]], [1, [.159, .328, 1]], [2, [.159, .328, 1]], [2, [1, .332, .578]], [3, [1, .332, .578]], [3, [.114, .672, .254]]];
geOrbFxB({ name: 'Glass caustics (morphing)', from: 'Glass Caustics (morphing) (new_effects35)', blend: 'premul', glsl: `
      /* ported from Glass Caustics: its glass SDF (rounded cube .25/.05, sphere .3, round cone drop, noisy blob, blended by weight) with two octaves of surface wobble, the
         morph cycle through its nine keys (1.25 s a stage, holding 45% then easing), refraction in, a march through the glass, per-channel refraction out (dispersion),
         thickness absorption toward the tint, Fresnel reflection and a sun glint. What it refracts and reflects here is the engine's sky, not the gallery room; the caustics
         it casts on the room's floor are not part of the object. uGs[0]: morph speed, index of refraction, dispersion, colour depth   uGs[1]: surface wobble, wobble scale, spin, shape (0 morph cycle, 1 cube, 2 sphere, 3 drop, 4 blob)   uGsCol: the glass colour of the fixed shapes */
      uniform vec4 uGs[2]; uniform vec3 uGsCol;
      const vec4 gsW[9]=vec4[9](vec4(1.,0.,0.,0.),vec4(1.,0.,0.,0.),vec4(0.,1.,0.,0.),vec4(0.,1.,0.,0.),vec4(0.,1.,0.,0.),vec4(0.,0.,1.,0.),vec4(0.,0.,1.,0.),vec4(0.,0.,0.,1.),vec4(0.,0.,0.,1.));
      const vec3 gsC[9]=vec3[9](vec3(0.114,0.672,0.254),vec3(1.000,0.644,0.042),vec3(1.000,0.644,0.042),vec3(0.888,0.863,0.791),vec3(0.159,0.328,1.000),vec3(0.159,0.328,1.000),vec3(1.000,0.332,0.578),vec3(1.000,0.332,0.578),vec3(0.114,0.672,0.254));
      vec4 gsWt; vec3 gsTint; float gsT;
      float gsRB(vec3 p,vec3 b,float r){ vec3 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r; }
      float gsRC(vec3 p,float r1,float r2,float h){ vec2 q=vec2(length(p.xz),p.y); float b=(r1-r2)/h, a=sqrt(1.-b*b), k=dot(q,vec2(-b,a)); if(k<0.) return length(q)-r1; if(k>a*h) return length(q-vec2(0.,h))-r2; return dot(q,vec2(a,b))-r1; }
      float gsG(vec3 x){ vec3 q=x*.5; float c=cos(gsT*uGs[1].z), s=sin(gsT*uGs[1].z); q.xz=mat2(c,-s,s,c)*q.xz; float d=0.;
        if(gsWt.x>0.) d+=gsWt.x*gsRB(q,vec3(.25),.05); if(gsWt.y>0.) d+=gsWt.y*(length(q)-.3); if(gsWt.z>0.) d+=gsWt.z*gsRC(q-vec3(0.,-.02,0.),.265,.015,.38);
        if(gsWt.w>0.) d+=gsWt.w*(length(q*vec3(1.,1.12,1.))-.29-(noise(q*2.6+vec3(0.,gsT*.5,0.))-.5)*.16);
        d+=uGs[1].x*(noise(q*uGs[1].y+vec3(gsT*.35,gsT*.6,0.))-.5)*.05+uGs[1].x*(noise(q*uGs[1].y*2.3-vec3(0.,gsT*.4,gsT*.3))-.5)*.018; return d*2.; }
      vec3 gsN(vec3 p){ vec2 e=vec2(.003,-.003); return normalize(e.xyy*gsG(p+e.xyy)+e.yyx*gsG(p+e.yyx)+e.yxy*gsG(p+e.yxy)+e.xxx*gsG(p+e.xxx)); }
      vec3 gsToW(vec3 v){ return v+2.*cross(uQ.xyz,cross(uQ.xyz,v)+uQ.w*v); }
      vec3 gsEnv(vec3 dl){ return skyC(gsToW(dl),.5); }
      vec4 fx(vec3 p,vec3 n,vec3 V,float T){ vec3 ro,rd; gLit=0.; gEm=vec3(0.); if(!orbRay(V,ro,rd)) return vec4(0.);
        float b=dot(ro,rd), h=b*b-dot(ro,ro)+1.; if(h<0.) return vec4(0.); h=sqrt(h); float t=max(-b-h,0.), t1=-b+h; gsT=T;
        float x=mod(T*uGs[0].x/1.25,8.); int i=int(x); float f=x-float(i), sg=f<.45?0.:min(1.,(f-.45)/.55), e=sg*sg*(3.-2.*sg);   /* GlassCaustics.stage() */
        vec4 wa=gsW[0], wb=gsW[1]; vec3 ca=gsC[0], cb=gsC[1]; for(int k=1;k<8;k++) if(k==i){ wa=gsW[k]; wb=gsW[k+1]; ca=gsC[k]; cb=gsC[k+1]; }
        gsWt=mix(wa,wb,e); gsTint=mix(ca,cb,e); int fs=int(uGs[1].w+.5); if(fs>0){ gsWt=fs==1?vec4(1.,0.,0.,0.):fs==2?vec4(0.,1.,0.,0.):fs==3?vec4(0.,0.,1.,0.):vec4(0.,0.,0.,1.); gsTint=uGsCol; }   /* a fixed shape in the glass colour */ bool hit=false;
        for(int k=0;k<80;k++){ float d=gsG(ro+rd*t); if(d<.0016){ hit=true; break; } t+=d; if(t>t1) break; }
        if(!hit) return vec4(0.);
        vec3 q0=ro+rd*t, nn=gsN(q0); float c=max(dot(-rd,nn),0.), F=.04+.96*pow(1.-c,5.); vec3 rl=reflect(rd,nn), Ls=toL(uSunL);
        vec3 col=gsEnv(rl)*F+uSunC*pow(max(dot(rl,Ls),0.),400.)*6.;   /* reflection and the sun glint */
        vec3 r1=refract(rd,nn,1./uGs[0].y); float th=.008; for(int k=0;k<48;k++){ float d=-gsG(q0-nn*.008+r1*th); if(d<.0016) break; th+=max(d,.008); if(th>3.2) break; }   /* through the glass */
        vec3 q1=q0-nn*.008+r1*th, nb=-gsN(q1), tc=vec3(0.);
        for(int k=0;k<3;k++){ float ior=uGs[0].y*(1.+(float(k)-1.)*uGs[0].z); vec3 r2=refract(r1,nb,ior); if(dot(r2,r2)<.5) r2=reflect(r1,nb); vec3 rw=gsToW(r2); rw.y=abs(rw.y)*.7+.15; tc[k]=skyC(normalize(rw),.5)[k]*1.15; }   /* light through the glass from the bright surroundings, as the sketch's sunlit room */   /* each colour leaves at its own angle */
        vec3 ab=exp(-th*.5*uGs[0].w*(1.-gsTint)); col+=tc*ab*(1.-F)+gsTint*.04;
        gEm=col/(1.+uDayB*dot(uAmbS,vec3(.2126,.7152,.0722))); return vec4(0.,0.,0.,1.); }` }, { gsCycle: [1, .1, 4, .05, 'Glass: morph speed'], gsIor: [1.45, 1, 2.2, .005, 'Glass: index of refraction'], gsDisp: [.03, 0, .12, .002, 'Glass: dispersion'], gsAbs: [2.2, 0, 8, .05, 'Glass: colour depth'],
  gsWob: [1.5, 0, 3, .05, 'Glass: surface wobble'], gsWobS: [3.6, .5, 8, .05, 'Glass: wobble scale'], gsSpin: [.25, -2, 2, .01, 'Glass: spin'], gsCaus: [1.5, 0, 4, .05, 'Glass: caustics (light on the ground)'] }, { gsShape: { v: GE_GS_SHAPES[0], options: GE_GS_SHAPES, label: 'Glass: shape' }, gsCol: { type: 'color', v: '#6f9bff', label: 'Glass: glass colour (fixed shapes)' } }, { uni: P => ({ uGs: { v4: [P.gsCycle ?? 1, P.gsIor ?? 1.45, P.gsDisp ?? .03, P.gsAbs ?? 2.2, P.gsWob ?? 1.5, P.gsWobS ?? 3.6, P.gsSpin ?? .25, geOrbOptB(P, 'gsShape', GE_GS_SHAPES)] }, uGsCol: hex2lin(P.gsCol || '#6f9bff') }),
  /* the caustics: sunlight gathered by the glass lands on the ground behind it. One light where the sun's ray through the object's centre meets the ground. */
  light(P, t, O, G) {
    const k = P.gsCaus ?? 1.5, L = G.sunL, day = 1 - geOrbDarkB(G);
    if (!(k > 0) || !L || !(L[1] > .08) || day <= 0)
      return null;
    const s = O.s || 1;
    let d = 0, p = O.c;
    for (let i = 0; i < 24; i++) {
      d += s * .5;
      p = [O.c[0] - L[0] * d, O.c[1] - L[1] * d, O.c[2] - L[2] * d];
      if (G.hAt && p[1] <= G.hAt(p[0], p[2]) + .3)
        break;
    }
    let c = hex2lin(P.gsCol || '#6f9bff');
    if (geOrbOptB(P, 'gsShape', GE_GS_SHAPES) === 0) {
      const ET = G.orbET || 0, x = ((ET * (P.gsCycle ?? 1) / 1.25) % 8 + 8) % 8, i = Math.floor(x), f = x - i, sg = f < .45 ? 0 : Math.min(1, (f - .45) / .55), e = sg * sg * (3 - 2 * sg), a = GE_GS_KEYS[i][1], b = GE_GS_KEYS[i + 1][1];
      c = [0, 1, 2].map(j => a[j] + (b[j] - a[j]) * e);
    }
    const pw = 14 * s * k * day * (P.orbGlow ?? 1);
    return [{ p: [p[0], p[1] + s * .35, p[2]], c: [(.35 + .65 * c[0]) * pw, (.35 + .65 * c[1]) * pw, (.35 + .65 * c[2]) * pw], r: s * 3.5 + 3, sprite: 0 }];
  } });
