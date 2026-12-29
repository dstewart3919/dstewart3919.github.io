/* =====================================================================
   Predator Engine · vegetation · how trees and bushes are drawn (vegetation/tree_draw.js): class TreeDrawSystem (TreeDraw). v181.
   Two things, both only drawing: the plant placement and the plant record (the 10 numbers per plant, the 8 per instance) are not touched.
   One draw per tree (setting treeOne, on): every tree variant's bark and leaves are merged into one mesh whose vertices carry a layer number, and its bark colour,
   bark normal + height and leaf atlas are copied into one texture array of three 512 x 512 layers (shared by variants with the same bark and leaves). So a tree
   variant is one draw call per level of detail instead of two, in the colour, mirror and shadow passes alike. The full-resolution bark (barkFull) is copied in
   when its worker finishes. Off = the old path: bark and leaves drawn separately from their own textures.
   Far trees (setting treeFar): octahedral impostors (the default) or the old flat sprites. An impostor is the far mesh baked from 64 directions (8 x 8, setting
   impFrames) spread over a hemi-octahedron (or a full one) into two atlases: albedo + alpha, and normal (octahedral, object space) + depth + leaf flag. At draw
   time one camera-facing quad per tree finds the three baked views nearest the view direction, projects its pixels into each (so they line up) and blends
   them, then lights the result like the plant shader: sun with the cascaded shadows, spot light, sky and ground light, backlit leaves, the season tint, fog.
   Near the sprite distance a band (setting impFade) crossfades: the mesh dithers out while the impostor dithers in, with the same screen pattern, so nothing pops.
   Everything is made lazily (a background job, one variant per frame) and freed when the plants are grown again. Until a variant is ready the old path draws it.
   Report line: TreeDraw.line(); command 'trees' (GE.trees()).
   ===================================================================== */
const GE_TD_FAR = ['Octahedral impostors (any angle, lit, blended)', 'Flat sprites (one view: the old look)'];
const GE_TD_OCT = ['Hemi-octahedral (views from above and the side: twice the detail)', 'Full octahedral (views from below too)'];
GameEngine.schema['Tree drawing'] = { treeOne: { v: true, label: 'Each tree in one draw call (bark and leaves in one texture array; off = the old two draws)' },
  treeFar: { v: GE_TD_FAR[0], options: GE_TD_FAR, label: 'Far trees (shown past the sprite distance when "Far trees as flat sprites" is on)' },
  impFrames: { v: 8, min: 4, max: 16, step: 1, label: 'Impostor views per side (8 = 64 baked views)' }, impRes: { v: 64, min: 32, max: 128, step: 32, label: 'Impostor view size (pixels)' },
  impLayout: { v: GE_TD_OCT[0], options: GE_TD_OCT, label: 'Impostor view layout' }, impBlend: { v: true, label: 'Blend the three nearest views (off = the nearest view only)' },
  impFade: [.15, 0, .5, .01, 'Mesh to impostor crossfade band (part of the sprite distance)'] };
/* octahedral maps. View directions (uOctFull 0 = hemisphere, 1 = full sphere) and normals (always the full sphere). The bake and the draw use the same functions. */
const GE_TD_OCT_GLSL = `
  uniform int uOctFull;
  vec2 tdOctF(vec3 d){ d/=abs(d.x)+abs(d.y)+abs(d.z); vec2 p=d.xz; if(d.y<0.) p=(1.-abs(p.yx))*vec2(p.x>=0.?1.:-1.,p.y>=0.?1.:-1.); return p; }
  vec3 tdOctFi(vec2 o){ vec3 d=vec3(o.x,1.-abs(o.x)-abs(o.y),o.y); if(d.y<0.){ vec2 p=(1.-abs(d.zx))*vec2(d.x>=0.?1.:-1.,d.z>=0.?1.:-1.); d.x=p.x; d.z=p.y; } return normalize(d); }
  vec2 tdEnc(vec3 d){ if(uOctFull==1) return tdOctF(d); d/=abs(d.x)+abs(d.y)+abs(d.z); return vec2(d.x+d.z,d.x-d.z); }
  vec3 tdDec(vec2 o){ if(uOctFull==1) return tdOctFi(o); vec2 p=vec2(o.x+o.y,o.x-o.y)*.5; return normalize(vec3(p.x,max(1.-abs(p.x)-abs(p.y),0.),p.y)); }
  void tdBasis(vec3 d,out vec3 r,out vec3 u){ vec3 up=abs(d.y)>.999?vec3(0.,0.,1.):vec3(0.,1.,0.); r=normalize(cross(up,d)); u=cross(d,r); }
  /* each view is framed to the tree's bounding cylinder (radius r, half height hh) as seen from d: r across, hh*cos(elevation) + r*sin(elevation) up, so a tall
     narrow tree fills its view instead of sitting in the middle of a square sized to its bounding sphere */
  vec2 tdExt(vec3 d,float r,float hh){ return vec2(r,hh*sqrt(max(1.-d.y*d.y,0.))+r*abs(d.y)); }`;
/* the crossfade's screen pattern (interleaved gradient noise): the mesh keeps the pixels below the fade, the impostor the others */
const GE_TD_DITHER = `float tdDither(){ return fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); }`;
/* the merged tree mesh: GE_PVS (the plant vertex shader) plus a layer number per vertex (1 bark, 2 leaves) and the distance of the instance, for the crossfade */
const GE_TD_VS = `#version 300 es
  precision highp float; layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec3 aC; layout(location=3) in vec2 aUV; layout(location=4) in vec4 aW; layout(location=5) in vec4 aI0; layout(location=6) in vec4 aI1; layout(location=7) in float aL;
  uniform mat4 uVP; uniform float uTime,uWindK,uWind; uniform vec3 uEye; ${GE_BEND} out vec3 vW,vN,vC; out vec2 vUv; out float vH,vDI; flat out int vMode;
  ${GE_TOUCH_GLSL}
  void main(){ float c=cos(aI0.w), s=sin(aI0.w); mat3 R=mat3(c,0.,-s, 0.,1.,0., s,0.,c); vec3 lp=R*(aP*aI1.x); vec2 wd=vec2(cos(uWind),sin(uWind));
    float ph=uTime*(1.1+.5*fract(aI1.w*7.3))+aI0.x*.21+aI0.z*.17, k=uWindK*aI1.y;
    lp.xz+=wd*((.6+sin(ph)+.4*sin(ph*2.3+1.7))*aW.a*.05*aI1.z+sin(ph*3.1+aW.b*6.283)*aW.g*.03*aI1.x)*k; if(uWindK>0.) geTouch(aI0.xyz,lp,aI1.y,aI1.w);
    vW=aI0.xyz+lp; vN=R*aN; vC=aC; vUv=aUV; vH=lp.y; vMode=int(aL+.5); vDI=length(aI0.xyz-uEye); gl_Position=uVP*vec4(geBend(vW),1.); }`;
class TreeDrawSystem extends PESystem {
  static key = 'treedraw';
  static needs = ['vegetation', 'frame'];
  static uses = ['commands', 'treeMid']; /* asked for when they are there */
  constructor() {
    super('vegetation.treedraw', { label: 'Trees: one draw call each, octahedral impostors', file: 'vegetation/tree_draw.js', groups: ['Tree drawing'] });
    this.res = new Map();
    this.arr = {};
    this.st = { merged: 0, arrays: 0, imps: 0, bakeMs: 0, bakeN: 0, impBytes: 0, arrBytes: 0, meshBytes: 0, band: 0, drawsOne: 0, drawsImp: 0 };
    this.impSig = '';
    this.cullSeen = -1;
    this.xf = [0, 0, 0];
    this.sweepN = 0;
  }
  init(R) {
    this.R = R;
    this.G = R.engine;
    R.commands.on('trees', () => this.report(), 'trees: how trees are drawn (one draw each, impostors), bake time and memory');
    GE.trees = () => this.report();
    Predator.job('vegetation.treedraw', 'tree meshes merged, texture arrays and impostors made', P => this.work(P), 25);
  }
  on1(P) {
    return P.treeOne !== false;
  }
  onImp(P) {
    return P.treeFar !== GE_TD_FAR[1];
  }
  rec(va) {
    let r = this.res.get(va);
    if (!r)
      this.res.set(va, r = {});
    return r;
  }
  live() {
    const L = new Set(), V = this.R.vegetation.veg;
    if (V && V.sets)
      for (const s of V.sets)
        if (s.kind === 'tree')
          for (const va of s.vars)
            L.add(va);
    return L;
  }
  /* ---------- the background job: one piece of work per frame ---------- */
  work(P) {
    const V = this.R.vegetation.veg;
    if (!V || !V.sets || !P.plants)
      return false;
    if (V.queue && V.queue.length)
      return false; /* wait until the plants are grown */
    if ((++this.sweepN) % 120 === 0)
      this.sweep();
    const sig = [P.impFrames, P.impRes, P.impLayout].join('|');
    if (sig !== this.impSig) {
      this.impSig = sig;
      for (const r of this.res.values())
        this.freeImp(r);
    }
    for (const s of V.sets) {
      if (s.kind !== 'tree')
        continue;
      for (const va of s.vars) {
        const r = this.rec(va);
        if (!r.one && va.src) {
          this.merge(va, r);
          return true;
        }
        if (this.on1(P) && r.one && !r.arrK) {
          this.array(va, r);
          return true;
        }
        if (r.arrK && this.refresh(r))
          return true;
        if (this.onImp(P) && !r.imp && va.spr && va.draw[1] && va.draw[1].length) {
          this.bake(va, r, P);
          return true;
        }
      }
    }
    return false;
  }
  /* free what belongs to variants that were grown away (vegPlan makes new ones) */
  sweep() {
    const L = this.live();
    for (const [va, r] of this.res)
      if (!L.has(va)) {
        this.freeOne(r);
        this.freeImp(r);
        this.res.delete(va);
      }
    const used = new Set();
    for (const r of this.res.values())
      if (r.arrK)
        used.add(r.arrK);
    for (const k in this.arr)
      if (!used.has(k)) {
        gl.deleteTexture(this.arr[k].tex);
        this.st.arrBytes -= this.arr[k].bytes;
        delete this.arr[k];
        this.st.arrays--;
      }
  }
  freeOne(r) {
    if (!r.one)
      return;
    for (const L of [...r.one.d, r.one.dM])
      if (L) {
        gl.deleteVertexArray(L.vao);
        L.bufs.forEach(b => gl.deleteBuffer(b));
      }
    this.st.meshBytes -= r.one.bytes;
    if (r.mid && this.R.treeMid)
      this.R.treeMid.free(r);
    r.one = null;
    this.st.merged--;
  }
  freeImp(r) {
    if (!r.imp)
      return;
    gl.deleteTexture(r.imp.a);
    gl.deleteTexture(r.imp.n);
    gl.deleteVertexArray(r.imp.vao);
    gl.deleteBuffer(r.imp.qb);
    this.st.impBytes -= r.imp.bytes;
    r.imp = null;
    this.st.imps--;
  }
  /* ---------- one mesh per tree: bark + leaves in one vertex set, layer number per vertex ---------- */
  mesh(r0, inst) {
    const parts = [[r0.bark, 1], [r0.leaves, 2]].filter(([g]) => g && g.position && g.index && g.index.length);
    let nv = 0, ni = 0;
    for (const [g] of parts) {
      nv += g.position.length / 3;
      ni += g.index.length;
    }
    const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), C = new Float32Array(nv * 3).fill(1), U = new Float32Array(nv * 2), W = new Float32Array(nv * 4), L = new Float32Array(nv), I = new Uint32Array(ni);
    let v0 = 0, i0 = 0;
    for (const [g, l] of parts) {
      const n = g.position.length / 3;
      P.set(g.position, v0 * 3);
      N.set(g.normal, v0 * 3);
      if (g.color && g.color.length === n * 3)
        C.set(g.color, v0 * 3);
      if (g.uv && g.uv.length === n * 2)
        U.set(g.uv, v0 * 2);
      if (g.wind && g.wind.length === n * 4)
        W.set(g.wind, v0 * 4);
      L.fill(l, v0, v0 + n);
      for (let k = 0; k < g.index.length; k++)
        I[i0 + k] = g.index[k] + v0;
      v0 += n;
      i0 += g.index.length;
    }
    const vao = gl.createVertexArray(), bufs = [];
    gl.bindVertexArray(vao);
    const Vx = geVegVerts(P, N, C, U, W, L);
    bufs.push(...Vx.bufs); /* packed vertices (vegetation/veg_pack_shared.js) */
    gl.bindBuffer(gl.ARRAY_BUFFER, inst);
    for (const [loc, off] of [[5, 0], [6, 16]]) {
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, 32, off);
      gl.vertexAttribDivisor(loc, 1);
    }
    const ib = gl.createBuffer();
    bufs.push(ib);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I, gl.STATIC_DRAW);
    gl.bindVertexArray(quadVAO);
    return { vao, bufs, count: ni, bytes: Vx.bytes + ni * 4 };
  }
  merge(va, r) {
    const { near, far, p } = va.src;
    va.src = null; /* the grown geometry is only kept until it is merged */
    const d0 = this.mesh(near, va.ib[0]), d1 = this.mesh(far, va.ib[1]), d2 = this.mesh(far, va.ib[2]), dM = near === far ? null : this.mesh(far, va.ib[0]);
    let rad = .1, y0 = 1e9, y1 = -1e9;
    for (const g of [far.bark, far.leaves])
      if (g && g.position)
        for (let i = 0; i < g.position.length; i += 3) {
          const x = g.position[i], y = g.position[i + 1], z = g.position[i + 2];
          rad = Math.max(rad, Math.hypot(x, z));
          y0 = Math.min(y0, y);
          y1 = Math.max(y1, y);
        }
    r.bb = { rad, y0: Math.min(y0, 0), y1: Math.max(y1, .1) }; /* the far mesh's bounding cylinder, for framing the impostor views */
    r.one = { d: [d0, d1, d2], dM, bytes: d0.bytes + d1.bytes + d2.bytes + (dM ? dM.bytes : 0) };
    r.src = va.sp && va.lod0 !== undefined ? { p, lod: va.lod0, area: typeof geLeafArea === 'function' ? geLeafArea(near) : 0 } : null; /* v221: for the middle meshes (vegetation/pe_tree_mid.js) */
    r.bk = (p.barkStyle || 'oak') + '|' + (p.barkHue ?? 28);
    this.st.merged++;
    this.st.meshBytes += r.one.bytes;
  }
  /* ---------- the texture array: bark colour, bark normal + height, leaves; copied on the GPU from the textures the old path made ---------- */
  srcTex(va) {
    const L = va.draw[0] || [], b = L.find(t => t.mode === 1), l = L.find(t => t.mode === 2);
    return { bark: b && b.tex, barkN: b && b.tex2, leaf: l && l.tex };
  }
  blitLayer(src, dst, layer, S, sz) {
    if (!src)
      return;
    const rf = gl.createFramebuffer(), df = gl.createFramebuffer();
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, rf);
    gl.framebufferTexture2D(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, src, 0);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, df);
    gl.framebufferTextureLayer(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, dst, 0, layer);
    gl.blitFramebuffer(0, 0, sz[0], sz[1], 0, 0, S, S, gl.COLOR_BUFFER_BIT, gl.LINEAR);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
    gl.deleteFramebuffer(rf);
    gl.deleteFramebuffer(df);
  }
  array(va, r) {
    const T = this.srcTex(va), key = r.bk + '#' + (T.leaf ? this.texId(T.leaf) : 'none');
    r.arrK = key;
    if (this.arr[key])
      return;
    const S = 512, tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 10, gl.RGBA8, S, S, 3);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.REPEAT);
    const A = this.arr[key] = { tex, bytes: Math.round(S * S * 4 * 3 * 4 / 3), full: this.barkState(r.bk) };
    this.fill(A, T, S, A.full);
    this.st.arrays++;
    this.st.arrBytes += A.bytes;
  }
  /* source sizes (WebGL2 cannot ask a texture its size): the quick bark is 128 x 256, the full bark 512 x 1024 (DynamicPlants), the leaf atlas 512 x 512 */
  fill(A, T, S, full) {
    const sc = gl.isEnabled(gl.SCISSOR_TEST), bz = full ? [512, 1024] : [128, 256];
    gl.disable(gl.SCISSOR_TEST);
    this.blitLayer(T.bark, A.tex, 0, S, bz);
    this.blitLayer(T.barkN, A.tex, 1, S, bz);
    this.blitLayer(T.leaf, A.tex, 2, S, [512, 512]);
    if (sc)
      gl.enable(gl.SCISSOR_TEST);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, A.tex);
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, null);
  }
  barkState(k) {
    const D = this.R.vegetation.vegetation && this.R.vegetation.vegetation.barkF || (this.R.vegetation && this.R.vegetation.barkF) || {};
    return D[k] === 2;
  }
  /* the full bark finished on its worker after the array was made: copy it in again (the old textures were swapped in place) */
  refresh(r) {
    const A = this.arr[r.arrK];
    if (!A || A.full || !this.barkState(r.bk))
      return false;
    A.full = true;
    let va = null;
    for (const [v, q] of this.res)
      if (q === r) {
        va = v;
        break;
      }
    if (!va)
      return false;
    this.fill(A, this.srcTex(va), 512, true);
    return true;
  }
  texId(t) {
    const M = this.tid || (this.tid = new Map());
    if (!M.has(t))
      M.set(t, M.size + 1);
    return M.get(t);
  }
  /* ---------- the impostor bake ---------- */
  progs() {
    if (this.pr)
      return this.pr;
    const bake = geProgram(`#version 300 es
        precision highp float; precision highp int; precision highp sampler2D; in vec3 vN,vC; in vec2 vUv; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; uniform sampler2D uTex; uniform int uMode; uniform vec2 uFr,uNf; ${GE_TD_OCT_GLSL} in float vZ;
        void main(){ vec3 alb=vC; if(uMode>0){ vec4 t=texture(uTex,vUv); if(uMode==2&&t.a<.35) discard; alb*=pow(t.rgb,vec3(2.2)); }
          vec3 d=tdDec(uFr/(uNf.x-1.)*2.-1.), n=normalize(vN); if(dot(n,d)<0.) n=-n;   /* the side facing the view (leaves are two-sided cards) */
          o0=vec4(sqrt(clamp(alb,0.,1.)),1.); o1=vec4(tdOctF(n)*.5+.5,vZ*.5+.5,uMode==2?1.:0.); }`, `#version 300 es
        precision highp float; layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec3 aC; layout(location=3) in vec2 aUV; uniform vec2 uFr,uNf; uniform vec4 uRC; ${GE_TD_OCT_GLSL} out vec3 vN,vC; out vec2 vUv; out float vZ;
        void main(){ vec3 d=tdDec(uFr/(uNf.x-1.)*2.-1.), r, u; tdBasis(d,r,u); vec2 e=tdExt(d,uRC.x,uRC.z); vec3 q=aP-vec3(0.,uRC.y,0.); vN=aN; vC=aC; vUv=aUV; vZ=dot(q,d)/uRC.w;   /* uRC: radius, centre height, half height, bounding sphere */
          gl_Position=vec4(dot(q,r)/e.x,dot(q,u)/e.y,-vZ,1.); }`);
    /* impostor draw: one camera-facing quad per tree, three baked views blended */
    const imp = geProgram(GE_HEAD + GE_LM_ON + `in vec3 vW; in vec2 vUA,vUB,vUC; flat in vec2 vFA,vFB,vFC; flat in vec3 vWt; flat in vec2 vRot; in float vDI; flat in float vSc; layout(location=0) out vec4 o0;
        uniform sampler2D uImA,uImN; uniform vec4 uImp; uniform vec2 uImpH; uniform vec3 uXF; uniform float uLeafT; uniform vec4 uSeas; ${GE_COMMON} ${GE_WIN_PLANT} ${GE_TD_OCT_GLSL} ${GE_TD_DITHER}
        vec2 tdZ;
        void tdTap(vec2 uv,vec2 fr,float w,inout vec4 A,inout vec3 Nn){ float e=.5/uImp.w; vec2 t=(fr+clamp(uv,e,1.-e))/uImp.z; vec4 a=texture(uImA,t); /* sampled always (implicit mips need uniform flow); outside its view a tap weighs 0 */
          float k=w*a.a*step(e,min(uv.x,uv.y))*step(max(uv.x,uv.y),1.-e); A+=vec4(a.rgb*k,k); }
 void tdTap2(vec2 uv,vec2 fr,float w,float lod,inout vec3 Nn,inout float ks){ float e=.5/uImp.w; if(w<=0.||min(uv.x,uv.y)<e||max(uv.x,uv.y)>1.-e) return; vec2 t=(fr+clamp(uv,e,1.-e))/uImp.z; float k=w; vec4 n=textureLod(uImN,t,lod); Nn+=tdOctFi(n.xy*2.-1.)*k; tdZ+=n.zw*k; ks+=k; }
        void main(){ geLmIn=1.; if(uXF.z>0.&&tdDither()>=smoothstep(uXF.x,uXF.y,vDI)) discard;   /* the crossfade band: dithers in as the mesh dithers out */
          vec2 g1=dFdx(vUA)*uImp.w, g2=dFdy(vUA)*uImp.w; float lod=max(.5*log2(max(max(dot(g1,g1),dot(g2,g2)),1e-8)),0.);   /* how far down the mips this pixel reads */
          tdZ=vec2(0.); vec4 A=vec4(0.); vec3 Nn=vec3(0.); tdTap(vUA,vFA,vWt.x,A,Nn); tdTap(vUB,vFB,vWt.y,A,Nn); tdTap(vUC,vFC,vWt.z,A,Nn);
          float a=A.w/max(vWt.x+vWt.y+vWt.z,1e-4)*(1.+.4*lod); if(a<geAc(.45)) discard;   /* the mips average leaf coverage away: lift alpha with the mip level so far crowns stay as full as the mesh */ float ks=1e-4; tdTap2(vUA,vFA,vWt.x,lod,Nn,ks); tdTap2(vUB,vFB,vWt.y,lod,Nn,ks); tdTap2(vUC,vFC,vWt.z,lod,Nn,ks); vec3 alb=A.rgb/A.w; alb*=alb; vec3 no=normalize(Nn+vec3(0.,1e-4,0.)); vec2 zl=tdZ/ks;
          vec3 n=vec3(vRot.x*no.x+vRot.y*no.z,no.y,-vRot.y*no.x+vRot.x*no.z), Vd=normalize(uEye-vW), pW=vW+Vd*(zl.x*2.-1.)*uImpH.y*vSc; float leaf=step(.5,zl.y);
          if(uSeas.a>0.&&leaf>0.){ float lm=dot(alb,vec3(.3,.59,.11)); alb=mix(alb,lm*uSeas.rgb,uSeas.a*smoothstep(0.,.2,(alb.g-max(alb.r,alb.b)*.8)/max(alb.g,1e-3))); }
          winLeaf(pW,n,mix(.8,1.,leaf),alb);
          float dist=length(pW-uEye); int ci; float sh=geShadow(pW,n,ci), nl=max(dot(n,uSunL),0.); if(leaf>0.) nl=nl*.7+.3*max(dot(-n,uSunL),0.)+.08;
          vec3 c=alb*(uSunC*nl*sh+geSpot(pW,n)+mix(uAmbG,uAmbS,n.y*.5+.5));
          if(uLeafT>0.&&leaf>0.){ float bk=pow(max(dot((pW-uEye)/dist,uSunL),0.),3.)*(.35+.65*sh); c+=alb*vec3(1.05,1.25,.55)*uSunC*bk*uLeafT*1.6; }
          geGB(n,alb); o0=vec4(geFog(c*uExp,(pW-uEye)/dist,dist),min(dist,4.9e4)); }`, `#version 300 es
        precision highp float; layout(location=0) in vec2 aQ; layout(location=5) in vec4 aI0; layout(location=6) in vec4 aI1; uniform mat4 uVP; uniform vec3 uEye; uniform vec4 uImp; uniform vec2 uImpH; uniform int uImpBlend; ${GE_BEND} ${GE_TD_OCT_GLSL}
        out vec3 vW; out vec2 vUA,vUB,vUC; flat out vec2 vFA,vFB,vFC; flat out vec3 vWt; flat out vec2 vRot; out float vDI; flat out float vSc;
        vec2 tdUV(vec2 fr,vec3 Po,vec3 rd){ vec3 d=tdDec(fr/(uImp.z-1.)*2.-1.), r, u; tdBasis(d,r,u); vec2 e=tdExt(d,uImp.x,uImpH.x); float den=dot(rd,d); den=abs(den)<1e-4?1e-4:den; vec3 X=Po-rd*(dot(Po,d)/den); return vec2(dot(X,r),dot(X,u))/e*.5+.5; }
        void main(){ float sc=max(aI1.x,1e-4), c=cos(aI0.w), s=sin(aI0.w); vec3 C=aI0.xyz+vec3(0.,uImp.y*sc,0.), V=uEye-C; float dl=length(V); V=dl>1e-4?V/dl:vec3(0.,0.,1.);
          vec3 up=abs(V.y)>.999?vec3(0.,0.,1.):vec3(0.,1.,0.), bx=normalize(cross(up,V)), by=cross(V,bx); vec2 ex=tdExt(V,uImp.x,uImpH.x)*1.03; vec3 W=C+(bx*aQ.x*ex.x+by*aQ.y*ex.y)*sc;   /* the quad covers the tree's cylinder from this side, no more */
          mat3 Ri=transpose(mat3(c,0.,-s, 0.,1.,0., s,0.,c)); vec3 Vo=Ri*V, Po=Ri*(W-C)/sc, rd=Po-Ri*(uEye-C)/sc; if(uOctFull==0){ Vo.y=max(Vo.y,0.); Vo=normalize(Vo+vec3(0.,1e-5,0.)); }
          float N=uImp.z; vec2 gp=(tdEnc(Vo)*.5+.5)*(N-1.), b=clamp(floor(gp),0.,N-2.), f=clamp(gp-b,0.,1.);
          if(f.x+f.y<=1.){ vFA=b; vFB=b+vec2(1.,0.); vFC=b+vec2(0.,1.); vWt=vec3(1.-f.x-f.y,f.x,f.y); } else { vFA=b+1.; vFB=b+vec2(1.,0.); vFC=b+vec2(0.,1.); vWt=vec3(f.x+f.y-1.,1.-f.y,1.-f.x); }
          if(uImpBlend==0){ vec2 m=vWt.x>=vWt.y&&vWt.x>=vWt.z?vFA:vWt.y>=vWt.z?vFB:vFC; vFA=vFB=vFC=m; vWt=vec3(1.,0.,0.); }
          vUA=tdUV(vFA,Po,rd); vUB=tdUV(vFB,Po,rd); vUC=tdUV(vFC,Po,rd); vRot=vec2(c,s); vSc=sc; vDI=length(aI0.xyz-uEye); vW=W; gl_Position=uVP*vec4(geBend(W),1.); }`);
    /* the merged mesh, colour and shadow programs */
    const one = geProgram(GE_HEAD + GE_LM_ON + `in vec3 vW,vN,vC; in vec2 vUv; in float vH,vDI; flat in int vMode; layout(location=0) out vec4 o0; uniform highp sampler2DArray uArr; uniform sampler2D uMac; uniform vec2 uGB; uniform int uClip; uniform float uClipY,uLeafT,uGI,uPSpec,uBarkP; uniform vec3 uXF; ${GE_COMMON} ${GE_TD_DITHER}
        ${GE_WIN_PLANT} uniform vec4 uSeas;
        void main(){ geLmIn=1.; if(uClip==1&&vW.y<uClipY) discard; if(uXF.z>0.&&tdDither()<smoothstep(uXF.x,uXF.y,vDI)) discard;   /* the crossfade band: the mesh dithers out */
          vec2 uv=vUv; vec2 g1=dFdx(vUv)*512., g2=dFdy(vUv)*512.; float lodL=min(3.,.5*log2(max(max(dot(g1,g1),dot(g2,g2)),1e-8)));   /* the leaf layer stops at mip 3 (as the old leaf texture) */
          vec3 nG=normalize(vN); if(!gl_FrontFacing) nG=-nG; float dE=length(vW-uEye); mat3 TBN=mat3(1.); bool bk=vMode==1&&uBarkP>0.&&dE<45.;
          if(bk){ vec3 dp1=dFdx(vW), dp2=dFdy(vW); vec2 du1=dFdx(vUv), du2=dFdy(vUv); vec3 a2=cross(dp2,nG), a1=cross(nG,dp1), T=a2*du1.x+a1*du2.x, B=a2*du1.y+a1*du2.y; float iv=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-12)); TBN=mat3(T*iv,B*iv,nG);
            vec3 Ve=normalize(uEye-vW), Vt=vec3(dot(Ve,TBN[0]),dot(Ve,TBN[1]),dot(Ve,nG)); float fd=1.-smoothstep(25.,45.,dE);
            for(int i=0;i<2;i++){ float hh=texture(uArr,vec3(uv,1.)).a; uv+=Vt.xy/max(Vt.z,.35)*(hh-.5)*.035*uBarkP*fd; } }
          vec3 alb=vC; if(vMode==1){ alb*=pow(texture(uArr,vec3(uv,0.)).rgb,vec3(2.2)); } else if(vMode==2){ vec4 t=textureLod(uArr,vec3(uv,2.),lodL); if(t.a<geAc(mix(.4,.1,smoothstep(30.,140.,dE)))) discard; alb*=pow(t.rgb,vec3(2.2)); }
          if(vMode!=1&&uSeas.a>0.){ float lm=dot(alb,vec3(.3,.59,.11)); alb=mix(alb,lm*uSeas.rgb,uSeas.a*smoothstep(0.,.2,(alb.g-max(alb.r,alb.b)*.8)/max(alb.g,1e-3))); }
          if(uGB.y>0.&&vH<uGB.x){ vec3 g=texture(uMac,vW.xz/uS+.5).rgb; float k=1.-smoothstep(0.,uGB.x,vH); alb=mix(alb,g*g,k*uGB.y*(1.-min(uWinP.x*2.,1.)))*(1.-.3*k*k); }
          winLeaf(vW,nG,vMode==1?.8:1.,alb);
          vec3 n=nG; if(bk){ vec3 tn=texture(uArr,vec3(uv,1.)).xyz*2.-1.; tn.xy*=uBarkP; n=normalize(mix(nG,normalize(TBN*tn),1.-smoothstep(25.,45.,dE))); } int ci; float sh=geShadow(vW,n,ci), dist=length(vW-uEye), nl=max(dot(n,uSunL),0.);
          if(vMode!=1) nl=nl*.7+.3*max(dot(-n,uSunL),0.)+.08;
          vec3 gb=vec3(0.); if(uGI>0.&&uGB.y>0.){ vec3 mc=textureLod(uMac,vW.xz/uS+.5,4.).rgb; gb=mc*mc*uSunC*max(uSunL.y,0.)*uGI*.45; }
          vec3 c=alb*(uSunC*nl*sh+geSpot(vW,n)+mix(uAmbG+gb,uAmbS,n.y*.5+.5));
          if(vMode!=1&&uPSpec>0.){ vec3 V=(uEye-vW)/dist, Hh=normalize(uSunL+V); float nh=max(dot(n,Hh),0.), fr=.04+.96*pow(1.-max(dot(n,V),0.),5.); float ms=36., sp=pow(nh,ms)*(ms+8.)/25.;
            c+=uSunC*sh*nl*sp*mix(.12,.6,fr)*uPSpec*vec3(1.,1.,.92)*(1.-smoothstep(60.,160.,dist)); }
          if(vMode!=1&&uLeafT>0.){ float bl=pow(max(dot((vW-uEye)/dist,uSunL),0.),3.)*(.35+.65*sh); c+=alb*vec3(1.05,1.25,.55)*uSunC*bl*uLeafT*1.6; }
          geGB(n,alb); o0=vec4(geFog(c*uExp,(vW-uEye)/dist,dist),min(dist,4.9e4)); }`, GE_TD_VS);
    const oneD = geProgram(GE_HEAD + `in vec2 vUv; flat in int vMode; uniform highp sampler2DArray uArr; void main(){ if(vMode==2&&texture(uArr,vec3(vUv,2.)).a<.4) discard; }`, GE_TD_VS);
    return this.pr = { bake, imp, one, oneD };
  }
  bake(va, r, P) {
    const t0 = performance.now(), N = Math.round(P.impFrames || 8), cell = Math.round(P.impRes || 64), W = N * cell, full = P.impLayout === GE_TD_OCT[1] ? 1 : 0, B = r.bb || { rad: va.spr.r * 1.42, y0: 0, y1: va.spr.h }, rad = B.rad * 1.02, hh = (B.y1 - B.y0) * .51, cy = (B.y0 + B.y1) * .5, R = Math.hypot(rad, hh), pr = this.progs().bake;
    const mk = () => {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texStorage2D(gl.TEXTURE_2D, Math.max(1, Math.floor(Math.log2(cell)) - 1), gl.RGBA8, W, W);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    };
    const ta = mk(), tn = mk(), fb = gl.createFramebuffer(), rb = gl.createRenderbuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, ta, 0);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, tn, 0);
    gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, W, W);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    gl.disable(gl.BLEND);
    gl.disable(gl.SCISSOR_TEST);
    gl.disable(gl.CULL_FACE);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(true);
    gl.viewport(0, 0, W, W);
    gl.clearBufferfv(gl.COLOR, 0, [.07, .13, .04, 0]);
    gl.clearBufferfv(gl.COLOR, 1, [.5, .5, .5, 0]);
    gl.clearBufferfi(gl.DEPTH_STENCIL, 0, 1, 0);
    geUse(pr, { uNf: [N, 0], uRC: { v4: [rad, cy, hh, R] }, uOctFull: { i: full } });
    let tris = 0;
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        gl.viewport(i * cell, j * cell, cell, cell);
        gl.uniform2f(pr.u.uFr, i, j);
        for (const pt of va.draw[1]) {
          gl.uniform1i(pr.u.uMode, pt.mode);
          if (pt.tex) {
            gl.activeTexture(gl.TEXTURE15);
            gl.bindTexture(gl.TEXTURE_2D, pt.tex);
            gl.uniform1i(pr.u.uTex, 15);
          }
          gl.bindVertexArray(pt.vao);
          gl.drawElementsInstanced(gl.TRIANGLES, pt.count, gl.UNSIGNED_INT, 0, 1);
          tris += pt.count / 3;
        }
      }
    gl.activeTexture(gl.TEXTURE0);
    gl.bindVertexArray(quadVAO);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(fb);
    gl.deleteRenderbuffer(rb);
    gl.disable(gl.DEPTH_TEST);
    for (const t of [ta, tn]) {
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.generateMipmap(gl.TEXTURE_2D);
    }
    gl.bindTexture(gl.TEXTURE_2D, null);
    const vao = gl.createVertexArray(), qb = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, qb);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, va.ib[3]);
    for (const [loc, off] of [[5, 0], [6, 16]]) {
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, 32, off);
      gl.vertexAttribDivisor(loc, 1);
    }
    gl.bindVertexArray(quadVAO);
    let bytes = 0;
    for (let m = 0, s = W; m < Math.max(1, Math.floor(Math.log2(cell)) - 1); m++, s >>= 1)
      bytes += s * s * 4 * 2;
    r.imp = { a: ta, n: tn, vao, qb, R, rad, hh, cy, N, cell, full, bytes };
    const ms = performance.now() - t0;
    this.st.imps++;
    this.st.impBytes += bytes;
    this.st.bakeMs += ms;
    this.st.bakeN++;
    this.st.bakeTris = (this.st.bakeTris || 0) + tris;
    this.st.lastBake = Math.round(ms * 10) / 10;
  }
  /* ---------- per frame: the crossfade band (after the culling filled the buckets) ---------- */
  /* the sprite distance as vegCull works it out (vegetation/ge_plants.js): trees 240*bias+50, bushes 130*bias+40, only with level of detail and "Far trees as flat sprites" */
  band(P, F) {
    const V = this.R.vegetation.veg;
    if (V.cullN === this.cullSeen)
      return;
    this.cullSeen = V.cullN;
    this.xf = [];
    this.st.band = 0;
    if (!this.onImp(P) || !F.lod || !P.treeSprites)
      return;
    const b = F.bias, eye = this.R.frame.eye || [0, 0, 0], fade = P.impFade ?? .15;
    if (fade <= 0)
      return;
    V.sets.forEach((s, k) => {
      if (s.kind !== 'tree' || k > 2)
        return;
      const sprD = k < 2 ? 240 * b + 50 : 130 * b + 40, d0 = sprD * (1 - fade);
      this.xf[k] = [d0, sprD];
      for (const va of s.vars) {
        const r = this.res.get(va);
        if (!r || !r.imp || !va.bk[3] || !va.bk[3].arr)
          continue;
        const T = va.bk[3], A = T.arr;
        let n = T.n;
        for (const li of [0, 1]) {
          const S = va.bk[li], B = S.arr;
          for (let i = 0; i < S.n; i++) {
            const o = i * 8, dx = B[o] - eye[0], dy = B[o + 1] - eye[1], dz = B[o + 2] - eye[2], d2 = dx * dx + dy * dy + dz * dz;
            if (d2 < d0 * d0)
              continue;
            if ((n + 1) * 8 > A.length)
              break;
            A.set(B.subarray(o, o + 8), n * 8);
            n++;
          }
        }
        if (n > T.n) {
          this.st.band += n - T.n;
          T.n = n;
          gl.bindBuffer(gl.ARRAY_BUFFER, va.ib[3]);
          gl.bufferSubData(gl.ARRAY_BUFFER, 0, A, 0, n * 8);
        }
      }
    });
  }
  /* ---------- drawing, called from the plants closure (vegetation/render.js) before its own loop; returns the variants it drew, which that loop skips ---------- */
  draw(depth, U2, refl, wk, P, F) {
    this.F = F; /* the frame's director record, kept for GE.trees and tests */
    const V = this.R.vegetation.veg;
    if (!V || !V.sets || (V.queue && V.queue.length))
      return null;
    const m = new Set(), sp = new Set(), one = this.on1(P), imp = this.onImp(P);
    if (!one && !imp)
      return null;
    if (!depth)
      this.band(P, F);
    const pr = this.pr;
    if (!pr) {
      this.progs();
    }
    if (one) {
      const prog = depth ? this.pr.oneD : this.pr.one;
      let used = false;
      V.sets.forEach((s, k) => {
        if (s.kind !== 'tree' || (depth && !s.shadow) || (refl && !s.refl))
          return;
        const xf = !depth && this.xf[k] ? [this.xf[k][0], this.xf[k][1], 1] : [0, 0, 0];
        for (const va of s.vars) {
          const r = this.res.get(va);
          if (!r || !r.one || !r.arrK || !this.arr[r.arrK])
            continue;
          m.add(va);
          for (const li of depth ? [2] : [0, 1]) {
            const n = va.bk[li].n;
            if (!n)
              continue;
            const L = refl && li === 0 && r.one.dM && P.mirrorLod !== false ? r.one.dM : r.one.d[li];
            if (!used) {
              geUse(prog, U2);
              used = true;
              gl.disable(gl.CULL_FACE);
            }
            const u = prog.u;
            if (u.uWindK)
              gl.uniform1f(u.uWindK, li === 0 ? Math.max(wk, 1e-4) : 0);
            if (u.uXF)
              gl.uniform3fv(u.uXF, xf);
            if (u.uBarkP)
              gl.uniform1f(u.uBarkP, P.barkRelief ?? 1);
            gl.activeTexture(gl.TEXTURE12);
            gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.arr[r.arrK].tex);
            gl.uniform1i(u.uArr, 12);
            const md = li === 0 && !depth && !refl && r.mid && this.R.treeMid ? this.R.treeMid.draw(va, r, P) : 0; /* v221: by distance, in up to three meshes */
            if (md) {
              F.draws += md;
              this.st.drawsOne += md;
              continue;
            }
            gl.bindVertexArray(L.vao);
            gl.drawElementsInstanced(gl.TRIANGLES, L.count, gl.UNSIGNED_INT, 0, n);
            F.draws++;
            this.st.drawsOne++;
          }
        }
      });
    }
    if (!depth && imp && F.lod && P.treeSprites) {
      const prog = this.pr.imp;
      let used = false;
      V.sets.forEach((s, k) => {
        if (s.kind !== 'tree')
          return;
        const xf = this.xf[k] ? [this.xf[k][0], this.xf[k][1], 1] : [0, 0, 0];
        for (const va of s.vars) {
          const r = this.res.get(va);
          if (!r || !r.imp || !va.spr)
            continue;
          sp.add(va);
          const n = va.bk[3] ? va.bk[3].n : 0;
          if (!n)
            continue;
          const I = r.imp;
          if (!used) {
            geUse(prog, U2);
            used = true;
            gl.disable(gl.CULL_FACE);
          }
          const u = prog.u;
          gl.uniform4f(u.uImp, I.rad, I.cy, I.N, I.cell);
          gl.uniform2f(u.uImpH, I.hh, I.R);
          gl.uniform1i(u.uOctFull, I.full);
          gl.uniform1i(u.uImpBlend, P.impBlend === false ? 0 : 1);
          gl.uniform3fv(u.uXF, xf);
          gl.activeTexture(gl.TEXTURE12);
          gl.bindTexture(gl.TEXTURE_2D, I.a);
          gl.uniform1i(u.uImA, 12);
          gl.activeTexture(gl.TEXTURE11);
          gl.bindTexture(gl.TEXTURE_2D, I.n);
          gl.uniform1i(u.uImN, 11);
          gl.bindVertexArray(I.vao);
          gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, n);
          F.draws++;
          this.st.drawsImp++;
        }
      });
    }
    gl.bindVertexArray(quadVAO);
    gl.activeTexture(gl.TEXTURE0);
    return { m, s: sp };
  }
  report() {
    const s = this.st, P = state.game_engine && state.game_engine.fx || {};
    return { oneDraw: this.on1(P), far: this.onImp(P) ? 'octahedral impostors' : 'flat sprites', merged: s.merged, arrays: s.arrays, impostors: s.imps,
      bakeMsTotal: Math.round(s.bakeMs), bakeMsEach: s.bakeN ? Math.round(s.bakeMs / s.bakeN * 10) / 10 : 0, bakeTris: s.bakeTris || 0, impostorMB: +(s.impBytes / 1048576).toFixed(2), arrayMB: +(s.arrBytes / 1048576).toFixed(2), meshMB: +(s.meshBytes / 1048576).toFixed(2), bandInstances: s.band };
  }
  line() {
    const r = this.report();
    return `trees: ${r.oneDraw ? 'one draw per variant' : 'bark and leaves drawn apart'} (${r.merged} merged meshes ${r.meshMB} MB, ${r.arrays} texture arrays ${r.arrayMB} MB) · far: ${r.far}, ${r.impostors} baked in ${r.bakeMsTotal} ms (${r.bakeMsEach} ms each), ${r.impostorMB} MB · ${r.bandInstances} in the crossfade band`;
  }
}
