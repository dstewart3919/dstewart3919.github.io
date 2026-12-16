# Vehicle models (sheets in /workspace/models-library/vehicles)

| id | name | status | sha7 | site sync | tris | notes |
|---|---|---|---|---|---|---|
| v001 | Iron Warden | held back: held back (proof): boxy visual hull, grazing-view texture streaks on hull sides/front, a spurious oversized road wheel at the front corner, track bottom is a flat slab; not FPS quality | - | - | 41760 | - |
| v016 | Vortex GT | held back: held back (proof): vertical texture streaks on the sides, open gull-wing door in the side view leaves a hole/blocky cabin, wing and roof lumpy; not FPS quality | - | - | 32240 | - |
| v031 | Falcon F-line | held back: held back (proof): wings come out as thick vertical-walled slabs (front silhouette stretched per station), heavy smearing, 30% faces unseen by any view | - | - | 30000 | - |
| v046 | Starling | held back: held back (proof): same thick-slab wings and smeared faces as v031; 40% of faces seen by no view | - | - | 30000 | - |
| v061 | Sea Dart Speedboat | held back: held back (proof): hull boxy (no V-hull/chines), smeared sides; not FPS quality | - | - | 29998 | - |
| v001 | Iron Warden | published | 9a63efe | (next sync) | 15112 | slots {'MAT_V01_hull_paint': 12436, 'MAT_V04_rubber_track': 2424, 'MAT_V06_dark_trim': 252} |
| v002 | Ridgeback | published | dde304e | (next sync) | 16850 | slots {'MAT_V01_hull_paint': 14006, 'MAT_V04_rubber_track': 2688, 'MAT_V06_dark_trim': 156} |
| v003 | Steelhound | published | 50dc2b8 | (next sync) | 19236 | slots {'MAT_V01_hull_paint': 16432, 'MAT_V04_rubber_track': 2552, 'MAT_V06_dark_trim': 252} |
| sync | vehicles: Iron Warden, Ridgeback, Steelhound | site synced | - | f1130e8 | - | - |
| v017 | Thunderhawk | held back: car template proof: wheels/glass/paint OK, but nose builds as a flat untextured slab over the grille and body sides crumple; not FPS quality | - | - | 12623 | - |
| v018 | Citadel Sedan | held back: car template proof: white body now segments (GrabCut + hole fill) and wheels sit right, but texture seams, crumpled sides and smeared A-pillar/front corners; not FPS quality | - | - | 11146 | - |
| v032 | Razor Strike | published | 626eab4 | (next sync) | 6846 | slots {'MAT_V01_hull_paint': 6687, 'MAT_V02_glass': 159} |
| v038 | Mirage Interceptor | published | c0dcbbc | (next sync) | 6430 | slots {'MAT_V01_hull_paint': 6366, 'MAT_V02_glass': 64} |
| sync | vehicles: Razor Strike, Mirage Interceptor | site synced | - | d3c269d | - | - |
| v031 | Falcon F-line | held back: jet template proof: twin-engine rear fuselage comes out boxy and the canted twin fins break into small slabs; not FPS-grade | - | - | 8370 | - |
| v033 | Nightglide Bomber | held back: jet template proof: flying-wing body needs a blended-wing loft; the fuselage pod + plates read as a pod with jagged plates | - | - | 6592 | - |
| v017 | Thunderhawk | published | 088708e | (next sync) | 12494 | slots {'MAT_V01_hull_paint': 7413, 'MAT_V02_glass': 436, 'MAT_V04_rubber_track': 4208, 'MAT_V06_dark_trim': 437} |
| v018 | Citadel Sedan | held back: car template v3 (blended bake): no seams/tears now, but side panels read crumpled (baked reflections + lumpy loft), smeared front bumper and a small sliver under each rear bumper corner; not a clear pass | - | - | 15540 | - |
| sync | vehicles: Thunderhawk | site synced | - | e452049 | - | - |
| v061 | Sea Dart Speedboat | held back: boat template proof: bow end comes out blocky (sheer/superstructure at the stem), hull V too full, red stripes break up where side/top/front views meet; not FPS-grade | - | - | 8802 | - |
| v062 | Harbor Guard | held back: boat template proof: hull and wheelhouse read right, but a deck slab floats over the foredeck and the hull sides are smeared; not a clear pass | - | - | 12844 | - |
| v070 | Tugmaster | held back: boat template proof (third boat; v063 trawler gantry/nets fill into solid blocks): decent silhouette but bulwark tiers are stepped slabs and superstructure paint is smeared; not a clear pass | - | - | 12510 | - |
| v063 | Old Gull Trawler | held back: boat template proof: trawler A-frame gantry and nets become solid visual-hull blocks; needs thin-member handling | - | - | 13138 | - |
| v070 | Tugmaster | published | 0e97241 | (next sync) | 11110 | slots {'MAT_V01_hull_paint': 10792, 'MAT_V02_glass': 95, 'MAT_V03_emissive': 223} |
| v062 | Harbor Guard | published | bd0cf15 | (next sync) | 10560 | slots {'MAT_V01_hull_paint': 10467, 'MAT_V02_glass': 93} |
| sync | vehicles: Tugmaster, Harbor Guard | site synced | - | f3b34a2 | - | - |
| v068 | River Raider | published | a2e950b | (next sync) | 7449 | slots {'MAT_V01_hull_paint': 7371, 'MAT_V02_glass': 78} |
| sync | vehicles: River Raider | site synced | - | 9a34e96 | - | - |
| v061 | Sea Dart Speedboat | held back: boat template v2: bow/foredeck now clean, but the twin outboards at the stern merge into one dark block with smeared paint; needs a separate outboard/drive part | - | - | 9994 | - |
| v064 | Aurelia Yacht | held back: boat template v2: superyacht bow comes out stubby/blunt and the long hull sides are streaked by stretched paint; not a clear pass | - | - | 8718 | - |
| v065 | Marauder Landing Craft | held back: boat template v2: landing-craft bow ramp reads as a hanging slab and the bow drops off under it; needs a ramp-aware bow | - | - | 8764 | - |
| v071 | Phantom Hydrofoil | held back: boat template v2: hydrofoil struts/foils fill into a solid blob under a fat hull; needs thin-member handling | - | - | 9104 | - |
| v072 | Viking Longship | held back: boat template v2: square sail becomes a solid box and the oar banks flatten into a wide plate; needs sail/oar handling | - | - | 9640 | - |
| v031 | Falcon F-line | published | 029d734 | (next sync) | 7912 | slots {'MAT_V01_hull_paint': 7765, 'MAT_V02_glass': 147} |
| v045 | Wasp Light Strike | published | 1957ea7 | (next sync) | 6982 | slots {'MAT_V01_hull_paint': 6982} |
| sync | vehicles: Falcon F-line, Wasp Light Strike | site synced | - | c36a16b | - | - |
| v047 | Void Needle | published | 2a73722 | (next sync) | 5780 | slots {'MAT_V01_hull_paint': 5621, 'MAT_V02_glass': 159} |
| v053 | Bomber Hammer | published | cca2199 | (next sync) | 6684 | slots {'MAT_V01_hull_paint': 6636, 'MAT_V02_glass': 48} |
| v055 | Delta Shrike | published | 04227a3 | (next sync) | 6596 | slots {'MAT_V01_hull_paint': 6508, 'MAT_V02_glass': 88} |
| v054 | Scout Pebble | published | 1cfa03d | (next sync) | 7276 | slots {'MAT_V01_hull_paint': 7246, 'MAT_V02_glass': 30} |
| sync | vehicles: Void Needle, Bomber Hammer, Delta Shrike, Scout Pebble | site synced | - | 85ff7aa | - | - |
| v057 | Gravity Lancer | published | bbf0432 | (next sync) | 6746 | slots {'MAT_V01_hull_paint': 6688, 'MAT_V02_glass': 58} |
| v044 | Aurora Hypersonic | published | 8b39dc7 | (next sync) | 5198 | slots {'MAT_V01_hull_paint': 5131, 'MAT_V02_glass': 67} |
| v037 | Phantom Wraith | published | 6f3b78b | (next sync) | 6496 | slots {'MAT_V01_hull_paint': 6478, 'MAT_V02_glass': 18} |
| v039 | Stormcrow Naval | published | ad7f7a7 | (next sync) | 6942 | slots {'MAT_V01_hull_paint': 6724, 'MAT_V02_glass': 218} |
| sync | vehicles | site synced | - | edab073 | - | - |
| v034 | Titan Heavy Bomber | held back: underwing engine nacelles not modelled | - | - | 8318 | - |
| v035 | Hogback Attack | held back: fuselage too fat: nacelles/stores counted in body even with caps | - | - | 8444 | - |
| v036 | Skylance VTOL | held back: fuselage too fat: VTOL fans/nacelles merged into body | - | - | 7498 | - |
| v040 | Warhawk Twin-Boom | held back: twin booms dropped as stores | - | - | 7206 | - |
| v041 | Silver Arrow | held back: fuselage too fat: nacelles/stores in body | - | - | 8724 | - |
| v042 | Vanguard Tilt-Rotor | held back: tilt-rotor: needs rotor/nacelle parts | - | - | 10464 | - |
| v043 | Cobra Gunship Jet | held back: fuselage too fat: gun/stores in body | - | - | 7974 | - |
| v046 | Starling | held back: main wings eaten by wide rear fuselage | - | - | 7450 | - |
| v048 | Crab Skirmisher | held back: crab claws/skirt become slab over blob body | - | - | 7504 | - |
| v049 | Pylon Wasp | held back: X-wing pylons/fins float detached | - | - | 8288 | - |
| v050 | Marauder Brute | held back: oversize rim plate reads as brim | - | - | 7354 | - |
| v051 | Alien Mantis | held back: organic mantis body becomes blob, wings lost | - | - | 7742 | - |
| v052 | Crystal Dart | held back: crystal spikes lost, body too fat | - | - | 7536 | - |
| v056 | Twin-Hull Cobra | held back: three hulls merge into one blob | - | - | 7552 | - |
| v058 | Ghost Raptor | held back: flying-wing body too fat | - | - | 7654 | - |
| v059 | Saber Wing | held back: wing plate sits high like a hat brim | - | - | 6894 | - |
| v033 | Nightglide Bomber | held back: needs blended-body flying-wing variant (not built) | - | - | 6592 | - |
| v058 | Ghost Raptor | published | 1317785 | (next sync) | 6854 | slots {'MAT_V01_hull_paint': 6845, 'MAT_V03_emissive': 9} |
| v033 | Nightglide Bomber | published | cffc211 | (next sync) | 10146 | slots {'MAT_V01_hull_paint': 10146} |
| sync | vehicles | site synced | - | 83dacc6 | - | - |
| v034 | Titan Heavy Bomber | published | 5f36b41 | (next sync) | 8512 | slots {'MAT_V01_hull_paint': 8315, 'MAT_V02_glass': 197} |
| sync | vehicles: Titan Heavy Bomber | site synced | - | e397d99 | - | - |
| v046 | Starling | published | 6b191e5 | (next sync) | 7072 | slots {'MAT_V01_hull_paint': 6920, 'MAT_V02_glass': 95, 'MAT_V03_emissive': 57} |
| sync | vehicles: Starling | site synced | - | 043572d | - | - |
| v052 | Crystal Dart | published | 14b4ef0 | (next sync) | 8294 | slots {'MAT_V01_hull_paint': 8273, 'MAT_V02_glass': 19, 'MAT_V03_emissive': 2} |
| sync | vehicles: Crystal Dart | site synced | - | f9660e7 | - | - |
| v035 | Hogback Attack | held back (retry 12-15): pods off + plan-based fuselage: body now thin with a drooping banana nose; wings tiny; needs side-profile fix for nose droop | - | - | 7734 | - |
| v036 | Skylance VTOL | held back (retry 12-15): plan-based fuselage tried; lift fans still merge into body; needs fan/duct parts | - | - | 7498 | - |
| v040 | Warhawk Twin-Boom | held back (retry 12-15): only one boom found from the front mask; boom placement unreliable; needs plan-view boom detection | - | - | 7206 | - |
| v041 | Silver Arrow | held back (retry 12-15): thinner body but fin carries a blob (tip tank caught as fin) and nose droops | - | - | 7998 | - |
| v042 | Vanguard Tilt-Rotor | held back (not attempted this round): needs rotor and tilting nacelle parts (new part type) | - | - | 10464 | - |
| v043 | Cobra Gunship Jet | held back (retry 12-15): fus_from_plan 0.5 gives a thin banana body; intakes/gun lost | - | - | 7350 | - |
| v049 | Pylon Wasp | held back (retry 12-15): X-wing lobe split builds, but blades too thin and plan/side disagree on wing station; canopy bulky | - | - | 8288 | - |
| v059 | Saber Wing | held back (retry 12-15): plan-based fuselage tried; still banana body, wing dihedral not following sheet | - | - | 6894 | - |
| v060 | Hive Drone Fighter | held back: crash fixed (one-sided fit, 6499080) and it builds, but the legs/claws are lost; reads as a beetle pod | - | - | - | - |
| v041 | Silver Arrow | published | 49c5722 | (next sync) | 4944 | slots {'MAT_V01_hull_paint': 4798, 'MAT_V02_glass': 146} |
| sync | vehicles: Silver Arrow | site synced | - | abd83e5 | - | - |
| v040 | Warhawk Twin-Boom | published | 0ea094b | (next sync) | 4936 | slots {'MAT_V01_hull_paint': 4634, 'MAT_V02_glass': 302} |
| sync | vehicles: Warhawk Twin-Boom | site synced | - | b31e030 | - | - |
| v042 | Vanguard Tilt-Rotor | published | 0c7ae12 | (next sync) | 7364 | slots {'MAT_V01_hull_paint': 7329, 'MAT_V02_glass': 35} |
| sync | vehicles: Vanguard Tilt-Rotor | site synced | - | 859d065 | - | - |
| v085 | Dominion Battlecruiser | published | 49b3035 | (next sync) | 8212 | slots {'MAT_V01_hull_paint': 8212} |
| sync | vehicles: Dominion Battlecruiser | site synced | - | 1e8199d | - | - |
| v090 | Spear of Orion | published | cfb257f | (next sync) | 7696 | slots {'MAT_V01_hull_paint': 7696} |
| sync | vehicles: Spear of Orion | site synced | - | 88cf6e8 | - | - |
| v087 | Hammerhead Dreadnought | published | 1f73727 | (next sync) | 8124 | slots {'MAT_V01_hull_paint': 8124} |
| sync | vehicles: Hammerhead Dreadnought | site synced | - | 64821a7 | - | - |
| v086 | Ark of Helios | published | 5e150a7 | (next sync) | 7068 | slots {'MAT_V01_hull_paint': 7068} |
| sync | vehicles: Ark of Helios | site synced | - | c31861d | - | - |
| v088 | Shard Carrier | published | 9325dc9 | (next sync) | 8716 | slots {'MAT_V01_hull_paint': 8716} |
| sync | vehicles: Shard Carrier | site synced | - | 48e25d8 | - | - |
| v091 | Titan Fortress Ship | published | 184f518 | (next sync) | 7248 | slots {'MAT_V01_hull_paint': 7248} |
| sync | vehicles: Titan Fortress Ship | site synced | - | b410978 | - | - |
| v035 | Hogback Attack | held back: retry 12-15 pm: straight axis + plan-edge wing cut fixed the banana nose, but engines land under the wing instead of above the rear body and the twin tail fins are lost | - | - | 5256 | - |
| v043 | Cobra Gunship Jet | held back: retry 12-15 pm: straight axis; body still a thin tube, big wing area and intakes lost, smeared texture | - | - | 4474 | - |
| v059 | Saber Wing | held back: retry 12-15 pm: straight axis; tube body twisted, wings thin | - | - | 3434 | - |
| v036 | Skylance VTOL | held back: retry 12-15 pm: lift-fan drum added and body straightened, but the twin canted tail fins are not found (no fin at all) and the nose texture smears | - | - | 4642 | - |
| v089 | Biomech Hive Ship | held back: hull template: organic crescent reads OK from the side but the stern is a boxy stack | - | - | 6084 | - |
| v094 | Obsidian Dagger | held back: hull template: flat dagger delta comes out as a chunky blob; plan is nose-up and plan_rot needs the seg2 path | - | - | 8532 | - |
| v093 | Aegis Command Ship | published | 713284b | (next sync) | 7520 | slots {'MAT_V01_hull_paint': 7520} |
| sync | vehicles: Aegis Command Ship | site synced | - | 8572d3f | - | - |
| v095 | Leviathan Freighter | published | 9ac7266 | (next sync) | 6836 | slots {'MAT_V01_hull_paint': 6836} |
| sync | vehicles: Leviathan Freighter | site synced | - | 6646e94 | - | - |
| v096 | Crystal Cathedral | published | 98f0fb5 | (next sync) | 7412 | slots {'MAT_V01_hull_paint': 7325, 'MAT_V03_emissive': 87} |
| sync | vehicles: Crystal Cathedral | site synced | - | b378b96 | - | - |
| v097 | Ironclad Harbinger | published | d29d7ba | (next sync) | 6898 | slots {'MAT_V01_hull_paint': 6898} |
| sync | vehicles: Ironclad Harbinger | site synced | - | 01a5246 | - | - |
| v099 | Gargantua Siege Ship | published | 55935b2 | (next sync) | 8528 | slots {'MAT_V01_hull_paint': 8412, 'MAT_V03_emissive': 116} |
| sync | vehicles: Gargantua Siege Ship | site synced | - | bf37789 | - | - |
| v100 | Wraithship | published | bcc8a10 | (next sync) | 6196 | slots {'MAT_V01_hull_paint': 6184, 'MAT_V03_emissive': 12} |
| sync | vehicles: Wraithship | site synced | - | 08994a4 | - | - |
| v035 | Hogback Attack | published | 2d2ff06 | (next sync) | 5044 | slots {'MAT_V01_hull_paint': 4983, 'MAT_V02_glass': 61} |
| sync | vehicles: Hogback Attack | site synced | - | a3a1fdd | - | - |
| v036 | Skylance VTOL | published | 312fbb7 | (next sync) | 4686 | slots {'MAT_V01_hull_paint': 4603, 'MAT_V02_glass': 83} |
| sync | vehicles: Skylance VTOL | site synced | - | 48ed948 | - | - |
| v092 | Crimson Corsair Cruiser | held back: hull template retry 12-15 eve: spiky corsair reads as a lumpy box; its plan is a near-square diamond (no turn), spikes lost | - | - | 8440 | - |
| v094 | Obsidian Dagger | held back: hull template retry 12-15 eve: plan + underside now turned nose-left, but the sheet has no true side view (perspective 3/4 in the side cell) so the view split fails | - | - | 8532 | - |
| v098 | Solar Lance Cruiser | held back: hull template: solar sail comes out as one flat slab on top of the hull | - | - | 5736 | - |
| v089 | Biomech Hive Ship | held back: hull template retry 12-15 eve: stern still a boxy stack seen from behind | - | - | 6084 | - |
| v043 | Cobra Gunship Jet | published | 4c18669 | (next sync) | 4066 | slots {'MAT_V01_hull_paint': 3991, 'MAT_V02_glass': 75} |
| sync | vehicles: Cobra Gunship Jet | site synced | - | 7003993 | - | - |
| v059 | Saber Wing | published | fa8da69 | (next sync) | 3244 | slots {'MAT_V01_hull_paint': 3234, 'MAT_V02_glass': 10} |
| sync | vehicles: Saber Wing | site synced | - | 8a928ef | - | - |
| v050 | Marauder Brute | published | c00a967 | (next sync) | 8576 | slots {'MAT_V01_hull_paint': 8576} |
| sync | vehicles: Marauder Brute | site synced | - | 43a56aa | - | - |
| v098 | Solar Lance Cruiser | published | 3716946 | (next sync) | 5608 | slots {'MAT_V01_hull_paint': 5608} |
| sync | vehicles: Solar Lance Cruiser | site synced | - | 90d37c7 | - | - |
| v056 | Twin-Hull Cobra | published | d335b43 | (next sync) | 12064 | slots {'MAT_V01_hull_paint': 12064} |
| sync | vehicles: Twin-Hull Cobra | site synced | - | a0c1d41 | - | - |
| v094 | Obsidian Dagger | published | 4e3e5fa | (next sync) | 3386 | slots {'MAT_V01_hull_paint': 3386} |
| sync | vehicles: Obsidian Dagger | site synced | - | 896e0e6 | - | - |
| v089 | Biomech Hive Ship | published | 4d05bba | (next sync) | 5944 | slots {'MAT_V01_hull_paint': 5925, 'MAT_V03_emissive': 19} |
| sync | vehicles: Biomech Hive Ship | site synced | - | dcc8451 | - | - |
| v092 | Crimson Corsair Cruiser | held back (retry 12-15 late): plan now turned nose-left (plan_rot top cw) and tried on both the hull loft and the new plan slab; still a blunt lumpy block, the spikes and wheeled keel do not survive either template | - | - | 5564 | - |
| v048 | Crab Skirmisher | held back (retry 12-15 late): plan turned nose-left and built as a plan slab with front-view wing droop; manta wings read but the crab claws melt into a fat blobby nose and the texture smears; not FPS-grade | - | - | 6352 | - |
| v051 | Alien Mantis | held back (retry 12-15 late): plan slab builds, but the sheet disagrees with itself: the plan shows a flat diamond wing, the front/side show tall upright scythe wings; front-view droop folds the wings into a V | - | - | 5774 | - |
| v049 | Pylon Wasp | published | 7b070a9 | (next sync) | 6748 | slots {'MAT_V01_hull_paint': 6748} |
| sync | vehicles: Pylon Wasp | site synced | - | 497e4af | - | - |
| v060 | Hive Drone Fighter | published | 91d26ba | (next sync) | 5428 | slots {'MAT_V01_hull_paint': 5416, 'MAT_V03_emissive': 12} |
| sync | vehicles: Hive Drone Fighter | site synced | - | e26e8fb | - | - |
| v092 | Crimson Corsair Cruiser | published | 464bcf7 | (next sync) | 11150 | slots {'MAT_V01_hull_paint': 11150} |
| sync | vehicles: Crimson Corsair Cruiser | site synced | - | 3d49469 | - | - |
| v048 | Crab Skirmisher | published | e1ab70c | (next sync) | 5916 | slots {'MAT_V01_hull_paint': 5916} |
| sync | vehicles: Crab Skirmisher | site synced | - | 3d1dc21 | - | - |
| v051 | Alien Mantis | held back: sheet contradictory: side shows the wings as long blades laid over the body nose-to-tail, plan shows broad flat triangles spanning sideways, front shows tall upright crescents; the upright scythe part carved from front+side (and front+side+plan) gives detached walls/stubs, worse than a usable model | - | - | 3896 | - |
| v063 | Old Gull Trawler | held back: retry 12-15 (boat parts): new raw_views + open_views + rods open the A-frame gantry in the side view, but it stays a solid block across the beam (back-view frame not opened) and the cabin still doubles into two blocks; not FPS-grade. Next step: raw_views on the back view too, so the gantry legs become mirrored rods | - | - | 11426 | - |
| handoff | model work paused 2026-12-15 | final state: 52 published, 48 unpublished; see HANDOFF.md | - | - | - | builder code at rig-motion-lab 2a6853b |
| v026 | Mammoth Van | published | 25771a4 | (next sync) | 35962 | Hugging Face TRELLIS v1 from the side view of the v026 sheet, then pbr.py pipeline; slots MAT_V01_hull_paint, MAT_V02_glass, MAT_V04_rubber_track, MAT_V06_dark_trim |
| sync | vehicles: Mammoth Van | site synced | - | 1c877a9 | - | - |
