/* =====================================================================
   84 — Render Lab: the engine-techniques mode (header switch "Render Lab").
   Built entirely on the shared FXR library — the same code examples use:
   · Instanced batching (FXR.mesh), three draw modes to compare:
     Instanced (1 call per mesh/LOD) · Per-chunk calls · Per-object (naive)
   · Chunk culling: FXR.planes/boxVisible (frustum) + FXR.occluded (buildings
     as occluders); freeze-culling debug; distance LOD per chunk
   · Forward+ dynamic lights: FXR.lightTex + FXR.tiler + FXR.glsl.forwardPlus
   · Cascaded shadows: FXR.cascades + FXR.shadowAtlas + FXR.glsl.csm
   · HBAO: FXR.hbao.run on the G-buffer (FXR.gbuffer)
   · Guest slot: draws ONE other effect inside the scene through its optional
     guestDraw() adapter, using that effect's own saved settings.
   ===================================================================== */
const RenderLab = {
  id:'renderlab', name:'Render Lab', tag:'FXR · batching · culling · LOD · Forward+ · CSM · HBAO',
  blurb:'The engine-techniques mode. A city block of thousands of instanced props with chunk frustum + occlusion culling (freeze the culling camera and orbit to see what was skipped), distance LOD, Forward+ tiled dynamic lights, cascaded sun shadows and HBAO, with a live draw-call / culling readout. Everything here comes from the shared FXR library that the effect examples can use too. Drop one effect into the plaza with Guest. Drag to orbit.',
  schema:{
    Scene:{ props:{v:'6k',options:['2k','6k','20k','50k'],rebuild:1,label:'Props'}, timeOfDay:[.15,-.3,1.2,.01,'Sun height (night<0)'], sunAz:[.8,-3.14,3.14,.01,'Sun azimuth'],
      windows:[1,0,3,.05,'Window glow'], fog:[.012,0,.08,.001,'Fog'] },
    Batching:{ batch:{v:'Instanced',options:['Instanced','Per chunk','Per object (naive)'],label:'Draw mode'}, lod:[1,0,1,1,'Distance LOD'], lodDist:[22,4,80,1,'LOD distance'] },
    Culling:{ frustum:[1,0,1,1,'Frustum culling'], occlusion:[1,0,1,1,'Occlusion culling'], freeze:[0,0,1,1,'Freeze culling camera'] },
    Lights:{ lights:[48,0,255,1,'Dynamic lights'], lightRadius:[6,1,20,.1,'Light radius'], lightI:[2.5,0,10,.05,'Light intensity'], tiled:[1,0,1,1,'Forward+ tiles'], lightSpeed:[1,0,4,.05,'Light speed'] },
    Shadows:{ cascades:[3,0,4,1,'Cascades (0=off)'], shadowFar:[70,15,150,1,'Shadow distance'], pcf:[1.5,0,4,.1,'PCF softness'], showCascades:[0,0,1,1,'Tint cascades'] },
    AO:{ hbao:[1,0,1,1,'HBAO'], aoRadius:[1.2,.2,4,.05,'Radius'], aoStrength:[2,0,5,.05,'Strength'] },
    Guest:{ guest:{v:'None',options:['None','Smoke column (Volumetric Particle Shadows)','Burning plume (Opacity Mapping)'],label:'Guest effect'}, guestScale:[1.4,.3,4,.05,'Guest scale'] },
    View:{ view:{v:'Final',options:['Final','Light tiles heat-map','AO buffer','Normals'],label:'View'},
      quality:{v:.75,min:.3,max:1,step:.05,label:'Resolution'}, camDist:[46,4,225,.5,'Camera dist.'], camHeight:[24,1.2,60,.1,'Camera height'], orbit:[.6,-3.14,3.14,.01,'Orbit'], autoOrbit:[.04,0,.4,.005,'Auto orbit'] }
  },
  postDefaults:{bloom:.6,bloomThresh:1.2,vignette:.25,grain:.01,sharpen:.25},
  presets:{ 'Dusk city (balanced)':{}, 'Phone-friendly':{props:'2k',lights:16,cascades:2,hbao:0,quality:.6},
    'Stress test (desktop)':{props:'50k',lights:255,cascades:4},
    'Street level (occlusion wins)':{camDist:14,camHeight:1.8,autoOrbit:.03},
    'Night lights':{timeOfDay:-.25,lights:160,lightI:4,windows:2},
    'Naive vs batched':{batch:'Per object (naive)'},
    'Show cascades':{showCascades:1,timeOfDay:.6,cascades:4},
    'Light heat-map':{view:'Light tiles heat-map',lights:200,timeOfDay:-.2},
    'Plaza smoke (guest)':{guest:'Smoke column (Volumetric Particle Shadows)',camDist:9,camHeight:3.5,orbit:0,autoOrbit:0},
    'Burning plaza (guest)':{guest:'Burning plume (Opacity Mapping)',camDist:9,camHeight:3.5,orbit:0,autoOrbit:0,timeOfDay:-.15,lights:80} },
  init(){
    const HEAD=`#version 300 es
      precision highp float; precision highp int; precision highp sampler2D;
      ${NOISE}`;
    this.p={
      main:program(`${HEAD}
        in vec3 vW,vN,vL; in float vSeed; uniform int uMat,uView; uniform vec3 uEmis,uEye,uCamF,uSunL,uSunC,uSkyT,uSkyB,uAmbC; uniform float uWin,uNight,uShowC;
        layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
        ${FXR.glsl.csm}
        ${FXR.glsl.forwardPlus}
        void main(){ vec3 n=normalize(vN), p=vW, v=normalize(uEye-p); float ro=.6, h=vSeed; vec3 alb=vec3(.5), emis=vec3(0.);
          if(uMat==0){ vec2 g=floor(p.xz*.5); alb=vec3(.2,.2,.21)*(.85+.15*hash(vec3(g,1.))); ro=.8; }
          else if(uMat==1){ alb=mix(vec3(.45,.3,.16),vec3(.6,.45,.25),h)*(.8+.2*step(.5,fract(vL.y*4.))); ro=.75; }
          else if(uMat==2){ alb=.35*vec3(.5+.5*cos(6.28*(h+vec3(0,.33,.67)))); ro=.35; }
          else if(uMat==3){ alb=vec3(.5+.5*cos(6.28*(h*.7+vec3(0,.33,.67)))); ro=.2; }
          else if(uMat==4){ alb=mix(vec3(.32,.33,.36),vec3(.5,.45,.4),h); ro=.7;
            if(abs(n.y)<.5){ vec2 w=vec2(dot(p.xz,vec2(-n.z,n.x))*.42,p.y*.33), f=fract(w), id=floor(w); float win=step(.2,f.x)*step(f.x,.8)*step(.25,f.y)*step(f.y,.8)*step(.6,p.y);
              alb*=1.-.55*win; emis=vec3(1.,.78,.45)*step(.55,hash(vec3(id,h*91.)))*win*uWin*uNight*(.6+.4*hash(vec3(id,3.))); ro=mix(ro,.1,win); } }
          else { emis=uEmis; alb=vec3(0.); }
          int ci; float sh=fxrCSM(p,n,uEye,uCamF,ci);
          vec3 hs=normalize(uSunL+v); float nl=max(dot(n,uSunL),0.);
          vec3 sun=uSunC*nl*sh, spec=uSunC*pow(max(dot(n,hs),0.),mix(16.,96.,1.-ro))*(1.-ro)*.5*sh*nl;
          float cnt; vec3 pl=fxrPoints(p,n,v,alb,ro,cnt);
          vec3 direct=alb*sun+spec+pl+emis;
          if(uShowC>.5&&ci>=0) direct*=ci==0?vec3(1.,.5,.5):ci==1?vec3(.5,1.,.5):ci==2?vec3(.5,.6,1.):vec3(1.,1.,.4);
          vec3 amb=alb*mix(uSkyB,uSkyT,n.y*.5+.5)*uAmbC;
          if(uView==1){ direct=mix(vec3(0.,0.,.25),vec3(1.,.2,0.),clamp(cnt/15.,0.,1.))+vec3(1.)*step(14.5,cnt); amb=vec3(0.); }
          o0=vec4(direct,1.); o1=vec4(n,length(p-uEye)); o2=vec4(amb,1.); }`,FXR.meshVS),
      depth:program(`${HEAD} void main(){}`,FXR.meshVS),
      comp:frag(FXR.glsl.cam+`uniform sampler2D uG0,uG1,uG2,uAO; uniform vec3 uSkyT,uSkyB,uSunL,uSunC; uniform float uFog; uniform int uView;
        void main(){ vec3 rd=rayDir(vUv); vec3 sky=mix(uSkyB,uSkyT,smoothstep(-.05,.5,rd.y))+uSunC*.12*pow(max(dot(rd,uSunL),0.),300.);
          vec4 g1=texture(uG1,vUv); if(g1.a<=0.){ o=vec4(sky,1.); return; } float ao=texture(uAO,vUv).r;
          if(uView==2){ o=vec4(vec3(ao),1.); return; } if(uView==3){ o=vec4(g1.xyz*.5+.5,1.); return; }
          vec3 c=texture(uG0,vUv).rgb+texture(uG2,vUv).rgb*ao; o=vec4(mix(c,mix(uSkyB,uSkyT,.3)*.7,1.-exp(-g1.a*uFog)),1.); }`)
    };
    const G=FXR.geo; this.mesh={box:FXR.mesh(G.box()),cylH:FXR.mesh(G.cyl(20)),cylL:FXR.mesh(G.cyl(6)),sphH:FXR.mesh(G.sph(20,14)),sphL:FXR.mesh(G.sph(7,5))};
  },
  /* ---- world: city grid, buildings (occluders), props sorted by chunk ---- */
  build(P){
    this.disposeT();
    let rs=7; const rnd=()=>{ rs=(rs*16807)%2147483647; return rs/2147483647; };
    const B=9, BLK=10, ST=4, W=B*(BLK+ST), half=W/2; this.half=half; this.BLK=BLK+ST;
    const bld=[];
    for(let i=0;i<B;i++) for(let j=0;j<B;j++){ if(i===4&&j===4) continue; // central plaza
      const cx=-half+ST+i*(BLK+ST)+BLK/2, cz=-half+ST+j*(BLK+ST)+BLK/2, n=rnd()<.35?2:1;
      for(let k=0;k<n;k++){ const sx=n===2?BLK*.42:BLK*(.6+.35*rnd()), sz=BLK*(.6+.35*rnd()), hgt=4+rnd()*rnd()*26, ox=n===2?(k?BLK*.26:-BLK*.26):0;
        bld.push({c:[cx+ox,0,cz],s:[sx,hgt,sz],seed:rnd()}); } }
    this.bld=bld; this.oMin=bld.map(b=>[b.c[0]-b.s[0]/2,0,b.c[2]-b.s[2]/2]); this.oMax=bld.map(b=>[b.c[0]+b.s[0]/2,b.s[1],b.c[2]+b.s[2]/2]);
    const inBld=(x,z,m)=>this.oMin.some((mn,i)=>x>mn[0]-m&&x<this.oMax[i][0]+m&&z>mn[2]-m&&z<this.oMax[i][2]+m);
    const N={'2k':2000,'6k':6000,'20k':20000,'50k':50000}[P.props]||6000, CN=18, cs=W/CN; this.CN=CN;
    const types=[[],[],[]]; // crate(box) · barrel(cyl) · ball(sph)
    for(let n=0;n<N;n++){ let x,z,t=0; do{ x=(rnd()-.5)*W*.98; z=(rnd()-.5)*W*.98; }while(inBld(x,z,.4)&&++t<20); if(t>=20) continue;
      if(Math.abs(x)<3&&Math.abs(z)<3) continue; // keep the guest spot clear
      const ty=rnd()<.45?0:rnd()<.6?1:2, s=ty===0?.5+rnd()*.7:ty===1?.5+rnd()*.4:.4+rnd()*.7, h=ty===1?s*(1.3+rnd()*.4):s;
      const ch=Math.min(CN-1,Math.floor((x+half)/cs))*CN+Math.min(CN-1,Math.floor((z+half)/cs));
      types[ty].push({ch,d:[x,0,z,rnd()*6.28,s,h,s,rnd()]}); }
    this.types=types.map(arr=>{ arr.sort((a,b)=>a.ch-b.ch); const data=new Float32Array(arr.length*8), start=new Int32Array(CN*CN), count=new Int32Array(CN*CN);
      arr.forEach((o,i)=>{ data.set(o.d,i*8); count[o.ch]++; }); let acc=0; for(let c=0;c<CN*CN;c++){ start[c]=acc; acc+=count[c]; } return {data,start,count,n:arr.length}; });
    this.chunkBox=[]; for(let a=0;a<CN;a++) for(let b=0;b<CN;b++) this.chunkBox.push([[-half+a*cs,0,-half+b*cs],[-half+(a+1)*cs,2.2,-half+(b+1)*cs]]);
    this.bldData=new Float32Array(bld.length*8); bld.forEach((b,i)=>this.bldData.set([b.c[0],0,b.c[2],0,b.s[0],b.s[1],b.s[2],b.seed],i*8));
    this.groundData=new Float32Array([0,-.1,0,0,W+60,.1,W+60,0]);
    this.stage=new Float32Array(50000*8); this.orbs=new Float32Array(256*8);
    let lr=11; const lrnd=()=>{ lr=(lr*16807)%2147483647; return lr/2147483647; }, pal=[[1,.55,.2],[.3,.6,1],[1,.2,.6],[.3,1,.6],[1,.9,.6],[.7,.4,1]];
    this.L=[]; for(let i=0;i<256;i++) this.L.push({street:Math.floor(lrnd()*(B+1)),along:lrnd()<.5,ph:lrnd()*W,spd:(1.5+lrnd()*4)*(lrnd()<.5?-1:1),h:.6+lrnd()*2.4,col:pal[i%pal.length],lane:(lrnd()-.5)*2.5});
    this.ow=0; this.stats='';
  },
  sized(out){
    if(this.ow===out.w&&this.oh===out.h) return; this.disposeT(true);
    this.g=FXR.gbuffer(out.w,out.h,[{},{fmt:FULL,filter:gl.NEAREST},{}]); this.aoA=fbo(out.w,out.h); this.aoB=fbo(out.w,out.h);
    this.tl=FXR.tiler(out.w,out.h,32);
    if(!this.atlas) this.atlas=FXR.shadowAtlas(2048);
    if(!this.lt) this.lt=FXR.lightTex(256);
    this.ow=out.w; this.oh=out.h;
  },
  disposeT(keepWorld){
    ['g','aoA','aoB','tl'].forEach(k=>{ if(this[k]){ this[k].dispose(); this[k]=null; } });
    if(!keepWorld) ['atlas','lt'].forEach(k=>{ if(this[k]){ this[k].dispose(); this[k]=null; } });
    this.ow=0;
  },
  dispose(){ this.disposeT(); if(this.guestFx&&this.guestFx.dispose) this.guestFx.dispose(); this.guestFx=null; this.types=null; },
  guestOf(P){ return P.guest.startsWith('Smoke')?EFFECTS.find(e=>e.id==='smokeshadows'):P.guest.startsWith('Burning')?EFFECTS.find(e=>e.id==='opacitymap'):null; },
  update(dt,t,P){
    if(!this.types) this.build(P);
    const g=this.guestOf(P);
    if(g!==this.guestFx){ if(this.guestFx&&this.guestFx.dispose) this.guestFx.dispose(); this.guestFx=g; if(g&&!g._ready){ g.init(); g._ready=true; } }
    if(g&&g.guestDraw) g.update(dt,t,state[g.id].fx);
    this.lT=(this.lT||0)+dt*P.lightSpeed;
  },
  render(out,P,t){
    if(!this.types) this.build(P); this.sized(out);
    // sun / sky
    const night=P.timeOfDay<0, e=Math.abs(P.timeOfDay)*.9+.12, sunL=V3.nrm([Math.cos(P.sunAz)*Math.cos(e),Math.sin(e),Math.sin(P.sunAz)*Math.cos(e)]);
    const day=Math.max(0,Math.min(1,P.timeOfDay*3)), dusk=Math.max(0,1-Math.abs(P.timeOfDay-.08)*6);
    const sunC=night?[.08,.1,.18]:[1.7*(.7+.3*day),Math.max(0,1.5*(.6+.4*day)-dusk*.3),Math.max(0,1.3*(.5+.5*day)-dusk*.55)];
    const skyT=night?[.005,.008,.025]:[.08+.2*day,.12+.3*day,.3+.4*day].map((v,i)=>v*(1-dusk*.4)+[.15,.05,.12][i]*dusk);
    const skyB=night?[.02,.02,.05]:[.3+.3*day,.3+.35*day,.35+.35*day].map((v,i)=>v*(1-dusk*.5)+[.6,.3,.2][i]*dusk);
    // camera
    const a=P.orbit+t*P.autoOrbit, ta=[0,1.5,0], eye=[Math.sin(a)*P.camDist,P.camHeight,Math.cos(a)*P.camDist];
    const fov=.9, near=.1, far=260, aspect=out.w/out.h, VP=M4.mul(M4.persp(fov,aspect,near,far),M4.look(eye,ta,[0,1,0])), cam=camBasis(eye,ta), zoom=1/Math.tan(fov/2);
    this.cam=cam; this.sunL=sunL;
    if(!P.freeze||!this.cull) this.cull={eye,pl:FXR.planes(VP)};
    // chunk culling + LOD
    const CN=this.CN, vis=new Uint8Array(CN*CN), hi=new Uint8Array(CN*CN); let fC=0,oC=0,vC=0;
    for(let c=0;c<CN*CN;c++){ const [mn,mx]=this.chunkBox[c]; let tot=0; for(const ty of this.types) tot+=ty.count[c]; if(!tot) continue;
      if(P.frustum&&!FXR.boxVisible(this.cull.pl,mn,mx)){ fC+=tot; continue; }
      if(P.occlusion&&FXR.occluded(this.cull.eye,mn,mx,this.oMin,this.oMax)){ oC+=tot; continue; }
      vis[c]=1; vC+=tot; hi[c]=(!P.lod||Math.hypot((mn[0]+mx[0])/2-eye[0],(mn[2]+mx[2])/2-eye[2])<P.lodDist)?1:0; }
    const total=this.types.reduce((s,ty)=>s+ty.n,0);
    // lights → FXR light texture + Forward+ tiles
    const lt=this.lt, NL=Math.min(P.lights,255), half=this.half; lt.clear(); let orbN=0;
    for(let i=0;i<NL;i++){ const l=this.L[i], s=((l.ph+this.lT*l.spd)%(half*2)+half*2)%(half*2)-half, line=-half+2+l.street*this.BLK+l.lane*.4, p=l.along?[s,l.h,line]:[line,l.h,s];
      lt.add(p,P.lightRadius,l.col,P.lightI); this.orbs.set([p[0],p[1]-.09,p[2],0,.18,.18,.18,0],orbN++*8); }
    if(this.guestFx&&P.guest.startsWith('Burning')){ const f=.8+.2*Math.sin(t*17)*Math.sin(t*7.3); lt.add([0,1.2,0],12,[1,.45,.15],8*f); }
    lt.upload(); this.tl.bin(lt.list,{eye,cam,zoom,aspect,near});
    // cascaded shadows
    const NC=Math.round(P.cascades), cs=FXR.cascades({eye,cam,fov,aspect,near,far:Math.min(P.shadowFar,far),count:NC,sunL,res:1024});
    // one scene-draw routine reused by the shadow and main passes
    const drawScene=(prog,U,shadow)=>{
      use(prog,U); const mat=v=>{ if(prog.u.uMat) gl.uniform1i(prog.u.uMat,v); };
      mat(0); this.mesh.box.drawData(this.groundData,1);
      mat(4); this.mesh.box.drawData(this.bldData,this.bld.length);
      let calls=2; const mode=shadow?'Instanced':P.batch, M=this.mesh, tm=[[M.box,M.box],[M.cylH,M.cylL],[M.sphH,M.sphL]];
      this.types.forEach((ty,k)=>{ mat(k+1);
        for(const lv of [1,0]){ const m=tm[k][lv?0:1];
          if(mode==='Instanced'){ let n=0; for(let c=0;c<CN*CN;c++){ if(!vis[c]||hi[c]!==lv||!ty.count[c]) continue; this.stage.set(ty.data.subarray(ty.start[c]*8,(ty.start[c]+ty.count[c])*8),n*8); n+=ty.count[c]; }
            if(n){ m.drawData(this.stage.subarray(0,n*8),n); calls++; } }
          else { m.upload(ty.data); let drawn=0;
            for(let c=0;c<CN*CN;c++){ if(!vis[c]||hi[c]!==lv||!ty.count[c]) continue;
              if(mode==='Per chunk'){ m.draw(ty.count[c],ty.start[c]); calls++; }
              else for(let j=0;j<ty.count[c]&&drawn<4000;j++,drawn++){ m.draw(1,ty.start[c]+j); calls++; } }
            m.at(0); gl.bindVertexArray(quadVAO); } } });
      if(!shadow&&orbN){ mat(5); M.sphL.drawData(this.orbs.subarray(0,orbN*8),orbN); calls++; }
      return calls; };
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS);
    if(NC>0){ target(this.atlas); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(2,4);
      for(let i=0;i<NC;i++){ this.atlas.tile(i); drawScene(this.p.depth,{uVP:cs.mats[i]},true); }
      gl.disable(gl.POLYGON_OFFSET_FILL); }
    target(this.g); gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    const vw=['Final','Light tiles heat-map','AO buffer','Normals'].indexOf(P.view), amb=night?.5:.45;
    const calls=drawScene(this.p.main,{uVP:VP,uEye:eye,uCamF:cam.f,uSunL:sunL,uSunC:sunC,uSkyT:skyT,uSkyB:skyB,uAmbC:[amb,amb,amb],uWin:P.windows,uNight:night?1:Math.max(0,1-P.timeOfDay*10),
      uView:{i:vw},uShowC:P.showCascades,uEmis:[4,3.6,3],...FXR.fplusU(lt,this.tl,P.tiled),...FXR.csmU(this.atlas,cs,NC,P.pcf,VP)},false);
    gl.disable(gl.DEPTH_TEST);
    const CU=FXR.camU(eye,cam,zoom,aspect);
    if(P.hbao) FXR.hbao.run({nTex:this.g.T[1],dTex:this.g.T[1],camU:CU,dst:this.aoA,tmp:this.aoB,radius:P.aoRadius,strength:P.aoStrength});
    else { target(this.aoA); gl.clearColor(1,1,1,1); gl.clear(gl.COLOR_BUFFER_BIT); }
    pass(this.p.comp,{...CU,uG0:this.g.T[0],uG1:this.g.T[1],uG2:this.g.T[2],uAO:this.aoA,uSkyT:skyT,uSkyB:skyB,uSunL:sunL,uSunC:sunC,uFog:P.fog,uView:{i:vw}},out);
    // guest effect, soft-faded against this scene's depth
    const g=this.guestFx; if(g&&g.guestDraw&&vw===0) g.guestDraw({target:out,VP,cam,eye,dist:this.g.T[1],sunL,sunC:sunC.map(v=>v*.6),amb:skyB.map((v,i)=>v*.6+skyT[i]*.4),
      off:[0,0,0],scale:P.guestScale,fire:P.guest.startsWith('Burning')?[1,.4,.1]:[0,0,0]},state[g.id].fx,t);
    this.stats=`draws ${calls+NC*5} · props ${vC}/${total} visible · frustum-culled ${fC} · occluded ${oC} · lights ${lt.n} (${(this.tl.sum/(this.tl.tx*this.tl.ty)).toFixed(1)}/tile) · cascades ${NC}`;
  },
  hud(){ return this.stats||''; },
  light(){ return this.cam&&this.sunL&&this.sunL[1]>.05?camProject(this.cam,[this.sunL[0]*200,this.sunL[1]*200,this.sunL[2]*200],1/Math.tan(.45)):[.5,1.3]; },
  pointer(e,P){ P.orbit=clamp(P.orbit-e.dx*4,-3.14,3.14); P.camHeight=clamp(P.camHeight-e.dy*30,1.2,60); return ['orbit','camHeight']; }
};
