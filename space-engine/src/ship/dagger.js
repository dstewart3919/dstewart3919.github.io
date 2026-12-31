/* What the Dagger's own shader reads from its corners (assets/dagger3.glb, made by tools/dagger.mjs): 39 materials
   drawn as two. A part of heatHull (entry.js). _surf: metal, roughness, 1 where the pictures count, 0.5 an engine's
   light or 1 the blinking lamp. _glow: its own light, a: strength. */
import { swap } from '../engine/world.js';

export const isDagger = o => !!o.geometry.attributes._surf;

/** patches a standard material's shader. U gets uBurn (how brightly the engines' insides are lit) and uClock */
export function dress(s) {
  s.vertexShader = swap(s.vertexShader, '#include <common>', '#include <common>\nattribute vec4 _surf, _glow; varying vec4 vSurf, vGlow;');
  s.vertexShader = swap(s.vertexShader, '#include <begin_vertex>', '#include <begin_vertex>\nvSurf=_surf; vGlow=_glow;');
  let f = s.fragmentShader;
  f = swap(f, '#include <common>', '#include <common>\nvarying vec4 vSurf, vGlow; uniform float uBurn, uClock;');
  f = swap(
    f,
    '#include <map_fragment>',
    'vec3 dTex=mix(vec3(1.0),texture2D(map,vMapUv).rgb,vSurf.z); diffuseColor.rgb*=dTex; if(vSurf.w>0.25 && vSurf.w<0.75) diffuseColor.rgb*=0.05+0.45*min(uBurn,1.0);',
  );
  f = swap(f, '#include <roughnessmap_fragment>', 'float roughnessFactor=roughness*vSurf.y;');
  f = swap(f, '#include <metalnessmap_fragment>', 'float metalnessFactor=metalness*vSurf.x;');
  // plates smaller than a pixel would each flash white in the sun and flicker: where the shape changes from one pixel to
  // the next, the shine is spread out instead, as it would be over a rough surface
  f = swap(
    f,
    '#include <normal_fragment_maps>',
    `#include <normal_fragment_maps>
        {
          vec3 dX=dFdx(normal), dY=dFdy(normal);
          float dW=length(fwidth(vLead.yzw)); /* metres a pixel covers: plates are 0.3 to 2 */
          roughnessFactor=min(0.85,sqrt(roughnessFactor*roughnessFactor+min(0.5,0.55*(dot(dX,dX)+dot(dY,dY)))+min(0.2,dW*dW)));
        }`,
  );
  f = swap(
    f,
    '#include <emissivemap_fragment>',
    `#include <emissivemap_fragment>
        totalEmissiveRadiance*=vSurf.z;
        if(vGlow.a>0.01){
          float dK=vSurf.w<0.25 ? 1.0 : vSurf.w<0.75 ? uBurn : smoothstep(0.90,0.93,fract(uClock*0.8));
          totalEmissiveRadiance+=vGlow.rgb*(4.0*vGlow.a*vGlow.a*dK)*dTex;
        }`,
  );
  s.fragmentShader = f;
}
