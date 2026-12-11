/* =====================================================================
   Rune Shield (glass shatter) — study of the user's golden shield clip. Cast: rune glyphs swirl around the
   staff tip with a star flare while a magic circle sweeps onto the ground. A gold glass dome with a curved
   lattice rises and petals drift inside. Then it shatters, which is where the effort goes:
   · the dome is cut into Voronoi shards with exact borders — each hemisphere triangle is duplicated into
     every shard whose cell it may touch, and the fragment shader keeps a fragment only if its rest position's
     nearest seed is that shard, so the pieces separate along clean curved cracks;
   · cracks light up first, spreading as a wave from the impact point;
   · each shard flies on the GPU (outward + away from the impact + up, light gravity, random spin about its
     own seed, slight shrink), delayed by its distance from the impact;
   · the glass body fades first, leaving glowing gold outlines that then burn away through a noise dissolve
     with hot edges, while glints spark off the pieces. Tap (or Shatter) to break it at any time.
   ===================================================================== */
const RS_SHARD_VS=`layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aS;
  uniform mat4 uVP; uniform vec3 uC,uImp; uniform float uR,uBreak,uGrav,uSpd,uSpin,uSpread;
  out vec3 vW,vN,vRest; flat out float vId; out float vTb;
  float h1(float n){ return fract(sin(n*127.1)*43758.5453); }
  mat3 rot(vec3 a,float t){ float c=cos(t),s=sin(t),k=1.-c; return mat3(c+a.x*a.x*k,a.y*a.x*k+a.z*s,a.z*a.x*k-a.y*s, a.x*a.y*k-a.z*s,c+a.y*a.y*k,a.z*a.y*k+a.x*s, a.x*a.z*k+a.y*s,a.y*a.z*k-a.x*s,c+a.z*a.z*k); }
  void main(){ vec3 sd=normalize(aS.xyz); float id=aS.w; vId=id; vRest=aP; float tb=0.;
    vec3 p=aP, n=aN;
    if(uBreak>=0.){ float delay=acos(clamp(dot(sd,uImp),-1.,1.))/3.14159*uSpread; tb=max(uBreak-delay,0.);
      vec3 ax=normalize(vec3(h1(id+1.),h1(id+2.),h1(id+3.))-.5); mat3 R=rot(ax,(2.+5.*h1(id+4.))*tb*uSpin);
      float sh=1.-.3*smoothstep(0.,1.6,tb); p=aS.xyz+R*(aP-aS.xyz)*sh; n=R*aN;
      vec3 v=sd*(1.2+1.3*h1(id+5.))+normalize(sd-uImp+1e-4)*.7+vec3(0.,.7+.9*h1(id+6.),0.); p+=(v*tb*uSpd+vec3(0.,-.5*uGrav*tb*tb,0.))/uR; }
    vTb=tb; vec3 w=uC+p*uR; vW=w; vN=n; gl_Position=uVP*vec4(w,1.); }`;
const RS_SHARD_FS=`in vec3 vW,vN,vRest; flat in float vId; in float vTb; out vec4 o;
  uniform sampler2D uSeeds; uniform int uNS; uniform vec3 uEye,uGold,uHot,uImp; uniform float uRise,uCrack,uBreak,uGlass,uEdgeI,uLat,uDisS,uI;
  void main(){ float d1=9.,d2=9.; int best=-1; for(int i=0;i<160;i++){ if(i>=uNS) break; vec3 s=texelFetch(uSeeds,ivec2(i,0),0).xyz; float d=distance(vRest,s); if(d<d1){ d2=d1; d1=d; best=i; } else if(d<d2) d2=d; }
    if(float(best)!=vId) discard;
    float el=asin(clamp(vRest.y,0.,1.)); if(vRest.y>uRise*1.04) discard; float lead=uRise<.999?exp(-pow((vRest.y-uRise*1.04)*30.,2.)):0.;
    float edge=d2-d1, tb=vTb; bool br=uBreak>=0.;
    /* crack wave: borders light up spreading from the impact before (and as) it breaks */
    float wave=br?1.:smoothstep(acos(clamp(dot(normalize(vRest),uImp),-1.,1.))/3.14159-.05,acos(clamp(dot(normalize(vRest),uImp),-1.,1.))/3.14159,uCrack*1.1);
    float crack=exp(-edge*90.)*wave;
    /* dissolve: glass first, then the outlines burn away */
    float n=noise(vRest*uDisS+vId*1.7)*.7+noise(vRest*uDisS*3.1)*.3; float dis=br?smoothstep(.55,2.,tb)*1.15:0.; if(n<dis-.05) discard; float burn=br&&dis>0.?exp(-pow((n-dis)*22.,2.)):0.;
    float glassA=br?1.-smoothstep(.05,.6,tb):1.; float outline=br?smoothstep(0.,.25,tb):0.;
    vec3 nn=normalize(vN); vec3 v=normalize(uEye-vW); if(dot(nn,v)<0.) nn=-nn; float fr=pow(1.-abs(dot(nn,v)),3.);
    float az=atan(vRest.z,vRest.x); float f1=sin(az*7.+el*5.5), f2=sin(az*7.-el*5.5); float lat=(exp(-f1*f1*120.)+exp(-f2*f2*120.))*.5; float dia=smoothstep(.22,.1,abs(f1)+abs(f2))*(1.-smoothstep(.1,0.,abs(f1)+abs(f2))*.6);
    vec3 L=normalize(vec3(-.4,.9,.5)); float sp=pow(max(dot(reflect(-v,nn),L),0.),70.); float streak=pow(max(dot(reflect(-v,nn),normalize(vec3(.6,.5,.6))),0.),18.)*.35;
    vec3 glass=uGold*(fr*.95+.025+(lat*.4+dia*.6)*uLat)+vec3(1.,.95,.85)*(sp*1.4+streak); if(!gl_FrontFacing) glass*=.4;
    vec3 edges=mix(uGold,uHot,.5)*(crack*(br?1.4:1.)*uEdgeI)+uGold*exp(-edge*40.)*outline*.9*uEdgeI+uHot*burn*1.8+uHot*lead*1.5;
    vec3 c=(glass*glassA*uGlass+edges)*uI; float a=.12*glassA*uGlass; o=vec4(c,a); }`;
const RS_RING_FS=`in vec3 vW; out vec4 o; uniform vec3 uGold,uHot; uniform float uR,uCast,uRingA,uI,uT;
  void main(){ vec2 p=vW.xz/uR; float r=length(p), a=atan(p.y,p.x), ang=fract((a/6.28318)+.25); float drawn=step(ang,uCast);
    float ring=exp(-pow((r-1.)*60.,2.))+exp(-pow((r-.92)*90.,2.))*.7+exp(-pow((r-.62)*110.,2.))*.4;
    float sym=0.; for(int k=0;k<8;k++){ float ak=float(k)*.7854; vec2 c=vec2(cos(ak),sin(ak))*.96; vec2 q=abs(p-c); sym+=smoothstep(.05,.035,q.x+q.y)*(1.-smoothstep(.025,.015,q.x+q.y)*.7); }
    float arcs=exp(-pow((r-.78)*70.,2.))*step(.5,fract(a*4./6.28318+uT*.05))*.6;
    float head=uCast<1.?exp(-pow((ang-uCast)*40.,2.))*exp(-pow((r-1.)*20.,2.))*3.:0.; float tail=uCast<1.?exp(-(uCast-ang)*8.)*drawn*exp(-pow((r-.98)*25.,2.))*1.5:0.;
    float pool=exp(-r*r*2.5)*.15;
    vec3 c=uGold*((ring+sym+arcs)*drawn+pool)*uRingA+uHot*(head+tail)*uRingA; o=vec4(c*uI,1.); }`;
const RS_BB_VS=`layout(location=0) in vec3 aP; layout(location=2) in vec4 aI; layout(location=3) in vec4 aJ; uniform mat4 uVP; uniform vec3 uCR,uCU; out vec2 vQ; flat out vec4 vJ;
  void main(){ float c=cos(aJ.w),s=sin(aJ.w); vec2 q=mat2(c,s,-s,c)*aP.xy; vQ=aP.xy; vJ=aJ; vec3 w=aI.xyz+(uCR*q.x+uCU*q.y)*aI.w; gl_Position=uVP*vec4(w,1.); }`;
const RS_BB_FS=`in vec2 vQ; flat in vec4 vJ; out vec4 o; uniform sampler2D uAtlas; uniform vec3 uGold,uHot;
  void main(){ float k=vJ.x, a=vJ.z; vec3 c;
    if(k<.5){ vec2 cell=vec2(mod(vJ.y,4.),floor(vJ.y/4.)); vec4 t=texture(uAtlas,(cell+vQ*.5+.5)/vec2(4.,2.)); c=mix(uGold,uHot,t.r*.6)*t.a*1.4; }
    else if(k<1.5){ float r=length(vQ); c=uHot*(exp(-r*r*14.)*2.+exp(-vQ.y*vQ.y*400.)*exp(-abs(vQ.x)*3.)+exp(-vQ.x*vQ.x*400.)*exp(-abs(vQ.y)*3.)); }
    else if(k<2.5){ float w=(1.-vQ.y*vQ.y)*.42; float m=smoothstep(w,w-.08,abs(vQ.x+sin(vQ.y*2.)*.12)); c=mix(uGold,uHot,.5+.5*vQ.y)*m*.9; }
    else { float r=length(vQ); c=uHot*(exp(-r*r*30.)*1.5+exp(-vQ.y*vQ.y*900.)*exp(-abs(vQ.x)*5.)+exp(-vQ.x*vQ.x*900.)*exp(-abs(vQ.y)*5.)); }
    o=vec4(c*a,1.); }`;
const RS_FIG_VS=`layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; uniform mat4 uVP; uniform vec3 uO; out vec3 vW,vN; void main(){ vW=aP+uO; vN=aN; gl_Position=uVP*vec4(vW,1.); }`;
const RS_FIG_FS=`in vec3 vW,vN; out vec4 o; uniform vec3 uEye,uGold,uBase; uniform float uGlow; void main(){ vec3 n=normalize(vN), v=normalize(uEye-vW); float fr=pow(1.-max(dot(n,v),0.),3.);
  o=vec4(uBase*(.35+.5*max(dot(n,normalize(vec3(-.4,.9,.5))),0.))+uGold*fr*uGlow*.5+uGold*uGlow*.05*max(-n.y,0.),length(vW-uEye)); }`;
const RS_BG=`uniform vec3 uTop,uBot; void main(){ vec2 q=vUv-.5; o=vec4(mix(uBot,uTop,vUv.y)*(1.-dot(q,q)*.9),1.); }`;
function rsGlyphAtlas(){ const c=document.createElement('canvas'); c.width=512; c.height=256; const g=c.getContext('2d'), r=RZ.rng(5); g.strokeStyle='#fff'; g.lineCap='round'; g.lineJoin='round'; g.lineWidth=11;
  const shapes=[[[[.3,.85],[.5,.15],[.7,.85]],[[.38,.6],[.62,.6]]],[[[.35,.15],[.35,.85]],[[.35,.5],[.68,.18]],[[.35,.5],[.68,.85]]],[[[.5,.12],[.5,.88]],[[.5,.3],[.75,.15]],[[.5,.3],[.25,.15]]],[[[.3,.2],[.7,.2],[.3,.8],[.7,.8]]],
    [[[.5,.12],[.85,.5],[.5,.88],[.15,.5],[.5,.12]]],[[[.35,.15],[.35,.85]],[[.35,.2],[.7,.4],[.35,.6]]],[[[.25,.85],[.5,.15],[.75,.85]],[[.5,.15],[.5,.85]]],[[[.3,.15],[.7,.85]],[[.7,.15],[.3,.85]],[[.5,.15],[.5,.85]]]];
  shapes.forEach((sh,i)=>{ const ox=(i%4)*128, oy=Math.floor(i/4)*128; for(const pl of sh){ g.beginPath(); pl.forEach(([x,y],j)=>{ const X=ox+12+x*104, Y=oy+12+y*104; j?g.lineTo(X,Y):g.moveTo(X,Y); }); g.stroke(); } }); return c; }
const RuneShield={ id:'rune_shield', name:'Rune Shield (glass shatter)', tag:'rune cast · gold glass dome · Voronoi shard shatter · outline burn-away',
  blurb:'A golden rune shield. Runes swirl round the caster\'s staff as a magic circle sweeps onto the ground, and a gold glass dome with a curved lattice rises over them while petals drift inside. Then it shatters: cracks race across the glass from the point of impact, the dome splits into clean Voronoi shards that fly, spin and tumble outward in a wave, the glass fades to glowing gold outlines, and those outlines burn away into glints. Tap or press Shatter to break it at any time; drag to orbit.',
  schema:{
    Sequence:{ anim:{v:'Loop',options:['Loop','Hold until tapped'],label:'Mode'}, speed:[1,.2,3,.05,'Speed'], holdTime:[3.2,.5,10,.1,'Hold time (s)'] },
    Shatter:{ shards:{v:70,min:12,max:150,step:1,rebuild:1,label:'Shard count'}, spread:[.45,0,1.5,.01,'Crack wave delay'], flySpeed:[.9,0,3,.05,'Fly speed'], spin:[1,0,3,.05,'Spin'], gravity:[1.2,0,6,.05,'Gravity'],
      burnScale:[5,1,15,.1,'Burn-away scale'], edgeI:[1,0,3,.05,'Crack & outline glow'], glints:{v:24,min:0,max:60,step:1,label:'Glints'},
      _note:'Shards break in a wave from the impact point (Crack wave delay). The glass fades first, leaving gold outlines that then burn away (Burn-away scale sets the size of the holes).' },
    Dome:{ radius:[1.4,.7,2.5,.01,'Radius'], glass:[1,0,2,.05,'Glass'], lattice:[1,0,2,.05,'Lattice'], petals:{v:14,min:0,max:40,step:1,label:'Petals'}, runes:{v:16,min:0,max:40,step:1,label:'Runes'},
      gold:'#ffc35a', hot:'#fff2d0', intensity:[1,0,3,.05,'Intensity'] },
    Scene:{ bgTop:'#2b2a2c', bgBottom:'#201f20', figure:{v:true,label:'Caster'} },
    Camera:RZ.look({d:6.2,h:2.6,o:0,a:0,dMin:2,dMax:20}) },
  postDefaults:{bloom:.9,bloomThresh:.8,vignette:.3,grain:.012},
  presets:{ 'Rune shield':{}, 'Hold & tap to shatter':{anim:'Hold until tapped'}, 'Fine glass':{shards:140,spread:.6,burnScale:8}, 'Chunky shards':{shards:24,spin:.6,gravity:2.5}, 'Slow motion shatter':{speed:.35},
    'Arcane blue':{gold:'#5aa8ff',hot:'#e0f0ff'}, 'Blood ward':{gold:'#ff4a3a',hot:'#ffe0d0'}, 'Emerald ward':{gold:'#3aff9a',hot:'#e8fff2'} },
  buttons:[['💥 Shatter',()=>{ if(cur&&cur.id==='rune_shield') cur.shatter(); },'pri'],['Recast',()=>{ if(cur&&cur.id==='rune_shield') cur.recast(); }]],
  init(){ this.p={ s:RZ.prog(RS_SHARD_VS,RS_SHARD_FS), ring:RZ.prog(GC_FLOOR_VS,RS_RING_FS), bb:RZ.prog(RS_BB_VS,RS_BB_FS), fig:RZ.prog(RS_FIG_VS,RS_FIG_FS), bg:frag(RS_BG) };
    this.ringQ=RZ.vao({P:new Float32Array([-3,0,-3,3,0,-3,3,0,3,-3,0,-3,3,0,3,-3,0,3])}); this.bbV=RZ.vao({P:new Float32Array([-1,-1,0,1,-1,0,-1,1,0,1,1,0]),inst:[[2,4],[3,4]]});
    this.atlas=RZ.canvasTex(rsGlyphAtlas()); this.bbData=new Float32Array(256*8);
    const body=RZ.latheClosed((()=>{ const R=.2,Lh=.42,pr=[]; for(let i=0;i<=6;i++){ const a=-Math.PI/2+i/6*Math.PI/2; pr.push([i===0?0:Math.cos(a)*R,-Lh+Math.sin(a)*R]); } for(let i=0;i<=6;i++){ const a=i/6*Math.PI/2; pr.push([i===6?0:Math.cos(a)*R,Lh+Math.sin(a)*R]); } return pr; })(),20);
    const M={P:[],N:[],A:[],I:[]}; const add=(m,o)=>{ const b=M.P.length/3, N=RZ.smoothNormals(m.P,m.I,new Float32Array(m.P.length)); for(let i=0;i<m.P.length;i+=3){ M.P.push(m.P[i]+o[0],m.P[i+1]+o[1],m.P[i+2]+o[2]); M.N.push(N[i],N[i+1],N[i+2]); M.A.push(0); } m.I.forEach(i=>M.I.push(i+b)); };
    add(body,[0,.62,0]); const head=RZ.latheClosed(Array.from({length:9},(_,i)=>{ const t=-Math.PI/2+i/8*Math.PI; return [i===0||i===8?0:Math.cos(t)*.15,Math.sin(t)*.15]; }),16); add(head,[0,1.38,0]);
    RZ.addLathe(M,[.32,1.0,.05],[[0,-1],[.025,-1],[.025,.95],[0,.95]],10,0,false); this.fig=RZ.vao({P:new Float32Array(M.P),N:new Float32Array(M.N),I:M.I}); this.tipPos=[.32,1.97,.05]; this.tl=0; this.breakAt=null; this.imp=[0,.5,.86]; },
  build(P){ if(this.dome){ this.dome.dispose(); this.seedTex.dispose(); }
    const N=P.shards|0, r=RZ.rng(21), seeds=[]; const ga=Math.PI*(3-Math.sqrt(5));
    for(let i=0;i<N;i++){ const y=Math.pow((i+.5)/N,.85), rr=Math.sqrt(1-y*y), th=i*ga+(r()-.5)*.6; seeds.push(V3.nrm([Math.cos(th)*rr,Math.max(.02,y+(r()-.5)*.08),Math.sin(th)*rr])); }
    this.seeds=seeds; const st=new Float32Array(N*4); seeds.forEach((s,i)=>st.set([...s,0],i*4)); this.seedTex=FXR.rawTex(N,1); gl.bindTexture(gl.TEXTURE_2D,this.seedTex.tex); gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,N,1,gl.RGBA,gl.FLOAT,st);
    const RN=26, SG=84, V=(j,i)=>{ const el=j/RN*Math.PI/2, az=i/SG*Math.PI*2; return [Math.cos(el)*Math.cos(az),Math.sin(el),Math.cos(el)*Math.sin(az)]; };
    const P3=[],N3=[],A=[]; const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
    const tri=(a,b,c)=>{ const cen=[(a[0]+b[0]+c[0])/3,(a[1]+b[1]+c[1])/3,(a[2]+b[2]+c[2])/3], rad=Math.max(dist(a,cen),dist(b,cen),dist(c,cen)); let dmin=9; for(const s of seeds) dmin=Math.min(dmin,dist(s,cen));
      seeds.forEach((s,k)=>{ if(dist(s,cen)<=dmin+2.2*rad+.002){ for(const v of [a,b,c]){ P3.push(...v); N3.push(...v); A.push(...s,k); } } }); };
    for(let j=0;j<RN;j++) for(let i=0;i<SG;i++){ const a=V(j,i),b=V(j,i+1),c=V(j+1,i+1),d=V(j+1,i); tri(a,b,c); if(j<RN-1) tri(a,c,d); else tri(a,c,d); }
    this.dome=RZ.vao({P:new Float32Array(P3),N:new Float32Array(N3),A:new Float32Array(A),aN:4}); this.tris=P3.length/9; },
  shatter(){ if(this.breakAt!=null) return; if(this.tl<2.9) this.tl=2.9; this.breakAt=this.tl; const a=(Math.random()-.5)*1.6+(this.camYaw||0); this.imp=V3.nrm([Math.sin(a),.35+Math.random()*.4,Math.cos(a)]); },
  recast(){ this.tl=0; this.breakAt=null; },
  update(dt,t,P){ if(!this.dome) this.build(P); dt=Math.max(0,Math.min(dt,.1))*P.speed; this.tl+=dt; this.tt=(this.tt||0)+dt;
    if(P.anim==='Loop'&&this.breakAt==null&&this.tl>2.9+P.holdTime) this.shatter();
    if(this.breakAt!=null&&this.tl>this.breakAt+4.4){ if(P.anim==='Loop'||this.tl>this.breakAt+5.6) this.recast(); } },
  render(out,P,t){ if(!this.dome) this.build(P); const C=GP.camera(P,t,[0,.85,0],40*Math.PI/180,out.w/out.h,.05,200); this.camYaw=Math.atan2(C.eye[0],C.eye[2]); GP.rt(this,out);
    const tl=this.tl, cast=Math.min(1,Math.max(0,(tl-.2)/1.6)), rise=Math.min(1,Math.max(0,(tl-2.2)/.7)), rise3=1-Math.pow(1-rise,3);
    const bAt=this.breakAt, crack=bAt==null?0:Math.min(1,(tl-bAt)/.3), brk=bAt==null||tl<bAt+.3?-1:tl-bAt-.3, ringA=bAt==null?1:Math.max(0,1-(tl-bAt-1.6)/1.5), R=P.radius, gold=hex2lin(P.gold), hot=hex2lin(P.hot);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindVertexArray(quadVAO); use(this.p.bg,{uTop:hex2lin(P.bgTop),uBot:hex2lin(P.bgBottom)}); gl.drawArrays(gl.TRIANGLES,0,3);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.clear(gl.DEPTH_BUFFER_BIT); gl.depthMask(true);
    const domeGlow=rise3*(bAt==null?1:Math.max(0,1-(tl-bAt)/1.2)), tipGlow=Math.max(0,1-Math.abs(tl-1.9)/.9);
    if(P.figure){ use(this.p.fig,{uVP:C.VP,uO:[0,0,0],uEye:C.eye,uGold:gold,uBase:[.05,.05,.055],uGlow:domeGlow*P.intensity+tipGlow}); this.fig.draw(); }
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE); gl.depthMask(false);
    if(cast>0&&ringA>0){ use(this.p.ring,{uVP:C.VP,uGold:gold,uHot:hot,uR:R*1.05,uCast:cast,uRingA:ringA,uI:P.intensity,uT:this.tt}); gl.bindVertexArray(this.ringQ.vao); gl.drawArrays(gl.TRIANGLES,0,6); }
    if(rise>0&&(brk<0||brk<3.2)){ gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.CULL_FACE);
      use(this.p.s,{uVP:C.VP,uC:[0,0,0],uImp:this.imp,uR:R,uBreak:brk,uGrav:P.gravity,uSpd:P.flySpeed,uSpin:P.spin,uSpread:P.spread,uSeeds:{tex:this.seedTex.tex},uNS:{i:P.shards|0},uEye:C.eye,uGold:gold,uHot:hot,
        uRise:rise3,uCrack:crack,uGlass:P.glass,uEdgeI:P.edgeI,uLat:P.lattice,uDisS:P.burnScale,uI:P.intensity}); this.dome.draw(gl.TRIANGLES); }
    /* billboards: runes, staff flare, petals, glints */
    gl.blendFunc(gl.ONE,gl.ONE); const B=this.bbData; let n=0; const put=(p,s,k,g,a,rot)=>{ if(n>=256||a<=.003) return; B.set([p[0],p[1],p[2],s,k,g,a,rot],n*8); n++; }; const tip=P.figure?this.tipPos:[0,1.9,0];
    if(tl<3.2) for(let i=0;i<P.runes;i++){ const h=(i*.618)%1, ph=tl*.9+h*6.283, life=Math.min(1,tl/.4)*Math.max(0,1-(tl-2.2)/1); const rr=.35+.6*h+Math.max(0,tl-1.6)*.8, y=tip[1]-.1+Math.sin(ph*1.3+i)*.25+h*.3;
      put([tip[0]+Math.cos(ph)*rr,y,tip[2]+Math.sin(ph)*rr],.12+.05*h,0,i%8,life*.9,Math.sin(ph+i)*.4); }
    put(tip,.55*(.3+tipGlow),1,0,tipGlow*1.4+(cast>0&&cast<1?.25:0),tl*.5);
    if(rise>.5&&bAt==null) for(let i=0;i<P.petals;i++){ const h=(i*.381)%1, ph=this.tt*(.25+.2*h)+h*6.283, rr=R*(.3+.5*h), y=R*(.15+.55*((h*3.7+this.tt*.05)%1));
      put([Math.cos(ph)*rr,y,Math.sin(ph)*rr],.11+.06*h,2,0,(rise-.5)*2*.8*Math.min(1,y/(R*.2)),ph*1.7); }
    if(brk>0) for(let i=0;i<P.glints;i++){ const k=(i*7)%this.seeds.length, sd=this.seeds[k], h=x=>{ const s=Math.sin(x*127.1)*43758.5453; return s-Math.floor(s); };
      const delay=Math.acos(Math.max(-1,Math.min(1,V3.dot(sd,this.imp))))/Math.PI*P.spread, tb=Math.max(0,brk-delay); if(tb<=0||tb>2.4) continue;
      const aw=V3.nrm(V3.sub(sd,this.imp).map(v=>v+1e-4)), v=[sd[0]*(1.2+1.3*h(k+5))+aw[0]*.7,sd[1]*(1.2+1.3*h(k+5))+aw[1]*.7+.7+.9*h(k+6),sd[2]*(1.2+1.3*h(k+5))+aw[2]*.7];
      const p=[sd[0]*R+v[0]*tb*P.flySpeed,sd[1]*R+v[1]*tb*P.flySpeed-.5*P.gravity*tb*tb,sd[2]*R+v[2]*tb*P.flySpeed]; const tw=.5+.5*Math.sin(tb*20+i);
      put(p,.18*tw,3,0,Math.max(0,1-tb/2.4)*tw*1.2,tb*3); }
    if(n){ this.bbV.inst(B.subarray(0,n*8)); use(this.p.bb,{uVP:C.VP,uCR:C.cam.r,uCU:C.cam.u,uAtlas:{tex:this.atlas.tex},uGold:gold,uHot:hot}); gl.bindVertexArray(this.bbV.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,n); }
    gl.disable(gl.BLEND); gl.depthMask(true); GP.finish(this,out); },
  pointer(e,P){ if(e.first){ this.tap={x:e.x,y:e.y}; return; } if(this.tap&&Math.hypot(e.x-this.tap.x,e.y-this.tap.y)>.01) this.tap=null; return GP.orbitPointer(e,P); },
  pointerUp(){ if(this.tap){ this.tap=null; if(this.breakAt==null) this.shatter(); else this.recast(); } },
  hud(){ const ph=this.breakAt!=null?'shattering':this.tl<2.2?'casting':this.tl<2.9?'raising':'holding'; return `${ph} · ${this.seeds?this.seeds.length:0} shards · ${this.tris||0} dome triangles`; },
  dispose(){ if(this._rt){ this._rt.dispose(); this._rt=null; } if(this.dome){ this.dome.dispose(); this.seedTex.dispose(); this.dome=null; } } };
