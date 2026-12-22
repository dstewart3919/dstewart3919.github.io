/* Predator Engine · the effect object · shader helpers shared by the effects of the fxc files (effects/fx/_glsl_fxc.js). v188.
   GE_FXC_GLSL goes first in an effect's GLSL. It gives the effect the engine's own lighting for a surface whose normal the effect works out itself (a ray-marched
   shape, a film that bends the surface), and keeps that reflected light apart from the light the effect gives off:
   fcW(v)                 a direction in the object's own (turning) space -> the world
   fcPos(x)               a point in the object's own space (radius 1) -> the world
   fcIrr(wp,n)            the light arriving at a world point: the sun through the shadow map (geShadow), the lamps, the spot light and the light probes (geSpot),
              the sky and ground light
   fcEnv(R,lod)           the static sky cube mirrored (below the horizon: the sky turned over, dimmed, as the chrome mirror does)
   fcPbr(wp,n,V,albedo,rough,metal,spec)   a whole surface: diffuse + mirrored sky + the sun's highlight; hands normal and colour to the deferred layers (geGB2)
   fcDone(glow,lit)       the end of fx(): glow = light given off (HDR; it alone goes to the emissive layer, so the one bloom chain takes it), lit = light reflected
              (tinted by the surface colour setting, not by the glow settings, and not boosted by day)
   The system's wrapper adds gEm times the glow settings and sends all of it to the emissive layer; fcDone folds the reflected light into gEm undone by those
   settings, and the wrapper's geEm() call is led through fcEm(), which keeps the reflected share out of the layer. */
const GE_FXC_GLSL = `
      vec3 fcEmK=vec3(1.);
      void fcEmIn(vec3 c,float a){ geEm(c,a); }
      void fcEm(vec3 c,float a){ fcEmIn(c*fcEmK,a); }
      #define geEm(c,a) fcEm(c,a)
      vec3 fcW(vec3 v){ return v+2.*cross(uQ.xyz,cross(uQ.xyz,v)+uQ.w*v); }
      vec3 fcPos(vec3 x){ return uC+fcW(x)*uRad; }
      float fcDay(){ return 1.+uDayB*dot(uAmbS,vec3(.2126,.7152,.0722)); }
      vec3 fcIrr(vec3 wp,vec3 n){ int ci; return uSunC*max(dot(n,uSunL),0.)*geShadow(wp,n,ci)+geSpot(wp,n)+mix(uAmbG,uAmbS,n.y*.5+.5); }
      vec3 fcEnv(vec3 R,float lod){ return R.y>0.?skyC(R,lod):mix(skyC(vec3(R.x,-R.y,R.z),lod+1.)*vec3(.3,.45,.55),skyC(vec3(R.x,.02,R.z),lod),smoothstep(-.12,0.,R.y)); }
      vec3 fcPbr(vec3 wp,vec3 n,vec3 V,vec3 alb,float rough,float metal,float spec){ int ci; float sh=geShadow(wp,n,ci), nv=max(dot(n,-V),0.); vec3 R=reflect(V,n), f0=mix(vec3(.04*spec),alb,metal), F=f0+(max(vec3(1.-rough),f0)-f0)*pow(1.-nv,5.);
        vec3 dif=alb*(1.-metal)*(uSunC*max(dot(n,uSunL),0.)*sh+geSpot(wp,n)+mix(uAmbG,uAmbS,n.y*.5+.5));
        geGB2(n,alb*(1.-metal)+metal*.3,rough);
        return dif*(1.-F)+fcEnv(R,rough*8.)*F+uSunC*pow(max(dot(R,uSunL),0.),mix(900.,20.,sqrt(rough)))*F*sh*mix(6.,.3,sqrt(rough)); }
      void fcDone(vec3 glow,vec3 lit){ glow=max(glow,vec3(0.)); vec3 k=max(uGlow*uCA*fcDay(),vec3(1e-4)); gLit=0.; gEm=glow+max(lit,vec3(0.))*uCB/k; fcEmK=glow/max(gEm,vec3(1e-6)); }`;
