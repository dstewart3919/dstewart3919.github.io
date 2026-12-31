/* Every switch of the game, in one place. Two kinds:

   Kept on the device (localStorage, 'space-engine-' + name). The first group has buttons in the game; the second has
   none and brings back how something was before it was changed, so old and new can be compared. In the browser's
   console:
     localStorage.setItem('space-engine-flight', 'old')   then load the page again; removeItem for the way it is now.

     lens       dirty          the sun through a dirty lens, as before v56 (post.js)            Time panel
     sharp      off            no detailed maps streamed for the ground below (sharp.js)        Time panel
     fields     on             magnetic fields and their radiation (spaceweather.js)            Time panel
     sky        big            sun, Moon and planets larger than life, as before v46            Time panel
     mute       1              no sound (sound.js)                                              sound button
     plot       2.5,6          what plotting a jump took here, s: maps, shaders (countdown.js)  kept by itself
     took-*     {...}          how fast this device is at a few things (measured, below)       kept by itself

     air        sum            the air worked out in full everywhere, up to v84 (airtable.js)
     photo      on             the photo of New York in the ground, as up to v111
     buttons    frost          frosted glass buttons, up to v85 (index.html reads this one)
     clouds     many           every step through the clouds from any height, up to v85 (clouds.js)
     collapse   round, scale   a dying star's last fall: even all round (v83 to v87), or only shrinking (up to v82)
     engines    new            the engines as volumes with hot throats, v92 and v93 (thrust.js)
                lit            the usual engines (thrust_old.js), but alight even with no throttle, as up to v91
     cells      off            small craft dig soft dents in the planet's own ground, up to v104 (blast.js)
     drill      tube           the drill beam cuts a shaft with a wall of its own, up to v103 (weapons.js)
     flight     old            the ship turns at once and goes where it points, up to v77 (ship.js)
     glare      round          the glare near a star from every side alike, up to v80 (post.js)
     ground     all            every ground material looked up everywhere, up to v84 (terrain.js)
     hole       steps          light round the black hole followed step by step, up to v84 (bendtable.js)
     infall     old            what rains into a dying star, up to v81 (infall.js)
     land       old            the ground straight from its maps, with no beaches, cliffs or sea floor, up to v107
                               (landform.js)
     map        plain          the star map close in as dots and lines, up to v75 (galaxy.js)
     look       old            the land in the map's colours with a little grain, up to v109 (landlook.js)
     mats       old            the six ground materials for every world, up to v92 (materials.js)
     pace       old            the rule for lowering the resolution, up to v73 (main.js)
     plunge     off            no falling into the black hole, up to v83 (plunge.js)
     prime      always         other worlds' shaders built at any time, not only at rest, up to v73 (main.js)
     relief     old            the Earth's heights from the coarse map, without rivers, up to v109 (height.js,
                               rivers.js)
     ship       full           the ship's pictures at 4096 across and its bones, up to v90 (ship.js, tools/slimship.py)
                first          the Dagger as it was up to v99 (ship.js)
     skip       off            no skipping off the air, up to v83 (skip.js)
     splash     old            no wake, no walls of spray, no diving into the sea; hits on it as up to v108 (seafx.js,
                               wade.js)
     strike     old            plain beams, bolts and missiles in strike view, up to v89, and the blaster hits up to
                               v102
     volcano    off            no lava, smoke or fountains on the Earth's volcanoes (volcano.js)
     water      old            the sea only as the ground's shader paints it, up to v107 (surf.js)
     sun        plain          the sun's skin without its fine grain close by, up to v79 (sun.js)

   In the address: ?date=2027-08-02 (start on that day), ?noise=texture|math, ?air=table|sum, ?squash=on (use it
   whatever the timing says), ?code=plain (run src/ and not pack/), ?offline=off (no service worker). */
const read = name => {
  try {
    return localStorage.getItem('space-engine-' + name);
  } catch (e) {
    return null; // no storage here: everything as it comes
  }
};

/** remember a switch on this device, where that is allowed */
export const keep = (name, value) => {
  try {
    localStorage.setItem('space-engine-' + name, value);
  } catch (e) {
    /* not kept */
  }
};

/** a measurement of this device, made once and kept a month: how fast it does something does not change from one start
    to the next. make() gives something to keep, or nothing if it could not be measured */
export const measured = (name, make) => {
  const id = navigator.userAgent;
  try {
    const o = JSON.parse(read('took-' + name));
    if (o && o.id === id && Math.abs(Date.now() - o.at) < 2.6e9) return o.v;
  } catch (e) {
    /* measured again */
  }
  const v = make();
  if (v) keep('took-' + name, JSON.stringify({ id, at: Date.now(), v }));
  return v;
};

export const WATER_OLD = read('water') === 'old';
export const SPLASH_OLD = read('splash') === 'old';
export const PHOTO = read('photo') === 'on'; // the photo of New York laid into the ground. Off since v112: the generated land runs through
export const VOLCANO_OFF = read('volcano') === 'off';
export const RELIEF_OLD = read('relief') === 'old';
export const LOOK_OLD = read('look') === 'old';
export const LAND_OLD = read('land') === 'old';
export const LENS_DIRTY = read('lens') === 'dirty';
export const SHARP = read('sharp') !== 'off';
export const FIELDS = read('fields') === 'on';
export const SKY_BIG = read('sky') === 'big';
export const MUTE = read('mute') === '1';
export const PLOT = read('plot'); // what plotting a jump took on this device (countdown.js)

export const AIR_SUM = read('air') === 'sum';
export const CLOUDS_MANY = read('clouds') === 'many';
export const COLLAPSE = read('collapse');
export const ENGINES_OLD = read('engines') !== 'new';
export const ENGINES_LIT = read('engines') === 'lit';
export const MATS_OLD = read('mats') === 'old';
export const CELLS_OFF = read('cells') === 'off';
export const DRILL_TUBE = read('drill') === 'tube';
export const FLIGHT_OLD = read('flight') === 'old';
export const GLARE_ROUND = read('glare') === 'round';
export const SHIP_FULL = read('ship') === 'full';
export const SHIP_FIRST = SHIP_FULL || read('ship') === 'first'; // the Dagger as it was up to v99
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
