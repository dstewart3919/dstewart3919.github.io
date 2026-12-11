/* =====================================================================
   75–77 — NVIDIA particle-smoke samples (our own WebGL2 ports):
   · Volumetric Particle Shadows — CUDA "smokeParticles" / GameWorks
     "Particle Upsampling" (Simon Green; half-angle slicing, Ikits et al.)
   · Opacity Mapping — D3D SDK 11 sample (Jansen & Bavoil, Fourier Opacity
     Mapping): dense plume self-shadowed from 4 coloured lights.
   · Soft Particles — D3D SDK 10 sample (Lorach 2007): hard vs depth-faded
     vs volumetric (ray-marched noise) particles, side by side.
   Shared engine: GPU particles (position/velocity float textures, curl-noise
   turbulence, buoyancy, drag, wind, sphere collider), an analytic ray-marched
   scene pass that also writes linear depth (for soft particles), and
   slice-binned particle drawing — particles are binned by depth along an
   axis and drawn slice by slice (no GPU sort needed).
   ===================================================================== */
const NPS_PART=`
uniform sampler2D uPos; uniform int uS,uNS,uSlice; uniform vec3 uH; uniform float uDmin,uDmax;
uniform mat4 uVP; uniform vec3 uBR,uBU,uEye; uniform float uSize0,uSize1,uTime;
bool partFetch(out vec4 P,out vec2 q,out float id){
  int vid=gl_VertexID, pi=vid/6, c=vid-pi*6; id=float(pi);
  P=texelFetch(uPos,ivec2(pi%uS,pi/uS),0);
  q=vec2((c==1||c==2||c==4)?1.:-1.,(c==2||c==4||c==5)?1.:-1.);
  if(P.w<0.||P.w>=1.) return false;
  float d=dot(P.xyz,uH); int s=clamp(int((d-uDmin)/(uDmax-uDmin)*float(uNS)),0,uNS-1);
  return s==uSlice; }
float partSize(float id,float age){ return mix(uSize0,uSize1,age)*(.7+.6*hash(vec3(id*.0013,2.3,5.1))); }`;
const npsVS=(fade,decl,body)=>`#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
${NOISE}${NPS_PART}
float fadeOf(float a){ ${fade} }
${decl}
out vec2 vQ; out float vA; out vec3 vW; flat out vec4 vC; flat out float vId;
void main(){ vec4 P; vec2 q; float id; if(!partFetch(P,q,id)){ gl_Position=vec4(2,2,2,1); return; }
  float sz=partSize(id,P.w); vec3 w=P.xyz+(uBR*q.x+uBU*q.y)*sz;
  vQ=q; vW=w; vId=id; vC=vec4(P.xyz,sz); vA=fadeOf(P.w);
  ${body}
  gl_Position=uVP*vec4(w,1.); }`;
const NPS_FSH=`#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
${NOISE}
in vec2 vQ; in float vA; in vec3 vW; flat in vec4 vC; flat in float vId;`;
const NPS_SIM=`
uniform sampler2D uPos,uVel; uniform float uDt,uTime,uLife,uFrame,uS;
uniform vec3 uEm,uEmV,uWind,uBoxA,uBoxB; uniform float uEmR,uSpread,uTurb,uTS,uBuoy,uDrag; uniform vec4 uCol;
vec3 rnd3(float id,float k){ float f=mod(uFrame,977.)*.731; return vec3(hash(vec3(id*.0137,k,f)),hash(vec3(id*.0137,k+7.1,f+.3)),hash(vec3(id*.0137,k+13.7,f+.7))); }
vec3 ball(vec3 r){ float th=r.x*6.2831853, z=r.y*2.-1., s=sqrt(max(1.-z*z,0.)); return vec3(s*cos(th),z,s*sin(th))*pow(r.z,.3333); }
float pid(){ return floor(gl_FragCoord.y)*uS+floor(gl_FragCoord.x); }
float lifeOf(float id){ return uLife*(.6+.8*hash(vec3(id*.0071,3.3,1.1))); }
vec3 pot(vec3 p){ return vec3(noise(p),noise(p+vec3(31.4,7.1,2.9)),noise(p+vec3(-5.3,19.7,41.3))); }
vec3 curl(vec3 p){ const float e=.12; vec3 dx=vec3(e,0,0), dy=vec3(0,e,0), dz=vec3(0,0,e);
  vec3 px0=pot(p-dx),px1=pot(p+dx),py0=pot(p-dy),py1=pot(p+dy),pz0=pot(p-dz),pz1=pot(p+dz);
  return vec3((py1.z-py0.z)-(pz1.y-pz0.y),(pz1.x-pz0.x)-(px1.z-px0.z),(px1.y-px0.y)-(py1.x-py0.x))/(2.*e); }`;

function npSmokeFX(cfg){
  const K=cfg.kind;
  const counts=cfg.counts, sOf=v=>cfg.countRes[counts.indexOf(v)]||cfg.countRes[1];
  const fx={
    id:cfg.id, name:cfg.name, tag:cfg.tag, blurb:cfg.blurb,
    schema:{
      Particles:{ count:{v:cfg.defCount,options:counts,rebuild:1,label:'Particles'}, size0:[cfg.d.size0,.01,2,.005,'Size (birth)'], size1:[cfg.d.size1,.01,3,.005,'Size (death)'],
        life:[cfg.d.life,.5,30,.1,'Lifetime (s)'], opacity:[cfg.d.opacity,.005,1,.005,'Opacity'], slices:[cfg.d.slices,4,64,1,'Slices'] },
      Motion:{ ...(K==='soft'?{}:{ emitR:[cfg.d.emitR,.02,2,.01,'Emitter radius'], jet:[cfg.d.jet,0,6,.01,'Jet speed'], spread:[cfg.d.spread,0,2,.01,'Spread'], emitMove:[cfg.d.emitMove,0,2,.01,'Emitter motion'] }),
        turb:[cfg.d.turb,0,4,.01,'Turbulence'], turbScale:[cfg.d.turbScale,.05,3,.01,'Turb. scale'], buoy:[cfg.d.buoy,-1,4,.01,'Buoyancy'], drag:[cfg.d.drag,0,3,.01,'Drag'], wind:[cfg.d.wind,-3,3,.01,'Wind'] },
      ...cfg.schema,
      Look:{ smokeCol:cfg.d.smokeCol, ambient:[cfg.d.ambient,0,2,.01,'Ambient'], soft:[cfg.d.soft,.01,2,.01,'Soft depth fade'],
        ground:cfg.d.ground, bgTop:cfg.d.bgTop, bgBottom:cfg.d.bgBottom, quality:{v:.7,min:.25,max:1,step:.05,label:'Resolution'},
        camDist:[cfg.d.camDist,2,62,.05,'Camera dist.'], orbit:[cfg.d.orbit,-3.14,3.14,.01,'Orbit'], camHeight:[cfg.d.camHeight,.1,10,.01,'Camera height'], autoOrbit:[cfg.d.autoOrbit,0,.4,.005,'Auto orbit'] }
    },
    postDefaults:cfg.post, presets:cfg.presets,
    init(){
      const SIM=src=>frag(NPS_SIM+cfg.spawn+src);
      const collide=`if(uCol.w>0.){ vec3 dd=p-uCol.xyz; float l=length(dd); if(l<uCol.w){ p=uCol.xyz+dd/l*uCol.w; } }`;
      this.p={
        initP:SIM(`void main(){ float id=pid(); vec3 p,v; spawn(id,p,v); o=vec4(p,hash(vec3(id*.0031,9.1,4.4))*.999); }`),
        initV:SIM(`void main(){ float id=pid(); vec3 p,v; spawn(id,p,v); o=vec4(v,0); }`),
        vel:SIM(`void main(){ float id=pid(); vec4 P=texelFetch(uPos,ivec2(gl_FragCoord.xy),0), V=texelFetch(uVel,ivec2(gl_FragCoord.xy),0);
          float age=P.w+uDt/lifeOf(id); if(age>=1.){ vec3 p,v; spawn(id,p,v); o=vec4(v,0); return; }
          vec3 v=V.xyz; v+=(curl(P.xyz*uTS+vec3(0,-uTime*.15,uTime*.05))*uTurb-v*uDrag+vec3(0,uBuoy*(1.-age),0)+uWind*smoothstep(0.,1.5,P.y))*uDt;
          if(uCol.w>0.){ vec3 dd=P.xyz-uCol.xyz; float l=length(dd); if(l<uCol.w*1.05){ vec3 n=dd/l; v-=n*min(dot(v,n),0.); } }
          o=vec4(v,0); }`),
        pos:SIM(`void main(){ float id=pid(); vec4 P=texelFetch(uPos,ivec2(gl_FragCoord.xy),0), V=texelFetch(uVel,ivec2(gl_FragCoord.xy),0);
          float age=P.w+uDt/lifeOf(id); if(age>=1.){ vec3 p,v; spawn(id,p,v); o=vec4(p,0.); return; }
          vec3 p=P.xyz+V.xyz*uDt; p.y=max(p.y,.03); ${collide} o=vec4(p,age); }`),
        scene:frag(`uniform vec3 uRo,uF,uR,uU,uL,uSunC,uAmbC,uTop,uBot,uGround; uniform float uAspect,uZoom,uTime;
          float softSh(vec3 p,vec3 l);
          ${cfg.scene}
          float softSh(vec3 p,vec3 l){ float r=1., t=.04; for(int i=0;i<40;i++){ int m; float h=map(p+l*t,m); r=min(r,8.*h/t); t+=clamp(h,.02,.35); if(r<.01||t>15.) break; } return clamp(r,0.,1.); }
          void main(){ vec2 q=(vUv*2.-1.)*vec2(uAspect,1.); vec3 rd=normalize(uF*uZoom+q.x*uR+q.y*uU), ro=uRo;
            vec3 col=mix(uBot,uTop,smoothstep(-.05,.5,rd.y)); float dist=6e4, t=0.; int m=0; bool hit=false;
            for(int i=0;i<110;i++){ float h=map(ro+rd*t,m); if(h<.0008*t+.0005){hit=true;break;} t+=h; if(t>70.) break; }
            if(hit){ vec3 p=ro+rd*t; vec2 e=vec2(.0015,0); int k; vec3 n=normalize(vec3(map(p+e.xyy,k)-map(p-e.xyy,k),map(p+e.yxy,k)-map(p-e.yxy,k),map(p+e.yyx,k)-map(p-e.yyx,k)));
              col=mix(shade(p,n,m,rd),col,1.-exp(-t*.018)); dist=t; }
            extra(ro,rd,col,dist);
            o=vec4(col,dist); }`),
        compose:frag(`uniform sampler2D uScn,uEyeB; uniform float uSplit; uniform vec2 uRes;
          void main(){ vec4 s=texture(uScn,vUv), e=texture(uEyeB,vUv); vec3 c=s.rgb*(1.-e.a)+e.rgb;
            if(uSplit>.5){ float x=vUv.x*3., l=min(abs(x-1.),abs(x-2.))*uRes.x/3.; c=mix(c,vec3(1),(1.-smoothstep(.5,1.6,l))*.7); }
            o=vec4(c,1); }`)
      };
      cfg.initPrograms.call(this);
    },
    build(P){
      this.dispose(); const S=sOf(P.count); this.S=S;
      this.pos=dfbo(S,S,{fmt:FULL,filter:gl.NEAREST}); this.vel=dfbo(S,S,{fmt:FULL,filter:gl.NEAREST});
      this.frame=0; this.simT=0; this.initd=false; this.ow=0; this.oh=0;
      if(cfg.build) cfg.build.call(this,P);
    },
    sized(out){
      if(this.ow===out.w&&this.oh===out.h) return;
      ['scn','eyeB'].forEach(k=>{ if(this[k]){ this[k].dispose(); } });
      this.scn=fbo(out.w,out.h,{filter:gl.NEAREST}); this.eyeB=fbo(out.w,out.h); this.ow=out.w; this.oh=out.h;
    },
    dispose(){ ['pos','vel','scn','eyeB'].forEach(k=>{ if(this[k]){ this[k].dispose(); this[k]=null; } }); this.ow=0; if(cfg.dispose) cfg.dispose.call(this); },
    simU(P,dt){ const em=cfg.emitter?cfg.emitter.call(this,P,this.simT):[0,0,0];
      return {uS:this.S,uDt:dt,uTime:this.simT,uLife:P.life,uFrame:this.frame,uEm:em,uEmV:[0,P.jet||0,0],uWind:[P.wind,0,P.wind*.25],uEmR:P.emitR||0,uSpread:P.spread||0,
        uTurb:P.turb,uTS:P.turbScale,uBuoy:P.buoy,uDrag:P.drag,uBoxA:cfg.boxA||[0,0,0],uBoxB:cfg.boxB||[1,1,1],uCol:cfg.collider?cfg.collider.call(this,P):[0,0,0,0]}; },
    update(dt,t,P){
      if(!this.pos) this.build(P);
      const h=Math.min(dt,1/30); this.simT+=h; this.frame++;
      const U=this.simU(P,h);
      if(!this.initd){ pass(this.p.initP,U,this.pos.write); this.pos.swap(); pass(this.p.initV,U,this.vel.write); this.vel.swap(); this.initd=true; }
      pass(this.p.vel,{...U,uPos:this.pos.read,uVel:this.vel.read},this.vel.write); this.vel.swap();
      pass(this.p.pos,{...U,uPos:this.pos.read,uVel:this.vel.read},this.pos.write); this.pos.swap();
    },
    camera(P,t){ const a=P.orbit+t*P.autoOrbit, ta=cfg.camTarget, eye=[ta[0]+Math.sin(a)*P.camDist,P.camHeight,ta[2]+Math.cos(a)*P.camDist];
      const fov=.8, VP=M4.mul(M4.persp(fov,rw/rh,.05,200),M4.look(eye,ta,[0,1,0])); const cam=camBasis(eye,ta); this.cam=cam;
      return {eye,VP,cam,zoom:1/Math.tan(fov/2)}; },
    drawSlices(prog,U,nS,targetFn,blend){ const n=this.S*this.S*6; gl.enable(gl.BLEND); gl.bindVertexArray(emptyVAO);
      for(let s=0;s<nS;s++){ targetFn(s); blend(s); use(prog,{...U,uSlice:{i:s},uNS:{i:nS}}); gl.drawArrays(gl.TRIANGLES,0,n); }
      gl.bindVertexArray(quadVAO); gl.disable(gl.BLEND); },
    partU(P,t,c){ return {uPos:this.pos.read,uS:{i:this.S},uSize0:P.size0,uSize1:P.size1,uTime:t,uEye:c.eye,uOpac:P.opacity,uSoft:P.soft,uSmoke:hex2lin(P.smokeCol)}; },
    render(out,P,t){
      if(!this.pos) this.build(P); this.sized(out);
      const c=this.camera(P,t);
      cfg.render.call(this,out,P,t,c);
      pass(this.p.compose,{uScn:this.scn,uEyeB:this.eyeB,uSplit:this.split?1:0,uRes:[out.w,out.h]},out);
    },
    light(){ return this.cam&&this.sunL?camProject(this.cam,[this.sunL[0]*80,this.sunL[1]*80,this.sunL[2]*80],1/Math.tan(.4)):[.5,.9]; },
    pointer(e,P){ P.orbit=clamp(P.orbit-e.dx*4,-3.14,3.14); P.camHeight=clamp(P.camHeight-e.dy*6,.1,10); return ['orbit','camHeight']; },
    /* ---- optional guest adapter (used by Render Lab; the standalone demo never calls these) ----
       ctx: {target, VP, cam{r,u,f}, eye, dist (texture whose .a = linear distance), sunL, sunC, amb, off, scale, fire} */
    guestDraw(ctx,P,t){
      if(!this.pos) this.build(P);
      if(!this.p.guest) this.p.guest=program(NPS_FSH+`in float vAge; uniform sampler2D uDist; uniform vec3 uSmoke,uSunC,uAmbC,uSunL,uFire,uEye; uniform float uOpac,uSoft; out vec4 o;
        void main(){ float r2=dot(vQ,vQ); if(r2>1.) discard; float a=exp(-r2*3.)*(1.-r2)*vA*uOpac;
          float sd=texelFetch(uDist,ivec2(gl_FragCoord.xy),0).a, fd=length(vW-uEye); a*=clamp((sd-fd)/uSoft,0.,1.); if(a<.002) discard;
          float lit=.45+.55*clamp(vQ.y*.5+.5+dot(normalize(vec3(vQ,0.)),vec3(0.))*.0,0.,1.);
          vec3 c=uSmoke*(uSunC*lit*.6+uAmbC)+uFire*pow(1.-vAge,5.)*3.;
          o=vec4(c*a,a); }`,
        npsVS(`return smoothstep(0.,.06,a)*pow(1.-a,1.3);`,`uniform vec3 uOff; uniform float uGS; out float vAge;`,`w=(w-P.xyz)*uGS+P.xyz*uGS+uOff; vW=w; vC=vec4(P.xyz*uGS+uOff,sz*uGS); vAge=P.w;`));
      const H=ctx.cam.f.map(v=>-v), C=[0,2.2,0], R=4.5, d0=V3.dot(C,H), nS=8;
      const U={uPos:this.pos.read,uS:{i:this.S},uSize0:P.size0,uSize1:P.size1,uTime:t,uEye:ctx.eye,uOpac:P.opacity,uSoft:.35,uSmoke:hex2lin(P.smokeCol),
        uH:H,uDmin:d0-R,uDmax:d0+R,uVP:ctx.VP,uBR:ctx.cam.r,uBU:ctx.cam.u,uDist:ctx.dist,uSunC:ctx.sunC,uAmbC:ctx.amb,uFire:ctx.fire||[0,0,0],uOff:ctx.off,uGS:ctx.scale};
      this.drawSlices(this.p.guest,U,nS,()=>target(ctx.target),()=>gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA));
    }
  };
  return fx;
}
const npsOrtho=(R,n,f)=>new Float32Array([1/R,0,0,0, 0,1/R,0,0, 0,0,-2/(f-n),0, 0,0,-(f+n)/(f-n),1]);
const npsSceneU=(self,P,c)=>({uRo:c.eye,uF:c.cam.f,uR:c.cam.r,uU:c.cam.u,uAspect:rw/rh,uZoom:c.zoom,uTop:hex2lin(P.bgTop),uBot:hex2lin(P.bgBottom),uGround:hex2lin(P.ground)});
const NPS_SPAWN_EMIT=`void spawn(float id,out vec3 p,out vec3 v){ vec3 b=ball(rnd3(id,1.)); p=uEm+b*vec3(1.,.35,1.)*uEmR; v=uEmV+ball(rnd3(id,2.))*uSpread+vec3(b.x,0,b.z)*uSpread*.6; }`;

/* ---------------- 75 · Volumetric Particle Shadows (half-angle slicing) ---------------- */
const SmokeShadows = npSmokeFX({
  id:'smokeshadows', name:'Volumetric Particle Shadows', kind:'half', tag:'NVIDIA smokeParticles · half-angle slicing',
  blurb:'NVIDIA\'s "smokeParticles" / "Particle Upsampling" technique: tens of thousands of small smoke particles get true volumetric self-shadowing from a single 2D light buffer, by drawing them in slices along the half-angle between the eye and the light. The smoke also shadows the floor and the statue, and fades softly where it meets them. Drag to orbit.',
  counts:['16k','36k','65k'], countRes:[128,192,256], defCount:'36k',
  d:{size0:.06,size1:.32,life:7,opacity:.12,slices:32,emitR:.25,jet:1.4,spread:.25,emitMove:.6,turb:.9,turbScale:.55,buoy:.35,drag:.35,wind:.35,
     smokeCol:'#d8d4ce',ambient:.32,soft:.25,ground:'#6d6a66',bgTop:'#41536b',bgBottom:'#b7c0c8',camDist:9,orbit:.6,camHeight:3.2,autoOrbit:.04},
  schema:{ Light:{ lightAz:[-.6,-3.14,3.14,.01,'Sun azimuth'], lightEl:[.8,.15,1.5,.01,'Sun elevation'], sunCol:'#fff0dc', sunI:[2.6,0,8,.05,'Sun intensity'], shadowK:[1,0,4,.01,'Shadow density'], phase:[.5,0,1,.01,'Forward scatter'], statue:[1,0,1,1,'Statue'] } },
  post:{bloom:.2,bloomThresh:1.4,vignette:.3,grain:.012},
  presets:{ 'Smoke particles':{}, 'Backlit':{lightAz:2.5,lightEl:.45,sunI:3.5,phase:.8},
    'Dense column':{count:'65k',opacity:.16,jet:2,wind:.1,turb:.6,size1:.25},
    'Factory stack':{wind:1.2,jet:2.2,emitMove:0,smokeCol:'#9a948c',bgTop:'#5b6470',bgBottom:'#c9b9a3',sunCol:'#ffd9a8',lightEl:.35},
    'Ground fog':{buoy:-.05,jet:.3,spread:.6,emitR:.8,wind:.5,life:12,size1:.6,opacity:.06,turb:.5},
    'Low sun':{lightEl:.22,lightAz:-1.2,sunCol:'#ffb36b',bgTop:'#3a3550',bgBottom:'#e7a76f'} },
  camTarget:[.6,1.6,0],
  spawn:NPS_SPAWN_EMIT,
  emitter(P,t){ const m=P.emitMove; return [Math.sin(t*.7)*m-.8,.35,Math.cos(t*.53)*m*.6]; },
  collider(P){ return P.statue>.5?[1.6,1.58,.5,.52]:[0,0,0,0]; },
  scene:`uniform sampler2D uLB; uniform mat4 uLVP; uniform float uStatue;
    float sdBox(vec3 p,vec3 b){ vec3 q=abs(p)-b; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.); }
    float map(vec3 p,out int m){ float d=p.y; m=0; if(uStatue>.5){ float b=sdBox(p-vec3(1.6,.5,.5),vec3(.42,.5,.42))-.03; if(b<d){d=b;m=1;} float s=length(p-vec3(1.6,1.55,.5))-.5; if(s<d){d=s;m=2;} } return d; }
    vec3 smokeT(vec3 p){ vec4 l=uLVP*vec4(p,1.); vec2 uv=l.xy*.5+.5; if(any(lessThan(uv,vec2(0)))||any(greaterThan(uv,vec2(1)))) return vec3(1); return 1.-texture(uLB,uv).rgb; }
    vec3 shade(vec3 p,vec3 n,int m,vec3 rd){ vec3 alb=m==0?uGround*(.9+.1*smoothstep(.45,.5,abs(fract(p.x*.5)-.5))*smoothstep(.45,.5,abs(fract(p.z*.5)-.5))):m==1?vec3(.32,.31,.30):vec3(.55,.5,.44);
      float sh=softSh(p+n*.01,uL); vec3 h=normalize(uL-rd);
      return alb*(uSunC*max(dot(n,uL),0.)*sh*smokeT(p)+uAmbC*(.55+.45*n.y))+uSunC*pow(max(dot(n,h),0.),40.)*.15*sh*smokeT(p)*float(m==2); }
    void extra(vec3 ro,vec3 rd,inout vec3 col,inout float dist){ col+=uSunC*.05*pow(max(dot(rd,uL),0.),200.); }`,
  initPrograms(){
    this.p.eye=program(NPS_FSH+`in vec2 vLS; uniform sampler2D uLB,uScn; uniform vec3 uSmoke,uSunC,uAmbC,uEye,uLd; uniform float uOpac,uSoft,uPhase; out vec4 o;
      void main(){ float r2=dot(vQ,vQ); if(r2>1.) discard; float a=exp(-r2*3.)*(1.-r2)*vA*uOpac;
        float sd=texelFetch(uScn,ivec2(gl_FragCoord.xy),0).a, fd=length(vW-uEye); a*=clamp((sd-fd)/uSoft,0.,1.); if(a<.001) discard;
        vec3 tr=1.-texture(uLB,vLS).rgb; vec3 vd=normalize(vW-uEye); float ph=mix(1.,.55+2.2*pow(max(dot(vd,-uLd),0.),5.),uPhase);
        o=vec4(uSmoke*(uSunC*tr*ph+uAmbC)*a,a); }`,
      npsVS(`return smoothstep(0.,.06,a)*pow(1.-a,1.3);`,`uniform mat4 uLVP; out vec2 vLS;`,`vec4 l=uLVP*vec4(w,1.); vLS=l.xy*.5+.5;`));
    this.p.lgt=program(NPS_FSH+`uniform float uOpac,uShK; out vec4 o;
      void main(){ float r2=dot(vQ,vQ); if(r2>1.) discard; float a=clamp(exp(-r2*3.)*(1.-r2)*vA*uOpac*uShK,0.,1.); o=vec4(vec3(a),a); }`,
      npsVS(`return smoothstep(0.,.06,a)*pow(1.-a,1.3);`,``,``));
  },
  build(){ this.lb=dfbo(512,512); },
  dispose(){ if(this.lb){ this.lb.dispose(); this.lb=null; } },
  render(out,P,t,c){
    const L=V3.nrm([Math.cos(P.lightEl)*Math.cos(P.lightAz),Math.sin(P.lightEl),Math.cos(P.lightEl)*Math.sin(P.lightAz)]); this.sunL=L;
    const ld=L.map(v=>-v), C=[0,2.2,0], R=4.2, sunC=hex2lin(P.sunCol).map(v=>v*P.sunI), amb=hex2lin(P.bgBottom).map((v,i)=>(v*.6+hex2lin(P.bgTop)[i]*.4)*P.ambient);
    const lup=Math.abs(L[1])>.97?[1,0,0]:[0,1,0], LVP=M4.mul(npsOrtho(R,.1,80),M4.look([C[0]+L[0]*30,C[1]+L[1]*30,C[2]+L[2]*30],C,lup));
    const lr=V3.nrm(V3.crs(ld,lup)), lu=V3.crs(lr,ld);
    // scene (uses last frame's final light buffer for smoke shadows) -> colour + linear depth
    pass(this.p.scene,{...npsSceneU(this,P,c),uL:L,uSunC:sunC,uAmbC:amb,uLB:this.lb.read,uLVP:LVP,uStatue:P.statue},this.scn);
    // half-angle slicing (Green / Ikits et al.)
    const vd=c.cam.f, flip=V3.dot(vd,ld)<0, H=V3.nrm(flip?V3.sub(ld,vd):V3.add?V3.add(vd,ld):[vd[0]+ld[0],vd[1]+ld[1],vd[2]+ld[2]]);
    const dc=V3.dot(C,H), nS=Math.round(P.slices);
    target(this.eyeB); gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT); target(this.lb.write); gl.clear(gl.COLOR_BUFFER_BIT);
    const base={...this.partU(P,t,c),uH:H,uDmin:dc-R,uDmax:dc+R};
    const Ue={...base,uVP:c.VP,uBR:c.cam.r,uBU:c.cam.u,uLVP:LVP,uLB:this.lb.write,uScn:this.scn,uSunC:sunC,uAmbC:amb,uLd:ld,uPhase:P.phase};
    const Ul={...base,uVP:LVP,uBR:lr,uBU:lu,uShK:P.shadowK};
    // per slice: eye pass reads the light buffer, then the slice is added to the light buffer.
    // The light buffer is read and written alternately, so copy-free: eye samples lb.write texture while not bound as target.
    const n=this.S*this.S*6; gl.enable(gl.BLEND); gl.bindVertexArray(emptyVAO);
    for(let s=0;s<nS;s++){
      target(this.eyeB); if(flip) gl.blendFuncSeparate(gl.ONE,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA); else gl.blendFuncSeparate(gl.ONE_MINUS_DST_ALPHA,gl.ONE,gl.ONE_MINUS_DST_ALPHA,gl.ONE);
      use(this.p.eye,{...Ue,uSlice:{i:s},uNS:{i:nS}}); gl.drawArrays(gl.TRIANGLES,0,n);
      target(this.lb.write); gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      use(this.p.lgt,{...Ul,uSlice:{i:s},uNS:{i:nS}}); gl.drawArrays(gl.TRIANGLES,0,n);
    }
    gl.bindVertexArray(quadVAO); gl.disable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    this.lb.swap();
  }
});

/* ---------------- 76 · Opacity Mapping (Fourier opacity maps, 4 lights) ---------------- */
const NPS_FOM=`
float fomTau(sampler2D A,sampler2D B,vec2 uv,float z){ vec4 a=texture(A,uv); vec3 b=texture(B,uv).xyz; float t=a.x*z*.5;
  const vec3 sg=vec3(.9,.64,.3);
  for(int k=1;k<=3;k++){ float w=6.2831853*float(k); t+=sg[k-1]*(a[k]/w*sin(w*z)+b[k-1]/w*(1.-cos(w*z))); }
  return max(t,0.); }`;
const OpacityMap = npSmokeFX({
  id:'opacitymap', name:'Opacity Mapping (4 lights)', kind:'fom', tag:'NVIDIA DX11 SDK · Fourier Opacity Mapping',
  blurb:'NVIDIA\'s DX11 "Opacity Mapping" sample: a dense smoke plume self-shadowed from four coloured lights at once. Each light stores the plume\'s density as a short Fourier series along its depth (Fourier Opacity Mapping), so every particle — and the floor — can look up how much smoke lies between it and each light. Drag to orbit.',
  counts:['16k','36k','65k'], countRes:[128,192,256], defCount:'36k',
  d:{size0:.12,size1:.55,life:6,opacity:.16,slices:16,emitR:.5,jet:1.6,spread:.45,emitMove:.15,turb:1.1,turbScale:.45,buoy:.45,drag:.45,wind:0,
     smokeCol:'#cfcac4',ambient:.12,soft:.3,ground:'#3a3836',bgTop:'#07080c',bgBottom:'#1c1d22',camDist:10,orbit:.3,camHeight:3,autoOrbit:.05},
  schema:{ Lights:{ lightI:[3,0,10,.05,'Light intensity'], lightSpin:[.35,-2,2,.01,'Light orbit speed'], lightH:[2.4,.5,6,.01,'Light height'], col1:'#ff5a2a', col2:'#3a8cff', col3:'#ffd27a', col4:'#a05aff', fomK:[1.2,0,4,.01,'Shadow density'], phase:[.6,0,1,.01,'Forward scatter'] } },
  post:{bloom:.35,bloomThresh:1.1,vignette:.35,grain:.015},
  presets:{ 'Opacity mapping':{}, 'Stage lights':{col1:'#ff2a6a',col2:'#2affd4',col3:'#ffffff',col4:'#ffaa00',lightSpin:.8,lightI:4},
    'Burning wreck':{col1:'#ff6a1a',col2:'#ff3a10',col3:'#ffb04a',col4:'#406aff',smokeCol:'#6e6862',jet:2.4,opacity:.22,lightH:1.2},
    'Moonlit plume':{col1:'#9ab8ff',col2:'#9ab8ff',col3:'#3a4a7a',col4:'#203060',lightI:2,ambient:.25,bgTop:'#0a1020',bgBottom:'#24304a'},
    'Thin wisps':{opacity:.07,size1:.4,turb:1.6,jet:1.2,count:'65k'} },
  camTarget:[0,2.2,0],
  spawn:NPS_SPAWN_EMIT,
  emitter(P,t){ const m=P.emitMove; return [Math.sin(t*.9)*m,.35,Math.cos(t*.7)*m]; },
  scene:`uniform sampler2D uA0,uB0,uA1,uB1,uA2,uB2,uA3,uB3; uniform mat4 uLV0,uLV1,uLV2,uLV3; uniform vec3 uD0,uD1,uD2,uD3,uK0,uK1,uK2,uK3,uP0,uP1,uP2,uP3,uLc; uniform float uLR;
    ${NPS_FOM}
    float map(vec3 p,out int m){ m=0; float d=p.y; float r=length(p-vec3(0,.12,0))-.5; if(r<d){d=r;m=1;} return d; }
    vec3 one(sampler2D A,sampler2D B,mat4 V,vec3 D,vec3 Kc,vec3 Lp,vec3 p,vec3 n){ vec3 l=normalize(Lp-p); vec4 q=V*vec4(p,1.); vec2 uv=q.xy*.5+.5; float z=clamp((dot(p-uLc,D)+uLR)/(2.*uLR),0.,1.);
      float tr=(any(lessThan(uv,vec2(0)))||any(greaterThan(uv,vec2(1))))?1.:exp(-fomTau(A,B,uv,z)); float att=1./(1.+.03*dot(Lp-p,Lp-p));
      return Kc*max(dot(n,l),0.)*tr*att*softSh(p+n*.01,l); }
    vec3 shade(vec3 p,vec3 n,int m,vec3 rd){ vec3 alb=m==0?uGround*(.85+.15*noise(p*2.)):vec3(.12,.1,.09);
      vec3 c=one(uA0,uB0,uLV0,uD0,uK0,uP0,p,n)+one(uA1,uB1,uLV1,uD1,uK1,uP1,p,n)+one(uA2,uB2,uLV2,uD2,uK2,uP2,p,n)+one(uA3,uB3,uLV3,uD3,uK3,uP3,p,n);
      return alb*(c+uAmbC); }
    void orb(vec3 ro,vec3 rd,vec3 c,vec3 k,inout vec3 col,inout float dist){ vec3 oc=ro-c; float b=dot(oc,rd), h=b*b-dot(oc,oc)+.0144; float tc=-b;
      if(h>0.&&-b-sqrt(h)<dist){ col=k*2.5+.3; dist=-b-sqrt(h); } else if(tc>0.&&tc<dist){ float dd=length(oc+rd*tc); col+=k*.025/(dd*dd+.01); } }
    void extra(vec3 ro,vec3 rd,inout vec3 col,inout float dist){ orb(ro,rd,uP0,uK0,col,dist); orb(ro,rd,uP1,uK1,col,dist); orb(ro,rd,uP2,uK2,col,dist); orb(ro,rd,uP3,uK3,col,dist); }`,
  initPrograms(){
    this.p.fom=program(`#version 300 es
      precision highp float; in vec2 vQ; in float vA; in float vZ; uniform float uOpac,uK; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
      void main(){ float r2=dot(vQ,vQ); if(r2>1.) discard; float s=exp(-r2*3.)*(1.-r2)*vA*uOpac*uK*2.; float w=6.2831853*vZ;
        o0=s*vec4(1.,cos(w),cos(2.*w),cos(3.*w)); o1=s*vec4(sin(w),sin(2.*w),sin(3.*w),0.); }`,
      npsVS(`return smoothstep(0.,.06,a)*pow(1.-a,1.2);`,`uniform vec3 uLc,uLdir; uniform float uLR; out float vZ;`,`vZ=clamp((dot(P.xyz-uLc,uLdir)+uLR)/(2.*uLR),0.,1.);`));
    this.p.eye=program(NPS_FSH+`in vec3 vCol; uniform sampler2D uScn; uniform vec3 uEye; uniform float uOpac,uSoft; out vec4 o;
      void main(){ float r2=dot(vQ,vQ); if(r2>1.) discard; float a=exp(-r2*3.)*(1.-r2)*vA*uOpac;
        float sd=texelFetch(uScn,ivec2(gl_FragCoord.xy),0).a, fd=length(vW-uEye); a*=clamp((sd-fd)/uSoft,0.,1.); if(a<.001) discard;
        o=vec4(vCol*a,a); }`,
      npsVS(`return smoothstep(0.,.06,a)*pow(1.-a,1.2);`,
        `uniform sampler2D uA0,uB0,uA1,uB1,uA2,uB2,uA3,uB3; uniform mat4 uLV0,uLV1,uLV2,uLV3; uniform vec3 uD0,uD1,uD2,uD3,uK0,uK1,uK2,uK3,uP0,uP1,uP2,uP3,uLc,uSmoke,uAmbC; uniform float uLR,uPhase; out vec3 vCol;
         ${NPS_FOM}
         vec3 one(sampler2D A,sampler2D B,mat4 V,vec3 D,vec3 Kc,vec3 Lp,vec3 p,vec3 vd){ vec4 q=V*vec4(p,1.); float z=clamp((dot(p-uLc,D)+uLR)/(2.*uLR),0.,1.);
           float tr=exp(-fomTau(A,B,q.xy*.5+.5,z)); float att=1./(1.+.03*dot(Lp-p,Lp-p)); float ph=mix(1.,.5+2.4*pow(max(dot(vd,-D),0.),4.),uPhase); return Kc*tr*att*ph; }`,
        `vec3 vd=normalize(P.xyz-uEye); vec3 p=P.xyz; vCol=uSmoke*(one(uA0,uB0,uLV0,uD0,uK0,uP0,p,vd)+one(uA1,uB1,uLV1,uD1,uK1,uP1,p,vd)+one(uA2,uB2,uLV2,uD2,uK2,uP2,p,vd)+one(uA3,uB3,uLV3,uD3,uK3,uP3,p,vd)+uAmbC);`));
  },
  build(){ this.fm=[]; for(let i=0;i<4;i++){ const A=fbo(256,256), B=fbo(256,256), fb=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,A.tex,0); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT1,gl.TEXTURE_2D,B.tex,0);
      gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1]); this.fm.push({A,B,fb,w:256,h:256}); } gl.bindFramebuffer(gl.FRAMEBUFFER,null); },
  dispose(){ if(this.fm){ this.fm.forEach(f=>{ f.A.dispose(); f.B.dispose(); gl.deleteFramebuffer(f.fb); }); this.fm=null; } },
  render(out,P,t,c){
    const C=[0,2.4,0], R=4.5, cols=[P.col1,P.col2,P.col3,P.col4].map(h=>hex2lin(h).map(v=>v*P.lightI));
    const L=[]; for(let i=0;i<4;i++){ const a=t*P.lightSpin*(i%2?-1:1)+i*Math.PI/2, el=P.lightH+(i%2?.8:-.6), r=4.2;
      const Lp=[Math.cos(a)*r,el,Math.sin(a)*r], D=V3.nrm(V3.sub(C,Lp)), up=Math.abs(D[1])>.97?[1,0,0]:[0,1,0];
      const LV=M4.mul(npsOrtho(R,.1,80),M4.look([C[0]-D[0]*30,C[1]-D[1]*30,C[2]-D[2]*30],C,up)), r3=V3.nrm(V3.crs(D,up)), u3=V3.crs(r3,D);
      L.push({Lp,D,LV,r3,u3}); }
    this.sunL=V3.nrm(V3.sub(L[2].Lp,C));
    const base={...this.partU(P,t,c),uNS:{i:1},uSlice:{i:0},uH:[0,1,0],uDmin:-1e3,uDmax:1e3};
    // Fourier opacity maps, additive, one MRT pass per light
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE); gl.bindVertexArray(emptyVAO); const n=this.S*this.S*6;
    L.forEach((l,i)=>{ const f=this.fm[i]; target(f); gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT);
      use(this.p.fom,{...base,uVP:l.LV,uBR:l.r3,uBU:l.u3,uLc:C,uLdir:l.D,uLR:R,uK:P.fomK}); gl.drawArrays(gl.TRIANGLES,0,n); });
    gl.bindVertexArray(quadVAO); gl.disable(gl.BLEND);
    const FU={uLc:C,uLR:R}; L.forEach((l,i)=>{ FU['uA'+i]=this.fm[i].A; FU['uB'+i]=this.fm[i].B; FU['uLV'+i]=l.LV; FU['uD'+i]=l.D; FU['uK'+i]=cols[i]; FU['uP'+i]=l.Lp; });
    const amb=hex2lin(P.bgBottom).map(v=>v*P.ambient*2+.01);
    pass(this.p.scene,{...npsSceneU(this,P,c),...FU,uAmbC:amb},this.scn);
    // view-sorted slices, back to front
    const H=c.cam.f.map(v=>-v), d0=V3.dot(C,H), nS=Math.round(P.slices);
    target(this.eyeB); gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT);
    const Ue={...base,...FU,uH:H,uDmin:d0-R,uDmax:d0+R,uVP:c.VP,uBR:c.cam.r,uBU:c.cam.u,uScn:this.scn,uAmbC:amb,uPhase:P.phase};
    this.drawSlices(this.p.eye,Ue,nS,()=>target(this.eyeB),()=>gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA));
  }
});

/* ---------------- 77 · Soft Particles (hard vs soft vs volumetric) ---------------- */
const SoftParticles = npSmokeFX({
  id:'softparticles', name:'Soft Particles', kind:'soft', tag:'NVIDIA DX10 SDK · Soft Particles',
  blurb:'NVIDIA\'s DX10 "Soft Particles" sample: big smoke billboards drifting through pillars and crates. In split view the left third shows ordinary hard particles (sharp seams where they cut into geometry), the middle shows depth-faded soft particles, and the right shows volumetric soft particles that ray-march a noise volume inside each sprite. Drag to orbit.',
  counts:['256','576','1024'], countRes:[16,24,32], defCount:'576',
  d:{size0:.9,size1:1.15,life:14,opacity:.26,slices:8,turb:.25,turbScale:.35,buoy:0,drag:.4,wind:.08,
     smokeCol:'#b9bcc0',ambient:.32,soft:.6,ground:'#5d5852',bgTop:'#3c4656',bgBottom:'#99a1aa',camDist:6.2,orbit:.35,camHeight:1.7,autoOrbit:.03},
  schema:{ Mode:{ view:{v:'Split: Hard | Soft | Volumetric',options:['Split: Hard | Soft | Volumetric','Hard','Soft','Volumetric']}, volK:[2.2,.2,8,.05,'Volume density'], noiseScale:[1.6,.3,5,.05,'Volume noise'],
    lightAz:[-.8,-3.14,3.14,.01,'Sun azimuth'], lightEl:[.9,.15,1.5,.01,'Sun elevation'], sunCol:'#fff2e0', sunI:[2.2,0,6,.05,'Sun intensity'] } },
  post:{bloom:.15,bloomThresh:1.5,vignette:.3,grain:.012},
  presets:{ 'Split comparison':{}, 'Soft only':{view:'Soft'}, 'Volumetric only':{view:'Volumetric',opacity:.4}, 'Hard only':{view:'Hard'},
    'Thick fog':{count:'1024',opacity:.45,size1:1.6,view:'Volumetric'}, 'Dusty warehouse':{smokeCol:'#d6c4a4',sunCol:'#ffd59a',bgBottom:'#b59a76',bgTop:'#4a3b2c',lightEl:.4} },
  camTarget:[0,.9,0], boxA:[-4,.2,-2.6], boxB:[4,1.6,2.6],
  spawn:`void spawn(float id,out vec3 p,out vec3 v){ vec3 r=rnd3(id,1.); p=mix(uBoxA,uBoxB,r); v=(rnd3(id,2.)-.5)*.15; }`,
  scene:`float sdBox(vec3 p,vec3 b){ vec3 q=abs(p)-b; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.); }
    float map(vec3 p,out int m){ m=0; float d=p.y;
      vec3 q=p; q.x=mod(q.x+2.,4.)-2.;
      float pil=max(length(vec2(q.x,p.z))-.3,abs(p.y-1.6)-1.6); pil=max(pil,abs(p.x)-6.);
      if(pil<d){d=pil;m=1;}
      float cr=sdBox(p-vec3(1.,.45,1.6),vec3(.45))-.02; if(cr<d){d=cr;m=2;} float cr2=sdBox(p-vec3(-1.3,.35,-1.5),vec3(.6,.35,.35))-.02; if(cr2<d){d=cr2;m=2;}
      float wall=sdBox(p-vec3(0,2.,-3.6),vec3(7.,2.,.2)); if(wall<d){d=wall;m=3;}
      return d; }
    vec3 shade(vec3 p,vec3 n,int m,vec3 rd){ vec3 alb=m==0?uGround*(.9+.1*step(.5,fract(p.x*.5)+0.)*step(.5,fract(p.z*.5)+0.)):m==1?vec3(.55,.52,.48):m==2?vec3(.45,.33,.2):vec3(.4,.4,.42);
      float sh=softSh(p+n*.01,uL); return alb*(uSunC*max(dot(n,uL),0.)*sh+uAmbC*(.55+.45*n.y)); }
    void extra(vec3 ro,vec3 rd,inout vec3 col,inout float dist){}`,
  initPrograms(){
    this.p.eye=program(NPS_FSH+`uniform sampler2D uScn; uniform vec3 uEye,uSmoke,uSunC,uAmbC,uL; uniform float uOpac,uSoft,uMode,uSplit,uTime,uVolK,uNScale; uniform vec2 uRes; out vec4 o;
      void main(){ float r2=dot(vQ,vQ); if(r2>1.) discard;
        int mode=int(uMode+.5); if(uSplit>.5) mode=int(clamp(gl_FragCoord.x/uRes.x*3.,0.,2.));
        float sd=texelFetch(uScn,ivec2(gl_FragCoord.xy),0).a, fd=length(vW-uEye); float a; vec3 c;
        if(mode<2){ a=exp(-r2*2.2)*(1.-r2)*vA*uOpac*(.75+.5*noise(vec3(vQ*2.3,vId*.37)));
          if(mode==0){ if(fd>sd) discard; } else a*=smoothstep(0.,1.,clamp((sd-fd)/uSoft,0.,1.));
          c=uSmoke*(uSunC*(.35+.3*(vQ.y*.5+.5))+uAmbC); }
        else { vec3 rd=normalize(vW-uEye), oc=uEye-vC.xyz; float R=vC.w*.95, b=dot(oc,rd), h=b*b-dot(oc,oc)+R*R; if(h<0.) discard; h=sqrt(h);
          float t0=max(-b-h,0.), t1=min(-b+h,sd); if(t1<=t0) discard; float dt=(t1-t0)/8., tau=0., lit=0.;
          for(int i=0;i<8;i++){ vec3 p=uEye+rd*(t0+dt*(float(i)+.5)); float r=length(p-vC.xyz)/R; float d=max(0.,1.-r);
            d=max(d*d*(fbm(p*uNScale+vec3(vId*.13,uTime*.04,0.),3)*2.-.45),0.); tau+=d*dt; lit+=d*dt*clamp(.45+.55*dot(normalize(p-vC.xyz+1e-4),uL),.15,1.); }
          a=(1.-exp(-tau*uVolK))*vA*min(uOpac*1.5,1.); if(a<.002) discard; c=uSmoke*(uSunC*.75*(lit/max(tau,1e-5))+uAmbC); }
        o=vec4(c*a,a); }`,
      npsVS(`return sin(3.14159*a);`,``,``));
  },
  render(out,P,t,c){
    const L=V3.nrm([Math.cos(P.lightEl)*Math.cos(P.lightAz),Math.sin(P.lightEl),Math.cos(P.lightEl)*Math.sin(P.lightAz)]); this.sunL=L;
    const sunC=hex2lin(P.sunCol).map(v=>v*P.sunI), amb=hex2lin(P.bgBottom).map((v,i)=>(v*.6+hex2lin(P.bgTop)[i]*.4)*P.ambient);
    pass(this.p.scene,{...npsSceneU(this,P,c),uL:L,uSunC:sunC,uAmbC:amb},this.scn);
    const H=c.cam.f.map(v=>-v), d0=V3.dot(c.eye,H), modes=['Split: Hard | Soft | Volumetric','Hard','Soft','Volumetric'], mi=modes.indexOf(P.view);
    this.split=mi===0;
    target(this.eyeB); gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT);
    const Ue={...this.partU(P,t,c),uH:H,uDmin:d0-30,uDmax:d0,uVP:c.VP,uBR:c.cam.r,uBU:c.cam.u,uScn:this.scn,uSunC:sunC,uAmbC:amb,uL:L,
      uMode:Math.max(0,mi-1),uSplit:mi===0?1:0,uRes:[out.w,out.h],uVolK:P.volK,uNScale:P.noiseScale};
    this.drawSlices(this.p.eye,Ue,Math.round(P.slices),()=>target(this.eyeB),()=>gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA));
  }
});
