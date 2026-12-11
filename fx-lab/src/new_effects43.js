/* =====================================================================
   v27b — last vfx-rack imports:
   · NV Compute Particles — NVIDIA GameWorks Graphics Samples "Compute
     Particles" (particlesCS.glsl / renderVS / renderFS) as WebGL2 transform
     feedback, with vfx-rack's embers / fire / smoke tunings.
     Copyright (c) 2014-2015, NVIDIA CORPORATION. All rights reserved.
     This software contains source code provided by NVIDIA Corporation.
   · Particle Backdrops — native WebGL re-implementation of the unique
     tsParticles presets (links, triangles, stars, bubbles, big circles,
     sea anemone; MIT © Matteo Bruni) with the engine's move / link / opacity
     / emitter / curves-path / trail semantics.
   ===================================================================== */
const XP=(()=>{
  function prog(vs,fs,varyings){ const sh=(t,s)=>{ const o=gl.createShader(t); gl.shaderSource(o,s); gl.compileShader(o); if(!gl.getShaderParameter(o,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    const p=gl.createProgram(); gl.attachShader(p,sh(gl.VERTEX_SHADER,vs)); gl.attachShader(p,sh(gl.FRAGMENT_SHADER,fs)); gl.bindAttribLocation(p,0,'vPos'); gl.bindAttribLocation(p,1,'vVel');
    if(varyings) gl.transformFeedbackVaryings(p,varyings,gl.SEPARATE_ATTRIBS); gl.linkProgram(p); if(!gl.getProgramParameter(p,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u={}; const n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS); for(let i=0;i<n;i++){ const a=gl.getActiveUniform(p,i); u[a.name]=gl.getUniformLocation(p,a.name); } return {p,u}; }
  const COMP=frag(`uniform sampler2D uL; void main(){ o=vec4(pow(max(texture(uL,vUv).rgb,0.),vec3(2.2)),1.); }`);
  const BG=frag(`uniform vec3 uTop,uBot; void main(){ o=vec4(mix(uBot,uTop,vUv.y),1.); }`);
  return {prog,COMP,BG};
})();
/* ---------------- NVIDIA Compute Particles ---------------- */
const NVCP_TUNES={
  Embers:{count:14336,damping:.95,noiseFreq:10,noiseStrength:.001,scale:3.6,pointSize:5.5,color:'#7f331a',alpha:.72,heat:0,blend:'Additive',attract:'orbit',attractor:[0,0,0,.0002],lift:[0,0,0],spawnMode:0,respawnY:1,spawnRadius:.5,anchorY:1.85},
  Fire:{count:10240,damping:.93,noiseFreq:5.5,noiseStrength:.003,scale:2.6,pointSize:9,color:'#ff6b0f',alpha:.5,heat:1,blend:'Additive',attract:'fixed',attractor:[0,1.35,0,.00022],lift:[0,.0022,0],spawnMode:1,respawnY:1.85,spawnRadius:.34,anchorY:.05},
  Smoke:{count:8192,damping:.97,noiseFreq:4.5,noiseStrength:.0035,scale:3.3,pointSize:30,color:'#9ea3a8',alpha:.2,heat:-1,blend:'Alpha',attract:'fixed',attractor:[0,1.45,0,.00035],lift:[0,.0008,0],spawnMode:1,respawnY:1.55,spawnRadius:.58,anchorY:.08}};
const NVCP_UPDATE=`#version 300 es
// NVIDIA GameWorks Graphics Samples - Compute Particles (particlesCS.glsl)
// Copyright (c) 2014-2015, NVIDIA CORPORATION. All rights reserved.
precision highp float; precision highp sampler3D;
uniform sampler3D uNoise; uniform float uInvNoise; uniform vec4 uAttractor; uniform float uDamping,uNoiseFreq,uNoiseStrength,uDt; uniform vec3 uLift; uniform float uSpawnMode,uRespawnY,uSpawnRadius;
in vec4 vPos; in vec4 vVel; out vec4 oPos; out vec4 oVel;
vec3 noise3f(vec3 p){ return texture(uNoise,p*uInvNoise).xyz*2.0-1.0; }
vec3 fBm3f(vec3 p){ float f=1.0,a=0.5; vec3 s=vec3(0.0); for(int i=0;i<4;i++){ s+=noise3f(p*f)*a; f*=2.0; a*=0.5; } return s; }
vec3 attract(vec3 p,vec3 p2){ const float softeningSquared=0.01; vec3 v=p2-p; float r2=dot(v,v)+softeningSquared; float invDist=1.0/sqrt(r2); return v*invDist*invDist*invDist; }
float hash11(float n){ return fract(sin(n)*43758.5453123); }
void main(){ vec3 p=vPos.xyz, v=vVel.xyz;
  v+=fBm3f(p*uNoiseFreq)*uNoiseStrength*uDt; v+=attract(p,uAttractor.xyz)*uAttractor.w*uDt; v+=uLift*uDt; p+=v*uDt; v*=pow(uDamping,uDt);
  float gen=vPos.w;
  if(uSpawnMode>0.5&&(p.y>uRespawnY||length(p.xz)>uSpawnRadius*4.5)){ gen+=1.0; float n=float(gl_VertexID)+gen*13.17; float ang=hash11(n)*6.2831853, rad=sqrt(hash11(n+4.2))*uSpawnRadius;
    p=vec3(cos(ang)*rad,hash11(n+9.1)*0.04,sin(ang)*rad); v=vec3((hash11(n+1.7)-0.5)*0.01,0.012+hash11(n+2.3)*0.02,(hash11(n+3.1)-0.5)*0.01); }
  oPos=vec4(p,gen); oVel=vec4(v,0.0); gl_Position=vec4(0.0); }`;
const NVCP_DRAW_VS=`#version 300 es
// NVIDIA GameWorks Graphics Samples - Compute Particles (renderVS.glsl)
precision highp float; uniform mat4 uView,uProj; uniform vec3 uAnchor; uniform float uScale,uPointSize; in vec4 vPos; out float vH;
void main(){ vH=vPos.y; vec4 eye=uView*vec4(vPos.xyz*uScale+uAnchor,1.0); gl_Position=uProj*eye; gl_PointSize=clamp(uPointSize*(18.0/max(abs(eye.z),1.0)),1.0,64.0); }`;
const NVCP_DRAW_FS=`#version 300 es
// NVIDIA GameWorks Graphics Samples - Compute Particles (renderFS.glsl)
precision highp float; uniform vec3 uColor; uniform float uAlpha,uHeat,uRespawnY,uSoft; in float vH; out vec4 fragColor;
void main(){ vec3 rgb=uColor; float fade=1.0, h=clamp(vH/max(uRespawnY,0.001),0.0,1.0);
  if(uHeat>0.5){ rgb=mix(vec3(1.0,0.62,0.16),vec3(0.92,0.24,0.02),smoothstep(0.0,0.42,h)); rgb=mix(rgb,vec3(0.18,0.015,0.0),smoothstep(0.38,1.0,h)); }
  else if(uHeat<-0.5){ rgb=mix(vec3(0.32,0.33,0.35),uColor,smoothstep(0.0,0.4,h)); fade=smoothstep(1.0,0.18,h); }
  float r=length(gl_PointCoord*2.0-1.0)*uSoft; float i=exp(-r*r); if(i<0.01) discard; fragColor=vec4(rgb,i*uAlpha*fade); }`;
const NvComputeParticles={ id:'nv_compute_particles', name:'NV Compute Particles', tag:'NVIDIA GameWorks · Compute Particles · transform feedback',
  blurb:'NVIDIA\'s Compute Particles sample: every particle integrates a 4-octave fBm of a 16³ noise volume, an inverse-cube softened attractor, lift and damping each frame — here on the GPU via WebGL2 transform feedback. Embers orbit a wandering attractor; Fire and Smoke respawn from a disc and are tinted by height. This software contains source code provided by NVIDIA Corporation.',
  schema:{ Sim:{ mode:{v:'Embers',options:Object.keys(NVCP_TUNES),label:'Tuning'}, count:{v:0,min:0,max:65536,step:1024,label:'Particles (0 = tuning)'}, timeScale:[1,0,3,.01,'Time scale'],
      noiseScale:[1,0,4,.01,'Noise strength ×'], freqScale:[1,.2,3,.01,'Noise frequency ×'], attractScale:[1,0,4,.01,'Attractor ×'], liftScale:[1,0,4,.01,'Lift ×'], damping:[0,0,.2,.001,'Extra damping'] },
    Look:{ sizeScale:[1,.2,4,.01,'Point size ×'], alphaScale:[1,0,3,.01,'Opacity ×'], soft:[3,1,6,.05,'Point falloff'], tint:'#ffffff', bgTop:'#15161b', bgBottom:'#050507',
      camDist:[7.5,2,30,.1,'Camera dist.'], camHeight:[2.6,-5,15,.05,'Camera height'], targetY:[1.6,-2,6,.05,'Look-at height'], orbit:[0,-3.14,3.14,.01,'Orbit'], autoOrbit:[.05,0,.5,.005,'Auto orbit'] } },
  presets:{ 'Embers':{}, 'Fire':{mode:'Fire',camDist:6,camHeight:2.2,targetY:2}, 'Smoke':{mode:'Smoke',camDist:7,targetY:2.2}, 'Dense embers':{count:49152,sizeScale:.7}, 'Turbulent fire':{mode:'Fire',noiseScale:2.2,freqScale:1.4},
    'Ghost smoke':{mode:'Smoke',tint:'#9fd8ff',noiseScale:1.6,bgTop:'#0b1018'} },
  postDefaults:{tonemap:'None',bloom:.2,bloomThresh:1.2,vignette:.25,grain:.015},
  init(){ this.up=XP.prog(NVCP_UPDATE,'#version 300 es\nprecision highp float; out vec4 c; void main(){ c=vec4(0.); }',['oPos','oVel']); this.dr=XP.prog(NVCP_DRAW_VS,NVCP_DRAW_FS); this.tf=gl.createTransformFeedback();
    const S=16, d=new Uint8Array(S*S*S*4); for(let i=0;i<d.length;i++) d[i]=(Math.random()*256)|0; this.noise=gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D,this.noise);
    gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MIN_FILTER,gl.LINEAR); gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MAG_FILTER,gl.LINEAR); for(const w of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T,gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D,w,gl.REPEAT);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false); gl.texImage3D(gl.TEXTURE_3D,0,gl.RGBA8,S,S,S,0,gl.RGBA,gl.UNSIGNED_BYTE,d); gl.bindTexture(gl.TEXTURE_3D,null); },
  build(P){ const T=NVCP_TUNES[P.mode], n=P.count>0?P.count:T.count; this.T=T; this.n=n; this.key=P.mode+n; this.ping=0; this.time=0;
    const pos=new Float32Array(n*4), vel=new Float32Array(n*4);
    for(let i=0;i<n;i++){ const o=i*4; if(T.spawnMode===0){ pos[o]=(Math.random()*2-1)*.5; pos[o+1]=(Math.random()*2-1)*.5; pos[o+2]=(Math.random()*2-1)*.5; pos[o+3]=1; }
      else { const t=Math.random(), a=Math.random()*Math.PI*2, r=Math.sqrt(Math.random())*T.spawnRadius*(1-t*.35); pos[o]=Math.cos(a)*r; pos[o+1]=t*T.respawnY*.88; pos[o+2]=Math.sin(a)*r; pos[o+3]=1;
        vel[o]=(Math.random()-.5)*.006; vel[o+1]=.01+Math.random()*.02; vel[o+2]=(Math.random()-.5)*.006; } }
    if(this.bufs) this.bufs.forEach(b=>gl.deleteBuffer(b)); if(this.vaos) this.vaos.forEach(v=>gl.deleteVertexArray(v));
    this.bufs=[0,1,2,3].map(i=>{ const b=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,b); gl.bufferData(gl.ARRAY_BUFFER,i<2?pos:vel,gl.DYNAMIC_COPY); return b; });
    this.vaos=[0,1].map(i=>{ const v=gl.createVertexArray(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER,this.bufs[i]); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,4,gl.FLOAT,false,0,0);
      gl.bindBuffer(gl.ARRAY_BUFFER,this.bufs[2+i]); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1,4,gl.FLOAT,false,0,0); return v; }); gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER,null); },
  step(dt,P){ const T=this.T, U=this.up.u; this.time+=dt; let att=T.attractor.slice(); if(T.attract==='orbit'){ const s=.2, e=this.time; att=[Math.sin(e*s),Math.sin(e*s*1.3),Math.cos(e*s),.0002]; }
    const src=this.ping, dst=1-src; gl.useProgram(this.up.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_3D,this.noise); gl.uniform1i(U.uNoise,0); gl.uniform1f(U.uInvNoise,1/16);
    gl.uniform4f(U.uAttractor,att[0],att[1],att[2],att[3]*P.attractScale); gl.uniform1f(U.uDamping,Math.max(0,T.damping-P.damping)); gl.uniform1f(U.uNoiseFreq,T.noiseFreq*P.freqScale); gl.uniform1f(U.uNoiseStrength,T.noiseStrength*P.noiseScale);
    gl.uniform1f(U.uDt,Math.min(2,Math.max(.2,dt*60))); gl.uniform3f(U.uLift,T.lift[0]*P.liftScale,T.lift[1]*P.liftScale,T.lift[2]*P.liftScale); gl.uniform1f(U.uSpawnMode,T.spawnMode); gl.uniform1f(U.uRespawnY,T.respawnY); gl.uniform1f(U.uSpawnRadius,T.spawnRadius);
    gl.bindVertexArray(this.vaos[src]); gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK,this.tf); gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,this.bufs[dst]); gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,1,this.bufs[2+dst]);
    gl.enable(gl.RASTERIZER_DISCARD); gl.beginTransformFeedback(gl.POINTS); gl.drawArrays(gl.POINTS,0,this.n); gl.endTransformFeedback(); gl.disable(gl.RASTERIZER_DISCARD);
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,null); gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,1,null); gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK,null); gl.bindVertexArray(null); gl.bindTexture(gl.TEXTURE_3D,null); this.ping=dst; },
  dispose(){ if(this.L){ this.L.dispose(); this.L=null; } },
  update(dt,t,P){ const k=P.mode+(P.count>0?P.count:NVCP_TUNES[P.mode].count); if(this.key!==k) this.build(P); const h=Math.min(dt,.1)*P.timeScale; if(h>0) this.step(h,P); },
  render(out,P,t){ if(!this.vaos) this.build(P); const T=this.T, w=out.w, h=out.h; if(!this.L||this.L.w!==w||this.L.h!==h){ if(this.L) this.L.dispose(); this.L=FXR.gbuffer(w,h,[{}]); }
    pass(XP.BG,{uTop:hex2rgb(P.bgTop),uBot:hex2rgb(P.bgBottom)},this.L); target(this.L); gl.clear(gl.DEPTH_BUFFER_BIT);
    const a=P.orbit+t*P.autoOrbit, ta=[0,P.targetY,0], eye=[Math.sin(a)*P.camDist,P.camHeight,Math.cos(a)*P.camDist]; const V=M4.look(eye,ta,[0,1,0]), Pm=M4.persp(45*Math.PI/180,w/h,.05,200);
    const D=this.dr.u, c=hex2rgb(T.color), tn=hex2rgb(P.tint); gl.useProgram(this.dr.p); gl.uniformMatrix4fv(D.uView,false,new Float32Array(V)); gl.uniformMatrix4fv(D.uProj,false,new Float32Array(Pm));
    gl.uniform3f(D.uAnchor,0,T.anchorY,0); gl.uniform1f(D.uScale,T.scale); gl.uniform1f(D.uPointSize,T.pointSize*P.sizeScale*h/720); gl.uniform3f(D.uColor,c[0]*tn[0],c[1]*tn[1],c[2]*tn[2]);
    gl.uniform1f(D.uAlpha,T.alpha*P.alphaScale); gl.uniform1f(D.uHeat,T.heat); gl.uniform1f(D.uRespawnY,T.respawnY); gl.uniform1f(D.uSoft,P.soft);
    gl.bindVertexArray(this.vaos[this.ping]); gl.enable(gl.DEPTH_TEST); gl.depthMask(false); gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); if(T.blend==='Additive') gl.blendFunc(gl.SRC_ALPHA,gl.ONE); else gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArrays(gl.POINTS,0,this.n); gl.bindVertexArray(null); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
    pass(XP.COMP,{uL:this.L.T[0]},out); },
  hud(){ return `${(this.n||0).toLocaleString()} particles · transform-feedback step · 16³ noise fBm ×4`; },
  pointer(e,P){ if(e.first) return; P.orbit=clamp(P.orbit-e.dx*4,-3.14,3.14); P.camHeight=clamp(P.camHeight-e.dy*10,-5,15); return ['orbit','camHeight']; } };

/* ---------------- tsParticles presets ---------------- */
const TSP_RAINBOW=['#FF0000','#FF2A00','#FF5500','#FF8000','#FFAA00','#FFD400','#FFFF00','#D4FF00','#AAFF00','#80FF00','#55FF00','#2AFF00','#00FF00','#00FF2A','#00FF55','#00FF80','#00FFAA','#00FFD4','#00FFFF','#00D4FF','#00AAFF','#0080FF','#0055FF','#002AFF','#0000FF','#2A00FF','#5500FF','#8000FF','#AA00FF','#D400FF','#FF00FF','#FF00D4','#FF00AA','#FF0080','#FF0055','#FF002A'];
const TSP={ /* option values from @tsparticles/preset-* (v3), engine defaults filled in */
  Links:{bg:'#000000',n:100,links:{d:150,o:1,w:1},speed:2,size:[1,1],color:['#ffffff'],dir:'none',out:'out'},
  Triangles:{bg:'#000000',n:100,links:{d:125,o:1,w:1,tri:.1},speed:5,size:[1,1],color:['#ffffff'],dir:'none',out:'out'},
  Stars:{bg:'#000000',n:100,speed:.1,size:[1,3],color:['#ffffff'],dir:'none',rnd:true,out:'out',op:[0,1],opAnim:1},
  Bubbles:{bg:'#ffffff',n:0,speed:15,size:[5,10],color:'random',op:[.3,.3],dir:'top',spread:30,out:'destroy',emit:{x:null,y:100,rate:1,delay:.1,dur:3,pause:5}},
  'Big Circles':{bg:'#ffffff',n:100,density:1,speed:[10,20],size:[150,300],color:TSP_RAINBOW,op:[.4,.8],dir:'top',spread:30,out:'out'},
  'Sea Anemone':{bg:'#000000',n:0,limit:300,speed:2,size:[1,10],sizeAnim:10,color:'anemone',op:[1,1],dir:'none',out:'destroy',curves:true,trail:30,emit:{x:50,y:50,rate:10,delay:.3}}};
function tspCurve(){ const nb=2, att=.8, per=100, lo=-.03, hi=.03, p0=[],p1=[],amp=[],inc=[],ph=[]; let g=0;
  for(let k=1;k<=nb;k++){ p0[k]=Math.random(); p1[k]=Math.random(); amp[k]=k===1?1:amp[k-1]*att; g+=amp[k]; inc[k]=k/per; ph[k]=Math.random(); }
  for(let k=1;k<=nb;k++) amp[k]=amp[k]/g*(hi-lo);
  return ()=>{ let s=0; for(let k=nb;k>=1;k--){ let pf=ph[k]+=inc[k]; if(ph[k]>=1){ pf=ph[k]-=1; p0[k]=p1[k]; p1[k]=Math.random(); } const l=pf*pf*(3-2*pf); s+=(p0[k]*(1-l)+p1[k]*l)*amp[k]; } return s+lo; }; }
const ParticleBackdrops={ id:'tsp_backdrops', name:'Particle Backdrops', tag:'tsParticles presets · links / triangles / stars / bubbles / circles / sea anemone',
  blurb:'The unique tsParticles website-background presets rebuilt natively: a linked particle network (plexus), its filled-triangle variant, twinkling stars, emitter bubbles, giant rainbow circles and the curves-path "sea anemone" with hue-cycling trails. Movement, link opacity (1 − d/dist), opacity animation, emitter cycles and the harmonic curves path follow the tsParticles engine. (Its fire / snow / confetti / fireworks / fountain / hyperspace / firefly presets duplicate existing FX Lab effects and were skipped.)',
  schema:{ Preset:{ preset:{v:'Links',options:Object.keys(TSP),label:'tsParticles preset'}, speed:[1,0,4,.01,'Speed ×'], count:[1,.1,4,.01,'Count ×'], linkDist:[1,.2,3,.01,'Link distance ×'], size:[1,.2,4,.01,'Size ×'],
      pointerMode:{v:'Repulse',options:['None','Repulse','Attract','Push'],label:'Pointer'} },
    Look:{ bgMode:{v:'Preset',options:['Preset','Dark','Custom'],label:'Background'}, bgColor:'#0b0d12', tint:'#ffffff', linkColor:'#ffffff', glow:[0,0,1,.01,'Soft glow'] } },
  presets:{ 'Links':{}, 'Triangles':{preset:'Triangles'}, 'Stars':{preset:'Stars'}, 'Bubbles':{preset:'Bubbles'}, 'Big circles':{preset:'Big Circles'}, 'Sea anemone':{preset:'Sea Anemone'},
    'Cyan plexus':{linkColor:'#5ee7ff',tint:'#9ff3ff',bgMode:'Custom',bgColor:'#04101a',count:1.6,glow:.4}, 'Dark bubbles':{preset:'Bubbles',bgMode:'Dark'} },
  postDefaults:{tonemap:'None',bloom:.1,bloomThresh:1.5,vignette:0,grain:0,chroma:0},
  init(){ this.pp=XP.prog(`#version 300 es
in vec2 aP; in vec3 aU; in vec4 aC; uniform vec2 uRes; out vec3 vU; out vec4 vC; void main(){ vU=aU; vC=aC; gl_Position=vec4(aP/uRes*2.-1.,0.,1.); gl_Position.y=-gl_Position.y; }`,`#version 300 es
precision highp float; in vec3 vU; in vec4 vC; uniform float uGlow; out vec4 o; void main(){ float a=vC.a; if(vU.z>.5){ float r=length(vU.xy); float e=fwidth(r)*1.2; a*=1.-smoothstep(1.-e,1.,r); if(uGlow>0.) a=mix(a,vC.a*exp(-r*r*3.),uGlow); if(a<=0.) discard; } o=vec4(vC.rgb,a); }`);
    gl.useProgram(this.pp.p); this.loc={P:gl.getAttribLocation(this.pp.p,'aP'),U:gl.getAttribLocation(this.pp.p,'aU'),C:gl.getAttribLocation(this.pp.p,'aC')}; this.vbo=gl.createBuffer(); this.vao=gl.createVertexArray();
    this.fill=frag(`uniform vec4 uC; void main(){ o=uC; }`); },
  build(P){ this.cfg=TSP[P.preset]; this.key=P.preset; this.ps=[]; this.t=0; this.emitT=0; this.cycleT=0; this.clearNext=true; },
  dims(){ return [this.W||1920,this.H||1080]; },
  spawn(c,x,y){ const [W,H]=this.dims(), P=this.P; const p={x:x??Math.random()*W,y:y??Math.random()*H,age:0};
    const sz=c.size; p.r=(sz[0]+Math.random()*(sz[1]-sz[0])); p.rMax=sz[1]; if(c.sizeAnim){ p.r=sz[0]; p.rDir=1; }
    if(c.color==='random') p.col=[Math.random(),Math.random(),Math.random()]; else if(c.color==='anemone'){ p.hue=0; p.hueSpd=5*(Math.random()*2.8-1.4>0?1:-1); p.l=20+Math.random()*60; p.col=null; }
    else p.col=hex2rgb(c.color[(Math.random()*c.color.length)|0]);
    const op=c.op||[1,1]; p.op=op[0]+Math.random()*(op[1]-op[0]); p.opDir=Math.random()<.5?1:-1;
    let ang; if(c.dir==='top'){ const s=(c.spread||0)*Math.PI/180; ang=-Math.PI/2+(Math.random()-.5)*s; p.vx=Math.cos(ang); p.vy=Math.sin(ang); }
    else { ang=Math.random()*Math.PI*2; p.vx=Math.cos(ang)*Math.random(); p.vy=Math.sin(ang)*Math.random(); }
    const sp=Array.isArray(c.speed)?c.speed[0]+Math.random()*(c.speed[1]-c.speed[0]):c.speed; p.sp=sp; if(c.curves){ p.curve=tspCurve(); p.cl=.8+Math.random()*.6; p.ca=Math.random()*Math.PI*2; }
    this.ps.push(p); return p; },
  hsl(h,s,l){ const k=n=>(n+h/30)%12, a=s*Math.min(l,1-l), f=n=>l-a*Math.max(-1,Math.min(k(n)-3,9-k(n),1)); return [f(0),f(8),f(4)]; },
  update(dt,t,P){ this.P=P; if(this.key!==P.preset) this.build(P); const c=this.cfg, [W,H]=this.dims(), k=this.k||1; dt=Math.min(dt,.1); const fr=dt*60;
    const target=c.n?Math.round(c.n*P.count*(c.density?(W*H)/(1920*1080):1)):0; while(this.ps.length<target) this.spawn(c); if(c.n&&this.ps.length>target) this.ps.length=target;
    if(c.emit){ const E=c.emit; this.cycleT+=dt; const active=!E.dur||this.cycleT<E.dur; if(E.dur&&this.cycleT>E.dur+E.pause) this.cycleT=0;
      if(active){ this.emitT+=dt; while(this.emitT>=E.delay){ this.emitT-=E.delay; for(let i=0;i<Math.round(E.rate*P.count);i++){ if(c.limit&&this.ps.length>=c.limit*P.count) break; this.spawn(c,E.x==null?null:E.x/100*W,E.y/100*H); } } } }
    const pr=P.pointerMode, ptr=this.ptr;
    for(const p of this.ps){ const ms=p.sp*.5*P.speed*fr; p.age+=dt;
      if(p.curve){ p.cl+=.01*fr; p.ca=(p.ca+p.curve())%(Math.PI*2); p.vx=Math.cos(p.ca)*p.cl; p.vy=Math.sin(p.ca)*p.cl; }
      else if(c.rnd&&Math.random()<.02*fr){ const a=Math.random()*Math.PI*2; p.vx=Math.cos(a)*Math.random(); p.vy=Math.sin(a)*Math.random(); }
      p.x+=p.vx*ms; p.y+=p.vy*ms;
      if(ptr&&pr!=='None'){ const dx=p.x-ptr[0], dy=p.y-ptr[1], d=Math.hypot(dx,dy), R=200; if(d<R&&d>0){ const f=(1-d/R)**2*(pr==='Attract'?-6:pr==='Push'?14:10)*fr; p.x+=dx/d*f; p.y+=dy/d*f; } }
      if(c.opAnim){ p.op+=p.opDir*c.opAnim/100*fr; if(p.op>1){ p.op=1; p.opDir=-1; } if(p.op<0){ p.op=0; p.opDir=1; } }
      if(c.sizeAnim&&p.rDir){ p.r+=c.sizeAnim/60*fr; if(p.r>=p.rMax){ p.r=p.rMax; p.rDir=0; } }
      if(p.hue!==undefined) p.hue=(p.hue+p.hueSpd*fr+360)%360;
      const r=p.r; if(c.out==='destroy'){ if(p.x<-r||p.x>W+r||p.y<-r||p.y>H+r) p.dead=1; }
      else { if(p.x<-r) p.x=W+r; else if(p.x>W+r) p.x=-r; if(p.y<-r) p.y=H+r; else if(p.y>H+r) p.y=-r; } }
    if(this.ps.some(p=>p.dead)) this.ps=this.ps.filter(p=>!p.dead); },
  render(out,P,t){ const c=this.cfg||(this.build(P),this.cfg); const w=out.w, h=out.h; this.k=h/1080; this.W=w/this.k; this.H=1080;
    if(!this.L||this.L.w!==w||this.L.h!==h){ if(this.L) this.L.dispose(); this.L=FXR.gbuffer(w,h,[{}]); this.clearNext=true; }
    const bg=P.bgMode==='Preset'?hex2rgb(c.bg):P.bgMode==='Dark'?[.04,.045,.06]:hex2rgb(P.bgColor);
    target(this.L); gl.disable(gl.DEPTH_TEST);
    if(c.trail&&!this.clearNext){ gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA); pass(this.fill,{uC:[bg[0],bg[1],bg[2],1/c.trail]},this.L); }
    else { gl.clearColor(bg[0],bg[1],bg[2],1); gl.clear(gl.COLOR_BUFFER_BIT); } this.clearNext=false;
    const V=[], tn=hex2rgb(P.tint), lc=hex2rgb(P.linkColor), ps=this.ps, k=this.k, S=P.size;
    const quad=(x0,y0,x1,y1,x2,y2,x3,y3,u,col,a)=>{ const q=[[x0,y0,-1,-1],[x1,y1,1,-1],[x2,y2,-1,1],[x3,y3,1,1]]; for(const i of [0,1,2,2,1,3]) V.push(q[i][0]*k,q[i][1]*k,q[i][2],q[i][3],u,col[0],col[1],col[2],a); };
    if(c.links){ const L=c.links, D=L.d*P.linkDist, D2=D*D, lw=Math.max(L.w*.5,.75/k), n=ps.length; const adj=c.links.tri?new Map():null;
      for(let i=0;i<n;i++){ const a=ps[i]; for(let j=i+1;j<n;j++){ const b=ps[j], dx=b.x-a.x, dy=b.y-a.y, d2=dx*dx+dy*dy; if(d2>D2) continue; const d=Math.sqrt(d2), o=(1-d/D)*L.o; if(o<=0) continue;
          if(adj){ (adj.get(i)||adj.set(i,[]).get(i)).push(j); }
          const nx=-dy/(d||1)*lw, ny=dx/(d||1)*lw; quad(a.x+nx,a.y+ny,b.x+nx,b.y+ny,a.x-nx,a.y-ny,b.x-nx,b.y-ny,0,lc,o); } }
      if(adj){ const T=[]; for(const [i,js] of adj){ const s=new Set(js); for(const j of js){ const jj=adj.get(j); if(!jj) continue; for(const m of jj) if(s.has(m)){ const A=ps[i],B=ps[j],C=ps[m]; for(const p of [A,B,C]) T.push(p.x*k,p.y*k,0,0,0,lc[0],lc[1],lc[2],c.links.tri); } } } V.unshift(...T); } }
    for(const p of ps){ let col=p.col; if(!col) col=this.hsl(p.hue,1,p.l/100); col=[col[0]*tn[0],col[1]*tn[1],col[2]*tn[2]]; const r=p.r*S+.5; quad(p.x-r,p.y-r,p.x+r,p.y-r,p.x-r,p.y+r,p.x+r,p.y+r,1,col,p.op); }
    if(V.length){ const data=new Float32Array(V); gl.useProgram(this.pp.p); gl.uniform2f(this.pp.u.uRes,w,h); gl.uniform1f(this.pp.u.uGlow,P.glow); gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER,this.vbo); gl.bufferData(gl.ARRAY_BUFFER,data,gl.STREAM_DRAW);
      const L=this.loc; gl.enableVertexAttribArray(L.P); gl.vertexAttribPointer(L.P,2,gl.FLOAT,false,36,0); gl.enableVertexAttribArray(L.U); gl.vertexAttribPointer(L.U,3,gl.FLOAT,false,36,8); gl.enableVertexAttribArray(L.C); gl.vertexAttribPointer(L.C,4,gl.FLOAT,false,36,20);
      gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA); gl.drawArrays(gl.TRIANGLES,0,data.length/9); gl.bindVertexArray(null); gl.disable(gl.BLEND); }
    pass(XP.COMP,{uL:this.L.T[0]},out); },
  pointerUp(){ this.ptr=null; },
  dispose(){ if(this.L){ this.L.dispose(); this.L=null; } },
  hud(){ return `${this.ps?this.ps.length:0} particles · ${this.key||''}`; },
  pointer(e,P){ if(!this.k) return; const W=this.W, H=this.H; if(e.up){ this.ptr=null; return; } this.ptr=[e.x*W,(1-e.y)*H];
    if(e.first&&this.cfg&&!this.cfg.n){ for(let i=0;i<8;i++) this.spawn(this.cfg,this.ptr[0],this.ptr[1]); } }
};
