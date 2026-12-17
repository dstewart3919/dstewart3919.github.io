# Predator Engine: how the source is laid out (since v99)

One folder per system. `manifest.json` lists every file in build order; `tools/build.py` joins them into `fxlab-engine.js`.
Each folder has a `README.md` (generated) listing its files and functions. `SYSTEMS.md` (generated) says who owns which state and who reaches into whose.

## Working on one system
1. Read `engine/<system>/README.md`, then only the files it lists.
2. Change them. `python3 tools/build.py` rebuilds; `python3 tools/ge_index.py` and `node tools/ge_owners.cjs` refresh the generated pages.
3. Check: `node tools/ge_farm.cjs` then `python3 tools/ge_farm_diff.py` (the standard views, pixel for pixel).

## Where the layout came from
v99 split the four large files by owner with `tools/ge_split.cjs`, without changing a statement: `ge_core.js`, `ge_render.js`, `ge_world.js` and the play layer (`new_effects67.js`).
A piece named `<system>/core.js`, `render.js`, `world.js` or `play.js` is the part of that old file the system owns. They keep the old form (methods put on the one `GameEngine` object).

## The standard form of a system (v100)
A system is one class in its own folder. Copy `engine/_template/system.js` to start one.

```js
class AssetSystem extends PESystem {
  static key='assets';        // other systems find it as R.assets
  static needs=[];            // systems that must exist before init
  constructor(){ super('assets',{label,file}); /* own state only */ }
  init(R){ this.R=R; /* sign in steps, jobs, passes, script calls */ }
}
```

`engine/main.js` is the only place systems are made and wired:
1. **make**: `const Assets=Predator.make(AssetSystem)` for each system, in one list. Constructors take no arguments and touch nothing outside the system.
2. **wire**: `Predator.wire(GameEngine)` calls every `init(R)`. `R` holds every system by key, plus `R.core` (the scheduler), `R.engine` (the old engine object) and `R.gl`. A missing need stops the load with a message.

In this form today: `log`, `tiers`, `spatial`, `assets`, `models`, `sound` (a placeholder: interface only), `water.sea`, `water.boat`, `water.wake`, `water.ocean`, `water.spray`.

## Settings and shaders live with their system (v105)
- `<system>/settings.js`: that system's panel groups, as `const GE_SET_<GROUP>={...}`. `core/core2.js` lists them in panel order (`schema:{Water:GE_SET_WATER, ...}`); the settings files build before it.
- `<system>/shaders.js`: that system's core shader programs, as `GE_PROG.<name>=()=>geProgram(...)`. The engine's `init` builds `this.p.<name>` from them in a fixed order. The terrain mesh's vertex shader is `GE_TVS` (terrain), the water mesh's `GE_WVS` (water).
- `core/presets.js`: the starting presets (`GE_PRESETS`).
- Generated files: `water/ocean_surface.js`, `water/sea_wake.js` and `water/sea_spray.js` come from the sea demo's own shaders through `tools/mk_ocean.py` (edit the tool or `tools/*.tail.js`).
The split was done by `tools/split_core2.py`; the engine object's settings, presets and every shader's text were checked identical before and after.

Rules:
- **Own state.** Nothing of its own lives on `GameEngine`. Old names stay reachable through `Predator.expose` until their callers have moved.
- **References in, through `init`.** A system reaches another only through `R` (`this.R.assets.packed(src)`), never by reading its fields or a global.
- **Stated settings.** Its panel group and its tier settings are declared with the system, not in the core's one schema.
- **Steps, jobs, passes.** It hands the scheduler its update steps, background jobs and render passes in `init`; nothing else calls them.
- **Events out, commands in.** It announces what happened on the event bus and takes instructions as commands, so a script, another project or a live session can drive it.
- **Heavy work off the frame.** Anything over a few milliseconds is a job, and a job that needs no GPU runs on a worker thread.
- **Reusable.** A system's folder does not mention `GameEngine`; a system not yet there uses `R.engine` and says so in its header.
- **Unique global names.** The page shares one global scope with 344 effects: prefix a file's constants and helpers (the boat's are `SEAB_`, `seabQ...`).
- **The header says it all.** What it does, its calls, its needs, its events, its cost, and what is not built yet. The folder's README is generated from the headers.

## Target systems
| Folder | Holds | State |
|---|---|---|
| `core` | scheduler, clock, switches, log, main | mixed |
| `events` | event bus | standard form (v112) |
| `renderer` | passes, anti-aliasing, exposure (post chain still in the page) | old form |
| `worldgen` | world generation: heights, erosion, climate, biomes (v112) | old form |
| `roads` | roads: drawn on the map, graded, meshed and drawn (out of `terrain` in v112) | old form |
| `living` | wildlife: birds, bats, fish | standard form |
| `terrain`, `water`, `sky`, `materials` | the world each frame | old form, except the sea and the boat |
| `lighting`, `vegetation`, `vehicles` (v114); `materials` (texture compression), `entities`, `input`, `sky` (v115) | shadows, spot light and profiler; plants; the car; textures; placed objects; pointer painting; sky and clouds | class form: methods and the fields they write live in the system; passes and steps still in the old files |
| `weather` | rain, snow, hail, sand, ash; haze; storm flashes | standard form (v112) |
| `decals` | footprints, landings and ball grooves pressed into soft ground | standard form (v113) |
| `planet` | the world on a sphere, the sea to the horizon, the view from space | standard form (v113) |
| `props` | the sea stacks and buoys (the sea-height probe moved to `water/sea_probe.js`) | standard form (v113) |
| `effects` | the effect object (particles and screen-space effects to join it) | old form |
| `collision` | physics and the spatial index | spatial in the standard form |
| `assets` | fetch, unpack, cache | standard form |
| `models` | glTF reader, clip list (playback to come) | standard form |
| `sound` | placeholder | standard form, no audio |
| `camera`, `player`, `input`, `entities`, `gui`, `tiers`, `api` | play | old form, except tiers |
| `vehicles` | the car: model, physics, ramps, the race track | standard form (v114) |

## Order of the move
Driven by `SYSTEMS.md`: the system with the most writes from outside first (terrain, then water, then vegetation), because writes are what make a system unsafe to change alone.

## Added in v111
- `living/` — the living ecosystem (`pe_fauna.js`, Fauna): birds or paper planes by day, bats at dusk and night by the forest, fish schools under the sea. Its panel group is Wildlife (`living/settings.js`).
- `gui/pe_access.js` (Access) — text size of the panel and readouts (setting `uiText`, command `text`).
- Ground colour variation (`macroVar`) and sun glints in sand and snow (`glints`) are in the terrain shader, set from the Mapping rules group.

## Systems in several files (v117)
A system spread over several files adds one part per file: `Predator.part('water',{fields:[...],methods:{...}})`. `main.js` makes it with `Predator.partClass(name,key)`.
- The methods live on the system. The engine's old names forward to them from load (`Predator.forward`), so wrappers that other files put round a method at load keep working.
- Inside a part, other methods are called through the engine (`this.G.name()`), so those wrappers are never skipped.
- The fields that only this system writes are its own. A field written by several systems (`dT`, `dScatter`) stays on the engine object.

## Split in v136 (one job per file)
- effects: ge_orbfx.js (header) · orbfx_glsl.js (shared shader code, palettes) · orbfx_list.js (the 27 effects) · orbfx_system.js (controls, the system part)
- camera: ge_cams.js (header) · rigs_lib.js · rigs_follow.js · rigs_track.js · rigs_director.js · rigs_system.js
- core: core.js (header, GE_PROG) · core_lists.js · core_noise.js · core_shaders.js
The build joins files in manifest order, so the split changes no code.
- water: sea_boat.js · sea_boat_shaders.js · sea_boat_system.js; ge_falls.js · falls_shaders.js · falls_system.js (v137)
- vehicles: ge_car.js · car_data.js · car_system.js; decals: ge_prints.js · prints_shaders.js · prints_system.js (v137)
