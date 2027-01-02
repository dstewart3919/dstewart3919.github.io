# Rules for aircraft and spaceships

Every new or remodelled aircraft or ship follows these, and `src/review/ship_check.cjs` measures what can be measured. **Y** = asked for by the owner; the others were added on his request.

## Must
1. **Idle is still (Y).** A ship is a machine: hull, wings, fins and flaps do not flex, sway, swell or breathe. No sine on anything of the hull. What may move while it waits: fans, rings, radar, turrets, blinking lamps, engine flicker. A hovering ship may drift as a whole, under 0.5 % of its length.
2. **Landing gear works (Y).** Real legs with wheels or pads, wells behind them, doors that open and close, a `Landing Gear` clip. Gear up in every flight clip, down in Idle and Take Off. Folded gear fits its well: check from below.
3. **Thrusters are particles (Y).** Every engine that burns has a `thruster` in `fx.json`, placed inside the nozzle, coloured like its light. The clip's `power` curve drives it: 0 = off, .15 idling, 1 cruise, 2+ boost (knots and embers appear).
4. **Cockpit is glass (Y).** Clear glass (`glassmat`, `ior` 1.25) over a furnished cockpit: seat, panel with lit screens, stick, pilot. Dark glass only for windows of big ships or where nothing can be seen anyway. The canopy opens.
5. **Futuristic or alien: always emissive highlights (Y).** Thin light lines that follow the shape (wing edges, spine, intake lips, fin edges), a lit engine throat, one or two accents. One light colour a ship, plus red and green wing tips. Lines 2 to 5 cm, strength under 3: light, not lamps.
6. **Materials that make it pop (Y).** At least three finishes that read apart: glossy paint, bare metal, dark composite. One strong colour, one neutral, one accent. Material Manager surfaces and real reflections; never one grey over all.

## Shape
7. **Silhouette first.** It must be known by its black outline from the side, from above and three-quarter. If two ships share an outline, change one.
8. **Big, middle, small.** One main mass, a few middle parts, then detail. Detail sits in groups (engine bay, spine, wells, wing roots) with calm areas between; never spread evenly.
9. **Every part has a job.** Intake leads to an engine, vent to a hot part, hinge to a flap, pylon to a load. Nothing floats, nothing is glued on.
10. **True edges.** Doors, flaps and canopy are cut along real lines with a rim and thickness, and there is something behind every opening.
11. **Size shows.** A pilot, hatches of 0.6 m, ladders, bolts of 2 cm. Big ships get small windows and many small plates; small ships get few and large ones. Built in metres.
12. **Symmetric hull, small breaks.** Left and right match (gun, probe, scoop may differ).

## Motion
13. **Stiff hull.** In hard turns and boost the wing tips may give 1 to 2 degrees, no more. Weight shows in how the whole ship leans, not in bending.
14. **Surfaces lead, the ship follows.** Flaps and fins move first, then the roll. Big ships take three times as long as fighters.
15. **Clips:** Idle, Control Check, Canopy, Landing Gear, Weapons Bay (if any), Fire Gun (if any), Take Off, Cruise, Barrel Roll or Evade, Display. Doors before gear, gear before doors shut.
16. **Hits are felt.** Guns shake the hull by millimetres, boost pushes it back, touchdown compresses the legs.

## Finish
17. **Wear where air and heat go.** Soot and burnt metal at nozzles, chips on front edges, streaks along the flow, clean elsewhere.
18. **Decals are ours.** Stripes, numbers without meaning, warning bands. No real insignia, no logos.
19. **Weight.** 40 to 70 thousand triangles a fighter, under 100 thousand a big ship, two lighter copies for distance, one 4K skin, under 30 materials.
20. **Living ships** (biomech) keep organic shapes, but rule 1 holds for them too.

## Steps
1. Read the import or pictures: length, width, height, sections. `src/jets/fighters.py --plan` shows a hull from above and below before anything else is built.
2. Hull from smooth sections (`fighters.py`) or measured and cleaned (`plans.py`), cut lines with `airframe.py`.
3. Assembly: cockpit, wells and gear, bays, gun, intakes with a turning fan, nozzles, light lines (`build_jets.py`, `fighters.py`).
4. Paint on one sheet (`paint.py`); `calm()` keeps grain off upright walls.
5. Look: six angles, close-ups of cockpit, intake, engine from behind, wells from below, each clip.
6. Slim (`src/tripo/slim_one.mjs`), finish (`src/reduce/finish.mjs`), engines in `fx.json`, shelf in `library.js`, picture (`src/nav`).
7. `node src/review/ship_check.cjs <id>` must print `ok`. An older ship with a living Idle: `node src/review/still_idle.mjs <id>.js`.
