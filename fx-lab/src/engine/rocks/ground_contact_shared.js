/* =====================================================================
   Predator Engine · rocks · constants, shader text and helpers of ground_contact.js that other systems use (rocks/ground_contact_shared.js). v192.
   No system in here: using these does not bring the system with it. Built just before ground_contact.js.
   ===================================================================== */
const GE_GC_GLSL = `
  uniform sampler2D uGcT,uGcM; uniform vec4 uGcK;   /* x fade height or width, y dither band (m, 0 off), z ground bake ready, w amount */
  float geGcHT(vec2 xz){ float n=float(textureSize(uGcT,0).x); vec2 g=(xz/uS+.5)*n-.5; ivec2 c=ivec2(clamp(floor(g),0.,n-2.)); vec2 f=clamp(g-vec2(c),0.,1.);
    float a=texelFetch(uGcT,c,0).r, b=texelFetch(uGcT,c+ivec2(1,0),0).r, d=texelFetch(uGcT,c+ivec2(1,1),0).r, e=texelFetch(uGcT,c+ivec2(0,1),0).r; return f.x>=f.y?a+(b-a)*f.x+(d-b)*f.y:a+(d-e)*f.x+(e-a)*f.y; }
  vec3 geGcCol(vec3 p){ vec3 g=texture(uGcM,p.xz/uS+.5).rgb; return g*g; }
  /* mix toward the ground's colour by k (0..1), a little darker at full contact */
  vec3 geGroundK(vec3 alb,vec3 p,float k){ if(uGcK.z<.5||k<=0.) return alb; k=clamp(k,0.,1.); return mix(alb,geGcCol(p),k)*(1.-.25*k*k); }
  /* by height above the ground */
  vec3 geGround(vec3 alb,vec3 p){ if(uGcK.w<=0.||uGcK.z<.5) return alb; float h=p.y-geGcHT(p.xz); return geGroundK(alb,p,(1.-smoothstep(0.,uGcK.x,h))*uGcK.w); }
  /* the soft edge: fragments thinned out near the ground by a screen-space pattern (interleaved gradient noise) */
  void geGcDither(vec3 p){ if(uGcK.y<=0.) return; float h=p.y-geGcHT(p.xz); if(h>=uGcK.y) return;
    float r=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); if(r>max(h,0.)/uGcK.y*1.15) discard; }
`;
