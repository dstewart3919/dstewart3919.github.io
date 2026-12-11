/* =====================================================================
   three-nebula — the last sandbox experiments with something to show
   (MIT © 2018 a-jie & rohan-deshpande): gpu-renderer-multiple-textures, gpu-renderer-depth-sorting,
   determinism (seeded systems, System.setSeed) and webgpu-gpurenderer-spike (batched instanced quads).
   The four 512² textures embedded in multiple-textures' JSON are Kenney sprites (light_01, dirt_01,
   magic_04, circle_01 — pixel-matched), so they resolve to the shared library instead of being re-embedded.
   ===================================================================== */
const NebMultiTex=nebulaFX({ id:'neb_multitex', name:'Multiple Textures', tag:'experiments/gpu-renderer-multiple-textures · 5 textures, one batch',
  blurb:'The GPU renderer\'s multi-texture test: the five-emitter preset, but every emitter carries its own sprite (soft glow, light burst, dirt chunks, magic star, ring) and all five are drawn through one batched renderer. Change any emitter\'s sprite below.',
  field:{ t0:{v:'glow',options:SPRITES.list(),label:'Centre sprite',rebuild:1}, t1:{v:'k:light_01',options:SPRITES.list(),label:'Right sprite',rebuild:1}, t2:{v:'k:dirt_01',options:SPRITES.list(),label:'Left sprite',rebuild:1},
    t3:{v:'k:magic_04',options:SPRITES.list(),label:'Top sprite',rebuild:1}, t4:{v:'k:circle_01',options:SPRITES.list(),label:'Bottom sprite',rebuild:1} },
  build:P=>{ const s=NEB.fromJSON(NEB_JSON_GPU,nebTex); s.emitters.forEach((e,i)=>{ e.body={sprite:P['t'+i]}; }); return s; },
  size:1, camDist:2, camHeight:.2, orbit:0, autoOrbit:.04, target:[0,0,0], groundY:-30, bgTop:'#000000', bgBottom:'#04040c', post:{bloom:.9,bloomThresh:.55} });
NebMultiTex.schema.Effect.size[0]=1.2; NebMultiTex.schema.Effect.bright[0]=.7;

const NebDepthSort=nebulaFX({ id:'neb_depthsort', name:'Depth Sorting', tag:'experiments/gpu-renderer-depth-sorting · sorted sprites around a mesh',
  blurb:'The depth-sorting test: five braided plumes stream around a solid red cube. Particles are depth-tested against the cube (and fade softly into it), and with Normal blending they are sorted back-to-front each frame — switch Sorting off to see the out-of-order overlaps the experiment was written to catch.',
  blendMode:'Normal', field:{ sorting:{v:'Back-to-front',options:['Back-to-front','Off'],label:'Sorting (normal blend)'} },
  build:()=>{ const s=NEB.fromJSON(NEB_JSON_GPU,nebTex); s.emitters.forEach(e=>{ e.body={sprite:'k:smoke_04'}; }); return s; },
  objects:()=>[{c:[0,0,0],s:[.05,.05,.05],col:'#d01818'}],
  camDist:2, camHeight:.3, orbit:.6, autoOrbit:.05, target:[0,0,0], groundY:-30, bgTop:'#1a1e28', bgBottom:'#3a4050', post:{bloom:.3,bloomThresh:1} });
NebDepthSort.schema.Effect.size[0]=2; NebDepthSort.schema.Effect.bright[0]=1.2;

/* determinism: two independent systems, same seed, stepped in lockstep → identical; desync seeds the right one +1 */
const nebDigest=sys=>{ let h=2166136261>>>0; const mix=n=>{ const s=Math.round(n*1000)/1000+','; for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619); } };
  for(const e of sys.emitters) for(const p of e.parts){ mix(p.pos[0]-e.pos[0]); mix(p.pos[1]); mix(p.pos[2]); mix(p.vel[0]); mix(p.vel[1]); mix(p.vel[2]); mix(p.age); } return (h>>>0).toString(16).padStart(8,'0'); };
const NebDeterminism=nebulaFX({ id:'neb_determinism', name:'Determinism (Seeded)', tag:'experiments/determinism · System.setSeed',
  blurb:'Two independent particle systems built with the same seed and stepped with the same fixed time step: every random draw comes from the seed, so the two sprays mirror each other exactly and their state digests (an FNV-1a hash of every particle) match frame after frame. Tick "Desync right" to seed the right system with seed + 1 and they diverge immediately — the basis for replays, lockstep netcode and repeatable VFX.',
  field:{ seed:{v:1,min:0,max:999,step:1,label:'Seed (replays)',rebuild:1}, desync:{v:'Off',options:['Off','On'],label:'Desync right',rebuild:1} },
  build:(P,self)=>{ const mk=(seed,x)=>{ const sys=new NEB.System().setSeed(seed); NEB.withRng(sys.rng,()=>{ sys.add(nE([[2,4],[.05,.1]],[NI.Position(NZ.Point(0,0,0)),NI.Mass(1),NI.Radius(6,10),NI.Life(2,3),NI.Velocity(60,[0,1,0],60)],[NB.Alpha(1,0),NB.Scale(1,.4),NB.Color('#03e5e6','#0029ff')],{pos:[x,0,0],body:nbody('dot')}).emit()); }); return sys; };
    const L=mk(P.seed,-28), Rt=mk(P.desync==='On'?P.seed+1:P.seed,28); self.L=L; self.Rt=Rt; self.steps=0; self.acc=0;
    return {emitters:[...L.emitters,...Rt.emitters], update(dt){ self.acc+=dt; while(self.acc>=1/60){ self.acc-=1/60; L.update(1/60); Rt.update(1/60); self.steps++; } }}; },
  camDist:2, camHeight:.05, orbit:0, autoOrbit:0, target:[0,.12,0], groundY:-30, bgTop:'#000000', bgBottom:'#000000', post:{bloom:.7,bloomThresh:.6} });
NebDeterminism.hud=function(){ if(!this.L) return ''; const a=nebDigest(this.L), b=nebDigest(this.Rt); return `step ${this.steps} · left ${a} · right ${b} · ${a===b?'MATCH — identical':'DIVERGED'}`; };

/* webgpu-gpurenderer-spike: N camera-facing textured quads, per-instance colour, additive, one draw */
const NebStress=nebulaFX({ id:'neb_stress', name:'Batched Quads (Stress)', tag:'experiments/webgpu-gpurenderer-spike · instanced quad batch',
  blurb:'The batched-renderer spike: N camera-facing textured quads with per-instance colour and size, additive, all in a single instanced draw — here with a gentle drift so the CPU side is exercised too. Raise the count to find where your device tops out (the HUD shows fps and particle count).',
  field:{ count:{v:'600',options:['600','5k','20k','50k','100k'],label:'Quads',rebuild:1}, drift:[.4,0,2,.01,'Drift'] },
  build:P=>{ const N={'600':600,'5k':5e3,'20k':2e4,'50k':5e4,'100k':1e5}[P.count], e=new NEB.Emitter({body:nbody('dot')}), hsl=(h,s,l)=>{ const a=s*Math.min(l,1-l), f=n=>{ const k=(n+h*12)%12; return l-a*Math.max(-1,Math.min(k-3,9-k,1)); }; return {r:f(0),g:f(8),b:f(4)}; };
    for(let i=0;i<N;i++){ const p={life:Infinity,age:0,mass:1,radius:(2+Math.random()*5)*1.2,scale:1,alpha:.6,useColor:true,useAlpha:true,pos:[(Math.random()-.5)*210,(Math.random()-.5)*135,(Math.random()-.5)*75],vel:[0,0,0],acc:[0,0,0],rot:[0,0,0],color:hsl(Math.random(),.9,.6),tr:{ph:Math.random()*6.283}}; p.pos0=p.pos.slice(); e.parts.push(p); }
    e.damping=0; let t=0; e.behs=[{init(){},mut(p,dt){ if(!P.drift) return; p.pos[1]=p.pos0[1]+Math.sin(t*1.3+p.tr.ph)*P.drift*6; p.pos[0]=p.pos0[0]+Math.cos(t*.9+p.tr.ph)*P.drift*4.5; }}];
    e.ebehs=[(em,dt)=>{ t+=dt; }]; return new NEB.System().add(e); },
  size:1, camDist:2, camHeight:0, orbit:0, autoOrbit:0, target:[0,0,0], groundY:-30, bgTop:'#000000', bgBottom:'#000000', post:{bloom:.4,bloomThresh:.7} });
NebStress.schema.Effect.bright[0]=.6;
NebStress.hud=function(){ return this.neb&&this.neb.emitters?(this.neb.emitters[0].parts.length.toLocaleString()+' quads · 1 instanced draw'):''; };
