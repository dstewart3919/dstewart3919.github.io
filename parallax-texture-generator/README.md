# Parallax Texture Generator

Live: https://dstewart3919.github.io/parallax-texture-generator/

A single-page procedural texture library with 115 tileable materials, sorted by biome: snow, ice, desert, beach, grass, forest, swamp, dirt, rock, roads, paving, walls, roofs, floors, industrial and fabric. You can also turn a photo into a material.
Each material exports albedo, 16-bit height, normal (OpenGL/DirectX), AO and roughness maps, and previews with parallax occlusion mapping on eight shapes (three.js r160).

Everything is in `index.html`: the material library runs in Web Workers built from an inline script, so there is no build step.

## Source
`index.html` is generated. Edit the files in `src/` (`lib.js` holds the material library that runs in the workers, `main.js` the viewer and UI, the `.part` files the page shell), then run `sh src/build.sh`.
