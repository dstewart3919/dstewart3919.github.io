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
const WaterSys = Predator.make(Predator.partClass('water', 'water', ['terrain', 'vegetation', 'ocean', 'lighting', 'player', 'effects', 'emissive', 'weather', 'sea', 'frame', 'camera', 'waterNear', 'waterState', 'planet', 'mirrorNeed', 'shore'])); /* lakes, rivers, falls, the under-water view, the sea probe */
const TerrainSys = Predator.make(Predator.partClass('terrain', 'terrain', ['frontFirst', 'hidden', 'input', 'water', 'texcomp', 'player', 'vegetation', 'frame', 'roads', 'worldRules', 'entities', 'props', 'rocks', 'leaves', 'lighting', 'planet', 'spatial', 'tiers'])); /* heights each frame, editing, relief, the baked ground */
const RoadSys = Predator.make(Predator.partClass('roads', 'roads', ['frontFirst', 'terrain', 'water', 'texcomp', 'groundContact', 'meshlets', 'planet'])); /* roads: graded, meshed, drawn */
const PhysicsSys = Predator.make(Predator.partClass('physics', 'physics', ['entities', 'player', 'holes', 'terrain', 'water', 'spatial', 'interiors', 'events', 'vegetation', 'waterState'])); /* collision queries and moving objects */
const CameraSys = Predator.make(Predator.partClass('camera', 'camera', ['gui', 'player', 'tiers', 'terrain', 'water', 'entities', 'frame', 'holes', 'spatial', 'vehicles', 'events', 'renderer', 'vegetation', 'volcano'])); /* bookmarks and named places (the rigs and fly camera are still old form) */
const PlayerSys = Predator.make(Predator.partClass('player', 'player', ['terrain', 'water', 'vegetation', 'frame', 'camera', 'gui', 'physics', 'planet', 'entities']));
const FxSys = Predator.make(Predator.partClass('effects', 'effects', ['entities']));
const GuiSys = Predator.make(Predator.partClass('gui', 'gui', ['lighting', 'vegetation', 'water', 'weather', 'tiers', 'renderer', 'player', 'camera']));
const FrameSys = Predator.make(Predator.partClass('core.frame', 'frame', ['deferred', 'water', 'lighting', 'vegetation', 'terrain', 'camera', 'tiers', 'lens', 'planet', 'player', 'renderer'])); /* the frame's setup: buffers by size, camera and sun for the frame */
const RenderSys = Predator.make(Predator.partClass('renderer', 'renderer', ['input', 'player', 'terrain', 'tiers', 'water', 'vegetation', 'texcomp', 'weather', 'lighting', 'ocean', 'sky', 'frame', 'sea', 'lens', 'wake', 'taaSharp', 'groundCache', 'waterNear'])); /* the frame: setup, final pass, TAA, auto exposure (the pass list is the core's) */ /* the read-out and the player overlay */ /* the effect object (particles and screen-space effects to join it) */ /* the player: walk, swim, fly, shots */
Predator.autoMake(); /* v188: systems that signed themselves in from their own file (Predator.auto), made here in manifest order */
Predator.wire(GameEngine);
if (typeof GE !== 'undefined')
  GE.uniforms = () => Predator.uniformReport(); /* who gives which shared uniforms and shader flags */
