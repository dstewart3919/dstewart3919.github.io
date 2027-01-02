# Fewer triangles, same picture

A tool that takes triangles out of a model only where nobody can see it, measures that, and backs off by itself.

## Commands

    python3 src/reduce/reduce.py glb tripo.glb light.glb                    # any dense GLB (Tripo): 0.5 to several million triangles
    python3 src/reduce/reduce.py glb tripo.glb light.glb --target 60000     # stop at a number (never past what the level allows)
    python3 src/reduce/reduce.py batch in/ out/                             # a folder: light files plus one before/after page with pass or fail
    python3 src/reduce/reduce.py lab v017_thunderhawk                       # a Lab model, in place; or: lab all
    node src/reduce/finish.mjs v017_thunderhawk                             # last step for a Lab model: hidden faces, copies for distance, packing; or: all --jobs 2
    python3 src/reduce/paint.py mech --try                                  # would painted colour in a texture save triangles?
    NODE_PATH=/opt/npm-tools/node_modules node src/reduce/build_lab.cjs     # after any change here: builds the Lab's Slim button (lab-slim-worker.js, lab-gltf.js)
    python3 src/reduce/test_reduce.py; node src/reduce/test_slim.mjs        # the tests

Options for `glb` and `batch`: `--target N`, `--level`, `--crisp` (flat and round parts made true: machines, not creatures), `--lods` (copies for distance),
`--engine` (tangents written and baked for Unreal, Unity, Blender), `--protect head,hand` (bones held to about half the tolerance; faces and hands by themselves, `--no-protect`: off),
`--no-mirror` (meshes that are their own mirror image are reduced on one side and mirrored), `--pack` (small file, needs a reader for EXT_meshopt_compression), `--keep-hidden`, `--no-bake`, `--map 2048`, `--strict`.
Reads plain, meshopt-packed (Tripo's website), Draco and quantized files. In the Lab the same code runs on the phone: open a heavy .glb, tap Slim it.

## Files
`engine.mjs` reduce, inspect, hidden faces. `prep.mjs` weld, limits. `bake.mjs` normal map, paint. `crisp.mjs` planes and tubes. `glb.mjs` reading and writing.
`pack.mjs` packing. `pool.mjs` more cores. `slim.mjs` the whole job, bytes to bytes. `slim_cli.mjs` command side, `lab/` browser side.

`src/tripo/pipeline.py` runs the first one by itself on any input over 150k triangles, and a last invisible pass at the end.
Needs Python with numpy (opencv for baking, scipy for Lab models) and Node. Nothing to install from npm: the engine is in `vendor/`.

## Levels: how far the surface may move, as a share of the model's largest side

| Level | Share | On a 1000 pixel screen | For |
|---|---|---|---|
| `lossless` | 0.0004 | 0.4 pixel | finished Lab models (default for `lab`) |
| `close` | 0.0008 | 0.8 pixel | raw AI meshes (default for `glb`) |
| `game` | 0.0020 | 2 pixels | background models, many on screen |
| `far` | 0.0060 | 6 pixels | small things in the distance |

## How it stays safe
1. **Corners move only within the tolerance.** The engine (meshoptimizer) drops triangles and puts the corners that stay where they fit the old surface best.
   Texture place, shading and paint move with them; bone weights are read off the full mesh, from the corner's own part only. A corner thrown off the
   surface goes back. Small meshes are also tried with every corner in place, and the lighter result wins (`--no-move`: only that). Edges shared by two materials, triangles between two rigid parts, and glowing parts are locked.
2. **A separate inspector measures every try** (`engine.mjs`), with thousands of points on both surfaces: distance both ways, shading, texture drift,
   paint, bone weights, and the shape in the five most extreme poses of the model's own clips. Glossy materials get far tighter shading limits.
3. **It backs off alone.** Shape wrong: smaller step. Only paint or shading wrong: that is held tighter. A few spots wrong (a scar, a stripe): those
   points are pinned. Nothing passes: the mesh keeps every triangle.
4. **Baking (GLB only).** Shading that lived in the triangles goes into the normal map, on top of the one in the file. If the texture layout is used
   twice (mirrored halves), it does not bake and keeps the shading in the mesh.
5. **Hidden faces go only when nothing shows them.** Pictures from up to 240 directions and rays from every remaining triangle, in the rest pose and the most
   different poses of the clips; glass lets sight through; neighbours of visible triangles stay; then a second look from outside puts back anything missed.
6. **Grooves are checked for tears** from outside with backs not drawn, and mended by keeping the triangles there.
7. **Every written file is opened again** and checked: all corners, triangles, clips whole.
8. **The original is never lost.** `glb` never writes to its input. `lab` stores the git commit of the full-detail version in the file and refuses
   to reduce a reduced model: use `--from <commit>`, so errors never add up.

## Order of work for a Lab model
Sculpt, glass and animation passes start from full detail; reducing, then `finish.mjs`, is the LAST step. To change a reduced model: load the commit named in
`asset.extras.reduced.commit`, make the change, save, commit, reduce again.

## Reading the result
`<out>_reduce.json`: triangles before, after welding, after; every try and why it failed; measured error; notes. `tries` with `spot`, `NORMAL`,
`COLOR` ... name what stopped it. "target not reached" means that number would show: take `--level game`, or accept the higher count.
Then look at it: `node src/review/shoot.cjs` before and after (Lab models), or open the GLB in the Lab.

`make_dense.py` makes absurdly dense test files. X Bot is skipped by `lab all` (third-party mesh).

## Whole-library pass (restage.py)

`python3 src/review/passes_detail/restage.py all --jobs 2 --out <dir>` starts every model from full detail, gives plain materials a shared surface tile, moves fine shape into a bump map with a layout of its own, reduces and packs. December 2026: 4.65M to 3.41M triangles, draw calls 4,778 to 4,066, files 145 to 157 MB (the bump maps cost more than the triangles saved).

- `src/tiles/make_tiles.py` makes `tile_<name>.js`; a material asks for one with `extras.tile {id, m, n}`. The tile only varies the metal value, the model decides it: tiles with a low average turned gun metal into white paint.
- `bump.py light()` reduces and bakes `extras.bump` on TEXCOORD_1 (red and green: direction, blue: shadow in the creases, `ao: 1`). Each texel shoots a ray from just outside, so of two layers the visible one is read. Paint goes into a picture only when that saves a lot and a colour check against the full mesh passes.
- Mirror-smooth paint, carbon and chrome keep their triangles (`smooth_ok`): they show every crease.
- Ships keep their own machinery pictures and all models keep their brushed steel: the shared ones were coarser.
- `lift.mjs` raises clips that sink through the floor. Leave out clips where only flames go below it (hovercar).
- Compare in the same pose (before lifting) and keep the old file when the new one is not better: the hawk still gets white specks on its wings. X Bot is third-party and never changed.
- Second run with moving corners (28 December 2026): 3.41M to 3.16M triangles, 141 models lighter, the others left as they were. Capital ships skipped: they gained under 1 %.

## Looked at and left out
- Mesh repair (holes, specks): 14 raw Tripo files had none to speak of. Textures for the graphics chip (KTX2): a model takes about 26 MB there now, and the downloads would grow. Fewer bones far away: one model on screen, nothing to gain.
