/* =====================================================================
   Predator Engine · terrain · drawing the streamed chunks (terrain/stream_render.js): part of WorldStreamSystem (terrain/stream.js). v181.
   Ground: each chunk's heights are one float texture (with a one-sample apron, so normals match across borders). One grid mesh is made from gl_VertexID for
   each spacing (1, 2, 4, 8, 16 cells) and chunk shape, through an index buffer, so a chunk is one draw. The spacing follows the distance to the camera
   (setting "Chunk ground detail distance"). Where a chunk meets a coarser neighbour, its border points that the neighbour does not have are moved onto the
   neighbour's border line (no T-junctions, no cracks); every chunk also hangs a short skirt from its border, which covers what is left against the centre
   map's own detail levels. Ground colour: the engine's ground texture layers (the same array the island uses), chosen per pixel by height and slope from
   the centre map's commonest ground per band (sea bed, shore, low, high, steep), snow above the snow line; next to the centre map the
   ground takes the map's own baked ground colour from just inside its border and eases into the chunk's own (settings "Ground colour eased ..."); with the engine's sun, cascaded shadows, spot
   light, sky light, fog, cel look and the deferred layers. Culled by the view and drawn in the sun's shadow cascades within the shadow distance.
   Rocks: the rock system's own shapes (its variants), instanced: one draw per shape for every loaded chunk, colours as the rock system's.
   Trees and bushes: the vegetation system's grown variants, instanced from the chunks' lists (its far mesh near the camera, its picture further out,
   its far mesh in the shadow cascades), re-sorted only when the camera has moved 8 m or the loaded set changed.
   ===================================================================== */
const GE_STREAM_VS = `#version 300 es
  precision highp float; precision highp int; precision highp sampler2D; uniform sampler2D uHt; uniform mat4 uVP; uniform vec4 uC,uG,uNS; ${GE_BEND} out vec3 vP,vN;
  /* uC: x0, z0 of sample 0, cell, skirt depth. uG: cells across x, z, this draw's spacing. uNS: the spacing of the neighbour on -x, +x, -z, +z (0 = none) */
  int nx,nz; float hF(int i,int j){ return texelFetch(uHt,ivec2(clamp(i,-1,nx+1)+1,clamp(j,-1,nz+1)+1),0).r; }
  float snapE(int k,int n,int ns,bool alongX,int other){ int k0=(k/ns)*ns; if(k0==k) return alongX?hF(k,other):hF(other,k); int k1=min(k0+ns,n); float t=float(k-k0)/float(k1-k0);
    return alongX?mix(hF(k0,other),hF(k1,other),t):mix(hF(other,k0),hF(other,k1),t); }
  void main(){ nx=int(uG.x); nz=int(uG.y); int s=int(uG.z), V=(nx+1)*(nz+1), id=gl_VertexID, i, j; bool sk=id>=V;
    if(!sk){ i=id%(nx+1); j=id/(nx+1); } else { int p=id-V; if(p<nx){ i=p; j=0; } else if(p<nx+nz){ i=nx; j=p-nx; } else if(p<2*nx+nz){ i=nx-(p-nx-nz); j=nz; } else { i=0; j=nz-(p-2*nx-nz); } }
    float h=hF(i,j); ivec4 ns=ivec4(uNS);
    if(j==0&&ns.z>s) h=snapE(i,nx,ns.z,true,0); else if(j==nz&&ns.w>s) h=snapE(i,nx,ns.w,true,nz);
    if(i==0&&ns.x>s) h=snapE(j,nz,ns.x,false,0); else if(i==nx&&ns.y>s) h=snapE(j,nz,ns.y,false,nx);
    vN=normalize(vec3(hF(i-1,j)-hF(i+1,j),2.*uC.z,hF(i,j-1)-hF(i,j+1)));
    if(sk) h-=uC.w; vP=vec3(uC.x+float(i)*uC.z,h,uC.y+float(j)*uC.z); gl_Position=uVP*vec4(geBend(vP),1.); }`;
const GE_STREAM_FS = () => GE_HEAD + GE_LM_ON + `in vec3 vP,vN; layout(location=0) out vec4 o0; ${GE_COMMON} ${GE_CEL}
  uniform highp sampler2DArray uMat; uniform vec4 uMA[${GE_NL}],uMB[${GE_NL}]; uniform vec3 uTS; uniform vec4 uSI; uniform vec4 uSB; uniform float uBeachH,uSnowH,uRockS; uniform sampler2D uMac; uniform vec4 uSM;
  /* one ground layer, two scales cross-faded so the repeat does not show */
  vec3 lay(int id,vec3 p,float dist){ float L=float(id), sc=uMB[id].a*mix(1.,uTS.x,uMB[id].y); vec2 q=p.xz*sc, q2=mat2(.8,.6,-.6,.8)*p.xz*sc*.27+.37;
    vec4 a=texture(uMat,vec3(q,L)), b=texture(uMat,vec3(q2,L)); float w=.35+.3*noise(vec3(p.xz*.02,L)); vec3 c=pow(mix(a.rgb,b.rgb,w),vec3(2.2));
    return c*(.8+.4*fbm(vec3(p.xz*.012,L*3.7),3))*uMA[id].rgb; }
  void main(){ geLmIn=1.; vec3 n=normalize(vN); float dist=length(vP-uEye); vec3 V=(vP-uEye)/dist;
    float slope=1.-n.y, y=vP.y, nz=fbm(vec3(vP.xz*.05,7.),3)-.5;
    /* height bands: sea bed, shore, low, high; steep ground is rock; snow above the snow line */
    int b0=int(uSI.x), b1=int(uSI.y), b2=int(uSI.z), b3=int(uSI.w), br=int(uSB.x);
    float wS=smoothstep(-1.5,-.2,y+nz*2.), wL=smoothstep(uBeachH+.5,uBeachH+2.5,y+nz*3.), wH=smoothstep(uSB.y-8.,uSB.y+8.,y+nz*14.), wR=smoothstep(uRockS-.06,uRockS+.08,slope+nz*.12), wN=smoothstep(uSnowH-6.,uSnowH+6.,y+nz*20.)*(1.-smoothstep(.55,.75,slope));
    vec3 alb=lay(b0,vP,dist); if(wS>0.) alb=mix(alb,lay(b1,vP,dist),wS); if(wL>0.) alb=mix(alb,lay(b2,vP,dist),wL); if(wH>0.) alb=mix(alb,lay(b3,vP,dist),wH); if(wR>0.) alb=mix(alb,lay(br,vP,dist),wR); if(wN>0.) alb=mix(alb,lay(5,vP,dist),wN);
    /* next to the centre map: its own baked ground colour a little inside its nearest border point (uSM.z: the map's outermost strip is sea bed or shore on most worlds), fading into the chunk's ground over uSM.y metres */
    if(uSM.x>.5){ vec2 hs=vec2(uS*.5), o=max(abs(vP.xz)-hs,0.); float od=length(o); if(od<uSM.y){ vec2 e=vec2(uSM.z); vec4 mc=textureLod(uMac,clamp(vP.xz/uS+.5,e,1.-e),3.); alb=mix(mc.rgb*mc.rgb,alb,smoothstep(0.,uSM.y,od)); } }
    int ci; float sh=geShadow(vP,n,ci), nl=max(dot(n,uSunL),0.);
    vec3 c=alb*(uSunC*nl*sh+geSpot(vP,n)+mix(uAmbG,uAmbS,n.y*.5+.5)); geGB(n,alb);
    if(uAnime>0.){ vec3 W=geCelWhite(uSunC,uAmbS,uSunL); c=mix(c,geCelBands(c,max(W.r,max(W.g,W.b)),5.),uAnime); }
    o0=vec4(geFog(c*uExp,V,dist),min(dist,4.9e4)); }`;
const GE_STREAM_RVS = `#version 300 es
  precision highp float; layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aI0; layout(location=3) in vec4 aI1; uniform mat4 uVP; ${GE_BEND} out vec3 vP,vN,vC;
  void main(){ float c=cos(aI0.w), s=sin(aI0.w); vec3 l=aP*aI1.x; vP=aI0.xyz+vec3(c*l.x+s*l.z,l.y,-s*l.x+c*l.z); vN=vec3(c*aN.x+s*aN.z,aN.y,-s*aN.x+c*aN.z); vC=aI1.yzw; gl_Position=uVP*vec4(geBend(vP),1.); }`;
const GE_STREAM_RFS = () => GE_HEAD + GE_LM_ON + `in vec3 vP,vN,vC; layout(location=0) out vec4 o0; ${GE_COMMON} ${GE_CEL}
  float h13(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
  float vn3(vec3 p){ vec3 i=floor(p), f=fract(p), u=f*f*(3.-2.*f); return mix(mix(mix(h13(i),h13(i+vec3(1,0,0)),u.x),mix(h13(i+vec3(0,1,0)),h13(i+vec3(1,1,0)),u.x),u.y),mix(mix(h13(i+vec3(0,0,1)),h13(i+vec3(1,0,1)),u.x),mix(h13(i+vec3(0,1,1)),h13(i+vec3(1,1,1)),u.x),u.y),u.z); }
  void main(){ geLmIn=1.; vec3 n=normalize(vN); float f=vn3(vP*1.7)*.6+vn3(vP*4.1)*.4, strata=vn3(vec3(vP.x*.6,vP.y*5.,vP.z*.6)); vec3 alb=vC*(.7+.6*f)*(.85+.3*strata);
    alb=mix(alb,vec3(.09,.13,.05),smoothstep(.7,.95,n.y)*.35*smoothstep(.4,.7,vn3(vP*.7)));
    float dist=length(vP-uEye); vec3 V=(vP-uEye)/dist, H=normalize(uSunL-V); int ci; float sh=geShadow(vP,n,ci), nl=max(dot(n,uSunL),0.), sp=pow(max(dot(n,H),0.),40.)*.06;
    vec3 c=alb*(uSunC*nl*sh+geSpot(vP,n)+mix(uAmbG,uAmbS,n.y*.5+.5))+uSunC*sp*nl*sh; geGB(n,alb);
    if(uAnime>0.){ vec3 W=geCelWhite(uSunC,uAmbS,uSunL); c=mix(c,geCelBands(c,max(W.r,max(W.g,W.b)),5.),uAnime); }
    o0=vec4(geFog(c*uExp,V,dist),min(dist,4.9e4)); }`;
const GE_STREAM_DFS = `#version 300 es
  precision highp float; out vec4 o; void main(){ o=vec4(0.); }`;
Object.assign(WorldStreamSystem.prototype, {
  prog(k) {
    const p = Predator.R.core.programs;
    if (k === 't')
      return p.streamT || (p.streamT = geProgram(GE_STREAM_FS(), GE_STREAM_VS));
    if (k === 'td')
      return p.streamTD || (p.streamTD = geProgram(GE_STREAM_DFS, GE_STREAM_VS));
    if (k === 'r')
      return p.streamR || (p.streamR = geProgram(GE_STREAM_RFS(), GE_STREAM_RVS));
    return p.streamRD || (p.streamRD = geProgram(GE_STREAM_DFS, GE_STREAM_RVS));
  },
  /* the heights of one chunk onto the GPU */
  upload(c) {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE11);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, c.nx + 3, c.nz + 3, 0, gl.RED, gl.FLOAT, c.H);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]])
      gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.activeTexture(gl.TEXTURE0);
    c.tex = t;
  },
  free(c) {
    if (c.tex) {
      gl.deleteTexture(c.tex);
      c.tex = null;
    }
  },
  /* the index buffer for one spacing and one chunk shape: the grid points used at that spacing (the last row and column always), and the skirt */
  grid(s, nx, nz) {
    const K = this.grids || (this.grids = {}), k = s + '|' + nx + '|' + nz;
    if (K[k])
      return K[k];
    const L = n => {
      const a = [];
      for (let q = 0; q < n; q += s)
        a.push(q);
      a.push(n);
      return a;
    }, X = L(nx), Z = L(nz), V = (nx + 1) * (nz + 1), id = (i, j) => j * (nx + 1) + i, I = [];
    for (let b = 0; b < Z.length - 1; b++)
      for (let a = 0; a < X.length - 1; a++) {
        const p = id(X[a], Z[b]), q = id(X[a + 1], Z[b]), r = id(X[a], Z[b + 1]), t = id(X[a + 1], Z[b + 1]);
        I.push(p, r, q, q, r, t);
      }
    const per = (i, j) => j === 0 && i < nx ? i : i === nx && j < nz ? nx + j : j === nz && i > 0 ? nx + nz + (nx - i) : 2 * nx + nz + (nz - j), sk = (i, j) => V + per(i, j);
    const edge = (pts) => {
      for (let q = 0; q < pts.length - 1; q++) {
        const [i0, j0] = pts[q], [i1, j1] = pts[q + 1], a = id(i0, j0), b = id(i1, j1), c = sk(i0, j0), d = sk(i1, j1);
        I.push(a, c, b, b, c, d);
      }
    };
    edge(X.map(i => [i, 0]));
    edge(Z.map(j => [nx, j]));
    edge(X.map(i => [i, nz]).reverse());
    edge(Z.map(j => [0, j]).reverse());
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const ib = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(I), gl.STATIC_DRAW);
    gl.bindVertexArray(quadVAO);
    return K[k] = { vao, n: I.length };
  },
  /* spacing by distance from the eye (2D distance to the chunk's box) */
  lod(c, eye, base, k) {
    const dx = Math.max(c.x0 - eye[0], 0, eye[0] - c.x1), dz = Math.max(c.z0 - eye[2], 0, eye[2] - c.z1), d = Math.hypot(dx, dz, Math.max(0, eye[1] - c.mx) * .5) / Math.max(k, .05);
    const s = d < 160 ? 1 : d < 420 ? 2 : d < 1000 ? 4 : d < 2200 ? 8 : 16;
    return Math.max(s, base);
  },
  box(c, R) {
    const r = Math.max(Math.hypot(c.x0, c.z0), Math.hypot(c.x1, c.z0), Math.hypot(c.x0, c.z1), Math.hypot(c.x1, c.z1)), drop = R > 0 ? r * r / (2 * R) : 0;
    return [[c.x0, c.mn - drop - 12, c.z0], [c.x1, c.mx + 2, c.z1]];
  },
  nbr(c, dx, dz, base) {
    const cx = c.cx + dx, cz = c.cz + dz;
    if (!cx && !cz)
      return base;
    const o = this.chunks.get(this.key(cx, cz));
    return o && o.stride ? o.stride : 0;
  },
  /* draw the chunks' ground with program p (uniforms already set); returns triangles */
  ground(p, list, R) {
    const u = p.u;
    let tris = 0;
    gl.activeTexture(gl.TEXTURE11);
    if (u.uHt != null)
      gl.uniform1i(u.uHt, 11);
    for (const c of list) {
      const s = c.drawS, g = this.grid(s, c.nx, c.nz);
      gl.bindTexture(gl.TEXTURE_2D, c.tex);
      gl.uniform4f(u.uC, c.x0, c.z0, c.cell, c.cell * s * 1.5 + 2);
      gl.uniform4f(u.uG, c.nx, c.nz, s, 0);
      gl.uniform4f(u.uNS, c.ns[0], c.ns[1], c.ns[2], c.ns[3]);
      gl.bindVertexArray(g.vao);
      gl.drawElements(gl.TRIANGLES, g.n, gl.UNSIGNED_INT, 0);
      tris += g.n / 3;
      this.draws++;
    }
    gl.activeTexture(gl.TEXTURE0);
    gl.bindVertexArray(quadVAO);
    return tris;
  },
  /* the world pass */
  draw(X) {
    this.draws = 0;
    if (!this.on || !X.geoOn || !X.fin || !this.chunks.size)
      return;
    const P = X.P, U = X.U, eye = X.eye, pl = FXR.planes(X.VP), R = X.Rp || 0, base = Math.max(1, X.stride || 1), k = P.streamLod ?? 1, list = [];
    for (const c of this.chunks.values()) {
      if (!c.tex)
        continue;
      c.stride = this.lod(c, eye, base, k);
    }
    for (const c of this.chunks.values()) {
      if (!c.tex)
        continue;
      c.ns = [this.nbr(c, -1, 0, base), this.nbr(c, 1, 0, base), this.nbr(c, 0, -1, base), this.nbr(c, 0, 1, base)];
      const B = this.box(c, R);
      if (!FXR.boxVisible(pl, B[0], B[1]))
        continue;
      c.drawS = c.stride;
      list.push(c);
    }
    if (typeof target === 'function' && X.g)
      target(X.g);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.disable(gl.CULL_FACE);
    if (list.length) {
      const p = this.prog('t');
      geUse(p, { ...U, uSI: this.ids5.slice(0, 4), uSB: [this.ids5[4], geStreamStyle(this.WP || P).coniferH, 0, 0], uBeachH: P.beachH ?? 4.5, uSnowH: P.snowH ?? 95, uRockS: P.rockSlope ?? .36, uSM: [Predator.R.terrain.mac && Predator.R.terrain.mac.ok && U.uMac ? 1 : 0, P.streamBlend ?? 90, (P.streamBlendIn ?? 24) / GE_N, 0] });
      gl.activeTexture(gl.TEXTURE14);
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, Predator.R.texcomp.matT);
      if (p.u.uMat != null)
        gl.uniform1i(p.u.uMat, 14);
      this.tris = this.ground(p, list, R);
    }
    this.drawRocks(U, false, pl);
    this.drawPlants(P, U, false, eye);
    gl.bindVertexArray(quadVAO);
  },
  /* the sun's shadow cascades: ground within the shadow distance, rocks, trees */
  drawDepth(P, U) {
    if (!this.on || !this.chunks.size || !U || !U.uVP)
      return;
    const eye = Predator.R.frame.eye || [0, 0, 0], far = P.shadowFar ?? 520, pl = FXR.planes(U.uVP), list = [];
    for (const c of this.chunks.values()) {
      if (!c.tex)
        continue;
      const dx = Math.max(c.x0 - eye[0], 0, eye[0] - c.x1), dz = Math.max(c.z0 - eye[2], 0, eye[2] - c.z1);
      if (Math.hypot(dx, dz) > far)
        continue;
      const B = this.box(c, 0);
      if (!FXR.boxVisible(pl, B[0], B[1]))
        continue;
      c.drawS = Math.max(2, (c.stride || 2) * 2);
      c.ns = [0, 0, 0, 0];
      list.push(c);
    }
    if (list.length) {
      const p = this.prog('td');
      geUse(p, { uVP: U.uVP, uBendR: 0 });
      this.ground(p, list, 0);
    }
    this.drawRocks({ uVP: U.uVP, uBendR: 0 }, true, pl);
    this.drawPlants(P, { uVP: U.uVP, uTime: Predator.R.core.time, uWindK: 0, uWind: U.uWind || 0, uBendR: 0 }, true, eye);
    gl.bindVertexArray(quadVAO);
  },
  /* ---------- rocks: the rock system's shapes, instanced ---------- */
  rockMesh(kind, v, g) {
    const M = this.rm || (this.rm = {}), k = kind + '|' + v;
    if (M[k] && M[k].g === g)
      return M[k];
    if (M[k])
      this.rmFree(M[k]);
    const vao = gl.createVertexArray(), bufs = [];
    gl.bindVertexArray(vao);
    const add = (d, loc, n) => {
      const b = gl.createBuffer();
      bufs.push(b);
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, n, gl.FLOAT, false, 0, 0);
    };
    add(new Float32Array(g.position), 0, 3);
    add(new Float32Array(g.normal), 1, 3);
    const ib = gl.createBuffer();
    bufs.push(ib);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(g.index), gl.STATIC_DRAW);
    for (const loc of [2, 3])
      gl.enableVertexAttribArray(loc);
    gl.bindVertexArray(quadVAO);
    return M[k] = { vao, bufs, n: g.index.length, g };
  },
  rmFree(m) {
    gl.deleteVertexArray(m.vao);
    m.bufs.forEach(b => gl.deleteBuffer(b));
  },
  /* every loaded chunk's rocks: one instance list grouped by shape, and the collision list */
  /* one chunk's rocks as records (made once, when it loads or the rock shapes change) */
  chunkRocks(c, P, V) {
    const out = [], R = this.rulesNow || [], sinkK = P.rockSink ?? .25, coll = typeof ObjFlags === 'undefined' || ObjFlags.forced('rocks', 'collide', P) !== false, K = c.K, TY = {};
    for (let o = 0; o < K.length; o += 8) {
      const u = R[K[o + 5]];
      if (!u)
        continue;
      const g = V[u.k] && V[u.k][K[o + 6]];
      if (!g)
        continue;
      const T = TY[u.k] || (TY[u.k] = RockGen.TYPES.find(t => t.id === u.k));
      if (!T)
        continue;
      const x = K[o], y = K[o + 1], z = K[o + 2], size = T.size * (u.sz0 + (u.sz1 - u.sz0) * K[o + 4]), sink = sinkK * (.6 + .8 * K[o + 7]), ty = y - g.minY * size - sink * g.height * size, cc = (Predator.R.matMgr ? Predator.R.matMgr.rgb('rock.' + u.k, GE_ROCK_COL[u.k]) : GE_ROCK_COL[u.k]) || [.3, .3, .3], tint = .85 + .3 * gpHash3(x * 3, z * 3, 9);
      out.push({ kind: u.k, v: K[o + 6], x, z, y, ty, yaw: K[o + 3], size, col: [cc[0] * tint, cc[1] * tint, cc[2] * tint], cy: ty + (g.minY + g.height * .5) * size, hr: Math.max(.05, g.hr * size * .8), vr: Math.max(.05, g.height * size * .5), collide: coll });
    }
    /* the chunk's own collision grid (24 m cells): a sphere tests only the rocks in the cells it touches */
    const grid = new Map();
    for (const r of out) {
      if (!r.collide)
        continue;
      const x0 = Math.floor((r.x - r.hr) / 24), x1 = Math.floor((r.x + r.hr) / 24), z0 = Math.floor((r.z - r.hr) / 24), z1 = Math.floor((r.z + r.hr) / 24);
      for (let gz = z0; gz <= z1; gz++)
        for (let gx = x0; gx <= x1; gx++) {
          const k = gx * 65536 + gz;
          let L = grid.get(k);
          if (!L)
            grid.set(k, L = []);
          L.push(r);
        }
    }
    c.rocks = out;
    c.rgrid = grid;
    c.rockN = out.filter(r => r.collide).length;
    c.rockV = V;
    c.rockSig = this.sig + '|' + sinkK + '|' + coll;
    return out;
  },
  /* every loaded chunk's rocks: one instance list grouped by shape, and the collision list */
  instRocks(P) {
    const out = [], V = Predator.R.rocks ? Predator.R.rocks.variants : null;
    this.rockList = out;
    this.rockGroups = [];
    this.rockVs = V;
    if (!V || P.rocks === false || typeof RockGen === 'undefined')
      return;
    const by = {}, sinkK = P.rockSink ?? .25, coll = typeof ObjFlags === 'undefined' || ObjFlags.forced('rocks', 'collide', P) !== false;
    let made = 0;
    for (const c of this.chunks.values()) {
      const fresh = c.rocks && c.rockV === V && c.rockSig === this.sig + '|' + sinkK + '|' + coll;
      if (!fresh && made++) {
        this.dirtySet = true;
        continue;
      }
      const L = fresh ? c.rocks : this.chunkRocks(c, P, V);
      for (const r of L) {
        out.push(r);
        (by[r.kind + '|' + r.v] || (by[r.kind + '|' + r.v] = [])).push(r);
      }
    }
    const n = out.length, A = new Float32Array(Math.max(1, n) * 8);
    let i = 0;
    for (const key in by) {
      const L = by[key], [kind, v] = key.split('|'), g = V[kind][+v];
      this.rockGroups.push({ kind, v: +v, g, off: i, n: L.length });
      for (const r of L) {
        const o = i * 8;
        A[o] = r.x;
        A[o + 1] = r.ty;
        A[o + 2] = r.z;
        A[o + 3] = r.yaw;
        A[o + 4] = r.size;
        A[o + 5] = r.col[0];
        A[o + 6] = r.col[1];
        A[o + 7] = r.col[2];
        i++;
      }
    }
    if (!this.rockBuf)
      this.rockBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.rockBuf);
    gl.bufferData(gl.ARRAY_BUFFER, A, gl.STATIC_DRAW);
    this.rockBytes = A.byteLength;
    this.rockVs = V;
  },
  drawRocks(U, depth, pl) {
    if (!depth && Predator.R.rocks && Predator.R.rocks.variants !== this.rockVs && this.chunks.size)
      this.dirtySet = true;
    const Gs = this.rockGroups;
    if (!Gs || !Gs.length)
      return;
    const p = this.prog(depth ? 'rd' : 'r');
    geUse(p, U);
    for (const q of Gs) {
      const m = this.rockMesh(q.kind, q.v, q.g);
      gl.bindVertexArray(m.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.rockBuf);
      gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 32, q.off * 32);
      gl.vertexAttribDivisor(2, 1);
      gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 32, q.off * 32 + 16);
      gl.vertexAttribDivisor(3, 1);
      gl.drawElementsInstanced(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0, q.n);
      this.draws++;
    }
    gl.bindVertexArray(quadVAO);
  },
  /* ---------- trees and bushes: the vegetation system's variants, instanced ---------- */
  pvao(pt) {
    const M = this.pv || (this.pv = new Map());
    let v = M.get(pt);
    if (v)
      return v;
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const sz = [3, 3, 3, 2, 4];
    for (let a = 0; a < 5; a++) {
      gl.bindBuffer(gl.ARRAY_BUFFER, pt.bufs[a]);
      gl.enableVertexAttribArray(a);
      gl.vertexAttribPointer(a, sz[a], gl.FLOAT, false, 0, 0);
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, pt.bufs[5]);
    for (const loc of [5, 6])
      gl.enableVertexAttribArray(loc);
    gl.bindVertexArray(quadVAO);
    M.set(pt, vao);
    return vao;
  },
  /* sort the chunks' trees into near (far mesh), far (picture) and shadow lists */
  /* one chunk's trees, made once per chunk (and again if the plants are regrown or resized): split into 8 x 8 tiles, each tile's instances already
     packed per variant (x, y, z, turn | size, wind, height, seed), so the per-move sort only picks tiles by distance and copies whole runs */
  chunkTrees(c, P, V, vid, vs) {
    const T = c.T, n = T.length / 7, nt = 8, nv = vs.length, tw = (c.x1 - c.x0) / nt, td = (c.z1 - c.z0) / nt, sc0 = P.plantScale ?? 1.3, key = new Int32Array(n), cnt = new Int32Array(nt * nt * nv + 1);
    /* counting sort by (tile, variant) into one array for the whole chunk; each tile's runs are views into it */
    for (let q = 0; q < n; q++) {
      const o = q * 7, k = T[o + 5], set = V.sets[k];
      key[q] = -1;
      if (!set || !set.vars.length)
        continue;
      const va = set.vars[Math.min(set.vars.length - 1, Math.floor(T[o + 6] * set.vars.length))];
      if (!va.draw || !va.draw[1] || !va.draw[1].length)
        continue;
      const ti = Math.min(nt - 1, Math.floor((T[o] - c.x0) / tw)) + nt * Math.min(nt - 1, Math.floor((T[o + 2] - c.z0) / td));
      key[q] = ti * nv + vid.get(va);
      cnt[key[q] + 1]++;
    }
    for (let i = 1; i < cnt.length; i++)
      cnt[i] += cnt[i - 1];
    const at = cnt.slice(0, -1), A = new Float32Array(Math.max(1, cnt[cnt.length - 1]) * 8);
    for (let q = 0; q < n; q++) {
      const kk = key[q];
      if (kk < 0)
        continue;
      const o = q * 7, v = kk % nv, va = vs[v].va, sc = (.75 + .55 * T[o + 4]) * sc0 * (vs[v].k === 2 ? .8 : 1), w = at[kk]++ * 8;
      A[w] = T[o];
      A[w + 1] = T[o + 1];
      A[w + 2] = T[o + 2];
      A[w + 3] = T[o + 3];
      A[w + 4] = sc;
      A[w + 5] = 1;
      A[w + 6] = (va.h || 1) * sc;
      A[w + 7] = T[o + 6];
    }
    const tiles = [];
    for (let ti = 0; ti < nt * nt; ti++) {
      const runs = [];
      for (let v = 0; v < nv; v++) {
        const k = ti * nv + v, a0 = cnt[k], a1 = cnt[k + 1];
        if (a1 > a0)
          runs.push({ v, A: A.subarray(a0 * 8, a1 * 8) });
      }
      if (runs.length) {
        const x0 = c.x0 + (ti % nt) * tw, z0 = c.z0 + Math.floor(ti / nt) * td;
        tiles.push({ x0, z0, x1: x0 + tw, z1: z0 + td, runs });
      }
    }
    c.tiles = tiles;
    c.tileSig = this.treeSig;
    return tiles;
  },
  /* the trees on the loaded chunks into near (far mesh), far (picture) and shadow lists, tile by tile */
  instPlants(P, eye) {
    const V = Predator.R.vegetation.veg;
    if (!V || !V.sets || V.queue && V.queue.length)
      return false;
    const meshD = Math.min(320, (P.streamPlantFar ?? 1400) * .25) * (P.streamLod ?? 1), sprD = P.streamPlantFar ?? 1400, shD = Math.min(P.shadowFar ?? 520, 240);
    if (this.vegSets !== V.sets) {
      this.vegSets = V.sets;
      this.vs = [];
      this.vid = new Map();
      for (let k = 0; k < 3 && k < V.sets.length; k++)
        V.sets[k].vars.forEach((va, vi) => {
          this.vid.set(va, this.vs.length);
          this.vs.push({ k, vi, va });
        });
    }
    const vs = this.vs, vid = this.vid, nv = vs.length, grown = vs.filter(q => q.va.draw && q.va.draw[1] && q.va.draw[1].length).length;
    this.treeSig = [P.plantScale, grown, nv].join('|');
    const pick = [[], [], []], cnt = new Int32Array(nv * 3);
    let made = 0;
    this.plantsMore = false;
    for (const c of this.chunks.values()) {
      if (!c.T || !c.T.length)
        continue;
      const dx = Math.max(c.x0 - eye[0], 0, eye[0] - c.x1), dz = Math.max(c.z0 - eye[2], 0, eye[2] - c.z1);
      if (Math.hypot(dx, dz) > sprD)
        continue;
      const fresh = c.tiles && c.tileSig === this.treeSig;
      if (!fresh && made++) {
        this.plantsMore = true;
        continue;
      }
      const tiles = fresh ? c.tiles : this.chunkTrees(c, P, V, vid, vs);
      for (const t of tiles) {
        const d = Math.hypot(Math.max(t.x0 - eye[0], 0, eye[0] - t.x1), Math.max(t.z0 - eye[2], 0, eye[2] - t.z1));
        if (d > sprD)
          continue;
        for (const r of t.runs) {
          const va = vs[r.v].va, li = d < meshD || !va.spr ? 0 : 1;
          pick[li].push(r);
          cnt[r.v * 3 + li] += r.A.length / 8;
          if (d < shD) {
            pick[2].push(r);
            cnt[r.v * 3 + 2] += r.A.length / 8;
          }
        }
      }
    }
    this.pl = [];
    let bytes = 0;
    const B = this.pBuf || (this.pBuf = [gl.createBuffer(), gl.createBuffer(), gl.createBuffer()]);
    for (let li = 0; li < 3; li++) {
      let n = 0;
      const L = [], at = new Int32Array(nv);
      for (let v = 0; v < nv; v++) {
        const m = cnt[v * 3 + li];
        at[v] = n;
        if (m)
          L.push({ va: vs[v].va, off: n, n: m });
        n += m;
      }
      const A = new Float32Array(Math.max(1, n) * 8);
      for (const r of pick[li]) {
        A.set(r.A, at[r.v] * 8);
        at[r.v] += r.A.length / 8;
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, B[li]);
      gl.bufferData(gl.ARRAY_BUFFER, A, gl.DYNAMIC_DRAW);
      bytes += A.byteLength;
      this.pl.push(L);
    }
    this.plantN = [0, 1, 2].map(li => this.pl[li].reduce((a, q) => a + q.n, 0));
    this.gpuInstBytes = bytes + (this.rockBytes || 0);
    return true;
  },
  drawPlants(P, U, depth, eye) {
    if (P.plants === false || P.onPlants === false)
      return;
    if (!depth) {
      const e = this.pEye;
      if (this.plantsDirty || !e || Math.hypot(eye[0] - e[0], eye[2] - e[2]) > 8 || this.vegQ !== (Predator.R.vegetation.veg && Predator.R.vegetation.veg.sets)) {
        if (this.vegQ !== (Predator.R.vegetation.veg && Predator.R.vegetation.veg.sets) && this.pv) {
          for (const v of this.pv.values())
            gl.deleteVertexArray(v);
          this.pv.clear();
        }
        const t0 = performance.now(), ok = this.instPlants(P, eye), ms = performance.now() - t0;
        this.st.plantMs = Math.max(this.st.plantMs || 0, ms);
        this.st.plantLast = ms;
        if (ok) {
          this.plantsDirty = !!this.plantsMore;
          this.pEye = eye.slice();
          this.vegQ = Predator.R.vegetation.veg.sets;
        }
      }
    }
    if (!this.pl)
      return;
    const run = (prog, li, lod) => {
      const L = this.pl[li];
      if (!L.length)
        return;
      geUse(prog, U);
      const u = prog.u;
      if (u.uWindK != null)
        gl.uniform1f(u.uWindK, 0);
      for (const q of L) {
        const parts = lod === 3 ? (q.va.draw[3] || []) : q.va.draw[lod];
        if (!parts)
          continue;
        if (lod === 3 && q.va.spr) {
          gl.uniform2f(u.uSpr, q.va.spr.r, q.va.spr.h);
        }
        for (const pt of parts) {
          if (!pt || !pt.bufs)
            continue;
          if (u.uMode != null && lod !== 3)
            gl.uniform1i(u.uMode, pt.mode);
          if (pt.tex) {
            gl.activeTexture(gl.TEXTURE15);
            gl.bindTexture(gl.TEXTURE_2D, pt.tex);
            gl.uniform1i(u.uTex, 15);
          }
          if (!depth && u.uBarkP != null) {
            if (pt.tex2) {
              gl.activeTexture(gl.TEXTURE12);
              gl.bindTexture(gl.TEXTURE_2D, pt.tex2);
              gl.uniform1i(u.uTex2, 12);
              gl.uniform1f(u.uBarkP, P.barkRelief ?? 1);
            }
            else
              gl.uniform1f(u.uBarkP, 0);
          }
          gl.bindVertexArray(this.pvao(pt));
          gl.bindBuffer(gl.ARRAY_BUFFER, this.pBuf[li]);
          gl.vertexAttribPointer(5, 4, gl.FLOAT, false, 32, q.off * 32);
          gl.vertexAttribDivisor(5, 1);
          gl.vertexAttribPointer(6, 4, gl.FLOAT, false, 32, q.off * 32 + 16);
          gl.vertexAttribDivisor(6, 1);
          gl.drawElementsInstanced(gl.TRIANGLES, pt.count, gl.UNSIGNED_INT, 0, q.n);
          this.draws++;
        }
      }
      gl.activeTexture(gl.TEXTURE0);
      gl.bindVertexArray(quadVAO);
    };
    gl.disable(gl.CULL_FACE);
    if (depth) {
      if (Predator.R.core.programs.pDepth)
        run(Predator.R.core.programs.pDepth, 2, 2);
      return;
    }
    if (Predator.R.core.programs.plant)
      run(Predator.R.core.programs.plant, 0, 1);
    if (Predator.R.core.programs.pSprite)
      run(Predator.R.core.programs.pSprite, 1, 3);
  },
  instFree() {
    this.pl = null;
    this.rockGroups = [];
    this.plantsDirty = true;
  }
});
