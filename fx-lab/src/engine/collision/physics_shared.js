/* =====================================================================
   Predator Engine · collision · constants, shader text and helpers of physics.js that other systems use (collision/physics_shared.js). v192.
   No system in here: using these does not bring the system with it. Built just before physics.js.
   ===================================================================== */
const GE_COLLIDERS = [() => Predator.R.rocks ? Predator.R.rocks : null, () => Predator.R.props ? Predator.R.props : null, () => Predator.R.holes ? Predator.R.holes : null]; /* Holes: the walls of caves and shafts (terrain/holes.js) */
