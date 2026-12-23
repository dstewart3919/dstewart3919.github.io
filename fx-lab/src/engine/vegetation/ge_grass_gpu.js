/* =====================================================================
   Predator Engine · vegetation · grass on the GPU and trampled grass (vegetation/ge_grass_gpu.js): class GrassGPUSystem (GrassGPU). v181.
   The near field of grass clumps and flowers (the disc round the camera that ge_plants.js used to fill in JavaScript every frame) is built on the graphics card.
   placement    "GPU" (default): the same rules as the CPU path, run per cell of a camera-following grid in shaders. One full-screen pass writes how many
          clumps each cell grows (grass near, grass far, flowers near, flowers far; one channel per variant) from the ground-plant map, the height map,
          the road id, the distance and falloff, the backward cut and (new, setting grassCull) the view frustum. A histogram pyramid (2 x 2 sums down to
          one texel, one RGBA32UI texture per level) turns those counts into running totals; a transform-feedback pass then walks the pyramid once per output slot
          and writes a packed instance buffer (no gaps) in the exact layout the plant shader reads. WebGL2 cannot take a draw's instance count from a
          GPU buffer, so the count comes from the CPU (setting grassCount): "CPU count" (default) runs the same per-cell rules in JavaScript for the
          totals only (about a thousand cells, no per-clump work), exact in the same frame; "GPU read-back" reads the pyramid's four totals through a
          pixel-pack buffer and a fence every grassReadEvery frames, a few frames late, and draws them plus a 10 % margin. Slots past the true total are
          written as zero-size clumps that make no pixels.
          "CPU (v180)": the old loop in vegCull, unchanged.
   trampling    setting trample: a small map (RGBA16F, trampleRes squared over trampleSize metres) follows the player. Each frame one pass shifts it with the
          player, lets it recover (trampleRecover seconds) and presses capsules into it: the player (swept from last frame), the car, the boat, rock
          pieces, shots and crater debris. The grass vertex shader reads it at the clump's root and tilts the clump away (trampleBend), also reading
          the footprint map (decals/) so grass in a footprint lies down. Push more with GrassGPU.press(x,z,r) or the command trample.
   Draws: the grass and flower sets are drawn here (one hook in vegetation/render.js) whenever either feature is on; otherwise the old path draws them.
   Commands: grass (report), grassbench [frames] (CPU and GPU time, both paths), trample [r]. GE.grass(), GE.grassBench(n).
   ===================================================================== */
const GE_GRASS_PLACE = ['GPU (built on the graphics card each frame)', 'CPU (placed in JavaScript each frame, v180)'];
const GE_GRASS_COUNT = ['GPU read-back (a few frames late, 10 % margin)', 'CPU count per cell (exact this frame, no read-back)'];
const GE_GG_CAP = [24000, 48000, 4000, 8000]; /* most instances per group (grass near, grass far, flowers near, flowers far), shared by the variants */
const GE_GG_COMMON = `
  uniform highp sampler2D uT, uM; uniform int uN, uVn; uniform float uS, uR, uNG, uKa, uFD, uPS; uniform vec3 uEye; uniform vec2 uF; uniform ivec2 uC0;
  uint ggH(int x,int y,int s){ uint n=(uint(x)*374761393u+uint(y)*668265263u)^(uint(s)*1274126177u); n*=1103515245u; n^=n>>15u; n*=2246822519u; n^=n>>13u; return n; }
  float ggF(int x,int y,int s){ return float(ggH(x,y,s)>>8u)/16777216.; }   /* geH (core_noise.js): the same 32-bit hash; its top 24 bits, so the float is exact */
  float ggHt(ivec2 c){ return texelFetch(uT,c,0).r; }
  float ggHAt(vec2 xz){ float N=float(uN), u=(xz.x/uS+.5)*N-.5, v=(xz.y/uS+.5)*N-.5; int i=clamp(int(floor(u)),0,uN-2), j=clamp(int(floor(v)),0,uN-2); float fx=clamp(u-float(i),0.,1.), fy=clamp(v-float(j),0.,1.);
    float a=ggHt(ivec2(i,j)), b=ggHt(ivec2(i+1,j)), c=ggHt(ivec2(i,j+1)), d=ggHt(ivec2(i+1,j+1)); return a+(b-a)*fx+(c-a)*fy+(a-b-c+d)*fx*fy; }   /* the engine's hAt */
  /* one cell, the CPU loop's rules: x = fade, y = falloff kd, z = clump widening, w = 1 when close; n = grass clumps, nf = flowers */
  bool ggCell(ivec2 c,out vec4 k,out float n,out float nf){ k=vec4(0.); n=0.; nf=0.; if(c.x<2||c.y<2||c.x>uN-3||c.y>uN-3) return false;
    vec2 m=floor(texelFetch(uM,c,0).rg*255.+.5); if(m.x==0.&&m.y==0.) return false; vec4 t=texelFetch(uT,c,0); if(abs(t.g-17.)<.5) return false;   /* none on the road surface */
    vec2 p0=((vec2(c)+.5)/float(uN)-.5)*uS, d2=p0-uEye.xz; float d=length(vec3(d2.x,t.r-uEye.y,d2.y)); if(d>uR||dot(d2,uF)<-6.) return false;
    float fd=min(1.,(uR-d)/(uR*.3)); bool close=d<uR*.2; float kd=close?4.:max(.3,1.-(d-uR*.2)/(uR*.8)*.7), nf0=uNG*uKa*kd*m.x/255.;
    n=floor(nf0)+(ggF(c.x,c.y,402)<fract(nf0)?1.:0.); float ef=m.y/255.*.6*uFD*uKa; nf=floor(ef)+(ggF(c.x,c.y,400)<fract(ef)?1.:0.);
    k=vec4(fd,kd,close?1.:min(1.25,1./sqrt(kd)),close?1.:0.); return true; }`;
/* pass 1: counts per cell (four targets, one channel per variant: slot q belongs to variant q mod Vn) */
const GE_GG_BASE = `#version 300 es
  precision highp float; precision highp int; ${GE_GG_COMMON}
  uniform vec4 uPl[4]; uniform float uCull, uBR;
  layout(location=0) out uvec4 o0; layout(location=1) out uvec4 o1; layout(location=2) out uvec4 o2; layout(location=3) out uvec4 o3;
  uvec4 perVar(float n){ uvec4 r=uvec4(0u); uint N=uint(n), V=uint(uVn); for(int v=0;v<4;v++){ uint u=uint(v); if(v<uVn&&N>u) r[v]=(N-1u-u)/V+1u; } return r; }
  void main(){ o0=uvec4(0u); o1=uvec4(0u); o2=uvec4(0u); o3=uvec4(0u); ivec2 c=uC0+ivec2(gl_FragCoord.xy); vec4 k; float n,nf; if(!ggCell(c,k,n,nf)) return;
    if(uCull>0.){ float cell=uS/float(uN); vec3 ce=vec3(((vec2(c)+.5)/float(uN)-.5)*uS,ggHt(c)+.8).xzy; vec2 dd=ce.xz-uEye.xz; float r=cell*.75+2.2+(uBR>0.?dot(dd,dd)/(2.*uBR):0.); for(int i=0;i<4;i++) if(dot(uPl[i].xyz,ce)+uPl[i].w<-r) return; }
    uvec4 g=perVar(n), f=perVar(nf); if(k.w>0.){ o0=g; o2=f; } else { o1=g; o3=f; } }`;
/* pass 2..: the histogram pyramid, four levels at once */
const GE_GG_RED = `#version 300 es
  precision highp float; precision highp int; precision highp usampler2D; uniform usampler2D u0,u1,u2,u3;
  layout(location=0) out uvec4 o0; layout(location=1) out uvec4 o1; layout(location=2) out uvec4 o2; layout(location=3) out uvec4 o3;
  uvec4 S4(usampler2D s){ ivec2 p=ivec2(gl_FragCoord.xy)*2; return texelFetch(s,p,0)+texelFetch(s,p+ivec2(1,0),0)+texelFetch(s,p+ivec2(0,1),0)+texelFetch(s,p+ivec2(1,1),0); }
  void main(){ o0=S4(u0); o1=S4(u1); o2=S4(u2); o3=S4(u3); }`;
/* the four totals side by side in one 4 x 1 row, so they come back in one read */
const GE_GG_GATHER = `#version 300 es
  precision highp float; precision highp int; precision highp usampler2D; uniform usampler2D u0,u1,u2,u3; out uvec4 o;
  void main(){ int x=int(gl_FragCoord.x); o=x==0?texelFetch(u0,ivec2(0),0):x==1?texelFetch(u1,ivec2(0),0):x==2?texelFetch(u2,ivec2(0),0):texelFetch(u3,ivec2(0),0); }`;
/* pass 3: one vertex per output slot walks down the pyramid to its cell and writes the instance (transform feedback, rasterizer off) */
const GE_GG_TF = `#version 300 es
  precision highp float; precision highp int; precision highp usampler2D; ${GE_GG_COMMON}
  uniform usampler2D uL0,uL1,uL2,uL3,uL4,uL5,uL6,uL7,uL8,uL9; uniform int uTop, uCh, uKind; uniform float uVH; out vec4 vI0, vI1;
  uint lv(int L,ivec2 p){ uvec4 v=L==0?texelFetch(uL0,p,0):L==1?texelFetch(uL1,p,0):L==2?texelFetch(uL2,p,0):L==3?texelFetch(uL3,p,0):L==4?texelFetch(uL4,p,0):L==5?texelFetch(uL5,p,0):L==6?texelFetch(uL6,p,0):L==7?texelFetch(uL7,p,0):L==8?texelFetch(uL8,p,0):texelFetch(uL9,p,0); return v[uCh]; }   /* one texture per level: the sampler is picked by branch (GLSL ES 3.00 cannot index a sampler array by a loop variable) */
  void main(){ gl_Position=vec4(0.); gl_PointSize=1.; vI0=vec4(0.,-1e4,0.,0.); vI1=vec4(0.); uint k=uint(gl_VertexID); if(k>=lv(uTop,ivec2(0))) return;
    ivec2 p=ivec2(0); for(int L=uTop-1;L>=0;L--){ p*=2; uint a=lv(L,p); if(k<a) continue; k-=a; a=lv(L,p+ivec2(1,0)); if(k<a){ p.x++; continue; } k-=a;
      a=lv(L,p+ivec2(0,1)); if(k<a){ p.y++; continue; } k-=a; p+=ivec2(1); }
    ivec2 c=uC0+p; vec4 g; float n,nf; if(!ggCell(c,g,n,nf)) return; int q=int(k)*uVn+uCh, K=uKind==0?4:5, qq=uKind==0?q:40+q;
    float cell=uS/float(uN), sz=ggF(c.x,c.y,310+qq+K), x=((float(c.x)+.5)/float(uN)-.5)*uS+(ggF(c.x,c.y,320+qq+K)-.5)*cell, z=((float(c.y)+.5)/float(uN)-.5)*uS+(ggF(c.x,c.y,330+qq+K)-.5)*cell;
    float sc=uKind==0?(1.3+.9*sz)*uPS*g.x*g.z:(1.4+.9*sz)*uPS*g.x; vI0=vec4(x,ggHAt(vec2(x,z))-.03,z,sz*6.28); vI1=vec4(sc,1.5,uVH*sc,sz); }`;
/* the trample map: shift with the player, recover, press the capsules (a = ends in x z, b = radius, strength, motion direction) */
const GE_GG_TRAMPLE = `#version 300 es
  precision highp float; precision highp int; in vec2 vUv; out vec4 o; uniform sampler2D uPrev; uniform vec4 uWin, uA[32], uB[32]; uniform vec2 uShift; uniform float uDecay; uniform int uCount;
  void main(){ vec2 uv=gl_FragCoord.xy/uWin.w, p=uWin.xy+(uv-.5)*uWin.z, ou=uv+uShift/uWin.z; vec2 v=vec2(0.);
    if(ou.x>0.&&ou.y>0.&&ou.x<1.&&ou.y<1.) v=texture(uPrev,ou).xy*uDecay;
    for(int i=0;i<32;i++){ if(i>=uCount) break; vec2 a=uA[i].xy, ab=uA[i].zw-a; float t=clamp(dot(p-a,ab)/max(dot(ab,ab),1e-6),0.,1.); vec2 d=p-(a+ab*t); float L=length(d), r=uB[i].x;
      float k=(1.-smoothstep(r*.55,r*1.6,L))*uB[i].y; if(k<=0.) continue; vec2 dir=L>1e-3?d/L:uB[i].zw; dir=normalize(mix(uB[i].zw+dir*.01,dir,smoothstep(0.,r*.5,L))+1e-5);
      vec2 pu=dir*k; if(dot(pu,pu)>dot(v,v)) v=mix(v,pu,.8); }
    o=vec4(v,0.,1.); }`;
/* the plant vertex shader (GE_PVS) with the trample bend: the clump turns about its root, away from what pressed it, and sways less */
const GE_GG_PVS = `#version 300 es
  precision highp float; layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec3 aC; layout(location=3) in vec2 aUV; layout(location=4) in vec4 aW; layout(location=5) in vec4 aI0; layout(location=6) in vec4 aI1;
  uniform mat4 uVP; uniform float uTime,uWindK,uWind; ${GE_BEND} out vec3 vW,vN,vC; out vec2 vUv; out float vH;
  uniform sampler2D uTrM, uTrP; uniform vec4 uTrO, uTrPO, uTrK;   /* trample map window x z size, on | footprint map window x z size, on | bend, -, -, - */
  vec2 ggTrample(vec2 xz){ vec2 b=vec2(0.); if(uTrO.w>0.){ vec2 uv=(xz-uTrO.xy)/uTrO.z+.5; float e=smoothstep(0.,.06,min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y))); if(e>0.) b=textureLod(uTrM,uv,0.).xy*e; }
    if(uTrPO.w>0.){ vec2 uv=(xz-uTrPO.xy)/uTrPO.z+.5; if(uv.x>0.&&uv.y>0.&&uv.x<1.&&uv.y<1.){ float h=textureLod(uTrP,uv,0.).r, dn=smoothstep(.015,.05,-h);
        if(dn>0.){ float e=.12/uTrPO.z; vec2 g=vec2(textureLod(uTrP,uv+vec2(e,0.),0.).r-textureLod(uTrP,uv-vec2(e,0.),0.).r,textureLod(uTrP,uv+vec2(0.,e),0.).r-textureLod(uTrP,uv-vec2(0.,e),0.).r);
          b+=(dot(g,g)>1e-10?normalize(g):vec2(.7071))*dn*.9; } } }   /* a footprint: lie down away from its deepest point */
    return b; }
  void main(){ float c=cos(aI0.w), s=sin(aI0.w); mat3 R=mat3(c,0.,-s, 0.,1.,0., s,0.,c); vec3 lp=R*(aP*aI1.x), nn=R*aN; vec2 wd=vec2(cos(uWind),sin(uWind));
    vec2 tb=ggTrample(aI0.xz); float ta=min(length(tb),1.);
    float ph=uTime*(1.1+.5*fract(aI1.w*7.3))+aI0.x*.21+aI0.z*.17, k=uWindK*aI1.y*(1.-.85*ta);
    lp.xz+=wd*((.6+sin(ph)+.4*sin(ph*2.3+1.7))*aW.a*.05*aI1.z+sin(ph*3.1+aW.b*6.283)*aW.g*.03*aI1.x)*k;
    if(ta>.003){ vec2 dir=tb/max(length(tb),1e-5); float hr=clamp(lp.y/max(aI1.z,.05),0.,1.), th=min(1.45,ta*uTrK.x*1.25*(.55+.45*hr)), cs=cos(th), sn=sin(th);
      float sd=dot(lp.xz,dir); vec2 pp=lp.xz-dir*sd; float s2=sd*cs+lp.y*sn, y2=lp.y*cs-sd*sn; lp=vec3(pp.x+dir.x*s2,max(y2,.03*lp.y),pp.y+dir.y*s2);
      float ns=dot(nn.xz,dir); vec2 np=nn.xz-dir*ns; float n2=ns*cs+nn.y*sn; nn=vec3(np.x+dir.x*n2,nn.y*cs-ns*sn,np.y+dir.y*n2); }
    vW=aI0.xyz+lp; vN=nn; vC=aC; vUv=aUV; vH=lp.y; gl_Position=uVP*vec4(geBend(vW),1.); }`;
class GrassGPUSystem extends PESystem {
  static key = 'grassgpu';
  static needs = ['terrain', 'player', 'frame', 'events', 'planet', 'vehicles', 'lighting'];
  static uses = ['log', 'vegetation', 'prints', 'boat', 'rocks', 'frametime', 'commands']; /* asked for when they are there */
  constructor() {
    super('vegetation.grass', { label: 'Grass on the GPU, trampled grass', file: 'vegetation/ge_grass_gpu.js', groups: ['Grass'] });
    this.ok = null;
    this.err = '';
    this.W = 0;
    this.top = 0;
    this.tex = [];
    this.fbs = [];
    this.bufs = null;
    this.cnt = new Int32Array(16);
    this.tot = new Int32Array(16);
    this.have = false;
    this.pend = [];
    this.pbo = [];
    this.vaos = [];
    this.setsRef = null;
    this.mT = null;
    this.mKey = null;
    this.mDirty = true;
    this.live = false;
    this.cullN = -1;
    this.U = {};
    this.tr = null;
    this.q = [];
    this.trN = 0;
    this.lastP = null;
    this.st = { frames: 0, buildMs: 0, gate: true, W: 0, cells: 0 };
    this.bm = null;
  }
  isOn(P) {
    return P.plants !== false && (P.grassPlace !== GE_GRASS_PLACE[1] || P.trample !== false);
  }
  init(R) {
    this.R = R;
    this.G = R.engine;
    R.commands.on('grass', () => this.report(), 'grass: where the near grass is placed (GPU or CPU), instances, the trample map');
    GE.grass = () => this.report();
    R.commands.on('grassbench', n => this.bench(+n || 40), 'grassbench [frames]: CPU and GPU time of near-grass placement and drawing, GPU path against the CPU path');
    GE.grassBench = n => this.bench(n || 40);
    R.commands.on('trample', r => {
      const Y = this.R.player.ply, p = Y && Y.on ? Y.pos : this.R.frame.eye;
      if (!p)
        return 'no camera';
      this.press(p[0], p[2], +r || 3, 1);
      return { pressed: [+p[0].toFixed(1), +p[2].toFixed(1)], r: +r || 3 };
    }, 'trample [r]: press the grass flat round the player (radius r m)');
    if (this.R.events)
      this.R.events.on('terrainChanged', () => {
        this.mDirty = true;
      });
    Predator.step('vegetation.grass', 'trample map: follow the player, recover, press what passes', (dt, t, P) => this.trStep(dt, P), 85);
  }
  /* ---------- placement ---------- */
  gpuOn(P) {
    return P.grassPlace !== GE_GRASS_PLACE[1] && this.ok !== false;
  }
  ready() {
    if (this.ok !== null)
      return this.ok;
    try {
      this.pB = program(GE_GG_BASE, VS);
      this.pR = program(GE_GG_RED, VS);
      this.pG = program(GE_GG_GATHER, VS);
      this.gT = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.gT);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32UI, 4, 1);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      this.gF = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.gF);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.gT, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      const vs = compile(gl.VERTEX_SHADER, GE_GG_TF), fs = compile(gl.FRAGMENT_SHADER, '#version 300 es\nprecision mediump float; out vec4 o; void main(){ o=vec4(0.); }'), p = gl.createProgram();
      gl.attachShader(p, vs);
      gl.attachShader(p, fs);
      gl.transformFeedbackVaryings(p, ['vI0', 'vI1'], gl.INTERLEAVED_ATTRIBS);
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS))
        throw new Error('grass TF link: ' + gl.getProgramInfoLog(p));
      const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) {
        const a = gl.getActiveUniform(p, i);
        u[a.name.replace('[0]', '')] = gl.getUniformLocation(p, a.name);
      }
      this.pT = { p, u };
      gl.useProgram(p);
      for (let L = 0; L < 10; L++)
        gl.uniform1i(u['uL' + L], 2 + L);
      this.tfo = gl.createTransformFeedback();
      for (let i = 0; i < 3; i++) {
        const b = gl.createBuffer();
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, b);
        gl.bufferData(gl.PIXEL_PACK_BUFFER, 64, gl.STREAM_READ);
        this.pbo.push(b);
      }
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      this.ok = true;
    }
    catch (e) {
      this.ok = false;
      this.err = String(e && e.message || e).slice(0, 300);
      console.warn('grass on the GPU off:', e);
      if (this.R.log && this.R.log.add)
        this.R.log.add('grass GPU', this.err);
    }
    return this.ok;
  }
  /* the pyramid: four RGBA32UI textures with all their levels; one framebuffer per level with the four as targets */
  pyr(W) {
    if (this.W === W)
      return;
    for (const T of this.tex)
      for (const t of T)
        gl.deleteTexture(t);
    for (const f of this.fbs)
      gl.deleteFramebuffer(f);
    this.tex = [];
    this.fbs = [];
    const top = Math.round(Math.log2(W));
    if (top > 9)
      throw new Error('grass grid too large (' + W + ')');
    for (let i = 0; i < 4; i++) {
      const T = [];
      for (let L = 0; L <= top; L++) {
        const t = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32UI, W >> L, W >> L);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        T.push(t);
      }
      this.tex.push(T);
    }
    for (let L = 0; L <= top; L++) {
      const f = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      for (let i = 0; i < 4; i++)
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, this.tex[i][L], 0);
      gl.drawBuffers([0, 1, 2, 3].map(i => gl.COLOR_ATTACHMENT0 + i));
      this.fbs.push(f);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.W = W;
    this.top = top;
  }
  bind4(L) {
    for (let i = 0; i < 4; i++) {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, this.tex[i][L]);
    }
  }
  /* the ground-plant mask the CPU loop reads (V.gm grass, V.fm flowers; none at a tree's foot), as an RG8 texture; again after the plants are placed or the ground changes */
  mask(V) {
    const k = V.gm;
    if (this.mT && this.mKey === k && !this.mDirty)
      return;
    const N = GE_N, a = new Uint8Array(N * N * 2), TM = this.R.vegetation && this.R.vegetation.treeM;
    for (let c = 0; c < N * N; c++) {
      if (TM && TM[c])
        continue;
      a[c * 2] = V.gm[c];
      a[c * 2 + 1] = V.fm[c];
    }
    if (!this.mT) {
      this.mT = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.mT);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RG8, N, N);
      for (const [p, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]])
        gl.texParameteri(gl.TEXTURE_2D, p, v);
    }
    gl.bindTexture(gl.TEXTURE_2D, this.mT);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, N, N, gl.RG, gl.UNSIGNED_BYTE, a);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    this.mA = a;
    this.mKey = k;
    this.mDirty = false;
  }
  /* the four totals from a frame or two ago, when the GPU has them ready (never waits) */
  poll() {
    while (this.pend.length) {
      const e = this.pend[0], s = gl.getSyncParameter(e.sync, gl.SYNC_STATUS);
      if (s !== gl.SIGNALED)
        break;
      this.pend.shift();
      gl.deleteSync(e.sync);
      const a = new Uint32Array(16);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, e.b);
      gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, a);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      this.tot.set(a);
      this.have = true;
    }
  }
  /* setting grassCount "CPU": the same per-cell rules in JavaScript, counts only (no clump is placed here, no hash per clump), so the draw count is exact this
     frame and nothing is read back. A few cells on a boundary can round the other way on the GPU, hence the small margin the caller adds. */
  count(P, eye, R, W, C0, pl, cull, BR, Vn, cell) {
    const N = GE_N, S = this.R.terrain.size, HW = this.R.terrain.heights, ID = this.R.terrain.ID, M = this.mA, T = this.tot, ka = clamp(cell * cell / 2.7, 1, 6), f = this.R.frame.cam.f, nG = P.grassClumps, fD = P.flowerDensity;
    T.fill(0);
    for (let ty = 0; ty < W; ty++) {
      const j = C0[1] + ty;
      if (j < 2 || j > N - 3)
        continue;
      for (let tx = 0; tx < W; tx++) {
        const i = C0[0] + tx;
        if (i < 2 || i > N - 3)
          continue;
        const c = j * N + i, gd = M[c * 2], fl = M[c * 2 + 1];
        if (!gd && !fl)
          continue;
        if (ID && ID[c] === 17)
          continue;
        const x0 = ((i + .5) / N - .5) * S, z0 = ((j + .5) / N - .5) * S, dx = x0 - eye[0], dz = z0 - eye[2], h = HW[c], d = Math.hypot(dx, h - eye[1], dz);
        if (d > R || dx * f[0] + dz * f[2] < -6)
          continue;
        if (cull) {
          const r = cell * .75 + 2.2 + (BR > 0 ? (dx * dx + dz * dz) / (2 * BR) : 0);
          let out = false;
          for (let k = 0; k < 4; k++) {
            const p = pl[k];
            if (p[0] * x0 + p[1] * (h + .8) + p[2] * z0 + p[3] < -r) {
              out = true;
              break;
            }
          }
          if (out)
            continue;
        }
        const close = d < R * .2, kd = close ? 4 : Math.max(.3, 1 - (d - R * .2) / (R * .8) * .7), nf0 = nG * ka * kd * gd / 255, n = Math.floor(nf0) + (geH(i, j, 402) < nf0 % 1 ? 1 : 0), ef = fl / 255 * .6 * fD * ka, nf = Math.floor(ef) + (geH(i, j, 400) < ef % 1 ? 1 : 0), g = close ? 0 : 4;
        for (let v = 0; v < Vn; v++) {
          if (n > v)
            T[g + v] += Math.floor((n - 1 - v) / Vn) + 1;
          if (nf > v)
            T[8 + g + v] += Math.floor((nf - 1 - v) / Vn) + 1;
        }
      }
    }
    this.have = true;
  }
  /* called by vegCull in place of the CPU loop; true = the GPU took the near field this frame */
  take(P, eye, VP, F) {
    if (!this.gpuOn(P) || !this.ready()) {
      this.live = false;
      return false;
    }
    const t0 = performance.now();
    try {
      this.build(P, eye, VP, F);
    }
    catch (e) {
      this.ok = false;
      this.live = false;
      this.err = String(e && e.message || e).slice(0, 300);
      console.warn('grass GPU', e);
      return false;
    }
    const dt = performance.now() - t0;
    this.st.buildMs += dt;
    this.st.frames++;
    if (this.bm && this.bm.q)
      this.bm.take = (this.bm.take || 0) + dt;
    return true;
  }
  build(P, eye, VP, F) {
    const V = this.R.vegetation.veg, N = GE_N, S = this.R.terrain.size, cell = S / N, b = F.bias, R = F.cull ? P.grassRange * (.5 + .5 * b) : P.grassRange, Vn = Math.min(4, V.sets[4].vars.length);
    this.cullN = V.cullN;
    this.live = true;
    this.Vn = Vn;
    const Tp = performance.now();
    this.poll();
    this.st.pollMs = (this.st.pollMs || 0) + performance.now() - Tp;
    const gate = eye[1] - this.R.terrain.heightAt(eye[0], eye[2]) < R * 1.3;
    this.st.gate = gate;
    if (!gate || !this.R.vegetation.T) {
      this.cnt.fill(0);
      return;
    }
    this.mask(V);
    if (!this.bufs)
      this.bufs = GE_GG_CAP.map(() => [0, 1, 2, 3].map(() => null));
    const rc = Math.ceil(R / cell);
    let W = 8;
    while (W < 2 * rc + 2)
      W *= 2;
    this.pyr(W);
    this.st.W = W;
    const ci = Math.floor((eye[0] / S + .5) * N), cj = Math.floor((eye[2] / S + .5) * N), f = this.R.frame.cam.f, fl = Math.hypot(f[0], f[2]) || 1, cull = P.grassCull !== false ? 1 : 0, BR = this.R.planet.bendR > 0 ? this.R.planet.bendR : 0, pl = FXR.planes(VP).slice(0, 4).map(p => {
      const l = Math.hypot(p[0], p[1], p[2]) || 1;
      return [p[0] / l, p[1] / l, p[2] / l, p[3] / l];
    });
    const C = { uN: N, uVn: Vn, uS: S, uR: R, uNG: P.grassClumps, uKa: clamp(cell * cell / 2.7, 1, 6), uFD: P.flowerDensity, uPS: P.plantScale, uEye: eye, uF: [f[0], f[2]], uC0: [ci - W / 2, cj - W / 2] };
    const setC = pr => {
      const u = pr.u;
      gl.uniform1i(u.uN, N);
      gl.uniform1i(u.uVn, Vn);
      gl.uniform1f(u.uS, S);
      gl.uniform1f(u.uR, R);
      gl.uniform1f(u.uNG, C.uNG);
      gl.uniform1f(u.uKa, C.uKa);
      gl.uniform1f(u.uFD, C.uFD);
      gl.uniform1f(u.uPS, C.uPS);
      gl.uniform3fv(u.uEye, eye);
      gl.uniform2fv(u.uF, C.uF);
      gl.uniform2iv(u.uC0, C.uC0);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.R.vegetation.T.tex);
      gl.uniform1i(u.uT, 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.mT);
      gl.uniform1i(u.uM, 1);
    };
    for (const c of ['BLEND', 'DEPTH_TEST', 'SCISSOR_TEST', 'CULL_FACE'])
      gl.disable(gl[c]);
    gl.bindVertexArray(quadVAO);
    /* counts per cell */
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbs[0]);
    gl.viewport(0, 0, W, W);
    gl.useProgram(this.pB.p);
    setC(this.pB);
    gl.uniform4fv(this.pB.u.uPl, pl.flat());
    gl.uniform1f(this.pB.u.uCull, cull);
    gl.uniform1f(this.pB.u.uBR, BR);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    /* the pyramid */
    gl.useProgram(this.pR.p);
    for (let i = 0; i < 4; i++)
      gl.uniform1i(this.pR.u['u' + i], i);
    for (let L = 1; L <= this.top; L++) {
      this.bind4(L - 1);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbs[L]);
      const w = W >> L;
      gl.viewport(0, 0, w, w);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    /* the four totals into a pixel-pack buffer, read back later */
    const cpuCount = P.grassCount === GE_GRASS_COUNT[1];
    if (cpuCount)
      this.count(P, eye, R, W, C.uC0, pl, cull, BR, Vn, cell);
    const tr0 = performance.now(), every = Math.max(1, Math.round(P.grassReadEvery ?? 4));
    if (!cpuCount && this.pend.length < 3 && (this.rbN = (this.rbN || 0) + 1) % every === 0) {
      this.bind4(this.top);
      gl.useProgram(this.pG.p);
      for (let i = 0; i < 4; i++)
        gl.uniform1i(this.pG.u['u' + i], i);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.gF);
      gl.viewport(0, 0, 4, 1);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      const pb = this.pbo[this.trN++ % 3];
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pb);
      gl.readPixels(0, 0, 4, 1, gl.RGBA_INTEGER, gl.UNSIGNED_INT, 0);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      this.pend.push({ b: pb, sync: gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) });
      gl.flush();
    }
    this.st.rbMs = (this.st.rbMs || 0) + performance.now() - tr0;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    /* the packed instances */
    const T = this.pT, u = T.u;
    gl.useProgram(T.p);
    setC(T);
    gl.uniform1i(u.uTop, this.top);
    gl.bindVertexArray(emptyVAO);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    gl.enable(gl.RASTERIZER_DISCARD);
    gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, this.tfo);
    let inst = 0;
    for (let g = 0; g < 4; g++) {
      const kind = g >> 1, cap = Math.ceil(GE_GG_CAP[g] / Vn);
      for (let L = 0; L < 10; L++) {
        gl.activeTexture(gl.TEXTURE2 + L);
        gl.bindTexture(gl.TEXTURE_2D, this.tex[g][Math.min(L, this.top)]);
      }
      gl.uniform1i(u.uKind, kind);
      for (let v = 0; v < 4; v++) {
        const i = g * 4 + v;
        if (v >= Vn) {
          this.cnt[i] = 0;
          continue;
        }
        const n = cpuCount ? Math.min(cap, this.tot[i] ? this.tot[i] + Math.max(8, Math.ceil(this.tot[i] * .02)) : 0) : this.have ? Math.min(cap, Math.ceil(this.tot[i] * 1.1) + (this.tot[i] ? 16 : 0)) : cap >> 2;
        this.cnt[i] = n;
        if (!n)
          continue;
        let B = this.bufs[g][v];
        if (!B || B.cap < cap) {
          if (B)
            gl.deleteBuffer(B.b);
          B = this.bufs[g][v] = { b: gl.createBuffer(), cap };
          gl.bindBuffer(gl.ARRAY_BUFFER, B.b);
          gl.bufferData(gl.ARRAY_BUFFER, cap * 32, gl.DYNAMIC_COPY);
          gl.bindBuffer(gl.ARRAY_BUFFER, null);
        }
        gl.uniform1i(u.uCh, v);
        gl.uniform1f(u.uVH, V.sets[4 + kind].vars[v].h || 1);
        gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, B.b);
        gl.beginTransformFeedback(gl.POINTS);
        gl.drawArrays(gl.POINTS, 0, n);
        gl.endTransformFeedback();
        inst += n;
      }
    }
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null);
    gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null);
    gl.disable(gl.RASTERIZER_DISCARD);
    gl.bindVertexArray(quadVAO);
    for (let i = 0; i < 12; i++) {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, null);
    }
    gl.activeTexture(gl.TEXTURE0); /* no integer texture left on a unit another pass might read */
    const st = F.st;
    if (st && this.have) {
      for (let v = 0; v < Vn; v++) {
        st.near += this.tot[v] + this.tot[8 + v];
        st.far += this.tot[4 + v] + this.tot[12 + v];
      }
    }
    this.st.slots = inst;
  }
  /* ---------- drawing (vegetation/render.js hands the grass and flower sets here) ---------- */
  owns(s, depth, refl) {
    const P = state.game_engine.fx;
    return !depth && !refl && (s.kind === 'grass' || s.kind === 'flower') && (this.gpuOn(P) || P.trample !== false || !!this.bm);
  }
  prog() {
    if (this.pP)
      return this.pP;
    const base = this.R.core.programs.plant;
    this.pP = geProgram(base._src[0], GE_GG_PVS);
    this.pP._tag = 'plant';
    return this.pP;
  }
  vao(pt, B) {
    const M = pt.gg || (pt.gg = new Map());
    let v = M.get(B);
    if (v)
      return v;
    v = gl.createVertexArray();
    gl.bindVertexArray(v);
    const bf = pt.bufs;
    [3, 3, 3, 2, 4].forEach((n, l) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, bf[l]);
      gl.enableVertexAttribArray(l);
      gl.vertexAttribPointer(l, n, gl.FLOAT, false, 0, 0);
    });
    gl.bindBuffer(gl.ARRAY_BUFFER, B);
    for (const [l, o] of [[5, 0], [6, 16]]) {
      gl.enableVertexAttribArray(l);
      gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 32, o);
      gl.vertexAttribDivisor(l, 1);
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bf[5]);
    gl.bindVertexArray(quadVAO);
    M.set(B, v);
    this.vaos.push(v);
    return v;
  }
  draw(U2, wk, F) {
    const V = this.R.vegetation.veg, P = state.game_engine.fx;
    if (!V || !V.sets || V.sets.length < 6)
      return;
    if (V.sets !== this.setsRef) {
      for (const v of this.vaos)
        gl.deleteVertexArray(v);
      this.vaos = [];
      this.setsRef = V.sets;
    }
    const t0 = this.bm && this.bm.q ? this.tq0() : null, pr = this.prog(), U = this.U, tr = this.tr && P.trample !== false ? this.tr : null, PS = this.R.prints && this.R.prints.on && this.R.prints.st && P.trample !== false ? this.R.prints.st : null, dm = FXR.refl.dummy2D().tex;
    for (const k in U)
      delete U[k];
    Object.assign(U, U2);
    U.uTrM = { tex: tr ? tr.m.read.tex : dm };
    U.uTrP = { tex: PS ? PS.A.tex : dm };
    U.uTrO = tr ? [tr.ox, tr.oz, tr.size, 1] : [0, 0, 1, 0];
    U.uTrPO = PS ? [PS.ox, PS.oz, PS.L, 1] : [0, 0, 1, 0];
    U.uTrK = [P.trampleBend ?? 1, 0, 0, 0];
    geUse(pr, U);
    const u = pr.u;
    gl.disable(gl.CULL_FACE);
    gl.uniform1i(u.uMode, 0);
    if (u.uBarkP)
      gl.uniform1f(u.uBarkP, 0);
    const gpu = this.live && this.cullN === V.cullN && this.gpuOn(P);
    for (let kind = 0; kind < 2; kind++) {
      const s = V.sets[4 + kind];
      s.vars.forEach((va, v) => {
        for (let li = 0; li < 2; li++) {
          const n = va.bk[li].n, m = gpu && v < 4 ? this.cnt[(kind * 2 + li) * 4 + v] : 0;
          if (!n && !m)
            continue;
          gl.uniform1f(u.uWindK, li === 0 ? wk : 0); /* only the near mesh sways, as before */
          for (const pt of va.draw[li]) {
            if (n) {
              gl.bindVertexArray(pt.vao);
              gl.drawElementsInstanced(gl.TRIANGLES, pt.count, gl.UNSIGNED_INT, 0, n);
              F.draws++;
            }
            if (m) {
              const B = this.bufs[kind * 2 + li][v];
              if (B) {
                gl.bindVertexArray(this.vao(pt, B.b));
                gl.drawElementsInstanced(gl.TRIANGLES, pt.count, gl.UNSIGNED_INT, 0, m);
                F.draws++;
              }
            }
          }
        }
      });
    }
    gl.bindVertexArray(quadVAO);
    if (t0)
      this.tq1(t0, 'draw');
  }
  /* ---------- trampling ---------- */
  press(x, z, r, s) {
    this.q.push([x, z, x, z, r || 1, s ?? 1, 1, 0]);
    if (this.q.length > 16)
      this.q.shift();
  }
  caps(P) {
    const L = [], tr = this.tr, cx = tr.cx, cz = tr.cz, hs = tr.size * .5 + 3;
    const add = (ax, az, bx, bz, r, s, dx, dz, y) => {
      const m = hs + r;
      if (Math.max(ax, bx) < cx - m || Math.min(ax, bx) > cx + m || Math.max(az, bz) < cz - m || Math.min(az, bz) > cz + m)
        return;
      if (y != null && y - this.R.terrain.heightAt((ax + bx) / 2, (az + bz) / 2) > r + .5)
        return;
      const l = Math.hypot(dx, dz);
      L.push([ax, az, bx, bz, r, s, l > 1e-4 ? dx / l : 1, l > 1e-4 ? dz / l : 0, Math.hypot((ax + bx) / 2 - cx, (az + bz) / 2 - cz)]);
    };
    const Y = this.R.player.ply;
    if (Y && Y.on) {
      const p = Y.pos, o = this.lastP && Math.hypot(p[0] - this.lastP[0], p[2] - this.lastP[1]) < 3 ? this.lastP : [p[0], p[2]];
      add(o[0], o[1], p[0], p[2], .45, 1, (Y.vel && Y.vel[0]) || p[0] - o[0], (Y.vel && Y.vel[2]) || p[2] - o[1], p[1] - (typeof GP_HALF !== 'undefined' ? GP_HALF + GP_R : .8));
      this.lastP = [p[0], p[2]];
    }
    else
      this.lastP = null;
    if (this.R.vehicles.carOn && this.R.vehicles.carSim) {
      const C = this.R.vehicles.carSim, p = C.pos, f = C.f || [0, 0, 1];
      if (p)
        add(p[0] - f[0] * 2, p[2] - f[2] * 2, p[0] + f[0] * 2, p[2] + f[2] * 2, 1.1, 1, f[0], f[2], C.air ? p[1] + 3 : p[1]);
    }
    if (this.R.boat && this.R.boat.on && this.R.boat.pos) {
      const p = this.R.boat.pos, q = this.R.boat.q || [0, 0, 0, 1], yw = 2 * Math.atan2(q[1], q[3]), fx = Math.sin(yw), fz = Math.cos(yw);
      add(p[0] - fx * 3, p[2] - fz * 3, p[0] + fx * 3, p[2] + fz * 3, 1.6, 1, fx, fz, p[1] - .5);
    }
    if (this.R.rocks && this.R.rocks.pieces)
      for (const pc of this.R.rocks.pieces) {
        const b = pc.body;
        if (!b)
          continue;
        const r = Math.max(.2, (b.rad || .4) * .8);
        add(b.pos[0], b.pos[2], b.pos[0], b.pos[2], r, 1, b.vel ? b.vel[0] : 0, b.vel ? b.vel[2] : 0, b.pos[1] - r);
      }
    if (this.R.player.balls)
      for (const b of this.R.player.balls) {
        if (!b.p)
          continue;
        const r = b.hs ? Math.max(b.hs[0], b.hs[2]) : (b.r || .2);
        add(b.p[0], b.p[2], b.p[0], b.p[2], Math.max(.25, r * 1.3), 1, b.v ? b.v[0] : 0, b.v ? b.v[2] : 0, b.p[1] - r);
      }
    for (const c of this.q)
      add(...c.slice(0, 8));
    this.q.length = 0;
    L.sort((a, b) => a[8] - b[8]);
    return L.slice(0, 32);
  }
  trStep(dt, P) {
    if (P.trample === false || P.plants === false || !EXT_CBF) {
      if (this.tr) {
        this.tr.m.dispose();
        this.tr = null;
      }
      return;
    }
    if (!this.R.vegetation.veg || !this.R.terrain.heights || !this.R.frame.eye)
      return;
    const res = +(P.trampleRes || 128) || 128, size = P.trampleSize ?? 48;
    let tr = this.tr;
    if (tr && (tr.res !== res || tr.size !== size || tr.gen !== this.R.terrain.genN)) {
      tr.m.dispose();
      tr = this.tr = null;
    }
    if (!tr) {
      if (!this.pTr)
        this.pTr = program(GE_GG_TRAMPLE, VS);
      tr = this.tr = { m: dfbo(res, res, { fmt: HALF, filter: gl.LINEAR }), res, size, ox: NaN, oz: 0, cx: 0, cz: 0, gen: this.R.terrain.genN, n: 0 };
    }
    const Y = this.R.player.ply, f = Y && Y.on ? Y.pos : this.R.frame.eye, tx = size / res;
    tr.cx = f[0];
    tr.cz = f[2];
    const nx = Math.round(f[0] / tx) * tx, nz = Math.round(f[2] / tx) * tx, sx = Number.isFinite(tr.ox) ? nx - tr.ox : 1e6, sz = Number.isFinite(tr.ox) ? nz - tr.oz : 1e6;
    const L = this.caps(P);
    tr.n = L.length;
    const A = new Float32Array(128), B = new Float32Array(128);
    L.forEach((c, i) => {
      A.set(c.slice(0, 4), i * 4);
      B.set([c[4], c[5], c[6], c[7]], i * 4);
    });
    for (const c of ['BLEND', 'DEPTH_TEST', 'SCISSOR_TEST', 'CULL_FACE'])
      gl.disable(gl[c]);
    pass(this.pTr, { uPrev: { tex: tr.m.read.tex }, uWin: [nx, nz, size, res], uShift: [sx, sz], uDecay: Math.exp(-3 * Math.min(dt, .1) / Math.max(.1, P.trampleRecover ?? 8)), uCount: { i: L.length }, uA: { v4: A }, uB: { v4: B } }, tr.m.write);
    tr.m.swap();
    tr.ox = nx;
    tr.oz = nz;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  /* ---------- timing and the report ---------- */
  tq0() {
    const B = this.bm;
    if (!B.ext)
      return { t: performance.now() };
    const q = gl.createQuery();
    gl.beginQuery(B.ext.TIME_ELAPSED_EXT, q);
    return { t: performance.now(), q };
  }
  tq1(o, lab) {
    const B = this.bm, ms = performance.now() - o.t;
    B.cpu[lab] = (B.cpu[lab] || 0) + ms;
    if (o.q) {
      gl.endQuery(B.ext.TIME_ELAPSED_EXT);
      B.qs.push({ q: o.q, lab });
    }
  }
  tqPoll() {
    const B = this.bm;
    for (let i = B.qs.length - 1; i >= 0; i--) {
      const e = B.qs[i];
      if (!gl.getQueryParameter(e.q, gl.QUERY_RESULT_AVAILABLE))
        continue;
      B.gpu[e.lab] = (B.gpu[e.lab] || 0) + gl.getQueryParameter(e.q, gl.QUERY_RESULT) / 1e6;
      B.gn[e.lab] = (B.gn[e.lab] || 0) + 1;
      gl.deleteQuery(e.q);
      B.qs.splice(i, 1);
    }
  }
  /* grassbench: the CPU path, the GPU path and the GPU path with the count read-back paused, interleaved (2 frames to settle, then 4 timed, in turn) so the
     other load on the machine falls on all three alike. Times: CPU ms of vegCull (the whole plant cull; its chunk part is the same in every mode), GPU ms of
     vegCull (the placement passes) and of the grass draws (timer queries where the browser has them; else only CPU times are given). */
  bench(n) {
    const P = state.game_engine.fx;
    if (this.bm)
      return 'already running';
    if (this.R.lighting.prof && this.R.lighting.prof.on)
      return 'the pass profiler is running';
    const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'), keep = { cnt: P.grassCount, place: P.grassPlace, trample: P.trample, re: P.grassReadEvery, gc: P.grassClumps, fd: P.flowerDensity }, self = this, orig = this.R.core.hook('vegCull'), FT = this.R.frametime ? this.R.frametime : null, fp = FT && FT.prof;
    const names = ['cpu', 'gpu', 'gpuNoReadback', 'noNearGrass', 'gpuCpuCount'], M = names.map(() => ({ ext, cpu: {}, gpu: {}, gn: {}, qs: [], q: false, cull: 0, f: 0, inst: 0, slots: 0 })), rounds = Math.max(1, Math.ceil(n / 4));
    if (FT)
      FT.prof = () => true; /* the frame timer's own GPU query would overlap ours: paused while the bench runs */
    this.R.core.hook('vegCull', function (...a) {
      const B = self.bm;
      if (!B || !B.q)
        return orig.apply(this, a);
      const t = performance.now(), o = self.tq0();
      const r = orig.apply(this, a);
      self.tq1(o, 'cull');
      B.cull += performance.now() - t;
      return r;
    });
    return new Promise(res => {
      let r = 0, mi = 0, f = 0;
      const set = () => {
        P.grassPlace = mi === 0 || mi === 3 ? GE_GRASS_PLACE[1] : GE_GRASS_PLACE[0];
        P.trample = false;
        P.grassReadEvery = mi === 2 ? 1e9 : keep.re;
        P.grassCount = GE_GRASS_COUNT[mi === 4 ? 1 : 0];
        P.grassClumps = mi === 3 ? 0 : keep.gc;
        P.flowerDensity = mi === 3 ? 0 : keep.fd;
        self.bm = M[mi];
        self.bm.q = false;
        f = 0;
      };
      set();
      const tick = () => {
        const B = self.bm;
        for (const m of M)
          if (m.qs.length) {
            self.bm = m;
            self.tqPoll();
          }
        self.bm = B;
        f++;
        if (B.q) {
          B.f++;
          const V = this.R.vegetation.veg;
          B.inst += mi === 1 || mi === 2 || mi === 4 ? Array.from(self.tot).reduce((a, b) => a + b, 0) + [4, 5].reduce((a, s) => a + V.sets[s].vars.reduce((x, va) => x + va.bk[0].n + va.bk[1].n, 0), 0) : [4, 5].reduce((a, s) => a + V.sets[s].vars.reduce((x, va) => x + va.bk[0].n + va.bk[1].n, 0), 0);
          B.slots += mi === 1 || mi === 2 || mi === 4 ? self.st.slots || 0 : 0;
        }
        if (f === 2)
          B.q = true;
        if (f >= 6) {
          B.q = false;
          mi = (mi + 1) % 5;
          if (mi === 0)
            r++;
          if (r < rounds) {
            set();
            requestAnimationFrame(tick);
            return;
          }
          let w = 0;
          const fin = () => {
            let left = 0;
            for (const m of M) {
              self.bm = m;
              self.tqPoll();
              left += m.qs.length;
            }
            if (left && w++ < 60)
              return requestAnimationFrame(fin);
            const out = {};
            M.forEach((B, i) => {
              const fr = Math.max(1, B.f);
              out[names[i]] = { frames: B.f, cpuMsVegCull: +(B.cull / fr).toFixed(3), gpuMsVegCull: B.gn.cull ? +(B.gpu.cull / B.gn.cull).toFixed(3) : null, gpuMsGrassDraw: B.gn.draw ? +(B.gpu.draw / B.gn.draw).toFixed(3) : null,
                cpuMsIssueDraw: +((B.cpu.draw || 0) / fr).toFixed(3), cpuMsGpuPlacementCalls: B.take ? +(B.take / fr).toFixed(3) : undefined, clumpsAndFlowers: Math.round(B.inst / fr), slotsWritten: i === 1 || i === 2 || i === 4 ? Math.round(B.slots / fr) : undefined };
            });
            this.R.core.hook('vegCull', orig);
            if (FT)
              FT.prof = fp;
            P.grassReadEvery = keep.re;
            P.grassCount = keep.cnt;
            P.grassClumps = keep.gc;
            P.flowerDensity = keep.fd;
            P.grassPlace = keep.place;
            P.trample = keep.trample;
            self.bm = null;
            out.timerQueries = !!ext;
            out.note = 'interleaved; clumpsAndFlowers counts everything drawn in the grass and flower sets (the far chunks from scatter too); gpuNoReadback = the GPU path with the count read-back paused; noNearGrass = the CPU path with no near grass or flowers (vegCull\'s chunk part alone); gpuCpuCount = the GPU path with the draw count from the per-cell count in JavaScript';
            self.lastBench = out;
            res(out);
          };
          fin();
          return;
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  }
  report() {
    const P = state.game_engine.fx, t = Array.from(this.tot), sum = a => a.reduce((x, y) => x + y, 0);
    return { placement: this.gpuOn(P) ? 'GPU (' + (P.grassCount === GE_GRASS_COUNT[1] ? 'count on the CPU' : 'count read back') + ')' : 'CPU' + (this.ok === false ? ' (GPU failed: ' + this.err + ')' : ''), grid: this.st.W + ' x ' + this.st.W + ' cells', grassNear: sum(t.slice(0, 4)), grassFar: sum(t.slice(4, 8)), flowersNear: sum(t.slice(8, 12)), flowersFar: sum(t.slice(12, 16)),
      slotsWritten: this.st.slots || 0, buildMsCpu: this.st.frames ? +(this.st.buildMs / this.st.frames).toFixed(3) : 0, readbackMsCpu: this.st.frames ? +(((this.st.rbMs || 0) + (this.st.pollMs || 0)) / this.st.frames).toFixed(3) : 0, trample: this.tr ? { size: this.tr.size, res: this.tr.res, capsules: this.tr.n } : 'off', lastBench: this.lastBench || null };
  }
  line() {
    const r = this.report();
    return `grass: near field on the ${r.placement} · ${r.grassNear + r.grassFar} clumps, ${r.flowersNear + r.flowersFar} flowers (${r.slotsWritten} slots) · grid ${r.grid} · ${r.buildMsCpu} ms CPU to issue · trample ${this.tr ? this.tr.size + ' m, ' + this.tr.res + '², ' + this.tr.n + ' capsules' : 'off'}`;
  }
}
GameEngine.schema.Grass = { grassPlace: { v: GE_GRASS_PLACE[0], options: GE_GRASS_PLACE, label: 'Grass and flowers near the camera: placed on the GPU or on the CPU (the old path)' },
  grassCull: { v: true, label: 'GPU grass: skip cells outside the view' }, grassCount: { v: GE_GRASS_COUNT[1], options: GE_GRASS_COUNT, label: 'GPU grass: where the draw count comes from (WebGL2 has no indirect draw)' }, grassReadEvery: [4, 1, 16, 1, 'GPU grass: frames between reading the clump totals back (the draw count; a 10 % margin covers the frames between)'],
  trample: { v: true, label: 'Grass bends away from the player, car, boat, rock pieces, balls and footprints' }, trampleBend: [1, 0, 2, .05, 'Trampled grass: how far it bends (\u00d7)'],
  trampleRecover: [8, .5, 60, .5, 'Trampled grass: seconds to stand up again'], trampleSize: [48, 16, 128, 1, 'Trample map: size round the player (m)'], trampleRes: { v: '128', options: ['64', '128', '256'], label: 'Trample map: resolution (texels)' },
  _note: 'The near grass and flowers are built on the graphics card (a count pass, a histogram pyramid and a transform-feedback pass write a packed instance buffer); CPU keeps the old JavaScript loop. Trampling: a map round the player that things passing press flat; the grass recovers over time.' };
