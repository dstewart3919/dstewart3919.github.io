/* =====================================================================
   Chroma Lightning — study of the user's lightning clip (multi-colour branching bolts over a sunset ground).
   Bolts are generated on the CPU by recursive midpoint displacement with forked branches (each generation
   halves the jitter; branches split off at random midpoints, shorter and dimmer). Every segment becomes a
   camera-facing ribbon drawn additively: a white-hot core inside a coloured halo, with a colour gradient
   from the bolt's start to its end. Bolts flicker and re-strike over a short life; impacts throw sparks and
   flare. The sky/ground pass gathers up to 24 light samples taken along the live bolts, so each strike pools
   its own colours on the ground. Tap the ground to strike there.
   ===================================================================== */
const CV={...V3,add:(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],scl:(a,k)=>[a[0]*k,a[1]*k,a[2]*k],len:a=>Math.hypot(a[0],a[1],a[2])};
const CL_PALETTES={ 'Rainbow mix':[['#3fffe0','#ffe94a'],['#ff3fd0','#ff9a2a'],['#c04dff','#ff5ad8'],['#8cff4a','#fff27a'],['#4ab8ff','#d0f4ff'],['#ff4a7a','#ffd04a']],
  'Classic blue':[['#9fd0ff','#e8f6ff'],['#6aa8ff','#d8ecff']], 'Pink & orange':[['#ff3fd0','#ff9a2a'],['#ff5a9a','#ffcf4a']], 'Toxic':[['#7aff3a','#e8ff8a'],['#3affb0','#c8ff6a']], 'Violet':[['#9a4dff','#ff6ae8'],['#c070ff','#e0d0ff']], 'Custom':null };
const CL_VS=`layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aC; uniform mat4 uVP; out vec3 vN; out vec4 vC; void main(){ vN=aN; vC=aC; gl_Position=uVP*vec4(aP,1.); }`;
const CL_FS=`in vec3 vN; in vec4 vC; out vec4 o; uniform float uCore,uHalo; void main(){ float u=abs(vN.x); float halo=(exp(-u*u*2.2)-.11)*uHalo*1.1, core=exp(-u*u*45.)*uCore;
  vec3 c=vC.rgb*max(halo,0.)+mix(vC.rgb,vec3(1.),.55)*core; float al=vN.z>1.5?exp(-vN.y*vN.y*3.):1.; o=vec4(c*vC.a*al,1.); }`;
const CL_BG=`uniform vec3 uRo,uF,uR,uU,uHz,uSkyT,uGround; uniform float uAspect,uZoom,uPoolI,uSun; uniform vec4 uLP[24], uLC[24]; uniform int uNL;
  void main(){ vec2 q=(vUv*2.-1.)*vec2(uAspect,1.); vec3 rd=normalize(uF*uZoom+q.x*uR+q.y*uU), ro=uRo;
    vec3 sky=mix(uHz*.45,uSkyT,smoothstep(-.01,.07,rd.y)); sky+=uHz*uSun*.35*exp(-pow(rd.y*14.,2.))*(.6+.4*exp(-pow(atan(rd.x,-rd.z)*1.2,2.)));
    vec3 c=sky; if(rd.y<0.){ float t=-ro.y/rd.y; vec3 p=ro+rd*t; float r=length(p.xz); vec3 g=uGround*(.8+.2*noise(p*.8))*(max(abs(p.x),abs(p.z))<14.?1.:.55);
      vec3 L=vec3(0.); for(int i=0;i<24;i++){ if(i>=uNL) break; vec3 d=uLP[i].xyz-p; float r2=dot(d,d); L+=uLC[i].rgb*uLP[i].w*max(d.y,.05)*inversesqrt(r2)/(r2*1.4+.35); }
      g+=L*uPoolI*.22; g+=uHz*.08*smoothstep(10.,40.,t); c=mix(g,sky,smoothstep(25.,80.,t)); }
    o=vec4(c,1.); }`;
const ChromaLightning={ id:'chroma_lightning', name:'Chroma Lightning', tag:'branching multi-colour bolts · glow ribbons · impact sparks · ground light',
  blurb:'Colourful forked lightning crackles over a dark plain at sunset. Bolts strike from the sky, arc across the ground or fork out from a tesla point. Each bolt runs a colour gradient along its length with a white-hot core, flickers and re-strikes, throws sparks where it lands and pools its colours on the ground. Bolts are built by recursive midpoint displacement with branching and drawn as additive glow ribbons. Tap the ground to strike there; drag to orbit.',
  schema:{
    Storm:{ mode:{v:'Storm mix',options:['Storm mix','Sky strikes','Ground arcs','Tesla point','Tap only'],label:'Mode'}, rate:[2.2,0,10,.05,'Bolts / s'], life:[.45,.08,2,.01,'Bolt life (s)'], restrike:[3,0,10,1,'Re-strikes'],
      area:[7,2,15,.1,'Strike area'], height:[8,2,16,.1,'Cloud height'] },
    Bolt:{ gens:{v:6,min:3,max:8,step:1,label:'Detail'}, chaos:[.22,.02,.5,.005,'Chaos'], branch:[.45,0,1,.01,'Branching'], branchLen:[.55,.1,1,.01,'Branch length'], width:[.12,.01,.4,.005,'Width'],
      core:[1.4,0,4,.05,'Core'], halo:[1,0,4,.05,'Glow'], intensity:[1.6,0,5,.05,'Intensity'], sparks:{v:30,min:0,max:120,step:1,label:'Impact sparks'},
      _note:'Detail is the number of midpoint-subdivision passes (each doubles the segments and halves the jitter). Branching is the chance that a split spawns a fork.' },
    Colour:{ palette:{v:'Rainbow mix',options:Object.keys(CL_PALETTES),label:'Palette'}, colA:'#3fffe0', colB:'#ffe94a', poolI:[1,0,4,.05,'Ground light'] },
    Scene:{ horizon:'#f08a30', skyTop:'#2c3a42', ground:'#1c2024', sun:[1,0,3,.05,'Horizon glow'] },
    Camera:RZ.look({d:11,h:3.2,o:.35,a:.02,dMin:3,dMax:40}) },
  postDefaults:{bloom:1.2,bloomThresh:.8,vignette:.3,grain:.02},
  presets:{ 'Chroma storm':{}, 'Classic white-blue':{palette:'Classic blue',halo:.8}, 'Pink inferno':{palette:'Pink & orange',rate:4}, 'Ground arcs':{mode:'Ground arcs',palette:'Violet'}, 'Tesla coil':{mode:'Tesla point',rate:5,life:.25,palette:'Classic blue'},
    'Wild branches':{branch:.8,chaos:.3,gens:7}, 'Slow hero strikes':{rate:.6,life:1.2,restrike:6,width:.12}, 'Tap to strike':{mode:'Tap only'} },
  init(){ this.p={ b:RZ.prog(CL_VS,CL_FS), bg:frag(CL_BG) }; this.cap=90000; this.P=new Float32Array(this.cap*3); this.N=new Float32Array(this.cap*3); this.C=new Float32Array(this.cap*4);
    this.m=RZ.vao({P:this.P,N:this.N,A:this.C,aN:4,dyn:true}); this.bolts=[]; this.sparks=[]; },
  build(){},
  col(P){ const pal=CL_PALETTES[P.palette]; const pr=pal?pal[(Math.random()*pal.length)|0]:[P.colA,P.colB]; return pr.map(hex2lin); },
  /* recursive midpoint displacement with branches: segments [a,b,w(width scale),i(intensity),t0,t1 (gradient coords)] */
  gen(a,b,P){ let segs=[[a,b,1,1,0,1]]; const L0=CV.len(CV.sub(b,a)); let off=P.chaos*L0;
    for(let g=0;g<P.gens;g++){ const ns=[]; for(const [p,q,w,it,t0,t1] of segs){ const d=CV.sub(q,p), l=CV.len(d)||1e-6, dn=CV.scl(d,1/l);
        let pr=CV.nrm(CV.crs(dn,[Math.random()-.5,Math.random()-.5,Math.random()-.5])); const m=CV.add(CV.scl(CV.add(p,q),.5),CV.scl(pr,(Math.random()*2-1)*off)), tm=(t0+t1)/2; if(m[1]<.02) m[1]=.02;
        ns.push([p,m,w,it,t0,tm],[m,q,w,it,tm,t1]);
        if(g<P.gens-1&&Math.random()<P.branch*(it>.5?.45:.2)){ const bd=CV.nrm(CV.add(CV.scl(CV.sub(m,p),1/(l*.5)),CV.scl([Math.random()-.5,Math.random()-.5,Math.random()-.5],.9)));
          const bl=l*P.branchLen*(1.5+Math.random()*1.5); const be=CV.add(m,CV.scl(bd,bl)); if(be[1]<.02) be[1]=.02; ns.push([m,be,w*.55,it*.6,tm,Math.min(1,tm+.35)]); } }
      segs=ns; off*=.5; } return segs; },
  strike(a,b,P,ground){ const c=this.col(P); this.bolts.push({a,b,c,segs:this.gen(a,b,P),age:0,life:P.life*(.7+Math.random()*.6),next:0,strikes:P.restrike|0,ground});
    if(ground) for(let i=0;i<P.sparks;i++){ const th=Math.random()*6.283, el=Math.random()*1.2+.2, sp=2+Math.random()*5;
      this.sparks.push({p:b.slice(),v:[Math.cos(th)*Math.cos(el)*sp,Math.sin(el)*sp,Math.sin(th)*Math.cos(el)*sp],age:0,life:.3+Math.random()*.6,c:Math.random()<.5?c[1]:[1,1,1]}); } },
  spawn(P){ const R=P.area, rp=()=>{ const r=Math.sqrt(Math.random())*R, t=Math.random()*6.283; return [Math.cos(t)*r,0,Math.sin(t)*r]; };
    let m=P.mode; if(m==='Storm mix') m=Math.random()<.65?'Sky strikes':Math.random()<.6?'Ground arcs':'Tesla point';
    if(m==='Sky strikes'){ const g=rp(); this.strike([g[0]+(Math.random()-.5)*R*.6,P.height,g[2]+(Math.random()-.5)*R*.6],g,P,true); }
    else if(m==='Ground arcs'){ const a=rp(), b=rp(); a[1]=.6+Math.random()*2.5; b[1]=Math.random()<.5?0:.4+Math.random()*2; this.strike(a,b,P,b[1]===0); }
    else if(m==='Tesla point'){ this.strike([0,2.2,0],rp(),P,true); } },
  pointer(e,P){ if(e.first){ this.tap={x:e.x,y:e.y}; return; } if(this.tap&&Math.hypot(e.x-this.tap.x,e.y-this.tap.y)>.01) this.tap=null; return GP.orbitPointer(e,P); },
  pointerUp(e,P){ if(!this.tap||!this.C0) return; const C=this.C0, x=(this.tap.x*2-1)*C.aspect, y=this.tap.y*2-1; this.tap=null;
    const rd=CV.nrm(CV.add(CV.add(CV.scl(C.cam.f,C.zoom),CV.scl(C.cam.r,x)),CV.scl(C.cam.u,y))); if(rd[1]>=-.01) return; const t=-C.eye[1]/rd[1], g=CV.add(C.eye,CV.scl(rd,t));
    const Pp=state.chroma_lightning.fx; this.strike(P&&P.mode==='Tesla point'?[0,2.2,0]:[g[0]+(Math.random()-.5)*2,Pp.height,g[2]+(Math.random()-.5)*2],g,Pp,true); },
  update(dt,t,P){ dt=Math.max(0,Math.min(dt,.1)); if(P.mode!=='Tap only'){ this.acc=(this.acc||0)+dt*P.rate; while(this.acc>=1){ this.acc-=1; this.spawn(P); } if(Math.random()<dt*P.rate) this.spawn(P); }
    for(const b of this.bolts){ b.age+=dt; b.next-=dt; if(b.strikes>0&&b.next<=0&&b.age<b.life){ b.segs=this.gen(b.a,b.b,P); b.strikes--; b.next=b.life/(P.restrike+1); b.flash=1; } b.flash=(b.flash||1)*Math.exp(-dt*12); }
    this.bolts=this.bolts.filter(b=>b.age<b.life);
    for(const s of this.sparks){ s.age+=dt; s.v[1]-=9.8*dt; s.p=CV.add(s.p,CV.scl(s.v,dt)); if(s.p[1]<0){ s.p[1]=0; s.v[1]*=-.35; s.v[0]*=.6; s.v[2]*=.6; } } this.sparks=this.sparks.filter(s=>s.age<s.life); },
  render(out,P,t){ const C=GP.camera(P,t,[0,1.5,0],45*Math.PI/180,out.w/out.h,.05,300); this.C0=C; GP.rt(this,out);
    /* light samples along live bolts for the ground */
    const LP=new Float32Array(96), LC=new Float32Array(96); let nl=0;
    for(const b of this.bolts){ if(nl>=24) break; const fade=Math.pow(1-b.age/b.life,1.5)*(.55+.45*Math.random())*(1+(b.flash||0)); for(const u of [1,.6,.25]){ if(nl>=24) break;
        const p=CV.add(b.a,CV.scl(CV.sub(b.b,b.a),u)); LP.set([p[0],Math.max(p[1],.25),p[2],fade*P.intensity*(u===1&&b.ground?2.2:1)],nl*4); const c=b.c[0].map((v,k)=>v+(b.c[1][k]-v)*u); LC.set([...c,1],nl*4); nl++; } }
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindVertexArray(quadVAO);
    use(this.p.bg,{uRo:C.eye,uF:C.cam.f,uR:C.cam.r,uU:C.cam.u,uAspect:C.aspect,uZoom:C.zoom,uHz:hex2lin(P.horizon),uSkyT:hex2lin(P.skyTop),uGround:hex2lin(P.ground),uSun:P.sun,uPoolI:P.poolI,uLP:{v4:LP},uLC:{v4:LC},uNL:{i:nl}}); gl.drawArrays(gl.TRIANGLES,0,3);
    /* ribbons */
    let n=0; const eye=C.eye, Pa=this.P, Na=this.N, Ca=this.C;
    const seg=(a,b,w,ca,cb,al,fl)=>{ if(n+6>this.cap) return; const d=CV.sub(b,a), mid=CV.scl(CV.add(a,b),.5), s=CV.nrm(CV.crs(d,CV.sub(eye,mid))); const sw=CV.scl(s,w);
      const A0=CV.sub(a,sw),A1=CV.add(a,sw),B0=CV.sub(b,sw),B1=CV.add(b,sw); const vs=[[A0,-1,ca,-1],[A1,1,ca,-1],[B1,1,cb,1],[A0,-1,ca,-1],[B1,1,cb,1],[B0,-1,cb,1]];
      for(const [p,u,c,v] of vs){ Pa.set(p,n*3); Na[n*3]=u; Na[n*3+1]=v; Na[n*3+2]=fl?2:1; Ca.set([c[0],c[1],c[2],al],n*4); n++; } };
    for(const b of this.bolts){ const life=1-b.age/b.life, fl=(.55+.45*Math.random())*Math.pow(life,.6)*(1+(b.flash||0)*.8)*P.intensity;
      for(const [a,q,w,it,t0,t1] of b.segs){ const ca=b.c[0].map((v,k)=>v+(b.c[1][k]-v)*t0), cb=b.c[0].map((v,k)=>v+(b.c[1][k]-v)*t1);
        seg(a,q,P.width*w*(.6+.4*it)*(1+.15*(1-t0)),ca,cb,fl*it); }
      if(b.ground){ const g=b.b, fs=.35+.4*Math.random(); seg([g[0],.02-fs*.5,g[2]],[g[0],.02+fs*1.1,g[2]],fs*1.2,b.c[1],b.c[1],fl*.9,true); } }
    for(const s of this.sparks){ const k=1-s.age/s.life, tail=CV.sub(s.p,CV.scl(s.v,.025)); seg(tail,s.p,.018,s.c,[1,1,1],k*2*P.intensity); }
    if(n){ this.m.set(this.m.pb,Pa.subarray(0,n*3)); this.m.set(this.m.nb,Na.subarray(0,n*3)); this.m.set(this.m.ab,Ca.subarray(0,n*4)); this.m.n=n;
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE); gl.disable(gl.CULL_FACE); use(this.p.b,{uVP:C.VP,uCore:P.core,uHalo:P.halo}); this.m.draw(gl.TRIANGLES); gl.disable(gl.BLEND); }
    this.nv=n; GP.finish(this,out); },
  hud(){ return `${this.bolts.length} bolts · ${this.sparks.length} sparks · ${((this.nv||0)/6)|0} glow segments`; },
  dispose(){ if(this._rt){ this._rt.dispose(); this._rt=null; } } };
