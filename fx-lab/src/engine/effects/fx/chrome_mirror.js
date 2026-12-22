/* Predator Engine · the effect object · Chrome mirror (static cube map) (effects/fx/chrome_mirror.js). v188. From the FXR reflections library's static cube map,
   the technique the library's Reflection Lab shows on its chrome sphere ('Cubemap · static sky').
   What it shows: a polished metal object that mirrors the sky cube map; below the horizon it sees the sea, which mirrors the sky; the sun gives a sharp glint.
   Controls: Reflection Lab's 'Extra roughness (objects)' with its range and default (blurs the mirror through the cube map's mip levels and widens the glint),
   its metal as a colour (chrome by default; Reflection Lab's other metal is the gold ring), and the sun glint's strength.
   Engine systems: the sky cube map is the engine's own (the system binds it), the sun glint is cut by the shared shadows (geShadow), the surface's normal and
   colour are handed to the deferred layers (geGB), fog and the emissive layer through the object wrapper.
   Not here, with the reason: Reflection Lab's Technique, View, per-surface lists and the planar / SSR / probe / ray-tracing / filter groups (this effect is the
   static cube map technique alone); Sky fallback (the sky is the only thing it mirrors); Environment, sun direction, neon and floor controls (the world's own sky,
   sun and ground); the camera. */
fxaOrbFx({ name:'Chrome mirror (static cube map)', from:'FXR reflections (static cube map)', blend:'opaque', glsl:`
      uniform vec4 uFxA; uniform vec3 uFxTint;   /* A: extra roughness, sun glint */
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ vec3 R=reflect(V,n); float ro=uFxA.x, lod=ro*10.; int ci; float sh=geShadow(vW,n,ci);
        vec3 sky=R.y>0.?skyC(R,lod):skyC(vec3(R.x,-R.y,R.z),max(lod,1.))*vec3(.3,.45,.55);   /* below the horizon it sees the sea, which mirrors the sky */
        gEm=sky*uFxTint+uSunC*pow(max(dot(R,uSunL),0.),700./(1.+ro*ro*400.))*10./(1.+ro*ro*400.)*uFxA.y*sh;
        geGB2(n,uFxTint,ro); return vec4(0.,0.,0.,1.); }`,
    u(S,P,V){ return {uFxA:[V.chRough,V.chSun,0,0],uFxTint:FXA.lin(V.chTint)}; } },
  { chRough:[0,0,.6,.01,'Chrome: Extra roughness (objects)'], chTint:{v:'#f8faff',type:'color',label:'Chrome: Metal colour'}, chSun:[1,0,3,.05,'Chrome: Sun glint'] });
