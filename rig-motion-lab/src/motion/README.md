# Motion: one source for everything that walks upright

The test figure (X Bot, `xbot.js`) has 19 clips. This tool solves them onto any two-legged rig of the Lab: soldiers, zombies, robots, mechs.

    python3 src/motion/cast.py                       # all 17 figures, writes the .js files
    python3 src/motion/cast.py trooper --out /tmp/x  # one, somewhere else
    python3 src/motion/cast.py --as mech tl0xx_new   # a new figure: soldier, robot, undead, mech, titan; its own other clips stay
    python3 src/motion/check.py [ids]                # the checks alone

Then: `python3 src/pack_bin.py <out> --light <ids>` for the playable copy, `src/nav/thumbs.cjs` for the pictures.

## Rule: everything stands on a T-pose (`tpose.py`)
**Every character rests in a T-pose (four legs: standing square), and all its clips are made from there. The stance it was sculpted in stays as the clip `Style Pose`.** Asked for by the owner.

    from tpose import tee;  tee(m)          # cast.py, winged.py and beast.py do this first, by themselves

- Only the skeleton rests in the T-pose. The skin stays bound to the sculpt (`skin.extras.bound = 'sculpt'`), so every clip bends it once, from its best shape, and Style Pose is the sculpt itself. Binding the skin in the T-pose bends it twice: joints tore, 2 to 10 times more stretched triangles. `Anim` lays the skin in the T-pose for the tools on loading and puts it back on saving.
- **Machines are plates (`plates.py`):** every triangle of a scanned robot follows exactly one bone; borders run along panel grooves (minimum cut), cuts are closed with a dark socket that goes inwards, with a ball in the joint and a rod through the limb. Nothing on a robot stretches.
- **Flesh (`relax`):** the change from one bone to the next is spread over more skin. `heal` closes an opening left where a limb was parted from the body.
- `JOINTS` moves joints that were rigged beside the limb. Look for that first when an arm tears: compare the joint with the middle of its skin.
- Order: joints, plates or relax, T-pose, clips, `finish.mjs`, **`skin_check.py <ids>`**, `texts.py <ids>` (model texts from the files).
- Not done: `xbot` (its mesh is not ours to change, and it rests in a T already), `rex` and `stegosaurus` (built square), the celestial wolf (floats), statues.

## Why not copy the joint turns (src/tripo/retarget.py)
Copied turns keep nothing in place: with other leg lengths feet slide or sink, and a rig whose knee rests dead straight, or a hair past straight, can bend the wrong way. That is what the dark winged mech did in every clip.

## What it does instead (`motion.py`)
- **Trunk, head:** world-space turns away from rest, scaled by the style.
- **Arms:** each bone gets the source's direction and hinge, so arms that rest hanging or straight out both land right. `own` keeps part of the body's own arm pose (armour, blades, a hunch); it is ignored when the rest pose is a T.
- **Legs:** from the foot up. Ankle path scaled by leg length, then the knee, always to the front of the leg.
- **Feet:** the lowest points of the real mesh stand on the floor. While a foot stands, its ball stays in one place, or runs evenly at the ground speed that is written to the clip (`speed`).
- **Wings:** follow the chest late and damped (`Body.trail`).
- **Dances:** `best_loop` finds the piece whose two ends are most alike, `piece` closes it.
- **Old clips:** `Body.redo(name)` keeps everything above the hips and solves only the legs again. `cast.py` does this by itself for clips that fail the check.

`Style` has one number per trait (tempo, hips, swing, stance, lift, lean, weight, posture, tilt, pitch ...); the comment above it explains each. The styles in use, and the per-model exceptions (`TWEAK`), are in `cast.py`.

## Checks (`check.py`)
Knee or elbow to the wrong side, foot through the floor, a loop that jumps: wrong (exit code 1). Sliding feet: a note (fast spins in a dance slide in the source too). Before this pass 17 clips failed, now one does: the walker's Collapse, 3.5 cm of boot in the floor while he lies down.

## Does the skin hold? (`skin_check.py`)
    python3 src/motion/skin_check.py [ids] [--clips]
`check.py` looks at bones and feet only. This one measures the skin in every clip with the page's own bending: robots must have no stretched triangle, flesh at most 1.2 % in a clip. **Always run it on the finished files, and look at close-ups of bent joints, not only at small strips.**

## Weapons in hand (`lab-arms.js`)
**Mechs and soldiers carry the library's own guns, never a made-up one.** Asked for by the owner.
- A bone with `extras.socket = {kind: 'gun' | 'sword', model, dir, up, size}` is a place for a library model. `winged.py` holds who carries what (`GUN`, `SWORD`). The weapon keeps its materials, light and clips, and plays its Fire when the muzzle flashes; `muzzle` moves to the real muzzle.
- New gun: grip and muzzle in `GUNS` of `lab-arms.js`. New sword: hilt and length in `SWORDS`.
- Gun and Sword lists under Animate, Live. "From a file (.glb)" puts any sword in the hand: hilt down, blade up, one mesh is enough. **That is the way in for the procedural sword tool.**

## Sword fighting (`sword.py`)
`Fight(Act)`: say where the hilt is and where the blade points (`blade`), how the ground is covered (`dash`), where feet land (`steps`, `home`), two hands (`two`), turns (`spin`). The arms, the turn of the trunk and the wrist are solved from the blade.
Clips on all eight mechs: Draw Sword, Sword Ready, Quick Combo, Rush Combo (7 cuts), Spin Combo, Dash Slash, Launcher Slam, Thrust Flurry, Parry Counter, Finisher, Sheathe Sword. Each starts and ends in Sword Ready, so they chain. tl003 fights with a blade on each arm.
Clip extras: `run` [[time, m/s]] moves the ground in a dash, `sounds` [[time, kind]].
Known: on `mech` and tl002 a toe is up to 1.5 % of the height (3 % in tl002's Front Kick) in the floor for a frame in the fastest dashes.

## Living bodies (`anatomy.py`)
Soldiers, zombies, werewolves, rex, stego, the celestial wolf. Runs by itself inside `cast.py` / `beast.py` (`python3 src/motion/anatomy.py rex stego tl018_celestial_wolf_purple` for the three with clips of their own). All are built from commit 1bb3537 (the gray werewolf from 80d7b8e), so a pass can be run again.
- **Joints:** two more in the back (`spine0`, `ribs`), collarbones, toes, fingers in two pairs plus thumb on the sculpted hand (`grip.L/R`, .3 = as sculpted), a jaw where the mouth is open (`JAW`), eyelids (`LID`).
- **Halves:** `half.arm`, `half.thigh` take half the turn of a shoulder or hip, so the skin keeps its volume.
- **Flesh:** small bones in the skin with a rule and no keys: `bulge` (muscle), `jig` (weight on a spring), `breath`, `swing` (shoulder blade), `blink`. Played in `lab-anim.js`; the switch is **Living body**. The dead do not breathe: they twitch.
- The sculpt itself never changes: Style Pose is bound again with the new joints.
- A joint beside the limb makes a leg fold: `JOINTS` in `tpose.py`, then `reseat` shares the skin out again (gray werewolf, left knee).

## Movements that go somewhere (`captured.py`)
Sprint Start, Hard Stop, Cut and Return, Turn Around, Take a Knee, Duck Walk, Stumble, Hurdle, Roll, Get Up. Solved where the body really goes, so feet stand; then the path is written to the clip as `run` (ahead) and `side`, and the ground moves instead.
- `ajian.npz`: **Ajian Motion 6.5**, MIT (licence in `ajian.LICENSE`), movement only. Its character (AC02) is not free: never use it. 200 clips to pick from; add a row to `AJIAN`, then `--keep <folder>`.
- `movement/motion-data.js`: CMU capture (mocap.cs.cmu.edu, NSF EIA-0196217), BVH conversion by Bruce Hahne.
- `sources.py` reads VRM bone names now, so any BVH of Ajian Motion works with `--on`.

## Steer (`lab-move.js`, made by `movement/bundle.py`)
Animate, Live, **Steer**: stick, Jump, Shove, Course. `movement/` holds the user's **Character Movement Systems** as it is (github.com/dstewart3919/character-movement-systems): motion matching, climbing, vaulting, stair offset, falling, getting up. `drive.js` puts any upright character on it, at its own size, and steers beasts on their own gaits with a bending spine. Edit `drive.js`, run `bundle.py`; never edit `lab-move.js`. The capture (`lab-move-data.js`, 1.2 MB) loads on first use.

## Hands, toes, shoulders (`limbs.py`)
Runs right after the T-pose, for the eight mechs.
- **Hands are built, not scanned:** palm, back plate, four fingers of three joints, a thumb of two, in the mech's colours (`HAND`: where it starts, size, colours, which triangles of the scan's hand go). tl003 keeps its arm guns.
- **Curl is one number:** a clip moves only node `grip.L` / `grip.R` (translation = fingers, trigger finger, thumb; 0 open, 1 fist). Every finger joint has `extras.drive` type `curl` and follows by itself (`lab-anim.js`). One small track instead of fourteen.
- **The grip fits:** `grip.extras.fit` says how far each group may close round a hilt of a given radius. `lab-arms.js` measures the hilt and stops the fingers there, so any sword works, the sword tool's too.
- **Toes** bend at the ball of the foot, **collarbones** (`clav.L/R`) bring the shoulder forward and up with the arm.
- **Limits:** wrist 62 degrees (80 on a gun), at most 70 of twist in the wrist (the forearm takes the rest), heel 44, fingers and thumb as in `DEG`.

## What makes a blow (`sword.py`, `melee.py`)
- From the ground up: hips turn 0.10 s ahead of the hand, the chest 0.05 s; the collarbone and arm follow; the blade lags and snaps through just before contact. The back heel rises and pushes, steps land heel first.
- `hits` are found from the weapon's own speed and reach; `retime` bends the clip's clock round each: gathers, goes through fast, stays a moment.
- Both hands on a hilt or a rifle are solved to the fist itself (`Act.reach`), not to the wrist.
- Without a weapon (`melee.py`): Fists Ready, Punch Combo, Front Kick, Roundhouse Kick, Knee Strike, Leg Sweep, Block, Grab Throw.
- Clip extras: `fight`, `hits` [[time, power, ahead, up]], `grab` [from, to], `block` [times], `past`.

## Fighting in the page (`lab-fight.js`)
Animate, Live, **Fight**: a training post (built in code) stands where each blow lands, leans, spins, is thrown and hits back at a block. Contact stops the clip for a moment, with sparks, a camera jolt and a sound (no jolt or stop with reduced motion). Light goes one cut further with every tap; Heavy, Kick, Block and Throw wait for the next moment the running move may be left. Keys J K L U I. New fighters need nothing but clips with `fight` and `hits`.

## Mechs (`wings.py`, `act.py`, `winged.py`)
    python3 src/motion/winged.py [ids] [--out folder]      # all eight mechs; starts from commits 19ff0e8 and 80d7b8e, so it can run again at any time

- **Rig (`wings.py`):** every feather is cut from the one-piece scan along its own base, closed on both sides, and gets a bone under a shoulder bone (`wing.L`, `feather1.L` ...) with a hub over the joint. `WING` holds base and tip of each feather (back view, metres), its folded and its spread angle; depth is read off the mesh. Loose bits go to the piece they are joined to; what was not wing goes back to its neighbours.
- **Posing:** four curves move a whole wing: `fan` (-1 folded, 0 as sculpted, 1 spread), `lift`, `sweep`, `pitch`, plus a `ripple` passed from feather to feather. `REST`, `OPEN`, `SWEPT` in `winged.py` are the three states per mech.
- **Clips by hand (`act.py`):** say where hips, chest, head, hands and feet go; legs are solved on the ground or posed in the air. Every clip starts and ends in the Idle stance, or in the hover.
- **Weapons (`winged.py`):** a library rifle that moves from its rack on the back to the hand, guns built into the arm, shoulder cannons on a hinge. Each muzzle has a `flash` bone (burst, `lab-fx.js` takes any number: flash, flash2 ...) and a `bolt` that flies out. `fxColor` in `viewer.js` colours the burst.
- **New winged model:** add it to `WING` and the three states, then run.

## Played live (`lab-anim.js`)
What the viewer does with clips; pure pose arithmetic, tested without drawing. Switches under Animate, Live.
- **Smooth changes:** the old movement coasts on and slows down while the new one fades in, so a run that stops does not jerk (sudden changes of joint speed 4 to 6 times smaller leaving a run than with the old fade). Alike poses change in 0.16 s, a body on the floor gets up to 0.8 s. Walk to Run keeps the same foot down (`gait`: when is the left foot ahead, found in every looping clip with a `speed`).
- **Pace:** Idle, Walk or Shamble, Trot, Run mixed by speed, footsteps in step; what is left of the speed goes half into quicker, half into longer steps (legs solved again).
- **Play on top:** a clip over the upper body of an upright, the head, neck and guns of a beast, or only the parts it moves on a vehicle. The chest keeps the aim of its own clip while the hips run; lying in the air the arms aim instead. Wings and tails stay with the clip below.
- **Springs:** `wing.`, `feather`, `tail`, `aerial`, `whip`, `antenna` (also ear, cape, cable, strap, hair on walkers) lag and settle. Nothing else flexes: ships and vehicles stay rigid.
- **Look at me, Tap to push.**
- **Parts that follow by rule:** node `extras.drive`: `{type: 'aim', at: node}` (pistons), `{type: 'twist', from: 'hand.L', share: .85}` (forearms). No keys needed.
- A file with unknown bone names is read from its shape, so Pace, On top and the rest work there too.

## Soft bodies (`soft.py`)
Twist bone in each forearm and dual-quaternion bending (`skin.extras.soft`, 0..1, in the vertex shader). People, zombies, werewolves, the celestial wolf, rex and stego. Machines: never.

## Four legs (`beast.py`)
    python3 src/motion/beast.py [ids] [--only Walk,Run] [--check]
Walk, Trot, Run, Stalk from footfall times and weight (see its first lines), and Idle, Sniff, Shake Off, Roar, Howl, Bite, Swipe, Pounce, Sit with the same leg solver. Add a new beast to `CAST`.

## Pistons (`rams.py`)
`ram(m, name, partA, pinA, partB, pinB)`: barrel and rod that always point at each other; `span` tells whether the rod stays in over every clip. In use on the walking mech.

## Motion from outside (`sources.py`)
    python3 src/motion/sources.py clip.npz --on tl048_soldier_olive_green --style soldier --name "Kick" [--loop] [--cut 1.2,4]
Kimodo `.npz` as it comes out of `kimodo_gen` (SOMA, 77 joints), any `.bvh` (Kimodo, CMU, BONES-SEED ...), `.glb` skeletons. `--loop` puts a walk on a treadmill and cuts the best repeating piece. Tested with 100STYLE, CMU 02_01 and a file built to Kimodo's documented layout (no Kimodo output was at hand).
`styles.npz`: 14 walks cut from **100STYLE, Ian Mason, CC BY 4.0** (https://www.ianxmason.com/100style/); `cast.py --real` puts them on the zombies, soldiers and the test bot. The credit stays in the clip (`source`) and in the model's text. The ground speed comes with each walk; a dragged foot is down but not counted as standing.

## Automatic rigs (`rig_names.py`)
    python3 src/motion/rig_names.py rigged.glb
UniRig, SkinTokens and Tripo call bones bone_0, bone_1 ...; this names them from their places. Checked on 15 Lab rigs with the names taken away: every main joint right on all but two (`mech`, `rex`: one spine joint and a neck joint shifted by one).

## After a run with `--out`
Files written with `--out` have no distance copies yet: copy them in, then `node src/reduce/finish.mjs <ids>`. Without `--out` that happens by itself.

## Arms grown into the body (`reskin.py`)
One-piece scans with hanging arms had trunk points that followed the arm, so the jacket tore when the arm lifted. Those points go back to the trunk, the bridge is cut, and the openings are sewn.

## Rights
100STYLE walks: CC BY 4.0, credit Ian Mason wherever they are shown. Ajian Motion clips: MIT, keep `ajian.LICENSE`. CMU capture: name mocap.cs.cmu.edu. X Bot and its clips are Mixamo assets: for use inside the site, not as loose files. The figure's mesh is never changed.
