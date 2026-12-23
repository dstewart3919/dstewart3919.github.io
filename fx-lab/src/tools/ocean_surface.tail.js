/* ---- the quadtree mesh: ranges double per level; the last 30% of each range morphs onto the next coarser lattice ---- */
const OCEAN_LEVELS=12, OCEAN_R0=16, OCEAN_LEAF=4, OCEAN_MAXI=8192;
/* grid cells per patch side and the reflection trace [steps, refine steps, reach in m, blur passes] by tier (the demo's low / medium / high / ultra) */
const OCEAN_QUAL={'Extra Low':{M:16,ssr:[8,5,300,0]},'Low':{M:16,ssr:[8,5,300,0]},'Medium':{M:16,ssr:[10,5,500,0]},'High':{M:24,ssr:[18,5,800,1]},'Extra High':{M:32,ssr:[26,5,1200,1]},'Super':{M:32,ssr:[26,5,1200,1]}};
class OceanSurface extends PESystem {
  static key='ocean'; static needs=['sea','boat','wake','tiers']; static uses=['waterState'];
  constructor(){ super('water.ocean',{label:'Water: ocean surface',file:'ocean_surface.js',groups:['Ocean'],isOn:P=>P.seaModel===GE_SEAS[1]});
    Object.assign(this,{prog:null,failed:'',vao:null,gridVbo:null,gridIbo:null,instVbo:null,gridM:0,gridCount:0,count:0,frame:0,drawn:false,
      inst:new Float32Array(OCEAN_MAXI*4),inst2:new Float32Array(OCEAN_MAXI*4),key:new Float32Array(OCEAN_MAXI),ord:new Uint32Array(OCEAN_MAXI),
      bedP:null,bedFailed:'',animeK:0,ranges:Array.from({length:OCEAN_LEVELS},(_,l)=>OCEAN_R0*2**l),morph:new Float32Array(OCEAN_LEVELS*4),blur:null,pl:[],cam:[0,0,0],margin:4,bendR:0,boatInv:new Float32Array(16),dummy:null});
    this.ranges.forEach((r,l)=>{ this.morph[l*4]=r*.7; this.morph[l*4+1]=r*.95; }); }
  init(R){ this.R=R; Predator.freshIf('water.ocean',()=>{ OcSurf.frame=0; OcSurf.animeK=R.engine.curP&&R.engine.curP.anime?1:0; });
    Predator.step('water.ocean','the anime look fades over in 0.4 s',function(dt,t,P){ OcSurf.animeK=clamp(OcSurf.animeK+(P.anime&&P.seaModel===GE_SEAS[1]?dt:-dt)*2.5,0,1); },99);
    R.commands.on('ocean.anime',on=>GE.set({anime:on!==false&&on!=='off'&&on!==0}),'ocean.anime on|off: the sea demo\'s anime look'); R.commands.on('ocean',()=>this.report(),'the ocean surface\'s numbers');
    GE.ocean=()=>OcSurf.report(); }
  /* the range the mesh covers: past it the planet pass paints the sea */
  get reach(){ return this.ranges[OCEAN_LEVELS-1]*.9; }
  active(P){ const s=this.R.sea.sim; return !!(P.seaModel===GE_SEAS[1]&&s&&s.SP&&P.onWater!==false&&!this.failed&&!(this.R.waterState&&this.R.waterState.whole(P))); }
  /* one patch: (M/2+1)^2 points; every instance is a quarter node */
  grid(M){ const q=M/2, v=[], idx=[]; for(let j=0;j<=q;j++) for(let i=0;i<=q;i++) v.push(i,j);
    for(let j=0;j<q;j++) for(let i=0;i<q;i++){ const a=j*(q+1)+i, b=a+1, c=a+q+1, d=c+1; idx.push(a,c,b,b,c,d); }
    if(!this.vao){ this.vao=gl.createVertexArray(); this.gridVbo=gl.createBuffer(); this.gridIbo=gl.createBuffer(); this.instVbo=gl.createBuffer(); }
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER,this.gridVbo); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(v),gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
    gl.bindBuffer(gl.ARRAY_BUFFER,this.instVbo); gl.bufferData(gl.ARRAY_BUFFER,this.inst.byteLength,gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1,4,gl.FLOAT,false,0,0); gl.vertexAttribDivisor(1,1);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,this.gridIbo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(idx),gl.STATIC_DRAW);
    gl.bindVertexArray(null); this.gridM=M; this.gridCount=idx.length; }
  /* is the box (a node's square, +-m in height and to the sides) in view? It is tested as a sphere round its centre, placed on the planet the way the vertex shader places it */
  seen(x,z,s){ const m=this.margin, R=this.bendR; let cx=x+s*.5, cy=0, cz=z+s*.5; const rad=s*.7072+m*1.75;
    if(R>0){ const d=Math.hypot(cx,cz); if(d>1e-4){ const th=d/R, hf=Math.sin(th*.5), k=R*Math.sin(th)/d; cy=-2*R*hf*hf; cx*=k; cz*=k; } }
    for(const p of this.pl) if(p[0]*cx+p[1]*cy+p[2]*cz+p[3]<-rad) return false; return true; }
  d2(x,z,s){ const c=this.cam, dx=Math.max(x-c[0],0,c[0]-(x+s)), dz=Math.max(z-c[2],0,c[2]-(z+s)); return dx*dx+dz*dz+c[1]*c[1]; }
  addQ(x,z,s,l){ if(this.count>=OCEAN_MAXI||!this.seen(x,z,s)) return; const o=this.count*4, I=this.inst; I[o]=x; I[o+1]=z; I[o+2]=s/(this.gridM/2); I[o+3]=l; this.count++; }
  addN(x,z,s,l){ const h=s/2; this.addQ(x,z,h,l); this.addQ(x+h,z,h,l); this.addQ(x,z+h,h,l); this.addQ(x+h,z+h,h,l); }
  node(x,z,s,l){ const r=this.ranges[l]; if(this.d2(x,z,s)>r*r) return false; if(!this.seen(x,z,s)) return true;
    if(l===0){ this.addN(x,z,s,0); return true; } const rn=this.ranges[l-1]; if(this.d2(x,z,s)>rn*rn){ this.addN(x,z,s,l); return true; }
    const h=s/2; if(!this.node(x,z,h,l-1)) this.addQ(x,z,h,l); if(!this.node(x+h,z,h,l-1)) this.addQ(x+h,z,h,l); if(!this.node(x,z+h,h,l-1)) this.addQ(x,z+h,h,l); if(!this.node(x+h,z+h,h,l-1)) this.addQ(x+h,z+h,h,l); return true; }
  /* pick this frame's patches, near to far (so the depth test rejects water hidden behind nearer waves before it is shaded) */
  select(cam,VP,bendR,margin){ this.cam=cam; this.margin=margin; this.bendR=bendR; this.count=0; const m=VP, pl=this.pl; pl.length=0;
    for(const [a,sg] of [[0,1],[0,-1],[1,1],[1,-1],[2,1],[2,-1]]){ const p=[m[3]+sg*m[a],m[7]+sg*m[4+a],m[11]+sg*m[8+a],m[15]+sg*m[12+a]], n=Math.hypot(p[0],p[1],p[2])||1; pl.push(p.map(v=>v/n)); }
    const top=OCEAN_LEVELS-1, S0=OCEAN_LEAF*2**top, R=this.ranges[top], x0=Math.floor((cam[0]-R)/S0)*S0, z0=Math.floor((cam[2]-R)/S0)*S0;
    for(let x=x0;x<cam[0]+R;x+=S0) for(let z=z0;z<cam[2]+R;z+=S0) this.node(x,z,S0,top);
    const I=this.inst, K=this.key, n=this.count, q=this.gridM*.25; for(let i=0;i<n;i++){ const x=I[i*4]+I[i*4+2]*q-cam[0], z=I[i*4+1]+I[i*4+2]*q-cam[2]; K[i]=x*x+z*z; this.ord[i]=i; }
    const ord=this.ord.subarray(0,n).sort((a,b)=>K[a]-K[b]); for(let i=0;i<n;i++) this.inst2.set(I.subarray(ord[i]*4,ord[i]*4+4),i*4);
    gl.bindBuffer(gl.ARRAY_BUFFER,this.instVbo); gl.bufferSubData(gl.ARRAY_BUFFER,0,this.inst2,0,n*4); }
  /* a half-size copy of the scene with its mip chain: what the water shows blurred (rough reflections, depth blur in the refraction) */
  blurOf(g,w,h){ const bw=Math.max(w>>1,2), bh=Math.max(h>>1,2); let B=this.blur;
    if(!B||B.w!==bw||B.h!==bh){ if(B){ gl.deleteTexture(B.tex); gl.deleteFramebuffer(B.fb); } const tex=gl.createTexture(), fb=gl.createFramebuffer(), lv=Math.floor(Math.log2(Math.max(bw,bh)))+1;
      gl.bindTexture(gl.TEXTURE_2D,tex); gl.texStorage2D(gl.TEXTURE_2D,lv,EXT_CBF?gl.RGBA16F:gl.RGBA8,bw,bh); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER,fb); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0); gl.bindFramebuffer(gl.FRAMEBUFFER,null); B=this.blur={tex,fb,w:bw,h:bh}; }
    gl.disable(gl.DEPTH_TEST); pass(PP.blit,{uSrc:g.T[0]},B); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,B.tex); gl.generateMipmap(gl.TEXTURE_2D); return B; }
  /* The light in and under the water, as the demo derives it from the sun and the sky (its computeLight). The demo's sun colour is an irradiance (its matt surfaces
     divide by pi); this engine's is already divided, so the demo's shader is handed sun * pi. The u* names are the engine's under-water set, which every shader reads. */
  light(L,sunC,ambS){ const sun=[sunC[0]*Math.PI,sunC[1]*Math.PI,sunC[2]*Math.PI], el=Math.max(L[1],.02), ce=Math.sqrt(Math.max(1-L[1]*L[1],0)), st=ce/1.333, ct=Math.sqrt(1-st*st), hl=Math.hypot(L[0],L[2])||1, tint=[.009,.075,.12];
    return {uOcOn:1,uAnime:this.animeK,sun,uUWc:[0,1,2].map(c=>(sun[c]*el*.5+ambS[c]*1.2)*tint[c]),uUWs:[.3,.056,.043],uUWr:[L[0]/hl*st,ct,L[2]/hl*st]}; }
  /* drawn by the water pass into the frame the rest of the water is drawn into (host.fin, which shares the scene's depth) */
  draw(host,X){ const {P,w,h,VP,V,fin,U,g,eye,zoom,aspect,PN,L,sunC,ambS}=X, sea=this.R.sea, O=sea.sim, SP=O.SP, boat=this.R.boat; this.drawn=false;
    if(!this.prog&&!this.failed){ try{ this.prog=geProgram(geOceanFs(OCEAN_FS()),geOceanVs(OCEAN_VS)); }catch(e){ this.failed=String(e&&e.message||e).slice(0,600); if(typeof PELog!=='undefined') PELog.add('ocean surface shader',this.failed); } }
    if(!this.prog) return;
    const Q=OCEAN_QUAL[this.R.tiers.now]||OCEAN_QUAL.Medium; if(Q.M!==this.gridM) this.grid(Q.M);
    const B=this.blurOf(g,w,h); this.select(eye,VP,X.Rp||0,1.3*SP.Hs+2); if(!this.count) return;
    if(!this.dummy){ this.dummy=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,this.dummy); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4)); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST); }
    /* the camera as the screen sees it (on the planet when there is one): the shader's screen-space work happens there */
    const camB=PN?PN.eyeB:eye, rt=[V[0],V[4],V[8]], up=[V[1],V[5],V[9]], fw=[-V[2],-V[6],-V[10]];
    const LU=this.light(L,sunC,ambS);
    const wa=(P.wind||0)*Math.PI/180, on=boat&&boat.on&&boat.ready&&P.onBoat!==false, M=boat&&boat.M, I=this.boatInv;
    if(on){ /* a rigid transform: the inverse is the transposed rotation and the turned-back offset */ I[0]=M[0]; I[1]=M[4]; I[2]=M[8]; I[3]=0; I[4]=M[1]; I[5]=M[5]; I[6]=M[9]; I[7]=0; I[8]=M[2]; I[9]=M[6]; I[10]=M[10]; I[11]=0;
      I[12]=-(M[0]*M[12]+M[1]*M[13]+M[2]*M[14]); I[13]=-(M[4]*M[12]+M[5]*M[13]+M[6]*M[14]); I[14]=-(M[8]*M[12]+M[9]*M[13]+M[10]*M[14]); I[15]=1; }
    const wk=this.R.wake.uniforms();
    target(host.fin); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LESS); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
    geUse(this.prog,{...U,ocVP:VP,ocCam:eye,ocCamB:camB,ocRight:rt,ocUp:up,ocFwd:fw,ocTan:[aspect/zoom,1/zoom],ocNear:.3,ocFar:6.2e4,ocTime:O.t,ocInvRes:[1/w,1/h],ocRes:[w,h],
      ocSunDir:L,ocSunColor:LU.sun,ocAmb:ambS,ocSunRefr:LU.uUWr,ocSigmaT:LU.uUWs,ocUwCol:LU.uUWc,ocDeep:[.0016,.0145,.03],ocSSS:[.022,.1,.08],
      ocL:[...GO_LC,O.N],ocDisp:{tex:O.disp[O.cur],arr:1},ocDeriv:{tex:O.deriv,arr:1},ocOpaque:g.T[0],ocOpaqueBlur:{tex:B.tex},ocWakeTex:{tex:wk?wk.tex:this.dummy},ocWakeRect:wk?wk.rect:[0,0,1,0],
      ocWindDir:[Math.cos(wa),Math.sin(wa)],ocSea:SP.B/12,ocHs:SP.Hs,ocSlopeVar:[SP.sv[0]*SP.amp[0]**2,SP.sv[1]*SP.amp[1]**2,SP.sv[2],0],ocFoamW:.2,ocLens:.9,ocSsr:Q.ssr,ocJit:(this.frame*.6180339887)%1,
      ocT:U.uT,ocW:U.uW,ocS:U.uS,ocBoatInv:I,ocBoatOn:on?1:0,ocAnime:this.animeK,ocMorph:{v4:this.morph},ocReach:this.reach});
    const bl=this.prog.u.ocBeamA||this.prog.u['ocBeamA[0]']; if(bl&&boat) gl.uniform1fv(bl,boat.beam);
    RF_bindOceanSky(host,X,this.prog);
    gl.bindVertexArray(this.vao); gl.drawElementsInstanced(gl.TRIANGLES,this.gridCount,gl.UNSIGNED_SHORT,0,this.count); gl.bindVertexArray(null);
    this.frame++; this.drawn=true; if(X.F) X.F.draws=(X.F.draws||0)+1; }
  /* drawn by the water pass into the scene buffer before the water reads it */
  bed(host,X){ if(!this.bedP&&!this.bedFailed){ try{ this.bedP=geProgram(OCEAN_BED_FS(),OCEAN_BED_VS); }catch(e){ this.bedFailed=String(e&&e.message||e).slice(0,600); if(typeof PELog!=='undefined') PELog.add('sea bed shader',this.bedFailed); } }
    if(!this.bedP) return; const {g,U,VP,eye,zoom,aspect,cam}=X; target(g); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LESS); gl.disable(gl.BLEND);
    geUse(this.bedP,{...U,uVP:VP,uEye:eye,uCf:cam.f,uCr:cam.r,uCu:cam.u,uZA:[zoom,aspect]}); gl.bindVertexArray(emptyVAO); gl.drawArrays(gl.TRIANGLES,0,3); gl.bindVertexArray(quadVAO); gl.disable(gl.DEPTH_TEST); }   /* the water pass's copy of the scene runs with the depth test off */
  report(){ return {on:this.drawn,bed:!!this.bedP,patches:this.count,triangles:this.count*this.gridCount/3,cells:this.gridM,failed:this.failed,reach:this.reach}; }
}
/* The sea bed past the map's edge (the map's own bed is the terrain): a full-screen pass that finds where each downward ray meets a bed that carries the map's edge depth
   on and slopes down to 50 m (as the demo's bed does) over 0.7 map widths, lit as the demo lights its sand: the sun dimmed by the water it came through and focused
   by the waves, sky light fading with depth, ripples, grain and weed near the camera. It writes its distance and depth, so the ocean refracts it like any bed. */
const OCEAN_BED_VS=`#version 300 es
out vec2 vUv; void main(){ vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2)); vUv=p; gl_Position=vec4(p*2.-1.,0.,1.); }`;
const OCEAN_BED_FS=()=>GE_HEAD+`in vec2 vUv; layout(location=0) out vec4 o0; ${GE_COMMON} ${GE_WAVES} ${GE_CAUS} ${GE_FIELD_GLSL} ${GE_BEND}
  uniform sampler2D uT; uniform mat4 uVP; uniform vec3 uCf,uCr,uCu; uniform vec2 uZA;
  float bedD(vec2 q){ vec2 uv=clamp(q/uS+.5,.002,.998); float d0=max(-textureLod(uT,uv,0.).r,.5), o=max(abs(q.x),abs(q.y))-uS*.5; return mix(d0,max(d0,50.),smoothstep(0.,uS*.7,o)); }
  void main(){ vec3 rd=normalize(uCf*uZA.x+uCr*(vUv.x*2.-1.)*uZA.y+uCu*(vUv.y*2.-1.)); if(rd.y>-.002) discard;
    float t=(uEye.y+bedD(uEye.xz))/(-rd.y); for(int i=0;i<3;i++){ vec3 q=uEye+rd*t; t=(uEye.y+bedD(q.xz))/(-rd.y); }
    vec3 p=uEye+rd*t; float o=max(abs(p.x),abs(p.z))-uS*.5; if(t<=0.||o<-8.||o>uS*2.) discard;
    vec4 cp=uVP*vec4(geBend(p),1.); gl_FragDepth=clamp(cp.z/cp.w*.5+.5,0.,1.);
    float depth=max(-p.y,0.), dw=smoothstep(-30.,-18.,p.y)*(1.-smoothstep(150.,400.,t)); vec3 alb=vec3(.64,.57,.44)*.79, n=vec3(0.,1.,0.);
    if(dw>.01){ float ph=dot(p.xz,vec2(1.3,.45))*1.9+noise(vec3(p.xz*.35,1.7))*5., rip=sin(ph)*.6+sin(ph*2.+1.3)*.25;
      vec3 a2=vec3(.64,.57,.44)*(.65+.35*fbm(vec3(p.xz*.08,3.1),3))*(.85+.3*noise(vec3(p.xz*3.,5.2))); float weed=smoothstep(.6,.75,fbm(vec3(p.xz*.05,7.3),3));
      a2=mix(a2,vec3(.12,.16,.08),weed*.7); alb=mix(alb,a2,dw); n=normalize(n+vec3(1.3,0.,.45)*rip*.14*dw); }
    float sy=max(uUWr.y,.2); vec3 att=exp(-uUWs*depth/sy), c=vec3(1.);
#ifdef GE_FFTSEA
    c=mix(vec3(1.),(uCN.x>.5?geCausN(p.xz+uUWr.xz*(depth/sy),depth,sy,t):geCaus(p.xz+uUWr.xz*(depth/sy),depth,sy)),smoothstep(0.,.8,depth));
#endif
    vec3 amb=uUWc*1.4*(.5+.5*n.y)*exp(-uUWs*depth*.5), col=alb*(uSunC*max(dot(n,uUWr),0.)*att*c+amb);
    o0=vec4(geFog(col*uExp,rd,t),min(t,4.9e4)); }`;
/* the sky cube map goes on a high texture unit, clear of the units geUse hands out */
function RF_bindOceanSky(host,X,prog){ X.RF.bindCube(prog,'uSkyCube',host.sky.tex,12); }
