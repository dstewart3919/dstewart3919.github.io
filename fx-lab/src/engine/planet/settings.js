/* Predator Engine · planet · its settings groups for the panel (split out of the core's one list in v105; GameEngine.schema lists them in panel order, core/core2.js) */
/* the "Planet" group of the panel */
const GE_SET_PLANET={ planet:{v:true,label:'The world is a planet (pinch out to see it)'}, planetR:{v:100,min:5,max:400,step:1,label:'Planet radius (km)'}, planetSeed:{v:3,min:1,max:99,step:1,label:'Continents seed'}, hazeH:[600,100,3000,10,'Haze thins with height over (m)'], atmoScale:[1,.3,3,.05,'Atmosphere thickness (\u00d7)'], cloudSpeedP:[1,0,6,.05,'Planet cloud speed (\u00d7)'] };
