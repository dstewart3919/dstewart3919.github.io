/* All the sound, made as it is needed from noise and a few tones: there are no recordings to load. One graph
   (makeSound) with voices that are always there and are turned up and down (engines, wind, re-entry, beams, the
   burning world, the jump), and one-off bangs.
   Everything outside goes through one filter: open in air, closing to a dull rumble felt through the hull as the air
   thins out.
   Browsers allow sound only after a touch, so nothing starts until then. */
import { MUTE, ENGINES_LIT, keep } from '../engine/settings.js';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x)),
  lerp = (a, b, t) => a + (b - a) * t;

export function makeSound(ctx) {
  const sr = ctx.sampleRate,
    now = () => ctx.currentTime,
    G = (v = 0) => {
      const g = ctx.createGain();
      g.gain.value = v;
      return g;
    },
    F = (type, f, q = 0.7) => {
      const b = ctx.createBiquadFilter();
      b.type = type;
      b.frequency.value = f;
      b.Q.value = q;
      return b;
    };
  const master = G(0.9),
    press = ctx.createDynamicsCompressor();
  press.threshold.value = -16;
  press.ratio.value = 6;
  press.attack.value = 0.004;
  press.release.value = 0.22;
  const curb = ctx.createWaveShaper(),
    cv = new Float32Array(1025);
  for (let i = 0; i < 1025; i++) cv[i] = Math.tanh((i / 512 - 1) * 1.7) * 0.86;
  curb.curve = cv;
  master.connect(press);
  press.connect(curb);
  curb.connect(ctx.destination); /* never harsh, and the low notes gain overtones a small speaker can play */
  const outside = F('lowpass', 18000, 0.3),
    outG = G(1);
  outside.connect(outG);
  outG.connect(master); // what comes through the air
  const noise = (secs, brown) => {
    const b = ctx.createBuffer(1, sr * secs, sr),
      d = b.getChannelData(0);
    let l = 0;
    const n = d.length;
    for (let i = 0; i < n; i++) {
      const w = Math.random() * 2 - 1;
      if (brown) {
        l = (l + 0.022 * w) / 1.022;
        d[i] = l * 3.4;
      } else d[i] = w * 0.6;
    }
    const k = (sr * 0.25) | 0;
    for (let i = 0; i < k; i++) {
      const t = i / k;
      d[i] = d[i] * t + d[n - k + i] * (1 - t);
    }
    return { b, end: (n - k) / sr };
  }; // the end is folded into the start, so it loops without a click
  const white = noise(3),
    brown = noise(5, true),
    crack = (() => {
      const b = ctx.createBuffer(1, sr * 4, sr),
        d = b.getChannelData(0);
      for (let k = 0; k < 150; k++) {
        const at = (Math.random() * (d.length - 900)) | 0,
          a = Math.pow(Math.random(), 3),
          n = 60 + Math.random() * 700;
        for (let i = 0; i < n; i++) d[at + i] += (Math.random() * 2 - 1) * a * Math.exp((-i / n) * 5);
      }
      return { b, end: 4 };
    })();
  const loop = (s, rate = 1) => {
      const n = ctx.createBufferSource();
      n.buffer = s.b;
      n.loop = true;
      n.loopEnd = s.end;
      n.playbackRate.value = rate;
      n.start();
      return n;
    },
    osc = (type, f, det = 0) => {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = f;
      o.detune.value = det;
      o.start();
      return o;
    };
  const to = (p, v, s = 0.08) => p.setTargetAtTime(v, now(), s),
    chain = (...n) => {
      for (let i = 1; i < n.length; i++) n[i - 1].connect(n[i]);
      return n[n.length - 1];
    };
  // engines: a hum from the hull and a roar outside
  const eR = F('lowpass', 300, 0.6),
    eRg = G(),
    eH = F('lowpass', 210, 1.2),
    eHg = G(),
    e1 = osc('sawtooth', 46),
    e2 = osc('sawtooth', 46, 9),
    e3 = osc('triangle', 92, -6);
  chain(loop(brown), eR, eRg, outside);
  e1.connect(eH);
  e2.connect(eH);
  e3.connect(eH);
  chain(eH, eHg, master);
  const eA = F('bandpass', 900, 0.8),
    eAg = G();
  chain(loop(white, 0.9), eA, eAg, outside);
  // wind, and the fire of re-entry with its crackle
  const wF = F('bandpass', 600, 0.6),
    wG = G();
  chain(loop(white, 0.7), wF, wG, outside);
  const hF = F('lowpass', 420, 0.5),
    hG = G(),
    hC = G(),
    hCf = F('highpass', 700);
  chain(loop(brown, 1.4), hF, hG, master);
  chain(loop(crack, 0.8), hCf, hC, master);
  // beams
  const bO = osc('sawtooth', 88),
    bO2 = osc('square', 131),
    bF = F('lowpass', 900, 3),
    bG = G(),
    bL = osc('sine', 11),
    bLg = G(160);
  bO.connect(bF);
  bO2.connect(bF);
  bL.connect(bLg);
  bLg.connect(bF.frequency);
  chain(bF, bG, master);
  // a world on fire, breaking
  const qF = F('lowpass', 95, 0.8),
    qG = G(),
    qC = G(),
    qCf = F('lowpass', 1400);
  chain(loop(brown, 0.7), qF, qG, master);
  chain(loop(crack, 0.33), qCf, qC, master);
  // the jump
  const jO = [osc('sawtooth', 60), osc('sawtooth', 60, 11), osc('triangle', 120, -7)],
    jF = F('lowpass', 200, 5),
    jG = G(),
    jN = F('bandpass', 300, 1.4),
    jNg = G(),
    jL = osc('sine', 0.7),
    jLg = G(180);
  jO.forEach(o => o.connect(jF));
  jL.connect(jLg);
  jLg.connect(jF.frequency);
  chain(jF, jG, master);
  chain(loop(white), jN, jNg, master);
  let vac = 0,
    was = null;
  return {
    master,
    get on() {
      return ctx.state === 'running';
    },
    /** every frame. s: { burn, air 0..1, wind 0..1, heat, beam (null or how high), fire 0..1, crack 0..1, jump: phase,
        push, space (seen from orbit) } */
    update(s) {
      vac = 1 - s.air;
      to(outside.frequency, lerp(18000, 260, Math.pow(vac, 0.6)), 0.3);
      to(outG.gain, lerp(1, 0.55, vac), 0.3);
      const p = clamp((s.burn - 0.3) / 1.4, 0, 1.9),
        lit = ENGINES_LIT ? 1 : clamp(s.burn / 0.25, 0, 1), // cut: only the hull's own quiet hum is left
        k = s.fly;
      to(eR.frequency, 130 + 520 * p);
      to(eRg.gain, k * lit * (0.05 + 0.6 * p) * (s.landed ? 0.35 : 1));
      to(eH.frequency, 120 + 260 * p);
      to(eHg.gain, k * (0.009 + 0.013 * lit + 0.055 * p));
      for (const [o, f] of [
        [e1, 40],
        [e2, 40],
        [e3, 80],
      ])
        to(o.frequency, f * (1 + 0.55 * p), 0.15);
      to(eA.frequency, 500 + 1500 * p);
      to(eAg.gain, k * 0.085 * p * p);
      to(wF.frequency, 260 + 1300 * s.wind);
      to(wG.gain, k * 0.24 * s.wind);
      to(hF.frequency, 180 + 620 * s.heat);
      to(hG.gain, k * 0.95 * s.heat);
      to(hC.gain, k * 0.42 * s.heat * s.heat);
      const b = s.beam;
      if (b) {
        to(bO.frequency, 88 * b, 0.05);
        to(bO2.frequency, 131.5 * b, 0.05);
        to(bF.frequency, 700 * b + 300, 0.05);
      }
      to(bG.gain, b ? 0.1 : 0, b ? 0.03 : 0.12);
      to(qF.frequency, 60 + 120 * s.crack + 30 * s.fire);
      to(qG.gain, 0.45 * s.fire + 0.75 * s.crack, 0.3);
      to(qC.gain, 0.25 * s.fire + 0.6 * s.crack, 0.3);
      const j = s.jump,
        q = s.push;
      if (j) {
        const f = j === 'charge' ? 55 * Math.pow(9, q) : j === 'tunnel' ? 110 : 110 * Math.pow(0.4, 1 - q);
        jO.forEach((o, i) => to(o.frequency, f * (i === 2 ? 2 : i ? 1.004 : 1), j === 'charge' ? 0.06 : 0.25));
        to(jF.frequency, j === 'charge' ? 200 + 2600 * q * q : j === 'tunnel' ? 520 : 200 + 400 * q, 0.15);
        to(jG.gain, j === 'charge' ? 0.02 + 0.13 * q : j === 'tunnel' ? 0.13 : 0.12 * q, 0.1);
        to(jN.frequency, j === 'charge' ? 300 + 2400 * q : j === 'tunnel' ? 900 : 300 + 900 * q, 0.2);
        to(jNg.gain, j === 'charge' ? 0.25 * q * q : j === 'tunnel' ? 0.34 : 0.3 * q, 0.12);
      } else {
        to(jG.gain, 0, 0.2);
        to(jNg.gain, 0, 0.25);
      }
      if (j !== was) {
        if (j === 'tunnel') this.boom(0.75, 1.6, 0.4);
        if (j === 'out') this.boom(0.95, 2.6, 0.5);
        was = j;
      }
    },
    /** a bang. loud 0..1, long: seconds, dull 0..1 (far off, or through the hull) */
    boom(loud, long = 2, dull = 0.3, delay = 0) {
      const t = now() + delay,
        n = ctx.createBufferSource();
      n.buffer = brown.b;
      n.loop = true;
      n.loopEnd = brown.end;
      const f = F('lowpass', 2400 * (1 - dull) + 160, 0.5),
        g = G(0);
      f.frequency.setValueAtTime(2800 * (1 - dull) + 420, t);
      f.frequency.exponentialRampToValueAtTime(105, t + long);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(1.7 * loud, t + 0.012 + 0.1 * dull);
      g.gain.exponentialRampToValueAtTime(0.0008, t + long);
      chain(n, f, g, master);
      n.start(t, Math.random() * 3);
      n.stop(t + long + 0.05);
      const o = ctx.createOscillator(),
        og = G(0);
      o.frequency.setValueAtTime(lerp(95, 58, dull), t);
      o.frequency.exponentialRampToValueAtTime(24, t + long * 0.7);
      og.gain.setValueAtTime(0.0001, t);
      og.gain.exponentialRampToValueAtTime(0.8 * loud, t + 0.02);
      og.gain.exponentialRampToValueAtTime(0.0008, t + long * 0.75);
      chain(o, og, master);
      o.start(t);
      o.stop(t + long);
      if (dull < 0.6) {
        const c = ctx.createBufferSource(),
          cf = F('highpass', 500),
          cg = G(0);
        c.buffer = crack.b;
        cg.gain.setValueAtTime(0.5 * loud * (1 - dull), t);
        cg.gain.exponentialRampToValueAtTime(0.0008, t + long * 0.8);
        chain(c, cf, cg, master);
        c.start(t, Math.random() * 2);
        c.stop(t + long);
      }
    },
    /** the double crack of a sonic boom */
    sonic() {
      this.boom(0.8, 0.9, 0.12);
      this.boom(0.65, 1.4, 0.25, 0.13);
    },
    /** a tiny click (the counter) or, with pitch, a grain glancing off the hull */
    tick(loud = 0.3, pitch = 0) {
      const t = now(),
        n = ctx.createBufferSource(),
        f = F(pitch ? 'bandpass' : 'highpass', pitch ? 1500 + 3800 * pitch : 2600, pitch ? 9 : 0.7),
        g = G(0),
        long = pitch ? 0.16 : 0.018;
      n.buffer = white.b;
      n.loop = true;
      g.gain.setValueAtTime(loud * (pitch ? 1.1 : 0.45), t);
      g.gain.exponentialRampToValueAtTime(0.0008, t + long);
      chain(n, f, g, master);
      n.start(t, Math.random());
      n.stop(t + long + 0.02);
    },
    /** a shot from the blasters: a hard click and a tone that falls three octaves. Heard through the hull as well */
    blaster(loud = 1) {
      const t = now(),
        k = 0.94 + 0.12 * Math.random(),
        long = 0.17,
        o = ctx.createOscillator(),
        o2 = ctx.createOscillator(),
        f = F('lowpass', 5200, 2.5),
        g = G(0);
      o.type = 'sawtooth';
      o2.type = 'square';
      o.frequency.setValueAtTime(1750 * k, t);
      o.frequency.exponentialRampToValueAtTime(190 * k, t + long);
      o2.frequency.setValueAtTime(1180 * k, t);
      o2.frequency.exponentialRampToValueAtTime(95 * k, t + long);
      f.frequency.setValueAtTime(5200, t);
      f.frequency.exponentialRampToValueAtTime(500, t + long);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.13 * loud, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0006, t + long);
      o.connect(f);
      o2.connect(f);
      chain(f, g, master);
      for (const q of [o, o2]) {
        q.start(t);
        q.stop(t + long + 0.02);
      }
      this.tick(0.22 * loud);
    },
    /** a bolt lands: a short crack with some weight in it. loud: less the further off */
    zap(loud = 0.5) {
      const t = now(),
        n = ctx.createBufferSource(),
        long = 0.14 + 0.22 * loud,
        f = F('lowpass', 900 + 3800 * loud, 0.8),
        g = G(0);
      n.buffer = white.b;
      n.loop = true;
      f.frequency.setValueAtTime(900 + 3800 * loud, t);
      f.frequency.exponentialRampToValueAtTime(140, t + long);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.42 * loud, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0006, t + long);
      chain(n, f, g, master);
      n.start(t, Math.random() * 2);
      n.stop(t + long + 0.02);
    },
    /** something thrown: a rush of air falling in pitch */
    whoosh(loud = 0.3, long = 1.2) {
      const t = now(),
        n = ctx.createBufferSource(),
        f = F('bandpass', 1600, 1.1),
        g = G(0);
      n.buffer = white.b;
      n.loop = true;
      f.frequency.setValueAtTime(1900, t);
      f.frequency.exponentialRampToValueAtTime(240, t + long);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(loud, t + long * 0.25);
      g.gain.exponentialRampToValueAtTime(0.0008, t + long);
      chain(n, f, g, master);
      n.start(t, Math.random());
      n.stop(t + long + 0.05);
    },
  };
}

/* ----- the game's one ----- */
let S = null,
  ctx = null,
  muted = false;

muted = MUTE;

const wake = () => {
  if (muted || document.hidden) return;
  if (!ctx) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    try {
      ctx = new C();
      S = makeSound(ctx);
    } catch (e) {
      ctx = S = null;
      return;
    }
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
};

for (const k of ['pointerdown', 'pointerup', 'touchend', 'keydown']) addEventListener(k, wake, { passive: true });

addEventListener('visibilitychange', () => {
  if (!ctx) return;
  if (document.hidden) ctx.suspend();
  else wake();
});

const live =
  fn =>
  (...a) => {
    if (S && !muted && ctx.state === 'running') fn(...a);
  };

export const Sound = {
  get muted() {
    return muted;
  },
  toggle() {
    muted = !muted;
    keep('mute', muted ? '1' : '0');
    if (muted) {
      if (ctx) ctx.suspend();
    } else wake();
    return muted;
  },
  update: live(s => S.update(s)),
  boom: live((...a) => S.boom(...a)),
  sonic: live(() => S.sonic()),
  whoosh: live((...a) => S.whoosh(...a)),
  tick: live((...a) => S.tick(...a)),
  blaster: live((...a) => S.blaster(...a)),
  zap: live((...a) => S.zap(...a)),
};
