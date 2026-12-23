/* =====================================================================
   Predator Engine · renderer · frame timer (renderer/pe_frametime.js): class FrameTimer (FrameT). Says what holds the frame rate back on this device.
   Each frame it measures three times: the CPU time of the engine's frame (from the first step to the last pass: the JavaScript that updates the world and sends
   the GL calls), the GPU time of the engine's passes (a GPU timer around all of them, read a few frames later, where the browser has the timer extension), and
   the time between frames. Then it names the limit:
   GPU        the GPU time is near the frame time: fewer pixels or cheaper passes help (render scale, tier); a faster CPU will not
   CPU        the CPU time is near the frame time: fewer systems, objects or GL calls help; a faster graphics card will not
   refresh    both are well under the frame time and the frame time is the screen's refresh: the browser shows one frame per refresh (60 Hz = 16.7 ms), so a faster
        device cannot raise the frame rate; it can only take a higher tier at the same rate
   browser    both are well under the frame time but frames still come slower than the refresh: the time goes outside the engine (the page's post chain, the
        browser's compositor, or the browser giving the page only part of the device, as on a console)
   Shown on the HUD's second line with Debug on; command "frametime"; GE.frametime(). The pass profiler (GE.profile) gives the per-pass split when needed.
   ===================================================================== */
class FrameTimer extends PESystem {
  static key = 'frametime';
  static needs = ['lighting'];
  static uses = ['commands']; /* asked for when they are there */
  constructor() {
    super('renderer.frametime', { label: 'Frame timer: CPU, GPU, refresh — what limits the frame rate', file: 'renderer/pe_frametime.js', groups: ['Lens (engine)'] });
    this.t0 = 0;
    this.last = 0;
    this.cpu = 0;
    this.gpu = 0;
    this.dt = 0;
    this.q = [];
    this.open = null;
    this.ext = undefined;
    this.n = 0;
  }
  init(R) {
    this.R = R;
    const F = this;
    Predator.step('renderer.frametime', 'frame timer: start', function () {
      F.start(this);
    }, -1000);
    Predator.define({ passFrameT0() {
        F.gpuBegin(this);
      }, passFrameT1() {
        F.end(this);
      } });
    Predator.pass({ fn: 'passFrameT0', sys: 'renderer.frametime', label: 'frame timer: GPU start', reads: '', makes: '', at: 1 });
    Predator.pass({ fn: 'passFrameT1', sys: 'renderer.frametime', label: 'frame timer: end', reads: '', makes: '', at: 199 });
    const h0 = this.R.core.hook('hud');
    this.R.core.hook('hud', function () {
      const s = h0.call(this);
      return (s ? s + '\n' : '') + F.line();
    });
    R.commands.on('frametime', () => this.report(), 'CPU and GPU time per frame and what limits the frame rate');
    GE.frametime = () => this.report();
  }
  start(G) {
    const now = performance.now();
    if (this.last) {
      const d = now - this.last;
      if (d < 250)
        this.dt += (d - this.dt) * (this.n++ < 4 ? 1 : .1);
    }
    this.last = now;
    this.t0 = now;
  }
  prof(G) {
    return !!(this.R.lighting.prof && this.R.lighting.prof.on);
  } /* the pass profiler times the passes itself; one GPU timer at a time */
  gpuBegin(G) {
    if (this.ext === undefined)
      this.ext = gl.getExtension('EXT_disjoint_timer_query_webgl2') || null;
    this.poll();
    if (!this.ext || this.open || this.prof(G) || this.q.length > 4)
      return;
    const q = gl.createQuery();
    gl.beginQuery(this.ext.TIME_ELAPSED_EXT, q);
    this.open = q;
  }
  end(G) {
    if (this.open) {
      gl.endQuery(this.ext.TIME_ELAPSED_EXT);
      this.q.push(this.open);
      this.open = null;
    }
    if (this.t0) {
      const c = performance.now() - this.t0;
      this.cpu += (c - this.cpu) * (this.cpu ? .1 : 1);
    }
  }
  poll() {
    const E = this.ext;
    if (!E)
      return;
    if (gl.getParameter(E.GPU_DISJOINT_EXT)) {
      for (const q of this.q)
        gl.deleteQuery(q);
      this.q = [];
      return;
    }
    while (this.q.length) {
      const q = this.q[0];
      if (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE))
        break;
      const ns = gl.getQueryParameter(q, gl.QUERY_RESULT);
      gl.deleteQuery(q);
      this.q.shift();
      const ms = ns / 1e6;
      this.gpu += (ms - this.gpu) * (this.gpu ? .1 : 1);
    }
  }
  limit() {
    const f = this.dt || 16.7, c = this.cpu, g = this.gpu, hz = 1000 / f;
    if (this.ext && g > f * .8)
      return 'GPU';
    if (c > f * .8)
      return 'CPU';
    if (!this.ext && c < f * .5)
      return f > 20 ? 'GPU (the CPU is idle most of the frame; no GPU timer here: the Cost finder says which feature)' : 'refresh (no GPU timer here)';
    if (Math.max(c, g) < f * .7)
      return f < 18 || Math.abs(hz - Math.round(hz / 30) * 30) < 4 ? 'refresh' : 'browser';
    return 'CPU and GPU together';
  }
  line() {
    const r = v => v.toFixed(1);
    return `frame ${r(this.dt)} ms · cpu ${r(this.cpu)} · gpu ${this.ext ? r(this.gpu) : 'n/a'} → limited by ${this.limit()}`;
  }
  report() {
    const r = v => +v.toFixed(2);
    return { frameMs: r(this.dt), fps: r(1000 / (this.dt || 16.7)), cpuMs: r(this.cpu), gpuMs: this.ext ? r(this.gpu) : null, gpuTimer: !!this.ext, limit: this.limit() };
  }
}
