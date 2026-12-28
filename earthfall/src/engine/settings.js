/* Every switch of the game, in one place. Two kinds:

   Kept on the device (localStorage, 'earthfall-' + name). The first group has buttons in the game; the second has none
   and brings back how something was before it was changed, so old and new can be compared. In the browser's console:
     localStorage.setItem('earthfall-flight', 'old')   then load the page again; removeItem for the way it is now.

     lens       dirty          the sun through a dirty lens, as before v56 (post.js)            Time panel
     sharp      off            no detailed maps streamed for the ground below (sharp.js)        Time panel
     fields     on             magnetic fields and their radiation (spaceweather.js)            Time panel
     sky        big            sun, Moon and planets larger than life, as before v46            Time panel
     mute       1              no sound (sound.js)                                              sound button

     air        sum            the air worked out in full everywhere, up to v84 (airtable.js)
     buttons    frost          frosted glass buttons, up to v85 (index.html reads this one)
     clouds     many           every step through the clouds from any height, up to v85 (clouds.js)
     collapse   round, scale   a dying star's last fall: even all round (v83 to v87), or only shrinking (up to v82)
     engines    new            the engines as volumes with hot throats, v92 and v93 (thrust.js)
                lit            the usual engines (thrust_old.js), but alight even with no throttle, as up to v91
     flight     old            the ship turns at once and goes where it points, up to v77 (ship.js)
     glare      round          the glare near a star from every side alike, up to v80 (post.js)
     ground     all            every ground material looked up everywhere, up to v84 (terrain.js)
     hole       steps          light round the black hole followed step by step, up to v84 (bendtable.js)
     infall     old            what rains into a dying star, up to v81 (infall.js)
     map        plain          the star map close in as dots and lines, up to v75 (galaxy.js)
     mats       old            the six ground materials for every world, up to v92 (materials.js)
     pace       old            the rule for lowering the resolution, up to v73 (main.js)
     plunge     off            no falling into the black hole, up to v83 (plunge.js)
     prime      always         other worlds' shaders built at any time, not only at rest, up to v73 (main.js)
     ship       full           the ship's pictures at 4096 across and its bones, up to v90 (ship.js, tools/slimship.py)
     skip       off            no skipping off the air, up to v83 (skip.js)
     strike     old            plain beams, bolts and missiles in strike view, up to v89 (energy.js, beams.js)
     sun        plain          the sun's skin without its fine grain close by, up to v79 (sun.js)

   In the address: ?date=2027-08-02 (start on that day), ?noise=texture|math, ?air=table|sum, ?squash=on (use it
   whatever the timing says), ?code=plain (run src/ and not pack/), ?offline=off (no service worker). */
const read = name => {
  try {
    return localStorage.getItem('earthfall-' + name);
  } catch (e) {
    return null; // no storage here: everything as it comes
  }
};

/** remember a switch on this device, where that is allowed */
export const keep = (name, value) => {
  try {
    localStorage.setItem('earthfall-' + name, value);
  } catch (e) {
    /* not kept */
  }
};

export const LENS_DIRTY = read('lens') === 'dirty';
export const SHARP = read('sharp') !== 'off';
export const FIELDS = read('fields') === 'on';
export const SKY_BIG = read('sky') === 'big';
export const MUTE = read('mute') === '1';

export const AIR_SUM = read('air') === 'sum';
export const CLOUDS_MANY = read('clouds') === 'many';
export const COLLAPSE = read('collapse');
export const ENGINES_OLD = read('engines') !== 'new';
export const ENGINES_LIT = read('engines') === 'lit';
export const MATS_OLD = read('mats') === 'old';
export const FLIGHT_OLD = read('flight') === 'old';
export const GLARE_ROUND = read('glare') === 'round';
export const SHIP_FULL = read('ship') === 'full';
export const GROUND_ALL = read('ground') === 'all';
export const HOLE_STEPS = read('hole') === 'steps';
export const INFALL_OLD = read('infall') === 'old';
export const MAP_PLAIN = read('map') === 'plain';
export const PACE_OLD = read('pace') === 'old';
export const PLUNGE_OFF = read('plunge') === 'off';
export const PRIME_ALWAYS = read('prime') === 'always';
export const SKIP_OFF = read('skip') === 'off';
export const STRIKE_OLD = read('strike') === 'old';
export const SUN_PLAIN = read('sun') === 'plain';

/** what the address asks for: ?name=... */
export const asked = name => new URLSearchParams(location.search).get(name);
