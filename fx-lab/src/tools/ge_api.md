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

## Units and frames
- World units are metres. The island is about 900 m across, centred at 0,0. Up is +y.
- The camera `orbit` angle is in radians. `pitch` is in degrees.
- `hour` runs 0–24.

## Tips
- Use `GE.keys` before guessing a key name. Use `GE.probe` before taking a screenshot.
- Turn the debug switch on (`GE.debug(true)`) before reading `GE.probe()` plant counts or `GE.events()`.
- A fresh browser on a software renderer is picked Extra Low; set `{tier:'Medium'}` to compare with the old defaults.
