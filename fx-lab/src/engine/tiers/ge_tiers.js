/* =====================================================================
   Predator Engine · quality tiers. Quality is set once, at load, from a snapshot of the device: one of six tiers, the same six names
   in every system. The frame rate never changes quality mid-run; the director keeps only its camera and scene switches.
   A tier is one column of the table below, and Medium is the engine's old defaults. A tier only sets device settings (the "keep" ones,
   which never travel with a scene or a link), so a scene made on a desktop opens at the phone's own tier.
   The table is applied when the pick changes: on a first visit, on a new device, or when a tier is chosen in the panel. On the same
   device it is not applied again, so tweaks made after it stay.
   The snapshot: GPU name, largest texture, the extensions present, screen, pixel ratio, memory hint, cores, phone or not, software or not.
   The pick (Auto): software renderer Extra Low; phone Medium, or Low with little memory or small textures; desktop with an integrated
   GPU Medium; desktop with a large discrete GPU Extra High; other desktops High. Super is never picked: it is for choosing by hand.
   Rendering path by tier (from the design): the phone tiers (Extra Low to Medium) stay forward; the PC tiers (High and up) go deferred.
   ===================================================================== */
/* one row per setting, one column per tier: Extra Low, Low, Medium, High, Extra High, Super */
const GE_TIER_REV = '208'; /* bump when a row is added or changed, so devices pick the new values up once */
const GE_TIER_TABLE = {
  cascades: [1, 2, 3, 3, 4, 4],
  planar: [false, true, true, true, true, true],
  plantDetail: ['Low', 'Low', 'Medium', 'High', 'High', 'High'],
  plantVariants: [2, 2, 3, 3, 4, 4],
  treeDetail: ['Medium', 'High', 'Ultra', 'Ultra', 'Ultra', 'Ultra'],
  printRes: [GE_PRINT_RES[0], GE_PRINT_RES[0], GE_PRINT_RES[1], GE_PRINT_RES[1], GE_PRINT_RES[2], GE_PRINT_RES[2]],
  texRes: ['256', '256', '256', '512', '512', '512'],
  cloudQ: ['Low', 'Medium', 'Medium', 'Medium', 'High', 'High'],
  meshRes: ['Half (128)', 'Full (256)', 'Full (256)', 'Full (256)', 'Full (256)', 'Full (256)'],
  meshErr: [6.25, 5, 3.75, 2.5, 1.9, 1.25], /* v157: +25% allowed error on every tier, about 15% fewer land triangles at mid range (user request; measured 3 -> 3.75 on the mid view) */
  simSteps: [2, 2, 3, 3, 4, 4],
  macroNear: [40, 50, 70, 160, 160, 160],
  cloudRes: [.42, .5, .6, 0, 0, 0], /* v208: with cloudBuild a quarter of it is marched a frame (before: .28, .32, .36 with the checkerboard) */ /* v150: the cloud march's share of the screen's width (0 = from its own pixel budget, .44 at a phone's 645x1229). The iPhone report put the clouds at 15 ms of 40 */
  cloudMarch: [1, 1, 1, .65, .65, .65],
  cloudChecker: [false, false, false, false, false, false],
  cloudBuild: [true, true, true, false, false, false] /* v208 */
}; /* v154: checkerboard clouds on the phone tiers: half the cloud pixels marched each frame, the rest filled from their neighbours and the last frame */ /* v139: where the baked ground takes over from the live blend (m). The live blend is the ground's dearest part on a phone: the iPhone report showed the land worth 25 fps */
/* the director's two old frame-rate choices, now fixed per tier: plant and shader detail distance, and parallax occlusion on the ground */
const GE_TIER_K = { bias: [.35, .5, 1, 1, 1, 1], pom: [false, false, false, true, true, true], path: ['forward', 'forward', 'forward', 'deferred', 'deferred', 'deferred'] };
GameEngine.schema.Performance = { tier: { v: GE_TIER_OPTS[0], options: GE_TIER_OPTS, label: 'Quality tier (picked once at load from the device; choose one to override)', keep: true }, ...GameEngine.schema.Performance };
/* The tier system keeps its own state: the setting it last saw (sel), the tier in use (now), that tier's fixed choices (K) and the device snapshot.
   The engine's old names (tierNow, tierK, device, tierCheck...) read and write through to it (Predator.expose, below). */
class TierSystem extends PESystem {
  static key = 'tiers';
  static needs = ['terrain', 'events'];
  constructor() {
    super('tiers', { label: 'Tiers and the device snapshot', file: 'ge_tiers.js', groups: ['Performance'], tier: Object.keys(GE_TIER_TABLE) });
    this.sel = undefined;
    this.now = null;
    this.K = null;
    this.device = null;
  }
  snap() {
    const d = { gpu: 'unknown' };
    try {
      const e = gl.getExtension('WEBGL_debug_renderer_info');
      d.gpu = String(e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
    }
    catch (e) { }
    d.maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    /* what the GPU offers, read from the list of supported extensions: asking for an extension switches it on, and a snapshot must not change what it measures
       (v88 asked, which switched parallel shader compiling on for every shader built afterwards on phones that have it) */
    const sup = new Set(gl.getSupportedExtensions() || []), has = n => sup.has(n);
    d.ext = { etc2: has('WEBGL_compressed_texture_etc'), dxt: has('WEBGL_compressed_texture_s3tc'), astc: has('WEBGL_compressed_texture_astc'), floatRT: has('EXT_color_buffer_float'), floatLin: has('OES_texture_float_linear'),
      timer: has('EXT_disjoint_timer_query_webgl2'), multiDraw: has('WEBGL_multi_draw'), parallelCompile: has('KHR_parallel_shader_compile') };
    d.lim = { texUnits: gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS), fragUni: gl.getParameter(gl.MAX_FRAGMENT_UNIFORM_VECTORS), vertUni: gl.getParameter(gl.MAX_VERTEX_UNIFORM_VECTORS), vary: gl.getParameter(gl.MAX_VARYING_VECTORS), tex3d: gl.getParameter(gl.MAX_3D_TEXTURE_SIZE), layers: gl.getParameter(gl.MAX_ARRAY_TEXTURE_LAYERS), drawBuf: gl.getParameter(gl.MAX_DRAW_BUFFERS) };
    const nav = typeof navigator !== 'undefined' ? navigator : {};
    d.screen = typeof screen !== 'undefined' ? [screen.width, screen.height] : null;
    d.dpr = (typeof devicePixelRatio !== 'undefined' && devicePixelRatio) || 1;
    d.mem = nav.deviceMemory || null;
    d.cores = nav.hardwareConcurrency || null;
    d.os = ((nav.userAgent || '').match(/(iPhone OS|CPU OS|Android|Mac OS X|Windows NT) [\d_.]+/) || [''])[0].replace(/_/g, '.');
    d.mobile = /iPhone|iPad|iPod|Android|Mobile/i.test(nav.userAgent || '') || (nav.maxTouchPoints > 1 && /Macintosh/.test(nav.userAgent || ''));
    d.software = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(d.gpu);
    return d;
  }
  pick(d) {
    if (d.software)
      return 'Extra Low';
    if (d.mobile)
      return (d.mem && d.mem <= 3) || d.maxTex < 8192 ? 'Low' : 'Medium';
    if (/Intel|UHD|Iris|Mali|Adreno|PowerVR/i.test(d.gpu))
      return 'Medium';
    if (d.maxTex >= 16384 && /RTX|Radeon RX|Radeon Pro|Arc A|Apple M\d (Pro|Max|Ultra)/i.test(d.gpu))
      return 'Extra High';
    return 'High';
  }
  /* called at the top of every update; does work only when the tier setting changes (and once, at load) */
  check(P) {
    if (P.tier === this.sel)
      return;
    const first = this.sel === undefined;
    this.sel = P.tier;
    if (!this.device)
      this.device = this.snap();
    const auto = !GE_TIERS.includes(P.tier), name = auto ? this.pick(this.device) : P.tier, i = GE_TIERS.indexOf(name);
    this.now = name;
    this.K = { bias: GE_TIER_K.bias[i], pom: GE_TIER_K.pom[i], path: GE_TIER_K.path[i] };
    let last = null;
    try {
      last = localStorage.getItem('pe_tier');
    }
    catch (e) { }
    if (last && last.split('|')[1] !== GE_TIER_REV)
      last = null;
    else if (last)
      last = last.split('|')[0]; /* the table changed since this device last saw it: apply it again once */
    const vals = {};
    if (!GE_POM.includes(P.groundPom))
      vals.groundPom = GE_POM[0]; /* an old saved name for the parallax mode */
    if (!(first && last === name))
      for (const k in GE_TIER_TABLE)
        vals[k] = GE_TIER_TABLE[k][i]; /* the same tier as last time on this device: keep the tweaks made since */
    if (Object.keys(vals).length) {
      if (first && !this.R.terrain.H) {
        Object.assign(P, vals);
        if (typeof refresh === 'function')
          refresh(Object.keys(vals));
        if (typeof save === 'function')
          save();
      } /* before the first build: nothing to rebuild yet */
      else
        GE.set(vals);
    } /* later: the panel's own path, which rebuilds what needs it */
    try {
      localStorage.setItem('pe_tier', name + '|' + GE_TIER_REV);
    }
    catch (e) { }
    this.R.events.emit('tier.change', { tier: name, auto, why: first ? 'load' : 'chosen', gpu: this.device.gpu });
  }
  /* wired by engine/main.js once every system has been made (R: the systems by key, R.core the scheduler, R.engine the old engine object): old names, steps, passes, script calls */
  init(R) {
    this.R = R;
    Predator.expose(GameEngine, this.R.tiers, { tierSel: 'sel', tierNow: 'now', tierK: 'K', device: 'device' }, { tierCheck: 'check', tierPick: 'pick', deviceSnap: 'snap' });
    Predator.step('tiers', 'tier check', function (dt, t, P) {
      R.tiers.check(P);
    }, 10);
  }
}
