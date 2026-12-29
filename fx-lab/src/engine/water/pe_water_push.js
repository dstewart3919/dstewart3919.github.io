/* =====================================================================
   Predator Engine · water system · anything that touches the water pushes it, and foam that stays (water/pe_water_push.js): class WaterPush (WaterPush). v197.  @after engine/water/sea_wake.js
   The boat's wake from the sea-state-ocean demo (water/sea_wake.js: real dispersive waves in a square window, "iWave", with foam that decays from thick white to thin
   lace) made general. One window of water, one simulation, for the sea, lakes and rivers alike; every water shader and the under-water line already read it.
   where      with the boat out, round the boat, as before. Otherwise round the player, or the water in front of the camera.
   pushes     WaterPush.hit(x, z, {r, push, press, foam, splash})   r = radius (m), push = how deep the water is struck once (m), press = how deep something floats or
              wades in it this step (m: a moving press leaves a V behind it), foam = white water per second, splash = drops thrown up (0 to 1).
              Pushed by themselves: the player (wading, swimming, jumping in), shots, crater debris, rock pieces, the feet of waterfalls, taps (water/pe_faucet.js).
              A thing that falls in is found by its height against the water's; the event 'splash' {at,size,speed} is sent, which the sound (a splash), the wet
              ground and the spray pool had been waiting for.
   land       the window reads the water simulation's depth: waves and foam stop at the bank.
   foam       it is carried along by the river's flow and fades slowly. Made by the pushes, by fast and broken water (the simulation's own foam), under falls and,
              in slow surges, along the shore of the sea.
   Cost: one to three passes of N x N a frame with the 11 x 11 or 13 x 13 kernel (the wake's own) while something has pushed in the last 12 s; without that
   the kernel is skipped and only the foam is carried; nothing at all with no water near.
   Settings (Water): waterPush (off = only the boat's wake, as before), foamStay. Command: push [size] drops a stone in front of the camera. WaterPush.report().
   ===================================================================== */
const GE_PUSH_MAX = 24;
const GE_PUSH_FS = () => SEAW_FS.replace('layout(location = 0) out vec4 o;', `uniform sampler2D uTer, uWat;   /* the map: ground height .. sea; water depth, flow, foam */
uniform vec4 uHitA[${GE_PUSH_MAX}], uHitB[${GE_PUSH_MAX}]; uniform int uHitN; uniform vec4 uMapK; uniform float uTime;   /* uMapK: map size, foam share, shore foam, boat on */
float pn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); vec4 h=fract(sin(vec4(dot(i,vec2(127.1,311.7)),dot(i+vec2(1.,0.),vec2(127.1,311.7)),dot(i+vec2(0.,1.),vec2(127.1,311.7)),dot(i+1.,vec2(127.1,311.7))))*43758.5453); return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y); }
layout(location = 0) out vec4 o;`)
  .replace('for (int j = -6; j <= 6; j++) {', 'if (uP > 0) for (int j = -6; j <= 6; j++) {')
  .replace('float hb = beamAt(', `vec2 muv = clamp(wp / uMapK.x + .5, 0., 1.); vec4 mt = textureLod(uTer, muv, 0.), mw = textureLod(uWat, muv, 0.); bool out1 = max(abs(wp.x), abs(wp.y)) > uMapK.x * .5;
  float deep = out1 ? 50. : max(mw.r, mt.a * -mt.r), wet = smoothstep(.02, .14, deep), seaK = out1 ? 1. : mt.a;
  /* foam rides the flow: where was this water a step ago */
  vec2 fl = seaK > .5 || uMapK.y < 0. ? vec2(0.) : mw.gb, bq = vec2(q) - fl * uDt / uDx; ivec2 b0 = ivec2(floor(bq)); vec2 bf = bq - vec2(b0);
  float zAdv = dot(fl, fl) < 1e-5 ? c.z : mix(mix(S(b0).z, S(b0 + ivec2(1, 0)).z, bf.x), mix(S(b0 + ivec2(0, 1)).z, S(b0 + ivec2(1, 1)).z, bf.x), bf.y);
  float hb = beamAt(`)
  .replace('float side = abs(lx) - hb;', `pr *= uMapK.w; float hitF = 0.;
  for (int i = 0; i < ${GE_PUSH_MAX}; i++) { if (i >= uHitN) break; vec4 A = uHitA[i], B = uHitB[i]; vec2 dh = wp - A.xy; float r2 = max(A.z, uDx * .9); float x2 = dot(dh, dh) / (r2 * r2); if (x2 > 9.) continue; float e2 = exp(-x2);
    hn -= A.w * (1. - x2) * e2; pr += B.x * e2; hitF += B.y * (B.z > .5 ? min(x2 * 1.7, 1.) * exp(-x2 * .8) : e2) * smoothstep(.3, .75, pn(wp * 3.1 + uTime * 1.7)) * 1.5; }
  float side = abs(lx) - hb;`)
  .replace('float fn = c.z * exp(', `src *= uMapK.w; src += hitF;
  { float sp = length(fl), brk = smoothstep(.12, .7, mw.a) * step(.02, deep) * (1. - seaK) + smoothstep(2.6, 6., sp); src += brk * max(uMapK.y, 0.) * (.02 + .3 * smoothstep(.55, .85, pn(wp * .9 - fl * uTime * .35)));
    if (uMapK.z > 0. && seaK > .5 && !out1) { float sg = pn(wp * .06 + uTime * .035), ph = uTime * .55 + sg * 9. - deep * 1.4, su = pow(max(sin(ph), 0.), 6.); src += su * uMapK.z * (1. - smoothstep(.5, 2.2, deep)) * (.3 + 1.2 * pn(wp * .8 + 3.)); } }
  float fn = zAdv * exp(`)
  .replace('hn * edge, c.x * edge, min(fn, 2.0) * edge, pr)', 'clamp(hn, -1.6, 1.6) * edge * wet, c.x * edge * wet, min(fn, 2.0) * edge * step(.01, wet), pr * wet)');
class WaterPushSystem extends PESystem {
  static key = 'waterPush';
  static needs = ['wake', 'water', 'terrain', 'frame', 'tiers', 'vegetation', 'events', 'player'];
  static uses = ['rocks', 'boat', 'spray', 'commands', 'sea', 'waterState', 'log', 'memory', 'shore'];
  constructor() {
    super('water.push', { label: 'Water: anything that touches it pushes it; foam that stays', file: 'water/pe_water_push.js', groups: ['Water'] });
    this.L = [];
    this.A = new Float32Array(GE_PUSH_MAX * 4);
    this.B = new Float32Array(GE_PUSH_MAX * 4);
    this.was = new WeakMap(); /* a body -> was it above the water at the last look */
    this.last = -99;
    this.time = 0;
    this.near = false;
    this.lookT = 0;
    this.seed = 1;
    this.st = { hits: 0, splashes: 0, steps: 0, quiet: 0 };
  }
  ready() {
    return !this.failed;
  }
  isOn(P) {
    return P.waterPush !== false;
  }
  init(R) {
    this.R = R;
    const S = this;
    if (R.commands)
      R.commands.on('push', a => this.stone(+a || 1), 'push [size]: drops a stone into the water in front of the camera');
    Predator.freshIf('water.push', () => {
      S.L.length = 0;
      S.last = -99;
      S.time = 0;
      S.seed = 1;
    });
  }
  rnd() { /* its own numbers, so a repeatable shot is the same twice */
    this.seed = Math.imul(this.seed, 1103515245) + 12345 | 0;
    return (this.seed >>> 8 & 65535) / 65536;
  }
  hit(x, z, o = {}) {
    const st = this.R.waterState ? this.R.waterState.kindAt(x, z) : 0; /* ice does not wave: it only keeps the damage (foam); lava hardly moves */
    if (st === 1)
      o = { r: (o.r ?? .5) * 2.4, foam: o.press ? 0 : (o.foam || 0) * 5 };
    else if (st === 2)
      o = { ...o, push: (o.push || 0) * .35, press: (o.press || 0) * .3 };
    if (this.L.length < GE_PUSH_MAX)
      this.L.push([x, z, o.r ?? .5, o.push || 0, o.press || 0, o.foam || 0, o.ring ? 1 : 0]);
    if (o.push || o.press) {
      this.last = this.time;
      if (this.R.shore)
        this.R.shore.poke(x, z, o.r ?? .5, o.push || 0, o.press || 0); /* v222: the wash on the beach feels it too */
    }
    this.st.hits++;
  }
  /* something fell in: a crown of drops, a ring, white water, a sound */
  splash(x, y, z, size, speed) {
    const s = clamp(size, .05, 6), v = clamp(speed, .5, 30), k = clamp(Math.sqrt(v / 8) * s, .05, 3);
    this.hit(x, z, { r: Math.max(.35, s * .9), push: Math.min(1.8, .85 * k + .12), foam: 22 * Math.min(k, 1.5), ring: 1 });
    this.st.splashes++;
    if (this.R.waterState && this.R.waterState.kindAt(x, z)) /* no drops from ice or lava */
      return;
    this.R.events.emit('splash', { at: [x, y, z], size: s, speed: v });
    const Q = this.R.spray;
    if (Q && Q.burst && k > .12)
      Q.burst([x, y + .05, z], [this.rnd() - .5, 2.4, this.rnd() - .5], Math.min(2 + v * .32, 9), -Math.max(.12, s * .6), 40 + 110 * Math.min(k, 2), .14);
  }
  stone(size) {
    const c = this.focus(), y = this.R.water.waterAt(c[0], c[1]);
    if (!(y > -1e6))
      return 'no water there';
    this.splash(c[0], y, c[1], .5 * size, 9);
    return { at: [+c[0].toFixed(1), +y.toFixed(1), +c[1].toFixed(1)] };
  }
  /* the middle of the window when there is no boat */
  focus() {
    const Y = this.R.player.ply, F = this.R.frame, e = F.eye || [0, 0, 0], c = F.cam;
    if (Y && Y.on)
      return [Y.pos[0], Y.pos[2]];
    if (!c)
      return [e[0], e[2]];
    const lv = this.level(e, c), hl = Math.hypot(c.f[0], c.f[2]) || 1, down = Math.max(-c.f[1], .03), d = clamp(Math.abs(e[1] - lv) / down * hl, 4, 60);
    return [e[0] + c.f[0] / hl * d, e[2] + c.f[2] / hl * d];
  }
  level(e, c) { /* the water's height along the view: where the ray first meets water or ground */
    const T = this.R.terrain, W = this.R.water;
    for (let t = 2; t < 140; t *= 1.18) {
      const x = e[0] + c.f[0] * t, y = e[1] + c.f[1] * t, z = e[2] + c.f[2] * t, w = W.stillWaterAt(x, z), g = Math.max(T.heightAt(x, z), w);
      if (y < g)
        return g;
    }
    return 0;
  }
  /* what moves through the water by itself */
  look(dt, c, half) {
    const W = this.R.water, Y = this.R.player.ply, body = (o, x, y, z, r, vx, vy, vz) => {
      if (Math.abs(x - c[0]) > half || Math.abs(z - c[1]) > half)
        return;
      const w = W.waterAt(x, z);
      if (!(w > -1e6)) {
        this.was.set(o, 1);
        return;
      }
      const up = this.was.get(o), in1 = y - r < w, deep = y + r < w - .4, sp = Math.hypot(vx, vz), v = Math.hypot(sp, vy);
      if (up === 1 && in1 && vy < -.8)
        this.splash(x, w, z, r * 1.6, -vy + sp * .3);
      else if (up === 0 && !in1 && vy > 1.5)
        this.hit(x, z, { r: r * 1.3, push: -.1, foam: 2 });
      else if (in1 && !deep && v > .25)
        this.hit(x, z, { r: Math.max(r * 1.1, .4), press: Math.min(.42, r * .35 * Math.min(1, v / 2.5) + .02), foam: clamp(sp - 1.2, 0, 5) * .55 });
      this.was.set(o, in1 ? 0 : 1);
    };
    if (Y && Y.on && Y.vel)
      body(Y, Y.pos[0], Y.pos[1] - .35, Y.pos[2], .55, Y.vel[0], Y.vel[1], Y.vel[2]);
    for (const b of this.R.player.balls || [])
      if (b.p && b.v)
        body(b, b.p[0], b.p[1], b.p[2], b.r || .3, b.v[0], b.v[1], b.v[2]);
    for (const p of this.R.rocks && this.R.rocks.pieces || []) {
      const b = p.body;
      if (b && !b.asleep && b.pos)
        body(p, b.pos[0], b.pos[1], b.pos[2], b.radius || b.r || .4, b.vel ? b.vel[0] : 0, b.vel ? b.vel[1] : -1, b.vel ? b.vel[2] : 0);
    }
    /* the feet of the falls: always struck, somewhere along their width */
    for (const F of W.falls || []) {
      const x = F.base[0] + F.dir[0] * 1.5, z = F.base[2] + F.dir[1] * 1.5;
      if (Math.abs(x - c[0]) > half + F.w || Math.abs(z - c[1]) > half + F.w)
        continue;
      const k = clamp(F.flow / 6, .4, 1), u = (this.rnd() - .5) * F.w, out = this.rnd() * 2.4;
      this.hit(x - F.dir[1] * u + F.dir[0] * out, z + F.dir[0] * u + F.dir[1] * out, { r: .7 + this.rnd() * .7, push: (.05 + .1 * this.rnd()) * k, foam: 0 });
      this.hit(x, z, { r: Math.max(1.6, F.w * .42), foam: 3.2 * k });
    }
  }
  step(dt, P, K) {
    this.time += dt;
    const B = this.R.boat, boat = !!(B && B.on && B.ready), T = this.R.vegetation, e = this.R.frame.eye;
    if (!e || !T.T || !T.W)
      return;
    const Q = SEAW_QUAL[this.R.tiers.now] || SEAW_QUAL.Medium, dx = boat ? Q.dx : Q.N >= 256 ? .34 : .42, L = Q.N * dx, c = boat ? null : this.focus();
    if (!boat && (this.lookT -= dt) <= 0) { /* is there water in the window at all */
      this.lookT = .4;
      this.near = false;
      for (let j = -3; j <= 3 && !this.near; j++)
        for (let i = -3; i <= 3 && !this.near; i++)
          this.near = this.R.water.stillWaterAt(c[0] + i * L * .15, c[1] + j * L * .15) > -1e6;
    }
    if (!boat && (!this.near || Math.abs(e[1] - this.R.terrain.heightAt(c[0], c[1])) > 170)) {
      if (K.W && (this.idle = (this.idle || 0) + dt) > 4)
        if (!this.R.memory || this.R.memory.tight())
          K.free();
        else if (K.W.placed)
          K.clear(); /* kept, flat and unused: the next water would have to make it again */
      this.L.length = 0;
      return;
    }
    this.idle = 0;
    let W = K.W;
    if (!W || W.N !== Q.N || W.P !== Q.P || W.dx !== dx) {
      W = K.alloc(Q.N, dx, Q.P);
      this.L.length = 0;
    }
    if (!this.p)
      try {
        this.p = program(GE_PUSH_FS());
      }
      catch (x) {
        this.failed = String(x && x.message || x).slice(0, 500);
        if (this.R.log)
          this.R.log.add('water push', this.failed);
        console.warn('water push', x);
        return;
      }
    let ox, oz, f = [0, 0, 1], l = [1, 0, 0], fx = 0, fz = 1, ll = 1;
    if (boat) {
      f = seabQrot(B.q, [0, 0, 1]);
      l = seabQrot(B.q, [1, 0, 0]);
      const fl = Math.hypot(f[0], f[2]) || 1;
      ll = Math.hypot(l[0], l[2]) || 1;
      fx = f[0] / fl;
      fz = f[2] / fl;
      ox = Math.round((B.pos[0] - fx * L * .2) / dx - W.N / 2);
      oz = Math.round((B.pos[2] - fz * L * .2) / dx - W.N / 2);
    }
    else {
      ox = Math.round(c[0] / dx - W.N / 2);
      oz = Math.round(c[1] / dx - W.N / 2);
      if (W.placed && Math.abs(ox - W.ox) < W.N * .1 && Math.abs(oz - W.oz) < W.N * .1) { /* it stays put while the view only shifts a little */
        ox = W.ox;
        oz = W.oz;
      }
    }
    if (!W.placed) {
      W.ox = ox;
      W.oz = oz;
      W.placed = true;
    }
    const stp = 1 / Q.hz, frz = !!(this.R.waterState && this.R.waterState.kindAt((ox + W.N / 2) * dx, (oz + W.N / 2) * dx)); /* ice and lava: no flowing foam, and what was broken stays a while */
    W.acc = Math.min(W.acc + dt, 3 * stp);
    if (W.acc < stp - 1e-6)
      return;
    this.look(dt, [(ox + W.N / 2) * dx, (oz + W.N / 2) * dx], L * .5);
    const H = this.L, awake = boat || this.time - this.last < 12, pw = this.p, u = pw.u, loc = k => u[k] || u[k + '[0]'];
    for (let i = 0; i < H.length; i++) {
      const h = H[i];
      this.A.set([h[0], h[1], h[2], h[3]], i * 4);
      this.B.set([h[4], h[5], h[6], 0], i * 4);
    }
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(quadVAO);
    let n = 0;
    while (W.acc >= stp - 1e-6 && n < 3) {
      const sh = n === 0 ? [ox - W.ox, oz - W.oz] : [0, 0];
      if (n === 0) {
        W.ox = ox;
        W.oz = oz;
      }
      if (n === 1)
        for (let i = 0; i < H.length; i++)
          this.A[i * 4 + 3] = 0; /* a blow lands once; a press and foam go on */
      const nx = 1 - W.cur;
      gl.bindFramebuffer(gl.FRAMEBUFFER, W.fbo[nx]);
      gl.viewport(0, 0, W.N, W.N);
      use(pw, { uW: { tex: W.st[W.cur] }, uTer: T.T, uWat: T.W.read, uN: { i: W.N }, uP: { i: awake ? W.P : 0 }, uOrigin: [W.ox * dx, W.oz * dx], uDx: dx, uDt: stp, uAlpha: boat ? .07 : .16, uBP: boat ? [B.M[12], B.M[13], B.M[14]] : [0, -1e4, 0], uBF: [fx, fz], uBR: [l[0] / ll, l[2] / ll],
        uDraft: boat ? B.pdraft * (1 + 1.5 * clamp(B.speed / 7, 0, 1)) : 0,
        uFoamSrc: boat ? [B.sternWet * (1.1 * Math.abs(B.throttle) * (1 + .4 * B.boost) + clamp((B.speed - 1) / 8, 0, 1.3)) * 1.6, clamp((B.speed - 2.5) / 8, 0, 1.4) * 2.4 * Math.min(1, B.wet * 20), clamp(B.slam - .6, 0, 4) * .9, clamp(B.speed / 9, 0, 1.2)] : [0, 0, 0, .4],
        uFoamDecay: Math.LN2 / (frz ? 60 : Math.max(.5, P.foamStay ?? 5)), uFoamQ: .9, uVisc: .6 * stp, uHitN: { i: H.length }, uMapK: [this.R.terrain.size, frz ? -1 : .9 * (P.foam ?? 1), boat || frz ? 0 : .5 * (P.foam ?? 1), boat ? 1 : 0], uTime: this.time });
      gl.uniform1fv(loc('uK'), W.ker);
      if (B && B.beam)
        gl.uniform1fv(loc('uBeamA'), B.beam);
      gl.uniform2i(loc('uShift'), clamp(sh[0], -W.N, W.N), clamp(sh[1], -W.N, W.N));
      gl.uniform4fv(loc('uHitA'), this.A);
      gl.uniform4fv(loc('uHitB'), this.B);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      W.cur = nx;
      W.acc -= stp;
      n++;
      this.st.steps++;
      if (!awake)
        this.st.quiet++;
      K.ran++;
    }
    H.length = 0;
    gl.bindFramebuffer(gl.FRAMEBUFFER, W.derFbo);
    gl.viewport(0, 0, W.N, W.N);
    use(K.p.der, { uW: { tex: W.st[W.cur] }, uN: { i: W.N }, uDx: dx });
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, W.der);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  report() {
    const W = this.R.wake.uniforms();
    return { window: W ? +W.rect[2].toFixed(1) : 0, at: W ? W.rect.slice(0, 2).map(v => +v.toFixed(1)) : null, awake: this.time - this.last < 12, ...this.st, failed: this.failed };
  }
  line() {
    const r = this.report();
    return r.failed ? 'water push: failed: ' + r.failed : r.window ? `water push: a ${r.window} m window, ${r.awake ? 'waves running' : 'quiet, foam only'}, ${r.hits} pushes, ${r.splashes} splashes` : 'water push: no water near';
  }
}
Predator.auto(WaterPushSystem, 'WaterPush');
Object.assign(GameEngine.schema.Water, { waterPush: { v: true, label: 'Anything that touches the water pushes it (player, shots, rocks, falls, taps), with foam that drifts and fades (off = only the boat\'s wake)' },
  foamStay: { v: 5, min: .5, max: 30, step: .5, label: 'Foam stays: seconds until half of the thin foam is gone', when: P => P.waterPush !== false } });
