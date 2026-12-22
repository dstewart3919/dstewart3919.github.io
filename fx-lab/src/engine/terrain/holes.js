/* =====================================================================
   Predator Engine · terrain · true holes and caves (terrain/holes.js): class HoleSystem (Holes).
   The ground is a height map, so on its own it cannot have an opening. This system cuts openings and fills them with real shapes:
   shapes       every opening is a shape: a tube along a few points, each point with its own radius (a straight cone-capsule between two points, rounded at
          both ends). A cave is a tube going into a hillside and ending in a wider chamber; a punch-through crater is a short upright tube (a shaft) with a
          rounded floor. The same numbers drive the drawing, the hole in the ground, the collision and the rock clipping, so they always agree.
   hole mask    a 1024 x 1024 map over the world (one byte per texel, smoothed when read): a texel is a hole where the ground's surface lies inside a shape
          (shrunk a little, so the ground's edge tucks behind the tube's wall). The terrain's shader, its depth pre-pass, the shadow pass (both use the
          same depth shader) and the road shader throw those pixels away, so light falls down a shaft and the sun's shadow has the same hole.
          It is rebuilt for a box only: when a shape is added and when GameEngine.terrainChanged reports the land moved under a shape.
   tube mesh    each shape becomes an inward-facing tube mesh (rings along the points, half-sphere caps). Its shader throws away whatever lies above the ground
          (plus a small lip, setting "Cave mouth lip"), which is the CSG part: the visible cave is the shape minus the open air, and the ground is the
          land minus the shape. Lit with the sun (the hill above casts its shadow into it), the spot light, and sky light that fades with how deep
          under the surface a point is. Drawn into the shadow maps too.
   collision    the player and the shots/debris ask Holes.ground(x,y,z,h) for the ground: inside a hole or a cave there is no height-map ground, and
          Holes.collideSphere (one of GE_COLLIDERS) keeps a sphere inside the tube wherever that wall is under the ground. Collidable rocks are not
          felt inside a cave (their clipped parts are not there).
   rocks        static rocks are clipped while they are merged (the hook in rocks/ge_rocks.js): a triangle wholly inside a cave (under the ground) or wholly
          inside another rock's inner sphere is cut out (setting "Rocks where they overlap": Leave (today) / Cut hidden parts). The rock shader also
          throws away the pixels inside a cave, so a rock that reaches into a tunnel is cut exactly at its wall.
   plants       a new opening clears the plant density maps over it and removes the trees, bushes and rocks at its mouth (through terrainChanged).
   Commands: cave [x z] [r] (a cave into the nearest hillside), cave clear, punch [r] [x z] (a crater that opens a shaft), holes (the report).
   The setting "Punch through" in Destructible terrain makes every crater open a shaft (depth: "Punch-through: shaft depth").
   Not done: water does not flow into a hole (a hole under a lake keeps the lake's surface over it); the WebGPU engine does not cut holes yet; openings are
   not kept when the world is built again.
   ===================================================================== */
const GE_HOLE_RES = 1024, GE_HOLE_SEGS = 24, GE_ROCK_OVERLAP = ['Leave (today)', 'Cut hidden parts'];
/* GLSL hooks (each used by one shader, compiled in only while the frame flag HOLES is on) */
const GE_HOLE_DECL = `
#ifdef GE_HOLES
uniform sampler2D uHole; uniform vec4 uDP; uniform float uHoleS;
#endif
`;
/* the terrain: holes, and the square the near-camera detail mesh covers (not in the mirror, the ground bake, or the detail mesh itself) */
const GE_HOLE_MAIN = `
#ifdef GE_HOLES
  if(texture(uHole,vP.xz*uHoleS+.5).r>.5) discard;
#ifndef GE_DPATCH
  if(uClip==0&&uBake==0&&uDP.z>0.&&abs(vP.x-uDP.x)<uDP.z&&abs(vP.z-uDP.y)<uDP.z) discard;
#endif
#endif
`;
/* the terrain's depth shader (pre-pass and sun shadows): the same */
const GE_HOLE_DEPTH = `
#ifdef GE_HOLES
  if(texture(uHole,vP.xz*uHoleS+.5).r>.5) discard;
  if(uDP.z>0.&&abs(vP.x-uDP.x)<uDP.z&&abs(vP.z-uDP.y)<uDP.z) discard;
#endif
`;
/* the roads: holes only */
const GE_HOLE_ROAD = `
#ifdef GE_HOLES
  if(texture(uHole,vP.xz*uHoleS+.5).r>.5) discard;
#endif
`;
/* the terrain's height under a point as its mesh has it: the full-detail grid's triangles (diagonal from (i,j) to (i+1,j+1)), so the cut and the clip meet on cliffs too */
const GE_HOLE_HT = `
  float geHoleHT(vec2 xz){ vec2 n=vec2(textureSize(uT,0)), u=(xz*uHoleS+.5)*n-.5; ivec2 i=clamp(ivec2(floor(u)),ivec2(0),ivec2(n)-2); vec2 f=clamp(u-vec2(i),0.,1.);
    float a=texelFetch(uT,i,0).r, b=texelFetch(uT,i+ivec2(1,0),0).r, c=texelFetch(uT,i+ivec2(0,1),0).r, d=texelFetch(uT,i+ivec2(1,1),0).r; return f.x>f.y?a+(b-a)*f.x+(d-b)*f.y:a+(d-c)*f.x+(c-a)*f.y; }`;
/* the rocks: pixels inside a cave (and under the ground) are cut */
const GE_HOLE_ROCKD = `
#ifdef GE_HOLES
  uniform vec4 uCv[${GE_HOLE_SEGS}]; uniform int uCvN; uniform sampler2D uT; uniform float uHoleS, uCvLip;
  ${GE_HOLE_HT}
  float geCvSd(vec3 p){ float d=1e9; for(int i=0;i<${GE_HOLE_SEGS - 1};i++){ if(i>=uCvN-1) break; vec4 a=uCv[i], b=uCv[i+1]; if(b.w<0.) continue; vec3 ba=b.xyz-a.xyz;
      float t=clamp(dot(p-a.xyz,ba)/max(dot(ba,ba),1e-6),0.,1.); d=min(d,length(p-a.xyz-ba*t)-mix(abs(a.w),b.w,t)); } return d; }
#endif
`;
const GE_HOLE_ROCKM = `
#ifdef GE_HOLES
  if(uCvN>1&&geCvSd(vP)<0.&&vP.y<geHoleHT(vP.xz)+uCvLip) discard;
#endif
`;
const GE_CAVE_VS = `#version 300 es
  precision highp float; layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; uniform mat4 uVP; ${GE_BEND} out vec3 vP,vN;
  void main(){ vP=aP; vN=aN; gl_Position=uVP*vec4(geBend(vP),1.); }`;
/* the uniforms the terrain-side shaders read (merged into the terrain's G0 block) */
function geHoleU() {
  return typeof Holes !== 'undefined' ? Holes.uniG0() : null;
}
/* the extra ground meshes in a pass: the cave tubes and the near-camera detail mesh (main pass, or a shadow cascade when depth is set) */
function geHoleDraw(P, U, X, depth, stride) {
  if (typeof Holes !== 'undefined')
    Holes.draw(P, U, X, depth);
  if (typeof DetailMesh !== 'undefined')
    DetailMesh.draw(P, U, X, depth, stride);
}
/* static rock merge: true cuts this triangle (inside a cave, or inside another rock) */
function geRockClip(r, pos, a, b, c) {
  return typeof Holes !== 'undefined' && Holes.rockClip(r, pos, a, b, c);
}
class HoleSystem extends PESystem {
  static key = 'holes';
  static needs = ['terrain', 'water'];
  constructor() {
    super('terrain.holes', { label: 'Holes and caves: openings in the ground, cave tubes, collision, rock clipping', file: 'terrain/holes.js', groups: ['Holes'] });
    this.shapes = [];
    this.mask = null;
    this.tex = null;
    this.cv = new Float32Array(GE_HOLE_SEGS * 4);
    this.cvN = 0;
    this.genN = undefined;
    this.stat = { maskMs: 0, meshMs: 0, holeTexels: 0, rockCut: 0, rockOverlapCut: 0, calls: 0 };
    this.ver = 0;
    this._g = [0, 0, 0];
    this.rkSig = '';
  }
  get n() {
    return this.shapes.length;
  }
  get colN() {
    return this.on() ? this.shapes.length : 0;
  }
  P() {
    return state.game_engine.fx;
  }
  on() {
    const P = this.P();
    return P.holes !== false && this.shapes.length > 0;
  }
  init(R) {
    this.R = R;
    const G = this.G = R.engine, S = this;
    R.commands.on('cave', (a, b, c) => {
      if (a === 'clear')
        return S.clear();
      let x, z, r;
      if (a != null && b != null && a !== '' && b !== '') {
        x = +a;
        z = +b;
        r = c != null && c !== '' ? +c : undefined;
      }
      else if (a != null && a !== '')
        r = +a;
      return S.cave(x, z, { r });
    }, 'cave [x z] [r]: carve a cave into the nearest hillside (where you look, or at x z); cave clear fills every opening again');
    R.commands.on('punch', (a, b, c) => {
      const r = a != null && a !== '' ? +a : undefined, at = b != null && c != null ? { x: +b, z: +c } : (typeof Destruct !== 'undefined' ? Destruct.aim(r || 8) : null);
      if (!at || typeof Destruct === 'undefined')
        return null;
      return Destruct.crater(at.x, at.z, r, { punch: true });
    }, 'punch [r] [x z]: a crater that breaks through into a shaft');
    R.commands.on('holes', () => S.report(), 'holes: the openings in the ground, caves and shafts');
    GE.cave = (x, z, o) => S.cave(x, z, o);
    GE.holes = () => S.report();
    GE.holeClear = () => S.clear();
    Predator.flag('terrain.holes', () => (S.on() || (typeof DetailMesh !== 'undefined' && DetailMesh.active)) ? 'HOLES' : '');
    Predator.uniforms('terrain.holes', 3, () => ({ uCv: { v4: S.cv }, uCvN: { i: S.on() && S.P().rockCaveClip !== false ? S.cvN : 0 }, uCvLip: S.P().holeLip ?? .15 }));
    if (G.events)
      G.events.on('terrainChanged', e => {
        if (!S.shapes.length || S.busy)
          return;
        const d = e.data || e;
        if (S.shapes.some(s => s.box[0] < d.x1 && s.box[2] > d.x0 && s.box[1] < d.z1 && s.box[3] > d.z0))
          S.maskBox(d.x0, d.z0, d.x1, d.z1);
      });
    Predator.step('terrain.holes', 'openings: a new world clears them; collidable rocks are not felt inside a cave', function (dt, t, P) {
      S.tick(P);
    }, 26);
  }
  tick(P) {
    const G = this.G;
    if (G.genN !== this.genN && !G.genJob && this.R.terrain.heights) {
      this.genN = G.genN;
      if (this.shapes.length)
        this.clear(true);
    }
    /* rocks: rebuilt when the overlap setting changes; their collision is skipped inside a cave */
    const rs = (P.rockOverlap || GE_ROCK_OVERLAP[1]) + '|' + (P.rockCaveClip !== false) + '|' + this.ver;
    if (rs !== this.rkSig) {
      const first = !this.rkSig;
      this.rkSig = rs;
      if (!first && typeof Rocks !== 'undefined')
        Rocks.sig = '';
    }
    if (typeof Rocks !== 'undefined' && !Rocks._holeWrap && Rocks.collideSphere) {
      const f = Rocks.collideSphere.bind(Rocks), S = this;
      Rocks._holeWrap = true;
      Rocks.collideSphere = function (x, y, z, rad, N) {
        return S.inCave(x, y, z) ? 0 : f(x, y, z, rad, N);
      };
    }
  }
  /* ---------- the shapes' distance (negative inside) ---------- */
  sdShape(s, x, y, z) {
    const p = s.pts;
    let d = 1e9;
    for (let i = 0; i + 1 < p.length; i++) {
      const a = p[i], b = p[i + 1], bx = b.x - a.x, by = b.y - a.y, bz = b.z - a.z, ll = bx * bx + by * by + bz * bz || 1e-6;
      const t = clamp(((x - a.x) * bx + (y - a.y) * by + (z - a.z) * bz) / ll, 0, 1), qx = x - a.x - bx * t, qy = y - a.y - by * t, qz = z - a.z - bz * t, e = Math.sqrt(qx * qx + qy * qy + qz * qz) - (a.r + (b.r - a.r) * t);
      if (e < d)
        d = e;
    }
    return d;
  }
  sd(x, y, z) {
    let d = 1e9;
    for (const s of this.shapes) {
      const B = s.box;
      if (x < B[0] - 2 || x > B[2] + 2 || z < B[1] - 2 || z > B[3] + 2 || y < B[4] - 2 || y > B[5] + 2)
        continue;
      const e = this.sdShape(s, x, y, z);
      if (e < d)
        d = e;
    }
    return d;
  }
  grad(x, y, z, o) {
    const e = .05;
    o[0] = this.sd(x + e, y, z) - this.sd(x - e, y, z);
    o[1] = this.sd(x, y + e, z) - this.sd(x, y - e, z);
    o[2] = this.sd(x, y, z + e) - this.sd(x, y, z - e);
    const l = Math.hypot(o[0], o[1], o[2]) || 1;
    o[0] /= l;
    o[1] /= l;
    o[2] /= l;
    return o;
  }
  /* the ground's height as the terrain mesh draws it (the same triangles as GE_HOLE_HT) */
  meshH(x, z) {
    const N = GE_N, H = this.R.terrain.heights, u = (x / this.R.terrain.size + .5) * N - .5, v = (z / this.R.terrain.size + .5) * N - .5, i = clamp(Math.floor(u), 0, N - 2), j = clamp(Math.floor(v), 0, N - 2), fx = clamp(u - i, 0, 1), fy = clamp(v - j, 0, 1), a = H[j * N + i], b = H[j * N + i + 1], c = H[(j + 1) * N + i], d = H[(j + 1) * N + i + 1];
    return fx > fy ? a + (b - a) * fx + (d - b) * fy : a + (d - c) * fx + (c - a) * fy;
  }
  maskAt(x, z) {
    const M = this.mask;
    if (!M)
      return 0;
    const S = this.R.terrain.size, R = GE_HOLE_RES, i = clamp(Math.floor((x / S + .5) * R), 0, R - 1), j = clamp(Math.floor((z / S + .5) * R), 0, R - 1);
    return M[j * R + i];
  }
  /* a point in the open space of a cave or shaft (under the ground or in a hole) */
  inCave(x, y, z) {
    if (!this.on())
      return false;
    const d = this.sd(x, y, z);
    if (d >= 0)
      return false;
    return this.maskAt(x, z) > 127 || y < this.R.terrain.heightAt(x, z) + .5;
  }
  /* ---------- collision ---------- */
  /* the ground for a sphere at (x,y,z): none inside a hole or a cave (the tube's wall holds it), else the height map's */
  ground(x, y, z, h) {
    if (!this.shapes.length || this.P().holes === false)
      return h;
    if (this.maskAt(x, z) > 127)
      return -1e9;
    return y < h + .5 && this.sd(x, y, z) < 0 ? -1e9 : h;
  }
  /* keep a sphere inside a tube wherever the tube's wall is under the ground; returns how far it went in and the way out in N */
  collideSphere(x, y, z, rad, N) {
    if (!this.on())
      return 0;
    const d = this.sd(x, y, z);
    if (d <= -rad || d > rad * 2)
      return 0;
    const G = this.G;
    if (d >= 0 && !(this.maskAt(x, z) > 127 || y < this.R.terrain.heightAt(x, z)))
      return 0; /* outside the tube: in the open air (or in solid ground, which the height map handles) */
    const g = this.grad(x, y, z, this._g), wx = x - g[0] * d, wy = y - g[1] * d, wz = z - g[2] * d;
    if (wy > this.R.terrain.heightAt(wx, wz) + (this.P().holeLip ?? .15))
      return 0; /* that part of the wall is above the ground: cut away */
    N[0] = -g[0];
    N[1] = -g[1];
    N[2] = -g[2];
    return d + rad;
  }
  /* ---------- shapes ---------- */
  boxOf(pts) {
    const B = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
    for (const p of pts) {
      B[0] = Math.min(B[0], p.x - p.r);
      B[1] = Math.min(B[1], p.z - p.r);
      B[2] = Math.max(B[2], p.x + p.r);
      B[3] = Math.max(B[3], p.z + p.r);
      B[4] = Math.min(B[4], p.y - p.r);
      B[5] = Math.max(B[5], p.y + p.r);
    }
    return [B[0], B[1], B[2], B[3], B[4], B[5]];
  }
  add(kind, pts, o = {}) {
    const G = this.G;
    if (!this.R.terrain.heights)
      return null;
    const s = { kind, pts, box: this.boxOf(pts), seed: this.shapes.length * 7 + 3 };
    this.shapes.push(s);
    while (this.shapes.length > 32) {
      const old = this.shapes.shift();
      if (old.mesh)
        this.free(old.mesh);
    }
    const t0 = performance.now();
    s.mesh = this.tube(s);
    this.stat.meshMs = +(performance.now() - t0).toFixed(2);
    this.packCv();
    this.ver++;
    const B = s.box;
    this.busy = true;
    try {
      this.maskBox(B[0] - 2, B[1] - 2, B[2] + 2, B[3] + 2, true);
      if (o.clear !== false && G.terrainChanged) {
        const c = o.clear || { x: pts[0].x, z: pts[0].z, r: pts[0].r * 1.6 };
        G.terrainClear = G.terrainClear || [];
        G.terrainClear.push(c);
        G.terrainChanged(B[0] - 2, B[1] - 2, B[2] + 2, B[3] + 2, { clear: c });
      }
    }
    finally {
      this.busy = false;
    }
    G.shDirty = true;
    if (typeof Rocks !== 'undefined')
      Rocks.sig = '';
    return s;
  }
  /* the shapes' points as shader uniforms (the most recent first, as many as fit); the first point of each shape has a negative radius */
  packCv() {
    const A = this.cv;
    A.fill(0);
    let k = 0;
    for (let q = this.shapes.length - 1; q >= 0; q--) {
      const p = this.shapes[q].pts;
      if (k + p.length > GE_HOLE_SEGS)
        break;
      p.forEach((v, i) => {
        A[k * 4] = v.x;
        A[k * 4 + 1] = v.y;
        A[k * 4 + 2] = v.z;
        A[k * 4 + 3] = i === 0 ? -v.r : v.r;
        k++;
      });
    }
    this.cvN = k;
  }
  clear(quiet) {
    const G = this.G, had = this.shapes.length;
    for (const s of this.shapes)
      if (s.mesh)
        this.free(s.mesh);
    const boxes = this.shapes.map(s => s.box);
    this.shapes = [];
    this.cvN = 0;
    this.ver++;
    if (this.mask) {
      this.mask.fill(0);
      this.upload(0, 0, GE_HOLE_RES, GE_HOLE_RES);
    }
    this.stat.holeTexels = 0;
    G.shDirty = true;
    if (typeof Rocks !== 'undefined')
      Rocks.sig = '';
    if (!quiet && had && G.terrainChanged)
      for (const B of boxes)
        G.terrainChanged(B[0] - 2, B[1] - 2, B[2] + 2, B[3] + 2);
    return { cleared: had };
  }
  /* ---------- the hole mask ---------- */
  ensureTex() {
    if (this.tex)
      return;
    gl.activeTexture(gl.TEXTURE0);
    const t = this.tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    this.mask = new Uint8Array(GE_HOLE_RES * GE_HOLE_RES);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, GE_HOLE_RES, GE_HOLE_RES, 0, gl.RED, gl.UNSIGNED_BYTE, this.mask);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]])
      gl.texParameteri(gl.TEXTURE_2D, k, v);
  }
  upload(i0, j0, w, h) {
    if (!this.tex)
      return;
    const R = GE_HOLE_RES, sub = new Uint8Array(w * h);
    for (let j = 0; j < h; j++)
      sub.set(this.mask.subarray((j0 + j) * R + i0, (j0 + j) * R + i0 + w), j * w);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, i0, j0, w, h, gl.RED, gl.UNSIGNED_BYTE, sub);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  }
  /* a texel is a hole where the ground's surface lies inside a shape by more than the shrink; plants over a new hole are cleared */
  maskBox(x0, z0, x1, z1, clearPlants) {
    const G = this.G;
    if (!this.R.terrain.heights)
      return;
    this.ensureTex();
    const t0 = performance.now(), S = this.R.terrain.size, R = GE_HOLE_RES, M = this.mask, tx = v => (v / S + .5) * R;
    const i0 = clamp(Math.floor(tx(x0)), 0, R - 1), i1 = clamp(Math.ceil(tx(x1)), 0, R - 1), j0 = clamp(Math.floor(tx(z0)), 0, R - 1), j1 = clamp(Math.ceil(tx(z1)), 0, R - 1), shrink = .12, N = GE_N, cl = new Set();
    let cnt = 0;
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const x = ((i + .5) / R - .5) * S, z = ((j + .5) / R - .5) * S, h = this.meshH(x, z), v = this.sd(x, h, z) < -shrink ? 255 : 0, k = j * R + i;
        M[k] = v;
        if (v) {
          cnt++;
          if (clearPlants) {
            const ci = clamp(Math.round((x / S + .5) * N - .5), 0, N - 1), cj = clamp(Math.round((z / S + .5) * N - .5), 0, N - 1);
            for (let b = -1; b <= 1; b++)
              for (let a = -1; a <= 1; a++)
                cl.add(clamp(cj + b, 0, N - 1) * N + clamp(ci + a, 0, N - 1));
          }
        }
      }
    if (clearPlants && G.PL)
      for (const c of cl) {
        for (let k = 0; k < 4; k++)
          G.PL[c * 4 + k] = 0;
        if (G.PL2) {
          G.PL2[c * 4] = 0;
          G.PL2[c * 4 + 1] = 0;
        }
      }
    this.upload(i0, j0, i1 - i0 + 1, j1 - j0 + 1);
    let tot = 0;
    for (let k = 0; k < M.length; k += 7)
      if (M[k])
        tot++;
    this.stat.holeTexels = tot * 7;
    this.stat.boxTexels = cnt;
    this.stat.maskMs = +(performance.now() - t0).toFixed(2);
    G.shDirty = true;
  }
  uniG0() {
    const P = this.P(), dm = typeof DetailMesh !== 'undefined' ? DetailMesh.square() : null, U = this._u || (this._u = { uHole: { tex: null }, uHoleS: 0, uDP: new Float32Array(4) });
    if (!this.tex)
      this.ensureTex();
    U.uHole.tex = this.tex;
    U.uHoleS = 1 / (this.R.terrain.size || 1);
    if (dm)
      U.uDP.set(dm);
    else
      U.uDP.fill(0);
    return U;
  }
  /* ---------- the tube mesh ---------- */
  tube(s) {
    const p = s.pts, pos = [], nor = [], idx = [], NS = 24, sd = s.seed, add = (x, y, z, nx, ny, nz) => {
      pos.push(x, y, z);
      nor.push(nx, ny, nz);
    }, rings = [];
    const sub = (a, b) => [a.x - b.x, a.y - b.y, a.z - b.z], nrm = v => {
      const l = Math.hypot(v[0], v[1], v[2]) || 1;
      return [v[0] / l, v[1] / l, v[2] / l];
    }, cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const bump = (x, y, z) => 1 + .14 * gpVn3(x * .45 + sd, y * .45, z * .45) + .06 * gpVn3(x * 1.3, y * 1.3 + sd, z * 1.3); /* rough rock, never inside the smooth shape (the collision's) */
    /* the path: each segment cut into steps of about 1.5 m, a ring at each */
    const C = [];
    for (let i = 0; i + 1 < p.length; i++) {
      const a = p[i], b = p[i + 1], L = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z), n = Math.max(1, Math.ceil(L / 1.5));
      for (let k = 0; k < n; k++) {
        const t = k / n;
        C.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t, r: a.r + (b.r - a.r) * t, seg: i });
      }
    }
    C.push({ ...p[p.length - 1], seg: p.length - 2 });
    let ref = [0, 1, 0];
    const T0 = nrm(sub(p[1], p[0]));
    if (Math.abs(T0[1]) > .9)
      ref = [1, 0, 0];
    let U = nrm(cr(T0, ref));
    const ring = (c, T, r, cap, capC) => {
      const V = nrm(cr(U, T)), base = pos.length / 3;
      for (let k = 0; k <= NS; k++) {
        const a = k / NS * 6.2832, ca = Math.cos(a), sa = Math.sin(a), d = [U[0] * ca + V[0] * sa, U[1] * ca + V[1] * sa, U[2] * ca + V[2] * sa];
        let x = c[0] + d[0] * r, y = c[1] + d[1] * r, z = c[2] + d[2] * r;
        const o = capC || c;
        let rx = x - o[0], ry = y - o[1], rz = z - o[2];
        const rl = Math.hypot(rx, ry, rz) || 1;
        rx /= rl;
        ry /= rl;
        rz /= rl;
        const k2 = bump(x, y, z);
        x = o[0] + rx * rl * k2;
        y = o[1] + ry * rl * k2;
        z = o[2] + rz * rl * k2;
        add(x, y, z, -rx, -ry, -rz);
      }
      rings.push(base);
    };
    const capRings = (c, T, r, sign) => {
      const L = 6;
      for (let q = L - 1; q >= 1; q--) {
        const a = q / L * 1.5708, rr = r * Math.cos(a), off = r * Math.sin(a) * sign;
        ring([c[0] + T[0] * off, c[1] + T[1] * off, c[2] + T[2] * off], T, Math.max(rr, .02), true, c);
      }
    };
    /* start cap (rings from the pole toward the tube), the tube, the end cap */
    const P0 = [p[0].x, p[0].y, p[0].z], PL = p[p.length - 1], PE = [PL.x, PL.y, PL.z], TL = nrm(sub(PL, p[p.length - 2]));
    capRings(P0, T0, p[0].r, -1);
    for (let i = 0; i < C.length; i++) {
      const c = C[i], prev = C[Math.max(0, i - 1)], next = C[Math.min(C.length - 1, i + 1)], T = nrm([next.x - prev.x, next.y - prev.y, next.z - prev.z]);
      U = nrm(cr(T, cr(U, T)));
      ring([c.x, c.y, c.z], T, c.r, false, null);
    }
    {
      const caps = [];
      const L = 6;
      for (let q = 1; q < L; q++) {
        const a = q / L * 1.5708, rr = PL.r * Math.cos(a), off = PL.r * Math.sin(a);
        ring([PE[0] + TL[0] * off, PE[1] + TL[1] * off, PE[2] + TL[2] * off], TL, Math.max(rr, .02), true, PE);
      }
    }
    for (let q = 0; q + 1 < rings.length; q++) {
      const a = rings[q], b = rings[q + 1];
      for (let k = 0; k < NS; k++) {
        idx.push(a + k, b + k, a + k + 1, a + k + 1, b + k, b + k + 1);
      }
    }
    /* the two poles */
    const pole = (c, T, r, sign, rg, flip) => {
      const k2 = bump(c[0] + T[0] * r * sign, c[1] + T[1] * r * sign, c[2] + T[2] * r * sign), v = pos.length / 3;
      add(c[0] + T[0] * r * sign * k2, c[1] + T[1] * r * sign * k2, c[2] + T[2] * r * sign * k2, -T[0] * sign, -T[1] * sign, -T[2] * sign);
      for (let k = 0; k < NS; k++)
        flip ? idx.push(v, rg + k + 1, rg + k) : idx.push(v, rg + k, rg + k + 1);
    };
    pole(P0, T0, p[0].r, -1, rings[0], false);
    pole(PE, TL, PL.r, 1, rings[rings.length - 1], true);
    return this.mesh(new Float32Array(pos), new Float32Array(nor), new Uint32Array(idx));
  }
  mesh(pos, nor, idx) {
    const vao = gl.createVertexArray(), bufs = [];
    gl.bindVertexArray(vao);
    const add = (d, loc) => {
      const b = gl.createBuffer();
      bufs.push(b);
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 3, gl.FLOAT, false, 0, 0);
    };
    add(pos, 0);
    add(nor, 1);
    const ib = gl.createBuffer();
    bufs.push(ib);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    gl.bindVertexArray(quadVAO);
    return { vao, bufs, n: idx.length, tris: idx.length / 3 };
  }
  free(m) {
    gl.deleteVertexArray(m.vao);
    for (const b of m.bufs)
      gl.deleteBuffer(b);
  }
  /* ---------- drawing ---------- */
  prog(depth) {
    const G = this.G;
    if (depth)
      return G.p.caveD || (G.p.caveD = geProgram(GE_HEAD + `in vec3 vP,vN; out vec4 o; uniform sampler2D uT; uniform float uHoleS, uCvLip; ${GE_HOLE_HT}
      void main(){ if(vP.y>geHoleHT(vP.xz)+uCvLip) discard; o=vec4(0.); }`, GE_CAVE_VS));
    return G.p.cave || (G.p.cave = geProgram(GE_HEAD + `in vec3 vP,vN; layout(location=0) out vec4 o0; ${GE_COMMON} ${GE_CEL} uniform sampler2D uT; uniform float uHoleS, uCvLip; ${GE_HOLE_HT}
      float cvH(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
      float cvN(vec3 p){ vec3 i=floor(p), f=fract(p), u=f*f*(3.-2.*f); return mix(mix(mix(cvH(i),cvH(i+vec3(1,0,0)),u.x),mix(cvH(i+vec3(0,1,0)),cvH(i+vec3(1,1,0)),u.x),u.y),mix(mix(cvH(i+vec3(0,0,1)),cvH(i+vec3(1,0,1)),u.x),mix(cvH(i+vec3(0,1,1)),cvH(i+vec3(1,1,1)),u.x),u.y),u.z); }
      float cvF(vec3 p){ float s=0., a=.5; for(int i=0;i<4;i++){ s+=a*cvN(p); p=p*2.03+17.1; a*=.5; } return s; }
      void main(){ float hT=geHoleHT(vP.xz); if(vP.y>hT+uCvLip) discard;   /* CSG: the tube minus the open air */
        vec3 n=normalize(vN); if(!gl_FrontFacing&&dot(n,vP-uEye)>0.) n=-n;
        float f=cvF(vP*.9), st=cvN(vec3(vP.x*.35,vP.y*3.,vP.z*.35)); vec3 alb=vec3(.23,.2,.17)*(.65+.6*f)*(.85+.3*st);
        float e=.08, b0=cvF(vP*2.); vec3 gr=vec3(cvF((vP+vec3(e,0.,0.))*2.)-b0,cvF((vP+vec3(0.,e,0.))*2.)-b0,cvF((vP+vec3(0.,0.,e))*2.)-b0)/e; n=normalize(n-(gr-n*dot(gr,n))*.25);   /* rough rock */
        float cover=max(hT-vP.y,0.), occ=mix(.04,1.,exp(-cover*.22))*(.6+.4*smoothstep(-.6,.6,n.y));   /* and is less on the ceiling */   /* sky light fades with how deep under the surface a point is */
        alb=mix(alb,vec3(.12,.1,.08),smoothstep(.2,.9,1.-occ)*.5);   /* damp and darker deeper in */
        float dist=length(vP-uEye); vec3 V=(vP-uEye)/max(dist,1e-4); int ci; float sh=geShadow(vP,n,ci), nl=max(dot(n,uSunL),0.);
        vec3 c=alb*(uSunC*nl*sh+geSpot(vP,n)+mix(uAmbG,uAmbS,n.y*.5+.5)*occ); geGB(n,alb);
        if(uAnime>0.){ vec3 W=geCelWhite(uSunC,uAmbS,uSunL); c=mix(c,geCelBands(c,max(W.r,max(W.g,W.b)),5.),uAnime); }
        o0=vec4(geFog(c*uExp,V,dist),min(dist,4.9e4)); }`, GE_CAVE_VS));
  }
  draw(P, U, X, depth) {
    if (!this.on())
      return;
    const pr = this.prog(depth), G = this.G, lip = P.holeLip ?? .15;
    geUse(pr, depth ? { uVP: U.uVP, uT: G.T, uHoleS: 1 / this.R.terrain.size, uCvLip: lip, uBendR: 0 } : { ...U, uHoleS: 1 / this.R.terrain.size, uCvLip: lip });
    gl.disable(gl.CULL_FACE);
    let calls = 0;
    const pl = depth ? null : FXR.planes(U.uVP);
    for (const s of this.shapes) {
      if (!s.mesh)
        continue;
      if (pl) {
        const B = s.box;
        let out = false;
        for (const q of pl) {
          const px = q[0] > 0 ? B[2] : B[0], py = q[1] > 0 ? B[5] : B[4], pz = q[2] > 0 ? B[3] : B[1];
          if (q[0] * px + q[1] * py + q[2] * pz + q[3] < 0) {
            out = true;
            break;
          }
        }
        if (out)
          continue;
      }
      gl.bindVertexArray(s.mesh.vao);
      gl.drawElements(gl.TRIANGLES, s.mesh.n, gl.UNSIGNED_INT, 0);
      calls++;
    }
    gl.bindVertexArray(quadVAO);
    if (!depth)
      this.stat.calls = calls;
  }
  /* ---------- rock clipping (called for every static rock triangle while the rocks are merged) ---------- */
  rockPrep(r) {
    const R = typeof Rocks !== 'undefined' ? Rocks : null;
    if (!R || !R.list)
      return null;
    const P = this.P(), key = R.list;
    if (this._rp && this._rp.key === key && this._rp.ver === this.ver)
      return this._rp;
    const t0 = performance.now(), inner = rec => {
      const g = R.variants && R.variants[rec.kind] && R.variants[rec.kind][rec.v];
      if (!g)
        return 0;
      if (g.rin === undefined) {
        const cy = g.minY + g.height * .5;
        let m = 1e9;
        for (let q = 0; q < g.position.length; q += 3)
          m = Math.min(m, Math.hypot(g.position[q], g.position[q + 1] - cy, g.position[q + 2]));
        g.rin = m;
      }
      return g.rin * rec.size * .85;
    };
    const live = R.list.filter(q => !q.smashed && q.static), cell = 8, grid = new Map(), k = (i, j) => i * 73856093 ^ j * 19349663;
    for (const q of live) {
      q._rin = inner(q);
      q._rb = Math.hypot(q.hr / .8, q.vr);
      const i = Math.floor(q.x / cell), j = Math.floor(q.z / cell), kk = k(i, j);
      if (!grid.has(kk))
        grid.set(kk, []);
      grid.get(kk).push(q);
    }
    const ov = (P.rockOverlap || GE_ROCK_OVERLAP[1]) === GE_ROCK_OVERLAP[1], caves = this.on() && P.rockCaveClip !== false;
    for (const q of live) {
      q._nb = null;
      q._cv = null;
      if (ov) {
        const i = Math.floor(q.x / cell), j = Math.floor(q.z / cell);
        for (let b = -2; b <= 2; b++)
          for (let a = -2; a <= 2; a++) {
            const L = grid.get(k(i + a, j + b));
            if (!L)
              continue;
            for (const o of L) {
              if (o === q || o._rin < .05)
                continue;
              if (Math.hypot(o.x - q.x, o.cy - q.cy, o.z - q.z) < q._rb + o._rin)
                (q._nb || (q._nb = [])).push(o);
            }
          }
      }
      if (caves)
        for (const s of this.shapes) {
          const B = s.box;
          if (q.x + q._rb > B[0] && q.x - q._rb < B[2] && q.z + q._rb > B[1] && q.z - q._rb < B[3])
            (q._cv || (q._cv = [])).push(s);
        }
    }
    this.stat.rockCut = 0;
    this.stat.rockOverlapCut = 0;
    this.stat.rockPrepMs = +(performance.now() - t0).toFixed(1);
    this.stat.rockNear = live.filter(q => q._nb || q._cv).length;
    return this._rp = { key, ver: this.ver };
  }
  rockClip(r, pos, a, b, c) {
    if (!this.rockPrep(r) || (!r._nb && !r._cv))
      return false;
    const A = a * 3, B = b * 3, C = c * 3;
    if (r._nb)
      for (const o of r._nb) {
        const ins = q => {
          const dx = pos[q] - o.x, dy = pos[q + 1] - o.cy, dz = pos[q + 2] - o.z;
          return dx * dx + dy * dy + dz * dz < o._rin * o._rin;
        };
        if (ins(A) && ins(B) && ins(C)) {
          this.stat.rockOverlapCut++;
          return true;
        }
      }
    if (r._cv) {
      const G = this.G, ins = q => {
        const x = pos[q], y = pos[q + 1], z = pos[q + 2];
        if (y > this.R.terrain.heightAt(x, z))
          return false;
        for (const s of r._cv)
          if (this.sdShape(s, x, y, z) < -.05)
            return true;
        return false;
      };
      if (ins(A) && ins(B) && ins(C)) {
        this.stat.rockCut++;
        return true;
      }
    }
    return false;
  }
  /* ---------- making openings ---------- */
  slopeAt(x, z) {
    const G = this.G, e = 2, a = (this.R.terrain.heightAt(x + e, z) - this.R.terrain.heightAt(x - e, z)) / (2 * e), b = (this.R.terrain.heightAt(x, z + e) - this.R.terrain.heightAt(x, z - e)) / (2 * e);
    return [a, b, Math.hypot(a, b)];
  }
  /* a cave: from the steepest hillside near (x,z), straight into the hill, gently down, ending in a wider chamber */
  cave(x, z, o = {}) {
    const G = this.G, P = this.P();
    if (!this.R.terrain.heights)
      return null;
    if (P.holes === false)
      return { off: 'Holes and caves are off (setting)' };
    if (x == null || z == null || !isFinite(x) || !isFinite(z)) {
      const at = typeof Destruct !== 'undefined' ? Destruct.aim(12) : { x: 0, z: 0 };
      if (!at)
        return null;
      x = at.x;
      z = at.z;
    }
    const t0 = performance.now(), r = Math.max(1.2, +(o.r ?? P.caveR ?? 3.2) || 3.2), len = o.len ?? P.caveLen ?? 30, sea = this.R.water.seaBase ? 0 : -1e9, Hh = this.R.terrain.size * .5 - r * 4 - len;
    const wet = (px, pz) => G.waterAt && G.waterAt(px, pz) > this.R.terrain.heightAt(px, pz) + .03;
    let best = null;
    for (let rad = 0; rad <= 90 && !(best && best.s > .5 && best.s < 1.05); rad += 6) {
      const nk = rad ? Math.max(8, Math.round(rad / 2)) : 1;
      for (let k = 0; k < nk; k++) {
        const a = k / nk * 6.2832, px = x + Math.cos(a) * rad, pz = z + Math.sin(a) * rad;
        if (Math.abs(px) > Hh || Math.abs(pz) > Hh)
          continue;
        const h = this.R.terrain.heightAt(px, pz);
        if (h < sea + r + 1.5)
          continue;
        const [gx, gz, s] = this.slopeAt(px, pz);
        if (s < .3 || s > 1.4)
          continue; /* 17 to 55 degrees: on a cliff the opening would be a sliver of the height map */
        const ux = gx / s, uz = gz / s;
        if (wet(px, pz) || wet(px - ux * r * 2.5, pz - uz * r * 2.5) || wet(px - ux * r * 5, pz - uz * r * 5) || wet(px + ux * len * .5, pz + uz * len * .5))
          continue; /* not into a river bank or a lake shore */
        const ahead = this.R.terrain.heightAt(px + ux * len * .6, pz + uz * len * .6) - h, sc = 1 - Math.abs(s - .75) + Math.min(ahead / len, 1) * .6 - rad * .002;
        if (!best || sc > best.sc)
          best = { x: px, z: pz, ux, uz, s, sc, h };
      }
    }
    if (!best)
      return { made: false, why: 'no dry hillside steep enough within 90 m (slope over about 17 degrees, above the sea, away from water)' };
    const { ux, uz } = best, px = -uz, pz = ux, ey = best.h + r * .3, wig = (gpHash3(best.x, best.z, 5) - .5) * len * .25, floorMin = (this.R.water.seaBase ? 0 : -1e9) + .6;
    const pt = (f, side, dy, rr) => ({ x: best.x + ux * len * f + px * side, z: best.z + uz * len * f + pz * side, y: Math.max(ey - dy, floorMin + rr), r: rr });
    const pts = [pt(-r * 1.4 / len, 0, 0, r), pt(0, 0, 0, r), pt(.35, wig * .5, len * .04, r * .95), pt(.7, wig, len * .08, r * 1.05), pt(1, wig * .6, len * .1, r * 1.75)];
    const s = this.add('cave', pts, { clear: { x: best.x, z: best.z, r: r * 1.9 } });
    if (!s)
      return null;
    return { made: true, kind: 'cave', mouth: [+best.x.toFixed(1), +ey.toFixed(1), +best.z.toFixed(1)], dir: [+ux.toFixed(2), +uz.toFixed(2)], slope: +best.s.toFixed(2), r, len,
      tris: s.mesh.tris, holeTexels: this.stat.boxTexels, ms: +(performance.now() - t0).toFixed(1), maskMs: this.stat.maskMs, meshMs: this.stat.meshMs };
  }
  /* a punch-through crater: an upright shaft under the crater's floor, with a rounded bottom */
  punch(x, z, r, o = {}) {
    const G = this.G, P = this.P();
    if (P.holes === false)
      return null;
    const rr = Math.max(1, r * (P.punchR ?? .45)), dep = o.punchDepth ?? P.punchDepth ?? 12;
    let lo = 1e9, hi = -1e9;
    for (let k = 0; k < 12; k++) {
      const a = k / 12 * 6.2832, h = this.R.terrain.heightAt(x + Math.cos(a) * rr, z + Math.sin(a) * rr);
      lo = Math.min(lo, h);
      hi = Math.max(hi, h);
    }
    lo = Math.min(lo, this.R.terrain.heightAt(x, z));
    hi = Math.max(hi, this.R.terrain.heightAt(x, z));
    const s = this.add('shaft', [{ x, y: hi + rr + 1, z, r: rr }, { x, y: lo - dep, z, r: rr }], { clear: false });
    return s ? { shaft: true, r: +rr.toFixed(2), depth: dep, tris: s.mesh.tris, holeTexels: this.stat.boxTexels, maskMs: this.stat.maskMs } : null;
  }
  report() {
    return { on: this.P().holes !== false, caves: this.shapes.filter(s => s.kind === 'cave').length, shafts: this.shapes.filter(s => s.kind === 'shaft').length, holeTexels: this.stat.holeTexels, maskRes: GE_HOLE_RES,
      shaderPoints: this.cvN, tris: this.shapes.reduce((a, s) => a + (s.mesh ? s.mesh.tris : 0), 0), calls: this.stat.calls, maskMs: this.stat.maskMs, meshMs: this.stat.meshMs, rockTrisCutInCaves: this.stat.rockCut, rockTrisCutOverlap: this.stat.rockOverlapCut, rocksNearCaveOrOverlap: this.stat.rockNear || 0, rockPrepMs: this.stat.rockPrepMs || 0 };
  }
  line() {
    const s = this.report();
    return `holes and caves: ${s.caves} caves, ${s.shafts} shafts · ${s.holeTexels} hole texels of ${GE_HOLE_RES}\u00b2 · ${s.tris} tube triangles in ${s.calls || 0} draws · rocks cut: ${s.rockTrisCutOverlap} hidden overlap, ${s.rockTrisCutInCaves} in caves (${s.rocksNearCaveOrOverlap} rocks checked) · mask ${s.maskMs} ms${s.on ? '' : ' (off)'}`;
  }
}
GameEngine.schema.Holes = { holes: { v: true, label: 'Holes and caves (openings in the ground)' }, caveR: [3.2, 1.5, 8, .1, 'Cave radius (m)'], caveLen: [30, 8, 80, 1, 'Cave length (m)'],
  holeLip: [.15, 0, 1, .05, 'Cave mouth lip (m)'], rockOverlap: { v: GE_ROCK_OVERLAP[1], options: GE_ROCK_OVERLAP, label: 'Rocks where they overlap' }, rockCaveClip: { v: true, label: 'Rocks clipped by caves' },
  _note: 'True openings: command cave carves a cave into the nearest hillside, punch (or Destructible terrain: Punch through) opens a shaft under a crater. The ground is cut by a hole mask, the cave is a tube drawn and collided where it is under the ground. Rocks inside a cave or hidden inside another rock are cut.' };
if (GameEngine.schema.Destructible)
  Object.assign(GameEngine.schema.Destructible, { craterPunch: { v: false, label: 'Punch through (craters open a hole into a shaft)' }, punchDepth: [12, 2, 60, 1, 'Punch-through: shaft depth (m)'], punchR: [.45, .2, .9, .01, 'Punch-through: shaft radius (\u00d7 crater radius)'] });
