/* =====================================================================
   Predator Engine · renderer · cost finder (renderer/pe_costs.js): class CostFinder (Costs). What each feature costs on THIS device, with no GPU timer.
   Phones and consoles (Safari, Edge on Xbox) give no GPU timer, so the frame timer can only say "the GPU is the limit". The cost finder measures it the other
   way: it switches one feature off for a moment, measures the frame time, puts it back, and moves to the next. The difference is what that feature costs
   here: in milliseconds and in frames per second. Run it with the camera still (it takes two to three minutes: each feature is measured on, off, on, off) — "costs" or the Cost finder button.
   The list (GE_COST_LIST) holds the features that can be switched without rebuilding the world: clouds, shadows, the sea mirror, water, plants, light shafts,
   anti-aliasing (TAA), ground parallax, roads, objects, props, the waterfalls, wildlife, weather, the flare. Each is put back exactly as it was.
   Note: a browser shows frames only at the screen's refresh, so on a 60 Hz screen frame times come in steps of 16.7 ms; a saving smaller than a step can read 0.
   ===================================================================== */
const GE_COST_LIST = [['clouds', { onClouds: false }], ['shadows', { onShadows: false }], ['sea mirror', { planar: false }, P => !P.planar || P.seaModel === GE_SEAS[1]], ['water', { onWater: false }], ['plants and grass', { onPlants: false }], ['light shafts', { onShafts: false }],
  ['anti-aliasing (TAA)', { taa: false }], ['ground parallax', { groundPom: 'Offset (one step)' }], ['roads', { onRoads: false }], ['objects', { onObjects: false }], ['sea stacks and buoys', { onProps: false }], ['waterfalls', { onFalls: false }],
  ['wildlife', { onWildlife: false }], ['weather', { onWeather: false }, P => !P.weather || P.weather === 'Off'], ['lens flare', { onFlare: false }]];
class CostFinder extends PESystem {
  static key = 'costs';
  static needs = ['frametime', 'camera'];
  static uses = ['commands', 'tiers']; /* asked for when they are there */
  constructor() {
    super('renderer.costs', { label: 'Cost finder: what each feature costs on this device', file: 'renderer/pe_costs.js', groups: ['Lens (engine)'] });
    this.run = null;
    this.last = null;
  }
  init(R) {
    this.R = R;
    const C = this;
    Predator.step('renderer.costs', 'cost finder: one feature off at a time, frame time measured', function (dt, t, P) {
      C.frame(this, P, dt);
    }, -999);
    const h0 = this.R.core.hook('hud');
    this.R.core.hook('hud', function () {
      const s = h0.call(this);
      const l = C.line();
      return l ? (s ? s + '\n' : '') + l : s;
    });
    R.commands.on('costs', () => {
      this.start();
      return { started: true, features: GE_COST_LIST.length, seconds: 'about ' + Math.round(GE_COST_LIST.length * 10.6 + 3) };
    }, 'measure what each feature costs on this device (keep the camera still)');
    R.commands.on('costs.result', () => this.last, 'the last cost finder result');
    GE.costs = () => new Promise(res => {
      this.start(res);
    });
    const d0 = this.R.core.hook('dispose');
    this.R.core.hook('dispose', function () {
      const R = C.run;
      if (R) {
        if (R.keep)
          GE.set(R.keep);
        C.run = null;
      }
      return d0.apply(this, arguments);
    }); /* leaving mid-run puts the feature back */
  }
  start(done) {
    if (this.run)
      return;
    const P = typeof state !== 'undefined' ? state.game_engine.fx : {};
    this.run = { i: -1, phase: 'base', n: 0, frames: [], res: [], done, keep: null, P, hold: 1.5 };
  }
  /* the time between frames, as the frame timer sees it */
  frame(G, P, dt) {
    const R = this.run;
    if (!R)
      return;
    const now = performance.now(), ms = R.t ? now - R.t : 0;
    R.t = now;
    if (!(ms > 0 && ms < 1500))
      return;
    dt = ms / 1000; /* real time between frames (the step's dt is capped) */
    if (R.hold > 0) {
      R.hold -= dt;
      return;
    } /* wait for the shader pre-warm and the world to go quiet */
    const settle = Math.max(12, Math.round(1 / Math.max(dt, .004))), meas = Math.max(30, Math.round(1.6 / Math.max(dt, .004))); /* v139: a full second to settle after each switch (a switch can compile a shader variant, a long stall on a phone) */
    R.n++;
    if (R.n > settle)
      R.frames.push(ms);
    if (R.n < settle + meas)
      return;
    const v = R.frames.slice().sort((a, b) => a - b), cut = Math.floor(v.length * .25), mid = v.slice(cut, v.length - cut), med = mid.reduce((a, b) => a + b, 0) / Math.max(1, mid.length); /* the mean of the middle half (v139; was the middle 80%): frames come in refresh steps, so many are averaged, and stalls are left out */
    R.n = 0;
    R.frames = [];
    if (R.phase === 'base') {
      R.base = med;
      this.next(R);
      return;
    }
    if (R.phase === 'on') {
      R.on = med;
      R.phase = 'off';
      GE.set(GE_COST_LIST[R.i][1]);
      return;
    } /* the frame with the feature, measured just before: a fair pair even if the device warms up */
    if (R.phase === 'off') {
      R.off = med;
      R.phase = 'on2';
      GE.set(R.keep);
      return;
    }
    if (R.phase === 'on2') {
      R.on2 = med;
      R.phase = 'off2';
      GE.set(GE_COST_LIST[R.i][1]);
      return;
    }
    /* v139: two pairs, on-off-on-off, averaged; when the two disagree by more than half the frame-to-frame step the result is marked unsteady (a phone that changes clock speed) */
    const name = GE_COST_LIST[R.i][0], a = R.on - R.off, b = R.on2 - med, cms = (a + b) / 2, onM = (R.on + R.on2) / 2, offM = (R.off + med) / 2, r = { feature: name, ms: +cms.toFixed(1), fps: +(1000 / offM - 1000 / onM).toFixed(1) };
    if (Math.abs(a - b) > Math.max(2, Math.abs(cms)))
      r.note = 'unsteady (' + a.toFixed(1) + ' then ' + b.toFixed(1) + ')';
    R.res.push(r);
    GE.set(R.keep);
    this.next(R);
  }
  next(R) {
    R.i++;
    R.n = 0;
    R.frames = [];
    const P = R.P;
    while (R.i < GE_COST_LIST.length) {
      const [name, off, isOff] = GE_COST_LIST[R.i];
      const same = Object.keys(off).every(k => P[k] === off[k]) || (isOff && isOff(P));
      if (!same)
        break;
      R.res.push({ feature: name, ms: 0, fps: 0, note: 'already off' });
      R.i++;
    }
    if (R.i >= GE_COST_LIST.length) {
      const out = { device: navigator.userAgent.replace(/^Mozilla\/5.0 /, '').slice(0, 80), screen: [gl.drawingBufferWidth, gl.drawingBufferHeight], tier: this.R.tiers && this.R.tiers.now,
        baseMs: +R.base.toFixed(1), baseFps: +(1000 / R.base).toFixed(1), costs: R.res.sort((a, b) => b.ms - a.ms), frame: this.R.frametime.report() };
      this.last = out;
      this.run = null;
      if (R.done)
        R.done(out);
      return;
    } /* the result is in the Report (core/pe_log.js) and on the HUD */
    const [name, off] = GE_COST_LIST[R.i];
    R.keep = Object.fromEntries(Object.keys(off).map(k => [k, P[k]]));
    R.phase = 'on';
  }
  line() {
    const R = this.run;
    if (R)
      return `cost finder: ${R.phase === 'base' ? 'measuring the full frame' : (R.phase[0] === 'o' && R.phase[1] === 'n' ? 'with ' : 'without ') + GE_COST_LIST[R.i][0]} (${Math.max(0, R.i + 1)}/${GE_COST_LIST.length}) — keep the camera still`;
    const L = this.last;
    if (!L)
      return '';
    return 'costs here (ms of ' + L.baseMs + '): ' + L.costs.filter(c => c.ms > .4).slice(0, 6).map(c => `${c.feature} ${c.ms}`).join(' · ');
  }
}
/* the panel button (the results show on the HUD with Debug on, and in the report) */
Predator.button([() => Predator.R.costs && Predator.R.costs.run ? 'Cost finder: measuring… keep still' : 'Cost finder: what each feature costs here', () => {
    if (!Predator.R.costs)
      return;
    Predator.R.costs.start();
    if (Predator.R.camera.say)
      Predator.R.camera.say('cost finder: keep the camera still for two to three minutes; turn Debug on to see the result');
  }]);
