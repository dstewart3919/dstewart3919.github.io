/* =====================================================================
   v29 — CVA: the Codevember compatibility layer, on FX Lab's own renderer (no three.js anywhere).
   It gives the Codevember days the API shapes they were written against — a scene graph, raw-shader passes,
   render targets and data textures, the shared Pipeline / PipelineMaterial / studio / globalUniforms, the
   page helpers (params, camera, orbit controls, render loop) and the panel — all implemented here in plain
   WebGL2 on CVK/BRW, so each day's own modules run as written and FX Lab draws every pixel.
   ===================================================================== */
const CVA=(()=>{
const V=CV3;
/* ---------- constants (values only need to be distinct) ---------- */
const K={ GLSL3:'300 es', HalfFloatType:1016, FloatType:1015, UnsignedByteType:1009, UnsignedShortType:1012, UnsignedIntType:1014, IntType:1013,
  RGBAFormat:1023, RedFormat:1028, RGFormat:1030, RGBFormat:1022, DepthFormat:1026, RedIntegerFormat:1029, RGIntegerFormat:1031, RGBAIntegerFormat:1033,
  NearestFilter:1003, LinearFilter:1006, LinearMipmapLinearFilter:1008, LinearMipMapLinearFilter:1008, NearestMipmapNearestFilter:1004,
  ClampToEdgeWrapping:1001, RepeatWrapping:1000, MirroredRepeatWrapping:1002, NoColorSpace:'', SRGBColorSpace:'srgb', LinearSRGBColorSpace:'srgb-linear',
  FrontSide:0, BackSide:1, DoubleSide:2, NoBlending:0, NormalBlending:1, AdditiveBlending:2, SubtractiveBlending:3, MultiplyBlending:4, CustomBlending:5,
  AddEquation:100, SubtractEquation:101, ReverseSubtractEquation:102, MinEquation:103, MaxEquation:104,
  ZeroFactor:200, OneFactor:201, SrcColorFactor:202, OneMinusSrcColorFactor:203, SrcAlphaFactor:204, OneMinusSrcAlphaFactor:205, DstAlphaFactor:206, OneMinusDstAlphaFactor:207, DstColorFactor:208, OneMinusDstColorFactor:209,
  NeverDepth:0, AlwaysDepth:1, LessDepth:2, LessEqualDepth:3, EqualDepth:4, GreaterEqualDepth:5, GreaterDepth:6, NotEqualDepth:7, LessEqualCompare:515,
  DynamicDrawUsage:35048, StaticDrawUsage:35044, NoToneMapping:0, LinearEncoding:3000, sRGBEncoding:3001, ACESFilmicToneMapping:4, EquirectangularReflectionMapping:303,
  MOUSE:{LEFT:0,MIDDLE:1,RIGHT:2,ROTATE:0,DOLLY:1,PAN:2}, TOUCH:{ROTATE:0,PAN:1,DOLLY_PAN:2,DOLLY_ROTATE:3} };
/* ---------- textures and targets ---------- */
let texId=0;
class Texture{ constructor(image){ this.id=++texId; this.image=image||{data:null,width:1,height:1,depth:1}; this.format=K.RGBAFormat; this.type=K.UnsignedByteType; this.minFilter=K.LinearFilter; this.magFilter=K.LinearFilter;
    this.wrapS=this.wrapT=this.wrapR=K.ClampToEdgeWrapping; this.generateMipmaps=false; this.flipY=false; this.version=0; this.unpackAlignment=4; this.colorSpace=''; this.isTexture=true; this.userData={}; }
  set needsUpdate(v){ if(v) this.version++; } get needsUpdate(){ return false; } dispose(){ const g=this.__gl; if(g){ gl.deleteTexture(g.tex); this.__gl=null; } } clone(){ const t=new this.constructor(); Object.assign(t,this,{id:++texId,__gl:null}); return t; } }
Texture.prototype.addUpdateRange=function(start,count){ (this.updateRanges=this.updateRanges||[]).push({start,count}); }; Texture.prototype.clearUpdateRanges=function(){ this.updateRanges=[]; };
class DataTexture extends Texture{ constructor(data,w=1,h=1,format=K.RGBAFormat,type=K.UnsignedByteType){ super({data,width:w,height:h}); this.format=format; this.type=type; this.minFilter=this.magFilter=K.NearestFilter; this.isDataTexture=true; } }
class Data3DTexture extends Texture{ constructor(data,w=1,h=1,d=1){ super({data,width:w,height:h,depth:d}); this.is3D=true; this.minFilter=this.magFilter=K.NearestFilter; this.wrapR=K.ClampToEdgeWrapping; } }
class DataArrayTexture extends Data3DTexture{ constructor(...a){ super(...a); this.isArray=true; } }
class DepthTexture extends Texture{ constructor(w,h,type){ super({width:w,height:h}); this.isDepthTexture=true; this.type=type??K.UnsignedIntType; this.compareFunction=null; this.minFilter=this.magFilter=K.NearestFilter; } }
class CanvasTexture extends Texture{ constructor(canvas){ super(canvas); this.isCanvas=true; this.flipY=true; this.version=1; } }
const GLFMT=(t)=>{ const half=t.type===K.HalfFloatType, flt=t.type===K.FloatType, byte=t.type===K.UnsignedByteType||t.type===undefined;
  switch(t.format){ case K.RedFormat: return flt?[gl.R32F,gl.RED,gl.FLOAT]:half?[gl.R16F,gl.RED,gl.HALF_FLOAT]:[gl.R8,gl.RED,gl.UNSIGNED_BYTE];
    case K.RGFormat: return flt?[gl.RG32F,gl.RG,gl.FLOAT]:half?[gl.RG16F,gl.RG,gl.HALF_FLOAT]:[gl.RG8,gl.RG,gl.UNSIGNED_BYTE];
    case K.RGBFormat: return flt?[gl.RGB32F,gl.RGB,gl.FLOAT]:half?[gl.RGB16F,gl.RGB,gl.HALF_FLOAT]:[gl.RGB8,gl.RGB,gl.UNSIGNED_BYTE];
    case K.RedIntegerFormat: return t.type===K.IntType?[gl.R32I,gl.RED_INTEGER,gl.INT]:[gl.R32UI,gl.RED_INTEGER,gl.UNSIGNED_INT]; case K.RGIntegerFormat: return t.type===K.IntType?[gl.RG32I,gl.RG_INTEGER,gl.INT]:[gl.RG32UI,gl.RG_INTEGER,gl.UNSIGNED_INT]; case K.RGBAIntegerFormat: return t.type===K.IntType?[gl.RGBA32I,gl.RGBA_INTEGER,gl.INT]:[gl.RGBA32UI,gl.RGBA_INTEGER,gl.UNSIGNED_INT];
    default: return flt?[gl.RGBA32F,gl.RGBA,gl.FLOAT]:half?[gl.RGBA16F,gl.RGBA,gl.HALF_FLOAT]:[gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE]; } };
const FILT=f=>f===K.NearestFilter?gl.NEAREST:f===K.LinearMipmapLinearFilter?gl.LINEAR_MIPMAP_LINEAR:f===K.NearestMipmapNearestFilter?gl.NEAREST_MIPMAP_NEAREST:gl.LINEAR;
const WRAP=w=>w===K.RepeatWrapping?gl.REPEAT:w===K.MirroredRepeatWrapping?gl.MIRRORED_REPEAT:gl.CLAMP_TO_EDGE;
// the GL texture behind any of ours (uploaded or re-uploaded when its version moves)
function glTex(t){ if(!t) return null; if(t.__rt) return t.__rt.__glTex(t); if(t.__glRaw) return t.__glRaw;
  let g=t.__gl; const target=t.is3D?(t.isArray?gl.TEXTURE_2D_ARRAY:gl.TEXTURE_3D):gl.TEXTURE_2D;
  if(!g){ g=t.__gl={tex:gl.createTexture(),ver:-1,target}; }
  if(g.ver!==t.version){ g.ver=t.version; gl.activeTexture(gl.TEXTURE15); gl.bindTexture(target,g.tex); const [ifmt,fmt,type]=GLFMT(t), im=t.image;
    gl.pixelStorei(gl.UNPACK_ALIGNMENT,t.unpackAlignment||1); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,!!t.flipY&&t.isCanvas);
    let data=im.data; if(data&&type===gl.HALF_FLOAT&&!(data instanceof Uint16Array)) data=new Uint16Array(data.buffer||data); if(data&&type===gl.FLOAT&&!(data instanceof Float32Array)) data=new Float32Array(data);
    if(t.isCanvas&&(!im||im.constructor===Object)) gl.texImage2D(target,0,gl.RGBA8,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4)); // image still loading
    else if(t.isCanvas||(typeof ImageBitmap!=='undefined'&&im instanceof ImageBitmap)||(typeof HTMLImageElement!=='undefined'&&im instanceof HTMLImageElement)||(typeof HTMLCanvasElement!=='undefined'&&im instanceof HTMLCanvasElement)) gl.texImage2D(target,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,im);
    else if(t.is3D){ if(g.size===`${im.width}x${im.height}x${im.depth}`&&t.__dirtyZ){ const [z0,z1]=t.__dirtyZ, comps={[gl.RED]:1,[gl.RG]:2,[gl.RGB]:3}[fmt]||4; gl.texSubImage3D(target,0,0,0,z0,im.width,im.height,z1-z0+1,fmt,type,data,z0*im.width*im.height*comps); }
      else gl.texImage3D(target,0,ifmt,im.width,im.height,im.depth,0,fmt,type,data); g.size=`${im.width}x${im.height}x${im.depth}`; t.__dirtyZ=null; }
    else gl.texImage2D(target,0,ifmt,im.width,im.height,0,fmt,type,data);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false); gl.pixelStorei(gl.UNPACK_ALIGNMENT,4);
    const intTex=fmt===gl.RED_INTEGER||fmt===gl.RG_INTEGER||fmt===gl.RGBA_INTEGER, linOK=!intTex&&(type!==gl.FLOAT);
    gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,linOK?FILT(t.minFilter):gl.NEAREST); gl.texParameteri(target,gl.TEXTURE_MAG_FILTER,linOK&&t.magFilter!==K.NearestFilter?gl.LINEAR:gl.NEAREST);
    gl.texParameteri(target,gl.TEXTURE_WRAP_S,WRAP(t.wrapS)); gl.texParameteri(target,gl.TEXTURE_WRAP_T,WRAP(t.wrapT)); if(t.is3D) gl.texParameteri(target,gl.TEXTURE_WRAP_R,WRAP(t.wrapR));
    if(t.generateMipmaps||t.minFilter===K.LinearMipmapLinearFilter) gl.generateMipmap(target); gl.bindTexture(target,null); gl.activeTexture(gl.TEXTURE0); }
  return g.tex; }
class WebGLRenderTarget{ constructor(w=1,h=1,o={}){ this.width=w; this.height=h; this.depth=o.depth||1; this.o=o; this.isWebGLRenderTarget=true; this.count=o.count||1;
    const mk=()=>{ const t=new Texture({width:w,height:h}); t.__rt=this; t.type=o.type??K.UnsignedByteType; t.format=o.format??K.RGBAFormat; t.minFilter=o.minFilter??K.LinearFilter; t.magFilter=o.magFilter??K.LinearFilter;
      t.wrapS=o.wrapS??K.ClampToEdgeWrapping; t.wrapT=o.wrapT??K.ClampToEdgeWrapping; t.generateMipmaps=!!o.generateMipmaps; t.isRenderTargetTexture=true; return t; };
    this.textures=Array.from({length:this.count},mk); this.texture=this.textures[0]; this.depthBuffer=o.depthBuffer!==false; this.depthTexture=o.depthTexture||null; if(this.depthTexture) this.depthTexture.__rt=this; this.viewport=new V.Vector4(0,0,w,h); this.scissor=new V.Vector4(0,0,w,h); this.scissorTest=false; }
  setSize(w,h,d=1){ if(w===this.width&&h===this.height&&d===this.depth) return; this.width=w; this.height=h; this.depth=d; this.viewport.set(0,0,w,h); this._free(); for(const t of this.textures){ t.image={width:w,height:h}; } }
  _free(){ if(this.__g){ for(const tx of this.__g.texs) gl.deleteTexture(tx); if(this.__g.depth) gl.deleteTexture(this.__g.depth); if(this.__g.rb) gl.deleteRenderbuffer(this.__g.rb); for(const f of this.__g.fbs) gl.deleteFramebuffer(f); this.__g=null; } }
  __ensure(){ if(this.__g) return this.__g; if(this.isCube) return this.__ensureCube(); const g=this.__g={texs:[],fbs:[]}, w=this.width, h=this.height, is3D=this.o.is3D, d=this.depth; gl.activeTexture(gl.TEXTURE15);
    for(const t of this.textures){ const tx=gl.createTexture(), target=is3D?gl.TEXTURE_3D:gl.TEXTURE_2D; gl.bindTexture(target,tx); const [ifmt,fmt,type]=GLFMT(t);
      if(is3D) gl.texImage3D(target,0,ifmt,w,h,d,0,fmt,type,null); else gl.texImage2D(target,0,ifmt,w,h,0,fmt,type,null);
      const lin=type!==gl.FLOAT||true; gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,t.generateMipmaps?gl.LINEAR_MIPMAP_LINEAR:FILT(t.minFilter)===gl.LINEAR_MIPMAP_LINEAR?gl.LINEAR:FILT(t.minFilter)); gl.texParameteri(target,gl.TEXTURE_MAG_FILTER,lin&&t.magFilter!==K.NearestFilter?gl.LINEAR:gl.NEAREST);
      gl.texParameteri(target,gl.TEXTURE_WRAP_S,WRAP(t.wrapS)); gl.texParameteri(target,gl.TEXTURE_WRAP_T,WRAP(t.wrapT)); if(is3D) gl.texParameteri(target,gl.TEXTURE_WRAP_R,gl.CLAMP_TO_EDGE); gl.bindTexture(target,null); g.texs.push(tx); }
    const layers=is3D?d:1; for(let z=0;z<layers;z++){ const fb=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
      g.texs.forEach((tx,i)=>is3D?gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+i,tx,0,z):gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+i,gl.TEXTURE_2D,tx,0));
      if(g.texs.length>1) gl.drawBuffers(g.texs.map((_,i)=>gl.COLOR_ATTACHMENT0+i));
      if(!is3D&&this.depthTexture&&z===0){ const dt=this.depthTexture, fl=dt.type===K.FloatType, lin=dt.minFilter===K.LinearFilter; g.depth=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,g.depth); gl.texImage2D(gl.TEXTURE_2D,0,fl?gl.DEPTH_COMPONENT32F:gl.DEPTH_COMPONENT24,w,h,0,gl.DEPTH_COMPONENT,fl?gl.FLOAT:gl.UNSIGNED_INT,null);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,lin?gl.LINEAR:gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,lin?gl.LINEAR:gl.NEAREST); if(dt.compareFunction){ gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL); } gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE); gl.bindTexture(gl.TEXTURE_2D,null);
        gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,g.depth,0); }
      else if(!is3D&&this.depthBuffer&&z===0){ g.rb=gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER,g.rb); gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,w,h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,g.rb); }
      g.fbs.push(fb); }
    gl.bindFramebuffer(gl.FRAMEBUFFER,null); gl.activeTexture(gl.TEXTURE0); return g; }
  __ensureCube(){ const g=this.__g={texs:[],fbs:[]}, S=this.width, t=this.texture, [ifmt,fmt,type]=GLFMT(t), tx=gl.createTexture(); gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_CUBE_MAP,tx);
    const levels=t.generateMipmaps?Math.floor(Math.log2(S))+1:1; gl.texStorage2D(gl.TEXTURE_CUBE_MAP,levels,ifmt,S,S);
    gl.texParameteri(gl.TEXTURE_CUBE_MAP,gl.TEXTURE_MIN_FILTER,t.generateMipmaps?gl.LINEAR_MIPMAP_LINEAR:FILT(t.minFilter)===gl.LINEAR_MIPMAP_LINEAR?gl.LINEAR:FILT(t.minFilter)); gl.texParameteri(gl.TEXTURE_CUBE_MAP,gl.TEXTURE_MAG_FILTER,t.magFilter===K.NearestFilter?gl.NEAREST:gl.LINEAR);
    for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T,gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_CUBE_MAP,k,gl.CLAMP_TO_EDGE); gl.bindTexture(gl.TEXTURE_CUBE_MAP,null); g.texs.push(tx);
    let rb=null; if(this.depthBuffer){ rb=g.rb=gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER,rb); gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,S,S); }
    for(let f=0;f<6;f++){ const fb=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,fb); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_CUBE_MAP_POSITIVE_X+f,tx,0); if(rb) gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,rb); g.fbs.push(fb); }
    gl.bindFramebuffer(gl.FRAMEBUFFER,null); gl.activeTexture(gl.TEXTURE0); return g; }
  __mips(){ if(!this.texture.generateMipmaps||!this.__g) return; const target=this.isCube?gl.TEXTURE_CUBE_MAP:this.o.is3D?gl.TEXTURE_3D:gl.TEXTURE_2D; gl.activeTexture(gl.TEXTURE15); gl.bindTexture(target,this.__g.texs[0]); gl.generateMipmap(target); gl.bindTexture(target,null); gl.activeTexture(gl.TEXTURE0); }
  __glTex(t){ const g=this.__ensure(); if(t===this.depthTexture) return g.depth; const i=this.textures.indexOf(t); return g.texs[Math.max(0,i)]; }
  dispose(){ this._free(); } clone(){ return new WebGLRenderTarget(this.width,this.height,this.o); } }
// pre-r163 MRT: .texture is the array of attachments
class WebGLMultipleRenderTargets extends WebGLRenderTarget{ constructor(w,h,count=1,o={}){ super(w,h,{...o,count}); this.isWebGLMultipleRenderTargets=true; const first=this.textures[0]; this.texture=this.textures; this.texture.generateMipmaps=false; this.texture.type=first.type; this.texture.version=0; } }
class WebGLCubeRenderTarget extends WebGLRenderTarget{ constructor(size=1,o={}){ super(size,size,o); this.isCube=true; this.isWebGLCubeRenderTarget=true; this.texture.isCubeTexture=true; }
  fromEquirectangularTexture(){ return this; } clear(r){ for(let f=0;f<6;f++){ r.setRenderTarget(this,f); r.clear(); } } }
class WebGL3DRenderTarget extends WebGLRenderTarget{ constructor(w,h,d,o={}){ super(w,h,{...o,is3D:true,depth:d}); this.depth=d; for(const t of this.textures) t.is3DTarget=true; } }
/* ---------- scene graph ---------- */
class Euler extends V.Euler{ constructor(x=0,y=0,z=0,order='XYZ'){ super(x,y,z); this.order=order; this._cb=null; }
  get x(){ return this._x; } set x(v){ this._x=v; this._cb&&this._cb(); } get y(){ return this._y; } set y(v){ this._y=v; this._cb&&this._cb(); } get z(){ return this._z; } set z(v){ this._z=v; this._cb&&this._cb(); }
  set(x,y,z,o){ this._x=x; this._y=y; this._z=z; if(o) this.order=o; this._cb&&this._cb(); return this; } copy(e){ return this.set(e.x,e.y,e.z,e.order); } }
let objId=0;
class Object3D{ constructor(){ this.id=++objId; this.uuid='o'+this.id; this.name=''; this.type='Object3D'; this.parent=null; this.children=[]; this.position=new V.Vector3(); this.quaternion=new V.Quaternion(); this.scale=new V.Vector3(1,1,1);
    this.rotation=new Euler(); this.rotation._cb=()=>this.quaternion.setFromEuler(this.rotation); this.matrix=new V.Matrix4(); this.matrixWorld=new V.Matrix4(); this.matrixAutoUpdate=true; this.matrixWorldAutoUpdate=true;
    this.visible=true; this.castShadow=false; this.receiveShadow=false; this.frustumCulled=true; this.renderOrder=0; this.userData={}; this.layers={mask:1,set(){},enable(){},disable(){}}; this.isObject3D=true; this.up=new V.Vector3(0,1,0); }
  add(...o){ for(const c of o){ if(c===this||!c) continue; if(c.parent) c.parent.remove(c); c.parent=this; this.children.push(c); } return this; }
  remove(...o){ for(const c of o){ const i=this.children.indexOf(c); if(i>=0){ this.children.splice(i,1); c.parent=null; } } return this; } clear(){ for(const c of [...this.children]) this.remove(c); return this; }
  removeFromParent(){ this.parent&&this.parent.remove(this); return this; }
  getObjectByProperty(k,v){ let r; this.traverse(o=>{ if(r===undefined&&o[k]===v) r=o; }); return r; } getObjectByName(n){ return this.getObjectByProperty('name',n); } getObjectById(i){ return this.getObjectByProperty('id',i); }
  attach(o){ this.updateWorldMatrix(true,false); const m=new V.Matrix4().copy(this.matrixWorld).invert(); if(o.parent){ o.parent.updateWorldMatrix(true,false); m.multiply(o.parent.matrixWorld); } o.applyMatrix4(m); o.removeFromParent(); this.add(o); o.updateWorldMatrix(false,true); return this; }
  applyMatrix4(m){ if(this.matrixAutoUpdate) this.updateMatrix(); this.matrix.premultiply(m); this.matrix.decompose(this.position,this.quaternion,this.scale); this._syncEuler(); return this; }
  applyQuaternion(q){ this.quaternion.premultiply(q); this._syncEuler(); return this; } translateOnAxis(ax,d){ this.position.add(ax.clone().applyQuaternion(this.quaternion).multiplyScalar(d)); return this; } translateX(d){ return this.translateOnAxis(new V.Vector3(1,0,0),d); } translateY(d){ return this.translateOnAxis(new V.Vector3(0,1,0),d); } translateZ(d){ return this.translateOnAxis(new V.Vector3(0,0,1),d); }
  traverse(f){ f(this); for(const c of this.children) c.traverse(f); } traverseVisible(f){ if(!this.visible) return; f(this); for(const c of this.children) c.traverseVisible(f); }
  updateMatrix(){ this.matrix.compose(this.position,this.quaternion,this.scale); }
  updateMatrixWorld(force){ if(this.matrixAutoUpdate) this.updateMatrix(); if(this.parent) this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix); else this.matrixWorld.copy(this.matrix); for(const c of this.children) c.updateMatrixWorld(force); }
  updateWorldMatrix(parents=true,children=false){ if(parents&&this.parent) this.parent.updateWorldMatrix(true,false); if(this.matrixAutoUpdate) this.updateMatrix(); this.matrixWorld.copy(this.parent?new V.Matrix4().multiplyMatrices(this.parent.matrixWorld,this.matrix):this.matrix); if(children) for(const c of this.children) c.updateWorldMatrix(false,true); }
  getWorldPosition(t=new V.Vector3()){ this.updateWorldMatrix(true,false); const e=this.matrixWorld.elements; return t.set(e[12],e[13],e[14]); }
  getWorldScale(t=new V.Vector3()){ this.updateWorldMatrix(true,false); const e=this.matrixWorld.elements; return t.set(Math.hypot(e[0],e[1],e[2]),Math.hypot(e[4],e[5],e[6]),Math.hypot(e[8],e[9],e[10])); }
  getWorldDirection(t=new V.Vector3()){ this.updateWorldMatrix(true,false); const e=this.matrixWorld.elements; return t.set(e[8],e[9],e[10]).normalize(); }
  getWorldQuaternion(t=new V.Quaternion()){ this.updateWorldMatrix(true,false); this.matrixWorld.decompose(new V.Vector3(),t,new V.Vector3()); return t; }
  localToWorld(v){ this.updateWorldMatrix(true,false); return v.applyMatrix4(this.matrixWorld); } worldToLocal(v){ this.updateWorldMatrix(true,false); return v.applyMatrix4(new V.Matrix4().copy(this.matrixWorld).invert()); }
  lookAt(x,y,z){ const t=x instanceof V.Vector3?x.clone():new V.Vector3(x,y,z), p=this.getWorldPosition(); const m=new V.Matrix4(); const eye=this.isCamera?p:t, tgt=this.isCamera?t:p;
    const zz=new V.Vector3().subVectors(eye,tgt); if(zz.lengthSq()===0) zz.z=1; zz.normalize(); let xx=new V.Vector3().crossVectors(this.up,zz); if(xx.lengthSq()===0){ zz.z+=1e-4; zz.normalize(); xx.crossVectors(this.up,zz); } xx.normalize(); const yy=new V.Vector3().crossVectors(zz,xx);
    const e=m.elements; e[0]=xx.x; e[1]=xx.y; e[2]=xx.z; e[4]=yy.x; e[5]=yy.y; e[6]=yy.z; e[8]=zz.x; e[9]=zz.y; e[10]=zz.z; this.quaternion.copy(quatFromMatrix(m)); this._syncEuler(); }
  _syncEuler(){ const cb=this.rotation._cb; this.rotation._cb=null; const q=this.quaternion, m=new V.Matrix4().makeRotationFromQuaternion(q).elements, m13=m[8];
    this.rotation.y=Math.asin(Math.max(-1,Math.min(1,m13))); if(Math.abs(m13)<.9999999){ this.rotation.x=Math.atan2(-m[9],m[10]); this.rotation.z=Math.atan2(-m[4],m[0]); } else { this.rotation.x=Math.atan2(m[6],m[5]); this.rotation.z=0; } this.rotation._cb=cb; }
  rotateX(a){ this.quaternion.multiply(new V.Quaternion().setFromAxisAngle(new V.Vector3(1,0,0),a)); this._syncEuler(); return this; } rotateY(a){ this.quaternion.multiply(new V.Quaternion().setFromAxisAngle(new V.Vector3(0,1,0),a)); this._syncEuler(); return this; }
  rotateZ(a){ this.quaternion.multiply(new V.Quaternion().setFromAxisAngle(new V.Vector3(0,0,1),a)); this._syncEuler(); return this; } rotateOnAxis(ax,a){ this.quaternion.multiply(new V.Quaternion().setFromAxisAngle(ax,a)); this._syncEuler(); return this; }
  setRotationFromQuaternion(q){ this.quaternion.copy(q); this._syncEuler(); } dispatchEvent(){} addEventListener(){} removeEventListener(){}
  copy(src,rec=true){ this.name=src.name; this.up.copy(src.up); this.position.copy(src.position); this.quaternion.copy(src.quaternion); this.scale.copy(src.scale); this._syncEuler(); this.matrix.copy(src.matrix); this.matrixWorld.copy(src.matrixWorld);
    this.matrixAutoUpdate=src.matrixAutoUpdate; this.visible=src.visible; this.castShadow=src.castShadow; this.receiveShadow=src.receiveShadow; this.frustumCulled=src.frustumCulled; this.renderOrder=src.renderOrder; this.userData={...src.userData};
    if(src.geometry!==undefined) this.geometry=src.geometry; if(src.material!==undefined) this.material=src.material; if(src.isInstancedMesh){ this.instanceMatrix=src.instanceMatrix; this.count=src.count; this.max=src.max; this.instanceColor=src.instanceColor; }
    if(src.isSkinnedMesh){ this.skeleton=src.skeleton; this.bindMatrix.copy(src.bindMatrix); this.bindMatrixInverse.copy(src.bindMatrixInverse); }
    if(rec) for(const c of src.children) this.add(c.clone()); return this; }
  clone(rec=true){ const o=this.isMesh?new this.constructor(this.geometry,this.material,this.count):this.isCamera?new this.constructor():new this.constructor(); return o.copy(this,rec); } }
function quatFromMatrix(m){ const e=m.elements, m11=e[0], m12=e[4], m13=e[8], m21=e[1], m22=e[5], m23=e[9], m31=e[2], m32=e[6], m33=e[10], tr=m11+m22+m33, q=new V.Quaternion(); let s;
  if(tr>0){ s=.5/Math.sqrt(tr+1); q.set((m32-m23)*s,(m13-m31)*s,(m21-m12)*s,.25/s); } else if(m11>m22&&m11>m33){ s=2*Math.sqrt(1+m11-m22-m33); q.set(.25*s,(m12+m21)/s,(m13+m31)/s,(m32-m23)/s); }
  else if(m22>m33){ s=2*Math.sqrt(1+m22-m11-m33); q.set((m12+m21)/s,.25*s,(m23+m32)/s,(m13-m31)/s); } else { s=2*Math.sqrt(1+m33-m11-m22); q.set((m13+m31)/s,(m23+m32)/s,.25*s,(m21-m12)/s); } return q; }
class EventDispatcher{ addEventListener(t,f){ const l=(this._listeners=this._listeners||{}); (l[t]=l[t]||[]).includes(f)||l[t].push(f); } hasEventListener(t,f){ return !!(this._listeners&&this._listeners[t]&&this._listeners[t].includes(f)); }
  removeEventListener(t,f){ const l=this._listeners&&this._listeners[t]; if(l){ const i=l.indexOf(f); if(i>=0) l.splice(i,1); } } dispatchEvent(e){ const l=this._listeners&&this._listeners[e.type]; if(l){ e.target=this; for(const f of l.slice()) f.call(this,e); e.target=null; } } }
class Controls extends EventDispatcher{ constructor(object,domElement=null){ super(); this.object=object; this.domElement=domElement; this.enabled=true; this.state=-1; this.keys={}; this.mouseButtons={LEFT:null,MIDDLE:null,RIGHT:null}; this.touches={ONE:null,TWO:null}; }
  connect(el){ if(el===undefined) return; if(this.domElement!==null) this.disconnect(); this.domElement=el; } disconnect(){} dispose(){} update(){} }
const resolveURL=u=>{ if(typeof u!=='string'||/^(\w+:|\/)/.test(u)) return u; const c=CVA.ctx; return c&&c.base?new URL(u,new URL(c.base,document.baseURI)).href:u; };
// Run-time data ships packed per top folder (cv/<top>.pack.json, see tools/mkcv.py): fetches under cv/ are answered from the pack.
const PACKS=new Set(), packCache=new Map();
const b64bytes=t=>{ const b=atob(t), u8=new Uint8Array(b.length); for(let i=0;i<b.length;i++) u8[i]=b.charCodeAt(i); return u8; };
async function fromPack(url){ const m=/\/cv\/(([^\/?#]+)\/[^?#]*)/.exec(url); if(!m||!PACKS.has(m[2])) return null; const base=url.slice(0,m.index)+'/cv/';
  let p=packCache.get(m[2]); if(!p){ p=typeof Assets!=='undefined'&&Assets.json?Assets.json(base+m[2]+'.pack.json','effect bundle'):fetch(base+m[2]+'.pack.json').then(r=>r.json()); packCache.set(m[2],p); } const pk=await p, e=pk[decodeURIComponent(m[1])]; if(!e) return null;
  const u8=b64bytes(e.slice(2)); return e[0]==='z'?new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream('gzip')),{status:200}):new Response(u8,{status:200}); }
async function cvFetch(u,o){ let url=u instanceof URL?u.href:(typeof Request!=='undefined'&&u instanceof Request)?u.url:u; url=resolveURL(url);
  if(typeof url==='string'){ const abs=new URL(url,document.baseURI).href, r=await fromPack(abs); if(r) return r; } return fetch(url,o); }
class Loader{ constructor(manager){ this.manager=manager||{itemStart(){},itemEnd(){},itemError(){},resolveURL:u=>u}; this.crossOrigin='anonymous'; this.withCredentials=false; this.path=''; this.resourcePath=''; this.requestHeader={}; }
  loadAsync(url,onProgress){ return new Promise((res,rej)=>this.load(url,res,onProgress,rej)); } setPath(p){ this.path=p; return this; } setResourcePath(p){ this.resourcePath=p; return this; } setCrossOrigin(c){ this.crossOrigin=c; return this; } setWithCredentials(v){ this.withCredentials=v; return this; } setRequestHeader(h){ this.requestHeader=h; return this; } }
class FileLoader extends Loader{ constructor(m){ super(m); this.responseType=''; } setResponseType(t){ this.responseType=t; return this; } setMimeType(){ return this; }
  load(url,onLoad,onProgress,onError){ cvFetch(this.path+url).then(r=>{ if(!r.ok) throw new Error('fetch '+url+' '+r.status); return this.responseType==='arraybuffer'?r.arrayBuffer():this.responseType==='json'?r.json():this.responseType==='blob'?r.blob():r.text(); }).then(d=>onLoad&&onLoad(d)).catch(e=>onError?onError(e):console.error(e)); } }
class ImageLoader extends Loader{ load(url,onLoad,onProgress,onError){ const img=new Image(); img.crossOrigin='anonymous'; img.onload=()=>onLoad&&onLoad(img); img.onerror=e=>onError&&onError(e); img.src=resolveURL(this.path+url); return img; } }
class TextureLoader extends Loader{ load(url,onLoad,onProgress,onError){ const t=new CanvasTexture(); t.flipY=true; t.version=0; new ImageLoader().setPath(this.path).load(url,img=>{ t.image=img; t.version++; onLoad&&onLoad(t); },onProgress,onError); return t; } }
class Group extends Object3D{ constructor(){ super(); this.type='Group'; this.isGroup=true; } }
// three's DataTextureLoader: a subclass's parse(buffer) → {data,width,height,format,type,...} becomes a DataTexture
class DataTextureLoader extends Loader{ load(url,onLoad,onProgress,onError){ const t=new DataTexture(); new FileLoader(this.manager).setPath(this.path).setResponseType('arraybuffer').load(url,buf=>{ let d; try{ d=this.parse(buf); }catch(e){ onError?onError(e):console.error(e); return; } if(!d) return onError&&onError(new Error('parse'));
    if(d.image!==undefined) t.image=d.image; else if(d.data!==undefined){ t.image={width:d.width,height:d.height,data:d.data}; }
    t.wrapS=d.wrapS??K.ClampToEdgeWrapping; t.wrapT=d.wrapT??K.ClampToEdgeWrapping; t.magFilter=d.magFilter??K.LinearFilter; t.minFilter=d.minFilter??K.LinearFilter; if(d.colorSpace!==undefined) t.colorSpace=d.colorSpace; if(d.format!==undefined) t.format=d.format; if(d.type!==undefined) t.type=d.type;
    t.generateMipmaps=false; t.flipY=d.flipY??true; t.version++; t.needsUpdate=true; onLoad&&onLoad(t,d); },onProgress,onError); return t; } }
// debug helpers draw nothing here
class Fog{ constructor(color,near=1,far=1000){ this.isFog=true; this.color=new V.Color(color); this.near=near; this.far=far; } clone(){ return new Fog(this.color,this.near,this.far); } }
class FogExp2{ constructor(color,density=.00025){ this.isFogExp2=true; this.color=new V.Color(color); this.density=density; } clone(){ return new FogExp2(this.color,this.density); } }
class CameraHelper extends Object3D{ constructor(){ super(); this.visible=false; } update(){} dispose(){} }
class PlaneHelper extends CameraHelper{} class AxesHelper extends CameraHelper{} class GridHelper extends CameraHelper{} class BoxHelper extends CameraHelper{} class DirectionalLightHelper extends CameraHelper{} class ArrowHelper extends CameraHelper{ setDirection(){} setLength(){} setColor(){} }
/* lights: read by the MeshStandardMaterial template (ambient, hemisphere, up to 4 directional + 4 point) */
const mkShadow=()=>({mapSize:new V.Vector2(512,512),camera:new OrthographicCamera(-5,5,5,-5,.5,500),bias:0,normalBias:0,radius:1,blurSamples:8,needsUpdate:false,autoUpdate:true});
class Light extends Object3D{ constructor(color=0xffffff,intensity=1){ super(); this.type='Light'; this.isLight=true; this.color=new V.Color(color); this.intensity=intensity; } dispose(){} }
class AmbientLight extends Light{ constructor(c,i){ super(c,i); this.type='AmbientLight'; this.isAmbientLight=true; } }
class HemisphereLight extends Light{ constructor(sky,ground,i){ super(sky,i); this.type='HemisphereLight'; this.isHemisphereLight=true; this.groundColor=new V.Color(ground??0xffffff); this.position.set(0,1,0); this.updateMatrix(); } }
class DirectionalLight extends Light{ constructor(c,i){ super(c,i); this.type='DirectionalLight'; this.isDirectionalLight=true; this.position.set(0,1,0); this.updateMatrix(); this.target=new Object3D(); this.castShadow=false; this.shadow=mkShadow(); } }
class PointLight extends Light{ constructor(c,i,distance=0,decay=2){ super(c,i); this.type='PointLight'; this.isPointLight=true; this.distance=distance; this.decay=decay; this.castShadow=false; this.shadow=mkShadow(); } }
class SpotLight extends PointLight{ constructor(c,i,d,angle=Math.PI/3,pen=0,decay=2){ super(c,i,d,decay); this.type='SpotLight'; this.isSpotLight=true; this.angle=angle; this.penumbra=pen; this.target=new Object3D(); } }
class Scene extends Object3D{ constructor(){ super(); this.type='Scene'; this.isScene=true; this.background=null; this.environment=null; } }
class Mesh extends Object3D{ constructor(geometry=new V.BufferGeometry(),material=new MeshBasicMaterial()){ super(); this.type='Mesh'; this.isMesh=true; this.geometry=geometry; this.material=material; } }
class InstancedBufferAttribute extends V.BufferAttribute{ constructor(a,s,n,mpa=1){ super(a,s,n); this.meshPerAttribute=mpa; this.isInstancedBufferAttribute=true; this.usage=0; } setUsage(u){ this.usage=u; return this; } }
class InstancedMesh extends Mesh{ constructor(g,m,count){ super(g,m); this.isInstancedMesh=true; this.count=count; this.max=count; const a=new Float32Array(count*16); for(let i=0;i<count;i++){ a[i*16]=a[i*16+5]=a[i*16+10]=a[i*16+15]=1; } this.instanceMatrix=new InstancedBufferAttribute(a,16); this.instanceColor=null; }
  setMatrixAt(i,m){ const a=this.instanceMatrix.array; if(i*16+16<=a.length) a.set(m.elements,i*16); /* three writes past the end silently */ } getMatrixAt(i,m){ return m.fromArray(this.instanceMatrix.array,i*16); }
  computeBoundingSphere(){ const g=this.geometry; if(!g.boundingSphere) g.computeBoundingSphere(); const s=new Sphere(); const m=new V.Matrix4(); for(let i=0;i<this.count;i++){ this.getMatrixAt(i,m); s.union(g.boundingSphere.clone().applyMatrix4(m)); } this.boundingSphere=s; return this; }
  computeBoundingBox(){ const g=this.geometry; if(!g.boundingBox) g.computeBoundingBox(); const b=new Box3(); const m=new V.Matrix4(); for(let i=0;i<this.count;i++){ this.getMatrixAt(i,m); b.union(g.boundingBox.clone().applyMatrix4(m)); } this.boundingBox=b; return this; }
  setColorAt(i,c){ if(!this.instanceColor) this.instanceColor=new InstancedBufferAttribute(new Float32Array(this.max*3).fill(1),3); this.instanceColor.array.set([c.r,c.g,c.b],i*3); } dispose(){} }
class Points extends Mesh{ constructor(g,m){ super(g,m); this.type='Points'; this.isPoints=true; } }
class LineSegments extends Mesh{ constructor(g,m){ super(g,m); this.type='LineSegments'; this.isLineSegments=true; } }
class Line extends LineSegments{ constructor(g,m){ super(g,m); this.isLine=true; } }
class Camera extends Object3D{ constructor(){ super(); this.isCamera=true; this.matrixWorldInverse=new V.Matrix4(); this.projectionMatrix=new V.Matrix4(); this.projectionMatrixInverse=new V.Matrix4(); }
  updateMatrixWorld(f){ super.updateMatrixWorld(f); this.matrixWorldInverse.copy(this.matrixWorld).invert(); } updateWorldMatrix(p,c){ super.updateWorldMatrix(p,c); this.matrixWorldInverse.copy(this.matrixWorld).invert(); }
  getWorldDirection(t=new V.Vector3()){ this.updateWorldMatrix(true,false); const e=this.matrixWorld.elements; return t.set(-e[8],-e[9],-e[10]).normalize(); } }
class PerspectiveCamera extends Camera{ constructor(fov=50,aspect=1,near=.1,far=2000){ super(); this.type='PerspectiveCamera'; this.isPerspectiveCamera=true; this.fov=fov; this.aspect=aspect; this.near=near; this.far=far; this.zoom=1; this.view=null; this.updateProjectionMatrix(); }
  updateProjectionMatrix(){ const fy=2*Math.atan(Math.tan(this.fov*Math.PI/360)/this.zoom); this.projectionMatrix.elements.set(M4.persp(fy,this.aspect,this.near,this.far));
    if(this.view&&this.view.enabled){ const e=this.projectionMatrix.elements, v=this.view; e[8]+=-(2*v.offsetX+v.width-v.fullWidth)/v.fullWidth*-1*0; } this.projectionMatrixInverse.copy(this.projectionMatrix).invert(); }
  setViewOffset(fw,fh,x,y,w,h){ this.view={enabled:true,fullWidth:fw,fullHeight:fh,offsetX:x,offsetY:y,width:w,height:h}; this.updateProjectionMatrix(); } clearViewOffset(){ this.view=null; this.updateProjectionMatrix(); }
  clone(){ const c=new PerspectiveCamera(this.fov,this.aspect,this.near,this.far); c.position.copy(this.position); c.quaternion.copy(this.quaternion); return c; } }
class CubeCamera extends Object3D{ constructor(near,far,rt){ super(); this.type='CubeCamera'; this.renderTarget=rt; this.coordinateSystem=2000; this.activeMipmapLevel=0;
    const dirs=[[1,0,0,0,-1,0],[-1,0,0,0,-1,0],[0,1,0,0,0,1],[0,-1,0,0,0,-1],[0,0,1,0,-1,0],[0,0,-1,0,-1,0]];
    for(const d of dirs){ const c=new PerspectiveCamera(90,1,near,far); c.layers=this.layers; c.up.set(d[3],d[4],d[5]); c.lookAt(d[0],d[1],d[2]); this.add(c); } }
  updateCoordinateSystem(){} update(renderer,scene){ if(this.parent===null) this.updateMatrixWorld(); const rt=this.renderTarget, gm=rt.texture.generateMipmaps; rt.texture.generateMipmaps=false;
    for(let f=0;f<6;f++){ renderer.setRenderTarget(rt,f); renderer.render(scene,this.children[f]); } rt.texture.generateMipmaps=gm; renderer.setRenderTarget(null); rt.__mips(); } }
class OrthographicCamera extends Camera{ constructor(l=-1,r=1,t=1,b=-1,n=.1,f=2000){ super(); this.type='OrthographicCamera'; this.isOrthographicCamera=true; this.left=l; this.right=r; this.top=t; this.bottom=b; this.near=n; this.far=f; this.zoom=1; this.updateProjectionMatrix(); }
  updateProjectionMatrix(){ const w=1/(this.right-this.left), h=1/(this.top-this.bottom), p=1/(this.far-this.near), e=this.projectionMatrix.elements; e.set([2*w*this.zoom,0,0,0, 0,2*h*this.zoom,0,0, 0,0,-2*p,0, -(this.right+this.left)*w,-(this.top+this.bottom)*h,-(this.far+this.near)*p,1]); this.projectionMatrixInverse.copy(this.projectionMatrix).invert(); } }
/* ---------- more geometry (three's generators, re-written) ---------- */
class PlaneGeometry extends V.BufferGeometry{ constructor(w=1,h=1,ws=1,hs=1){ super(); const P=[],N=[],U=[],I=[]; for(let iy=0;iy<=hs;iy++) for(let ix=0;ix<=ws;ix++){ P.push(ix/ws*w-w/2,-(iy/hs*h-h/2),0); N.push(0,0,1); U.push(ix/ws,1-iy/hs); }
    for(let iy=0;iy<hs;iy++) for(let ix=0;ix<ws;ix++){ const a=ix+(ws+1)*iy, b=ix+(ws+1)*(iy+1), c=ix+1+(ws+1)*(iy+1), d=ix+1+(ws+1)*iy; I.push(a,b,d,b,c,d); }
    this.setIndex(I); this.setAttribute('position',new V.Float32BufferAttribute(P,3)); this.setAttribute('normal',new V.Float32BufferAttribute(N,3)); this.setAttribute('uv',new V.Float32BufferAttribute(U,2)); } }
class LatheGeometry extends V.BufferGeometry{ constructor(points=[],segments=12,phiStart=0,phiLength=Math.PI*2){ super(); const P=[],U=[],I=[],N=[], inv=1/segments, n=points.length;
    // profile normals as three computes them
    const pn=[]; for(let j=0;j<n;j++){ let dx,dy; if(j===0){ dx=points[1].x-points[0].x; dy=points[1].y-points[0].y; } else if(j===n-1){ dx=points[j].x-points[j-1].x; dy=points[j].y-points[j-1].y; } else { const ax=points[j].x-points[j-1].x, ay=points[j].y-points[j-1].y, bx=points[j+1].x-points[j].x, by=points[j+1].y-points[j].y, la=Math.hypot(ax,ay)||1, lb=Math.hypot(bx,by)||1; dx=ax/la+bx/lb; dy=ay/la+by/lb; }
      const l=Math.hypot(dx,dy)||1; pn.push([dy/l,-dx/l]); }
    for(let i=0;i<=segments;i++){ const phi=phiStart+i*inv*phiLength, s=Math.sin(phi), c=Math.cos(phi); for(let j=0;j<n;j++){ P.push(points[j].x*s,points[j].y,points[j].x*c); U.push(i/segments,j/(n-1)); N.push(pn[j][0]*s,pn[j][1],pn[j][0]*c); } }
    for(let i=0;i<segments;i++) for(let j=0;j<n-1;j++){ const base=j+i*n, a=base, b=base+n, c=base+n+1, d=base+1; I.push(a,b,d,c,d,b); }
    this.setIndex(I); this.setAttribute('position',new V.Float32BufferAttribute(P,3)); this.setAttribute('uv',new V.Float32BufferAttribute(U,2)); this.setAttribute('normal',new V.Float32BufferAttribute(N,3)); } }
class CylinderGeometry extends V.BufferGeometry{ constructor(rt=1,rb=1,h=1,rs=32,hs=1,open=false,ts=0,tl=Math.PI*2){ super(); const P=[],N=[],U=[],I=[], grid=[]; let k=0; const slope=(rb-rt)/h;
    for(let y=0;y<=hs;y++){ const row=[], v=y/hs, r=v*(rb-rt)+rt; for(let x=0;x<=rs;x++){ const u=x/rs, th=u*tl+ts, s=Math.sin(th), c=Math.cos(th); P.push(r*s,-v*h+h/2,r*c); const nl=Math.hypot(s,slope,c); N.push(s/nl,slope/nl,c/nl); U.push(u,1-v); row.push(k++); } grid.push(row); }
    for(let x=0;x<rs;x++) for(let y=0;y<hs;y++){ const a=grid[y][x], b=grid[y+1][x], c=grid[y+1][x+1], d=grid[y][x+1]; I.push(a,b,d,b,c,d); }
    const cap=top=>{ const r=top?rt:rb, sign=top?1:-1, c0=k; for(let x=1;x<=rs;x++){ P.push(0,h/2*sign,0); N.push(0,sign,0); U.push(.5,.5); k++; } const cs=k;
      for(let x=0;x<=rs;x++){ const th=x/rs*tl+ts, c=Math.cos(th), s=Math.sin(th); P.push(r*s,h/2*sign,r*c); N.push(0,sign,0); U.push(c*.5+.5,s*.5*sign+.5); k++; }
      for(let x=0;x<rs;x++){ const c=c0+x, i=cs+x; if(top) I.push(i,i+1,c); else I.push(i+1,i,c); } };
    if(!open){ if(rt>0) cap(true); if(rb>0) cap(false); }
    this.setIndex(I); this.setAttribute('position',new V.Float32BufferAttribute(P,3)); this.setAttribute('normal',new V.Float32BufferAttribute(N,3)); this.setAttribute('uv',new V.Float32BufferAttribute(U,2)); } }
class TorusKnotGeometry extends V.BufferGeometry{ constructor(radius=1,tube=.4,ts=64,rs=8,p=2,q=3){ super(); const P=[],N=[],U=[],I=[], v=new V.Vector3(), n=new V.Vector3(), P1=new V.Vector3(), P2=new V.Vector3(), B=new V.Vector3(), T=new V.Vector3(), NN=new V.Vector3();
    const pos=(u,o)=>{ const cu=Math.cos(u), su=Math.sin(u), quOverP=q/p*u, cs=Math.cos(quOverP); return o.set(radius*(2+cs)*.5*cu,radius*(2+cs)*su*.5,radius*Math.sin(quOverP)*.5); };
    for(let i=0;i<=ts;i++){ const u=i/ts*p*Math.PI*2; pos(u,P1); pos(u+.01,P2); T.subVectors(P2,P1); NN.addVectors(P2,P1); B.crossVectors(T,NN); NN.crossVectors(B,T); B.normalize(); NN.normalize();
      for(let j=0;j<=rs;j++){ const vv=j/rs*Math.PI*2, cx=-tube*Math.cos(vv), cy=tube*Math.sin(vv); v.set(P1.x+(cx*NN.x+cy*B.x),P1.y+(cx*NN.y+cy*B.y),P1.z+(cx*NN.z+cy*B.z)); P.push(v.x,v.y,v.z); n.subVectors(v,P1).normalize(); N.push(n.x,n.y,n.z); U.push(i/ts,j/rs); } }
    for(let j=1;j<=ts;j++) for(let i=1;i<=rs;i++){ const a=(rs+1)*(j-1)+(i-1), b=(rs+1)*j+(i-1), c=(rs+1)*j+i, d=(rs+1)*(j-1)+i; I.push(a,b,d,b,c,d); }
    this.setIndex(I); this.setAttribute('position',new V.Float32BufferAttribute(P,3)); this.setAttribute('normal',new V.Float32BufferAttribute(N,3)); this.setAttribute('uv',new V.Float32BufferAttribute(U,2)); } }
class CircleGeometry extends V.BufferGeometry{ constructor(radius=1,segments=32,thetaStart=0,thetaLength=Math.PI*2){ super(); const P=[0,0,0],N=[0,0,1],U=[.5,.5],I=[];
    for(let s=0;s<=segments;s++){ const a=thetaStart+s/segments*thetaLength, x=radius*Math.cos(a), y=radius*Math.sin(a); P.push(x,y,0); N.push(0,0,1); U.push((x/radius+1)/2,(y/radius+1)/2); }
    for(let i=1;i<=segments;i++) I.push(i,i+1,0); this.setIndex(I); this.setAttribute('position',new V.Float32BufferAttribute(P,3)); this.setAttribute('normal',new V.Float32BufferAttribute(N,3)); this.setAttribute('uv',new V.Float32BufferAttribute(U,2)); } }
class RingGeometry extends V.BufferGeometry{ constructor(inner=.5,outer=1,ts=32,ps=1,thetaStart=0,thetaLength=Math.PI*2){ super(); const P=[],N=[],U=[],I=[];
    for(let j=0;j<=ps;j++){ const r=inner+j/ps*(outer-inner); for(let i=0;i<=ts;i++){ const a=thetaStart+i/ts*thetaLength, x=r*Math.cos(a), y=r*Math.sin(a); P.push(x,y,0); N.push(0,0,1); U.push((x/outer+1)/2,(y/outer+1)/2); } }
    for(let j=0;j<ps;j++){ const o=j*(ts+1); for(let i=0;i<ts;i++){ const a=o+i, b=o+ts+1+i, c=o+ts+2+i, d=o+i+1; I.push(a,b,d,b,c,d); } }
    this.setIndex(I); this.setAttribute('position',new V.Float32BufferAttribute(P,3)); this.setAttribute('normal',new V.Float32BufferAttribute(N,3)); this.setAttribute('uv',new V.Float32BufferAttribute(U,2)); } }
class CapsuleGeometry extends LatheGeometry{ constructor(radius=1,height=1,capSegments=4,radialSegments=8,heightSegments=1){ const pts=[], h=height/2;
    for(let i=0;i<=capSegments;i++){ const a=-Math.PI/2+i/capSegments*Math.PI/2; pts.push(new V.Vector2(Math.cos(a)*radius,Math.sin(a)*radius-h)); }
    for(let i=1;i<heightSegments;i++) pts.push(new V.Vector2(radius,-h+i/heightSegments*height));
    for(let i=0;i<=capSegments;i++){ const a=i/capSegments*Math.PI/2; pts.push(new V.Vector2(Math.cos(a)*radius,Math.sin(a)*radius+h)); }
    pts[0].x=0; pts[pts.length-1].x=0; super(pts,radialSegments); } }
class InstancedBufferGeometry extends V.BufferGeometry{ constructor(){ super(); this.isInstancedBufferGeometry=true; this.instanceCount=Infinity; } }
class Matrix3{ constructor(){ this.elements=new Float32Array([1,0,0,0,1,0,0,0,1]); } identity(){ this.elements.set([1,0,0,0,1,0,0,0,1]); return this; } copy(m){ this.elements.set(m.elements); return this; }
  setFromMatrix4(m){ const e=m.elements; this.elements.set([e[0],e[1],e[2],e[4],e[5],e[6],e[8],e[9],e[10]]); return this; } set(a,b,c,d,e,f,g,h,i){ this.elements.set([a,d,g,b,e,h,c,f,i]); return this; }
  makeRotationY(a){ const c=Math.cos(a), s=Math.sin(a); return this.set(c,0,s,0,1,0,-s,0,c); } transpose(){ const e=this.elements; [e[1],e[3]]=[e[3],e[1]]; [e[2],e[6]]=[e[6],e[2]]; [e[5],e[7]]=[e[7],e[5]]; return this; }
  invert(){ const m=new V.Matrix4(); const e=this.elements; m.elements.set([e[0],e[1],e[2],0,e[3],e[4],e[5],0,e[6],e[7],e[8],0,0,0,0,1]); m.invert(); return this.setFromMatrix4(m); }
  getNormalMatrix(m4){ return this.setFromMatrix4(m4).invert().transpose(); } multiply(m){ const a=this.elements, b=m.elements, o=new Float32Array(9); for(let c=0;c<3;c++) for(let r=0;r<3;r++){ let s=0; for(let k=0;k<3;k++) s+=a[k*3+r]*b[c*3+k]; o[c*3+r]=s; } this.elements.set(o); return this; }
  clone(){ return new Matrix3().copy(this); } }
class Spherical{ constructor(radius=1,phi=0,theta=0){ this.radius=radius; this.phi=phi; this.theta=theta; } set(r,p,t){ this.radius=r; this.phi=p; this.theta=t; return this; }
  setFromVector3(v){ return this.setFromCartesianCoords(v.x,v.y,v.z); } setFromCartesianCoords(x,y,z){ this.radius=Math.hypot(x,y,z); if(this.radius===0){ this.theta=0; this.phi=0; } else { this.theta=Math.atan2(x,z); this.phi=Math.acos(Math.max(-1,Math.min(1,y/this.radius))); } return this; }
  makeSafe(){ this.phi=Math.max(1e-6,Math.min(Math.PI-1e-6,this.phi)); return this; } copy(s){ return this.set(s.radius,s.phi,s.theta); } clone(){ return new Spherical(this.radius,this.phi,this.theta); } }
{ const cs=V.Color.prototype.set; const NAMED={white:0xffffff,black:0,red:0xff0000,green:0x008000,blue:0x0000ff,gray:0x808080,grey:0x808080,yellow:0xffff00,orange:0xffa500};
  V.Color.prototype.set=function(r,g,b){ if(g!==undefined) return this.setRGB(r,g,b); if(typeof r==='string'){ if(r[0]==='#'&&r.length===4) r='#'+r[1]+r[1]+r[2]+r[2]+r[3]+r[3]; else if(NAMED[r]!==undefined) return this.setHex(NAMED[r]);
      const m=/^rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/.exec(r); if(m) return this.setHex((+m[1]<<16)|(+m[2]<<8)|+m[3]); } if(r&&r.isColor===undefined&&r.r!==undefined) return this.setRGB(r.r,r.g,r.b); return cs.call(this,r); };
  V.Color.prototype.isColor=true; }
/* three's vector/colour API, filled in where CV3 lacks a method */
const fill=(C,o)=>{ for(const k in o) if(!C.prototype[k]) C.prototype[k]=o[k]; };
fill(V.Vector3,{ divide(v){ return this.set(this.x/v.x,this.y/v.y,this.z/v.z); }, multiply(v){ return this.set(this.x*v.x,this.y*v.y,this.z*v.z); }, multiplyVectors(a,b){ return this.set(a.x*b.x,a.y*b.y,a.z*b.z); },
  divideScalar(s){ return this.multiplyScalar(1/s); }, addScalar(s){ return this.set(this.x+s,this.y+s,this.z+s); }, negate(){ return this.set(-this.x,-this.y,-this.z); }, setScalar(s){ return this.set(s,s,s); },
  round(){ return this.set(Math.round(this.x),Math.round(this.y),Math.round(this.z)); }, ceil(){ return this.set(Math.ceil(this.x),Math.ceil(this.y),Math.ceil(this.z)); }, abs(){ return this.set(Math.abs(this.x),Math.abs(this.y),Math.abs(this.z)); },
  equals(v){ return v.x===this.x&&v.y===this.y&&v.z===this.z; }, angleTo(v){ const d=Math.sqrt(this.lengthSq()*v.lengthSq()); return d===0?Math.PI/2:Math.acos(Math.max(-1,Math.min(1,this.dot(v)/d))); },
  setLength(l){ return this.normalize().multiplyScalar(l); }, clampLength(a,b){ const l=this.length()||1; return this.multiplyScalar(Math.max(a,Math.min(b,l))/l); }, clampScalar(a,b){ return this.set(Math.max(a,Math.min(b,this.x)),Math.max(a,Math.min(b,this.y)),Math.max(a,Math.min(b,this.z))); },
  lerpVectors(a,b,t){ return this.set(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t,a.z+(b.z-a.z)*t); }, transformDirection(m){ const e=m.elements,x=this.x,y=this.y,z=this.z; return this.set(e[0]*x+e[4]*y+e[8]*z,e[1]*x+e[5]*y+e[9]*z,e[2]*x+e[6]*y+e[10]*z).normalize(); },
  applyAxisAngle(ax,a){ return this.applyQuaternion(new V.Quaternion().setFromAxisAngle(ax,a)); }, applyEuler(e){ return this.applyQuaternion(new V.Quaternion().setFromEuler(e)); }, toArray(a=[],o=0){ a[o]=this.x; a[o+1]=this.y; a[o+2]=this.z; return a; },
  fromArray(a,o=0){ return this.set(a[o],a[o+1],a[o+2]); }, random(){ return this.set(Math.random(),Math.random(),Math.random()); }, setFromColor(c){ return this.set(c.r,c.g,c.b); }, setFromEuler(e){ return this.set(e.x,e.y,e.z); },
  projectOnVector(v){ const d=v.lengthSq(); if(d===0) return this.set(0,0,0); return this.copy(v).multiplyScalar(v.dot(this)/d); }, crossVectors(a,b){ return this.set(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x); },
  addVectors(a,b){ return this.set(a.x+b.x,a.y+b.y,a.z+b.z); }, subVectors(a,b){ return this.set(a.x-b.x,a.y-b.y,a.z-b.z); }, addScaledVector(v,s){ return this.set(this.x+v.x*s,this.y+v.y*s,this.z+v.z*s); },
  setX(v){ this.x=v; return this; }, setY(v){ this.y=v; return this; }, setZ(v){ this.z=v; return this; }, *[Symbol.iterator](){ yield this.x; yield this.y; yield this.z; } });
fill(V.Vector2,{ add(v){ return this.set(this.x+v.x,this.y+v.y); }, sub(v){ return this.set(this.x-v.x,this.y-v.y); }, multiplyScalar(s){ return this.set(this.x*s,this.y*s); }, copy(v){ return this.set(v.x,v.y); }, clone(){ return new V.Vector2(this.x,this.y); },
  length(){ return Math.hypot(this.x,this.y); }, multiply(v){ return this.set(this.x*v.x,this.y*v.y); }, divide(v){ return this.set(this.x/v.x,this.y/v.y); }, negate(){ return this.set(-this.x,-this.y); }, setScalar(s){ return this.set(s,s); },
  angle(){ return Math.atan2(-this.y,-this.x)+Math.PI; }, rotateAround(c,a){ const co=Math.cos(a), si=Math.sin(a), x=this.x-c.x, y=this.y-c.y; return this.set(x*co-y*si+c.x,x*si+y*co+c.y); }, cross(v){ return this.x*v.y-this.y*v.x; },
  addVectors(a,b){ return this.set(a.x+b.x,a.y+b.y); }, toArray(a=[],o=0){ a[o]=this.x; a[o+1]=this.y; return a; }, lerpVectors(a,b,t){ return this.set(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t); }, distanceToSquared(v){ const dx=this.x-v.x, dy=this.y-v.y; return dx*dx+dy*dy; },
  setLength(l){ return this.normalize().multiplyScalar(l); }, floor(){ return this.set(Math.floor(this.x),Math.floor(this.y)); }, round(){ return this.set(Math.round(this.x),Math.round(this.y)); }, *[Symbol.iterator](){ yield this.x; yield this.y; } });
fill(V.Vector4,{ copy(v){ return this.set(v.x,v.y,v.z,v.w??1); }, add(v){ return this.set(this.x+v.x,this.y+v.y,this.z+v.z,this.w+v.w); }, toArray(a=[],o=0){ a[o]=this.x; a[o+1]=this.y; a[o+2]=this.z; a[o+3]=this.w; return a; },
  setScalar(s){ return this.set(s,s,s,s); }, applyMatrix4(m){ const e=m.elements,x=this.x,y=this.y,z=this.z,w=this.w; return this.set(e[0]*x+e[4]*y+e[8]*z+e[12]*w,e[1]*x+e[5]*y+e[9]*z+e[13]*w,e[2]*x+e[6]*y+e[10]*z+e[14]*w,e[3]*x+e[7]*y+e[11]*z+e[15]*w); },
  lerp(v,t){ return this.set(this.x+(v.x-this.x)*t,this.y+(v.y-this.y)*t,this.z+(v.z-this.z)*t,this.w+(v.w-this.w)*t); }, equals(v){ return v.x===this.x&&v.y===this.y&&v.z===this.z&&v.w===this.w; } });
fill(V.Color,{ divide(c){ return this.setRGB(this.r/c.r,this.g/c.g,this.b/c.b); }, multiply(c){ return this.setRGB(this.r*c.r,this.g*c.g,this.b*c.b); }, add(c){ return this.setRGB(this.r+c.r,this.g+c.g,this.b+c.b); }, sub(c){ return this.setRGB(Math.max(0,this.r-c.r),Math.max(0,this.g-c.g),Math.max(0,this.b-c.b)); },
  addColors(a,b){ return this.setRGB(a.r+b.r,a.g+b.g,a.b+b.b); }, addScalar(s){ return this.setRGB(this.r+s,this.g+s,this.b+s); }, multiplyScalar(s){ return this.setRGB(this.r*s,this.g*s,this.b*s); }, lerp(c,t){ return this.setRGB(this.r+(c.r-this.r)*t,this.g+(c.g-this.g)*t,this.b+(c.b-this.b)*t); },
  lerpColors(a,b,t){ return this.setRGB(a.r+(b.r-a.r)*t,a.g+(b.g-a.g)*t,a.b+(b.b-a.b)*t); }, toArray(a=[],o=0){ a[o]=this.r; a[o+1]=this.g; a[o+2]=this.b; return a; }, setScalar(s){ return this.setRGB(s,s,s); }, getStyle(){ return '#'+this.getHexString(); },
  setStyle(s){ return this.set(s); }, setFromVector3(v){ return this.setRGB(v.x,v.y,v.z); }, *[Symbol.iterator](){ yield this.r; yield this.g; yield this.b; } });
fill(V.Matrix4,{ makeRotationFromEuler(e){ return this.makeRotationFromQuaternion(new V.Quaternion().setFromEuler(e)); }, makeRotationX(t){ const c=Math.cos(t), s=Math.sin(t); return this.set(1,0,0,0, 0,c,-s,0, 0,s,c,0, 0,0,0,1); },
  makeRotationY(t){ const c=Math.cos(t), s=Math.sin(t); return this.set(c,0,s,0, 0,1,0,0, -s,0,c,0, 0,0,0,1); }, makeRotationZ(t){ const c=Math.cos(t), s=Math.sin(t); return this.set(c,-s,0,0, s,c,0,0, 0,0,1,0, 0,0,0,1); },
  makeTranslation(x,y,z){ if(x&&x.isVector3!==undefined||typeof x==='object'){ z=x.z; y=x.y; x=x.x; } return this.set(1,0,0,x, 0,1,0,y, 0,0,1,z, 0,0,0,1); }, makeScale(x,y,z){ return this.set(x,0,0,0, 0,y,0,0, 0,0,z,0, 0,0,0,1); },
  premultiply(m){ return this.multiplyMatrices(m,this.clone()); }, multiplyScalar(s){ for(let i=0;i<16;i++) this.elements[i]*=s; return this; },
  setPosition(x,y,z){ const e=this.elements; if(typeof x==='object'){ e[12]=x.x; e[13]=x.y; e[14]=x.z; } else { e[12]=x; e[13]=y; e[14]=z; } return this; }, copyPosition(m){ const e=this.elements, o=m.elements; e[12]=o[12]; e[13]=o[13]; e[14]=o[14]; return this; },
  scale(v){ const e=this.elements; for(let i=0;i<3;i++){ e[i]*=v.x; e[4+i]*=v.y; e[8+i]*=v.z; } e[3]*=v.x; e[7]*=v.y; e[11]*=v.z; return this; },
  extractBasis(x,y,z){ x.setFromMatrixColumn(this,0); y.setFromMatrixColumn(this,1); z.setFromMatrixColumn(this,2); return this; },
  determinant(){ const e=this.elements, n11=e[0],n12=e[4],n13=e[8],n14=e[12],n21=e[1],n22=e[5],n23=e[9],n24=e[13],n31=e[2],n32=e[6],n33=e[10],n34=e[14],n41=e[3],n42=e[7],n43=e[11],n44=e[15];
    return n41*(+n14*n23*n32-n13*n24*n32-n14*n22*n33+n12*n24*n33+n13*n22*n34-n12*n23*n34)+n42*(+n11*n23*n34-n11*n24*n33+n14*n21*n33-n13*n21*n34+n13*n24*n31-n14*n23*n31)+n43*(+n11*n24*n32-n11*n22*n34-n14*n21*n32+n12*n21*n34+n14*n22*n31-n12*n24*n31)+n44*(-n13*n22*n31-n11*n23*n32+n11*n22*n33+n13*n21*n32-n12*n21*n33+n12*n23*n31); },
  fromArray(a,o=0){ for(let i=0;i<16;i++) this.elements[i]=a[o+i]; return this; }, toArray(a=[],o=0){ for(let i=0;i<16;i++) a[o+i]=this.elements[i]; return a; },
  makeOrthographic(l,r,t,b,n,f){ const w=1/(r-l), h=1/(t-b), p=1/(f-n); return this.set(2*w,0,0,-(r+l)*w, 0,2*h,0,-(t+b)*h, 0,0,-2*p,-(f+n)*p, 0,0,0,1); },
  makePerspective(l,r,t,b,n,f){ return this.set(2*n/(r-l),0,(r+l)/(r-l),0, 0,2*n/(t-b),(t+b)/(t-b),0, 0,0,-(f+n)/(f-n),-2*f*n/(f-n), 0,0,-1,0); },
  setFromMatrix3(m){ const e=m.elements; return this.set(e[0],e[3],e[6],0, e[1],e[4],e[7],0, e[2],e[5],e[8],0, 0,0,0,1); }, clone(){ return new V.Matrix4().copy(this); } });
fill(V.Quaternion,{ setFromUnitVectors(a,b){ let r=a.dot(b)+1; if(r<1e-8){ r=0; if(Math.abs(a.x)>Math.abs(a.z)) this.set(-a.y,a.x,0,r); else this.set(0,-a.z,a.y,r); } else this.set(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x,r); return this.normalize(); },
  premultiply(q){ return this.multiplyQuaternions(q,this.clone()); }, rotateTowards(q,step){ const a=this.angleTo(q); if(a===0) return this; const t=Math.min(1,step/a); return this.slerp(q,t); }, identity(){ return this.set(0,0,0,1); },
  length(){ return Math.hypot(this.x,this.y,this.z,this.w); }, equals(q){ return q.x===this.x&&q.y===this.y&&q.z===this.z&&q.w===this.w; } });
Object.assign(V.MathUtils,{ DEG2RAD:Math.PI/180, RAD2DEG:180/Math.PI, degToRad:d=>d*Math.PI/180, radToDeg:r=>r*180/Math.PI, inverseLerp:(a,b,v)=>a!==b?(v-a)/(b-a):0, mapLinear:(x,a1,a2,b1,b2)=>b1+(x-a1)*(b2-b1)/(a2-a1),
  damp:(x,y,l,dt)=>x+(y-x)*(1-Math.exp(-l*dt)), pingpong:(x,l=1)=>l-Math.abs(((x%(l*2))+l*2)%(l*2)-l), smootherstep:(x,a,b)=>{ if(x<=a) return 0; if(x>=b) return 1; x=(x-a)/(b-a); return x*x*x*(x*(x*6-15)+10); },
  randInt:(a,b)=>a+Math.floor(Math.random()*(b-a+1)), randFloat:(a,b)=>a+Math.random()*(b-a), randFloatSpread:r=>r*(.5-Math.random()), euclideanModulo:(n,m)=>((n%m)+m)%m, isPowerOfTwo:v=>(v&(v-1))===0&&v!==0,
  ceilPowerOfTwo:v=>Math.pow(2,Math.ceil(Math.log2(v))), floorPowerOfTwo:v=>Math.pow(2,Math.floor(Math.log2(v))), generateUUID:()=>crypto.randomUUID?crypto.randomUUID():String(Math.random()).slice(2), seededRandom:(()=>{ let s=1234567; return x=>{ if(x!==undefined) s=x; let t=s+=0x6D2B79F5; t=Math.imul(t^t>>>15,t|1); t^=t+Math.imul(t^t>>>7,t|61); return ((t^t>>>14)>>>0)/4294967296; }; })() });
for(const k of Object.keys(V.MathUtils)) if(V.MathUtils[k]===undefined) delete V.MathUtils[k];
V.Vector3.prototype.setFromSpherical=function(s){ const sp=Math.sin(s.phi)*s.radius; return this.set(sp*Math.sin(s.theta),Math.cos(s.phi)*s.radius,sp*Math.cos(s.theta)); };
V.Vector3.prototype.setFromMatrixPosition=function(m){ const e=m.elements; return this.set(e[12],e[13],e[14]); };
V.Vector3.prototype.applyMatrix3=function(m){ const e=m.elements, x=this.x, y=this.y, z=this.z; return this.set(e[0]*x+e[3]*y+e[6]*z,e[1]*x+e[4]*y+e[7]*z,e[2]*x+e[5]*y+e[8]*z); };
V.Vector3.prototype.project=function(cam){ return this.applyMatrix4(cam.matrixWorldInverse).applyMatrix4(cam.projectionMatrix); };
V.Vector3.prototype.unproject=function(cam){ return this.applyMatrix4(cam.projectionMatrixInverse).applyMatrix4(cam.matrixWorld); };
V.Vector3.prototype.setFromMatrixColumn=function(m,i){ return this.fromArray(m.elements,i*4); };
V.Vector3.prototype.manhattanLength=function(){ return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z); };
V.Vector3.prototype.floor=function(){ return this.set(Math.floor(this.x),Math.floor(this.y),Math.floor(this.z)); };
V.Vector3.prototype.subScalar=function(s){ return this.set(this.x-s,this.y-s,this.z-s); };
V.Vector3.prototype.clamp=function(a,b){ return this.set(Math.max(a.x,Math.min(b.x,this.x)),Math.max(a.y,Math.min(b.y,this.y)),Math.max(a.z,Math.min(b.z,this.z))); };
V.Vector3.prototype.projectOnPlane=function(n){ return this.addScaledVector(n,-this.dot(n)/n.lengthSq()); };
V.Vector3.prototype.reflect=function(n){ return this.addScaledVector(n,-2*this.dot(n)); };
V.Vector3.prototype.randomDirection=function(){ const t=Math.random()*Math.PI*2, u=Math.random()*2-1, c=Math.sqrt(1-u*u); return this.set(c*Math.cos(t),u,c*Math.sin(t)); };
V.Matrix4.prototype.set=function(a,b,c,d,e,f,g,h,i,j,k,l,m,n,o,p){ this.elements.set([a,e,i,m,b,f,j,n,c,g,k,o,d,h,l,p]); return this; };
V.Matrix4.prototype.lookAt=function(eye,target,up){ const z=new V.Vector3().subVectors(eye,target).normalize(), x=new V.Vector3().crossVectors(up,z).normalize(), y=new V.Vector3().crossVectors(z,x), e=this.elements;
  e[0]=x.x; e[1]=x.y; e[2]=x.z; e[4]=y.x; e[5]=y.y; e[6]=y.z; e[8]=z.x; e[9]=z.y; e[10]=z.z; return this; };
V.Matrix4.prototype.decompose=function(p,q,s){ const e=this.elements; let sx=Math.hypot(e[0],e[1],e[2]); const sy=Math.hypot(e[4],e[5],e[6]), sz=Math.hypot(e[8],e[9],e[10]);
  p.set(e[12],e[13],e[14]); const m=new V.Matrix4().copy(this), me=m.elements; for(let i=0;i<3;i++){ me[i]/=sx; me[4+i]/=sy; me[8+i]/=sz; } q.copy(quatFromMatrix(m)); s.set(sx,sy,sz); return this; };
V.Matrix4.prototype.extractRotation=function(m){ const e=m.elements, sx=1/Math.hypot(e[0],e[1],e[2]), sy=1/Math.hypot(e[4],e[5],e[6]), sz=1/Math.hypot(e[8],e[9],e[10]); this.identity(); const t=this.elements; for(let i=0;i<3;i++){ t[i]=e[i]*sx; t[4+i]=e[4+i]*sy; t[8+i]=e[8+i]*sz; } return this; };
V.Matrix4.prototype.makeRotationAxis=function(ax,a){ return this.makeRotationFromQuaternion(new V.Quaternion().setFromAxisAngle(ax,a)); };
V.Matrix4.prototype.getMaxScaleOnAxis=function(){ const e=this.elements; return Math.sqrt(Math.max(e[0]*e[0]+e[1]*e[1]+e[2]*e[2],e[4]*e[4]+e[5]*e[5]+e[6]*e[6],e[8]*e[8]+e[9]*e[9]+e[10]*e[10])); };
V.Matrix4.prototype.makeBasis=function(x,y,z){ this.identity(); const e=this.elements; e[0]=x.x; e[1]=x.y; e[2]=x.z; e[4]=y.x; e[5]=y.y; e[6]=y.z; e[8]=z.x; e[9]=z.y; e[10]=z.z; return this; };
V.Matrix4.prototype.transpose=function(){ const e=this.elements, o=new Float32Array(16); for(let r=0;r<4;r++) for(let c=0;c<4;c++) o[c*4+r]=e[r*4+c]; e.set(o); return this; };
V.Matrix4.prototype.equals=function(m){ for(let i=0;i<16;i++) if(this.elements[i]!==m.elements[i]) return false; return true; };
V.Quaternion.prototype.setFromRotationMatrix=function(m){ return this.copy(quatFromMatrix(m)); };
V.Quaternion.prototype.invert=function(){ this.x=-this.x; this.y=-this.y; this.z=-this.z; return this; }; V.Quaternion.prototype.conjugate=V.Quaternion.prototype.invert;
V.Quaternion.prototype.angleTo=function(q){ return 2*Math.acos(Math.abs(Math.max(-1,Math.min(1,this.x*q.x+this.y*q.y+this.z*q.z+this.w*q.w)))); };
V.Quaternion.prototype.dot=function(q){ return this.x*q.x+this.y*q.y+this.z*q.z+this.w*q.w; };
V.Quaternion.prototype.toArray=function(a=[],o=0){ a[o]=this.x; a[o+1]=this.y; a[o+2]=this.z; a[o+3]=this.w; return a; };
V.Quaternion.prototype.fromArray=function(a,o=0){ return this.set(a[o],a[o+1],a[o+2],a[o+3]); };
V.Quaternion.prototype.slerpQuaternions=function(a,b,t){ return this.copy(a).slerp(b,t); };
V.Vector4.prototype.multiplyScalar=function(s){ this.x*=s; this.y*=s; this.z*=s; this.w*=s; return this; }; V.Vector4.prototype.fromArray=function(a,o=0){ return this.set(a[o],a[o+1],a[o+2],a[o+3]); };
V.Vector4.prototype.clone=function(){ return new V.Vector4(this.x,this.y,this.z,this.w); };
V.Vector2.prototype.lengthSq=function(){ return this.x*this.x+this.y*this.y; }; V.Vector2.prototype.normalize=function(){ const l=this.length()||1; return this.set(this.x/l,this.y/l); };
V.Vector2.prototype.dot=function(v){ return this.x*v.x+this.y*v.y; }; V.Vector2.prototype.subVectors=function(a,b){ return this.set(a.x-b.x,a.y-b.y); }; V.Vector2.prototype.fromArray=function(a,o=0){ return this.set(a[o],a[o+1]); };
V.Vector2.prototype.divideScalar=function(s){ return this.set(this.x/s,this.y/s); }; V.Vector2.prototype.equals=function(v){ return v.x===this.x&&v.y===this.y; }; V.Vector2.prototype.addScaledVector=function(v,s){ return this.set(this.x+v.x*s,this.y+v.y*s); };
V.Color.prototype.getHex=function(){ const l2s=c=>{ c=Math.max(0,Math.min(1,c)); return c<.0031308?c*12.92:1.055*Math.pow(c,1/2.4)-.055; }; return (Math.round(l2s(this.r)*255)<<16)|(Math.round(l2s(this.g)*255)<<8)|Math.round(l2s(this.b)*255); };
V.Color.prototype.getHexString=function(){ return this.getHex().toString(16).padStart(6,'0'); };
V.Color.prototype.fromArray=function(a,o=0){ return this.setRGB(a[o],a[o+1],a[o+2]); }; V.Color.prototype.equals=function(c){ return c.r===this.r&&c.g===this.g&&c.b===this.b; };
V.Color.prototype.convertSRGBToLinear=function(){ const s=c=>c<=.04045?c/12.92:Math.pow((c+.055)/1.055,2.4); return this.setRGB(s(this.r),s(this.g),s(this.b)); };
V.Color.prototype.getHSL=function(t){ const l2s=c=>c<.0031308?c*12.92:1.055*Math.pow(c,1/2.4)-.055, r=l2s(this.r), g=l2s(this.g), b=l2s(this.b), mx=Math.max(r,g,b), mn=Math.min(r,g,b); let h=0, s=0; const l=(mx+mn)/2;
  if(mx!==mn){ const d=mx-mn; s=l>.5?d/(2-mx-mn):d/(mx+mn); h=mx===r?(g-b)/d+(g<b?6:0):mx===g?(b-r)/d+2:(r-g)/d+4; h/=6; } t.h=h; t.s=s; t.l=l; return t; };
V.Color.prototype.offsetHSL=function(h,s,l){ const t={}; this.getHSL(t); return this.setHSL(t.h+h,t.s+s,t.l+l); };
class Sphere{ constructor(c=new V.Vector3(),r=-1){ this.center=c; this.radius=r; this.isSphere=true; } set(c,r){ this.center.copy(c); this.radius=r; return this; } copy(s){ return this.set(s.center,s.radius); } clone(){ return new Sphere(this.center.clone(),this.radius); }
  isEmpty(){ return this.radius<0; } makeEmpty(){ this.center.set(0,0,0); this.radius=-1; return this; } containsPoint(p){ return p.distanceToSquared(this.center)<=this.radius*this.radius; } distanceToPoint(p){ return p.distanceTo(this.center)-this.radius; }
  applyMatrix4(m){ this.center.applyMatrix4(m); this.radius*=m.getMaxScaleOnAxis(); return this; } translate(o){ this.center.add(o); return this; } intersectsSphere(s){ const r=this.radius+s.radius; return s.center.distanceToSquared(this.center)<=r*r; }
  setFromPoints(pts,c){ if(c) this.center.copy(c); else new Box3().setFromPoints(pts).getCenter(this.center); let m=0; for(const p of pts) m=Math.max(m,this.center.distanceToSquared(p)); this.radius=Math.sqrt(m); return this; }
  expandByPoint(p){ if(this.isEmpty()){ this.center.copy(p); this.radius=0; return this; } const d=p.distanceTo(this.center); if(d>this.radius){ const h=(d-this.radius)/2; this.center.addScaledVector(new V.Vector3().subVectors(p,this.center).normalize(),h); this.radius+=h; } return this; }
  union(s){ if(s.isEmpty()) return this; if(this.isEmpty()) return this.copy(s); const d=s.center.distanceTo(this.center); if(d+s.radius<=this.radius) return this; if(d+this.radius<=s.radius) return this.copy(s);
    const r=(d+this.radius+s.radius)/2, dir=new V.Vector3().subVectors(s.center,this.center).normalize(); this.center.addScaledVector(dir,r-this.radius); this.radius=r; return this; }
  getBoundingBox(b){ b.min.copy(this.center).subScalar(this.radius); b.max.copy(this.center).addScalar(this.radius); return b; } }
class Box3{ constructor(min=new V.Vector3(Infinity,Infinity,Infinity),max=new V.Vector3(-Infinity,-Infinity,-Infinity)){ this.min=min; this.max=max; this.isBox3=true; }
  expandByObject(o){ o.updateWorldMatrix?o.updateWorldMatrix(false,false):o.updateMatrixWorld&&o.updateMatrixWorld(); const g=o.geometry; if(g){ if(!g.boundingBox) g.computeBoundingBox(); if(g.boundingBox) this.union(g.boundingBox.clone().applyMatrix4(o.matrixWorld)); } for(const c of o.children||[]) this.expandByObject(c); return this; }
  setFromObject(o){ this.makeEmpty(); return this.expandByObject(o); }
  set(a,b){ this.min.copy(a); this.max.copy(b); return this; } copy(b){ return this.set(b.min,b.max); } clone(){ return new Box3().copy(this); }
  makeEmpty(){ this.min.set(Infinity,Infinity,Infinity); this.max.set(-Infinity,-Infinity,-Infinity); return this; } expandByPoint(p){ this.min.min(p); this.max.max(p); return this; }
  expandByScalar(s){ this.min.addScalar(-s); this.max.addScalar(s); return this; } expandByVector(v){ this.min.sub(v); this.max.add(v); return this; } union(b){ this.min.min(b.min); this.max.max(b.max); return this; } intersect(b){ this.min.max(b.min); this.max.min(b.max); if(this.isEmpty()) this.makeEmpty(); return this; }
  setFromPoints(pts){ this.makeEmpty(); for(const p of pts) this.expandByPoint(p); return this; } setFromCenterAndSize(c,sz){ const h=sz.clone().multiplyScalar(.5); this.min.copy(c).sub(h); this.max.copy(c).add(h); return this; }
  setFromBufferAttribute(a){ this.makeEmpty(); const v=new V.Vector3(); for(let i=0;i<a.count;i++) this.expandByPoint(v.fromBufferAttribute(a,i)); return this; }
  setFromObject(o){ this.makeEmpty(); o.updateWorldMatrix(true,true); o.traverse(c=>{ const p=c.geometry&&c.geometry.attributes&&c.geometry.attributes.position; if(!p) return; const v=new V.Vector3(); for(let i=0;i<p.count;i++) this.expandByPoint(v.fromBufferAttribute(p,i).applyMatrix4(c.matrixWorld)); }); return this; }
  getCenter(t=new V.Vector3()){ return this.isEmpty()?t.set(0,0,0):t.addVectors(this.min,this.max).multiplyScalar(.5); } getSize(t=new V.Vector3()){ return this.isEmpty()?t.set(0,0,0):t.subVectors(this.max,this.min); } isEmpty(){ return this.max.x<this.min.x||this.max.y<this.min.y||this.max.z<this.min.z; }
  containsPoint(p){ return p.x>=this.min.x&&p.x<=this.max.x&&p.y>=this.min.y&&p.y<=this.max.y&&p.z>=this.min.z&&p.z<=this.max.z; } containsBox(b){ return this.containsPoint(b.min)&&this.containsPoint(b.max); }
  intersectsBox(b){ return !(b.max.x<this.min.x||b.min.x>this.max.x||b.max.y<this.min.y||b.min.y>this.max.y||b.max.z<this.min.z||b.min.z>this.max.z); }
  intersectsSphere(s){ return this.clampPoint(s.center,new V.Vector3()).distanceToSquared(s.center)<=s.radius*s.radius; } clampPoint(p,t){ return t.copy(p).clamp(this.min,this.max); } distanceToPoint(p){ return this.clampPoint(p,new V.Vector3()).distanceTo(p); }
  getBoundingSphere(s){ this.getCenter(s.center); s.radius=this.getSize(new V.Vector3()).length()*.5; return s; } translate(o){ this.min.add(o); this.max.add(o); return this; } equals(b){ return b.min.equals(this.min)&&b.max.equals(this.max); }
  applyMatrix4(m){ if(this.isEmpty()) return this; const pts=[]; for(let i=0;i<8;i++) pts.push(new V.Vector3(i&1?this.max.x:this.min.x,i&2?this.max.y:this.min.y,i&4?this.max.z:this.min.z).applyMatrix4(m)); return this.setFromPoints(pts); } }
class Frustum{ constructor(){ this.planes=Array.from({length:6},()=>new Plane()); }
  setFromProjectionMatrix(m){ const e=m.elements, P=this.planes, me=[e[0],e[1],e[2],e[3],e[4],e[5],e[6],e[7],e[8],e[9],e[10],e[11],e[12],e[13],e[14],e[15]];
    const set=(pl,x,y,z,w)=>{ pl.normal.set(x,y,z); const l=pl.normal.length(); pl.normal.multiplyScalar(1/l); pl.constant=w/l; };
    set(P[0],me[3]-me[0],me[7]-me[4],me[11]-me[8],me[15]-me[12]); set(P[1],me[3]+me[0],me[7]+me[4],me[11]+me[8],me[15]+me[12]); set(P[2],me[3]+me[1],me[7]+me[5],me[11]+me[9],me[15]+me[13]);
    set(P[3],me[3]-me[1],me[7]-me[5],me[11]-me[9],me[15]-me[13]); set(P[4],me[3]-me[2],me[7]-me[6],me[11]-me[10],me[15]-me[14]); set(P[5],me[3]+me[2],me[7]+me[6],me[11]+me[10],me[15]+me[14]); return this; }
  intersectsSphere(s){ for(const p of this.planes) if(p.distanceToPoint(s.center)<-s.radius) return false; return true; }
  intersectsBox(b){ const v=new V.Vector3(); for(const p of this.planes){ v.set(p.normal.x>0?b.max.x:b.min.x,p.normal.y>0?b.max.y:b.min.y,p.normal.z>0?b.max.z:b.min.z); if(p.distanceToPoint(v)<0) return false; } return true; }
  containsPoint(pt){ for(const p of this.planes) if(p.distanceToPoint(pt)<0) return false; return true; }
  intersectsObject(o){ const g=o.geometry; if(!g.boundingSphere) g.computeBoundingSphere(); return this.intersectsSphere(g.boundingSphere.clone().applyMatrix4(o.matrixWorld)); } }
V.BufferGeometry.prototype.computeBoundingBox=function(){ const p=this.attributes.position; this.boundingBox=p?new Box3().setFromBufferAttribute(p):new Box3(); return this; };
V.BufferGeometry.prototype.computeBoundingSphere=function(){ const p=this.attributes.position; const b=this.boundingBox&&this.boundingBox.isBox3?this.boundingBox:(this.computeBoundingBox(),this.boundingBox), c=b.getCenter(new V.Vector3()); let r=0; const v=new V.Vector3();
  if(p) for(let i=0;i<p.count;i++) r=Math.max(r,v.fromBufferAttribute(p,i).distanceToSquared(c)); this.boundingSphere=new Sphere(c,Math.sqrt(r)); return this; };
class Plane{ constructor(n=new V.Vector3(1,0,0),c=0){ this.normal=n; this.constant=c; } set(n,c){ this.normal.copy(n); this.constant=c; return this; } setFromNormalAndCoplanarPoint(n,p){ this.normal.copy(n); this.constant=-p.dot(this.normal); return this; } distanceToPoint(p){ return this.normal.dot(p)+this.constant; }
  setFromCoplanarPoints(a,b,c){ const n=new V.Vector3().subVectors(c,b).cross(new V.Vector3().subVectors(a,b)).normalize(); return this.setFromNormalAndCoplanarPoint(n,a); } projectPoint(p,t=new V.Vector3()){ return t.copy(p).addScaledVector(this.normal,-this.distanceToPoint(p)); } clone(){ return new Plane(this.normal.clone(),this.constant); } copy(p){ return this.set(p.normal,p.constant); } negate(){ this.constant*=-1; this.normal.negate(); return this; } }
class Ray{ constructor(o=new V.Vector3(),d=new V.Vector3(0,0,-1)){ this.origin=o; this.direction=d; } at(t,o=new V.Vector3()){ return o.copy(this.origin).addScaledVector(this.direction,t); }
  intersectPlane(pl,o){ const den=pl.normal.dot(this.direction); if(den===0) return null; const t=-(this.origin.dot(pl.normal)+pl.constant)/den; return t>=0?this.at(t,o):null; }
  intersectSphere(s,o){ const v=new V.Vector3().subVectors(s.center,this.origin), tca=v.dot(this.direction), d2=v.dot(v)-tca*tca, r2=s.radius*s.radius; if(d2>r2) return null; const thc=Math.sqrt(r2-d2), t0=tca-thc, t1=tca+thc; if(t1<0) return null; return this.at(t0<0?t1:t0,o); } }
class Raycaster{ constructor(){ this.ray=new Ray(); this.near=0; this.far=Infinity; this.params={}; }
  setFromCamera(ndc,cam){ cam.updateMatrixWorld(); this.ray.origin.setFromMatrixPosition(cam.matrixWorld); this.ray.direction.set(ndc.x,ndc.y,.5).unproject(cam).sub(this.ray.origin).normalize(); }
  intersectObject(o,rec=true,out=[]){ return out; } intersectObjects(){ return []; } }
class Clock{ constructor(){ this.t=performance.now(); } getDelta(){ const n=performance.now(), d=(n-this.t)/1000; this.t=n; return d; } getElapsedTime(){ return (performance.now()-this.t)/1000; } }
const DataUtils={ toHalfFloat:v=>BOLTX.toHalf(v), fromHalfFloat:h=>BRW.halfToFloat(h) };
/* ---------- materials ---------- */
class Material{ addEventListener(...x){ return EventDispatcher.prototype.addEventListener.apply(this,x); } removeEventListener(...x){ return EventDispatcher.prototype.removeEventListener.apply(this,x); } dispatchEvent(...x){ return EventDispatcher.prototype.dispatchEvent.apply(this,x); }
  constructor(o={}){ this.isMaterial=true; this.side=K.FrontSide; this.transparent=false; this.depthTest=true; this.depthWrite=true; this.colorWrite=true; this.blending=K.NormalBlending; this.visible=true; this.opacity=1;
    this.blendEquation=K.AddEquation; this.blendSrc=K.SrcAlphaFactor; this.blendDst=K.OneMinusSrcAlphaFactor; this.blendEquationAlpha=null; this.blendSrcAlpha=null; this.blendDstAlpha=null; this.depthFunc=K.LessEqualDepth;
    this.defines={}; this.userData={}; this.version=0; this.wireframe=false; this.polygonOffset=false; this.toneMapped=true; this.vertexColors=false; this.flatShading=false; this.alphaToCoverage=false; Object.assign(this,o); }
  set needsUpdate(v){ if(v) this.version++; } get needsUpdate(){ return false; } dispose(){} onBeforeRender(){} onBeforeCompile(){} customProgramCacheKey(){ return ''; } clone(){ const m=new this.constructor(); Object.assign(m,this); return m; } setValues(o){ Object.assign(this,o); } }
class ShaderMaterial extends Material{ constructor(o={}){ const {uniforms={},...rest}=o; super({vertexShader:'',fragmentShader:'',glslVersion:null,defaultAttributeValues:{color:[1,1,1],uv:[0,0],uv1:[0,0]},...rest}); this.uniforms=uniforms; this.isShaderMaterial=true; this.type='ShaderMaterial'; } }
class RawShaderMaterial extends ShaderMaterial{ constructor(o={}){ super(o); this.isRawShaderMaterial=true; this.type='RawShaderMaterial'; } }
class MeshBasicMaterial extends Material{ constructor(o={}){ const {color,...rest}=o; super(rest); this.color=new V.Color(color??0xffffff); this.map=this.map||null; this.isMeshBasicMaterial=true; this.fog=false; } }
class LineBasicMaterial extends MeshBasicMaterial{}
class MeshNormalMaterial extends MeshBasicMaterial{ constructor(o={}){ super(o); this.isMeshNormalMaterial=true; } }
// shadow-catcher planes: CVA's standard path has no shadow maps, so they draw nothing
class ShadowMaterial extends MeshBasicMaterial{ constructor(o={}){ super(o); this.isShadowMaterial=true; this.transparent=true; this.visible=false; } }
class MeshStandardMaterial extends MeshBasicMaterial{ constructor(o={}){ super(o); this.roughness=o.roughness??1; this.metalness=o.metalness??0; this.emissive=new V.Color(o.emissive??0); this.isMeshStandardMaterial=true; } }
// Phong shown through the physical template: shininess → roughness
class MeshPhongMaterial extends MeshStandardMaterial{ constructor(o={}){ const {shininess=30,specular,...r}=o; super(r); this.isMeshPhongMaterial=true; this.metalness=0; this.shininess=shininess; this.roughness=Math.sqrt(2/(shininess+2)); if(specular!==undefined) this.specular=specular; } }
/* PMREM: a scene, cube or equirect → a GGX-prefiltered cube with a mip per roughness step (BRW's prefilter, as the studio env) */
class PMREMGenerator{ constructor(renderer){ this.renderer=renderer; }
  _fromCube(src,srcSize,size){ const M=Math.max(1,Math.min(9,Math.log2(size)|0)), pre=PMREMGenerator.pre||(PMREMGenerator.pre=BRW.prog(BRW.PREFILTER_FS)); gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_CUBE_MAP,src); gl.generateMipmap(gl.TEXTURE_CUBE_MAP); gl.bindTexture(gl.TEXTURE_CUBE_MAP,null); gl.activeTexture(gl.TEXTURE0);
    const env=BRW.cubeTex(size,M); for(let m=0;m<M;m++) BRW.renderCube(pre,{uSrc:src,uRough:M>1?m/(M-1):0,uSrcSize:srcSize,uMode:0},env,size>>m,m);
    const texture={isTexture:true,__glRaw:env,isRenderTargetTexture:true,isCubeTexture:true,mipmaps:new Array(M),version:0,image:{width:size,height:size},dispose(){ gl.deleteTexture(env); }};
    return {texture,width:size,height:size,dispose(){ texture.dispose(); }}; }
  fromScene(scene,sigma=0,near=.1,far=100,o={}){ const size=o.size||256, r=this.renderer, rt=new WebGLCubeRenderTarget(size,{type:K.HalfFloatType,generateMipmaps:true,minFilter:K.LinearMipmapLinearFilter}); const cam=new CubeCamera(near,far,rt); if(o.position) cam.position.copy(o.position);
    const prev=r.getRenderTarget(), cc=r.getClearColor(), ca=r.getClearAlpha(), ac=r.autoClear; r.setClearColor(scene.background&&scene.background.isColor?scene.background:new V.Color(0,0,0),1); r.autoClear=true; cam.update(r,scene); r.autoClear=ac; r.setClearColor(cc,ca); r.setRenderTarget(prev);
    const out=this._fromCube(rt.__ensure().texs[0],size,Math.min(size,256)); out.__src=rt; return out; }
  fromCubemap(tex){ const sz=(tex.image&&tex.image.width)||(tex.__rt&&tex.__rt.width)||256; return this._fromCube(glTex(tex),sz,Math.min(sz,256)); }
  fromEquirectangular(tex){ const sc=new Scene(), m=new ShaderMaterial({side:K.BackSide,depthTest:false,depthWrite:false,uniforms:{tEq:{value:tex}},vertexShader:'out vec3 vDir; void main(){ vDir=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader:'uniform sampler2D tEq; in vec3 vDir; out vec4 oc; void main(){ vec3 d=normalize(vDir); vec2 uv=vec2(atan(d.z,d.x)/6.2831853+.5, asin(clamp(d.y,-1.,1.))/3.1415927+.5); oc=vec4(texture(tEq,uv).rgb,1.); }'});
    sc.add(new Mesh(new V.SphereGeometry(10,32,16),m)); return this.fromScene(sc,0,.1,100,{size:256}); }
  compileEquirectangularShader(){} compileCubemapShader(){} dispose(){} }
/* three's curve/shape maths (new_effects47x) — every geometry it generates is copied into a CV3 buffer geometry */
const toCV=(g,t)=>{ for(const k in g.attributes){ const a=g.attributes[k]; t.setAttribute(k,new V.BufferAttribute(a.array,a.itemSize,a.normalized)); } if(g.index) t.setIndex(new V.BufferAttribute(g.index.array instanceof Uint32Array?g.index.array:new Uint32Array(g.index.array),1));
  t.groups=g.groups.map(x=>({...x})); t.parameters=g.parameters; return t; };
const wrapGeo=X=>class extends V.BufferGeometry{ constructor(...a){ super(); toCV(new X(...a),this); this.type=X.name; } };
const XG={ShapeGeometry:wrapGeo(THREEX.ShapeGeometry),ExtrudeGeometry:wrapGeo(THREEX.ExtrudeGeometry),TubeGeometry:wrapGeo(THREEX.TubeGeometry),EdgesGeometry:wrapGeo(THREEX.EdgesGeometry),WireframeGeometry:wrapGeo(THREEX.WireframeGeometry)};
// curves hand back three's vectors: give them the CV3 methods days call on results
const XC={Shape:THREEX.Shape,Path:THREEX.Path,ShapePath:THREEX.ShapePath,ShapeUtils:THREEX.ShapeUtils,Curve:THREEX.Curve,CurvePath:THREEX.CurvePath,CatmullRomCurve3:THREEX.CatmullRomCurve3,CubicBezierCurve3:THREEX.CubicBezierCurve3,QuadraticBezierCurve3:THREEX.QuadraticBezierCurve3,
  LineCurve3:THREEX.LineCurve3,EllipseCurve:THREEX.EllipseCurve,ArcCurve:THREEX.ArcCurve,SplineCurve:THREEX.SplineCurve,LineCurve:THREEX.LineCurve,CubicBezierCurve:THREEX.CubicBezierCurve,QuadraticBezierCurve:THREEX.QuadraticBezierCurve};
/* skins, clips and a GLB loader (meshes, materials with their images, skins, animation clips) */
class Bone extends Object3D{ constructor(){ super(); this.isBone=true; this.type='Bone'; } }
class Skeleton{ constructor(bones=[],inv=[]){ this.bones=bones; this.boneInverses=inv.length?inv:bones.map(b=>new V.Matrix4().copy(b.matrixWorld).invert()); this.boneMatrices=new Float32Array(bones.length*16); this.boneTexture=null; }
  update(){ const m=new V.Matrix4(); for(let i=0;i<this.bones.length;i++){ m.multiplyMatrices(this.bones[i].matrixWorld,this.boneInverses[i]); this.boneMatrices.set(m.elements,i*16); } if(this.boneTexture) this.boneTexture.needsUpdate=true; }
  computeBoneTexture(){ let size=Math.max(4,Math.ceil(Math.sqrt(this.bones.length*4))); size=Math.ceil(size/4)*4; const a=new Float32Array(size*size*4); a.set(this.boneMatrices); this.boneMatrices=a; this.boneTexture=new DataTexture(a,size,size,K.RGBAFormat,K.FloatType); this.boneTexture.needsUpdate=true; return this; }
  getBoneByName(n){ return this.bones.find(b=>b.name===n); } pose(){} dispose(){} }
class SkinnedMesh extends Mesh{ constructor(g,m){ super(g,m); this.isSkinnedMesh=true; this.type='SkinnedMesh'; this.bindMode='attached'; this.bindMatrix=new V.Matrix4(); this.bindMatrixInverse=new V.Matrix4(); this.skeleton=null; }
  updateMatrixWorld(f){ super.updateMatrixWorld(f); if(this.bindMode==='attached') this.bindMatrixInverse.copy(this.matrixWorld).invert(); else if(this.bindMode==='detached') this.bindMatrixInverse.copy(this.bindMatrix).invert(); }
  updateWorldMatrix(p,c){ super.updateWorldMatrix(p,c); if(this.bindMode==='attached') this.bindMatrixInverse.copy(this.matrixWorld).invert(); }
  getVertexPosition(i,t){ t.fromBufferAttribute(this.geometry.attributes.position,i); return this.applyBoneTransform(i,t); }
  applyBoneTransform(i,v){ const sk=this.skeleton, g=this.geometry, si=g.attributes.skinIndex.array, sw=g.attributes.skinWeight.array, base=v.clone().applyMatrix4(this.bindMatrix), m=new V.Matrix4(), p=new V.Vector3(); v.set(0,0,0);
    for(let k=0;k<4;k++){ const w=sw[i*4+k]; if(!w) continue; const b=si[i*4+k]; m.multiplyMatrices(sk.bones[b].matrixWorld,sk.boneInverses[b]); v.addScaledVector(p.copy(base).applyMatrix4(m),w); } return v.applyMatrix4(this.bindMatrixInverse); }
  bind(sk,bm){ this.skeleton=sk; if(!bm){ this.updateMatrixWorld(true); bm=this.matrixWorld; } this.bindMatrix.copy(bm); this.bindMatrixInverse.copy(bm).invert(); } normalizeSkinWeights(){} }
class KeyframeTrack{ constructor(name,times,values,interpolation){ this.name=name; this.times=Float32Array.from(times); this.values=Float32Array.from(values); this.interpolation=interpolation; } getValueSize(){ return this.values.length/this.times.length; } clone(){ return new this.constructor(this.name,this.times,this.values); } }
class VectorKeyframeTrack extends KeyframeTrack{ get ValueTypeName(){ return 'vector'; } } class QuaternionKeyframeTrack extends KeyframeTrack{ get ValueTypeName(){ return 'quaternion'; } } class NumberKeyframeTrack extends KeyframeTrack{}
class AnimationClip{ constructor(name='',duration=-1,tracks=[]){ this.name=name; this.tracks=tracks; this.duration=duration; this.uuid='c'+(++objId); if(duration<0) this.resetDuration(); }
  resetDuration(){ let d=0; for(const t of this.tracks) d=Math.max(d,t.times[t.times.length-1]||0); this.duration=d; return this; } clone(){ const c=new AnimationClip(this.name,this.duration,this.tracks.map(t=>t.clone())); c.blendMode=this.blendMode; return c; } }
/* AnimationMixer: clip actions with weights, fades and additive blending, sampled linearly (quaternions slerped) */
const AdditiveAnimationBlendMode=2501, NormalAnimationBlendMode=2500, LoopOnce=2200, LoopRepeat=2201, LoopPingPong=2202;
const sampleTrack=(t,time,out)=>{ const T=t.times, Vv=t.values, n=Vv.length/T.length; let i=0; if(time<=T[0]){ for(let k=0;k<n;k++) out[k]=Vv[k]; return out; } if(time>=T[T.length-1]){ const o=(T.length-1)*n; for(let k=0;k<n;k++) out[k]=Vv[o+k]; return out; }
  let lo=0, hi=T.length-1; while(hi-lo>1){ const m=(lo+hi)>>1; if(T[m]<=time) lo=m; else hi=m; } i=lo; const a=(time-T[i])/(T[i+1]-T[i]), o0=i*n, o1=o0+n;
  if(t instanceof QuaternionKeyframeTrack){ const q0=new V.Quaternion(Vv[o0],Vv[o0+1],Vv[o0+2],Vv[o0+3]), q1=new V.Quaternion(Vv[o1],Vv[o1+1],Vv[o1+2],Vv[o1+3]); q0.slerp(q1,a); out[0]=q0.x; out[1]=q0.y; out[2]=q0.z; out[3]=q0.w; return out; }
  if(t.interpolation==='STEP'){ for(let k=0;k<n;k++) out[k]=Vv[o0+k]; return out; } for(let k=0;k<n;k++) out[k]=Vv[o0+k]+(Vv[o1+k]-Vv[o0+k])*a; return out; };
class AnimationAction{ constructor(mixer,clip,root){ this._mixer=mixer; this._clip=clip; this.root=root; this.time=0; this.timeScale=1; this.weight=1; this.enabled=true; this.loop=LoopRepeat; this.repetitions=Infinity; this.clampWhenFinished=false; this.paused=false; this.running=false; this.blendMode=clip.blendMode??NormalAnimationBlendMode; this._fade=null; this._ts=null; }
  getClip(){ return this._clip; } getMixer(){ return this._mixer; } getRoot(){ return this.root; } play(){ this.running=true; return this; } stop(){ this.running=false; this._fade=null; return this; } reset(){ this.paused=false; this.enabled=true; this.time=0; this._fade=null; this._ts=null; return this; }
  isRunning(){ return this.enabled&&!this.paused&&this.running; } isScheduled(){ return this.running; } setLoop(m,r){ this.loop=m; this.repetitions=r; return this; }
  setEffectiveWeight(w){ this.weight=w; this.enabled=true; this._fade=null; return this; } getEffectiveWeight(){ return this.weight; } setEffectiveTimeScale(s){ this.timeScale=s; this._ts=null; return this; } getEffectiveTimeScale(){ return this.timeScale; } setDuration(d){ this.timeScale=this._clip.duration/d; return this; }
  fadeIn(d){ return this._scheduleFade(d,0,1); } fadeOut(d){ return this._scheduleFade(d,1,0); } _scheduleFade(d,a,b){ this._fade={t:0,d,a,b}; this.weight=a; return this; }
  crossFadeFrom(prev,d,warp){ prev.fadeOut(d); this.fadeIn(d); if(warp){ const a=this._clip.duration, b=prev._clip.duration; prev._ts={t:0,d,a:1,b:b/a}; this._ts={t:0,d,a:a/b,b:1}; } return this; } crossFadeTo(next,d,warp){ return next.crossFadeFrom(this,d,warp); }
  stopFading(){ this._fade=null; return this; } halt(d){ return this.fadeOut(d); } warp(a,b,d){ this._ts={t:0,d,a,b}; return this; }
  _tick(dt){ if(!this.running||!this.enabled) return; if(this._fade){ const f=this._fade; f.t+=dt; const k=Math.min(1,f.t/f.d); this.weight=f.a+(f.b-f.a)*k; if(k>=1){ this._fade=null; if(f.b===0){ this.running=false; this.weight=0; } } }
    if(this._ts){ const w=this._ts; w.t+=dt; const k=Math.min(1,w.t/w.d); this.timeScale=w.a+(w.b-w.a)*k; if(k>=1) this._ts=null; }
    if(this.paused) return; const D=this._clip.duration; this.time+=dt*this.timeScale; if(D>0){ if(this.loop===LoopOnce){ if(this.time>=D){ this.time=D; if(!this.clampWhenFinished) this.running=false; } } else this.time=((this.time%D)+D)%D; } } }
class AnimationMixer extends EventDispatcher{ constructor(root){ super(); this._root=root; this._actions=[]; this.time=0; this.timeScale=1; this._bind=new Map(); }
  clipAction(clip,root){ if(typeof clip==='string') clip=this._clips&&this._clips[clip]; let a=this._actions.find(x=>x._clip===clip); if(!a){ a=new AnimationAction(this,clip,root||this._root); this._actions.push(a); } return a; }
  existingAction(clip){ return this._actions.find(x=>x._clip===clip)||null; } stopAllAction(){ this._actions.forEach(a=>a.stop()); return this; } getRoot(){ return this._root; } uncacheClip(){} uncacheAction(){} uncacheRoot(){}
  _target(name){ if(this._bind.has(name)) return this._bind.get(name); const dot=name.lastIndexOf('.'), node=name.slice(0,dot), prop=name.slice(dot+1); let obj=null; this._root.traverse(o=>{ if(!obj&&(o.name===node||o.uuid===node)) obj=o; });
    const b=obj&&obj[prop]?{obj,prop,rest:prop==='quaternion'?[obj.quaternion.x,obj.quaternion.y,obj.quaternion.z,obj.quaternion.w]:[obj[prop].x,obj[prop].y,obj[prop].z]}:null; this._bind.set(name,b); return b; }
  setTime(t){ this.time=0; for(const a of this._actions) a.time=0; return this.update(t); }
  update(dt){ dt*=this.timeScale; this.time+=dt; const acc=new Map(), tmp=new Float32Array(16);
    for(const a of this._actions) a._tick(dt);
    const live=this._actions.filter(a=>a.running&&a.enabled&&a.weight>0);
    for(const a of live) if(a.blendMode!==AdditiveAnimationBlendMode) for(const t of a._clip.tracks){ const b=this._target(t.name); if(!b) continue; const v=sampleTrack(t,a.time,tmp); let e=acc.get(b); if(!e){ e={w:0,v:b.prop==='quaternion'?new V.Quaternion(0,0,0,1):new V.Vector3()}; acc.set(b,e); }
        const w=a.weight, nw=e.w+w; if(b.prop==='quaternion'){ const q=new V.Quaternion(v[0],v[1],v[2],v[3]); if(e.w===0) e.v.copy(q); else e.v.slerp(q,w/nw); } else { const p=new V.Vector3(v[0],v[1],v[2]); if(e.w===0) e.v.copy(p); else e.v.lerp(p,w/nw); } e.w=nw; }
    for(const [b,e] of acc){ const o=b.obj[b.prop]; if(b.prop==='quaternion'){ const rest=new V.Quaternion(...b.rest); if(e.w<1) rest.slerp(e.v,e.w); else rest.copy(e.v); o.copy(rest); } else { const rest=new V.Vector3(...b.rest); if(e.w<1) rest.lerp(e.v,e.w); else rest.copy(e.v); o.copy(rest); } }
    for(const a of live) if(a.blendMode===AdditiveAnimationBlendMode) for(const t of a._clip.tracks){ const b=this._target(t.name); if(!b) continue; const v=sampleTrack(t,a.time,tmp), w=a.weight;
        if(b.prop==='quaternion'){ const q=new V.Quaternion().slerp(new V.Quaternion(v[0],v[1],v[2],v[3]),w); b.obj.quaternion.multiply(q); } else b.obj[b.prop].add(new V.Vector3(v[0]*w,v[1]*w,v[2]*w)); }
    for(const [b] of acc) b.obj._syncEuler&&b.prop==='quaternion'&&b.obj._syncEuler(); return this; } }
const AnimationUtils={ makeClipAdditive(clip,refFrame=0,ref=clip,fps=30){ const t0=refFrame/fps, tmp=new Float32Array(16);
    for(const t of clip.tracks){ const rt=ref.tracks.find(x=>x.name===t.name); if(!rt) continue; const r=sampleTrack(rt,t0,tmp).slice(0,t.getValueSize()), n=t.getValueSize();
      for(let i=0;i<t.times.length;i++){ const o=i*n; if(t instanceof QuaternionKeyframeTrack){ const q=new V.Quaternion(r[0],r[1],r[2],r[3]).conjugate().multiply(new V.Quaternion(t.values[o],t.values[o+1],t.values[o+2],t.values[o+3])).normalize(); t.values[o]=q.x; t.values[o+1]=q.y; t.values[o+2]=q.z; t.values[o+3]=q.w; }
        else for(let k=0;k<n;k++) t.values[o+k]-=r[k]; } } clip.blendMode=AdditiveAnimationBlendMode; return clip; },
  subclip(clip,name,start,end,fps=30){ const c=clip.clone(); c.name=name; let min=Infinity; for(const t of c.tracks){ const n=t.getValueSize(), T=[], Vv=[]; for(let i=0;i<t.times.length;i++){ const f=t.times[i]*fps; if(f<start||f>=end) continue; T.push(t.times[i]); for(let k=0;k<n;k++) Vv.push(t.values[i*n+k]); }
      t.times=Float32Array.from(T); t.values=Float32Array.from(Vv); if(T.length) min=Math.min(min,T[0]); } c.tracks=c.tracks.filter(t=>t.times.length); if(min!==Infinity) for(const t of c.tracks) for(let i=0;i<t.times.length;i++) t.times[i]-=min; c.blendMode=clip.blendMode; c.resetDuration(); return c; } };
const GLTF_COMP={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT2:4,MAT3:9,MAT4:16}, GLTF_CT={5120:Int8Array,5121:Uint8Array,5122:Int16Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array};
const GLTF_ATTR={POSITION:'position',NORMAL:'normal',TEXCOORD_0:'uv',TEXCOORD_1:'uv1',COLOR_0:'color',TANGENT:'tangent',JOINTS_0:'skinIndex',WEIGHTS_0:'skinWeight'};
class GLTFLoader extends Loader{ load(url,onLoad,onProgress,onError){ cvFetch(this.path+url).then(r=>{ if(!r.ok) throw new Error('GLTF '+url+' '+r.status); return r.arrayBuffer(); }).then(b=>this.parseAsync(b)).then(g=>onLoad&&onLoad(g)).catch(e=>onError?onError(e):console.error(e)); }
  setDRACOLoader(){ return this; } setKTX2Loader(){ return this; } setMeshoptDecoder(){ return this; } register(){ return this; }
  parse(buf,path,onLoad,onError){ this.parseAsync(buf).then(onLoad,onError); }
  async parseAsync(buf){ const dv=new DataView(buf); let J, BIN=null;
    if(dv.getUint32(0,true)===0x46546c67){ let o=12; while(o<buf.byteLength){ const len=dv.getUint32(o,true), type=dv.getUint32(o+4,true); if(type===0x4e4f534a) J=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,o+8,len))); else if(type===0x004e4942) BIN=buf.slice(o+8,o+8+len); o+=8+len; } }
    else J=JSON.parse(new TextDecoder().decode(new Uint8Array(buf)));
    const acc=i=>{ const a=J.accessors[i], n=GLTF_COMP[a.type], C=GLTF_CT[a.componentType], bv=J.bufferViews[a.bufferView], bytes=C.BYTES_PER_ELEMENT, stride=bv.byteStride||n*bytes, off=(bv.byteOffset||0)+(a.byteOffset||0);
      let arr; if(stride===n*bytes) arr=new C(BIN.slice(off,off+a.count*n*bytes)); else { arr=new C(a.count*n); const src=new DataView(BIN); const get={1:'getInt8',2:'getInt16',4:C===Float32Array?'getFloat32':'getUint32'}[bytes];
        for(let k=0;k<a.count;k++) for(let c=0;c<n;c++){ const p=off+k*stride+c*bytes; arr[k*n+c]=C===Uint8Array?src.getUint8(p):C===Uint16Array?src.getUint16(p,true):src[get](p,true); } }
      return {arr,n,norm:!!a.normalized,count:a.count}; };
    const imgs=await Promise.all((J.images||[]).map(async im=>{ try{ let blob; if(im.bufferView!==undefined){ const bv=J.bufferViews[im.bufferView]; blob=new Blob([new Uint8Array(BIN,bv.byteOffset||0,bv.byteLength)],{type:im.mimeType||'image/png'}); } else blob=await (await fetch(im.uri)).blob();
        return await createImageBitmap(blob,{colorSpaceConversion:'none'}); }catch(e){ console.warn('GLTF image',e); return null; } }));
    const texs=(J.textures||[]).map(t=>{ const im=imgs[t.source]; if(!im) return null; const tx=new Texture(im); tx.flipY=false; tx.wrapS=tx.wrapT=K.RepeatWrapping; tx.minFilter=K.LinearMipmapLinearFilter; tx.generateMipmaps=true; tx.version=1; return tx; });
    const mats=(J.materials||[]).map(m=>{ const pb=m.pbrMetallicRoughness||{}, bc=pb.baseColorFactor||[1,1,1,1]; const mt=new MeshStandardMaterial({roughness:pb.roughnessFactor??1,metalness:pb.metallicFactor??1});
      mt.color.setRGB(bc[0],bc[1],bc[2]); mt.opacity=bc[3]; mt.name=m.name||''; mt.map=pb.baseColorTexture?texs[pb.baseColorTexture.index]:null; if(mt.map) mt.map.colorSpace='srgb';
      mt.normalMap=m.normalTexture?texs[m.normalTexture.index]:null; mt.normalScale=new V.Vector2(m.normalTexture?.scale??1,m.normalTexture?.scale??1); mt.roughnessMap=mt.metalnessMap=pb.metallicRoughnessTexture?texs[pb.metallicRoughnessTexture.index]:null;
      mt.aoMap=m.occlusionTexture?texs[m.occlusionTexture.index]:null; mt.emissiveMap=m.emissiveTexture?texs[m.emissiveTexture.index]:null; if(m.emissiveFactor) mt.emissive.setRGB(...m.emissiveFactor); mt.side=m.doubleSided?K.DoubleSide:K.FrontSide; return mt; });
    const geoCache=new Map(); const prim=p=>{ const key=JSON.stringify([p.attributes,p.indices]); if(geoCache.has(key)) return geoCache.get(key); const g=new V.BufferGeometry();
      for(const k in p.attributes){ const a=acc(p.attributes[k]); let arr=a.arr; const name=GLTF_ATTR[k]||k.toLowerCase(); if(name==='skinIndex'&&!(arr instanceof Float32Array)) arr=Float32Array.from(arr);
        if(a.norm&&!(arr instanceof Float32Array)&&name!=='skinIndex'){ const mx={1:127,2:32767}[arr.BYTES_PER_ELEMENT]*(arr instanceof Uint8Array||arr instanceof Uint16Array?2:1)+(arr instanceof Uint8Array||arr instanceof Uint16Array?1:0); arr=Float32Array.from(arr,v=>v/mx); }
        if(name==='color'&&a.n===4){ const c=new Float32Array(a.count*3); for(let i=0;i<a.count;i++){ c[i*3]=arr[i*4]; c[i*3+1]=arr[i*4+1]; c[i*3+2]=arr[i*4+2]; } arr=c; g.setAttribute(name,new V.BufferAttribute(arr,3)); continue; }
        g.setAttribute(name,new V.BufferAttribute(arr instanceof Float32Array?arr:Float32Array.from(arr),a.n)); }
      if(p.indices!==undefined) g.setIndex(new V.BufferAttribute(Uint32Array.from(acc(p.indices).arr),1)); geoCache.set(key,g); return g; };
    const nodes=(J.nodes||[]).map((n,i)=>{ const isBone=(J.skins||[]).some(s=>s.joints.includes(i)); const o=isBone?new Bone():new Group(); o.name=(n.name||'').replace(/\s/g,'_').replace(/[\[\]\.:\/]/g,''); // three's PropertyBinding.sanitizeNodeName 
      if(n.matrix){ const m=new V.Matrix4(); m.elements.set(n.matrix); m.decompose(o.position,o.quaternion,o.scale); } else { if(n.translation) o.position.fromArray(n.translation); if(n.rotation) o.quaternion.fromArray(n.rotation); if(n.scale) o.scale.fromArray(n.scale); }
      o._syncEuler&&o._syncEuler(); return o; });
    (J.nodes||[]).forEach((n,i)=>{ const o=nodes[i];
      if(n.mesh!==undefined){ const M=J.meshes[n.mesh]; const ms=M.primitives.map(p=>{ const g=prim(p), mt=p.material!==undefined?mats[p.material]:new MeshStandardMaterial(); const mesh=n.skin!==undefined?new SkinnedMesh(g,mt):(p.mode===0?new Points(g,mt):new Mesh(g,mt)); mesh.name=M.name||n.name||''; return mesh; });
        if(ms.length===1&&!o.isBone){ const m=ms[0]; m.name=o.name||m.name; m.position.copy(o.position); m.quaternion.copy(o.quaternion); m.scale.copy(o.scale); m._syncEuler(); nodes[i]=m; } else ms.forEach(m=>o.add(m)); } });
    (J.nodes||[]).forEach((n,i)=>{ for(const c of n.children||[]) nodes[i].add(nodes[c]); });
    const scene=new Group(); scene.name='Scene'; for(const i of (J.scenes&&J.scenes[J.scene||0]?J.scenes[J.scene||0].nodes:[])) scene.add(nodes[i]); scene.updateMatrixWorld(true);
    (J.nodes||[]).forEach((n,i)=>{ if(n.skin===undefined) return; const sk=J.skins[n.skin], bones=sk.joints.map(j=>nodes[j]); let inv=[]; if(sk.inverseBindMatrices!==undefined){ const a=acc(sk.inverseBindMatrices).arr; inv=bones.map((_,k)=>{ const m=new V.Matrix4(); m.elements.set(a.subarray(k*16,k*16+16)); return m; }); }
      const skel=new Skeleton(bones,inv); nodes[i].traverse(o=>{ if(o.isSkinnedMesh) o.bind(skel,new V.Matrix4()); }); }); // as three's loader: identity bind matrix
    const animations=(J.animations||[]).map((A,ai)=>{ const tracks=A.channels.map(ch=>{ const smp=A.samplers[ch.sampler], node=nodes[ch.target.node]; if(!node) return null; const t=acc(smp.input).arr, v=acc(smp.output); let vals=v.arr;
        if(!(vals instanceof Float32Array)){ const mx={1:127,2:32767}[vals.BYTES_PER_ELEMENT]; vals=Float32Array.from(vals,x=>Math.max(x/mx,-1)); }
        const nm=(node.name||node.uuid)+'.'+({translation:'position',rotation:'quaternion',scale:'scale',weights:'morphTargetInfluences'}[ch.target.path]); const Tr=ch.target.path==='rotation'?QuaternionKeyframeTrack:ch.target.path==='weights'?NumberKeyframeTrack:VectorKeyframeTrack;
        return new Tr(nm,t,vals,smp.interpolation); }).filter(Boolean); return new AnimationClip(A.name||('animation_'+ai),-1,tracks); });
    return {scene,scenes:[scene],animations,cameras:[],asset:J.asset,parser:{json:J},userData:{}}; } }
/* MeshStandardMaterial: three's physical shading at the same #include points a day's onBeforeCompile patches
   (begin/project_vertex, color/roughness/metalness/ao/dithering_fragment), lit by its environment (PMREM cube) */
const STD_VS=`#include <common>
varying vec3 vViewPosition; varying vec3 vNormal;
void main(){
  #include <beginnormal_vertex>
#ifdef USE_INSTANCING
  objectNormal = mat3(instanceMatrix) * objectNormal;
#endif
  vec3 transformedNormal = normalMatrix * objectNormal;
#ifdef FLIP_SIDED
  transformedNormal = -transformedNormal;
#endif
  vNormal = normalize(transformedNormal);
  #include <begin_vertex>
  #include <project_vertex>
  vViewPosition = -mvPosition.xyz;
}`;
const STD_FS=`#include <common>
uniform vec3 diffuse; uniform vec3 emissive; uniform float roughness; uniform float metalness; uniform float opacity;
uniform samplerCube envMap; uniform float envMapIntensity; uniform float envMaxLod; uniform float hasEnv;
uniform sampler2D map; uniform float hasMap;
uniform vec3 ambientLightColor, hemiSky, hemiGround, hemiDir; uniform float numDir, numPt; uniform vec3 dirDir[4]; uniform vec3 dirCol[4]; uniform vec3 ptPos[4]; uniform vec3 ptCol[4]; uniform vec2 ptFall[4];
varying vec3 vViewPosition; varying vec3 vNormal;
float D_GGXs(float a,float NoH){ float a2=a*a; float d=NoH*NoH*(a2-1.)+1.; return a2/(PI*d*d); }
float V_GGXs(float a,float NoL,float NoV){ float a2=a*a; float gv=NoL*sqrt(a2+(1.-a2)*NoV*NoV), gl=NoV*sqrt(a2+(1.-a2)*NoL*NoL); return .5/max(gv+gl,1e-6); }
struct ReflectedLight { vec3 directDiffuse; vec3 directSpecular; vec3 indirectDiffuse; vec3 indirectSpecular; };
struct PhysicalMaterial { vec3 diffuseColor; float roughness; vec3 specularColor; float specularF90; };
vec2 DFGApprox(vec3 n, vec3 v, float r){ const vec4 c0=vec4(-1.,-.0275,-.572,.022); const vec4 c1=vec4(1.,.0425,1.04,-.04); vec4 rr=r*c0+c1;
  float dotNV=clamp(dot(n,v),0.,1.); float a004=min(rr.x*rr.x,exp2(-9.28*dotNV))*rr.x+rr.y; return vec2(-1.04,1.04)*a004+rr.zw; }
void main(){
  vec4 diffuseColor = vec4(diffuse, opacity);
  ReflectedLight reflectedLight = ReflectedLight(vec3(0.),vec3(0.),vec3(0.),vec3(0.));
  vec3 totalEmissiveRadiance = emissive;
  #include <color_fragment>
  #include <roughnessmap_fragment>
  #include <metalnessmap_fragment>
  float faceDirection = gl_FrontFacing ? 1.0 : -1.0;
  vec3 normal = normalize(vNormal);
#ifdef DOUBLE_SIDED
  normal *= faceDirection;
#endif
  vec3 geometryViewDir = normalize(vViewPosition);
  PhysicalMaterial material;
  material.diffuseColor = diffuseColor.rgb * (1.0 - metalnessFactor);
  material.roughness = clamp(roughnessFactor, 0.0525, 1.0);
  material.specularColor = mix(vec3(0.04), diffuseColor.rgb, metalnessFactor);
  material.specularF90 = 1.0;
  if (hasEnv > 0.5) {
    vec3 wn = inverseTransformDirection(normal, viewMatrix);
    vec3 irr = textureLod(envMap, wn, envMaxLod).rgb * envMapIntensity;
    vec3 rv = reflect(-geometryViewDir, normal); rv = normalize(mix(rv, normal, material.roughness * material.roughness)); rv = inverseTransformDirection(rv, viewMatrix);
    vec3 rad = textureLod(envMap, rv, material.roughness * envMaxLod).rgb * envMapIntensity;
    vec2 fab = DFGApprox(normal, geometryViewDir, material.roughness);
    reflectedLight.indirectSpecular += rad * (material.specularColor * fab.x + material.specularF90 * fab.y);
    reflectedLight.indirectDiffuse += irr * material.diffuseColor;
  }
  { vec3 Ld=(ambientLightColor+mix(hemiGround,hemiSky,dot(normal,normalize((viewMatrix*vec4(hemiDir,0.)).xyz))*.5+.5));
    reflectedLight.indirectDiffuse += Ld*material.diffuseColor*RECIPROCAL_PI;
    float a=material.roughness*material.roughness, NoV=clamp(dot(normal,geometryViewDir),1e-4,1.);
    for(int i=0;i<8;i++){ vec3 L, C; if(i<4){ if(float(i)>=numDir) continue; L=normalize((viewMatrix*vec4(dirDir[i],0.)).xyz); C=dirCol[i]; }
      else { int j=i-4; if(float(j)>=numPt) continue; vec3 lp=(viewMatrix*vec4(ptPos[j],1.)).xyz+vViewPosition; float d=length(lp); L=lp/d;
        float fall=ptFall[j].x>0.?pow(clamp(1.-pow(d/ptFall[j].x,4.),0.,1.),2.):1.; C=ptCol[j]*fall/max(pow(d,ptFall[j].y),.01); }
      float NoL=clamp(dot(normal,L),0.,1.); if(NoL<=0.) continue; vec3 H=normalize(L+geometryViewDir); float NoH=clamp(dot(normal,H),0.,1.), VoH=clamp(dot(geometryViewDir,H),0.,1.);
      vec3 F=material.specularColor+(vec3(material.specularF90)-material.specularColor)*pow(1.-VoH,5.);
      reflectedLight.directDiffuse += NoL*C*material.diffuseColor*RECIPROCAL_PI;
      reflectedLight.directSpecular += NoL*C*F*D_GGXs(a,NoH)*V_GGXs(a,NoL,NoV); } }
  #include <aomap_fragment>
  vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular + reflectedLight.indirectSpecular + totalEmissiveRadiance;
  gl_FragColor = vec4(outgoingLight, diffuseColor.a);
  #include <dithering_fragment>
}`;
function lightsInto(U,scene){ const L=(scene&&scene.__lights)||[]; let nd=0,np=0; U.ambientLightColor.value.set(0,0,0); U.hemiSky.value.set(0,0,0); U.hemiGround.value.set(0,0,0);
  const wp=new V.Vector3(), tp=new V.Vector3();
  for(const l of L){ const c=l.color, k=l.intensity;
    if(l.isAmbientLight) U.ambientLightColor.value.add(new V.Vector3(c.r*k,c.g*k,c.b*k));
    else if(l.isHemisphereLight){ U.hemiSky.value.set(c.r*k,c.g*k,c.b*k); const g=l.groundColor; U.hemiGround.value.set(g.r*k,g.g*k,g.b*k); U.hemiDir.value.setFromMatrixPosition(l.matrixWorld).normalize(); }
    else if(l.isDirectionalLight&&nd<4){ wp.setFromMatrixPosition(l.matrixWorld); l.target.updateMatrixWorld&&l.target.updateMatrixWorld(); tp.setFromMatrixPosition(l.target.matrixWorld); U.dirDir.value[nd].copy(wp).sub(tp).normalize(); U.dirCol.value[nd].set(c.r*k,c.g*k,c.b*k); nd++; }
    else if(l.isPointLight&&np<4){ U.ptPos.value[np].setFromMatrixPosition(l.matrixWorld); U.ptCol.value[np].set(c.r*k,c.g*k,c.b*k); U.ptFall.value[np].set(l.distance||0,l.decay??2); np++; } }
  U.numDir.value=nd; U.numPt.value=np; }
function normalFor(m){ let s=m.__nrm; if(!s){ s=m.__nrm=new ShaderMaterial({vertexShader:'varying vec3 vN; void main(){ vec3 objectNormal=normal; vN=normalize(normalMatrix*objectNormal); \n#include <begin_vertex>\n#include <project_vertex>\n}',fragmentShader:'varying vec3 vN; uniform float opacity; void main(){ gl_FragColor=vec4(normalize(vN)*.5+.5,opacity); }',uniforms:{opacity:{value:1}}}); }
  s.uniforms.opacity.value=m.opacity; for(const k of ['side','transparent','blending','depthTest','depthWrite','visible']) s[k]=m[k]; return s; }
function standardFor(m,scene){ let s=m.__std; if(!s){ s=m.__std=new ShaderMaterial({vertexShader:STD_VS,fragmentShader:STD_FS,uniforms:{diffuse:{value:m.color},emissive:{value:m.emissive},roughness:{value:1},metalness:{value:0},opacity:{value:1},
      envMap:{value:null},envMapIntensity:{value:1},envMaxLod:{value:0},hasEnv:{value:0},map:{value:null},hasMap:{value:0},ambientLightColor:{value:new V.Vector3()},hemiSky:{value:new V.Vector3()},hemiGround:{value:new V.Vector3()},hemiDir:{value:new V.Vector3(0,1,0)},numDir:{value:0},numPt:{value:0},dirDir:{value:[0,0,0,0].map(()=>new V.Vector3())},dirCol:{value:[0,0,0,0].map(()=>new V.Vector3())},ptPos:{value:[0,0,0,0].map(()=>new V.Vector3())},ptCol:{value:[0,0,0,0].map(()=>new V.Vector3())},ptFall:{value:[0,0,0,0].map(()=>new V.Vector2())}}}); if(m.onBeforeCompile!==Material.prototype.onBeforeCompile) s.onBeforeCompile=m.onBeforeCompile; }
  const U=s.uniforms, env=m.envMap||(scene&&scene.environment); U.diffuse.value=m.color; U.emissive.value=m.emissive; U.roughness.value=m.roughness; U.metalness.value=m.metalness; U.opacity.value=m.opacity;
  U.envMap.value=env||null; U.hasEnv.value=env?1:0; U.envMaxLod.value=env&&env.mipmaps?Math.max(env.mipmaps.length-1,0):0; U.envMapIntensity.value=(m.envMapIntensity??1)*(scene&&!m.envMap&&scene.environmentIntensity!==undefined?scene.environmentIntensity:1);
  U.map.value=m.map||null; U.hasMap.value=m.map?1:0; lightsInto(U,scene);
  for(const k of ['side','transparent','blending','depthTest','depthWrite','colorWrite','vertexColors','flatShading','premultipliedAlpha','blendSrc','blendDst','blendEquation','depthFunc','alphaToCoverage','visible']) s[k]=m[k];
  if(s.version!==m.version){ s.version=m.version; } return s; }
const cloneU=src=>{ const d={}; for(const u in src){ d[u]={}; for(const p in src[u]){ const v=src[u][p]; d[u][p]=v&&(v.isColor||v.isMatrix3||v.isMatrix4||v.isVector2||v.isVector3||v.isVector4||v.isQuaternion)?v.clone():Array.isArray(v)?v.slice():v; } } return d; };
const UniformsUtils={clone:cloneU,merge:l=>{ const m={}; for(const u of l){ const t=cloneU(u); for(const k in t) m[k]=t[k]; } return m; }};
const THREE={...V,...K,...XC,...XG,WebGLMultipleRenderTargets,DataTextureLoader,Fog,FogExp2,CameraHelper,PlaneHelper,AxesHelper,GridHelper,BoxHelper,DirectionalLightHelper,ArrowHelper,ShadowMaterial,MeshNormalMaterial,UniformsUtils,cloneUniforms:cloneU,mergeUniforms:UniformsUtils.merge,Light,AmbientLight,HemisphereLight,DirectionalLight,PointLight,SpotLight,PMREMGenerator,Bone,Skeleton,SkinnedMesh,AnimationMixer,AnimationAction,AnimationUtils,AdditiveAnimationBlendMode,NormalAnimationBlendMode,LoopOnce,LoopRepeat,LoopPingPong,KeyframeTrack,VectorKeyframeTrack,QuaternionKeyframeTrack,NumberKeyframeTrack,AnimationClip,GLTFLoader,Texture,DataTexture,Data3DTexture,DataArrayTexture,DepthTexture,CanvasTexture,WebGLRenderTarget,WebGL3DRenderTarget,WebGLCubeRenderTarget,CubeCamera,Object3D,Group,Scene,Mesh,InstancedMesh,InstancedBufferAttribute,InstancedBufferGeometry,Points,LineSegments,Line,
  Camera,PerspectiveCamera,OrthographicCamera,Frustum,PlaneGeometry,LatheGeometry,CylinderGeometry,TorusKnotGeometry,CircleGeometry,RingGeometry,CapsuleGeometry,EventDispatcher,Controls,Loader,FileLoader,ImageLoader,TextureLoader,Matrix3,Spherical,Sphere,Box3,Plane,Ray,Raycaster,Clock,Timer:Clock,DataUtils,Euler,Material,ShaderMaterial,RawShaderMaterial,MeshBasicMaterial,
  LineBasicMaterial,MeshStandardMaterial,MeshLambertMaterial:MeshStandardMaterial,MeshPhongMaterial,BufferGeometry:V.BufferGeometry};
// pre-r125 names some older sketches still use (TorusKnotBufferGeometry …)
for(const k of Object.keys(THREE)) if(/.Geometry$/.test(k)&&k!=='BufferGeometry'&&!THREE[k.replace(/Geometry$/,'BufferGeometry')]) THREE[k.replace(/Geometry$/,'BufferGeometry')]=THREE[k];

/* ---------- the renderer: raw/shader passes and plain meshes, three's semantics on our GL ---------- */
const RAWPRE=(m)=>`#version 300 es\n${Object.entries(m.defines||{}).map(([k,v])=>`#define ${k} ${v===true?'':v}`).join('\n')}\n${/NUM_DIR_LIGHTS/.test((m.vertexShader||'')+(m.fragmentShader||''))&&!('NUM_DIR_LIGHTS' in (m.defines||{}))?'#define NUM_DIR_LIGHTS 1\n':''}`; // a light count three would define for lit raw shaders
const SHPRE_V=`precision highp float; precision highp int; precision highp sampler2D; precision highp sampler3D; precision highp usampler2D; precision highp isampler2D;
uniform mat4 modelMatrix; uniform mat4 modelViewMatrix; uniform mat4 projectionMatrix; uniform mat4 viewMatrix; uniform mat3 normalMatrix; uniform vec3 cameraPosition; uniform bool isOrthographic;
in vec3 position; in vec3 normal; in vec2 uv;
#ifdef USE_INSTANCING
in mat4 instanceMatrix;
#endif
#ifdef USE_INSTANCING_COLOR
in vec3 instanceColor;
#endif
#ifdef USE_COLOR
in vec3 color;
#endif
#ifdef USE_SKINNING
in vec4 skinIndex; in vec4 skinWeight;
#endif
`;
const SHPRE_F=`precision highp float; precision highp int; precision highp sampler2D; precision highp sampler3D; precision highp usampler2D; precision highp isampler2D; precision highp samplerCube;
uniform mat4 viewMatrix; uniform vec3 cameraPosition; uniform bool isOrthographic;
#define gl_FragColor pc_fragColor
layout(location=0) out highp vec4 pc_fragColor;
`;
// the few three.js shader chunks the days #include
const CHUNKS={ packing:`vec3 packNormalToRGB(const in vec3 n){ return normalize(n)*.5+.5; } vec3 unpackRGBToNormal(const in vec3 rgb){ return 2.*rgb.xyz-1.; }
const float PackUpscale=256./255.; const float UnpackDownscale=255./256.; const float ShiftRight8=1./256.; const float Inv255=1./255.;
const vec4 PackFactors=vec4(1.,256.,256.*256.,256.*256.*256.); const vec4 UnpackFactors4=vec4(UnpackDownscale/PackFactors.rgb,1./PackFactors.a);
vec4 packDepthToRGBA(const in float v){ if(v<=0.) return vec4(0.); if(v>=1.) return vec4(1.); float vuf; float af=modf(v*PackFactors.a,vuf); float bf=modf(vuf*ShiftRight8,vuf); float gf=modf(vuf*ShiftRight8,vuf); return vec4(vuf*Inv255,gf*PackUpscale,bf*PackUpscale,af); }
float unpackRGBAToDepth(const in vec4 v){ return dot(v,UnpackFactors4); }
float viewZToOrthographicDepth(const in float viewZ,const in float near,const in float far){ return (viewZ+near)/(near-far); }
float orthographicDepthToViewZ(const in float depth,const in float near,const in float far){ return depth*(near-far)-near; }
float viewZToPerspectiveDepth(const in float viewZ,const in float near,const in float far){ return ((near+viewZ)*far)/((far-near)*viewZ); }
float perspectiveDepthToViewZ(const in float depth,const in float near,const in float far){ return (near*far)/((far-near)*depth-far); }`,
  common:`#define PI 3.141592653589793
#define PI2 6.283185307179586
#define PI_HALF 1.5707963267948966
#define RECIPROCAL_PI 0.3183098861837907
#define RECIPROCAL_PI2 0.15915494309189535
#define EPSILON 1e-6
#ifndef saturate
#define saturate(a) clamp(a,0.0,1.0)
#endif
float pow2(const in float x){ return x*x; } vec3 pow2(const in vec3 x){ return x*x; } float pow3(const in float x){ return x*x*x; } float pow4(const in float x){ float x2=x*x; return x2*x2; }
float max3(const in vec3 v){ return max(max(v.x,v.y),v.z); } float average(const in vec3 v){ return dot(v,vec3(.3333333)); }
highp float rand(const in vec2 uv){ const highp float a=12.9898, b=78.233, c=43758.5453; highp float dt=dot(uv.xy,vec2(a,b)), sn=mod(dt,PI); return fract(sin(sn)*c); }
vec3 transformDirection(in vec3 dir,in mat4 matrix){ return normalize((matrix*vec4(dir,0.)).xyz); } vec3 inverseTransformDirection(in vec3 dir,in mat4 matrix){ return normalize((vec4(dir,0.)*matrix).xyz); }
float luminance(const in vec3 rgb){ return dot(rgb,vec3(.2126729,.7151522,.0721750)); }`,
  beginnormal_vertex:'vec3 objectNormal=vec3(normal);', begin_vertex:'vec3 transformed=vec3(position);', project_vertex:'vec4 mvPosition=vec4(transformed,1.0);\n#ifdef USE_INSTANCING\nmvPosition=instanceMatrix*mvPosition;\n#endif\nmvPosition=modelViewMatrix*mvPosition; gl_Position=projectionMatrix*mvPosition;',
  colorspace_fragment:'', tonemapping_fragment:'', logdepthbuf_fragment:'', logdepthbuf_pars_fragment:'', logdepthbuf_vertex:'', logdepthbuf_pars_vertex:'', fog_vertex:'', fog_pars_vertex:'', fog_fragment:'', fog_pars_fragment:'',
  skinning_pars_vertex:`#ifdef USE_SKINNING
uniform mat4 bindMatrix; uniform mat4 bindMatrixInverse; uniform highp sampler2D boneTexture;
mat4 getBoneMatrix(const in float i){ int size=textureSize(boneTexture,0).x; int j=int(i)*4; int x=j%size; int y=j/size;
  return mat4(texelFetch(boneTexture,ivec2(x,y),0),texelFetch(boneTexture,ivec2(x+1,y),0),texelFetch(boneTexture,ivec2(x+2,y),0),texelFetch(boneTexture,ivec2(x+3,y),0)); }
#endif`,
  skinbase_vertex:'#ifdef USE_SKINNING\nmat4 boneMatX=getBoneMatrix(skinIndex.x); mat4 boneMatY=getBoneMatrix(skinIndex.y); mat4 boneMatZ=getBoneMatrix(skinIndex.z); mat4 boneMatW=getBoneMatrix(skinIndex.w);\n#endif',
  skinning_vertex:'#ifdef USE_SKINNING\nvec4 skinVertex=bindMatrix*vec4(transformed,1.0); vec4 skinned=boneMatX*skinVertex*skinWeight.x+boneMatY*skinVertex*skinWeight.y+boneMatZ*skinVertex*skinWeight.z+boneMatW*skinVertex*skinWeight.w; transformed=(bindMatrixInverse*skinned).xyz;\n#endif',
  color_fragment:'', aomap_fragment:'', roughnessmap_fragment:'float roughnessFactor = roughness;', metalnessmap_fragment:'float metalnessFactor = metalness;',
  clipping_planes_fragment:'', clipping_planes_pars_fragment:'', clipping_planes_vertex:'', clipping_planes_pars_vertex:'', dithering_fragment:'', dithering_pars_fragment:'' };
// three's fragment prefix helpers (colorspace_pars_fragment), added only where a shader uses one it does not define
const FRAG_HELPERS=[['LINEAR_SRGB_TO_LINEAR_REC2020','const mat3 LINEAR_SRGB_TO_LINEAR_REC2020=mat3(vec3(0.6274,0.0691,0.0164),vec3(0.3293,0.9195,0.0880),vec3(0.0433,0.0113,0.8956));'],
  ['LINEAR_REC2020_TO_LINEAR_SRGB','const mat3 LINEAR_REC2020_TO_LINEAR_SRGB=mat3(vec3(1.6605,-0.1246,-0.0182),vec3(-0.5876,1.1329,-0.1006),vec3(-0.0728,-0.0083,1.1187));'],
  ['sRGBTransferOETF','vec4 sRGBTransferOETF(in vec4 v){ return vec4(mix(pow(v.rgb,vec3(0.41666))*1.055-vec3(0.055),v.rgb*12.92,vec3(lessThanEqual(v.rgb,vec3(0.0031308)))),v.a); }'],
  ['sRGBTransferEOTF','vec4 sRGBTransferEOTF(in vec4 v){ return vec4(mix(pow(v.rgb*0.9478672986+vec3(0.0521327014),vec3(2.4)),v.rgb*0.0773993808,vec3(lessThanEqual(v.rgb,vec3(0.04045)))),v.a); }'],
  ['LinearTransferOETF','vec4 LinearTransferOETF(in vec4 v){ return v; }'],['linearToOutputTexel','vec4 linearToOutputTexel(vec4 v){ return v; }'],['toneMappingExposure','uniform float toneMappingExposure;']];
const fragHelpers=src=>FRAG_HELPERS.filter(([n,d])=>new RegExp('\\b'+n+'\\b').test(src)&&!new RegExp('(mat3|vec4|float)\\s+'+n+'\\b').test(src)).map(x=>x[1]).join('\n')+'\n';
function shaderFlags(m,o){ const f=[]; if(o&&o.isSkinnedMesh&&o.skeleton) f.push('USE_SKINNING'); if(o&&o.isInstancedMesh){ f.push('USE_INSTANCING'); if(o.instanceColor) f.push('USE_INSTANCING_COLOR'); } if(m.vertexColors) f.push('USE_COLOR'); if(m.flatShading) f.push('FLAT_SHADED');
  if(m.side===K.DoubleSide) f.push('DOUBLE_SIDED'); else if(m.side===K.BackSide) f.push('FLIP_SIDED'); if(!m.transparent&&(m.blending===K.NormalBlending||m.blending===undefined)) f.push('OPAQUE'); if(m.alphaToCoverage) f.push('ALPHA_TO_COVERAGE'); return f; }
function shaderProg(m,inst,o){ const key=(m.__key=m.__key||{}); const fl=m.isRawShaderMaterial?(inst?['USE_INSTANCING']:[]):shaderFlags(m,o||(inst?{isInstancedMesh:true}:null)); const k2=fl.join()+'|'+m.version+JSON.stringify(m.defines||{})+(m.vertexShader||'').length+(m.fragmentShader||'').length;
  key.c=key.c||new Map(); if(key.c.has(k2)) return key.c.get(k2);
  let vs, fs; const defs=RAWPRE(m)+fl.map(x=>'#define '+x+'\n').join('');
  let src={vertexShader:m.vertexShader,fragmentShader:m.fragmentShader};
  const inc=t=>t.replace(/^[ \t]*#include <(\w+)>/mg,(x,n)=>CHUNKS[n]!==undefined?CHUNKS[n]:(console.warn('CVA: no chunk',n),''));
  if(m.onBeforeCompile&&m.onBeforeCompile!==Material.prototype.onBeforeCompile){ const sh={vertexShader:m.vertexShader,fragmentShader:m.fragmentShader,uniforms:m.uniforms||(m.uniforms={}),defines:m.defines||{}}; m.onBeforeCompile(sh,CVA.ctx&&CVA.ctx.renderer); src=sh; m.uniforms=sh.uniforms; }
  m={__proto__:m,vertexShader:inc(src.vertexShader),fragmentShader:inc(src.fragmentShader)};
  const gl3=m.glslVersion===K.GLSL3||/^\s*#version 300/.test(m.vertexShader);
  if(m.isRawShaderMaterial){ if(gl3||/^\s*#version/.test(m.vertexShader)){ vs=defs+m.vertexShader.replace(/^\s*#version[^\n]*\n/,''); fs=defs+m.fragmentShader.replace(/^\s*#version[^\n]*\n/,''); } else { const d1=defs.replace('#version 300 es\n',''); vs=d1+m.vertexShader; fs=d1+m.fragmentShader; } }
  else if(!gl3){ // three's GLSL1-style ShaderMaterial, compiled as GLSL 3 with its compatibility defines
    const fsrc=m.fragmentShader.replace(/^\s*precision[^;]*;/mg,''); vs=defs+'#define attribute in\n#define varying out\n#define texture2D texture\n'+SHPRE_V+m.vertexShader;
    const usesOut=/\bout\s+(highp\s+|mediump\s+|lowp\s+)?vec4\s+\w+\s*;/.test(fsrc)||/layout\s*\(\s*location/.test(fsrc); fs=defs+'#define varying in\n#define texture2D texture\n#define textureCube texture\n#define texture2DLodEXT textureLod\n#define textureCubeLodEXT textureLod\n#define texture2DProj textureProj\n'+(usesOut?SHPRE_F.replace(/#define gl_FragColor[^\n]*\n/,'').replace(/layout\(location=0\) out highp vec4 pc_fragColor;\n/,''):SHPRE_F)+fragHelpers(fsrc)+fsrc; }
  else { const fsrc=m.fragmentShader.replace(/^\s*precision[^;]*;/mg,''); const usesOut=/\bout\s+(highp\s+|mediump\s+|lowp\s+)?vec4\s+\w+\s*;/.test(fsrc)||/layout\s*\(\s*location/.test(fsrc);
    vs=defs+SHPRE_V+m.vertexShader; fs=defs+(usesOut?SHPRE_F.replace(/#define gl_FragColor[^\n]*\n/,'').replace(/layout\(location=0\) out highp vec4 pc_fragColor;\n/,''):SHPRE_F)+fragHelpers(fsrc)+fsrc; }
  const P={p:gl.createProgram(),t:{},attrs:{}}; const sh=(t,s)=>{ const x=gl.createShader(t); gl.shaderSource(x,s); gl.compileShader(x); if(!gl.getShaderParameter(x,gl.COMPILE_STATUS)) throw new Error('CVA shader: '+gl.getShaderInfoLog(x)+'\n'+s.split('\n').map((l,i)=>(i+1)+': '+l).join('\n').slice(0,20000)); return x; };
  gl.attachShader(P.p,sh(gl.VERTEX_SHADER,vs)); gl.attachShader(P.p,sh(gl.FRAGMENT_SHADER,fs)); gl.linkProgram(P.p); if(!gl.getProgramParameter(P.p,gl.LINK_STATUS)) throw new Error('CVA link: '+gl.getProgramInfoLog(P.p));
  const n=gl.getProgramParameter(P.p,gl.ACTIVE_UNIFORMS); for(let i=0;i<n;i++){ const a=gl.getActiveUniform(P.p,i); P.t[a.name.endsWith('[0]')?a.name.slice(0,-3):a.name]={loc:gl.getUniformLocation(P.p,a.name),type:a.type,size:a.size,arr:a.name.endsWith('[0]')}; }
  const na=gl.getProgramParameter(P.p,gl.ACTIVE_ATTRIBUTES); for(let i=0;i<na;i++){ const a=gl.getActiveAttrib(P.p,i); P.attrs[a.name]=gl.getAttribLocation(P.p,a.name); }
  key.c.set(k2,P); return P; }
const SAMPLERS=()=>({[gl.SAMPLER_2D]:gl.TEXTURE_2D,[gl.SAMPLER_3D]:gl.TEXTURE_3D,[gl.SAMPLER_CUBE]:gl.TEXTURE_CUBE_MAP,[gl.UNSIGNED_INT_SAMPLER_2D]:gl.TEXTURE_2D,[gl.INT_SAMPLER_2D]:gl.TEXTURE_2D,
  [gl.SAMPLER_2D_ARRAY]:gl.TEXTURE_2D_ARRAY,[gl.SAMPLER_2D_SHADOW]:gl.TEXTURE_2D,[gl.UNSIGNED_INT_SAMPLER_3D]:gl.TEXTURE_3D});
function uval(v){ if(v===null||v===undefined) return v; if(typeof v==='number') return v; if(typeof v==='boolean') return v?1:0; if(v.elements) return v.elements; if(v.isColor||v instanceof V.Color) return [v.r,v.g,v.b];
  if(v instanceof V.Vector2) return [v.x,v.y]; if(v instanceof V.Vector3) return [v.x,v.y,v.z]; if(v instanceof V.Vector4||v instanceof V.Quaternion) return [v.x,v.y,v.z,v.w];
  if(Array.isArray(v)){ if(!v.length) return v; if(typeof v[0]==='object'&&v[0]!==null){ const o=[]; for(const x of v){ const y=uval(x); if(typeof y==='number') o.push(y); else for(const z of y) o.push(z); } return o; } } return v; }
// uniform structs and arrays of structs, as three sets them: name[i].field / name.field
function structPath(U,k){ const m=/^(\w+)(?:\[(\d+)\])?\.(\w+)$/.exec(k); if(!m||!(m[1] in U)) return undefined; let v=U[m[1]]&&U[m[1]].value; if(v==null) return undefined; if(m[2]!==undefined) v=v[+m[2]]; return v?v[m[3]]:undefined; }
function applyUniforms(P,get){ let unit=0; const S=SAMPLERS();
  for(const k in P.t){ const {loc,type,size,arr}=P.t[k]; const raw=get(k);
    if(S[type]){ const list=arr&&Array.isArray(raw)?raw:[raw]; const units=[]; for(let i=0;i<Math.max(1,size);i++){ const tv=list[i]; const tex=tv&&tv.isTexture?glTex(tv):tv&&tv.tex?tv.tex:tv||null; gl.activeTexture(gl.TEXTURE0+unit); /* upload first: glTex switches the active unit */
        gl.bindTexture(S[type],tex instanceof WebGLTexture?tex:null); units.push(unit++); } gl.uniform1iv(loc,units); continue; }
    if(raw===undefined) continue; const v=uval(raw); if(v===null||v===undefined) continue;
    switch(type){ case gl.FLOAT: arr?gl.uniform1fv(loc,typeof v==='number'?[v]:v):gl.uniform1f(loc,v); break; case gl.INT: case gl.BOOL: arr?gl.uniform1iv(loc,typeof v==='number'?[v]:v):gl.uniform1i(loc,v); break;
      case gl.UNSIGNED_INT: gl.uniform1ui(loc,v); break; case gl.FLOAT_VEC2: gl.uniform2fv(loc,v); break; case gl.FLOAT_VEC3: gl.uniform3fv(loc,v); break; case gl.FLOAT_VEC4: gl.uniform4fv(loc,v); break;
      case gl.INT_VEC2: gl.uniform2iv(loc,v); break; case gl.INT_VEC3: gl.uniform3iv(loc,v); break; case gl.INT_VEC4: gl.uniform4iv(loc,v); break;
      case gl.FLOAT_MAT3: gl.uniformMatrix3fv(loc,false,v); break; case gl.FLOAT_MAT4: gl.uniformMatrix4fv(loc,false,v); break; } }
  gl.activeTexture(gl.TEXTURE0); }
const BF=()=>({[K.ZeroFactor]:gl.ZERO,[K.OneFactor]:gl.ONE,[K.SrcColorFactor]:gl.SRC_COLOR,[K.OneMinusSrcColorFactor]:gl.ONE_MINUS_SRC_COLOR,[K.SrcAlphaFactor]:gl.SRC_ALPHA,[K.OneMinusSrcAlphaFactor]:gl.ONE_MINUS_SRC_ALPHA,
  [K.DstAlphaFactor]:gl.DST_ALPHA,[K.OneMinusDstAlphaFactor]:gl.ONE_MINUS_DST_ALPHA,[K.DstColorFactor]:gl.DST_COLOR,[K.OneMinusDstColorFactor]:gl.ONE_MINUS_DST_COLOR});
const BE=()=>({[K.AddEquation]:gl.FUNC_ADD,[K.SubtractEquation]:gl.FUNC_SUBTRACT,[K.ReverseSubtractEquation]:gl.FUNC_REVERSE_SUBTRACT,[K.MinEquation]:gl.MIN,[K.MaxEquation]:gl.MAX});
function blendState(m){ const b=m.blending; if(b===K.NoBlending||(!m.transparent&&b===K.NormalBlending)){ gl.disable(gl.BLEND); return; } gl.enable(gl.BLEND); const f=BF(), e=BE();
  if(b===K.AdditiveBlending){ gl.blendEquation(gl.FUNC_ADD); if(m.premultipliedAlpha) gl.blendFunc(gl.ONE,gl.ONE); else gl.blendFunc(gl.SRC_ALPHA,gl.ONE); return; }
  if(b===K.CustomBlending){ gl.blendEquationSeparate(e[m.blendEquation],e[m.blendEquationAlpha??m.blendEquation]); gl.blendFuncSeparate(f[m.blendSrc],f[m.blendDst],f[m.blendSrcAlpha??m.blendSrc],f[m.blendDstAlpha??m.blendDst]); return; }
  if(b===K.MultiplyBlending){ gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ZERO,gl.SRC_COLOR); return; } gl.blendEquation(gl.FUNC_ADD); if(m.premultipliedAlpha) gl.blendFuncSeparate(gl.ONE,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA); else gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA); }
const DF=()=>({[K.NeverDepth]:gl.NEVER,[K.AlwaysDepth]:gl.ALWAYS,[K.LessDepth]:gl.LESS,[K.LessEqualDepth]:gl.LEQUAL,[K.EqualDepth]:gl.EQUAL,[K.GreaterEqualDepth]:gl.GEQUAL,[K.GreaterDepth]:gl.GREATER,[K.NotEqualDepth]:gl.NOTEQUAL});
function bindGeometry(obj,g,P){ const st=g.__cva||(g.__cva={bufs:new Map(),vaos:new Map()}); let vao=st.vaos.get(P); if(!vao){ vao=gl.createVertexArray(); st.vaos.set(P,vao); } gl.bindVertexArray(vao);
  const buf=(a)=>{ let b=st.bufs.get(a); if(!b){ b={buf:gl.createBuffer(),ver:-1}; st.bufs.set(a,b); } if(b.ver!==a.version||b.len!==a.array.length){ b.ver=a.version; b.len=a.array.length; gl.bindBuffer(gl.ARRAY_BUFFER,b.buf); gl.bufferData(gl.ARRAY_BUFFER,a.array,gl.DYNAMIC_DRAW); } else gl.bindBuffer(gl.ARRAY_BUFFER,b.buf); return b; };
  const ftype=a=>a.array instanceof Float32Array?gl.FLOAT:a.array instanceof Uint32Array?gl.UNSIGNED_INT:a.array instanceof Int32Array?gl.INT:a.array instanceof Uint16Array?gl.UNSIGNED_SHORT:a.array instanceof Uint8Array?gl.UNSIGNED_BYTE:a.array instanceof Int16Array?gl.SHORT:gl.FLOAT;
  for(const name in P.attrs){ const loc=P.attrs[name]; if(loc<0||name.startsWith('gl_')) continue; let a=g.attributes[name]; if(name==='instanceMatrix'&&obj.isInstancedMesh) a=obj.instanceMatrix; if(name==='instanceColor'&&obj.isInstancedMesh) a=obj.instanceColor;
    if(!a){ gl.disableVertexAttribArray(loc); const dv=obj.material&&obj.material.defaultAttributeValues&&obj.material.defaultAttributeValues[name]; if(dv) gl['vertexAttrib'+dv.length+'fv'](loc,dv); continue; } buf(a); const div=a.isInstancedBufferAttribute?(a.meshPerAttribute||1):0, t=ftype(a);
    if(a.itemSize===16){ for(let i=0;i<4;i++){ gl.enableVertexAttribArray(loc+i); gl.vertexAttribPointer(loc+i,4,gl.FLOAT,false,64,i*16); gl.vertexAttribDivisor(loc+i,div); } continue; }
    gl.enableVertexAttribArray(loc); if(t===gl.INT||t===gl.UNSIGNED_INT||a.gpuType===K.IntType) gl.vertexAttribIPointer(loc,a.itemSize,t,0,0); /* three's rule: only 32-bit integer data feeds integer attributes */ else gl.vertexAttribPointer(loc,a.itemSize,t,!!a.normalized,0,0); gl.vertexAttribDivisor(loc,div); }
  if(g.index){ let b=st.idx; const ia=g.index; if(!b) b=st.idx={buf:gl.createBuffer(),ver:-1}; gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,b.buf); if(b.ver!==ia.version||b.len!==ia.array.length){ b.ver=ia.version; b.len=ia.array.length; gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,ia.array instanceof Uint32Array?ia.array:new Uint32Array(ia.array),gl.DYNAMIC_DRAW); } } }
class Renderer{ constructor(o={}){ this.domElement=o.domElement; this.rt=null; this.clearColor=new V.Color(0,0,0); this.clearAlpha=0; this.autoClear=true; this.toneMapping=K.NoToneMapping; this.toneMappingExposure=1; this.outputColorSpace='srgb';
    this.capabilities={maxSamples:0,isWebGL2:true,maxTextureSize:gl.getParameter(gl.MAX_TEXTURE_SIZE),getMaxAnisotropy:()=>1}; this.info={render:{calls:0,triangles:0,frame:0},memory:{},programs:[]}; this.pixelRatio=1; this.size=[1,1];
    this.properties={get:(t)=>{ if(t&&t.__ensure){ const g=t.__ensure(); return {__webglFramebuffer:g.fbs[0],__webglTexture:g.texs[0],__version:t.texture&&t.texture.version}; } return {__webglTexture:glTex(t),__version:t.version}; }}; const R=this; this.state={bindTexture:(target,tex)=>gl.bindTexture(target,tex),reset(){},buffers:{color:{setMask:b=>{ if(!R._cLock) gl.colorMask(b,b,b,b); },setLocked:b=>{ R._cLock=!!b; },setClear(){},reset(){}},depth:{setMask:b=>gl.depthMask(b),setLocked(){},setTest:b=>b?gl.enable(gl.DEPTH_TEST):gl.disable(gl.DEPTH_TEST),setFunc(){},setClear(){},reset(){}},stencil:{setTest(){},setMask(){},setLocked(){},setFunc(){},setOp(){},setClear(){},reset(){}}}}; this.shadowMap={enabled:false}; this.debug={checkShaderErrors:true,onShaderError:null}; this.extensions={get:()=>true,has:()=>true}; this.xr={enabled:false}; }
  getContext(){ return gl; } setPixelRatio(r){ this.pixelRatio=r; } getPixelRatio(){ return this.pixelRatio; } setSize(w,h){ this.size=[w,h]; } getSize(t=new V.Vector2()){ return t.set(this.size[0],this.size[1]); }
  getDrawingBufferSize(t=new V.Vector2()){ return t.set(this.size[0]*this.pixelRatio,this.size[1]*this.pixelRatio); } setViewport(){} setScissor(){} setScissorTest(v){ this._sc=!!v; } getScissorTest(){ return !!this._sc; } getViewport(t=new V.Vector4()){ return t.set(0,0,this.size[0],this.size[1]); } getScissor(t=new V.Vector4()){ return t.set(0,0,this.size[0],this.size[1]); } getCurrentViewport(t=new V.Vector4()){ return this.getViewport(t); }
  setRenderTarget(rt,layer=0){ if(this.rt&&this.rt!==rt&&this.rt.__mips) this.rt.__mips(); this.rt=rt; this.layer=layer; this._bind(); } getRenderTarget(){ return this.rt; } getActiveCubeFace(){ return 0; } getActiveMipmapLevel(){ return 0; }
  _bind(){ const rt=this.rt; if(!rt){ const o=CVA.ctx&&CVA.ctx.screen; if(o){ gl.bindFramebuffer(gl.FRAMEBUFFER,o.fb); gl.viewport(0,0,o.w,o.h); } else { gl.bindFramebuffer(gl.FRAMEBUFFER,null); } return; }
    if(rt.__fbOverride){ gl.bindFramebuffer(gl.FRAMEBUFFER,rt.__fbOverride.fb); gl.viewport(0,0,rt.width,rt.height); return; }
    const g=rt.__ensure(); gl.bindFramebuffer(gl.FRAMEBUFFER,g.fbs[Math.min(this.layer||0,g.fbs.length-1)]); const v=rt.viewport; gl.viewport(v.x,v.y,v.z,v.w); }
  setClearColor(c,a=1){ this.clearColor.set(c); this.clearAlpha=a; } getClearColor(t){ return t?t.copy(this.clearColor):this.clearColor.clone(); } getClearAlpha(){ return this.clearAlpha; } setClearAlpha(a){ this.clearAlpha=a; }
  clear(c=true,d=true,s=true){ this._bind(); if(!this._cLock) gl.colorMask(true,true,true,true); gl.depthMask(true); gl.clearColor(this.clearColor.r,this.clearColor.g,this.clearColor.b,this.clearAlpha); gl.clearDepth(1); gl.disable(gl.SCISSOR_TEST);
    gl.clear((c?gl.COLOR_BUFFER_BIT:0)|(d?gl.DEPTH_BUFFER_BIT:0)|(s?gl.STENCIL_BUFFER_BIT:0)); }
  clearColor_(){ this.clear(true,false,false); } clearDepth(){ this.clear(false,true,false); }
  compileAsync(){ return Promise.resolve(); } compile(){} initTexture(t){ glTex(t); } initRenderTarget(rt){ rt.__ensure&&rt.__ensure(); } resetState(){} dispose(){} forceContextLoss(){} setAnimationLoop(){}
  copyTextureToTexture(){} readRenderTargetPixels(rt,x,y,w,h,out){ this.setRenderTarget(rt); const t=rt.texture.type, f=t===K.FloatType||t===K.HalfFloatType?gl.FLOAT:gl.UNSIGNED_BYTE; gl.readPixels(x,y,w,h,gl.RGBA,f,out); }
  readRenderTargetPixelsAsync(rt,x,y,w,h,out){ this.readRenderTargetPixels(rt,x,y,w,h,out); return Promise.resolve(out); }
  render(scene,camera){ this.info.render.frame++; this._scene=scene; { const ls=[]; scene.traverseVisible&&scene.traverseVisible(o=>{ if(o.isLight) ls.push(o); }); scene.__lights=ls; } this._bind(); if(this.autoClear){ if(scene.background&&scene.background.isColor){ const c=this.clearColor.clone(), a=this.clearAlpha; this.setClearColor(scene.background,1); this.clear(true,true,false); this.setClearColor(c,a); } else this.clear(true,true,false); } scene.updateMatrixWorld&&scene.updateMatrixWorld(); if(camera.parent===null) camera.updateMatrixWorld(); const ov=scene.overrideMaterial;
    const list=[], cz=new V.Vector3(), cp=new V.Vector3().setFromMatrixPosition(camera.matrixWorld); scene.traverseVisible(o=>{ if(!o.isMesh||!o.material) return; const mats=ov?[ov]:Array.isArray(o.material)?o.material:[o.material];
      const groups=!ov&&Array.isArray(o.material)?(o.geometry.groups||[]):null; o.updateMatrixWorld&&0; const z=cz.setFromMatrixPosition(o.matrixWorld).distanceToSquared(cp);
      if(groups) groups.forEach(gr=>{ const m=mats[gr.materialIndex]; if(m&&m.visible!==false) list.push({o,m,gr,z}); }); else if(mats[0]&&mats[0].visible!==false) list.push({o,m:mats[0],gr:null,z}); });
    list.sort((a,b)=>(a.o.renderOrder-b.o.renderOrder)||((a.m.transparent?1:0)-(b.m.transparent?1:0))||(a.m.transparent?b.z-a.z:a.z-b.z));
    for(const it of list) this.drawObject(it.o,camera,it.m,it.gr); gl.bindVertexArray(null); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.depthMask(true); if(!this._cLock) gl.colorMask(true,true,true,true); }
  drawObject(o,camera,m=o.material,gr=null){ const g=o.geometry; if(!g||!g.attributes) return; if(Array.isArray(m)) m=m[0];
    if(m.isMeshStandardMaterial) m=standardFor(m,this._scene); else if(m.isMeshNormalMaterial) m=normalFor(m);
    const inst=!!o.isInstancedMesh; let P; if(m.isShaderMaterial) P=shaderProg(m,inst,o); else P=basicProg(m,inst);
    gl.useProgram(P.p); m.onBeforeRender&&m.onBeforeRender(this,null,camera,g,o);
    if(o.isSkinnedMesh&&o.skeleton){ const sk=o.skeleton; if(!sk.boneTexture) sk.computeBoneTexture(); if(sk.__frame!==this.info.render.frame){ sk.__frame=this.info.render.frame; sk.update(); } }
    const mv=new V.Matrix4().multiplyMatrices(camera.matrixWorldInverse,o.matrixWorld), nm=new Matrix3().getNormalMatrix(mv);
    const builtins={modelMatrix:o.matrixWorld,modelViewMatrix:mv,projectionMatrix:camera.projectionMatrix,viewMatrix:camera.matrixWorldInverse,normalMatrix:nm,cameraPosition:new V.Vector3().setFromMatrixPosition(camera.matrixWorld),isOrthographic:!!camera.isOrthographicCamera}; if(o.isSkinnedMesh&&o.skeleton){ builtins.bindMatrix=o.bindMatrix; builtins.bindMatrixInverse=o.bindMatrixInverse; builtins.boneTexture=o.skeleton.boneTexture; }
    const U=m.uniforms||{}; applyUniforms(P,k=>{ if(k in U) return U[k]&&U[k].value; const sp=k.indexOf('.')>0&&structPath(U,k); if(sp!==undefined&&sp!==false) return sp; if(k in builtins) return builtins[k]; if(m.isMeshBasicMaterial){ if(k==='uColor') return m.color; if(k==='uOpacity') return m.opacity; if(k==='uMap') return m.map; if(k==='uHasMap') return m.map?1:0; } return undefined; });
    bindGeometry(o,g,P); blendState(m); if(m.depthTest) gl.enable(gl.DEPTH_TEST); else gl.disable(gl.DEPTH_TEST); gl.depthFunc(DF()[m.depthFunc]??gl.LEQUAL); gl.depthMask(!!m.depthWrite); if(!this._cLock) gl.colorMask(!!m.colorWrite,!!m.colorWrite,!!m.colorWrite,!!m.colorWrite);
    if(m.side===K.DoubleSide) gl.disable(gl.CULL_FACE); else { gl.enable(gl.CULL_FACE); gl.cullFace(m.side===K.BackSide?gl.FRONT:gl.BACK); }
    const mode=o.isPoints?gl.POINTS:o.isLineSegments?(o.isLine?gl.LINE_STRIP:gl.LINES):gl.TRIANGLES; const dr=gr?{start:gr.start,count:gr.count}:g.drawRange||{start:0,count:Infinity};
    const n=Math.min(g.index?g.index.count:g.attributes.position?g.attributes.position.count:(dr.count===Infinity?0:dr.count),dr.count); const start=dr.start||0;
    const ninst=inst?o.count:g.isInstancedBufferGeometry?Math.min(g.instanceCount,Infinity):0;
    if(g.isInstancedBufferGeometry||inst){ const ic=inst?o.count:(g.instanceCount===Infinity?maxInstances(g):g.instanceCount); if(ic>0) g.index?gl.drawElementsInstanced(mode,n,gl.UNSIGNED_INT,start*4,ic):gl.drawArraysInstanced(mode,start,n,ic); }
    else g.index?gl.drawElements(mode,n,gl.UNSIGNED_INT,start*4):gl.drawArrays(mode,start,n); } }
function maxInstances(g){ let m=Infinity; for(const k in g.attributes){ const a=g.attributes[k]; if(a.isInstancedBufferAttribute) m=Math.min(m,a.count); } return m===Infinity?0:m; }
const BA=V.BufferAttribute.prototype; BA.setUsage=function(u){ this.usage=u; return this; }; BA.addUpdateRange=function(){ }; BA.clearUpdateRanges=function(){ }; BA.isBufferAttribute=true;
Object.defineProperty(BA,'updateRanges',{get(){ return []; }}); Object.defineProperty(BA,'updateRange',{get(){ return {offset:0,count:-1}; }});
BA.copyArray=function(a){ this.array.set(a); return this; }; BA.set=function(a,o=0){ this.array.set(a,o); return this; }; BA.getComponent=function(i,c){ return this.array[i*this.itemSize+c]; };
BA.setComponent=function(i,c,v){ this.array[i*this.itemSize+c]=v; }; BA.onUploadCallback=function(){}; BA.onUpload=function(){ return this; };
const BG=V.BufferGeometry.prototype; for(const k of ['addEventListener','removeEventListener','hasEventListener','dispatchEvent']) if(!BG[k]) BG[k]=function(...x){ return EventDispatcher.prototype[k].apply(this,x); }; Object.defineProperty(BG,'morphAttributes',{get(){ return this._morph||(this._morph={}); },set(v){ this._morph=v; }}); BG.morphTargetsRelative=false; BG.copy=function(src){ this.index=src.index?new V.BufferAttribute(src.index.array.slice(),1):null; this.attributes={}; for(const k in src.attributes){ const a=src.attributes[k]; const c=new a.constructor(a.array.slice(),a.itemSize,a.normalized); if(a.meshPerAttribute) c.meshPerAttribute=a.meshPerAttribute; this.attributes[k]=c; }
  this.groups=src.groups.map(g=>({...g})); this.drawRange={...src.drawRange}; this.boundingBox=src.boundingBox&&src.boundingBox.clone?src.boundingBox.clone():null; this.boundingSphere=src.boundingSphere&&src.boundingSphere.clone?src.boundingSphere.clone():null; this.userData={...src.userData}; if(src.isInstancedBufferGeometry) this.instanceCount=src.instanceCount; return this; }; BG.addGroup=function(start,count,mi=0){ this.groups.push({start,count,materialIndex:mi}); }; BG.clearGroups=function(){ this.groups=[]; }; BG.dispose=BG.dispose||function(){};
BG.getAttribute=function(n){ return this.attributes[n]; }; BG.hasAttribute=function(n){ return n in this.attributes; }; BG.getIndex=function(){ return this.index; };
BG.setFromPoints=function(pts){ const a=[]; for(const p of pts) a.push(p.x,p.y,p.z||0); this.setAttribute('position',new V.Float32BufferAttribute(a,3)); return this; };
BG.center=function(){ this.computeBoundingBox(); const c=new V.Vector3().addVectors(this.boundingBox.min,this.boundingBox.max).multiplyScalar(-.5); this.translate(c.x,c.y,c.z); return this; };
V.BufferGeometry.prototype.setDrawRange=function(s,c){ this.drawRange={start:s,count:c}; };
function basicProg(m,inst){ if(!m.isShaderMaterial){ if(!basicProg.mat) basicProg.mat=new ShaderMaterial({vertexShader:`out vec2 vUv2; void main(){ vUv2=uv; vec4 p=vec4(position,1.0);
#ifdef USE_INSTANCING
  p=instanceMatrix*p;
#endif
  gl_Position=projectionMatrix*modelViewMatrix*p; gl_PointSize=2.0; }`,fragmentShader:`uniform vec3 uColor; uniform float uOpacity; uniform sampler2D uMap; uniform float uHasMap; in vec2 vUv2; out vec4 oc; void main(){ vec4 c=vec4(uColor,uOpacity); if(uHasMap>0.5) c*=texture(uMap,vUv2); oc=c; }`});
    return shaderProg(basicProg.mat,inst); } }
return {resolveURL,fetch:cvFetch,packs:l=>{ l.forEach(x=>PACKS.add(x)); },packList:PACKS,THREE,K,Renderer,glTex,applyUniforms,shaderProg,bindGeometry,blendState,Object3D,Matrix3,ctx:null};
})();
