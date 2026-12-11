# FX Lab source

`../index.html` is built from these files by `tools/build.py` (it splices each source into the marked sections of `index.html`; paths inside it point at the folder it was written in, so set them to your checkout before running).

- `engine/` — the Game Engine, split into five files. Start with `engine/ENGINE_INDEX.md`: every file, its size and its functions.
- `new_effects67.js` — the Game Engine's play layer (buckets, objects, physics, player, fly, root flares, budget read-out).
- `new_effects68.js` — `TER`, the erosion and terrain-map library.
- `new_effects13.js` … `new_effects62.js`, `*_data.js` — the other effects and their data.
- `fxr_lib.js` — `FXR`, the shared render library.
- `tools/ge_test.cjs` — the fixed regression run: same five camera shots every version, reporting frame time, draw calls, triangles and texture memory.
- `tools/ge_index.py` — regenerates `engine/ENGINE_INDEX.md`.

Rules for changes are in the project doc `engine-implementation-rules.md`; the short form: own renderer, instance and batch everything, a small set of variants, state the budget (calls, triangles, texture memory) before a feature ships.
