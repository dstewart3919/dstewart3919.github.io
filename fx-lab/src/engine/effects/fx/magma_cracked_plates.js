/* Predator Engine · the effect object · Magma (cracked plates) (effects/fx/magma_cracked_plates.js). v188: moved out of effects/orbfx_list.js into its own file.
   From the library's Magma (Codevember #23, example id cv_magma), its Cracked Plates style: dark basalt slabs, each tilted its own way, parted by cracks that open
   into rivers of lava with rafts of crust in them.
   Controls: the example's own, by its names and ranges (Crust, Fluid flow, Turbulence, Scale, Relief, Heat, Glow, Gloss, Magma flow, Embers).
   Engine systems: the sun's shadow and the lamps (geShadow, geSpot), sky and ground light, the static sky cube for the gloss, fog and the emissive layer (the
   system's wrapper: geFog, geEm, so the one bloom chain takes the lava), the light manager's effect-object light and the sound system's fire crackle (both
   by the effect's name), the global wind (it carries the embers), and the effect object's strips for the embers. */
geOrbFxB({ name: 'Magma (cracked plates)', from: 'Magma (Codevember #23), its Cracked Plates style', blend: 'opaque', core: 1.6, halo: .7, glsl: `
      /* ported from Magma's Cracked Plates style (new_effects50: the MagmaTextureBaker 'uStyle == 0' branch and createMagmaMaterial): angular basalt slabs, each tilted its
         own way, parted by hairline cracks that open into wide lava rivers with crust rafts floating in them; a deep red at the fissure walls rising to a hot core, its
         blackbody ramp, blue-black basalt with the rim scorched, and the lava's flowing skin. Here the plates drift with slow noise instead of the sketch's fluid sim, and the
         slab tilt bends the lighting normal instead of a baked height map.
         uMp[0]: crust, fluid flow, heat, scale   uMp[1]: turbulence, relief, glow, gloss   uMp[2]: magma flow, -, -, - */
      uniform vec4 uMp[3];
      vec3 mpW(vec3 v){ return v+2.*cross(uQ.xyz,cross(uQ.xyz,v)+uQ.w*v); }
      vec3 mpVor(vec3 x,out vec3 rc){ vec3 i=floor(x), f=fract(x), r1=vec3(0.), r2=vec3(1.); float d1=8., d2=8., id=0.;
        for(int z=-1;z<=1;z++) for(int y=-1;y<=1;y++) for(int k=-1;k<=1;k++){ vec3 g=vec3(k,y,z), r=g+vec3(h31(i+g),h31(i+g+17.3),h31(i+g+41.9))-f; float d=dot(r,r);
          if(d<d1){ d2=d1; r2=r1; d1=d; r1=r; id=h31(i+g+5.1); } else if(d<d2){ d2=d; r2=r; } }
        rc=r1; return vec3(dot(.5*(r1+r2),normalize(r2-r1+1e-5)),0.,id); }   /* distance to the cell's edge, its centre, its id (voronoi3D) */
      vec3 mpBB(float t){ float x=clamp(t,0.,1.38); vec3 c=mix(vec3(0.),vec3(.25,.006,0.),smoothstep(.05,.22,x)); c=mix(c,vec3(1.3,.11,0.),smoothstep(.2,.46,x));
        c=mix(c,vec3(3.,1.28,0.),smoothstep(.44,.72,x)); c=mix(c,vec3(7.,3.8,.18),smoothstep(.66,.96,x)); return mix(c,vec3(16.,11.,2.6),smoothstep(.96,1.32,x)); }   /* blackbody() */
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ float crustK=uMp[0].x, fl=uMp[0].y, heatK=uMp[0].z, turb=uMp[1].x/.32, relief=uMp[1].y/.86, gloss=uMp[1].w;
        float lava=.35*(.2+uMp[2].x*1.2)/.68;   /* the example's flow rate, .2 + Magma flow x 1.2 */
        vec3 ad=p+vec3(sin(t*.11+p.y*2.1),sin(t*.09+p.z*1.7),sin(t*.13+p.x*1.9))*.06*fl, q=ad*uMp[0].w*2.;
        vec3 jag=(vec3(fbm(q*1.3,3),fbm(q*1.3+4.1,3),fbm(q*1.3+8.7,3))*.2-.1)*turb, rc, rs, r3;   /* turbulence: how far the fluid has torn the plate edges */
        vec3 v1=mpVor(q+jag,rc), v2=mpVor(q*2.7+jag*1.2+vec3(2.3,6.7,4.1),rs);
        float open=smoothstep(-.25,.45,fbm(q*.55+3.3,3)*2.-1.), gap=mix(.075,.014,crustK)*(.35+1.2*open+2.6*open*open*open);   /* hairlines over most of the rock, wide rivers where it opens up */
        float across=clamp(1.-v1.x/gap,0.,1.), bevel=smoothstep(gap*.7,gap+.045,v1.x), shoulder=pow(bevel,.45);
        float subCrack=(1.-smoothstep(0.,.014,v2.x))*bevel, subGlow=smoothstep(.1,.5,fbm(q*1.7+9.1,3)*2.-1.);
        vec3 v3=mpVor(q*6.+jag*2.+vec3(5.1,1.7,8.3),r3); float raft=smoothstep(.035,.075,v3.x)*smoothstep(.45,.85,open)*smoothstep(.2,.55,across)*step(.35,fract(v3.z*5.7));
        float wall=smoothstep(gap*.75,gap*1.05+.006,v1.x), crust=clamp(max(wall*(1.-subCrack*.5*subGlow),raft),0.,1.), molten=1.-crust;   /* the lava fills the gap; the bevel beyond it is the slab's shoulder (shading only) */
        float heat=(.34+.5*pow(across,2.5))*step(.001,across)+(1.-bevel)*.1+subCrack*subGlow*.4; heat+=(1.-smoothstep(0.,gap*.35,v1.x))*(.3+.35*open); heat*=1.-raft;
        float pid=mix(v1.z,v3.z,raft), hue=fbm(ad*3.+vec3(0.,-t*.12*lava,t*.05),3), skin=smoothstep(.5,.15,hue)*molten;   /* the lava's flowing skin */
        float temp=heat*mix(.58,mix(.28,1.38,hue),molten)*(1.-skin*.55); temp=max(temp,smoothstep(0.,.5,molten)*.45*(1.-skin*.5));
        temp+=smoothstep(.7,1.05,heat)*(.45+.5*hue)*molten*(1.-skin); temp*=mix(.32,1.24,heatK);
        vec3 tilt=normalize(vec3(h31(vec3(v1.z*91.7,1.,2.)),h31(vec3(v1.z*13.1,3.,5.)),h31(vec3(v1.z*47.3,7.,1.)))-.5), tw=mpW(tilt);
        vec3 nn=normalize(n+(tw-n*dot(tw,n))*.45*relief*shoulder*crust+(mpW(rs)-n*dot(mpW(rs),n))*.12*relief*subCrack);   /* each slab tilted its own way (relief) */
        float crest=smoothstep(.55,.92,.6+(v1.z-.5)*.16+dot(rc,tilt)*.2)*crust*.8*(1.-gloss*.6)/.844;
        vec3 alb=vec3(.011,.013,.018)*3.*(.72+.56*pid)+vec3(.054,.051,.051)*crest; alb*=mix(1.,.75,smoothstep(.16,.62,heat)*crust); alb=mix(alb,vec3(.012,.004,.002),molten);
        int cc; float sh=geShadow(vW,nn,cc); vec3 L=uSunL, Rr=reflect(V,nn);
        float sp=mix(.5,1.2,gloss)/.682, shin=mix(12.,120.,gloss);   /* gloss: the example's specular .5 to 1.2 and roughness .86 to .08 */
        vec3 lit=alb*(uSunC*max(dot(nn,L),0.)*sh+geSpot(vW,nn)+mix(uAmbG,uAmbS,nn.y*.5+.5))+(uSunC*pow(max(dot(Rr,L),0.),shin)*sh*.12+skyC(Rr,mix(5.,1.,gloss))*.03)*crust*sp;
        vec3 em=mpBB(temp)*.55+vec3(1.2,.2,.01)*smoothstep(.1,.65,heat)*crust*heatK*.5*shoulder;   /* lava light on the crack walls */
        em*=mix(1.,(.1+uMp[1].z*.35)/.345,smoothstep(.7,2.2,max(em.r,em.g)));   /* glow: how far the hot lava overshoots, which is what the bloom takes (the example's bloom strength .1 + Glow x .35) */
        gLit=0.; gEm=em+lit/(1.+uDayB*dot(uAmbS,vec3(.2126,.7152,.0722))); return vec4(alb,1.); }` }, { mpCrust: [.84, 0, 1, .01, 'Magma: crust'], mpFlow: [.35, 0, 1, .01, 'Magma: fluid flow'], mpTurb: [.32, 0, 1, .01, 'Magma: turbulence'], mpScale: [1.2, .7, 2, .01, 'Magma: scale'], mpRelief: [.86, 0, 1, .01, 'Magma: relief'],
  mpHeat: [.78, 0, 1, .01, 'Magma: heat'], mpGlow: [.7, 0, 1, .01, 'Magma: glow'], mpGloss: [.26, 0, 1, .01, 'Magma: gloss'], mpLava: [.4, 0, 1, .01, 'Magma: magma flow'], mpEmbers: [1, 0, 1, .01, 'Magma: embers'] }, null, { uni: P => ({ uMp: { v4: [P.mpCrust ?? .84, P.mpFlow ?? .35, P.mpHeat ?? .78, P.mpScale ?? 1.2, P.mpTurb ?? .32, P.mpRelief ?? .86, P.mpGlow ?? .7, P.mpGloss ?? .26, P.mpLava ?? .4, 0, 0, 0] } }),
  /* embers: sparks that leave the surface, rise, drift with the world's wind and cool from yellow to red; drawn as the effect object's glowing strips */
  tick(S, dt, P, seg) {
    const E = S.mpE || (S.mpE = []), k = P.mpEmbers ?? 1, R = geRnd, heat = .4 + .8 * (P.mpHeat ?? .78);
    S.mpN = (S.mpN || 0) + dt * 26 * k;
    if (!(k > 0))
      E.length = 0;
    const yaw = GameEngine.orbA || 0, wa = (P.wind || 0) * Math.PI / 180, ws = Math.min(2, (P.windSpeed ?? 10) / 10) * .16, wx = Math.cos(wa) * ws, wz = Math.sin(wa) * ws, cy = Math.cos(yaw), sy = Math.sin(yaw), lx = wx * cy - wz * sy, lz = wx * sy + wz * cy; /* the wind in the object's own (turning) frame */
    while (S.mpN >= 1 && E.length < 90) {
      S.mpN -= 1;
      const u = R() * 2 - 1, a = R() * 6.2832, r = Math.sqrt(1 - u * u);
      E.push({ p: [r * Math.cos(a) * .98, u * .98, r * Math.sin(a) * .98], v: [(R() - .5) * .25, .25 + R() * .45, (R() - .5) * .25], l: 0, m: 1.2 + R() * 1.8, s: R() * 6.28 });
    }
    if (S.mpN > 1)
      S.mpN = 1;
    for (let i = E.length - 1; i >= 0; i--) {
      const e = E[i];
      e.l += dt;
      if (e.l >= e.m) {
        E.splice(i, 1);
        continue;
      }
      const f = e.l / e.m, w = Math.sin(e.s + e.l * 5) * .12;
      const vx = e.v[0] + lx + w, vy = e.v[1], vz = e.v[2] + lz - w;
      e.p[0] += vx * dt;
      e.p[1] += vy * dt;
      e.p[2] += vz * dt;
      const c = [1, .62 - .45 * f, .16 - .14 * f], al = heat * Math.min(1, f * 8) * (1 - f) * (1 - f) * 2.2, tl = .05;
      seg(e.p, [e.p[0] - vx * tl, e.p[1] - vy * tl, e.p[2] - vz * tl], .011, c, c, al, 0);
    }
  } });
