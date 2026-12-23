/* =====================================================================
   Predator Engine · renderer · constants, shader text and helpers of pe_rtrace.js that other systems use (renderer/pe_rtrace_shared.js). v192.
   No system in here: using these does not bring the system with it. Built just before pe_rtrace.js.
   ===================================================================== */
const GE_RT_NE = 12, GE_RT_NB = 6;
/* the tracer (geometry only). The shader that includes it declares uT, uW (height map, water map) and uS (world size, in GE_COMMON) and FXR.refl.glsl.isect. */
const GE_RT_GLSL = `
  uniform vec4 uRtE[${GE_RT_NE * 3}]; uniform vec4 uRtB[${GE_RT_NB * 5}]; uniform vec4 uRtK,uRtK2;   /* uRtK: ellipsoids, boxes, march steps, reach (m) | uRtK2: highest ground, cell size, 0, 0 */
  float rtH(vec2 xz){ vec2 u=xz/uS+.5; return textureLod(uT,u,0.).r+max(textureLod(uW,u,0.).r,0.); }
  bool rtIn(vec2 xz){ vec2 u=abs(xz)/uS; return max(u.x,u.y)<.498; }
  /* the land (and standing water): distance to the first crossing, or -1 */
  float rtLand(vec3 ro,vec3 rd,float tmax){ float t=.35, pt=0., ph=.3; int N=int(uRtK.z);
    for(int i=0;i<96;i++){ if(i>=N||t>tmax) break; vec3 q=ro+rd*t; if(!rtIn(q.xz)||(q.y>uRtK2.x&&rd.y>=0.)) return -1.; float h=q.y-rtH(q.xz);
      if(h<0.) return mix(pt,t,clamp(ph/max(ph-h,1e-4),0.,1.)); pt=t; ph=h; t+=max(.45+t*.025,h*.45); }
    return -1.; }
  vec3 rtLandN(vec2 xz){ float e=uRtK2.y; return normalize(vec3(rtH(xz-vec2(e,0.))-rtH(xz+vec2(e,0.)),2.*e,rtH(xz-vec2(0.,e))-rtH(xz+vec2(0.,e)))); }
  float rtEll(vec3 ro,vec3 rd,vec3 c,vec3 ir,out vec3 n){ vec3 o=(ro-c)*ir, d=rd*ir; float a=dot(d,d), b=dot(o,d), cc=dot(o,o)-1., h=b*b-a*cc; if(h<0.||cc<.12) return -1.;   /* a ray that starts on or in the stand-in belongs to that object: no hit */
    float t=(-b-sqrt(h))/a; if(t<0.) return -1.; n=normalize((o+d*t)*ir); return t; }
  mat3 rtBoxM(int i){ vec3 ax=uRtB[i*5+2].xyz, ay=uRtB[i*5+3].xyz; return mat3(ax,ay,cross(ax,ay)); }
  /* the nearest thing along the ray: distance (or -1), its normal, its colour, and what it is (0 land, 1 an object, 3 water) */
  float rtScene(vec3 ro,vec3 rd,float tmax,out vec3 n,out vec3 alb,out float kind){ float t=rtLand(ro,rd,tmax); kind=0.; n=vec3(0.,1.,0.); alb=vec3(-1.);
    if(t>0.){ vec3 q=ro+rd*t; if(textureLod(uW,q.xz/uS+.5,0.).r>.06) kind=3.; else n=rtLandN(q.xz); } else t=1e9;
    int ne=int(uRtK.x), nb=int(uRtK.y); vec3 nn;
    for(int i=0;i<${GE_RT_NE};i++){ if(i>=ne) break; float tt=rtEll(ro,rd,uRtE[i*3].xyz,uRtE[i*3+1].xyz,nn); if(tt>0.&&tt<t){ t=tt; n=nn; alb=uRtE[i*3+2].rgb; kind=1.; } }
    for(int i=0;i<${GE_RT_NB};i++){ if(i>=nb) break; mat3 M=rtBoxM(i); vec3 o=(ro-uRtB[i*5].xyz)*M, hb=uRtB[i*5+1].xyz; if(all(lessThan(abs(o),hb*1.06+.05))) continue;
      float tt=fxrBox(o,rd*M,hb,nn); if(tt>0.&&tt<t){ t=tt; n=M*nn; alb=uRtB[i*5+4].rgb; kind=1.; } }
    return t<tmax?t:-1.; }
  /* how much of the sun reaches p: 0 behind the land or an object, a penumbra that widens with the distance to what casts it (k: larger = sharper) */
  float rtSun(vec3 ro,vec3 rd,float tmax,float k){ float res=1., t=.5; int N=int(uRtK.z);
    for(int i=0;i<96;i++){ if(i>=N||t>tmax) break; vec3 q=ro+rd*t; if(!rtIn(q.xz)||q.y>uRtK2.x) break; float h=q.y-rtH(q.xz); if(h<0.) return 0.; res=min(res,k*h/t); t+=max(.5+t*.03,h*.5); }
    int ne=int(uRtK.x), nb=int(uRtK.y); vec3 nn;
    for(int i=0;i<${GE_RT_NE};i++){ if(i>=ne) break; vec3 ir=uRtE[i*3+1].xyz, o=(ro-uRtE[i*3].xyz)*ir, d=rd*ir; float dl=length(d); d/=dl; float cc=dot(o,o)-1.; if(cc<.2) continue;   /* the pixel's own rock */
      float b=dot(o,d), h=b*b-cc, tt=-b-sqrt(max(h,0.)); if(tt<0.) continue; res=min(res,smoothstep(0.,1.,2.5*k*(sqrt(max(0.,1.-h))-1.)/max(tt,1e-3))); }
    for(int i=0;i<${GE_RT_NB};i++){ if(i>=nb) break; mat3 M=rtBoxM(i); vec3 o=(ro-uRtB[i*5].xyz)*M, hb=uRtB[i*5+1].xyz; if(all(lessThan(abs(o),hb*1.1+.08))) continue; if(fxrBox(o,rd*M,hb,nn)>0.) res=0.; }
    return clamp(res,0.,1.); }
  /* ambient occlusion from the stand-in world: the land rising above the pixel's own plane on four sides, and the objects beside it */
  float rtOcc(vec3 p,vec3 n,float r,float ang){ float occ=0.; vec3 tx=normalize(cross(n,abs(n.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.))), ty=cross(n,tx);
    if(rtIn(p.xz)) for(int i=0;i<4;i++){ float a=ang+float(i)*1.5708; vec3 q=p+(tx*cos(a)+ty*sin(a))*r+n*.05; occ+=clamp((rtH(q.xz)-q.y)/r,0.,1.)*.25; }
    int ne=int(uRtK.x), nb=int(uRtK.y);
    for(int i=0;i<${GE_RT_NE};i++){ if(i>=ne) break; vec3 ir=uRtE[i*3+1].xyz, o=(uRtE[i*3].xyz-p)*ir; float dd=dot(o,o); if(dd<1.25) continue; vec3 w=normalize(o/ir); occ+=max(dot(n,w),0.)/dd*smoothstep(16.,4.,dd); }
    for(int i=0;i<${GE_RT_NB};i++){ if(i>=nb) break; mat3 M=rtBoxM(i); vec3 o=(p-uRtB[i*5].xyz)*M, hb=uRtB[i*5+1].xyz, e=max(abs(o)-hb,0.); float dd=dot(e,e); if(dd<.0004) continue; vec3 w=-normalize(M*(sign(o)*e));
      float rr=min(hb.x,min(hb.y,hb.z))+.3; occ+=max(dot(n,w),0.)*rr*rr/(rr*rr+dd*2.)*smoothstep(rr*rr*6.,rr*rr,dd)*.7; }
    return clamp(occ,0.,1.); }`;
/* lighting a hit (for reflections). The shader that includes it declares uMac / uMacD (the baked ground colour) and a sky function ssrSky(dir, blur). */
const GE_RT_SHADE = `
  vec3 rtAlb(vec3 q,vec3 n){ if(uMacD.z>.5){ vec3 m=textureLod(uMac,q.xz/uS+.5,1.).rgb; return m*m; }
    return mix(mix(vec3(.11,.17,.06),vec3(.5,.44,.3),smoothstep(3.,.4,q.y)),vec3(.25,.23,.21),smoothstep(.75,.55,n.y)); }
  vec3 rtShade(vec3 q,vec3 n,vec3 alb,float kind,vec3 rd,float t){ if(alb.r<0.) alb=rtAlb(q,n);
    if(kind>2.5){ vec3 r2=reflect(rd,n); r2.y=abs(r2.y)+.02; float F=.02+.98*pow(1.-max(dot(n,-rd),0.),5.);
      return geFog(mix(vec3(.015,.06,.075)*(uSunC*max(uSunL.y,0.)*.35+uAmbS*.6)*uExp,ssrSky(normalize(r2),1.),F),rd,t); }
    int ci; float sh=geShadow(q,n,ci), nl=max(dot(n,uSunL),0.); return geFog(alb*(uSunC*nl*sh+mix(uAmbG,uAmbS,n.y*.5+.5))*uExp,rd,t); }`;
