// Bundle one Codevember day's main.js against the CVA shims (three/common/guspira/pipeline → FX Lab natives).
// usage: node cvbundle.mjs <repoRoot> <day> <outFile> <globalName>
import * as esbuild from '/opt/npm-tools/node_modules/esbuild/lib/main.js';
import fs from 'fs'; import path from 'path';
const [root,day,out,gname]=process.argv.slice(2); const dayDir=process.env.CVPROFILE==='looper'?path.join(root,'loops'):path.join(root,day);
const SHIM={ three:'THREE', 'third_party/three.core.js':'THREE', 'third_party/three.module.js':'THREE', 'modules/autoChange.js':'PIPE', 'three/addons/loaders/GLTFLoader.js':'THREE', 'third_party/addons/loaders/GLTFLoader.js':'THREE', 'third_party/GLTFLoader.js':'THREE' };
const PV={'modules/pipeline/Pipeline.js':1,'modules/pipeline/studio.js':1};
const PROFILE=process.env.CVPROFILE||'cv26';
const MAP={ maf:'modules/maf.js', easings:'modules/easings.js', ...(PROFILE==='gen26'?{reactive:'modules/reactive.js'}:{}) }; const OUTDIR=process.env.CVOUT||'/home/claude/fxlab/cv'; const workers=new Set();
function splitImports(src){ let i=0; const re=/^(\s+|\/\/[^\n]*|\/\*[\s\S]*?\*\/|import\s[\s\S]*?from\s*["'][^"']*["']\s*;?|import\s*["'][^"']*["']\s*;?)/; let m; while((m=re.exec(src.slice(i)))&&m[0].length) i+=m[0].length; let head=src.slice(0,i), body=src.slice(i);
  body=body.replace(/^import\s[\s\S]*?from\s*["'][^"']*["']\s*;?/gm,m=>{ head+='\n'+m; return ''; }); return [head,body]; } // imports placed mid-file are hoisted
function meta(src,file){ const dir=path.relative(root,path.dirname(file));
  for(const m of src.matchAll(/new\s+Worker\(\s*new\s+URL\(\s*[`"']([^`"'?$]+)/g)) workers.add(path.resolve(path.dirname(file),m[1]));
  // any script the page loads by URL (workers kept in a variable, worklets): bundled the same way
  for(const m of src.matchAll(/new\s+URL\(\s*[`"'](\.\.?\/[^`"'?$]+\.m?js)[`"']?[^)]*import\.meta\.url\s*\)/g)) if(!/ammo/.test(m[1])) workers.add(path.resolve(path.dirname(file),m[1]));
  src=src.replace(/import\(\s*`(\.\.?\/[^`$]+)\$\{[^}]*\}`\s*\)/g,(m,f)=>'import('+JSON.stringify(f)+')'); // cache-busting queries on sibling modules
  return src.replace(/import\.meta\.url/g,'__cvBase('+JSON.stringify(dir)+')'); }
const mkPlugin=(worker)=>({ name:'cva', setup(b){
  b.onResolve({filter:/.*/},a=>{ let p=a.path; if(MAP[p]) p=MAP[p];
    const rel=p.startsWith('.')?path.relative(root,path.resolve(a.resolveDir,p)):p;
    if(worker&&SHIM[rel]==='THREE') return {path:path.join(root,'third_party/three.core.js')}; // a worker only does maths: three's core, no renderer
    if(PROFILE==='gen26'&&!worker){ if(p==='gui') return {path:'gui',namespace:'gui26'}; if(p==='common'||rel==='modules/common.js') return {path:'common',namespace:'common26'};
      if(/postprocessing\/OutputPass\.js$/.test(p)) return {path:'out',namespace:'out26'}; }
    if(PROFILE==='cv22'&&!worker){ if(rel==='modules/renderer.js') return {path:'r',namespace:'renderer22'}; if(rel==='modules/capture.js') return {path:'c',namespace:'capture22'}; }
    if(SHIM[rel]) return {path:rel,namespace:'shim'};
    if(PV[rel]) return {path:rel,namespace:'pv'};
    if(!worker&&(p==='common'||rel==='modules/common.js')) return {path:'common',namespace:'common'};
    if(p==='guspira'||rel==='third_party/guspira.js'){ if(a.namespace==='gus') return {path:path.join(root,'third_party/guspira.js')}; return {path:'guspira',namespace:'gus'}; }
    if(p==='__entry') return {path:path.join(dayDir,PROFILE==='looper'?day+'.js':'main.js'),namespace:'entry'};
    if(PROFILE==='looper'&&!worker){ if(rel==='third_party/three.js') return {path:rel,namespace:'shim3'}; if(rel==='modules/three.js') return {path:'r',namespace:'looper3'}; if(rel==='modules/three-tube-geometry.js') return {path:'t',namespace:'tube3'}; }
    if(p.startsWith('.')||p.startsWith('/')) return; // ordinary file
    if(/^(modules|shaders|third_party)\//.test(p)) return {path:path.join(root,p)};
    if(p.startsWith('three/')) return {path:path.join(root,'third_party',p.slice(6))};
    if(p.startsWith('batec/')) return {path:p,namespace:'stub'};
    if(p.startsWith('node:')) return {path:p,namespace:'stub'};
    return {errors:[{text:'unmapped import '+p}]}; });
  // guspira as written (signals, params, helpers), with its panel swapped for the FX Lab one
  b.onLoad({filter:/.*/,namespace:'gus'},()=>({contents:'export * from "guspira"; import {createParams as cp, effect as ef, signal as sg} from "guspira"; globalThis.__CVLIB.gus={createParams:cp,effect:ef,signal:sg}; export const GUI=globalThis.__CVLIB.GUSPIRA.GUI;',loader:'js',resolveDir:root}));
  // the day's Pipeline frame and studio bake → FX Lab's (uniforms, materials, shadow pass stay the day's own)
  // the page helpers: FX Lab's, with the day's own OrbitControls on the canvas and Maf as written
  b.onLoad({filter:/.*/,namespace:'common'},()=>{ const names=['fromDefaults','getCamera','getOrthoCamera','getComposer','onResize','render','isRunning','setRunning','pause','onPause','randomize','loadingStep','fetchWithProgress','showSoundHint','applyUrlState','loadSeed','onRandomize','getSeed','addKey','keysHelp','addActionButton','addActionLink','screenshot','setPixelRatioScale','setDay','ready','showHint'];
    return {loader:'js',resolveDir:root,contents:`import Maf from ${JSON.stringify(path.join(root,'modules/maf.js'))}; import {OrbitControls} from ${JSON.stringify(path.join(root,'third_party/OrbitControls.js'))};
const C=globalThis.__CVLIB.COMMON; export {Maf}; export const renderer=C.renderer, camera=C.camera; export const controls=C.setControls(new OrbitControls(camera,renderer.domElement)); export let running=true;
export const ${names.map(n=>n+'=C.'+n).join(', ')};`}; });
  b.onLoad({filter:/.*/,namespace:'pv'},a=>{ const R=f=>JSON.stringify(path.join(root,'modules/pipeline',f));
    if(a.path.endsWith('Pipeline.js')) return {loader:'js',resolveDir:root,contents:`import {globalUniforms} from ${R('uniforms.js')}; import {ShadowPass} from ${R('ShadowPass.js')}; import {renderVariant} from ${R('variants.js')}; export const Pipeline=globalThis.__CVLIB.PIPE.makePipeline(globalUniforms,ShadowPass,renderVariant); export const TIERS={};`};
    return {loader:'js',resolveDir:root,contents:`export * from ${R('studio.js')}; import {computeSH} from ${R('studio.js')}; import {globalUniforms} from ${R('uniforms.js')}; const S=globalThis.__CVLIB.PIPE.studio(globalUniforms,computeSH);
export const createStudioEnvironment=S.create, createStudioEnvironmentAsync=S.createAsync, applyEnvironment=S.apply, loadHDREnvironment=S.loadHDR;`}; });
  b.onLoad({filter:/.*/,namespace:'capture22'},()=>({contents:'export async function start(){} export async function capture(){}',loader:'js'}));
  b.onLoad({filter:/.*/,namespace:'renderer22'},()=>({loader:'js',resolveDir:root,contents:`import {OrbitControls} from ${JSON.stringify(path.join(root,'third_party/OrbitControls.js'))};
// Codevember 2022's modules/renderer.js on FX Lab: same exports; the day's setAnimationLoop(render) becomes FX Lab's frame callback
const C=globalThis.__CVLIB.COMMON, T=globalThis.__CVLIB.THREE;
export const renderer=C.renderer; export const scene=new T.Scene(); export const camera=C.getCamera(45); camera.near=.1; camera.far=100; camera.position.set(2,2,2); camera.lookAt(scene.position); camera.updateProjectionMatrix();
renderer.setAnimationLoop=fn=>{ if(fn) C.render(()=>fn()); };
const updates=[]; export function addUpdate(fn){ updates.push(fn); } export function addResize(fn){ C.onResize(fn); } export function resize(){}
export function getControls(cam=camera){ return C.setControls(new OrbitControls(cam,renderer.domElement)); }
export async function render(){ for(const fn of updates) await fn(); renderer.render(scene,camera); renderer.setAnimationLoop(render); }`}));
  // spite/looper: three r99 as a default export; modules/three.js's renderer/cameras → FX Lab's
  b.onLoad({filter:/.*/,namespace:'shim3'},()=>({contents:`const T=globalThis.__CVLIB.THREE; // r99 names still in use there
const Q=T.Quaternion.prototype; if(!Q.inverse) Q.inverse=Q.invert; const M=T.Matrix4.prototype; if(!M.getInverse) M.getInverse=function(m){ return this.copy(m).invert(); };
const V3=T.Vector3.prototype; if(!V3.applyMatrix) V3.applyMatrix=V3.applyMatrix4; const G=T.BufferGeometry.prototype; if(!G.addAttribute) G.addAttribute=G.setAttribute; if(!G.applyMatrix) G.applyMatrix=G.applyMatrix4;
const O=T.Object3D.prototype; if(!O.applyMatrix) O.applyMatrix=O.applyMatrix4; for(const k of ['Box','Sphere','Plane','Cylinder','Torus','TorusKnot','Icosahedron','Octahedron','Dodecahedron','Tetrahedron','Circle','Ring','Cone','Tube','Lathe','Extrude','Shape','Capsule','Polyhedron']) if(T[k+'Geometry']&&!T[k+'BufferGeometry']) T[k+'BufferGeometry']=T[k+'Geometry'];
export default T;`,loader:'js'}));
  b.onLoad({filter:/.*/,namespace:'tube3'},()=>({contents:'const T=globalThis.__CVLIB.THREE; export const TubeBufferGeometry=T.TubeGeometry, TubeGeometry=T.TubeGeometry;',loader:'js'}));
  b.onLoad({filter:/.*/,namespace:'looper3'},()=>({loader:'js',contents:`const C=globalThis.__CVLIB.COMMON, T=globalThis.__CVLIB.THREE; export const renderer=C.renderer;
export function getCamera(fov){ return C.getCamera(fov||35); } export function getOrthoCamera(w,h){ const c=new T.OrthographicCamera(-w,w,h,-h,-100,100); C.onResize((W,H)=>{ const a=W/H; c.left=-h*a; c.right=h*a; c.updateProjectionMatrix(); }); return c; }`}));
  b.onLoad({filter:/.*/,namespace:'gui26'},()=>({contents:'export default globalThis.__CVLIB.GUI26;',loader:'js'}));
  b.onLoad({filter:/.*/,namespace:'out26'},()=>({loader:'js',resolveDir:root,contents:`import {ShaderPass} from ${JSON.stringify(path.join(root,'third_party/addons/postprocessing/ShaderPass.js'))}; import {CopyShader} from ${JSON.stringify(path.join(root,'third_party/addons/shaders/CopyShader.js'))};
// FX Lab tone-maps and encodes in its own post: the day's OutputPass is a plain copy
export class OutputPass extends ShaderPass{ constructor(){ super(CopyShader); } }`}));
  b.onLoad({filter:/.*/,namespace:'common26'},()=>({loader:'js',resolveDir:root,contents:`import {OrbitControls} from ${JSON.stringify(path.join(root,'third_party/OrbitControls.js'))}; import {signal} from ${JSON.stringify(path.join(root,'modules/reactive.js'))};
import {EffectComposer} from ${JSON.stringify(path.join(root,'third_party/addons/postprocessing/EffectComposer.js'))}; import Maf from ${JSON.stringify(path.join(root,'modules/maf.js'))}; globalThis.Maf=globalThis.Maf||Maf;
const C=globalThis.__CVLIB.COMMON; export const renderer=C.renderer, camera=C.camera; export const controls=C.setControls(new OrbitControls(camera,renderer.domElement));
export const fromDefaults=d=>C.fromDefaults26(d,signal); export const getWebGLRenderer=()=>C.renderer, getCamera=C.getCamera, pause=C.pause; export let running=true;
export const onResize=fn=>C.onResize((w,h)=>fn(w,h)); export const render=fn=>C.render(()=>fn());
export const clock={getDelta:()=>C.dt(),getElapsedTime:()=>C.time(),start(){},stop(){},get elapsedTime(){ return C.time(); }};
export const composer=new EffectComposer(renderer); C.onResize((w,h)=>composer.setSize(w,h));`}));
  b.onLoad({filter:/.*/,namespace:'stub'},a=>({contents:'module.exports={};',loader:'js'}));
  b.onLoad({filter:/.*/,namespace:'shim'},a=>({contents:`module.exports=globalThis.__CVLIB.${SHIM[a.path]};`,loader:'js'}));
  b.onLoad({filter:/.*/,namespace:'entry'},a=>{ const src=fs.readFileSync(a.path,'utf8'); let [imp,body]=splitImports(src);
    if(/^\s*export\s/m.test(body)) console.warn('note: main.js body has exports');
    if(PROFILE==='looper') body=body.replace(/^export\s*\{[^}]*\}\s*;?/m,'')+'\nconst __t0=performance.now(); globalThis.__CVLIB.COMMON.render(()=>draw(__t0));';
    return {contents:meta(imp+'\nexport async function __start(){\n'+body+'\n}\n',a.path),loader:'js',resolveDir:dayDir}; });
  // workers: new Worker(new URL('./x.worker.js', import.meta.url)) — reported, ported by hand
  b.onLoad({filter:/\.js$/},a=>{ let src=fs.readFileSync(a.path,'utf8');
    // Genuary 2026's own PBR material reads three's CubeUV PMREM atlas; CVA's PMREM is a mipmapped cube (same GGX prefilter per mip)
    if(PROFILE==='gen26'&&/modules\/material\.js$/.test(a.path)) src=src.replace('uniform sampler2D envMap;','uniform samplerCube envMap;')
      .replace('vec4 textureCubeUV( sampler2D envMapSampler, vec3 sampleDir, float roughness ) {','vec4 textureCubeUV( samplerCube envMapSampler, vec3 sampleDir, float roughness ) { return vec4(textureLod(envMapSampler, sampleDir, clamp(roughness,0.,1.)*cubeUV_maxMip).rgb,1.); }\nvec4 textureCubeUV_atlas( sampler2D envMapSampler, vec3 sampleDir, float roughness ) {')
      .replace('const cubeUV_maxMip = Math.log2(faceSize);','const cubeUV_maxMip = texture.mipmaps&&texture.mipmaps.length>1?texture.mipmaps.length-1:(Math.log2(faceSize)||8);');
    if(PROFILE==='gen26'&&/modules\/marching_cubes\.js$/.test(a.path)) src=src.replace('uniform sampler2D uEnvMap;','uniform samplerCube uEnvMap;')
      .replace('vec4 textureCubeUV( sampler2D envMapSampler, vec3 sampleDir, float roughness, float cubeUV_maxMip, float cubeUV_texelWidth, float cubeUV_texelHeight ) {','vec4 textureCubeUV( samplerCube envMapSampler, vec3 sampleDir, float roughness, float cubeUV_maxMip, float cubeUV_texelWidth, float cubeUV_texelHeight ) { return vec4(textureLod(envMapSampler, sampleDir, clamp(roughness,0.,1.)*cubeUV_maxMip).rgb,1.); }\nvec4 textureCubeUV_atlas( sampler2D envMapSampler, vec3 sampleDir, float roughness, float cubeUV_maxMip, float cubeUV_texelWidth, float cubeUV_texelHeight ) {')
      .replace('const cubeUV_maxMip = Math.log2(faceSize);','const cubeUV_maxMip = texture.mipmaps&&texture.mipmaps.length>1?texture.mipmaps.length-1:Math.log2(faceSize);');
    // r99-era subclasses call the base constructor on `this`; three's classes can't be called, so their fields are copied from a fresh instance
    if(PROFILE==='looper') src=src.replace(/\b((?:THREE|three_default)\.(?:\w*Material|\w*Geometry|Object3D|Mesh|Line|Points|EventDispatcher|Group))\.call\(\s*this\s*\)/g,'Object.assign(this,new $1())');
    // its shaders tone-map (ACES) and encode sRGB themselves; FX Lab's post does both, so they hand over linear HDR
    if(PROFILE==='gen26') src=src.replace(/ACESFilmicToneMapping\(\s*outgoingLight\s*,\s*(\w+)\s*\)/g,'(outgoingLight*$1)').replace(/ACESFilmicToneMapping\(\s*outgoingLight\s*\)/g,'(outgoingLight)')
      .replace(/linearToSRGB\(\s*vec4\(\s*outgoingLight\s*,\s*1\.0\s*\)\s*\)/g,'vec4(outgoingLight, 1.0)');
    return {contents:meta(src,a.path),loader:'js'}; });
}});
const WFETCH='const __packs=new Map(); const fetch=async(u,o)=>{ let url=u instanceof URL?u.href:(u&&u.url)||u; if(typeof url==="string"){ const abs=new URL(url,self.location.href).href, m=new RegExp("/cv/(([^/?#]+)/[^?#]*)").exec(abs); if(m){ const base=abs.slice(0,m.index)+"/cv/"; let p=__packs.get(m[2]); if(!p){ p=self.fetch(base+m[2]+".pack.json").then(r=>r.ok?r.json():{}).catch(()=>({})); __packs.set(m[2],p); } const e=(await p)[decodeURIComponent(m[1])]; if(e){ const b=atob(e.slice(2)), a=new Uint8Array(b.length); for(let i=0;i<b.length;i++) a[i]=b.charCodeAt(i); return e[0]==="z"?new Response(new Blob([a]).stream().pipeThrough(new DecompressionStream("gzip"))):new Response(a); } } } return self.fetch(u,o); };';
const plugin=mkPlugin(false), wplugin=mkPlugin(true);
const r=await esbuild.build({entryPoints:['__entry'],bundle:true,format:'iife',globalName:gname,write:false,plugins:[plugin],target:'es2022',logLevel:'warning',legalComments:'none',charset:'utf8'});
fs.writeFileSync(out,r.outputFiles[0].text); console.log('bundled',out,r.outputFiles[0].text.length);
// each worker the day starts: bundled on its own (its imports resolved the same way) next to where the page asks for it
for(const w of workers){ if(!fs.existsSync(w)){ console.warn('note: script not in the repo, skipped:',path.relative(root,w)); continue; } const rel=path.relative(root,w), o=path.join(OUTDIR,rel); fs.mkdirSync(path.dirname(o),{recursive:true});
  const wr=await esbuild.build({entryPoints:[w],bundle:true,format:'esm',write:false,plugins:[wplugin],target:'es2022',logLevel:'warning',legalComments:'none',charset:'utf8',banner:{js:'const __cvBase=d=>new URL("../".repeat('+(rel.split('/').length-1)+')+d+"/",self.location.href).href; '+WFETCH}});
  fs.writeFileSync(o,wr.outputFiles[0].text); console.log('worker',rel,wr.outputFiles[0].text.length); }
