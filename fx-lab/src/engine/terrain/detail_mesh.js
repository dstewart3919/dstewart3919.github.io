/* =====================================================================
   Predator Engine · terrain · the near-camera detail mesh (terrain/detail_mesh.js): class DetailMeshSystem (DetailMesh).
   The 256 height grid is about 3.5 m between points, so the fine relief that erosion leaves (gullies, ridges, rills: the relief map, 4x the grid) only ever
   reached the ground as shading: its slope bends the normals, and v86's parallax slides the textures. This draws it as real geometry near the camera:
   detail map   when the relief is baked (GameEngine.reliefBake), the erosion's fine height minus the 256 grid's own height gives the detail height (metres),
          kept as a half-float texture over the world. It is faded out where the bake fades its slope (on roads and the beach), so roads, the shore
          and the water's edge stay where they were.
   patch        a square of fine grid (setting "Detail mesh size", in grid cells; "subdivisions" per cell) centred on the camera, snapped to every fourth grid
          point. Its height is the terrain mesh's own (the same triangles, read with the same diagonal and spacing, so with no detail it is the terrain
          mesh exactly), plus the detail height, faded to nothing over the last metres to its edge ("edge blend"). The terrain cuts the same square out
          of itself (in its shader and its depth shader, under the frame flag HOLES), so the two never fight; at the edge they are the same surface.
   shading      the patch is drawn with the terrain's own fragment shader (every layer, rule, light and view mode), compiled with GE_DPATCH so it keeps the
          square; holes cut it too. It is drawn into the sun's shadow maps, where the terrain's square is cut the same way.
   setting      "Fine relief near the camera": Parallax (today: no patch) / Detail mesh (the patch, without the texture parallax on it) / Both.
   Not done: plants and the collision stand on the 256 grid's surface (the detail is a few tens of centimetres); the WebGPU engine has no patch.
   ===================================================================== */
const GE_DETAIL_MODES = ['Parallax (today)', 'Detail mesh', 'Both'];
const GE_DETAIL_VS = `#version 300 es
  precision highp float; precision highp int; precision highp sampler2D; invariant gl_Position; uniform sampler2D uT,uDet; uniform mat4 uVP; uniform vec4 uDO,uDK; ${GE_GRID} ${GE_BEND} out vec3 vP;
  float dmH(ivec2 c){ return texelFetch(uT,clamp(c,ivec2(0),ivec2(uN-1)),0).r; }
  void main(){ int M=int(uDO.w), V=M+1; ivec2 g=ivec2(gl_VertexID%V,gl_VertexID/V); vec2 xz=uDO.xy+vec2(g)*uDO.z, u=(xz/uS+.5)*float(uN)-.5;
    ivec2 cc=clamp(ivec2(floor(u+1e-3)),ivec2(0),ivec2(uN-2)); int b=(cc.y/16)*16+cc.x/16, s=max(1<<geLv(b),uStride);
    vec2 us=u/float(s); ivec2 i0=ivec2(floor(us+1e-4)); vec2 f=clamp(us-vec2(i0),0.,1.); ivec2 c0=i0*s;
    float a=dmH(c0), bb=dmH(c0+ivec2(s,0)), c=dmH(c0+ivec2(0,s)), d=dmH(c0+ivec2(s,s));
    float h=f.x>f.y?a+(bb-a)*f.x+(d-bb)*f.y:a+(d-c)*f.x+(c-a)*f.y;   /* the terrain mesh's own triangle (diagonal from (i,j) to (i+1,j+1)) */
    float e=float(min(min(g.x,M-g.x),min(g.y,M-g.y)))*uDO.z, w=smoothstep(0.,uDK.y,e);
    h+=texture(uDet,xz/uS+.5).r*uDK.x*w; vP=vec3(xz.x,h,xz.y); gl_Position=uVP*vec4(geBend(vP),1.); }`;
class DetailMeshSystem extends PESystem {
  static key = 'detailmesh';
  static needs = ['terrain', 'water', 'frame', 'vegetation', 'texcomp'];
  static uses = ['commands']; /* asked for when they are there */
  constructor() {
    super('terrain.detailmesh', { label: 'Near-camera detail mesh: the fine relief as geometry', file: 'terrain/detail_mesh.js', groups: ['TerrainDetail'] });
    this.tex = null;
    this.D = null;
    this.n = 0;
    this.sq = null;
    this.grid = null;
    this.stat = { bakes: 0, bakeMs: 0, range: [0, 0], tris: 0, calls: 0, size: 0 };
  }
  P() {
    return state.game_engine.fx;
  }
  get active() {
    const P = this.P();
    return !!this.tex && this.n > 0 && (P.detailMode === GE_DETAIL_MODES[1] || P.detailMode === GE_DETAIL_MODES[2]) && P.onTerrain !== false;
  }
  init(R) {
    this.R = R;
    const G = this.G = R.engine, S = this;
    const rb = this.R.core.hook('reliefBake');
    if (typeof rb === 'function')
      this.R.core.hook('reliefBake', function (P) {
        try {
          if (this.rel && this.rel.hi)
            S.capture(this.rel, P);
          else if (!this.rel)
            S.n = 0;
        }
        catch (e) {
          console.warn('detail mesh', e);
        }
        return rb.apply(this, arguments);
      });
    R.commands.on('detailmesh', a => {
      if (a) {
        const m = GE_DETAIL_MODES.find(o => o.toLowerCase().startsWith(String(a).toLowerCase()));
        if (m)
          state.game_engine.fx.detailMode = m;
      }
      return S.report();
    }, 'detailmesh [parallax|detail|both]: the near-camera detail mesh (fine relief as geometry)');
    GE.detailMesh = () => S.report();
    Predator.step('terrain.detailmesh', 'detail mesh: the square round the camera', function (dt, t, P) {
      S.place(P);
    }, 27);
  }
  /* the detail height from the erosion's fine height map: what the 256 grid does not hold */
  capture(rel, P) {
    const t0 = performance.now(), n = rel.n, hi = rel.hi, low = rel.low, N = GE_N;
    if (!hi || !low || hi.length !== n * n)
      return;
    const RD = this.R.terrain.RD, HW = this.R.terrain.heights, bw = this.R.water.seaBase, bh = P.beachH ?? 2, Mk = new Float32Array(N * N);
    for (let c = 0; c < N * N; c++)
      Mk[c] = (RD ? geSS(1.1, 2.6, RD[c]) : 1) * (bw && HW ? geSS(bh + 1.5, bh + 8, HW[c]) : 1);
    const D = new Float32Array(n * n), bil = (A, u, v) => {
      const i = clamp(Math.floor(u), 0, N - 2), j = clamp(Math.floor(v), 0, N - 2), fx = clamp(u - i, 0, 1), fy = clamp(v - j, 0, 1), a = A[j * N + i], b = A[j * N + i + 1], c = A[(j + 1) * N + i], d = A[(j + 1) * N + i + 1];
      return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
    };
    let lo = 0, hm = 0;
    for (let y = 0; y < n; y++) {
      const v = (y + .5) / n * N - .5;
      for (let x = 0; x < n; x++) {
        const u = (x + .5) / n * N - .5, k = y * n + x, d = clamp((hi[k] - bil(low, u, v)) * bil(Mk, u, v), -6, 6);
        D[k] = d;
        if (d < lo)
          lo = d;
        if (d > hm)
          hm = d;
      }
    }
    gl.activeTexture(gl.TEXTURE0);
    if (!this.tex) {
      this.tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.tex);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]])
        gl.texParameteri(gl.TEXTURE_2D, k, v);
    }
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, n, n, 0, gl.RED, gl.FLOAT, D);
    this.D = D;
    this.n = n;
    this.stat.bakes++;
    this.stat.bakeMs = Math.round(performance.now() - t0);
    this.stat.range = [+lo.toFixed(2), +hm.toFixed(2)];
  }
  /* detail height at a world point (metres), for anything on the CPU that wants it */
  dAt(x, z) {
    if (!this.D)
      return 0;
    const n = this.n, S = this.R.terrain.size, i = clamp(Math.round((x / S + .5) * n - .5), 0, n - 1), j = clamp(Math.round((z / S + .5) * n - .5), 0, n - 1);
    return this.D[j * n + i];
  }
  /* the square: K cells wide, snapped to every fourth grid point round the camera */
  place(P) {
    if (!this.active || !this.R.frame.eye) {
      this.sq = null;
      return;
    }
    const N = GE_N, S = this.R.terrain.size, cell = S / N, K = Math.max(4, Math.round((P.detailCells ?? 12) / 4) * 4), sub = Math.max(2, Math.round(P.detailSub ?? 8)), e = this.R.frame.eye;
    const u = (e[0] / S + .5) * N - .5, v = (e[2] / S + .5) * N - .5, ci = clamp(Math.round(u / 4) * 4 - K / 2, 4, N - 5 - K), cj = clamp(Math.round(v / 4) * 4 - K / 2, 4, N - 5 - K), x0 = ((ci + .5) / N - .5) * S, z0 = ((cj + .5) / N - .5) * S, hs = K * cell * .5;
    if (e[1] - this.R.terrain.heightAt(e[0], e[2]) > K * cell * 1.5) {
      this.sq = null;
      return;
    } /* high above the ground the detail cannot be seen: no patch */
    this.sq = { x0, z0, step: cell / sub, M: K * sub, K, sub, dp: [x0 + hs, z0 + hs, hs - 1e-3, 1] };
  }
  square() {
    return this.sq ? this.sq.dp : null;
  }
  ensureGrid(M) {
    if (this.grid && this.grid.M === M)
      return this.grid;
    if (this.grid) {
      gl.deleteVertexArray(this.grid.vao);
      gl.deleteBuffer(this.grid.ib);
    }
    const V = M + 1, I = new Uint32Array(M * M * 6);
    let k = 0;
    for (let j = 0; j < M; j++)
      for (let i = 0; i < M; i++) {
        const a = j * V + i;
        I[k++] = a;
        I[k++] = a + 1;
        I[k++] = a + V + 1;
        I[k++] = a;
        I[k++] = a + V + 1;
        I[k++] = a + V;
      }
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const ib = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I, gl.STATIC_DRAW);
    gl.bindVertexArray(quadVAO);
    return this.grid = { M, vao, ib, n: I.length };
  }
  prog(depth) {
    if (depth)
      return this.R.core.programs.dmD || (this.R.core.programs.dmD = geProgram(`#version 300 es
      precision highp float; precision highp sampler2D; in vec3 vP; out vec4 o; ${GE_HOLE_DECL} void main(){
#ifdef GE_HOLES
  if(texture(uHole,vP.xz*uHoleS+.5).r>.5) discard;
#endif
  o=vec4(0.); }`, GE_DETAIL_VS));
    if (!this.R.core.programs.dm) {
      const src = this.R.core.programs.terrain && this.R.core.programs.terrain._src ? this.R.core.programs.terrain._src[0] : null;
      if (!src)
        return null;
      this.R.core.programs.dm = geProgram(src.replace(/^(#version[^\n]*\n)/, '$1#define GE_DPATCH 1\n'), GE_DETAIL_VS);
      this.R.core.programs.dm._tag = 'terrain';
    }
    return this.R.core.programs.dm;
  }
  draw(P, U, X, depth, stride) {
    const q = this.sq;
    if (!q || !this.active)
      return;
    const pr = this.prog(depth);
    if (!pr)
      return;
    const g = this.ensureGrid(q.M), mode = P.detailMode;
    const base = { uDO: [q.x0, q.z0, q.step, q.M], uDK: [P.detailK ?? 1, P.detailFade ?? 6, 0, 0] };
    if (depth)
      geUse(pr, { ...(typeof geHoleU === 'function' ? geHoleU() : {}), uT: this.R.vegetation.T, uN: { i: GE_N }, uS: this.R.terrain.size, uVP: U.uVP, uStride: { i: stride || 1 }, uBL: { u4: ZBL }, uBendR: 0, ...base });
    else {
      geUse(pr, { ...U, ...base, ...(mode === GE_DETAIL_MODES[1] ? { uPar: 0, uPom: 0 } : {}) });
      gl.activeTexture(gl.TEXTURE14);
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.R.texcomp.matT);
      gl.uniform1i(pr.u.uMat, 14);
      gl.activeTexture(gl.TEXTURE13);
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.R.texcomp.matT2);
      gl.uniform1i(pr.u.uMat2, 13);
    }
    gl.activeTexture(gl.TEXTURE15);
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.uniform1i(pr.u.uDet, 15);
    gl.activeTexture(gl.TEXTURE0); /* its own unit: the shared block's textures fill the low units and the materials sit on 13 and 14 */
    gl.bindVertexArray(g.vao);
    gl.drawElements(gl.TRIANGLES, g.n, gl.UNSIGNED_INT, 0);
    gl.bindVertexArray(quadVAO);
    if (!depth) {
      this.stat.tris = g.n / 3;
      this.stat.calls++;
      this.stat.size = +(q.K * this.R.terrain.size / GE_N).toFixed(1);
    }
  }
  report() {
    const P = this.P(), q = this.sq;
    return { mode: P.detailMode || GE_DETAIL_MODES[0], active: this.active, reliefRes: this.n, detailRange: this.stat.range, bakeMs: this.stat.bakeMs, bakes: this.stat.bakes,
      patch: q ? { cells: q.K, sub: q.sub, metres: +(q.K * this.R.terrain.size / GE_N).toFixed(1), step: +q.step.toFixed(3), tris: q.M * q.M * 2 } : null };
  }
  line() {
    const r = this.report();
    return `detail mesh: ${r.mode}${r.active && r.patch ? ` · ${r.patch.metres} m square, ${r.patch.tris} triangles, ${r.patch.step} m step` : ''} · relief ${r.reliefRes}\u00b2, detail ${r.detailRange[0]}..${r.detailRange[1]} m (${r.bakeMs} ms)`;
  }
}
GameEngine.schema.TerrainDetail = { detailMode: { v: GE_DETAIL_MODES[0], options: GE_DETAIL_MODES, label: 'Fine relief near the camera' }, detailCells: [12, 4, 32, 4, 'Detail mesh size (grid cells)'], detailSub: [8, 2, 16, 1, 'Detail mesh subdivisions per cell'],
  detailK: [1, 0, 3, .05, 'Detail mesh height (\u00d7)'], detailFade: [6, 1, 20, .5, 'Detail mesh: edge blend (m)'],
  _note: 'The erosion\'s fine relief as real geometry round the camera: a fine square of mesh displaced by the detail height, blended into the terrain mesh at its edge. Parallax (today) draws no patch.' };
