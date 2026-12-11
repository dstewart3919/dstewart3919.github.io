/* =====================================================================
   Neural Sphere — study of the user's "firing molecule sphere" clip. Dark glossy nodes sit on an icosphere
   lattice joined by thin links; nodes fire at random, signals travel along the links as glowing pulses and
   fire neighbours (with a refractory period), and every few seconds a burst cascades across the sphere.
   The firing graph runs on the CPU (event queue); rendering reuses the Glow Cube approach — instanced
   GGX spheres lit by every active node (node list in a float texture), additive links and pulses, a
   mirrored pass under a dark tiled floor that gathers light pools and soft contact shadows per pixel.
   ===================================================================== */
function nsIcosphere(sub){ const t=(1+Math.sqrt(5))/2; let V=[[-1,t,0],[1,t,0],[-1,-t,0],[1,-t,0],[0,-1,t],[0,1,t],[0,-1,-t],[0,1,-t],[t,0,-1],[t,0,1],[-t,0,-1],[-t,0,1]].map(v=>V3.nrm(v));
  let F=[[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]];
  for(let s=0;s<sub;s++){ const mid={}, M=(a,b)=>{ const k=a<b?a+'_'+b:b+'_'+a; if(mid[k]==null){ mid[k]=V.length; V.push(V3.nrm([(V[a][0]+V[b][0])/2,(V[a][1]+V[b][1])/2,(V[a][2]+V[b][2])/2])); } return mid[k]; };
    const NF=[]; for(const [a,b,c] of F){ const ab=M(a,b),bc=M(b,c),ca=M(c,a); NF.push([a,ab,ca],[b,bc,ab],[c,ca,bc],[ab,bc,ca]); } F=NF; }
  const E=new Set(), edges=[]; for(const f of F) for(let j=0;j<3;j++){ const a=f[j],b=f[(j+1)%3],k=a<b?a*1e5+b:b*1e5+a; if(!E.has(k)){ E.add(k); edges.push([Math.min(a,b),Math.max(a,b)]); } }
  return {V,edges}; }
const NS_BALL_VS=`layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aI;
  uniform mat4 uVP; uniform float uR,uMirror; out vec3 vW,vN; out float vAct,vH; void main(){ vec3 w=aI.xyz+aP*uR*(1.+aI.w*.08); vH=w.y; vN=aN; if(uMirror>.5){ w.y=-w.y; vN.y=-vN.y; } vW=w; vAct=aI.w; gl_Position=uVP*vec4(w,1.); }`;
const NS_LIGHTS=`uniform sampler2D uNodes; uniform int uNN; uniform vec3 uGlow,uHot; uniform float uGlowI;
  vec3 nodeLight(vec3 p,vec3 n,float self){ vec3 acc=vec3(0.); for(int i=0;i<700;i++){ if(i>=uNN) break; vec4 q=texelFetch(uNodes,ivec2(i,0),0); if(q.w<.03) continue; vec3 d=q.xyz-p; float r2=dot(d,d); if(r2<1e-4) continue;
      acc+=q.w*q.w*max(dot(n,d)*inversesqrt(r2),0.)/(r2*9.+.04); } return mix(uGlow,uHot,.3)*acc*uGlowI*.08; }`;
const NS_BALL_FS=NS_LIGHTS+`in vec3 vW,vN; in float vAct,vH; out vec4 o; uniform vec3 uEye,uBase; uniform float uMirror,uSpecI;
  vec3 env(vec3 r){ return vec3(.004,.005,.008)+vec3(.5,.56,.7)*smoothstep(.72,.95,r.y)*1.2+vec3(.25,.3,.42)*smoothstep(.95,.995,dot(r,normalize(vec3(-.6,.35,.7)))); }
  void main(){ vec3 n=normalize(vN), v=normalize(uEye-vW); float nv=max(dot(n,v),0.), fr=.04+.96*pow(1.-nv,5.); vec3 R=reflect(-v,n);
    vec3 H=normalize(normalize(vec3(-.5,1.,.6))+v); vec3 c=uBase*(.05+.25*max(n.y,0.))+env(R)*fr*1.5+vec3(.9)*pow(max(dot(n,H),0.),90.)*.5*uSpecI;
    c+=uBase*8.*nodeLight(vW,n,vAct)*(1.-vAct)+mix(uGlow,uHot,.4)*nodeLight(vW,n,vAct)*fr*2.;
    float a=vAct; c=mix(c,mix(uGlow,uHot,smoothstep(.2,.9,a))*uGlowI*(.6+.4*pow(nv,.5)),smoothstep(.02,.5,a));
    if(uMirror>.5) c*=exp(-max(vH-.05,0.)*2.6)*.65; o=vec4(c,1.); }`;
const NS_LINE_VS=`layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; uniform mat4 uVP; uniform float uMirror; out float vA; out float vH;
  void main(){ vec3 w=aP; vH=w.y; if(uMirror>.5) w.y=-w.y; vA=aN.x; gl_Position=uVP*vec4(w,1.); }`;
const NS_LINE_FS=`in float vA; in float vH; out vec4 o; uniform vec3 uLine,uGlow; uniform float uLineI,uMirror,uGlowI; void main(){ vec3 c=uLine*uLineI*.12+uGlow*vA*vA*uGlowI*.5; if(uMirror>.5) c*=exp(-max(vH,0.)*2.6)*.5; o=vec4(c,1.); }`;
const NS_FLOOR_FS=NS_LIGHTS+`in vec3 vW; out vec4 o; uniform vec3 uEye,uFloor,uLine; uniform float uRefl,uTile,uSeam,uPool,uBallR;
  void main(){ vec3 v=normalize(uEye-vW); vec3 light=vec3(0.); float occ=0.;
    for(int i=0;i<700;i++){ if(i>=uNN) break; vec4 q=texelFetch(uNodes,ivec2(i,0),0); vec3 d=q.xyz-vW; float r2=dot(d,d);
      light+=q.w*q.w*d.y*inversesqrt(r2)/(r2*1.8+.06); float h=max(q.y,.01), s=uBallR*(1.+h*.55)+h*.08; occ+=exp(-dot(d.xz,d.xz)/(s*s))*.55/(1.+h*.6); }
    vec2 g=abs(fract(vW.xz/uTile)-.5); float seam=smoothstep(.488,.5,max(g.x,g.y)); float nv=max(v.y,0.), fr=.04+.96*pow(1.-nv,5.);
    vec3 c=uFloor*(.65+.35*noise(vW*12.))*(1.-seam*.4)*(1.-min(occ,.85))+mix(uGlow,uHot,.3)*light*uGlowI*uPool*.035*(1.+seam*uSeam*3.)+uLine*seam*uSeam*.015;
    c*=exp(-length(vW.xz)*.06); o=vec4(c,clamp(1.-uRefl*mix(.5,.9,fr),0.,1.)); }`;
const NeuralSphere={ id:'neural_sphere', name:'Neural Sphere', tag:'firing node network · travelling pulses · cascades · reflective floor',
  blurb:'A slowly turning sphere of dark glossy nodes joined by thin links, like a molecule or a neural net. Nodes fire white-blue at random; each firing sends glowing pulses along its links that set off neighbours after a short refractory pause, and every few seconds a burst cascades across the whole sphere. Active nodes light the balls around them and pool light on the dark tiled floor, which mirrors the sphere. Tap to fire a burst; drag to orbit.',
  schema:{
    Network:{ detail:{v:2,min:1,max:3,step:1,rebuild:1,label:'Lattice detail'}, radius:[1.2,.6,2,.01,'Sphere radius'], ballR:[.085,.03,.16,.001,'Node size'], jitter:[.04,0,.2,.005,'Jitter'], spin:[.12,-1,1,.005,'Spin'], lift:[.25,0,1,.01,'Hover'] },
    Firing:{ rate:[2.2,0,12,.05,'Sparks / s'], spread:[.45,0,1,.01,'Propagation'], hops:{v:2,min:0,max:6,step:1,label:'Chain length'}, speed:[2.2,.3,8,.05,'Pulse speed'], decay:[3.2,.5,10,.05,'Fade'], refract:[.45,0,2,.01,'Refractory (s)'],
      burstEvery:[4,0,15,.1,'Burst every (s)'], burstHops:{v:5,min:1,max:10,step:1,label:'Burst reach'},
      _note:'Each firing lights its node and sends pulses along its links; each neighbour fires with probability Propagation, up to Chain length hops. Bursts (and taps) fire with full propagation for Burst reach hops. Set Burst every to 0 to turn bursts off.' },
    Look:{ glowCol:'#4f8dff', hotCol:'#f2f7ff', glowI:[4,0,12,.1,'Glow'], base:'#0c0d11', specI:[1,0,3,.05,'Gloss'], lineCol:'#7f9cc8', lineI:[1,0,4,.05,'Links'], pulseI:[1,0,3,.05,'Pulses'] },
    Floor:{ floorCol:'#0c0e12', refl:[.35,0,1,.01,'Reflection'], pool:[1,0,4,.05,'Light pools'], seam:[.4,0,2,.01,'Seam glow'], tile:[1.1,.2,3,.05,'Floor tile size'] },
    Camera:RZ.look({d:6.6,h:1.6,o:.3,a:0,dMin:2,dMax:30}) },
  postDefaults:{bloom:1,bloomThresh:.9,vignette:.4,grain:.02},
  buttons:[['⚡ Burst',()=>{ if(cur&&cur.id==='neural_sphere') cur.burst(state[cur.id].fx); },'pri']],
  presets:{ 'Neural sphere':{}, 'Quiet thought':{rate:.8,spread:.3,burstEvery:0,glowI:3}, 'Storm':{rate:7,spread:.65,hops:4,burstEvery:2.5}, 'Dense lattice':{detail:3,ballR:.055,radius:1.3},
    'Sparse molecule':{detail:1,ballR:.13,jitter:0}, 'Ember net':{glowCol:'#ff6a20',hotCol:'#fff0d8',lineCol:'#c88a6a'}, 'Toxic':{glowCol:'#3dff7a',hotCol:'#eafff0',lineCol:'#7fc89a'}, 'Slow waves':{speed:.8,spread:.8,hops:5,rate:.6,decay:1.6} },
  init(){ this.p={ ball:RZ.prog(NS_BALL_VS,NS_BALL_FS), line:RZ.prog(NS_LINE_VS,NS_LINE_FS), floor:RZ.prog(GC_FLOOR_VS,NS_FLOOR_FS) };
    const S=[],I=[], nu=20, nv=12; for(let j=0;j<=nv;j++) for(let i=0;i<=nu;i++){ const t=j/nv*Math.PI, a=i/nu*Math.PI*2; S.push(Math.sin(t)*Math.cos(a),Math.cos(t),Math.sin(t)*Math.sin(a)); }
    for(let j=0;j<nv;j++) for(let i=0;i<nu;i++){ const a=j*(nu+1)+i, b=a+nu+1; I.push(a,a+1,b,a+1,b+1,b); }
    this.sph=RZ.vao({P:new Float32Array(S),N:new Float32Array(S),I,inst:[[2,4]]}); this.floor=RZ.vao({P:new Float32Array([-60,0,-60,60,0,-60,60,0,60,-60,0,-60,60,0,60,-60,0,60])}); },
  build(P){ this.disposeNet(); const g=nsIcosphere(P.detail|0), n=g.V.length, r=RZ.rng(11);
    this.L=g.V.map(v=>{ const j=1+(r()-.5)*2*P.jitter; return [v[0]*j,v[1]*j,v[2]*j]; }); this.edges=g.edges; this.nb=g.V.map(()=>[]); g.edges.forEach(([a,b])=>{ this.nb[a].push(b); this.nb[b].push(a); });
    this.n=n; this.act=new Float32Array(n); this.last=new Float32Array(n).fill(-99); this.queue=[]; this.pulses=[]; this.W=new Float32Array(n*3); this.inst=new Float32Array(n*4);
    this.nodeTex=FXR.rawTex(n,1); this.lineP=new Float32Array(this.edges.length*6); this.lineA=new Float32Array(this.edges.length*6);
    this.lines=RZ.vao({P:this.lineP,N:this.lineA,dyn:true}); this.pInst=new Float32Array(256*4); this.rot=0; this.tt=0; this.nextBurst=2; this.built=P.detail|0; this.jit=P.jitter; },
  fire(i,hops,spread,t,P){ if(t-this.last[i]<P.refract) return; this.last[i]=t; this.act[i]=1; if(hops<=0) return;
    for(const j of this.nb[i]){ if(Math.random()>spread) continue; const a=this.L[i], b=this.L[j], len=Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])*P.radius, dur=len/P.speed;
      this.queue.push({j,at:t+dur,hops:hops-1,spread}); if(this.pulses.length<256) this.pulses.push({a:i,b:j,t0:t,dur}); } },
  burst(P){ if(!this.L) return; this.fire((Math.random()*this.n)|0,P.burstHops,1,this.tt,{...P,refract:0}); },
  update(dt,t,P){ if(!this.L||this.built!==(P.detail|0)||this.jit!==P.jitter) this.build(P); dt=Math.max(0,Math.min(dt,.1)); this.tt+=dt; this.rot+=dt*P.spin; const T=this.tt;
    let k=P.rate*dt; while(k>0){ if(Math.random()<Math.min(k,1)) this.fire((Math.random()*this.n)|0,P.hops,P.spread,T,P); k-=1; }
    if(P.burstEvery>0&&T>this.nextBurst){ this.burst(P); this.nextBurst=T+P.burstEvery*(.6+Math.random()*.8); }
    const q=this.queue; this.queue=[]; for(const e of q){ if(e.at<=T) this.fire(e.j,e.hops,e.spread,T,P); else this.queue.push(e); }
    const f=Math.exp(-dt*P.decay); for(let i=0;i<this.n;i++) this.act[i]*=f; this.pulses=this.pulses.filter(p=>T-p.t0<p.dur); },
  render(out,P,t){ if(!this.L) this.build(P); const c=Math.cos(this.rot), s=Math.sin(this.rot), cy=P.radius+P.lift+P.ballR, n=this.n;
    for(let i=0;i<n;i++){ const v=this.L[i], x=(c*v[0]+s*v[2])*P.radius, z=(-s*v[0]+c*v[2])*P.radius, y=v[1]*P.radius+cy; this.W.set([x,y,z],i*3); this.inst.set([x,y,z,Math.min(1,this.act[i])],i*4); }
    gl.bindTexture(gl.TEXTURE_2D,this.nodeTex.tex); gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,n,1,gl.RGBA,gl.FLOAT,this.inst);
    this.edges.forEach(([a,b],e)=>{ this.lineP.set(this.W.subarray(a*3,a*3+3),e*6); this.lineP.set(this.W.subarray(b*3,b*3+3),e*6+3); this.lineA[e*6]=this.act[a]; this.lineA[e*6+3]=this.act[b]; });
    this.lines.set(this.lines.pb,this.lineP); this.lines.set(this.lines.nb,this.lineA);
    let np=0; for(const p of this.pulses){ const u=Math.min(1,(this.tt-p.t0)/p.dur), A=this.W.subarray(p.a*3,p.a*3+3), B=this.W.subarray(p.b*3,p.b*3+3);
      this.pInst.set([A[0]+(B[0]-A[0])*u,A[1]+(B[1]-A[1])*u,A[2]+(B[2]-A[2])*u,1.5*P.pulseI],np*4); np++; }
    const C=GP.camera(P,t,[0,cy*.95,0],38*Math.PI/180,out.w/out.h,.05,200); GP.rt(this,out);
    const L={uNodes:{tex:this.nodeTex.tex},uNN:{i:n},uGlow:hex2lin(P.glowCol),uHot:hex2lin(P.hotCol),uGlowI:P.glowI}, B={...L,uVP:C.VP,uEye:C.eye,uBase:hex2lin(P.base),uSpecI:P.specI,uR:P.ballR};
    const LN={uVP:C.VP,uLine:hex2lin(P.lineCol),uLineI:P.lineI,uGlow:hex2lin(P.glowCol),uGlowI:P.glowI};
    gl.clearColor(.004,.005,.007,1); gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
    const drawNet=m=>{ this.sph.inst(this.inst); use(this.p.ball,{...B,uMirror:m}); this.sph.draw(gl.TRIANGLES,n);
      gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE,gl.ONE,gl.ZERO,gl.ONE); gl.depthMask(false); use(this.p.line,{...LN,uMirror:m}); this.lines.draw(gl.LINES);
      if(np){ this.sph.inst(this.pInst.subarray(0,np*4)); use(this.p.ball,{...B,uR:P.ballR*.38,uMirror:m}); this.sph.draw(gl.TRIANGLES,np); }
      gl.depthMask(true); gl.disable(gl.BLEND); };
    if(P.refl>0){ drawNet(1); gl.clear(gl.DEPTH_BUFFER_BIT); }
    gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);
    use(this.p.floor,{...L,uVP:C.VP,uEye:C.eye,uFloor:hex2lin(P.floorCol),uLine:hex2lin(P.lineCol),uRefl:P.refl,uTile:P.tile,uSeam:P.seam,uPool:P.pool,uBallR:P.ballR}); this.floor.draw(); gl.disable(gl.BLEND);
    drawNet(0); GP.finish(this,out); },
  pointer(e,P){ if(e.first){ this.tap={x:e.x,y:e.y}; return; } if(this.tap&&Math.hypot(e.x-this.tap.x,e.y-this.tap.y)>.01) this.tap=null; return GP.orbitPointer(e,P); },
  pointerUp(e,P){ if(this.tap){ this.burst(state.neural_sphere.fx); this.tap=null; } },
  hud(){ return this.n?`${this.n} nodes · ${this.edges.length} links · ${this.pulses.length} pulses in flight`:''; },
  disposeNet(){ for(const k of ['nodeTex','lines']) if(this[k]){ this[k].dispose(); this[k]=null; } this.L=null; },
  dispose(){ this.disposeNet(); if(this._rt){ this._rt.dispose(); this._rt=null; } } };
