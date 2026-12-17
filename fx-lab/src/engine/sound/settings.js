/* Predator Engine · sound · its settings group for the panel (GameEngine.schema lists them in panel order, core/core2.js) */
/* the "Sound" group of the panel */
const GE_SET_SOUND={ sound:{v:true,label:'Sound (starts at the first tap or key: browsers allow sound only after one)'}, soundVol:[.8,0,1,.01,'Sound: volume'], soundAmb:[1,0,2,.05,'Sound: ambience (wind, surf, rain, birds)'],
  soundOcclusion:{v:true,label:'Sound: walls and ground muffle, trees soften'}, soundDoppler:{v:true,label:'Sound: Doppler shift for things that pass'}, soundHRTF:{v:'Auto',options:['Auto','On','Off'],label:'Sound: 3D panning by head shape (HRTF; Auto = High tier and up, never on phones)'} };
