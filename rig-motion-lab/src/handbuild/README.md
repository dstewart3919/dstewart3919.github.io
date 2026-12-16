# Hand builds from the five-view vehicle sheets

`kit.py` plus one `build_<id>.py` per model. Run `python3 build_v049.py` and so on (paths at the top of `kit.py` point at this repo and the parts library).

- **Reference:** the sheet is `textures/<id>/albedo.webp` (top 720 rows). Its `normal.webp` and `height.webp` are reused.
- **View boxes** are set by hand per sheet (`BOXES`). Automatic splitting failed: views touch and soft shadows join them.
- **The sheets are not true orthographic views.** Plan widths, heights and even the direction of parts disagree between views, so bodies are hand tables (`loft_tab`: side x, top y, bottom y, half-width in metres), sized to the earlier model's length, width and height.
- **Parts:** `loft_tab` bodies, `slab` (parts traced from a view's outline, largest piece only), `tube` (tapered limbs along a hand path, mirrored, a bone per side), `plate` (wings), and cylinders/boxes for engines and wheels.
- **Skin:** every face takes the view that looks at it. Backdrop and shadow texels are filled from the object's own colours (push-pull), so limbs that land outside a view's outline are not white.
- **Rebuilt this way (2026-12-16):** v089 Biomech Hive Ship, v049 Pylon Wasp, v060 Hive Drone Fighter, v092 Crimson Corsair Cruiser, v048 Crab Skirmisher. v094 Obsidian Dagger uses the earlier `src/build_dagger.py`.
- The `<id>.materials.json` side-cars of these models still describe the pipeline builds' slots; the hand builds carry their maps inside the GLB.
