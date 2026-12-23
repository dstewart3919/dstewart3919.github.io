/* =====================================================================
   Predator Engine · core · worker threads and the job system (core/pe_workers.js): class WorkerPool (Workers). v158; priorities, cancelling, deadlines and shared data v186.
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
   - v186, priorities and cancelling: Workers.run(kind, data, transfer, {pri, tag, deadline, late, timeout, kill, move}) -> a promise with .id.
       pri       0 interactive, 1 near, 2 normal (default), 3 background (PE_JOB_PRI; fractions are fine: a chunk's distance). An idle thread takes the job with
                 the lowest number; equal numbers go first come, first served.
       starving  a waiting job's number falls by one for every "job ageing" ms it has waited (setting, 2000), so background work behind a stream of urgent
                 jobs still runs (counted as "aged").
       cancel    Workers.cancel(id) / Workers.cancelTag(tag) (a tag ending in * matches by prefix): a waiting job is taken out; a job already on a thread
                 cannot be stopped, so its result is dropped when it lands (counted "dropped"). Either way the promise rejects with an error whose
                 .cancelled says why ('cancelled', 'deadline', 'timeout'). Workers.setPri(id or tag, pri) moves a waiting job.
       deadline  ms a job may wait for a thread: past it the job is cancelled (late:'cancel', the default: the caller does the work itself) or goes to the
                 front of the queue (late:'first'). timeout: ms it may run; past it the result is dropped, and with kill:true the thread is replaced.
       transfer  typed arrays are moved, not copied, both ways: results always (as before); inputs when their buffers are listed in transfer, or with
                 move:true (every typed array in data is handed over; the caller's arrays are empty afterwards). No SharedArrayBuffer (the site is not
                 cross-origin isolated).
       shared    Workers.share(name, data) gives every thread a copy of data that stays there (a height map, a nav grid): jobs read it as their second
                 argument (data, shared) => result, so many jobs do not each carry it. A job may return a promise (IndexedDB in a thread).
       free()    true when a thread is idle and nothing waits: callers with a main-thread fallback ask it first.
       ahead     each thread may hold one more job behind the one it runs (setting "jobs posted ahead"), so it goes straight on while the main thread is
                 busy; never a background job. A job posted ahead that is cancelled has its result dropped.
     Report: queued / running / done / cancelled / dropped, and wait and run ms by kind (Workers.report().kinds; the Report's "worker jobs" line).
   First users: texture compression (materials/ge_texcomp.js) splits its layers across the pool. Report line: "workers".
   ===================================================================== */
const PE_JOB_PRI={interactive:0,near:1,normal:2,background:3};
const PE_WORKER_BOOT=`const K={}, SH={};
const walk=(x,t)=>{ if(!x) return; if(ArrayBuffer.isView(x)){ if(x.buffer instanceof ArrayBuffer) t.push(x.buffer); } else if(x instanceof ArrayBuffer) t.push(x); else if(Array.isArray(x)) x.forEach(v=>walk(v,t)); else if(typeof x==='object') for(const k in x) walk(x[k],t); };
const fin=(id,t0,at,res)=>{ const tr=[]; walk(res,tr); postMessage({id,res,ms:performance.now()-t0,at},[...new Set(tr)]); };
const bad=(id,err)=>postMessage({id,err:String(err&&err.message||err)});
onmessage=e=>{ const m=e.data; if(m.hello){ postMessage({up:Date.now()}); return; } if(m.def){ try{ K[m.def]=(new Function('return ('+m.src+')'))(); }catch(err){ K[m.def]=()=>{ throw new Error('job '+m.def+' did not compile: '+err.message); }; } return; }
  if(m.share){ if(m.data===null) delete SH[m.share]; else SH[m.share]=m.data; return; }
  const f=K[m.kind]; if(!f){ bad(m.id,'no job kind '+m.kind); return; }
  try{ const t0=performance.now(), at=Date.now(), res=f(m.data,SH); if(res&&typeof res.then==='function') res.then(r=>fin(m.id,t0,at,r),err=>bad(m.id,err)); else fin(m.id,t0,at,res); }
  catch(err){ bad(m.id,err); } };`;
/* every typed array's buffer in x (for a transfer list) */
function peJobBuffers(x,t=[]){ if(!x) return t; if(ArrayBuffer.isView(x)){ if(x.buffer instanceof ArrayBuffer&&!t.includes(x.buffer)) t.push(x.buffer); } else if(x instanceof ArrayBuffer){ if(!t.includes(x)) t.push(x); } else if(Array.isArray(x)) x.forEach(v=>peJobBuffers(v,t)); else if(typeof x==='object') for(const k in x) peJobBuffers(x[k],t); return t; }
/* two buffers: write the next state into .write, read the last from .read, swap() when the new state is complete */
class PESnapshot { constructor(make){ this.a=make(); this.b=make(); this.n=0; } get read(){ return this.n&1?this.b:this.a; } get write(){ return this.n&1?this.a:this.b; } swap(){ this.n++; return this.read; } }
class WorkerPool extends PESystem { static key='workers'; static needs=['tiers'];
  static uses = ['commands']; /* asked for when they are there */
  constructor(){ super('core.workers',{label:'Worker threads and the job system',file:'core/pe_workers.js',groups:['Performance']});
    this.ws=[]; this.defs=new Map(); this.shares=new Map(); this.q=[]; this.jobs=new Map(); this.wait=this.jobs; this.n=0; this.done=0; this.failed=0; this.cancelled=0; this.dropped=0; this.expired=0; this.aged=0; this.killed=0; this.ms=0;
    this.kinds=new Map(); this.kindPri=new Map(); this.starveMs=2000; this.ahead=1; this.ticks=[]; this.hot=false; this.heat=0; this.cool=0; this.ema=0; this.broken=''; this.url=null; }
  init(R){ this.R=R; const S=this;
    Predator.step('core.workers','worker ticks and heat',function(dt,t,P){ S.frame(this,P,dt); },15);
    R.commands.on('workers',()=>this.report(),'worker threads: how many, jobs queued / running / done / cancelled, wait and run ms by kind, ticks dropped, heat');
    GE.workers=()=>this.report(); }
  /* how many threads for this tier */
  size(){ const T=['Extra Low','Low','Medium','High','Extra High','Super'], per=[1,2,2,3,4,4], i=T.indexOf(this.R&&this.R.tiers&&this.R.tiers.now), cores=(typeof navigator!=='undefined'&&navigator.hardwareConcurrency)||2;
    return Math.max(1,Math.min(per[i<0?2:i],cores-1)); }
  ok(){ return typeof Worker!=='undefined'&&!this.broken; }
  /* a thread is idle and nothing waits (or the threads are not started yet): a job posted now starts at once */
  free(){ return this.ok()&&(!this.ws.length||(!this.q.length&&this.ws.some(w=>!w.load.length))); }
  spawn(){ if(!this.url) this.url=URL.createObjectURL(new Blob([PE_WORKER_BOOT],{type:'text/javascript'})); const w=new Worker(this.url); w.busy=null; w.load=[]; w.onmessage=e=>this.back(w,e.data);   /* load: the jobs posted to it, the running one first (busy) */
    w.onerror=e=>{ this.broken='worker error: '+(e.message||'?'); const L=w.load; w.load=[]; w.busy=null; for(const j of L) if(j.state==='running') this.end(j,'failed',new Error(this.broken)); };
    for(const [k,src] of this.defs) w.postMessage({def:k,src}); for(const [k,d] of this.shares) w.postMessage({share:k,data:d}); return w; }
  start(){ if(!this.ok()||(this.ws.length&&(this.sized||!this.R))) return; try{ this.sized=!!this.R; for(let i=this.ws.length;i<this.size();i++) this.ws.push(this.spawn()); }catch(e){ this.broken=String(e&&e.message||e); } }   /* v187: tops up the thread made early to the tier's count */
  /* v187: one thread made when the engine's script is read, before the tier is known. A thread only starts once the main thread is idle for a moment, so a
     pool made inside the first frame did nothing until that frame (shaders, the first world) was over; made here, it works through that frame */
  early(){ if(this.ws.length||!this.ok()) return; try{ const w=this.spawn(), t=performance.now(), m=w.onmessage; this.ws.push(w); this.earlyAt=Math.round(t); w.onmessage=e=>{ if(e.data&&e.data.up){ this.upMs=Math.round(performance.now()-t); this.upLag=Math.round(Date.now()-e.data.up); w.onmessage=m; } else m(e); }; w.postMessage({hello:1}); }catch(e){ this.broken=String(e&&e.message||e); } }   /* upMs: until its hello was heard; upLag: how long the hello waited for the main thread */
  define(kind,src){ this.defs.set(kind,src); for(const w of this.ws) w.postMessage({def:kind,src}); }
  /* data every thread keeps (jobs get it as their second argument, by name). The pool keeps data too, for threads started later: hand over a copy nobody else writes. null takes it away */
  share(name,data){ if(data==null){ this.shares.delete(name); for(const w of this.ws) w.postMessage({share:name,data:null}); return; } this.shares.set(name,data); for(const w of this.ws) w.postMessage({share:name,data}); }
  /* a kind's priority when the caller gives none (a job posted by code that knows nothing of priorities) */
  setKindPri(kind,pri){ this.kindPri.set(kind,pri); }
  kind(k){ let s=this.kinds.get(k); if(!s){ s={posted:0,queued:0,running:0,done:0,failed:0,cancelled:0,dropped:0,expired:0,waitMs:0,waitMax:0,runMs:0,runMax:0}; this.kinds.set(k,s); } return s; }
  /* post a job; the promise (with .id) gives its result. transfer: buffers to hand over instead of copying. opt: {pri, tag, deadline, late, timeout, kill, move} (see the header) */
  run(kind,data,transfer,opt){ if(transfer&&!Array.isArray(transfer)){ opt=transfer; transfer=undefined; } opt=opt||{};
    if(!this.ok()) return Promise.reject(new Error('no workers: '+(this.broken||'not supported'))); this.start(); if(!this.ws.length) return Promise.reject(new Error('no workers: '+this.broken));
    if(opt.move) transfer=peJobBuffers(data,transfer?transfer.slice():[]);
    const id=++this.n, now=performance.now(), op=opt.pri??this.kindPri.get(kind), pri=typeof op==='string'?(PE_JOB_PRI[op]??2):(Number.isFinite(op)?op:2);
    const j={id,kind,data,transfer,pri,tag:opt.tag,t:now,T:Date.now(),dl:opt.deadline>0?now+opt.deadline:0,late:opt.late||'cancel',to:opt.timeout>0?opt.timeout:0,kill:!!opt.kill,state:'queued'};
    const p=new Promise((ok,no)=>{ j.ok=ok; j.no=no; }); p.id=id; p.info=j; p.catch(()=>{});   /* a cancelled job nobody listens to is not an unhandled error */
    const s=this.kind(kind); s.posted++; s.queued++; this.q.push(j); this.jobs.set(id,j); this.pump();
    if(j.dl&&j.state==='queued') setTimeout(()=>this.tickle(),opt.deadline+1); if(j.to) setTimeout(()=>this.tickle(),j.to+(opt.deadline||0)+2); return p; }
  tickle(){ this.expire(performance.now()); this.pump(); }
  /* the next job for an idle thread: the lowest priority number after ageing (a waiting job gains one level per starveMs), the oldest among equals */
  take(now,below){ const q=this.q, age=this.starveMs; let b=-1, bp=1e18, raw=1e18; for(let i=0;i<q.length;i++){ const j=q[i], ep=j.first?-1e9:j.pri-(age>0?(now-j.t)/age:0); if(j.pri<raw) raw=j.pri; if(ep<bp){ bp=ep; b=i; } }
    if(b<0||(below!=null&&q[b].pri>=below&&!q[b].first)) return null; const j=q.splice(b,1)[0]; if(j.pri>raw&&!j.first) this.aged++; return j; }
  /* deadlines: a job that waited too long is cancelled or sent to the front; a job that ran too long has its result dropped (and its thread replaced, if asked) */
  expire(now){ for(let i=this.q.length-1;i>=0;i--){ const j=this.q[i]; if(!j.dl||now<j.dl) continue; if(j.late==='first'){ j.first=true; j.dl=0; continue; } this.q.splice(i,1); this.expired++; this.kind(j.kind).expired++; this.end(j,'deadline'); }
    for(let k=0;k<this.ws.length;k++){ const w=this.ws[k], j=w.busy; if(!j||!j.to||j.state!=='running'||now-j.t1<j.to) continue; this.expired++; this.kind(j.kind).expired++; this.end(j,'timeout');
      if(j.kill){ try{ w.terminate(); }catch(e){} this.kind(j.kind).running--; this.jobs.delete(j.id); for(const o of w.load) if(o!==j&&o.state==='running') this.end(o,'failed',new Error('its thread was replaced (a job ahead of it ran past its timeout)'));   /* jobs posted behind it went with the thread */
        try{ this.ws[k]=this.spawn(); this.killed++; }catch(e){ this.ws.splice(k,1); k--; this.broken=String(e&&e.message||e); } } } }
  post(w,j,now){ try{ w.postMessage({id:j.id,kind:j.kind,data:j.data},j.transfer||[]); }catch(e){ this.end(j,'failed',e); return false; }
    const s=this.kind(j.kind); s.queued--; w.load.push(j); w.busy=w.load[0]; j.state='running'; j.t1=w.load.length===1?now:0; j.data=null; j.transfer=null; s.running++; return true; }
  /* idle threads first, any job; then up to "ahead" more jobs behind each running one, so a thread goes straight on when the main thread is too busy to hand it the
     next job in time. Background jobs (priority 3 and up) are never posted ahead: an urgent job must not wait behind two of them. A job posted ahead cannot be
     taken back: cancelled, its result is dropped */
  pump(){ if(!this.q.length) return; const now=performance.now(); this.expire(now); if(!this.q.length) return;
    for(const w of this.ws){ if(w.load.length||!this.q.length) continue; const j=this.take(now); if(!j) break; this.post(w,j,now); }
    for(let d=1;d<=this.ahead&&this.q.length;d++) for(const w of this.ws){ if(w.load.length!==d||!this.q.length) continue; const j=this.take(now,3); if(!j) return; this.post(w,j,now); } }
  /* a job leaves the books: why = 'cancelled' | 'deadline' | 'timeout' (the promise rejects with .cancelled = why) or 'failed'. A running job stays listed until its thread answers */
  end(j,why,err){ const s=this.kind(j.kind), was=j.state; if(was==='queued') s.queued--; j.state=why==='failed'?'failed':'cancelled';
    if(why==='failed'){ this.failed++; s.failed++; if(was==='running') s.running--; this.jobs.delete(j.id); j.no(err instanceof Error?err:new Error(String(err))); return; }
    if(was==='queued') this.jobs.delete(j.id); if(why==='cancelled'){ this.cancelled++; s.cancelled++; }
    const e=new Error('job '+j.kind+' '+why); e.cancelled=why; j.no(e); }
  cancel(id){ const j=this.jobs.get(id&&id.id||id); if(!j||(j.state!=='queued'&&j.state!=='running')) return false; if(j.state==='queued'){ const i=this.q.indexOf(j); if(i>=0) this.q.splice(i,1); } this.end(j,'cancelled'); return true; }
  match(tag){ const out=[], pre=typeof tag==='string'&&tag.endsWith('*')?tag.slice(0,-1):null; for(const j of this.jobs.values()) if((j.state==='queued'||j.state==='running')&&j.tag!=null&&(pre!=null?String(j.tag).startsWith(pre):j.tag===tag)) out.push(j); return out; }
  cancelTag(tag){ const L=this.match(tag); for(const j of L) this.cancel(j.id); return L.length; }
  /* a waiting job's priority changed (the player turned round: another chunk is the near one now) */
  setPri(idOrTag,pri){ const L=typeof idOrTag==='number'?[this.jobs.get(idOrTag)].filter(Boolean):this.match(idOrTag); for(const j of L) j.pri=typeof pri==='string'?(PE_JOB_PRI[pri]??2):pri; return L.length; }
  back(w,m){ const k=w.load.findIndex(o=>o.id===m.id), j=k>=0?w.load[k]:null, now=performance.now(); if(j){ w.load.splice(k,1); w.busy=w.load[0]||null; if(w.busy&&!w.busy.t1) w.busy.t1=now-0;
      const s=this.kind(j.kind), run=m.ms||0, wt=m.at?Math.max(0,m.at-j.T):Math.max(0,now-run-j.t); this.jobs.delete(j.id); s.running--; j.ms=run; j.waited=wt; s.waitMs+=wt; if(wt>s.waitMax) s.waitMax=wt;   /* waited: from posting to the pool until the thread began it */
      if(j.state!=='running'){ this.dropped++; s.dropped++; }   /* cancelled while it ran: the result is dropped */
      else { s.runMs+=run; if(run>s.runMax) s.runMax=run; if(m.err){ j.state='failed'; this.failed++; s.failed++; j.no(new Error(m.err)); } else { j.state='done'; this.done++; s.done++; this.ms+=run; j.ok(m.res); } } }
    this.pump(); }
  /* a worker system on its own fixed rate: input() makes the tick's data, the job runs on a worker, apply(result) takes it when it lands; a tick due while the last runs is dropped */
  tick(def){ const T={hz:20,acc:0,busy:false,runs:0,dropped:0,...def}; this.ticks.push(T); return T; }
  frame(G,P,dt){ /* heat: a running average of the frame time against the frame-rate target; long frames for 4 s halve every tick's rate, 6 s of good frames restore it */
    const ms=(dt||.016)*1000, target=1000/Math.max(15,P.perfTarget||25); this.ema=this.ema?this.ema+(ms-this.ema)*.05:ms; this.starveMs=P.jobStarveMs??2000; this.ahead=Math.max(0,Math.round(P.jobAhead??1),this.boost||0);   /* boost: while the first frames are built (core/pe_bg_jobs.js) */
    if(this.q.length||this.ws.some(w=>w.busy&&w.busy.to)){ this.expire(performance.now()); this.pump(); }
    if(this.ema>target*1.35){ this.heat+=dt; this.cool=0; if(!this.hot&&this.heat>4) this.hot=true; } else if(this.ema<target*1.1){ this.cool+=dt; this.heat=0; if(this.hot&&this.cool>6) this.hot=false; }
    for(const T of this.ticks){ if(T.isOn&&!T.isOn(P)) continue; T.acc+=dt; const step=1/(T.hz*(this.hot?.5:1)); if(T.acc<step) continue; T.acc%=step;
      if(T.busy){ T.dropped++; continue; } let data; try{ data=T.input(P); }catch(e){ continue; } if(data==null) continue; T.busy=true; T.runs++;
      this.run(T.kind,data,T.transfer?T.transfer(data):undefined,{pri:T.pri,tag:T.tag}).then(r=>{ T.busy=false; T.apply(r,P); },e=>{ T.busy=false; T.err=String(e&&e.message||e); }); } }
  report(){ const r1=v=>Math.round(v*10)/10, kinds={}; for(const [k,s] of this.kinds){ const fin=s.done+s.failed+s.dropped, st=fin;
      kinds[k]={queued:s.queued,running:s.running,done:s.done,failed:s.failed||undefined,cancelled:s.cancelled,dropped:s.dropped,expired:s.expired||undefined,waitMsAvg:st?r1(s.waitMs/st):0,waitMsMax:r1(s.waitMax),runMsAvg:fin?r1(s.runMs/fin):0,runMsMax:r1(s.runMax),runMsTotal:Math.round(s.runMs)}; }
    const run=this.ws.reduce((a,w)=>a+w.load.length,0);
    return {threads:this.ws.length,early:this.earlyAt!=null?{madeAtMs:this.earlyAt,helloHeardAfterMs:this.upMs,helloWaitedForMainMs:this.upLag}:undefined,planned:this.size(),cores:(typeof navigator!=='undefined'&&navigator.hardwareConcurrency)||null,jobsDone:this.done,failed:this.failed,queued:this.q.length,busy:this.ws.filter(w=>w.busy).length,running:run,
      cancelled:this.cancelled,dropped:this.dropped,expired:this.expired,aged:this.aged,threadsReplaced:this.killed,starveMs:this.starveMs,ahead:this.ahead,shared:[...this.shares.keys()],kinds,
      msInWorkers:Math.round(this.ms),hot:this.hot,ticks:this.ticks.map(T=>({name:T.name,hz:T.hz,runs:T.runs,dropped:T.dropped,err:T.err})),broken:this.broken||undefined}; }
  line(){ const r=this.report(); return `workers: ${r.threads} running (tier wants ${r.planned}, ${r.cores||'?'} cores) · jobs ${r.jobsDone} done${r.failed?', '+r.failed+' failed':''}, ${r.queued} queued, ${r.running} running, ${r.cancelled} cancelled, ${r.dropped} dropped mid-flight${r.expired?', '+r.expired+' past their deadline':''}${r.aged?', '+r.aged+' aged past newer jobs':''} · ${r.msInWorkers} ms of work off the main thread · heat ${r.hot?'HOT (ticks at half rate)':'ok'}${r.ticks.length?' · ticks '+r.ticks.map(t=>`${t.name} ${t.runs} run, ${t.dropped} dropped`).join(', '):''}${r.broken?' · '+r.broken:''}`; }
  /* the second Report line: every job kind */
  line2(){ const k=this.report().kinds, ks=Object.keys(k); return ks.length?'worker jobs by kind (done / cancelled / dropped, wait avg-max ms, run avg-max ms): '+ks.map(n=>{ const s=k[n]; return `${n} ${s.done}/${s.cancelled}/${s.dropped}${s.queued||s.running?' ('+s.queued+' queued, '+s.running+' running)':''} wait ${s.waitMsAvg}-${s.waitMsMax} run ${s.runMsAvg}-${s.runMsMax}`; }).join(' · '):'worker jobs by kind: none yet'; }
}
