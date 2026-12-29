/* =====================================================================
   Predator Engine · terrain · the ground cache (terrain/pe_ground_cache.js): class GroundCacheSystem (GroundCache). v206.  @after engine/terrain/pe_ground_cache_shared.js
   The ground near the camera blends up to five material layers, with their borders, normals and heights, for every pixel in every frame, though the ground itself does not change.
   Here that blend is done once per bit of ground and kept: five square rings of texture round the camera, each twice as wide as the one inside it (8 to 128 m from the middle to
   the edge). A bit of ground always lands on the same texel, so as the camera moves only the thin strips that come into reach are drawn; the rest is already there.
   A second, much smaller ground shader (GE_GCREAD) reads the finest ring that covers the pixel and does the rest as before: light, shadows, wetness, snow, prints, the swash, fog.
   Which ground   per block of the map (56 m): blocks the cache covers, and blocks so far off that the baked map (macroNear) has them alone, are drawn with the small shader; the others
      (cliffs close by, where a texture laid from above would stretch, or a ring that is not filled yet) with the full one, as before. The two look alike, so blocks can mix.
   Filling        at most `cacheFill` thousand texels a frame, outermost ring first. After a jump (goto) that takes a second or two; until a ring is there, and while the camera is too fast
      for it, the blocks that need it are drawn by the full shader. v221: only while the camera moves faster than 6 m/s (a car) does a coarser ring stand in (cacheFast): at that
      speed the difference cannot be seen, and the full shader was a third of the frame.
   Forgets        what terrainChanged() names (a box), or everything when the land, the mapping rules or the materials change: whenever the baked map is drawn again.
   Off by itself  while the tile size fades (zooming in and out), with a map view, glowing ground layers, the occlusion parallax of the high tiers, under water, or when memory runs low.
   Memory         size x size x 8 bytes x 5 rings, plus a third for the smaller copies: 2048 -> 223 MB, 1536 -> 126 MB, 1024 -> 56 MB.
   Settings (group Performance): groundCache, cacheSize, cacheFill. Command: groundcache. GroundCache.stats()
   ===================================================================== */
const GE_GCACHE_STEP = 16; /* the rings move in steps of this many texels */
class GroundCacheSystem extends PESystem {
  static key = 'groundCache';
  static needs = ['terrain', 'texcomp', 'player', 'planet'];
  static uses = ['memory', 'commands', 'water', 'emMat'];
  constructor() {
    super('terrain.groundCache', { label: 'Ground cache: the blended ground near the camera, kept', file: 'terrain/pe_ground_cache.js', groups: ['Performance'] });
    this.N = 0;
    this.tex = null;
    this.nrm = null;
    this.fbs = null;
    this.rings = [];
    this.on = false;
    this.why = '';
    this.sig = '';
    this.macN = -1;
    this.box = null;
    this.live = new Uint8Array(256);
    this.fast = new Uint8Array(256);
    this.steep = null;
    this.mask = new Uint8Array(256);
    this.drawn = 0;
    this.nLive = 0;
    this.nFast = 0;
    this.quiet = 0;
  }
  init(R) {
    this.R = R;
    const S = this;
    if (typeof geTerrainFs === 'function' && typeof GE_TVS !== 'undefined') { /* the ground's own shader (terrain/shaders.js); without it there is nothing to cache */
      this.pB = geProgramLater(geTerrainFs('#define GE_GCBAKE 1\n#undef GE_GBUF\n#undef GE_EMIT\n#undef GE_GEM\n#undef GE_FIELD\n#undef GE_FFTSEA\n#undef GE_PRINTS\n'), GE_TVS, 'ground cache, filling');
      this.pR = geProgramLater(geTerrainFs('#define GE_GCREAD 1\n'), GE_TVS, 'ground from the cache');
      this.pR._vsOnly = 1; /* the height texture is read by its vertex shader alone, which has a limit of its own */
    }
    Predator.define({ passGroundCache(X) {
        S.frame(X);
      } });
    Predator.pass({ fn: 'passGroundCache', sys: this.name, label: 'ground cache', reads: 'P U eye cam fin', makes: '', at: 60.5 });
    if (R.commands)
      R.commands.on('groundcache', () => this.stats(), 'groundcache: rings, how full, which blocks use it');
  }
  free() {
    for (const t of [this.tex, this.nrm])
      if (t)
        gl.deleteTexture(t);
    for (const f of this.fbs || [])
      gl.deleteFramebuffer(f);
    this.tex = this.nrm = this.fbs = null;
    this.N = 0;
    this.rings = [];
  }
  make(N) {
    this.free();
    const lv = Math.log2(N) % 1 ? Math.floor(Math.log2(N / 3)) + 1 : Math.log2(N) - 2, ax = gl.getExtension('EXT_texture_filter_anisotropic'), arr = n => {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, t);
      gl.texStorage3D(gl.TEXTURE_2D_ARRAY, Math.min(lv, 6), gl.RGBA8, n, n, GE_GCACHE_RINGS);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.REPEAT);
      if (ax)
        gl.texParameterf(gl.TEXTURE_2D_ARRAY, ax.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(ax.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, null);
      return t;
    };
    this.tex = arr(N);
    this.nrm = arr(N);
    this.lv = Math.min(lv, 6);
    this.fbs = [];
    this.fr = gl.createFramebuffer();
    this.N = N;
    this.rings = Array.from({ length: GE_GCACHE_RINGS }, (_, k) => {
      const fb = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, this.tex, 0, k);
      gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, this.nrm, 0, k);
      gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
      this.fbs.push(fb);
      return { k, fb, half: 8 * 2 ** k, cx: 0, cz: 0, todo: [], ok: false, set: false };
    });
    this.fbs.push(this.fr);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  /* v212: what only depends on the land, at the height map's own size, so reading it between texels gives what the eight reads it stands for gave. Layer 0: height, sea flag, height
     differences left - right and back - front; layer 1: the wide shade (hollows), two slow noises of the colour drift */
  still(U) {
    const N = GE_N, A = gl.TEXTURE_2D_ARRAY, p = this.pS || (this.pS = geProgram(GE_HEAD + `layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; uniform sampler2D uT; uniform float uS; uniform int uN; ${GE_NOISE_T}   /* the same noise as the ground's own shader has now (from a texture, or worked out), or the patches would not meet those of the blocks drawn in full */
      float h(ivec2 q){ return texelFetch(uT,clamp(q,ivec2(0),ivec2(uN-1)),0).r; }
      void main(){ ivec2 c=ivec2(gl_FragCoord.xy); vec4 t=texelFetch(uT,c,0); vec2 x=((vec2(c)+.5)/float(uN)-.5)*uS; float cell=uS/float(uN);
        o0=vec4(t.r,t.a,h(c-ivec2(1,0))-h(c+ivec2(1,0)),h(c-ivec2(0,1))-h(c+ivec2(0,1)));
        o1=vec4(1.-((h(c-ivec2(3,0))+h(c+ivec2(3,0))+h(c-ivec2(0,3))+h(c+ivec2(0,3)))*.25-t.r)/(cell*3.)*1.5,noise(vec3(x*.0032,7.1))*.65+noise(vec3(x*.013,3.3))*.35,noise(vec3(x*.0021,11.7)),0.); }`));
    if (!this.st) {
      this.st = gl.createTexture();
      gl.bindTexture(A, this.st);
      gl.texStorage3D(A, 1, FULL.internal, N, N, 2); /* the height texture's own format */
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]])
        gl.texParameteri(A, k, v);
      this.stF = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.stF);
      gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, this.st, 0, 0);
      gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, this.st, 0, 1);
      gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
      gl.bindTexture(A, null);
    }
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);
    geUse(p, { uT: U.uT, uS: U.uS, uN: U.uN, uNz: U.uNz });
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.stF);
    gl.viewport(0, 0, N, N);
    gl.bindVertexArray(quadVAO);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.stN = this.R.core.frameN;
    this.stS = U.uS;
    this.stV = GE_VF;
  }
  /* everything to be drawn again */
  forget() {
    const t = this.R.core.time; /* again within 3 s: the land is still changing (a season, a slider), so wait for it to come to rest */
    this.stN = null;
    this.hold = t - (this.lastForget ?? -99) < 3 ? t + 1.5 : t;
    this.lastForget = t;
    for (const r of this.rings) {
      r.set = r.ok = false;
      r.todo.length = 0;
    }
  }
  /* why the cache cannot be used now, or '' */
  not(P, X) {
    const T = this.R.terrain, U = X.U, W = this.R.water, C = this.R.texcomp, M = this.R.memory, E = this.R.emMat;
    if (P.groundCache === 'Off')
      return 'off';
    if (!this.pB)
      return 'no ground shader';
    if (!X.fin || P.onTerrain === false || !X.geoOn)
      return 'no ground, or a map view';
    if (P.groundCache !== 'On' && (U.uPom > 0 || P.groundPom === 'Occlusion (near)'))
      return 'the occlusion parallax of this tier needs the layers themselves';
    if (!T.mac || !T.mac.ok || !U.uMacD || U.uMacD[2] < .5)
      return 'no baked ground map yet';
    if (!C.matT || this.R.core.time - (C.texBusyT ?? -99) < .5)
      return 'the ground textures are being made';
    if (U.uTS[2] !== 0)
      return 'the tile size is fading';
    if (W.uw && W.uw.under && P.cacheUnder === false)
      return 'under water';
    if (E && E.on && E.on.ground)
      return 'glowing ground layers';
    if (M && M.tight && M.tight())
      return 'memory runs low';
    return '';
  }
  frame(X) {
    const P = X.P, U = X.U, T = this.R.terrain, w = this.not(P, X);
    this.on = false;
    this.why = w;
    if (w) {
      this.quiet++;
      if (this.tex && (w === 'off' || w === 'memory runs low' || this.quiet > 1800))
        this.free();
      return;
    }
    this.quiet = 0;
    const a = geReady(this.pB), b = geReady(this.pR);
    if (!a || !b) {
      this.why = 'its shaders are being built';
      return;
    }
    const N = +P.cacheSize || 1536;
    if (N !== this.N)
      this.make(N);
    /* the land, the rules or the materials changed: the baked map says so by being drawn again (all of it, or a box) */
    const sig = [U.uTS[0], T.genN, T.size, P.groundPar, this.R.texcomp.matT && this.R.texcomp.matT.__n].join('|');
    if (sig !== this.sig || T.macN !== this.macN) {
      this.sig = sig;
      this.macN = T.macN;
      this.steep = null;
      this.forget();
    }
    if (T.macBoxN !== this.macBoxN) {
      this.macBoxN = T.macBoxN;
      this.steep = null;
      this.forget(); /* the box itself is not kept: a change to the land is rare, and a second of filling is not seen */
    }
    if (this.stN == null || this.stS !== U.uS || this.stV !== GE_VF || this.R.core.frameN - this.stN > 60 || this.R.core.frameN < this.stN)
      this.still(U); /* and once a second, should the land have changed in a way nobody told */
    this.follow(X.eye, X.cam, X);
    if (this.R.core.time >= (this.hold || 0) || this.R.core.time < (this.lastForget || 0))
      this.fill(X, P);
    else
      this.drawn = 0;
    this.on = true;
  }
  /* each ring's window moved to the camera, in steps; what comes into it is put on its list */
  follow(e, cam, X) {
    const N = this.N, m = this.R.core.lastDt || .016, L = this.eye0 || (this.eye0 = e.slice()), v = Math.hypot(e[0] - L[0], e[2] - L[2]) / Math.max(m, .004);
    this.eye0 = e.slice();
    this.v = v;
    const jump = v * m > 60; /* v221: after a cut the speed from before it goes on (a car filmed from another side); v211: a cut (goto, a new camera) is not speed: counted as such, it kept the rings empty for two seconds after it, and the full shader drew everything meanwhile */
    /* the nearest ground in view: along the bottom edge of the picture (and its corners' height), stepped over the height map */
    const T = this.R.terrain, z = X.zoom || 1, f = cam.f, u = cam.u, hx = Math.hypot(f[0], f[2]) || 1, fx = f[0] / hx, fz = f[2] / hx, D = [f[0] * z - u[0], f[1] * z - u[1], f[2] * z - u[2]], dl = Math.hypot(D[0], D[1], D[2]);
    let near = 1e9;
    for (let t = 1; t < 260; t *= 1.25) {
      const x = e[0] + D[0] / dl * t, y = e[1] + D[1] / dl * t, q = e[2] + D[2] / dl * t;
      if (y <= Math.max(T.heightAt(x, q), -2)) {
        near = t;
        break;
      }
    }
    const under = Math.max(e[1] - T.heightAt(e[0], e[2]), 0), d0 = Math.min(near, Math.max(under, 1)), px1 = 2 / (z * (X.h || 800)), ahead = Math.hypot(D[0], D[2]) / dl * Math.min(near, 200); /* d0: how near the nearest ground can be; px1: a pixel's width 1 m away; ahead: how far out, level, the picture's bottom meets the ground */
    this.near = d0;
    this.ah = this.ah === undefined || Math.abs(this.ah - ahead) > 60 ? ahead : this.ah + (ahead - this.ah) * Math.min(1, m * 3); /* eased: the ground at the picture's bottom can jump from a near bank to a far field */
    this.sp = jump ? (X.P.cacheFast !== false ? this.sp || 0 : 0) : v > (this.sp || 0) ? v : (this.sp || 0) + (v - (this.sp || 0)) * Math.min(1, m * 2);
    const most = (X.w || 645) * (X.h || 1229) * .2, ah = this.ah; /* a ring may cost up to a fifth of the screen's pixels a frame to keep up; the full shader costs more than that */
    const move = (jump ? this.sp : v) > 6 && X.P.cacheFast !== false; /* v221: over 6 m/s a finer ring that is not there yet is stood in for by the next one, until it is */
    for (const r of this.rings) {
      if (r.ok)
        r.slow = false;
      else if (move)
        r.slow = true;
      const px = r.half * 2 / N, q = px * GE_GCACHE_STEP;
      const h = r.half, sh = Math.min(Math.max(0, ah - h * .35) * 1.2, ah + h * .5), cx = Math.round((e[0] + fx * sh) / q) * q, cz = Math.round((e[2] + fz * sh) / q) * q;
      r.want = px >= d0 * px1 * .75 || r.k === GE_GCACHE_RINGS - 1; /* the next ring is as fine as a pixel from here: this one is not needed */
      if (!r.want || this.sp * m * 1.3 / px * N > most * (r.set ? 1 : r.slow ? .4 : .7)) { /* or the camera is too fast for it to keep up: the blocks it would serve are drawn in full, as before (v221, cacheFast: from the next ring; begun again only well below that speed, or a car filled it in every bend and threw it away on the straight) */
        r.slow = r.want && move; /* v221 */
        r.ok = r.set = false;
        r.cx = cx;
        r.cz = cz;
        r.todo.length = 0;
        continue;
      }
      if (!r.set || Math.abs(cx - r.cx) >= h * .4 || Math.abs(cz - r.cz) >= h * .4 || (Math.abs(cx - r.cx) + Math.abs(cz - r.cz)) / px * N > most * 2) { /* new, or a long way: all of it again, a part a frame, while the next ring stands in */
        r.cx = cx;
        r.cz = cz;
        r.set = true;
        r.ok = false;
        r.todo = [];
        const s = h / 4;
        for (let j = 0; j < 8; j++)
          for (let i = 0; i < 8; i++)
            r.todo.push([cx - h + i * s, cz - h + j * s, cx - h + (i + 1) * s, cz - h + (j + 1) * s]);
        r.todo.sort((a, b) => Math.hypot((b[0] + b[2]) / 2 - e[0], (b[1] + b[3]) / 2 - e[2]) - Math.hypot((a[0] + a[2]) / 2 - e[0], (a[1] + a[3]) / 2 - e[2])); /* the nearest last: taken from the end */
        continue;
      }
      if (cx !== r.cx) {
        const a = cx > r.cx;
        r.todo.unshift([a ? r.cx + h : cx - h, r.cz - h, a ? cx + h : r.cx - h, r.cz + h]);
        r.cx = cx;
      }
      if (cz !== r.cz) {
        const a = cz > r.cz;
        r.todo.unshift([r.cx - h, a ? r.cz + h : cz - h, r.cx + h, a ? cz + h : r.cz - h]);
        r.cz = cz;
      }
    }
  }
  /* draw what is on the lists, the widest ring first: it is the one everything else falls back on */
  fill(X, P) {
    let left = (P.cacheFill || 160) * 1000, any = false;
    this.drawn = 0;
    for (let k = GE_GCACHE_RINGS - 1; k >= 0; k--) {
      const r = this.rings[k], px = r.half * 2 / this.N;
      if (!r.set)
        continue;
      const strips = r.ok; /* strips of a ring in use have to be done this frame, whatever they cost */
      const done = [];
      while (r.todo.length && (strips || left > 0)) {
        const b = r.todo.pop(), x0 = Math.max(b[0], r.cx - r.half), x1 = Math.min(b[2], r.cx + r.half), z0 = Math.max(b[1], r.cz - r.half), z1 = Math.min(b[3], r.cz + r.half); /* the window may have moved on since */
        if (x1 - x0 < px * .5 || z1 - z0 < px * .5)
          continue;
        if (!any) {
          any = true;
          this.begin(X);
        }
        const n = this.patch(r, x0, z0, x1, z1);
        left -= n;
        this.drawn += n;
        done.push([x0, z0, x1, z1]);
      }
      if (done.length)
        this.shrink(r, done);
      r.ok = r.todo.length === 0;
    }
    if (any)
      this.end();
  }
  begin(X) {
    const p = this.pB, U = X.U;
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);
    gl.colorMask(true, true, true, true);
    geUse(p, { ...U, uEye: [0, 3e4, 0], uMacD: [0, 1, 0], uClip: { i: 0 }, uView: { i: 0 }, uBake: { i: 0 }, uPom: 0, uPar: 0, uStride: { i: 1 }, uBendR: 0, uFar: 1, uUnder: 0, uBedK: 0, uBL: { u4: ZBL }, uLodD: 1e3 });
    this.mats(p);
    gl.enable(gl.SCISSOR_TEST);
  }
  mats(p) {
    const C = this.R.texcomp;
    if (p.u.uMat != null) {
      gl.activeTexture(gl.TEXTURE14);
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, C.matT);
      gl.uniform1i(p.u.uMat, 14);
    }
    if (p.u.uMat2 != null) {
      gl.activeTexture(gl.TEXTURE13);
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, C.matT2);
      gl.uniform1i(p.u.uMat2, 13);
    }
    gl.activeTexture(gl.TEXTURE0);
    gl.bindVertexArray(emptyVAO);
  }
  /* one box of the world into ring r; it may cross the texture's edge, where it carries on at the other side */
  patch(r, x0, z0, x1, z1) {
    const N = this.N, W = r.half * 2, S = this.R.terrain.size, T = this.R.terrain, M = this.mask;
    let n = 0;
    gl.bindFramebuffer(gl.FRAMEBUFFER, r.fb);
    gl.viewport(0, 0, N, N);
    for (let a = Math.floor(x0 / W + 1e-6); a * W < x1 - 1e-6; a++)
      for (let c = Math.floor(z0 / W + 1e-6); c * W < z1 - 1e-6; c++) {
        const ax = Math.max(x0, a * W), bx = Math.min(x1, (a + 1) * W), az = Math.max(z0, c * W), bz = Math.min(z1, (c + 1) * W);
        const i0 = Math.max(0, Math.round((ax / W - a) * N)), i1 = Math.min(N, Math.round((bx / W - a) * N)), j0 = Math.max(0, Math.round((az / W - c) * N)), j1 = Math.min(N, Math.round((bz / W - c) * N));
        if (i1 <= i0 || j1 <= j0)
          continue;
        gl.scissor(i0, j0, i1 - i0, j1 - j0);
        n += (i1 - i0) * (j1 - j0);
        /* straight down: world x, z -> the texture's square number (a, c) */
        gl.uniformMatrix4fv(this.pB.u.uVP, false, new Float32Array([2 / W, 0, 0, 0, 0, 0, -1e-5, 0, 0, 2 / W, 0, 0, -2 * a - 1, -2 * c - 1, 0, 1]));
        if (this.pB.u.__c)
          this.pB.u.__c.uVP = null;
        /* the blocks under it: their grid points sit half a cell in, so a block begins 1/32 of its width late */
        const g = v => Math.max(0, Math.min(15, Math.floor((v / S + .5) * 16 - .04))), gx0 = g(ax), gx1 = Math.max(gx0, Math.min(15, Math.floor((bx / S + .5) * 16 + .02))), gz0 = g(az), gz1 = Math.max(gz0, Math.min(15, Math.floor((bz / S + .5) * 16 + .02)));
        M.fill(0);
        for (let z = gz0; z <= gz1; z++)
          M.fill(1, z * 16 + gx0, z * 16 + gx1 + 1);
        this.R.player.gridDraw(1, M);
      }
    return n;
  }
  end() {
    gl.disable(gl.SCISSOR_TEST);
    gl.bindVertexArray(quadVAO);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  /* the smaller copies of what was just drawn, level by level, each from the one before (generateMipmap would redo the whole texture, every ring of it) */
  shrink(r, done) {
    const p = this.pM || (this.pM = geProgram(GE_HEAD + `layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; uniform highp sampler2DArray uA,uB; uniform int uK;
      void main(){ ivec2 q=ivec2(gl_FragCoord.xy)*2; o0=(texelFetch(uA,ivec3(q,uK),0)+texelFetch(uA,ivec3(q+ivec2(1,0),uK),0)+texelFetch(uA,ivec3(q+ivec2(0,1),uK),0)+texelFetch(uA,ivec3(q+1,uK),0))*.25;
        o1=(texelFetch(uB,ivec3(q,uK),0)+texelFetch(uB,ivec3(q+ivec2(1,0),uK),0)+texelFetch(uB,ivec3(q+ivec2(0,1),uK),0)+texelFetch(uB,ivec3(q+1,uK),0))*.25; }`)), A = gl.TEXTURE_2D_ARRAY, W = r.half * 2;
    geUse(p, { uK: { i: r.k } });
    gl.activeTexture(gl.TEXTURE14);
    gl.bindTexture(A, this.tex);
    gl.uniform1i(p.u.uA, 14);
    gl.activeTexture(gl.TEXTURE13);
    gl.bindTexture(A, this.nrm);
    gl.uniform1i(p.u.uB, 13);
    gl.bindVertexArray(quadVAO);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fr);
    const range = (b, m) => {
      for (const u of [gl.TEXTURE14, gl.TEXTURE13]) {
        gl.activeTexture(u);
        gl.texParameteri(A, gl.TEXTURE_BASE_LEVEL, b);
        gl.texParameteri(A, gl.TEXTURE_MAX_LEVEL, m);
      }
    };
    for (let l = 1; l < this.lv; l++) {
      const n = this.N >> l, f = n / W;
      range(l - 1, l - 1);
      gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, this.tex, l, r.k);
      gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, this.nrm, l, r.k);
      gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
      gl.viewport(0, 0, n, n);
      for (const b of done) {
        const i0 = Math.floor(b[0] * f + 1e-4), i1 = Math.ceil(b[2] * f - 1e-4), j0 = Math.floor(b[1] * f + 1e-4), j1 = Math.ceil(b[3] * f - 1e-4), m = v => (v % n + n) % n;
        for (let x = i0; x < i1;) {
          const u = m(x), w = Math.min(i1 - x, n - u);
          for (let y = j0; y < j1;) {
            const v = m(y), h = Math.min(j1 - y, n - v);
            gl.scissor(u, v, w, h);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
            y += h;
          }
          x += w;
        }
      }
    }
    range(0, this.lv - 1);
    gl.activeTexture(gl.TEXTURE0);
    /* back to filling */
    geUse(this.pB, {});
    this.mats(this.pB);
  }
  /* blocks with cliffs in them */
  cliffs() {
    const N = GE_N, H = this.R.terrain.heights, S = this.R.terrain.size, d = S / N, M = this.steep = new Uint8Array(256);
    for (let c = 0; c < 256; c++) {
      const bx = (c & 15) * 16, bz = (c >> 4) * 16;
      let n = 0;
      for (let j = bz; j < Math.min(N - 1, bz + 16); j++)
        for (let i = bx; i < Math.min(N - 1, bx + 16); i++) {
          const k = j * N + i, x = (H[k + 1] - H[k]) / d, z = (H[k + N] - H[k]) / d;
          if (x * x + z * z > 1.5)
            n++;
        }
      M[c] = n > 1 ? 1 : 0;
    }
  }
  /* for the shader pre-warm (renderer/pe_prewarm.js): out of the way for one drawing, so the full shader does it. Gives back what it was */
  small() {
    return this.pR;
  }
  aside(on) {
    const was = this.on;
    this.on = on;
    return was;
  }
  /* the ground of this frame (or of the mirror): the blocks the cache serves with the small shader, the rest with the full one, whose uniforms are set already */
  draw(U, vis, stride, own, LV) {
    if (!this.on)
      return 0;
    const T = this.R.terrain, B = T.bk.B, e = U.uEye, R = this.rings[GE_GCACHE_RINGS - 1], far = U.uMacD[1], L = this.live, F = this.fast, G = this.R.player;
    if (!this.steep)
      this.cliffs();
    const C = this.cutB || (this.cutB = new Uint8Array(256)), cut = state.game_engine.fx.cacheCliffs !== false, tp = this.R.core.programs.terrain;
    let nl = 0, nf = 0, nc = 0, t = 0;
    for (let c = 0; c < 256; c++) {
      L[c] = F[c] = C[c] = 0;
      if (!vis[c])
        continue;
      const o = c * 6, dx = Math.max(B[o] - e[0], 0, e[0] - B[o + 3]), dy = Math.max(B[o + 1] - e[1], 0, e[1] - B[o + 4]), dz = Math.max(B[o + 2] - e[2], 0, e[2] - B[o + 5]), d = Math.hypot(dx, dy, dz);
      if (d > far) {
        F[c] = 1; /* the baked map alone */
        nf++;
        continue;
      }
      const lim = R.half * .95, x = c & 15, z = c >> 4, S = T.size, x0 = (x / 16 - .5) * S, z0 = (z / 16 - .5) * S, w = S / 16, rim = x === 0 || x === 15 || z === 0 || z === 15;
      /* the part of the block that needs more than the baked map lies within `far` of the eye */
      const in1 = Math.max(x0, e[0] - far) >= R.cx - lim && Math.min(x0 + w, e[0] + far) <= R.cx + lim && Math.max(z0, e[2] - far) >= R.cz - lim && Math.min(z0 + w, e[2] + far) <= R.cz + lim;
      let wait = !R.ok;
      for (const r of this.rings)
        if (r.want && !r.ok && !r.slow && x0 < r.cx + r.half && x0 + w > r.cx - r.half && z0 < r.cz + r.half && z0 + w > r.cz - r.half)
          wait = true; /* a ring this block needs is not there yet: the full shader, not a coarser ring */
      const cliff = this.steep[c] && d < 60;
      if (wait || rim || !in1 || (cliff && !cut)) {
        L[c] = 1;
        nl++;
      }
      else {
        nf++;
        if (cliff) {
          C[c] = 1; /* v211: what is not steep of it from the cache, its cliffs alone with the full shader (it was the whole 56 m block) */
          nc++;
        }
        else
          F[c] = 1;
      }
    }
    this.nCut = nc;
    this.nLive = nl;
    this.nFast = nf;
    if (nl)
      t += G.gridDraw(stride, L, false, own ? this.R.core.programs.terrain : null, LV);
    if (nf) {
      const p = this.pR, r = [];
      for (const q of this.rings)
        r.push(q.cx, q.cz, q.half, q.ok ? 1 : 0);
      geUse(p, { ...U, uGcR: { v4: new Float32Array(r) }, uGcP: [U.uPar ?? 0, U.uLodD], uGcCut: 0 });
      this.mats(p);
      gl.activeTexture(gl.TEXTURE25);
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.tex);
      gl.uniform1i(p.u.uGc, 25);
      gl.activeTexture(gl.TEXTURE26);
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.nrm);
      gl.uniform1i(p.u.uGn, 26);
      gl.activeTexture(gl.TEXTURE23);
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.st);
      gl.uniform1i(p.u.uGcS, 23);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindVertexArray(emptyVAO);
      t += G.gridDraw(stride, F, false, own ? p : null, LV);
      if (nc) {
        gl.uniform1f(p.u.uGcCut, 2); /* the two overlap a little, so no pixel falls between them */
        if (p.u.__c)
          p.u.__c.uGcCut = 2;
        t += G.gridDraw(stride, C, false, own ? p : null, LV);
        geUse(tp, { ...U, uGcCut: 1 });
        this.mats(tp);
        t += G.gridDraw(stride, C, false, own ? tp : null, LV);
        geUse(tp, { uGcCut: 0 });
      }
    }
    return t;
  }
  stats() {
    return { on: this.on, why: this.why, size: this.N, MB: Math.round(this.N * this.N * 8 * GE_GCACHE_RINGS * 1.33 / 1048576), rings: this.rings.map(r => ({ metres: r.half * 2, ready: r.ok, waiting: r.todo.length, idle: !r.want })), drawnTexels: this.drawn, blocksFromCache: this.nFast, blocksInFull: this.nLive };
  }
  line() {
    return this.on ? `ground cache: ${this.nFast} blocks from it, ${this.nLive} in full; ${GE_GCACHE_RINGS} rings of ${this.N} (${this.stats().MB} MB), ${Math.round(this.drawn / 1000)}k texels drawn this frame` : 'ground cache: not in use (' + this.why + ')';
  }
}
Predator.auto(GroundCacheSystem, 'GroundCache');
GameEngine.schema.Performance = Object.assign(GameEngine.schema.Performance || {}, { groundCache: { v: 'Auto (where the tier has no occlusion parallax)', options: ['Off', 'Auto (where the tier has no occlusion parallax)', 'On'], label: 'Ground cache: blend the near ground\u2019s layers once and keep them (off = for every pixel of every frame)' },
  cacheSize: { v: '1536', options: ['1024', '1536', '2048'], label: 'Ground cache: texels across each ring (56, 126 or 223 MB)', when: P => P.groundCache !== 'Off' },
  cacheCliffs: { v: true, label: 'Ground cache: near cliffs drawn in full only where it is steep (off = the whole block round them)', when: P => P.groundCache !== 'Off' },
  cacheFast: { v: true, label: 'Ground cache: while the camera moves quickly (over 6 m/s) the next ring stands in for the finest ones (off = the full ground shader there)', when: P => P.groundCache !== 'Off' },
  cacheUnder: { v: true, label: 'Ground cache: also while the camera is under water', when: P => P.groundCache !== 'Off' },
  cacheFill: { v: 120, min: 40, max: 1000, step: 20, label: 'Ground cache: thousand texels filled a frame after a jump', when: P => P.groundCache !== 'Off' } });
