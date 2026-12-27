/* =====================================================================
   Predator Engine · renderer · what is hidden is not drawn (renderer/pe_hidden.js): class HiddenSystem (Hidden). v193.
   After the solid world is drawn, the distance of every pixel (the scene's alpha) is reduced on the GPU to a small picture that keeps the farthest distance in each
   tile, and that is read back without waiting (a pixel buffer and a fence; it arrives a frame or two later). On the CPU it becomes a pyramid, each level the farthest of
   four. A box is hidden when every tile it could cover is nearer than the box's nearest point: hills, towns, cave walls, rocks and trees all hide what is behind them.
   What asks     the 256 ground blocks (Hidden.blocks, from terrain/play.js bucketsVis): a hidden block's ground, water and plants are not drawn. Shadows are not
                 affected: what is hidden still casts. The older test in vegetation (vegOcc: the line of sight over the height map) stays, for plants behind hills.
                 Any system can ask: Hidden.box(x0,y0,z0,x1,y1,z1) -> true when it is certainly out of sight.
   On the safe side: the answer is about a picture one to three frames old, so a box is tested against more tiles the more the camera has moved since
                 (as if something 4 m away had been the thing in front), has to be hidden in two pictures running, and is taken as visible when part of it was outside
                 that picture, after a cut, when the ground or the world changed, when the planet is seen from so far that the painted copy is drawn, and with the camera under water.
   Also ask      the static rocks' and sea stacks' blocks in the main view (renderer/chunks_shared.js, Hidden.ask).
   Cloud          v205: thick cloud hides too. Where the cloud laid over a pixel lets nothing through (less than 1/600), the pixel counts as no farther than the place where the
                 final pass has it fully in front (the same sums as there, renderer/shaders.js): inside or above a cloud the land and water behind it are not drawn. Setting hideCloud.
   Settings (group Performance): hideOcc on or off. Hidden.stats(), a line in the Report, command: hidden.
   Cost: one small pass (64 tiles across) every other frame or so, and a short CPU test of the blocks in view.
   WebGPU only: the GPU testing objects against this pyramid and issuing the draws itself (indirect draws); WebGL2 has none, so the CPU decides.
   ===================================================================== */
class HiddenSystem extends PESystem {
  static key = 'hidden';
  static needs = ['terrain', 'water'];
  static uses = ['commands'];
  constructor() {
    super('renderer.hidden', { label: 'Hidden: what is behind something is not drawn', file: 'renderer/pe_hidden.js', groups: ['Performance'] });
    this.W = 64;
    this.H = 0;
    this.lv = null; /* the pyramid: lv[0] = tiles, each next level half the size */
    this.cam = null; /* the camera of the picture the pyramid was made from */
    this.wait = null; /* a picture on its way */
    this.tgt = null;
    this.pbo = null;
    this.prog = null;
    this.data = null;
    this.fresh = false;
    this.thick = false;
    this.was = new Uint8Array(256);
    this.now = new Uint8Array(256);
    this.nHid = 0;
    this.nAsk = 0;
    this.pics = 0;
    this.sig = '';
    this.move = 0;
    this.turn = 0;
  }
  isOn(P) {
    return P.hideOcc !== false;
  }
  init(R) {
    this.R = R;
    const S = this;
    Predator.define({ passHidden(X) {
        S.shoot(X);
      } });
    Predator.pass({ fn: 'passHidden', sys: this.name, label: 'hidden: the farthest distance in each tile', reads: 'P g geoOn geoK VP eye cam zoom w h', makes: '', at: 104.8 });
    if (R.commands)
      R.commands.on('hidden', () => this.stats(), 'hidden: ground blocks not drawn because something is in front of them');
  }
  drop() {
    this.lv = null;
    this.now.fill(2);
    this.was.fill(2);
    this.nHid = 0;
    if (this.wait)
      this.wait.old = true;
  }
  /* the pass: take the picture of the distances, if the last one has been read */
  shoot(X) {
    const { P, g, geoOn, geoK, VP, eye, w, h } = X, T = this.R.terrain, W = this.R.water;
    if (P.hideOcc === false || !geoOn || (geoK !== undefined && geoK < 1) || !g || !g.T || !g.T[0] || (W.uw && W.uw.under)) {
      if (this.lv || this.wait)
        this.drop();
      this.read();
      return;
    }
    const sig = [T.genN, T.terrainVer || 0, T.streamLim || 0].join('|');
    if (sig !== this.sig) {
      this.sig = sig;
      this.drop();
    }
    this.read();
    if (this.wait)
      return;
    const H = Math.max(4, Math.min(128, Math.round(this.W * h / w)));
    if (!this.tgt || this.tgt.h !== H) {
      if (this.tgt)
        this.tgt.dispose();
      this.tgt = fbo(this.W, H, { filter: gl.NEAREST });
      this.H = H;
      if (!this.pbo)
        this.pbo = gl.createBuffer();
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.pbo);
      gl.bufferData(gl.PIXEL_PACK_BUFFER, this.W * H * 16, gl.STREAM_READ);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      this.data = new Float32Array(this.W * H * 4);
    }
    /* every pixel of the tile is looked at: a gap one pixel wide keeps what is behind it in sight */
    const pr = this.prog || (this.prog = geProgram(`#version 300 es
      precision highp float; uniform sampler2D uS,uCl; uniform vec2 uN,uHSlab; uniform vec4 uHCl; uniform vec3 uHF,uHR,uHU; out vec4 o;
      /* where the final pass has the cloud layer fully in front of what is behind it (its t0, times 1.1 and 25 m), or 6e4 if this pixel's cloud lets light through. uHCl = on, planet radius, eye height, flat reach */
      float cloudAt(vec2 uv){ if(uHCl.x<.5||textureLod(uCl,uv,0.).a>.0016) return 6e4; vec2 s=uv*2.-1.; vec3 rd=normalize(uHF+uHR*s.x+uHU*s.y); float t0=0., y=uHCl.z;
        if(uHCl.y>0.){ float a=uHCl.y+y, b=a*rd.y; if(y<uHSlab.x){ float h=uHSlab.x; t0=-b+sqrt(max(b*b-(y-h)*(a+uHCl.y+h),0.)); } else if(y>uHSlab.y){ float h=uHSlab.y, q=b*b-(y-h)*(a+uHCl.y+h); t0=q>0.&&b<0.?-b-sqrt(q):6e4; } }
        else { if(y<uHSlab.x) t0=rd.y>1e-4?(uHSlab.x-y)/rd.y:6e4; else if(y>uHSlab.y) t0=rd.y<-1e-4?(uHSlab.y-y)/rd.y:6e4; if(t0>uHCl.w) t0=6e4; }
        return t0*1.1+30.; }
      void main(){ ivec2 R=textureSize(uS,0); vec2 c=floor(gl_FragCoord.xy); ivec2 a=ivec2(floor(c*vec2(R)/uN)), b=min(ivec2(ceil((c+1.)*vec2(R)/uN)),R); float m=0., cl=1.;
        for(int y=a.y;y<b.y;y++) for(int x=a.x;x<b.x;x++){ float d=texelFetch(uS,ivec2(x,y),0).a; d=d>0.?d:6e4; if(cl<.5&&d<=m) continue; float k=cloudAt((vec2(x,y)+.5)/vec2(R)); if(k>5.9e4) cl=0.; m=max(m,min(d,k)); }
        o=vec4(min(m,6e4),cl,0.,1.); }`));
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    const cs = P.hideCloud !== false && X.csR && X.volK > .999 && P.cloudRise, z = X.zoom, as = X.aspect, c = X.cam;
    pass(pr, { uS: g.T[0], uN: [this.W, H], uCl: { tex: cs ? CloudSurf.tHist[CloudSurf.hi] : FXR.refl.dummy2D().tex }, uHCl: [cs ? 1 : 0, X.cloudR || 0, eye[1], X.PN ? .6 * Math.max(6000, 4 * X.alt) : 3e4], uHSlab: [1340 / X.ck, 9340 / X.ck], uHF: c.f.map(v => v * z), uHR: c.r.map(v => v * as), uHU: c.u }, this.tgt);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.pbo);
    gl.readPixels(0, 0, this.W, H, gl.RGBA, gl.FLOAT, 0);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    this.wait = { sync: gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), H, n: 0, old: false, cam: { VP: Float64Array.from(VP), eye: eye.slice(), f: X.cam.f.slice(), zoom: X.zoom } };
    gl.flush();
    target(g);
  }
  read() {
    const Q = this.wait;
    if (!Q)
      return;
    const s = gl.clientWaitSync(Q.sync, 0, 0);
    if (s === gl.TIMEOUT_EXPIRED && ++Q.n < 60)
      return;
    gl.deleteSync(Q.sync);
    this.wait = null;
    if (Q.old || Q.H !== this.H || s === gl.WAIT_FAILED || s === gl.TIMEOUT_EXPIRED)
      return;
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.pbo);
    gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, this.data);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    const old = this.lv && this.lv[0].h === this.H ? this.lv : null, L = [];
    let w = this.W, h = this.H, a = old ? old[0].a : new Float32Array(w * h), thick = true;
    for (let i = 0; i < w * h; i++) {
      a[i] = this.data[i * 4];
      if (this.data[i * 4 + 1] < .5)
        thick = false;
    }
    this.thick = thick; /* nothing but solid cloud in the whole picture */
    L.push({ a, w, h });
    while (w > 1 || h > 1) {
      const W2 = Math.max(1, w + 1 >> 1), H2 = Math.max(1, h + 1 >> 1), b = old ? old[L.length].a : new Float32Array(W2 * H2);
      for (let y = 0; y < H2; y++)
        for (let x = 0; x < W2; x++) {
          const x0 = x * 2, y0 = y * 2, x1 = Math.min(w - 1, x0 + 1), y1 = Math.min(h - 1, y0 + 1);
          b[y * W2 + x] = Math.max(a[y0 * w + x0], a[y0 * w + x1], a[y1 * w + x0], a[y1 * w + x1]);
        }
      a = b;
      w = W2;
      h = H2;
      L.push({ a, w, h });
    }
    this.lv = L;
    this.cam = Q.cam;
    this.pics++;
    this.fresh = true;
  }
  /* how far the camera has gone since the picture (false: too far to say anything) */
  look() {
    const F = Predator.lastX, C = this.cam, e = F && F.eye || C.eye, f = F && F.cam ? F.cam.f : C.f;
    this.move = Math.hypot(e[0] - C.eye[0], e[1] - C.eye[1], e[2] - C.eye[2]);
    this.turn = Math.acos(Math.min(1, f[0] * C.f[0] + f[1] * C.f[1] + f[2] * C.f[2]));
    return this.move < (this.thick ? 25 : 3) && this.turn < .35 && (!F || Math.abs(F.zoom - C.zoom) < .02);
  }
  box(x0, y0, z0, x1, y1, z1) {
    if (!this.lv)
      return false;
    const { VP: M, eye: e, zoom } = this.cam, near = Math.hypot(Math.max(x0 - e[0], 0, e[0] - x1), Math.max(y0 - e[1], 0, e[1] - y1), Math.max(z0 - e[2], 0, e[2] - z1)) - this.move;
    if (near < 6)
      return false;
    let u0 = 9, v0 = 9, u1 = -9, v1 = -9;
    for (let c = 0; c < 8; c++) {
      const x = c & 1 ? x1 : x0, y = c & 2 ? y1 : y0, z = c & 4 ? z1 : z0, w = M[3] * x + M[7] * y + M[11] * z + M[15];
      if (w < 1)
        return false;
      const u = (M[0] * x + M[4] * y + M[8] * z + M[12]) / w, v = (M[1] * x + M[5] * y + M[9] * z + M[13]) / w;
      u0 = Math.min(u0, u);
      u1 = Math.max(u1, u);
      v0 = Math.min(v0, v);
      v1 = Math.max(v1, v);
    }
    if (this.turn > .004 && (u0 < -1 || u1 > 1 || v0 < -1 || v1 > 1))
      return false; /* part of it was outside the picture and may be in view now */
    const ex = this.move / 4 * zoom + .02; /* parallax against something 4 m from the eye, and a tile's rounding */
    u0 = Math.max(-1, u0 - ex);
    v0 = Math.max(-1, v0 - ex);
    u1 = Math.min(1, u1 + ex);
    v1 = Math.min(1, v1 + ex);
    if (u0 >= u1 || v0 >= v1)
      return false;
    const W = this.W, H = this.H;
    let L = 0, i0 = Math.floor((u0 * .5 + .5) * W), i1 = Math.min(W - 1, Math.floor((u1 * .5 + .5) * W)), j0 = Math.floor((v0 * .5 + .5) * H), j1 = Math.min(H - 1, Math.floor((v1 * .5 + .5) * H));
    while ((i1 - i0 > 7 || j1 - j0 > 7) && L < this.lv.length - 1) {
      L++;
      i0 >>= 1;
      i1 >>= 1;
      j0 >>= 1;
      j1 >>= 1;
    }
    const Q = this.lv[L], lim = near * .99;
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++)
        if (Q.a[j * Q.w + i] >= lim)
          return false;
    return true;
  }
  /* one box asked every frame by its owner, who keeps s={pic,a,b} for it: hidden once it was hidden in two pictures running */
  ask(s, x0, y0, z0, x1, y1, z1) {
    if (!this.lv || !this.look())
      return false;
    if (s.pic !== this.pics) {
      s.b = s.pic === this.pics - 1 ? s.a : 0;
      s.a = 1;
      s.pic = this.pics;
    }
    if (s.a)
      s.a = this.box(x0, y0, z0, x1, y1, z1) ? 1 : 0;
    return !!(s.a && s.b);
  }
  /* the ground blocks in view (vis: 256 flags, B: their boxes): the hidden ones are taken out */
  blocks(vis, B) {
    if (!this.lv)
      return 0;
    if (!this.look()) {
      this.drop();
      return 0;
    }
    if (this.fresh) { /* a new picture: ask again; hidden means hidden in this one and in the one before */
      this.fresh = false;
      const t = this.was;
      this.was = this.now;
      this.now = t;
      this.now.fill(2);
    }
    let n = 0, ask = 0;
    for (let c = 0; c < 256; c++) {
      if (!vis[c])
        continue;
      ask++;
      const o = c * 6;
      if (this.now[c] !== 0)
        this.now[c] = this.box(B[o], B[o + 1], B[o + 2], B[o + 3], B[o + 4], B[o + 5]) ? 1 : 0;
      if (this.now[c] === 1 && this.was[c] === 1) {
        vis[c] = 0;
        n++;
      }
    }
    this.nHid = n;
    this.nAsk = ask;
    return n;
  }
  stats() {
    return { on: !!this.lv, blocksInView: this.nAsk, hidden: this.nHid, tiles: this.W + 'x' + this.H, pictures: this.pics };
  }
  line() {
    return this.lv ? `hidden: ${this.nHid} of ${this.nAsk} ground blocks in view are behind something and not drawn` : 'hidden: off or no picture yet';
  }
}
Predator.auto(HiddenSystem, 'Hidden');
GameEngine.schema.Performance = Object.assign(GameEngine.schema.Performance || {}, { hideOcc: { v: true, label: 'Do not draw ground, water, plants and rocks that are behind something (hills, buildings, cave walls)' },
  hideCloud: { v: true, label: 'And what is behind solid cloud (inside a cloud: only the cloud is drawn)', when: P => P.hideOcc !== false },
  shadowSeen: { v: true, label: 'Sun shadows: skip what throws its shadow outside the view (nearest shadow map; off = everything in its area)' },
  blockCull: { v: true, label: 'Rocks and sea stacks: draw only the blocks in view and in the shadow area (off = all of them, always)' },
  smallTargets: { v: true, label: 'Glow and bloom buffers at half the memory (4 bytes a pixel; off = 8)' },
  glowLazy: { v: true, label: 'Glow layer: tied to the picture only while something glows' },
  skyDirect: { v: true, label: 'Clouds and sky: drawn straight into the picture (off = drawn, then copied with the exposure)' },
  skyHide: { v: true, label: 'Sky: its own stand-in ground only where it can show (off = worked out behind the land and sea too)' },
  skyTable: { v: true, label: 'Sky: work out its light table only when the sun or the height changes' } });
