/* =====================================================================
   Predator Engine · renderer · constants, shader text and helpers of pe_texcap.js that other systems use (renderer/pe_texcap_shared.js). v192.
   No system in here: using these does not bring the system with it. Built just before pe_texcap.js.
   ===================================================================== */
const PE_TEXCAP = { real: 0, real3: 0, forced: 0, cap: 0, why: 'device limit', n: 0, list: new Map(), bad: new Map(), tex: new WeakMap(), fb: new WeakMap(), cur: null, curR: null, sh: 0, vp: [0, 0, 0, 0], sc: [0, 0, 0, 0], vpSet: false, scSet: false, o: {}, biggest: 0 };
