/* =====================================================================
   Predator Engine · assets · constants, shader text and helpers of pe_targets.js that other systems use (assets/pe_targets_shared.js). v192.
   No system in here: using these does not bring the system with it. Built just before pe_targets.js.
   ===================================================================== */
function geRT(w, h, o) {
  return Predator.R.targets && Predator.R.targets.pool ? Predator.R.targets.get(w, h, o) : fbo(w, h, o);
}
