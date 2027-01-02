# Model review and sculpt pass: brief for each reviewer

Repo: /home/claude/rig-motion-lab. You own only the models in your list. Others are working in the same folder on other models.

## 1. Review
Look at every sheet with Read: `/tmp/rv/sheets/<id>.jpg` (20 angles) and, for anything with legs, arms, wheels or moving parts, `<id>_clips.jpg` (4 clips, 5 frames each). `<id>.json` has triangles, bones, size.
Judge it as a picky art lead would: does it read as the thing it is named, from every angle?
Look for: floating or detached parts, holes, inside-out or missing faces, stretched or smeared texture, pale backdrop bleed, texture seams, black undersides with no detail, lumpy or melted shapes, missing thickness (paper-flat parts), wrong proportions, asymmetry that is not meant, parts through each other, parts through the ground or hovering, blank flat-colour areas, thrusters in the wrong place or firing the wrong way (note these, see 3), clips that tear or bend the mesh, limbs at wrong angles.
Score 1 to 10 (8 = good, ship it). The sheet's yellow labels, the grid floor and a dark right side (away from the sun) are not faults. In the studio the underside gets little light; only call it a fault if it is empty or wrong.

## 2. Sculpt pass
Fix every model that scores under 8, worst first, by editing its current mesh with `src/review/sculpt.py` (read its docstring and method signatures first). Keep what works; this is a pass over the current model, not a new model. Rebuild a part from scratch only when the current one cannot be saved.
Write `src/review/passes/<id>.py`:

    import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review')
    from sculpt import *
    m = Model('<id>')            # always loads the reviewed version from git, so the script can be re-run
    ...
    m.save()                     # writes <id>.js in the repo

`python3 src/review/sculpt.py <id> [rows]` lists its parts. Render again: `NODE_PATH=/opt/npm-tools/node_modules node src/review/shoot.cjs /tmp/rv/after <id>[,<id2>] [--clips]` (about 10 s a model), then LOOK at the new sheet next to the old one. A pass counts only if the new sheet is clearly better. If it is not after three tries, `git show 0269c62:<file> > <file>` to restore that one file, delete the pass script, and say so in the report.
What usually helps most: real silhouette changes (steps, panel breaks, tapered noses, thicker wings with proper leading edges, recessed intakes and nozzles), seated hardware (vents, hatches, pipes, antennae, landing gear, sights, rails, bolts) with `box/cyl/lathe/tube/plate`, `fill_pale` for backdrop bleed, crisper normals, sane roughness and metal values, the same detail on the side nobody photographed. Seat new parts on the hull with `ray()` or `surface()`; nothing may float. Keep parts on the right bone so clips still work.
Budgets: up to about 60k triangles for a vehicle or creature, 30k for a weapon or prop, unless it already has more. File size not more than 1.5x the old one.
Rules: original designs only, no logos, no number plates, no copying of a known game or film design. Weapons are fictional display props: work on looks only. Keep the model's name, scale, forward direction (+Z) and ground contact.

## 3. Limits
Edit only `<id>.js` of your models (through sculpt.py) and your own `src/review/passes/*.py`. Do NOT edit viewer.js, fx.json, sculpt.py, shoot.cjs or anything else: list what you need there in the report. No git commit, checkout, stash, branch or push. No publishing. No further subagents. The machine has two cores: run one render at a time, kill processes only by PID.

## 4. Report
Write `/tmp/rv/reports/<your group>.json`: `{"<id>": {"before": 5, "after": 8, "faults": ["..."], "done": ["..."], "left": ["..."]}, ...}` for EVERY model in your list (unfixed ones: after = before, done = []). Be honest in "left".
Your final message: at most 12 lines: how many reviewed, fixed, restored; the models still weakest; bugs in the tools; lines needed in viewer.js or fx.json.
