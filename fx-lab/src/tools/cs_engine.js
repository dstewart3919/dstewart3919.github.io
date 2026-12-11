/* ---- Cloud Surfing engine (MIT © 2026 Lumaris / Aurélien, github.com/Aureliengmz/cloud-surfing), on FX Lab's renderer.
   Its shaders run as written (CS_GLSL above). This is its frame pipeline, ported from its index.html: GPU-baked tileable
   Perlin-Worley shape/detail/erosion volumes with per-mip statistics, a 1024² weather map, a precomputed atmosphere
   (transmittance + multiple-scattering LUTs, a sky-view LUT per frame), a max-pooled cloud-top pyramid for empty-space
   skipping, an adaptive-budget cloud buffer with depth, edge-aware temporal reprojection, the ground composite (procedural
   or NASA Blue Marble crops) and its exposure meter. The scene-linear HDR goes to FX Lab's post; its own film grade can
   be kept instead. Sound, UI and the adaptive quality controller of the original are not ported. */
const CS_QN=(k,d)=>d;
const CS_TIERS={ desktop:{it:128,st:1.4,fb:1.5,e:[35,100,12,30],lf:[3000,9000],scale:.6}, laptop:{it:96,st:1.8,fb:1.75,e:[25,70,9,22],lf:[2000,6000],scale:.5},
  mobile:{it:64,st:2.6,fb:1.75,e:[22,65,8,20],lf:[1000,3500],scale:.4} };
const csLerp3=(a,b,c,v)=>v<1?a+(b-a)*v:b+(c-b)*Math.min(v-1,1);
function csTier(v){ const T0=CS_TIERS.mobile, T1=CS_TIERS.laptop, T2=CS_TIERS.desktop, L=k=>csLerp3(T0[k],T1[k],T2[k],v);
  return {it:Math.round(L('it')), st:L('st'), fb:L('fb'), e:[0,1,2,3].map(i=>csLerp3(T0.e[i],T1.e[i],T2.e[i],v)), lf:[0,1].map(i=>csLerp3(T0.lf[i],T1.lf[i],T2.lf[i],v)), nt:v>=.5?3:2, lo:0, scale:L('scale')}; }
const csBudget=v=>v<=2?csLerp3(.15,.35,.6,v):.6+(v-2)*.8;
function csCelestial(hour){ const D=Math.PI/180, lat=38*D, dec=16*D, H=(hour-12)/24*2*Math.PI;
  const sinE=Math.sin(lat)*Math.sin(dec)+Math.cos(lat)*Math.cos(dec)*Math.cos(H), e=Math.asin(sinE), az=Math.atan2(-Math.sin(H)*Math.cos(dec),(Math.sin(dec)-Math.sin(lat)*sinE)/Math.cos(lat));
  const sun=[Math.cos(e)*Math.sin(az),Math.sin(e),Math.cos(e)*Math.cos(az)];
  const dm=-14*D, Hm=H+Math.PI*1.04, sm=Math.sin(lat)*Math.sin(dm)+Math.cos(lat)*Math.cos(dm)*Math.cos(Hm), em=Math.asin(sm), azm=Math.atan2(-Math.sin(Hm)*Math.cos(dm),(Math.sin(dm)-Math.sin(lat)*sm)/Math.cos(lat));
  return {sun, moon:[Math.cos(em)*Math.sin(azm),Math.sin(em),Math.cos(em)*Math.cos(azm)], sunEl:e, moonEl:em}; }
const csSmooth=(a,b,x)=>{ const t=Math.min(1,Math.max(0,(x-a)/(b-a))); return t*t*(3-2*t); };
const csMod=(a,m)=>((a%m)+m)%m;
// ground crops: NASA Blue Marble (public domain), colour + height/water; placement offsets put a coast near the presets
const CS_GROUND=['Procedural','Natural · Mediterranean','Natural · Norway','Natural · California'];
const CS_GIO=[[24000,-42000],[162000,12000],[-156000,60000]];
const CloudSurf={
  ok:false, err:null,
  sh(type,src){ const s=gl.createShader(type); gl.shaderSource(s,src); gl.compileShader(s); if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw new Error('Cloud Surfing shader: '+gl.getShaderInfoLog(s)); return s; },
  // FX Lab's additions, made by text substitution on its sources: colour tints (sun light, sky + its ambient, cloud, ground),
  // the cloud layer's base and top as uniforms (they were constants), and an in-cloud lightning glow.
  PATCHES:[ ['#define sat(x)','uniform vec3 uSunTint, uSkyTint, uCloudTint, uGroundTint, uFlashC; uniform vec2 uFlashP;\n#define sat(x)',1],
    ['const float BASE = 1400., TOP = 9400., HI0 = 10400., HI1 = 11300.;','uniform float uCB, uCT;\n#define BASE uCB\n#define TOP uCT\nconst float HI0 = 10400., HI1 = 11300.;',0],
    ['const float LH = TOP - BASE;','float LH = TOP - BASE;',0],
    ['vec3 sunE = transLUT(uTrans, h*1e-3, cz)*uLightI;','vec3 sunE = transLUT(uTrans, h*1e-3, cz)*uLightI*uSunTint;',0],
    ['vec3 sunE = transLUT(uTrans, 0.02, cz)*uLightI;','vec3 sunE = transLUT(uTrans, 0.02, cz)*uLightI*uSunTint;',0],
    ['vec3 La = ambTop*1.4*','vec3 La = ambTop*uSkyTint*1.4*',0],
    ['vec3 col = skyLUT(uSky, rd, altKm, uSun)*uLightI;','vec3 col = skyLUT(uSky, rd, altKm, uSun)*uLightI*uSkyTint;',0],
    ['vec3 amb = skyLUT(uSky, vec3(0.,1.,0.), altKm, uSun)*uLightI*2.2;','vec3 amb = skyLUT(uSky, vec3(0.,1.,0.), altKm, uSun)*uLightI*2.2*uSkyTint;',0],
    ['vec3 Ls = alb/PI*(','alb *= uGroundTint; vec3 Ls = alb/PI*(',0], ['vec3 gLand = alb/PI*(','alb *= uGroundTint; vec3 gLand = alb/PI*(',0],
    ['col = col*c.a + c.rgb;','col = col*c.a + c.rgb*uCloudTint + uFlashC*(1. - c.a)*(exp(-dot(vUv - uFlashP, vUv - uFlashP)*16.) + .12*exp(-dot(vUv - uFlashP, vUv - uFlashP)*2.));',0] ],
  patch(fs){ for(const [a,b,all] of this.PATCHES){ if(fs.includes(a)) fs=all?fs.replace(a,b):fs.split(a).join(b); } return fs; },
  prog(fs){ fs=this.patch(fs); const G=this.G, p=gl.createProgram(); gl.attachShader(p,this.sh(gl.VERTEX_SHADER,G.VS)); gl.attachShader(p,this.sh(gl.FRAGMENT_SHADER,fs)); gl.linkProgram(p);
    if(!gl.getProgramParameter(p,gl.LINK_STATUS)) throw new Error('Cloud Surfing link: '+gl.getProgramInfoLog(p));
    const u={}, n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS); for(let i=0;i<n;i++){ const nm=gl.getActiveUniform(p,i).name.replace('[0]',''); u[nm]=gl.getUniformLocation(p,nm); } return {p,u}; },
  tex2D(w,h,ifmt,fmt,type,filter,wrap){ const t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t); gl.texImage2D(gl.TEXTURE_2D,0,ifmt,w,h,0,fmt,type,null);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,filter); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,filter); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,wrap[0]); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,wrap[1]); t.w=w; t.h=h; return t; },
  hdr(w,h,f,wr){ return this.tex2D(w,h,gl.RGBA16F,gl.RGBA,gl.HALF_FLOAT,f||gl.LINEAR,wr||[gl.CLAMP_TO_EDGE,gl.CLAMP_TO_EDGE]); },
  fbo(...texs){ const f=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,f); texs.forEach((t,i)=>gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+i,gl.TEXTURE_2D,t,0));
    gl.drawBuffers(texs.map((_,i)=>gl.COLOR_ATTACHMENT0+i)); f.w=texs[0].w; f.h=texs[0].h; return f; },
  use(P){ gl.useProgram(P.p); this.tu=0; },
  bind(P,name,t,tg){ if(P.u[name]==null) return; gl.activeTexture(gl.TEXTURE0+this.tu); gl.bindTexture(tg||gl.TEXTURE_2D,t); gl.uniform1i(P.u[name],this.tu++); },
  draw(f,w,h){ gl.bindFramebuffer(gl.FRAMEBUFFER,f); gl.viewport(0,0,w,h); gl.drawArrays(gl.TRIANGLES,0,3); },
  bake3D(size,mode,fs){ const t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D,t); gl.texStorage3D(gl.TEXTURE_3D,Math.log2(size)+1,gl.RGBA8,size,size,size);
    const f=gl.createFramebuffer(), P=this.prog(fs||this.G.FS_SHAPE); this.use(P); if(P.u.uMode) gl.uniform1f(P.u.uMode,mode); gl.bindFramebuffer(gl.FRAMEBUFFER,f); gl.viewport(0,0,size,size);
    for(let z=0;z<size;z++){ gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,t,0,z); gl.uniform1f(P.u.uZ,(z+.5)/size); gl.drawArrays(gl.TRIANGLES,0,3); }
    gl.bindTexture(gl.TEXTURE_3D,t); gl.generateMipmap(gl.TEXTURE_3D);
    for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.REPEAT],[gl.TEXTURE_WRAP_T,gl.REPEAT],[gl.TEXTURE_WRAP_R,gl.REPEAT]]) gl.texParameteri(gl.TEXTURE_3D,k,v);
    gl.deleteFramebuffer(f); gl.deleteProgram(P.p); return t; },
  init(){ if(this.ok||this.err) return; try{ this._init(); this.ok=true; }catch(e){ this.err=e; console.error(e); } },
  _init(){ const G=this.G=CS_GLSL(1,false), CL=[gl.CLAMP_TO_EDGE,gl.CLAMP_TO_EDGE], RP=[gl.REPEAT,gl.REPEAT];
    gl.getExtension('OES_texture_float_linear'); gl.bindVertexArray(emptyVAO); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    this.PCopy4=this.prog(G.FS_COPY4);
    this.tShape=this.bake3D(128,0); this.tDetail=this.bake3D(64,1); this.tDet=this.bake3D(128,0,G.FS_DET);
    // per-mip statistics of the baked noise (mean/std of the shape term, the two erosion octaves), 7 mips
    const NT=new Float32Array(28); this.DT=new Float32Array(14); this.DT1=new Float32Array(7);
    { const P=this.prog(G.FS_STATS), t=this.hdr(128,128,gl.NEAREST), f=this.fbo(t), b=new Float32Array(128*128*4); this.use(P);
      this.bind(P,'uShape',this.tShape,gl.TEXTURE_3D); this.bind(P,'uDetail',this.tDetail,gl.TEXTURE_3D); this.bind(P,'uDet',this.tDet,gl.TEXTURE_3D);
      for(let L=0;L<7;L++){ gl.uniform1f(P.u.uLod,L); this.draw(f,128,128); gl.readPixels(0,0,128,128,gl.RGBA,gl.FLOAT,b);
        let m=[0,0,0], q=0, m3=0, q3=0, q1=0; const n=128*128; for(let i=0;i<n;i++){ for(let c=0;c<3;c++) m[c]+=b[i*4+c]; q+=b[i*4]*b[i*4]; m3+=b[i*4+3]; q3+=b[i*4+3]*b[i*4+3]; q1+=b[i*4+1]*b[i*4+1]; }
        m=m.map(v=>v/n); this.DT[L*2]=m3/n; this.DT[L*2+1]=Math.sqrt(Math.max(q3/n-(m3/n)**2,0)); this.DT1[L]=Math.sqrt(Math.max(q1/n-m[1]*m[1],0)); NT[L*4]=m[0]; NT[L*4+1]=Math.sqrt(Math.max(q/n-m[0]*m[0],0)); NT[L*4+2]=m[1]; NT[L*4+3]=m[2]; }
      this.NM=[(NT[0]+NT[4]+NT[8]+NT[12]+NT[16])/5,0,NT[2],NT[3]]; gl.deleteFramebuffer(f); gl.deleteTexture(t); gl.deleteProgram(P.p); }
    this.tWeather=this.hdr(1024,1024,gl.LINEAR,RP); { const P=this.prog(G.FS_WEATHER); this.use(P); this.draw(this.fbo(this.tWeather),1024,1024); gl.deleteProgram(P.p); }
    this.tTrans=this.hdr(256,64); { const P=this.prog(G.FS_TRANS); this.use(P); this.draw(this.fbo(this.tTrans),256,64); gl.deleteProgram(P.p); }
    this.tMS=this.hdr(32,32); { const P=this.prog(G.FS_MS); this.use(P); this.bind(P,'uTrans',this.tTrans); this.draw(this.fbo(this.tMS),32,32); gl.deleteProgram(P.p); }
    this.tSky=this.hdr(256,160,gl.LINEAR,[gl.REPEAT,gl.CLAMP_TO_EDGE]); this.fSky=this.fbo(this.tSky);
    this.tSkip=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,this.tSkip); gl.texStorage2D(gl.TEXTURE_2D,8,gl.RGBA16F,128,128);
    for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.NEAREST_MIPMAP_NEAREST],[gl.TEXTURE_MAG_FILTER,gl.NEAREST],[gl.TEXTURE_WRAP_S,gl.REPEAT],[gl.TEXTURE_WRAP_T,gl.REPEAT]]) gl.texParameteri(gl.TEXTURE_2D,k,v);
    this.KK=new Float32Array([.45,.6,.8,.9, 2.2,4., .06,.45, .48,.5, 6000,820]); this.JJ=new Float32Array([.25,.4,.04,4,.5,.8,1,.6]); this.AOV=[.817,.359];
    this.PSky=this.prog(G.FS_SKY); this.PTemp=this.prog(G.FS_TEMPORAL); this.PDown=this.prog(G.FS_DOWN); this.PMeter=this.prog(G.FS_METER); this.PFinal=this.prog(G.FS_FINAL);
    this.tMeter=[this.hdr(1,1,gl.NEAREST),this.hdr(1,1,gl.NEAREST)]; this.fMeter=this.tMeter.map(t=>this.fbo(t)); this.mi=0; this.meterInit=false;
    this.V={}; this.skipCov=-1; this.skipLayers=null; this.W=0; this.H=0; this.reset=1; this.prev=null; this.frame=0; this.accN=0;
    // ground crops load in the background; the procedural ground is used until they are ready
    this.tGI=gl.createTexture(); this.tGH=gl.createTexture(); this.gLoaded=-1; this.gLoading=-1;
    for(const t of [this.tGI,this.tGH]){ gl.bindTexture(gl.TEXTURE_2D,t); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([20,40,80,255])); }
    gl.bindVertexArray(quadVAO); },
  // the two cloud models: one layer (default) or 'Cloud layers' (an extra altostratus deck); compiled on first use
  variant(layers){ if(this.V[layers]) return this.V[layers]; const G=CS_GLSL(1,layers), V={};
    V.PSkip0=this.prog(layers?G.FS_SKIP0:G.FS_SKIP00); V.PSkipD=this.prog(layers?G.FS_SKIPD:G.FS_SKIPD0); V.PCloud=this.prog((layers?G.FS_CLOUD:G.FS_CLOUD0)(128));
    /* shadow map: the cloud model's own sun-visibility column, drawn from above over a square of ground (see render, o.shadow) */
    try{ V.PShadow=this.prog((layers?G.FS_SKIP0:G.FS_SKIP00).replace(/out vec4 o;\s*void main\(\)\{[\s\S]*$/,'out vec4 o; uniform vec4 uSM; uniform float uSMr;\nvoid main(){ vec2 xz=uSM.xy+(gl_FragCoord.xy/uSMr*2.-1.)*uSM.z; o=vec4(colShadow(xz,uSM.w,max(uSun.y,.12))); }')); }catch(e){ V.PShadow=null; }
    V.PCompI=this.prog(G.FS_COMPOSITE.replace('#define GIMG 0','#define GIMG 1')); V.PCompC=this.prog(G.FS_COMPOSITE.replace('#define GIMG 1','#define GIMG 0'));
    V.ALV=[layers?1:0,0,.065]; return this.V[layers]=V; },
  loadGround(gi){ if(this.gLoading===gi||this.gLoaded===gi) return; this.gLoading=gi;
    const files=[`cv/cs/ground${gi}_c.jpg`,`cv/cs/ground${gi}_h.jpg`];
    Promise.all([this.tGI,this.tGH].map((t,k)=>new Promise((res,rej)=>{ const im=new Image(); im.onerror=()=>rej(new Error('ground image')); im.onload=()=>{
        if(this.gLoading!==gi) return res(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
        gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,im); gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.MIRRORED_REPEAT); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.MIRRORED_REPEAT);
        const AN=gl.getExtension('EXT_texture_filter_anisotropic'); if(AN) gl.texParameterf(gl.TEXTURE_2D,AN.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(8,gl.getParameter(AN.MAX_TEXTURE_MAX_ANISOTROPY_EXT))); res(); }; im.src=files[k]; })))
      .then(()=>{ if(this.gLoading===gi) this.gLoaded=gi; },()=>{ this.gLoading=-1; this.gFailed=true; }); },
  extras(P,o){ const t=o.tint||{}; if(P.u.uSunTint) gl.uniform3fv(P.u.uSunTint,t.sun||[1,1,1]); if(P.u.uSkyTint) gl.uniform3fv(P.u.uSkyTint,t.sky||[1,1,1]); if(P.u.uCloudTint) gl.uniform3fv(P.u.uCloudTint,t.cloud||[1,1,1]);
    if(P.u.uGroundTint) gl.uniform3fv(P.u.uGroundTint,t.ground||[1,1,1]); if(P.u.uFlashC) gl.uniform3fv(P.u.uFlashC,o.flashC||[0,0,0]); if(P.u.uFlashP) gl.uniform2fv(P.u.uFlashP,o.flashP||[.5,.5]);
    if(P.u.uCB) gl.uniform1f(P.u.uCB,o.base??1400); if(P.u.uCT) gl.uniform1f(P.u.uCT,o.top??9400); },
  // max-pooled cloud-top pyramid for empty-space skipping; depends only on the weather map, the coverage and the model
  buildSkip(cov,V,o){ const f=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,f);
    const params=(b,m)=>{ gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D,this.tSkip); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_BASE_LEVEL,b); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAX_LEVEL,m); };
    params(0,7); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,this.tSkip,0);
    this.use(V.PSkip0); this.bind(V.PSkip0,'uWeather',this.tWeather); gl.uniform3fv(V.PSkip0.u.uAL,V.ALV); gl.uniform2fv(V.PSkip0.u.uAO,this.AOV); gl.uniform1f(V.PSkip0.u.uCov,cov); gl.uniform1fv(V.PSkip0.u.uK,this.KK); this.extras(V.PSkip0,o||{});
    gl.viewport(0,0,128,128); gl.drawArrays(gl.TRIANGLES,0,3);
    for(let k=1;k<8;k++){ params(k-1,k-1); const sz=128>>k, tt=this.hdr(sz,sz,gl.NEAREST), ft=this.fbo(tt); this.use(V.PSkipD); this.bind(V.PSkipD,'uSrc',this.tSkip); this.draw(ft,sz,sz);
      params(0,7); gl.bindFramebuffer(gl.FRAMEBUFFER,f); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,this.tSkip,k);
      this.use(this.PCopy4); this.bind(this.PCopy4,'uTex',tt); gl.viewport(0,0,sz,sz); gl.drawArrays(gl.TRIANGLES,0,3); gl.deleteFramebuffer(ft); gl.deleteTexture(tt); }
    params(0,7); gl.bindFramebuffer(gl.FRAMEBUFFER,null); gl.deleteFramebuffer(f); this.skipCov=cov; this.skipLayers=V; this.skipOK=1; this.skipKey=this.shapeKey; },
  del(){ [this.tCur,this.tDep,this.tHdr,...(this.tHist||[]),...(this.bloom||[]).map(b=>b.t)].forEach(t=>t&&gl.deleteTexture(t)); [this.fCur,this.fHdr,...(this.fHist||[]),...(this.bloom||[]).map(b=>b.f)].forEach(f=>f&&gl.deleteFramebuffer(f)); this.tCur=null; },
  resize(W,H,qv,scaleOverride){ const scale=scaleOverride>0?scaleOverride:Math.min(1,Math.round(Math.sqrt(csBudget(qv)*1e6/(W*H))*20)/20), CW=Math.max(2,Math.round(W*scale)), CH=Math.max(2,Math.round(H*scale));
    if(this.tCur&&W===this.W&&H===this.H&&CW===this.CW&&CH===this.CH) return; this.del(); this.W=W; this.H=H; this.CW=CW; this.CH=CH; this.scale=scale;
    this.tCur=this.hdr(CW,CH); this.tDep=this.hdr(CW,CH,gl.NEAREST); this.fCur=this.fbo(this.tCur,this.tDep);
    this.tHist=[this.hdr(CW,CH),this.hdr(CW,CH)]; this.fHist=this.tHist.map(t=>this.fbo(t)); this.hi=0;
    this.tHdr=this.hdr(W,H); this.fHdr=this.fbo(this.tHdr); this.bloom=[]; let bw=W, bh=H;
    for(let i=0;i<6;i++){ bw=Math.max(2,bw>>1); bh=Math.max(2,bh>>1); const t=this.hdr(bw,bh); this.bloom.push({t,f:this.fbo(t),w:bw,h:bh}); }
    this.tLdr=this.tex2D(W,H,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,gl.LINEAR,[gl.CLAMP_TO_EDGE,gl.CLAMP_TO_EDGE]); this.fLdr=this.fbo(this.tLdr); this.reset=1; },
  // one frame. cam: {x,z,alt,B:{f,r,u},fov}; o: {cov,hour,ev,qv,layers,ground,time,wind,dt,scale}
  render(cam,o){ const qn=CS_QN, G=this.G, V=this.variant(!!o.layers), TR=csTier(Math.min(o.qv,2)), qv=o.qv; const STEPS=128; if(o.steps) TR.it=Math.round(TR.it*o.steps);
    gl.bindVertexArray(emptyVAO); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    this.resize(rw,rh,qv,o.scale); const W=this.W, H=this.H, CW=this.CW, CH=this.CH, B=cam.B, DEG=Math.PI/180; this.frame++;
    const GSEL=o.ground; if(GSEL>0) this.loadGround(GSEL-1); const gImg=GSEL>0&&this.gLoaded===GSEL-1; const PComp=gImg?V.PCompI:V.PCompC; const GI=Math.max(0,GSEL-1);
    // lights: sun or moon, whichever is brighter
    const C=csCelestial(o.hour), sunW=csSmooth(-12*DEG,-1*DEG,C.sunEl), moonUp=csSmooth(-3*DEG,3*DEG,C.moonEl), night=1-csSmooth(-10*DEG,-3*DEG,C.sunEl);
    const moonI=.1*moonUp+.003, sunI=22*sunW, useSun=sunI*.02>=moonI, L=useSun?C.sun:C.moon, LI=useSun?[sunI,sunI,sunI]:[moonI*.86,moonI,moonI*1.25]; this.C=C; this.L=L; this.night=night;
    const th=Math.tan(cam.fov/2), tan=W>=H?[th*W/H,th]:[th,th*H/W];
    const cur={B,x:cam.x,z:cam.z,alt:cam.alt}; let prev=this.prev; if(!prev||o.teleport) { prev=cur; this.reset=1; }
    const wd=o.windDir??.336, M=360000, cxz=[csMod(cam.x+o.wind*Math.cos(wd),M),csMod(cam.z+o.wind*Math.sin(wd),M)], gxz=[csMod(cam.x,M),csMod(cam.z,M)], S={alt:cam.alt,cov:o.cov}, time=o.time, KK=this.KK, JJ=this.JJ, NM=this.NM, DT=this.DT, DT1=this.DT1, ALV=V.ALV, AOV=this.AOV;
    this.use(this.PSky); this.bind(this.PSky,'uTrans',this.tTrans); this.bind(this.PSky,'uMS',this.tMS); gl.uniform1f(this.PSky.u.uAltKm,S.alt*1e-3); gl.uniform1f(this.PSky.u.uSunCz,L[1]); this.draw(this.fSky,256,160);
    const bind=(P,n,t,tg)=>this.bind(P,n,t,tg);
    const common=P=>{ gl.uniform3fv(P.u.uRight,B.r); gl.uniform3fv(P.u.uUp,B.u); gl.uniform3fv(P.u.uFwd,B.f); gl.uniform2fv(P.u.uTan,tan);
      gl.uniform1f(P.u.uAlt,S.alt); gl.uniform2fv(P.u.uCloudXZ,cxz); gl.uniform2fv(P.u.uGroundXZ,gxz); gl.uniform3fv(P.u.uSun,L); gl.uniform3fv(P.u.uLightI,LI);
      gl.uniform1f(P.u.uTime,time); gl.uniform1f(P.u.uCov,S.cov); gl.uniform1fv(P.u.uK,KK); if(P.u.uJ) gl.uniform1fv(P.u.uJ,JJ); if(P.u.uFR) gl.uniform3f(P.u.uFR,qn('f0',.45),qn('f1',1.3),qn('f2',1));
      if(P.u.uNM) gl.uniform3f(P.u.uNM,NM[0],NM[2],NM[3]); if(P.u.uB) gl.uniform4f(P.u.uB,qn('b0',.75),qn('b1',3000),qn('b2',12000),qn('b3',1.5)); if(P.u.uBM) gl.uniform2f(P.u.uBM,qn('bm0',.5),qn('bm1',1.3)); if(P.u.uE) gl.uniform4f(P.u.uE,TR.e[0],TR.e[1],TR.e[2],TR.e[3]); if(P.u.uLG) gl.uniform2f(P.u.uLG,qn('lg0',1),qn('lg1',3));
      if(P.u.uTO) gl.uniform2f(P.u.uTO,qn('to0',.4),qn('to1',.6)); if(P.u.uGN) gl.uniform1f(P.u.uGN,qn('gn',0)); if(P.u.uLG2) gl.uniform1f(P.u.uLG2,qn('lg2',.005)); if(P.u.uDS) gl.uniform1f(P.u.uDS,qn('ds',.5)); if(P.u.uLB) gl.uniform1f(P.u.uLB,qv>=1.5?qn('lb',.9):0); if(P.u.uAL) gl.uniform3fv(P.u.uAL,ALV); if(P.u.uAO) gl.uniform2fv(P.u.uAO,AOV); if(P.u.uAE) gl.uniform1f(P.u.uAE,qn('ae',.5)); if(P.u.uAC) gl.uniform2f(P.u.uAC,qn('ac0',.6),qn('ac1',.8)); if(P.u.uAF) gl.uniform2f(P.u.uAF,qn('af0',.8),qn('af1',1.7)); if(P.u.uAS) gl.uniform2f(P.u.uAS,qv<.5?0:.45,qn('as1',.006)); if(P.u.uCW2) gl.uniform1f(P.u.uCW2,qn('cw2',.3)); if(P.u.uCW) gl.uniform2f(P.u.uCW,qn('cw0',.45),qn('cw1',.75)); if(P.u.uCN) gl.uniform3f(P.u.uCN,qn('cn',1),qn('cnd',700),qn('cnl',1)); if(P.u.uPF) gl.uniform1f(P.u.uPF,qn('pf',.2)); if(P.u.uLC) gl.uniform1f(P.u.uLC,qn('lc',.25)); if(P.u.uDN) gl.uniform4f(P.u.uDN,DT[0],1/Math.max(DT[1],1e-3),qn('dl',.8),qn('dn',1)); if(P.u.uFE) gl.uniform1f(P.u.uFE,qn('fe',1)); if(P.u.uDW) gl.uniform3f(P.u.uDW,qn('dw',.25),qn('dc',.55)*DT1[0],qn('df',1));
      this.extras(P,o);
      bind(P,'uShape',this.tShape,gl.TEXTURE_3D); bind(P,'uDetail',this.tDetail,gl.TEXTURE_3D); bind(P,'uDet',this.tDet,gl.TEXTURE_3D); bind(P,'uWeather',this.tWeather); bind(P,'uTrans',this.tTrans); bind(P,'uSky',this.tSky); bind(P,'uSkip',this.tSkip); };
    // clouds
    if(o.K) for(const k in o.K) this.KK[k]=o.K[k];
    this.shapeKey=Array.from(this.KK).join(',')+'|'+o.base+'|'+o.top;
    if(o.cov!==this.skipCov||this.skipLayers!==V||this.skipKey!==this.shapeKey) this.buildSkip(o.cov,V,o);
    if(o.shadow&&V.PShadow&&V.PShadow.p){ const SH=o.shadow, PS=V.PShadow; if(!this.tSh){ this.tSh=this.hdr(SH.res,SH.res,gl.LINEAR); this.fSh=this.fbo(this.tSh); }
      this.use(PS); common(PS); gl.uniform4f(PS.u.uSM,csMod(o.wind*Math.cos(wd),M),csMod(o.wind*Math.sin(wd),M),SH.half,SH.alt); gl.uniform1f(PS.u.uSMr,SH.res); this.draw(this.fSh,SH.res,SH.res); this.shWind=o.wind; this.shOK=1; }
    const PC=V.PCloud; this.use(PC); common(PC); gl.uniform1f(PC.u.uSkOK,this.skipOK); gl.uniform2f(PC.u.uJit,0,this.frame%64); gl.uniform1f(PC.u.uPxA,2*tan[1]/CH); gl.uniform1f(PC.u.uMB,qn('mb',.5)); gl.uniform1f(PC.u.uCL,qn('cl',2.5)); gl.uniform4f(PC.u.uCut,5000,25000,.12,6);
    gl.uniform1f(PC.u.uSt,TR.st); gl.uniform1f(PC.u.uFB,TR.fb/3); gl.uniform1f(PC.u.uMG2,6); gl.uniform4f(PC.u.uSO,5,10,0,1); gl.uniform1f(PC.u.uSB,2-Math.min(qv,1.5)/1.5); gl.uniform1f(PC.u.uTK,1); gl.uniform1f(PC.u.uPxC,2*tan[1]/H); gl.uniform1f(PC.u.uMD,.12);
    gl.uniform1f(PC.u.uLE,1.5*csSmooth(.2,.45,L[1])); gl.uniform1f(PC.u.uDG,3); gl.uniform1f(PC.u.uTN,1); gl.uniform1f(PC.u.uDGp,10); gl.uniform1f(PC.u.uOB,1); gl.uniform1f(PC.u.uPO,4); gl.uniform1f(PC.u.uBD,1);
    gl.uniform1f(PC.u.uFL,1+(.3-1)*csSmooth(.25,.75,L[1])); gl.uniform1f(PC.u.uAD,.5*csSmooth(.25,.75,L[1])); gl.uniform1f(PC.u.uAK,1+(.75-1)*csSmooth(.25,.75,L[1])); gl.uniform1f(PC.u.uCP,1); gl.uniform3f(PC.u.uMG,400,1500,.01);
    gl.uniform2f(PC.u.uOF2,.35,.7); gl.uniform2f(PC.u.uCo,32,.02); gl.uniform4f(PC.u.uLF,TR.lf[0],TR.lf[1],1,1.2); gl.uniform3f(PC.u.uGr,.3,1.4,1.8); gl.uniform3f(PC.u.uTi,Math.min(TR.it,STEPS),TR.nt,TR.lo);
    this.draw(this.fCur,CW,CH);
    // temporal
    const PT=this.PTemp; this.use(PT); bind(PT,'uCur',this.tCur); bind(PT,'uDep',this.tDep); bind(PT,'uHist',this.tHist[this.hi]);
    gl.uniform2f(PT.u.uPx,1/CW,1/CH); gl.uniform2fv(PT.u.uTan,tan); gl.uniform3fv(PT.u.uRight,B.r); gl.uniform3fv(PT.u.uUp,B.u); gl.uniform3fv(PT.u.uFwd,B.f);
    gl.uniform3fv(PT.u.uPRight,prev.B.r); gl.uniform3fv(PT.u.uPUp,prev.B.u); gl.uniform3fv(PT.u.uPFwd,prev.B.f); gl.uniform3f(PT.u.uDelta,cam.x-prev.x,cam.alt-prev.alt,cam.z-prev.z);
    if(this.reset) this.accN=0; this.accN++; gl.uniform1f(PT.u.uBlend,Math.max(o.temporalMin,1/this.accN)); gl.uniform1f(PT.u.uReset,this.reset);
    this.hi^=1; this.draw(this.fHist[this.hi],CW,CH); this.reset=0;
    // composite: sky, ground, clouds (scene-linear HDR)
    this.use(PComp); common(PComp); bind(PComp,'uCloud',this.tHist[this.hi]);
    if(gImg){ bind(PComp,'uGI',this.tGI); bind(PComp,'uGH',this.tGH); gl.uniform4f(PComp.u.uGIo,CS_GIO[GI][0],CS_GIO[GI][1],180000,90000); gl.uniform1f(PComp.u.uPxA,2*tan[1]/H); gl.uniform1f(PComp.u.uGO,qv<.75?5:7); if(PComp.u.uGL) gl.uniform2f(PComp.u.uGL,1.8,qv<.75?3:5); gl.uniform4f(PComp.u.uGK,1,1.2,0,0); }
    gl.uniform3fv(PComp.u.uSunDir,C.sun); gl.uniform3fv(PComp.u.uMoonDir,C.moon); gl.uniform1f(PComp.u.uNight,night); gl.uniform3f(PComp.u.uSunI,22,22,22); gl.uniform3f(PComp.u.uGl,1.2,.12,.02); this.draw(this.fHdr,W,H);
    // exposure meter (its bloom down-chain feeds it)
    this.use(this.PDown); let src=this.tHdr, sw=W, sh=H;
    for(let i=0;i<this.bloom.length;i++){ this.tu=0; bind(this.PDown,'uTex',src); gl.uniform2f(this.PDown.u.uPx,1/sw,1/sh); gl.uniform1f(this.PDown.u.uFirst,i===0?1:0); this.draw(this.bloom[i].f,this.bloom[i].w,this.bloom[i].h); src=this.bloom[i].t; sw=this.bloom[i].w; sh=this.bloom[i].h; }
    this.use(this.PMeter); bind(this.PMeter,'uTex',this.bloom[5].t); bind(this.PMeter,'uTex2',this.bloom[4].t); bind(this.PMeter,'uPrev',this.tMeter[this.mi]); gl.uniform1f(this.PMeter.u.uK,this.meterInit?Math.min(1,o.dt*1.6):1); this.meterInit=true; this.mi^=1; this.draw(this.fMeter[this.mi],1,1);
    // its own film grade (used by the 'Original grade' option): bloom-free version of its final pass into an LDR target
    if(o.grade){ const PF=this.PFinal; this.use(PF); bind(PF,'uHdr',this.tHdr); bind(PF,'uBloom',this.tHdr); bind(PF,'uMeter',this.tMeter[this.mi]);
      gl.uniform1f(PF.u.uTime,time); gl.uniform1f(PF.u.uNight,night); gl.uniform1f(PF.u.uEV,o.ev); gl.uniform1f(PF.u.uMO,0); gl.uniform1f(PF.u.uMH,0); gl.uniform3f(PF.u.uHL,0,.6,1.2); gl.uniform1f(PF.u.uDeep,1-csSmooth(-16*DEG,-10*DEG,C.sunEl)); gl.uniform1f(PF.u.uWB,JJ[6]*csSmooth(2*DEG,20*DEG,C.sunEl)); gl.uniform2f(PF.u.uRes,W,H);
      this.draw(this.fLdr,W,H); }
    this.prev=cur; gl.bindVertexArray(quadVAO);
    return {hdr:this.tHdr, ldr:this.tLdr, meter:this.tMeter[this.mi], night, deep:1-csSmooth(-16*DEG,-10*DEG,C.sunEl), wb:JJ[6]*csSmooth(2*DEG,20*DEG,C.sunEl)}; }
};
