# Vehicle builder handoff (rig-motion-lab)

Written 2026-12-15 (America/New_York) when the vehicle model work was paused. Everything below is in the clone at
/workspace/repos/artbot-vehicles/rig-motion-lab (GitHub: dstewart3919/rig-motion-lab, served on the site repo
dstewart3919.github.io under rig-motion-lab/). Leave the helperbot3 clone alone. Leave the patrol boat (boat.js / gunboat.js)
and the v066 Corsair Gunboat sheet alone.

## 1. Layout
- Sheets: /workspace/models-library/vehicles/<category>/<id>_*.jpg; index prompts.csv (id, category, name, prompt).
  Each sheet is 16:9 with 5 views: front | side | back on top, top (plan) | underside below.
- Builder code: rig-motion-lab/src/vehicle/ (reuses src/remodel/rebuild.py for preview, validate and site sync).
- Work output: /workspace/repos/artbot-vehicles/work (<mid>.js, <mid>.info.json, <mid>.materials.json, textures/<mid>/).
- Renders: /workspace/repos/artbot-vehicles/renders/<mid>_{34,rear34,side,front34}.png
- Site clone: /workspace/repos/artbot-vehicles/dstewart3919.github.io
- Progress log: /workspace/repos/remodel/VEHICLES-PROGRESS.md (append-only table; the LAST row for an id is its state).
- Python: /workspace/repos/venv/bin/python (Blender runs headless from the build).
- Helper: /workspace/repos/artbot-vehicles/setspec.py edits one vehicle's dict in vspecs.py safely:
  python3 setspec.py v092 "key=value" other=DEL   (run from /workspace/repos/artbot-vehicles)

## 2. Commands (run from rig-motion-lab)
    P=/workspace/repos/venv/bin/python
    $P src/vehicle/vrebuild.py build v063 [v071 ...]     # sheet -> GLB-in-JS + PBR side-car into work/ (~40 s each)
    $P src/vehicle/vrebuild.py validate v063             # glTF validator, must say "errors 0"
    $P src/vehicle/vrebuild.py render v063               # 34 / rear34 / side / front34 PNGs into renders/
    $P src/vehicle/vrebuild.py contact OUT.jpg v063 v071  # contact sheet: sheet | 34 | rear34 | side | front34 per row
    $P src/vehicle/vrebuild.py publish v063 --live       # validate, copy model + side-car + textures, register in viewer.js,
                                                         # commit "Add model: ...", push (pull/rebase first, never force), then site sync
    $P src/vehicle/vrebuild.py sync "vehicles: Name"     # copy rig-motion-lab HEAD into the site repo's rig-motion-lab/ and push
    $P src/vehicle/vrebuild.py skip v063 "reason"        # log a held-back row in VEHICLES-PROGRESS.md
publish refuses when the clone has uncommitted changes (commit builder code first: git add src/vehicle/...; git commit;
git pull --rebase; git push), when the validator reports errors, when the file is over 5.2 MB, or when <mid>.js already exists
(it never overwrites a live model; replacing a live model needs a deliberate manual step). Push rejection: it drops its own
unpushed commit and redoes it on top of the fresh origin (up to 5 times). sync refuses unless the clone equals origin and only
stages files under rig-motion-lab/.

Quality bar used for publishing: FPS-grade (reads clearly as the sheet's vehicle at game distance, closed meshes, no smears or
floating junk, about 4k to 12k tris) and no worse than any live version. Check with the contact sheet before publishing.

## 3. Pipeline
tbuild.py picks the template: vspecs.VSPEC[id]['tmpl'] if set, else by category:
tanks -> tmpl_tank, cars -> tmpl_car, jets and space-fighters -> tmpl_jet3, boats -> tmpl_boat, capital-ships -> tmpl_hull.
tmpl.Sheet(id, spec) loads the sheet, optionally fixes rotated plan views (vseg.fix_rot_cell / auto_rot / plan_rot), optionally
draws a hand-set side outline (side_poly), splits the 5 views (vbuild.split_views: segmenter + grabcut + hole fill) and registers
them to metres (vbuild.Reg; length from spec 'length' or vspecs.LENGTH[category]). The template's parts(sh, spec) returns part
dicts (base / ops shapes for exact Blender booleans, or 'mesh' parts with raw vertices), bl_parts.py builds them in Blender
(bevel, weighted normals, optional decimate), tmpl.build paints and writes the GLB and side-car.

## 4. Templates
- tmpl_tank: hull and turret as side x plan x front prisms, track channels, track band, lathed road wheels, barrel with muzzle brake.
- tmpl_car: body loft from cross-sections, wheel wells (boolean), lathed tyres and dished rims, appendages (wing, mirrors) as prisms; glass from colour.
- tmpl_jet3 (jets, space fighters): fuselage loft; wings / tailplanes as plates cut from the plan on the front-view dihedral; fins
  from the side profile canted to the back view. Extras: fus_from_plan, belly_env, axis_straight, tail_taper, plan_mirror, wing_band,
  wing_cut_strips, booms_plan + boom_fins, tiltrotor, lift_fan, fin_tips, hump_pods, dihedral override.
- tmpl_jet (old v2) and tmpl_wing (flying wings / blended bodies: one spanwise loft, use with tmpl='tmpl_wing').
- tmpl_boat: hull loft of the front-view section between keel and sheer, scaled to the deck outline; superstructure = side x plan x
  front x back prisms above the sheer; glass from dark faces. Since 2a6853b it can also use the part types below (raw_views,
  open_views, rods, foils, legs, ...) plus aft_pods and sup_plan_sheet.
- tmpl_hull (capital ships, and any flat / odd craft via tmpl='tmpl_hull'): longitudinal hull loft + superstructure lofts; multi-hull
  (hulls), end_taper, sails, plan_core, clamp_top / clamp_bot, plan_slab, plan_from_under, and the part types below.

## 5. Part types (tmpl_hull.py, called through _extras; tmpl_boat calls _extras too)
- plan_slab: flat craft (deltas, mantas, crabs) as a lens-section slab from the plan outline, thickness from the side view, edge
  rounding, optional front-view droop / rise (slab_front), body-strip only (slab_xcut). Knobs slab_core, slab_wing, slab_edge,
  slab_blur, slab_h, slab_open (>=1), slab_keep, slab_run, slab_fx, slab_tris.
- xwing: four blades on pylons (v049): plan lobes split into blades, front-view arm slopes, lathed pylons, optional gun barrels
  (keys core_k, deg, t, upper, pylon_k, eps, barrel, barrel_r).
- open_views {view: disc px}: opens each view with a disc so thin pieces (legs, claws, spikes, masts) are cut off the body; the cut
  pieces feed legs / spikes / rods / foils. open_u limits which share of the length is cut.
- raw_views {view: (u0, u1, yfrac)}: inside that box, keep only what the plain segmenter sees (no grabcut, no hole fill) so frames
  (gantries, A-frames) stay open. Use with open_views + rods.
- legs: tubes from plan pieces (root on the flank -> tip on the ground / claw tip). Keys min_px, one_side, front_root, min_len, rk,
  rmax, root_h, tip_dy, arch, drop_pow, tip_k, ground, tip_y, u_range.
- spikes: cones from thin side / plan pieces (dorsal, ventral with 'ventral', flank pairs). Keys min_px, min_len_px, rk, flank_h, rise, max.
- wheels_side: Hough wheels on the side-view ground line, tyre pairs (reuses vbuild.find_wheels / wheel_mesh). Keys r, lift, acc, max, x_in, w.
- scythes: upright wings as a two- or three-view hull of the front-view outer lobes (x0, y0, plan, z_range, blur, tris). Tried on v051, not good enough.
- rods: thin side-view pieces skeletonised and fitted with straight Hough segments -> tubes on the centre line or mirrored pairs
  (x from the front / back cut pieces). Keys min_px, hthr, min_len, gap, max, rk, rmin, pairs.
- foils: wide flat front-view cut pieces -> plates (span from the front view, chord from the side view). Keys min_px, aspect, t, mirror, z. Untested.
- tmpl_boat only: aft_pods (outboards past the transom, one part per plan piece; aft_overlap, aft_min_frac), sup_plan_sheet
  (also intersect superstructure with the sheet's plan outline, e.g. a thin sail bar). Untested.

## 6. PBR side-car (every published model)
<mid>.js (GLB in the viewer's JS wrapper) with one GLB material per slot (stable IDs, e.g. MAT_V01_hull_paint, MAT_V02_glass,
MAT_V03_emissive), each with the sheet atlas, normal map, height map (parallax, extras.parallax) and emissive map;
<mid>.materials.json (slots, parallax settings, texture list, atlas layout, emissive coverage, notes);
textures/<mid>/ albedo.webp, normal.webp, height.webp, emissive.webp, emissive_mask.png. Paint: sheet colour only on faces a view
sees squarely; other faces get a flat part colour from a strip in the atlas (no smearing). Shared knobs: metal, rough, paint_thr,
parallax_depth, blend / blend_pow / blend_all (blended bake), glow_* (emissive).

## 7. vspecs.py knobs
VSPEC['_<category>'] holds category defaults, VSPEC['<id>'] per-sheet overrides (merged in that order), LENGTH[category] the
default length in metres. Common: tmpl, length, seg2, auto_rot, plan_rot (True or {'top': 'cw'|'ccw'}), plan_pad, symm, side_poly,
fill_holes, grabcut, front_left, tris, metal, rough. The full list of keys read by each template, generated from the code:
- tmpl.py: _cat, ao_h, auto_rot, blend, blend_all, blend_bias, blend_erode, blend_pow, front_left, glow, glow_strength, glow_warm, length, metal, parallax_depth, plan_pad, plan_rot, rough, seg2, side_poly, side_rgb, span_reg, tile_blur, tile_contrast, tile_m, tile_view
- vbuild.py: _cat, _img, ao_h, arch, bare_tubes, dark_v, fb_split, fill_holes, front_left, gc_band, gc_fill, glass, glass_h, glass_v, glow, glow_hue, glow_max_blob, glow_sat, glow_strength, glow_val, grabcut, hull, largest_only, length, metal, min_blob, min_dot, n_len, nscale, peel, rear_tubes, relief, rough, seg2, shadow_crop, shadow_dl, shadow_lim, shadow_soft, side_top_cut, speck, tol, tris, tube_max, tube_min, tubes, wheel_acc, wheel_count, wheel_h, wheel_kind, wheel_lift, wheel_out, wheel_r, wheel_same, wheel_w, wheels
- vseg.py: _h2, front_left, plan_rot, rot_aspect, seg_close, seg_thr
- tmpl_tank.py: barrel_min, belly, bevel, deck, deck_frac, deck_px, eps_front, eps_plan, eps_side, link_pitch, ring_gap, tile, track_h, track_t, track_w
- tmpl_car.py: app_min_frac, app_rear_frac, belt_f, beltline, end_drop, end_round, glass_v, levels, min_clear, min_dot, min_f, paint_erode, plan_med, run_gap, second_min, shoulder_f, side_bias, sill_f, smooth_deg, stations, top_sigma, track_scale, tyre_v, tyre_w, tyre_w_m, under_peel, under_s
- tmpl_jet3.py: _id, axis_straight, belly_env, belly_u, belly_win, boom_bgthr, boom_dy, boom_fins, boom_frac, boom_tex, boom_u, booms_plan, dih_max, dihedral, fan_r, fin_cant_deg, fin_center, fin_dump, fin_eps, fin_max, fin_prom, fin_root, fin_tips, fin_to_tail, fin_view, fin_wmax, fin_x_tail, fus_from_plan, fus_hmax, fus_plan_u, fus_wmax, fus_wmax_rear, glass_v, hpod_k, hpod_x, hump_nofin, hump_pods, hump_u, hw_blur, hw_med, lift_fan, nose_circ, nose_round, plan_mirror, pod_base, pod_boom, pod_dmin, pod_dump, pod_hmin, pod_hw, pod_len, pod_max, pod_on_wing, pod_top, pod_xmin, pods, ring, spine_tol, stations, superellipse, symm, tail_dy, tail_taper, tilt_core, tilt_h, tilt_len, tilt_rad, tiltrotor, unfill, unfill_symm, wing_band, wing_cut_strips, wing_dump, wing_eps, wing_fill_body, wing_min, wing_open, wing_t, wing_y, xwing, yb_blur, yb_med, yt_blur, yt_med
- tmpl_wing.py: centre_w, chord_st, span_st, symm, tip_tc, wing_tc, wing_y
- tmpl_boat.py: aft_min_frac, aft_overlap, aft_pods, beam_f, bevel, bow_frac, crown_max, glass_v, hull_min_w, keel_f, levels, open_views, raw_views, smooth_deg, stations, stern_cut, sup_inset, sup_min_frac, sup_min_h, sup_overlap, sup_plan_sheet, vee
- tmpl_hull.py: _cut, clamp_bot, clamp_top, deck_frac, deck_y, end_min, end_taper, foils, front_core, front_left, hull_round, hulls, hw_med, keel_med, legs, open_u, open_views, paint_thr, plan_core, plan_from_under, plan_slab, raw_views, ring_h, rods, sail_cant, sail_eps, sail_hw, sail_root, sail_t, sail_top, sail_u, scythes, slab_blur, slab_core, slab_edge, slab_front, slab_fx, slab_h, slab_keep, slab_open, slab_run, slab_tris, slab_wing, slab_xcut, smooth, spikes, stations, sup_min, sup_taper, sup_wmax, symm, top_med, wheels_side, xwing

## 8. Unpublished vehicle sheets (state at handoff; last log row per id)

| id | category | name | state |
|---|---|---|---|
| v004 | tanks | Grey Bulwark | never attempted |
| v005 | tanks | Brass Rhino | never attempted |
| v006 | tanks | Hover Aegis | never attempted |
| v007 | tanks | Voidstrider | never attempted |
| v008 | tanks | Colossus Mk | never attempted |
| v009 | tanks | Scorpion Light | never attempted |
| v010 | tanks | Dune Crawler | never attempted |
| v011 | tanks | Frost Mammoth | never attempted |
| v012 | tanks | Reaper Walker | never attempted |
| v013 | tanks | Tempest Destroyer | never attempted |
| v014 | tanks | Magnetar Siege | never attempted |
| v015 | tanks | Obsidian Lancer | never attempted |
| v016 | cars | Vortex GT | held back: held back (proof): vertical texture streaks on the sides, open gull-wing door in the side view leaves a hole/blocky cabin, wing and roof lumpy; not FPS quality |
| v018 | cars | Citadel Sedan | held back: car template v3 (blended bake): no seams/tears now, but side panels read crumpled (baked reflections + lumpy loft), smeared front bumper and a small sliver under each rear bumper corner; not a clear pass |
| v019 | cars | Ridge Hauler | never attempted |
| v020 | cars | Badlands Raider | never attempted |
| v021 | cars | Shadow Patrol | never attempted |
| v022 | cars | Wasteland Reaper | never attempted |
| v023 | cars | Nimbus Concept | never attempted |
| v024 | cars | Rally Fury | never attempted |
| v025 | cars | Dustwind Roadster | never attempted |
| v026 | cars | Mammoth Van | never attempted |
| v027 | cars | Phantom Interceptor | never attempted |
| v028 | cars | Cyber Courier | never attempted |
| v029 | cars | Gridiron Dragster | never attempted |
| v030 | cars | Hillbreaker Buggy | never attempted |
| v051 | space-fighters | Alien Mantis | held back: sheet contradictory: side shows the wings as long blades laid over the body nose-to-tail, plan shows broad flat triangles spanning sideways, front shows tall upright crescents; the upright scythe part carved from front+side (and front+side+plan) gives detached walls/stubs, worse than a usable model |
| v061 | boats | Sea Dart Speedboat | held back: boat template v2: bow/foredeck now clean, but the twin outboards at the stern merge into one dark block with smeared paint; needs a separate outboard/drive part |
| v063 | boats | Old Gull Trawler | held back: retry 12-15 (boat parts): new raw_views + open_views + rods open the A-frame gantry in the side view, but it stays a solid block across the beam (back-view frame not opened) and the cabin still doubles into two blocks; not FPS-grade. Next step: raw_views on the back view too, so the gantry legs become mirrored rods |
| v064 | boats | Aurelia Yacht | held back: boat template v2: superyacht bow comes out stubby/blunt and the long hull sides are streaked by stretched paint; not a clear pass |
| v065 | boats | Marauder Landing Craft | held back: boat template v2: landing-craft bow ramp reads as a hanging slab and the bow drops off under it; needs a ramp-aware bow |
| v066 | boats | Corsair Gunboat | never attempted; leave untouched (instruction from David) |
| v067 | boats | Sail Breeze | never attempted |
| v069 | boats | Bayou Airboat | never attempted |
| v071 | boats | Phantom Hydrofoil | held back: boat template v2: hydrofoil struts/foils fill into a solid blob under a fat hull; needs thin-member handling |
| v072 | boats | Viking Longship | held back: boat template v2: square sail becomes a solid box and the oar banks flatten into a wide plate; needs sail/oar handling |
| v073 | warships | Ironwall Battleship | never attempted |
| v074 | warships | Neptune Destroyer | never attempted |
| v075 | warships | Sentinel Cruiser | never attempted |
| v076 | warships | Atlas Carrier | never attempted |
| v077 | warships | Barracuda Submarine | never attempted |
| v078 | warships | Dreadnought Mk | never attempted |
| v079 | warships | Tempest Frigate | never attempted |
| v080 | warships | Kraken Monitor | never attempted |
| v081 | warships | Leviathan Sci-Fi Battleship | never attempted |
| v082 | warships | Tidebreaker Landing Ship | never attempted |
| v083 | warships | Corvette Swift | never attempted |
| v084 | warships | Steam Ironclad | never attempted |

52 sheets published, 48 unpublished.

## 9. Suggested next steps
- v063 Old Gull Trawler: add the back view to raw_views (e.g. 'back': (0.0, 1.0, 0.5)) so the gantry legs become mirrored rods; check the doubled cabin.
- v071 hydrofoil: open_views side/front + rods (struts) + foils. v072 longship: open the plan (oars) before the beam is measured, sup_plan_sheet for the sail, rods for the mast.
- v061 speedboat: aft_pods for the twin outboards. v065: side_poly / clamps for the bow ramp. v064: a finer bow entry. v016: side_poly to fill the open door.
- Warships (v073-v084) have no entry in tbuild.TEMPLATES: add 'warships': 'tmpl_boat' or 'tmpl_hull' (or set tmpl per sheet) before building them.
- Never-attempted tanks v004-v015, cars v019-v030 and boats v067, v069: plain category template first, then the knobs above.
