/* =====================================================================
   Predator Engine · sound · the synth that runs on the audio thread (sound/pe_sound_synth.js): peSynthCore, peSynthProc, PE_SYNTH, PESNDW_SRC. v186.
   The same sounds as the bank (sound/pe_sound_bank.js, SND_LIB, and the step sounds of sound/pe_steps.js), but made sample by sample while they play
   instead of filled into buffers first. Two functions, written as plain code so they can be checked like any other, and shipped to the audio thread as text:
   peSynthCore()   the synth itself, nothing but arithmetic (no Web Audio in it, so it also runs here and in a test):
             PATCH     one line per sound: [kind, seconds, loops, peak, level, numbers]. The kinds: nb = a noise burst (band of noise, an attack and
                 a decay, optional grit, optional tones: every footstep and the splash), thump, shot, knock, bell, thunder, chirp, and the beds
                 wind, surf, rain, engine, jet, crackle, hum. 'level' is what the bank's "make the loudest sample = peak" comes to, measured once
                 (PE_SYNTH.calib; tools: GE.soundCalib()) since a sound that is still being made has no loudest sample yet.
             make(sampleRate, maxVoices, sends) -> a mixer with a fixed pool of voices (nothing is allocated while it runs):
             start(id,name,time,gain,pan,rate0,rate,cut,loop,send,frameNow)   a voice; time is audio time in seconds: it starts on that exact sample
             param(id,gain,pan,rate,cut,tc)   new targets; the voice glides to them (the same time constants as the main-thread mixer)
             stop(id,time,frameNow)           a 4 ms fade, then the voice is free
             render(L,R,sends,n,frame0)       n samples of every voice: the sound at its pitch (made at the bank's speed and read at 'rate', as a
                              buffer would be), the muffling low-pass, gain, left-right pan; or straight to a send (3D panning)
             Pool full: the oldest one-shot is taken; if all are loops the new one is refused. A sample that is not a number silences the block.
   peSynthProc(K)  the AudioWorkletProcessor round it ('pe-synth'): messages in (small arrays: play, stop, a block of parameters), counters out twice a
           second (voices, started, taken, late, underruns guessed from the clock) with the ids of the one-shots that ended.
   PESNDW_SRC() is the module text (both functions); sound/pe_sound_worklet.js loads it from a Blob URL and talks to it.
   ===================================================================== */
function peSynthCore() {
  const TAU = Math.PI * 2, M = 2147483647;
  const R = v => (v.seed = (v.seed * 16807) % M) / M; /* the bank's random numbers, one stream per voice */
  const N1 = v => ((v.seed = (v.seed * 16807) % M) / M) * 2 - 1;
  const lpA = (sr, hz) => 1 - Math.exp(-TAU * hz / sr), hpA = (sr, hz) => Math.exp(-TAU * hz / sr);
  /* each kind: (sample rate, numbers) -> a function that gives the next sample of a voice (v.n = which sample, v.y0.. = filter memory, v.q = spare numbers) */
  const KIND = {
    nb(sr, p) {
      const aL = lpA(sr, p.hi), aH = hpA(sr, p.lo), cr = p.cr || 0, a = p.a || .004, d = p.d, tn = p.tones || [], x = p.x || '';
      return v => {
        const t = v.n / sr;
        let s = N1(v);
        if (cr)
          s *= R(v) < cr ? 2.5 : .4;
        v.y0 += aL * (s - v.y0);
        v.y1 = aH * (v.y1 + v.y0 - v.y2);
        v.y2 = v.y0;
        let o = v.y1 * Math.min(1, t / a) * Math.exp(-t / d);
        for (let i = 0; i < tn.length; i++) {
          const q = tn[i];
          o += Math.sin(TAU * (q[0] + (q[1] - q[0]) * Math.min(1, t * 8)) * t) * Math.exp(-t / q[2]) * q[3];
        }
        if (x === 'water')
          o += Math.sin(TAU * (500 + 900 * t) * t) * Math.exp(-t * 25) * .4;
        else if (x === 'mud')
          o += Math.sin(TAU * (260 - 500 * t) * t) * Math.exp(-Math.pow((t - .12) / .05, 2)) * .6;
        return o;
      };
    },
    thump(sr) {
      const aL = lpA(sr, 900);
      return v => {
        const t = v.n / sr, s = Math.sin(TAU * (70 - 40 * t) * t) * Math.exp(-t * 9) + N1(v) * Math.exp(-t * 40) * .5;
        v.y0 += aL * (s - v.y0);
        return v.y0;
      };
    },
    shot(sr) {
      return v => {
        const t = v.n / sr;
        return Math.sin(TAU * (1400 * Math.exp(-t * 14) + 120) * t) * Math.exp(-t * 12) * .7 + N1(v) * Math.exp(-t * 60) * .6;
      };
    },
    knock(sr) {
      return v => {
        const t = v.n / sr;
        return Math.sin(TAU * (260 - 120 * t) * t) * Math.exp(-t * 28) + N1(v) * Math.exp(-t * 90) * .6;
      };
    },
    bell(sr) {
      return v => {
        const t = v.n / sr;
        return (Math.sin(TAU * 520 * t) + .6 * Math.sin(TAU * 520 * 2.76 * t) * Math.exp(-t * 2) + .4 * Math.sin(TAU * 520 * 5.4 * t) * Math.exp(-t * 4)) * Math.exp(-t * 1.6);
      };
    },
    thunder(sr) {
      const aL = lpA(sr, 320);
      return v => {
        const t = v.n / sr;
        v.y0 = (v.y0 + N1(v) * .06) * .996;
        const s = v.y0 * Math.min(1, t / .08) * Math.exp(-t / 1.4) * (1 + .8 * Math.max(0, Math.sin(t * 7.3 + Math.sin(t * 2.1) * 3)));
        v.y1 += aL * (s - v.y1);
        return v.y1;
      };
    },
    chirp(sr) {
      return v => {
        const q = v.q;
        if (v.n === 0)
          for (let k = 0; k < 3; k++) {
            q[k * 2] = k * .17 + R(v) * .03;
            q[k * 2 + 1] = 2600 + R(v) * 900;
          }
        const t = v.n / sr;
        let o = 0;
        for (let k = 0; k < 3; k++) {
          const tt = t - q[k * 2];
          if (tt >= 0 && tt < .09)
            o += Math.sin(TAU * (q[k * 2 + 1] + tt * 9000 * (k % 2 ? -1 : 1)) * tt) * Math.sin(Math.PI * tt / .09);
        }
        return o;
      };
    },
    wind(sr) {
      const aL = lpA(sr, 700);
      return v => {
        const t = v.n / sr;
        v.y0 = (v.y0 + N1(v) * .06) * .996;
        const s = v.y0 * (.55 + .45 * Math.sin(t * .9 + Math.sin(t * .37) * 2));
        v.y1 += aL * (s - v.y1);
        return v.y1;
      };
    },
    surf(sr) {
      const aL = lpA(sr, 1400), aH = hpA(sr, 60);
      return v => {
        const t = v.n / sr, s = N1(v);
        v.y0 += aL * (s - v.y0);
        v.y1 = aH * (v.y1 + v.y0 - v.y2);
        v.y2 = v.y0;
        const w = (t % 4) / 4, c = Math.sin(Math.PI * Math.min(1, w * 1.4));
        return v.y1 * (.18 + c * c * c * .82);
      };
    },
    rain(sr) {
      const aH = hpA(sr, 900), aL = lpA(sr, 7000);
      return v => {
        let s = N1(v);
        if (R(v) < .0015)
          s += (R(v) < .5 ? -1 : 1) * 4;
        v.y1 = aH * (v.y1 + s - v.y2);
        v.y2 = s;
        v.y0 += aL * (v.y1 - v.y0);
        return v.y0;
      };
    },
    engine(sr) {
      const aL = lpA(sr, 2200), f = 55;
      return v => {
        const t = v.n / sr;
        let s = 0;
        for (let h = 1; h <= 9; h++)
          s += Math.sin(TAU * f * h * t + h * h * .7) / h * (h % 2 ? 1 : .6);
        s += Math.sin(TAU * f * .5 * t) * .5;
        s = Math.tanh(s * 1.4) + N1(v) * .08;
        v.y0 += aL * (s - v.y0);
        return v.y0;
      };
    },
    jet(sr) {
      const aL = lpA(sr, 2600), aH = hpA(sr, 180);
      return v => {
        const t = v.n / sr, s = N1(v);
        v.y0 += aL * (s - v.y0);
        v.y1 = aH * (v.y1 + v.y0 - v.y2);
        v.y2 = v.y0;
        return v.y1 * .7 + Math.sin(TAU * 92 * t) * .25 + Math.sin(TAU * 184 * t) * .12;
      };
    },
    crackle(sr) {
      const aL = lpA(sr, 900), aH = hpA(sr, 120), pr = 38 / sr;
      return v => {
        const q = v.q;
        v.y0 += aL * (N1(v) - v.y0);
        let s = v.y0 * .12;
        if (R(v) < pr) {
          const j = (q[9] = (q[9] + 1) % 3) * 3;
          q[j] = .3 + R(v) * .9;
          q[j + 1] = (.002 + R(v) * .012) * sr;
          q[j + 2] = 0;
        } /* a pop begins: how loud, how long */
        for (let j = 0; j < 9; j += 3)
          if (q[j + 2] < q[j + 1]) {
            s += N1(v) * q[j] * Math.exp(-q[j + 2] / (q[j + 1] * .3));
            q[j + 2]++;
          }
        v.y1 = aH * (v.y1 + s - v.y2);
        v.y2 = s;
        return v.y1;
      };
    },
    hum(sr) {
      const aL = lpA(sr, 3000);
      return v => {
        const t = v.n / sr, s = Math.sin(TAU * 60 * t) * .5 + Math.sin(TAU * 120 * t) * .35 + Math.sin(TAU * 180 * t + 1) * .2 + (Math.sin(TAU * 3.1 * t) > .96 ? N1(v) * .8 : 0) + N1(v) * .05;
        v.y0 += aL * (s - v.y0);
        return v.y0;
      };
    }
  };
  /* name: [kind, seconds, loops, peak, level, numbers]. Level is measured (calib), see the header. */
  const PATCH = {
    wind: ['wind', 6, 1, .7, .5557], surf: ['surf', 8, 1, .75, 1.215], rain: ['rain', 4, 1, .5, .17], engine: ['engine', 1, 1, .6, .5744], jet: ['jet', 2, 1, .6, .7288],
    step_grass: ['nb', .22, 0, .8, .8791, { lo: 400, hi: 3500, d: .05, cr: .15 }], step_sand: ['nb', .25, 0, .8, 1.54, { lo: 250, hi: 1800, d: .07, cr: .05 }], step_hard: ['nb', .14, 0, .8, 1.428, { lo: 900, hi: 6000, d: .022 }],
    step_snow: ['nb', .3, 0, .8, .7427, { lo: 300, hi: 2600, d: .09, cr: .35 }], step_water: ['nb', .35, 0, .8, 1.197, { lo: 200, hi: 1800, a: .01, d: .09, x: 'water' }],
    thump: ['thump', .5, 0, .9, .8351], splash: ['nb', .9, 0, .85, 1.339, { lo: 150, hi: 3000, a: .01, d: .22 }], shot: ['shot', .35, 0, .8, .6585], thunder: ['thunder', 5, 0, .95, .6355], chirp: ['chirp', .6, 0, .5, .5001],
    crackle: ['crackle', 4, 1, .7, .4811], hum: ['hum', 2, 1, .6, .414], knock: ['knock', .25, 0, .8, .5506], bell: ['bell', 2.5, 0, .7, .3561],
    step_dirt: ['nb', .2, 0, .8, .8955, { lo: 180, hi: 2200, a: .005, d: .045, cr: .2, tones: [[110, 70, .03, .35]] }], step_pavement: ['nb', .16, 0, .8, 1.062, { lo: 1200, hi: 8000, a: .002, d: .018, tones: [[180, 120, .015, .25]] }],
    step_mud: ['nb', .34, 0, .8, 1.199, { lo: 120, hi: 1200, a: .012, d: .08, x: 'mud' }], step_gravel: ['nb', .26, 0, .8, .5264, { lo: 700, hi: 6500, a: .004, d: .07, cr: .45 }],
    step_wood: ['nb', .22, 0, .8, .6257, { lo: 300, hi: 3500, a: .002, d: .03, tones: [[190, 170, .06, .7], [420, 400, .03, .3]] }], step_ice: ['nb', .2, 0, .75, .5837, { lo: 1500, hi: 9000, a: .001, d: .02, cr: .1, tones: [[2400, 2100, .04, .25]] }],
    step_metal: ['nb', .4, 0, .75, .4888, { lo: 600, hi: 7000, a: .001, d: .015, tones: [[523, 523, .25, .6], [1290, 1290, .12, .4], [2170, 2170, .07, .25]] }]
  };
  const blank = () => ({ on: false, id: 0, fn: null, N: 0, k: 1, n: 0, pos: 0, s0: 0, s1: 0, seed: 1, y0: 0, y1: 0, y2: 0, q: new Float64Array(12), primed: false, done: false, startF: 0, stopF: -1, born: 0, loop: false, send: -1,
    g: 0, gT: 0, pan: 0, panT: 0, gl: .7071, gr: .7071, rate: 1, rateT: 1, cut: 20000, cutT: 20000, cutC: 0, tc: 0, tcK: -1, kg: 1, kb: 1, kc: 1, b0: 1, b1: 0, b2: 0, a1: 0, a2: 0, z1: 0, z2: 0 });
  /* the level that makes the loudest sample of a sound = its peak: the average over a few random streams */
  function calib(sr, name, runs) {
    const p = PATCH[name], fn = KIND[p[0]](sr, p[5] || {}), N = Math.round(p[1] * sr);
    let sum = 0;
    runs = runs || 8;
    for (let r = 0; r < runs; r++) {
      const v = blank();
      v.seed = 1 + r * 7919;
      let m = 0;
      for (v.n = 0; v.n < N; v.n++) {
        const a = Math.abs(fn(v));
        if (a > m)
          m = a;
      }
      sum += m;
    }
    return p[3] / (sum / runs);
  }
  function make(sr, maxV, nSend) {
    maxV = maxV || 32;
    const gens = {}, V = [], FADE = Math.max(1, Math.round(sr * .004));
    let seed = 4711, nOn = 0;
    for (let i = 0; i < maxV; i++)
      V.push(blank());
    const st = { on: 0, peak: 0, cap: maxV, started: 0, stolen: 0, refused: 0, late: 0, lateMs: 0, nan: 0, clip: 0, ended: [] };
    const patch = n => {
      let g = gens[n];
      if (g === undefined) {
        const p = PATCH[n];
        g = gens[n] = p && KIND[p[0]] ? { fn: KIND[p[0]](sr, p[5] || {}), N: Math.round(p[1] * sr), loop: !!p[2], k: p[4] || 1 } : null;
      }
      return g;
    };
    const find = id => {
      for (let i = 0; i < maxV; i++)
        if (V[i].on && V[i].id === id)
          return V[i];
      return null;
    };
    const fresh = v => {
      v.n = 0;
      v.y0 = v.y1 = v.y2 = 0;
      v.q.fill(0);
    };
    const free = v => {
      if (v.on) {
        v.on = false;
        nOn--;
      }
    };
    const next = v => {
      if (v.n >= v.N) {
        if (v.loop)
          fresh(v);
        else {
          v.n++;
          return 0;
        }
      }
      const s = v.fn(v);
      v.n++;
      return s;
    };
    return { st, voices: V,
      define(name, p) {
        PATCH[name] = p;
        delete gens[name];
      },
      start(id, name, t, gain, pan, rate0, rate, cut, loop, send, f) {
        const g = patch(name);
        if (!g) {
          st.refused++;
          st.ended.push(id);
          return false;
        }
        let v = null;
        for (let i = 0; i < maxV; i++)
          if (!V[i].on) {
            v = V[i];
            break;
          }
        if (!v) {
          for (let i = 0; i < maxV; i++) {
            const w = V[i];
            if (!w.loop && (!v || w.born < v.born))
              v = w;
          }
          if (!v) {
            st.refused++;
            st.ended.push(id);
            return false;
          }
          st.stolen++;
          st.ended.push(v.id);
          v.on = false;
          nOn--;
        } /* the hard cap: the oldest one-shot goes */
        const sf = Math.round(t * sr);
        if (sf < f - sr * .02) {
          st.late++;
          st.lateMs = Math.max(st.lateMs, (f - sf) / sr * 1000);
        }
        v.on = true;
        nOn++;
        v.id = id;
        v.fn = g.fn;
        v.k = g.k;
        v.loop = !!loop;
        v.N = loop && g.loop ? Infinity : g.N;
        fresh(v);
        v.pos = 0;
        v.s0 = v.s1 = 0;
        v.primed = false;
        v.done = false;
        seed = (seed * 16807) % M;
        v.seed = seed;
        v.startF = Math.max(f, sf);
        v.stopF = -1;
        v.born = f + st.started * 1e-6;
        v.send = send >= 0 && send < nSend ? send : -1;
        v.g = 0;
        v.gT = gain;
        v.pan = 0;
        v.panT = pan;
        v.gl = v.gr = Math.SQRT1_2;
        v.rate = rate0 > 0 ? rate0 : 1;
        v.rateT = rate > 0 ? rate : 1;
        v.cut = 20000;
        v.cutT = cut > 0 ? cut : 20000;
        v.cutC = 0;
        v.tc = 0;
        v.tcK = -1;
        v.z1 = v.z2 = 0;
        st.started++;
        if (nOn > st.peak)
          st.peak = nOn;
        return true;
      },
      param(id, gain, pan, rate, cut, tc) {
        const v = find(id);
        if (!v)
          return false;
        v.gT = gain;
        v.panT = pan;
        if (rate > 0)
          v.rateT = rate;
        if (cut > 0)
          v.cutT = cut;
        v.tc = tc > 0 ? tc : 0;
        return true;
      },
      stop(id, t, f) {
        const v = find(id);
        if (!v)
          return false;
        v.stopF = Math.max(f, Math.round(t * sr));
        if (v.stopF <= v.startF && !v.primed)
          free(v);
        return true;
      },
      reset() {
        for (const v of V)
          free(v);
      },
      render(L, Rr, S, n, f0) {
        const ny = sr * .5 - 10;
        for (let vi = 0; vi < maxV; vi++) {
          const v = V[vi];
          if (!v.on)
            continue;
          if (v.tcK !== v.tc) {
            v.tcK = v.tc;
            v.kg = 1 - Math.exp(-1 / (sr * (v.tc + .01)));
            v.kb = 1 - Math.exp(-n / (sr * (v.tc + .01)));
            v.kc = 1 - Math.exp(-n / (sr * (v.tc + .02)));
          }
          const kg = v.kg;
          let i = 0;
          if (v.startF > f0) {
            i = Math.min(n, v.startF - f0);
            v.g += (v.gT - v.g) * (1 - Math.pow(1 - kg, i));
          } /* not begun yet: only its gain glides, as the old path's gain node does */
          v.rate += (v.rateT - v.rate) * v.kb;
          v.cut += (v.cutT - v.cut) * v.kc;
          v.pan += (v.panT - v.pan) * v.kb;
          if (i >= n)
            continue;
          if (Math.abs(v.cut - v.cutC) > v.cutC * .002) {
            v.cutC = v.cut;
            const w0 = TAU * Math.min(ny, Math.max(20, v.cut)) / sr, cs = Math.cos(w0), al = Math.sin(w0) / (2 * 1.1220184543), a0 = 1 + al; /* the muffling low-pass: the Web Audio one (Q 1 dB) */
            v.b0 = v.b2 = (1 - cs) / 2 / a0;
            v.b1 = (1 - cs) / a0;
            v.a1 = -2 * cs / a0;
            v.a2 = (1 - al) / a0;
          }
          const pa = (Math.max(-1, Math.min(1, v.pan)) + 1) * Math.PI / 4, gl1 = Math.cos(pa), gr1 = Math.sin(pa), m = n - i, dl = (gl1 - v.gl) / m, dr = (gr1 - v.gr) / m;
          if (!v.primed) {
            v.primed = true;
            v.s0 = next(v);
            v.s1 = next(v);
            v.pos = 0;
          }
          const rate = Math.min(4, Math.max(.05, v.rate)), k = v.k, b0 = v.b0, b1 = v.b1, b2 = v.b2, a1 = v.a1, a2 = v.a2, out = v.send >= 0 ? S[v.send] : null;
          let g = v.g, gT = v.gT, gl = v.gl, gr = v.gr, pos = v.pos, s0 = v.s0, s1 = v.s1, z1 = v.z1, z2 = v.z2, fade = 1, dead = false;
          for (; i < n; i++) {
            if (v.stopF >= 0) {
              const fi = f0 + i - v.stopF;
              if (fi >= 0) {
                fade = 1 - fi / FADE;
                if (fade <= 0) {
                  dead = true;
                  break;
                }
              }
            }
            const x = s0 + (s1 - s0) * pos, y = b0 * x + z1;
            z1 = b1 * x - a1 * y + z2;
            z2 = b2 * x - a2 * y;
            g += (gT - g) * kg;
            gl += dl;
            gr += dr;
            const o = y * k * g * fade;
            if (out)
              out[i] += o;
            else {
              L[i] += o * gl;
              Rr[i] += o * gr;
            }
            pos += rate;
            while (pos >= 1) {
              s0 = s1;
              s1 = next(v);
              pos -= 1;
            }
            if (v.n > v.N + 1) {
              dead = true;
              break;
            }
          }
          v.g = g;
          v.gl = gl1;
          v.gr = gr1;
          v.pos = pos;
          v.s0 = s0;
          v.s1 = s1;
          v.z1 = z1;
          v.z2 = z2;
          if (!(g === g) || !(z1 === z1) || !(s1 === s1)) {
            dead = true;
            st.nan++;
          }
          if (dead) {
            if (!v.loop && v.stopF < 0)
              st.ended.push(v.id);
            free(v);
          }
        }
        /* the last guard: never a sample that is not a number, never past full scale (a soft knee over 0.9; below it nothing is touched) */
        let bad = false;
        for (let c = 0; c < 2; c++) {
          const d = c ? Rr : L;
          if (c && Rr === L)
            break;
          for (let i = 0; i < n; i++) {
            const x = d[i];
            if (!(x === x) || x > 1e6 || x < -1e6) {
              bad = true;
              break;
            }
            if (x > .9) {
              d[i] = .9 + .1 * Math.tanh((x - .9) * 10);
              st.clip++;
            }
            else if (x < -.9) {
              d[i] = -.9 - .1 * Math.tanh((-x - .9) * 10);
              st.clip++;
            }
          }
        }
        if (bad) {
          st.nan++;
          L.fill(0);
          Rr.fill(0);
          for (let s = 0; s < nSend; s++)
            if (S[s])
              S[s].fill(0);
          for (const v of V)
            if (v.on) {
              if (!v.loop)
                st.ended.push(v.id);
              free(v);
            }
        }
        st.on = nOn;
      } };
  }
  return { PATCH, KIND, make, calib };
}
/* the processor: the mixer above behind a message port */
function peSynthProc(K) {
  class PESynthProc extends AudioWorkletProcessor {
    constructor(o) {
      super();
      const po = (o && o.processorOptions) || {};
      this.ns = po.sends | 0;
      this.e = K.make(sampleRate, po.max || 32, this.ns);
      this.S = new Array(this.ns);
      this.msgs = 0;
      this.cmds = 0;
      this.last = 0;
      this.w0 = 0;
      this.f0 = 0;
      this.lag = -1e9;
      this.under = 0;
      this.gap = 0;
      this.blocks = 0;
      this.port.onmessage = ev => this.heard(ev.data);
    }
    heard(d) {
      this.msgs++;
      const e = this.e, f = currentFrame;
      if (d instanceof Float32Array) {
        for (let i = 0; i + 5 < d.length; i += 6) {
          e.param(d[i], d[i + 1], d[i + 2], d[i + 3], d[i + 4], d[i + 5]);
          this.cmds++;
        }
        return;
      }
      this.cmds++;
      const c = d[0];
      if (c === 'p')
        e.start(d[1], d[2], d[3], d[4], d[5], d[6], d[7], d[8], d[9], d[10], f);
      else if (c === 's')
        e.stop(d[1], d[2], f);
      else if (c === 'def')
        e.define(d[1], d[2]);
      else if (c === 'x')
        e.reset();
      else if (c === 'ping')
        this.tell(d[1]);
    }
    tell(pong) {
      const s = this.e.st;
      this.last = currentFrame;
      this.port.postMessage({ f: currentFrame, sr: sampleRate, on: s.on, peak: s.peak, cap: s.cap, started: s.started, stolen: s.stolen, refused: s.refused, late: s.late, lateMs: s.lateMs, nan: s.nan, clip: s.clip, msgs: this.msgs, cmds: this.cmds,
        under: this.under, gapMs: this.gap, blocks: this.blocks, pong, ended: s.ended.length ? s.ended.splice(0) : null });
    }
    process(inputs, outputs) {
      const o = outputs[0];
      if (!o || !o[0])
        return true;
      const L = o[0], Rr = o[1] || o[0], n = L.length;
      for (let s = 0; s < this.ns; s++)
        this.S[s] = outputs[1 + s] && outputs[1 + s][0];
      this.e.render(L, Rr, this.S, n, currentFrame);
      this.blocks++;
      /* underruns, guessed: the wall clock running ahead of the audio clock by 20 ms more than it ever has means the device waited for us */
      const w = Date.now();
      if (!this.w0) {
        this.w0 = w;
        this.f0 = currentFrame;
      }
      const lag = (w - this.w0) - (currentFrame - this.f0) / sampleRate * 1000;
      if (this.blocks > 200 && lag > this.lag + 20) {
        this.under++;
        this.gap += lag - this.lag;
      }
      if (lag > this.lag)
        this.lag = lag;
      if (currentFrame - this.last >= sampleRate * .5 || (this.e.st.ended.length && currentFrame - this.last >= 1024))
        this.tell();
      return true;
    }
  }
  registerProcessor('pe-synth', PESynthProc);
}
const PE_SYNTH = peSynthCore();
/* the module text for the audio thread */
const PESNDW_SRC = () => 'const PE_SYNTH_K=(' + peSynthCore.toString() + ')();\n(' + peSynthProc.toString() + ')(PE_SYNTH_K);\n';
