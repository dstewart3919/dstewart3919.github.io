# Animation pass: brief

The owner asked: go through every single model again and update the animations of each one. Today almost all weapons share the same three clips with one rigid body, and most vehicles only sway and spin on a turntable. Goal: every model gets REAL moving parts and clips made for what it is. Repo: /home/claude/rig-motion-lab. You own only the models in your list; others work in the same folder.

**Characters:** T-pose rest first (`src/motion/tpose.py`), sculpted stance kept as `Style Pose`, clips from the T-pose. Robots in rigid plates (`plates.py`), then `skin_check.py` on the finished files. Mechs and soldiers carry library guns and swords through sockets (`src/motion/README.md`).

## Do, per model
1. Look at the model (`/tmp/gl/fin/<id>.jpg`, 20 angles) and its parts (`python3 src/review/animate.py <id>`; prints parts, bones, clips and a motion check). Decide what would move on the real or imagined thing.
2. Write `src/review/passes_anim/<id>.py` with the kit `src/review/animate.py` (READ its docstring and code first; it builds on sculpt.py). Worked example: `src/review/passes_anim/w20_sentry45.py`. Start from `Anim('<id>')`.
   - Free the moving parts: `part()` for pieces that come off a surface (with `slice()` for a clean edge), `rig()` when a piece is already separate, `soft()` for flesh, tails, tentacles, cables, wings that bend. Take everything that belongs to a part with it: trims, bolts, glass, lights sitting on it. Look for stragglers.
   - When a part moves it shows what is behind it. Add what must be there (barrel under a slide, magazine body, wheel well, bay behind a gear door, hinge, piston, axle) with box/cyl/lathe/tube on the right bone.
   - Pivots on the real hinge or axle, measured from the geometry.
3. Clips with `play()`. Keep 'Display' (turntable) as it is unless broken; rework or replace the others. 4 to 7 clips besides Display for every model, 'Idle' or a resting clip included for vehicles and creatures. Clip names are plain words in Title Case; keep the good existing names (viewer picks /idle/i as the first clip, engine flames read names or `power`).
4. `check()`, `save()`, render: `NODE_PATH=/opt/npm-tools/node_modules node src/review/shoot.cjs /tmp/an/after <id>[,<id2>] --anim [--only "Fire,Reload"] [--yaw 1.2 --pitch .15 --zoom 1.5 --at x,y,z --from .0 --to .3 --frames 8] [--w 240 --h 180]` writes `<id>_anim.jpg`, one row per clip. LOOK at it, every clip. Use a zoomed close-up for small mechanisms. Fix what is wrong; at most three rounds per model. Batch several ids per call, share a helper per family (`_<group>_*.py`), but look at every model's own shape: no two models should end with the same clip list and motion just because it is easy.

## What good motion is
- Weight and cause: something starts it, it builds up, acts fast, overshoots a little and settles. Heavy things start and stop slowly and dip or lean against the motion; light things snap. Offset the parts: the body leads, tails, antennas, cables and barrels follow a few frames later. Never everything on the same sine, never linear robot moves (unless it is a robot part).
- Idle is alive but quiet: small, layered periods (`noise`, `wave` with whole periods), not a big sway.
- Loops close without a jump or a kink; one-shots start and end in the rest pose (they blend back to Idle).
- Ground: feet, wheels and tracks stay on the ground, no sliding feet (stride length = speed × cycle), nothing goes through the floor. Wheels turn by distance: turns = speed × duration / circumference, a whole number, and `speed=` set to the same m/s (or 0 when the ground should not run). Flying clips lift by moving `root` up (take-off, landing), staying in frame: the camera does not follow, so keep travel within about 0.3 of the model's size, hand-held props within about 0.25.
- No part passes through another. No part floats. Cut faces are never seen as holes.
- `glow=` curves for charge-ups and power-downs, `power=` for engine flames (0 off, 1 normal, 2 full), sounds: shot, boom, zap, clack, servo, jet, engine, thud, charge, horn, hiss, roar, whoosh.

## Ideas by kind
- Props that shoot (fictional display props, looks only): the action that fits the design: slide or bolt cycling with the shot, pump, lever, revolver cylinder turning a chamber per shot, hammer, trigger, rotating barrel cluster that spins up and coasts down, belt or drum turning, breech opening, magazine out and in, cover or loading gate opening, stock or bipod folding, scope caps, launcher tube reload; recoil that fits its weight (`spring`). 'flash' bone: pop it out for one or two frames per shot (see the example), the viewer adds the burst; keep its rest place. Energy ones: coils spinning, vents opening, prongs spreading, core pulsing, overheat and venting. Living ones: breathing, jaws, claws, tentacles, eyes, tail, spines rising, a gulp before the shot, twitching.
- Cars, van: wheels rolling, front wheels steering, body roll and dive on its springs, start-up shake, doors, bonnet, boot opening (with something behind), wipers, lamps by `glow`.
- Tanks: turret traverse, gun elevation and recoil, commander's gun, hatches, road wheels turning, suspension rocking, antenna whip. Tracks: at least make the wheels turn; run the track by moving separate links if the mesh allows.
- Aircraft: control surfaces (ailerons, elevators, rudders, flaps), gear retracting into bays with doors, canopy opening, airbrake, nozzles, bomb-bay or weapon-bay doors, propellers and rotors, tilting nacelles; clips like Idle, Taxi, Take Off, Bank Turn, Barrel Roll, Landing, Preflight Check, Bay Open. Sci-fi craft: folding wings, turning engines, landing legs, hatches, sensors.
- Boats: rocking on water with pitch and roll out of step, radar turning, deck gun aiming, propeller or jets, wake lean in turns, searchlight sweeping.
- Capital ships: slow and huge: turrets tracking and firing in sequence with recoil, radar dishes, hangar or bay doors, reactor ramp-up by `glow` and `power`, antennas, ring or drum sections turning, landing gear. Choose the 2 to 4 clearest systems; long durations (6 to 16 s).
- Animals and people: improve the existing clips (weight shift, spine follow-through, tail and head lag, breathing, blinking if possible, no foot sliding) and add new ones that suit them. Look at walk and run frame by frame.

## Limits
Edit only your `<id>.js` (through the kit) and your own files in `src/review/passes_anim/`. Never touch viewer.js, index.html, lab-*.js, fx.json, sculpt.py, animate.py, shoot.cjs: report bugs and needs in the final message (work around with a subclass in your helper). NEVER loop over other people's scripts or use globs that match them: name your ids one by one. No git commit, checkout, stash, branch, push. No publishing, no subagents. Two cores shared by six people: one render at a time, only the clips you need; kill only by PID. Selections (`sel()`) go stale after add/part/slice/bone work: select again. Triangles at most +4k, file size at most +15 %. Rest pose, scale, names and looks must stay as they are: with no clip playing the model looks the same as before. No logos, no copies of known designs or characters.

## Report
`/tmp/an/reports/<group>.json`: `{"<id>": {"parts": ["..."], "clips": ["..."], "left": ["..."]}}` for EVERY model in your list. Write it as you go. Final message at most 12 lines: counts, weakest models, kit bugs, what you need changed elsewhere.

**Anything that walks upright** starts from `src/motion/` (the test figure's clips solved onto the body), then gets its own clips by hand. Run `python3 src/motion/check.py <id>` before it goes out.
