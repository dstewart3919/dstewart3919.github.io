/* =====================================================================
   v19 — integration features + two Object FX
   CREDITS: in-page licences / attribution panel (also reachable from embed mode).
   IMPORT: drop or paste a three.quarks export (three.js ObjectLoader JSON, as saved by three.quarks-editor /
     QuarksUtil) or a three-nebula designer JSON (System.fromJSON format); image files dropped with it are
     matched to the JSON's texture paths by file name; data-URI images load directly.
   EMBED: ?embed=1&p=<settings>#effect shows one effect full-window with no UI — for an <iframe> in an app.
   Petrify, Void Corruption: objectFX full-body effects.
   ===================================================================== */
const CREDITS=[
  ['Code & data ported (licensed)',[
    ['jbouny/fft-ocean','MIT © 2014 Jérémy Bouny (after David Li\'s WebGL waves and Aleksandr Albert\'s three.js port)','https://github.com/jbouny/fft-ocean','FFT Ocean: spectrum, phase, Stockham FFT, normal and ocean shading shaders.'],
    ['pmndrs/postprocessing','Zlib © 2015 Raoul van Rüschen — altered source (GLSL ES 3, combined into one pass)','https://github.com/pmndrs/postprocessing','Camera FX: glitch (and its update schedule), chromatic aberration, lens distortion, pixelation, bokeh, ASCII, dot screen, scanlines, grid, noise, sepia, colour depth, vignette and overlay/screen blend functions.'],
    ['PavelDoGreat/WebGL-Fluid-Simulation','MIT © 2017 Pavel Dobryakov','https://github.com/PavelDoGreat/WebGL-Fluid-Simulation','Ink Fluid: splat, curl, vorticity, divergence, pressure, gradient-subtract, advection, display shading and sunrays shaders; colour and burst logic.'],
    ['A Reconstruction Filter for Plausible Motion Blur','McGuire, Hennessy, Bukowski & Osman, I3D 2012 (technique; as used in NVIDIA GameWorks MotionBlurAdvanced)','https://casual-effects.com/research/McGuire2012Blur/index.html','Motion Blur Reconstruction: TileMax / NeighborMax / reconstruction gather, implemented from the paper.'],
    ['three.quarks + three.quarks-editor','MIT © 2019 Forrest Sun','https://github.com/Alchemist0823/three.quarks','Particle runtime, JSON exports, editor templates, texture atlases (texture1/texture2, circle, bubble, trail, leaf).'],
    ['@newkrok/three-particles v3.0.0','MIT © 2021 Istvan Krisztian Somoracz','https://github.com/NewKrok/three-particles','Particle runtime semantics re-implemented natively (emission, bursts, shapes, curves, noise, forces, collisions, sub-emitters, trails, ribbons, mesh particles, GPU path), the 53 example configs and their 31 textures.'],
    ['Effekseer runtime & renderers','MIT © 2011 Effekseer Project','https://github.com/effekseer/Effekseer','.efkefc loader, instance/group runtime, easing/FCurve/force-field/curl-noise code and the sprite/ribbon/ring/track/model renderers ported to JS; built-in GL ES3 shaders used as shipped; material shaders generated with Effekseer\'s GLSL material compiler; procedural meshes generated with its ProceduralModelGenerator.'],
    ['Effekseer sample effects','MIT © Effekseer Project (ResourceData samples incl. Tktk03 by tktk, Hanmado01 by hanmado)','https://github.com/effekseer/ResourceData','15 sample effects (Laser01–03, Turbulence, Fireworks, Aura01, Barrior01–03, ForceFieldTornado, ProceduralPudding, Light, ToonHit, ToonWater, hit_hanmado_0409) with their textures, models and materials.'],
    ['NVIDIA GameWorks Graphics Samples — Compute Particles','BSD-3 © 2014-2015 NVIDIA CORPORATION. This software contains source code provided by NVIDIA Corporation.','https://github.com/NVIDIAGameWorks/GraphicsSamples','NV Compute Particles (fBm noise / attractor update + point render, via vfx-rack tunings)'],
    ['tsParticles presets','MIT © Matteo Bruni','https://github.com/tsparticles/tsparticles','Particle Backdrops (links, triangles, stars, bubbles, big circles, sea anemone presets re-implemented)'],
    ['dstewart3919/vfx-rack','© dstewart3919 (companion project)','https://github.com/dstewart3919/vfx-rack','The Sand Storm three-particles config, the Effekseer sample files it bundles, plus its survey of the nebula / quarks / Effekseer / tsParticles / NVIDIA examples.'],
    ['three-nebula','MIT © 2018 a-jie & rohan-deshpande','https://github.com/creativelifeform/three-nebula','Particle engine semantics, JSON presets, dot / snow / glow sprites, circle_01, examples and experiments.'],
    ['three.js GPGPU examples','MIT © 2010–2026 three.js authors','https://github.com/mrdoob/three.js','Birds, protoplanets, waves, water (GPUComputationRenderer technique).'],
    ['mapbox/webgl-wind','ISC © 2016 Mapbox','https://github.com/mapbox/webgl-wind','Wind particle advection and the wind field data.'],
    ['schteppe/gpu-physics.js','MIT © Stefan Hedman','https://github.com/schteppe/gpu-physics.js','GPU rigid-body physics, including the hollow-box bodies of demos/boxes.html.'],
    ['Photons 2','MIT © 2023 Mark Kellogg','https://github.com/mkkellogg/Photons2','Particle runtime semantics, graveyard torch / flamethrowers / knight demos, base_flame and bright_flame atlases, ember sprite.'],
    ['Web Effects pack (soft-body drop, silk cocoons)','Your own three.js pack — ported natively to WebGL2','','Position-based soft body (Müller 2005 shape matching, Müller 2016 rotation extraction, cohesion, volume, plasticity), SDF colliders, shell fur / fibres / silk threads, zip writer.'],
    ['dgreenheck/threejs-particle-fluids','MIT © 2026 Daniel Greenheck','https://github.com/dgreenheck/threejs-particle-fluids','Fluid surface renderer (simulation rewritten for WebGL2).']]],
  ['Art assets',[
    ['Kenney Particle Pack','CC0 (public domain) — Kenney, kenney.nl','https://kenney.nl/assets/particle-pack','80 particle sprites in the Sprite Library.'],
    ['"Bridge2" cube map','CC BY 3.0 — Emil Persson (Humus)','https://www.humus.name/index.php?page=Textures','The "Bridge photo" sky; converted to an equirectangular map and downscaled.'],
    ['Suzanne','Blender Foundation model; glTF by Norbert Nopper (VKTS), via the three-nebula sandbox','https://github.com/creativelifeform/three-nebula','Mesh-particle model.']]],
  ['Techniques (our own implementations)',[
    ['NVIDIA GPU Gems 1–3','Free online books','https://developer.nvidia.com/gpugems/gpugems/contributors','Fluids (ch.38, GG3 ch.30), light shafts (GG3 ch.13), sky (GG2 ch.16), water (ch.1, ch.2), shadows (ch.11), motion blur (GG3 ch.27), refraction (GG2 ch.19).'],
    ['NVIDIA SDK / GameWorks samples','Techniques re-implemented, no NVIDIA code','https://developer.nvidia.com/','Smoke in a Box, Volumetric Particle Shadows, Opacity Mapping, Soft Particles, Lightning, Volumetric Lighting, HBAO+, PCSS, FlameWorks.'],
    ['World Bending references','Techniques studied, no code copied','https://github.com/bryce-evans/webgl-portals','Portal-face cubes (bryce-evans/webgl-portals), stencil cubes (Alan Zucconi), Viewfinder frustum cut-and-paste (ishamf), recursive portals and oblique clipping (torinmr, JMit-dev/GL_Portal).'],
    ['Spore (Codevember 2026 #16)','Inspiration only — nothing copied (the codevember-2026 repo is MIT © Jaume Sanchez)','https://github.com/spite/codevember-2026','Spore Colony.'],
    ['Burrow (Codevember 2026 #27) by Jaume Sanchez Elias','MIT © 2026 Jaume Sanchez — volume bake (volume.js) and glass passes (glass.js) ported verbatim','https://github.com/spite/codevember-2026/tree/main/27','Burrow; the dust motes in Volumetric Spotlight; the AgX tone-map fit.'],
    ['Bolt (Codevember 2026 #21) by Jaume Sanchez Elias','MIT © 2026 Jaume Sanchez — shapes, figure growth (space colonisation), glass / bolt / caustics shaders and strike logic ported verbatim','https://github.com/spite/codevember-2026/tree/main/21','Bolt — Lightning Strike in Glass.'],
    ['Shatter (Codevember 2026 #2) by Jaume Sanchez Elias','MIT © 2026 Jaume Sanchez — tearing (fruit.js), shapes, subjects and materials (incl. thin-film interference) ported as written onto FX Lab\'s CVK mesh renderer','https://github.com/spite/codevember-2026/tree/main/2','Shatter — High-Speed Burst.'],
    ['Bolt sounds (freesound.org, CC0)','CC0 — "Thunderstorm lightning strike" by foad, "Closeup Thunder Strike 01" by loganzsound, "Thunder Clap And Rumble #9" by Kinoton, "S16-18 Tesla coil sparking and humming" by craigsmith, "ELECTRIC_ZAP_001.wav" by JoelAudio, "ice grinding cracking freezing designed.wav" by kyles, "Ice Crack 1" by j_p_higgins (as cut by J. Sanchez)','https://freesound.org','Bolt charge hum, crack, rumble, zaps, crackle and ticks.'],
    ['Burrow sounds (freesound.org, CC0)','CC0 — "Hot Bubbling Mud" by Breviceps, "Lava Loop 1/2" by Fission9, "ShovelSizzle8_mod" by rabban625, "Bread Crackling Cooling" by Erbsland-Music, "Bread is singing out of the bread oven" by Sacha.Julien (as cut by J. Sanchez)','https://freesound.org','Burrow pour, sizzle and cooling sounds.']]]];
function fxModal(id,title,html){ let m=document.getElementById(id); if(!m){ m=document.createElement('div'); m.id=id; m.className='fxm'; m.innerHTML=`<div class="box"><h3></h3><div class="body"></div><div class="btns"><button class="btn" data-x>Close</button></div></div>`;
    m.onclick=e=>{ if(e.target===m||e.target.hasAttribute('data-x')) m.hidden=true; }; document.body.append(m); }
  m.querySelector('h3').textContent=title; m.querySelector('.body').innerHTML=html; m.hidden=false; return m; }
{ const st=document.createElement('style'); st.textContent=`.fxm{position:fixed;inset:0;z-index:11;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;padding:16px}
.fxm[hidden]{display:none}.fxm .box{background:#111218;border:1px solid var(--line);border-radius:12px;padding:16px;width:min(620px,100%);max-height:86vh;overflow:auto;font:13px Inter,system-ui,sans-serif;color:#d8dbe2}
.fxm h3{margin:0 0 8px}.fxm h4{margin:14px 0 4px;color:var(--acc);font-size:12px;text-transform:uppercase;letter-spacing:.06em}.fxm .cr{margin:6px 0}.fxm .cr b{color:#fff}.fxm .cr small{color:var(--mut);display:block}
.fxm a{color:#8fc8ff}.fxm textarea{width:100%;min-height:120px;background:#0a0b10;color:#cfd3dc;border:1px solid var(--line);border-radius:8px;font:11px 'JetBrains Mono',monospace;padding:8px;box-sizing:border-box}
.fxm .btns{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}.fxm .log{white-space:pre-line;color:var(--mut);font:11px 'JetBrains Mono',monospace;margin-top:8px}
.embed #top,.embed #panel,.embed #toggle,.embed #hud{display:none!important}.embed body canvas,.embed canvas{width:100%!important;right:0!important}
#credLink{position:fixed;left:8px;bottom:6px;z-index:5;font:10px Inter,system-ui,sans-serif;color:rgba(255,255,255,.45);background:none;border:0;cursor:pointer;display:none}.embed #credLink{display:block}`; document.head.append(st); }
function openCredits(){ fxModal('credits','Credits & licences',CREDITS.map(([h,L])=>`<h4>${h}</h4>`+L.map(([n,l,u,w])=>`<div class="cr"><b>${n}</b> — ${l}${u?` · <a href="${u}" target="_blank" rel="noopener">source</a>`:''}<small>${w}</small></div>`).join('')).join('')
  +`<p class="cr"><small>Everything else in FX Lab is original code. Libraries were ported natively to WebGL2; no third-party runtime is loaded.</small></p>`); }
{ const b=document.createElement('button'); b.id='credLink'; b.textContent='credits'; b.onclick=openCredits; document.body.append(b); }

/* ---------- embed: one effect, full window, no UI ---------- */
const b64u={ enc:s=>btoa(unescape(encodeURIComponent(s))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''), dec:s=>decodeURIComponent(escape(atob(s.replace(/-/g,'+').replace(/_/g,'/')))) };
function embedQuery(){ const S=state[cur.id], D=freshState(cur), diff=(a,b)=>Object.fromEntries(Object.entries(a).filter(([k,v])=>JSON.stringify(v)!==JSON.stringify(b[k]))), fx=diff(S.fx,D.fx), post=diff(S.post,D.post);
  return 'embed=1'+(Object.keys(fx).length||Object.keys(post).length?'&p='+b64u.enc(JSON.stringify({fx,post})):''); }
function openEmbed(){ const q=embedQuery(), url=location.origin+location.pathname+'?'+q+'#'+cur.id, rel='index.html?'+q+'#'+cur.id;
  const m=fxModal('embedm','Embed this effect',`<p class="cr"><small>Shows <b>${cur.name}</b> full-window with your current settings and no UI (drag / zoom still work). Host this page next to your app and point an iframe at it, or open the link.</small></p>
    <h4>iframe</h4><textarea id="emIf" spellcheck="false"></textarea><h4>Link</h4><textarea id="emUrl" spellcheck="false" style="min-height:60px"></textarea>
    <div class="btns"><button class="btn" id="emCopy">Copy iframe</button><button class="btn" id="emOpen">Open preview</button></div><div class="log" id="emLog"></div>`);
  m.querySelector('#emIf').value=`<iframe src="${rel}" style="width:100%;aspect-ratio:16/9;border:0" allow="fullscreen" title="${cur.name}"></iframe>`; m.querySelector('#emUrl').value=url;
  m.querySelector('#emCopy').onclick=async()=>{ try{ await navigator.clipboard.writeText(m.querySelector('#emIf').value); m.querySelector('#emLog').textContent='Copied.'; }catch(e){ m.querySelector('#emIf').select(); } };
  m.querySelector('#emOpen').onclick=()=>window.open(url,'_blank'); }
function applyEmbed(){ document.documentElement.classList.add('embed'); state[cur.id]=freshState(cur); try{ const p=new URLSearchParams(location.search).get('p'); if(p){ const j=JSON.parse(b64u.dec(p)); merge(state[cur.id].fx,j.fx,cur.defs); merge(state[cur.id].post,j.post,POST.defs); } }catch(e){ console.warn('embed settings',e); } }

/* ---------- import: three.quarks / three-nebula JSON + dropped images ---------- */
const IMPORT={files:{},quarks:null,nebula:null,qInfo:'',nInfo:'',seq:0};
const impTex=(key,src)=>{ const n='imp_'+key; if(SPRITE_TEX[n]!==src){ SPRITE_TEX[n]=src; if(QKR.tex) delete QKR.tex[n]; } return n; };
const baseName=u=>String(u||'').split(/[\\/]/).pop().split('?')[0];
/* three.js ObjectLoader JSON → the QK loader's {object, materials{uuid:{tex,blend}}, geometries{uuid:spec}} */
function convQuarks(j){ const miss=new Set(), imgs={}, texs={}, mats={}, geos={};
  (j.images||[]).forEach(im=>{ let u=im.url; if(Array.isArray(u)) u=u[0]; if(u&&typeof u==='object') u=u.url||''; u=String(u||'');
    const src=u.startsWith('data:')?u:IMPORT.files[baseName(u).toLowerCase()]; if(src) imgs[im.uuid]=impTex(im.uuid,src); else miss.add(baseName(u)||'(embedded pixel data)'); });
  (j.textures||[]).forEach(t=>texs[t.uuid]=imgs[t.image]);
  (j.materials||[]).forEach(m=>{ mats[m.uuid]={tex:texs[m.map]||'glow',blend:m.blending===2?2:m.transparent===false&&!m.map?0:1,colorAlpha:false}; });
  (j.geometries||[]).forEach(g=>{ if(/Plane|Sphere|Box/.test(g.type)) geos[g.uuid]=g; else if(g.data&&g.data.attributes&&g.data.attributes.position&&g.data.attributes.position.array){ const A=g.data.attributes;
      geos[g.uuid]={type:'Mesh',key:'imp'+g.uuid,pos:A.position.array,nor:A.normal?A.normal.array:A.position.array.map((v,i)=>i%3===1?1:0),uv:A.uv?A.uv.array:new Array(A.position.array.length/3*2).fill(0),index:g.data.index?g.data.index.array:[...Array(A.position.array.length/3).keys()]}; } });
  const w=QK.load({object:j.object,materials:mats,geometries:geos}); return {w,miss:[...miss],n:w.systems.length}; }
function nebTexOf(t){ t=String(t||''); if(t.startsWith('data:')) return {sprite:impTex('n'+(IMPORT.seq++),t)}; const b=baseName(t).toLowerCase(), m={'dot.png':'dot','snow.png':'snow','glow.png':'glow','circle_01.png':'k:circle_01'};
  if(IMPORT.files[b]) return {sprite:impTex('f_'+b,IMPORT.files[b])}; if(m[b]) return {sprite:m[b]}; const k=b.replace(/\.(png|jpe?g|webp)$/,''); if(KENNEY_NAMES.includes(k)) return {sprite:'k:'+k}; if(t) IMPORT.nMiss.add(b||t); return {sprite:'dot'}; }
function importText(txt,name){ let j; try{ j=JSON.parse(txt); }catch(e){ return 'Not valid JSON'+(name?' ('+name+')':'')+': '+e.message; }
  if(j&&j.object&&(JSON.stringify(j.object).includes('"ps"'))){ IMPORT.quarks=j; IMPORT.qName=name||j.object.name||'pasted JSON'; location.hash='import_quarks'; if(cur.id==='import_quarks') cur.build(state[cur.id].fx); return 'three.quarks export loaded: '+IMPORT.qName+' — '+(IMPORT.qInfo||''); }
  if(j&&Array.isArray(j.emitters)){ IMPORT.nebula=j; IMPORT.nName=name||'pasted JSON'; location.hash='import_nebula'; if(cur.id==='import_nebula') cur.build(state[cur.id].fx); return 'three-nebula JSON loaded: '+IMPORT.nName+' — '+j.emitters.length+' emitter(s)'; }
  return 'Unrecognised JSON: expected a three.quarks export (object with ParticleEmitter "ps") or a three-nebula preset ("emitters" array).'; }
async function importFiles(list){ const out=[], jsons=[]; for(const f of list){ if(/^image\//.test(f.type)||/\.(png|jpe?g|webp|gif)$/i.test(f.name)){ IMPORT.files[f.name.toLowerCase()]=await new Promise(r=>{ const fr=new FileReader(); fr.onload=()=>r(fr.result); fr.readAsDataURL(f); }); out.push('image: '+f.name); } else jsons.push(f); }
  for(const f of jsons) out.push(importText(await f.text(),f.name)); if(!jsons.length&&out.length){ out.push('Images stored — they are matched by file name the next time JSON loads.'); if(/^import_/.test(cur.id)) cur.build(state[cur.id].fx); } return out.join('\n'); }
function openImport(){ const m=fxModal('importm','Import particle JSON',`<p class="cr"><small>Paste or choose a <b>three.quarks</b> export (three.quarks-editor / QuarksUtil JSON) or a <b>three-nebula</b> preset (the Nebula designer's JSON). Add the image files it references — they are matched by file name; images embedded as data URIs load directly. You can also drop files anywhere on the page.</small></p>
    <textarea id="imTa" spellcheck="false" placeholder='{"object": … } or {"emitters": [ … ]}'></textarea><div class="btns"><button class="btn" id="imLoad">Load pasted JSON</button><label class="btn" style="cursor:pointer">Choose files…<input id="imF" type="file" multiple accept=".json,image/*" hidden></label></div><div class="log" id="imLog"></div>`);
  const log=m.querySelector('#imLog'); m.querySelector('#imLoad').onclick=()=>{ const t=m.querySelector('#imTa').value.trim(); log.textContent=t?importText(t):'Paste some JSON first.'; };
  m.querySelector('#imF').onchange=async e=>{ log.textContent=await importFiles([...e.target.files]); }; }
addEventListener('dragover',e=>{ if(e.dataTransfer&&[...e.dataTransfer.types].includes('Files')) e.preventDefault(); });
addEventListener('drop',async e=>{ if(!e.dataTransfer||!e.dataTransfer.files.length) return; e.preventDefault(); const r=await importFiles([...e.dataTransfer.files]); fxModal('importm','Import particle JSON','<div class="log">'+r.replace(/</g,'&lt;')+'</div>'); });

const ImportQuarks=quarksFX({ id:'import_quarks', name:'Import: three.quarks JSON', tag:'drop / paste an export',
  blurb:'Loads any three.quarks export into the lab — the JSON saved by three.quarks-editor or QuarksUtil (three.js ObjectLoader format) — with its textures if you drop the image files alongside (or they are embedded). Use "Import JSON…" below, or drop files anywhere. Until you load one, the AcidBoiling demo is shown.',
  make:(P,self)=>{ if(!IMPORT.quarks){ self.info='demo: AcidBoiling.json — import your own with "Import JSON…"'; return QK.load(QK_DATA.acid); }
    try{ const r=convQuarks(IMPORT.quarks); IMPORT.qInfo=r.n+' system(s)'+(r.miss.length?' · missing images (drawn as glow): '+r.miss.join(', '):''); self.info=IMPORT.qName+' · '+IMPORT.qInfo; return r.w; }
    catch(e){ self.info='load failed: '+e.message; IMPORT.qInfo=self.info; return QK.load(QK_DATA.acid); } },
  restart:0, camDist:3, camHeight:1.2, target:[0,.3,0], groundY:-.1, bgTop:'#0b0e16', bgBottom:'#1b1f2a', ground:'#22252c' });
ImportQuarks.buttons=[['Import JSON…',openImport]]; ImportQuarks.hud=function(){ return this.info||''; };
const ImportNebula=nebulaFX({ id:'import_nebula', name:'Import: Nebula JSON', tag:'drop / paste a preset',
  blurb:'Loads a three-nebula preset — the JSON the Nebula designer exports, read with System.fromJSON semantics — including its BodySprite textures when you drop the images with it (Kenney sprite file names resolve to the built-in library automatically). Until you load one, the EmitterBehaviors preset is shown.',
  build:(P,self)=>{ IMPORT.nMiss=new Set(); if(!IMPORT.nebula){ self.info='demo: EmitterBehaviors preset — import your own with "Import JSON…"'; return NEB.fromJSON(NEB_JSON_FLOWER,nebTex); }
    try{ const s=NEB.fromJSON(IMPORT.nebula,nebTexOf); self.info=IMPORT.nName+' · '+IMPORT.nebula.emitters.length+' emitter(s)'+(IMPORT.nMiss.size?' · missing textures (dot used): '+[...IMPORT.nMiss].join(', '):''); return s; }
    catch(e){ self.info='load failed: '+e.message; return NEB.fromJSON(NEB_JSON_FLOWER,nebTex); } },
  camDist:3, camHeight:.3, orbit:0, autoOrbit:.04, target:[0,0,0], groundY:-30, bgTop:'#000000', bgBottom:'#04040c', post:{bloom:1,bloomThresh:.5} });
ImportNebula.buttons=[['Import JSON…',openImport]]; ImportNebula.hud=function(){ return this.info||''; };

/* ---------- Object FX: Petrify ---------- */
const OBJ_VOR2=`vec2 vor2(vec3 p,out float id){ vec3 ip=floor(p), fp=fract(p); float d1=9., d2=9.; id=0.;
    for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec3 g=vec3(x,y,z), r=g+h3(ip.x+g.x,ip.y+g.y,ip.z+g.z)-fp; float d=dot(r,r); if(d<d1){ d2=d1; d1=d; id=hash(ip+g+3.3); } else if(d<d2) d2=d; }
    return vec2(sqrt(d1),sqrt(d2)); }`;
const Petrify = objectFX({ id:'petrify', name:'Petrify', tag:'Turn to stone · crack & crumble',
  blurb:'Stone creeps up the subject from the feet — a crusted advancing front with a faint magical glow, cracked granite with lichen behind it — then the statue fractures along Voronoi cracks and crumbles away chunk by chunk from the top, kicking up dust and leaving rubble on the floor. Drag to orbit.',
  fieldName:'Petrify',
  field:{ anim:{v:'Loop',options:['Loop','Manual'],label:'Animation'}, animSpeed:[.6,.05,3,.01,'Speed'], progress:[.5,0,1,.005,'Progress (manual)'],
    shatter:[1,0,1,.01,'Crumble at end'], chunk:[3.2,1,8,.05,'Chunk size'], crackI:[1,0,3,.05,'Cracks'], lichen:[.5,0,1,.01,'Lichen'], dust:[1,0,3,.05,'Dust'], frontI:[1,0,4,.05,'Front glow'],
    stone:'#9a958c', stoneDark:'#4a4741', moss:'#5a6a3a', glowCol:'#ffd890' },
  glsl:OBJX+OBJ_VOR2+`uniform float uCov,uShat,uCh,uCrI,uLich,uDust,uFrI; uniform vec3 uStone,uStoneD,uMoss,uGlowC,uBase;
    float stoneF(vec3 q){ return uCov*1.25-wy(q)-fbm(q*2.,3)*.18+.08; }
    bool keep(vec3 q){ if(uShat<=0.) return true; float id; vor2(q*uCh,id); return id>uShat*(.55+.75*wy(q))-.05; }
    vec4 shadeHit(vec3 p,vec3 q,vec3 n,vec3 rd){ float f=stoneF(q), cov=smoothstep(0.,.035,f), dif=max(dot(n,uLight),0.)*.8+.12;
      float id; vec2 v=vor2(q*uCh,id); float crack=1.-smoothstep(0.,.05,v.y-v.x); float id2; vec2 v2=vor2(q*uCh*3.1+7.,id2); crack=max(crack,(1.-smoothstep(0.,.035,v2.y-v2.x))*.6);
      float g=fbm(q*9.,4), spk=hash(floor(q*140.)), ao=.6+.4*smoothstep(-.3,.3,n.y);
      vec3 st=mix(uStoneD,uStone,g)*(.85+.3*spk); st=mix(st,uMoss,smoothstep(.62,.75,fbm(q*3.+5.,3))*smoothstep(-.2,.6,n.y)*uLich);
      st*=1.-crack*uCrI*.75*smoothstep(.0,.25,f);
      vec3 col=mix(uBase*dif,st*dif*ao,cov);
      float fr=exp(-pow(f/.035,2.)); col=mix(col,uStoneD*dif*1.1,fr*.6)+uGlowC*fr*uFrI*.5*(.6+.4*noise(q*20.+uTime));
      return vec4(col,1.); }
    #define GROUND
    vec3 ground(vec3 c,vec3 g){ float r=length(g.xz), R=(.35+uShat*.9)*uScale, id; vec2 v=vor2(vec3(g.xz*11.,0.),id);
      float peb=smoothstep(.34,.18,v.x)*step(.35,id)*smoothstep(R,R*.25,r+noise(vec3(g.xz*3.,1.))*.25)*min(uShat*2.,1.);
      float stain=smoothstep(.9*uScale,.2,r)*uCov*.35; c=mix(c,c*.7+uStoneD*.15,stain);
      return mix(c*(1.-.5*smoothstep(R*1.1,0.,r)*min(uShat*2.,1.)),mix(uStoneD,uStone,id)*(.5+.5*smoothstep(.34,.1,v.x)),peb); }
    vec3 postFX(vec3 c,vec3 ro,vec3 rd,float tH,vec2 uv){ float pulse=uShat*(1.-uShat)*4.*uDust; if(pulse<=.01) return c;
      vec3 ce=vec3(0.,1.,0.); float R=1.4*uScale+.9; vec3 oc=ro-ce; float b=dot(oc,rd), h=b*b-dot(oc,oc)+R*R; if(h<0.) return c;
      float t0=max(-b-sqrt(h),0.), t1=min(-b+sqrt(h),tH), dt=(t1-t0)/18., t=t0+dt*hash(vec3(gl_FragCoord.xy,4.)); float T=1.; vec3 acc=vec3(0.);
      for(int i=0;i<18;i++){ vec3 p=ro+rd*t; float d=max(sdObj(p),0.), nz=fbm(vec3(p.x*2.,p.y*1.6+uTime*.35,p.z*2.),3);
        float den=smoothstep(.9,.0,d)*max(nz-.42,0.)*pulse*2.2*smoothstep(-.1,.6,p.y); acc+=mix(uStoneD,uStone,.6)*den*dt*T*.9; T*=exp(-den*dt*1.4); t+=dt; }
      return c*T+acc; }`,
  uniforms:(P,t)=>{ const s=loopS(t,P); let cov,sh;
    if(P.anim==='Loop'){ cov=Math.min(1,s/.42); sh=Math.max(0,Math.min(1,(s-.58)/.32)); if(s>.94){ cov=0; sh=0; } }
    else { cov=Math.min(1,s/.6); sh=Math.max(0,(s-.68)/.32); }
    return {uCov:cov,uShat:sh*P.shatter,uCh:P.chunk,uCrI:P.crackI,uLich:P.lichen,uDust:P.dust,uFrI:P.frontI,uStone:hex2lin(P.stone),uStoneD:hex2lin(P.stoneDark),uMoss:hex2lin(P.moss),uGlowC:hex2lin(P.glowCol)}; },
  defaults:{base:'#b08a6a',spin:.1,ground:'#1c1a17',bgTop:'#0c0b0a',bgBottom:'#1e1b18'},
  postDefaults:{bloom:.5,bloomThresh:1},
  presets:{ 'Petrify':{}, 'Medusa gaze':{glowCol:'#7aff9a',frontI:2.5,moss:'#3a5a2a',lichen:.8}, 'Statue (no crumble)':{shatter:0,lichen:.7}, 'Marble':{stone:'#e8e4dc',stoneDark:'#a8a49c',lichen:0,crackI:.4},
    'Obsidian':{stone:'#2a2630',stoneDark:'#08070a',lichen:0,glowCol:'#c070ff',frontI:2}, 'Crumbling crate':{shape:'Crate',chunk:2.2}, 'Sandstone orb':{shape:'Orb',stone:'#d0a878',stoneDark:'#8a6440',lichen:0} } });

/* ---------- Object FX: Void Corruption ---------- */
const VoidCorrupt = objectFX({ id:'void', name:'Void Corruption', tag:'Shadow corruption · veins, smoke, erosion',
  blurb:'A void infection blooms from the chest: glowing veins race ahead of the front, the skin behind it turns to glossy black obsidian with pulsing violet cracks and a rim of light, dark smoke and motes bleed off the body, the ground pools into a void with radiating cracks — and at full corruption the body erodes into holes edged with void-fire. Drag to orbit.',
  fieldName:'Void',
  field:{ anim:{v:'Loop',options:['Loop','Manual'],label:'Animation'}, animSpeed:[.55,.05,3,.01,'Speed'], progress:[.7,0,1,.005,'Progress (manual)'],
    erode:[.35,0,.7,.01,'Erosion at end'], veinScale:[3,.5,8,.05,'Vein scale'], veins:[1,0,3,.05,'Vein glow'], smoke:[1,0,3,.05,'Smoke'], motes:[1,0,3,.05,'Motes'],
    voidCol:'#07040c', glow:'#9a3cff', hot:'#ff6ae6' },
  glsl:OBJX+`uniform float uCov,uEat,uNS,uVein,uSmk,uMote; uniform vec3 uVoid,uGl,uHot,uBase;
    float corrF(vec3 q){ return uCov*2.1-.15-length(q-vec3(0.,.12,.1))-fbm(q*3.,3)*.4; }
    float ridge(vec3 p){ return pow(1.-abs(noise(p)*2.-1.),9.); }
    float eatA(float f){ return uEat*smoothstep(.25,.9,f); }
    bool keep(vec3 q){ return uEat<=0.||fbm(q*uNS*.8+5.,4)>eatA(corrF(q))*1.2; }
    vec4 shadeHit(vec3 p,vec3 q,vec3 n,vec3 rd){ float f=corrF(q), cov=smoothstep(0.,.05,f), dif=max(dot(n,uLight),0.)*.8+.15, fr=pow(1.-abs(dot(n,rd)),3.);
      float pul=.6+.4*sin(uTime*3.-length(q)*9.), rv=ridge(q*uNS)+ridge(q*uNS*2.3+3.)*.6, ahead=rv*smoothstep(-.5,0.,f)*(1.-cov);
      vec3 H=normalize(uLight-rd); float spec=pow(max(dot(n,H),0.),70.);
      vec3 obs=uVoid*(.4+.6*dif)+vec3(.7,.6,1.)*spec*.45+uGl*fr*.3+uGl*rv*rv*pul*uVein*.55;
      float e=fbm(q*uNS*.8+5.,4)-eatA(f)*1.2, edge=(1.-smoothstep(0.,.07,e))*step(.25,f)*step(.001,uEat);
      vec3 col=mix(uBase*dif,obs,cov)+uHot*ahead*uVein*1.4+uHot*exp(-pow(f/.04,2.))*1.1+mix(uGl,uHot,.5)*edge*2.5;
      return vec4(col,1.); }
    #define GROUND
    vec3 ground(vec3 c,vec3 g){ float r=length(g.xz), R=max(uCov-.15,0.)*1.9*uScale, n=fbm(vec3(g.xz*2.,0.),4), f=R-r-n*.5, m=smoothstep(0.,.05,f);
      float a=atan(g.z,g.x), cr=pow(1.-abs(noise(vec3(a*6.,r*1.5,2.))*2.-1.),14.)*smoothstep(R+.7,R,r)*step(0.,-f)*step(.05,uCov);
      return mix(c*(1.-.7*smoothstep(.6,0.,f)),uVoid*.6+uGl*ridge(vec3(g.xz*4.,uTime*.2))*.25,m)+uHot*exp(-pow(f/.04,2.))*.6+uGl*cr*.35; }
    vec3 postFX(vec3 c,vec3 ro,vec3 rd,float tH,vec2 uv){ vec3 acc=vec3(0.); float T=1.;
      if(uSmk>0.&&uCov>.08){ vec3 ce=vec3(0.,1.7,0.); float R=1.5*uScale+.9; vec3 oc=ro-ce; float b=dot(oc,rd), h=b*b-dot(oc,oc)+R*R;
        if(h>0.){ float t0=max(-b-sqrt(h),0.), t1=min(-b+sqrt(h),tH), dt=(t1-t0)/20., t=t0+dt*hash(vec3(gl_FragCoord.xy,5.));
          for(int i=0;i<20;i++){ vec3 p=ro+rd*t; float d=sdObj(p), nz=fbm(vec3(p.x*2.4,p.y*1.4-uTime*.6,p.z*2.4),3);
            float den=smoothstep(.55,.0,d)*smoothstep(-.02,.05,d)*max(nz-.4,0.)*uSmk*smoothstep(.1,.6,uCov)*3.;
            acc+=uGl*den*dt*T*.12; T*=exp(-den*dt*1.6); t+=dt; } } }
      for(int i=0;i<28;i++){ if(uMote<=0.) break; vec3 r=h3(float(i),3.,9.); float ph=fract(uTime*(.18+.1*r.x)+r.y); vec3 P=toWorld(bodyPt(h3(float(i),7.,2.)))+vec3(sin(ph*6.+r.z*6.)*.15,ph*1.6,cos(ph*5.)*.15);
        acc+=mix(uHot,uGl,ph)*ptGlow(ro,rd,P,tH,.0045)*sin(3.1416*ph)*uMote*smoothstep(.3,.7,uCov)*1.6; }
      return c*T+acc; }`,
  uniforms:(P,t)=>{ const s=loopS(t,P); let cov,eat;
    if(P.anim==='Loop'){ cov=Math.min(1,s/.5); eat=Math.max(0,Math.min(1,(s-.55)/.3)); if(s>.93){ const k=1-(s-.93)/.07; cov*=k; eat*=k; } }
    else { cov=Math.min(1,s/.65); eat=Math.max(0,(s-.65)/.35); }
    return {uCov:cov,uEat:eat*P.erode,uNS:P.veinScale,uVein:P.veins,uSmk:P.smoke,uMote:P.motes,uVoid:hex2lin(P.voidCol),uGl:hex2lin(P.glow),uHot:hex2lin(P.hot)}; },
  defaults:{base:'#b0a090',spin:.1,ground:'#121016',bgTop:'#040306',bgBottom:'#0e0a14'},
  postDefaults:{bloom:.9,bloomThresh:.7},
  presets:{ 'Void corruption':{}, 'Blight (green)':{glow:'#5aff3a',hot:'#e0ff6a',voidCol:'#050a04'}, 'Blood curse':{glow:'#ff2030',hot:'#ff9060',voidCol:'#0c0204'}, 'Shadow possession':{erode:0,smoke:2.2,motes:2},
    'Abyssal orb':{shape:'Orb',veinScale:4}, 'Tainted relic':{shape:'Ring',glow:'#40d0ff',hot:'#c0ffff'} } });
