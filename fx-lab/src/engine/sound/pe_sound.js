/* =====================================================================
   Predator Engine · sound system (sound/pe_sound.js): class SoundSystem (Sound). A PLACEHOLDER: the interface the rest of the engine will call, with no audio behind it yet.
   Every call is counted and remembered, so a system can be written against it today and heard when the mixer is built.
     Sound.bank(name,src)                 declare a sound and where its file is
     Sound.play(name,{at,gain,loop,bus})  start a sound, optionally at a place in the world -> an id
     Sound.stop(id)                       stop one
     Sound.listener(pos,forward,up)       where the ears are (the camera calls this each frame once sound exists)
     Sound.bus(name,gain)                 a mix bus level (master, effects, ambience, music, voice)
     Sound.report()                       what has been asked for
   Needs: events (to follow vehicle.jump, vehicle.land, boat.hit and the like once sounds are assigned to them). Draws nothing, costs nothing.
   To build (master checklist, Sound): the Web Audio graph, buses and snapshots, 3D panning and distance, material-driven footsteps and impacts, occlusion, streaming music.
   ===================================================================== */
class SoundSystem extends PESystem { static key='sound'; static needs=[];
  constructor(){ super('sound',{label:'Sound (placeholder: interface only)',file:'sound/pe_sound.js',isOn:()=>false}); this.banks=new Map(); this.live=new Map(); this.buses={master:1,effects:1,ambience:1,music:1,voice:1}; this.ears={pos:[0,0,0],forward:[0,0,1],up:[0,1,0]}; this.nextId=1; this.asked=0; this.muted=true; }
  init(R){ this.R=R; Object.assign(GE,{ /* GE.sound(): what the placeholder sound system has been asked to play */ sound:()=>this.report() }); }
  bank(name,src){ this.banks.set(name,{src,plays:0}); return name; }
  play(name,o={}){ this.asked++; const b=this.banks.get(name); if(b) b.plays++; const id=this.nextId++; if(o.loop) this.live.set(id,{name,at:o.at||null,gain:o.gain??1,bus:o.bus||'effects'}); return id; }
  stop(id){ return this.live.delete(id); }
  listener(pos,forward,up){ if(pos) this.ears.pos=pos; if(forward) this.ears.forward=forward; if(up) this.ears.up=up; }
  bus(name,gain){ if(gain!=null) this.buses[name]=gain; return this.buses[name]; }
  report(){ return {placeholder:true,asked:this.asked,looping:this.live.size,banks:[...this.banks].map(([n,b])=>({name:n,src:b.src,plays:b.plays})),buses:{...this.buses}}; }
}
