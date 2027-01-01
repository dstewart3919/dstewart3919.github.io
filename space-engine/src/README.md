# Where everything is

Made by `node tools/map.mjs` from the head comment of each file. `vendor/` holds other projects’ code, unchanged.

## src

Start here.

| File | What it does | Lines |
| --- | --- | --- |
| `main.js` | Space Engine: take off, fly to space, come back, and blow worlds up | 123 |

## systems/

The parts of a frame, one file each, in the form of the Predator Engine. SYSTEMS.md lists them.

| File | What it does | Lines |
| --- | --- | --- |
| `air.js` | Meteors, storms, ring ice, belt rocks, solar wind, dust under the ship, trails, the front of a blast, the sound barrier | 146 |
| `comet.js` | The comet on its orbit, its gas, tails and rocks (worlds/comet.js) | 37 |
| `deep.js` | Nebula, pulsar, places of gas, the brown dwarf (deep/) | 67 |
| `destruction.js` | Weapons, hits, fire, breaking worlds and stars up, and the light they throw on others (destroy/, sun/star.js) | 50 |
| `dives.js` | Down into a giant, into the sun, into the black hole, out over the edge of the sun’s reach (ship/depths.js, sun/sundive.js, deep/) | 35 |
| `ground.js` | Patches of ground for every world: made in a worker, let down by fire, dug by small craft (ground/terrain.js, fields.js) | 55 |
| `guns.js` | The ship’s blasters, the mark that shows where they point, and the countdown to a jump (ship/blaster.js, ui/countdown.js) | 55 |
| `index.js` | Every system of the game | 23 |
| `input.js` | Stick, keys and buttons, read once a frame (game/input.js) | 28 |
| `jump.js` | Plotting a jump, the charge, the tunnel, the arrival, and the tear left in space (jump/) | 81 |
| `light.js` | How much sunlight there is where the eye is: stars that fade by day, flare, rays, dirt, exposure | 109 |
| `maps.js` | The sharper Earth that follows the ship (ground/sharp.js) | 39 |
| `picture.js` | The passes that make the finished picture (picture/post.js), and the last picture melting into the next when the view changes (map/zoom.js) | 30 |
| `screen.js` | Cockpit dials, readouts, name tags, and what is heard (game/panels.js, ui/) | 47 |
| `ship.js` | Flight, autopilot, engines, re-entry, the hull (ship/) | 31 |
| `sun.js` | Where the sun stands, its skin, corona and flares (sun/sun.js) | 32 |
| `terraform.js` | Air, clouds, sea, ice and life of a world that is being changed (worlds/terra.js) | 31 |
| `time.js` | The date, the turning sky, orbits, moons and planets that have lost what they circled (worlds/clock.js, orphans.js) | 43 |
| `view.js` | Where the eye is, what shakes it, how wide it sees; the telescope and the way out to the star map | 100 |
| `water.js` | Lava, the sea, rivers, volcanoes, the sea near by with its waves, wake and spray (ground/) | 49 |
| `weather.js` | Winds, clouds and the holes that hits tear in them (air/weather.js) | 27 |
| `worlds.js` | Which worlds there are, where they stand as seen from the eye, and loading one when you set off for it (worlds/) | 60 |

## game/

The game itself: the loop, hands, the screen, getting about.

| File | What it does | Lines |
| --- | --- | --- |
| `buttons.js` | What every button and panel does | 387 |
| `draw.js` | Drawing a frame, the loop, and the resolution that keeps it smooth | 158 |
| `events.js` | What there is to hear, and what the worlds report: a sound, a line of text, or both | 280 |
| `hooks.js` | window.__ef: what the tests and the browser's console can reach | 208 |
| `input.js` | Hands: keys, the touch stick, dragging, pinching, aiming and firing | 372 |
| `panels.js` | What is written on the screen: the readout, tips, the time and terraform panels, and going between flight and strike view | 263 |
| `play.js` | What is going on right now that more than one part of the game changes | 15 |
| `stage.js` | The stage: the canvas, the camera, the scenes, the stars, and the size of the picture | 188 |
| `step.js` | One step of the game: the clock moves on, then every system does its share, in order (systems/, engine/predator.js) | 15 |
| `travel.js` | Getting about: the autopilot's orders, jumps, steering the comet, throwing rocks, and the way out to the star map and back in | 505 |
| `warm.js` | Building shaders before they are needed, so that nothing stalls when it first appears | 529 |

## engine/

Shared by everything: units, switches, light, noise, loading of maps.

| File | What it does | Lines |
| --- | --- | --- |
| `bookmarks.js` | Camera bookmarks for testing: fixed, named views of any world, so the same shot can be taken before and after a change | 28 |
| `budget.js` | One purse of work for every frame (v116) | 78 |
| `gpuread.js` | Asks the graphics chip a small question without waiting for the answer. ask() copies a few pixels aside; take(), a frame or so later, gives them if … | 46 |
| `light.js` | How much sunlight reaches a place | 50 |
| `maps.js` | Getting a world's maps ready without holding up the picture | 141 |
| `maps.worker.js` | Reads a height map away from the page: fetches the picture, unpacks it and puts the two bytes of every height together | 22 |
| `materials.js` | The materials the ground is made of, by name, in one place | 62 |
| `matkit_data.js` | Written by tools/matkit.py from the Material Manager's kit: do not edit. layer: in the ground's stack of textures. meters: what one tile covers. depth | 364 |
| `noise.js` | Smooth random patterns, looked up instead of worked out | 158 |
| `num.js` | The few numbers and helpers shared with the worker | 5 |
| `predator.js` | The core that runs the game's systems, in the form of the Predator Engine (fx-lab, engine/core/pe_core.js), so that Space Engine can be merged into it … | 81 |
| `settings.js` | Every switch of the game, in one place | 172 |
| `shadow.js` | Sun shadows for the wreckage: once the planet has broken up, its pieces and the core are drawn once from the sun into a depth picture, and the pieces … | 82 |
| `squash.js` | Big pictures, kept compressed on the graphics card | 404 |
| `world.js` | Shared constants and state | 223 |

## ground/

The ground of a world: its shape, its look, damage, lava, sea, fire.

| File | What it does | Lines |
| --- | --- | --- |
| `atlas.js` | One stack of 512 x 512 pictures for everything the ground is made of | 119 |
| `cells.js` | Ground made of columns, for damage by small craft | 487 |
| `deform.js` | Terrain deformation: the one record of everything that has been done to the planet's ground | 509 |
| `dirt_data.js` | Written by tools/make_dirt.py: the layers of assets/dirt.webp, top to bottom, and the average colour of each (linear) | 17 |
| `dry.js` | The ground of the worlds without an ocean, from the map's heights down to the last boulder field | 250 |
| `erode.js` | What running water does to a hillside, worked out for one spot at a time, so that the page and the worker can both ask for any point in any order | 199 |
| `fields.js` | One ground from orbit down to a clod of dirt | 604 |
| `fire.js` | Fire that spreads over the ground (the model from Worldshatter): a 256 x 128 grid over the planet, stepped 15 times a second | 387 |
| `gasfx.js` | What a hit does to a giant | 206 |
| `ground.worker.js` | Works out ground away from the page: the meshes of terrain patches and the beds under lava | 76 |
| `groundjobs.js` | Sends ground work to the worker and hands back the results | 104 |
| `height.js` | The height of the ground, and the mesh of one patch of it | 814 |
| `landcache.js` | The land's materials, worked out once and kept (v118) | 744 |
| `landform.js` | The terrain generator: the shapes of the land that no map is fine enough to have. height.js asks it, on the page and in the worker alike, so there is … | 188 |
| `landlook.js` | What the land is covered with, from the grass at the ship's feet to about 150 km off, on worlds with air | 377 |
| `landshade.js` | Shadows on the land (v118): mountains, crater rims and the ship itself keep the sun off what lies behind them | 436 |
| `lava.js` | Lava that flows | 590 |
| `nycwater.js` | Water on the photo of New York, 256 x 256 bits from its top left (tools/make_nycwater.py) | 98 |
| `pom.js` | Rock materials with parallax occlusion, taken from rock-smasher. assets/rock.webp holds eight of rock-smasher's own materials (js/texworker.js, baked … | 106 |
| `river.js` | The water of the rivers, from near by: a ribbon along each true course (rivers.js makes it, in the worker), laid in the valley that the terrain … | 217 |
| `rivers.js` | Where the rivers run: the true courses of 1,700 rivers (assets/earth_rivers.bin, made by tools/make_rivers.py from Natural Earth), with the height of … | 261 |
| `sea.js` | The sea answers back | 179 |
| `seafar.js` | The sea as one thing from the waves to orbit: what surf.js (near by) and the ground's own shader (from high up, and lakes) both use, so that there is … | 66 |
| `sharp.js` | Sharper Earth | 236 |
| `surf.js` | The sea seen from near by: a surface of its own over the true sea floor (landform.js), drawn on the ground's own patches, so it is as fine as they are … | 1083 |
| `swell.js` | The waves of the open sea, worked out ahead of time | 190 |
| `terrain.js` | The ground of a world (makeTerrain; worlds.js makes the Earth and the Moon from it) | 1757 |
| `terrain_shader.js` | What a world's ground looks like: the shader of every patch of it | 1311 |
| `tiles.js` | Live map streaming with NASA-AMMOS 3DTilesRendererJS (https://github.com/NASA-AMMOS/3DTilesRendererJS) | 125 |
| `volcano.js` | Volcanoes at work: the lake of lava in the crater and the rivers of it down the mountain (volcanoes.js works out where they run, in the worker), after … | 399 |
| `volcanoes.js` | The volcanoes, world by world: where they stand, how high, and what they are doing | 450 |
| `wake.js` | Water that something has disturbed: a square of sea round the ship, a grid that wraps round as the ship goes, where the ship's own pressure presses a … | 305 |

## air/

Air, clouds, weather, auroras, meteors.

| File | What it does | Lines |
| --- | --- | --- |
| `airtable.js` | Two savings in the air (v85), neither of which can be seen | 254 |
| `cloudmap.js` | Where the clouds are, for the eyes of this frame (after Guerrilla's Nubis3, which jumps over empty air by a stored distance; theirs is a volume, ours … | 151 |
| `clouds.js` | The clouds up to about 900 km: a layer of real depth, marched in its own half-size picture and laid back over the scene by distance, so it can afford … | 163 |
| `plume.js` | The smoke over volcanoes, the fountain of lava in the crater and the steam where a flow runs into the sea | 301 |
| `skyfall.js` | Meteors as you see them from the ground | 205 |
| `skyglow.js` | What a world's high air does by itself, seen from orbit or from under it | 477 |
| `skytable.js` | The sky and the haze from a table (v118), after Unreal Engine's Sky Atmosphere (S | 154 |
| `storms.js` | Weather on the other worlds | 408 |
| `trails.js` | What is left hanging in the sky behind something that burned its way through the air | 181 |
| `weather.js` | Living weather, shared by the clouds and air (post.js) and the cloud shadows on the ground (terrain.js) | 170 |

## worlds/

The worlds: what they are, where they stand, time, the belt, the comet, other suns.

| File | What it does | Lines |
| --- | --- | --- |
| `belt.js` | The asteroid belt, round Ceres: thousands of tumbling rocks from boulders to small mountains fifty kilometres across | 840 |
| `clock.js` | Time | 269 |
| `comet.js` | The comet: a world of its own (worlds.js), a slab of dark rock 5,000 km long, on a real orbit round the sun | 645 |
| `exo.js` | Worlds of other suns | 468 |
| `orbits.js` | Where everything really is | 202 |
| `orbs.js` | Every world as you see it from very far away: a small ball with its own colours, lit by the sun | 232 |
| `orphans.js` | What happens to the ones left behind | 69 |
| `places.js` | Places worth flying to on the world one is at, for the "Fly to…" panel (nav.js) | 98 |
| `ringrocks.js` | Saturn's rings from inside: tumbling ice and rock, from pebbles to small mountains | 290 |
| `stars.js` | The real stars: name, right ascension (hours), declination (degrees), brightness (magnitude: smaller is brighter), how far (light years), kind | 102 |
| `terra.js` | Making worlds over | 189 |
| `worlds.js` | The worlds | 884 |

## deep/

Deep space: gas, the pulsar, the black hole, the edge of the sun’s reach.

| File | What it does | Lines |
| --- | --- | --- |
| `bendtable.js` | How light runs round a black hole, worked out once (v85) | 135 |
| `blackhole.js` | The black hole in the middle of the galaxy: one piece of shader that follows each ray of light as the hole's pull bends it, used twice | 169 |
| `deepsky.js` | Deep space: places made of gas, each a volume you can fly through, drawn like the nebula (at a third of the picture's size, under everything else) but … | 374 |
| `edge.js` | The edge of the sun's reach | 176 |
| `neblive.js` | The nebula answers | 185 |
| `nebula.js` | Glowing gas you can fly through, drawn as a volume at a third of the picture's size and laid under everything else | 376 |
| `plunge.js` | Falling into the black hole | 230 |
| `pulsar.js` | A pulsar, the Vela pulsar's place in this game: a dead star 24 km across, heavier than the sun | 412 |
| `spaceweather.js` | Weather between the worlds | 546 |

## sun/

The sun, and how it dies.

| File | What it does | Lines |
| --- | --- | --- |
| `crush.js` | The last of a star's collapse, drawn on the finished picture and not by making the star smaller | 142 |
| `feed.js` | Feed a world to a star | 216 |
| `front.js` | The blast of a dying star, on its way | 161 |
| `infall.js` | What you see round a dying star as it falls in on itself (star.js has the timing) | 225 |
| `lobes.js` | A dying star does not grow and shrink like a zoomed picture: it gives way in places (v88, the user's wish) | 137 |
| `pair.js` | Two stars collide | 326 |
| `splash.js` | Blobs of the sun thrown into space: they fly up in arcs, stretch along their way, and fall back in, each with a little ring of waves where it lands | 160 |
| `star.js` | The sun as a target, and its death | 858 |
| `sun.js` | The sun, at its true size (695,700 km) and distance | 1023 |
| `sundive.js` | Down into the sun, or any other star | 290 |

## destroy/

Weapons, breaking worlds up, and everything that flies off them.

| File | What it does | Lines |
| --- | --- | --- |
| `antipode.js` | What a really big hit does on the other side of the world | 184 |
| `beams.js` | The beams (v90) | 137 |
| `billow.js` | Fire and soot thrown out by a blast | 312 |
| `blast.js` | What a bolt from the ship's blasters does to a world (the bolts themselves: ship/blaster.js) | 207 |
| `blastfx.js` | The look of a blaster bolt's hit (what it does to the ground: blast.js) | 141 |
| `blow.js` | One blast by a small craft: a crater in columns of earth, fire, thrown dirt, stones, dust | 335 |
| `collide.js` | Two worlds meet | 465 |
| `core.js` | The Earth's core, left behind when the planet breaks up | 245 |
| `crust.js` | The planet cracker blows out a huge ragged crater and splits the crust round it | 247 |
| `cut.js` | Cutting the planet up | 332 |
| `cut.worker.js` | Runs cut.js away from the page, so breaking a world up never holds a frame back | 33 |
| `cutter.js` | Hands cutting jobs to the worker and calls back with the result | 87 |
| `destroy.js` | The end of a world, and how a hit lands | 1948 |
| `dirt.js` | Everything a small blast throws: stones, clods and slabs of turf that fly, bounce, roll and come to rest, grit, and puffs of dust, thrown earth and … | 844 |
| `doom.js` | The last seconds of a world, and what hangs about afterwards | 452 |
| `drill.js` | The drill beam's dig | 77 |
| `embers.js` | Embers: sparks carried off anything that is still hot | 118 |
| `energy.js` | What energy weapons do besides the damage (v90): lightning, sparks, and the bright places where they strike | 478 |
| `freeze.js` | Freeze and shatter | 163 |
| `glare.js` | Light from things that burn far away: a world that is on fire, breaking up or has just blown apart lights the worlds, moons, rings and ship around it … | 58 |
| `heatwave.js` | Heat waves round anything that is blowing up: a planet, a moon, the sun or two stars colliding | 101 |
| `jag.js` | Why break lines are jagged | 103 |
| `looks.js` | What the things of a world's destruction are made of: glows, beams, falling rocks, the disc round a black hole, and the pieces of a broken world | 312 |
| `peel.js` | Peeling a giant | 226 |
| `ruin.js` | Two ways to end a world that take a while (destroy.js, one set per world) | 376 |
| `shards.js` | What makes the pieces of a broken planet read as rock, not as slices of a ball | 411 |
| `slice.js` | Cut a world clean in two | 711 |
| `smoke.js` | Smoke, ash and steam over damage | 212 |
| `vacuum.js` | What becomes of a sea when its air has been taken away (burned off, stripped, or thrown off by spinning) | 255 |
| `waves.js` | Shockwaves | 201 |
| `weapons.js` | Every weapon that can be used on a world. destroy.js makes one set for each world and hands over what they work with (hub) | 1186 |
| `wreckfog.js` | What hangs between the pieces of a broken world: hot dust, lit from inside by the core | 118 |

## ship/

The ship: flight, engines, re-entry, the cockpit.

| File | What it does | Lines |
| --- | --- | --- |
| `backs.js` | The ship's hull is closed, so only the outsides of its faces are drawn: that saves two fifths of its cost | 90 |
| `blaster.js` | The ship's blasters: hold the button and the Dagger's own turrets fire in turn, in pairs, a little over six times a second | 251 |
| `cockpit.js` | The view from the pilot's seat: a canopy of dark struts, a glowing sight on the glass, and a dashboard with three working screens (height and speed … | 327 |
| `dagger.js` | What the Dagger's own shader reads from its corners (assets/dagger3.glb, made by tools/dagger.mjs): 39 materials drawn as two | 45 |
| `depths.js` | Down into a giant | 352 |
| `entry.js` | Re-entry: what the air does to anything falling through it fast (after the reference pictures the user sent) | 511 |
| `feel.js` | Small things that make space feel like a place | 444 |
| `mach.js` | Breaking the sound barrier | 315 |
| `pilot.js` | Where the ship goes by itself: coming out of a jump (arrive, comeIn, comingIn), being thrown by a blast (blast), and the autopilot (turnTo, goal … | 421 |
| `seafx.js` | What the ship and its weapons do to the sea | 465 |
| `shafts.js` | The ship inside a hole through a world | 98 |
| `shed.js` | Two things that stream past the ship, both worked out in the vertex shader from a particle's number and the time | 164 |
| `ship.js` | The Obsidian Dagger (model from rig-motion-lab) and how it flies | 1071 |
| `skip.js` | Skipping off the air, like a stone off a pond | 122 |
| `spume.js` | White water in the air, and bubbles under the sea: walls of spray, columns, mist, drops | 301 |
| `thrust.js` | Another look for the Obsidian Dagger's engines (localStorage space-engine-engines = new) | 321 |
| `thrust_old.js` | The ship's engines (localStorage space-engine-engines = new: the ones of v92, in thrust.js), as in the user's rig-motion-lab (lab-fx.js, type … | 112 |
| `wade.js` | The ship and the sea: point down into it under power and you are under water; fly up out of it and you are back in the air | 106 |
| `wash.js` | What the engines blow off the ground when the ship is low: dust on land (in the world's own colour), spray over water | 184 |

## jump/

The jump drive and near light speed.

| File | What it does | Lines |
| --- | --- | --- |
| `jump.js` | The jump drive | 279 |
| `rift.js` | A jump seen from outside | 205 |
| `swift.js` | Near the speed of light the sky itself changes: starlight comes in more and more from ahead, so the stars crowd together in front of the ship and thin … | 43 |

## map/

The star map and the way out to it.

| File | What it does | Lines |
| --- | --- | --- |
| `galaxy.js` | The map of everything: one continuous pull-back from the world you are at, past the orbits of the planets, the nearest stars and the bright ones you … | 997 |
| `milky.js` | The Milky Way as a body with thickness, and the black hole in its middle, for the star map (galaxy.js) | 378 |
| `sysmap.js` | The star map, close in: a sun's own family drawn as a place and not as a chart of dots | 625 |
| `zoom.js` | One pull-back from right behind the ship to the whole galaxy | 228 |

## picture/

The passes that turn the scene into the finished picture.

| File | What it does | Lines |
| --- | --- | --- |
| `grain.js` | The grain that hides the steps of a march: gas in deep space, the inside of a giant and of the sun, the dust in a wreck | 54 |
| `lens.js` | The eye as a pane of glass that can stand half in the sea (v110) | 132 |
| `local.js` | Brightness settled area by area (v119, after Unreal Engine's Local Exposure) | 95 |
| `post.js` | Rendering pipeline: scene -> atmosphere + clouds -> ship -> god rays + bloom -> lens flare + tone mapping | 1019 |
| `post_shaders.js` | The shaders of the picture's passes (post.js runs them): the edges smoothed, the air, the glow, the sun's rays, light shafts, heat haze, and the last … | 574 |
| `tsr.js` | A sharp picture from fewer pixels (v118), after Unreal Engine's Temporal Super Resolution | 245 |
| `undersea.js` | The picture from under the sea: takes the air's place when the camera is under water (post.js) | 180 |

## ui/

Finding your way, the telescope, sound.

| File | What it does | Lines |
| --- | --- | --- |
| `countdown.js` | The countdown to light speed: a ring that empties and a number, from the moment a jump is asked for until the ship is gone | 111 |
| `nav.js` | Finding your way: the panel that lists the other worlds, the readout of how far the target is and how long it will take, the tags on worlds in the … | 322 |
| `scope.js` | The telescope | 101 |
| `sound.js` | All the sound, made as it is needed from noise and a few tones: there are no recordings to load | 401 |
