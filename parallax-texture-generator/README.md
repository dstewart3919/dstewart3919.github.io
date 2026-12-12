# Parallax Texture Generator

Live: https://dstewart3919.github.io/parallax-texture-generator/

A single-page procedural texture library with 115 tileable materials, sorted by biome: snow, ice, desert, beach, grass, forest, swamp, dirt, rock, roads, paving, walls, roofs, floors, industrial and fabric. You can also turn a photo into a material.
Each material exports albedo, 16-bit height, normal (OpenGL/DirectX), AO and roughness maps, and previews with parallax occlusion mapping on eight shapes (three.js r160).

Everything is in `index.html`: the material library runs in Web Workers built from an inline script, so there is no build step.

## Sand, snow & mud sandbox

Live: https://dstewart3919.github.io/parallax-texture-generator/sandbox.html

Press boot prints, paw prints, tyre tracks and finger lines into sand, snow, mud or dirt, rendered with parallax occlusion mapping on a single flat quad. The height field is a GPU-generated tiling material plus a 1024² deformation map that each stroke stamps into, with per-material rims, settling (sand slumps, mud oozes and fills with water) and soft heightfield self-shadows. Everything is in `sandbox.html`.
