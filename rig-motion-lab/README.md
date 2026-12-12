# Rig & Motion Lab

A WebGL2 model viewer with four workspaces: View, Generate, Rig and Motion. It plays each model's animation clips, draws procedural skins in the shader (scales, hull panels, mech paint and wear, glow), and uses PBR normal, roughness/metal and parallax maps. Scenes include forest, golden hour, night, ocean, hangar, flight deck and studio, with a toggle for scattered scene rocks.

Live: https://dstewart3919.github.io/rig-motion-lab/

## Files
- `index.html`: layout, styles and all shaders.
- `viewer.js`: renderer, glTF/GLB loader, GPU skinning (bone matrices in a texture), clip player, scenes, scene rocks and the model list.
- `lab-app.js`, `lab-gen.js`, `lab-mesh.js`, `lab-rig.js`, `lab-motion.js`: the Generate, Rig and Motion workspaces (see `src/LAB-ARCHITECTURE.md`).
- `deck.js`: flight-deck floor maps.
- One `.js` file per model. Each holds a GLB, zlib-compressed and base64-encoded, loaded when the model is first picked.

## Models
Dinosaurs (Tyrannosaurus rex, Stegosaurus), Megalodon, hangar mech, starfighter, armoured trooper, walker, hover car, prototype hypercar, silver supercar, battle tank, six hand props (arming sword, winged rune sword, crystal staff, druid staff, energy rifle, energy sword), a hawk, an uncrewed patrol boat, an armoured patrol boat and a 30-piece rock set.

Test figure: the X Bot from FX Lab's Cocoon effect, with its built-in clips, the Cocoon dance clips and a hand-keyed Jump. X Bot and its clips are Adobe Mixamo assets (by way of the three.js examples), so Mixamo's terms apply to them, not this repo's licence: they are here to view in the Lab, not to download and reuse on their own.

All models are built by hand in code from reference pictures (for the hawk, two views drawn for it, kept in `src/hawk-reference/`). Image to Statue imprints were used to measure proportions, Rock Smasher supplied the rock shapes (poly-reduced), and Parallax Texture Generator supplied the surface maps (leather, bark, rock, rivets, sci-fi panels and others), applied with parallax.

## Source
`src/` holds the Python scripts that built the models and textures. They ran in Claude's workspace and still use its absolute paths; they need numpy, Pillow, pymeshlab (rocks) and Playwright with Chrome (to drive the three tools headless).

`MODEL-FORMAT.md` sets out the file format, material IDs and texture rules, for other renderers (FX Lab first).

No build step for the viewer itself. The only outside request is Google Fonts.
