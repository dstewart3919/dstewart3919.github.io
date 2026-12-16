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

## The form every system is moving to
A system is a class that extends `PESystem`, keeps its own state, and is signed in with `Predator.system(name, instance)`.
`water/sea_fft.js` (`Sea`), `water/sea_boat.js` (`Boat`), `tiers/ge_tiers.js` (`Tiers`), `core/pe_spatial.js` (`Spatial`) and `core/pe_log.js` (`PELog`) are already in this form.

Rules for a system in the new form:
- **Own state.** Nothing of its own lives on `GameEngine`. Old names stay reachable through `Predator.expose` until their callers have moved.
- **Stated needs.** It names the other systems it uses and calls them through their own methods (`Terrain.heightAt(x, z)`), never by reading their fields.
- **Stated settings.** Its panel group and its tier settings are declared with the system, not in the core's one schema.
- **Steps, jobs, passes.** It hands the core its update steps, background jobs and render passes; nothing else calls them.
- **Events out, commands in.** It announces what happened on the event bus and takes instructions as commands, so a script, another project or a live session can drive it without touching its insides.
- **Heavy work off the frame.** Anything that takes more than a few milliseconds (generation, erosion, grading, placing, texture making) is a job, and a job that needs no GPU runs on a worker thread.
- **Reusable.** A system's folder does not mention `GameEngine`. What it needs from its host arrives as an interface.

## Order of the move
Driven by `SYSTEMS.md`: the system with the most writes from outside first (terrain, then water, then vegetation), because writes are what make a system unsafe to change alone.
