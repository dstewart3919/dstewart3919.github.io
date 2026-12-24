/* Predator Engine · renderer · from ge_render.js (split by system in v99) */
/* GAME ENGINE 5/5 — performance director, editing tools, import / export, materials, render(), read-out; then registration and credits. */
const ZBL = new Uint32Array(64); /* every bucket at level 0: no edge stitching (water, shadows, or detail levels off) */
/* The frame's passes, in order. render() runs them through the core's pass list; each takes what it reads from the frame context X and puts back what it makes.
   reads / makes are worked out from the code by tools/ge_passes.cjs. */
const GE_PASSES = [
  { fn: 'frameSetup', sys: 'core', label: null, reads: 'out P', makes: 'P N D w h RF sunUp L sunC skyT skyH gnd cloud ambS ambG fogC eye fov aspect zoom PN V cam alt Rp volK atmK geoOn geoK agl0 Pm VP F' },
  { fn: 'passClouds', sys: 'sky', label: 'clouds (volumetric sky)', reads: 'P RF sunUp L sunC skyT skyH gnd cloud eye fov aspect cam volK F PN atmK', makes: 'skyMode csR HW2 ck cwind wk cloudR cloudOver' },
  { fn: 'passCull', sys: 'vegetation', label: 'culling, sea sim', reads: 'P N D L eye fov aspect PN cam geoOn VP F wk', makes: 'NC csm stride view fin G0 plants visM SU' },
  { fn: 'passFootprints', sys: 'decals', label: 'footprints', reads: 'P', makes: '' },
  { fn: 'passShadows', sys: 'lighting', label: 'sun shadow cascades', reads: 'P N D geoOn F wk NC csm G0 plants SU', makes: 'SM' },
  { fn: 'passSetup', sys: 'renderer', label: 'setup, ground bake', reads: 'P D RF L sunC ambS ambG fogC eye fov aspect zoom PN cam Rp atmK geoOn VP F skyMode csR HW2 ck cwind wk NC csm stride view fin G0 plants visM SU SM', makes: 'LV BL UW U world' },
  { fn: 'passPlanar', sys: 'water', label: 'water reflection (planar)', reads: 'P RF eye V geoOn Pm F fin U world', makes: 'usePl' },
  { fn: 'passPlanet', sys: 'planet', label: 'planet, misc', reads: 'P zoom PN cam alt volK atmK geoK csR ck wk U usePl cloudR', makes: 'g' },
  { fn: 'passSky', sys: 'sky', label: 'sky', reads: 'RF eye aspect zoom PN cam skyMode g', makes: '' },
  { fn: 'passWorld', sys: 'terrain', label: 'terrain, plants, objects', reads: 'P PN Rp geoOn VP F stride fin G0 visM LV BL U world g', makes: '' },
  { fn: 'passWater', sys: 'water', label: 'water, effect object', reads: 'P w h RF zoom cam geoOn VP fin visM U usePl g', makes: '' },
  { fn: 'passShafts', sys: 'lighting', label: 'light shafts, spot beam', reads: 'P w h eye aspect zoom cam geoK fin U', makes: '' },
  { fn: 'passAtmosphere', sys: 'planet', label: 'atmosphere', reads: 'P aspect zoom PN atmK fin g', makes: 'scT' },
  { fn: 'passFinal', sys: 'renderer', label: 'final pass', reads: 'P D w out h RF sunC eye aspect zoom PN cam alt volK geoK agl0 csR ck wk fin UW g scT cloudR cloudOver', makes: '' },
  { fn: 'frameEnd', sys: 'gui', label: null, reads: 'P PN alt volK geoOn F skyMode NC', makes: '' }
];
const GE_F32LIN = !!gl.getExtension('OES_texture_float_linear');
