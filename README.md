# dstewart3919.github.io

Root: David Stewart's portfolio (static; source in the private `david-stewart-neon-portfolio` repo, built with `python3 tools/build.py`).
Every app lives in its own folder and is never touched by a portfolio publish.

| Path | Project |
| --- | --- |
| `/` | Portfolio (`index.html`, `profile-release.html`, `portfolio.<hash>.js`, `styles.<hash>.css`, `assets/`) |
| `/busy-bee-for-kids/` | Busy Bee |
| `/creators-guild/` | Creators Guild |
| `/parallax-texture-generator/` | Parallax Texture Generator |
| `/image-to-statue/` | Image to PBR statue |
| `/dynamic-plants/` | DynamicPlants (procedural plants for games) |

Add the next project as `/project-name/` with relative asset paths and a `.nojekyll` in that folder. Publish portfolio updates by replacing only the root files above. `404.html` still forwards old root-level Busy Bee links to `/busy-bee-for-kids/`.
