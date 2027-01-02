# The remodelled jets

Rules for all aircraft and ships: `src/SHIP-RULES.md`.

## Fighter Jet orange and white (tl046, tl047): `fighters.py`
`python3 src/jets/fighters.py [orange|white] --out <dir>` (`--plan`: only a picture of the hulls). The hull is not measured but modelled: tables of width, crest and belly along the ship, smooth sections, rounded unions (`smax`, `smin`). Everything else comes from `build_jets.py`; a new ship is a plan function, a `SPEC` entry, a tail, a rest and a paint function.
At upright walls a plan picture is drawn out into streaks: `Sheet.calm()` takes grain and joints off there. The trunk stays 12 cm inside the outline where the outline is a sharp edge, or the edge gets ragged.
The wing's top and underside must come from the same middle line: hull heights joined in with `smax` are blended out before the wing starts, and `thin()` stops the build when a wing is thicker than 40 cm.

## F-22 (v109) and F-35A (v110): `build_jets.py`

`python3 src/jets/build_jets.py [f22|f35] --out <dir>`, then `node src/tripo/slim_one.mjs <dir>/<id>.js <id>.js` and `node src/reduce/finish.mjs <id>.js`. Engine flames: `fx.json`.

1. `plans.py`: the earlier models (v102, v104) are the templates. Their highest and lowest point is measured every centimetre over the plan, both halves evened, gear and fins bridged; the plan outline is set by hand.
2. `airframe.py`: two height fields (skin from above, skin from below) cut along real lines and filled with new triangles, small where the shape bends. Every door, flap and the canopy is its own part with a rim. `Rounded` closes the skin toward sharp edges by the exact distance to them: a grid alone leaves steps along slanted edges.
3. `paint.py`: one 4096 skin (colour, height, normal, roughness, metal), left half used for both sides; cockpit screens.
4. `build_jets.py`: cockpit and pilot, bays and display stores, gear, nozzles, gun, lamps, clips.

Clear cockpit glass: `extras.glass` with `ior` below 1.3 (index.html keeps the reflection but hardly veils what is behind).
The muzzle flash of a clip takes its size from the scale of the `flash` bone (0.3 here: an aircraft gun is small beside the aircraft).
Plain parts use a few roughness and metal steps only, so each jet stays at about 25 draw calls.
Display models: looks only, no markings.
