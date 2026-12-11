/* =====================================================================
   v29 — CVA app layer: the Codevember shared Pipeline / PipelineMaterial / studio / globalUniforms, the page
   helpers (params bound to the FX Lab panel, camera, orbit controls, render loop, keys) and the GUI, so a day's
   main.js runs as written inside an FX Lab effect. Rendering is CVK + CVA's own WebGL2 code.
   ===================================================================== */
const CVAPP=(()=>{
const T=CVA.THREE, V=CV3, K=CVA.K;
/* ---------- the shared look, run as written: PipelineMaterial, uniforms, ShadowPass and variants come from the day's own
   bundle and draw through CVA's renderer. What is swapped: the studio bake (BRW.buildEnv, the FX Lab studio) and the frame
   (a shadow pass, one lit pass into an HDR target with depth, the day's composite, then FX Lab's own post). ---------- */
const BAND=[1,2/3,2/3,2/3,1/4,1/4,1/4,1/4,1/4];
const hexStr=c=>typeof c==='string'?c:'#'+new V.Color(c).getHexString();
function studio(gU,computeSH){
  function apply(r){ const u=gU; u.envMap.value=r.envMap; u.envMapMaxLod.value=Math.max(r.envMap.mipmaps.length-1,0); for(let i=0;i<9;i++) u.shIrradiance.value[i].copy(r.sh[i]); u.lightDirection.value.copy(r.lightDirection);
    if(r.lightColor) u.lightColor.value.copy(r.lightColor); if(r.shadowLightSize!==undefined) u.shadowLightSize.value=r.shadowLightSize; }
  function create(renderer,o={}){ const kd=o.keyDirection?[o.keyDirection.x,o.keyDirection.y,o.keyDirection.z]:undefined;
    const env=BRW.buildEnv({keyDirection:kd,keyIntensity:o.keyIntensity,keySize:o.keySize,fill:o.fill,fillColor:o.fillColor!==undefined?hexStr(o.fillColor):undefined,floor:o.floor??.9,wall:o.wall??.82,ceiling:o.ceiling,tint:o.tint});
    const envMap={isTexture:true,__glRaw:env.env,isRenderTargetTexture:true,isCubeTexture:true,mipmaps:new Array(env.maxLod+1),version:0,dispose(){}};
    // SH9 of the key-free irradiance cube, through the day's own computeSH (its band factors undone: the cube is already cosine-convolved)
    const irr={isTexture:true,__glRaw:env.irr,isRenderTargetTexture:true,mipmaps:[0],version:0}; const sh=computeSH(renderer,irr); for(let i=0;i<9;i++) sh[i].multiplyScalar(1/BAND[i]);
    const r={envMap,sh,lightDirection:new V.Vector3(...env.keyDir),lightColor:new V.Color(...env.lightColor),shadowLightSize:Math.tan(o.keySize??.4)*.8,renderTarget:{dispose(){}}};
    if(o.apply!==false) apply(r); return r; }
  return {create,createAsync:(r,o)=>Promise.resolve(create(r,o)),apply,loadHDR:(r,url,o)=>Promise.resolve(create(r,o))}; }
function makePipeline(gU,ShadowPass,renderVariant){ return class Pipeline{ constructor(renderer,o={}){ this.renderer=renderer; this.quality=o.quality&&o.quality!=='auto'?o.quality:'medium'; this.autoQuality=this.quality; this.background=new V.Color(o.background??0xf2efe9);
    this.exposure=o.exposure??1; this.bloomStrength=o.bloomStrength??.04; this.bloomRadius=o.bloomRadius??.6; this.vignette=o.vignette??.25; this.grain=o.grain??.03; this.saturation=o.saturation??1; this.contrast=o.contrast??1; this.aberration=0;
    this.composite=o.composite??null; this.afterFocus=o.afterFocus??null; const so={mapSize:2048,autoFit:true,...(o.shadow||{})}; this.shadowAutoFit=so.autoFit; this.shadow=new ShadowPass({mapSize:so.mapSize}); this.shadows=o.shadows??true; this.shadowDenoise=false;
    this.msaa=0; this.samples=1; this.temporal=false; this.lensSamples=0; this.stillSamples=0; this.frame=0; this.meshes=[];
    this.dof={focus:5,aperture:0,enabled:false}; this.dofEnabled=false; this.gi={enabled:false,intensity:1,resetHistory(){}}; this.giEnabled=false; this.bloom=true; this.motionBlur=null; this.motionBlurAvailable=false; this.motionReusePrepass=false; this.shutter=0; this.wireframe=false; this.debug=0;
    this.width=1; this.height=1; this.hdr=null; this.output=null; CVA.ctx&&(CVA.ctx.pipeline=this); }
  setSize(w,h){ w=Math.max(1,Math.round(w)); h=Math.max(1,Math.round(h)); if(this.hdr&&this.hdr.width===w&&this.hdr.height===h) return; this.width=w; this.height=h; this.hdr&&this.hdr.dispose();
    this.hdr=new T.WebGLRenderTarget(w,h,{type:K.HalfFloatType}); this.prepass&&this.prepass.dispose();
    // the day's depth (and normals/velocity) come from its own prepass variant, in a target of their own, as in its Pipeline
    this.prepass=new T.WebGLRenderTarget(w,h,{type:K.HalfFloatType,minFilter:K.NearestFilter,magFilter:K.NearestFilter,depthTexture:new T.DepthTexture(w,h,K.FloatType)}); this.depthTexture=this.prepass.depthTexture; gU.resolution.value.set(w,h); }
  compileAsync(){ return Promise.resolve(); } addGUI(){} restartAccumulation(){} markMoving(){} resetHistory(){} dispose(){ this.hdr&&this.hdr.dispose(); } get prepassTarget(){ return this.prepass; } get mainTarget(){ return this.hdr; } get sceneTarget(){ return this.hdr; }
  render(scene,camera,time=performance.now()/1000){ this.scene=scene; if(!this.hdr){ const s=CVA.ctx.size; this.setSize(s[0],s[1]); } const u=gU, r=this.renderer; u.prevTime.value=u.time.value; u.time.value=time; u.frame.value=++this.frame;
    scene.updateMatrixWorld(); if(!camera.parent) camera.updateMatrixWorld(); const p=camera.projectionMatrix.elements;
    if(camera.isOrthographicCamera){ u.cameraNear.value=(p[14]+1)/p[10]; u.cameraFar.value=(p[14]-1)/p[10]; } else { u.cameraNear.value=p[14]/(p[10]-1); u.cameraFar.value=p[14]/(p[10]+1); }
    u.projectionMatrixInverse.value.copy(camera.projectionMatrix).invert(); u.viewMatrixInverse.value.copy(camera.matrixWorld); u.jitter.value.set(0,0);
    // the key's shadow, fitted round the pipeline-material casters as the day's Pipeline does
    if(this.shadows){ if(this.shadowAutoFit){ const box=new T.Box3(), sph=new T.Sphere(), mb=new T.Box3(); scene.traverseVisible(o=>{ if(!o.material||!o.geometry||o.userData.noShadow) return; const m=o.material; if(!(Array.isArray(m)?m.some(x=>x.isPipelineMaterial):m.isPipelineMaterial)) return;
          if(o.isInstancedMesh){ if(!o.boundingSphere) o.computeBoundingSphere(); sph.copy(o.boundingSphere).applyMatrix4(o.matrixWorld); } else { if(!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); sph.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld); }
          box.union(sph.getBoundingBox(mb)); }); if(!box.isEmpty()) this.shadow.fit(box); }
      this.shadow.render(r,scene); } else u.shadowEnabled.value=0;
    // prepass: depth for the lit pass and the composite
    r.setRenderTarget(this.prepass); { const cc0=r.getClearColor(), ca0=r.getClearAlpha(); r.setClearColor(0x000000,0); r.clear(true,true,true); const ac0=r.autoClear; r.autoClear=false; renderVariant(r,scene,camera,'prepass',this.prepass); r.autoClear=ac0; r.setClearColor(cc0,ca0); }
    u.depthTexture.value=this.depthTexture;
    // the lit pass (premultiplied colour)
    r.setRenderTarget(this.hdr); const cc=r.getClearColor(), ca=r.getClearAlpha(); r.setClearColor(this.background,1); r.clear(true,true,false); r.setClearColor(cc,ca);
    const ac=r.autoClear; r.autoClear=false; const bg=scene.background; scene.background=null; r.render(scene,camera); scene.background=bg; r.autoClear=ac;
    let out=this.hdr.texture; if(this.composite){ const res=this.composite(this.hdr.texture,{depthTexture:this.depthTexture,camera,width:this.width,height:this.height,scene}); if(res) out=res; }
    u.prevViewProjection.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse); this.output=out; r.setRenderTarget(null); return out; } }; }
/* ---------- params bound to the FX Lab panel, and the page helpers (common.js) ---------- */
let ctx=null; // the running day: {P, renderer, camera, controls, frameFn, resizeFns, randomizeFns, keys, time, size}
function signal(v){ let x=v; const subs=[]; const s=()=>x; s.set=n=>{ x=n; subs.forEach(f=>f(n)); }; s.peek=()=>x; s.subscribe=f=>{ subs.push(f); return ()=>{}; }; return s; }
// guspira's own params (so its effect()/computed() track them), kept in step with the FX Lab panel each frame
const fromP=(v,d)=>{ if(typeof d==='number'&&typeof v==='string') return v[0]==='#'?parseInt(v.slice(1),16):(isNaN(+v)?v:+v); if(typeof d==='boolean'&&typeof v==='string') return v==='true'; return v; };
function fromDefaults(defaults,options={}){ const c=ctx, G=globalThis.__CVLIB.gus; const params=G.createParams(defaults,{...options,storageKey:null,url:false,ease:null});
  c.sets.push({params,defaults}); c.defaults={...(c.defaults||{}),...defaults}; for(const k in defaults){ const sg=params[k]; if(!sg) continue; c.sigKey.set(sg,k); const pv=c.P?c.P[k]:undefined;
    if(pv!==undefined&&pv!==null){ const v=fromP(pv,defaults[k]); if(typeof v===typeof defaults[k]) sg.set(v); } c.last[k]=c.P?c.P[k]:undefined; c.lastS[k]=sg.peek(); }
  c.params=params; return params; }
function syncParams(c){ const changed=[]; for(const {params,defaults} of c.sets) for(const k in defaults){ const sg=params[k]; if(!sg) continue; const pv=c.P[k], sv=sg.peek();
    if(pv!==c.last[k]&&pv!==undefined){ const v=fromP(pv,defaults[k]); if(v!==sv){ sg.set(v); const oc=c.onChange&&c.onChange.get(sg); if(oc) try{ oc(v); }catch(e){ console.error(e); } } c.last[k]=pv; c.lastS[k]=sg.peek(); }
    else if(sv!==c.lastS[k]){ c.lastS[k]=sv; if(k in c.panelKeys){ const isCol=c.panelKeys[k]==='color'; c.P[k]=isCol&&typeof sv==='number'?'#'+sv.toString(16).padStart(6,'0'):sv; c.last[k]=c.P[k]; changed.push(k); } } }
  if(changed.length&&typeof refresh==='function') refresh(changed); }
class Controls{ constructor(camera){ this.object=camera; this.target=new V.Vector3(); this.enabled=true; this.enableDamping=false; this.dampingFactor=.05; this.minDistance=0; this.maxDistance=Infinity; this.minPolarAngle=0; this.maxPolarAngle=Math.PI;
    this.minAzimuthAngle=-Infinity; this.maxAzimuthAngle=Infinity; this.enablePan=true; this.enableZoom=true; this.enableRotate=true; this.autoRotate=false; this.autoRotateSpeed=2; this.rotateSpeed=1; this.zoomSpeed=1; this.mouseButtons={}; this.touches={};
    this._dTheta=0; this._dPhi=0; this._scale=1; this._listeners={}; this.screenSpacePanning=true; }
  addEventListener(t,f){ (this._listeners[t]=this._listeners[t]||[]).push(f); } removeEventListener(t,f){ const l=this._listeners[t]; if(l){ const i=l.indexOf(f); if(i>=0) l.splice(i,1); } } dispatch(t){ (this._listeners[t]||[]).forEach(f=>f({type:t})); }
  getDistance(){ return this.object.position.distanceTo(this.target); } getPolarAngle(){ return new T.Spherical().setFromVector3(this.object.position.clone().sub(this.target)).phi; } getAzimuthalAngle(){ return new T.Spherical().setFromVector3(this.object.position.clone().sub(this.target)).theta; }
  listenToKeyEvents(){} saveState(){} reset(){} connect(){} disconnect(){} dispose(){}
  rotate(dx,dy){ if(!this.enabled||!this.enableRotate) return; this._dTheta-=dx*Math.PI*2*this.rotateSpeed; this._dPhi-=dy*Math.PI*this.rotateSpeed; this.dispatch('start'); this._moving=true; }
  zoom(f){ if(this.enableZoom) this._scale*=f; }
  update(dt=1/60){ const off=this.object.position.clone().sub(this.target), s=new T.Spherical().setFromVector3(off);
    if(this.autoRotate&&!this._held) this._dTheta-=2*Math.PI/60*this.autoRotateSpeed*dt*(this.enableDamping?1:1);
    const k=this.enableDamping?this.dampingFactor*Math.min(4,dt*60):1; s.theta+=this._dTheta*k; s.phi+=this._dPhi*k; s.theta=Math.max(this.minAzimuthAngle,Math.min(this.maxAzimuthAngle,s.theta));
    s.phi=Math.max(this.minPolarAngle,Math.min(this.maxPolarAngle,s.phi)); s.makeSafe(); s.radius=Math.max(this.minDistance,Math.min(this.maxDistance,s.radius*this._scale)); this._scale=1;
    if(this.enableDamping){ this._dTheta*=1-k; this._dPhi*=1-k; } else { this._dTheta=0; this._dPhi=0; }
    off.setFromSpherical(s); this.object.position.copy(this.target).add(off); this.object.lookAt(this.target); this.object.updateMatrixWorld(); this.dispatch('change'); return true; } }
function loadingStep(){ return {track:p=>p,set(){},done(){}}; }
function updateCamera(cam,w,h){ const aspect=w/h; if(cam.isPerspectiveCamera){ const fov=cam.userData.baseFov??cam.fov; cam.aspect=aspect; cam.fov=aspect<1?2*Math.atan(Math.tan(fov*Math.PI/360)/aspect)*180/Math.PI:fov; }
  if(cam.isOrthographicCamera&&cam.userData.frustumHeight){ const fh=cam.userData.frustumHeight; cam.top=fh/2; cam.bottom=-fh/2; cam.left=-fh*aspect/2; cam.right=fh*aspect/2; } cam.updateProjectionMatrix(); }
const COMMON={ fromDefaults, fromDefaults26, dt:()=>ctx.dtNow||0, time:()=>ctx.time||0, get renderer(){ return ctx.renderer; }, get camera(){ return ctx.camera; }, get controls(){ return ctx.controls; }, setControls:c=>(ctx.controls=c),
  render:fn=>{ ctx.frameFn=fn; return ()=>{ ctx.frameFn=null; }; }, onResize:fn=>{ ctx.resizeFns.push(fn); fn(ctx.size[0],ctx.size[1],1); }, onRandomize:fn=>{ ctx.randomizeFns.push(fn); }, randomize:v=>{ ctx.randomizeFns.forEach(f=>f(v)); },
  applyUrlState(){}, keysHelp:()=>'', setDay:()=>'', showHint(){}, showSoundHint(){}, loadingStep, addKey:(code,desc,fn)=>{ ctx.keys[code]=fn; },
  addActionButton:()=>{ const img={src:''}; return {querySelector:()=>img,classList:{toggle(){},add(){},remove(){}},style:{},addEventListener(){}}; }, addActionLink:()=>({}),
  onPause:fn=>{ ctx.pauseFns.push(fn); }, isRunning:()=>true, setRunning(){}, pause(){}, getPixelRatio:()=>1, setPixelRatioScale(){}, getSize:()=>({w:ctx.size[0],h:ctx.size[1],width:ctx.size[0],height:ctx.size[1]}), getDay:()=>0,
  loadSeed:s=>{ ctx.seed=String(s); ctx.randomizeFns.forEach(f=>f(s)); }, getSeed:()=>ctx.seed,
  getCamera:(fov=35,near=.1,far=100)=>{ const c=new T.PerspectiveCamera(fov,1,near,far); c.userData.baseFov=fov; ctx.cameras.push(c); updateCamera(c,ctx.size[0],ctx.size[1]); return c; },
  getOrthoCamera:(fh=2,near=-100,far=100)=>{ const c=new T.OrthographicCamera(-1,1,1,-1,near,far); c.userData.frustumHeight=fh; ctx.cameras.push(c); updateCamera(c,ctx.size[0],ctx.size[1]); return c; },
  getComposer:()=>{ throw new Error('CVA: EffectComposer is not available'); },
  fetchWithProgress:async(url,cb)=>{ const r=await CVA.fetch(url); cb&&cb(1); /* FX Lab ships no soundtracks: a missing file fails, so a day falls back to running silent */ if(!r.ok) throw new Error("missing "+url); return r; }, screenshot(){}, toggleFullscreen(){}, ready(){}, hideLoading(){} };
/* ---------- Genuary 2026 page helpers (its common.js: reactive signals, GUI with onChange callbacks) ---------- */
function fromDefaults26(defaults,signalFn){ const c=ctx, params={}; for(const k in defaults){ const sg=signalFn(defaults[k]); sg.peek=sg; params[k]=sg; } c.sets.push({params,defaults}); c.defaults={...(c.defaults||{}),...defaults};
  for(const k in defaults){ const sg=params[k]; c.sigKey.set(sg,k); const pv=c.P?c.P[k]:undefined; if(pv!==undefined&&pv!==null){ const v=fromP(pv,defaults[k]); if(typeof v===typeof defaults[k]) sg.set(v); } c.last[k]=c.P?c.P[k]:undefined; c.lastS[k]=sg(); }
  c.params=params; return params; }
class GUI26{ constructor(){ this.ctrls=[]; this.sec='Controls'; ctx.gui=this; ctx.onChange=ctx.onChange||new Map(); return chain(this); }
  _add(kind,label,sig,a,b,c,onChange){ const ctl={kind,label,sig,a,b,c,opts:{},sec:this.sec,randomizable:true,el:NOOP()}; this.ctrls.push(ctl); if(sig&&typeof onChange==='function') ctx.onChange.set(sig,onChange); return this; }
  addSlider(label,sig,min,max,step,onChange){ return this._add('slider',label,sig,min,max,step,onChange); }
  addSelect(label,sig,options,onChange){ return this._add('select',label,sig,options.map(o=>Array.isArray(o)?o[0]:o),0,0,onChange); }
  addCheckbox(label,sig,onChange){ return this._add('check',label,sig,0,0,0,onChange); }
  addRangeSlider(label,sig,min,max,step,onChange){ return this._add('range',label,sig,min,max,step,onChange); }
  addButton(label,fn){ ctx.buttons[label]=fn; return this; } addText(){ return this; } addLabel(l){ this.sec=String(l||'Controls'); return this; } addSeparator(){ return this; } show(){ return this; } hide(){ return this; } createRow(){ return NOOP(); }
  randomizeAll(){ GUI.prototype.randomizeAll.call(this); } }
/* ---------- the panel (guspira) — controls are declared in each effect's schema; randomizeAll follows the GUI's list ---------- */
const NOOP=()=>{ const f=function(){ return P; }; const P=new Proxy(f,{get:(t,k)=>k==='then'?undefined:k===Symbol.toPrimitive?()=>'':k in t?t[k]:(t[k]=NOOP()),set:(t,k,v)=>{ t[k]=v; return true; }}); return P; };
const chain=o=>new Proxy(o,{get:(t,k)=>k in t||typeof k==='symbol'||k==='then'?t[k]:(t[k]=NOOP())});
class GUI{ constructor(){ this.ctrls=[]; this.sec='Controls'; ctx.gui=this; return chain(this); }
  _add(kind,label,sig,a,b,c,opts){ const ctl={kind,label,sig,a,b,c,opts:opts||{},sec:this.sec,randomizable:(opts||{}).randomizable!==false,el:NOOP()}; this.ctrls.push(ctl); return chain(ctl); }
  addSlider(label,sig,min,max,step,o){ return this._add('slider',label,sig,min,max,step,o); } addSelect(label,sig,options,o){ return this._add('select',label,sig,options,0,0,o); }
  addCheckbox(label,sig,o){ return this._add('check',label,sig,0,0,0,o); } addSegmented(label,sig,options,o){ return this._add('select',label,sig,options,0,0,o); } addColor(label,sig,o){ return this._add('color',label,sig,0,0,0,o); }
  addRangeSlider(label,sig,min,max,step,o){ return this._add('range',label,sig,min,max,step,o); } addButton(label,fn){ ctx.buttons[label]=fn; return chain({el:NOOP()}); }
  addSection(label){ this.sec=label; return chain({label}); } endSection(){ this.sec='Controls'; return this; } addSeparator(){} addText(){ return {set(){}}; } addMonitor(){ return {}; } addGraph(){ return {push(){}}; } into(sec){ if(sec&&sec.label) this.sec=sec.label; return this; } show(){} hide(){}
  randomizeAll(){ for(const c of this.ctrls){ if(!c.randomizable||!c.sig||!c.sig.set) continue; if(c.randomize){ c.randomize(); continue; }
      if(c.kind==='slider'){ const v=c.a+Math.random()*(c.b-c.a); c.sig.set(Math.round(v/c.c)*c.c); } else if(c.kind==='select'){ const o=Array.isArray(c.a)?c.a:Object.keys(c.a); c.sig.set(o[Math.floor(Math.random()*o.length)]); }
      else if(c.kind==='check') c.sig.set(Math.random()<.5); } } }
function createAutoChange({enabled,every,gui,min=5,max=60,ready=()=>true,onChange}={}){ let elapsed=0; const on=()=>enabled(); const restart=()=>{ elapsed=0; };
  ctx.randomizeFns.push(restart); if(gui){ gui.addCheckbox('Auto change',enabled,{randomizable:false}); gui.addSlider('Change every',every,min,max,1,{randomizable:false}); }
  return { restart, hold(s){ elapsed=Math.min(elapsed,every()-s); }, update(dt){ elapsed=on()&&!ctx.pointerHeld&&ready()?elapsed+dt:0; if(elapsed>=every()){ elapsed=0; (onChange||COMMON.randomize)(); } },
    get remaining(){ return on()?Math.max(0,every()-elapsed):Infinity; } }; }
/* ---------- the effect around a day ---------- */
const BLIT=()=>BLIT.p||(BLIT.p=frag(`uniform sampler2D uS; uniform float uE,uLin; void main(){ vec3 c=texture(uS,vUv).rgb; if(uLin>.5) c=mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c)); /* display-referred sketches (own tone/levels pass): back to linear for FX Lab's post */ /* a stray NaN/Inf would smear through bloom into black blocks */ c=mix(c,vec3(0.),vec3(any(isnan(c))||any(isinf(c)))); o=vec4(min(c*uE,vec3(64.)),1.); }`));
function dayEffect(def){ const fx={ id:def.id, name:def.name, tag:def.tag, blurb:def.blurb, schema:def.schema, presets:def.presets||{}, postDefaults:{tonemap:'AgX',bloom:.05,bloomThresh:1.2,vignette:.25,grain:.02,rays:0,...(def.postDefaults||{})},
  init(){ this.ctx=null; },
  _start(P,w,h){ const c=this.ctx={base:def.base,P,sets:[],sigKey:new Map(),last:{},lastS:{},panelKeys:Object.fromEntries(Object.entries(this.defs||{}).map(([k,d])=>[k,d.type])),changed:new Set(),frameFn:null,resizeFns:[],randomizeFns:[],pauseFns:[],keys:{},buttons:{},time:0,size:[w,h],seed:String(P.seed??1),pointerHeld:false,listeners:[]};
    ctx=c; CVA.ctx=c; const canvas=document.querySelector('canvas');
    c.domElement={ addEventListener:(t,f,o)=>{ const g=e=>{ if(CVA.ctx===c) f(e); }; c.listeners.push([t,g,o]); canvas.addEventListener(t,g,o); }, removeEventListener(){}, getBoundingClientRect:()=>canvas.getBoundingClientRect(),
      get clientWidth(){ return canvas.clientWidth; }, get clientHeight(){ return canvas.clientHeight; }, style:canvas.style, setPointerCapture:i=>{ try{ canvas.setPointerCapture(i); }catch(e){} }, releasePointerCapture(){}, ownerDocument:document, focus(){}, width:w, height:h };
    c.domElement.ownerDocument=document; c.domElement.getRootNode=()=>document; c.cameras=[]; c.frame=0; c.renderer=new CVA.Renderer({domElement:c.domElement}); c.renderer.setSize(w,h); c.camera=COMMON.getCamera(); c.controls=null;
    window.addEventListener('keydown',c.onKey=e=>{ if(CVA.ctx!==c||/INPUT|SELECT|TEXTAREA/.test((e.target||{}).tagName||'')) return; const f=c.keys[e.code]; if(f){ f(e); } });
    c.ready=Promise.resolve().then(()=>def.factory()).then(()=>{ c.started=true; },e=>{ console.error(e); c.error=String(e&&e.stack||e); }); },
  update(dt,t,P){ this.dt=Math.max(0,Math.min(dt,.1)); this.P=P; },
  render(out,P,t){ const w=out.w, h=out.h; if(!this.ctx) this._start(P,w,h); const c=this.ctx; ctx=c; CVA.ctx=c; c.P=P;
    if(c.size[0]!==w||c.size[1]!==h){ c.size=[w,h]; c.domElement.width=w; c.domElement.height=h; c.cameras.forEach(cam=>updateCamera(cam,w,h)); c.renderer.setSize(w,h); c.resizeFns.forEach(f=>f(w,h,1)); }
    if(!c.screen||c.screen.w!==w||c.screen.h!==h){ c.screen&&c.screen.dispose(); c.screen=BRW.rt(w,h); }
    if(c.sets.length) syncParams(c);
    if(c.started&&c.frameFn){ c.time+=this.dt||0; c.dtNow=this.dt||0; try{ c.frameFn({time:c.time,dt:this.dt||0,frame:c.frame++}); }catch(e){ console.error(e); c.error=String(e&&e.stack||e); } }
    const src=c.pipeline&&c.pipeline.output?CVA.glTex(c.pipeline.output):c.screen.tex; pass(BLIT(),{uS:{tex:src},uE:c.pipeline?c.pipeline.exposure:1,uLin:def.displayReferred?1:0},out); },
  pointer(e,P){ const c=this.ctx; if(c) c.pointerHeld=true; }, // the day's own OrbitControls listen on the canvas
  pointerUp(){ if(this.ctx) this.ctx.pointerHeld=false; },
  build(P){ const c=this.ctx; if(c&&def.restart) def.restart(c); },
  dispose(){}, hud(){ const c=this.ctx; return c&&c.error?('error: '+c.error.split('\n')[0]):c&&c.started?(def.hud?def.hud(c):''):'loading…'; } };
  return fx; }
// The day's page furniture (status pills, overlays, #ids it looks up) goes into a hidden box, not over FX Lab.
const hiddenBox=()=>{ let b=document.getElementById('cva-hidden'); if(!b){ b=document.createElement('div'); b.id='cva-hidden'; b.style.display='none'; document.body.appendChild(b); } return b; };
const stubs=new Map(); const stubEl=sel=>{ if(!stubs.has(sel)){ const e=document.createElement(/canvas/i.test(sel)?'canvas':'div'); if(!/canvas/i.test(sel)){ const a=document.createElement('span'), b=document.createElement('span'); a.appendChild(b); e.appendChild(a); e.appendChild(document.createElement('span')); } hiddenBox().appendChild(e); stubs.set(sel,e); } return stubs.get(sel); };
const doc=new Proxy(document,{get:(t,k)=>{ if(k==='body'||k==='documentElement') return hiddenBox(); if(k==='baseURI') return ctx&&ctx.base?new URL(ctx.base,t.baseURI).href:t.baseURI; const gate=sel=>/^#(start-pick|loading|start|intro)$/.test(sel); // optional start screens: absent, so the day goes straight in
  if(k==='querySelector') return sel=>gate(sel)?null:stubEl(sel); if(k==='getElementById') return id=>gate('#'+id)?null:stubEl('#'+id);
  if(k==='querySelectorAll'||k==='getElementsByClassName'||k==='getElementsByTagName') return sel=>new Proxy([],{get:(t,i)=>typeof i==='string'&&/^\d+$/.test(i)?stubEl(sel+'['+i+']'):t[i]}); const v=t[k]; return typeof v==='function'?v.bind(t):v; }});
// images a sketch loads by a page-relative src: resolved against the day's folder, as on its own page
class DayImage extends Image{ set src(v){ super.src=new URL(v,doc.baseURI).href; } get src(){ return super.src; } }
globalThis.__CVLIB={THREE:T,COMMON,GUSPIRA:{GUI},GUI26,PIPE:{makePipeline,studio,createAutoChange}};
return {doc,DayImage,makePipeline,studio,COMMON,GUI,signal,createAutoChange,Controls,dayEffect,get ctx(){ return ctx; }};
})();
