# Post audit (v181): every pass that blurs or lays one picture over another

User rule: combine work wherever the result is the same (one emissive layer, one bloom chain, one blur, one combine).
Measured with the post audit (`renderer/pe_post_audit.js`): `GE.postAudit(frames)` or the command `postAudit`. Every frame pass is
wrapped, the GPU is drained (a one-pixel read) before and after each pass, and steps inside a pass name their own share with `gePA('label')`.
The numbers are wall-clock ms with the GPU drained after every step (SwiftShader, 360x270 scene, a shared 2-core machine), so they add up to
far more than a real frame: use them to compare passes, not as a frame rate. Settings for the run: SSAO On, deferred lights Hybrid, TAA on,
bloom and light rays at their defaults. View 1 = the start view over the island; view 2 = at the waterfall.

## The table

| # | Pass (where) | What it blurs / composites | View 1 before (ms) | View 2 before (ms) | After | Verdict |
|---|---|---|---|---|---|---|
| 1 | Bloom bright pass (`renderer/pe_post.js`, pre) | scene, half size, 4 taps; takes the brighter of it and the emissive layer | 2.77 | 1.81 | unchanged | already one bright pass for every source (v180) |
| 2 | Bloom down chain (5 levels) | box downsample | 1.52 | 0.68 | unchanged | kept: one chain |
| 3 | Bloom up chain (5 levels, additive) | tent upsample | 3.16 | 2.14 | unchanged | kept: one chain |
| 4 | Light rays (GPU Gems 3 ch.13, pe_post.js) | radial march, half size | 1.32 | 0.50 | unchanged | **already merged**: it marches the bloom's bright-pass level (`bL[0]`), no bright pass of its own |
| 5 | Final combine (pe_post.js, comp) | scene + bloom + rays, tone map, colour controls, LUT grade, vignette, grain, camera screen effects, sharpen, letterbox | 8.97 | 6.09 | see bench | **already one pass** (tone map + grade + lens + vignette). Now also: water on the lens (row 7) and lens dirt (row 11) inside it |
| 6 | Bloom chain when bloom, rays and haze are all 0 | rows 1-4 | (ran anyway) | | 0 | **merged away**: `bloomSkip` (on) skips the chain, the combine adds nothing either way |
| 7 | Water on the lens at a waterfall (`water/fall_lens.js`) | full-size bend + smear + tint, before the bloom | own pass (0.38 / 0.05 here, k≈0; full cost inside the curtain) | | 0 (inside rows 1 and 5) | **merged**: `fallLensMerge` reads the scene through the same bend in the bright pass and the combine (`GE_FALL_FN`). Old pass kept as an option |
| 8 | Cloud upscale (CloudSurf; engine `sky/render.js`, final pass) | sky LUT 256x160, trace and temporal at cloud size, composite at full size into its HDR, the 6-level meter chain, 1-px meter; engine copies HDR to `skyF` | 7.8 + 39.2 + 6.3 + 2.3 + 76.8 (meter chain incl. the full-size composite) | 4.4 + 33.6 + 6.7 + 3.0 + 44.6 | same | the upscale of the clouds is **already in the final pass** (it reads the temporal history directly). Candidate, not merged: CloudSurf's composite + the engine's copy to `skyF` could be one pass, and its own 6-level meter chain could read the engine's bloom chain of the last frame; both change CloudSurf, which is page code shared with the Cloud Lab effects, and the meter would lag a frame (not the same result) |
| 9 | Light glows (`lighting/pe_lights.js`) | one instanced additive draw, also into the emissive layer | 0.37 | 0.20 | same | already one draw |
| 10 | Lens flare (final pass, `renderer/shaders.js`) | analytic ghosts, halo, streak, star, dirt lit by the sun | inside the final pass | | same | no pass of its own |
| 11 | Lens dirt lit by every light (new, `lensDirtK`, default 0) | dirt pattern x the bloom's third level | – | | inside row 5 | **reuses a bloom level** in the combine, no pass |
| 12 | SSAO occlusion (`lighting/pe_ssao.js`) | 12 samples, half size | 1.64 | 8.23 | unchanged2 | kept |
| 13 | SSAO blur | separable, 2 half-size passes | 4.02 | 3.25 | unchanged3 | kept: a single 2D pass would need the square of the taps for the same result |
| 14 | SSAO apply | full size, multiply | 3.69 | 1.71 | unchanged4 | **merged with row 16** (`aoMerge`) |
| 15 | Deferred lights (`lighting/pe_deferred.js`) | instanced quads into the light layer | 0.16 (no lights in view) | 0.11 | same | kept |
| 16 | Deferred compose | full size, add the light layer | 0 (skipped, no lights) | 0 | 0 when SSAO runs | **merged**: `aoMerge` (on) — one pass writes lights x occlusion with blending src + dst x src.alpha = (scene + lights) x occlusion. The old pair stays an option. Only difference: the birds/bats/fish drawn between the two (pass 105) now also get the deferred light of the ground behind them |
| 17 | TAA resolve (`renderer/ge_taa.js`) + copy | resolve into the history, then copy to the picture | 12.36 (resolve + copy) | 9.90 | unchanged7 | **merged**: `taaDirect` (on) — one pass with two colour targets writes the history and the picture (same numbers in both); the copy pass is gone |
| 18 | Auto exposure meter | 1 pixel, 144 taps | 1.92 | 1.20 | same | kept (already one tiny pass) |
| 19 | Final pass (`renderer/render2.js` passFinal, `G.p.final`) | scene + cloud upsample + fog + flare + DOF + motion blur + chroma + under-water + ocean light | 25.51 | 18.97 | unchanged9 | already one pass |
| 20 | Light shafts / spot beam (`lighting/ge_lights.js`) | quarter size march, upsampled by depth in the final pass | 4.25 | 3.43 | same | kept (depth-aware, a different thing from row 4) |

Before = base v180 with the audit hooks only (taken while the machine was quieter). A per-frame audit of this branch was also taken
(`GE.postAudit`), but the machine was then at a load of 25-35 with other agents' browsers being killed for memory, and single-frame laps were
dominated by scheduling (one pass jumping to seconds), so the merged passes were measured with the bench below instead.

## Bench: each merged pass against its old way (`GE.postBench(20)`)
Each pair is run 20 times in a row between two GPU drains, twice, alternating old and new; the better of the two is kept. ms per run, SwiftShader,
360x270, same frame, two separate runs (A, B) at the two views. Noise on this shared machine is large (compare old and merged within one row only).

| Merge | View 1 run A old / merged | View 2 run A | View 1 run B | View 2 run B |
|---|---|---|---|---|
| TAA: resolve + copy -> one two-target pass (`taaDirect`) | 57.7 / 47.7 | 26.1 / 22.4 | 33.1 / 22.6 | 14.1 / 11.0 |
| SSAO apply + deferred compose -> one pass (`aoMerge`; the occlusion and its blur included) | 12.9 / 13.4 | 17.8 / 14.8 | 47.8 / 9.3 | 20.8 / 16.3 |
| Post chain with water on the lens (`fallLensMerge`) | – | – (first version: 43.8 / 95.5) | 54.2 / 46.9 | 23.9 / 29.1 |
| Post chain with bloom, rays, haze 0 (`bloomSkip`) | – | – | 21.5 / 9.7 | 10.1 / 7.4 |

Notes: the first version of the merged water-on-lens worked out the bend for every tap (4 in the bright pass, more in the combine) and was
twice as slow on SwiftShader, which is arithmetic-bound; it now works the bend out once per pixel (`geFallP`) and reads every tap through it
(`geFallC`): even or better in one run, a little slower in the other. On a real GPU the saved full-size write and read is the larger cost;
if a device shows otherwise, 'Own full-screen pass (old)' is one switch away. Screenshots before/after are identical at the start view;
the merged water on the lens looks the same as the old pass (columns, smear, tint, beads).

## The switches (group Lens (engine)), old way kept as an option
- `taaDirect`: 'Resolve, then copy (old)' / 'One pass (resolve writes the picture too)' (default).
- `fallLensMerge`: 'Own full-screen pass (old)' / 'Inside the bloom and the final combine' (default).
- `aoMerge`: 'A pass each (old)' / 'One pass with the deferred lights' (default).
- `bloomSkip`: on (default) / off.
- `lensDirtK`: 0 (default, the old look) .. 2.

## Emissive layer writers after v181
Effect objects, car and boat emissive maps, street lamps, light glows (v180); now also: glowing rocks, sea stacks and the buoys' lamps,
ground layers (lava, veins, any layer), and, with `glintEm`, the sea's sun glint (engine sea and FFT ocean) and the sand's sparkle and wet
sheen. Each is written by the pass that already draws the surface (no new pass); while its setting is off its program keeps the emissive
slot off, so it costs nothing.
