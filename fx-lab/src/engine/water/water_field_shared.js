/* =====================================================================
   Predator Engine · water · one wave field for every water: shader text (water/water_field_shared.js). v197.  @after engine/core/core_shaders.js
   The sea's wave simulation (water/sea_fft.js) runs for all water now, whichever sea is drawn. Its slopes ripple the lakes and rivers (as strong as their depth, the wind
   and their flow say), and its curvature focuses the sunlight on every bed. GE_HASF is defined when a shader variant has the field.
   geCausN(p, depth, sy, dist)  the light on a bed: geCaus (core/core_shaders.js) with its contrast raised near the eye and gone in the distance (no texture is read there)
   geCausRay(p, depth, sy)      the same focusing, long waves only, for the shafts in the water: a shaft ends in the bright line it makes
   geRippleF(p, ...)            slopes for still and running water
   geRain(p, t)                 slopes of rain rings
   geLace(p)                    the lace that thin foam breaks into (cells with bright edges), as in the sea demo
   ===================================================================== */
const GE_RAIN_GLSL = `vec2 geRainL(vec2 p,float t,float s){ p*=s; vec2 id=floor(p), r=vec2(0.); vec3 h=fract(sin(vec3(dot(id,vec2(127.1,311.7)),dot(id,vec2(269.5,183.3)),dot(id,vec2(419.2,371.9))))*43758.5453);
    float ph=t*(1.1+.5*h.z)+h.z*7., k=fract(ph); vec2 c=.3+.4*fract(h.xy+floor(ph)*vec2(.754,.569)), d=p-id-c; float l=length(d)+1e-4, w=(l-k*.3)*38.; return d/l*sin(w)*exp(-w*w*.045)*(1.-k)*step(l,.32); }
  vec2 geRain(vec2 p,float t){ return uW2.y<=0.?vec2(0.):(geRainL(p,t,1.9)+geRainL(p+7.3,t+.4,3.1)+geRainL(p*mat2(.8,.6,-.6,.8),t+.7,4.6))*uW2.y; }`;
const GE_FIELD_GLSL = `
  uniform vec4 uW2;   /* new still water on, rain 0..1, style (0 natural, 1 cell foam), ripple scale */
  uniform vec4 uCN;   /* caustics: on, strength near, near until (m), gone at (m) */
#if defined(GE_FFTSEA)||defined(GE_FIELD)
#define GE_HASF
  float geCausRay(vec2 sp,float depth,float sy){ float s=.25*depth/max(sy,.2), lk=log2(uFCP.w/(max(s,.02)*uFCP.x)), l1=max(uFCP.y-lk,0.);
    vec2 x=sp-s*textureLod(uFG,vec3(sp/uFL.y,1.),l1).xy; vec3 H=textureLod(uFG,vec3(x/uFL.y,3.),l1).xyz; return 1./max(abs((1.+s*H.x)*(1.+s*H.y)-s*s*H.z*H.z),.12); }
  vec3 geCausN(vec2 sp,float depth,float sy,float dist){ float far=1.-smoothstep(uCN.w*.55,uCN.w,dist); if(far<=0.) return vec3(1.);
    vec3 c=geCaus(sp,min(depth,5.+depth*.12),sy)-1.;   /* v198: past some 6 m the net of light would blur away; it is kept sharp */
     float k=mix(1.,uCN.y,1.-smoothstep(uCN.z*.3,uCN.z,dist)); c*=mix(vec3(min(k,1.25)),vec3(k),step(vec3(0.),c)); return max(1.+c*far,vec3(.12)); }
  vec2 geRipA(vec2 p){ return texture(uFG,vec3(p/uFL.z,2.)).xy+.55*texture(uFG,vec3(p.yx*.41/uFL.z+.37,2.)).yx; }
  /* two phases of the flow slide past each other, as the ripple noise did */
  vec2 geRippleF(vec2 p,vec2 fl,float p0,float p1,float bl){ return dot(fl,fl)<1e-3?geRipA(p):mix(geRipA(p-fl*p0*1.4),geRipA(p-fl*p1*1.4+3.7),bl); }
#endif
  ${GE_RAIN_GLSL}
  float geLace1(vec2 p){ vec2 i=floor(p), f=p-i; float a=8., b=8.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y), q=i+g; vec2 o=fract(sin(vec2(dot(q,vec2(127.1,311.7)),dot(q,vec2(269.5,183.3))))*43758.5453); o=.5+.42*sin(uTime*.45+6.2831*o);
      float d=length(g+o-f); if(d<a){ b=a; a=d; } else if(d<b) b=d; } return 1.-smoothstep(0.,.32,b-a); }
  float geLace(vec2 p){ vec2 w=vec2(noise(vec3(p*.7,3.)),noise(vec3(p*.7+9.,5.)))*.9; return max(geLace1(p*.95+w),.72*geLace1(p*2.3+w*2.+4.)); }`;
