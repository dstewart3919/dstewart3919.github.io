# Systems

Made by `node tools/map.mjs`. The form is the Predator Engine’s: a class with `key`, `needs`, `init(R)`, steps with their place in the frame, `line()` for the report. To add one: a file in `systems/` that ends with `Predator.auto(...)`, and its line in `systems/index.js`.

| System | Key | Needs | Settings (`localStorage space-engine-…`) |
| --- | --- | --- | --- |
| [Air and what flies in it](systems/air.js) | `spaceAir` | spaceJump, spaceShip, spaceWorlds | fields |
| [Comet](systems/comet.js) | `spaceComet` | nothing | none |
| [Deep space](systems/deep.js) | `spaceDeep` | spaceJump, spaceShip, spaceWorlds | none |
| [Destruction](systems/destruction.js) | `spaceDestruction` | spaceShip, spaceWorlds | strike, drill, cells, collapse, infall |
| [Dives](systems/dives.js) | `spaceDives` | spaceShip | plunge, hole |
| [Ground](systems/ground.js) | `spaceGround` | spaceJump, spaceShip, spaceWorlds | ground, land, look, relief, mats, photo, sink, lead |
| [Blasters](systems/guns.js) | `spaceGuns` | spaceJump, spaceView | none |
| [Input](systems/input.js) | `spaceInput` | nothing | none |
| [Jump drive](systems/jump.js) | `spaceJump` | spaceShip | plot |
| [Light in the lens](systems/light.js) | `spaceLight` | spaceAir, spaceDives, spaceJump, spaceShip, spaceSun, spaceTime, spaceView, spaceWorlds | glare, lens |
| [Satellite map](systems/maps.js) | `spaceMaps` | spaceJump, spaceWorlds | sharp |
| [Picture](systems/picture.js) | `spacePicture` | spaceView, spaceLight | air, pace |
| [Screen and sound](systems/screen.js) | `spaceScreen` | spaceJump, spaceShip | mute |
| [Ship](systems/ship.js) | `spaceShip` | nothing | ship, engines, flight, skip |
| [Sun](systems/sun.js) | `spaceSun` | spaceWorlds | sun, sky |
| [Terraforming](systems/terraform.js) | `spaceTerraform` | spaceShip | none |
| [Time](systems/time.js) | `spaceTime` | spaceShip, spaceView, spaceWorlds | none |
| [View](systems/view.js) | `spaceView` | spaceJump, spaceShip | map |
| [Lava and water](systems/water.js) | `spaceWater` | spaceJump, spaceShip, spaceWorlds | water, splash, volcano |
| [Weather](systems/weather.js) | `spaceWeather` | nothing | clouds |
| [Worlds](systems/worlds.js) | `spaceWorlds` | spaceJump, spaceShip | prime |

## The order of a frame

| Place | System | What it does |
| --- | --- | --- |
| 20 | Weather | winds carry the clouds |
| 30 | Air and what flies in it | the lamp of whatever burns in the sky is put out |
| 40 | Input | stick, keys and buttons |
| 50 | Jump drive | plotting, charge, tunnel, arrival |
| 60 | Time | the date, the turning sky, orbits |
| 70 | Destruction | the halves of a sliced world move, before the ship |
| 80 | Worlds | what the ship is carried along by |
| 90 | Ship | flight, autopilot, engines, re-entry |
| 100 | View | where the eye is: behind the ship, in it, or in orbit |
| 110 | Worlds | every world is placed from the eye |
| 120 | Destruction | weapons, hits, fire, wreckage; the sun as well |
| 130 | View | shaking, telescope, width of the view |
| 140 | Jump drive | the tunnel runs the way the ship goes; the tear it leaves |
| 150 | Blasters | blasters, their mark, the countdown to a jump |
| 160 | Dives | into a giant, the sun, the black hole; the edge of the sun’s reach |
| 170 | Worlds | far worlds; a world is made when you set off for it |
| 180 | Terraforming | air, sea, ice and life of a changed world |
| 190 | Ground | patches of ground, burning, dug earth; live map tiles |
| 200 | Air and what flies in it | meteors, storms, ice, rocks, solar wind, dust, trails, blast waves, the sound barrier |
| 210 | Comet | the comet, its gas and tails |
| 220 | Deep space | nebula, pulsar, brown dwarf |
| 230 | Sun | the sun: place, skin, corona |
| 240 | Light in the lens | how much light reaches the lens: stars, flare, exposure |
| 250 | Lava and water | lava, sea, rivers, volcanoes, the sea near by |
| 260 | Satellite map | the sharper Earth under the ship |
| 270 | Screen and sound | cockpit dials, readouts, name tags, sound |
