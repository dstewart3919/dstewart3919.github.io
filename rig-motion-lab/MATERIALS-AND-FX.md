# Materials and effects (2026-12-15)

## Material system (`lab-materials.js`)
- **Presets:** glass, tinted glass, sheet glass (keeps colours), mirror, chrome, silver, gold, copper, brass, bronze, aluminium, brushed steel, plus four finishes that keep the model's colours: reflective, plastic, rubber, glow.
  - Metals use measured linear reflectance (F0). The viewer's probe reflections and GGX highlights do the rest.
- **How a material gets its preset** (first match wins):
  1. The user's pick in Maps > Materials.
  2. The model entry: `mats: { 'Material name': 'gold' }`.
  3. glTF `extras.preset`, or `extras.reflect` set to Mirror or Chrome.
  4. The material name. Names containing glass, canopy, windscreen, window, visor or lens become glass. Chrome, mirror, gold, silver, copper, brass and bronze map to those metals.
- **Sidecars** (`<id>.materials.json` from the remodel and vehicle pipelines):
  - Each slot with an emissive strength above 0 gets `textures/<id>/emissive.webp` × factor × strength.
  - Height and normal maps fill in only when the GLB lacks them.
  - `*_glass` slots become sheet glass.
- **Glow fallback:** a model whose description names a glow but has no emissive map anywhere gets one cut from its colour map. White glows take near-white texels; coloured glows take bright texels of the named hue.
- **Glow slider:** Maps > Glow scales every emissive.
- **Parallax:** any material with a height map uses parallax occlusion. Glass, mirror and chrome switch it off.

## Effects (`lab-fx.js`)
- **Particles:** stateless, like the FX Lab engine's weather and waterfall particles.
  - Each particle is worked out from its number, a seed and the time, so effects scrub with the timeline.
  - One instanced, depth-sorted draw. Premultiplied alpha: glow particles add light, smoke covers.
  - The three.quarks port in FX Lab (MIT) is not used.
- **Emitter types:**
  - `thruster`: a hot core and a flame cone. Brighter during Cruise, Launch, Drive, Climb, Soar and Bank clips; dimmer in Park and Brake.
  - `smoke`: rising puffs.
  - `muzzle`: a burst of flash, sparks and smoke.
- **Where emitters come from:**
  - The model entry's `fx: [...]`, or `fx.json` for the pipeline-built vehicles.
  - Automatic muzzle bursts on any model with a `flash` bone (or several: `flash`, `flash2`, ...) (all 104 weapons and the tank), fired when the bone pops out during a clip.
  - The burst colour comes from `fxColor` or from the glow named in the description; otherwise gunfire orange.
- **fx.json:** made by `src/find_thrusters.py`, which finds nozzles from engine glow painted in each vehicle's colour atlas on rear-facing faces.
  - Detected on 16 flying vehicles. The rest have no painted glow at their sterns.
  - These vehicles face −Z or +Z depending on the model. The script picks the end with more glow.
- **Hand-placed emitters:** Carapace raider (6 thrusters), fighter (`nozzle.L` and `nozzle.R` bones), hover car (`flame.*` bones).

## Research notes: what helps an LLM build better models
- **Closed-loop refinement with measurable geometric feedback beats one-pass generation.**
  - Render, compare with the references by number, fix the code, repeat.
  - One paper reports Chamfer distance falling from 28.37 to 0.74 with this loop (arXiv 2603.26512).
  - VISTA-CAD (arXiv 2612.02631) adds a deterministic image-space test against the reference views.
- **Fix the blueprint before writing code.** Part list, envelopes and interfaces first, then code (arXiv 2605.17448). The specs in `hand.py` and `vspecs` are already this; making them mandatory for every sheet is the step up.
- **Step-wise visual feedback.** Keep renders of intermediate stages, not only the final model, so a wrong early part is caught (Seek-CAD, arXiv 2505.17702).
- **Multi-agent plan → write → debug → refine with an API knowledge base** (LL3M, arXiv 2508.08228). For us: per-part templates and reusable helpers rather than one-off scripts.
- **Proposed next step:** a silhouette score per view (IoU of the Lab's orthographic render against the sheet's cut-out, per view). Run it on every model, sort, and remodel from the worst up; keep a change only if the score rises.
