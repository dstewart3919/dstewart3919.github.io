/* =====================================================================
   Predator Engine · main (engine/main.js): the one place systems are made and wired. Last file of the build.
   1. make: every system in the standard form is constructed here, in this order, with no arguments. A constructor sets up the system's own state and nothing else.
   2. wire: each system's init(R) is called. R holds every system by its key (R.assets, R.models, R.sound, R.sea, R.boat, R.tiers, R.spatial, R.log), the scheduler
    (R.core), the old engine object (R.engine, for the systems not yet in this form) and R.gl. A system keeps R and reaches the others only through it.
    A system that names a need this list does not make stops the engine here, at load, with a message that says which.
   To add a system: copy engine/_template/system.js into its folder, add the file to manifest.json before this one, and add one line below.
   Systems still in the old form (methods on the one engine object) are listed in engine/SYSTEMS.md; each move takes one out of there and adds a line here.
   ===================================================================== */
const Events = Predator.make(EventSystem); /* the event bus: made first so every other system can subscribe in its init */
const Cmd = Predator.make(CommandSystem); /* the command channel: scripts, other pages and live sessions drive the engine through it */
const PELog = Predator.make(CrashLog); /* errors and the on-screen report */
const Tiers = Predator.make(TierSystem); /* quality tier and the device snapshot */
const Spatial = Predator.make(SpatialIndex); /* the shared spatial index (collision and culling queries) */
const Assets = Predator.make(AssetSystem); /* fetch, unpack, cache */
const Models = Predator.make(ModelSystem); /* glTF reader, animation clips */
const TexMgr = Predator.make(TextureManager); /* every texture and render buffer on the GPU counted; managed textures */
const TexCap = Predator.make(TexCapSystem); /* v185: textures and render targets over the device's largest texture size are clamped (renderer/pe_texcap.js) */
const RTMgr = Predator.make(RenderTargetManager); /* every render target counted; a pool reused across passes by size and format */
const ShaderMgr = Predator.make(ShaderManager); /* programs, feature copies, compile time (wraps geProgram / geUse) */
const MatMgr = Predator.make(MaterialManager); /* named materials: colour, surface, textures, emissive */
const Anims = Predator.make(AnimSystem); /* glTF animation playback: clips, mixer, skinning */
const AnimTest = Predator.make(AnimTestSystem); /* animtest: the built-in glTF, the car and the boat playing their clips */
const Sound = Predator.make(SoundSystem); /* the mixer: Web Audio, the camera as listener, sounds in the world */
const Sea = Predator.make(SeaSim); /* sea state and wave simulation */
const Boat = Predator.make(SeaBoat); /* the patrol boat */
const BoatWake = Predator.make(SeaWake); /* the wake behind the boat (a wave simulation in a window that follows it) */
const OcSurf = Predator.make(OceanSurface); /* the one sea surface (camera-following mesh, the sea demo's shading) */
const Pools = Predator.make(PoolSystem); /* v185: object pools and the frame's scratch values (core/pe_pool.js) */
const SceneGraph = Predator.make(SceneGraphSystem); /* v185: the transform hierarchy: world matrices only for what moved (core/pe_scene_graph.js) */
const Changed = Predator.make(ChangedSetSystem); /* v185: the frame's changed set: what moved, appeared or went, and who reacted (entities/pe_changed.js) */
const DrawSort = Predator.make(DrawOrderSystem); /* v185: draw order inside a pass: program, material, mesh, near to far (renderer/pe_drawsort.js) */
const GLS = Predator.make(GLStateCache); /* the GL state cache under every pass: drops calls that change nothing */
const Workers = Predator.make(WorkerPool); /* worker threads by tier and the job system (v158) */
const LightMgr = Predator.make(LightManager);
const Lamps = Predator.make(StreetLamps); /* street lamps along the roads, on at dusk (v144) */ /* the light manager: point and spot lights, forward or deferred, and their glows */
const FrameT = Predator.make(FrameTimer); /* what limits the frame rate: CPU, GPU or the screen's refresh */
const Deferred = Predator.make(DeferredLights); /* deferred lights: normal and colour layers, each light drawn over the pixels it reaches */
const Clusters = Predator.make(ClusteredLights); /* clustered lights: many small lights in the forward shaders at a fixed cost (v181) */
const LightMap = Predator.make(LightBaker); /* baked light map: lamps that never move drawn once over the ground (v181) */
const SndWorld = Predator.make(SoundWorld); /* what the world sounds like: ambience, engines, footsteps, life, thunder */
const Prewarm = Predator.make(ShaderPrewarm); /* shader feature copies compiled ahead, in parallel: no hitch when a feature turns on */
const Costs = Predator.make(CostFinder); /* what each feature costs on this device, measured by switching it off for a moment */
const Wind = Predator.make(WindField); /* one global wind: clouds, weather, sea and plants (v175) */
const GpuTest = Predator.make(GpuSpeedTest); /* WebGL2 against WebGPU on this device, before any port (v149) */
const Overdraw = Predator.make(OverdrawView);
const PEGPU = Predator.make(WebGPUBridge); /* WebGPU beside WebGL: the hybrid port, step 1 (v177) */ /* heat map of how many times each pixel is shaded (v174) */
const Ssao = Predator.make(SsaoSystem); /* screen-space ambient occlusion (High tier and up) */
const Ssr = Predator.make(SsrSystem); /* screen-space reflections: wet ground, roads, water edges, car, boat (v185) */
const ReflFix = Predator.make(ReflFixSystem); /* water reflections: smooth normals, the sun as a disc (v185) */
const RTrace = Predator.make(RayTraceSystem); /* software ray tracing against the height map and object stand-ins (Super tier, v185) */
const FallLensFx = Predator.make(FallLens); /* water running over the lens inside a waterfall (v143) */
const EPost = Predator.make(EnginePost); /* the engine's own post chain (was the page's) */
const Grade = Predator.make(ColourGrade); /* colour grading and colour-blind help (a look-up table for the post pass) */
const Planet = Predator.make(PlanetSystem); /* the world on a sphere, the sea to the horizon, the view from space */
const Lights = Predator.make(LightingSystem); /* the sun's shadows, the spot light, the pass profiler */
const Plants = Predator.make(VegetationSystem); /* trees, bushes, grass: meshes, sprites, scattering, culling */
const TreeDraw = Predator.make(TreeDrawSystem); /* v181: each tree in one draw call; octahedral impostors for far trees (vegetation/tree_draw.js) */
const GrassGPU = Predator.make(GrassGPUSystem); /* v181: the near grass and flowers built on the GPU; trampled grass (vegetation/ge_grass_gpu.js) */
const TexComp = Predator.make(TexCompSystem); /* texture compression and the material texture arrays */
const Entities = Predator.make(EntitySystem); /* placed objects: build, update, draw */
const EntityMgr = Predator.make(EntityManager); /* the entity register: every live thing, culling and update lists (entities/pe_entity_mgr.js) */
const GameStates = Predator.make(GameStateSystem); /* game states: loading, menu, play, pause; GameEngine.state.go('pause') (core/pe_gamestate.js) */
const SimStep = Predator.make(FixedStepSystem); /* fixed-step simulation, input frames, record and replay (sim/pe_fixedstep.js) */
const Net = Predator.make(NetSystem); /* networking: the network worker, snapshots, remote players (net/pe_net.js) */
const Input = Predator.make(InputSystem); /* pointer painting and the brush */
const SkySys = Predator.make(SkySystem); /* sky and clouds passes, cloud shadows, lens flares, the frame's light */
const Cars = Predator.make(CarSystem); /* the car: model, physics, ramps and the race track */
const Props = Predator.make(PropSystem);
const WorldCache = Predator.make(WorldCacheSystem); /* v180: the world cache: a world built again reuses its erosion and relief bake (worldgen/world_cache.js) */
const Horizon = Predator.make(HorizonShadowSystem); /* far land shadows from a baked horizon map (beyond or in place of the far cascade) */
const Probes = Predator.make(LightProbeSystem); /* light probes: sky light and one bounce off the ground, baked when the sun moves; the interior hand-off */
const TerrainFix = Predator.make(TerrainFixSystem); /* carried-over terrain defects, each fix a setting (terrain/terrain_fixes.js) */
const ShadowFilter = Predator.make(ShadowFilterSystem); /* shadow filtering modes: PCF, hard, PCSS, variance; the effect object's cone shadow */
const ShaftMedium = Predator.make(ShaftMediumSystem); /* volumetric shafts through the real fog and under water */
const BedShadow = Predator.make(SeaBedShadowSystem); /* shadows on the sea bed past the map */
const Emissive = Predator.make(EmissiveLayer); /* v180: one emissive layer for every glowing surface, one bloom chain */
const EmMat = Predator.make(EmissiveMaterials); /* v181: emissive materials (rocks, sea stacks, ground layers) into the emissive layer */
const PostAudit = Predator.make(PostAuditSystem); /* v181: time every blur and combine pass; the merge switches */
const Velocity = Predator.make(VelocitySystem); /* v185: the velocity buffer (camera and per-object motion vectors) and per-object motion blur (renderer/pe_velocity.js) */
const TaaSharp = Predator.make(TaaSharpSystem); /* v185: the sharp TAA resolve: motion vectors, variance clipping, Catmull-Rom history, leaf coverage (renderer/pe_taa_sharp.js) */
const Rocks = Predator.make(RockSystem); /* rocks from rock-smasher, part of terrain generation (v179) */
const LeafFall = Predator.make(FallingLeafSystem); /* v182: falling leaves off the trees near the camera, with the wind (vegetation/falling_leaves.js) */
const WorldStream = Predator.make(WorldStreamSystem); /* v181: worlds bigger than one map: terrain chunks streamed round the player (terrain/stream.js) */
const PropsMap = Predator.make(PropsMapSystem); /* v181: the props map: benches, lamps, guard rails, buildings painted on the land (props/props_map.js) */
const GroundContact = Predator.make(GroundContactSystem); /* v181: rocks, objects and road edges fade into the ground where they meet it */
const WorldRules = Predator.make(WorldRulesSystem); /* beach profile, cliff map, erosion-aware ground, climate brushes and seasons (worldgen/terrain_rules.js) */
const Holes = Predator.make(HoleSystem); /* true holes: hole mask, caves and shafts, their collision, rock clipping (terrain/holes.js) */
const Interiors = Predator.make(InteriorSystem); /* v182: rooms with doorways: portal culling inside and out, interior light (interiors/ge_interiors.js) */
const DetailMesh = Predator.make(DetailMeshSystem); /* the near-camera detail mesh: fine relief as geometry (terrain/detail_mesh.js) */
const Destruct = Predator.make(DestructSystem); /* destructible ground: craters, digging, debris; GameEngine.terrainChanged */ /* the sea stacks and the buoys */
const Nav = Predator.make(NavSystem); /* the walking map and A* paths (v180) */
const NavDyn = Predator.make(NavDynamicSystem); /* v181: moving things (rock pieces, moving objects, the car) as temporary cells on the walking map */
const StepSnd = Predator.make(StepSoundSystem); /* footsteps and impacts by material (v180) */
const SndWk = Predator.make(SoundWorkletSystem); /* sound on the audio thread: the worklet engine (v186) */
const Prints = Predator.make(FootprintSystem); /* footprints, landings and rolling balls pressed into soft ground */
const GroundState = Predator.make(GroundStateSystem); /* v181: wetness and snow remembered by the ground; the unified stamp map */
const Weather = Predator.make(WeatherSystem); /* rain, snow, hail, sand, ash: falling particles, haze and storm flashes */
const Fauna = Predator.make(FaunaSystem); /* the living ecosystem: birds or paper planes, bats, fish */
const Access = Predator.make(AccessSystem); /* accessibility: text size */
const Lens = Predator.make(CameraLens); /* the walking camera and the lens presets */
const SeaSprayFx = Predator.make(SeaSpray); /* spray, splashes, marine snow and dive bubbles */
const HeavyJobs = Predator.make(HeavyJobSystem); /* v186: nav, probes, horizon, rocks, trees, cache writes and chunk builds on the worker pool (core/pe_heavy_jobs.js) */
if (Workers.early)
  Workers.early();
const BgJobs = Predator.make(BgJobSystem); /* v187: ground layers, plants, bark, relief, detail, cliff map, rock merge, local nav, probe light, light map, packed assets and the first world on the worker pool (core/pe_bg_jobs.js) */
/* systems spread over several files: each file adds its part (Predator.part); the fields only that system writes live in it, the rest stay on the engine object */
const WaterSys = Predator.make(Predator.partClass('water', 'water')); /* lakes, rivers, falls, the under-water view, the sea probe */
const TerrainSys = Predator.make(Predator.partClass('terrain', 'terrain')); /* heights each frame, editing, relief, the baked ground */
const RoadSys = Predator.make(Predator.partClass('roads', 'roads')); /* roads: graded, meshed, drawn */
const PhysicsSys = Predator.make(Predator.partClass('physics', 'physics')); /* collision queries and moving objects */
const CameraSys = Predator.make(Predator.partClass('camera', 'camera')); /* bookmarks and named places (the rigs and fly camera are still old form) */
const PlayerSys = Predator.make(Predator.partClass('player', 'player'));
const FxSys = Predator.make(Predator.partClass('effects', 'effects'));
const GuiSys = Predator.make(Predator.partClass('gui', 'gui'));
const FrameSys = Predator.make(Predator.partClass('core.frame', 'frame')); /* the frame's setup: buffers by size, camera and sun for the frame */
const RenderSys = Predator.make(Predator.partClass('renderer', 'renderer')); /* the frame: setup, final pass, TAA, auto exposure (the pass list is the core's) */ /* the read-out and the player overlay */ /* the effect object (particles and screen-space effects to join it) */ /* the player: walk, swim, fly, shots */
Predator.autoMake(); /* v188: systems that signed themselves in from their own file (Predator.auto), made here in manifest order */
Predator.wire(GameEngine);
if (typeof GE !== 'undefined')
  GE.uniforms = () => Predator.uniformReport(); /* who gives which shared uniforms and shader flags */

/* The page round the engine: one "effect" (the Predator Engine), its settings panel, pointer, main loop and frame stepping.
   Taken from fx-lab's page (REGISTRY + STATE, UI, MAIN LOOP) without the effect list, categories, embed and credits. Loaded last: main.js has made and wired every system. */
const EFFECTS=[GameEngine];
const APP=window.PE_APP||{id:'engine',title:'Predator Engine'};
const KEY='predator.'+APP.id+'.v1';
function normDef(d){
  if(Array.isArray(d)) return {type:'range',v:d[0],min:d[1],max:d[2],step:d[3],label:d[4],title:d[5]};
  if(typeof d==='string') return {type:'color',v:d};
  if(typeof d==='boolean') return {type:'bool',v:d};
  if(typeof d.v==='boolean') return {type:'bool',...d};
  if(d.options) return {type:'select',...d};
  return {type:'range',...d};
}
function prep(schema){ const defs={},folders=[]; for(const f in schema){ const keys=[]; let note=''; for(const k in schema[f]){ if(k==='_note'){ note=schema[f][k]; continue; } defs[k]=normDef(schema[f][k]); keys.push(k);} folders.push([f,keys,note]); } return {defs,folders}; }
const POST=prep(POST_SCHEMA);
EFFECTS.forEach(fx=>Object.assign(fx,prep(fx.schema)));
const defaultsOf=defs=>Object.fromEntries(Object.entries(defs).map(([k,d])=>[k,d.v]));
const freshState=fx=>({fx:defaultsOf(fx.defs),post:{...defaultsOf(POST.defs),...(fx.postDefaults||{})}});
function merge(dst,src,defs){ if(src) for(const k in src) if(k in defs) dst[k]=src[k]; }
/* an app states its own starting values (window.PE_APP.fx / .post); a visitor's changes are kept over them */
const freshApp=fx=>{ const s=freshState(fx); merge(s.fx,APP.fx,fx.defs); merge(s.post,APP.post,POST.defs); return s; };
const state={}; EFFECTS.forEach(fx=>state[fx.id]=freshApp(fx));
try{ const saved=JSON.parse(localStorage.getItem(KEY)||'null'); if(saved) EFFECTS.forEach(fx=>{ if(saved[fx.id]){ merge(state[fx.id].fx,saved[fx.id].fx,fx.defs); merge(state[fx.id].post,saved[fx.id].post,POST.defs);} }); }catch(e){}
let saveT=0; function save(){ if(typeof EMBED!=='undefined'&&EMBED) return; clearTimeout(saveT); saveT=setTimeout(()=>{ try{ localStorage.setItem(KEY,JSON.stringify(state)); }catch(e){} },400); }

let PE_API='gl';   /* the WebGL engine; the WebGPU one stays in fx-lab */
function PE_loadGpu(){}
let cur=GameEngine;
// dev: ?set=key:value,key:value overrides the current effect's params (handy for testing)
try{ const st=new URLSearchParams(location.search).get('set'); if(st) st.split(',').forEach(kv=>{ const [k,v]=kv.split(':'); if(k in cur.defs) state[cur.id].fx[k]=isNaN(+v)?v:+v; }); }catch(e){}
const EMBED=false;
let paused=false;

const panel=$('#panel'), ctrls={};
function el(tag,cls,html){ const e=document.createElement(tag); if(cls)e.className=cls; if(html!=null)e.innerHTML=html; return e; }
function control(ns,k,def,obj){
  const row=el('div','row'), lab=el('label'); lab.textContent=def.label||k; lab.title=def.title||def.label||k; if(def.title) row.title=def.title; row.append(lab);
  const val=el('span','v'); let input;
  if(def.type==='range'){
    input=el('input'); input.type='range'; input.min=def.min; input.max=def.max; input.step=def.step;
    const dec=Math.max(0,Math.min(4,Math.ceil(-Math.log10(def.step)-1e-9)));
    const show=()=>{ val.textContent=(+obj[k]).toFixed(dec); };
    input.value=obj[k]; show();
    input.oninput=()=>{ obj[k]=+input.value; show(); changed(k,def); };
    ctrls[ns+k]=()=>{ input.value=obj[k]; show(); };
  } else if(def.type==='color'){
    input=el('input'); input.type='color'; input.value=obj[k];
    input.oninput=()=>{ obj[k]=input.value; changed(k,def); };
    ctrls[ns+k]=()=>{ input.value=obj[k]; };
  } else if(def.type==='select'){
    input=el('select'); def.options.forEach(o=>input.append(new Option(o,o))); input.value=obj[k];
    input.onchange=()=>{ obj[k]=input.value; changed(k,def); };
    ctrls[ns+k]=()=>{ input.value=obj[k]; };
  } else {
    input=el('input'); input.type='checkbox'; input.checked=!!obj[k];
    input.onchange=()=>{ obj[k]=input.checked; changed(k,def); };
    ctrls[ns+k]=()=>{ input.checked=!!obj[k]; };
  }
  row.append(input,val); return row;
}
let rebuildT=0;
function changed(k,def){
  save();
  if(def.rebuild){ clearTimeout(rebuildT); rebuildT=setTimeout(()=>{ k==='renderScale'?resizeTargets():cur.build(state[cur.id].fx); },150); }
}
function refresh(keys,ns='fx.'){ keys.forEach(k=>ctrls[ns+k]&&ctrls[ns+k]()); }
/* effect buttons may have labels computed from the current params */
function relabelFxButtons(){ panel.querySelectorAll('.fxbtns .btn').forEach(b=>{ if(typeof b._lab==='function') b.textContent=b._lab(); }); }
function buildPanel(){
  const fx=cur,S=state[fx.id]; panel.innerHTML=''; for(const k in ctrls) delete ctrls[k];
  panel.append(el('div','tag',fx.tag), el('h2',null,fx.name), el('p','blurb',fx.blurb));
  const pr=el('select'); pr.append(new Option('Presets…',''));
  Object.keys(fx.presets).forEach(n=>pr.append(new Option(n,n)));
  pr.onchange=()=>{ if(pr.value){ applyPreset(fx.presets[pr.value]); } };
  panel.append(pr);
  if(fx.buttons&&fx.buttons.length){ const fb=el('div','btns fxbtns'); fx.buttons.forEach(([t,f,c])=>{ const b=el('button','btn'+(c?' '+c:''),typeof t==='function'?t():t); b._lab=t; b.onclick=f; fb.append(b); }); panel.append(fb); }
  const btns=el('div','btns util');
  const mk=(t,f)=>{ const b=el('button','btn',t); b.onclick=f; btns.append(b); return b; };
  mk('Reset',()=>applyPreset({}));
  mk('Randomize',randomize);
  mk('Preset JSON',openModal);
  const pb=mk(paused?'Play':'Pause',()=>{ paused=!paused; pb.textContent=paused?'Play':'Pause'; pb.classList.toggle('on',paused); });
  mk('Restart',()=>cur.build(state[cur.id].fx));
  panel.append(btns);
  fx.folders.forEach(([f,keys,note],i)=>{ const d=el('details'); d.open=i<2; d.append(el('summary',null,f)); keys.forEach(k=>d.append(control('fx.',k,fx.defs[k],S.fx))); if(note) d.append(el('p','note',note)); panel.append(d); });
  POST.folders.forEach(([f,keys])=>{ const d=el('details'); d.append(el('summary',null,f)); keys.forEach(k=>d.append(control('post.',k,POST.defs[k],S.post))); panel.append(d); });
  panel.append(el('div','foot','Predator Engine '+(APP.engine||'')+', from fx-lab. Settings are kept in this browser.'));
}
function applyPreset(pr){
  const {post,...fxv}=pr, S=state[cur.id], s=freshApp(cur);
  for(const k in cur.defs) if(cur.defs[k].keep&&!(k in fxv)) s.fx[k]=S.fx[k];   /* sticky params (e.g. a model choice) survive presets and Reset */
  merge(s.fx,fxv,cur.defs); merge(s.post,post,POST.defs); s.post.renderScale=S.post.renderScale;
  state[cur.id]=s; cur.build(s.fx); buildPanel(); save();
}
function randomize(){
  const S=state[cur.id];
  for(const k in cur.defs){ const d=cur.defs[k]; if(d.type!=='range'||d.rebuild||d.norand) continue;
    if(/^(cam|orbit|light|emit)/.test(k)) continue;
    const span=d.max-d.min, v=clamp(d.v+(Math.random()*2-1)*span*.3,d.min,d.max);
    S.fx[k]=Math.round(v/d.step)*d.step; }
  refresh(Object.keys(cur.defs)); save();
}
/* JSON modal */
const modal=$('#modal'), ta=$('#json'), msg=$('#mMsg');
function openModal(){ const S=state[cur.id]; ta.value=JSON.stringify({effect:cur.id,source:cur.tag,fx:S.fx,post:S.post},null,2); msg.textContent=''; modal.hidden=false; }
$('#mClose').onclick=()=>modal.hidden=true;
modal.onclick=e=>{ if(e.target===modal) modal.hidden=true; };
$('#mCopy').onclick=async()=>{ try{ await navigator.clipboard.writeText(ta.value); msg.textContent='Copied.'; }catch(e){ ta.select(); msg.textContent='Select-all is on — copy with your keyboard or long-press.'; } };
$('#mApply').onclick=()=>{
  try{ const j=JSON.parse(ta.value);     const S=state[cur.id]; merge(S.fx,j.fx,cur.defs); merge(S.post,j.post,POST.defs);
    cur.build(S.fx); buildPanel(); save(); modal.hidden=true;
  }catch(e){ msg.textContent='Invalid JSON: '+e.message; }
};

/* panel toggle */
const tog=$('#toggle');
function setPanel(open){ panel.classList.toggle('closed',!open); document.body.classList.toggle('open',open); tog.textContent=open?'Hide':'Tweak'; if(scene) resizeTargets(); }
tog.onclick=()=>setPanel(panel.classList.contains('closed'));
setPanel(!!APP.panelOpen);

/* pointer */
let ptr=null;
const uvOf=e=>{ const r=canvas.getBoundingClientRect(); return {x:(e.clientX-r.left)/r.width,y:1-(e.clientY-r.top)/r.height}; };
/* zoom: mouse wheel or two-finger pinch. Uses an effect's zoom(f,P) hook if it has one, otherwise scales its
   camDist / zoom / dist slider within the slider's range. f>1 = farther out. */
function zoomBy(f){ const P=state[cur.id].fx; let keys=null;
  if(typeof cur.zoom==='function') keys=cur.zoom(f,P);
  else { const k=['camDist','zoom','dist'].find(k=>cur.defs[k]&&cur.defs[k].type==='range'); if(k){ const d=cur.defs[k]; P[k]=Math.min(d.max,Math.max(d.min,P[k]*f)); keys=[k]; } }
  if(keys){ refresh(keys); save(); } }
canvas.addEventListener('wheel',e=>{ e.preventDefault(); zoomBy(Math.exp(Math.max(-200,Math.min(200,e.deltaY))*.0015)); },{passive:false});
const touches=new Map(); let pinchD=0;
const pinchDist=()=>{ const [a,b]=[...touches.values()]; return Math.hypot(a.x-b.x,a.y-b.y); };
canvas.addEventListener('pointerdown',e=>{
  canvas.setPointerCapture(e.pointerId); touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(touches.size===2){ pinchD=pinchDist(); ptr=null; return; } if(touches.size>2) return;
  ptr=uvOf(e);
  const keys=cur.pointer&&cur.pointer({...ptr,dx:0,dy:0,first:true},state[cur.id].fx); if(keys){ refresh(keys); save(); }
});
canvas.addEventListener('pointermove',e=>{
  if(touches.has(e.pointerId)) touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(touches.size===2&&pinchD>0){ const d=pinchDist(); if(d>0){ zoomBy(pinchD/d); pinchD=d; } return; }
  if(!ptr) return; const n=uvOf(e), ev={...n,dx:n.x-ptr.x,dy:n.y-ptr.y}; ptr=n;
  const keys=cur.pointer&&cur.pointer(ev,state[cur.id].fx); if(keys){ refresh(keys); save(); }
});
['pointerup','pointercancel'].forEach(t=>canvas.addEventListener(t,e=>{ const was=touches.size; touches.delete(e.pointerId); if(touches.size<2) pinchD=0;
  if(ptr&&was===1&&t==='pointerup'&&cur.pointerUp) cur.pointerUp({...ptr},state[cur.id].fx); ptr=null; }));
let rsT=0; window.addEventListener('resize',()=>{ clearTimeout(rsT); rsT=setTimeout(resizeTargets,120); });

/* =====================================================================
   MAIN LOOP
   ===================================================================== */
try{ initPost(); }catch(e){ showErr(e.message); throw e; }
cur.init(); cur._ready=true; resizeTargets(); buildPanel();
if(APP.ready) APP.ready();
let last=performance.now(), simT=0, fAcc=0, fN=0, hold=false;
let warm=+(new URLSearchParams(location.search).get('warm')||0); // dev: pre-simulate N steps (headless testing)
const hud=$('#hud');
{ const cb=$('#dbg'); if(cb){ cb.checked=typeof PE_DEBUG!=='undefined'&&PE_DEBUG; cb.onchange=()=>{ if(typeof GameEngine!=='undefined'&&GameEngine.setDebug) GameEngine.setDebug(cb.checked); else window.PE_DEBUG=cb.checked; }; } }   /* the debug switch, top left */
/* one frame: step the effect by dt (when asked), draw it, run the post chain */
function drawFrame(dt,step){
  const S=state[cur.id];
  if(step){ simT+=dt; cur.update&&cur.update(dt,simT,S.fx); }
  const q=S.fx.quality;
  if(q&&q<1){ const w=Math.max(8,Math.round(rw*q)),h=Math.max(8,Math.round(rh*q));
    if(!lowF||lowF.w!==w||lowF.h!==h){ lowF&&lowF.dispose(); lowF=fbo(w,h); }
    cur.render(lowF,S.fx,simT); pass(PP.blit,{uSrc:lowF},scene);
  } else cur.render(scene,S.fx,simT);
  if(cur.ownPost) cur.ownPost(scene,S.post,simT,cur.light&&cur.light(S.fx));   /* an effect with its own post chain (the game engine) finishes its own frame */
  else runPost(S.post,simT,cur.light&&cur.light(S.fx));
}
function frame(now){
  const dt=Math.max(0,Math.min(.05,(now-last)/1000)); last=now; // a rAF stamp can precede the setup clock: never step backwards
  if(hold){ requestAnimationFrame(frame); return; }   /* frames are being stepped by hand (FXHost.step): the loop only keeps its clock */
  fAcc+=dt; fN++; if(fAcc>.5){ hud.textContent=`${Math.round(fN/fAcc)} fps · ${rw}×${rh}`+(cur.hud&&(typeof PE_DEBUG==='undefined'||PE_DEBUG)?'\n'+cur.hud():'');   /* the effect's read-out only with Debug on */ fAcc=0; fN=0; }
  try{
    for(;warm>0;warm--){ simT+=1/60; cur.update&&cur.update(1/60,simT,state[cur.id].fx); }
    drawFrame(dt,!paused);
  }catch(e){ showErr(e.message,e); return; }
  requestAnimationFrame(frame);
}
/* Stepping frames by hand, for repeatable pictures (the engine's bookmarks and render farm use it): hold(true) stops the loop drawing, step(dt) draws one frame
   with exactly that time step, clock(t) reads or sets the effect clock, grab() returns the finished frame's pixels (call it straight after step, in the same task). */
const FXHost={ hold(on){ hold=!!on; last=performance.now(); return hold; }, held(){ return hold; }, step(dt){ drawFrame(dt,true); }, clock(t){ if(t!=null) simT=+t; return simT; }, size(){ return [rw,rh]; },
  grab(){ const px=new Uint8Array(rw*rh*4); gl.bindFramebuffer(gl.FRAMEBUFFER,null); gl.readPixels(0,0,rw,rh,gl.RGBA,gl.UNSIGNED_BYTE,px); return px; } };
window.FXHost=FXHost;
requestAnimationFrame(frame);