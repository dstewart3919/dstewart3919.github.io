/* =====================================================================
   Predator Engine · lighting · the shader half of the shadow filtering modes (lighting/ge_shadowfx_glsl.js). It is only a string of shader code, put into
   GE_COMMON (core/core_shaders.js) right after the library's cascade lookup, so it must come before core_shaders.js in the build. Its system is
   lighting/ge_shadowfx.js. geCSMx() is what geShadow() asks for the sun's shadow:
   no flag        the library's fxrCSM, today's soft PCF (9 taps on the nearest cascade, 4 on the others)
   GE_SHHARD      one shadow texel, no filtering (hard edges, the cheapest)
   GE_SHPCSS      contact-hardening soft shadows (NVIDIA PCSS): a blocker search in a raw copy of the depth map (uShAux) finds how far above the point the
          caster is, which sets the size of the PCF filter (sharp where an object touches the ground, wide under a high branch)
   GE_SHVSM       variance shadows: the depth and its square (blurred once, uShAux) and Chebyshev's bound, with a light-bleed cut
   GE_SHVOG       (v218) a spiral of taps (Vogel's: the golden angle, evenly spread over a disc) turned by interleaved gradient noise in every pixel, and by the TAA's
          frame, so few taps make a smooth soft edge once the frames are averaged. The same noise mixes one cascade into the next: no line where they meet
   GE_SHCONE      with any of the above: the effect object's own SDF marched toward the sun gives a cone soft shadow (Shadow Techniques example)
   The depth map itself never changes format: light shafts, the spot light, the horizon blend and every other reader keep using uShadow as before.
   ===================================================================== */
const GE_SHFX_GLSL = `
#if defined(GE_SHPCSS)||defined(GE_SHVSM)
  uniform highp sampler2D uShAux;
#endif
#if defined(GE_SHHARD)||defined(GE_SHPCSS)||defined(GE_SHVSM)||defined(GE_SHVOG)
  uniform vec4 uShFK;   /* PCSS: tan(light angle), widest search (texels), widest filter (texels), farthest blocker (depth units); VSM: light-bleed cut, smallest variance;
                          spiral: taps near, taps far, softness (m), the frame's turn */
  float geShIgn(){ return fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); }
  vec2 geShDisk(int i,float n,float rot){ float r=sqrt((float(i)+.5)/n), a=float(i)*2.39996323+rot; return vec2(cos(a),sin(a))*r; }
  float geCSMf(vec3 p,vec3 n,out int ci){ ci=-1; if(uNC<=0) return 1.; float vd=dot(p-uEye,uCamF);
#ifdef GE_SHVOG
    float vn=fract(geShIgn()+uShFK.w); vd*=1.+.1*vn;   /* the last tenth of a cascade is mixed with the next one, pixel by pixel */
#endif
    for(int i=0;i<4;i++){ if(i>=uNC) break; if(vd<uSplit[i]){ ci=i; break; } } if(ci<0) return 1.;
    mat4 M=ci==0?uC0:ci==1?uC1:ci==2?uC2:uC3; vec4 l=M*vec4(p+n*(.04+.04*float(ci)),1.); vec3 q=l.xyz/l.w*.5+.5;
    if(any(lessThan(q,vec3(0)))||any(greaterThan(q,vec3(1)))) return 1.;
    vec2 off=vec2(float(ci%2),float(ci/2))*.5, lo=off+.0005, hi=off+.4995, uv=q.xy*.5+off; float zr=q.z-.0012, SZ=float(textureSize(uShadow,0).x);
#if defined(GE_SHHARD)
    uv=(floor(uv*SZ)+.5)/SZ; return texture(uShadow,vec3(clamp(uv,lo,hi),zr));   /* at a texel's centre the hardware's 2x2 filter reads that texel alone */
#elif defined(GE_SHVOG)
    if(uPCF<=0.) return texture(uShadow,vec3(clamp(uv,lo,hi),zr));   /* the sea's mirror asks for one tap */
    /* the softness is a width on the ground, so it stays the same from one cascade to the next, but never under a texel and a half (the texels would show) nor over sixteen */
    int nt=int(ci==0?uShFK.x:uShFK.y); float invR=length(vec3(M[0][0],M[1][0],M[2][0])), r=clamp(uShFK.z*invR*.25,1.5/SZ,16./SZ), a=vn*6.2831853, s=0., k=r/sqrt(float(nt));
    vec2 d=vec2(cos(a),sin(a))*k; mat2 T=mat2(-.73736888,.67549029,-.67549029,-.73736888);   /* turned by the golden angle from tap to tap */
    for(int i=0;i<32;i++){ if(i>=nt) break; s+=texture(uShadow,vec3(clamp(uv+d*sqrt(float(i)+.5),lo,hi),zr)); d=T*d; }
    return s/float(nt);
#elif defined(GE_SHVSM)
    vec2 m=texture(uShAux,clamp(uv,lo,hi)).rg; if(zr<=m.x) return 1.; float va=max(m.y-m.x*m.x,uShFK.y), d=zr-m.x, pm=va/(va+d*d);
    return clamp((pm-uShFK.x)/(1.-uShFK.x),0.,1.);   /* Chebyshev's upper bound, with its low tail cut off (light bleeding between overlapping casters) */
#else
    /* PCSS. The cascade's matrix gives its world size: one atlas texel is 2R/1024 m and one unit of depth is 500 m, so a blocker dz above the point throws a
       penumbra dz*500*tan(light angle) metres wide, i.e. dz*tpx texels */
    float invR=length(vec3(M[0][0],M[1][0],M[2][0])), tpx=SZ*.25*invR*500.*uShFK.x, rot=geShIgn()*6.2832, sr=clamp(tpx*uShFK.w,1.5,uShFK.y), bs=0., bn=0.; vec2 tx=vec2(1./SZ);
    int NB=ci==0?12:6; for(int i=0;i<12;i++){ if(i>=NB) break; float d=texture(uShAux,clamp(uv+geShDisk(i,float(NB),rot)*sr*tx,lo,hi)).r; if(d<zr){ bs+=d; bn+=1.; } }   /* 1. blocker search */
    if(bn<.5) return 1.; float pen=clamp((zr-bs/bn)*tpx,uPCF*.75,uShFK.z), s=0.;   /* 2. penumbra from the blockers' mean depth */
    int NF=ci==0?16:8; for(int i=0;i<16;i++){ if(i>=NF) break; s+=texture(uShadow,vec3(clamp(uv+geShDisk(i,float(NF),rot+1.7)*pen*tx,lo,hi),zr)); }   /* 3. PCF of that size */
    return s/float(NF);
#endif
  }
#endif
#ifdef GE_SHCONE
  /* the effect object's shape as a distance field (sphere, box or ring, as entities/play.js objSdf), marched from the shaded point toward the sun; the closest
     approach to it over the distance travelled sets the shadow (Quilez' improved cone soft shadow, as the Shadow Techniques example does it) */
  uniform vec4 uShOC,uShOS,uShOK; uniform mat4 uShOR;   /* centre + kind; sphere/ring radius, ring tube or box half size; sharpness, bound radius */
  float geOcSdf(vec3 p){ vec3 l=(uShOR*vec4(p-uShOC.xyz,0.)).xyz; if(uShOC.w<.5) return length(l)-uShOS.x;
    if(uShOC.w<1.5){ vec3 q=abs(l)-uShOS.yzw; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.); } return length(vec2(length(l.xz)-uShOS.x,l.y))-uShOS.y; }
  float geOcCone(vec3 p){ vec3 oc=uShOC.xyz-p; float tc=dot(oc,uSunL); if(tc<0.||uSunL.y<0.) return 1.; float dd=length(oc-uSunL*tc); if(dd>uShOK.y+tc/uShOK.x+.1) return 1.;
    if(geOcSdf(p)<uShOK.y*.08) return 1.;   /* on or inside the object itself: its own shading takes care of that */
    float r=1., t=.03, ph=1e10; for(int i=0;i<24;i++){ float h=geOcSdf(p+uSunL*t); if(h<.001) return 0.; float y=h*h/(2.*ph), d=sqrt(max(h*h-y*y,0.)); r=min(r,uShOK.x*d/max(t-y,1e-3)); ph=h;
      t+=clamp(h,.02,uShOK.y*.5); if(t>tc+uShOK.y*2.) break; } return clamp(r,0.,1.); }
#endif
#if !defined(GE_SHHARD)&&!defined(GE_SHPCSS)&&!defined(GE_SHVSM)&&!defined(GE_SHVOG)
  /* v214: one tap (the hardware's own 2x2 filter), for the sea's mirror picture: half the size, and read through ripples. Asked for with uPCF = 0 */
  float geCSM1(vec3 p,vec3 n,out int ci){ ci=-1; if(uNC<=0) return 1.; float vd=dot(p-uEye,uCamF); for(int i=0;i<4;i++){ if(i>=uNC) break; if(vd<uSplit[i]){ ci=i; break; } } if(ci<0) return 1.;
    mat4 M=ci==0?uC0:ci==1?uC1:ci==2?uC2:uC3; vec3 q=(M*vec4(p+n*(.04+.04*float(ci)),1.)).xyz*.5+.5; if(any(lessThan(q,vec3(0)))||any(greaterThan(q,vec3(1)))) return 1.;
    vec2 off=vec2(float(ci%2),float(ci/2))*.5; return texture(uShadow,vec3(clamp(q.xy*.5+off,off+.0005,off+.4995),q.z-.0012)); }
#endif
  /* the sun's shadow for geShadow: the chosen filter, then the effect object's cone shadow */
  float geCSMx(vec3 p,vec3 n,out int ci){
#if defined(GE_SHHARD)||defined(GE_SHPCSS)||defined(GE_SHVSM)||defined(GE_SHVOG)
    float s=geCSMf(p,n,ci);
#else
    float s=uPCF<=0.?geCSM1(p,n,ci):fxrCSM(p,n,uEye,uCamF,ci);
#endif
#ifdef GE_SHCONE
    if(uShOK.x>0.) s=min(s,geOcCone(p));
#endif
    return s; }
`;
