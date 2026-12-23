/* =====================================================================
   Predator Engine · sound system (sound/pe_sound.js): class SoundSystem (Sound). The mixer: Web Audio, the camera as the listener, sounds in the world.
   Sound.play(name,{at,r,gain,rate,loop,bus,vel,global,delay}) -> id     a sound from the bank (sound/pe_sound_bank.js, or a file given to Sound.bank)
   Sound.set(id,{at,vel,gain,rate})     move or change a playing sound (loops are moved every frame by their owner)
   Sound.stop(id)  Sound.bank(name,url)  Sound.bus(name,gain)  Sound.listener(pos,forward,up)
   Sound.start()                        the browser lets sound start only after a tap or a key: the first one starts it (or the settings' Sound switch)
   Sound.levels()  Sound.report()       what is playing, how loud, where, how muffled; GE.sound()
   Sound.record(seconds)                a short clip of the picture with its sound (WebM) -> {url,bytes}; GE.clip(seconds)
   Each sound in the world is a sphere: a place and a radius. Per frame, for each one:
   past its radius   -> silent, and nothing else is worked out for it (early out)
   inside            -> loudness falls with distance (1 - d/r, squared); left-right pan from the camera's right; the Doppler shift from how fast it and the
              camera close or open the gap (343 m/s); every 0.2 s one ray from the ears to it: the ground or a wall in the way muffles it hard
              (low-pass, quieter), trees and bushes on the way soften it a little.
   Sounds with global:true (wind, rain) have no place: they are mixed straight in. Buses: master, effects, ambience, music, voice. Up to GE_SND_MAX voices;
   one-shots free themselves when they end. Leaving the engine pauses the mixer. Settings: the Sound group. Which sounds play is sound/pe_sound_world.js.
   ===================================================================== */
class SoundSystem extends PESystem {
  static key = 'sound';
  static needs = ['events', 'terrain', 'frame'];
  static uses = ['commands', 'spatial', 'tiers']; /* asked for when they are there */
  constructor() {
    super('sound', { label: 'Sound: mixer, listener, sounds in the world', file: 'sound/pe_sound.js', groups: ['Sound'], isOn: P => P.sound !== false });
    this.banks = new Map();
    this.buf = {};
    this.ctx = null;
    this.v = new Map();
    this.buses = { master: 1, effects: 1, ambience: 1, music: 1, voice: 1 };
    this.node = {};
    this.ears = { pos: [0, 0, 0], forward: [0, 0, -1], up: [0, 1, 0], right: [1, 0, 0], vel: [0, 0, 0] };
    this.nextId = 1;
    this.asked = 0;
    this.paused = false;
    this.lastEye = null;
    this.t = 0;
    this.err = '';
  }
  init(R) {
    this.R = R;
    const S = this;
    const go = () => {
      const P = typeof state !== 'undefined' && state.game_engine ? state.game_engine.fx : {};
      if (P.sound !== false && typeof cur !== 'undefined' && cur === GameEngine)
        S.start();
    };
    if (typeof window !== 'undefined')
      for (const e of ['pointerdown', 'keydown', 'touchstart'])
        window.addEventListener(e, go, { passive: true });
    Predator.step('sound', 'the mixer: listener, distance, pan, Doppler, muffling', function (dt, t, P) {
      S.frame(this, P, dt);
    }, 152);
    const d0 = this.R.core.hook('dispose');
    this.R.core.hook('dispose', function () {
      S.pause(true);
      return d0.apply(this, arguments);
    });
    Object.assign(GE, { sound: () => this.report(), clip: s => this.record(s) });
    R.commands.on('sound', () => this.levels(), 'what is playing: loudness, place, pan, muffling');
    R.commands.on('sound.start', () => {
      this.start();
      return this.report();
    }, 'start the sound (the browser needs a tap or key first)');
  }
  start() {
    if (this.ctx) {
      if (this.ctx.state !== 'running')
        this.ctx.resume().catch(() => { });
      this.paused = false;
      return true;
    }
    const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
    if (!AC) {
      this.err = 'no Web Audio here';
      return false;
    }
    try {
      const c = this.ctx = new AC();
      const m = this.node.master = c.createGain(), an = this.node.an = c.createAnalyser();
      an.fftSize = 1024;
      m.connect(an);
      an.connect(c.destination);
      for (const b of Object.keys(this.buses))
        if (b !== 'master') {
          const g = this.node[b] = c.createGain();
          g.gain.value = this.buses[b];
          g.connect(m);
        }
      if (this.wk && this.wk.attach(this, c)) {
        this.built = false;
        this.buildMs = 0;
      }
      else
        this.need(); /* the worklet engine (sound/pe_sound_worklet.js) makes the sounds itself: no bank is built until the old path is needed */
      for (const [n, b] of this.banks)
        if (b.src && !this.buf[n])
          fetch(b.src).then(r => r.arrayBuffer()).then(a => c.decodeAudioData(a)).then(d => {
            this.buf[n] = { buf: d, loop: false };
          }).catch(e => {
            b.err = String(e);
          });
      if (c.state !== 'running')
        c.resume().catch(() => { });
      return true;
    }
    catch (e) {
      this.err = String(e && e.message || e);
      this.ctx = null;
      return false;
    }
  }
  /* the bank, built the first time the main-thread path needs it */
  need() {
    if (this.built || !this.ctx)
      return;
    const t0 = performance.now();
    this.buf = Object.assign(SND_LIB.build(this.ctx), this.buf);
    this.built = true;
    this.buildMs = Math.round(performance.now() - t0);
  }
  pause(on) {
    if (!this.ctx)
      return;
    this.paused = on;
    if (on)
      this.ctx.suspend().catch(() => { });
    else
      this.ctx.resume().catch(() => { });
  }
  bank(name, src) {
    this.banks.set(name, { src, plays: 0 });
    return name;
  }
  bus(name, gain) {
    if (gain != null) {
      this.buses[name] = gain;
      const n = name === 'master' ? this.node.master : this.node[name];
      if (n)
        n.gain.value = gain;
    }
    return this.buses[name];
  }
  listener(pos, forward, up) {
    const E = this.ears;
    if (pos)
      E.pos = pos;
    if (forward)
      E.forward = forward;
    if (up)
      E.up = up;
    const f = E.forward, u = E.up;
    E.right = V3n([f[1] * u[2] - f[2] * u[1], f[2] * u[0] - f[0] * u[2], f[0] * u[1] - f[1] * u[0]]);
  }
  play(name, o = {}) {
    this.asked++;
    const b = this.banks.get(name);
    if (b)
      b.plays++;
    const id = this.nextId++, c = this.ctx, run = c && !this.paused && (c.state === 'running' || this.offline), wk = this.wk && this.wk.takes(name, o);
    if (run && wk)
      return this.wk.play(this, id, name, o); /* the audio-thread engine takes it (sound/pe_sound_worklet.js) */
    if (c && !wk && !this.built && !this.buf[name] && SND_LIB[name])
      this.need();
    const B = this.buf[name];
    if (!c || !B || !run)
      return o.loop ? this.v.set(id, { id, name, o, dead: true }) && id : id; /* no sound yet: a loop is kept and made when the mixer runs */
    if (this.v.size >= GE_SND_MAX && !o.loop) {
      let worst = null;
      for (const x of this.v.values())
        if (!x.loop && (!worst || x.t0 < worst.t0))
          worst = x;
      if (worst)
        this.stop(worst.id);
      else
        return id;
    }
    const s = c.createBufferSource();
    s.buffer = B.buf;
    s.loop = !!(o.loop || B.loop && o.loop !== false);
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 20000;
    const g = c.createGain();
    g.gain.value = 0;
    const h3 = this.hrtf && o.at && !o.global, pn = h3 ? Object.assign(c.createPanner(), { panningModel: 'HRTF', distanceModel: 'linear', rolloffFactor: 0, refDistance: 1, maxDistance: 1e7 }) : c.createStereoPanner ? c.createStereoPanner() : null;
    s.connect(f);
    f.connect(g);
    if (pn) {
      g.connect(pn);
      pn.connect(this.node[o.bus || 'effects'] || this.node.effects);
    }
    else
      g.connect(this.node[o.bus || 'effects'] || this.node.effects);
    const V = { id, name, src: s, f, g, pn, h3, loop: s.loop, p: o.at ? o.at.slice() : null, vel: o.vel || [0, 0, 0], r: o.r || 40, gain: o.gain ?? 1, rate: o.rate ?? 1, global: !!o.global || !o.at, bus: o.bus || 'effects', occ: 0, soft: 0, occT: 0, t0: c.currentTime, o, att: 0 };
    s.playbackRate.value = V.rate;
    this.mix(V, 0, true);
    s.start(c.currentTime + (o.delay || 0));
    s.onended = () => {
      if (!V.loop)
        this.drop(V);
    };
    this.v.set(id, V);
    return id;
  }
  set(id, o) {
    const V = this.v.get(id);
    if (!V)
      return false;
    if (o.at)
      V.p = o.at.slice();
    if (o.vel)
      V.vel = o.vel;
    if (o.gain != null)
      V.gain = o.gain;
    if (o.rate != null)
      V.rate = o.rate;
    return true;
  }
  stop(id) {
    const V = this.v.get(id);
    if (!V)
      return false;
    if (V.wk)
      V.wk.stop(V);
    if (V.src)
      try {
        V.src.stop();
      }
      catch (e) { }
    this.drop(V);
    return true;
  }
  drop(V) {
    this.v.delete(V.id);
    if (V.wk)
      V.wk.release(V);
    try {
      V.src && V.src.disconnect();
      V.f && V.f.disconnect();
      V.g && V.g.disconnect();
      V.pn && V.pn.disconnect();
    }
    catch (e) { }
  }
  /* one ray from the ears to the sound: the ground (eight height samples along the line) and walls (the spatial index's objects) muffle hard; trunks and bushes a little */
  occlude(V, P) {
    const e = this.ears.pos, p = V.p;
    let hard = 0, soft = 0;
    if (this.R.terrain.heightAt)
      for (let i = 1; i < 8; i++) {
        const k = i / 8, x = e[0] + (p[0] - e[0]) * k, y = e[1] + (p[1] - e[1]) * k, z = e[2] + (p[2] - e[2]) * k;
        if (this.R.terrain.heightAt(x, z) > y + .4) {
          hard = 1;
          break;
        }
      }
    const SP = this.R.spatial;
    if (SP && !hard) {
      const d = [p[0] - e[0], p[1] - e[1], p[2] - e[2]], L = Math.hypot(...d) || 1, dn = d.map(v => v / L), out = this._ids || (this._ids = new Int32Array(64));
      try {
        if (SP.ray('object', e, dn, L, out) > 0)
          hard = .8;
        soft = Math.min(.6, (SP.ray('trunk', e, dn, L, out) + SP.ray('bush', e, dn, L, out) * .5) * .12);
      }
      catch (err) { }
    }
    V.occ = hard;
    V.soft = soft;
  }
  mix(V, dt, now) {
    const c = this.ctx, E = this.ears, T = c.currentTime, tc = now ? 0 : .06;
    let gain = V.gain, pan = 0, rate = V.rate, cut = 20000;
    const P = this.P || {};
    if (!V.global && V.p) {
      const dx = V.p[0] - E.pos[0], dy = V.p[1] - E.pos[1], dz = V.p[2] - E.pos[2], d = Math.hypot(dx, dy, dz);
      if (d > V.r) {
        V.att = 0;
        V.gainNow = 0;
        if (V.wk)
          V.wk.param(V, 0, 0, V.rate, 20000, tc);
        else
          V.g.gain.setTargetAtTime(0, T, tc + .01);
        return;
      } /* past its radius: silent, nothing else worked out */
      const a = 1 - d / V.r;
      gain *= a * a;
      V.att = a * a;
      const inv = 1 / Math.max(d, 1e-3), ux = dx * inv, uy = dy * inv, uz = dz * inv;
      pan = (ux * E.right[0] + uy * E.right[1] + uz * E.right[2]) * Math.min(1, d / 2);
      if (P.soundDoppler !== false) {
        const vs = -(V.vel[0] * ux + V.vel[1] * uy + V.vel[2] * uz), vl = E.vel[0] * ux + E.vel[1] * uy + E.vel[2] * uz;
        rate *= Math.max(.5, Math.min(2, (343 + vl) / Math.max(50, 343 - vs)));
      }
      if (P.soundOcclusion !== false && !V.o.noOcc) {
        V.occT -= dt;
        if (V.occT <= 0) {
          V.occT = .2;
          this.occlude(V, P);
        }
        gain *= 1 - .55 * V.occ;
        cut = (18000 - 17200 * V.occ) * (1 - V.soft * .7);
      }
    }
    if (V.wk)
      V.wk.param(V, gain, pan, rate, cut, tc);
    else {
      V.g.gain.setTargetAtTime(gain, T, tc + .01);
      V.src.playbackRate.setTargetAtTime(rate, T, tc + .01);
      V.f.frequency.setTargetAtTime(cut, T, tc + .02);
    }
    if (V.pn) {
      if (V.h3) {
        if (V.p) {
          V.pn.positionX.setTargetAtTime(V.p[0], T, tc + .01);
          V.pn.positionY.setTargetAtTime(V.p[1], T, tc + .01);
          V.pn.positionZ.setTargetAtTime(V.p[2], T, tc + .01);
        }
      }
      else
        V.pn.pan.setTargetAtTime(Math.max(-1, Math.min(1, pan)), T, tc + .01);
    }
    V.rateNow = rate;
    V.panNow = pan;
    V.gainNow = gain;
  }
  frame(G, P, dt) {
    this.P = P;
    this.t += dt;
    const c = this.ctx;
    if (!c)
      return;
    if (P.sound === false) {
      if (c.state === 'running')
        this.pause(true);
      return;
    }
    if (this.paused)
      this.pause(false);
    this.node.master.gain.value = (P.soundVol ?? .8);
    if (this.node.ambience)
      this.node.ambience.gain.value = (P.soundAmb ?? 1);
    const eye = this.R.frame.eye || [0, 0, 0], cam = this.R.frame.cam || {};
    const vel = this.lastEye && dt > 0 ? [0, 1, 2].map(i => (eye[i] - this.lastEye[i]) / dt) : [0, 0, 0];
    this.lastEye = eye.slice();
    this.ears.vel = vel.map(v => Math.max(-200, Math.min(200, v)));
    this.listener(eye, cam.f || (cam.r && cam.u ? [cam.u[1] * cam.r[2] - cam.u[2] * cam.r[1], cam.u[2] * cam.r[0] - cam.u[0] * cam.r[2], cam.u[0] * cam.r[1] - cam.u[1] * cam.r[0]] : null), cam.u || null);
    if (cam.r)
      this.ears.right = cam.r;
    const hm = P.soundHRTF || 'Auto', T0 = this.R.tiers && this.R.tiers.now;
    this.hrtf = hm === 'On' || (hm === 'Auto' && /High|Super/.test(T0 || ''));
    const Ls = c.listener, E = this.ears;
    if (Ls && Ls.positionX) {
      const T = c.currentTime;
      Ls.positionX.setTargetAtTime(E.pos[0], T, .02);
      Ls.positionY.setTargetAtTime(E.pos[1], T, .02);
      Ls.positionZ.setTargetAtTime(E.pos[2], T, .02);
      Ls.forwardX.setTargetAtTime(E.forward[0], T, .02);
      Ls.forwardY.setTargetAtTime(E.forward[1], T, .02);
      Ls.forwardZ.setTargetAtTime(E.forward[2], T, .02);
      Ls.upX.setTargetAtTime(E.up[0], T, .02);
      Ls.upY.setTargetAtTime(E.up[1], T, .02);
      Ls.upZ.setTargetAtTime(E.up[2], T, .02);
    }
    for (const V of [...this.v.values()]) {
      if (V.dead) {
        if (c.state === 'running') {
          this.v.delete(V.id);
          const id2 = this.play(V.name, V.o);
          const N = this.v.get(id2);
          if (N) {
            this.v.delete(id2);
            N.id = V.id;
            this.v.set(V.id, N);
          }
        }
        continue;
      }
      this.mix(V, dt, false);
    }
  }
  levels() {
    let rms = -120;
    const an = this.node.an;
    if (an) {
      const d = new Float32Array(an.fftSize);
      an.getFloatTimeDomainData(d);
      let s = 0;
      for (const x of d)
        s += x * x;
      rms = +(10 * Math.log10(s / d.length + 1e-12)).toFixed(1);
    }
    const r = v => +(+v || 0).toFixed(2);
    return { state: this.ctx ? this.ctx.state : 'not started (needs a tap or key)', masterDb: rms, voices: [...this.v.values()].map(V => ({ name: V.name, hrtf: !!V.h3, engine: V.dead ? undefined : V.wk ? 'worklet' : 'main', at: V.p ? V.p.map(Math.round) : 'global', r: V.r, gain: r(V.gainNow), pan: r(V.panNow), rate: r(V.rateNow), muffled: r(V.occ), softened: r(V.soft), dead: !!V.dead })) };
  }
  record(sec = 3) {
    const c = this.ctx, cv = typeof canvas !== 'undefined' ? canvas : document.querySelector('canvas');
    if (!cv || !cv.captureStream || typeof MediaRecorder === 'undefined')
      return Promise.resolve({ error: 'recording is not available here' });
    const vs = cv.captureStream(30), tracks = [...vs.getVideoTracks()];
    if (c) {
      const d = this.node.rec || (this.node.rec = c.createMediaStreamDestination());
      this.node.master.connect(d);
      tracks.push(...d.stream.getAudioTracks());
    }
    const ms = new MediaStream(tracks), type = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t)) || '', rec = new MediaRecorder(ms, type ? { mimeType: type } : {}), parts = [];
    return new Promise(res => {
      rec.ondataavailable = e => {
        if (e.data && e.data.size)
          parts.push(e.data);
      };
      rec.onstop = () => {
        const b = new Blob(parts, { type: type || 'video/webm' });
        res({ url: URL.createObjectURL(b), bytes: b.size, type: b.type, audio: !!c, seconds: sec });
      };
      rec.start(250);
      setTimeout(() => rec.stop(), sec * 1000);
    });
  }
  report() {
    return { engine: this.wk && this.wk.inUse ? this.wk.inUse() : 'main', state: this.ctx ? this.ctx.state : 'not started', buildMs: this.buildMs, asked: this.asked, playing: this.v.size, sounds: Object.keys(this.buf).length || Object.keys(SND_LIB).filter(k => SND_LIB[k] && SND_LIB[k].make).length, banks: [...this.banks].map(([n, b]) => ({ name: n, src: b.src, plays: b.plays })), buses: { ...this.buses }, error: this.err || undefined };
  }
}
function V3n(a) {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
}
