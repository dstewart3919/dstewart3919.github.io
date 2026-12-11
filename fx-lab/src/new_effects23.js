/* =====================================================================
   131 — GPU Rigid Bodies: port of schteppe/gpu-physics.js (MIT © Stefan Hedman).
   Every rigid body is a cluster of particles; everything lives in float textures and every
   step is a render pass, in the original order:
   local→world and local→relative particle positions, body→particle velocity,
   broadphase grid built with STENCIL ROUTING (each 2×2 texel block is one cell; the stencil
   is pre-set to 0..3 per texel, particles are drawn as 2×2 points with stencil EQUAL 3 / INCR,
   so up to four particle ids land in one cell), spring-dashpot contact forces + friction
   torque from the 27 neighbour cells and the walls / interaction sphere, particle forces and
   torques summed onto bodies with additive point blending, then body velocity, angular
   velocity (world inverse inertia), position and quaternion integration.
   Shaders ported 1:1 to GLSL ES 3.00 (texelFetch); one upstream typo fixed (neighbour
   angular velocity was read with the particle uv).
   ===================================================================== */
const GpRigid={ id:'gp_rigid', name:'GPU Rigid Bodies', tag:'schteppe/gpu-physics.js port · GPGPU physics',
  blurb:'Thousands of rigid bodies — little sticks and tiles made of 4 particles each — simulated entirely on the GPU: a stencil-routed broadphase grid, spring-dashpot contacts with friction, and force/torque accumulation onto bodies by additive blending, all as render passes. A sphere ploughs through the pile; tap the floor to drop it there.',
  schema:{ Physics:{ shape:{v:'Sticks & tiles',options:['Sticks & tiles','Hollow boxes'],label:'Bodies',rebuild:1}, n:{v:'64',options:['64','128','256'],label:'Particles (n² · bodies = n²/4)',rebuild:1}, stiffness:[1700,0,5000,1,'Stiffness'], damping:[6,0,100,.1,'Damping'], friction:[2,0,10,.01,'Friction'], drag:[.3,0,1,.01,'Drag'],
      gravity:[2,-10,10,.1,'Gravity'], sphereR:[.05,.01,.15,.001,'Sphere radius'], sweep:[1,0,3,.01,'Sphere sweep'], substeps:[2,1,4,1,'Steps / frame'] },
    Look:{ palette:{v:'Candy',options:['Candy','Wood','Mono'],label:'Colours'}, ...GP.look({d:1,dMax:6,h:.5,o:.6,a:.03,top:'#2a3242',bot:'#9aa4b4',gc:'#8a8680'}) } },
  postDefaults:{bloom:.2,bloomThresh:1.3,vignette:.3}, presets:{ 'Many bodies (original)':{}, '16k particles':{n:'128'}, '65k particles':{n:'256'}, 'Bouncy':{stiffness:3000,damping:1,friction:.5}, 'Moon gravity':{gravity:.4}, 'Still sphere':{sweep:0}, 'Hollow boxes (demos/boxes)':{shape:'Hollow boxes',sweep:.6}, 'Box pile 16k':{shape:'Hollow boxes',n:'128',sweep:.6} },
  init(){ GP.init(); this.EXT_FB=!!gl.getExtension('EXT_float_blend'); },
  glslDefs(){ const G=this.grid, B=this.BW, PWw=this.PW; return `const vec2 resolution=vec2(${PWw}.); const vec2 bodyTextureResolution=vec2(${B}.); const vec3 gridResolution=vec3(${G[0]}.,${G[1]}.,${G[2]}.); const int TZ=${this.TZ};
    const vec3 boxSize=vec3(${this.box.join(',')});
    ivec2 bodyT(float id){ int i=int(id+.5); return ivec2(i%${B},i/${B}); } ivec2 partT(int i){ return ivec2(i%${PWw},i/${PWw}); }
    vec3 worldPosToGridPos(vec3 p,vec3 gp,vec3 cs){ return floor((p-gp)/cs); }
    ivec2 gridTexel(vec3 g,int sub){ g=clamp(g,vec3(0),gridResolution-1.); ivec3 i=ivec3(g); int tx=i.y%TZ, ty=i.y/TZ; return ivec2(2*i.x+tx*2*${G[0]}+(sub&1),2*i.z+ty*2*${G[2]}+(sub>>1)); }
    vec4 quat_integrate(vec4 q,vec3 w,float dt){ float h=dt*.5; q.x+=h*(w.x*q.w+w.y*q.z-w.z*q.y); q.y+=h*(w.y*q.w+w.z*q.x-w.x*q.z); q.z+=h*(w.z*q.w+w.x*q.y-w.y*q.x); q.w+=h*(-w.x*q.x-w.y*q.y-w.z*q.z); return normalize(q); }
    vec3 vec3_applyQuat(vec3 v,vec4 q){ float ix=q.w*v.x+q.y*v.z-q.z*v.y, iy=q.w*v.y+q.z*v.x-q.x*v.z, iz=q.w*v.z+q.x*v.y-q.y*v.x, iw=-q.x*v.x-q.y*v.y-q.z*v.z;
      return vec3(ix*q.w+iw*-q.x+iy*-q.z-iz*-q.y, iy*q.w+iw*-q.y+iz*-q.x-ix*-q.z, iz*q.w+iw*-q.z+ix*-q.y-iy*-q.x); }
    mat3 quat2mat(vec4 q){ float x=q.x,y=q.y,z=q.z,w=q.w,x2=x+x,y2=y+y,z2=z+z,xx=x*x2,xy=x*y2,xz=x*z2,yy=y*y2,yz=y*z2,zz=z*z2,wx=w*x2,wy=w*y2,wz=w*z2;
      return mat3(1.-(yy+zz),xy-wz,xz+wy, xy+wz,1.-(xx+zz),yz-wx, xz-wy,yz+wx,1.-(xx+yy)); }
    mat3 invInertiaWorld(vec4 q,vec3 ii){ mat3 R=quat2mat(q); return transpose(R)*mat3(ii.x,0,0,0,ii.y,0,0,0,ii.z)*R; }
    vec3 particleForce(float S,float D,float DT,float dist,float minD,vec3 xi,vec3 xj,vec3 vi,vec3 vj){ vec3 rij=xj-xi, ru=normalize(rij), vij=vj-vi, vt=vij-dot(vij,ru)*ru;
      return -S*(dist-max(length(rij),minD))*ru+D*dot(vij,ru)*ru+DT*vt; }`; },
  build(P){ this.dispose(); const n=+P.n, r=1/n*.5, PW=n, BW=n/2, nb=BW*BW, np=PW*PW;
    this.PW=PW; this.BW=BW; this.r=r; this.grid=[n/2,{64:n/8,128:n/16,256:n/32}[n],n/2]; let tz=1; while(tz*tz<this.grid[1]) tz*=2; this.TZ=tz; this.box=[.25,1,.25];
    const ySpread={64:.1,128:.1,256:.05}[n], bp=new Float32Array(nb*4), bq=new Float32Array(nb*4), bm=new Float32Array(nb*4), pl=new Float32Array(np*4), z4=new Float32Array(nb*4);
    const inertia=(m,e)=>{ const c=m/12; return [c*(4*e[1]*e[1]+4*e[2]*e[2]),c*(4*e[0]*e[0]+4*e[2]*e[2]),c*(4*e[1]*e[1]+4*e[0]*e[0])]; };
    for(let b=0;b<nb;b++){ const ax=V3.nrm([Math.random()-.5,Math.random()-.5,Math.random()-.5]), a=Math.random()*Math.PI*2, s=Math.sin(a/2);
      bp.set([-.25+.5*Math.random(),ySpread*Math.random()+r*4,-.25+.5*Math.random(),1],b*4); bq.set([ax[0]*s,ax[1]*s,ax[2]*s,Math.cos(a/2)],b*4);
      const I=b<nb/2?inertia(1,[r*2*4,r*2,r*2]):inertia(1,[r*4,r*4,r*2]); bm.set([1/I[0],1/I[1],1/I[2],1],b*4); }
    for(let p=0;p<np;p++){ const b=Math.floor(p/4), i=p-b*4; let x=0,y=0; if(b<nb/2) x=(p%4-1.5)*r*2.01; else { x=((i%2)-.5)*r*2.01; y=(Math.floor(i/2)-.5)*r*2.01; } pl.set([x,y,0,b],p*4); }
    this.nBox=0; this.nUsed=nb;
    if(P.shape==='Hollow boxes'){ /* demos/boxes.html: each body is an N³ shell of particles (interior left empty), boxes stacked in layers */
      const N=4, shell=[]; for(let i=0;i<N;i++)for(let j=0;j<N;j++)for(let k=0;k<N;k++) if(i*j*k===0||i===N-1||j===N-1||k===N-1) shell.push([(i-(N-1)/2)*r*2,(j-(N-1)/2)*r*2,(k-(N-1)/2)*r*2]);
      const cube2=[]; for(let i=0;i<8;i++) cube2.push([((i&1)-.5)*r*2,(((i>>1)&1)-.5)*r*2,((i>>2)-.5)*r*2]);
      const nBox=Math.floor(np/shell.length), nSmall=Math.floor((np-nBox*shell.length)/8), bs=r*2*N, M=Math.max(1,Math.floor(.5/(bs*1.7))); let p=0, b=0;
      const place=(b,pts,k,e)=>{ const L=Math.floor(k/(M*M)), q=k%(M*M); bp.set([((q%M)-(M-1)/2)*bs*1.7+(Math.random()-.5)*.002,L*bs*1.7+bs+.02,(Math.floor(q/M)-(M-1)/2)*bs*1.7+(Math.random()-.5)*.002,1],b*4); bq.set([0,0,0,1],b*4);
        const I=inertia(1,[e,e,e]); bm.set([1/I[0],1/I[1],1/I[2],1],b*4); for(const v of pts){ pl.set([v[0],v[1],v[2],b],p*4); p++; } };
      for(;b<nBox;b++) place(b,shell,b,r*N); for(let s2=0;s2<nSmall;s2++,b++) place(b,cube2,nBox+s2,r*2);
      this.nBox=nBox; this.nUsed=b; for(let u=b;u<nb;u++){ bp.set([0,-50-u,0,1],u*4); bq.set([0,0,0,1],u*4); bm.set([0,0,0,0],u*4); } for(;p<np;p++) pl.set([0,0,0,b],p*4); }
    const D=(w,a)=>GP.data(w,w,a), DD=(w,a)=>GP.ddata(w,w,a);
    this.T={ pLocal:D(PW,pl), bPos:DD(BW,bp), bQuat:DD(BW,bq), bVel:DD(BW,z4), bAng:DD(BW,z4), bMass:D(BW,bm), pWorld:D(PW), pRel:D(PW), pVel:D(PW), pForce:D(PW), pTorque:D(PW),
      bForce:fbo(BW,BW,{fmt:this.EXT_FB?FULL:HALF,filter:gl.NEAREST}), bTorque:fbo(BW,BW,{fmt:this.EXT_FB?FULL:HALF,filter:gl.NEAREST}) };
    /* grid: colour R32F-ish + depth-stencil */
    const GW=2*this.grid[0]*tz, GH=2*this.grid[2]*tz; const g=fbo(GW,GH,{fmt:FULL,filter:gl.NEAREST}); const rb=gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER,rb); gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH24_STENCIL8,GW,GH);
    gl.bindFramebuffer(gl.FRAMEBUFFER,g.fb); gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_STENCIL_ATTACHMENT,gl.RENDERBUFFER,rb); const gd=g.dispose; g.dispose=()=>{ gd(); gl.deleteRenderbuffer(rb); }; this.T.grid=g;
    const H=this.glslDefs(), FS=s=>program(LIB+H+s), VSP=(v,f)=>program(`${GP_HEAD} ${f}`,`${GP_HEAD} ${H} ${v}`);
    this.p={
      toWorld:FS(`uniform sampler2D L,BP,BQ; void main(){ ivec2 c=ivec2(gl_FragCoord.xy); vec4 pb=texelFetch(L,c,0); ivec2 b=bodyT(pb.w); o=vec4(vec3_applyQuat(pb.xyz,texelFetch(BQ,b,0))+texelFetch(BP,b,0).xyz,pb.w); }`),
      toRel:FS(`uniform sampler2D L,BQ; void main(){ ivec2 c=ivec2(gl_FragCoord.xy); vec4 pb=texelFetch(L,c,0); o=vec4(vec3_applyQuat(pb.xyz,texelFetch(BQ,bodyT(pb.w),0)),pb.w); }`),
      pVel:FS(`uniform sampler2D R,BV,BA; void main(){ ivec2 c=ivec2(gl_FragCoord.xy); vec4 pr=texelFetch(R,c,0); ivec2 b=bodyT(pr.w); o=vec4(texelFetch(BV,b,0).xyz-cross(pr.xyz,texelFetch(BA,b,0).xyz),1.); }`),
      stencil:program(LIB+`uniform float quadrant; void main(){ vec2 c=floor(gl_FragCoord.xy); if(mod(c.x,2.)+2.*mod(c.y,2.)==quadrant) o=vec4(1.); else discard; }`),
      map:VSP(`uniform sampler2D posTex; uniform vec3 cellSize,gridPos; flat out float vI;
        void main(){ vI=float(gl_VertexID); vec3 p=texelFetch(posTex,partT(gl_VertexID),0).xyz; ivec2 t=gridTexel(worldPosToGridPos(p,gridPos,cellSize),0); vec2 S=vec2(textureSize(posTex,0));
          vec2 GR=vec2(${2*this.grid[0]*tz}.,${2*this.grid[2]*tz}.); gl_PointSize=2.; gl_Position=vec4((vec2(t)+1.)/GR*2.-1.,0.,1.); }`,`flat in float vI; out vec4 o; void main(){ o=vec4(vI+1.,0,0,1); }`),
      force:FS(`uniform vec4 params1,params2,params3; uniform vec3 cellSize,gridPos; uniform sampler2D posTex,velTex,bodyAngularVelTex,particlePosRelative,gridTex;
        void main(){ float stiffness=params1.x, damping=params1.y, radius=params1.z, friction=params2.y; vec3 sphP=params3.xyz; float sphR=params3.w;
          ivec2 c=ivec2(gl_FragCoord.xy); int particleIndex=c.x+c.y*${PW}; vec4 pb=texelFetch(posTex,c,0); vec3 position=pb.xyz; float bodyId=pb.w; vec3 velocity=texelFetch(velTex,c,0).xyz;
          vec3 gpos=worldPosToGridPos(position,gridPos,cellSize), bav=texelFetch(bodyAngularVelTex,bodyT(bodyId),0).xyz, rel=texelFetch(particlePosRelative,c,0).xyz, force=vec3(0); ivec3 iG=ivec3(gridResolution);
          for(int i=-1;i<2;i++) for(int j=-1;j<2;j++) for(int k=-1;k<2;k++){ vec3 nc=gpos+vec3(i,j,k); ivec3 inc=ivec3(gpos)+ivec3(i,j,k);
            for(int l=0;l<4;l++){ int ni=int(floor(texelFetch(gridTex,gridTexel(nc,l),0).x-1.+.5)); if(ni<0||ni==particleIndex) continue; ivec2 nt=partT(ni); vec4 npb=texelFetch(posTex,nt,0);
              if(npb.w==bodyId||any(lessThan(inc,ivec3(0)))||any(greaterThanEqual(inc,iG))) continue; vec3 r=position-npb.xyz; float len=length(r);
              if(len>0.&&len<radius*2.){ vec3 dir=normalize(r), nav=texelFetch(bodyAngularVelTex,bodyT(npb.w),0).xyz, v=velocity-cross(rel+radius*dir,bav), nv=texelFetch(velTex,nt,0).xyz-cross(texelFetch(particlePosRelative,nt,0).xyz+radius*(-dir),nav);
                force+=particleForce(stiffness,damping,friction,2.*radius,radius,position,npb.xyz,v,nv); } } }
          vec3 bmin=vec3(-boxSize.x,0.,-boxSize.z), bmax=vec3(boxSize.x,boxSize.y*.5,boxSize.z);
          for(int i=0;i<3;i++){ vec3 dir=vec3(i==0,i==1,i==2); vec3 v=velocity-cross(rel+radius*dir,bav), tv=v-dot(v,dir)*dir; float x=dot(dir,position)-radius;
            if(x<bmin[i]){ force+=-(stiffness*(x-bmin[i])*dir+damping*dot(v,dir)*dir); force-=friction*tv; } x=dot(dir,position)+radius;
            if(x>bmax[i]){ dir=-dir; force-=-(stiffness*(x-bmax[i])*dir-damping*dot(v,dir)*dir); force-=friction*tv; } }
          vec3 r=position-sphP; float len=length(r); if(len>0.&&len<sphR+radius) force+=particleForce(stiffness,damping,friction,radius+sphR,sphR,position,sphP,velocity,vec3(0));
          o=vec4(force,1.); }`),
      torque:FS(`uniform vec4 params1,params2; uniform vec3 cellSize,gridPos; uniform sampler2D posTex,particlePosRelative,velTex,bodyAngularVelTex,gridTex;
        void main(){ float radius=params1.z, friction=params2.y; ivec2 c=ivec2(gl_FragCoord.xy); int particleIndex=c.x+c.y*${PW}; vec4 pb=texelFetch(posTex,c,0); vec3 position=pb.xyz; float bodyId=pb.w;
          vec3 rel=texelFetch(particlePosRelative,c,0).xyz, velocity=texelFetch(velTex,c,0).xyz, av=texelFetch(bodyAngularVelTex,bodyT(bodyId),0).xyz, gpos=worldPosToGridPos(position,gridPos,cellSize), torque=vec3(0); ivec3 iG=ivec3(gridResolution);
          for(int i=-1;i<2;i++) for(int j=-1;j<2;j++) for(int k=-1;k<2;k++){ vec3 nc=gpos+vec3(i,j,k); ivec3 inc=ivec3(gpos)+ivec3(i,j,k);
            for(int l=0;l<4;l++){ int ni=int(floor(texelFetch(gridTex,gridTexel(nc,l),0).x-1.+.5)); if(ni<0||ni==particleIndex) continue; ivec2 nt=partT(ni); vec4 npb=texelFetch(posTex,nt,0);
              if(npb.w==bodyId||any(lessThan(inc,ivec3(0)))||any(greaterThanEqual(inc,iG))) continue; vec3 r=position-npb.xyz; float len=length(r);
              if(len>0.&&len<radius*2.){ vec3 dir=normalize(r), nav=texelFetch(bodyAngularVelTex,bodyT(npb.w),0).xyz;
                vec3 rv=(velocity-cross(rel+radius*dir,av))-(texelFetch(velTex,nt,0).xyz-cross(texelFetch(particlePosRelative,nt,0).xyz+radius*(-dir),nav)), rt=rv-dot(rv,dir)*dir; torque+=friction*cross(rel+radius*dir,rt); } } }
          vec3 bmin=vec3(-boxSize.x,0.,-boxSize.z), bmax=vec3(boxSize.x,boxSize.y*.5,boxSize.z);
          for(int i=0;i<3;i++){ vec3 dir=vec3(i==0,i==1,i==2); vec3 v=velocity-cross(rel+radius*dir,av);
            if(dot(dir,position)-radius<bmin[i]){ vec3 rt=v-dot(v,dir)*dir; torque+=friction*cross(rel+radius*dir,rt); }
            if(dot(dir,position)+radius>bmax[i]){ dir=-dir; vec3 rt=v-dot(v,dir)*dir; torque+=friction*cross(rel+radius*dir,rt); } }
          o=vec4(torque,0.); }`),
      addF:VSP(`uniform sampler2D L,pF,pT,R; uniform int mode; flat out vec3 vF;
        void main(){ ivec2 pc=partT(gl_VertexID); vec3 f=texelFetch(pF,pc,0).xyz; vF=mode==0?f:texelFetch(pT,pc,0).xyz+cross(texelFetch(R,pc,0).xyz,f);
          ivec2 b=bodyT(texelFetch(L,pc,0).w); gl_PointSize=1.; gl_Position=vec4((vec2(b)+.5)/bodyTextureResolution*2.-1.,0.,1.); }`,`flat in vec3 vF; out vec4 o; void main(){ o=vec4(vF,1.); }`),
      bVel:FS(`uniform sampler2D bodyQuatTex,bodyVelTex,bodyForceTex,bodyMassTex; uniform float linearAngular; uniform vec3 gravity,maxVelocity; uniform vec4 params2;
        void main(){ float deltaTime=params2.x, drag=params2.z; ivec2 c=ivec2(gl_FragCoord.xy); vec3 v=texelFetch(bodyVelTex,c,0).xyz, f=texelFetch(bodyForceTex,c,0).xyz; vec4 q=texelFetch(bodyQuatTex,c,0), m=texelFetch(bodyMassTex,c,0);
          if(linearAngular<.5) v+=(f+gravity)*deltaTime*m.w; else v+=f*deltaTime*invInertiaWorld(q,m.xyz);
          v=clamp(v,-maxVelocity,maxVelocity); v*=pow(1.-drag,deltaTime); o=vec4(v,1.); }`),
      bPos:FS(`uniform sampler2D bodyPosTex,bodyVelTex; uniform vec4 params2; void main(){ ivec2 c=ivec2(gl_FragCoord.xy); o=vec4(texelFetch(bodyPosTex,c,0).xyz+texelFetch(bodyVelTex,c,0).xyz*params2.x,1.); }`),
      bQuat:FS(`uniform sampler2D bodyQuatTex,bodyAngularVelTex; uniform vec4 params2; void main(){ ivec2 c=ivec2(gl_FragCoord.xy); o=quat_integrate(texelFetch(bodyQuatTex,c,0),texelFetch(bodyAngularVelTex,c,0).xyz,params2.x); }`),
      draw:VSP(`uniform sampler2D BP,BQ; uniform mat4 uVP; uniform float uR; uniform int NB,NBOX,NUSED; uniform float uBoxN; uniform vec4 uSph; out vec3 vN,vC;
        const vec3 C[8]=vec3[8](vec3(-1,-1,-1),vec3(1,-1,-1),vec3(1,1,-1),vec3(-1,1,-1),vec3(-1,-1,1),vec3(1,-1,1),vec3(1,1,1),vec3(-1,1,1));
        const int I[36]=int[36](0,2,1,0,3,2, 4,5,6,4,6,7, 0,1,5,0,5,4, 3,7,6,3,6,2, 0,4,7,0,7,3, 1,2,6,1,6,5); const vec3 Nn[6]=vec3[6](vec3(0,0,-1),vec3(0,0,1),vec3(0,-1,0),vec3(0,1,0),vec3(-1,0,0),vec3(1,0,0));
        void main(){ int b=gl_InstanceID, v=gl_VertexID; vec3 e=b<NB/2?vec3(4.,1.,1.)*uR:vec3(2.,2.,1.)*uR; if(uBoxN>0.&&b<NB) e=b<NBOX?vec3(uBoxN)*uR:b<NUSED?vec3(2.)*uR:vec3(0.); vec3 lp=C[I[v]]*e, ln=Nn[v/6];
          if(b>=NB){ lp=C[I[v]]*uSph.w; ln=Nn[v/6]; vec3 sp=normalize(C[I[v]])*uSph.w; vN=normalize(C[I[v]]); vC=vec3(.9); gl_Position=uVP*vec4(sp+uSph.xyz,1.); return; }
          ivec2 t=bodyT(float(b)); vec4 q=texelFetch(BQ,t,0); vec3 p=texelFetch(BP,t,0).xyz; vN=vec3_applyQuat(ln,q);
          float h=fract(sin(float(b)*12.9898)*43758.5453); vC=vec3(h,fract(h*7.13),fract(h*3.71)); gl_Position=uVP*vec4(vec3_applyQuat(lp,q)+p,1.); }`,
        `in vec3 vN,vC; uniform vec3 uPal0,uPal1; uniform float uMono; out vec4 o; void main(){ vec3 L=normalize(vec3(.4,.8,.45)); vec3 c=mix(mix(uPal0,uPal1,vC.x),vec3(dot(vC,vec3(.33))*.6+.3),uMono);
          o=vec4(c*(.3+.8*max(dot(normalize(vN),L),0.))+.06*pow(1.-abs(normalize(vN).y),3.),1.); }`) };
    this.sph=[0,0,0]; this.T0=0; this.tapAt=null; },
  dispose(){ if(this.T){ for(const k in this.T) this.T[k].dispose(); this.T=null; } if(this._rt){ this._rt.dispose(); this._rt=null; } },
  step(P,dt){ const T=this.T, p=this.p, r=this.r, cs=[r*2,r*2,r*2], gp=[-this.box[0],0,-this.box[2]], P1=[P.stiffness,P.damping,r,0], P2=[dt,P.friction,P.drag,0], P3=[...this.sph,P.sphereR], mv=2*r/dt;
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
    pass(p.toWorld,{L:{tex:T.pLocal.tex},BP:{tex:T.bPos.read.tex},BQ:{tex:T.bQuat.read.tex}},T.pWorld);
    pass(p.toRel,{L:{tex:T.pLocal.tex},BQ:{tex:T.bQuat.read.tex}},T.pRel);
    pass(p.pVel,{R:{tex:T.pRel.tex},BV:{tex:T.bVel.read.tex},BA:{tex:T.bAng.read.tex}},T.pVel);
    /* stencil-routed grid */
    target(T.grid); gl.clearColor(0,0,0,0); gl.clearStencil(0); gl.clear(gl.COLOR_BUFFER_BIT|gl.STENCIL_BUFFER_BIT); gl.enable(gl.STENCIL_TEST); gl.colorMask(false,false,false,false);
    gl.stencilOp(gl.REPLACE,gl.REPLACE,gl.REPLACE); for(let q=1;q<4;q++){ gl.stencilFunc(gl.ALWAYS,q,0xff); pass(p.stencil,{quadrant:q},T.grid); }
    gl.colorMask(true,true,true,true); gl.stencilFunc(gl.EQUAL,3,0xff); gl.stencilOp(gl.INCR,gl.INCR,gl.INCR);
    use(p.map,{posTex:{tex:T.pWorld.tex},cellSize:cs,gridPos:gp}); target(T.grid); gl.bindVertexArray(emptyVAO); gl.drawArrays(gl.POINTS,0,this.PW*this.PW); gl.disable(gl.STENCIL_TEST);
    pass(p.force,{params1:P1,params2:P2,params3:P3,cellSize:cs,gridPos:gp,posTex:{tex:T.pWorld.tex},velTex:{tex:T.pVel.tex},bodyAngularVelTex:{tex:T.bAng.read.tex},particlePosRelative:{tex:T.pRel.tex},gridTex:{tex:T.grid.tex}},T.pForce);
    pass(p.torque,{params1:P1,params2:P2,cellSize:cs,gridPos:gp,posTex:{tex:T.pWorld.tex},particlePosRelative:{tex:T.pRel.tex},velTex:{tex:T.pVel.tex},bodyAngularVelTex:{tex:T.bAng.read.tex},gridTex:{tex:T.grid.tex}},T.pTorque);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE); for(const [m,tg] of [[0,T.bForce],[1,T.bTorque]]){ target(tg); gl.clear(gl.COLOR_BUFFER_BIT);
      use(p.addF,{L:{tex:T.pLocal.tex},pF:{tex:T.pForce.tex},pT:{tex:T.pTorque.tex},R:{tex:T.pRel.tex},mode:{i:m}}); target(tg); gl.bindVertexArray(emptyVAO); gl.drawArrays(gl.POINTS,0,this.PW*this.PW); } gl.disable(gl.BLEND);
    const bv={bodyQuatTex:{tex:T.bQuat.read.tex},bodyMassTex:{tex:T.bMass.tex},gravity:[0,-P.gravity,0],maxVelocity:[mv,mv,mv],params2:P2};
    pass(p.bVel,{...bv,linearAngular:0,bodyVelTex:{tex:T.bVel.read.tex},bodyForceTex:{tex:T.bForce.tex}},T.bVel.write); T.bVel.swap();
    pass(p.bVel,{...bv,linearAngular:1,bodyVelTex:{tex:T.bAng.read.tex},bodyForceTex:{tex:T.bTorque.tex}},T.bAng.write); T.bAng.swap();
    pass(p.bPos,{bodyPosTex:{tex:T.bPos.read.tex},bodyVelTex:{tex:T.bVel.read.tex},params2:P2},T.bPos.write); T.bPos.swap();
    pass(p.bQuat,{bodyQuatTex:{tex:T.bQuat.read.tex},bodyAngularVelTex:{tex:T.bAng.read.tex},params2:P2},T.bQuat.write); T.bQuat.swap(); },
  update(dt,t,P){ if(!this.T) this.build(P); this.T0+=Math.min(dt,.05); const tt=this.T0;
    if(this.tapAt&&tt-this.tapAt.t<4) this.sph=[this.tapAt.p[0],P.sphereR*.9,this.tapAt.p[2]]; else this.sph=[Math.sin(tt*.6)*.2*P.sweep,P.sphereR*.95,Math.sin(tt*1.1)*.18*P.sweep];
    for(let i=0;i<(P.substeps|0);i++) this.step(P,1/120); },
  render(out,P,t){ if(!this.T) this.build(P); const C=GP.camera(P,t,[0,.05,0],.55,out.w/out.h,.01,50); this.C=C; GP.rt(this,out); GP.bg(C,P,{grid:.05,fog:.05});
    const pal={Candy:['#ff5a6e','#5ab0ff'],Wood:['#a06a3a','#e0b070'],Mono:['#cccccc','#888888']}[P.palette], nb=this.BW*this.BW;
    use(this.p.draw,{BP:{tex:this.T.bPos.read.tex},BQ:{tex:this.T.bQuat.read.tex},uVP:C.VP,uR:this.r,NB:{i:nb},NBOX:{i:this.nBox},NUSED:{i:this.nUsed},uBoxN:P.shape==='Hollow boxes'?4:0,uSph:[...this.sph,P.sphereR],uPal0:hex2lin(pal[0]),uPal1:hex2lin(pal[1]),uMono:P.palette==='Mono'?1:0});
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.bindVertexArray(emptyVAO); gl.drawArraysInstanced(gl.TRIANGLES,0,36,nb+1); GP.finish(this,out); },
  hud(){ return `bodies ${this.BW*this.BW} · particles ${this.PW*this.PW} · grid ${this.grid.join('×')}`; },
  light(){ return [.5,.6]; },
  pointer(e,P){ if(!e.first||!this.C) return GP.orbitPointer(e,P); const c=this.C.cam, x=(e.x*2-1)*this.C.aspect, y=e.y*2-1, rd=V3.nrm([c.f[0]*this.C.zoom+c.r[0]*x+c.u[0]*y,c.f[1]*this.C.zoom+c.r[1]*x+c.u[1]*y,c.f[2]*this.C.zoom+c.r[2]*x+c.u[2]*y]);
    if(rd[1]<-1e-3){ const tt=-this.C.eye[1]/rd[1], hx=this.C.eye[0]+rd[0]*tt, hz=this.C.eye[2]+rd[2]*tt; if(Math.abs(hx)<.25&&Math.abs(hz)<.25){ this.tapAt={p:[hx,0,hz],t:this.T0}; return []; } } }
};
