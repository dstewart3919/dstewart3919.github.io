/* =====================================================================
   Predator Engine · model animation (models/pe_anim.js): class AnimSystem (Anims). Plays a glTF model's animation clips: node animation and skinning.
   It reads what the model system's one glTF reader (Models.glb) gives and adds playback:
   rig        Anims.rig(model)    the node tree with each node's rest translation, rotation and scale (or matrix), the skins (joints and inverse bind
                  matrices) and the clips: each channel is a node, a path (translation, rotation, scale, weights), a sampler (key times and
                  values) and its interpolation: LINEAR (rotations slerped), STEP or CUBICSPLINE (Hermite, with the in and out tangents)
   mixer      Anims.mixer(rig)    a player for one model: play(name, fade) starts a clip and crossfades from whatever was playing (fade in seconds),
                  stop(fade), speed(x), and per action loop on/off and its own speed. Clips are mixed by weight: translations and scales
                  added by weight, rotations blended in one hemisphere and normalised; where the weights add up to less than one the rest
                  pose makes up the difference. Each frame: node world matrices, then each skin's joint matrices (world x inverse bind).
                  on(fn) is told when a clip that does not loop ends. A state machine drives it later with play(name, fade) alone.
   skinning   GE_SKIN_GLSL        the vertex-shader part: geBone(i) reads joint i from a bone texture (RGBA32F, four texels per joint, texelFetch) or, with
                  the setting Animation: skinning = Uniform array, from a mat4 array (up to 32 joints; more falls back to the texture);
                  geSkinMat(joints, weights) is the weighted sum of four
   drawing    Anims.drawable(model)   one vertex array per primitive (position, normal, colour, joints, weights) for any glTF, drawn skinned or by its
                  node's matrix with the engine's sun, shadows, spot light, sky light, fog, cel look and deferred layers (Anims.draw)
   Every mixer is updated once a frame in one step (setting Animation: playback speed; 0 pauses all). Report line: rigs, mixers, what plays, joints.
   Anims.add(name,mixer) / get(name)   mixers by name (GE.anim(name) gives one: GE.anim('test').play('Bounce',.4))
   ===================================================================== */
const GE_SKIN_GLSL = `
  uniform highp sampler2D uBones;
  #ifdef ANIM_SKIN_U
  uniform mat4 uBoneU[32];
  mat4 geBone(int i){ return uBoneU[i]; }
  #else
  mat4 geBone(int i){ int x=i*4; return mat4(texelFetch(uBones,ivec2(x,0),0),texelFetch(uBones,ivec2(x+1,0),0),texelFetch(uBones,ivec2(x+2,0),0),texelFetch(uBones,ivec2(x+3,0),0)); }
  #endif
  mat4 geSkinMat(vec4 j, vec4 w){ w/=max(w.x+w.y+w.z+w.w,1e-5); return w.x*geBone(int(j.x+.5))+w.y*geBone(int(j.y+.5))+w.z*geBone(int(j.z+.5))+w.w*geBone(int(j.w+.5)); }`;
const GE_ANIM_VS = `#version 300 es
  precision highp float; precision highp int; precision highp sampler2D;
  layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aC; layout(location=3) in vec4 aJ; layout(location=4) in vec4 aW;
  uniform mat4 uVP, uM, uNode; uniform int uSkinned; ${GE_SKIN_GLSL} ${GE_BEND}
  out vec3 vP, vN; out vec4 vC;
  void main(){ mat4 S=uSkinned==1?geSkinMat(aJ,aW):uNode; vec4 w=uM*(S*vec4(aP,1.)); vP=w.xyz; vN=mat3(uM)*(mat3(S)*aN); vC=aC; gl_Position=uVP*vec4(geBend(vP),1.); }`;
const GE_ANIM_FS = () => GE_HEAD + `in vec3 vP; in vec3 vN; in vec4 vC; layout(location=0) out vec4 o0; ${GE_COMMON} ${GE_CEL} uniform vec4 uMatC, uMatP, uBase; uniform float uHasC, uStripe;
  void main(){ vec3 n=length(vN)>.01?normalize(vN):normalize(cross(dFdx(vP),dFdy(vP))); if(dot(n,uEye-vP)<0.) n=-n; vec3 alb=uMatC.rgb*uBase.rgb*(uHasC>.5?vC.rgb:vec3(1.));
    if(uStripe>0.) alb*=.8+.2*step(.5,fract(vP.y*2.));   /* the test model's stripes show the bending */
    float rough=uMatP.x, spec=mix(.5,.03,rough), pw=mix(120.,8.,rough);
    float dist=length(vP-uEye); vec3 V=(vP-uEye)/dist, H=normalize(uSunL-V); int ci; float sh=geShadow(vP,n,ci), nl=max(dot(n,uSunL),0.);
    vec3 c=alb*(uSunC*nl*sh+geSpot(vP,n)+mix(uAmbG,uAmbS,n.y*.5+.5))+uSunC*pow(max(dot(n,H),0.),pw)*spec*nl*sh; geGB(n,alb);
    if(uAnime>0.){ vec3 W=geCelWhite(uSunC,uAmbS,uSunL); c=mix(c,geCelBands(c,max(W.r,max(W.g,W.b)),5.),uAnime); }
    o0=vec4(geFog(c*uExp,V,dist),min(dist,4.9e4)); }`;
const GE_M4I = () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
/* column-major 4x4 helpers on flat arrays with offsets (no allocation per frame) */
function geM4TRS(t, r, s, o, O) {
  const x = r[0], y = r[1], z = r[2], w = r[3], x2 = x + x, y2 = y + y, z2 = z + z, xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2, wx = w * x2, wy = w * y2, wz = w * z2, sx = s[0], sy = s[1], sz = s[2];
  o[O] = (1 - (yy + zz)) * sx;
  o[O + 1] = (xy + wz) * sx;
  o[O + 2] = (xz - wy) * sx;
  o[O + 3] = 0;
  o[O + 4] = (xy - wz) * sy;
  o[O + 5] = (1 - (xx + zz)) * sy;
  o[O + 6] = (yz + wx) * sy;
  o[O + 7] = 0;
  o[O + 8] = (xz + wy) * sz;
  o[O + 9] = (yz - wx) * sz;
  o[O + 10] = (1 - (xx + yy)) * sz;
  o[O + 11] = 0;
  o[O + 12] = t[0];
  o[O + 13] = t[1];
  o[O + 14] = t[2];
  o[O + 15] = 1;
}
function geM4Mul(a, A, b, B, o, O) {
  for (let c = 0; c < 4; c++) {
    const b0 = b[B + c * 4], b1 = b[B + c * 4 + 1], b2 = b[B + c * 4 + 2], b3 = b[B + c * 4 + 3];
    for (let r = 0; r < 4; r++)
      o[O + c * 4 + r] = a[A + r] * b0 + a[A + 4 + r] * b1 + a[A + 8 + r] * b2 + a[A + 12 + r] * b3;
  }
}
class AnimSystem extends PESystem {
  static key = 'anim';
  static needs = ['models', 'events'];
  static uses = ['sceneGraph', 'textures', 'log', 'matMgr', 'commands']; /* asked for when they are there */
  constructor() {
    super('models.anim', { label: 'Model animation: glTF clips, mixer, skinning', file: 'models/pe_anim.js', groups: ['Resources'] });
    this.rigs = 0;
    this.named = new Map();
    this.list = [];
    this.sampleMs = 0;
    this.uploads = 0;
    this.mode = 'Bone texture';
    this.prog = {};
    this.failed = '';
    this.frameN = -1;
    this.speed = 1;
  }
  init(R) {
    this.R = R;
    this.G = R.engine;
    const S = this;
    if (typeof GE_EVENTS !== 'undefined')
      for (const e of ['anim.end'])
        if (!GE_EVENTS.includes(e))
          GE_EVENTS.push(e);
    Predator.step('models.anim', 'animation: every mixer advanced, poses and joint matrices made', (dt, t, P) => {
      this.mode = P.animSkin === 'Uniform array' ? 'Uniform array' : 'Bone texture';
      this.speed = P.animSpeed ?? 1;
      const t0 = performance.now();
      for (const m of this.list)
        if (m.live)
          m.update(dt * this.speed);
      this.sampleMs = performance.now() - t0;
    }, 115);
    R.commands.on('anim', a => this.cmd(a), 'anim [name] [play <clip> [fade]|stop [fade]|speed <x>|clips]: the animation mixers; with no name, every mixer');
    GE.anim = n => n ? this.get(n) : this.report();
  }
  cmd(a) {
    const w = String(a || '').trim().split(/\s+/).filter(Boolean);
    if (!w.length)
      return this.report();
    const m = this.get(w[0]);
    if (!m)
      return 'no mixer ' + w[0] + ' (mixers: ' + [...this.named.keys()].join(', ') + ')';
    if (w[1] === 'play')
      return m.play(w[2], +(w[3] ?? .3));
    if (w[1] === 'stop')
      return m.stop(+(w[2] ?? .3));
    if (w[1] === 'speed') {
      m.rate = +w[2] || 1;
      return m.state();
    }
    if (w[1] === 'clips')
      return m.rig.clips.map(c => c.name + ' ' + c.duration.toFixed(2) + ' s');
    return m.state();
  }
  /* ---------- the rig ---------- */
  rig(M) {
    const J = M.json, N = (J.nodes || []).length, nodes = (J.nodes || []).map((n, i) => ({ name: n.name || ('node ' + i), t: n.translation || [0, 0, 0], r: n.rotation || [0, 0, 0, 1], s: n.scale || [1, 1, 1], m: n.matrix || null, children: n.children || [], mesh: n.mesh, skin: n.skin, parent: M.parent[i] ?? -1 }));
    const order = [], seen = new Uint8Array(N);
    const visit = i => {
      if (seen[i])
        return;
      seen[i] = 1;
      order.push(i);
      for (const c of nodes[i].children)
        visit(c);
    };
    for (let i = 0; i < N; i++)
      if (nodes[i].parent < 0)
        visit(i);
    for (let i = 0; i < N; i++)
      visit(i);
    const skins = (J.skins || []).map(s => {
      const n = s.joints.length;
      let ibm;
      if (s.inverseBindMatrices !== undefined)
        ibm = Float32Array.from(M.acc(s.inverseBindMatrices).data);
      else {
        ibm = new Float32Array(16 * n);
        for (let k = 0; k < n; k++)
          ibm.set(GE_M4I(), k * 16);
      }
      return { joints: s.joints, ibm, name: s.name || '' };
    });
    const norm = (a) => {
      if (!a.norm || a.data instanceof Float32Array)
        return Float32Array.from(a.data);
      const d = a.data, f = new Float32Array(d.length), m = d instanceof Int8Array ? 127 : d instanceof Uint8Array ? 255 : d instanceof Int16Array ? 32767 : 65535;
      for (let i = 0; i < d.length; i++)
        f[i] = Math.max(d[i] / m, -1);
      return f;
    };
    const clips = (J.animations || []).map((a, i) => {
      let dur = 0;
      const ch = [];
      for (const c of a.channels || []) {
        const tg = c.target || {};
        if (tg.node === undefined)
          continue;
        const s = a.samplers[c.sampler], times = Float32Array.from(M.acc(s.input).data), vals = norm(M.acc(s.output)), interp = s.interpolation || 'LINEAR';
        const nc = tg.path === 'rotation' ? 4 : tg.path === 'weights' ? Math.max(1, Math.round(vals.length / times.length / (interp === 'CUBICSPLINE' ? 3 : 1))) : 3;
        dur = Math.max(dur, times[times.length - 1] || 0);
        ch.push({ node: tg.node, path: tg.path, interp, times, vals, nc, k: 0 });
      }
      return { name: a.name || ('clip ' + i), duration: dur || 1e-3, channels: ch };
    });
    this.rigs++;
    return { nodes, order, skins, clips, N, model: M };
  }
  /* one channel at time t into out[0..nc) */
  sample(c, t, out) {
    const T = c.times, n = T.length, nc = c.nc, V = c.vals, cub = c.interp === 'CUBICSPLINE', st = cub ? nc * 3 : nc, vo = cub ? nc : 0;
    if (n === 1 || t <= T[0]) {
      for (let i = 0; i < nc; i++)
        out[i] = V[vo + i];
      return;
    }
    if (t >= T[n - 1]) {
      for (let i = 0; i < nc; i++)
        out[i] = V[(n - 1) * st + vo + i];
      return;
    }
    let k = c.k;
    if (k >= n - 1 || T[k] > t)
      k = 0;
    while (k < n - 2 && T[k + 1] <= t)
      k++;
    c.k = k;
    const t0 = T[k], t1 = T[k + 1], d = t1 - t0, u = d > 0 ? (t - t0) / d : 0;
    if (c.interp === 'STEP') {
      for (let i = 0; i < nc; i++)
        out[i] = V[k * st + i];
      return;
    }
    if (cub) {
      const u2 = u * u, u3 = u2 * u, h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = -2 * u3 + 3 * u2, h11 = u3 - u2, a = k * st, b = (k + 1) * st;
      for (let i = 0; i < nc; i++)
        out[i] = h00 * V[a + nc + i] + h10 * d * V[a + 2 * nc + i] + h01 * V[b + nc + i] + h11 * d * V[b + i];
      if (c.path === 'rotation') {
        const l = Math.hypot(out[0], out[1], out[2], out[3]) || 1;
        for (let i = 0; i < 4; i++)
          out[i] /= l;
      }
      return;
    }
    const a = k * nc, b = (k + 1) * nc;
    if (c.path === 'rotation') {
      let ax = V[a], ay = V[a + 1], az = V[a + 2], aw = V[a + 3], bx = V[b], by = V[b + 1], bz = V[b + 2], bw = V[b + 3], dot = ax * bx + ay * by + az * bz + aw * bw;
      if (dot < 0) {
        dot = -dot;
        bx = -bx;
        by = -by;
        bz = -bz;
        bw = -bw;
      }
      let s0, s1;
      if (dot > .9995) {
        s0 = 1 - u;
        s1 = u;
      }
      else {
        const th = Math.acos(dot), sn = Math.sin(th);
        s0 = Math.sin((1 - u) * th) / sn;
        s1 = Math.sin(u * th) / sn;
      }
      out[0] = s0 * ax + s1 * bx;
      out[1] = s0 * ay + s1 * by;
      out[2] = s0 * az + s1 * bz;
      out[3] = s0 * aw + s1 * bw;
      const l = Math.hypot(out[0], out[1], out[2], out[3]) || 1;
      for (let i = 0; i < 4; i++)
        out[i] /= l;
      return;
    }
    for (let i = 0; i < nc; i++)
      out[i] = V[a + i] + (V[b + i] - V[a + i]) * u;
  }
  /* ---------- the mixer ---------- */
  mixer(rig, name) {
    const S = this, N = rig.N, m = { rig, name: name || 'mixer ' + (this.list.length + 1), actions: [], rate: 1, live: true, time: 0, ends: [],
      T: new Float32Array(N * 3), Rq: new Float32Array(N * 4), Sc: new Float32Array(N * 3), W: new Float32Array(N * 3), world: new Float32Array(N * 16), local: new Float32Array(N * 16),
      joints: rig.skins.map(s => new Float32Array(s.joints.length * 16)), boneTex: rig.skins.map(() => null), dirty: true, tmp: new Float32Array(64), last: '',
      clip(n) {
        return typeof n === 'number' ? rig.clips[n] : rig.clips.find(c => c.name === n) || rig.clips.find(c => c.name.toLowerCase() === String(n).toLowerCase());
      },
      play(n, o) {
        const opt = typeof o === 'number' ? { fade: o } : (o || {}), c = this.clip(n);
        if (!c)
          return 'no clip ' + n + ' (clips: ' + rig.clips.map(x => x.name).join(', ') + ')';
        const fade = Math.max(0, opt.fade ?? .3);
        let a = this.actions.find(x => x.clip === c);
        const any = this.actions.some(x => x.weight > 0 && x !== a);
        for (const x of this.actions)
          if (x !== a) {
            x.target = 0;
            x.rateW = fade > 0 ? 1 / fade : 1e9;
          }
        if (!a) {
          a = { clip: c, time: opt.from || 0, speed: opt.speed ?? 1, loop: opt.loop ?? true, weight: any && fade > 0 ? 0 : 1, target: 1, rateW: fade > 0 ? 1 / fade : 1e9, done: false };
          this.actions.push(a);
        }
        else {
          a.target = 1;
          a.rateW = fade > 0 ? 1 / fade : 1e9;
          if (opt.restart || a.done) {
            a.time = 0;
            a.done = false;
          }
          if (opt.speed !== undefined)
            a.speed = opt.speed;
          if (opt.loop !== undefined)
            a.loop = opt.loop;
        }
        this.last = c.name;
        if (S.R && S.R.events)
          S.R.events.emit('state.change', { machine: 'anim:' + this.name, from: this.prev || null, to: c.name });
        this.prev = c.name;
        return this.state();
      },
      crossfade(n, fade) {
        return this.play(n, { fade });
      },
      stop(fade) {
        for (const x of this.actions) {
          x.target = 0;
          x.rateW = fade > 0 ? 1 / fade : 1e9;
        }
        return this.state();
      },
      speed(x) {
        this.rate = x;
        return this.state();
      },
      on(fn) {
        this.ends.push(fn);
        return this;
      },
      update(dt) {
        const d = dt * this.rate;
        this.time += d;
        for (const a of this.actions) {
          if (!a.done) {
            a.time += d * a.speed;
            const D = a.clip.duration;
            if (a.loop) {
              a.time %= D;
              if (a.time < 0)
                a.time += D;
            }
            else if (a.time >= D || a.time < 0) {
              a.time = Math.max(0, Math.min(D, a.time));
              a.done = true;
              for (const f of this.ends)
                try {
                  f(a.clip.name, this);
                }
                catch (e) { }
              if (S.R && S.R.events)
                S.R.events.emit('anim.end', { mixer: this.name, clip: a.clip.name });
            }
          }
          const s = a.rateW * Math.abs(dt);
          a.weight = a.target > a.weight ? Math.min(a.target, a.weight + s) : Math.max(a.target, a.weight - s);
        }
        this.actions = this.actions.filter(a => a.weight > 0 || a.target > 0);
        this.pose();
      },
      /* the mixed pose: every playing action's channels by weight, the rest pose for what is left */
      pose() {
        if (S.R.sceneGraph && S.R.sceneGraph.rig(this))
          return; /* v185: nothing plays, the pose is the one already worked out (core/pe_scene_graph.js) */
        const nd = rig.nodes, T = this.T, Rq = this.Rq, Sc = this.Sc, W = this.W, o = this.tmp;
        T.fill(0);
        Rq.fill(0);
        Sc.fill(0);
        W.fill(0);
        for (const a of this.actions) {
          const w = a.weight;
          if (w <= 0)
            continue;
          for (const c of a.clip.channels) {
            const i = c.node;
            if (i >= N)
              continue;
            S.sample(c, a.time, o);
            if (c.path === 'translation') {
              T[i * 3] += o[0] * w;
              T[i * 3 + 1] += o[1] * w;
              T[i * 3 + 2] += o[2] * w;
              W[i * 3] += w;
            }
            else if (c.path === 'scale') {
              Sc[i * 3] += o[0] * w;
              Sc[i * 3 + 1] += o[1] * w;
              Sc[i * 3 + 2] += o[2] * w;
              W[i * 3 + 2] += w;
            }
            else if (c.path === 'rotation') {
              const q = i * 4, sg = (Rq[q] * o[0] + Rq[q + 1] * o[1] + Rq[q + 2] * o[2] + Rq[q + 3] * o[3]) < 0 ? -w : w;
              Rq[q] += o[0] * sg;
              Rq[q + 1] += o[1] * sg;
              Rq[q + 2] += o[2] * sg;
              Rq[q + 3] += o[3] * sg;
              W[i * 3 + 1] += w;
            }
            else if (c.path === 'weights') {
              const n0 = nd[i];
              n0.wts = n0.wts || new Float32Array(c.nc);
              for (let k = 0; k < c.nc; k++)
                n0.wts[k] = o[k];
            }
          }
        }
        const t = [0, 0, 0], r = [0, 0, 0, 1], s = [1, 1, 1];
        for (const i of rig.order) {
          const n = nd[i], p = n.parent, L = this.local;
          if (n.m && !W[i * 3] && !W[i * 3 + 1] && !W[i * 3 + 2])
            L.set(n.m, i * 16);
          else {
            for (let k = 0; k < 3; k++) {
              const wt = W[i * 3];
              t[k] = wt >= 1 ? T[i * 3 + k] / wt : T[i * 3 + k] + (1 - wt) * n.t[k];
              const ws = W[i * 3 + 2];
              s[k] = ws >= 1 ? Sc[i * 3 + k] / ws : Sc[i * 3 + k] + (1 - ws) * n.s[k];
            }
            const wr = W[i * 3 + 1];
            for (let k = 0; k < 4; k++)
              r[k] = Rq[i * 4 + k];
            if (wr < 1) {
              const rr = n.r, sg = (r[0] * rr[0] + r[1] * rr[1] + r[2] * rr[2] + r[3] * rr[3]) < 0 ? -(1 - wr) : (1 - wr);
              for (let k = 0; k < 4; k++)
                r[k] += rr[k] * sg;
            }
            const l = Math.hypot(r[0], r[1], r[2], r[3]) || 1;
            for (let k = 0; k < 4; k++)
              r[k] /= l;
            geM4TRS(t, r, s, L, i * 16);
          }
          if (p >= 0)
            geM4Mul(this.world, p * 16, L, i * 16, this.world, i * 16);
          else
            this.world.set(L.subarray(i * 16, i * 16 + 16), i * 16);
        }
        rig.skins.forEach((sk, si) => {
          const J = this.joints[si];
          sk.joints.forEach((j, k) => geM4Mul(this.world, j * 16, sk.ibm, k * 16, J, k * 16));
        });
        this.dirty = true;
      },
      state() {
        return { mixer: this.name, playing: this.actions.map(a => ({ clip: a.clip.name, time: +a.time.toFixed(2), weight: +a.weight.toFixed(2), fadingTo: a.target, loop: a.loop, done: a.done })), rate: this.rate, clips: rig.clips.map(c => c.name) };
      },
      dispose() {
        this.live = false;
        for (const t of this.boneTex)
          if (t)
            gl.deleteTexture(t);
        S.list = S.list.filter(x => x !== this);
        for (const [k, v] of S.named)
          if (v === this)
            S.named.delete(k);
      } };
    m.pose();
    this.list.push(m);
    return m;
  }
  add(name, m) {
    m.name = name;
    this.named.set(name, m);
    return m;
  }
  get(name) {
    return this.named.get(name) || null;
  }
  /* the joints of skin si to the GPU (once per frame and mixer): the bone texture, or nothing (the uniform array is set at draw time) */
  bones(m, si) {
    const J = m.joints[si], n = J.length / 16;
    if (this.mode === 'Uniform array' && n <= 32)
      return null;
    let t = m.boneTex[si];
    if (!t) {
      t = m.boneTex[si] = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, n * 4, 1, 0, gl.RGBA, gl.FLOAT, J);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      if (this.R.textures)
        this.R.textures.tag(t, 'animation bones');
      m.upF = -1;
    }
    const f = this.R.core.frameN;
    if (m.upF !== f || m.dirty) {
      m.upF = f;
      m.dirty = false;
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, n * 4, 1, gl.RGBA, gl.FLOAT, J);
      this.uploads++;
    }
    return t;
  }
  /* ---------- drawing any glTF ---------- */
  drawable(M) {
    const J = M.json, items = [];
    let tris = 0;
    const GLT = this.R.models.GL;
    (J.nodes || []).forEach((n, ni) => {
      if (n.mesh === undefined)
        return;
      for (const pr of J.meshes[n.mesh].primitives) {
        if ((pr.mode ?? 4) !== 4)
          continue;
        const at = pr.attributes, vao = gl.createVertexArray(), bufs = [];
        gl.bindVertexArray(vao);
        const put = (ai, loc, normDefault) => {
          if (ai === undefined)
            return false;
          const a = M.acc(ai), b = gl.createBuffer();
          bufs.push(b);
          gl.bindBuffer(gl.ARRAY_BUFFER, b);
          gl.bufferData(gl.ARRAY_BUFFER, a.data, gl.STATIC_DRAW);
          gl.enableVertexAttribArray(loc);
          gl.vertexAttribPointer(loc, a.nc, GLT[a.ct], a.ct === 5126 ? false : (normDefault ?? a.norm), 0, 0);
          return true;
        };
        put(at.POSITION, 0);
        put(at.NORMAL, 1);
        const hasC = put(at.COLOR_0, 2, true), skinned = n.skin !== undefined && put(at.JOINTS_0, 3, false);
        if (skinned)
          put(at.WEIGHTS_0, 4);
        let count, itype = null;
        if (pr.indices !== undefined) {
          const ia = M.acc(pr.indices), ib = gl.createBuffer();
          bufs.push(ib);
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
          gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ia.data, gl.STATIC_DRAW);
          count = ia.count;
          itype = GLT[ia.ct];
        }
        else
          count = J.accessors[at.POSITION].count;
        gl.bindVertexArray(typeof quadVAO !== 'undefined' ? quadVAO : null);
        tris += count / 3;
        const mat = (J.materials || [])[pr.material] || {}, pbr = mat.pbrMetallicRoughness || {}, bc = pbr.baseColorFactor || [1, 1, 1, 1];
        items.push({ vao, bufs, count, itype, node: ni, skin: skinned ? n.skin : -1, hasC, base: [bc[0], bc[1], bc[2], 1], rough: pbr.roughnessFactor ?? .6 });
      }
    });
    return { items, tris: Math.round(tris), free() {
        for (const it of items) {
          gl.deleteVertexArray(it.vao);
          for (const b of it.bufs)
            gl.deleteBuffer(b);
        }
      } };
  }
  progs() {
    const k = this.mode === 'Uniform array' ? 'u' : 't';
    if (!this.prog[k] && !this.failed) {
      try {
        const def = k === 'u' ? s => s.replace(/^(#version[^\n]*\n)/, '$1#define ANIM_SKIN_U\n') : s => s;
        this.prog[k] = { main: geProgram(GE_ANIM_FS(), def(GE_ANIM_VS)), depth: geProgram(GE_HEAD + `out vec4 o; void main(){ o=vec4(0.); }`, def(GE_ANIM_VS)) };
      }
      catch (e) {
        this.failed = String(e && e.message || e).slice(0, 500);
        if (this.R.log)
          this.R.log.add('animation shader', this.failed);
      }
    }
    return this.prog[k];
  }
  /* one model with its mixer at placement matrix Mp (world), material by name; depth = a shadow pass */
  draw(D, m, Mp, U, depth, matName) {
    const pp = this.progs();
    if (!pp)
      return 0;
    const pr = depth ? pp.depth : pp.main, mu = this.R.matMgr ? this.R.matMgr.uniforms(matName || 'anim.test') : { uMatC: [1, 1, 1, 1], uMatP: [.6, 0, 0, 0] };
    const U0 = { ...U, uM: Mp, uStripe: matName === 'anim.test' ? 1 : 0, ...(depth ? {} : mu) }, dummy = FXR.refl.dummy2D().tex;
    let calls = 0;
    gl.disable(gl.CULL_FACE);
    for (const it of D.items) {
      const t = it.skin >= 0 ? this.bones(m, it.skin) : null; /* every call names every texture: geUse numbers the units from 0 each time */
      geUse(pr, { ...U0, uSkinned: { i: it.skin >= 0 ? 1 : 0 }, uNode: m.world.subarray(it.node * 16, it.node * 16 + 16), uBase: it.base, uHasC: it.hasC ? 1 : 0, uBones: { tex: t || dummy } });
      if (it.skin >= 0 && !t && pr.u.uBoneU)
        gl.uniformMatrix4fv(pr.u.uBoneU, false, m.joints[it.skin]);
      gl.bindVertexArray(it.vao);
      if (it.itype)
        gl.drawElements(gl.TRIANGLES, it.count, it.itype, 0);
      else
        gl.drawArrays(gl.TRIANGLES, 0, it.count);
      calls++;
    }
    gl.bindVertexArray(quadVAO);
    return calls;
  }
  report() {
    return { rigs: this.rigs, mixers: this.list.map(m => m.state()), named: [...this.named.keys()], skinning: this.mode, ms: +this.sampleMs.toFixed(3), boneUploads: this.uploads, failed: this.failed || null };
  }
  line() {
    const pl = this.list.filter(m => m.live && m.actions.length);
    let joints = 0;
    for (const m of this.list)
      for (const j of m.joints)
        joints += j.length / 16;
    return `animation (glTF playback): ${this.rigs} rigs read · ${this.list.length} mixers (${pl.length} playing${pl.length ? ': ' + pl.slice(0, 3).map(m => m.name + ' ' + m.actions.map(a => a.clip.name + (a.weight < 1 ? ' ' + a.weight.toFixed(2) : '')).join('+')).join(', ') : ''}) · ${joints} joints · skinning ${this.mode} · ${this.sampleMs.toFixed(2)} ms a frame · ${this.uploads} bone uploads${this.failed ? ' · SHADER FAILED' : ''}`;
  }
}
GameEngine.schema.Resources = Object.assign(GameEngine.schema.Resources || {}, { animSkin: { v: 'Bone texture', options: ['Bone texture', 'Uniform array'], label: 'Animation: skinning joints from (Bone texture: any number of joints; Uniform array: up to 32)' },
  animSpeed: [1, 0, 3, .05, 'Animation: playback speed (0 pauses every mixer)'] });
