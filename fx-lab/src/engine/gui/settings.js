/* Predator Engine · gui · its settings groups for the panel (split out of the core's one list in v105; GameEngine.schema lists them in panel order, core/core2.js) */
/* the "Tool" group of the panel */
const GE_SET_TOOL={ uiText:[1,.7,2,.05,'Text size of the panel and readouts (\u00d7)'], tool:{v:GE_TOOLS[0],options:GE_TOOLS,label:'Tool'}, brushR:[14,2,80,.5,'Brush radius (m)'], brushS:[1,.05,4,.05,'Brush strength (\u00d7)'], paintMat:{v:GE_MATS[4],options:GE_MATS,label:'Material to paint'}, roadType:{v:GE_ROADS[1],options:GE_ROADS,label:'Road to draw'}, roadW:[7,3,16,.5,'Road width (m)'],
      view:{v:GE_VIEWS[0],options:GE_VIEWS,label:'View'}, ioMap:{v:GE_IO[0],options:GE_IO,label:'Map for Import / Export'}, ioMax:[160,10,600,1,'Height image: white = m above base'] };
