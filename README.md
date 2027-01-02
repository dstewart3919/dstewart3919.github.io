# dstewart3919.github.io

Root: David Stewart's portfolio (static; source in the private `david-stewart-neon-portfolio` repo, built with `python3 tools/build.py`).
Every app lives in its own folder and is never touched by a portfolio publish.

| Path | Project |
| --- | --- |
| `/` | Portfolio (`index.html`, `profile-release.html`, `portfolio.<hash>.js`, `styles.<hash>.css`, `assets/`) |
| `/busy-bee-for-kids/` | Busy Bee |
| `/creators-guild/` | Creators Guild |
| `/parallax-texture-generator/` | Parallax Texture Generator (source: https://github.com/dstewart3919/parallax-texture-generator, synced here) |
| `/image-to-statue/` | Image to PBR statue (source: https://github.com/dstewart3919/image-to-statue, synced here) |
| `/dynamic-plants/` | DynamicPlants (procedural plants for games) |
| `/fx-lab/` | FX Lab (WebGL2 effects library + Game Engine terrain editor; single `index.html` plus `cv/` asset packs) |
| `/sea-state-ocean/` | Sea State Ocean (real-time WebGL2 FFT ocean with Beaufort sea states, a drivable patrol boat with wakes, underwater view and waterline lens effect; `index.html` plus the Rig & Motion Lab boat in `boat.js`, source in `sea-state-ocean` repo) |
| `/rig-motion-lab/` | Rig & Motion Lab (WebGL2 model viewer with rigging and animation clips; one `.js` file per model) |
| `/waterfalls/` | Waterfalls (five real-time WebGL2 waterfall scenes with DynamicPlants trees, FX Lab water, TAA and four quality presets; single `index.html`, source in the private `waterfalls` repo) |
| `/volcano-lavaflow-ocean/` | Volcano Lava Flow Ocean (real-time canvas simulation of molten lava cascading into the sea with steam plumes; source in https://github.com/dstewart3919/volcano-lavaflow-ocean) |
| `/space-engine/` | Space Engine, called Earthfall before (fly the Obsidian Dagger from New York to space, land on real worlds, and hit, crack and destroy any of them; source in https://github.com/dstewart3919/earthfall, synced here) |
| `/earthfall/` | Only sends old links on to `/space-engine/` |
| `/building-generator/` | Building Generator (210 types of low-poly buildings, bridges, castles, temples and fantasy buildings with parallax textures, destruction and GLB export; plain ES modules with three.js, no build; source in https://github.com/dstewart3919/building-generator, synced here) |
| `/object-generator/` | Object Generator (1000 kinds of procedural prop and 40 furnished scenes that can be edited, broken and saved as GLB; plain ES modules with three.js, no build; source: https://github.com/dstewart3919/object-generator, synced here) |
| `/material-manager/` | Material Manager (procedural material preview and management demo; source: https://github.com/dstewart3919/material-manager, synced here) |
| `/cloud-systems/` | Cloud Systems (27 real-time WebGL2 cloud techniques with a free-fly camera, laser, explosives and vortices, a storm simulation and a speed test; single `index.html`, source in https://github.com/dstewart3919/cloud-systems, synced here) |
| `/fog-systems/` | Fog Systems (111 real-time WebGL2 fog techniques in a harbour scene, with a split compare view, shader code viewer and Unreal-style settings; single `index.html`, source in https://github.com/dstewart3919/fog-systems, synced here) |
| `/lightning-shadow-systems/` | Lighting Shadow Systems (144 real-time WebGL2 lighting and shadow techniques with a split compare view, a shadow quality and speed test and Unreal naming; plain scripts, no build; source in https://github.com/dstewart3919/lightning-shadow-systems, synced here) |
| `/lava-systems/` | Lava Systems (62 real-time WebGL2 lava techniques on a volcanic island, with flow, eruptions, 3D steam and smoke, cooling in the sea and procedural sound; single `index.html`, source in https://github.com/dstewart3919/lava-systems, synced here) |
| `/shoreline-systems/` | Shoreline Systems (56 real-time WebGL2 shoreline water wash techniques on a beach, with 12 ways to move the water, foam, wet sand, rock splash, a speed test and a side-by-side compare view; single `index.html`, source in https://github.com/dstewart3919/shoreline-systems, synced here) |
| `/hair-systems/` | Hair Systems (78 real-time WebGL2 hair techniques on a bust and a fox, with 25 ways to move the hair, 16 hairstyles, grab, comb, cut and blow-dry tools, and a side-by-side compare view; plain scripts, no build; source in https://github.com/dstewart3919/hair-systems, synced here) |
| `/camera-lens-systems/` | Camera Lens Systems (104 real-time WebGL2 lens and camera effects benchmarked on Unreal, in a night street, a sunset and a test chart, with 18 whole lenses and a before and after compare view; plain scripts, no build; source in https://github.com/dstewart3919/camera-lens-systems, synced here) |
| `/character-movement-systems/` | Character Movement Systems (47 real-time WebGL2 effects game engines put on character models, with motion matching on motion capture, climbing, ragdolls, foot IK, flesh, crowds, your own .glb characters and a rewind timeline; plain scripts, no build; source in https://github.com/dstewart3919/character-movement-systems, synced here) |

Add the next project as `/project-name/` with relative asset paths and a `.nojekyll` in that folder. Publish portfolio updates by replacing only the root files above. `404.html` still forwards old root-level Busy Bee links to `/busy-bee-for-kids/`.
