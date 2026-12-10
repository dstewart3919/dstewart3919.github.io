# Rock smasher

Generates procedural rocks, renders them with parallax occlusion mapping, lets you tap to crack and fracture them, and exports the result as GLB and texture maps.

Live: https://dstewart3919.github.io/rock-smasher/

- `index.html`, `js/main.js`: viewport, triplanar parallax shader, rock types, tap-to-hit, export.
- `js/rock.js`: rock mesh and forms (boulder, slab, spire, hoodoo, arch, fang), crack growth, Voronoi fracture with capped pieces, rigid bodies. Pure JS.
- `js/texworker.js`: rock materials (granite, sandstone, basalt, limestone, slate, moss, river stone, native metal, obsidian) written against the Parallax Texture Generator `def()` API.
- `vendor/parallax-texture-generator/lib.js`: the material library from `../parallax-texture-generator`, unmodified, run in Web Workers. The POM shader core in `main.js` is adapted from the same tool.
- `vendor/dynamic-plants/core/`: `tree.js` (growRecursive drives the crack fractal), `rng.js`, `zip.js`, `png.js` from DynamicPlants, unmodified.

No build step. three.js r160 loads from jsDelivr.
