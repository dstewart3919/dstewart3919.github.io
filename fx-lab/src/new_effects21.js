/* =====================================================================
   125–128 — GPGPU ports of the official three.js examples (MIT © three.js authors):
   webgl_gpgpu_birds (boids), webgl_gpgpu_protoplanet (N-body), webgl_points_waves,
   webgl_gpgpu_water (heightfield water). three.js' GPUComputationRenderer is replaced by
   the lab's own ping-pong float textures (GP kit below); the compute shaders are ported
   1:1 to GLSL ES 3.00 (texelFetch instead of texture2D-by-uv).
   GP kit (also FXR.gpgpu): data/ddata float textures with initial data, an orbit camera,
   and a sky + ground background pass that writes real depth so meshes/points depth-test
   against it.
   ===================================================================== */
const GP={
  data(w,h,arr,filter=gl.NEAREST){ const t=fbo(w,h,{fmt:FULL,filter}); if(arr){ gl.bindTexture(gl.TEXTURE_2D,t.tex); gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,w,h,gl.RGBA,FULL.type,FULL.type===gl.FLOAT?arr:GP.toHalf(arr)); } return t; },
  toHalf(a){ const o=new Uint16Array(a.length), f=new Float32Array(1), u=new Uint32Array(f.buffer); for(let i=0;i<a.length;i++){ f[0]=a[i]; const x=u[0], s=(x>>16)&0x8000, e=((x>>23)&255)-112, m=x&0x7fffff; o[i]=e<=0?s:e>=31?s|0x7c00:s|(e<<10)|(m>>13); } return o; },
  ddata(w,h,arr,filter){ let a=GP.data(w,h,arr,filter), b=GP.data(w,h,arr,filter); return {w,h,get read(){return a},get write(){return b},swap(){const t=a;a=b;b=t;},dispose(){a.dispose();b.dispose();}}; },
  camera(P,t,ta,fov,aspect,near=.1,far=5000){ const a=P.orbit+t*(P.autoOrbit||0), eye=[ta[0]+Math.sin(a)*P.camDist,ta[1]+P.camHeight,ta[2]+Math.cos(a)*P.camDist];
    const V=M4.look(eye,ta,[0,1,0]), Pm=M4.persp(fov,aspect,near,far); return {eye,V,Pm,VP:M4.mul(Pm,V),cam:camBasis(eye,ta),fov,zoom:1/Math.tan(fov/2),aspect}; },
  init(){ QKR.init(); if(this.bgP) return; this.bgP=frag(`uniform vec3 uRo,uF,uR,uU,uTop,uBot,uGround; uniform float uAspect,uZoom,uGY,uGrid,uFogD,uGroundOn; uniform mat4 uVP;
    void main(){ vec2 q=(vUv*2.-1.)*vec2(uAspect,1.); vec3 rd=normalize(uF*uZoom+q.x*uR+q.y*uU), c=mix(uBot,uTop,smoothstep(-.1,.6,rd.y)); float dep=1.;
      if(uGroundOn>.5&&rd.y<-1e-4){ float t=(uGY-uRo.y)/rd.y; if(t>0.){ vec3 p=uRo+rd*t; vec2 g=abs(fract(p.xz/uGrid)-.5); float l=smoothstep(.47,.5,max(g.x,g.y));
        c=mix(uGround*(1.+.6*l)*(.55+.45*max(dot(vec3(0,1,0),normalize(vec3(.4,.8,.45))),0.)),c,1.-exp(-t*uFogD)); vec4 cl=uVP*vec4(p,1.); dep=clamp(cl.z/cl.w*.5+.5,0.,1.); } }
      o=vec4(c,1.); gl_FragDepth=dep; }`); },
  /* draw background into a colour+depth target; leaves depth test on (LEQUAL) for what follows */
  bg(C,P,o={}){ this.init(); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.ALWAYS); gl.depthMask(true);
    use(this.bgP,{uRo:C.eye,uF:C.cam.f,uR:C.cam.r,uU:C.cam.u,uAspect:C.aspect,uZoom:C.zoom,uTop:hex2lin(P.bgTop||'#202634'),uBot:hex2lin(P.bgBottom||'#5a6070'),uGround:hex2lin(P.ground||'#30333a'),
      uGY:o.gy??0,uGrid:o.grid??1,uFogD:o.fog??.01,uGroundOn:o.ground===false?0:1,uVP:C.VP}); gl.bindVertexArray(quadVAO); gl.drawArrays(gl.TRIANGLES,0,3); gl.depthFunc(gl.LEQUAL); },
  /* colour+depth render target sized to out, recreated on resize */
  rt(self,out){ if(!self._rt||self._rt.w!==out.w||self._rt.h!==out.h){ if(self._rt) self._rt.dispose(); self._rt=FXR.gbuffer(out.w,out.h,[{}]); } target(self._rt); return self._rt; },
  finish(self,out){ gl.disable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.bindVertexArray(quadVAO); pass(PP.blit,{uSrc:self._rt.T[0]},out); },
  orbitPointer(e,P){ if(e.first) return; P.orbit=clamp(P.orbit-e.dx*4,-3.14,3.14); P.camHeight=clamp(P.camHeight-e.dy*P.camDist*1.5,-P.camDist,P.camDist*1.5); return ['orbit','camHeight']; },
  look:(o={})=>({ camDist:[o.d??10,o.dMin??1,o.dMax??(o.d??10)*6,(o.d??10)/200,'Camera dist.'], camHeight:[o.h??2,-(o.d??10)*2,(o.d??10)*2,(o.d??10)/400,'Camera height'], orbit:[o.o??.4,-3.14,3.14,.01,'Orbit'], autoOrbit:[o.a??.03,0,.5,.005,'Auto orbit'],
    bgTop:o.top||'#1a2030', bgBottom:o.bot||'#4a5262', ...(o.ground!==false?{ground:o.gc||'#2c3038'}:{}) })
};
FXR.gpgpu=GP;
const GP_HEAD=`#version 300 es
precision highp float; precision highp int; precision highp sampler2D;`;

/* 125 — Boids (webgl_gpgpu_birds) */
const GpBirds={ id:'gp_birds', name:'GPU Boids Flock', tag:'three.js webgl_gpgpu_birds port · GPGPU',
  blurb:'The three.js GPGPU birds: every bird\'s velocity is computed on the GPU against every other bird (separation / alignment / cohesion zones, a pull to the centre, and a predator you steer by holding a finger or the mouse on the screen); positions integrate in a second pass and each bird is a flapping three-triangle mesh. Ported shader-for-shader.',
  schema:{ Flock:{ birds:{v:'1024',options:['256','1024','2304','4096'],label:'Birds (n²)',rebuild:1}, separation:[20,0,100,1,'Separation'], alignment:[20,0,100,1,'Alignment'], cohesion:[20,0,100,.5,'Cohesion'], tscale:[1,.1,3,.01,'Time scale'] },
    Look:{ birdCol:'#5a5f6a', fog:[1,0,3,.01,'Fog'], ...GP.look({d:350,dMax:1500,h:0,o:0,a:0,top:'#ffffff',bot:'#e8ecf0',ground:false}) } },
  postDefaults:{bloom:0,vignette:.15}, presets:{ 'White sky (original)':{}, 'Dusk starlings':{bgTop:'#1a2238',bgBottom:'#c86a4a',birdCol:'#101014',birds:'2304',fog:.4}, 'Night':{bgTop:'#02040a',bgBottom:'#0a1020',birdCol:'#c0c8ff',fog:.6},
    'Tight flock':{separation:8,alignment:40,cohesion:60}, 'Scatter':{separation:80,alignment:5,cohesion:5} },
  init(){ GP.init(); const BND='800.';
    this.vel=program(LIB+`uniform sampler2D uPos,uVel; uniform float delta,separationDistance,alignmentDistance,cohesionDistance; uniform vec3 predator; uniform int W;
      const float PI=3.141592653589793, PI_2=PI*2., UPPER_BOUNDS=${BND}, SPEED_LIMIT=9.;
      void main(){ float zoneRadius=separationDistance+alignmentDistance+cohesionDistance, separationThresh=separationDistance/zoneRadius, alignmentThresh=(separationDistance+alignmentDistance)/zoneRadius, zoneRadiusSquared=zoneRadius*zoneRadius;
        ivec2 me=ivec2(gl_FragCoord.xy); vec3 selfPosition=texelFetch(uPos,me,0).xyz, selfVelocity=texelFetch(uVel,me,0).xyz, velocity=selfVelocity, dir; float dist,distSquared,f,percent,limit=SPEED_LIMIT;
        dir=predator*UPPER_BOUNDS-selfPosition; dir.z=0.; dist=length(dir); distSquared=dist*dist; float preyRadius=150., preyRadiusSq=preyRadius*preyRadius;
        if(dist<preyRadius){ f=(distSquared/preyRadiusSq-1.)*delta*100.; velocity+=normalize(dir)*f; limit+=5.; }
        dir=selfPosition; dist=length(dir); dir.y*=2.5; velocity-=normalize(dir)*delta*5.;
        for(int y=0;y<W;y++) for(int x=0;x<W;x++){ vec3 birdPosition=texelFetch(uPos,ivec2(x,y),0).xyz; dir=birdPosition-selfPosition; dist=length(dir); if(dist<.0001) continue; distSquared=dist*dist; if(distSquared>zoneRadiusSquared) continue;
          percent=distSquared/zoneRadiusSquared;
          if(percent<separationThresh){ f=(separationThresh/percent-1.)*delta; velocity-=normalize(dir)*f; }
          else if(percent<alignmentThresh){ float adj=(percent-separationThresh)/(alignmentThresh-separationThresh); vec3 birdVelocity=texelFetch(uVel,ivec2(x,y),0).xyz; f=(.5-cos(adj*PI_2)*.5+.5)*delta; velocity+=normalize(birdVelocity)*f; }
          else { float td=1.-alignmentThresh, adj=td==0.?1.:(percent-alignmentThresh)/td; f=(.5-(cos(adj*PI_2)*-.5+.5))*delta; velocity+=normalize(dir)*f; } }
        if(length(velocity)>limit) velocity=normalize(velocity)*limit; o=vec4(velocity,1.); }`);
    this.pos=program(LIB+`uniform sampler2D uPos,uVel; uniform float delta;
      void main(){ ivec2 me=ivec2(gl_FragCoord.xy); vec4 tmpPos=texelFetch(uPos,me,0); vec3 position=tmpPos.xyz, velocity=texelFetch(uVel,me,0).xyz; float phase=tmpPos.w;
        phase=mod(phase+delta+length(velocity.xz)*delta*3.+max(velocity.y,0.)*delta*6.,62.83); o=vec4(position+velocity*delta*15.,phase); }`);
    this.draw=program(`${GP_HEAD}
      in vec4 vC; in float vZ; uniform vec3 uBird,uBg; uniform float uFog; out vec4 o;
      void main(){ float sh=.55+.45*vC.x; vec3 c=uBird*sh; o=vec4(mix(c,uBg,clamp((vZ-60.)/1400.*uFog,0.,.95)),1.); }`,`${GP_HEAD}
      uniform sampler2D uPos,uVel; uniform mat4 uVP; uniform vec3 uEye; uniform int W; out vec4 vC; out float vZ;
      const vec3 V[9]=vec3[9](vec3(0,0,-20),vec3(0,4,-20),vec3(0,0,30), vec3(0,0,-15),vec3(-20,0,0),vec3(0,0,15), vec3(0,0,15),vec3(20,0,0),vec3(0,0,-15));
      void main(){ int b=gl_VertexID/9, v=gl_VertexID%9; ivec2 ref=ivec2(b%W,b/W); vec4 tmpPos=texelFetch(uPos,ref,0); vec3 pos=tmpPos.xyz, velocity=normalize(texelFetch(uVel,ref,0).xyz);
        vec3 np=V[v]*.2; if(v==4||v==7) np.y=sin(tmpPos.w)*5.; np=vec3(np.z,np.y,-np.x); /* model rotation.y = PI/2 */
        velocity.z*=-1.; float xz=length(velocity.xz), x=sqrt(1.-velocity.y*velocity.y), cosry=velocity.x/xz, sinry=velocity.z/xz, cosrz=x, sinrz=velocity.y;
        mat3 maty=mat3(cosry,0,-sinry, 0,1,0, sinry,0,cosry), matz=mat3(cosrz,sinrz,0, -sinrz,cosrz,0, 0,0,1); np=maty*matz*np+pos;
        vC=vec4(.3+.7*float(b)/float(W*W),0,0,1); vZ=length(np-uEye); gl_Position=uVP*vec4(np,1.); }`); },
  build(P){ const W=Math.round(Math.sqrt(+P.birds)), n=W*W, p=new Float32Array(n*4), v=new Float32Array(n*4);
    for(let i=0;i<n;i++){ p.set([Math.random()*800-400,Math.random()*800-400,Math.random()*800-400,1],i*4); v.set([(Math.random()-.5)*10,(Math.random()-.5)*10,(Math.random()-.5)*10,1],i*4); }
    if(this.P_) this.P_.dispose(); if(this.V_) this.V_.dispose(); this.P_=GP.ddata(W,W,p); this.V_=GP.ddata(W,W,v); this.W=W; this.pred=[1e4,1e4,0]; },
  dispose(){ if(this.P_){ this.P_.dispose(); this.V_.dispose(); this.P_=null; } if(this._rt){ this._rt.dispose(); this._rt=null; } },
  update(dt,t,P){ if(!this.P_) this.build(P); const d=Math.min(dt,1/20)*P.tscale;
    pass(this.vel,{uPos:{tex:this.P_.read.tex},uVel:{tex:this.V_.read.tex},delta:d,separationDistance:P.separation,alignmentDistance:P.alignment,cohesionDistance:P.cohesion,predator:this.pred,W:{i:this.W}},this.V_.write); this.V_.swap();
    pass(this.pos,{uPos:{tex:this.P_.read.tex},uVel:{tex:this.V_.read.tex},delta:d},this.P_.write); this.P_.swap(); },
  render(out,P,t){ if(!this.P_) this.build(P); const C=GP.camera(P,t,[0,0,0],75*Math.PI/180,out.w/out.h,1,5000); this.C=C; GP.rt(this,out); GP.bg(C,P,{ground:false});
    use(this.draw,{uPos:{tex:this.P_.read.tex},uVel:{tex:this.V_.read.tex},uVP:C.VP,uEye:C.eye,W:{i:this.W},uBird:hex2lin(P.birdCol),uBg:hex2lin(P.bgBottom),uFog:P.fog});
    gl.bindVertexArray(emptyVAO); gl.drawArrays(gl.TRIANGLES,0,this.W*this.W*9); GP.finish(this,out); },
  hud(){ return `birds ${this.W*this.W} · ${this.W**4/1e6|0}M pair tests / frame`; },
  light(){ return [.5,.6]; },
  pointer(e,P){ this.pred=[e.x-.5,e.y-.5,0]; },
  pointerUp(){ this.pred=[1e4,1e4,0]; } };

/* 126 — Protoplanet (webgl_gpgpu_protoplanet) */
const GpProto={ id:'gp_protoplanet', name:'Protoplanet (N-body)', tag:'three.js webgl_gpgpu_protoplanet port · GPGPU',
  blurb:'The three.js protoplanet N-body sim: a rotating disc of dust where every particle attracts every other on the GPU; touching particles merge (momentum-conserving), so clumps grow into planets that sweep their orbits clean. Mass is colour (red dust → yellow planets). Drag to orbit, change the disc and press Restart.',
  schema:{ Gravity:{ gravityConstant:[100,0,1000,.05,'Gravity constant'], density:[.45,.001,10,.001,'Density'], steps:[1,1,4,1,'Steps / frame'] },
    Disc:{ count:{v:'4096',options:['1024','2304','4096','9216'],label:'Particles (n²)',rebuild:1}, radius:{v:300,min:10,max:1000,step:1,label:'Radius',rebuild:1}, height:{v:8,min:0,max:50,step:.1,label:'Height',rebuild:1},
      exponent:{v:.4,min:0,max:2,step:.01,label:'Exponent',rebuild:1}, maxMass:{v:15,min:1,max:50,step:.1,label:'Max mass',rebuild:1}, velocity:{v:70,min:0,max:150,step:.1,label:'Velocity',rebuild:1},
      velocityExponent:{v:.2,min:0,max:1,step:.01,label:'Velocity exponent',rebuild:1}, randVelocity:{v:.001,min:0,max:50,step:.1,label:'Random velocity',rebuild:1} },
    Look:{ glow:[1,0,3,.01,'Glow'], ...GP.look({d:420,dMax:3000,h:120,o:0,a:.02,top:'#000000',bot:'#04050a',ground:false}) } },
  postDefaults:{bloom:.9,bloomThresh:.8,vignette:.3}, presets:{ 'Protoplanet (original)':{}, 'Hot disc':{velocity:90,randVelocity:5}, 'Collapse':{velocity:20,gravityConstant:300}, 'Thick cloud':{height:80,exponent:1} },
  init(){ GP.init(); const RF=`float radiusFromMass(float mass){ return pow((3./(4.*3.141592653589793))*mass/density,1./3.); }`;
    this.vel=program(LIB+`uniform sampler2D uPos,uVel; uniform float gravityConstant,density; uniform int W; ${RF}
      void main(){ ivec2 me=ivec2(gl_FragCoord.xy); int id=me.x+me.y*W; vec3 pos=texelFetch(uPos,me,0).xyz; vec4 tv=texelFetch(uVel,me,0); vec3 vel=tv.xyz; float mass=tv.w; const float delta=1./60.;
        if(mass>0.){ float radius=radiusFromMass(mass); vec3 acceleration=vec3(0.);
          for(int y=0;y<W;y++){ for(int x=0;x<W;x++){ int id2=x+y*W; if(id==id2) continue; vec3 pos2=texelFetch(uPos,ivec2(x,y),0).xyz; vec4 v2=texelFetch(uVel,ivec2(x,y),0); float mass2=v2.w; if(mass2==0.) continue;
              vec3 dPos=pos2-pos; float distance=length(dPos), radius2=radiusFromMass(mass2); if(distance==0.) continue;
              if(distance<radius+radius2){ if(id<id2){ vel=(vel*mass+v2.xyz*mass2)/(mass+mass2); mass+=mass2; radius=radiusFromMass(mass); } else { mass=0.; radius=0.; vel=vec3(0.); break; } }
              float g=min(gravityConstant*mass2/(distance*distance),1000.); acceleration+=g*normalize(dPos); }
            if(mass==0.) break; }
          vel+=delta*acceleration; }
        o=vec4(vel,mass); }`);
    this.pos=program(LIB+`uniform sampler2D uPos,uVel; void main(){ ivec2 me=ivec2(gl_FragCoord.xy); vec3 p=texelFetch(uPos,me,0).xyz; vec4 v=texelFetch(uVel,me,0); if(v.w==0.) v.xyz=vec3(0.); o=vec4(p+v.xyz/60.,1.); }`);
    this.draw=program(`${GP_HEAD}
      in vec4 vC; uniform float uGlow; out vec4 o; void main(){ if(vC.y==0.) discard; float f=length(gl_PointCoord-.5); if(f>.5) discard; o=vec4(vC.rgb*(1.+uGlow*(1.-f*2.)),1.); }`,`${GP_HEAD}
      uniform sampler2D uPos,uVel; uniform mat4 uVP; uniform vec3 uEye; uniform float uCam,density; uniform int W; out vec4 vC; ${RF}
      void main(){ ivec2 r=ivec2(gl_VertexID%W,gl_VertexID/W); vec3 pos=texelFetch(uPos,r,0).xyz; float mass=texelFetch(uVel,r,0).w; vC=vec4(1.,mass/250.,0.,1.);
        vec4 c=uVP*vec4(pos,1.); gl_Position=c; gl_PointSize=mass==0.?0.:max(1.5,radiusFromMass(mass)*uCam/max(c.w,1e-3)); }`); },
  build(P){ const W=Math.round(Math.sqrt(+P.count)), n=W*W, p=new Float32Array(n*4), v=new Float32Array(n*4), maxMass=P.maxMass*1024/n;
    for(let k=0;k<n;k++){ let x,z,rr; do{ x=Math.random()*2-1; z=Math.random()*2-1; rr=x*x+z*z; }while(rr>1); rr=Math.sqrt(rr); const rExp=P.radius*Math.pow(rr,P.exponent), vel=P.velocity*Math.pow(rr,P.velocityExponent);
      const vx=vel*z+(Math.random()*2-1)*P.randVelocity, vy=(Math.random()*2-1)*P.randVelocity*.05, vz=-vel*x+(Math.random()*2-1)*P.randVelocity;
      p.set([x*rExp,(Math.random()*2-1)*P.height,z*rExp,1],k*4); v.set([vx,vy,vz,Math.random()*maxMass+1],k*4); }
    if(this.P_) this.P_.dispose(); if(this.V_) this.V_.dispose(); this.P_=GP.ddata(W,W,p); this.V_=GP.ddata(W,W,v); this.W=W; },
  dispose(){ if(this.P_){ this.P_.dispose(); this.V_.dispose(); this.P_=null; } if(this._rt){ this._rt.dispose(); this._rt=null; } },
  update(dt,t,P){ if(!this.P_) this.build(P); for(let s=0;s<P.steps;s++){
    pass(this.vel,{uPos:{tex:this.P_.read.tex},uVel:{tex:this.V_.read.tex},gravityConstant:P.gravityConstant,density:P.density,W:{i:this.W}},this.V_.write); this.V_.swap();
    pass(this.pos,{uPos:{tex:this.P_.read.tex},uVel:{tex:this.V_.read.tex}},this.P_.write); this.P_.swap(); } },
  render(out,P,t){ if(!this.P_) this.build(P); const fov=75*Math.PI/180, C=GP.camera(P,t,[0,0,0],fov,out.w/out.h,5,15000); GP.rt(this,out); GP.bg(C,P,{ground:false});
    use(this.draw,{uPos:{tex:this.P_.read.tex},uVel:{tex:this.V_.read.tex},uVP:C.VP,uEye:C.eye,uCam:out.h/Math.tan(fov/2),density:P.density,W:{i:this.W},uGlow:P.glow});
    gl.bindVertexArray(emptyVAO); gl.drawArrays(gl.POINTS,0,this.W*this.W); GP.finish(this,out); },
  hud(){ return `particles ${this.W*this.W} · ${(this.W**4/1e6).toFixed(1)}M pair tests / step`; },
  light(){ return [.5,.5]; }, pointer:GP.orbitPointer };

/* 127 — Points Waves (webgl_points_waves) */
const GpWaves={ id:'gp_waves', name:'Points Waves', tag:'three.js webgl_points_waves port',
  blurb:'The three.js points-waves classic: a grid of round points rides two crossing sine waves, each point growing with the wave height. Moved entirely to the vertex shader here (gl_VertexID), so the grid size is free.',
  schema:{ Waves:{ amountX:[50,4,400,1,'Points X'], amountY:[50,4,400,1,'Points Y'], separation:[100,10,300,1,'Separation'], amp:[50,0,200,1,'Wave height'], size:[1,.1,4,.01,'Point size'], speed:[1,0,5,.01,'Speed'], fx:[.3,.02,1.5,.01,'Frequency X'], fy:[.5,.02,1.5,.01,'Frequency Y'] },
    Look:{ col:'#ffffff', colB:'#ffffff', ...GP.look({d:1000,dMax:6000,h:300,o:0,a:.03,top:'#000000',bot:'#000000',ground:false}) } },
  postDefaults:{bloom:.4,bloomThresh:.8,vignette:.3}, presets:{ 'Points waves (original)':{}, 'Neon sea':{col:'#30e0ff',colB:'#ff40c0',amountX:120,amountY:120,separation:45,size:.6}, 'Huge field':{amountX:300,amountY:300,separation:20,size:.35,amp:30}, 'Calm':{amp:15,speed:.4} },
  init(){ GP.init(); this.p=program(`${GP_HEAD}
      in float vH; uniform vec3 uA,uB; out vec4 o; void main(){ if(length(gl_PointCoord-.5)>.475) discard; o=vec4(mix(uA,uB,vH),1.); }`,`${GP_HEAD}
      uniform mat4 uVP; uniform float uCount,uSep,uAmp,uSize,uFx,uFy,uH; uniform int AX,AY; out float vH;
      void main(){ int ix=gl_VertexID/AY, iy=gl_VertexID%AY; float x=float(ix)*uSep-float(AX)*uSep*.5, z=float(iy)*uSep-float(AY)*uSep*.5, sx=sin((float(ix)+uCount)*uFx), sy=sin((float(iy)+uCount)*uFy);
        vec4 c=uVP*vec4(x,sx*uAmp+sy*uAmp,z,1.); float scale=(sx+1.)*20.+(sy+1.)*20.; vH=scale/80.; gl_Position=c; gl_PointSize=scale*uSize*(300./c.w)*uH; }`); this.count=0; },
  build(){}, dispose(){ if(this._rt){ this._rt.dispose(); this._rt=null; } },
  update(dt,t,P){ this.count+=Math.min(dt,.1)*6*P.speed; },
  render(out,P,t){ const C=GP.camera(P,t,[0,0,0],75*Math.PI/180,out.w/out.h,1,20000); GP.rt(this,out); GP.bg(C,P,{ground:false});
    use(this.p,{uVP:C.VP,uCount:this.count,uSep:P.separation,uAmp:P.amp,uSize:P.size,uFx:P.fx,uFy:P.fy,uH:out.h/900,AX:{i:P.amountX|0},AY:{i:P.amountY|0},uA:hex2lin(P.col),uB:hex2lin(P.colB)});
    gl.bindVertexArray(emptyVAO); gl.drawArrays(gl.POINTS,0,(P.amountX|0)*(P.amountY|0)); GP.finish(this,out); },
  light(){ return [.5,.5]; }, pointer:GP.orbitPointer };

/* 128 — GPGPU Water (webgl_gpgpu_water) */
const GpWater={ id:'gp_water', name:'GPGPU Water', tag:'three.js webgl_gpgpu_water port · heightfield',
  blurb:'The three.js GPGPU water: a 128² heightfield integrated on the GPU with the damped wave equation from the example (neighbour average minus the previous height, times viscosity); drag across the pool to push the surface down and leave wakes, rain drops fall on their own, and floating balls ride and drift with the slope (read back each frame, like the example\'s ducks).',
  schema:{ Water:{ res:{v:'128',options:['64','128','256'],label:'Resolution',rebuild:1}, mouseSize:[.2,.05,1,.01,'Touch size'], deep:[.01,0,.05,.0005,'Touch depth'], viscosity:[.93,.85,.999,.001,'Viscosity'], rain:[1.5,0,20,.1,'Rain drops / s'], balls:[5,0,12,1,'Floating balls'] },
    Look:{ waterCol:'#9bd2ec', sky:{v:'Gradient',options:['Gradient','Bridge photo'],label:'Sky'}, ...GP.look({d:7,dMax:30,h:4.5,o:.3,a:.02,top:'#3a5a8a',bot:'#c8d8e8',gc:'#605850'}) } },
  postDefaults:{bloom:.4,bloomThresh:1,vignette:.25}, presets:{ 'Pool (original)':{}, 'Photo sky':{sky:'Bridge photo'}, 'Downpour':{rain:15,viscosity:.97}, 'Syrup':{viscosity:.88}, 'Hi-res':{res:'256',mouseSize:.12} },
  init(){ GP.init(); const B='6.';
    this.sim=program(LIB+`uniform sampler2D heightmap; uniform vec2 mousePos; uniform float mouseSize,viscosity,deep;
      void main(){ ivec2 c=ivec2(gl_FragCoord.xy), s=textureSize(heightmap,0); vec2 uv=gl_FragCoord.xy/vec2(s); vec4 h=texelFetch(heightmap,c,0);
        float n=texelFetch(heightmap,clamp(c+ivec2(0,1),ivec2(0),s-1),0).x, so=texelFetch(heightmap,clamp(c-ivec2(0,1),ivec2(0),s-1),0).x, e=texelFetch(heightmap,clamp(c+ivec2(1,0),ivec2(0),s-1),0).x, w=texelFetch(heightmap,clamp(c-ivec2(1,0),ivec2(0),s-1),0).x;
        float newHeight=((n+so+e+w)*.5-h.y)*viscosity, mousePhase=clamp(length((uv-.5)*${B}-mousePos)*3.141592653589793/mouseSize,0.,3.141592653589793);
        newHeight-=(cos(mousePhase)+1.)*deep; h.y=h.x; h.x=newHeight; o=h; }`);
    this.samp=program(LIB+`uniform sampler2D heightmap; uniform vec4 uB[12]; void main(){ int i=int(gl_FragCoord.x); vec2 p=uB[i].xy/${B}+.5; vec2 cs=1./vec2(textureSize(heightmap,0));
      float h=texture(heightmap,p).x; vec2 n=vec2(texture(heightmap,p-vec2(cs.x,0)).x-texture(heightmap,p+vec2(cs.x,0)).x,texture(heightmap,p-vec2(0,cs.y)).x-texture(heightmap,p+vec2(0,cs.y)).x)/(cs*${B}); o=vec4(h,n,1.); }`);
    this.mesh=program(`${GP_HEAD}
      in vec3 vW,vN; uniform vec3 uEye,uCol,uTop,uBot; uniform sampler2D uSky; uniform float uPhoto; out vec4 o;
      vec3 env(vec3 r){ return uPhoto>.5?pow(textureLod(uSky,vec2(atan(r.z,r.x)/6.2831853+.5,acos(clamp(r.y,-1.,1.))/3.1415927),0.).rgb,vec3(2.2)):mix(uBot,uTop,smoothstep(-.1,.6,r.y)); }
      void main(){ vec3 n=normalize(vN), v=normalize(uEye-vW), r=reflect(-v,n), L=normalize(vec3(.4,.8,.45)); float fr=.04+.96*pow(1.-max(dot(n,v),0.),5.);
        vec3 c=mix(uCol*env(r)*.9,env(r),fr*.6)+pow(max(dot(r,L),0.),400.)*4.*vec3(1.,.95,.9); o=vec4(c,1.); }`,`${GP_HEAD}
      uniform sampler2D heightmap; uniform mat4 uVP; uniform int N; out vec3 vW,vN;
      void main(){ int q=gl_VertexID/6, k=gl_VertexID%6, cx=q%(N-1), cy=q/(N-1); ivec2 o2[6]=ivec2[6](ivec2(0,0),ivec2(1,0),ivec2(1,1),ivec2(0,0),ivec2(1,1),ivec2(0,1)); ivec2 c=ivec2(cx,cy)+o2[k];
        float h=texelFetch(heightmap,c,0).x; vec2 p=(vec2(c)/float(N-1)-.5)*${B};
        float hx=texelFetch(heightmap,clamp(c-ivec2(1,0),ivec2(0),ivec2(N-1)),0).x-texelFetch(heightmap,clamp(c+ivec2(1,0),ivec2(0),ivec2(N-1)),0).x, hz=texelFetch(heightmap,clamp(c-ivec2(0,1),ivec2(0),ivec2(N-1)),0).x-texelFetch(heightmap,clamp(c+ivec2(0,1),ivec2(0),ivec2(N-1)),0).x;
        vN=normalize(vec3(hx*float(N)/${B},1.,hz*float(N)/${B})); vW=vec3(p.x,h,p.y); gl_Position=uVP*vec4(vW,1.); }`);
    this.solid=program(`${GP_HEAD}
      in vec3 vN,vCol; out vec4 o; void main(){ vec3 L=normalize(vec3(.4,.8,.45)); o=vec4(vCol*(.35+.75*max(dot(normalize(vN),L),0.)),1.); }`,`${GP_HEAD}
      uniform mat4 uVP; uniform vec4 uS[16]; uniform vec4 uC[16]; out vec3 vN,vCol;
      void main(){ int s=gl_VertexID/240, k=gl_VertexID%240, t=k/6, j=k%6, a=t%20, b=t/20; int du[6]=int[6](0,1,1,0,1,0), dv[6]=int[6](0,0,1,0,1,1);
        float th=float(a+du[j])/20.*6.2831853, ph=float(b+dv[j])/12.*3.1415927; vec3 n=vec3(sin(ph)*cos(th),cos(ph),sin(ph)*sin(th));
        vec4 S=uS[s]; vec3 sc=uC[s].w>0.?vec3(S.w):vec3(S.w); vec3 p=S.xyz+n*sc; if(uC[s].w<0.){ vec3 bn=sign(n)*step(vec3(.577),abs(n)); }
        vN=n; vCol=uC[s].rgb; gl_Position=uVP*vec4(p,1.); }`); },
  build(P){ const N=+P.res; if(this.H) this.H.dispose(); this.H=GP.ddata(N,N,new Float32Array(N*N*4),gl.LINEAR); this.N=N; this.mouse=[1e4,1e4];
    if(!this.S) this.S=GP.data(12,1,null); this.balls=[]; for(let i=0;i<12;i++) this.balls.push({p:[(Math.random()-.5)*4,(Math.random()-.5)*4],v:[0,0],h:0,n:[0,0]}); this.nextRain=0; this.T=0; },
  dispose(){ if(this.H){ this.H.dispose(); this.H=null; } if(this._rt){ this._rt.dispose(); this._rt=null; } },
  update(dt,t,P){ if(!this.H) this.build(P); this.T+=dt; let m=this.mouse, ms=P.mouseSize, dp=P.deep;
    if(m[0]>1e3&&P.rain>0&&this.T>this.nextRain){ this.nextRain=this.T+1/P.rain*(.5+Math.random()); m=[(Math.random()-.5)*5,(Math.random()-.5)*5]; ms=.08+Math.random()*.08; dp=.03; }
    pass(this.sim,{heightmap:{tex:this.H.read.tex},mousePos:m,mouseSize:ms,viscosity:P.viscosity,deep:dp},this.H.write); this.H.swap();
    /* floating balls: sample height + slope (12×1 float readback), drift down-slope like the example's ducks */
    const n=Math.min(12,P.balls|0); if(n){ const U=new Float32Array(48); this.balls.forEach((b,i)=>U.set([b.p[0],b.p[1],0,0],i*4)); pass(this.samp,{heightmap:{tex:this.H.read.tex},uB:{v4:U}},this.S);
      const R=new Float32Array(48); gl.readPixels(0,0,12,1,gl.RGBA,gl.FLOAT,R);
      for(let i=0;i<n;i++){ const b=this.balls[i]; b.h=R[i*4]; b.v[0]+=R[i*4+1]*.3*dt; b.v[1]+=R[i*4+2]*.3*dt; b.v[0]*=.98; b.v[1]*=.98; b.p[0]+=b.v[0]; b.p[1]+=b.v[1];
        for(const k of [0,1]) if(Math.abs(b.p[k])>2.75){ b.p[k]=Math.sign(b.p[k])*2.75; b.v[k]*=-.3; } } } },
  render(out,P,t){ if(!this.H) this.build(P); const C=GP.camera(P,t,[0,0,0],.8,out.w/out.h,.05,200); this.C=C; GP.rt(this,out); GP.bg(C,P,{gy:-.6,grid:.5,fog:.02});
    const N=this.N; use(this.mesh,{heightmap:{tex:this.H.read.tex},uVP:C.VP,uEye:C.eye,uCol:hex2lin(P.waterCol),uTop:hex2lin(P.bgTop),uBot:hex2lin(P.bgBottom),uSky:QKR.texOf(P.sky==='Bridge photo'?'sky':'white'),uPhoto:P.sky==='Bridge photo'?1:0,N:{i:N}});
    gl.bindVertexArray(emptyVAO); gl.drawArrays(gl.TRIANGLES,0,(N-1)*(N-1)*6);
    const S=new Float32Array(64), Cc=new Float32Array(64); let k=0; const add=(c,r,col)=>{ if(k<16){ S.set([...c,r],k*4); Cc.set([...hex2lin(col),1],k*4); k++; } };
    for(let i=0;i<Math.min(12,P.balls|0);i++){ const b=this.balls[i]; add([b.p[0],b.h+.1,b.p[1]],.17,['#ffd020','#ff6040','#40c0ff','#80ff60'][i%4]); }
    if(k){ use(this.solid,{uVP:C.VP,uS:{v4:S},uC:{v4:Cc}}); gl.drawArrays(gl.TRIANGLES,0,k*240); }
    QKR.init(); const v=[], br=[.55,.5,.44,1], e=3.06, h=.12; for(const [a,b] of [[[-e,h,-e],[e,h,-e]],[[e,h,-e],[e,h,e]],[[e,h,e],[-e,h,e]],[[-e,h,e],[-e,h,-e]]]) QKR.seg(v,a,b,.14,.14,br,br,{eye:C.eye,pk:0,cam:C.cam});
    QKR.tris(v,{VP:C.VP,cam:C.cam,eye:C.eye,scn:QKR.texOf('white'),soft:1e-4,pk:0},{tex:'white',blend:1,decal:true});
    GP.finish(this,out); },
  light(){ return [.5,.6]; },
  pointer(e,P){ if(!this.C) return; const c=this.C.cam, x=(e.x*2-1)*this.C.aspect, y=e.y*2-1, rd=V3.nrm([c.f[0]*this.C.zoom+c.r[0]*x+c.u[0]*y,c.f[1]*this.C.zoom+c.r[1]*x+c.u[1]*y,c.f[2]*this.C.zoom+c.r[2]*x+c.u[2]*y]);
    if(rd[1]<-1e-3){ const t=-this.C.eye[1]/rd[1], hx=this.C.eye[0]+rd[0]*t, hz=this.C.eye[2]+rd[2]*t; if(Math.abs(hx)<3&&Math.abs(hz)<3){ this.mouse=[hx,hz]; return []; } }
    this.mouse=[1e4,1e4]; return GP.orbitPointer(e,P); },
  pointerUp(){ this.mouse=[1e4,1e4]; } };
