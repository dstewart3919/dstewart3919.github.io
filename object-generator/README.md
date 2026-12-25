# Object Generator

Live: https://dstewart3919.github.io/object-generator/

1000 kinds of procedural prop for 3D scenes: furniture, lamps, mirrors, glassware, kitchenware, food, tools, toys, musical instruments, electronics, clothes, bars and shops, fitness, science, holidays, pets, vehicles, everyday things, medical, street and garden pieces, fantasy props and building parts. Every one is generated from code, has shape settings and swappable materials, and can be shuffled into new versions, smashed, sliced, blown up, placed in a scene and saved as GLB.

Built from three earlier projects: plants and bark from [dynamic-plants](https://github.com/dstewart3919/dynamic-plants), surfaces from [parallax-texture-generator](https://github.com/dstewart3919/parallax-texture-generator), slicing and fracture from [rock-smasher](https://github.com/dstewart3919/rock-smasher).

## Run it

No build step. Serve the folder and open it: `python3 -m http.server`, then `http://localhost:8000`. Tests: `npm test`.

## Use the generators in your own code

`js/core` is plain JavaScript with no dependencies on three.js or the browser.

```js
import { buildObject, meshes, randomCfg } from './js/core/objects.js';
const chair = buildObject('dining-chair', randomCfg('dining-chair', 42), 0); // 0, 1, 2 = detail level
for (const m of meshes(chair)) { /* m.spec, m.position, m.normal, m.uv (metres), m.color, m.index */ }
chair.surfaces; // places to stand things on
chair.lights;   // lamps and flames
```

`objects.js` has every generator at hand at once. `lazy.js` is the same registry without the drawing code: it lists all 1000 types from `catalogue.js`, and `await ready(['violin'])` brings in the file that draws one. The page and its workers use that. After changing a generator file run `node tools/catalogue.mjs`; the tests say so if you forget.

With either of them imported, `makeScene('kitchen', seed)` in `js/core/scenes.js` returns a list of `{ type, cfg, pos, yaw }` with floors and walls. `World` in `js/core/world.js` is the breaking and rigid body simulation; `js/simworker.js` shows how to drive it from a worker.

## Textures, glass and mirrors

Every surface comes from the Parallax Texture Generator. The texture lab in the app opens all 115 of its surfaces, with its own controls, on any part, wall or floor. A lab surface is one string, so it saves and copies like any other material: `tx~brickwall~bricks=6,color=white~150~14~3` is the generator, its settings, the size of one repeat in cm, the depth in mm and a seed. After updating the library, run `node tools/surfaces.mjs` to refresh the list of controls.

`js/app/passes.js` draws the helper pictures: what lies behind glass, which the shader bends by thickness and index of refraction; the view in each flat mirror and on polished floors (up to 4 at once, 2 on phones); and a probe of the room for everything else that shines. Glass meshes carry their own thickness, so a pane, a vase and a crystal ball each bend light differently.

## Light and speed

- **Detail levels.** `buildObject(type, cfg, lod, close)`: 0 to 2 as before, and `close = true` for rounder curves. In a scene, small things use light versions, what is near gets full detail, and what fills the view gets the close version, sharper textures and fine grain in the shader. The shapes come from `js/buildworker.js`.
- **Parallax up close.** Every surface with any depth (weave, grain, leather, stone, bark, floors and walls) is marched through when it is near, with shading in its hollows, and skipped once its depth covers less than a pixel. Far objects use it only on the deepest surfaces.
- **Shared materials** (`js/app/pages.js`). Every texture set in a scene is a layer of three texture arrays and every material a row in a small table, so a whole room needs about half a dozen materials: solid, deep, leaf, glowing, glass, liquid.
- **Compressed textures** (`js/texpack.js`). Colour with height, slopes, and roughness with metal are packed into ASTC on phones and BC on computers, 18 bits a texel instead of 64. The page tests the chip with known blocks first and uses plain textures if the colours come back wrong.
- **Small corners** (`js/app/shading.js`, `pack`). A corner of a mesh takes 24 bytes: places, directions and texture places are 16-bit steps of the object's own size, turned back by a few numbers kept once per object. Merged meshes used 44 before and close-ups 52.
- **Merged drawing** (`js/app/batch.js`). Everything drawn the same way is one mesh, front to back. Placements sit in a small texture, so moving an object does not rebuild anything. A shape that appears five times or more is stored once and drawn as a group.
- **Hidden things are skipped** (`js/app/sight.js`). A coarse copy of the last picture's depth says which objects stand wholly behind others. They are left out until they can be seen, but still cast shadows and show in mirrors.
- **Dissolves.** An object that changes detail level fades from one to the other over a quarter of a second, dot by dot. The versions that can fade have shaders of their own, so everything else is drawn as cheaply as before.
- **Programs made ahead** (`js/app/warm.js`). The graphics programs a scene needs are built in the background while the last picture stays up; the ones for close-ups follow when it is idle.
- **Flat pictures far away** (`js/app/far.js`). Below about 55 pixels an object becomes two triangles showing one of 48 views of it, lit like the real thing.
- **Live reflections.** Polished surfaces look up what they reflect in the last picture and fall back on the room's probe where it is not in view. The switch is under Scenes, Quality.
- **A shadow for every lamp** (`js/app/lamps.js`). The 12 strongest lamps in a scene (8 on phones) light the picture directly. Each has six small shadow pictures in one shared sheet, drawn again only when something within its reach moves. Any lamps beyond that are in the baked light.
- **Light through glass and water** (`js/app/caustics.js`). Seen from the sun, glass takes its light away and puts it back where it bends to, tinted. On Balanced and Best.
- **Light in the air** (`js/app/air.js`). Sunbeams and the glow round lamps, with their shadows. The amount is a slider under Scenes. On Balanced and Best.
- **Finishes** (`js/core/materials.js`). `coat` is a layer of varnish or lacquer, `aniso` stretches highlights across brushed metal, `trans` lets light through wax, leaves and lampshades, and `sheen` is the soft rim of cloth.
- **Real depth at the outline** (`js/core/bumps.js`). Close up, brick, bark, stone and knitwear are cut into small triangles that follow the height of the surface where it is seen edge-on.
- **Baked light** (`js/bakeworker.js`, `js/app/light.js`). A ray tracer in a worker finds the light that bounces round a room: a grid of points for the objects and a light map for each floor and wall.
- **Finishing** (`js/app/post.js`). Ambient occlusion, bloom, the film curve, and averaging of shifted frames while the view is still, which smooths edges and softens shadows.
- **Glass and mirrors, cheaper.** What lies behind glass is copied from the frame half way through instead of drawing the scene twice, and a mirror's view is drawn only where the mirror shows.
- **Quality** (`js/app/quality.js`). Light, Balanced, Best, or Auto, which steps down if turning the view stutters. A frame-rate line can be switched on under Scenes.
- **Kept on the device.** (The names in storage still start with `dynamic-objects`, the first name of this project, so saved work is not lost.) Textures (up to 260 MB, compressed) and the last 40 light bakes are saved in IndexedDB. Raise `TEX_VERSION` in `js/texworker.js` after changing a texture recipe, and `VERSION` in `js/app/light.js` after changing the baker.

## Styles, marks and labels

`js/core/styles.js` gives many types a choice on top of their own: a cut for turned bodies (fluted, lobed, faceted, twisted, ribbed), square or rounded corners for boxy ones, and a second colour (dipped, banded, striped, split).

`cfg.marks` holds scratches `s`, stains `t`, fingerprints `f` and dust `d`, each 0 to 1, and a `list` of stickers: `{ k: 'label', t: 'JAM', b: 'f6f2e6', f: '22242a', s: .04, r: 0, p: [x, y, z], n: [x, y, z] }` is the kind, words, background, ink, height in metres, turn in degrees, place and the direction it faces. `js/core/marks.js` cuts each sticker out of the surface below, so it wraps round a bottle and breaks with it.

## Wear

`js/core/wear.js` makes a small grid per object that says how solid the space around each point is: less at edges, more in creases. Edges lose their finish, creases gather dirt. The shader and the exporter use the same sums.

`js/core/atlas.js` packs an object and its detail levels into one texture sheet (colour, normal, occlusion-roughness-metal) with the wear and marks painted in. That is the "One texture sheet" option for GLB files.

## Add an object

```js
import { def } from '../registry.js';
def('stool', 'Stool', 'Seating', { h: [.45, .3, .8] }, { wood: ['oak', 'walnut'] }, (k, p) => {
  k.cyl('wood', .17, .03, [0, p.h - .03, 0]);
  for (let i = 0; i < 3; i++) { const a = i * 2.094; k.tube('wood', [[Math.cos(a) * .15, 0, Math.sin(a) * .15], [Math.cos(a) * .1, p.h - .03, Math.sin(a) * .1]], .014); }
});
```

Number settings are `[default, min, max]` in metres, lists are choices, `true` or `false` is a switch. Slots list the materials that suit them. Keep parts closed so they can be cut.

## Files

| Path | What it holds |
| --- | --- |
| `js/core/kit.js` | Modelling tools: boxes, lathes, sweeps, lofts, sheets, cushions |
| `js/core/objects/` | The generators, by category |
| `js/core/materials.js`, `js/texworker.js` | 350 materials and the extra textures |
| `js/core/slicer.js`, `js/core/world.js` | Cutting, shattering, denting, rigid bodies |
| `js/core/surfaces.js` | The texture lab's surfaces and controls (generated) |
| `js/core/styles.js`, `js/core/marks.js` | Shared style choices; stickers, scratches, stains, prints, dust |
| `js/core/catalogue.js`, `js/core/lazy.js` | The list of types (generated) and loading on demand |
| `js/core/scenes.js` | 40 furnished scenes |
| `js/app/` | The page: view, shader, light, finishing, export, sounds |
| `assets/` | Catalogue pictures |

GLB export writes base colour, normal and occlusion-roughness-metal maps, optional LOD0 to LOD2, `UCX_` convex hulls, refracting glass (glTF transmission) and a pre-broken copy. Textures can also be saved as a ZIP with height maps for parallax.
