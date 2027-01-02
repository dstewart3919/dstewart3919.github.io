# Rig & Motion Lab models: format and material rules

For any renderer that wants to show these models the way the Lab does (first of all FX Lab). Everything here is glTF 2.0 plus a few `extras` and custom attributes. Section 9 is the short checklist of what FX Lab's own `GLTFLoader` needs to add.

## 1. Files

- One model per file: `<id>.js` sets one global, `window.<KEY>_GLB_DEFLATE_B64`, to `base64(zlib(GLB))`.
- To load one: base64-decode, inflate with zlib (RFC 1950, `DecompressionStream('deflate')` in browsers), then parse it as a normal binary glTF (GLB).
- `viewer.js` lists the models in `MODELS`, one entry each: `{ id, name, src, key, env, headZ, lift, view, about }`.
  - `lift`: metres between the model's lowest point and the ground. Most models stand on the ground (`0`); the Megalodon (1.1) and the hawk (1.0) float. A boat uses a negative lift: the patrol boat's `-0.30` puts the water surface 0.30 m above its keel, in the `sea` scene.
  - `env`: the scene the model is shown in.
  - `about`: a description for people.
- `asset.generator` names the builder (`prop-builder`, `hawk-builder`, `tank-builder`, ...). It is for information only.

## 2. Units and axes

- Units are metres. +Y is up and the front faces +Z (head, nose, muzzle).
- A model's own left is +X, so bones named `.L` are on the +X side.
- Positions are already at real size. Do not rescale except for display.

## 3. Nodes, mesh and skin

- Each file has one mesh with one skin, and one primitive per material.
- The skin's joints are every bone, parents before children. `inverseBindMatrices` is given, and the bind pose is the rest pose; bones have no rest rotation, only translation.
- `JOINTS_0` is unsigned-byte VEC4. `WEIGHTS_0` is normalised unsigned-byte VEC4.
- Most hard-surface models give each vertex one bone at weight 1. The trooper and walker blend two.
- Bone counts reach 36 (tank). Allow at least 64: the Lab keeps bone matrices in a float texture.

## 4. Animation clips

- Channels are rotation (quaternion) and translation, LINEAR, usually 30 frames per second.
- Each clip's `extras`:
  - `loop` (bool): the clip repeats; its last key equals its first.
  - `cyclic` (bool): the clip loops, but its last pose only looks like the first (for example, tank tracks that have moved on by whole links). Do not blend the end into the start.
  - `speed` (m/s): how fast the ground should scroll under driving clips.
  - `fps`: the sample rate, when it is not 30.
- Hard cuts are written as two keys 0.0001 s apart (a track link snapping back, a muzzle flash appearing). Keep LINEAR interpolation and do not smooth across them.
- Muzzle flashes and similar pieces are parked inside the body and moved out by a translation key only while they show. They need no visibility track.

## 5. Vertex attributes

| Attribute | Type | Meaning |
|---|---|---|
| `POSITION`, `NORMAL` | float VEC3 | standard |
| `COLOR_0` | normalised u8 VEC4 | Procedural materials (`extras.procedural` set): rgb = albedo or paint, a = baked ambient occlusion. Other materials: rgb = albedo with AO already multiplied in, a = 1. |
| `TEXCOORD_0` | float VEC2 | Only on picture-projected materials (hawk, walker). Everything else has no UVs and is textured tri-planar (section 6). |
| `_DETAIL` | normalised u8 VEC4 | Per-skin data; see the table below. |
| `_FOLD` | float | Cloth fold amount (trooper). Zero elsewhere. |
| `JOINTS_0`, `WEIGHTS_0` | u8 VEC4 | Skin; see section 3. |

What `_DETAIL` holds for each procedural skin:

| Skin | x | y | z | w |
|---|---|---|---|---|
| 5 `mech`, 6 `hull` | stripe mask (hazard stripes; on hulls with w > 0.5 it marks canopy glass) | wear (0 fresh paint, 1 bare chipped edge) | glow amount | bare metal (1 = metallic) |
| 1 `scales` | wet fold / inner-mouth mask | belly (lighter, smaller scales) | rugosity | wetness |
| 4 `shark` | gill slits | belly (countershading) | pores | wetness |

## 6. Materials

Materials are standard glTF PBR. All images are WebP through `EXT_texture_webp`: a texture has `extensions.EXT_texture_webp.source` and no plain `source`.

**Material IDs.** The skin shader comes from `extras.procedural`. Use these numbers as material IDs:

| ID | `extras.procedural` / marker | Shader |
|---|---|---|
| 0 | none | plain PBR from the factors, textures and `COLOR_0` |
| 1 | `scales` | reptile skin: scale normals and height generated on the GPU, soft subsurface tint, wet mouth |
| 2 | `bone` | teeth, claws, horn: ivory with fine cracks |
| 3 | `eye` | glossy eye: iris, pupil, wet cornea highlight |
| 4 | `shark` | shark skin: countershading, denticles, gills |
| 5 | `mech` | painted hard surface: chipped paint at edges, hazard stripes, grime, glowing lamps (`_DETAIL`) |
| 6 | `hull` | clean vehicle or aircraft paint with panel lines; canopy glass marked in `_DETAIL` |
| 7 | has `TEXCOORD_0` and a base map (`Projected picture`, `Projected photo`) | the drawing or photo is the albedo; use the UVs, not tri-planar |
| 8 | `extras.glass` or `KHR_materials_transmission` | glass (below) |
| 9 | `extras.reflect: { type: 'mirror' or 'chrome' }` | mirror glass (metallic 1, roughness 0.02) and chrome (roughness 0.07): plain PBR, but it needs real reflections of the scene (see Reflections below) |

If your renderer does not implement a procedural skin, fall back like this:

- albedo = `COLOR_0.rgb` × base map
- metallic = `_DETAIL.w` (mech and hull), otherwise the factor
- emissive = `COLOR_0.rgb` × `_DETAIL.z` × 4 (mech and hull)
- ambient occlusion = `COLOR_0.a`

**Tri-planar texturing (no UVs).** Every map of the material (base, normal, metal-roughness, occlusion, emissive, height) is looked up tri-planar:

- Coordinates are the vertex's object-space bind-pose position `p` in metres, times `matScale` × `texTile` (each defaults to 1), and the lookup uses `p * 0.5`.
- So one repeat is `2 / (matScale × texTile)` metres.
- Blend the three planar lookups with weights `|n|^4`, normalised.
- `extras.matScale` scales both the textures and the procedural detail. `extras.texTile` scales the texture repeats only.
- On procedural and tri-planar materials the base map is a brightness detail map averaging about 0.88: it multiplies `COLOR_0`, so the model's own colours keep their hue. The Parallax Texture Generator material maps are added this way.

**`extras.parallax`** `{ texture, depth: [du, dv], source }`:

- `texture` is the index of a height map, white = high.
- `depth` is in texture-space units. For tri-planar maps that is relief metres ÷ repeat metres; for UV maps it is a share of the whole image.
- Render it as parallax occlusion mapping along the same coordinates as the other maps (8 to 24 steps).
- These height maps come from the user's Parallax Texture Generator.

**Glow.** Emissive = `emissiveFactor` × `emissiveTexture` × `KHR_materials_emissive_strength.emissiveStrength`. Strengths above 1 are meant to bloom. On mech and hull materials, glow also comes from `_DETAIL.z`.

**Glass (ID 8).** Marked by `extras.glass: { tint: [r, g, b] }`, `KHR_materials_transmission`, or both.

- Draw it after all opaque parts, double-sided, alpha-blended, without writing depth.
- `baseColorFactor.a` is how much of the body colour shows (about 0.2).
- Keep reflections, highlights and glow at full strength, and let only the body fade:

```
F     = 0.04 + 0.96 * (1 - n·v)^5
alpha = clamp(base.a + (1 - base.a) * F + lum(reflection) * 0.3 + lum(emissive) * 0.25, 0.04, 1)
color = (reflection + bodyLight * tint * base.a + emissive) / alpha    // with SRC_ALPHA, ONE_MINUS_SRC_ALPHA
```

**Reflections (ID 9, and the environment term of every material).** A mirror only looks like a mirror if it shows the scene, so every material's environment reflection comes from a *reflection probe*, not a sky colour.

1. **Capture the probe.** Make a small cube map (128 px, RGBA16F, full mip chain) at the model's centre. Draw into its six faces, with a 90° view each, everything round the model except the model itself: sky, ground or terrain, scene rocks and other objects. From the model's own centre the model would only see its own inside.
   - Draw in linear light, without tone mapping.
   - Regenerate the mips after each capture, so rougher surfaces can read a blurrier level.
2. **When to capture again.** When the scene changes (model, scene, sun, rocks), and every few frames while the ground moves under a driving clip. Drawing one face per frame spreads the cost over six frames.
3. **Look it up with correction.** A cube map is seen from one point, but a mirror sits elsewhere, so correct the reflected ray `R` from the surface point `P` before the lookup:
   - `t` = where `R` meets the ground plane (only if `R.y < 0`), or where it meets a sphere of radius about 6 × the model radius round the probe centre, whichever is nearer.
   - Sample the cube along `P + R·t − probeCentre`, at mip `roughness × maxMip`.
   - The ground then lands in the mirror at the right place.
4. **Use it everywhere.** The same probe feeds mirror glass, chrome, glass, wet skin and clear-coat paint. Each takes as much reflection as its Fresnel term and roughness allow.
5. **Big flat mirrors** (a showroom floor, a mirror wall, still water): use a planar reflection instead. Draw the scene mirrored about the plane, with an oblique near plane that clips at the surface, into a 2D texture, and look it up in screen space.

FX Lab's engine already has every piece of this:
- `FXR.refl.cube` and `FXR.refl.faceView` capture the probe (the chrome-orb effect builds its sky cube the same way).
- `FXR.refl.bindCube` binds it.
- In the Lab every flat piece whose material is `reflect: { type: 'mirror' }` gets such a picture by itself (`drawMirrors` in viewer.js): the nearest two a frame, up to 1024 px, cut to the mirror's outline on the screen, with the model in it. Curved mirrors use the probe. The picture sits in the roughness texture slot, because phones allow only 16 textures in a shader.
- `FXR.refl.mirror`, `planeView`, `oblique` and `planar` do the flat-mirror case, exactly as the water already does.

Budget per probe capture: six views of terrain, sky and props (the Lab: 256 px on phones, 512 px on computers), about 6 × (draw calls of one shadow pass), plus one mip generation. A car's mirrors cost nothing extra once the probe exists.

The Lab does all of this. The "Reflections" chip under Light turns it off, falling back to the sky-only lookup.

**`extras.photoMaps`** (Rex, Stegosaurus):

- `{ albedo, normal, spec, grid, tileMeters, layers }` points at atlases of photo-derived skin swatches in a `grid` × `grid` layout.
- The Lab turns each atlas into a texture array and blends the layers tri-planar every `tileMeters`.
- Fallback: ignore it; the scales skin still renders.

**`extras.source`** says where a material's maps came from (which generator material, which FX Lab effect). It is for information only.

**`alphaMode`** `MASK` and `BLEND` follow glTF. `doubleSided` follows glTF; feathers and glass are double-sided.

## 7. Material names

Names are for display; behaviour comes from section 6. Names currently in use:

- Plain PBR: `Polished steel`, `Satin steel`, `Gold`, `Leather`, `Wood`, `Iron`, `Carbon fibre`, `Tyres`, `Eyes`.
- Hardware and lights: `Lit pieces and hardware` (mech), `Hardware and lights` (mech).
- Glass: `Canopy glass` (older, opaque and glossy), `Crystal glass` (glass, ID 8).
- Reflective (ID 9): `Mirror` (the wing-mirror glass on the hypercar, supercar and hover car), `Chrome`.
- Projected pictures (ID 7): `Projected photo` (walker), `Feathers (projected drawings)` (hawk).
- Rocks: `Granite rock face`, `Cliff strata`, `Mossy cliff`, `Lava flow`. Lava flow now carries FX Lab's magma colour, its relief and its glow map.

## 8. Scene rocks

`rocks.js` holds 30 rock nodes under one root; each node is a separate rock. The Lab scatters them by name prefix:

- `spire`, `hoodoo`, `arch`: landmarks set behind the model.
- `boulder`, `slab`, `lava`: middle distance.
- `pebbles`, `pile`, `smooth`, `cairn`: near the model.

## 9. What FX Lab's GLTFLoader needs to add

1. **The `.js` wrapper:** read the global, base64-decode, inflate, then parse as GLB.
2. **`EXT_texture_webp`:** textures here have no `source`, only `extensions.EXT_texture_webp.source`. Without this every texture comes back null.
3. **Vertex colours:** set `vertexColors` when `COLOR_0` is present. For procedural materials, use `COLOR_0.a` as AO, not as opacity.
4. **Custom attributes:** keep `_DETAIL` and `_FOLD`; the current attribute map drops them.
5. **Tri-planar texturing** for primitives without `TEXCOORD_0`, following section 6 (an `onBeforeCompile` patch or FX Lab's own shader).
6. **Material extras and extensions:** `procedural`, `matScale`, `texTile`, `parallax`, `glass`, `photoMaps`, `KHR_materials_emissive_strength` and `KHR_materials_transmission`.
7. **Alpha modes:** `MASK` (alpha test) and `BLEND` (sorted, drawn after opaque).
8. **Clip extras:** `loop`, `cyclic` and `speed`. Keep LINEAR keys; hard cuts are already encoded as close key pairs.
9. **Bones:** at least 64 per skin.

To run an FX Lab object effect on one of these models, feed the effect the model's object-space position divided by its bounding radius, so the effect sees a shape about one unit across as it expects, along with the model's normal.

## 10. Turning FX Lab effects into model textures

`src/bake_fx.py` opens FX Lab in headless Chrome and builds each object effect's shader from the page's own strings at run time. It evaluates the effect on a flat face at a fixed time and saves two images per effect:

- **colour:** sRGB, with the effect's alpha as transparency.
- **glow map:** the effect's emission, scaled to its peak.

`src/fx_material.py` then runs the colour image through the Parallax Texture Generator for normal and height maps. It packs everything into a material, either for a new model at build time or as a patch to a model that is already packed. Two uses so far:

- **Lava rocks:** `Magma (cracked plates)` as colour, relief and glow.
- **Crystal staff crystal and rifle scope lens:** `Plasma lightning` as the glow map inside glass.

Effects that only show the sky through reflection or refraction (chrome mirror, glass caustics, gravity well) bake black, because the bake has no sky.
