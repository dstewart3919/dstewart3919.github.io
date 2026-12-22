/* =====================================================================
   Predator Engine · sound · the sound bank (sound/pe_sound_bank.js): SND_LIB, sounds made in code. No files to fetch: each sound is a short recipe that
   fills an audio buffer once, the first time the mixer starts (about a third of a second of work in all). A recipe gets (data, rate, rnd) and fills data, a
   Float32Array of the sound's length. Loops are made to join without a click. To add a sound: add a recipe here, then play it by name (Sound.play('name', ...)).
   Recorded files can sit beside these later (Sound.bank(name, url)); the mixer treats both the same.
   wind, surf, rain           ambience loops (noise shaped by filters and swells)
   engine, jet                engine loops; the mixer bends their pitch with speed (and the Doppler shift)
   step_grass, step_sand, step_hard, step_snow, step_water        footsteps by ground
   thump, splash, shot, thunder, chirp, bell, knock                one-shots
   crackle, hum               the effect object's loops (fire, electricity)
   ===================================================================== */
const SND_LIB = (() => {
  const TAU = Math.PI * 2;
  /* a one-pole low-pass run in place: cut-off in Hz */
  const lp = (d, rate, hz) => {
    const a = 1 - Math.exp(-TAU * hz / rate);
    let y = 0;
    for (let i = 0; i < d.length; i++) {
      y += a * (d[i] - y);
      d[i] = y;
    }
    return d;
  };
  const hp = (d, rate, hz) => {
    const a = Math.exp(-TAU * hz / rate);
    let y = 0, x0 = 0;
    for (let i = 0; i < d.length; i++) {
      const x = d[i];
      y = a * (y + x - x0);
      x0 = x;
      d[i] = y;
    }
    return d;
  };
  const norm = (d, peak = .9) => {
    let m = 0;
    for (const v of d)
      m = Math.max(m, Math.abs(v));
    if (m > 0)
      for (let i = 0; i < d.length; i++)
        d[i] *= peak / m;
    return d;
  };
  /* a loop: the last 0.25 s is faded into the first, so it joins without a click */
  const loop = (d, rate) => {
    const n = Math.min(d.length >> 2, rate * .25 | 0), L = d.length;
    for (let i = 0; i < n; i++) {
      const k = i / n;
      d[i] = d[i] * k + d[L - n + i] * (1 - k);
    }
    return d.subarray(0, L - n);
  };
  const noise = (d, rnd) => {
    for (let i = 0; i < d.length; i++)
      d[i] = rnd() * 2 - 1;
    return d;
  };
  const brown = (d, rnd) => {
    let y = 0;
    for (let i = 0; i < d.length; i++) {
      y = (y + (rnd() * 2 - 1) * .06) * .996;
      d[i] = y;
    }
    return d;
  };
  const env = (d, rate, a, dcy) => {
    for (let i = 0; i < d.length; i++) {
      const t = i / rate;
      d[i] *= Math.min(1, t / a) * Math.exp(-t / dcy);
    }
    return d;
  };
  const step = (lo, hi, dcy, crunch) => (d, rate, rnd) => {
    noise(d, rnd);
    if (crunch)
      for (let i = 0; i < d.length; i++)
        d[i] *= rnd() < crunch ? 2.5 : .4;
    lp(d, rate, hi);
    hp(d, rate, lo);
    env(d, rate, .004, dcy);
    return norm(d, .8);
  };
  return {
    wind: { s: 6, loop: true, make(d, rate, rnd) {
        brown(d, rnd);
        for (let i = 0; i < d.length; i++) {
          const t = i / rate;
          d[i] *= .55 + .45 * Math.sin(t * .9 + Math.sin(t * .37) * 2.);
        }
        lp(d, rate, 700);
        return norm(d, .7);
      } },
    surf: { s: 8, loop: true, make(d, rate, rnd) {
        noise(d, rnd);
        lp(d, rate, 1400);
        hp(d, rate, 60);
        for (let i = 0; i < d.length; i++) {
          const t = i / rate, w = (t % 4) / 4, crash = Math.pow(Math.sin(Math.PI * Math.min(1, w * 1.4)), 3);
          d[i] *= .18 + crash * .82;
        }
        return norm(d, .75);
      } },
    rain: { s: 4, loop: true, make(d, rate, rnd) {
        noise(d, rnd);
        for (let i = 0; i < d.length; i++)
          if (rnd() < .0015)
            d[i] += (rnd() < .5 ? -1 : 1) * 4;
        hp(d, rate, 900);
        lp(d, rate, 7000);
        return norm(d, .5);
      } },
    engine: { s: 1, loop: true, make(d, rate, rnd) {
        const f = 55;
        for (let i = 0; i < d.length; i++) {
          const t = i / rate;
          let v = 0;
          for (let h = 1; h <= 9; h++)
            v += Math.sin(TAU * f * h * t + h * h * .7) / h * (h % 2 ? 1 : .6);
          v += Math.sin(TAU * f * .5 * t) * .5;
          d[i] = Math.tanh(v * 1.4) + (rnd() * 2 - 1) * .08;
        }
        lp(d, rate, 2200);
        return norm(d, .6);
      } },
    jet: { s: 2, loop: true, make(d, rate, rnd) {
        noise(d, rnd);
        lp(d, rate, 2600);
        hp(d, rate, 180);
        for (let i = 0; i < d.length; i++) {
          const t = i / rate;
          d[i] = d[i] * .7 + Math.sin(TAU * 92 * t) * .25 + Math.sin(TAU * 184 * t) * .12;
        }
        return norm(d, .6);
      } },
    step_grass: { s: .22, make: step(400, 3500, .05, .15) }, step_sand: { s: .25, make: step(250, 1800, .07, .05) }, step_hard: { s: .14, make: step(900, 6000, .022, 0) },
    step_snow: { s: .3, make: step(300, 2600, .09, .35) }, step_water: { s: .35, make(d, rate, rnd) {
        noise(d, rnd);
        lp(d, rate, 1800);
        hp(d, rate, 200);
        env(d, rate, .01, .09);
        for (let i = 0; i < d.length; i++) {
          const t = i / rate;
          d[i] += Math.sin(TAU * (500 + 900 * t) * t) * Math.exp(-t * 25) * .4;
        }
        return norm(d, .8);
      } },
    thump: { s: .5, make(d, rate, rnd) {
        for (let i = 0; i < d.length; i++) {
          const t = i / rate;
          d[i] = Math.sin(TAU * (70 - 40 * t) * t) * Math.exp(-t * 9) + (rnd() * 2 - 1) * Math.exp(-t * 40) * .5;
        }
        lp(d, rate, 900);
        return norm(d, .9);
      } },
    splash: { s: .9, make(d, rate, rnd) {
        noise(d, rnd);
        lp(d, rate, 3000);
        hp(d, rate, 150);
        env(d, rate, .01, .22);
        return norm(d, .85);
      } },
    shot: { s: .35, make(d, rate, rnd) {
        for (let i = 0; i < d.length; i++) {
          const t = i / rate;
          d[i] = Math.sin(TAU * (1400 * Math.exp(-t * 14) + 120) * t) * Math.exp(-t * 12) * .7 + (rnd() * 2 - 1) * Math.exp(-t * 60) * .6;
        }
        return norm(d, .8);
      } },
    thunder: { s: 5, make(d, rate, rnd) {
        brown(d, rnd);
        for (let i = 0; i < d.length; i++) {
          const t = i / rate;
          d[i] *= Math.min(1, t / .08) * Math.exp(-t / 1.4) * (1 + .8 * Math.max(0, Math.sin(t * 7.3 + Math.sin(t * 2.1) * 3)));
        }
        lp(d, rate, 320);
        return norm(d, .95);
      } },
    chirp: { s: .6, make(d, rate, rnd) {
        for (let k = 0; k < 3; k++) {
          const t0 = k * .17 + rnd() * .03, f0 = 2600 + rnd() * 900;
          for (let i = t0 * rate | 0; i < Math.min(d.length, (t0 + .09) * rate); i++) {
            const t = i / rate - t0;
            d[i] += Math.sin(TAU * (f0 + t * 9000 * (k % 2 ? -1 : 1)) * t) * Math.sin(Math.PI * t / .09);
          }
        }
        return norm(d, .5);
      } },
    crackle: { s: 4, loop: true, make(d, rate, rnd) {
        noise(d, rnd);
        lp(d, rate, 900);
        for (let i = 0; i < d.length; i++)
          d[i] *= .12;
        for (let k = 0; k < d.length / rate * 38; k++) {
          const t0 = (rnd() * d.length) | 0, a = .3 + rnd() * .9, L = (.002 + rnd() * .012) * rate;
          for (let i = 0; i < L && t0 + i < d.length; i++)
            d[t0 + i] += (rnd() * 2 - 1) * a * Math.exp(-i / (L * .3));
        }
        hp(d, rate, 120);
        return norm(d, .7);
      } },
    hum: { s: 2, loop: true, make(d, rate, rnd) {
        for (let i = 0; i < d.length; i++) {
          const t = i / rate;
          d[i] = Math.sin(TAU * 60 * t) * .5 + Math.sin(TAU * 120 * t) * .35 + Math.sin(TAU * 180 * t + 1) * .2 + (Math.sin(TAU * 3.1 * t) > .96 ? (rnd() * 2 - 1) * .8 : 0) + (rnd() * 2 - 1) * .05;
        }
        lp(d, rate, 3000);
        return norm(d, .6);
      } },
    knock: { s: .25, make(d, rate, rnd) {
        for (let i = 0; i < d.length; i++) {
          const t = i / rate;
          d[i] = Math.sin(TAU * (260 - 120 * t) * t) * Math.exp(-t * 28) + (rnd() * 2 - 1) * Math.exp(-t * 90) * .6;
        }
        return norm(d, .8);
      } },
    bell: { s: 2.5, make(d, rate) {
        for (let i = 0; i < d.length; i++) {
          const t = i / rate;
          d[i] = (Math.sin(TAU * 520 * t) + .6 * Math.sin(TAU * 520 * 2.76 * t) * Math.exp(-t * 2) + .4 * Math.sin(TAU * 520 * 5.4 * t) * Math.exp(-t * 4)) * Math.exp(-t * 1.6);
        }
        return norm(d, .7);
      } },
    /* builds every buffer: one call, the first time the mixer starts */
    build(ctx) {
      const out = {};
      let seed = 1;
      const rnd = () => {
        seed = (seed * 16807) % 2147483647;
        return seed / 2147483647;
      };
      for (const [k, v] of Object.entries(this)) {
        if (typeof v !== 'object' || !v.make)
          continue;
        const n = Math.max(1, Math.round(v.s * ctx.sampleRate));
        let d = new Float32Array(n);
        d = v.make(d, ctx.sampleRate, rnd) || d;
        if (v.loop)
          d = loop(d, ctx.sampleRate);
        const b = ctx.createBuffer(1, d.length, ctx.sampleRate);
        b.copyToChannel(d, 0);
        out[k] = { buf: b, loop: !!v.loop };
      }
      return out;
    }
  };
})();
