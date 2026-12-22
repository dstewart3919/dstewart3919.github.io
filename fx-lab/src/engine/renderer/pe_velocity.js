/* =====================================================================
   Predator Engine · renderer · velocity buffer and per-object motion blur (renderer/pe_velocity.js): class VelocitySystem (Velocity). v185.
   The velocity buffer says, for every pixel, where the thing drawn there was on the screen one frame ago (a 2D vector, in screen units).
   still things    the pixel's place in the world is rebuilt from its distance (the scene's alpha) and put through last frame's camera: one full-screen pass
   moving things   every dynamic entity (the entity manager's list: the car, the boat, floating and placed objects that move, rock pieces, crater debris,
           shots, the player) and every falling leaf has its place and turn kept from the frame before. Its bounds are drawn over the buffer as
           a box or a ball (all of them in one instanced draw); a pixel whose world place lies inside the bounds is carried back with the
           object's own motion (place and turn, so a spinning chunk and a turning car are right) and then through last frame's camera.
           Nothing is drawn twice and no shader of the owners changes: the scene's own distance decides which pixels belong to the object.
   The buffer is made only when something needs it: per-object motion blur, the sharp TAA while something moves, or the debug view.
   Per-object motion blur (setting "Motion blur kind" = Per object; the shutter is the old motion blur slider, 0 = off, which is the default):
   tiles       the largest motion in each tile of the screen, then the largest among each tile and its eight neighbours (two tiny passes)
   the blur    each pixel gathers samples along its neighbourhood's largest motion. A sample counts when it is in front and its own motion reaches
         this pixel, or when this pixel is in front and moving, or when both move alike (depth-aware, so a still car in front of a moving
         background keeps a sharp outline and a moving car smears over the ground behind it)
   It runs after anti-aliasing, on the finished picture. The camera's own motion blur of v62 (in the final pass) stays as the other kind.
   What is not in the buffer: things that move inside their own shader (grass and leaves in the wind, waves, the waterfall, clouds) have only the
   camera's motion. An object's bounds are a box or a ball, so a sliver of ground right under a ball can take its motion.
   Velocity.report() / GE.velocity()   movers, buffer size, passes drawn        Velocity.bench(n)   each pass timed (ms)
   Settings (Lens (engine)): motionBlurMode, mbSamples, mbMax, velView. Report line "velocity buffer".
   ===================================================================== */
/* more settings for the group "Lens (engine)" (renderer/settings.js): added before the group's closing note */
function geLensAdd(o) {
  const n = GE_SET_LENS_ENGINE._note;
  delete GE_SET_LENS_ENGINE._note;
  Object.assign(GE_SET_LENS_ENGINE, o);
  if (n !== undefined)
    GE_SET_LENS_ENGINE._note = n;
}
const GE_MBLUR = ['Camera (v62)', 'Per object (velocity buffer)'];
geLensAdd({ motionBlurMode: { v: GE_MBLUR[0], options: GE_MBLUR, label: 'Motion blur kind: the camera\'s own motion only (v62), or per object (a velocity buffer: each moving thing blurs along its own motion). The slider above is the shutter for both', when: P => P.motionBlur > 0 },
  mbSamples: { v: 8, min: 4, max: 24, step: 1, label: 'Per-object motion blur: samples along the motion', when: P => P.motionBlur > 0 && P.motionBlurMode === GE_MBLUR[1] },
  mbMax: { v: 3, min: 1, max: 8, step: .5, label: 'Per-object motion blur: longest streak (% of the picture height)', when: P => P.motionBlur > 0 && P.motionBlurMode === GE_MBLUR[1] },
  velView: { v: false, label: 'Velocity buffer view (debug): red and green show each pixel\'s motion on the screen' } });
/* shared by the velocity passes and the sharp TAA: a world point through last frame's camera -> its place on the screen then */
const GE_VEL_PREV = `uniform vec3 uPRo,uPF,uPR,uPU; uniform vec2 uPZ;   /* last frame's camera: eye, forward, right, up; zoom and aspect */
  vec2 gePrevUv(vec3 wp){ vec3 q=wp-uPRo; float z=dot(q,uPF); if(z<=1e-3) return vec2(-10.); return vec2(dot(q,uPR)/uPZ.y,dot(q,uPU))/z*uPZ.x*.5+.5; }`;
class VelocitySystem extends PESystem {
  static key = 'velocity';
  static needs = [];
  constructor() {
    super('renderer.velocity', { label: 'Velocity buffer (screen-space motion vectors) and per-object motion blur', file: 'renderer/pe_velocity.js', groups: ['Lens (engine)'] });
    this.prev = new WeakMap();
    this.fr = 0;
    this.I = new Float32Array(28 * 64);
    this.n = 0;
    this.kinds = {};
    this.pcam = null;
    this.rt = null;
    this.on = false;
    this.drawn = 0;
    this.blurred = 0;
    this.mbSave = null;
    this.ms = {};
    this.tile = null;
    this.nb = null;
    this.tmp = null;
    this.K = 8;
    this.seen = 0;
  }
  isOn(P) {
    return (P.motionBlur > 0 && P.motionBlurMode === GE_MBLUR[1]) || !!P.velView;
  }
  perObject(P) {
    return P.motionBlur > 0 && P.motionBlurMode === GE_MBLUR[1];
  }
  init(R) {
    this.R = R;
    this.G = R.engine;
    const S = this;
    Object.assign(GameEngine, { passVelocity(X) {
        S.fill(X);
      }, passMotionBlur(X) {
        S.blur(X);
      } });
    Predator.pass({ fn: 'passVelocity', sys: this.name, label: 'velocity buffer (camera, then moving objects)', reads: 'P w h eye cam zoom aspect VP Rp fin scT', makes: 'vel', at: 135 });
    Predator.pass({ fn: 'passMotionBlur', sys: this.name, label: 'per-object motion blur', reads: 'P w h out fin scT vel', makes: '', at: 141 });
    Predator.freshIf(this.name, function () {
      S.pcam = null;
      S.prev = new WeakMap();
    });
    R.commands.on('velocity', () => this.report(), 'velocity: the velocity buffer (movers by kind, size, passes) and per-object motion blur');
    if (typeof GE !== 'undefined')
      GE.velocity = () => this.report();
  }
  /* ---------- programs ---------- */
  progs() {
    if (this.p)
      return this.p;
    const p = this.p = {};
    p.cam = geProgram(GE_HEAD + `in vec2 vUv; out vec4 o; ${FXR.glsl.cam} ${GE_VEL_PREV} uniform sampler2D uScene;
      void main(){ float d=texelFetch(uScene,ivec2(vUv*vec2(textureSize(uScene,0))),0).a; vec2 pu=gePrevUv(uRo+rayDir(vUv)*min(d,5e4)); o=pu.x<-5.?vec4(10.,10.,0.,0.):vec4(vUv-pu,0.,0.); }`);
    p.obj = geProgram(GE_HEAD + `flat in vec4 vB0,vB1,vB2,vT0,vT1,vT2,vK; out vec4 o; ${FXR.glsl.cam} ${GE_VEL_PREV} uniform sampler2D uScene; uniform vec2 uRes;
      void main(){ vec2 uv=gl_FragCoord.xy/uRes; float d=texelFetch(uScene,ivec2(uv*vec2(textureSize(uScene,0))),0).a; if(d>4.8e4) discard;
        vec3 wp=uRo+rayDir(uv)*d, c=vec3(vB0.w,vB1.w,vB2.w), l=(wp-c)*mat3(vB0.xyz,vB1.xyz,vB2.xyz);   /* the pixel's place in the object's own box (-1..1) */
        if(vK.x>.5){ if(dot(l,l)>1.) discard; } else if(max(abs(l.x),max(abs(l.y),abs(l.z)))>1.) discard;
        vec3 pw=vec3(dot(vT0.xyz,wp)+vT0.w,dot(vT1.xyz,wp)+vT1.w,dot(vT2.xyz,wp)+vT2.w);   /* where that point of the object was last frame */
        vec2 pu=gePrevUv(pw); o=pu.x<-5.?vec4(10.,10.,0.,1.):vec4(uv-pu,0.,1.); }`, `#version 300 es
      precision highp float; layout(location=0) in vec3 aP; layout(location=1) in vec4 aM0; layout(location=2) in vec4 aM1; layout(location=3) in vec4 aM2;
      layout(location=4) in vec4 aT0; layout(location=5) in vec4 aT1; layout(location=6) in vec4 aT2; layout(location=7) in vec4 aK; uniform mat4 uVP; ${GE_BEND}
      flat out vec4 vB0,vB1,vB2,vT0,vT1,vT2,vK;
      void main(){ vec3 q=aP*1.03, p=vec3(dot(aM0.xyz,q)+aM0.w,dot(aM1.xyz,q)+aM1.w,dot(aM2.xyz,q)+aM2.w); mat3 B=inverse(mat3(aM0.xyz,aM1.xyz,aM2.xyz));
        vB0=vec4(B[0],aM0.w); vB1=vec4(B[1],aM1.w); vB2=vec4(B[2],aM2.w); vT0=aT0; vT1=aT1; vT2=aT2; vK=aK; gl_Position=uVP*vec4(geBend(p),1.); }`);
    /* the largest motion in each tile (already times the shutter, no longer than the longest streak) */
    p.tile = geProgram(GE_HEAD + `in vec2 vUv; out vec4 o; uniform sampler2D uVel; uniform vec4 uMB;   /* shutter, longest streak (screen heights), tile size (px), step inside the tile */ uniform vec2 uAsp;
      void main(){ ivec2 b=ivec2(gl_FragCoord.xy)*int(uMB.z), sz=textureSize(uVel,0)-1; vec2 best=vec2(0.); float bl=0.; int K=int(uMB.z), st=int(uMB.w);
        for(int y=0;y<K;y+=st) for(int x=0;x<K;x+=st){ vec2 v=texelFetch(uVel,min(b+ivec2(x,y),sz),0).xy; if(abs(v.x)>5.) continue; v*=uMB.x; float l=length(v*uAsp); if(l>bl){ bl=l; best=v; } }
        if(bl>uMB.y) best*=uMB.y/bl; o=vec4(best,0.,1.); }`);
    p.nb = geProgram(GE_HEAD + `in vec2 vUv; out vec4 o; uniform sampler2D uTile; uniform vec2 uAsp;
      void main(){ ivec2 c=ivec2(gl_FragCoord.xy), sz=textureSize(uTile,0)-1; vec2 best=vec2(0.); float bl=0.;
        for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 v=texelFetch(uTile,clamp(c+ivec2(x,y),ivec2(0),sz),0).xy; float l=length(v*uAsp); if(l>bl){ bl=l; best=v; } } o=vec4(best,0.,1.); }`);
    /* the blur: along the neighbourhood's largest motion, each sample weighed by depth and by whether its own motion reaches this pixel (after McGuire et al. 2012) */
    p.blur = geProgram(GE_HEAD + `in vec2 vUv; out vec4 o; uniform sampler2D uSrc,uVel,uNb,uScene; uniform vec4 uMB;   /* shutter, longest streak (screen heights), samples, 0 */ uniform vec2 uAsp,uPx;
      float dAt(vec2 uv){ return texelFetch(uScene,ivec2(clamp(uv,0.,.9999)*vec2(textureSize(uScene,0))),0).a; }
      vec2 vAt(vec2 uv){ vec2 v=texture(uVel,uv).xy; if(abs(v.x)>5.) return vec2(0.); v*=uMB.x; float l=length(v*uAsp); return l>uMB.y?v*(uMB.y/l):v; }
      float closer(float a,float b){ return clamp(1.-(a-b)/(.15+.02*b),0.,1.); }   /* 1 when a is in front of (or level with) b */
      float cone(float d,float l){ return clamp(1.-d/l,0.,1.); } float cyl(float d,float l){ return 1.-smoothstep(.95*l,1.05*l,d); }
      void main(){ vec4 c0=texture(uSrc,vUv); vec2 vn=texture(uNb,vUv).xy*.5; float px=1./uPx.y, ln=length(vn*uAsp)*px;   /* half the streak, in pixels */
        if(ln<.5){ o=c0; return; }
        float mn=.5, lc=max(length(vAt(vUv)*.5*uAsp)*px,mn), dc=dAt(vUv), ws=1./lc; vec3 sum=c0.rgb*ws; int N=int(uMB.z);
        float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
        for(int i=0;i<N;i++){ float t=mix(-1.,1.,(float(i)+j+1.)/(float(N)+1.)); vec2 uv=vUv+vn*t; if(uv.x<0.||uv.x>1.||uv.y<0.||uv.y>1.) continue;
          float dist=abs(t)*ln, ly=max(length(vAt(uv)*.5*uAsp)*px,mn), dy=dAt(uv), f=closer(dy,dc), b=closer(dc,dy);
          float w=f*cone(dist,ly)+b*cone(dist,lc)+cyl(dist,ly)*cyl(dist,lc)*2.; sum+=texture(uSrc,uv).rgb*w; ws+=w; }
        o=vec4(sum/ws,c0.a); }`);
    p.view = geProgram(GE_HEAD + `in vec2 vUv; out vec4 o; uniform sampler2D uVel,uSrc; uniform vec2 uPx;
      void main(){ vec4 v=texture(uVel,vUv); vec3 c=texture(uSrc,vUv).rgb; if(abs(v.x)>5.){ o=vec4(1.,0.,1.,1.); return; } vec2 p=v.xy/uPx;   /* pixels a frame */
        o=vec4(mix(c*.25,vec3(.5+clamp(p.x*.12,-.5,.5),.5+clamp(p.y*.12,-.5,.5),v.a>.5?1.:.15),.85),1.); }`);
    /* the box every mover is drawn as: 12 triangles, corners at -1..1 */
    const C = [], F = [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]], V = i => [(i & 1) * 2 - 1, (i >> 1 & 1) * 2 - 1, (i >> 2 & 1) * 2 - 1];
    for (const f of F)
      for (const k of [0, 1, 2, 0, 2, 3])
        C.push(...V(f[k]));
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    this.vb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vb);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(C), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    this.ib = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.ib);
    gl.bufferData(gl.ARRAY_BUFFER, this.I.byteLength, gl.DYNAMIC_DRAW);
    this.ibCap = this.I.length;
    for (let a = 0; a < 7; a++) {
      gl.enableVertexAttribArray(1 + a);
      gl.vertexAttribPointer(1 + a, 4, gl.FLOAT, false, 112, a * 16);
      gl.vertexAttribDivisor(1 + a, 1);
    }
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    return p;
  }
  /* ---------- the movers ---------- */
  /* one mover: key (its record), centre c, turn R (3x3 by rows, or null), half sizes he, ball or box. Its place last frame is kept under the key. */
  push(key, c, R, hx, hy, hz, ball, kind) {
    const fr = this.fr;
    let pv = this.prev.get(key);
    const had = pv && pv.f === fr - 1;
    if (!pv) {
      pv = { f: -9, c: [0, 0, 0], R: new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]) };
      this.prev.set(key, pv);
    }
    const I0 = VelocitySystem.ID, Rc = R || I0;
    let T = I0, tx = 0, ty = 0, tz = 0;
    if (had) {
      const Rp = pv.R, t = this.T9; /* last frame's turn times this frame's turn undone */
      for (let i = 0; i < 3; i++)
        for (let j = 0; j < 3; j++)
          t[i * 3 + j] = Rp[i * 3] * Rc[j * 3] + Rp[i * 3 + 1] * Rc[j * 3 + 1] + Rp[i * 3 + 2] * Rc[j * 3 + 2];
      T = t;
      tx = pv.c[0] - (t[0] * c[0] + t[1] * c[1] + t[2] * c[2]);
      ty = pv.c[1] - (t[3] * c[0] + t[4] * c[1] + t[5] * c[2]);
      tz = pv.c[2] - (t[6] * c[0] + t[7] * c[1] + t[8] * c[2]);
    }
    const d0 = had ? Math.abs(pv.c[0] - c[0]) + Math.abs(pv.c[1] - c[1]) + Math.abs(pv.c[2] - c[2]) : 0, r0 = had && R ? Math.abs(pv.R[0] - Rc[0]) + Math.abs(pv.R[4] - Rc[4]) + Math.abs(pv.R[8] - Rc[8]) + Math.abs(pv.R[1] - Rc[1]) + Math.abs(pv.R[5] - Rc[5]) : 0;
    const moved = had && (Math.abs(pv.c[0] - c[0]) + Math.abs(pv.c[1] - c[1]) + Math.abs(pv.c[2] - c[2]) > 1e-5 || (R && Math.abs(pv.R[0] - Rc[0]) + Math.abs(pv.R[4] - Rc[4]) + Math.abs(pv.R[8] - Rc[8]) + Math.abs(pv.R[1] - Rc[1]) + Math.abs(pv.R[5] - Rc[5]) > 1e-6));
    pv.f = fr;
    pv.c[0] = c[0];
    pv.c[1] = c[1];
    pv.c[2] = c[2];
    pv.R.set(Rc);
    if (!moved)
      return; /* new this frame, or at rest: the camera's motion is the whole of it */
    {
      const E = this.eyeK, dist = Math.max(.5, Math.hypot(c[0] - E[0], c[1] - E[1], c[2] - E[2]) - Math.max(hx, hy, hz));
      if ((d0 + r0 * Math.max(hx, hy, hz)) / dist * E[3] < .2)
        return;
    } /* under a fifth of a pixel on the screen: not worth a vector */
    const r = Math.hypot(hx, hy, hz);
    if (this.pl && !FXR.boxVisible(this.pl, [c[0] - r, c[1] - r, c[2] - r], [c[0] + r, c[1] + r, c[2] + r]))
      return;
    if ((this.n + 1) * 28 > this.I.length) {
      const J = new Float32Array(this.I.length * 2);
      J.set(this.I);
      this.I = J;
    }
    const I = this.I, o = this.n++ * 28;
    for (let i = 0; i < 3; i++) {
      I[o + i * 4] = Rc[i * 3] * hx;
      I[o + i * 4 + 1] = Rc[i * 3 + 1] * hy;
      I[o + i * 4 + 2] = Rc[i * 3 + 2] * hz;
      I[o + i * 4 + 3] = c[i];
      I[o + 12 + i * 4] = T[i * 3];
      I[o + 12 + i * 4 + 1] = T[i * 3 + 1];
      I[o + 12 + i * 4 + 2] = T[i * 3 + 2];
    }
    I[o + 15] = tx;
    I[o + 19] = ty;
    I[o + 23] = tz;
    I[o + 24] = ball ? 1 : 0;
    I[o + 25] = 0;
    I[o + 26] = 0;
    I[o + 27] = 0;
    this.kinds[kind] = (this.kinds[kind] || 0) + 1;
  }
  quat(q, R) {
    const x = q[0], y = q[1], z = q[2], w = q[3];
    R[0] = 1 - 2 * (y * y + z * z);
    R[1] = 2 * (x * y - z * w);
    R[2] = 2 * (x * z + y * w);
    R[3] = 2 * (x * y + z * w);
    R[4] = 1 - 2 * (x * x + z * z);
    R[5] = 2 * (y * z - x * w);
    R[6] = 2 * (x * z - y * w);
    R[7] = 2 * (y * z + x * w);
    R[8] = 1 - 2 * (x * x + y * y);
    return R;
  }
  /* read every dynamic entity and falling leaf: fills the instance list */
  collect(X) {
    const P = X.P, eye = X.eye;
    this.eyeK = [eye[0], eye[1], eye[2], X.zoom * X.h * .5];
    this.fr++;
    this.n = 0;
    this.kinds = {};
    this.pl = X.VP ? FXR.planes(X.VP) : null;
    this.T9 = this.T9 || new Float32Array(9);
    const R9 = this.R9 || (this.R9 = new Float32Array(9)), c = this.c3 || (this.c3 = [0, 0, 0]);
    const EM = typeof EntityMgr !== 'undefined' && P.entMgr !== false ? EntityMgr : null;
    if (EM)
      for (const e of EM.dyn) {
        const rec = e.rec || e, k = e.kind;
        if (k === 'car' && rec.sim && rec.sim.l) {
          const s = rec.sim, hy = .62, up = .14 + hy;
          for (let i = 0; i < 3; i++) {
            R9[i * 3] = s.l[i];
            R9[i * 3 + 1] = s.u[i];
            R9[i * 3 + 2] = s.f[i];
            c[i] = s.pos[i] + s.u[i] * up;
          }
          this.push(rec, c, R9, 1.0, hy, 2.3, false, k);
        }
        else if (k === 'boat' && rec.q) {
          this.quat(rec.q, R9);
          for (let i = 0; i < 3; i++)
            c[i] = rec.pos[i] + R9[i * 3 + 1] * .9;
          this.push(rec, c, R9, 1.9, 1.6, 6.2, false, k);
        }
        else if ((k === 'debris' || k === 'shot') && rec.p) {
          const R = rec.R && rec.R.length === 9 ? rec.R : (rec.q ? this.quat(rec.q, R9) : null), hs = rec.hs;
          if (hs)
            this.push(rec, rec.p, R, hs[0], hs[1], hs[2], false, k);
          else {
            const r = rec.r || .3;
            this.push(rec, rec.p, R, r, r, r, true, k);
          }
        }
        else if (k === 'piece' && rec.body && rec.body.pos) {
          const b = rec.body, r = b.rad || b.radius || 1, /* the rock body's bounding radius is 'rad' (rocks/rock_core.js makeBody) */ R = b.q && b.q.length === 4 ? this.quat(b.q, R9) : null;
          this.push(rec, b.pos, R, r, r, r, true, k);
        }
        else if (k === 'player') {
          if (Math.hypot(e.pos[0] - eye[0], e.pos[1] - eye[1], e.pos[2] - eye[2]) > 2.2)
            this.push(rec, e.pos, null, .45, 1, .45, false, k);
        } /* not from inside the player's own head */
        else {
          const r = e.r || 1;
          this.push(rec, e.pos, null, r, r, r, true, k);
        }
      }
    /* falling leaves (vegetation/falling_leaves.js): place and speed per leaf; the ones still in the air, near the camera */
    const LF = typeof LeafFall !== 'undefined' && LeafFall.n && LeafFall.D && LeafFall.isOn(P) ? LeafFall : null, dt = this.G.lastDt || .016;
    if (LF) {
      const D = LF.D, F = typeof GE_FLEAF_F !== 'undefined' ? GE_FLEAF_F : 20, ls = (P.leafSize ?? .28) * .6, I0 = VelocitySystem.ID;
      let m = 0;
      for (let i = 0; i < LF.n && m < 768; i++) {
        const o = i * F;
        if (D[o + 15])
          continue;
        const dx = D[o] - eye[0], dy = D[o + 1] - eye[1], dz = D[o + 2] - eye[2];
        if (dx * dx + dy * dy + dz * dz > 900)
          continue;
        const r = Math.max(.03, D[o + 17] * ls), vx = D[o + 3] * dt, vy = D[o + 4] * dt, vz = D[o + 5] * dt;
        if (Math.abs(vx) + Math.abs(vy) + Math.abs(vz) < 1e-5)
          continue;
        if ((this.n + 1) * 28 > this.I.length) {
          const J = new Float32Array(this.I.length * 2);
          J.set(this.I);
          this.I = J;
        }
        const I = this.I, q = this.n++ * 28;
        for (let a = 0; a < 3; a++) {
          I[q + a * 4] = I0[a * 3] * r;
          I[q + a * 4 + 1] = I0[a * 3 + 1] * r;
          I[q + a * 4 + 2] = I0[a * 3 + 2] * r;
          I[q + a * 4 + 3] = D[o + a];
          I[q + 12 + a * 4] = I0[a * 3];
          I[q + 12 + a * 4 + 1] = I0[a * 3 + 1];
          I[q + 12 + a * 4 + 2] = I0[a * 3 + 2];
        }
        I[q + 15] = -vx;
        I[q + 19] = -vy;
        I[q + 23] = -vz;
        I[q + 24] = 1;
        I[q + 25] = 0;
        I[q + 26] = 0;
        I[q + 27] = 0;
        m++;
      }
      if (m)
        this.kinds.leaf = m;
    }
    return this.n;
  }
  /* ---------- the buffer ---------- */
  camU(X) {
    const pc = this.pcam || { ro: X.eye, f: X.cam.f, r: X.cam.r, u: X.cam.u, zoom: X.zoom, aspect: X.aspect };
    return { ...FXR.camU(X.eye, X.cam, X.zoom, X.aspect), uPRo: pc.ro, uPF: pc.f, uPR: pc.r, uPU: pc.u, uPZ: [pc.zoom, pc.aspect] };
  }
  /* does anything need the buffer this frame? (the sharp TAA asks only while something moves: the camera alone it works out itself) */
  wanted(P, n) {
    return this.perObject(P) || !!P.velView || (n > 0 && this.G.taaOn && typeof TaaSharp !== 'undefined' && TaaSharp.isOn(P));
  }
  fill(X) {
    const P = X.P;
    this.on = false;
    X.vel = null;
    if (this.mbSave != null) {
      P.motionBlur = this.mbSave;
      this.mbSave = null;
    }
    if (!X.fin || !X.scT || !X.eye) {
      this.pcam = null;
      return;
    }
    const perObj = this.perObject(P), any = perObj || P.velView || (this.G.taaOn && typeof TaaSharp !== 'undefined' && TaaSharp.isOn(P)), n = any ? this.collect(X) : 0;
    if (this.wanted(P, n)) {
      const w = X.w, h = X.h, p = this.progs();
      if (!this.rt || this.rt.w !== w || this.rt.h !== h) {
        if (this.rt)
          this.rt.dispose();
        this.rt = geRT(w, h);
      }
      const U = this.cu = this.camU(X), sc = { tex: X.scT.tex || X.scT };
      const cull = gl.isEnabled(gl.CULL_FACE), dep = gl.isEnabled(gl.DEPTH_TEST), bl = gl.isEnabled(gl.BLEND);
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      pass(p.cam, { ...U, uScene: sc }, this.rt);
      if (n) {
        gl.disable(gl.CULL_FACE);
        use(p.obj, { ...U, uScene: sc, uRes: [w, h], uVP: X.VP, uBendR: X.Rp || 0 });
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.rt.fb);
        gl.viewport(0, 0, w, h);
        gl.bindVertexArray(this.vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.ib);
        if (this.ibCap < this.I.length) {
          gl.bufferData(gl.ARRAY_BUFFER, this.I.byteLength, gl.DYNAMIC_DRAW);
          this.ibCap = this.I.length;
        }
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.I, 0, n * 28);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, n);
        gl.bindVertexArray(null);
        gl.bindBuffer(gl.ARRAY_BUFFER, null);
        if (cull)
          gl.enable(gl.CULL_FACE);
      }
      if (dep)
        gl.enable(gl.DEPTH_TEST);
      if (bl)
        gl.enable(gl.BLEND);
      this.on = true;
      this.drawn++;
      X.vel = this.rt;
      if (typeof gePA === 'function')
        gePA('velocity buffer');
    }
    else if (this.rt && this.fr % 240 === 0) {
      this.rt.dispose();
      this.rt = null;
    } /* not needed for a while: hand the buffer back */
    this.pcamNext = { ro: X.eye.slice(), f: X.cam.f, r: X.cam.r, u: X.cam.u, zoom: X.zoom, aspect: X.aspect };
    if (perObj && this.on) {
      this.mbSave = P.motionBlur;
      this.shutter = P.motionBlur;
      P.motionBlur = 0;
    } /* the final pass's own camera blur stands down for this frame (put back after it) */
    if (this.G.pm)
      this.G.pm('velocity buffer');
  }
  /* ---------- per-object motion blur (after the final pass and anti-aliasing) ---------- */
  tiles(w, h, P) {
    const K = Math.max(4, Math.min(40, Math.round(h * (P.mbMax ?? 3) / 100))), tw = Math.ceil(w / K), th = Math.ceil(h / K);
    this.K = K;
    if (!this.tile || this.tile.w !== tw || this.tile.h !== th) {
      if (this.tile) {
        this.tile.dispose();
        this.nb.dispose();
      }
      this.tile = geRT(tw, th, { filter: gl.NEAREST });
      this.nb = geRT(tw, th);
    }
    return K;
  }
  blur(X) {
    const P = X.P, out = X.out;
    if (this.mbSave != null) {
      P.motionBlur = this.mbSave;
      this.mbSave = null;
    }
    this.pcam = this.pcamNext || null;
    if (!this.on || !this.rt || !X.fin || !out || !out.tex)
      return;
    const w = X.w, h = X.h, p = this.progs(), view = !!P.velView, mb = this.perObject(P);
    if (!view && !mb)
      return;
    /* the finished picture to read from: the TAA's result when it ran (no copy), else a copy of out */
    const T = this.G.taaOn && this.G.taa && this.G.taa.valid && this.G.taa.w === out.w && this.G.taa.h === out.h ? this.G.taa.a : null;
    let src = T;
    if (!src) {
      if (!this.tmp || this.tmp.w !== out.w || this.tmp.h !== out.h) {
        if (this.tmp)
          this.tmp.dispose();
        this.tmp = geRT(out.w, out.h);
      }
      pass(PP.blit, { uSrc: { tex: out.tex } }, this.tmp);
      src = this.tmp;
    }
    if (view) {
      pass(p.view, { uVel: { tex: this.rt.tex }, uSrc: { tex: src.tex }, uPx: [1 / w, 1 / h] }, out);
      return;
    }
    const K = this.tiles(w, h, P), sh = this.shutter || P.motionBlur, mx = (P.mbMax ?? 3) / 100, asp = [w / h, 1];
    pass(p.tile, { uVel: { tex: this.rt.tex }, uMB: [sh, mx, K, Math.max(1, K >> 2)], uAsp: asp }, this.tile);
    pass(p.nb, { uTile: { tex: this.tile.tex }, uAsp: asp }, this.nb);
    pass(p.blur, { uSrc: { tex: src.tex }, uVel: { tex: this.rt.tex }, uNb: { tex: this.nb.tex }, uScene: { tex: X.scT.tex || X.scT }, uMB: [sh, mx, Math.round(P.mbSamples ?? 8), 0], uAsp: asp, uPx: [1 / w, 1 / h] }, out);
    this.blurred++;
    this.lastX = { w, h, out, src, scT: X.scT, sh, mx, K, asp, N: Math.round(P.mbSamples ?? 8) };
    if (typeof gePA === 'function')
      gePA('per-object motion blur');
    if (this.G.pm)
      this.G.pm('per-object motion blur');
  }
  /* ---------- numbers ---------- */
  /* each pass drawn n times and timed (the GPU is made to finish before and after) */
  bench(n = 8) {
    const L = this.lastX, p = this.p;
    if (!L || !this.rt || !this.cu)
      return { note: 'per-object motion blur has not drawn yet' };
    const px = new Uint8Array(4), sc = { tex: L.scT.tex || L.scT };
    const tmp = geRT(L.w, L.h), time = f => {
      f();
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const t0 = performance.now();
      for (let i = 0; i < n; i++)
        f();
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      return +((performance.now() - t0) / n).toFixed(3);
    };
    const cb = geRT(4, 4, { fmt: { internal: gl.RGBA8, type: gl.UNSIGNED_BYTE } }), fin = () => {
      pass(PP.blit, { uSrc: { tex: tmp.tex } }, cb);
    }, r = { size: L.w + 'x' + L.h, tile: L.K + ' px', samples: L.N, runs: n };
    r.cameraVelocity = time(() => {
      pass(p.cam, { ...this.cu, uScene: sc }, tmp);
      fin();
    });
    r.tileMax = time(() => {
      pass(p.tile, { uVel: { tex: this.rt.tex }, uMB: [L.sh, L.mx, L.K, Math.max(1, L.K >> 2)], uAsp: L.asp }, this.tile);
      pass(PP.blit, { uSrc: { tex: this.tile.tex } }, cb);
    });
    r.neighbourMax = time(() => {
      pass(p.nb, { uTile: { tex: this.tile.tex }, uAsp: L.asp }, this.nb);
      pass(PP.blit, { uSrc: { tex: this.nb.tex } }, cb);
    });
    r.blur = time(() => {
      pass(p.blur, { uSrc: { tex: L.src.tex }, uVel: { tex: this.rt.tex }, uNb: { tex: this.nb.tex }, uScene: sc, uMB: [L.sh, L.mx, L.N, 0], uAsp: L.asp, uPx: [1 / L.w, 1 / L.h] }, tmp);
      fin();
    });
    r.copyOnly = time(() => {
      pass(PP.blit, { uSrc: { tex: L.src.tex } }, tmp);
      fin();
    });
    tmp.dispose();
    cb.dispose();
    return this.ms = r;
  }
  report() {
    return { on: this.on, buffer: this.rt ? this.rt.w + 'x' + this.rt.h + ' RGBA16F' : null, movers: this.n, byKind: { ...this.kinds }, framesWithBuffer: this.drawn, framesBlurred: this.blurred, tile: this.K, ms: this.ms };
  }
  line() {
    const k = Object.entries(this.kinds).map(([a, b]) => a + ' ' + b).join(' ') || 'none moving';
    return `velocity buffer: ${this.on ? 'on (' + this.rt.w + 'x' + this.rt.h + ')' : 'off (nothing needs it)'} · movers in view ${this.n} (${k}) · drawn ${this.drawn} frames · per-object motion blur ${this.blurred} frames (tile ${this.K} px)`;
  }
}
VelocitySystem.ID = new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]);
