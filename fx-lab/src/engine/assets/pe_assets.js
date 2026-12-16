/* =====================================================================
   Predator Engine · asset manager (assets/pe_assets.js): class AssetSystem (Assets). One place that fetches, unpacks and caches what the engine loads.
     Assets.packed(src)        a Rig & Motion Lab pack (one quoted base64 string of deflated bytes: the cars, the boat) -> Promise of its ArrayBuffer, fetched once
     Assets.bitmap(bytes,mime) picture bytes -> Promise of an ImageBitmap, unflipped and unpremultiplied (for model textures)
     Assets.report()           what has been loaded: source, bytes, state
   Needs: nothing. Says on the event bus: asset.fetched {src,bytes}, asset.failed {src,why}.
   Not here yet: one loader for the texture packs and the effect bundles (cv/*.pack.json); a memory budget; unloading.
   ===================================================================== */
class AssetSystem extends PESystem { static key='assets'; static needs=[];
  constructor(){ super('assets',{label:'Asset manager',file:'assets/pe_assets.js'}); this.cache=new Map(); this.info=new Map(); this.loading=0; }
  init(R){ this.R=R; R.core.busyIf('assets',()=>this.loading?'loading assets':''); Object.assign(GE,{ /* GE.assets(): every asset the manager has fetched */ assets:()=>this.report() }); }
  say(name,d){ const E=this.R&&this.R.engine.events; if(E) E.emit(name,d); }
  packed(src){ if(this.cache.has(src)) return this.cache.get(src); const I={src,kind:'packed model',bytes:0,state:'loading'}; this.info.set(src,I); this.loading++;
    const p=(async()=>{ try{ if(typeof DecompressionStream==='undefined') throw new Error('this browser cannot unpack the model');
        const r=await fetch(src); if(!r.ok) throw new Error(src+' '+r.status); const txt=await r.text(), b64=txt.slice(txt.indexOf('"')+1,txt.lastIndexOf('"')), s=atob(b64), u=new Uint8Array(s.length); for(let i=0;i<s.length;i++) u[i]=s.charCodeAt(i);
        const buf=await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer(); I.bytes=buf.byteLength; I.state='ready'; this.say('asset.fetched',{src,bytes:I.bytes}); return buf; }
      catch(e){ I.state='failed'; I.why=String(e&&e.message||e).slice(0,120); this.cache.delete(src); this.say('asset.failed',{src,why:I.why}); throw e; } finally{ this.loading--; } })();
    this.cache.set(src,p); return p; }
  bitmap(bytes,mime){ const blob=new Blob([bytes],{type:mime||'image/webp'}); return createImageBitmap(blob,{colorSpaceConversion:'none',premultiplyAlpha:'none'}).catch(()=>createImageBitmap(blob)); }
  report(){ return [...this.info.values()].map(i=>({...i})); }
}
