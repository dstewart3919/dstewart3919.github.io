/* Predator Engine · gui · from new_effects67.js (split by system in v99) */
GameEngine.panelSync = function (P) {
  if (typeof panel === 'undefined' || !panel)
    return;
  const first = panel.querySelector('.row');
  if (!first)
    return;
  const sig = ['tool', 'ioMap', 'dayRun', 'macroRes', 'roots', 'thermal', 'erosion', 'sky', 'baseWater', 'camMode'].map(k => P[k]).join('|');
  if (first.dataset.ge === sig)
    return;
  first.dataset.ge = sig;
  const L = this._lab || (this._lab = Object.fromEntries(Object.entries(this.defs).map(([k, d]) => [d.label || k, k])));
  for (const row of panel.querySelectorAll('.row')) {
    const lab = row.querySelector('label'), d = lab && this.defs[L[lab.textContent]], w = d && d.when;
    if (w)
      row.style.display = w(P) ? '' : 'none';
  }
  for (const d of panel.querySelectorAll('details')) {
    const sm = d.querySelector('summary'), w = sm && GE_WHEN_GROUP[sm.textContent];
    if (w)
      d.style.display = w(P) ? '' : 'none';
  }
};
