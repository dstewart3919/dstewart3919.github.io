/* Predator Engine · the patrol boat: the system (buoyancy, drive, collisions, controls), its pass and GE.boat (water/sea_boat_system.js, split out of water/sea_boat.js in v137; the build joins the files in manifest order, so the code runs exactly as before) */
class SeaBoat extends PESystem { static key='boat'; static needs = ['assets', 'models', 'events', 'camera', 'water', 'terrain', 'props', 'player'];
  static uses = ['log', 'commands', 'meshlets', 'planet']; /* asked for when they are there */
  constructor(){ super('water.boat',{label:'Water: patrol boat',file:'sea_boat.js',groups:['Ocean'],isOn:P=>!!(P.boat||P.camMode===GE_CAM[5])});
    Object.assign(this,{ready:false,loading:false,failed:'',on:false,msg:'',prims:[],jets:[],cells:[],wh:[],beam:new Float32Array(16),
      pos:[0,.25,0],q:[0,0,0,1],v:[0,0,0],w:[0,0,0],cg:[0,.55,0],mass:3000,I:[1,1,1],throttle:0,nozzle:0,boost:0,speed:0,draft:.3,pdraft:.3,flipT:0,slam:0,sternWet:0,wet:0,aground:0,
      M:new Float32Array(16),rot:new Float32Array(9),bones:new Float32Array(64),wl:[0,0,0,0],
      Tmax:18000,cFwd:70,cFwdL:300,cLat:4000,cLatL:1500,cYaw:38000,cYaw2:30000,cLift:61,liftX:2.2,cdamp:900,
      drive:{x:0,y:0,boost:0,brake:0},api:null,keys:new Set(),gen:-1,
      chaseYaw:0,orbYaw:0,orbPitch:.2,orbDist:11,orbIdle:9,chaseT:[0,1.5,0],camE:[0,3,-11],ui:null}); }
  /* ---------- loading: fetch the packed model, inflate it, one vertex array per material, the jets' pivots, the buoyancy columns ---------- */
  load(host){ if(this.ready||this.loading||this.failed) return; this.loading=true; this.msg='Loading the patrol boat (1.7 MB)';
    (async()=>{ try{ this.build(await this.R.assets.packed(SEAB_SRC)); this.loading=false; this.ready=true; this.msg=''; this.gen=-1; this.R.events.emit('asset.loaded',{id:'boat.patrol'}); }
      catch(e){ console.error('boat',e); this.failed=String(e&&e.message||e).slice(0,80); this.msg='The boat could not load ('+this.failed+')'; this.loading=false; if(this.R.log) this.R.log.add('boat',this.failed); } })(); }
  build(buf){ const Md=this.R.models, M=Md.glb(buf), js=M.json, acc=M.acc, TA=Md.TA, GLT=Md.GL;   /* the model system reads the file */
    const an=gl.getExtension('EXT_texture_filter_anisotropic'), texs=new Map();
    /* a texture starts as one flat texel and is filled in when its picture has been decoded (the hull is drawn straight away) */
    const loadTex=(ti,srgb)=>{ if(ti===undefined) return null; const key=ti+(srgb?'s':'l'); if(texs.has(key)) return texs.get(key); const t=gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,t);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(srgb?[225,225,225,255]:[128,128,255,255])); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR); gl.bindTexture(gl.TEXTURE_2D,null); texs.set(key,t);
      const im=M.imageBytes(ti); if(!im) return t;
      this.R.assets.bitmap(im.bytes,im.mime).then(bmp=>{ const fy=gl.getParameter(gl.UNPACK_FLIP_Y_WEBGL), pm=gl.getParameter(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL);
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
        nScale:mat.normalTexture&&mat.normalTexture.scale!==undefined?mat.normalTexture.scale:1,texS:(ex.matScale||1)*(ex.texTile||1)*.5,tint:(ex.glass&&ex.glass.tint)||[1,1,1],blend:glass||mat.alphaMode==='BLEND'});
      if(this.R.meshlets&&at.POSITION!==undefined){ const p=acc(at.POSITION), j=at.JOINTS_0!==undefined?acc(at.JOINTS_0):null, n=p.data.length/p.nc, q=this.prims[this.prims.length-1], P3=new Float32Array(n*3), grp=j?new Uint8Array(n):null;
        const fl=p.ct===5126; for(let v=0;v<n;v++){ for(let c=0;c<3;c++) P3[v*3+c]=p.data[v*p.nc+c]; if(grp) grp[v]=Math.min(3,j.data[v*j.nc]); }
        if(fl) q.ml=this.R.meshlets.make({name:'boat: '+(mat.name||'part'),pos:P3,idx:ia.data,ib,short:ia.ct===5123,grp,ranges:[[0,ia.count,q.blend?1:0]]}); } }
    gl.bindVertexArray(typeof quadVAO!=='undefined'?quadVAO:null); this.tris=tris;
    /* the jets' pivots from the skeleton (the bones carry a translation only) */
    const gpos=M.worldPos;
    const skin=js.skins&&js.skins[0]; this.jets=[]; if(skin) skin.joints.forEach((j,k)=>{ if(/jet/i.test(js.nodes[j].name||'')&&k<4) this.jets.push({k,p:gpos(j)}); });
    /* the hull's hydrostatics: vertical ray casts give the buoyancy columns */
    const hp=prims.find(pr=>/hull/i.test((js.materials[pr.material]||{}).name||''))||prims[0], HP=acc(hp.attributes.POSITION).data, HI=acc(hp.indices).data; let hbMax=0, zMin=1e9, zMax=-1e9;
    for(let i=0;i<HP.length;i+=3){ if(HP[i+1]<.9) hbMax=Math.max(hbMax,Math.abs(HP[i])); zMin=Math.min(zMin,HP[i+2]); zMax=Math.max(zMax,HP[i+2]); }
    const NXc=4, NZc=9, cw=hbMax*2/NXc, cl=(zMax-zMin)/NZc; this.cells=[];
    for(let kz=0;kz<NZc;kz++) for(let kx=0;kx<NXc;kx++){ const px=-hbMax+(kx+.5)*cw, pz=zMin+(kz+.5)*cl; let lo=1e9;
      for(let t=0;t<HI.length;t+=3){ const a=HI[t]*3, b=HI[t+1]*3, c=HI[t+2]*3, ax=HP[a], az=HP[a+2], bx=HP[b], bz=HP[b+2], cx=HP[c], cz=HP[c+2], d=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz); if(Math.abs(d)<1e-12) continue;
        const u=((bz-cz)*(px-cx)+(cx-bx)*(pz-cz))/d, v=((cz-az)*(px-cx)+(ax-cx)*(pz-cz))/d, w=1-u-v; if(u<-1e-6||v<-1e-6||w<-1e-6) continue; lo=Math.min(lo,u*HP[a+1]+v*HP[b+1]+w*HP[c+1]); }
      if(lo<.9) this.cells.push({x:px,z:pz,yb:lo,h:1-lo,A:cw*cl}); }
    /* the hull's half-beam at 16 stations from stern to bow, below the sheer line: the ocean cuts the water out inside it and the wake presses with it */
    for(let k=0;k<16;k++){ const zs=-4.15+8.65*k/15; let m=0;
      for(let t=0;t<HI.length;t+=3) for(let e=0;e<3;e++){ const a=HI[t+e]*3, b=HI[t+(e+1)%3]*3, za=HP[a+2]-zs, zb=HP[b+2]-zs; if(za*zb>0||za===zb) continue;
        const f=za/(za-zb), y=HP[a+1]+(HP[b+1]-HP[a+1])*f; if(y<.9) m=Math.max(m,Math.abs(HP[a]+(HP[b]-HP[a])*f)); }
      this.beam[k]=m; }
    const D0=.3; let V0=0, Mz=0; for(const c of this.cells){ const s=c.A*clamp(D0-c.yb,0,c.h); V0+=s; Mz+=s*c.z; }
    this.mass=SEAB_RHO*V0; this.cg=[0,.55,Mz/V0]; const Lh=zMax-zMin, Bh=hbMax*2, Hh=1.4, m=this.mass; this.I=[m*(Lh*Lh+Hh*Hh)/12*.75,m*(Lh*Lh+Bh*Bh)/12*.75,m*(Bh*Bh+Hh*Hh)/12*.75]; this.wh=this.cells.map(()=>0); this.len=Lh; this.beamW=Bh; }
  /* ---------- where it starts: on the open sea off the island's shore, beam on to the land ---------- */
  spawn(host){ const A=this.R.camera.bmAnchor?this.R.camera.bmAnchor('sea'):{x:0,z:0,a:0}, yaw=A.a+Math.PI/2, lvl=this.R.water.stillWaterAt?this.R.water.stillWaterAt(A.x,A.z):0;
    this.pos=[A.x,(lvl>-1e6?lvl:0)+.25,A.z]; this.q=[0,Math.sin(yaw/2),0,Math.cos(yaw/2)]; this.v=[0,0,0]; this.w=[0,0,0]; this.throttle=0; this.nozzle=0; this.boost=0; this.flipT=0; this.slam=0;
    this.chaseYaw=yaw; this.orbYaw=0; this.orbIdle=9; this.chaseT=[this.pos[0],this.pos[1]+1.25,this.pos[2]]; this.gen=this.R.terrain.genN; this.matrices(); }
  point(l){ const r=seabQrot(this.q,[l[0]-this.cg[0],l[1]-this.cg[1],l[2]-this.cg[2]]); return [this.pos[0]+r[0],this.pos[1]+r[1],this.pos[2]+r[2]]; }
  vel(p){ const r=[p[0]-this.pos[0],p[1]-this.pos[1],p[2]-this.pos[2]], v=this.v, w=this.w; return [v[0]+w[1]*r[2]-w[2]*r[1],v[1]+w[2]*r[0]-w[0]*r[2],v[2]+w[0]*r[1]-w[1]*r[0]]; }
  /* ---------- one physics sub-step ---------- */
  substep(h,host,land){ const B=this, F=[0,-B.mass*SEAB_G,0], T=[0,0,0];
    const add=(f,p)=>{ F[0]+=f[0]; F[1]+=f[1]; F[2]+=f[2]; const r=[p[0]-B.pos[0],p[1]-B.pos[1],p[2]-B.pos[2]]; T[0]+=r[1]*f[2]-r[2]*f[1]; T[1]+=r[2]*f[0]-r[0]*f[2]; T[2]+=r[0]*f[1]-r[1]*f[0]; };
    let wet=0, stern=0, slam=0, keel=-1, ground=0;
    for(let i=0;i<B.cells.length;i++){ const c=B.cells[i], pb=B.point([c.x,c.yb,c.z]), depth=B.wh[i]-pb[1]; if(Math.abs(c.x)<.6) keel=Math.max(keel,depth);
      if(land){ const g=this.R.terrain.heightAt(pb[0],pb[2]); if(g>pb[1]){ const pen=Math.min(g-pb[1],.6), vp=B.vel(pb); add([-vp[0]*c.A*7000*pen,(70000*pen-9000*vp[1])*c.A,-vp[2]*c.A*7000*pen],pb); ground++; } }   /* aground: the sea bed holds it up and drags at it */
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
    B.wet=wet; B.sternWet=stern; B.slam=Math.max(B.slam,slam); B.draft=clamp(keel,0,.7); B.aground=ground; B.pdraft+=(Math.min(B.draft,.42)-B.pdraft)*Math.min(1,h*3);   /* the draft the wake presses with: eased, so a slam does not punch a hole in the wake */ }
  /* it bounces off the sea stacks and the buoys (circles in plan, as the example has them) */
  collide(host,P){ const B=this, S=this.R.props.stackProps, obs=[]; if(S&&P.props!==false&&this.R.water.seaBase){ S.rocks.forEach((q,i)=>obs.push([q[0],q[1],GP_ROCKS[i][0]*1.05])); S.buoys.forEach(q=>obs.push([q[0],q[1],1])); } B.hit=0;
    for(const lp of [[0,.5,4.35],[0,.5,-4.05],[1.05,.6,.2],[-1.05,.6,.2],[.8,.6,2.6],[-.8,.6,2.6],[.95,.6,-3.5],[-.95,.6,-3.5]]){ const p=B.point(lp);
      for(const [ox,oz,r] of obs){ const dx=p[0]-ox, dz=p[2]-oz, d=Math.hypot(dx,dz); if(d>=r||d<1e-4) continue; const nx=dx/d, nz=dz/d; B.pos[0]+=nx*(r-d); B.pos[2]+=nz*(r-d);
        const vp=B.vel(p), vn=vp[0]*nx+vp[2]*nz; if(vn<0){ B.v[0]-=1.35*vn*nx; B.v[2]-=1.35*vn*nz; B.w=B.w.map(x=>x*.6); B.slam=Math.max(B.slam,-vn*1.5); if(vn<-1.2){ B.hit=-vn; this.R.events.emit('boat.hit',{at:p,speed:+(-vn).toFixed(1)}); } } } } }
  matrices(){ const B=this, x=B.q[0], y=B.q[1], z=B.q[2], w=B.q[3], r00=1-2*(y*y+z*z), r01=2*(x*y-z*w), r02=2*(x*z+y*w), r10=2*(x*y+z*w), r11=1-2*(x*x+z*z), r12=2*(y*z-x*w), r20=2*(x*z-y*w), r21=2*(y*z+x*w), r22=1-2*(x*x+y*y), c=B.cg, p=B.pos;
    const tx=p[0]-(r00*c[0]+r01*c[1]+r02*c[2]), ty=p[1]-(r10*c[0]+r11*c[1]+r12*c[2]), tz=p[2]-(r20*c[0]+r21*c[1]+r22*c[2]); B.M.set([r00,r10,r20,0,r01,r11,r21,0,r02,r12,r22,0,tx,ty,tz,1]); B.rot.set([r00,r10,r20,r01,r11,r21,r02,r12,r22]);
    for(let j=0;j<4;j++) B.bones.set([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],j*16); const cb=Math.cos(B.nozzle), sb=Math.sin(B.nozzle);
    for(const jt of B.jets){ const px=jt.p[0], pz=jt.p[2]; B.bones.set([cb,0,-sb,0,0,1,0,0,sb,0,cb,0,px-(cb*px+sb*pz),0,pz-(-sb*px+cb*pz),1],jt.k*16); } }
  /* ---------- per frame: load, place, read the controls, float, hit things, right itself, follow with the camera ---------- */
  update(host,dt,P){ const B=this, mode=P.camMode===GE_CAM[5], want=!!(P.boat||mode); B.on=false; if(mode&&!B.ui) this.R.player.sync(P); if(!mode&&B.ui) B.overlay(host,false); if(!want) return;
    if(!this.R.water.seaBase){ B.msg='The boat needs a sea (turn on "Base water")'; return; } B.load(host); if(!B.ready||!this.R.terrain.heights) return; if(B.msg&&!B.failed) B.msg=''; if(B.gen!==this.R.terrain.genN) B.spawn(host); B.on=true;
    let thr=0, st=0, boost=0, brake=0; const K=B.keys, D=B.drive, A=B.api;
    if(mode){ if(K.has('KeyW')||K.has('ArrowUp')) thr+=1; if(K.has('KeyS')||K.has('ArrowDown')) thr-=1; if(K.has('KeyD')||K.has('ArrowRight')) st+=1; if(K.has('KeyA')||K.has('ArrowLeft')) st-=1; thr+=D.y; st+=D.x; boost=(K.has('ShiftLeft')||K.has('ShiftRight')||D.boost)?1:0; brake=(K.has('Space')||D.brake)?1:0; }
    if(A){ thr+=A.throttle||0; st+=A.steer||0; boost=boost||A.boost?1:0; brake=brake||A.brake?1:0; }
    thr=clamp(thr,-1,1); st=clamp(st,-1,1); const vb=seabQrot(seabQconj(B.q),B.v); if(brake) thr=vb[2]>.6?-1:0;
    B.throttle+=(thr-B.throttle)*(1-Math.exp(-dt*2.6)); B.boost+=(boost-B.boost)*(1-Math.exp(-dt*3)); B.nozzle+=clamp(st*.5-B.nozzle,-2.4*dt,2.4*dt);   /* steering right aims the jets' push to port (the hull's +x): the stern goes left and the bow turns right */
    for(let i=0;i<B.cells.length;i++){ const c=B.cells[i], p=B.point([c.x,c.yb,c.z]), h=this.R.water.waterAt(p[0],p[2]); B.wh[i]=h>-1e6?h:-1e6; }
    /* the sea's level and slope under the hull, for the wet band the shader draws */
    { const p=B.pos, h0=this.R.water.waterAt(p[0],p[2]), hx=this.R.water.waterAt(p[0]+2,p[2]), hz=this.R.water.waterAt(p[0],p[2]+2); B.wl=[h0,(hx-h0)/2,(hz-h0)/2,0]; }
    const e=4, land=Math.max(this.R.terrain.heightAt(B.pos[0],B.pos[2]),this.R.terrain.heightAt(B.pos[0]+e,B.pos[2]),this.R.terrain.heightAt(B.pos[0]-e,B.pos[2]),this.R.terrain.heightAt(B.pos[0],B.pos[2]+e),this.R.terrain.heightAt(B.pos[0],B.pos[2]-e))>B.pos[1]-2.5;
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
    const hc=this.R.water.waterAt(cam[0],cam[2]), t=clamp((.05-p)/.37,0,1), keep=1-t*t*(3-2*t); if(hc>-1e6) cam[1]+=keep*Math.max(hc+1.1-cam[1],0); cam[1]=Math.max(cam[1],this.R.terrain.heightAt(cam[0],cam[2])+.8); B.camE=cam; }
  /* ---------- drawing: the main pass (opaque parts, then the glass) and the two near shadow cascades ---------- */
  /* the boat's matrix times each joint's */
  jointM(){ const o=this.jm||(this.jm=new Float32Array(64)); for(let j=0;j<4;j++) o.set(M4.mul(this.M,this.bones.subarray(j*16,j*16+16)),j*16); return o; }
  draw(host,P,U,depth,ci){ const B=this; if(!B.on||!B.ready||P.onBoat===false) return; if(depth&&ci>1) return;
    if(!depth){ const p=B.pos, r=6.5; if(!FXR.boxVisible(FXR.planes(U.uVP),[p[0]-r,p[1]-r,p[2]-r],[p[0]+r,p[1]+r,p[2]+r])){ B.vis=false; return; } B.vis=true; }
    const pr=depth?(B.pD||(B.pD=geProgram(GE_HEAD+`out vec4 o; void main(){ o=vec4(0.); }`,SEAB_VS))):(B.pM||(B.pM=geProgram(SEAB_FS(),SEAB_VS)));
    geUse(pr,depth?{uVP:U.uVP,uBendR:0}:U); const L=pr.u; if(!depth){ FXR.refl.bindCube(pr,'uSkyCube',this.R.core.skyState.tex,12); gl.uniformMatrix3fv(L.uRot,false,B.rot); gl.uniform1i(L.uBaseTex,13); gl.uniform1i(L.uNormTex,14); }
    gl.uniformMatrix4fv(L.uModel,false,B.M); gl.uniformMatrix4fv(L.uBones,false,B.bones); gl.uniform4fv(L.uWL,B.wl);
    gl.vertexAttrib4f(2,1,1,1,1); gl.vertexAttrib4f(3,1,0,0,0); gl.vertexAttrib4f(4,0,0,0,1); gl.vertexAttrib4f(5,0,0,0,0);   /* for the streams a part does not carry */
    const W=B.white||(B.white=(()=>{ const t=gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,t); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,255])); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR); return t; })());
    const part=q=>{ if(!depth){ gl.uniform1i(L.uMat,q.mat); gl.uniform1i(L.uTri,q.tri); gl.uniform1i(L.uHasBase,q.base?1:0); gl.uniform1i(L.uHasNorm,q.norm?1:0); gl.uniform4fv(L.uBaseCol,q.baseCol); gl.uniform1f(L.uRough,q.rough); gl.uniform1f(L.uMetal,q.metal); gl.uniform1f(L.uNScale,q.nScale); gl.uniform1f(L.uTexS,q.texS); gl.uniform3fv(L.uTint,q.tint);
        gl.activeTexture(gl.TEXTURE13); gl.bindTexture(gl.TEXTURE_2D,q.base||W); gl.activeTexture(gl.TEXTURE14); gl.bindTexture(gl.TEXTURE_2D,q.norm||W); }
      gl.bindVertexArray(q.vao); const Z=this.R.meshlets;   /* in clusters (renderer/pe_meshlets.js) */
      if(!Z||!q.ml||Z.draw(q.ml,U.uVP,{Ms:this.jointM(),bendR:depth?0:this.R.planet&&this.R.planet.bendR||0})<0) gl.drawElements(gl.TRIANGLES,q.count,q.itype,0); };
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
    if(!window.__geBoatKeys){ window.__geBoatKeys=1; const ok=e=>typeof cur!=='undefined'&&cur===GameEngine&&this.R.boat.ui&&!/INPUT|SELECT|TEXTAREA/.test((e.target||{}).tagName||'');
      window.addEventListener('keydown',e=>{ if(!ok(e)) return; this.R.boat.keys.add(e.code); if(e.code==='Space'||e.code.startsWith('Arrow')) e.preventDefault(); }); window.addEventListener('keyup',e=>this.R.boat.keys.delete(e.code)); window.addEventListener('blur',()=>this.R.boat.keys.clear()); } }
  uiTick(){ const U=this.ui, k=Math.round(this.speed*1.944)+'|'+Math.round(this.throttle*100)+'|'+this.msg; if(k===U.key) return; U.key=k; U.info.textContent=this.msg||(Math.round(this.speed*1.944)+' kn · throttle '+Math.round(this.throttle*100)+'%'); }
  hud(){ return this.msg?this.msg:this.on?'boat: '+Math.round(this.speed*1.944)+' kn, throttle '+Math.round(this.throttle*100)+'%'+(this.aground?' (aground)':''):''; }
  /* wired by engine/main.js once every system has been made (R: the systems by key, R.core the scheduler, R.engine the old engine object): old names, steps, passes, script calls */
  init(R){ this.R=R;
    R.commands.on('boat.drive',(x=0,y=0,boost=0,brake=0)=>{ Object.assign(this.drive,{x:+x,y:+y,boost:+boost,brake:+brake}); return this.drive; },'boat.drive steer throttle [boost brake]: steer -1..1, throttle -1..1 (holds until changed)');
    R.commands.on('boat.take',()=>GE.set({camMode:GE_CAM[5]}),'the boat camera: drive the patrol boat');
Predator.step('water.boat','float and drive the boat',function(dt,t,P){ R.boat.update(this,dt,P); },96);
Predator.busyIf('water.boat',function(P){ return R.boat.loading?'loading the boat':''; });
Predator.freshIf('water.boat',function(){ R.boat.gen=-1; });   /* a repeatable shot starts the boat from its mooring */
Object.assign(GameEngine,{ passBoat(X){ const {P,geoOn,fin,U,g}=X; if(!geoOn||!fin||!R.boat.on) return; target(g); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); R.boat.draw(this,P,U,false); this.pm('boat'); }, boatHud(){ return R.boat.hud(); } });
Predator.pass({fn:'passBoat',sys:'water.boat',label:'boat',reads:'P geoOn fin U g',makes:'',at:102});
/* camera mode "Boat": the engine's camera follows the chase camera; dragging orbits it and a pinch or the wheel sets its distance */
{ const pv=this.R.core.hook('playView'), pc=this.R.core.hook('playCam'), ps=this.R.core.hook('playSync'), zm=this.R.core.hook('zoom'), ptr=this.R.core.hook('pointer'), live=P=>P&&P.camMode===GE_CAM[5]&&this.R.boat.on&&this.R.boat.ready;
  this.R.core.hook('playView', function(P){ if(live(P)){ const Q=Object.create(P), e=R.boat.camE, p=R.boat.pos; Q.camDist=clamp(Math.hypot(e[0]-p[0],e[1]-p[1],e[2]-p[2]),3,4000); Q.tx=p[0]; Q.tz=p[2]; Q.pitch=clamp(R.boat.orbPitch*57.3,4,80); this.zNear=.25; return Q; } return pv.call(this,P); });
  this.R.core.hook('playCam', function(P,eye,ta){ if(live(P)){ const e=R.boat.camE, t=R.boat.chaseT; eye[0]=e[0]; eye[1]=e[1]; eye[2]=e[2]; ta[0]=t[0]; ta[1]=t[1]; ta[2]=t[2]; this.camUp=[0,1,0]; this.rigFree=true; return; } return pc.call(this,P,eye,ta); });
  this.R.core.hook('playSync', function(P){ if(P.camMode===GE_CAM[5]){ const Y=this.playInit(); if(Y.on){ Y.on=false; } if(Y.fly){ Y.fly=false; this.camUp=null; } if(Y.ui){ Y.ui=''; this.playUI(''); } if(this.rigEl) this.rigOverlay(false); if(!R.boat.ui) R.boat.overlay(this,true); return; } if(R.boat.ui) R.boat.overlay(this,false); return ps.call(this,P); });
  this.R.core.hook('zoom', function(f,P){ if(P&&P.camMode===GE_CAM[5]){ R.boat.orbDist=clamp(R.boat.orbDist/f,4,40); return null; } return zm.call(this,f,P); });
  this.R.core.hook('pointer', function(e,P){ if(P&&P.camMode===GE_CAM[5]){ if(!e.first){ R.boat.orbYaw-=e.dx*900*.006; R.boat.orbPitch=clamp(R.boat.orbPitch+e.dy*400*.004,-.5,1.25); R.boat.orbIdle=0; } return; } return ptr.call(this,e,P); }); }
Object.assign(GE,{ /* GE.boat(): where the boat is and what it is doing · GE.boat({throttle,steer,boost,brake}) holds the controls from a script (null lets go) · GE.boat({reset:true}) back to its mooring */
  boat(o){ if(o===null) R.boat.api=null; else if(o){ if(o.reset) R.boat.gen=-1; const {reset,...d}=o; if(Object.keys(d).length) R.boat.api={...(R.boat.api||{}),...d}; }
    return {on:R.boat.on,ready:R.boat.ready,message:R.boat.msg,pos:R.boat.pos.map(v=>+v.toFixed(2)),speedKnots:+(R.boat.speed*1.944).toFixed(1),throttle:+R.boat.throttle.toFixed(2),nozzle:+R.boat.nozzle.toFixed(2),draft:+R.boat.draft.toFixed(2),wet:+R.boat.wet.toFixed(2),aground:R.boat.aground,
      up:+seabQrot(R.boat.q,[0,1,0])[1].toFixed(3),massKg:Math.round(R.boat.mass),columns:R.boat.cells.length,triangles:R.boat.tris||0,camera:R.boat.camE.map(v=>+v.toFixed(2))}; } });
  }
}

