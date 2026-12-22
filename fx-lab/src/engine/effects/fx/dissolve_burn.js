/* Predator Engine · the effect object · Dissolve (burn to ash) (effects/fx/dissolve_burn.js). v188: moved out of effects/orbfx_list.js into its own file.
   From the library's Dissolve & Burn (example id dissolve): noise eats through the surface, optionally sweeping by height, with a hot glowing edge. The list of
   burn directions is the Dissolve mode of Dissolve (Codevember #30, example id cv_dissolve).
   Controls: Dissolve & Burn's own, by its names and ranges (Animation, Speed, Progress, Noise scale, Edge width, Height sweep, Edge glow, the two edge colours,
   the base colour) and Codevember Dissolve's Dissolve mode. Their settings have keys of their own (db...): the old ones (ds...) are shared with the simple entry.
   Engine systems: the surface is lit by the system's wrapper (the sun's shadow geShadow, the lamps geSpot, sky and ground light), the burning edge goes to the
   emissive layer (geEm) and through the fog (geFog); the windward mode burns from the side the world's wind blows on; the light manager's effect-object light and
   the sound system's fire crackle come on by the effect's name. */
const GE_DB_ANIM = ['Loop', 'Manual'], GE_DB_MODE = ['top', 'bottom', 'center', 'windward', 'organic'];
geOrbFxB({ name: 'Dissolve (burn to ash)', from: 'Dissolve & Burn; burn directions from Dissolve (Codevember #30)', blend: 'opaque', twoSided: true, glsl: `
      /* ported from Dissolve & Burn (index.html objectFX 'dissolve'): dis = mix(fbm(q*noise scale, 4), the sweep, height sweep), the surface kept where
         dis > progress*1.1-.05, progress ping-ponging .5-.5cos(t*speed) or set by hand; the plain surface lit, and within the edge width a glow from the edge colour to
         the hot colour (e squared) times the edge glow. The sweep's direction is Codevember Dissolve's 'Dissolve mode': 0 from the top (Dissolve & Burn's), 1 from the
         bottom, 2 from the centre out, 3 windward (from the side the wind blows on), 4 organic (noise only).
         uDb[0]: speed, noise scale, edge glow, mode   uDb[1]: edge width, height sweep, progress, animation (0 loop, 1 by hand)   uDbWind: where the wind comes from */
      uniform vec4 uDb[2]; uniform vec3 uDbEdge,uDbHot,uDbBase,uDbWind;
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ int md=int(clamp(uDb[0].w,0.,4.)+.5);
        float sw=md==0?1.-(p.y*.5+.5):md==1?p.y*.5+.5:md==2?length(p)/1.05:md==3?.5-.5*dot(normalize(p+1e-4),normalize(toL(uDbWind)))*length(p):.5;
        float dis=mix(fbm(p*uDb[0].y,4),clamp(sw,0.,1.),md==4?0.:uDb[1].y), prog=uDb[1].w>.5?uDb[1].z:.5-.5*cos(t*uDb[0].x), dd=dis-(prog*1.1-.05); if(dd<0.) discard;
        float e=1.-smoothstep(0.,uDb[1].x,dd); vec3 ec=mix(uDbEdge,uDbHot,e*e);
        gLit=1.-e; gEm=ec*e*uDb[0].z*1.4; return vec4(uDbBase*2.*(.85+.15*fbm(p*7.,2)),1.); }` }, { dbSpeed: [.6, .05, 3, .01, 'Dissolve: speed'], dbProgress: [.5, 0, 1, .005, 'Dissolve: progress (manual)'], dbNoise: [2.5, .3, 10, .05, 'Dissolve: noise scale'], dbEdge: [.05, .005, .4, .005, 'Dissolve: edge width'],
  dbSweep: [.5, 0, 1, .01, 'Dissolve: height sweep'], dbGlow: [1.8, 0, 12, .1, 'Dissolve: edge glow'] }, { dbAnim: { v: GE_DB_ANIM[0], options: GE_DB_ANIM, label: 'Dissolve: animation' }, dbMode: { v: GE_DB_MODE[0], options: GE_DB_MODE, label: 'Dissolve: dissolve mode (burns from)' },
  dbEdgeCol: { type: 'color', v: '#ff6a10', label: 'Dissolve: edge colour' }, dbEdgeHot: { type: 'color', v: '#fff0c0', label: 'Dissolve: hot edge colour' }, dbBase: { type: 'color', v: '#8a8f99', label: 'Dissolve: base colour' } }, { uni(P) {
    const wa = (P.wind || 0) * Math.PI / 180;
    return { uDb: { v4: [P.dbSpeed ?? .6, P.dbNoise ?? 2.5, P.dbGlow ?? 1.8, geOrbOptB(P, 'dbMode', GE_DB_MODE), P.dbEdge ?? .05, P.dbSweep ?? .5, P.dbProgress ?? .5, geOrbOptB(P, 'dbAnim', GE_DB_ANIM)] },
      uDbEdge: hex2lin(P.dbEdgeCol || '#ff6a10'), uDbHot: hex2lin(P.dbEdgeHot || '#fff0c0'), uDbBase: hex2lin(P.dbBase || '#8a8f99'), uDbWind: [-Math.cos(wa), .15, -Math.sin(wa)] };
  } });
