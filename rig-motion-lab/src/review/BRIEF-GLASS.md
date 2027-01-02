# Glass and glow pass: brief

The owner wants more real glass and more emissive light across all models. Repo: /home/claude/rig-motion-lab. You own only the models in your list; others work in the same folder.

## Do
1. Look at each model's current sheet: `/tmp/rv/final/<id>.jpg` (20 angles; read it). Its parts: `python3 src/review/sculpt.py` shows the REVIEWED base for `Model(id)`; you must load `Model(id, base=GLASSBASE)` and call `.info()`.
2. Decide where glass and light BELONG on this thing, then add them with the kit in `src/review/sculpt.py` (read the section "glass and light", plus the docstring): `lens`, `window`, `lightbar`, `vial`, `glassmat`, `lightmat`, `reassign` (turns existing faces into glass or light), `glow_from_paint` (makes painted lights on the skin emit), `lathe`/`box`/`plate` with `mat=m.glassmat(...)`. Materials come from the owner's Material Manager library: `python3 src/review/sculpt.py --lib glass` (also gem, car, tank, fx, plastic, liquid, special). A sample of the kit's look: `/tmp/gl/v.jpg`.
3. Script per model: `src/review/passes_glass/<id>.py`:

       import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review')
       from sculpt import *
       m = Model('<id>', base=GLASSBASE)
       ...
       m.save()

4. Render: `NODE_PATH=/opt/npm-tools/node_modules node src/review/shoot.cjs /tmp/gl/after <id>[,<id2>]` and, for lights, the same with `--env night` (writes `<id>_night.jpg`). LOOK at both. Batch several ids per call; to save effort paste the tiles you need of several models into one picture. Keep a change only if it is clearly better; try at most three times, then leave the model at GLASSBASE (`git show 7f6608c:<file> > <file>`, delete the script) and say so.

## Taste
- Placement comes first. Seat every part with `ray()` / `surface()` on the real surface, right size for the object, right bone, both sides where symmetric. Nothing floats, nothing sinks out of sight, nothing blocks an opening.
- Real things: canopies you can see through with a dark cockpit, seat, panel and a few small lit instruments inside; car and van windows with a visible interior; head, tail, brake and indicator lamps; tank periscopes, sights, headlamps; boat cabin windows, navigation lights (red port = model's left +X, green starboard, white stern), searchlight, screens glowing inside; aircraft navigation lights (same sides), strobe (`light=dict(mode='strobe', rate=.8)`), landing light, formation strips, afterburner core.
- Sci-fi and alien: glowing vents, energy cells as vials, reactor windows, veins and eyes that glow (`glow_from_paint`), crystal parts as solid gem glass, breathing light (`mode='breathe', rate=.35, amt=.5`). Capital ships: rows of small lit windows in warm white with some dark, a glazed bridge, running lights. Keep each design's own light colour: one main colour, at most one accent.
- Realistic props: restraint. Coated optic glass front and rear (`lens` with a violet, green or amber `coat`), an illuminated dot inside a reflex sight, small tritium dots on iron sights, a lit weapon light or indicator where the model already has the housing. Do not bolt sci-fi lights on an old wooden design: there, a glass-lensed sight dot, a glass bead sight or a gem or bone inlay is plenty, or nothing if nothing belongs; say "nothing belongs" in the report.
- Animals and people: wet glass corneas over the eyes, visor glass, goggles, small device lights.
- Strengths: indicators 1.5 to 2.5, panels and windows 0.8 to 1.6, tubes and strips 2 to 3, engines 4 to 6. In daylight the light must keep its colour and not burn to a white blob; at night it must read without drowning the shape. Lit area is a few percent of the model, not all of it. Existing painted emissive maps that already look right stay.
- Remove old fake glass (grey opaque panels, painted panes) when real glass replaces it: `reassign` or `delete`.
- Triangles: at most +4k for a prop, +8k for a vehicle. File size +20 % at most.
Weapons are fictional display props: looks only. No logos, no plates, no copies of known designs. Keep names, scale, bones, clips, ground contact.

## Limits
Edit only your `<id>.js` (through sculpt.py) and your own `src/review/passes_glass/*` files (shared helpers: name them `_<group>_*.py`). Never touch viewer.js, index.html, lab-*.js, fx.json, sculpt.py, shoot.cjs: report what you need. NEVER loop over other people's scripts or use globs that match them: name your ids one by one. No git commit, checkout, stash, branch, push. No publishing, no subagents. Two cores: one render at a time; kill only by PID. `sel()` masks go stale after `add` parts: make them again. `add` needs a real bone name: check `m.bones`.

## Report
`/tmp/gl/reports/<group>.json`: `{"<id>": {"glass": ["..."], "light": ["..."], "left": ["..."]}}` for EVERY model in your list (empty lists plus a reason in "left" if nothing was added). Final message: at most 10 lines: counts, weakest, bugs, what you need changed elsewhere.
