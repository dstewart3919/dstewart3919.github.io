# Tripo pipeline: AI mesh in, clean rigged Lab model out

Tripo gives the shape and the paint; the skeleton, sizes, pivots and checks are set by hand in a spec.

| Who | Job |
|---|---|
| Claude | writes `spec.json` (from a template or `spec_from_glb.py`), runs the pipeline, adds materials, glow, fx and clips, checks the contact sheet against the reference |
| Grok | concept and reference images: a turnaround (front, side, back, top) or a parts sheet, plain background |
| Tripo | image (or multi-view) to 3D, textured; Segmentation for parts; T-pose + Auto-Rig for people and creatures |
| Blender (Grok bot) | runs `bl_tripo.py`: split, clean, retopo, bake, pivots, rig, previews, report, GLB out |

## Commands

    python3 src/tripo/spec_from_glb.py tripo.glb --id r01_scout --name "Scout" --metres 2.4 [--template mech] > spec.json
    python3 src/tripo/specs.py spec.json                      # check a spec (warnings, bone and part counts)
    python3 src/tripo/pipeline.py tripo.glb spec.json --work w --shot [--add]    # all steps + contact sheet

    blender -b -P src/tripo/bl_tripo.py -- tripo.glb spec.json clean.glb     # the Blender step alone (Grok bot)
    python3 src/tripo/lab_import.py clean.glb spec.json --dest . --add      # the import step alone

`specs.py` must sit next to `bl_tripo.py` (it is imported). Blender 4.x or 5.x, or the `bpy` Python module.
Test without Tripo: `make_test_robot.py out.glb fused|separate|car` makes fake Tripo GLBs.

## More tools
| Tool | What it does |
|---|---|
| `tripo_api.py` | runs Tripo itself (v3 API, your `TRIPO_API_KEY`): `make front.png [left back right] --out name --segment --rig`, or `import model.glb`; downloads `name.glb`, `name_parts.glb`, `name_rigged.glb` |
| `score_sheet.py` | outline score of a preview against a reference view (pipeline runs it for spec `"reference"`): score, proportions, weakest band, overlay picture |
| `retarget.py` | moves clips between skeletons; spec `"retarget": {"from": "xbot", "clips": ["Idle", "Walk", "Run"]}` gives a T-pose biped X Bot's clips (Mixamo assets: site use only) |
| `tripo_lab.zip` | Blender add-on (Blender 4.2+, Install from Disk): a Tripo Lab panel in the 3D View sidebar that makes a spec from a template, runs the cleanup in a background Blender and imports the result. Rebuild with `make_addon.py` |
| `make_brief.py` | one line in (`"scout robot, 2.4 m tall, cyan glowing visor"`): Grok prompts, Tripo steps and a spec out (`briefs/<id>/brief.md`, `spec.json`) |
| `facing.py` | which way the model faces: spec `"turn": "auto"` tries 0/90/180/270 against the front and side references (side view: front on the LEFT) |
| `materials/` | the Material Manager's library (`matlib.json`, 800 materials) and the Parallax Texture Generator library (`ptg_lib.js`), both from github.com/dstewart3919/material-manager; `ptg_bake.cjs` bakes a material's tileable colour, height, roughness, normal and occlusion maps in Node; `find.py` finds materials by words |
| `tests/run_tests.py` | all of it on fake Tripo models plus a mock Tripo API; runs on GitHub on every push (`.github/workflows/tripo-pipeline.yml`) |

Also: a pose check for people and creatures (T-pose, A-pose or arms down, in the report; with no Tripo rig the arm
bones are turned to fit the arms the mesh has, `"arm_pose": "off"` to stop it); X Bot clips line each limb's rest up
first, so A-pose and arms-down bodies get the clips too; `"fx": "auto"` finds engine nozzles (glow, warm colours
included, on faces at the very back) and makes thrusters; the Lab warns when an opened GLB is over 300k triangles.
LOD copies (`"lods": [0.35]`, the Lab draws the lighter mesh when the model is small on screen) and one texture
set per model (atlas, on by default, `"atlas": false` to keep separate maps). The Lab's Open button and drag-and-drop
load any GLB straight from your phone or computer, to check Tripo output before it goes through the pipeline.

## What each step does
**bl_tripo.py** (Blender): import; drops importer bone shapes; turns, scales and stands the model (meshes and
Tripo's armature together, so skin binding holds); splits it into parts by name or by box; cleans each part; retopo
(keep / decimate / quad / rebuild with bake); caps the holes box splits leave (rigid); smooth by angle (35° rigid,
70° skinned), weighted normals on rebuilt parts; moves pivots ("pivot", wheels on their centre); rigs (rigid parts
on bones, or Tripo's rig renamed by `bone_map` with its weights, or automatic weights); writes front/side/back/top
previews and `<out>_report.json` (per part triangles, sizes, warnings); exports GLB.

**lab_import.py**: WebP textures (capped at `--max-tex` 2048, duplicates shared); a Parallax Texture Generator
height map and normal map per colour map; glow map from bright saturated texels; part material presets; clips:
Tripo's own, Idle, Joint Test, Walk (bones named `leg...`), Drive (bones named `wheel...`), plus spec clips; checks
size, ground, triangle budget and missing bones; writes `<id>.js`, the MODELS entry, and fx.json emitters (`--add`).

**pipeline.py**: both steps, then (`--shot`) the model in the Lab, headless, saved as `<id>_sheet.jpg`: the rest
pose, a frame of every clip and the Blender previews.

## spec.json
Lab coordinates: metres, +Y up, front +Z, the model's left +X, ground at y = 0. See `spec_example.json`.

| Key | Meaning |
|---|---|
| `id`, `name`, `about`, `env`, `lift` | as in viewer.js MODELS |
| `template` | `biped`, `quadruped`, `mech`, `vehicle4` (templates/): bones and parts to start from, scaled to `size`; the spec's own keys win |
| `kind` | `rigid` (robots, vehicles, weapons: one part per bone) or `skinned` (people, creatures) |
| `mirror` | true: every `.L` bone and part gets a `.R` twin |
| `turn` | degrees about up, if Tripo's model does not face front, or `"auto"` (needs `reference` front and/or side) |
| `size` | `{"axis": "height"\|"length"\|"width", "metres": N}` |
| `origin` | `ground` (default) or `centre` (ships, guns) |
| `retopo` | default for parts: `{"mode": "keep"\|"decimate"\|"quad", "faces": N}` (faces = triangles) |
| `bake` | `{"size": 1024}` or `{"size": "auto", "texel": 0.004, "max": 2048}` for quad / rebuild parts |
| `budget` | triangle budget (default 60000), warned in the report |
| `smooth_angle`, `cap` | shading angle; cap holes on split rigid parts (default true) |
| `bones` | `name`, `parent`, `head` (pivot), optional `tail`, `swing` `[[axis], deg]` (Joint Test), `idle` `[[axis], deg]` |
| `bone_map` | Tripo bone name -> Lab bone name (Mixamo-style names are in templates/biped.json) |
| `parts` | `name`, `bone`, `match` (words in Tripo's mesh/material names), `box` `[[min], [max]]` (made from the bone if left out), `retopo`, `rebuild`, `pivot` (`centre`/`top`/`bottom`), `material` (preset), `smooth_angle`, `cap` |
| `rebuild` | hand-set shapes replacing the part, Tripo's paint baked on: `{"shape": "box"\|"cyl"\|"sphere", "centre", "size", "rot", "bevel", "sides"}` |
| `material` presets | chrome, mirror, glass, tinted glass, gold, silver, copper, brass, bronze, aluminium, steel, glossy, plastic, rubber, glow |
| `glow` | `auto` (default), `off`, or `{"strength": 2, "warm": true}` |
| `clips` | `{"name", "loop", "keys": {bone: [[t, deg], ...]}, "axes": {bone: [x, y, z]}, "move": {bone: [[t, [x, y, z]], ...]}}` |
| `walk` | false, or `{"period": 1.1, "swing": 26, "speed": m/s}` |
| `wheel_radius`, `drive_speed`, `wheel_axis` | Drive clip |
| `fx` | thrusters / smoke for fx.json: `{"type", "at", "dir", "r", "len", "color"}`, or `"auto"` to find engine nozzles |
| `arm_pose` | `auto` (default: fit the arm bones to the mesh) or `off` |
| `reference` | `{"front": img, "side": img, "back": img, "top": img}` reference views for the outline score (paths relative to the spec) |
| `retarget` | `{"from": "xbot", "clips": [...] or "all", "bone_map": {...}}` |
| `lods`, `lod_min`, `lod_below` | LOD triangle shares (default [0.35]), smallest part that gets one (2000), screen shares to switch at |
| `atlas` | one texture set per model (default true) |
| `material` (on a part or the spec) | a Material Manager id or name (`"mil.hull_green"`, `"Rusted iron"`), or `{"id", "mode": "detail"\|"replace", "strength": 0.6, "scale": 1, "relief": 1}`. The material's tileable maps are projected from three sides at their real size, baked into the part's UVs and combined with Tripo's paint ("detail" keeps Tripo's colours and adds the material's light and dark, crevices, roughness and relief; "replace" uses the material's colour). Its height map becomes the part's parallax map. The old preset names (chrome, glass, gold ...) still set plain values |
| `parallax_depth`, `previews`, `auto_clips` | parallax depth (0.004 of the texture); previews on/off; auto clips on/off |

## Which mode for which part
- Seen close, hard edges (armour plates, guns, wheels, hulls): `rebuild`, so the edges are clean; Tripo gives the paint.
- Organic or detailed, seen at mid range: `quad` (people, creature bodies, cables). Skin weights carry over.
- Background props: `decimate`, or `keep`.

## Grok prompts (copy and fill in)
Turnaround: "Orthographic character/vehicle turnaround sheet of [design], front, side, back and top views in a row,
same scale, plain white background, flat even lighting, no shadows, no text, [style]."
Parts sheet: "Exploded parts sheet of [robot]: torso, head, upper arm, forearm, hand, thigh, shin, foot, each part
on its own with space around it, same scale and style, plain white background, flat lighting, no text."
People and creatures: add "standing in a T-pose, arms straight out, legs apart, mouth closed".
Every character ends up resting in a T-pose whatever the picture showed (`src/motion/tpose.py`); its own stance stays as the clip Style Pose.
Glow: say which parts glow and in what colour ("cyan glowing visor and chest core"); the glow map picks those up.

## Tripo settings
- Multi-view image to 3D when you have front/side/back; single image otherwise. Turn on PBR texture.
- Robots and vehicles: run Segmentation and export the segmented GLB (part names help `match`).
- People and creatures: T-pose option on, then Auto-Rig; export GLB with the rig (no animation needed).
- Export GLB. Keep the full-detail mesh; `bl_tripo.py` does the reduction.

## Very dense Tripo models (hundreds of thousands to millions of triangles)
Nothing to do: `pipeline.py` slims any input over 150k triangles first and takes a last invisible pass at the end (see `src/reduce/README.md`).
In Tripo, export the full-detail GLB with textures; packed files (meshopt, Draco) are fine. Spec keys: `"slim": false` turns the first pass off,
`"slim": {"level": "close", "target": 120000, "over": 150000}` tunes it, `"final_reduce": false` turns the last one off.
To slim a file on its own: `python3 src/reduce/reduce.py glb tripo.glb light.glb`.

## Repairing library imports (tl001-tl007, v101-v108)
Models that came in through `src/remodel/pbr.py` (one Tripo mesh, one picture) get this pass before they are shown:
`python3 src/tripo/repair.py <id> --from <commit with the import>`, then `node src/tripo/slim_one.mjs <id>.js <id>.js`, then `node src/reduce/finish.mjs <id>.js`.

Skeletons and clips come between repair and slimming, on the full-detail repaired files (`repair.py <id> --out /tmp/f/full`, which also needs links to `src` and `viewer.js`; result in `/tmp/f/rig`):
`src/review/passes_anim/tl_mechs.py`, `tl_beasts.py`, `tl_vehicles.py`, `tl_guns.py`, on `_tripo_kit.py` (`lay`: bones by hand, weights by the shortest way through the inside of the body; `part_ways`: limbs that grew together come apart
and are closed; `step`/`gait`: feet planned first, legs solved to them; `carve`: a turret, rotor, flap or magazine cut out along planes; `stretch`: finds skin pulled between two parts). Engine flames: `fx.json`.

| Seen in the viewer | Cause | What repair.py does |
|---|---|---|
| cracks, quilted panels | `height_map` rounds the edge of every texture patch | height and grooves made patch by patch, level at every patch edge |
| black spots like holes | 2 to 11 % of the baked normals point into the surface | keeps baked detail only where it can be believed |
| wobbly panels, soft edges | Tripo's surface | face directions evened out among neighbours that nearly agree; corners stay sharp |
| chrome where paint should be, ragged glass | slots guessed by brightness | one roughness/metal picture by place and colour (`repair_specs.py`), with a Material Manager surface as fine grain (`extras.detail`) |
| dark undersides | shadows painted into the colour | taken out by the shape's own shadow |
| colour steps between patches | Tripo's unwrap | levelled where the same place appears in two patches |

A new model needs an entry in `repair_specs.py` (kind, lights, glass outlines); without one it still gets the shape, height and colour repair.
`extras.detail {id, m, n}`: a shared tile (`tile_<id>.js`) laid over a painted picture as fine relief and roughness, `m` metres a repeat, `n` strength; it uses the slots of the paint and bump pictures, so not together with `extras.paint` or `extras.bump`.

## Third batch (tl023 to tl040)
Repaired from commit 64ac18b: `python3 src/tripo/repair.py <id> --from 64ac18b`. New in `repair_specs.py`:
- `STONE` (statues): the Material Manager's `stone.marble`, baked by `materials/ptg_bake.cjs` into `materials/marble.webp`, laid on from three sides; `vein` sets how strong.
- `DEAD` (zombies): dry cloth and skin, `wet` makes blood red shine. `SHIP`: painted hull, coat, gunmetal frame.
- `main=1` drops loose second pieces (tl032's third arm); `even=(contrast, colour, tone)` makes a patchwork hull one paint (tl035).
- Tiles `tile_marble.js` and `tile_cotton.js` come from `src/tiles/make_ptg_tiles.py`.

## Rigs and clips for tl023 to tl057
tl041 to tl057 are repaired from commit 289efc1. New in `repair_specs.py`: `pick` (keep one copy where the import is a sheet of several half copies: tl053 to tl056), `place` (turn and scale upright), `BLADE`, `canopy` and `window` (dark glass), `wheel`, `litz`, `gp` (glow power).
Clips (`src/review/passes_anim/`, input `/tmp/f/full`, result `/tmp/f/rig`): `tl_people.py` (zombies, soldier; boots of tl049 stand in for the melted feet of tl030 and tl033), `tl_ships.py` (16 ships and the car; engine flames and shot colours), `tl_blades.py`, `tl_guns.py` (tl024 has a loose slide), `tl_statues.py` (Display only, no Idle).
`apart` in `_tripo_kit.py` keeps sleeves from being tied to the trunk they touch.

## Showing a new model in the library
Add its short id (`tl058`) to a line in `library.js` (group and shelf) and to `NEW` there; without that it is placed by the words of its name. Its picture:
`NODE_PATH=<playwright> node src/nav/thumbs.cjs shoot /tmp/th <id>`, then `python3 src/nav/sheets.py /tmp/th` (the other pictures are kept). `lab-nav.js` is the library itself.

**Two-legged models:** the clips the importer copies over (`retarget.py`) are a first look only. After the import run `python3 src/motion/cast.py --as soldier|robot|undead|mech|titan <id>`; it replaces them with solved ones (feet planted, knees to the front).
