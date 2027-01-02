# Rig & Motion Lab

A WebGL2 model viewer with four workspaces: View, Generate, Rig and Motion. It plays each model's animation clips, draws procedural skins in the shader (scales, hull panels, mech paint and wear, glow), and uses PBR normal, roughness/metal and parallax maps. Scenes include forest, golden hour, night, ocean, hangar, flight deck and studio, with a toggle for scattered scene rocks.

Live: https://dstewart3919.github.io/rig-motion-lab/

This repo is the Lab's own home. The live copy is served from the `rig-motion-lab/` folder of [dstewart3919.github.io](https://github.com/dstewart3919/dstewart3919.github.io). To run it locally, serve this folder (for example `python3 -m http.server`) and open `index.html`.

## Files
- `index.html`: layout, styles and all shaders.
- `viewer.js`: renderer, glTF/GLB loader, GPU skinning (bone matrices in a texture), clip player, scenes, scene rocks and the model list.
- `lab-anim.js`: how clips are played: smooth changes, pace, a clip on top of another, springs, look-at, pistons and twist bones (see `src/motion/README.md`).
- `lab-arms.js`: library guns and swords in a character's hands, blade trails, the Gun and Sword lists.
- `lab-fight.js`: the Fight mode: training post, contact, attack buttons.
- `lab-move.js`, `lab-move-data.js`: Steer mode: motion matching, climbing, vaulting and falls from Character Movement Systems, with its motion capture (made by `src/motion/movement/bundle.py`).
- `lab-app.js`, `lab-gen.js`, `lab-mesh.js`, `lab-rig.js`, `lab-motion.js`: the Generate, Rig and Motion workspaces (see `src/LAB-ARCHITECTURE.md`).
- `deck.js`: flight-deck floor maps.
- One `.js` file per model. Each holds a GLB, zlib-compressed and base64-encoded, loaded when the model is first picked.

## Cabins from the VIG system

`src/motion/` carries the test figure's clips to every upright human and robot (soldiers, zombies, mechs): knees always to the front, feet that stay where they stand, a style per kind of body, and checks. New two-legged model: `python3 src/motion/cast.py --as mech <id>`. See `src/motion/README.md`.

`src/vig/` builds a car's interior with the `vig-system` generator, inside the space measured under that car's own canopy, and fits it in place of the old one. The silver supercar was the first; the six tanks, both Apaches and three armed boats have one too (`src/vig/crew.py`), with a clip that opens them up. `src/vehicle/armour.py` gives the sheet-built hulls clean armour or marine paint. Steps and settings: `src/vig/VIG.md`.

## Wheels from the wheel generators

The cars, the van and the light cycle wear wheels made by the two generators `wheel-gen-system-opus` and `wheel-gen-system-fable`, at real tyre sizes.

- `src/wheels/wheels.json`: one entry a wheel: which generator (`by`) and its own settings (`set`), so a build tried in the generator's page can be copied over.
- `src/wheels/gen.cjs <out> [name]`: runs the generator's code in a headless browser, keeps rim, tyre, disc and caliper, and thins about 120,000 triangles to about 14,000. The tread stays as height, normal and colour maps. Needs both repos cloned beside this one, playwright, and three 0.160 and 0.170 (`THREE_DIR`).
- `src/wheels/fit.py <out> [id] [--out dir]`: takes the old wheels off and puts the new ones on: rim, tyre and disc on the wheel's bone, the caliper on the hub bone. The tyre size must land within 3 % of the vehicle's wheel, and the rest is scaled so that it stands on the ground.
- Then `node src/reduce/finish.mjs <id>.js`.
- The silver supercar then gets its rear end and headlamps from `python3 src/vehicle/supercar_ends.py` (it starts from the car as `fit.py` left it, commit 6426199), and is finished again.

| Vehicle | Generator | Front | Rear |
|---|---|---|---|
| hypercar | Opus | 305/35 R20 | 345/30 R20 |
| supercar | Fable | 275/35 R19 | 335/30 R20 |
| tl050 silver supercar | Fable | 305/30 R21 | 355/25 R21 |
| v017 Thunderhawk | Opus | 265/55 R20 | 265/55 R20 |
| v026 Mammoth Van | Opus | 215/65 R16 | 215/65 R16 (drums) |
| tl017 light cycle | Opus | 370/25 R17, hubless | the same |

## Models
Dinosaurs (Tyrannosaurus rex, Stegosaurus), Megalodon, hangar mech, starfighter, armoured trooper, walker, hover car, prototype hypercar, silver supercar, battle tank, six hand props (arming sword, winged rune sword, crystal staff, druid staff, energy rifle, energy sword), a hawk, an uncrewed patrol boat, an armoured patrol boat, the Carapace raider (a biomechanical crescent-wing ship), four sci-fi weapons from four-view sheets (Bio pistol, Magenta cannon, Spine rifle, Claw rifle) and a 30-piece rock set.

Walks in character (zombies, soldiers, test bot): cut from 100STYLE by Ian Mason, CC BY 4.0, https://www.ianxmason.com/100style/, carried over to each body.

Test figure: the X Bot from FX Lab's Cocoon effect, with its built-in clips, the Cocoon dance clips and a hand-keyed Jump. X Bot and its clips are Adobe Mixamo assets (by way of the three.js examples), so Mixamo's terms apply to them, not this repo's licence: they are here to view in the Lab, not to download and reuse on their own.

All models are built by hand in code from reference pictures (for the hawk, two views drawn for it, kept in `src/hawk-reference/`). Image to Statue imprints were used to measure proportions, Rock Smasher supplied the rock shapes (poly-reduced), and Parallax Texture Generator supplied the surface maps (leather, bark, rock, rivets, sci-fi panels and others), applied with parallax.

## Source
`src/` holds the Python scripts that built the models and textures. They ran in Claude's workspace and still use its absolute paths; they need numpy, Pillow, pymeshlab (rocks) and Playwright with Chrome (to drive the three tools headless).

`MODEL-FORMAT.md` sets out the file format, material IDs and texture rules, for other renderers (FX Lab first).

No build step for the viewer itself. The only outside request is Google Fonts.

## Weapons from the weapon sheets
Built in code by `src/build_weapons.py` (per-sheet settings in `src/weapon_specs.py`) against the 4-view weapon sheets (top and side on the left, front and back on the right). Each one is an interpretation of its sheet, not an exact replica: the side view is cut out from the studio background and its outline traced, the top view sets the thickness along the barrel, and the sheet is projected on as the paint (a Projected picture material) with normal and height maps from the Parallax Texture Generator's photo mode, used with parallax, plus a glow map from the lit strips. A muzzle flash is parked inside and shown only during Fire. Clips: Display, Fire, Inspect. The sheets themselves are not in this repo.
- Void Lancer (`w01_voidlancer.js`, from weapon sheet 01, alien rifle)
- Hive Spitter (`w02_hivespitter.js`, from weapon sheet 02, alien shotgun)
- Crimson Thorn (`w03_crimsonthorn.js`, from weapon sheet 03, alien sniper)
- Pearl Weaver (`w04_pearlweaver.js`, from weapon sheet 04, alien SMG)
- Abyss Maw (`w05_abyssmaw.js`, from weapon sheet 05, alien heavy cannon)
- Spore Launcher (`w06_sporelauncher.js`, from weapon sheet 06, alien launcher)
- Ember Fang (`w07_emberfang.js`, from weapon sheet 07, alien pistol)
- Gloam Scythe (`w08_gloamscythe.js`, from weapon sheet 08, alien rifle)
- Frost Siren (`w09_frostsiren.js`, from weapon sheet 09, alien sniper)
- Marrow Burst (`w10_marrowburst.js`, from weapon sheet 10, alien shotgun)
- Nest Warden (`w11_nestwarden.js`, from weapon sheet 11, alien heavy cannon)
- Silk Needle (`w12_silkneedle.js`, from weapon sheet 12, alien SMG)
- Tidecaller (`w13_tidecaller.js`, from weapon sheet 13, alien launcher)
- Breacher 12 (`w15_breacher12.js`, from weapon sheet 15, human shotgun)
- Ranger AR-9 (`w14_rangerar9.js`, from weapon sheet 14, human assault rifle)
- Longwatch (`w16_longwatch.js`, from weapon sheet 16, human sniper)
- Hornet SMG (`w17_hornetsmg.js`, from weapon sheet 17, human SMG)
- Anvil Cannon (`w18_anvilcannon.js`, from weapon sheet 18, human heavy cannon)
- Hammerfall (`w19_hammerfall.js`, from weapon sheet 19, human launcher)
- Sentry .45 (`w20_sentry45.js`, from weapon sheet 20, human pistol)
- Marauder DMR (`w21_marauderdmr.js`, from weapon sheet 21, human rifle)
- Rivet Gun (`w22_rivetgun.js`, from weapon sheet 22, human rifle)
- Grenadier GL (`w23_grenadiergl.js`, from weapon sheet 23, human launcher)
- Vanguard Carbine (`w24_vanguardcarbine.js`, from weapon sheet 24, human carbine)
- Ironclad Auto-Shotgun (`w25_ironcladautoshotgun.js`, from weapon sheet 25, human shotgun)
- Warden Revolver (`w26_wardenrevolver.js`, from weapon sheet 26, human pistol)
- Plasma Rifle PX (`w27_plasmariflepx.js`, from weapon sheet 27, tech rifle)
- Rail Spear (`w28_railspear.js`, from weapon sheet 28, tech sniper)
- Arc Pulse (`w29_arcpulse.js`, from weapon sheet 29, tech SMG)
- Solar Lance (`w30_solarlance.js`, from weapon sheet 30, tech rifle)
- Gauss Breaker (`w31_gaussbreaker.js`, from weapon sheet 31, tech heavy cannon)
- Photon Pistol (`w32_photonpistol.js`, from weapon sheet 32, tech pistol)
- Ion Cutter (`w33_ioncutter.js`, from weapon sheet 33, tech shotgun)
- Nova Launcher (`w34_novalauncher.js`, from weapon sheet 34, tech launcher)
- Singularity Rail (`w35_singularityrail.js`, from weapon sheet 35, tech sniper)
- Tesla Arc (`w36_teslaarc.js`, from weapon sheet 36, tech rifle)
- Cryo Projector (`w37_cryoprojector.js`, from weapon sheet 37, tech heavy cannon)
- Prism Blaster (`w38_prismblaster.js`, from weapon sheet 38, tech pistol)
- Boneripper (`w39_boneripper.js`, from weapon sheet 39, monster rifle)
- Hornspike (`w40_hornspike.js`, from weapon sheet 40, monster sniper)
- Maw Shotgun (`w41_mawshotgun.js`, from weapon sheet 41, monster shotgun)
- Chitin Sting (`w42_chitinsting.js`, from weapon sheet 42, monster SMG)
- Demon Cannon (`w43_demoncannon.js`, from weapon sheet 43, monster heavy cannon)
- Tusk Launcher (`w44_tusklauncher.js`, from weapon sheet 44, monster launcher)
- Wraith Fang (`w45_wraithfang.js`, from weapon sheet 45, monster pistol)
- Gutter Hound (`w46_gutterhound.js`, from weapon sheet 46, monster rifle)
- Widow Kiss (`w47_widowkiss.js`, from weapon sheet 47, monster rifle)
- Rib Cage Auto (`w48_ribcageauto.js`, from weapon sheet 48, monster SMG)
- Kraken Spitter (`w49_krakenspitter.js`, from weapon sheet 49, monster launcher)
- Titan Skull Cannon (`w50_titanskullcannon.js`, from weapon sheet 50, monster heavy cannon)
- Constable Auto (`w51_constableauto.js`, from weapon sheet 51, human pistol)
- Magnum Judge (`w52_magnumjudge.js`, from weapon sheet 52, human pistol)
- Dust Devil Revolver (`w53_dustdevilrevolver.js`, from weapon sheet 53, human pistol)
- Compact Carry (`w54_compactcarry.js`, from weapon sheet 54, human pistol)
- Burst Machine Pistol (`w55_burstmachinepistol.js`, from weapon sheet 55, human machine pistol)
- Duelist Longslide (`w56_duelistlongslide.js`, from weapon sheet 56, human pistol)
- Marshal Single-Action (`w57_marshalsingleaction.js`, from weapon sheet 57, human pistol)
- Tiger Stripe Auto (`w58_tigerstripeauto.js`, from weapon sheet 58, human pistol)
- Hand Cannon .600 (`w59_handcannon600.js`, from weapon sheet 59, human pistol)
- Patrol Revolver (`w60_patrolrevolver.js`, from weapon sheet 60, human pistol)
- Wasteland Zip Pistol (`w61_wastelandzippistol.js`, from weapon sheet 61, human pistol)
- Skirmisher Dual-Stack (`w62_skirmisherdualstack.js`, from weapon sheet 62, human pistol)
- Riot Pump (`w63_riotpump.js`, from weapon sheet 63, human shotgun)
- Coach Gun (`w64_coachgun.js`, from weapon sheet 64, human shotgun)
- Drum Sweeper (`w66_drumsweeper.js`, from weapon sheet 66, human shotgun)
- Bullpup Breacher (`w67_bullpupbreacher.js`, from weapon sheet 67, human shotgun)
- Lever Hunter (`w69_leverhunter.js`, from weapon sheet 69, human shotgun)
- Salvage Scattergun (`w70_salvagescattergun.js`, from weapon sheet 70, human shotgun)
- Tiger Pump (`w71_tigerpump.js`, from weapon sheet 71, human shotgun)
- Quad Barrel Hammer (`w72_quadbarrelhammer.js`, from weapon sheet 72, human shotgun)
- SWAT Auto 12 (`w68_swatauto12.js`, from weapon sheet 68, human shotgun)
- Rotary Shell Slinger (`w73_rotaryshellslinger.js`, from weapon sheet 73, human shotgun)
- Trench Sweeper (`w74_trenchsweeper.js`, from weapon sheet 74, human shotgun)
- Whirlwind Minigun (`w75_whirlwindminigun.js`, from weapon sheet 75, human minigun)
- Vulcan Compact (`w76_vulcancompact.js`, from weapon sheet 76, human minigun)
- Pintle Heavy MG (`w77_pintleheavymg.js`, from weapon sheet 77, human heavy machine gun)
- Tripod Gatling (`w78_tripodgatling.js`, from weapon sheet 78, human minigun)
- Scrap Chain Gun (`w79_scrapchaingun.js`, from weapon sheet 79, human minigun)
- Support Squad Gun (`w80_supportsquadgun.js`, from weapon sheet 80, human light machine gun)
- Bunker Buster HMG (`w81_bunkerbusterhmg.js`, from weapon sheet 81, human heavy machine gun)
- Riot Rotary (`w82_riotrotary.js`, from weapon sheet 82, human minigun)
- Alley SMG (`w83_alleysmg.js`, from weapon sheet 83, human SMG)
- Courier PDW (`w84_courierpdw.js`, from weapon sheet 84, human PDW)
- Mob Drum SMG (`w85_mobdrumsmg.js`, from weapon sheet 85, human SMG)
- Raven Suppressed SMG (`w86_ravensuppressedsmg.js`, from weapon sheet 86, human SMG)
- Duster SMG (`w87_dustersmg.js`, from weapon sheet 87, human SMG)
- Hawkeye Micro SMG (`w88_hawkeyemicrosmg.js`, from weapon sheet 88, human SMG)
- Urban Cobra PDW (`w89_urbancobrapdw.js`, from weapon sheet 89, human PDW)
- Fieldmaster Trench SMG (`w90_fieldmastertrenchsmg.js`, from weapon sheet 90, human SMG)
- Sentinel Battle Rifle (`w91_sentinelbattlerifle.js`, from weapon sheet 91, human battle rifle)
- Skyfall Carbine (`w92_skyfallcarbine.js`, from weapon sheet 92, human carbine)
- Tank Hunter AT Launcher (`w93_tankhunteratlauncher.js`, from weapon sheet 93, human launcher)
- Pyre Flamethrower (`w94_pyreflamethrower.js`, from weapon sheet 94, human flamethrower)
- Thumper Grenade Launcher (`w96_thumpergrenadelauncher.js`, from weapon sheet 96, human grenade launcher)
- Boomstick DMR (`w97_boomstickdmr.js`, from weapon sheet 97, human DMR)
- Hex Pump Launcher (`w98_hexpumplauncher.js`, from weapon sheet 98, human grenade launcher)
- Hunter Longshot (`w99_hunterlongshot.js`, from weapon sheet 99, human rifle)
- Pioneer Longgun (`w100_pioneerlonggun.js`, from weapon sheet 100, human rifle)
