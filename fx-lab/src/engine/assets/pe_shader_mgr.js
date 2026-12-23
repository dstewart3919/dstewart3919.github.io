/* =====================================================================
   Predator Engine · shader manager (assets/pe_shader_mgr.js): class ShaderManager (ShaderMgr). The engine's shader programs, in one place, with their cost.
   It wraps what is already there, unchanged: geProgram (a program and its feature copies, core/core_shaders.js) and geUse (which compiles a copy the first
   time a flag set needs it). From the moment this file loads it times every compile and link that goes through the page's program() (the engine's base
   programs, their feature copies, the effect library's programs) and keeps a list of every geProgram, so it can say how many programs and copies exist,
   what compiling them cost and which was slowest. The pre-warm system's copies (compiled in parallel, off the frame) are counted from its own numbers.
   ShaderMgr.get(name,fs,vs)   a named program, made once and shared (geProgram underneath)     ShaderMgr.use(P,uniforms)   geUse
   ShaderMgr.list()            every program: tag, copies (flag sets), compile ms               ShaderMgr.stats() / line()  GE.shaders()
   ===================================================================== */
class ShaderManager extends PESystem {
  static key = 'shaders';
  static needs = [];
  static uses = ['prewarm', 'commands']; /* asked for when they are there */
  constructor() {
    super('assets.shaders', { label: 'Shader manager: programs, feature copies and compile time', file: 'assets/pe_shader_mgr.js', groups: ['Resources'] });
    this.progs = [];
    this.named = new Map();
    this.compiles = 0;
    this.compMs = 0;
    this.baseMs = 0;
    this.slow = { ms: 0, what: '' };
    this.failed = 0;
    this.hook();
  }
  init(R) {
    this.R = R;
    R.commands.on('shaders', a => a === 'list' ? this.list() : this.stats(), 'shaders [list]: programs, feature copies, compile time, the slowest');
    GE.shaders = a => a === 'list' ? this.list() : this.stats();
  }
  hook() {
    const S = this;
    if (typeof program === 'function' && !program.__geSM) {
      const p0 = program;
      const w = function (fs, vs) {
        const t0 = performance.now();
        try {
          return vs === undefined ? p0(fs) : p0(fs, vs);
        }
        catch (e) {
          S.failed++;
          throw e;
        }
        finally {
          const d = performance.now() - t0;
          S.compiles++;
          S.compMs += d;
          if (d > S.slow.ms) {
            const m = /\/\*\s*([^*]{4,60})/.exec(fs || '');
            S.slow = { ms: d, what: m ? m[1].trim() : String(fs || '').length + ' chars' };
          }
        }
      };
      w.__geSM = true;
      program = w;
    }
    if (typeof geProgram === 'function' && !geProgram.__geSM) {
      const g0 = geProgram;
      const w = function (fs, vs) {
        const t0 = performance.now(), P = g0(fs, vs);
        P._ms = performance.now() - t0;
        S.baseMs += P._ms;
        S.progs.push(P);
        return P;
      };
      w.__geSM = true;
      geProgram = w;
    }
  }
  get(name, fs, vs) {
    let P = this.named.get(name);
    if (!P) {
      P = geProgram(fs, vs);
      P._name = name;
      this.named.set(name, P);
    }
    return P;
  }
  use(P, u) {
    return geUse(P, u);
  }
  copies(P) {
    if (!P.cache)
      return 0;
    let n = 0;
    for (const k in P.cache)
      if (k !== '' && P.cache[k] !== P.cache[''])
        n++;
    return n;
  }
  list() {
    return this.progs.map(P => ({ name: P._name || P._tag || '', copies: Object.keys(P.cache || {}).filter(k => k).map(k => k || 'base'), ms: +(P._ms || 0).toFixed(1), flags: P._fl ? [...P._fl] : null }));
  }
  stats() {
    let copies = 0, flagged = 0;
    for (const P of this.progs) {
      copies += this.copies(P);
      if (P._fl && P._fl.size)
        flagged++;
    }
    const W = this.R.prewarm ? this.R.prewarm : null;
    return { programs: this.progs.length, copies, withFlags: flagged, named: this.named.size, compiles: this.compiles, compileMs: +this.compMs.toFixed(1), baseMs: +this.baseMs.toFixed(1), slowest: { ms: +this.slow.ms.toFixed(1), what: this.slow.what }, failed: this.failed, prewarmed: W ? W.done : 0, prewarmQueued: W ? W.q.length : 0, flags: typeof GE_VF !== 'undefined' ? GE_VF : '' };
  }
  line() {
    const s = this.stats();
    return `shaders (shader manager): ${s.programs} engine programs · ${s.copies} feature copies · ${s.compiles} compiles in ${s.compileMs} ms (base programs ${s.baseMs} ms) · slowest ${s.slowest.ms} ms (${s.slowest.what}) · pre-warmed ${s.prewarmed}${s.prewarmQueued ? ' (' + s.prewarmQueued + ' queued)' : ''}${s.failed ? ' · ' + s.failed + ' FAILED' : ''} · flags ${s.flags || 'none'}`;
  }
}
