/* =====================================================================
   Predator Engine · renderer · texture size cap, the system (renderer/pe_texcap_sys.js): class TexCapSystem (TexCap). v185.
   The hooks that clamp textures and render targets over the largest texture size are in renderer/pe_texcap.js (they load early). This is the part the
   engine sees: the setting "Texture size cap" (device limit, by tier, or a fixed size), the command texcap, and the Report line that lists what was clamped.
   ===================================================================== */
const GE_TEXCAP_OPTS = ['Device limit', 'By tier', '8192', '4096', '2048', '1024'], GE_TEXCAP_TIER = [2048, 2048, 4096, 4096, 8192, 16384]; /* by tier: Extra Low .. Super */
GameEngine.schema.Resources = Object.assign(GameEngine.schema.Resources || {}, { texCap: { v: GE_TEXCAP_OPTS[0], options: GE_TEXCAP_OPTS, label: 'Texture size cap: the largest texture or render target made (bigger ones are made smaller and drawn to fit). Applies to textures made from now on; for a whole run put ?texcap=2048 in the link, before the #' } });
class TexCapSystem extends PESystem {
  static key = 'texcap';
  static needs = [];
  static uses = ['commands', 'tiers']; /* asked for when they are there */
  constructor() {
    super('renderer.texcap', { label: 'Texture size cap: targets over the device\'s (or the tier\'s) largest texture are clamped', file: 'renderer/pe_texcap.js', groups: ['Resources'] });
    this.sel = null;
  }
  isOn() {
    return PE_TEXCAP.n > 0;
  }
  init(R) {
    this.R = R;
    this.G = R.engine;
    Predator.step('renderer.texcap', 'texture size cap: setting', (dt, t, P) => this.step(P), 4);
    R.commands.on('texcap', v => {
      if (v !== undefined) {
        const n = parseInt(v, 10);
        GE.set({ texCap: n && GE_TEXCAP_OPTS.includes(String(n)) ? String(n) : GE_TEXCAP_OPTS[0] });
        if (n && !GE_TEXCAP_OPTS.includes(String(n))) {
          this.sel = 'cmd';
          this.put(n, 'the texcap command');
        }
      }
      return this.report();
    }, 'texcap [size|off]: the texture size cap and what it clamped; a size sets the cap for textures made from now on');
    if (typeof GE !== 'undefined')
      GE.texcap = () => this.report();
  }
  put(n, why) {
    const C = PE_TEXCAP;
    C.cap = Math.max(64, Math.min(C.real, n));
    C.why = why;
  }
  step(P) {
    const C = PE_TEXCAP, v = P.texCap || GE_TEXCAP_OPTS[0], tier = this.R.tiers && this.R.tiers.now, key = v + '|' + tier;
    if (C.forced || this.sel === 'cmd' || key === this.sel || !C.real)
      return;
    this.sel = key;
    if (v === GE_TEXCAP_OPTS[1]) {
      const i = typeof GE_TIERS !== 'undefined' ? GE_TIERS.indexOf(tier) : -1;
      this.put(i >= 0 ? GE_TEXCAP_TIER[i] : C.real, 'by tier (' + (tier || '?') + ')');
    }
    else if (+v > 0)
      this.put(+v, 'the setting');
    else
      this.put(C.real, 'device limit');
  }
  report() {
    const C = PE_TEXCAP, L = m => [...m].map(([k, e]) => k + (e.n > 1 ? ' x' + e.n : ''));
    const lost = (C.comp || []).filter(i => !i.got).length;
    return { cap: C.cap, device: C.real, deviceCube: C.realCube, device3D: C.real3, from: C.why, biggestAsked: C.biggest, clampedCalls: C.n, clamped: L(C.list), couldNot: [...L(C.bad), ...(lost ? [lost + ' compressed texture(s) with no mip level small enough'] : [])] };
  }
  line() {
    const r = this.report();
    return `texture size cap: ${r.cap} (${r.from}; device ${r.device}) · biggest asked for ${r.biggestAsked} · clamped ${r.clamped.length ? r.clamped.length + ': ' + r.clamped.join('; ') : 'nothing'}${r.couldNot.length ? ' · COULD NOT CLAMP: ' + r.couldNot.join('; ') : ''}`;
  }
}
