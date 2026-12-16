/* =====================================================================
   Game Engine · sea props from sea-state-ocean (dstewart3919/sea-state-ocean). Its six sea stacks (lathe meshes shaped by layered noise: ledges, ridges, a lean, a
   rounded top) stand in the island's deep water, and its buoys float near the coast the way the example floats its buoy: in the vertex shader, lifted and tilted from
   the sea height at the buoy and at four points 1.1 m round it (no inertia, nearly free). Both work with either sea model. Shaded like the example (rock strata,
   green tops, a dark wet band at the waterline; red and white buoy with a blinking lamp) under the engine's sun, shadows, spot light, fog and underwater light.
   They cast shadows. Placed once per world, where the water is deep enough.
   ===================================================================== */
const GP_ROCKS=[[9,26,1.3],[13,46,2.1],[20,58,3.7],[8,16,4.2],[4.5,1.4,5.9],[5.5,34,6.6]];   /* radius, height, seed (the example's ROCKS) */
function gpHash3(x,y,z){ let h=Math.imul(x|0,374761393)^Math.imul(y|0,668265263)^Math.imul(z|0,1440662683); h=Math.imul(h^(h>>>13),1274126177); h^=h>>>16; return (h>>>0)/4294967296; }
function gpVn3(x,y,z){ const xi=Math.floor(x), yi=Math.floor(y), zi=Math.floor(z), xf=x-xi, yf=y-yi, zf=z-zi, u=xf*xf*(3-2*xf), v=yf*yf*(3-2*yf), w=zf*zf*(3-2*zf), l=(a,b,t)=>a+(b-a)*t, H=gpHash3;
  return l(l(l(H(xi,yi,zi),H(xi+1,yi,zi),u),l(H(xi,yi+1,zi),H(xi+1,yi+1,zi),u),v),l(l(H(xi,yi,zi+1),H(xi+1,yi,zi+1),u),l(H(xi,yi+1,zi+1),H(xi+1,yi+1,zi+1),u),v),w); }
function gpFbm3(x,y,z,o){ let s=0,a=.5; for(let i=0;i<o;i++){ s+=a*gpVn3(x,y,z); x=x*2.03+11.3; y=y*2.03+7.1; z=z*2.03+3.7; a*=.5; } return s; }
const GE_PROP_VS=`#version 300 es
  precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DArray; layout(location=0) in vec3 aP; layout(location=1) in vec3 aN;
  uniform mat4 uVP; uniform float uTime; uniform vec4 uBuoy; ${GE_WAVES} ${GE_BEND} out vec3 vP,vN,vL;
  float propSea(vec2 x){
#ifdef GE_FFTSEA
    return geFH(x);
#else
    vec2 g; float c; return geWave(x,uTime,g,c);
#endif
  }
  void main(){ vec3 p=aP, n=aN;
    if(uBuoy.w>.5){ vec2 c=uBuoy.xz; float h0=propSea(c), hx1=propSea(c+vec2(1.1,0.)), hx0=propSea(c-vec2(1.1,0.)), hz1=propSea(c+vec2(0.,1.1)), hz0=propSea(c-vec2(0.,1.1));   /* the example's float */
      vec3 up=normalize(vec3(-(hx1-hx0)/2.2*.8,1.,-(hz1-hz0)/2.2*.8)), rt=normalize(cross(up,vec3(0.,0.,1.))), fw=cross(rt,up); float hy=uBuoy.y+(h0*2.+hx1+hx0+hz1+hz0)/6.-.1;
      p=rt*aP.x+up*aP.y+fw*aP.z+vec3(c.x,hy,c.y); n=rt*aN.x+up*aN.y+fw*aN.z; }
    vP=p; vN=n; vL=aP; gl_Position=uVP*vec4(geBend(p),1.); }`;
Object.assign(GameEngine,{
  /* the example's stack: rings up a noisy profile, flaring below the sea, leaning a little, with a rounded top */
  propRock(pos,idx,cx,cz,R,Ht,sd){ const SEG=80, y0=-46, rim=Math.min(3,Math.max(.8,Ht*.16)), ys=[], base=pos.length/3, F=gpFbm3;
    for(let j=0;j<=54;j++) ys.push(y0+(Ht-rim-y0)*(j/54)); for(let j=1;j<=10;j++) ys.push(Ht-rim+rim*(j/10));
    const lx=(gpHash3(sd*99,1,2)-.5)*.16, lz=(gpHash3(sd*99,3,4)-.5)*.16;
    ys.forEach((y,j)=>{ const vprof=.8+.42*F(sd*3.3,y*.035+sd,sd*1.7,3); let prof=R*vprof*(1+.55*Math.max(0,-y-2)/44)*(1-.16*Math.max(0,y)/Ht); prof*=1-.11*Math.exp(-(((y-.9)/2.2)**2));
      const tt=(y-(Ht-rim))/rim; if(tt>0) prof*=Math.sqrt(Math.max(0,1-tt**4)); if(j===ys.length-1) prof=0; const oy=Math.max(y,0);
      for(let i=0;i<=SEG;i++){ const a=(i%SEG)/SEG*Math.PI*2, ca=Math.cos(a), sa=Math.sin(a), n=F(ca*1.1+sd*7,y*.022+sd,sa*1.1-sd*3,5), ridge=Math.abs(F(ca*5.5+sd*2,y*.035,sa*5.5-sd,3)-.47)*2,
          fine=F(ca*9+sd,y*.3,sa*9,3), ledge=.03*Math.sin(y*1.35+n*9)*(.5+F(ca*2+sd,y*.05,sa*2,2)), r=prof*(.52+.95*n-.17*ridge+.08*fine+ledge); pos.push(cx+ca*r+lx*oy,y,cz+sa*r+lz*oy); } });
    const RING=ys.length-1; for(let j=0;j<RING;j++) for(let i=0;i<SEG;i++){ const a=base+j*(SEG+1)+i, b=a+1, c=a+SEG+1, d=c+1; idx.push(a,c,b,b,c,d); }
    /* the outline where the sea meets it: 16 radii round the row nearest sea level (what the spray's splashes start from, as the demo's ROCK_RING) */
    let jw=0; ys.forEach((y,j)=>{ if(Math.abs(y)<Math.abs(ys[jw])) jw=j; }); const ring=[]; for(let k=0;k<16;k++){ const q=(base+jw*(SEG+1)+k*(SEG/16))*3; ring.push(Math.hypot(pos[q]-cx,pos[q+2]-cz)); } return ring; },
  propMesh(pos,idx,nor){ const P=new Float32Array(pos), I=new Uint32Array(idx); let N=nor?new Float32Array(nor):null;
    if(!N){ N=new Float32Array(P.length); for(let i=0;i<I.length;i+=3){ const a=I[i]*3, b=I[i+1]*3, c=I[i+2]*3, e1=[P[b]-P[a],P[b+1]-P[a+1],P[b+2]-P[a+2]], e2=[P[c]-P[a],P[c+1]-P[a+1],P[c+2]-P[a+2]], n=V3.crs(e1,e2); for(const v of [a,b,c]){ N[v]+=n[0]; N[v+1]+=n[1]; N[v+2]+=n[2]; } }
      for(let i=0;i<N.length;i+=3){ const l=Math.hypot(N[i],N[i+1],N[i+2])||1; N[i]/=l; N[i+1]/=l; N[i+2]/=l; } }
    const vao=gl.createVertexArray(); gl.bindVertexArray(vao); const add=(d,loc)=>{ const b=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,b); gl.bufferData(gl.ARRAY_BUFFER,d,gl.STATIC_DRAW); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc,3,gl.FLOAT,false,0,0); };
    add(P,0); add(N,1); const ib=gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,I,gl.STATIC_DRAW); gl.bindVertexArray(quadVAO); return {vao,n:I.length}; },
  /* where they go: stacks in water at least 12 m deep inside the map (so the island's water mesh refracts over them), buoys in 4-25 m of water off the coast */
  propsBuild(P){ const Hh=this.S*.5, rocks=[], buoys=[], far=(L,x,z,m)=>L.every(q=>Math.hypot(q[0]-x,q[1]-z)>m);
    for(let k=0;k<720&&rocks.length<GP_ROCKS.length;k++){ const a=k*2.39996, r=Hh*(.8+.15*((k*.618)%1)), x=Math.cos(a)*r, z=Math.sin(a)*r; if(Math.abs(x)>Hh*.95||Math.abs(z)>Hh*.95) continue;
      if(this.hAt(x,z)<-12&&far(rocks,x,z,90)) rocks.push([x,z]); }
    for(let k=0;k<720&&buoys.length<4;k++){ const a=k*2.39996+1., r=Hh*(.45+.4*((k*.381)%1)), x=Math.cos(a)*r, z=Math.sin(a)*r, d=-this.hAt(x,z); if(d>4&&d<25&&far(buoys,x,z,60)&&far(rocks,x,z,40)) buoys.push([x,z,k]); }
    const pos=[], idx=[]; rocks.forEach((q,i)=>{ const [R,Ht,sd]=GP_ROCKS[i]; q[2]=this.propRock(pos,idx,q[0],q[1],R,Ht,sd); });
    const prof=[[0,-1],[.45,-.96],[.78,-.75],[.9,-.35],[.9,.15],[.84,.2],[.8,.25],[.78,1.3],[.7,1.38],[.3,1.5],[.12,1.56],[.1,2.6],[.05,2.66],[.22,2.7],[.3,2.85],[.22,3],[.06,3.04],[.1,3.08],[.1,3.36],[.05,3.42],[0,3.44]], bp=[], bn=[], bi=[], seg=28, nP=prof.length;
    for(let j=0;j<nP;j++){ const [r,y]=prof[j], p0=prof[Math.max(0,j-1)], p1=prof[Math.min(nP-1,j+1)]; let tr=p1[0]-p0[0], ty=p1[1]-p0[1]; const tl=Math.hypot(tr,ty)||1; tr/=tl; ty/=tl;
      for(let i=0;i<=seg;i++){ const a=i/seg*Math.PI*2, ca=Math.cos(a), sa=Math.sin(a); bp.push(r*ca,y,r*sa); bn.push(ty*ca,-tr,ty*sa); } }
    for(let j=0;j<nP-1;j++) for(let i=0;i<seg;i++){ const a=j*(seg+1)+i, b=a+1, c=a+seg+1, d=c+1; bi.push(a,c,b,b,c,d); }
    if(this.props){ for(const m of [this.props.rock,this.props.buoy]) if(m) gl.deleteVertexArray(m.vao); }
    this.props={rocks,buoys,rock:rocks.length?this.propMesh(pos,idx):null,buoy:this.propMesh(bp,bi,bn),sig:this.propSig}; },
  propsDraw(P,U,depth){ if(P.props===false||!this.baseWater) return; const sig=this.S+':'+(this.HW?this.HW.length:0)+':'+(this.veg&&this.veg.sig);
    if(!this.props||this.propSig!==sig){ this.propSig=sig; this.propsBuild(P); } const S=this.props; if(!S||(!S.rock&&!S.buoys.length)) return;
    const pr=depth?(this.p.propD||(this.p.propD=geProgram(GE_HEAD+`out vec4 o; void main(){ o=vec4(0.); }`,GE_PROP_VS))):(this.p.prop||(this.p.prop=geProgram(GE_HEAD+`in vec3 vP,vN,vL; layout(location=0) out vec4 o0; ${GE_COMMON} ${GE_WAVES} ${GE_CEL}
        uniform vec4 uBuoy; uniform float uBlink;
        float h13(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
        float vn3(vec3 p){ vec3 i=floor(p), f=fract(p), u=f*f*(3.-2.*f); float a=mix(mix(h13(i),h13(i+vec3(1.,0.,0.)),u.x),mix(h13(i+vec3(0.,1.,0.)),h13(i+vec3(1.,1.,0.)),u.x),u.y), b=mix(mix(h13(i+vec3(0.,0.,1.)),h13(i+vec3(1.,0.,1.)),u.x),mix(h13(i+vec3(0.,1.,1.)),h13(i+vec3(1.,1.,1.)),u.x),u.y); return mix(a,b,u.z); }
        float fbm3(vec3 p,int oc){ float s=0., a=.5; for(int i=0;i<5;i++){ if(i>=oc) break; s+=a*vn3(p); p=p*2.03+17.1; a*=.5; } return s; }
        float seaAt(vec2 x){
#ifdef GE_FFTSEA
          return geFH(x);
#else
          vec2 g; float c; return geWave(x,uTime,g,c);
#endif
        }
        void main(){ vec3 n=normalize(vN), alb; float gloss=0.; vec3 emis=vec3(0.); float wl=seaAt(vP.xz);
          if(uBuoy.w<.5){   /* the example's rock: strata, bumps, green where it is flat and high, a dark wet band at the waterline */
            float f=fbm3(vP*.22,4), strata=vn3(vec3(vP.x*.3,vP.y*2.2,vP.z*.3)); alb=mix(vec3(.12,.115,.105),vec3(.34,.31,.27),f)*(.75+.5*strata);
            float e=.12, b0=fbm3(vP*1.4,2); vec3 gr=vec3(fbm3((vP+vec3(e,0.,0.))*1.4,2)-b0,fbm3((vP+vec3(0.,e,0.))*1.4,2)-b0,fbm3((vP+vec3(0.,0.,e))*1.4,2)-b0)/e; n=normalize(n-(gr-n*dot(gr,n))*.3);
            alb=mix(alb,vec3(.1,.15,.06),smoothstep(.62,.9,n.y)*smoothstep(4.,9.,vP.y)*.85);
            float band=smoothstep(-2.2,-.6,vP.y-wl)*(1.-smoothstep(.6,2.,vP.y-wl)); alb=mix(alb,vec3(.07,.085,.045),band*.7); alb*=1.+.25*smoothstep(8.,30.,vP.y)*vn3(vP*vec3(.8,.08,.8)); }
          else {   /* the example's buoy: red, two white quarters, a dark band, a lamp that blinks */
            float y=vL.y, ang=atan(vL.z,vL.x); bool white=fract(ang/6.2832*4.+.125)<.5; alb=white&&y>.25&&y<1.4?vec3(.85):vec3(.62,.05,.035);
            if(y>1.4&&y<2.65) alb=vec3(.12); if(y>=3.06){ alb=vec3(.95); emis=vec3(1.,.95,.82)*uBlink*6.; } gloss=1.; }
          float dist=length(vP-uEye); vec3 V=(vP-uEye)/dist; int ci; float sh=geShadow(vP,n,ci), nl=max(dot(n,uSunL),0.), depth=wl-vP.y, wet=1.-smoothstep(0.,1.8,-depth);
          vec3 sun=uSunC*nl*sh; if(depth>0.) sun*=exp(-uUWs*depth/max(uUWr.y,.2));   /* under the sea the sun dims with the water above */
          alb*=mix(1.,.6,wet*step(depth,0.)); vec3 dn=fwidth(n); gloss*=1.-clamp(2.*dot(dn,dn)/.18,0.,1.); vec3 H=normalize(uSunL-V); float sp=pow(max(dot(n,H),0.),mix(24.,90.,gloss))*(.03+.3*wet+.25*gloss);
          vec3 c=alb*(sun+geSpot(vP,n)+mix(uAmbG,uAmbS,n.y*.5+.5))+uSunC*sp*nl*sh+emis;
          if(uAnime>0.&&depth<=0.){ vec3 W=geCelWhite(uSunC,uAmbS,uSunL); c=mix(c,geCelBands(c,max(W.r,max(W.g,W.b)),5.),uAnime); }
          o0=vec4(geFog(c*uExp,V,dist),min(dist,4.9e4)); }`,GE_PROP_VS)));
    const wk=(P.windSpeed??10)/10; geUse(pr,{...this.oceanU(P),uWaveH:P.waveH*wk,uWaveL:P.waveL,uWind:(P.wind||0)*Math.PI/180,...U,uTime:this.time||0,uBlink:(this.time||0)%4<.35?1:0});   /* the shadow pass passes only its matrix: the sea's own uniforms come first */ const bu=pr.u.uBuoy;
    if(S.rock){ gl.uniform4f(bu,0,0,0,0); gl.bindVertexArray(S.rock.vao); gl.drawElements(gl.TRIANGLES,S.rock.n,gl.UNSIGNED_INT,0); }
    gl.bindVertexArray(S.buoy.vao); for(const b of S.buoys){ gl.uniform4f(bu,b[0],0,b[1],1); gl.drawElements(gl.TRIANGLES,S.buoy.n,gl.UNSIGNED_INT,0); }
    gl.bindVertexArray(quadVAO); },
  /* the sea's height at x,z for the physics (shots float, the player swims and bobs, cameras clear the waves): the analytic waves directly, or for the FFT ocean a 64 m
     patch round the player read back from the GPU a frame later; faded out in the shallows as the water shader fades the waves */
  seaWave(x,z){ const P=this.curP; if(!P||P.waveFloat===false) return 0; const d=-this.hAt(x,z); if(d<=.3) return 0; const k=d>=4?1:(t=>t*t*(3-2*t))((d-.3)/3.7);
    if(P.seaModel===GE_SEAS[1]){ const W=this.wvG; if(!W||!W.ok) return 0; const u=(x-W.x0)/W.cs, v=(z-W.z0)/W.cs, n=W.n; if(!(u>=0&&v>=0&&u<n-1&&v<n-1)) return 0;
      const i=Math.floor(u), j=Math.floor(v), fu=u-i, fv=v-j, h=W.h, a=h[(j*n+i)*4], b=h[(j*n+i+1)*4], c=h[((j+1)*n+i)*4], e=h[((j+1)*n+i+1)*4]; return (a+(b-a)*fu+(c-a)*fv+(a-b-c+e)*fu*fv)*k; }
    /* the analytic sea as the mesh draws it: the waves at its vertices (ocean cells, faded with depth as the vertex shader fades them), blended across the cell */
    const N=GE_N, cs=this.S/N, st=this.wStride||1, u=(x+this.S*.5)/cs-.5, v=(z+this.S*.5)/cs-.5, i0=Math.floor(u/st)*st, j0=Math.floor(v/st)*st, fu=clamp((u-i0)/st,0,1), fv=clamp((v-j0)/st,0,1), WD=this.WD, t=this.time||0;
    const vert=(i,j)=>{ i=clamp(i,0,N-1); j=clamp(j,0,N-1); const c=j*N+i; if(!this.OC[c]) return 0; const dd=WD?WD[c*4]:4, kk=dd<=.3?0:dd>=4?1:(q=>q*q*(3-2*q))((dd-.3)/3.7); return kk?this.waveJS((i+.5)*cs-this.S*.5,(j+.5)*cs-this.S*.5,P,t)*kk:0; };
    const a=vert(i0,j0), b=vert(i0+st,j0), c=vert(i0,j0+st), e=vert(i0+st,j0+st); return a+(b-a)*fu+(c-a)*fv+(a-b-c+e)*fu*fv; },
  /* the FFT patch: 32 x 32 sea heights (2 m apart) round the player or the camera, computed on the GPU and read back without stalling */
  seaProbe(P,cx,cz){ const O=this.oc; if(!O||P.seaModel!==GE_SEAS[1]||!EXT_CBF) return; const n=32, cs=2;
    const W=this.wvG||(this.wvG={n,cs,fb:fbo(n,n,{fmt:FULL,filter:gl.NEAREST}),h:new Float32Array(n*n*4),pbo:gl.createBuffer(),sync:null,ok:false,
      prog:program(`#version 300 es
        precision highp float; precision highp int; precision highp sampler2DArray;
#define GE_FFTSEA
        ${GE_WAVES} in vec2 vUv; out vec4 o; uniform vec2 uO; uniform float uCs; void main(){ vec2 x=uO+(floor(gl_FragCoord.xy))*uCs; o=vec4(geFH(x),0.,0.,1.); }`)});
    const held=!!this.cap||(typeof FXHost!=='undefined'&&FXHost.held&&FXHost.held());   /* a repeatable shot (capture mode) or a held clock */ if(held&&W.sync){ gl.deleteSync(W.sync); W.sync=null; }   /* a held clock reads at once (below): an older pending read is dropped */
    if(W.sync){ if(gl.clientWaitSync(W.sync,0,0)===gl.TIMEOUT_EXPIRED) return; gl.deleteSync(W.sync); W.sync=null; gl.bindBuffer(gl.PIXEL_PACK_BUFFER,W.pbo); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER,0,W.h); gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null); W.x0=W.nx0; W.z0=W.nz0; W.ok=true; }
    W.nx0=Math.round(cx/cs)*cs-n*cs/2; W.nz0=Math.round(cz/cs)*cs-n*cs/2;
    use(W.prog,{uO:[W.nx0,W.nz0],uCs:cs,uFL:[...GO_LC,O.N]}); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY,O.disp[O.cur]); gl.uniform1i(W.prog.u.uFD,0);
    target(W.fb); gl.bindVertexArray(quadVAO); gl.drawArrays(gl.TRIANGLES,0,3); gl.bindFramebuffer(gl.READ_FRAMEBUFFER,W.fb.fb);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER,W.pbo); if(!W.sized){ gl.bufferData(gl.PIXEL_PACK_BUFFER,n*n*16,gl.STREAM_READ); W.sized=true; } gl.readPixels(0,0,n,n,gl.RGBA,gl.FLOAT,0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);
    /* with the page's clock held (repeatable shots) the patch is read at once, so a picture never depends on when the GPU happened to finish */
    if(held){ gl.bindBuffer(gl.PIXEL_PACK_BUFFER,W.pbo); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER,0,W.h); gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null); W.x0=W.nx0; W.z0=W.nz0; W.ok=true; gl.bindTexture(gl.TEXTURE_2D_ARRAY,null); return; }
    W.sync=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0); gl.bindTexture(gl.TEXTURE_2D_ARRAY,null); }
});
