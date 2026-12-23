/* =====================================================================
   Predator Engine · accessibility (gui/pe_access.js): class AccessSystem (Access). Text size: the panel, the readouts, the top bar and the debug box are scaled
   together (CSS zoom), so they can be read on a small phone or from across the room. Put back to normal when you leave the engine. The colour-blind help is the
   renderer's colour grade (renderer/pe_grade.js, setting "cblind"). Settings: uiText (GUI group). Command: text <size>.
   ===================================================================== */
const GE_UI_IDS = ['panel', 'hud', 'top', 'dbg'];
class AccessSystem extends PESystem {
  static key = 'access';
  static needs = [];
  static uses = ['commands']; /* asked for when they are there */
  constructor() {
    super('gui.access', { label: 'Accessibility: text size', file: 'gui/pe_access.js', groups: ['Tool'] });
    this.k = 1;
  }
  init(R) {
    const A = this;
    Predator.step('gui.access', 'text size of the panel and readouts', function (dt, t, P) {
      A.frame(P);
    }, 108);
    const d0 = this.R.core.hook('dispose');
    this.R.core.hook('dispose', function () {
      A.apply(1);
      return d0.apply(this, arguments);
    }); /* leaving the engine (or a resize) puts it back; the next frame sets it again */
    R.commands.on('text', k => GE.set({ uiText: +k }), 'text <size>: text size of the panel and readouts (1 = normal)');
  }
  frame(P) {
    const k = Math.max(.7, Math.min(2, +(P.uiText ?? 1) || 1));
    if (Math.abs(k - this.k) > 1e-3)
      this.apply(k);
  }
  apply(k) {
    this.k = k;
    if (typeof document === 'undefined')
      return;
    for (const id of GE_UI_IDS) {
      const e = document.getElementById(id);
      if (e)
        e.style.zoom = k === 1 ? '' : String(k);
    }
  }
}
