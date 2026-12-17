/* =====================================================================
   Game Engine · footprints (after sand-snow-mud-sandbox). A deformation map follows the player: each step presses a boot sole into it and raises a rim of the
   ground it pushed aside, a landing presses both feet, and balls rolling on soft ground leave grooves. The ground under the foot decides how: wet sand, mud and
   snow take deep, crisp prints (water seeps into them at the waterline and in mud), dry sand slumps to its angle of repose, dirt and grass take only a faint
   press, and rock, roads, scree and ice take none. Nothing is added to the mesh: the terrain shader marches the view ray through the map near the camera
   (parallax occlusion, GE_PRINTS in ge_core.js), with the print's own normal, tint, cavity shade and a short self-shadow toward the sun.
   Map texel: r = height offset (m), g = pressed, b = rim already raised (so overlapping rims do not stack), a = water seeped in.
   GPU work happens only on the frame a print is made or while it settles, and only over each print's own rectangle (one instanced draw for all of them,
   then one to copy the result back). Off: no map, no passes, and the shader code is compiled out.
   ===================================================================== */
const GE_PRINT_N=[512,1024,2048], GE_PRINT_L=[12,16,24], GE_PRINT_STEPS=[16,24,32];
/* how each ground takes a print (after the sandbox's materials). depth: metres for a walking boot | rim: height of the pushed-up ring (x depth) | edge: softness of the
   outline (m) | tread: how much sole pattern is kept | kick: material thrown forward at push-off | lumpy: rim noise | tan: steepest wall that stands after settling
   (0 = no slumping) | rate: how fast it slumps | settle: seconds it keeps settling | seep: how fast water fills deep prints */
const GE_PRINT_MAT=(()=>{ const m={
    sand:   {depth:.022,rim:.4, edge:.004, tread:.25,kick:.5, lumpy:.8, tan:.67,rate:.2, settle:2.5,seep:0},
    wetSand:{depth:.02, rim:.55,edge:.0025,tread:.7, kick:.2, lumpy:.35,tan:0,  rate:0,  settle:0,  seep:0},
    snow:   {depth:.07, rim:.07,edge:.0012,tread:.9, kick:.35,lumpy:1,  tan:0,  rate:0,  settle:0,  seep:0},
    mud:    {depth:.04, rim:.8, edge:.0025,tread:.75,kick:.1, lumpy:.25,tan:.9, rate:.06,settle:7,  seep:.55},
    dirt:   {depth:.008,rim:.5, edge:.003, tread:.6, kick:.45,lumpy:1,  tan:1,  rate:.15,settle:1.6,seep:0},
    grass:  {depth:.004,rim:.15,edge:.004, tread:.2, kick:.1, lumpy:1,  tan:0,  rate:0,  settle:0,  seep:0} };
  m.seabed={...m.wetSand}; m.shore={...m.wetSand,settle:5,seep:.3};   /* shore: the wet band by the water's edge, where water seeps back into a print */ m.dune={...m.sand,depth:.012}; m.litter={...m.grass,depth:.007,rim:.3}; m.wetGrass={...m.grass,depth:.007}; m.swamp={...m.mud,depth:.05};
  for(const k in m) m[k].name=k; return m; })();
/* painted ground ids (GE_LAYERS) to the ground they print like; anything not listed (rock, ice, scree, roads, shore rock) takes no print */
const GE_PRINT_ID={1:'beach',2:'grass',3:'litter',5:'snow',6:'dirtmud',7:'wetSand',8:'grass',9:'grass',10:'litter',11:'swamp',12:'grass',13:'litter',14:'desert',16:'wetSand',18:'dirt',19:'soil',21:'soil',24:'dune'};
/* the passes draw one quad per print rectangle (texels x0, y0, x1, y1 in uR), all in one instanced draw */
const GE_PRINT_VS=`#version 300 es
precision highp float; uniform vec4 uR[32]; uniform float uN; out vec2 vUv;
void main(){ vec4 r=uR[gl_InstanceID]; int v=gl_VertexID; vec2 c=vec2((v==1||v==2||v==4)?r.z:r.x,(v==2||v==4||v==5)?r.w:r.y); vUv=c/uN; gl_Position=vec4(c/uN*2.-1.,0.,1.); }`;
/* stamp: up to 16 prints a pass. sA = x, z (m), angle, length (m) | sB = shape (0 groove, 1 boot, 2 paw), depth (m), side, lumps | sC = rim, edge (m), tread kept, kick */
const GE_PRINT_STAMP=`out vec4 o; uniform sampler2D uPrev; uniform vec4 sA[16],sB[16],sC[16],uWin; uniform int uCount;
  float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
  float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
  float sdE(vec2 p,vec2 c,vec2 r){ p-=c; return (length(p/r)-1.)*min(r.x,r.y); }
  /* x: signed distance to the outline (m), y: depth multiplier (the sole's shape, tread lugs) */
  vec2 shape(int type,vec2 q,float S,float side,float treadK){
    if(type==0){ float r=length(q), R=.5*S; return vec2(r-R,sqrt(max(0.,1.-r*r/(R*R)))); }   /* a ball's groove: round bottomed */
    if(type==1){ vec2 p=vec2(q.x*side,q.y);   /* boot: forefoot, arch, heel; +x is the outer side */
      float d=min(min(sdE(p,vec2(.01,.17)*S,vec2(.195,.31)*S),sdE(p,vec2(0.,-.31)*S,vec2(.165,.19)*S)),sdE(p,vec2(.035,-.08)*S,vec2(.13,.24)*S));
      float u=p.x/S, v=p.y/S, lug; if(v>-.12){ float t=fract(v*13.+abs(u)*5.); lug=smoothstep(.12,.22,t)*smoothstep(.62,.52,t); } else { float t=fract(v*11.); lug=smoothstep(.15,.25,t)*smoothstep(.65,.55,t); }
      float w=.82+.18*max(exp(-pow((v+.31)/.12,2.)),exp(-pow((v-.12)/.14,2.)));   /* heel strike and push-off press deepest */
      return vec2(d,w*(1.-treadK*.45*(1.-lug))); }
    vec2 p=vec2(q.x*side,q.y); float pad=sdE(p,vec2(0.,-.16)*S,vec2(.3,.25)*S);   /* paw: pad, four toes */
    float toes=min(min(sdE(p,vec2(.33,.14)*S,vec2(.11,.14)*S),sdE(p,vec2(-.33,.14)*S,vec2(.11,.14)*S)),min(sdE(p,vec2(.12,.33)*S,vec2(.11,.14)*S),sdE(p,vec2(-.12,.33)*S,vec2(.11,.14)*S)));
    float d=min(pad,toes); return vec2(d,(d==pad?.9:1.)*(.75+.25*smoothstep(0.,-.06*S,d))); }
  void main(){ vec4 v=texelFetch(uPrev,ivec2(gl_FragCoord.xy),0); float tx=uWin.z/uWin.w; vec2 p=uWin.xy+(gl_FragCoord.xy/uWin.w-.5)*uWin.z;
    for(int i=0;i<16;i++){ if(i>=uCount) break; vec4 A=sA[i], B=sB[i], C=sC[i]; int type=int(B.x+.5); vec2 d=p-A.xy; float S=A.w, depth=B.y;
      if(dot(d,d)>pow(S*.75+depth*2.+.06,2.)) continue;
      float ca=cos(A.z), sa=sin(A.z); vec2 q=vec2(d.x*ca-d.y*sa,d.x*sa+d.y*ca);   /* x = across the line of travel, y = forward */
      vec2 sh=shape(type,q,S,B.z,C.z); float es=max(C.y,tx*.6), mask=smoothstep(es,-es*.5,sh.x);
      v.r=mix(v.r,min(v.r,-depth*sh.y),mask);   /* a press never lifts ground that is already deeper */
      v.g=max(v.g,mask); v.b*=1.-mask; v.a*=1.-mask;
      if(sh.x>0.){ float wf=type==0?1.:(type==1?.38:.6), x=sh.x/max(tx*1.2,.9*depth+.06*S*wf), rp=smoothstep(0.,.3,x)*(1.-smoothstep(.3,1.3,x));   /* the ring of displaced ground */
        float lump=mix(1.,.5+vnoise(p*min(90.,.4/tx)),B.w), kick=type>0?1.+C.w*2.*smoothstep(.25*S,.55*S,q.y)*vnoise(p*min(150.,.6/tx)):1.;
        float rh=C.x*depth*rp*lump*kick*(1.-v.g), add=max(0.,rh-v.b); v.r+=add; v.b+=add; } }   /* rims from overlapping prints do not stack */
    o=v; }`;
/* settling: walls steeper than the ground can hold slump onto their neighbours (material is conserved); water seeps into prints deeper than about a centimetre */
const GE_PRINT_RELAX=`out vec4 o; uniform sampler2D uPrev; uniform vec4 uRx;   /* steepest step between texels (m), rate, seep this pass, slump on/off */
  float ex(float hn,float h,float t){ float d=hn-h; return sign(d)*max(abs(d)-t,0.); }
  float F(ivec2 p){ return texelFetch(uPrev,clamp(p,ivec2(0),textureSize(uPrev,0)-1),0).r; }
  void main(){ ivec2 ip=ivec2(gl_FragCoord.xy); vec4 c=texelFetch(uPrev,ip,0);
    if(uRx.w>.5){ float h=c.r, t=uRx.x, t2=t*1.41421;
      float s=ex(F(ip+ivec2(1,0)),h,t)+ex(F(ip-ivec2(1,0)),h,t)+ex(F(ip+ivec2(0,1)),h,t)+ex(F(ip-ivec2(0,1)),h,t);
      float sd=ex(F(ip+ivec2(1,1)),h,t2)+ex(F(ip-ivec2(1,1)),h,t2)+ex(F(ip+ivec2(1,-1)),h,t2)+ex(F(ip+ivec2(-1,1)),h,t2);
      c.r=h+uRx.y*(s+.5*sd); }
    if(uRx.z>0.) c.a=clamp(c.a+uRx.z*smoothstep(-.006,-.014,c.r),0.,1.);
    o=c; }`;
/* the terrain's part (ge_core.js): uniforms, and the march near the camera. uPrO = window origin x, z, size (m), texel (m) | uPrH = top and bottom of the print
   layer (m), most march steps, fade distance (m) | uPrM = 32 x 32 bits: cells that hold a print (one cell either side), so bare ground skips all of it */
const GE_PRINT_FS=`
#ifdef GE_PRINTS
uniform sampler2D uPr; uniform vec4 uPrO,uPrH; uniform uvec4 uPrM[8]; float prK=0.;
float prH(vec2 xz){ return textureLod(uPr,(xz-uPrO.xy)/uPrO.z+.5,0.).r*prK; }
bool prOcc(vec2 xz){ vec2 q=((xz-uPrO.xy)/uPrO.z+.5)*32.; if(q.x<0.||q.y<0.||q.x>=32.||q.y>=32.) return false; ivec2 c=ivec2(q); uint w=uPrM[c.y>>2][c.y&3]; return ((w>>uint(c.x))&1u)!=0u; }
#endif
`;
/* in main, after the ground's colour, roughness, normal and wetness are known: find where the view ray meets the pressed ground (the local ground plane plus the
   map's height), then shade from there: the print's own normal, pressed and deep tints (damp sand, blue-grey snow, wet mud), the cavity shade, water seeped into
   deep prints, and a short march toward the sun so a low sun fills the hollow with shadow */
const GE_PRINT_MAIN=`
float prS=1., prW=0.;
#ifdef GE_PRINTS
if(dist<uPrH.w&&prOcc(vP.xz)){ vec2 pq=(vP.xz-uPrO.xy)/uPrO.z; prK=(1.-smoothstep(uPrH.w*.55,uPrH.w,dist))*(1.-smoothstep(.42,.49,max(abs(pq.x),abs(pq.y))));
  if(prK>.002){ vec2 g=-gN.xz/max(gN.y,.25); float vy=min(V.y-dot(g,V.xz),-.03), top=uPrH.x*prK, bot=uPrH.y*prK, px=max(length(gDx),length(gDy)), sl=max(uPrO.w*.7,px*.8);
    float t0=max(top/vy,-.97*dist), t1=bot/vy, ns=clamp(ceil(length(V.xz)*(t1-t0)/sl),3.,uPrH.z), st=(t1-t0)/ns, ta=t0, da=t0*vy-prH(vP.xz+V.xz*t0), tb=ta, db=da, th=t0;
    if(da>0.){ for(int i=0;i<48;i++){ if(float(i)>=ns) break; tb=ta+st; db=tb*vy-prH(vP.xz+V.xz*tb); if(db<=0.) break; ta=tb; da=db; }
      for(int k=0;k<4;k++){ float tm=mix(ta,tb,da/max(da-db,1e-7)), dm=tm*vy-prH(vP.xz+V.xz*tm); if(dm>0.){ ta=tm; da=dm; } else { tb=tm; db=dm; } }
      th=mix(ta,tb,da/max(da-db,1e-7)); }
    vec2 hx=vP.xz+V.xz*th, hu=(hx-uPrO.xy)/uPrO.z+.5; float tu=uPrO.w/uPrO.z; vec4 dv=textureLod(uPr,hu,0.); dv.r*=prK;
    vec2 dH=vec2(textureLod(uPr,hu+vec2(tu,0.),0.).r-textureLod(uPr,hu-vec2(tu,0.),0.).r,textureLod(uPr,hu+vec2(0.,tu),0.).r-textureLod(uPr,hu-vec2(0.,tu),0.).r)*prK/(2.*uPrO.w);
    float dc=(textureLod(uPr,hu+vec2(2.*tu,0.),0.).r+textureLod(uPr,hu-vec2(2.*tu,0.),0.).r+textureLod(uPr,hu+vec2(0.,2.*tu),0.).r+textureLod(uPr,hu-vec2(0.,2.*tu),0.).r)*.25*prK;
    n=normalize(n/max(n.y,.25)-vec3(dH.x,0.,dH.y));
    float lum=dot(col,vec3(.2126,.7152,.0722)), cmx=max(col.r,max(col.g,col.b)), sat=(cmx-min(col.r,min(col.g,col.b)))/max(cmx,1e-4), snw=smoothstep(.22,.45,lum)*(1.-smoothstep(.12,.3,sat));
    float comp=clamp(dv.g,0.,1.)*prK, dp=smoothstep(0.,mix(.03,.09,snw),-dv.r);   /* pressed ground: packed (and on a wet shore, squeezed wet); deeper: damper sand, wetter mud, blue snow */
    col*=mix(vec3(1.),mix(mix(vec3(.84,.8,.76),vec3(.72,.68,.64),wet),vec3(.8,.86,.97),snw),comp)*mix(vec3(1.),mix(vec3(.72,.65,.58),vec3(.6,.8,1.),snw),dp)*clamp(1.+9.*(dv.r-dc),.45,1.);
    ro=mix(ro,mix(mix(.85,.4,snw),.3,wet),comp);
    float wl=-.016+.01*dv.a; prW=smoothstep(.1,.5,dv.a)*smoothstep(0.,.002,wl-dv.r)*prK;
    if(prW>0.){ n=normalize(mix(n,gN,prW*.92)); ro=mix(ro,.03,prW); col=mix(col,col*.55,prW); }
    float hh=th*vy, Ln=uSunL.y-dot(g,uSunL.xz);
    if(Ln>.02&&top>hh){ float tm=(top-hh)/Ln, s=1., ts=.004; for(int i=0;i<10;i++){ if(ts>tm) break; float d=hh+Ln*ts-prH(hx+uSunL.xz*ts); if(d<0.){ s=0.; break; } s=min(s,12.*d/ts); ts+=max(.006,ts*.35); } prS=clamp(s,0.,1.); } } }
#endif
`;
class FootprintSystem extends PESystem { static key='prints'; static needs=[];
  constructor(){ super('decals',{label:'Decals and footprints',file:'decals/ge_prints.js',groups:[]}); this.st=null; this.on=false; this.progs=null; this.pn=[0,1,0]; }
  isOn(P){ return P.prints!==false&&P.onPrints!==false; }
  /* the engine's old names go on working: the footprint pass calls prTick, the terrain pass reads prU, the API reads prS and prGround */
  init(R){ this.R=R; this.G=R.engine; Predator.uniforms(this.name,3,X=>this.uniforms(X.P)); Predator.flag(this.name,U=>U.uPr?'PRINTS':''); Predator.expose(this.G,this,{prS:'st',prOn:'on',prP:'progs'},{prTick:'tick',prU:'uniforms',prGround:'ground',prFree:'free'}); }
  /* the map and its passes, made when the player first walks (nothing exists before) */
  alloc(ri){ const N=GE_PRINT_N[ri], L=GE_PRINT_L[ri], o={fmt:HALF,filter:gl.LINEAR};
    if(!this.progs) this.progs={ stamp:geProgram(GE_HEAD+GE_PRINT_STAMP,GE_PRINT_VS), relax:geProgram(GE_HEAD+GE_PRINT_RELAX,GE_PRINT_VS),
      copy:geProgram(GE_HEAD+`out vec4 o; uniform sampler2D uSrc; void main(){ o=texelFetch(uSrc,ivec2(gl_FragCoord.xy),0); }`,GE_PRINT_VS) };
    return this.st={ri,N,L,tx:L/N,A:fbo(N,N,o),B:fbo(N,N,o),ox:NaN,oz:0,occ:new Uint32Array(32),q:[],act:[],top:0,bot:0,n:0,made:0,gen:this.G.genN,
      side:1,lx:null,acc:0,air:false,vy:0,rAcc:null,R:new Float32Array(128),sa:new Float32Array(64),sb:new Float32Array(64),sc:new Float32Array(64)}; }
  free(){ const S=this.st; if(S){ S.A.dispose(); S.B.dispose(); } this.st=null; this.on=false; }
  /* once a frame, before the shadows: follow the player, make this frame's prints, let recent ones settle */
  tick(P,dt){ if(P.prints===false||!EXT_CBF){ if(this.st) this.free(); this.on=false; return; }
    const ri0=GE_PRINT_RES.indexOf(P.printRes), ri=ri0<0?1:ri0, Y=this.G.ply, on=!!(Y&&Y.on); let S=this.st;
    if(S&&(S.ri!==ri||S.gen!==this.G.genN)){ this.free(); S=null; }   /* a new map size or a new world: start clean */
    if(!S){ this.on=false; if(!on) return; S=this.alloc(ri); }
    if(on){ this.centre(Y.pos[0],Y.pos[2]); this.feet(P,dt); } this.shots(P);
    this.run(P,dt); this.on=S.n>0; }
  /* the window recentres in whole occupancy cells once the player is a fifth of it from the middle: the map is shifted by a copy, the strip that comes in is cleared */
  centre(cx,cz){ const S=this.st, cell=S.L/32;
    if(!Number.isFinite(S.ox)){ S.ox=Math.round(cx/cell)*cell; S.oz=Math.round(cz/cell)*cell; return; }
    const dx=cx-S.ox, dz=cz-S.oz; if(Math.abs(dx)<S.L*.2&&Math.abs(dz)<S.L*.2) return;
    const sx=Math.round(dx/cell), sz=Math.round(dz/cell), N=S.N, k=N/32, tx=sx*k, tz=sz*k, cc=gl.getParameter(gl.COLOR_CLEAR_VALUE);
    target(S.B); gl.disable(gl.SCISSOR_TEST); gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT); gl.clearColor(cc[0],cc[1],cc[2],cc[3]);
    const x0=Math.max(0,tx), x1=Math.min(N,N+tx), y0=Math.max(0,tz), y1=Math.min(N,N+tz);
    if(x1>x0&&y1>y0){ gl.bindFramebuffer(gl.READ_FRAMEBUFFER,S.A.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,S.B.fb); gl.blitFramebuffer(x0,y0,x1,y1,x0-tx,y0-tz,x1-tx,y1-tz,gl.COLOR_BUFFER_BIT,gl.NEAREST);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER,null); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,null); }
    else { S.top=0; S.bot=0; S.n=0; }   /* moved clean out of the window: nothing is left */
    const t=S.A; S.A=S.B; S.B=t; S.ox+=sx*cell; S.oz+=sz*cell;
    const o=S.occ, w=new Uint32Array(32); for(let r=0;r<32;r++){ const s=r+sz; if(s<0||s>31) continue; const b=o[s]; w[r]=sx>=32||sx<=-32?0:sx>=0?b>>>sx:(b<<-sx)>>>0; } S.occ=w;
 }
  /* what the ground under a foot does with it (GE_PRINT_MAT), or null where it takes no print */
  ground(P,x,z){ const M=GE_PRINT_MAT, c=this.G.cellAt(x,z), id=this.G.ID?this.G.ID[c]:0, h=this.G.hAt(x,z), sea=!!this.G.baseWater, du=this.G.WD?this.G.WD[c*4]:0;
    if(du>.02||(sea&&h<-.05)) return M.seabed;   /* under the sea or a stream: a firm wet bed; nothing seeps in, it is under water already */
    const rain=P.weather==='Rain'||P.weather==='Storm', swash=sea&&h<(this.G.swH??.5)*1.15+.35, k=GE_PRINT_ID[id], bh=P.beachH??4.5;   /* swash: as high as the waves run up the beach */
    if(id===0){ const n=this.G.nAt(x,z,this.pn||(this.pn=[0,1,0])), sl=1-n[1];   /* the Auto rules, as the terrain shader applies them */
      if(sl>(P.rockSlope??.36)+.03) return null;
      if(h>(P.snowH??95)&&sl<.45) return M.snow;
      if(sea&&h<bh) return swash||rain?(h<(this.G.swH??.5)*.6+.15?M.shore:M.wetSand):M.sand;
      if(this.fresh(x,z)) return M.mud;
      if(sea&&h<bh+3) return M.dune;
      return rain?M.wetGrass:M.grass; }
    switch(k){ case 'beach': return swash||rain?(h<(this.G.swH??.5)*.6+.15?M.shore:M.wetSand):M.sand; case 'desert': return rain?M.wetSand:M.sand; case 'dirtmud': return rain||this.fresh(x,z)?M.mud:M.dirt;
      case 'soil': return rain?M.mud:M.dirt; case 'grass': return rain?M.wetGrass:M.grass; case undefined: return null; default: return M[k]||null; } }
  /* fresh water within two cells (a river or lake bank) */
  fresh(x,z){ const N=GE_N, WD=this.G.WD, OC=this.G.OC; if(!WD) return false; const c=this.G.cellAt(x,z), i=c%N, j=(c-i)/N;
    for(let b=-2;b<=2;b++) for(let a=-2;a<=2;a++){ const u=i+a, v=j+b; if(u<0||v<0||u>=N||v>=N) continue; const q=v*N+u; if(WD[q*4]>.05&&!(this.G.baseWater&&OC&&OC[q])) return true; } return false; }
  /* one print: queued for this frame's stamp pass; its cells are marked so the terrain shader looks there; prints that settle keep their rectangle a while */
  rect(x,z,R,pad){ const S=this.st, N=S.N, tx=S.tx, i0=Math.floor((x-R-S.ox)/tx+N/2)-pad, i1=Math.ceil((x+R-S.ox)/tx+N/2)+pad, j0=Math.floor((z-R-S.oz)/tx+N/2)-pad, j1=Math.ceil((z+R-S.oz)/tx+N/2)+pad;
    return i1<=0||j1<=0||i0>=N||j0>=N?null:[Math.max(0,i0),Math.max(0,j0),Math.min(N,i1),Math.min(N,j1)]; }   /* a print's rectangle in map texels, for the current window */
  push(x,z,a,sz,type,depth,side,m){ const S=this.st, N=S.N, R=sz*.75+depth*2+.06, r=this.rect(x,z,R,3); if(!r) return;
    S.q.push({x,z,a,sz,type,depth,side,m,R}); S.n++; S.made++;
    S.top=Math.max(S.top,m.rim*depth*(1+.5*m.lumpy)*(1+2*m.kick)+.002); S.bot=Math.min(S.bot,-(depth*1.2+.002));
    const cell=S.L/32, D=R+.35, c0=Math.max(0,Math.floor((x-D-S.ox)/cell+16)), c1=Math.min(31,Math.floor((x+D-S.ox)/cell+16)), r0=Math.max(0,Math.floor((z-D-S.oz)/cell+16)), r1=Math.min(31,Math.floor((z+D-S.oz)/cell+16));
    let bits=0; for(let q=c0;q<=c1;q++) bits|=1<<q; for(let q=r0;q<=r1;q++) S.occ[q]|=bits;
    if(m.settle>0){ S.act.push({m,t:m.settle,x,z,R}); if(S.act.length>32) S.act.shift(); } }
  /* a boot print beside the line of travel (left and right in turn), turned out a little, its depth from the ground and the pace */
  foot(P,x,z,fx,fz,side,mul){ const s=.29, g=.2*s*side, px=x+fz*g, pz=z-fx*g, m=this.ground(P,px,pz), id=this.G.ID?this.G.ID[this.G.cellAt(px,pz)]:0, Y=this.G.ply;
    this.G.events.emit('footstep',{at:[+px.toFixed(2),+this.G.hAt(px,pz).toFixed(2),+pz.toFixed(2)],code:id,layer:GE_MATS[id]||'Auto',ground:m?m.name:null,speed:Y?+Math.hypot(Y.vel[0],Y.vel[2]).toFixed(2):0});   /* every stride, on any ground (a print is made or not); sound will pick the footstep by this material code. Strides are found by the footprint system, so this needs footprints on */
    if(!m) return;
    this.push(px,pz,Math.atan2(fx,fz)+side*.07+(geRnd()-.5)*.06,s,1,m.depth*(P.printDepth??1)*mul*(.9+.2*geRnd()),side,m); }
  /* the player's feet: a print every stride along the ground walked (longer strides when running), both feet on landing from a fall; none while swimming or off the ground */
  feet(P,dt){ const S=this.st, Y=this.G.ply, p=Y.pos, ms=Y.ms, foot=p[1]-GP_HALF-GP_R, h=this.G.hAt(p[0],p[2]), fx=-Math.sin(Y.yaw), fz=-Math.cos(Y.yaw);
    const down=!!(ms&&ms.grounded)&&!Y.swim&&foot-h<.15;
    if(!down){ if(S.lx!=null) S.air=true; S.lx=null; S.vy=Y.vel[1]; return; }
    if(S.lx==null){ S.lx=p[0]; S.lz=p[2]; S.acc=.3; if(S.air&&S.vy<-4){ const k=clamp(-S.vy/8,1,1.8); this.foot(P,p[0],p[2],fx,fz,1,k); this.foot(P,p[0],p[2],fx,fz,-1,k); } S.air=false; return; }
    const dx=p[0]-S.lx, dz=p[2]-S.lz, d=Math.hypot(dx,dz); if(d<1e-4) return; if(d>4){ S.lx=p[0]; S.lz=p[2]; return; }   /* a teleport, not a walk */
    const sp=Math.hypot(Y.vel[0],Y.vel[2]), step=clamp(.62+(sp-1.4)*.09,.62,1.05), mul=1+.2*clamp((sp-6)/4,0,1), ux=dx/d, uz=dz/d; let x=S.lx, z=S.lz, rem=d;
    while(S.acc+rem>=step){ const need=step-S.acc; x+=ux*need; z+=uz*need; rem-=need; S.acc=0; this.foot(P,x,z,fx,fz,S.side,mul); S.side=-S.side; }
    S.acc+=rem; S.lx=p[0]; S.lz=p[2]; }
  /* balls on soft ground: a dent where they land, a groove while they roll */
  shots(P){ const A=this.G.balls, S=this.st; if(!A||!A.length||!S) return; let k=0;
    for(const b of A){ const p=b.p, r=b.r, h=this.G.hAt(p[0],p[2]); if(p[1]-r>h+.04){ b.prL=null; continue; }
      if(Math.abs(p[0]-S.ox)>S.L*.5||Math.abs(p[2]-S.oz)>S.L*.5) continue; const m=this.ground(P,p[0],p[2]); if(!m) { b.prL=null; continue; }
      const w=Math.min(2*r*.7,1.2), dep=m.depth*(P.printDepth??1)*clamp(r/.3,.3,1.4)*.6;
      if(!b.prL){ b.prL=[p[0],p[2]]; this.push(p[0],p[2],0,w,0,dep*clamp(-b.v[1]/6,.6,1.6),1,m); k++; continue; }
      const dx=p[0]-b.prL[0], dz=p[2]-b.prL[1], d=Math.hypot(dx,dz), sp=Math.max(.03,w*.18); if(d<sp) continue;
      const n=Math.min(Math.floor(d/sp),8); for(let i=1;i<=n;i++) this.push(b.prL[0]+dx*i*sp/d,b.prL[1]+dz*i*sp/d,Math.atan2(dx,dz),w,0,dep,1,m);
      b.prL=[b.prL[0]+dx*n*sp/d,b.prL[1]+dz*n*sp/d]; if(++k>12) break; } }
  /* the GPU side: stamp the queued prints (16 a pass), then let recent ones settle; each pass draws only the prints' rectangles and is copied back over them */
  run(P,dt){ const S=this.st, PP=this.progs, N=S.N; for(const a of S.act) a.t-=dt; if(S.act.length) S.act=S.act.filter(a=>a.t>0);
    if(!S.q.length&&!(S.act.length&&P.printSettle!==false)) return;
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.CULL_FACE); gl.bindVertexArray(emptyVAO);
    const win=[S.ox,S.oz,S.L,N], R=S.R, draw=(prog,uni,dst,rects)=>{ R.fill(0); const n=Math.min(rects.length,32); for(let i=0;i<n;i++) R.set(rects[rects.length-n+i],i*4); geUse(prog,{...uni,uR:{v4:R},uN:N}); target(dst); gl.drawArraysInstanced(gl.TRIANGLES,0,6,n); };
    while(S.q.length){ const b=S.q.splice(0,16); for(let i=0;i<b.length;i++){ const s=b[i], m=s.m; S.sa.set([s.x,s.z,s.a,s.sz],i*4); S.sb.set([s.type,s.depth,s.side,m.lumpy],i*4); S.sc.set([m.rim,m.edge,m.tread,m.kick],i*4); }
      const rects=b.map(s=>this.rect(s.x,s.z,s.R,0)).filter(Boolean); if(!rects.length) continue; draw(PP.stamp,{uPrev:{tex:S.A.tex},sA:{v4:S.sa},sB:{v4:S.sb},sC:{v4:S.sc},uCount:{i:b.length},uWin:win},S.B,rects); draw(PP.copy,{uSrc:{tex:S.B.tex}},S.A,rects); }
    if(S.act.length&&P.printSettle!==false){ const G=new Map(); for(const a of S.act){ const r=this.rect(a.x,a.z,a.R,3); if(!r) continue; if(!G.has(a.m)) G.set(a.m,[]); G.get(a.m).push(r); }   /* each ground settles its own way */
      const acc=S.rAcc||(S.rAcc={}); for(const [m,rects] of G){ const ips=m.tan>0?(m.tan<.8?150:110):30; acc[m.name]=Math.min((acc[m.name]||0)+dt*ips,4); const n=Math.floor(acc[m.name]); acc[m.name]-=n;
        const u={uPrev:{tex:S.A.tex},uRx:[m.tan*S.tx,m.rate,m.seep/ips,m.tan>0?1:0]}; for(let i=0;i<n;i++){ draw(PP.relax,u,S.B,rects); draw(PP.copy,{uSrc:{tex:S.B.tex}},S.A,rects); } } }
    gl.bindVertexArray(quadVAO); }
  /* the terrain's uniforms (nothing while there are no prints) */
  uniforms(P){ const S=this.st; if(!S||!this.on) return {}; return {uPr:{tex:S.A.tex},uPrO:[S.ox,S.oz,S.L,S.tx],uPrH:[S.top,S.bot,GE_PRINT_STEPS[S.ri],S.L*.5+16],uPrM:{u4:S.occ}}; }
}
Predator.forward('decals',{prTick:'tick',prU:'uniforms',prGround:'ground',prFree:'free'});   /* the engine's old method names, usable from load (see Predator.forward) */

