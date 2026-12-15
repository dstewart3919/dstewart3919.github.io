# Weapon remodel pipeline

Rebuilds a weapon sheet as hard-surface parts instead of an inflated silhouette, for close (first-person) viewing.

    python3 src/remodel/build.py 58 59 ...      # writes $REMODEL_WORK/w<NN>_<slug>.js/.glb (default: $WEAPON_WORK/remodel)

Needs Blender 4.x (`$BLENDER`, or `blender` on PATH) and the weapon sheets (`$WEAPON_SHEETS`, see build_weapons.py).

1. **vec.py**: the sheet's cut-out is blurred and re-contoured at 4x, then simplified (Douglas-Peucker), so outlines are smooth runs with sharp corners, with no pixel stairs.
2. **auto.py** (default): a terraced visual hull. Each side-view pixel gets a half-thickness from the top view (its column), the front/back views (its row) and
   the local outline size. These thicknesses are clustered into a few levels, and each level is extruded and trimmed to the top view's plan outline.
   **hand.py**: part layouts measured by hand for sheets that need more (slide, frame, grip, guard, trigger, sights, barrel, with serration/port cuts).
3. **bl_build.py** (Blender, headless): extrude, boolean cuts and bores, bevel every edge sharper than 30°, weighted normals, triangulate.
4. **core.py**: every triangle is painted only by the sheet view that faces it (dominant-axis planar projection) and only where that view shows it.
   Hidden faces get a tileable brushed-steel material (materials/brushed, from a Parallax Texture Generator set) with box-projected UVs, tinted from the sheet.
   Then the same rig and clips (Display, Fire, Inspect) and export through build_hypercar.export() with a fine occlusion bake.

Per-sheet settings: specs.py (auto settings), hand.py (cfg_NN / parts_NN).

## Rebuild v2 (2026-12-15)
- Round sections: auto.tubes() lathes bell muzzles, tube bodies, round barrels and launcher back ends ('loft' part: rings of x, z, rl, rz), from the muzzle and from the back end; gated by top-width = side-height and a round end view.
- Organic sheets (alien / monster): make_parts_organic() builds a smoothed visual-hull field (elliptical rounding toward the outline, sheet-shading relief), contours it with marching cubes (needs scikit-image) and decimates it in Blender. Turn off per sheet with sculpt=False.
- Bevel: harden normals; Weighted Normal keeps sharp edges on extruded/cylinder parts.
- rebuild.py: build / validate / render / compare / publish / sync / skip from your own clone. See /workspace/repos/remodel/HELPER-BRIEF.md and BEST-PRACTICES.md.
