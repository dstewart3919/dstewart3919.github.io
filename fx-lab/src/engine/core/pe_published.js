/* =====================================================================
   Predator Engine · core · what each system gives the others (core/pe_published.js). v192.  @after engine/core/pe_publish.js
   The stated interface of each system beyond its own methods: the state and calls other systems use, read through R.<key> (core/pe_publish.js says how).
   To let another system use one more name: add it to its owner here. tools/pe_interfaces.cjs lists it in engine/core/INTERFACES.md, and a one-system build
   (tools/build_one.cjs) makes its stand-ins from this list.
   ===================================================================== */
Predator.publish('camera', {
  fields: [
    'camFx fly ot rigCur rigFree rigs shotBusy zNear'],
  methods: [
    'flyStart flyStep place:playCam playCycle playToggle remountRigs:rigsRemount rigsFalls rigsTrack say viewSettings:playView']
});
Predator.publish('core', {
  fields: [
    'A1 A2 Fl Sh Tbuf capture:cap debugOn:dbg genSig lastDt programs:p settings:P skyState:sky'],
  methods: [
    'buildWorld:build busyNow:busy capBegin capEnd capFrame fsm seed skyTints sysView']
});
Predator.publish('destruct', {
  methods: [
    'terrainChanged']
});
Predator.publish('effects', {
  methods: [
    'orbDraw']
});
Predator.publish('entities', {
  fields: [
    'ob orb userObjs'],
  methods: [
    'drawAll:objDraw objBuild objSdf objUpdate passEntCull']
});
Predator.publish('frame', {
  fields: [
    'ambS aspect cam eye fin g oh ow pl skyF sunCol sunEl sunL taaOn zf'],
  methods: [
    'close:dispose']
});
Predator.publish('gui', {
  fields: [
    'spotBtn stat statT'],
  methods: [
    'hudText:hud playUI']
});
Predator.publish('input', {
  fields: [
    'brush buttons ptrDown ptrT'],
  methods: [
    'pointerEvent:pointer']
});
Predator.publish('lighting', {
  fields: [
    'atlas envSig lxOn prof spOn'],
  methods: [
    'atmSky lxU passShadows pm pm0 pmEnd spotLabel spotNext']
});
Predator.publish('nav', {
  fields: [
    'navMovers'],
  methods: [
    'navPathAsync']
});
Predator.publish('physics', {
  fields: [
    '_n3'],
  methods: [
    'ballsStep inBush playCollide playShoot']
});
Predator.publish('planet', {
  fields: [
    'bendR pcam'],
  methods: [
    'atmoParams planetCam seaLight']
});
Predator.publish('player', {
  fields: [
    'balls budget camUp obSig ply'],
  methods: [
    'gridDraw gripAt meshLod nAt playInit playSpawnAt rootsDraw sync:playSync zoomBy:zoom']
});
Predator.publish('prints', {
  methods: [
    'prGround']
});
Predator.publish('props', {
  methods: [
    'propsDraw']
});
Predator.publish('renderer', {
  fields: [
    'ae emissiveLayer:emissive emissiveMats:emMat gradeLut:grade lvOn nzOn pomOn postAudit:audit rayFade screenFx swH tTris taa taaCut'],
  methods: [
    'exposureStep:aeStep ownPost passDrawOrder taaJitter taaResolve']
});
Predator.publish('roads', {
  fields: [
    'RM road roadSig'],
  methods: [
    'bwPiles drawRoads roadAdd roadDepthPass roadDraw roadMesh roadVerge']
});
Predator.publish('rocks', {
  methods: [
    'rocksDraw']
});
Predator.publish('sea', {
  fields: [
    'oc'],
  methods: [
    'oceanU']
});
Predator.publish('sky', {
  fields: [
    'envFace envU'],
  methods: [
    'cloudPass:passClouds flareU']
});
Predator.publish('terrain', {
  fields: [
    'BIO H ID OC PL PL2 RC RD SD SRC TMP TO W0 WET WO bk bkDirty dPl dT draft genJob genN mac macBox macBoxN macN pads pour rel relInfo',
    'relLow relMT relT roads streamLim terrainClear terrainVer'],
  methods: [
    'applyClimate bucketsVis cellAt craterFix craterSpring dab generate macTick pad passStream pick reliefBake rockBankFn shGroundDraw',
    'worldPass:passWorld']
});
Predator.publish('texcomp', {
  fields: [
    'matT matT2 texBusyT tx'],
  methods: [
    'noiseTex softGL']
});
Predator.publish('tiers', {
  fields: [
    'device pf tierK tierNow'],
  methods: [
    'director texScale tierCheck']
});
Predator.publish('vegetation', {
  fields: [
    'T W curP dScatter plT plT2 veg vegetation wStride'],
  methods: [
    'cull:vegCull passCull']
});
Predator.publish('vehicles', {
  fields: [
    'car carOn carSim trk'],
  methods: [
    'carMats carSpin draw tYaw tf']
});
Predator.publish('water', {
  fields: [
    'WD bakeAtStep dShore falls live peakY plOK sea shDirty simPasses stateText:state uw'],
  methods: [
    'compose:composeT fallsMeshAlt oceanB stillWaterAt wake waterAt waterFixed']
});
Predator.publish('weather', {
  fields: [
    'wxN'],
  methods: [
    'wxApply wxDraw']
});
Predator.publish('worldRules', {
  methods: [
    'rockSlope wgDab']
});
/* fields and methods of a system's own object that others use */
Predator.publish('tiers', { own: ['now device'] });
Predator.publish('glstate', { own: ['orig cap'] });
Predator.publish('rocks', { own: ['sig pieces _holeWrap list'] });
Predator.publish('ocean', { own: ['animeK reach pl prog'] });
Predator.publish('sea', { own: ['sim safe'] });
Predator.publish('wind', { own: ['cloudX now'] });
Predator.publish('vegetation', { own: ['treeM barkF'] });
Predator.publish('prints', { own: ['on st'] });
Predator.publish('boat', { own: ['on pos q ready rot'] });
Predator.publish('shaftMedium', { own: ['under'] });
Predator.publish('costs', { own: ['last'] });
Predator.publish('worldRules', { own: ['ph tint'] });
Predator.publish('streetLamps', { own: ['list sig'] });
Predator.publish('worldCache', { own: ['chunkStat'] });
Predator.publish('detailmesh', { own: ['active'] });
Predator.publish('water', { own: ['fallsKey'] });
Predator.publish('probes', { own: ['ready'] });
Predator.publish('entityMgr', { own: ['stat dyn'] });
Predator.publish('models', { own: ['GL'] });
Predator.publish('matMgr', { own: ['mats'] });
Predator.publish('lightMap', { own: ['on'] });
Predator.publish('deferred', { own: ['active'] });
Predator.publish('props', { own: ['recs'] });
Predator.publish('sound', { own: ['wk'] });
Predator.publish('emissive', { own: ['active'] });
Predator.publish('fallLens', { own: ['k sheet'] });
Predator.publish('ssao', { own: ['p pendL'] });
Predator.publish('leaves', { own: ['n D'] });
Predator.publish('velocity', { own: ['rt'] });
Predator.publish('workers', { own: ['ws'] });
Predator.publish('holes', { own: ['shapes'] });
Predator.publish('terrain', { fields: ['wcKey wcWorkMs'], methods: ['erodeHi texPre reliefBake2'] });
Predator.publish('lighting', { fields: ['shC'] });
Predator.publish('camera', { methods: ['bmTake bmApply bmAnchor tapSwitches'] });
Predator.publish('input', { methods: ['pointerUp'] });
Predator.publish('props', { fields: ['stackProps:props'] });
Predator.publish('texcomp', { methods: ['texStep'] });
Predator.publish('physics', { fields: ['rs0 ptime'] });
/* the working state some systems hand to a partner: nav, probes, horizon and the light map to the job systems that run their work on threads; the boat to its wake,
   spray, camera and the replay; the spatial index's layers to its users */
Predator.publish('frontFirst', { own: ['draw road'] });
Predator.publish('treedraw', { own: ['res'] });
Predator.publish('spatial', { own: ['L n tree ids items'] });
Predator.publish('nav', { own: ['dynClear g R stat pathAsync'] });
Predator.publish('boat', { own: ['api keys drive camE v w throttle nozzle boost speed draft pdraft flipT slam sternWet wet aground M beam'] });
Predator.publish('probes', { own: ['hit vis base gjob stat cfg NX D NP S dirs R relight X0 ljob sh rad out lit tex'] });
Predator.publish('horizon', { own: ['R data job tex stat'] });
Predator.publish('lightMap', { own: ['stat out'] });
/* and single values others read */
Predator.publish('player', { own: ['on swim'] });
Predator.publish('workers', { own: ['q boost ahead upMs'] });
Predator.publish('rocks', { own: ['variants'] });
Predator.publish('sky', { own: ['csR'] });
Predator.publish('props', { own: ['st buoys'] });
Predator.publish('vehicles', { own: ['on sim f u l pos vel v'] });
Predator.publish('changed', { own: ['on'] });
Predator.publish('gamestate', { own: ['hold'] });
Predator.publish('simstep', { own: ['behind'] });
Predator.publish('sceneGraph', { own: ['nChanged tags changed'] });
Predator.publish('lights', { own: ['kept statics'] });
Predator.publish('models', { own: ['TA'] });
Predator.publish('prewarm', { own: ['done q'] });
Predator.publish('sound', { own: ['v ctx node'] });
Predator.publish('fauna', { own: ['out'] });
Predator.publish('weather', { own: ['flash'] });
Predator.publish('velocity', { own: ['on pcam zoom aspect'] });
Predator.publish('worldStream', { own: ['on'] });
Predator.publish('detailmesh', { own: ['stat D'] });
Predator.publish('worldRules', { own: ['stat nBuild cliff'] });
Predator.publish('assets', { own: ['info src'] });
