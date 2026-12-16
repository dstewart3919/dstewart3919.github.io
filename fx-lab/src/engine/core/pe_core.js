/* =====================================================================
   Predator Engine · core: systems, the step list, the job list and the pass list.
   The engine is a small core plus systems. A system does one job. It signs in here with its name, the settings groups it owns and the tier settings it reads,
   and hands the core the update steps it runs each frame, the background jobs it has and the render passes it draws. The core runs them:
     update   every step, in order (input, simulation, world upkeep, effects, player, GUI, events), then at most one background job
     render   every pass, in order, sharing one frame context X (camera, sun, matrices, culling results, the uniform block)
   Nothing else calls a step or a pass, so the order of a frame is written in one place and a system can be read, timed, switched or moved on its own.
     Predator.system('water',{label,groups,tier,file})   sign a system in (or get it back, adding to what it declared)
     Predator.step('water','simulate',fn,40)             an update step fn(dt,t,P), run with `this` = the engine; the number is its place in the frame
     Predator.job('materials','ground textures',fn,10)   a background job fn(P): the first one that returns true is the frame's one job
     Predator.pass({fn,sys,label,reads,makes,at})        a render pass: the engine method fn(X), what it reads from X and what it puts there
     Predator.busyIf('water',fn)                         fn(P) names what the system is still building (or returns nothing): Predator.busy() is the whole list
     Predator.freshIf('lighting',fn)                     fn() forgets the system's frame-to-frame memory (history buffers, cached bands), for a repeatable shot
     Predator.keep('core',['time','frameN'])             engine fields saved before a repeatable shot and put back after it
     Predator.expose(engine,system,{old:'new'},{...})    old engine names kept working for a system that has moved its state into its own class
     Predator.report(P)                                  every system with its steps, jobs, passes, and (debug on) the time its steps and jobs took last frame
   State: systems written since v90 keep their own (PESystem subclasses). The older ones still keep theirs on the one engine object; engine/SYSTEMS.md
   (tools/ge_owners.cjs) lists what each owns and who else reaches into it, and each release moves one system's state behind its own class.
   ===================================================================== */
const PE_VERSION='100';   /* stamped by tools/release.py */
class PESystem {
  constructor(name,def={}){ this.name=name; this.label=name; this.groups=[]; this.tier=[]; this.file=''; this.steps=[]; this.jobs=[]; this.passes=[]; this.ms=0; this.msPass=0; this.declare(def); }
  declare(def){ if(def.label) this.label=def.label; if(def.file) this.file=def.file; if(def.groups) this.groups=[...new Set([...this.groups,...def.groups])]; if(def.tier) this.tier=[...new Set([...this.tier,...def.tier])]; if(def.isOn) this.isOn=def.isOn; return this; }
  isOn(P){ return true; }   /* whether the system has anything switched on (for the report; a system's passes still decide for themselves what to draw) */
}
class PECore {
  constructor(){ this.systems=new Map(); this.steps=[]; this.jobs=[]; this.passes=[]; this.busyFns=[]; this.freshFns=[]; this.kept=[]; this.lastJob=null; this.jobMs=0; }
  system(name,def){ let s=this.systems.get(name); if(!s){ s=def instanceof PESystem?def:new PESystem(name,def||{}); this.systems.set(name,s); } else if(def&&!(def instanceof PESystem)) s.declare(def); return s; }
  _add(list,e){ list.push(e); list.sort((a,b)=>a.at-b.at); return e; }
  step(sys,name,fn,at){ const s=this.system(sys); s.steps.push(name); return this._add(this.steps,{sys:s,name,fn,at:at??(this.steps.length+1)*10}); }
  job(sys,name,fn,at){ const s=this.system(sys); s.jobs.push(name); return this._add(this.jobs,{sys:s,name,fn,at:at??(this.jobs.length+1)*10}); }
  pass(def){ const s=this.system(def.sys); s.passes.push(def.label||def.fn); return this._add(this.passes,{...def,sys:s,at:def.at??(this.passes.length+1)*10}); }
  /* one update: every step in order. Timed per system only while the debug switch is on. */
  update(host,dt,t,P){ if(typeof PE_DEBUG!=='undefined'&&PE_DEBUG){ for(const s of this.systems.values()) s.ms=0; for(const e of this.steps){ this.jobMs=0; const t0=performance.now(); e.fn.call(host,dt,t,P); e.sys.ms+=performance.now()-t0-this.jobMs; } }
    else for(const e of this.steps) e.fn.call(host,dt,t,P); }
  /* at most one background job a frame: the first whose fn does some work. Its time goes to its own system, not to the core. */
  runJob(host,P){ const dbg=typeof PE_DEBUG!=='undefined'&&PE_DEBUG; for(const j of this.jobs){ const t0=dbg?performance.now():0, did=j.fn.call(host,P); if(dbg){ const d=performance.now()-t0; j.sys.ms+=d; this.jobMs+=d; } if(did) return this.lastJob=j; } return this.lastJob=null; }
  busyIf(sys,fn){ this.busyFns.push({sys:this.system(sys),fn}); } freshIf(sys,fn){ this.freshFns.push({sys:this.system(sys),fn}); } keep(sys,names){ this.system(sys); this.kept.push(...names); }
  busy(host,P){ const why=[]; for(const b of this.busyFns){ const w=b.fn.call(host,P); if(w) why.push(w); } return why; }
  fresh(host){ for(const f of this.freshFns) f.fn.call(host); }
  /* The standard form (engine/README.md): engine/main.js makes every system in one list with make(), then wire() hands each one R (every system by its key, the
     scheduler, the old engine object, gl) in init(R). A system reaches the others only through R, so what it depends on is written in one place. */
  make(Cls){ const s=new Cls(), old=this.systems.get(s.name);
    if(old&&old!==s){ /* steps or passes were signed in under this name before the system itself was made: they are its own */ s.steps.push(...old.steps); s.jobs.push(...old.jobs); s.passes.push(...old.passes); s.groups=[...new Set([...s.groups,...old.groups])];
      for(const L of [this.steps,this.jobs,this.passes,this.busyFns,this.freshFns]) for(const e of L) if(e.sys===old) e.sys=s; }
    this.systems.set(s.name,s); (this.made||(this.made=[])).push(s); return s; }
  wire(engine){ const R=this.R={core:this,engine,gl:typeof gl!=='undefined'?gl:null}; for(const s of this.made||[]) R[s.constructor.key||s.name]=s;
    for(const s of this.made||[]){ for(const n of s.constructor.needs||[]) if(!R[n]) throw new Error('system '+s.name+' needs '+n+', which engine/main.js has not made'); if(s.init) s.init(R); } return R; }
  /* a system that keeps its own state: the engine's old names for its fields and methods go on working, read and written through to the system */
  expose(host,sys,fields={},methods={}){ for(const [old,now] of Object.entries(fields)) Object.defineProperty(host,old,{get(){ return sys[now]; },set(v){ sys[now]=v; },configurable:true,enumerable:true});
    for(const [old,now] of Object.entries(methods)) host[old]=(...a)=>sys[now](...a); }
  /* glCheck > 0 (the report asked): that many frames, note for each pass its draw calls, triangles and any GL error straight after it */
  render(host,X){ this.lastX=X; if(this.glCheck>0){ this.glCheck--; const log=[]; while(gl.getError()); for(const p of this.passes){ const K=gl.__ge, c0=K?K.c:0, t0=K?K.t:0; host[p.fn](X); const K2=gl.__ge, e=gl.getError(); log.push({name:p.label||p.fn,calls:Math.max(0,(K2?K2.c:0)-c0),tris:Math.max(0,(K2?K2.t:0)-t0),err:e,px:this.probe?this.probe(host,X,p):null}); } this.passLog=log; return; }
    for(const p of this.passes) host[p.fn](X); }
  report(P){ const out=[]; for(const s of this.systems.values()) out.push({system:s.name,label:s.label,file:s.file,on:!!s.isOn(P),ownState:s.constructor!==PESystem,settings:s.groups,tierSettings:s.tier,steps:s.steps,jobs:s.jobs,passes:s.passes,stepMs:+s.ms.toFixed(2)});
    return {systems:out,order:{update:this.steps.map(e=>e.sys.name+': '+e.name),jobs:this.jobs.map(e=>e.sys.name+': '+e.name),render:this.passes.map(p=>p.sys.name+': '+(p.label||p.fn))},lastJob:this.lastJob?this.lastJob.sys.name+': '+this.lastJob.name:null}; }
}
const Predator=new PECore();
/* the systems that exist today, in the order of the design's system map; each file adds its steps, jobs and passes below its own code */
Predator.system('core',{label:'Core: frame scheduler, clock, seeds',file:'pe_core.js, ge_clock.js, ge_core.js',groups:['Performance']});
Predator.system('events',{label:'Event system',file:'ge_events.js'});
Predator.system('input',{label:'Input and controls',file:'new_effects67.js'});
Predator.system('player',{label:'Player and character controller',file:'new_effects67.js',groups:['Player & physics'],isOn:P=>GE_CAM.indexOf(P.camMode)===1||GE_CAM.indexOf(P.camMode)===2});
Predator.system('camera',{label:'Camera',file:'ge_bookmarks.js, new_effects67.js',groups:['Camera']});
Predator.system('renderer',{label:'Renderer',file:'ge_render.js, ge_taa.js, ge_exposure.js',groups:['Lens (engine)']});
Predator.system('materials',{label:'Materials and textures',file:'ge_render.js, ge_texcomp.js',groups:['Baked ground']});
Predator.system('lighting',{label:'Lighting and shadows',file:'ge_lights.js',groups:['Shadows','Light shafts and spot lights']});
Predator.system('effects',{label:'Effects and particles',file:'ge_orbfx.js',groups:['Effect object'],isOn:P=>typeof GE_ORBFX_OFF==='undefined'||P.orbFx!==GE_ORBFX_OFF});
Predator.system('terrain',{label:'Terrain',file:'ge_world.js',groups:['Tool','World','Erosion & relief','Mapping rules','Climate']});
Predator.system('water',{label:'Terrain: water, ice and lava',file:'ge_water.js, sea_state.js, sea_fft.js, ge_under.js',groups:['Water']});
Predator.system('planet',{label:'Planet and space',file:'ge_planet.js',groups:['Planet'],isOn:P=>P.planet!==false});
Predator.system('vegetation',{label:'Vegetation',file:'ge_plants.js',groups:['Plants','Plants on the ground'],isOn:P=>P.plants!==false});
Predator.system('props',{label:'Rocks and props',file:'ge_props.js',isOn:P=>P.props!==false});
Predator.system('decals',{label:'Decals and footprints',file:'ge_prints.js',isOn:P=>P.prints!==false});
Predator.system('sky',{label:'Sky, atmosphere and clouds',file:'ge_render.js, ge_lights.js',groups:['Sky & light']});
Predator.system('weather',{label:'Weather',file:'ge_weather.js',groups:['Weather'],isOn:P=>typeof GE_WX!=='undefined'&&!!GE_WX[P.weather]});
Predator.system('physics',{label:'Collision and physics',file:'new_effects66.js, new_effects67.js',groups:['Player & physics']});
Predator.system('entities',{label:'Entities and scenes',file:'new_effects67.js'});
Predator.system('gui',{label:'GUI',file:'new_effects67.js'});
/* the engine's update is the core's step list; the frame's one background job runs between world upkeep and plant placing, where it always has */
GameEngine.update=function(dt,t,P){ Predator.update(this,dt,t,P); };
Predator.step('core','one background job',function(dt,t,P){ Predator.runJob(this,P); },70);
