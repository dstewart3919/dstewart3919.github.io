/* =====================================================================
   Predator Engine · water system · the patrol boat (sea_boat.js): class SeaBoat, a system that keeps its own state (Boat). Ported from sea-state-ocean.
   The patrol boat from the Rig & Motion Lab (cv/boats/patrol.js, the same packed glTF format as the cars), drawn with its own materials: the photo-textured deck,
   tri-planar gelcoat and carbon, rubber, chrome, tinted glass, glowing hardware. Its two jet nozzles are skinned bones that swing as it steers.
     Float    cell buoyancy (from roll-pit): 28 columns are ray-cast through the hull mesh at load. Each feels the sea's real height under it (GameEngine.waterAt, so it
              works on both sea models), with damping. On top: hull drag, planing lift that raises the bow as speed builds, jet thrust that only bites while the stern is
              wet, a planing-hull roll moment that leans it into turns. It rights itself if it capsizes.
     Hits     it bounces off the sea stacks and the buoys, and it grounds on the land and the sea bed in the shallows (a spring under each column the ground reaches).
     Drive    camera mode "Boat": W / S or the arrows throttle, A / D steer the jets, Shift boosts, Space brakes; on a phone a stick, Boost and Brake.
     Camera   a chase camera that swings back behind the boat; drag to orbit, pinch or wheel for distance. Looking down it rides at least 1.1 m above the waves; drag
              upward and that floor lets go, so it sinks through the surface (and the waterline lens) to watch the hull from below.
     Boat.update(engine,dt,P) · Boat.draw(engine,P,U,depth,cascade) · Boat.drive{x,y,boost,brake} · GE.boat() / GE.boat({throttle,steer,boost,brake,reset})
   Not here yet (next stages of the port): the wake and its foam (sea_wake.js), spray and splashes (sea_spray.js), the water clipped inside the hull.
   Budget: 7 draws (about 57,000 triangles) while the boat is in view, 2 more in each near shadow cascade; the physics is a few hundred multiplications a frame.
   ===================================================================== */
const SEAB_RHO=1025, SEAB_G=9.81, SEAB_SRC='cv/boats/patrol.js';
const seabQmul=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]], seabQconj=q=>[-q[0],-q[1],-q[2],q[3]];
function seabQrot(q,v){ const x=q[0], y=q[1], z=q[2], w=q[3], tx=2*(y*v[2]-z*v[1]), ty=2*(z*v[0]-x*v[2]), tz=2*(x*v[1]-y*v[0]); return [v[0]+w*tx+y*tz-z*ty,v[1]+w*ty+z*tx-x*tz,v[2]+w*tz+x*ty-y*tx]; }
function seabQnorm(q){ const l=Math.hypot(q[0],q[1],q[2],q[3])||1; return [q[0]/l,q[1]/l,q[2]/l,q[3]/l]; }
const SEAB_VS=`#version 300 es
  precision highp float; precision highp int; layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec4 aCol; layout(location=3) in float aJoint; layout(location=4) in vec2 aUV; layout(location=5) in vec4 aDet;
  uniform mat4 uVP,uModel,uBones[4]; uniform vec4 uWL; ${GE_BEND} out vec3 vW,vN,vOP,vON; out vec4 vCol,vDet; out vec2 vUV; out float vWL;
  void main(){ mat4 Bm=uBones[int(clamp(aJoint,0.,3.)+.5)]; vec4 lp=Bm*vec4(aPos,1.), wp=uModel*lp; vW=wp.xyz; vN=mat3(uModel)*(mat3(Bm)*aNor); vCol=aCol; vUV=aUV; vDet=aDet; vOP=aPos; vON=aNor;
    vWL=uWL.x+uWL.y*(wp.x-uModel[3].x)+uWL.z*(wp.z-uModel[3].z);   /* the sea's height here: its level under the boat and its slope (the waves are far longer than the hull's triangles) */
    gl_Position=uVP*vec4(geBend(vW),1.); }`;
const SEAB_FS=()=>GE_HEAD+`in vec3 vW,vN,vOP,vON; in vec4 vCol,vDet; in vec2 vUV; in float vWL; layout(location=0) out vec4 o0; ${GE_COMMON}
  uniform samplerCube uSkyCube; uniform sampler2D uBaseTex,uNormTex; uniform int uMat,uTri,uHasBase,uHasNorm; uniform vec4 uBaseCol; uniform float uRough,uMetal,uNScale,uTexS; uniform vec3 uTint; uniform mat3 uRot;
  float ggx(float nh,float a){ float a2=a*a, d=nh*nh*(a2-1.)+1.; return a2/(3.14159*d*d); }
  vec3 env(vec3 R,float r){ vec3 c=textureLod(uSkyCube,R,r*7.).rgb; return mix(c,mix(uAmbG,uAmbS,.3)*.6,smoothstep(0.,-.25,R.y)); }
  vec4 triS(sampler2D t,vec3 p,vec3 w){ return texture(t,p.zy)*w.x+texture(t,p.xz)*w.y+texture(t,p.xy)*w.z; }
  void main(){ vec3 n=normalize(vN); float dist=length(vW-uEye); vec3 V=(uEye-vW)/dist; vec3 alb=vCol.rgb*uBaseCol.rgb, emis=vec3(0.); float ao=1., rough=uRough, metal=uMetal;
    vec3 wn=pow(abs(vON),vec3(4.)); wn/=wn.x+wn.y+wn.z+1e-5; vec3 tp=vOP*uTexS;
    if(uMat==5){ ao=vCol.a; metal=vDet.w; emis=vCol.rgb*vDet.z*4.; }   /* hardware: baked occlusion in the colour's alpha, metal and glow in the detail stream */
    if(uHasBase==1) alb*=uTri==1?triS(uBaseTex,tp,wn).rgb:texture(uBaseTex,vUV).rgb;
    if(uHasNorm==1){ if(uTri==1){ vec3 tx=texture(uNormTex,tp.zy).xyz*2.-1., ty=texture(uNormTex,tp.xz).xyz*2.-1., tz=texture(uNormTex,tp.xy).xyz*2.-1.;
        n=normalize(uRot*normalize(vON+(wn.x*vec3(0.,tx.y,tx.x)+wn.y*vec3(ty.x,0.,ty.y)+wn.z*vec3(tz.x,tz.y,0.))*uNScale)); }
      else { vec3 tn=texture(uNormTex,vUV).xyz*2.-1.; tn.xy*=uNScale; vec3 dp1=dFdx(vW), dp2=dFdy(vW); vec2 du1=dFdx(vUV), du2=dFdy(vUV); vec3 p2=cross(dp2,n), p1=cross(n,dp1), T=p2*du1.x+p1*du2.x, B=p2*du1.y+p1*du2.y;
        float im=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-12)); n=normalize(mat3(T*im,B*im,n)*tn); } }
    if(!gl_FrontFacing) n=-n;
    float wet=1.-smoothstep(0.,.55,vW.y-vWL); if(uMat!=8&&uMat!=9){ alb*=mix(1.,.72,wet); rough=mix(rough,rough*.5,wet); }   /* a dark, glossy band where the sea has just been */
    int ci; float sh=geShadow(vW,n,ci), nl=max(dot(n,uSunL),0.), nv=max(dot(n,V),.02); vec3 H=normalize(uSunL+V); float nh=max(dot(n,H),0.), lh=max(dot(uSunL,H),.05);
    vec3 F0=mix(vec3(.04),alb,metal); float a=max(rough*rough,.0036); vec3 Fh=F0+(1.-F0)*pow(1.-lh,5.), Fr=F0+(max(vec3(1.-rough),F0)-F0)*pow(1.-nv,5.), amb=mix(uAmbG,uAmbS,n.y*.5+.5), R=reflect(-V,n);
    vec3 spec=uSunC*sh*nl*ggx(nh,a)/(4.*lh*lh);
    if(uMat==8){ float Fg=.04+.96*pow(1.-nv,5.); vec3 refl=env(R,.02)*Fg+spec*Fg, body=(uSunC*nl*sh*.3+amb)*uTint; float al=clamp(uBaseCol.a+(1.-uBaseCol.a)*Fg+dot(refl,vec3(.2126,.7152,.0722))*.3,.04,1.);
      vec3 gc=min(refl+body*uBaseCol.a,vec3(3e4)); o0=vec4(geFog(gc*uExp,-V,dist)*al,al); return; }   /* tinted glass: mostly reflection, premultiplied */
    vec3 c=alb*(1.-metal)*(uSunC*nl*sh+amb*ao)+env(R,rough)*Fr*ao*(.55+.45*sh)+spec*Fh+emis;
    o0=vec4(geFog(min(c,vec3(3e4))*uExp,-V,dist),min(dist,4.9e4)); }`;

class SeaBoat extends PESystem {
  constructor(){ super('water.boat',{label:'Water: patrol boat',file:'sea_boat.js',groups:['Water'],isOn:P=>!!(P.boat||P.camMode===GE_CAM[5])});
    Object.assign(this,{ready:false,loading:false,failed:'',on:false,msg:'',prims:[],jets:[],cells:[],wh:[],beam:new Float32Array(16),
      pos:[0,.25,0],q:[0,0,0,1],v:[0,0,0],w:[0,0,0],cg:[0,.55,0],mass:3000,I:[1,1,1],throttle:0,nozzle:0,boost:0,speed:0,draft:.3,flipT:0,slam:0,sternWet:0,wet:0,aground:0,
      M:new Float32Array(16),rot:new Float32Array(9),bones:new Float32Array(64),wl:[0,0,0,0],
      Tmax:18000,cFwd:70,cFwdL:300,cLat:4000,cLatL:1500,cYaw:38000,cYaw2:30000,cLift:61,liftX:2.2,cdamp:900,
      drive:{x:0,y:0,boost:0,brake:0},api:null,keys:new Set(),gen:-1,
      chaseYaw:0,orbYaw:0,orbPitch:.2,orbDist:11,orbIdle:9,chaseT:[0,1.5,0],camE:[0,3,-11],ui:null}); }
  /* ---------- loading: fetch the packed model, inflate it, one vertex array per material, the jets' pivots, the buoyancy columns ---------- */
  load(host){ if(this.ready||this.loading||this.failed) return; this.loading=true; this.msg='Loading the patrol boat (1.7 MB)';
    (async()=>{ try{ if(typeof DecompressionStream==='undefined') throw new Error('this browser cannot unpack the boat model');
        const r=await fetch(SEAB_SRC); if(!r.ok) throw new Error(SEAB_SRC+' '+r.status); const txt=await r.text(), b64=txt.slice(txt.indexOf('"')+1,txt.lastIndexOf('"')), s=atob(b64), u=new Uint8Array(s.length); for(let i=0;i<s.length;i++) u[i]=s.charCodeAt(i);
        this.build(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()); this.loading=false; this.ready=true; this.msg=''; this.gen=-1; host.events.emit('asset.loaded',{id:'boat.patrol'}); }
      catch(e){ console.error('boat',e); this.failed=String(e&&e.message||e).slice(0,80); this.msg='The boat could not load ('+this.failed+')'; this.loading=false; if(typeof PELog!=='undefined') PELog.add('boat',this.failed); } })(); }
  build(buf){ const dv=new DataView(buf), jl=dv.getUint32(12,true), js=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,20,jl))), bin=new Uint8Array(buf,28+jl,dv.getUint32(20+jl,true));
    const NC={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16}, TA={5126:Float32Array,5121:Uint8Array,5123:Uint16Array,5125:Uint32Array,5120:Int8Array,5122:Int16Array}, GLT={5126:gl.FLOAT,5121:gl.UNSIGNED_BYTE,5123:gl.UNSIGNED_SHORT,5125:gl.UNSIGNED_INT,5120:gl.BYTE,5122:gl.SHORT};
    const acc=i=>{ const a=js.accessors[i], bv=js.bufferViews[a.bufferView], T=TA[a.componentType], nc=NC[a.type], es=T.BYTES_PER_ELEMENT, off=(bv.byteOffset||0)+(a.byteOffset||0), st=bv.byteStride||nc*es, out=new T(a.count*nc);
      if(st===nc*es) out.set(new T(bin.slice(off,off+a.count*nc*es).buffer)); else for(let k=0;k<a.count;k++) out.set(new T(bin.slice(off+k*st,off+k*st+nc*es).buffer),k*nc); return {data:out,nc,ct:a.componentType,norm:!!a.normalized,count:a.count}; };
    const an=gl.getExtension('EXT_texture_filter_anisotropic'), texs=new Map();
    /* a texture starts as one flat texel and is filled in when its picture has been decoded (the hull is drawn straight away) */
    const loadTex=(ti,srgb)=>{ if(ti===undefined) return null; const key=ti+(srgb?'s':'l'); if(texs.has(key)) return texs.get(key); const t=gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,t);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(srgb?[225,225,225,255]:[128,128,255,255])); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR); gl.bindTexture(gl.TEXTURE_2D,null); texs.set(key,t);
      const tx=js.textures[ti], ext=tx.extensions&&tx.extensions.EXT_texture_webp, im=js.images[tx.source!==undefined?tx.source:ext&&ext.source]; if(!im) return t;
      const bv=js.bufferViews[im.bufferView], o=bv.byteOffset||0, blob=new Blob([bin.slice(o,o+bv.byteLength)],{type:im.mimeType||'image/webp'});
      createImageBitmap(blob,{colorSpaceConversion:'none',premultiplyAlpha:'none'}).catch(()=>createImageBitmap(blob)).then(bmp=>{ const fy=gl.getParameter(gl.UNPACK_FLIP_Y_WEBGL), pm=gl.getParameter(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,t);
        gl.texImage2D(gl.TEXTURE_2D,0,srgb?gl.SRGB8_ALPHA8:gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,bmp); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT); if(an) gl.texParameterf(gl.TEXTURE_2D,an.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(8,gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
        gl.bindTexture(gl.TEXTURE_2D,null); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,fy); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,pm); if(bmp.close) bmp.close(); }).catch(()=>{});
      return t; };
    const prims=js.meshes[0].primitives; this.prims=[]; let tris=0;
    for(const pr of prims){ const at=pr.attributes, vao=gl.createVertexArray(); gl.bindVertexArray(vao);
      const put=(ai,loc,size,normDefault)=>{ if(ai===undefined) return false; const a=acc(ai), b=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,b); gl.bufferData(gl.ARRAY_BUFFER,a.data,gl.STATIC_DRAW); gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc,size||a.nc,GLT[a.ct],a.ct===5126?false:(normDefault!==undefined?normDefault:a.norm),size&&size<a.nc?a.nc*TA[a.ct].BYTES_PER_ELEMENT:0,0); return true; };
      put(at.POSITION,0); put(at.NORMAL,1); const has={col:put(at.COLOR_0,2,0,true),joint:put(at.JOINTS_0,3,1,false),uv:put(at.TEXCOORD_0,4),det:put(at._DETAIL,5,0,true)};
      const ia=acc(pr.indices), ib=gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,ia.data,gl.STATIC_DRAW); gl.bindVertexArray(null); tris+=ia.count/3;
      const mat=js.materials[pr.material]||{}, pbr=mat.pbrMetallicRoughness||{}, ex=mat.extras||{}, glass=!!(ex.glass||(mat.extensions&&mat.extensions.KHR_materials_transmission));
      this.prims.push({vao,count:ia.count,itype:GLT[ia.ct],has,name:mat.name||'',mat:glass?8:(ex.reflect?9:(ex.procedural==='mech'||ex.procedural==='hull'?5:0)),tri:has.uv?0:1,
        base:loadTex(pbr.baseColorTexture&&pbr.baseColorTexture.index,true),norm:loadTex(mat.normalTexture&&mat.normalTexture.index,false),baseCol:pbr.baseColorFactor||[1,1,1,1],rough:pbr.roughnessFactor??1,metal:pbr.metallicFactor??1,
        nScale:mat.normalTexture&&mat.normalTexture.scale!==undefined?mat.normalTexture.scale:1,texS:(ex.matScale||1)*(ex.texTile||1)*.5,tint:(ex.glass&&ex.glass.tint)||[1,1,1],blend:glass||mat.alphaMode==='BLEND'}); }
    gl.bindVertexArray(typeof quadVAO!=='undefined'?quadVAO:null); this.tris=tris;
    /* the jets' pivots from the skeleton (the bones carry a translation only) */
    const parent=[]; js.nodes.forEach((n,i)=>(n.children||[]).forEach(c=>{ parent[c]=i; })); const gpos=i=>{ const p=[0,0,0]; for(let k=i;k!==undefined;k=parent[k]){ const t=js.nodes[k].translation||[0,0,0]; p[0]+=t[0]; p[1]+=t[1]; p[2]+=t[2]; } return p; };
    const skin=js.skins&&js.skins[0]; this.jets=[]; if(skin) skin.joints.forEach((j,k)=>{ if(/jet/i.test(js.nodes[j].name||'')&&k<4) this.jets.push({k,p:gpos(j)}); });
    /* the hull's hydrostatics: vertical ray casts give the buoyancy columns */
    const hp=prims.find(pr=>/hull/i.test((js.materials[pr.material]||{}).name||''))||prims[0], HP=acc(hp.attributes.POSITION).data, HI=acc(hp.indices).data; let hbMax=0, zMin=1e9, zMax=-1e9;
    for(let i=0;i<HP.length;i+=3){ if(HP[i+1]<.9) hbMax=Math.max(hbMax,Math.abs(HP[i])); zMin=Math.min(zMin,HP[i+2]); zMax=Math.max(zMax,HP[i+2]); }
    const NXc=4, NZc=9, cw=hbMax*2/NXc, cl=(zMax-zMin)/NZc; this.cells=[];
    for(let kz=0;kz<NZc;kz++) for(let kx=0;kx<NXc;kx++){ const px=-hbMax+(kx+.5)*cw, pz=zMin+(kz+.5)*cl; let lo=1e9;
      for(let t=0;t<HI.length;t+=3){ const a=HI[t]*3, b=HI[t+1]*3, c=HI[t+2]*3, ax=HP[a], az=HP[a+2], bx=HP[b], bz=HP[b+2], cx=HP[c], cz=HP[c+2], d=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz); if(Math.abs(d)<1e-12) continue;
        const u=((bz-cz)*(px-cx)+(cx-bx)*(pz-cz))/d, v=((cz-az)*(px-cx)+(ax-cx)*(pz-cz))/d, w=1-u-v; if(u<-1e-6||v<-1e-6||w<-1e-6) continue; lo=Math.min(lo,u*HP[a+1]+v*HP[b+1]+w*HP[c+1]); }
      if(lo<.9) this.cells.push({x:px,z:pz,yb:lo,h:1-lo,A:cw*cl}); }
    const D0=.3; let V0=0, Mz=0; for(const c of this.cells){ const s=c.A*clamp(D0-c.yb,0,c.h); V0+=s; Mz+=s*c.z; }
    this.mass=SEAB_RHO*V0; this.cg=[0,.55,Mz/V0]; const Lh=zMax-zMin, Bh=hbMax*2, Hh=1.4, m=this.mass; this.I=[m*(Lh*Lh+Hh*Hh)/12*.75,m*(Lh*Lh+Bh*Bh)/12*.75,m*(Bh*Bh+Hh*Hh)/12*.75]; this.wh=this.cells.map(()=>0); this.len=Lh; this.beamW=Bh; }
  /* ---------- where it starts: on the open sea off the island's shore, beam on to the land ---------- */
  spawn(host){ const A=host.bmAnchor?host.bmAnchor('sea'):{x:0,z:0,a:0}, yaw=A.a+Math.PI/2, lvl=host.stillWaterAt?host.stillWaterAt(A.x,A.z):0;
    this.pos=[A.x,(lvl>-1e6?lvl:0)+.25,A.z]; this.q=[0,Math.sin(yaw/2),0,Math.cos(yaw/2)]; this.v=[0,0,0]; this.w=[0,0,0]; this.throttle=0; this.nozzle=0; this.boost=0; this.flipT=0; this.slam=0;
    this.chaseYaw=yaw; this.orbYaw=0; this.orbIdle=9; this.chaseT=[this.pos[0],this.pos[1]+1.25,this.pos[2]]; this.gen=host.genN; this.matrices(); }
  point(l){ const r=seabQrot(this.q,[l[0]-this.cg[0],l[1]-this.cg[1],l[2]-this.cg[2]]); return [this.pos[0]+r[0],this.pos[1]+r[1],this.pos[2]+r[2]]; }
  vel(p){ const r=[p[0]-this.pos[0],p[1]-this.pos[1],p[2]-this.pos[2]], v=this.v, w=this.w; return [v[0]+w[1]*r[2]-w[2]*r[1],v[1]+w[2]*r[0]-w[0]*r[2],v[2]+w[0]*r[1]-w[1]*r[0]]; }
  /* ---------- one physics sub-step ---------- */
  substep(h,host,land){ const B=this, F=[0,-B.mass*SEAB_G,0], T=[0,0,0];
    const add=(f,p)=>{ F[0]+=f[0]; F[1]+=f[1]; F[2]+=f[2]; const r=[p[0]-B.pos[0],p[1]-B.pos[1],p[2]-B.pos[2]]; T[0]+=r[1]*f[2]-r[2]*f[1]; T[1]+=r[2]*f[0]-r[0]*f[2]; T[2]+=r[0]*f[1]-r[1]*f[0]; };
    let wet=0, stern=0, slam=0, keel=-1, ground=0;
    for(let i=0;i<B.cells.length;i++){ const c=B.cells[i], pb=B.point([c.x,c.yb,c.z]), depth=B.wh[i]-pb[1]; if(Math.abs(c.x)<.6) keel=Math.max(keel,depth);
      if(land){ const g=host.hAt(pb[0],pb[2]); if(g>pb[1]){ const pen=Math.min(g-pb[1],.6), vp=B.vel(pb); add([-vp[0]*c.A*7000*pen,(70000*pen-9000*vp[1])*c.A,-vp[2]*c.A*7000*pen],pb); ground++; } }   /* aground: the sea bed holds it up and drags at it */
      const sub=Math.min(Math.max(depth,0),c.h); if(sub<=0) continue; const f=sub/c.h, p=[pb[0],pb[1]+sub*.5,pb[2]], vp=B.vel(p); wet+=f;
      if(c.z<-2.5) stern=Math.max(stern,Math.min(1,depth/.2)); if(c.z>1.5&&vp[1]<-1.5) slam+=(-vp[1]-1.5)*f;
      const dmp=-B.cdamp*c.A*f; add([vp[0]*dmp*.1,SEAB_RHO*SEAB_G*c.A*sub+vp[1]*dmp,vp[2]*dmp*.1],p); }
    wet/=Math.max(1,B.cells.length); const wf=Math.min(1,wet*5), qi=seabQconj(B.q), vb=seabQrot(qi,B.v), wb=seabQrot(qi,B.w);
    if(wf>0){ add(seabQrot(B.q,[-(B.cLatL*vb[0]+B.cLat*vb[0]*Math.abs(vb[0]))*wf,0,0]),B.point([0,B.cg[1]-.12,B.cg[2]-.35])); add(seabQrot(B.q,[0,0,-(B.cFwdL*vb[2]+B.cFwd*vb[2]*Math.abs(vb[2]))*wf]),B.point([0,.35,B.cg[2]]));
      /* planing lift saturates as the hull rises, and its centre moves aft with speed, flattening the trim */
      const u=Math.max(vb[2],0), up=seabQrot(B.q,[0,1,0]), lift=Math.min(B.cLift*u*u,.9*B.mass*SEAB_G)*wf; add([up[0]*lift,up[1]*lift,up[2]*lift],B.point([0,.2,B.cg[2]+B.liftX*clamp(1.45-u/30,.6,1)])); }
    if(stern>0){ const tq=(B.throttle>=0?B.throttle*B.Tmax*(1+.45*B.boost):B.throttle*B.Tmax*.5)*stern, d=seabQrot(B.q,[Math.sin(B.nozzle),0,Math.cos(B.nozzle)]); add([d[0]*tq,d[1]*tq,d[2]*tq],B.point([0,.45,-4.2])); }
    const yd=(B.cYaw*wf+3000)*wb[1]+B.cYaw2*wf*wb[1]*Math.abs(wb[1]);
    /* a planing V-bottom carries its lift on the low side, so it stays level and leans into turns */
    const xw=seabQrot(B.q,[1,0,0]), pf=clamp(wet*20,0,1), dyn=pf*clamp(vb[2]/6,0,1), roll=Math.asin(clamp(xw[1],-1,1)), rollT=clamp(-.05*wb[1]*Math.max(vb[2],0),-.3,.3);
    const tRoll=-B.mass*SEAB_G*.75*dyn*(roll-rollT)-(2500+6500*pf)*wb[2], td=seabQrot(B.q,[-wb[0]*(4000+9000*pf),-yd,tRoll]); T[0]+=td[0]; T[1]+=td[1]; T[2]+=td[2];
    for(let k=0;k<3;k++){ B.v[k]+=F[k]/B.mass*h; B.pos[k]+=B.v[k]*h; }
    const tb=seabQrot(qi,T), I=B.I, Iw=[I[0]*wb[0],I[1]*wb[1],I[2]*wb[2]], gy=[wb[1]*Iw[2]-wb[2]*Iw[1],wb[2]*Iw[0]-wb[0]*Iw[2],wb[0]*Iw[1]-wb[1]*Iw[0]]; for(let k=0;k<3;k++) wb[k]+=(tb[k]-gy[k])/I[k]*h;
    B.w=seabQrot(B.q,wb); const dq=seabQmul([B.w[0],B.w[1],B.w[2],0],B.q); B.q=seabQnorm([B.q[0]+.5*dq[0]*h,B.q[1]+.5*dq[1]*h,B.q[2]+.5*dq[2]*h,B.q[3]+.5*dq[3]*h]);
    B.wet=wet; B.sternWet=stern; B.slam=Math.max(B.slam,slam); B.draft=clamp(keel,0,.7); B.aground=ground; }
  /* it bounces off the sea stacks and the buoys (circles in plan, as the example has them) */
  collide(host,P){ const B=this, S=host.props, obs=[]; if(S&&P.props!==false&&host.baseWater){ S.rocks.forEach((q,i)=>obs.push([q[0],q[1],GP_ROCKS[i][0]*1.05])); S.buoys.forEach(q=>obs.push([q[0],q[1],1])); } B.hit=0;
    for(const lp of [[0,.5,4.35],[0,.5,-4.05],[1.05,.6,.2],[-1.05,.6,.2],[.8,.6,2.6],[-.8,.6,2.6],[.95,.6,-3.5],[-.95,.6,-3.5]]){ const p=B.point(lp);
      for(const [ox,oz,r] of obs){ const dx=p[0]-ox, dz=p[2]-oz, d=Math.hypot(dx,dz); if(d>=r||d<1e-4) continue; const nx=dx/d, nz=dz/d; B.pos[0]+=nx*(r-d); B.pos[2]+=nz*(r-d);
        const vp=B.vel(p), vn=vp[0]*nx+vp[2]*nz; if(vn<0){ B.v[0]-=1.35*vn*nx; B.v[2]-=1.35*vn*nz; B.w=B.w.map(x=>x*.6); B.slam=Math.max(B.slam,-vn*1.5); if(vn<-1.2){ B.hit=-vn; host.events.emit('boat.hit',{at:p,speed:+(-vn).toFixed(1)}); } } } } }
  matrices(){ const B=this, x=B.q[0], y=B.q[1], z=B.q[2], w=B.q[3], r00=1-2*(y*y+z*z), r01=2*(x*y-z*w), r02=2*(x*z+y*w), r10=2*(x*y+z*w), r11=1-2*(x*x+z*z), r12=2*(y*z-x*w), r20=2*(x*z-y*w), r21=2*(y*z+x*w), r22=1-2*(x*x+y*y), c=B.cg, p=B.pos;
    const tx=p[0]-(r00*c[0]+r01*c[1]+r02*c[2]), ty=p[1]-(r10*c[0]+r11*c[1]+r12*c[2]), tz=p[2]-(r20*c[0]+r21*c[1]+r22*c[2]); B.M.set([r00,r10,r20,0,r01,r11,r21,0,r02,r12,r22,0,tx,ty,tz,1]); B.rot.set([r00,r10,r20,r01,r11,r21,r02,r12,r22]);
    for(let j=0;j<4;j++) B.bones.set([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],j*16); const cb=Math.cos(B.nozzle), sb=Math.sin(B.nozzle);
    for(const jt of B.jets){ const px=jt.p[0], pz=jt.p[2]; B.bones.set([cb,0,-sb,0,0,1,0,0,sb,0,cb,0,px-(cb*px+sb*pz),0,pz-(-sb*px+cb*pz),1],jt.k*16); } }
  /* ---------- per frame: load, place, read the controls, float, hit things, right itself, follow with the camera ---------- */
  update(host,dt,P){ const B=this, mode=P.camMode===GE_CAM[5], want=!!(P.boat||mode); B.on=false; if(mode&&!B.ui) host.playSync(P); if(!mode&&B.ui) B.overlay(host,false); if(!want) return;
    if(!host.baseWater){ B.msg='The boat needs a sea (turn on "Base water")'; return; } B.load(host); if(!B.ready||!host.HW) return; if(B.msg&&!B.failed) B.msg=''; if(B.gen!==host.genN) B.spawn(host); B.on=true;
    let thr=0, st=0, boost=0, brake=0; const K=B.keys, D=B.drive, A=B.api;
    if(mode){ if(K.has('KeyW')||K.has('ArrowUp')) thr+=1; if(K.has('KeyS')||K.has('ArrowDown')) thr-=1; if(K.has('KeyD')||K.has('ArrowRight')) st+=1; if(K.has('KeyA')||K.has('ArrowLeft')) st-=1; thr+=D.y; st+=D.x; boost=(K.has('ShiftLeft')||K.has('ShiftRight')||D.boost)?1:0; brake=(K.has('Space')||D.brake)?1:0; }
    if(A){ thr+=A.throttle||0; st+=A.steer||0; boost=boost||A.boost?1:0; brake=brake||A.brake?1:0; }
    thr=clamp(thr,-1,1); st=clamp(st,-1,1); const vb=seabQrot(seabQconj(B.q),B.v); if(brake) thr=vb[2]>.6?-1:0;
    B.throttle+=(thr-B.throttle)*(1-Math.exp(-dt*2.6)); B.boost+=(boost-B.boost)*(1-Math.exp(-dt*3)); B.nozzle+=clamp(st*.5-B.nozzle,-2.4*dt,2.4*dt);   /* steering right aims the jets' push to port (the hull's +x): the stern goes left and the bow turns right */
    for(let i=0;i<B.cells.length;i++){ const c=B.cells[i], p=B.point([c.x,c.yb,c.z]), h=host.waterAt(p[0],p[2]); B.wh[i]=h>-1e6?h:-1e6; }
    /* the sea's level and slope under the hull, for the wet band the shader draws */
    { const p=B.pos, h0=host.waterAt(p[0],p[2]), hx=host.waterAt(p[0]+2,p[2]), hz=host.waterAt(p[0],p[2]+2); B.wl=[h0,(hx-h0)/2,(hz-h0)/2,0]; }
    const e=4, land=Math.max(host.hAt(B.pos[0],B.pos[2]),host.hAt(B.pos[0]+e,B.pos[2]),host.hAt(B.pos[0]-e,B.pos[2]),host.hAt(B.pos[0],B.pos[2]+e),host.hAt(B.pos[0],B.pos[2]-e))>B.pos[1]-2.5;
    B.slam*=Math.exp(-dt*6); const n=Math.max(1,Math.min(8,Math.ceil(dt*120))); for(let i=0;i<n;i++) B.substep(dt/n,host,land);
    B.collide(host,P);
    if(![...B.pos,...B.v,...B.w,...B.q].every(Number.isFinite)) B.spawn(host);
    B.speed=Math.hypot(B.v[0],B.v[2]); const up=seabQrot(B.q,[0,1,0]); B.flipT=up[1]<.3?B.flipT+dt:0;
    if(B.flipT>1.6){ const f=seabQrot(B.q,[0,0,1]), yaw=Math.atan2(f[0],f[2]); B.q=[0,Math.sin(yaw/2),0,Math.cos(yaw/2)]; B.v=[0,0,0]; B.w=[0,0,0]; B.pos[1]+=.6; B.flipT=0; }   /* capsized for a while: set upright again */
    B.matrices(); B.chase(host,dt); if(B.ui) B.uiTick(); }
  /* the chase camera: behind the boat, eased; the drag's orbit swings back after two seconds under way */
  chase(host,dt){ const B=this, f=seabQrot(B.q,[0,0,1]); let dy=Math.atan2(f[0],f[2])-B.chaseYaw; dy=Math.atan2(Math.sin(dy),Math.cos(dy)); B.chaseYaw+=dy*(1-Math.exp(-dt*2.4));
    B.orbYaw=Math.atan2(Math.sin(B.orbYaw),Math.cos(B.orbYaw)); B.orbIdle+=dt; if(B.orbIdle>2&&B.speed>3) B.orbYaw*=Math.exp(-dt*.9);
    const cy=B.chaseYaw+B.orbYaw, tg=[B.pos[0],B.pos[1]+1.25,B.pos[2]]; for(let k=0;k<3;k++) B.chaseT[k]+=(tg[k]-B.chaseT[k])*(1-Math.exp(-dt*9));
    const p=B.orbPitch, D=B.orbDist, c=Math.cos(p), cam=[B.chaseT[0]-Math.sin(cy)*c*D,B.chaseT[1]+Math.sin(p)*D,B.chaseT[2]-Math.cos(cy)*c*D];
    /* looking down at the boat the camera rides at least 1.1 m above the waves; dragging it low lets that floor go gradually, so it sinks through the surface instead of popping under */
    const hc=host.waterAt(cam[0],cam[2]), t=clamp((.05-p)/.37,0,1), keep=1-t*t*(3-2*t); if(hc>-1e6) cam[1]+=keep*Math.max(hc+1.1-cam[1],0); cam[1]=Math.max(cam[1],host.hAt(cam[0],cam[2])+.8); B.camE=cam; }
  /* ---------- drawing: the main pass (opaque parts, then the glass) and the two near shadow cascades ---------- */
  draw(host,P,U,depth,ci){ const B=this; if(!B.on||!B.ready||P.onBoat===false) return; if(depth&&ci>1) return;
    if(!depth){ const p=B.pos, r=6.5; if(!FXR.boxVisible(FXR.planes(U.uVP),[p[0]-r,p[1]-r,p[2]-r],[p[0]+r,p[1]+r,p[2]+r])){ B.vis=false; return; } B.vis=true; }
    const pr=depth?(B.pD||(B.pD=geProgram(GE_HEAD+`out vec4 o; void main(){ o=vec4(0.); }`,SEAB_VS))):(B.pM||(B.pM=geProgram(SEAB_FS(),SEAB_VS)));
    geUse(pr,depth?{uVP:U.uVP,uBendR:0}:U); const L=pr.u; if(!depth){ FXR.refl.bindCube(pr,'uSkyCube',host.sky.tex,12); gl.uniformMatrix3fv(L.uRot,false,B.rot); gl.uniform1i(L.uBaseTex,13); gl.uniform1i(L.uNormTex,14); }
    gl.uniformMatrix4fv(L.uModel,false,B.M); gl.uniformMatrix4fv(L.uBones,false,B.bones); gl.uniform4fv(L.uWL,B.wl);
    gl.vertexAttrib4f(2,1,1,1,1); gl.vertexAttrib4f(3,1,0,0,0); gl.vertexAttrib4f(4,0,0,0,1); gl.vertexAttrib4f(5,0,0,0,0);   /* for the streams a part does not carry */
    const W=B.white||(B.white=(()=>{ const t=gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,t); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,255])); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR); return t; })());
    const part=q=>{ if(!depth){ gl.uniform1i(L.uMat,q.mat); gl.uniform1i(L.uTri,q.tri); gl.uniform1i(L.uHasBase,q.base?1:0); gl.uniform1i(L.uHasNorm,q.norm?1:0); gl.uniform4fv(L.uBaseCol,q.baseCol); gl.uniform1f(L.uRough,q.rough); gl.uniform1f(L.uMetal,q.metal); gl.uniform1f(L.uNScale,q.nScale); gl.uniform1f(L.uTexS,q.texS); gl.uniform3fv(L.uTint,q.tint);
        gl.activeTexture(gl.TEXTURE13); gl.bindTexture(gl.TEXTURE_2D,q.base||W); gl.activeTexture(gl.TEXTURE14); gl.bindTexture(gl.TEXTURE_2D,q.norm||W); }
      gl.bindVertexArray(q.vao); gl.drawElements(gl.TRIANGLES,q.count,q.itype,0); };
    gl.disable(gl.CULL_FACE); for(const q of B.prims) if(!q.blend) part(q);
    if(!depth){ gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE); gl.depthMask(false); for(const q of B.prims) if(q.blend) part(q); gl.depthMask(true); gl.disable(gl.BLEND); }
    gl.vertexAttrib4f(2,0,0,0,1); gl.vertexAttrib4f(3,0,0,0,1); gl.activeTexture(gl.TEXTURE0); gl.bindVertexArray(typeof quadVAO!=='undefined'?quadVAO:null); }
  /* ---------- controls on a phone: a stick for throttle and steering, Boost and Brake to hold ---------- */
  overlay(host,on){ const old=document.getElementById('geBoatUI'); if(old) old.remove(); this.ui=null; this.drive.x=this.drive.y=this.drive.boost=this.drive.brake=0; this.keys.clear(); if(!on) return;
    const root=document.createElement('div'); root.id='geBoatUI'; root.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:30;font:600 13px system-ui,-apple-system,sans-serif;color:#fff;user-select:none;-webkit-user-select:none';
    const glass='position:absolute;pointer-events:auto;touch-action:none;background:rgba(14,15,18,.5);border:1px solid rgba(255,255,255,.22);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);';
    const stick=document.createElement('div'); stick.style.cssText=glass+'left:18px;bottom:112px;width:118px;height:118px;border-radius:50%'; const knob=document.createElement('div'); knob.style.cssText='position:absolute;left:50%;top:50%;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;background:rgba(255,255,255,.75)'; stick.appendChild(knob); root.appendChild(stick);
    const D=this.drive, pt=e=>{ const r=stick.getBoundingClientRect(), max=r.width*.34; let dx=e.clientX-(r.left+r.width/2), dy=e.clientY-(r.top+r.height/2); const l=Math.hypot(dx,dy); if(l>max){ dx*=max/l; dy*=max/l; } knob.style.transform='translate('+dx+'px,'+dy+'px)'; D.x=max>0?dx/max:0; D.y=max>0?-dy/max:0; };
    const up=e=>{ if(stick.hasPointerCapture(e.pointerId)) stick.releasePointerCapture(e.pointerId); D.x=0; D.y=0; knob.style.transform=''; };
    stick.addEventListener('pointerdown',e=>{ e.preventDefault(); e.stopPropagation(); stick.setPointerCapture(e.pointerId); pt(e); }); stick.addEventListener('pointermove',e=>{ if(stick.hasPointerCapture(e.pointerId)) pt(e); }); stick.addEventListener('pointerup',up); stick.addEventListener('pointercancel',up);
    const hold=(css,label,key)=>{ const b=document.createElement('button'); b.type='button'; b.textContent=label; b.style.cssText=glass+'display:flex;align-items:center;justify-content:center;border-radius:999px;color:#fff;font:600 13px system-ui,sans-serif;'+css;
      const set=v=>e=>{ e.preventDefault(); e.stopPropagation(); D[key]=v; b.style.background=v?'rgba(255,255,255,.35)':'rgba(14,15,18,.5)'; }; b.addEventListener('pointerdown',set(1)); b.addEventListener('pointerup',set(0)); b.addEventListener('pointercancel',set(0)); b.addEventListener('pointerleave',set(0)); root.appendChild(b); return b; };
    hold('right:18px;bottom:176px;width:84px;height:52px;','Boost','boost'); hold('right:18px;bottom:112px;width:84px;height:52px;','Brake','brake');
    const info=document.createElement('div'); info.style.cssText='position:absolute;right:14px;top:58px;text-align:right;font:600 13px system-ui,sans-serif;text-shadow:0 1px 3px rgba(0,0,0,.7);font-variant-numeric:tabular-nums'; root.appendChild(info);
    const tip=document.createElement('div'); tip.style.cssText='position:absolute;left:50%;bottom:74px;transform:translateX(-50%);padding:5px 12px;border-radius:999px;background:rgba(18,20,26,.4);font:500 11.5px system-ui,sans-serif;white-space:nowrap;max-width:calc(100vw - 24px);overflow:hidden;text-overflow:ellipsis'; tip.textContent='Stick or W A S D to drive · drag to look round · drag up to go under'; root.appendChild(tip); setTimeout(()=>tip.remove(),7000);
    document.body.appendChild(root); this.ui={root,info,key:''};
    if(!window.__geBoatKeys){ window.__geBoatKeys=1; const ok=e=>typeof cur!=='undefined'&&cur===GameEngine&&Boat.ui&&!/INPUT|SELECT|TEXTAREA/.test((e.target||{}).tagName||'');
      window.addEventListener('keydown',e=>{ if(!ok(e)) return; Boat.keys.add(e.code); if(e.code==='Space'||e.code.startsWith('Arrow')) e.preventDefault(); }); window.addEventListener('keyup',e=>Boat.keys.delete(e.code)); window.addEventListener('blur',()=>Boat.keys.clear()); } }
  uiTick(){ const U=this.ui, k=Math.round(this.speed*1.944)+'|'+Math.round(this.throttle*100)+'|'+this.msg; if(k===U.key) return; U.key=k; U.info.textContent=this.msg||(Math.round(this.speed*1.944)+' kn · throttle '+Math.round(this.throttle*100)+'%'); }
  hud(){ return this.msg?this.msg:this.on?'boat: '+Math.round(this.speed*1.944)+' kn, throttle '+Math.round(this.throttle*100)+'%'+(this.aground?' (aground)':''):''; }
}
const Boat=Predator.system('water.boat',new SeaBoat());
Predator.step('water.boat','float and drive the boat',function(dt,t,P){ Boat.update(this,dt,P); },96);
Predator.busyIf('water.boat',function(P){ return Boat.loading?'loading the boat':''; });
Predator.freshIf('water.boat',function(){ Boat.gen=-1; });   /* a repeatable shot starts the boat from its mooring */
Object.assign(GameEngine,{ passBoat(X){ const {P,geoOn,fin,U,g}=X; if(!geoOn||!fin||!Boat.on) return; target(g); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); Boat.draw(this,P,U,false); this.pm('boat'); }, boatHud(){ return Boat.hud(); } });
Predator.pass({fn:'passBoat',sys:'water.boat',label:'boat',reads:'P geoOn fin U g',makes:'',at:102});
/* camera mode "Boat": the engine's camera follows the chase camera; dragging orbits it and a pinch or the wheel sets its distance */
{ const G=GameEngine, pv=G.playView, pc=G.playCam, ps=G.playSync, zm=G.zoom, ptr=G.pointer, live=P=>P&&P.camMode===GE_CAM[5]&&Boat.on&&Boat.ready;
  G.playView=function(P){ if(live(P)){ const Q=Object.create(P), e=Boat.camE, p=Boat.pos; Q.camDist=clamp(Math.hypot(e[0]-p[0],e[1]-p[1],e[2]-p[2]),3,4000); Q.tx=p[0]; Q.tz=p[2]; Q.pitch=clamp(Boat.orbPitch*57.3,4,80); this.zNear=.25; return Q; } return pv.call(this,P); };
  G.playCam=function(P,eye,ta){ if(live(P)){ const e=Boat.camE, t=Boat.chaseT; eye[0]=e[0]; eye[1]=e[1]; eye[2]=e[2]; ta[0]=t[0]; ta[1]=t[1]; ta[2]=t[2]; this.camUp=[0,1,0]; this.rigFree=true; return; } return pc.call(this,P,eye,ta); };
  G.playSync=function(P){ if(P.camMode===GE_CAM[5]){ const Y=this.playInit(); if(Y.on){ Y.on=false; } if(Y.fly){ Y.fly=false; this.camUp=null; } if(Y.ui){ Y.ui=''; this.playUI(''); } if(this.rigEl) this.rigOverlay(false); if(!Boat.ui) Boat.overlay(this,true); return; } if(Boat.ui) Boat.overlay(this,false); return ps.call(this,P); };
  G.zoom=function(f,P){ if(P&&P.camMode===GE_CAM[5]){ Boat.orbDist=clamp(Boat.orbDist/f,4,40); return null; } return zm.call(this,f,P); };
  G.pointer=function(e,P){ if(P&&P.camMode===GE_CAM[5]){ if(!e.first){ Boat.orbYaw-=e.dx*900*.006; Boat.orbPitch=clamp(Boat.orbPitch+e.dy*400*.004,-.5,1.25); Boat.orbIdle=0; } return; } return ptr.call(this,e,P); }; }
Object.assign(GE,{ /* GE.boat(): where the boat is and what it is doing · GE.boat({throttle,steer,boost,brake}) holds the controls from a script (null lets go) · GE.boat({reset:true}) back to its mooring */
  boat(o){ if(o===null) Boat.api=null; else if(o){ if(o.reset) Boat.gen=-1; const {reset,...d}=o; if(Object.keys(d).length) Boat.api={...(Boat.api||{}),...d}; }
    return {on:Boat.on,ready:Boat.ready,message:Boat.msg,pos:Boat.pos.map(v=>+v.toFixed(2)),speedKnots:+(Boat.speed*1.944).toFixed(1),throttle:+Boat.throttle.toFixed(2),nozzle:+Boat.nozzle.toFixed(2),draft:+Boat.draft.toFixed(2),wet:+Boat.wet.toFixed(2),aground:Boat.aground,
      up:+seabQrot(Boat.q,[0,1,0])[1].toFixed(3),massKg:Math.round(Boat.mass),columns:Boat.cells.length,triangles:Boat.tris||0,camera:Boat.camE.map(v=>+v.toFixed(2))}; } });
