const __cvBase=d=>new URL("../".repeat(1)+d+"/",self.location.href).href; const __packs=new Map(); const fetch=async(u,o)=>{ let url=u instanceof URL?u.href:(u&&u.url)||u; if(typeof url==="string"){ const abs=new URL(url,self.location.href).href, m=new RegExp("/cv/(([^/?#]+)/[^?#]*)").exec(abs); if(m){ const base=abs.slice(0,m.index)+"/cv/"; let p=__packs.get(m[2]); if(!p){ p=self.fetch(base+m[2]+".pack.json").then(r=>r.ok?r.json():{}).catch(()=>({})); __packs.set(m[2],p); } const e=(await p)[decodeURIComponent(m[1])]; if(e){ const b=atob(e.slice(2)), a=new Uint8Array(b.length); for(let i=0;i<b.length;i++) a[i]=b.charCodeAt(i); return e[0]==="z"?new Response(new Blob([a]).stream().pipeThrough(new DecompressionStream("gzip"))):new Response(a); } } } return self.fetch(u,o); };

// ../src_cv/cv/25/tracker-worker.js
var landmarker = null;
onmessage = async ({ data }) => {
  if (data.type === "init") {
    try {
      const vision = await import(`${data.vision}/vision_bundle.mjs`);
      const res = await fetch(data.model);
      const total = Number(res.headers.get("content-length")) || 0;
      const reader = res.body.getReader();
      const chunks = [];
      let loaded = 0;
      for (; ; ) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        loaded += value.length;
        if (total) postMessage({ type: "progress", value: loaded / total });
      }
      const model = new Uint8Array(await new Blob(chunks).arrayBuffer());
      const fileset = await vision.FilesetResolver.forVisionTasks(`${data.vision}/wasm`);
      landmarker = await vision.FaceLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetBuffer: model, delegate: "CPU" },
        runningMode: "VIDEO",
        numFaces: 1,
        outputFacialTransformationMatrixes: true,
        outputFaceBlendshapes: true
      });
      postMessage({ type: "ready" });
    } catch (e) {
      postMessage({ type: "error", message: e.message || String(e) });
    }
  } else if (data.type === "frame") {
    let result = null;
    const t0 = performance.now();
    try {
      result = landmarker.detectForVideo(data.bitmap, data.time);
    } catch (e) {
      postMessage({ type: "error", message: e.message || String(e) });
    }
    data.bitmap.close();
    const matrix = result?.facialTransformationMatrixes?.[0];
    const found = !!(result?.faceLandmarks?.[0] && matrix);
    postMessage({
      type: "result",
      time: data.time,
      ms: performance.now() - t0,
      found,
      matrix: found ? Array.from(matrix.data) : null,
      shapes: found ? (result.faceBlendshapes?.[0]?.categories ?? []).map((c) => [c.categoryName, c.score]) : []
    });
  }
};
