/* Predator Engine · lighting · its settings groups for the panel (split out of the core's one list in v105; GameEngine.schema lists them in panel order, core/core2.js) */
/* the "Light shafts and spot lights" group of the panel */
const GE_LIGHTPATH=['Auto (deferred on High and up)','Forward only','Hybrid (deferred + forward)'];
const GE_SET_LIGHT_SHAFTS_AND_SPOT_LIGHTS={ lightPath:{v:GE_LIGHTPATH[0],options:GE_LIGHTPATH,label:'Local lights: how they are drawn'}, lamps:{v:true,label:'Local lights: car headlights, buoy lamps'}, lampPower:[1,0,4,.05,'Local lights: power (\u00d7)'], lampSprites:{v:true,label:'Local lights: a small glow on each light (shows in reflections)'}, shafts:{v:GE_SHAFTS[2],options:GE_SHAFTS,label:'Sun light shafts'}, shaftI:[.8,0,4,.05,'Shafts: strength (\u00d7)'], shaftSteps:[16,6,32,1,'Shafts: march steps (volumetric)'],
      shaftDist:[160,30,600,10,'Shafts: reach (m, volumetric)'], shaftG:[.72,0,.95,.01,'Shafts: forward scattering (g)'],
      spot:{v:GE_SPOTS[0],options:GE_SPOTS,label:'Player spot light (third and first person)'}, spotShadow:{v:true,label:'Spot light casts shadows (a depth map from the light; shares the sun shadow map, so up to 3 sun cascades)',when:P=>P.spot!=='Off'}, spotPower:[80,0,400,5,'Spot: power'], spotAngle:[1,.4,2.5,.05,'Spot: cone width (\u00d7)'],
      spotFog:[.5,0,3,.05,'Spot: dust in the beam'], spotDust:[.7,0,1,.01,'Spot: dust variation'], spotRange:[45,10,120,1,'Spot: beam reach (m)'],
      gobo:{v:GE_GOBOS[0],options:GE_GOBOS,label:'Gobo pattern'}, goboSpin:[.4,-3,3,.05,'Gobo: turn (rad/s)'],
      _note:'Light shafts from the Light Shafts example (screen-space, GPU Gems 3 ch.13) or after NVIDIA Volumetric Lighting (marches the sun shadow maps). The spot light comes from the Volumetric Spotlight example: in third or first person press Light (or L) to step through Flashlight, Volumetric beam and Gobo projector.' };

/* the "Shadows" group of the panel */
const GE_SET_SHADOWS={ shadowCull:{v:true,label:'Shadows: each cascade draws only the trees in its own box'}, cascades:{v:3,min:0,max:4,step:1,label:'Cascades (0 = off)',keep:true}, shadowFar:[520,60,1500,5,'Shadow distance (m)'], pcf:[1.3,.5,3,.05,'Shadow softness (texels)'], bias:[.3,0,1.5,.01,'Bias (m)'] };
