/* =====================================================================
   Predator Engine · sound · sound on the audio thread (sound/pe_sound_worklet.js): class PESoundWorkletEngine, class SoundWorkletSystem (SndWk). v186.
   Until now every sound was a buffer filled on the main thread and played through Web Audio nodes made per sound on the main thread. This adds a second
   engine: one AudioWorklet processor (sound/pe_sound_synth.js, loaded from a Blob URL) that makes the sounds itself, sample by sample, on the audio thread.
   The main thread only sends small messages:
   play    [id, name, audio time, gain, pan, pitch, muffling cut-off, loop, send]   the sound starts on that exact sample (thunder late by its distance too)
   stop    [id, audio time]
   levels  one block of numbers a frame for the voices that changed: gain (bus and ambience level folded in), pan, pitch (Doppler), cut-off, glide time
   So a slow or stalled frame cannot crackle or delay a sound that is running or already asked for: the worklet keeps playing and glides to the last levels.
   The mixer (sound/pe_sound.js) is unchanged in what it works out (distance, pan, Doppler, the muffling ray): only where the result goes differs.
   3D panning by head shape (HRTF) keeps working: the worklet has a few plain outputs ("sends"), each into one Web Audio panner; a voice that wants HRTF takes a
   free send, the rest pan left-right in the worklet. A fixed pool of GE_SND_MAX voices is the hard cap. No bank is built in this mode (the third of a second
   at the first tap is gone); a sound the synth has no patch for (a recorded file given to Sound.bank) plays on the old path, which builds the bank then.
   Setting (Sound): Sound engine = Audio thread (worklet) | Main thread (as before). Where AudioWorklet is missing, or the module or the processor fails, the
   main-thread engine takes over by itself (running loops are made again there) and the Report says why.
   Commands: sound.engine (which engine, voices, messages a second, underruns), sound.test (2 s of scripted sounds through both engines in an
   OfflineAudioContext: loudness per sound compared, no bad samples, no clipping, render time), sound.testall (every sound alone, both engines).
   Report line: SndWk.line(). GE.soundEngine(), GE.soundTest(), GE.soundCalib() (the patch levels measured again).
   ===================================================================== */
const GE_SNDW_ENGINES = ['Audio thread (worklet)', 'Main thread (as before)'];
class PESoundWorkletEngine {
  constructor(ctx, dest, o = {}) {
    this.ctx = ctx;
    this.dest = dest;
    this.max = o.max || GE_SND_MAX;
    this.ns = o.sends ?? 6;
    this.state = 'loading';
    this.q = [];
    this.pb = new Float32Array(6 * GE_SND_MAX);
    this.pn = 0;
    this.posts = 0;
    this.cmds = 0;
    this.st = null;
    this.sends = [];
    this.err = '';
    this.S = null;
    this.t0 = performance.now();
    this.loadMs = 0;
    this.ready = this.load();
  }
  static can(ctx) {
    return !!(ctx && ctx.audioWorklet && typeof AudioWorkletNode !== 'undefined' && typeof Blob !== 'undefined' && typeof URL !== 'undefined');
  }
  load() {
    const c = this.ctx;
    let url = '';
    const made = () => {
      const n = this.node = new AudioWorkletNode(c, 'pe-synth', { numberOfInputs: 0, numberOfOutputs: 1 + this.ns, outputChannelCount: [2, ...new Array(this.ns).fill(1)], processorOptions: { max: this.max, sends: this.ns } });
      n.connect(this.dest, 0);
      n.port.onmessage = e => this.heard(e.data);
      n.onprocessorerror = () => this.fail('the processor stopped with an error');
      this.loadMs = Math.round(performance.now() - this.t0);
      this.state = 'ready';
      const q = this.q;
      this.q = [];
      for (const m of q) {
        if (m[0] === 'p' && m[3] < c.currentTime)
          m[3] = c.currentTime;
        this.post(m);
      } /* asked for while the module loaded: they start now */
      if (url)
        URL.revokeObjectURL(url);
      return true;
    };
    try {
      url = URL.createObjectURL(new Blob([PESNDW_SRC()], { type: 'application/javascript' }));
      return c.audioWorklet.addModule(url).then(made).catch(e => {
        this.fail(String(e && e.message || e));
        return false;
      });
    }
    catch (e) {
      this.fail(String(e && e.message || e));
      return Promise.resolve(false);
    }
  }
  /* the worklet is gone: loops go back to the mixer as "to be made" (it makes them on the old path), one-shots are dropped */
  fail(why) {
    if (this.state === 'failed')
      return;
    this.state = 'failed';
    this.err = why;
    this.q = [];
    try {
      this.node && this.node.disconnect();
    }
    catch (e) { }
    const S = this.S;
    if (!S)
      return;
    for (const V of [...S.v.values()])
      if (V.wk === this) {
        this.release(V);
        if (V.loop)
          S.v.set(V.id, { id: V.id, name: V.name, o: V.o, dead: true });
        else
          S.v.delete(V.id);
      }
  }
  post(m) {
    if (this.state === 'loading') {
      this.q.push(m);
      return;
    }
    if (this.state !== 'ready')
      return;
    try {
      this.node.port.postMessage(m);
      this.posts++;
    }
    catch (e) {
      this.fail(String(e && e.message || e));
    }
  }
  takes(name) {
    return this.state !== 'failed' && !!PE_SYNTH.PATCH[name];
  }
  /* a free send for a voice that wants 3D panning: one Web Audio panner per send, made the first time */
  sendFor(V) {
    if (this.state !== 'ready')
      return -1;
    for (let i = 0; i < this.ns; i++) {
      let s = this.sends[i];
      if (s && s.used)
        continue;
      if (!s) {
        const pn = Object.assign(this.ctx.createPanner(), { panningModel: 'HRTF', distanceModel: 'linear', rolloffFactor: 0, refDistance: 1, maxDistance: 1e7 });
        this.node.connect(pn, 1 + i);
        pn.connect(this.dest);
        s = this.sends[i] = { pn, used: false };
      }
      s.used = true;
      if (V.p && s.pn.positionX) {
        const T = this.ctx.currentTime;
        s.pn.positionX.cancelScheduledValues(T);
        s.pn.positionY.cancelScheduledValues(T);
        s.pn.positionZ.cancelScheduledValues(T);
        s.pn.positionX.setValueAtTime(V.p[0], T);
        s.pn.positionY.setValueAtTime(V.p[1], T);
        s.pn.positionZ.setValueAtTime(V.p[2], T);
      }
      return i;
    }
    return -1;
  }
  /* the mixer's play, for a sound the synth makes: the same voice record, no nodes */
  play(S, id, name, o) {
    const c = this.ctx, PT = PE_SYNTH.PATCH[name];
    this.S = S;
    if (S.v.size >= GE_SND_MAX && !o.loop) {
      let worst = null;
      for (const x of S.v.values())
        if (!x.loop && (!worst || x.t0 < worst.t0))
          worst = x;
      if (worst)
        S.stop(worst.id);
      else
        return id;
    }
    const loop = !!(o.loop || PT[2] && o.loop !== false);
    const V = { id, name, wk: this, live: false, src: null, f: null, g: null, pn: null, h3: false, send: -1, loop, p: o.at ? o.at.slice() : null, vel: o.vel || [0, 0, 0], r: o.r || 40, gain: o.gain ?? 1, rate: o.rate ?? 1, global: !!o.global || !o.at, bus: o.bus || 'effects', occ: 0, soft: 0, occT: 0, t0: c.currentTime, o, att: 0, w: [0, 0, 1, 20000] };
    if (S.hrtf && o.at && !o.global) {
      V.send = this.sendFor(V);
      if (V.send >= 0) {
        V.h3 = true;
        V.pn = this.sends[V.send].pn;
      }
    }
    S.mix(V, 0, true);
    const w = V.w;
    this.cmds++;
    this.post(['p', id, name, c.currentTime + (o.delay || 0), w[0], w[1], V.rate, w[2], w[3], loop ? 1 : 0, V.send]);
    V.live = true;
    S.v.set(id, V);
    return id;
  }
  /* what the mixer worked out for a voice this frame; sent only if it changed */
  param(V, gain, pan, rate, cut, tc) {
    const S = this.S, bn = S && (S.node[V.bus] || S.node.effects);
    if (bn)
      gain *= bn.gain.value;
    if (V.h3)
      pan = 0;
    pan = Math.max(-1, Math.min(1, pan));
    const w = V.w;
    if (V.live && Math.abs(w[0] - gain) < 1e-4 && Math.abs(w[1] - pan) < 1e-3 && Math.abs(w[2] - rate) < 1e-4 && Math.abs(w[3] - cut) < 1)
      return;
    w[0] = gain;
    w[1] = pan;
    w[2] = rate;
    w[3] = cut;
    if (!V.live)
      return;
    if (this.pn >= GE_SND_MAX)
      this.flush();
    const b = this.pb, i = this.pn++ * 6;
    b[i] = V.id;
    b[i + 1] = gain;
    b[i + 2] = pan;
    b[i + 3] = rate;
    b[i + 4] = cut;
    b[i + 5] = tc;
    this.cmds++;
  }
  flush() {
    if (this.pn) {
      this.post(this.pb.slice(0, this.pn * 6));
      this.pn = 0;
    }
  }
  stop(V) {
    this.flush();
    this.cmds++;
    this.post(['s', V.id, this.ctx.currentTime]);
  }
  release(V) {
    if (V.send >= 0 && this.sends[V.send])
      this.sends[V.send].used = false;
    V.send = -1;
  }
  /* a message there and back: resolves when the audio thread has handled everything posted before it */
  ping() {
    return new Promise(r => {
      const n = this.pings = (this.pings || 0) + 1;
      (this.waits || (this.waits = new Map())).set(n, r);
      this.post(['ping', n]);
      setTimeout(() => {
        if (this.waits.delete(n))
          r(false);
      }, 2000);
    });
  }
  heard(d) {
    this.st = d;
    if (d.pong && this.waits && this.waits.has(d.pong)) {
      const r = this.waits.get(d.pong);
      this.waits.delete(d.pong);
      r(true);
    }
    const S = this.S;
    if (d.ended && S)
      for (const id of d.ended) {
        const V = S.v.get(id);
        if (V && V.wk === this && !V.loop)
          S.drop(V);
      }
  }
  close() {
    this.state = 'failed';
    this.err = 'closed';
    try {
      this.node && this.node.port.postMessage(['x']);
      this.node && this.node.disconnect();
      for (const s of this.sends)
        s && s.pn.disconnect();
    }
    catch (e) { }
  }
}
/* the 2 s of scripted sounds for the test: steps on a few materials round the listener, impacts, a shot, a muffled splash, a bell, over a bed of rain that drops in level and stops */
const GE_SNDW_SCRIPT = [{ t: 0, key: 'bed', name: 'rain', o: { global: true, loop: true, gain: .12, bus: 'ambience' } },
  { t: .05, w: .16, name: 'step_grass', o: { at: [2, 0, 0], r: 30, gain: .8 } }, { t: .25, w: .16, name: 'step_gravel', o: { at: [-3, 0, 1], r: 30, gain: .8, rate: 1.1 } }, { t: .45, w: .2, name: 'step_metal', o: { at: [0, 0, -2], r: 30, gain: .8, rate: .92 } },
  { t: .7, w: .2, name: 'thump', o: { at: [4, 0, -4], r: 60, gain: .7, rate: 1.4 } }, { t: .95, w: .15, name: 'knock', o: { at: [-6, 1, -3], r: 60, gain: .7, rate: .9 } }, { t: 1.15, w: .2, name: 'shot', o: { at: [0, 0, -12], r: 90, gain: .6 } },
  { t: 1.4, w: .25, name: 'splash', o: { at: [8, 0, 2], r: 140, gain: .8, testOcc: 1 } }, { t: 1.7, w: .28, name: 'bell', o: { global: true, gain: .4 } },
  { t: 1.0, set: 'bed', o: { gain: .05 } }, { t: 1.85, stop: 'bed' }];
class SoundWorkletSystem extends PESystem {
  static key = 'soundwk';
  static needs = ['sound'];
  static uses = ['commands']; /* asked for when they are there */
  constructor() {
    super('sound.worklet', { label: 'Sound on the audio thread: one worklet makes the sounds, the mixer sends levels', file: 'sound/pe_sound_worklet.js', groups: ['Sound'], isOn: P => P.sound !== false });
    this.eng = null;
    this.on = true;
    this.why = '';
    this.rate = 0;
    this.rt = 0;
    this.p0 = 0;
    this.c0 = 0;
    this.cps = 0;
    this.test = null;
  }
  init(R) {
    this.R = R;
    R.sound.wk = this;
    Predator.step('sound.worklet', 'sound engine: one block of levels a frame to the audio thread', (dt, t, P) => this.frame(dt, P), 153);
    R.commands.on('sound.engine', () => this.report(), 'which sound engine runs: audio thread (worklet) or main thread; voices, messages a second, underruns');
    R.commands.on('sound.test', () => this.selfTest().then(r => r.summary || r.error), '2 s of scripted sounds through both sound engines, offline: loudness per sound compared, render time');
    R.commands.on('sound.testall', () => this.selfTest('all').then(r => r.summary || r.error), 'every sound alone through both sound engines, offline');
    if (typeof GE !== 'undefined')
      Object.assign(GE, { soundEngine: () => this.report(), soundTest: w => this.selfTest(w), soundCalib: () => this.calib() });
  }
  P() {
    return typeof state !== 'undefined' && state.game_engine ? state.game_engine.fx : {};
  }
  /* called by the mixer when it has made its audio context: true = the worklet engine is being loaded and the bank need not be built */
  attach(S, c) {
    this.on = this.P().soundEngine !== GE_SNDW_ENGINES[1];
    if (this.eng) {
      this.eng.close();
      this.eng = null;
    }
    if (!this.on) {
      this.why = '';
      return false;
    }
    if (!PESoundWorkletEngine.can(c)) {
      this.why = 'no AudioWorklet here';
      return false;
    }
    this.eng = new PESoundWorkletEngine(c, S.node.master);
    this.eng.S = S;
    this.why = '';
    return true;
  }
  takes(name, o) {
    const e = this.eng;
    return !!(this.on && e && e.takes(name));
  }
  play(S, id, name, o) {
    return this.eng.play(S, id, name, o);
  }
  /* the setting changed: the running loops are handed back to the mixer as "to be made", so the next frame makes them on the other engine; one-shots finish where they are */
  swap(S) {
    for (const V of [...S.v.values()]) {
      if (V.dead || !V.loop)
        continue;
      const k = { id: V.id, name: V.name, o: { ...V.o, at: V.p || V.o.at, vel: V.vel, gain: V.gain, rate: V.rate }, dead: true };
      S.stop(V.id);
      S.v.set(k.id, k);
    }
  }
  frame(dt, P) {
    const S = this.R.sound, c = S.ctx;
    if (!c)
      return;
    const want = P.soundEngine !== GE_SNDW_ENGINES[1];
    if (want !== this.on) {
      this.on = want;
      if (want && (!this.eng || this.eng.state === 'failed')) {
        if (PESoundWorkletEngine.can(c)) {
          this.eng = new PESoundWorkletEngine(c, S.node.master);
          this.eng.S = S;
          this.why = '';
        }
        else
          this.why = 'no AudioWorklet here';
      }
      this.swap(S);
    }
    const e = this.eng;
    if (!e)
      return;
    if (e.state === 'failed' && e.err && e.err !== 'closed')
      this.why = e.err;
    e.flush();
    this.rt += dt;
    if (this.rt >= 1) {
      this.rate = (e.posts - this.p0) / this.rt;
      this.cps = (e.cmds - this.c0) / this.rt;
      this.p0 = e.posts;
      this.c0 = e.cmds;
      this.rt = 0;
    }
  }
  tested() {
    const r = this.test;
    return r ? ` · offline test (${r.what}): ${r.ok ? 'pass' : 'FAIL'}, worst ${r.worstDiffDb} dB apart over ${r.rows.length} sounds, render ${r.worklet.renderMs} ms worklet / ${r.main.renderMs} ms main for ${r.seconds} s` : '';
  }
  inUse() {
    const e = this.eng;
    return this.on && e && e.state !== 'failed' ? 'worklet' : 'main';
  }
  underruns() {
    const S = this.R.sound, c = S.ctx, ps = c && c.playbackStats, e = this.eng;
    if (ps && typeof ps.underrunEvents === 'number')
      return { n: ps.underrunEvents, by: 'the browser\'s count' };
    if (e && e.st && this.inUse() === 'worklet')
      return { n: e.st.under, by: 'guessed from the clock on the audio thread', gapMs: Math.round(e.st.gapMs) };
    return { n: null, by: 'not measurable here' };
  }
  report() {
    const S = this.R.sound, e = this.eng, st = e && e.st, u = this.underruns();
    let wkV = 0;
    for (const V of S.v.values())
      if (V.wk && !V.dead)
        wkV++;
    return { setting: this.P().soundEngine || GE_SNDW_ENGINES[0], engine: this.inUse() === 'worklet' ? 'audio thread (worklet)' : 'main thread', fallback: this.on && this.inUse() === 'main' ? (this.why || (S.ctx ? 'the worklet did not load' : 'sound not started yet')) : undefined,
      state: e ? e.state : 'none', context: S.ctx ? S.ctx.state : 'not started', loadMs: e ? e.loadMs : undefined, voices: S.v.size, onWorklet: wkV, cap: GE_SND_MAX, messagesPerSec: +this.rate.toFixed(1), valuesPerSec: +this.cps.toFixed(1), posts: e ? e.posts : 0,
      worklet: st ? { voices: st.on, peak: st.peak, started: st.started, taken: st.stolen, refused: st.refused, late: st.late, lateMs: +(+st.lateMs).toFixed(1), badSamples: st.nan, softClipped: st.clip, messages: st.msgs, blocks: st.blocks, sampleRate: st.sr } : undefined,
      underruns: u.n, underrunsBy: u.by, patches: Object.keys(PE_SYNTH.PATCH).length, lastTest: this.test ? this.test.summary : undefined };
  }
  line() {
    const S = this.R.sound, e = this.eng, st = e && e.st, u = this.underruns(), wk = this.inUse() === 'worklet';
    if (!S.ctx)
      return `sound engine: not started yet (set to ${wk || this.on ? 'audio thread (worklet)' : 'main thread'})` + this.tested();
    const un = u.n == null ? 'underruns not measurable here' : `underruns ${u.n} (${u.by})`;
    if (!wk)
      return `sound engine: main thread (${this.on ? 'fallback: ' + (this.why || 'the worklet did not load') : 'as before, by the setting'}) · voices ${S.v.size} of ${GE_SND_MAX} · ${un}` + this.tested();
    return `sound engine: audio thread (worklet${e.state === 'loading' ? ', loading' : ''}) · voices ${st ? st.on : 0} of ${GE_SND_MAX} (most ${st ? st.peak : 0}; mixer has ${S.v.size}) · ${this.rate.toFixed(1)} messages/s (${this.cps.toFixed(0)} values/s) · started ${st ? st.started : 0}, taken ${st ? st.stolen : 0}, late ${st ? st.late : 0}${st && st.late ? ' (worst ' + Math.round(st.lateMs) + ' ms)' : ''} · ${un}` + this.tested();
  }
  /* the patch levels measured again (what PATCH holds was measured this way at 48 kHz) */
  calib(rate = 48000) {
    const o = {};
    for (const n of Object.keys(PE_SYNTH.PATCH))
      o[n] = +PE_SYNTH.calib(rate, n, 12).toPrecision(4);
    return o;
  }
  /* the same script through one engine, offline: a mixer of its own on an OfflineAudioContext (the real play, mix and stop code of sound/pe_sound.js) */
  async runOffline(script, sec, rate, useWk) {
    const c = new OfflineAudioContext(2, Math.round(sec * rate), rate), S = Object.create(Object.getPrototypeOf(this.R.sound)), t0 = performance.now();
    Object.assign(S, { ctx: c, offline: true, built: false, banks: new Map(), buf: {}, v: new Map(), buses: { master: 1, effects: 1, ambience: 1, music: 1, voice: 1 }, node: {}, ears: { pos: [0, 0, 0], forward: [0, 0, -1], up: [0, 1, 0], right: [1, 0, 0], vel: [0, 0, 0] }, nextId: 1, asked: 0, paused: false, hrtf: false, t: 0, err: '', P: { soundDoppler: false, soundOcclusion: true } });
    S.occlude = V => {
      V.occ = V.o.testOcc || 0;
      V.soft = 0;
    };
    const m = S.node.master = c.createGain();
    m.connect(c.destination);
    for (const b of ['effects', 'ambience', 'music', 'voice']) {
      const g = S.node[b] = c.createGain();
      g.connect(m);
    }
    let eng = null;
    if (useWk) {
      if (!PESoundWorkletEngine.can(c))
        return { error: 'no AudioWorklet in an offline context here' };
      eng = new PESoundWorkletEngine(c, m, { sends: 0 });
      eng.S = S;
      if (!await eng.ready)
        return { error: 'worklet: ' + eng.err };
      S.wk = eng;
    }
    else {
      S.buf = SND_LIB.build(c);
      S.built = true;
    }
    const setupMs = performance.now() - t0, ids = {};
    for (const e of script)
      if (e.name) {
        const id = S.play(e.name, { ...e.o, delay: e.t });
        if (e.key)
          ids[e.key] = id;
      }
    for (const e of script)
      if (e.set || e.stop)
        c.suspend(e.t).then(() => {
          const id = ids[e.set || e.stop], V = S.v.get(id);
          if (e.stop)
            S.stop(id);
          else if (V) {
            S.set(id, e.o);
            S.mix(V, .016, false);
          }
          if (eng) {
            eng.flush();
            return eng.ping();
          }
        }).then(() => c.resume());
    if (eng)
      c.suspend(0).then(() => eng.ping()).then(() => c.resume()); /* offline, the render would run ahead of the messages: hold the first sample until the audio thread has them */
    const t1 = performance.now(), buf = await c.startRendering(), renderMs = performance.now() - t1;
    await new Promise(r => setTimeout(r, 0));
    return { L: buf.getChannelData(0), R: buf.getChannelData(1), setupMs, renderMs, st: eng && eng.st, posts: eng ? eng.posts : 0, cmds: eng ? eng.cmds : 0 };
  }
  /* what the synth costs: the full pool (GE_SND_MAX voices, every kind of sound) for one second, on this thread -> ms */
  bench(rate = 48000) {
    const e = PE_SYNTH.make(rate, GE_SND_MAX, 0), nm = Object.keys(PE_SYNTH.PATCH), L = new Float32Array(128), R = new Float32Array(128);
    for (let i = 0; i < GE_SND_MAX; i++)
      e.start(i + 1, nm[i % nm.length], 0, .05, 0, 1, 1, 18000, 1, -1, 0);
    const t0 = performance.now();
    for (let f = 0; f < rate; f += 128) {
      L.fill(0);
      R.fill(0);
      e.render(L, R, [], 128, f);
    }
    return +(performance.now() - t0).toFixed(1);
  }
  /* both engines, compared. what='all': every sound alone (loops for 1.2 s) instead of the scripted 2 s */
  async selfTest(what, rate = 48000, tolDb = 2.5) {
    if (typeof OfflineAudioContext === 'undefined')
      return { error: 'no OfflineAudioContext here' };
    let script = GE_SNDW_SCRIPT, sec = 2;
    if (what === 'all') {
      script = [];
      let t = .02;
      for (const [n, p] of Object.entries(PE_SYNTH.PATCH)) {
        const w = p[2] ? 1.2 : Math.min(p[1], 1.5);
        script.push({ t, w, name: n, key: n, o: { global: true, gain: .8, loop: !!p[2] } });
        if (p[2] || p[1] > w)
          script.push({ t: t + w, stop: n });
        t += w + .08;
      }
      sec = Math.ceil(t * 10) / 10;
    }
    const A = await this.runOffline(script, sec, rate, true), B = await this.runOffline(script, sec, rate, false);
    if (A.error || B.error)
      return { error: A.error || B.error };
    const db = x => 10 * Math.log10(x + 1e-12), win = (X, a, b) => {
      let s = 0, sl = 0, i0 = Math.round(a * rate), i1 = Math.min(X.L.length, Math.round(b * rate));
      for (let i = i0; i < i1; i++) {
        s += X.L[i] * X.L[i] + X.R[i] * X.R[i];
        sl += X.L[i] * X.L[i];
      }
      return { db: db(s / (2 * Math.max(1, i1 - i0))), left: s > 0 ? sl / s : .5 };
    };
    const scan = X => {
      let bad = 0, peak = 0;
      for (const d of [X.L, X.R])
        for (let i = 0; i < d.length; i++) {
          const x = d[i];
          if (!(x === x))
            bad++;
          else if (Math.abs(x) > peak)
            peak = Math.abs(x);
        }
      return { bad, peak: +peak.toFixed(3), clipped: peak >= .999 };
    };
    const rows = [];
    let worst = 0, worstPan = 0;
    for (const e of script)
      if (e.name && e.w) {
        const a = win(A, e.t, e.t + e.w), b = win(B, e.t, e.t + e.w), d = a.db - b.db;
        worst = Math.max(worst, Math.abs(d));
        worstPan = Math.max(worstPan, Math.abs(a.left - b.left));
        rows.push({ name: e.name, t: e.t, workletDb: +a.db.toFixed(1), mainDb: +b.db.toFixed(1), diffDb: +d.toFixed(2), leftShare: [+a.left.toFixed(2), +b.left.toFixed(2)] });
      }
    const sa = scan(A), sb = scan(B), full = this.bench(rate), ok = worst <= tolDb && worstPan <= .08 && !sa.bad && !sb.bad && !sa.clipped && rows.every(r => r.workletDb > -70);
    const r = { ok, what: what || 'script', seconds: sec, sampleRate: rate, toleranceDb: tolDb, worstDiffDb: +worst.toFixed(2), worstPanDiff: +worstPan.toFixed(3), worklet: { ...sa, setupMs: +A.setupMs.toFixed(1), renderMs: +A.renderMs.toFixed(1), xRealtime: +(sec * 1000 / A.renderMs).toFixed(0), posts: A.posts, values: A.cmds, st: A.st, fullPoolMsPerSecond: full },
      main: { ...sb, setupMs: +B.setupMs.toFixed(1), renderMs: +B.renderMs.toFixed(1), xRealtime: +(sec * 1000 / B.renderMs).toFixed(0) }, rows };
    r.summary = `sound test (${r.what}, ${sec} s offline): ${ok ? 'pass' : 'FAIL'} · worst loudness difference ${r.worstDiffDb} dB of ${tolDb} allowed over ${rows.length} sounds · bad samples ${sa.bad}+${sb.bad} · peak ${sa.peak} worklet, ${sb.peak} main · render ${r.worklet.renderMs} ms worklet (setup ${r.worklet.setupMs}), ${r.main.renderMs} ms main (bank ${r.main.setupMs}) · the synth with all ${GE_SND_MAX} voices: ${full} ms a second of sound`;
    this.test = r;
    return r;
  }
}
