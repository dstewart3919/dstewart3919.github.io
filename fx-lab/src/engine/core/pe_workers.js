/* =====================================================================
   Predator Engine · core · worker threads and the job system (core/pe_workers.js): class WorkerPool (Workers). v158.
   - Threads set by the tier: Extra Low 1, Low 2, Medium 2, High 3, Extra High 4, Super 4, never more than the device's cores less one (the main thread keeps
     one). Made on the first job and kept alive for the whole session, so no job pays for starting a thread.
   - A job system on them: a system defines a job kind once (Workers.define(kind, source), the source of a function data => result, with any helpers it needs
     inside it, as the workers share no code with the page), then posts jobs (Workers.run(kind, data) → a promise of the result). Jobs wait in one queue and an
     idle worker pulls the next, so the threads stay evenly busy. Typed arrays in a result come back without a copy (transferred).
   - Double-buffered snapshots (PESnapshot): a simulation writes the next state into one buffer while the renderer reads the last from the other; swap() when
     a tick lands. Nobody waits on anybody.
   - Fixed ticks (Workers.tick): a worker system runs at its own rate, one tick ahead of the frame: the tick's input is posted, the frame carries on, and the
     result is applied when it lands. A tick that comes due while the last is still running is dropped (counted), never queued, so one slow system cannot drag
     the others down or build a backlog.
   - Heat: when frames run long for several seconds (a phone warming up), every tick runs at half rate until the frames recover. Resolution is never touched.
   First users: texture compression (materials/ge_texcomp.js) splits its layers across the pool. Report line: "workers".
   ===================================================================== */
const PE_WORKER_BOOT=`const K={};
const walk=(x,t)=>{ if(!x) return; if(ArrayBuffer.isView(x)) t.push(x.buffer); else if(Array.isArray(x)) x.forEach(v=>walk(v,t)); else if(typeof x==='object') for(const k in x) walk(x[k],t); };
onmessage=e=>{ const m=e.data; if(m.def){ try{ K[m.def]=(new Function('return ('+m.src+')'))(); }catch(err){ K[m.def]=()=>{ throw new Error('job '+m.def+' did not compile: '+err.message); }; } return; }
  const f=K[m.kind]; if(!f){ postMessage({id:m.id,err:'no job kind '+m.kind}); return; }
  try{ const t0=performance.now(), res=f(m.data), tr=[]; walk(res,tr); postMessage({id:m.id,res,ms:performance.now()-t0},[...new Set(tr)]); }
  catch(err){ postMessage({id:m.id,err:String(err&&err.message||err)}); } };`;
/* two buffers: write the next state into .write, read the last from .read, swap() when the new state is complete */
class PESnapshot { constructor(make){ this.a=make(); this.b=make(); this.n=0; } get read(){ return this.n&1?this.b:this.a; } get write(){ return this.n&1?this.a:this.b; } swap(){ this.n++; return this.read; } }
class WorkerPool extends PESystem { static key='workers'; static needs=['tiers'];
  constructor(){ super('core.workers',{label:'Worker threads and the job system',file:'core/pe_workers.js',groups:['Performance']});
    this.ws=[]; this.defs=new Map(); this.q=[]; this.wait=new Map(); this.n=0; this.done=0; this.failed=0; this.ms=0; this.ticks=[]; this.hot=false; this.heat=0; this.cool=0; this.ema=0; this.broken=''; }
  init(R){ this.R=R; const S=this;
    Predator.step('core.workers','worker ticks and heat',function(dt,t,P){ S.frame(this,P,dt); },15);
    R.commands.on('workers',()=>this.report(),'worker threads: how many, jobs done, queue, ticks dropped, heat');
    GE.workers=()=>this.report(); }
  /* how many threads for this tier */
  size(){ const T=['Extra Low','Low','Medium','High','Extra High','Super'], per=[1,2,2,3,4,4], i=T.indexOf(this.R.tiers&&this.R.tiers.now), cores=(typeof navigator!=='undefined'&&navigator.hardwareConcurrency)||2;
    return Math.max(1,Math.min(per[i<0?2:i],cores-1)); }
  ok(){ return typeof Worker!=='undefined'&&!this.broken; }
  start(){ if(this.ws.length||!this.ok()) return; try{ const url=URL.createObjectURL(new Blob([PE_WORKER_BOOT],{type:'text/javascript'}));
      for(let i=0;i<this.size();i++){ const w=new Worker(url); w.busy=null; w.onmessage=e=>this.back(w,e.data); w.onerror=e=>{ this.broken='worker error: '+(e.message||'?'); if(w.busy){ const p=this.wait.get(w.busy.id); this.wait.delete(w.busy.id); w.busy=null; if(p) p.no(new Error(this.broken)); } };
        for(const [k,src] of this.defs) w.postMessage({def:k,src}); this.ws.push(w); } }catch(e){ this.broken=String(e&&e.message||e); } }
  define(kind,src){ this.defs.set(kind,src); for(const w of this.ws) w.postMessage({def:kind,src}); }
  /* post a job; the promise gives its result. transfer: buffers to hand over instead of copying */
  run(kind,data,transfer){ if(!this.ok()) return Promise.reject(new Error('no workers: '+(this.broken||'not supported'))); this.start(); if(!this.ws.length) return Promise.reject(new Error('no workers: '+this.broken));
    return new Promise((ok,no)=>{ const id=++this.n; this.q.push({id,kind,data,transfer}); this.wait.set(id,{ok,no,t:performance.now()}); this.pump(); }); }
  pump(){ for(const w of this.ws){ if(w.busy||!this.q.length) continue; const j=this.q.shift(); w.busy=j; w.postMessage({id:j.id,kind:j.kind,data:j.data},j.transfer||[]); } }
  back(w,m){ w.busy=null; const p=this.wait.get(m.id); this.wait.delete(m.id); if(p){ if(m.err){ this.failed++; p.no(new Error(m.err)); } else { this.done++; this.ms+=m.ms||0; p.ok(m.res); } } this.pump(); }
  /* a worker system on its own fixed rate: input() makes the tick's data, the job runs on a worker, apply(result) takes it when it lands; a tick due while the last runs is dropped */
  tick(def){ const T={hz:20,acc:0,busy:false,runs:0,dropped:0,...def}; this.ticks.push(T); return T; }
  frame(G,P,dt){ /* heat: a running average of the frame time against the frame-rate target; long frames for 4 s halve every tick's rate, 6 s of good frames restore it */
    const ms=(dt||.016)*1000, target=1000/Math.max(15,P.perfTarget||25); this.ema=this.ema?this.ema+(ms-this.ema)*.05:ms;
    if(this.ema>target*1.35){ this.heat+=dt; this.cool=0; if(!this.hot&&this.heat>4) this.hot=true; } else if(this.ema<target*1.1){ this.cool+=dt; this.heat=0; if(this.hot&&this.cool>6) this.hot=false; }
    for(const T of this.ticks){ if(T.isOn&&!T.isOn(P)) continue; T.acc+=dt; const step=1/(T.hz*(this.hot?.5:1)); if(T.acc<step) continue; T.acc%=step;
      if(T.busy){ T.dropped++; continue; } let data; try{ data=T.input(P); }catch(e){ continue; } if(data==null) continue; T.busy=true; T.runs++;
      this.run(T.kind,data,T.transfer?T.transfer(data):undefined).then(r=>{ T.busy=false; T.apply(r,P); },e=>{ T.busy=false; T.err=String(e&&e.message||e); }); } }
  report(){ return {threads:this.ws.length,planned:this.size(),cores:(typeof navigator!=='undefined'&&navigator.hardwareConcurrency)||null,jobsDone:this.done,failed:this.failed,queued:this.q.length,
    busy:this.ws.filter(w=>w.busy).length,msInWorkers:Math.round(this.ms),hot:this.hot,ticks:this.ticks.map(T=>({name:T.name,hz:T.hz,runs:T.runs,dropped:T.dropped,err:T.err})),broken:this.broken||undefined}; }
  line(){ const r=this.report(); return `workers: ${r.threads} running (tier wants ${r.planned}, ${r.cores||'?'} cores) · jobs ${r.jobsDone} done${r.failed?', '+r.failed+' failed':''}, ${r.queued} queued · ${r.msInWorkers} ms of work off the main thread · heat ${r.hot?'HOT (ticks at half rate)':'ok'}${r.ticks.length?' · ticks '+r.ticks.map(t=>`${t.name} ${t.runs} run, ${t.dropped} dropped`).join(', '):''}${r.broken?' · '+r.broken:''}`; }
}
