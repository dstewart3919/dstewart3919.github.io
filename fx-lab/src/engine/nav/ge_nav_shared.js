/* =====================================================================
   Predator Engine · nav · constants, shader text and helpers of ge_nav.js that other systems use (nav/ge_nav_shared.js). v192.
   No system in here: using these does not bring the system with it. Built just before ge_nav.js.
   ===================================================================== */
const GE_NAV_T = { walk: 0, road: 1, wade: 2, water: 3, steep: 4, blocked: 5, edge: 6 }, GE_NAV_NAMES = Object.keys(GE_NAV_T);
