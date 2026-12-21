/* =====================================================================
   Predator Engine · lighting · the light-probe lookup every lit shader shares (lighting/ge_probes_glsl.js): GE_PROBE_GLSL.
   What it does: one GLSL function, geAmbD(p, n), that says how much the sky light at a point should change from the flat sky/ground mix every lit shader
   already adds (mix(uAmbG, uAmbS, n.y*.5+.5)). It is added in geSpot() (core/core_shaders.js), the local-light term every lit surface already sums next to its
   sky light, so no lit shader had to be edited. Compiled in only while the flag GE_PROBE is on (lighting/ge_probes.js turns it on); otherwise it is 0.
   The probes (baked by lighting/ge_probes.js) sit on a height-following grid over the island: uLpG.x x uLpG.y columns, uLpG.z layers at uLpO metres above the
   ground under each column. Each holds the light arriving from every direction (sky, and one bounce off the ground) as L1 spherical harmonics, already turned
   into irradiance (rgb a0 + a1.xyz * n), and how much of the upper sky it sees (vis, 0..1). The texture uLpT is 4 tiles wide (a0+vis, ax+ground height, ay, az)
   and uLpG.z tiles tall (one per layer); the hardware blends between columns, the shader blends between the two layers round the point.
   uLpP: x = 1 the probes give the sky light (0 = keep the flat mix), y/z = sky visibility where the interior light is full / where the sky light is full,
         w = 1 interior hand-off on. uLpI = the interior light's colour x brightness. uLpS / uLpA = this frame's flat sky and ground light (before lightning).
   ===================================================================== */
const GE_PROBE_GLSL=`
#ifdef GE_PROBE
  uniform sampler2D uLpT; uniform vec4 uLpG,uLpO,uLpP; uniform vec3 uLpI,uLpS,uLpA;
  vec4 geLpF(float c,float k,vec2 g){ return textureLod(uLpT,vec2((c*uLpG.x+g.x)/(4.*uLpG.x),(k*uLpG.y+g.y)/(uLpG.y*uLpG.z)),0.); }
  vec3 geAmbD(vec3 p,vec3 n){ vec2 g=clamp((p.xz/uLpG.w+.5)*uLpG.xy,vec2(.5),uLpG.xy-.5);
    float d=p.y-geLpF(1.,0.,g).a, kf=d<=uLpO.y?clamp((d-uLpO.x)/(uLpO.y-uLpO.x),0.,1.):d<=uLpO.z?1.+(d-uLpO.y)/(uLpO.z-uLpO.y):2.+clamp((d-uLpO.z)/(uLpO.w-uLpO.z),0.,1.);
    float k0=min(floor(kf),uLpG.z-2.), w=clamp(kf-k0,0.,1.);
    vec4 c0=mix(geLpF(0.,k0,g),geLpF(0.,k0+1.,g),w); vec3 flat0=mix(uLpA,uLpS,n.y*.5+.5), amb=flat0;
    if(uLpP.x>.5) amb=max(c0.rgb+mix(geLpF(1.,k0,g).rgb,geLpF(1.,k0+1.,g).rgb,w)*n.x+mix(geLpF(2.,k0,g).rgb,geLpF(2.,k0+1.,g).rgb,w)*n.y+mix(geLpF(3.,k0,g).rgb,geLpF(3.,k0+1.,g).rgb,w)*n.z,vec3(0.));
    if(uLpP.w>.5) amb=mix(amb,uLpI,1.-smoothstep(uLpP.y,uLpP.z,c0.a));   /* the sky mostly hidden (under an overhang, inside): its light gives way to the interior's */
    return amb-flat0; }
#else
  vec3 geAmbD(vec3 p,vec3 n){ return vec3(0.); }
#endif
`;
