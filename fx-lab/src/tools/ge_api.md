# Game Engine API (window.GE)

Read this instead of the engine code. From the test client: `python3 tools/ge.py eval "GE.set({...})"`.

| Call | What it does |
|---|---|
| `GE.help()` | One-line list of the calls. |
| `GE.keys('fog haze')` | Find controls by words: key, group, label, type, range, options. |
| `GE.get(['hour','weather'])` | Current values; all values with no argument. |
| `GE.set({hour:17.5, weather:'storm'})` | Change controls. Returns `{set, unknown, fixed}`. Numbers are clamped; option names match loosely; rebuild controls rebuild. |
| `GE.camera({mode:'orbit', target:[x,z], height:0, dist:300, pitch:30, orbit:1.2})` | Modes: `orbit`, `first`, `third`, `fly`. `height` lifts the target above the ground. `{look:'effect'}` frames the effect object. Returns eye and forward. |
| `GE.addObject({kind:'sphere'\|'box'\|'ring', at:[x,z], height:12, size:3, color:[r,g,b], material:15, mirror:.5, spin:.2})` | Adds a floating object; returns its index. `material` is a terrain layer id (4 rock, 14 desert, 15 ice, 17 scree, 18 volcanic, 25 shore rock). A colour with no material is a plain colour. |
| `GE.objects()` / `GE.clearObjects()` | List or remove the added objects. |
| `GE.height(x,z)` / `GE.water(x,z)` | Ground and water level, in metres. |
| `GE.probe()` | Numbers: fps, calls, tris, texture MB, plant counts, camera, weather, sky, compiled-out features, pass times, errors. |
| `GE.prints()` | Footprints: how many are in the map round the player, the map size, how many are still settling, and the ground under the player (`wetSand`, `shore`, `sand`, `snow`, `mud`, `dirt`, `grass`...) with its print depth in cm. |
| `GE.profile(30)` | Promise of `{pass: ms}` over 30 frames. Phones work too; there are no GPU timers. |
| `GE.scene()` / `GE.load(scene)` | What differs from the defaults (plus added objects) as JSON, and back. |
| `GE.link()` | Address that opens this exact scene (`#game_engine&ge=...`). |
| `GE.debug(true)` | The debug switch (also a checkbox at the top left of the page). Off, no debugging feature runs: the read-out text that `GE.probe()` reads its plant counts from, and the event log, are kept only while it is on. Returns the state; `GE.debug()` reads it. |
| `GE.events(32, 'footstep')` | The last 32 events (all kinds, or one kind), each `{name, frame, data}`, plus counts per kind and the list of kinds. Needs the debug switch on. |
| `GE.on('weather.change', fn)` / `GE.off(name, fn)` | Subscribe to an event; `on` returns a function that unsubscribes. Kinds: `footstep` (material code under the foot), `shot`, `weather.change`, `time.change`, `state.change` (camera mode, player walk/swim), `entity.added`, `entity.removed`, `tier.change`; `impact`, `splash`, `material.change` and `asset.loaded` are listed for the systems still to come. |
| `GE.tier()` | The quality tier in use (Extra Low to Super), the setting (Auto or a chosen tier), what Auto would pick, the rendering path, the detail distance, ground parallax, and the device snapshot. Choose a tier with `GE.set({tier:'High'})`. |
| `GE.bookmark('name')` | Save the view on screen as a named bookmark: camera (mode, target, angles, or where the player or the fly camera is), time of day, weather, quality tier and the animation clock. Kept in this browser. `GE.bookmark('name', null)` forgets it. The panel has two buttons for the same thing: "Save this view (bookmark)" and "Next saved view". |
| `GE.bookmarks()` / `GE.bookmarks(list)` | Every bookmark: yours first, then the 30 standard views (overview, shore, forest, road, underwater, night, storm, the map views...). Standard views name places by what they are (`at:'shore'`), found on whatever world is loaded. Passing a list replaces yours. |
| `GE.goto('name')` | Go to a bookmark (a name, or a bookmark object). Puts back its camera, time, weather and tier. |
| `GE.ready(ms)` | Promise of `{ready, waiting, ms}`: resolves when nothing is still being built (textures, plants, ground bake, water), or after `ms` with what is still going. |
| `GE.shots({views, frames, every, warm, dt, type, thumb, base, water})` | Repeatable pictures. Each view is drawn with a fixed clock, time step and seed while the page's own loop is held, so the same engine gives the same pixels every time. Returns, per view, `{name, ready, frames:[{frame, hash, url}], meta}`: `hash` covers every pixel, `url` is a PNG (or a JPEG with `type` or `thumb`), `meta` has the tier, camera, draw calls, triangles and plant counts. Needs the debug switch on. |
| `GE.survey(100, seed)` | 100 generated views spread evenly over the map (close, mid, low flight and high, at several times of day), for a wide look at a scene. Pass the result to `GE.shots({views})`. |
| `GE.systems()` | The engine's systems and the order of a frame: every system with its settings groups, update steps, background jobs and render passes; the update order, the job order and the pass order; for each pass, what it reads from the frame context and what it makes; what is still being built. With the debug switch on, the time each system's steps took last frame. |
| `GE.near([x,y,z], r, layers)` | What the spatial index holds within `r` metres of a point: tree trunks, bushes, objects and shots, each with its layer, id and box (trunks and bushes also position, radius and height). `layers` is a list of layer names; `'bucket'` adds the world's 16 x 16 pieces. |
| `GE.spatial()` | The spatial index's layers: how many boxes, tree nodes, rebuilds, and how often each was asked. |
| `GE.report()` / `GE.crashes()` / `GE.crashClear()` | The device report as text: device and limits, tier, scene, what is still building, the frame's numbers, what each pass drew (draw calls, triangles, any GL error) and the recorded errors. The same page opens from the Report button at the top left (shown while Debug is ticked, or once an error has been recorded). Errors are recorded always, the last 20 kept in the browser: page errors, failed promises, engine errors, shader and shader-variant failures, a lost GPU context. |
| `GE.seed(n)` | Restart the engine's random number generator. Every system draws from it (bolts, footprints, weather), so the same seed gives the same result. |
## Units and frames
- World units are metres. The island is about 900 m across, centred at 0,0. Up is +y.
- The camera `orbit` angle is in radians. `pitch` is in degrees.
- `hour` runs 0–24.

## Tips
- Use `GE.keys` before guessing a key name. Use `GE.probe` before taking a screenshot.
- Turn the debug switch on (`GE.debug(true)`) before reading `GE.probe()` plant counts or `GE.events()`.
- A fresh browser on a software renderer is picked Extra Low; set `{tier:'Medium'}` to compare with the old defaults.

## The render farm

`node tools/ge_farm.cjs` draws bookmarked views headless and writes one PNG per frame, one sidecar `.json` per view (bookmark, numbers, a hash of every pixel) and `manifest.json`.

- `node tools/ge_farm.cjs` : the 30 standard views, 2 frames each, into `/tmp/ge_farm` (about 6 minutes on the software renderer).
- `--views shore,forest` picks views by name; `--file views.json` reads bookmarks from a file; `--survey 100` draws 100 generated views; `--thumb 480` writes small JPEGs instead of PNGs.
- `--frames 3 --every 6` takes 3 pictures 6 frames apart, to show motion. `--set '{"weather":"Storm"}'` changes the scene under every view.
- `python3 tools/ge_farm_diff.py` compares a run with `tools/farm_baseline` pixel for pixel: `same`, or how much changed and where, with a difference picture per changed frame. `--accept` makes the run the baseline; `--sheet` writes every view on one page.
- Two runs of an unchanged engine give identical pixels. A change that should not alter the picture (a refactor) must leave every frame identical; a change that should is checked on the sheet and then accepted.

## How the engine is put together (v90)

- `engine/pe_core.js` is the core: systems sign in (`Predator.system`), and hand it their update steps (`Predator.step`), background jobs (`Predator.job`) and render passes (`Predator.pass`). `update()` and `render()` only run those lists, so the order of a frame is written in one place: `GE.systems().order`.
- A frame's render is 15 passes sharing one frame context `X`. Each pass is its own method and lists what it reads and what it makes (`GE.systems().passes`).
- Each system names its own unfinished work (`Predator.busyIf`), and resets its own frame-to-frame memory for a repeatable shot (`Predator.freshIf`).
- `engine/pe_spatial.js` is the one spatial index (v91): layers of boxes (`bucket`, `object`, `trunk`, `bush`, `shot`), each with a tree, asked by culling and collision through the same four calls (`frustum`, `box`, `ray`, `query` with a layer mask). Nothing keeps a private grid or tree.
- `engine/SYSTEMS.md` (from `node tools/ge_owners.cjs`) lists, for every system, its methods, its state, and each place it reaches into another system. `node tools/ge_owners.cjs --who HW` shows who reads and writes one field.
- `tools/ge_passes.cjs` is the tool that split `render()` into passes; it works out each pass's inputs and outputs from the code.
- `engine/pe_switches.js` (v94): the panel's first group, "Systems on / off (debugging)", has one switch per drawing system (terrain, roads, water, waterfalls, planet, plants, rocks and props, objects, effect object, car, footprints, clouds, weather, shadows, light shafts and spot lights, lens flare). Off, that system stops drawing; simulation goes on. Through the API: `GE.set({onTerrain:false})`. Clouds off is the clear-sky mode in every sky model. The sky's colour controls are `skyTop`, `skyHorizon` and `skyGain`.

## The command channel (v107)
One way in for scripts, other pages and live sessions (`engine/core/pe_commands.js`). Every `GE.*` call is a command (`ge.<name>`), and systems add their own.
- In the page: `await Cmd.run('set hour 17.5')`, `await GE.cmd('sea.force', 7)`, `GE.commands('boat')`.
- From another tab of the same site: `new BroadcastChannel('predator-engine').postMessage({predator:'cmd', id:1, line:'goto waterline'})`; the answer comes back on the channel as `{predator:'result', id:1, ok, result|error}`.
- From the page that frames or opened the engine: `frame.contentWindow.postMessage({predator:'cmd', id, name:'set', args:['weather','Storm']}, '*')`; the answer is posted back to the sender.
- Built in: `set`, `get`, `goto`, `keys`, `systems`, `switch <system> on|off`, `commands`, `help`. From systems: `sea.force`, `sea`, `boat.drive`, `boat.take`, `ocean.anime`, `ocean`, `grade`, `cblind`, `fauna` (what animals are out), `text <size>` (text size).
