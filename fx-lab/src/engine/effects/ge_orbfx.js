/* GAME ENGINE — effect object: FX Lab's object effects, shown one at a time on a large floating object (the effect's own model, or a standard sphere, cube or torus).
   ---------------------------------------------------------------------
   HOW TO ADD AN EFFECT   Push one entry onto GE_ORBFX:
       { name, from, blend, glsl }
     name   what the dropdown shows
     from   the FX Lab effect it comes from (for the credits and the index)
     blend  'opaque' (writes depth), 'alpha' (see-through, back faces drawn first), 'add' (pure light: rgb is added as it is, and a is only the density that fog and light shafts see),
            'premul' (gEm is added and a is how much of what is behind it is covered: it can dim the background and add light, like the examples' own compositing)
     pad    optional: draw the mesh this much larger than the object (halos, lensing), with orbRay() to march the effect's own ray
     glsl   one function:  vec4 fx(vec3 p, vec3 n, vec3 V, float t)
              p = the point on the unit sphere in the sphere's own (turning) space      n = world normal      V = view direction (eye to point)      t = seconds
            Return rgb = surface colour that the sun and sky light (only used when gLit > 0) and a = opacity.
            Set  gEm  to the light the surface gives off (HDR: above about 1.4 it blooms)  and  gLit  to how much of the returned colour is lit (0..1).
            Helpers: noise(vec3), fbm(vec3,int), skyC(dir,lod) = the static sky cube map, fres(n,V,power), hexEdge(vec2) = distance to the nearest hexagon edge,
                     tri(p) weights for laying a 2D pattern on from three sides, uSunL, uSunC.
   RULES   No latitude / longitude textures (they pinch at the poles): use 3D patterns in p, or a 2D pattern laid on from three sides. An angle round the axis is fine when the
           pattern repeats a whole number of times. One mesh, one call per pass. A program is compiled the first time its effect is shown, so unused effects cost nothing.
   ===================================================================== */
