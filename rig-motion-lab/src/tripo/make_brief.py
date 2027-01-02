"""One line in, everything to start a model out: Grok prompts, Tripo steps and a spec. Plain Python.

    python3 src/tripo/make_brief.py "scout robot, 2.4 m tall, cyan glowing visor" [--id r01_scout] [--kind mech] [--out briefs]

Writes <out>/<id>/brief.md (the Grok prompts to copy, the Tripo settings, the commands) and <out>/<id>/spec.json
(template, size, "turn": "auto", references front.png and side.png, glow, fx for flying things).
The kind is read from the words (robot, mech, car, tank, ship, jet, dragon, dog, person ...) unless --kind is given.
"""
import os, re, sys, json, argparse

KINDS = {
    'mech': (['mech', 'robot', 'android', 'droid', 'golem', 'exosuit', 'bot'], 'mech', 'height'),
    'vehicle': (['car', 'truck', 'van', 'buggy', 'jeep', 'tank', 'apc', 'rover', 'bike', 'motorcycle'], 'vehicle4', 'length'),
    'flyer': (['ship', 'jet', 'plane', 'fighter', 'drone', 'shuttle', 'spaceship', 'aircraft', 'gunship', 'dropship'], None, 'length'),
    'quadruped': (['dog', 'wolf', 'cat', 'horse', 'lion', 'tiger', 'bear', 'deer', 'beast', 'quadruped', 'hound', 'raptor'], 'quadruped', 'length'),
    'biped': (['person', 'man', 'woman', 'soldier', 'knight', 'zombie', 'alien', 'humanoid', 'character', 'warrior', 'pilot', 'girl', 'boy'], 'biped', 'height'),
    'prop': (['crate', 'barrel', 'rock', 'gun', 'rifle', 'pistol', 'sword', 'chest', 'lamp', 'prop'], None, 'length'),
}
DEFAULT_SIZE = {'mech': 3.0, 'vehicle': 4.5, 'flyer': 12.0, 'quadruped': 2.0, 'biped': 1.8, 'prop': 1.0}

ap = argparse.ArgumentParser()
ap.add_argument('idea')
ap.add_argument('--id')
ap.add_argument('--kind', choices=list(KINDS))
ap.add_argument('--out', default='briefs')
ap.add_argument('--style', default='detailed sci-fi game asset, realistic PBR materials')
A = ap.parse_args()

idea = A.idea.strip()
low = idea.lower()
kind = A.kind or next((k for k, (words, _, _) in KINDS.items() if any(re.search(r'\b' + w + r's?\b', low) for w in words)), 'prop')
template, axis = KINDS[kind][1], KINDS[kind][2]
m = re.search(r'(\d+(?:\.\d+)?)\s*(m|metres|meters|ft|feet)\b', low)
metres = (float(m.group(1)) * (0.3048 if m and m.group(2) in ('ft', 'feet') else 1)) if m else DEFAULT_SIZE[kind]
for w, ax in (('tall', 'height'), ('high', 'height'), ('long', 'length'), ('wide', 'width')):
    if m and re.search(re.escape(m.group(0)) + r'\s*' + w, low):
        axis = ax
glow = re.findall(r'(?:glowing|glow|neon|lit|emissive)\s+([a-z ]{2,30}?)(?:,|$| and )', low) + \
       re.findall(r'([a-z]+)\s+(?:glow|lights?)\b', low)
words = [w for w in re.sub(r'[^a-z ]', ' ', low).split() if w not in ('a', 'an', 'the', 'with', 'and', 'm', 'tall', 'long', 'ft')]
mid = A.id or 'm_' + '_'.join(words[:3])[:30]
name = idea.split(',')[0].strip().title()
d = os.path.join(A.out, mid)
os.makedirs(d, exist_ok=True)

spec = {'id': mid, 'name': name, 'size': {'axis': axis, 'metres': round(metres, 3)}, 'turn': 'auto',
        'reference': {'front': 'front.png', 'side': 'side.png'}, 'about': f'{name}: {idea}.'}
if template:
    spec['template'] = template
if kind == 'flyer':
    spec.update({'kind': 'rigid', 'origin': 'centre', 'fx': 'auto', 'parts': [], 'bones': [{'name': 'root', 'head': [0, 0, 0]}]})
if kind == 'prop':
    spec.update({'kind': 'rigid', 'parts': [], 'retopo': {'mode': 'decimate', 'faces': 6000}})
if kind in ('biped', 'quadruped'):
    spec['retarget'] = {'from': 'xbot', 'clips': ['Idle', 'Walk', 'Run']} if kind == 'biped' else None
    spec = {k: v for k, v in spec.items() if v is not None}
if glow:
    spec['glow'] = {'strength': 2.5}
# Material Manager suggestions from the words (rusty, olive armour, scales ...): put one on a part as its "material"
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'materials'))
import find as matfind  # noqa: E402
SKIP = {'robot', 'mech', 'car', 'truck', 'ship', 'tall', 'long', 'with', 'glowing', 'glow', 'scout', 'patrol', 'space', 'fighter'}
base_words = re.sub(r'(?:glowing|neon|lit)\s+[a-z ]+?(?:,|$| and )|[a-z]+\s+(?:glow|lights?)\b', ' ', low)   # glow colours are not materials
mat_words = ' '.join(w for w in re.findall(r'[a-z]+', base_words) if w not in SKIP)
sugg = matfind.find(mat_words, 5, textured=True) if mat_words.strip() else []
if sugg:
    spec['_material_suggestions'] = [f"{m['id']} ({m['name']})" for m in sugg]
json.dump(spec, open(os.path.join(d, 'spec.json'), 'w'), indent=1)

pose = ''
if kind == 'biped':
    pose = ' Standing in a T-pose: arms straight out to the sides, palms down, legs slightly apart, mouth closed, neutral face.'
elif kind == 'quadruped':
    pose = ' Standing square on all four legs, head forward, tail straight back, mouth closed.'
elif kind == 'mech':
    pose = ' Standing straight, arms slightly away from the body, legs apart.'
glow_txt = (' Glowing parts: ' + ', '.join(g.strip() for g in glow) + ', clearly brighter than everything else.') if glow else ''
views = 'front, left side, back and top views'
turn = (f'Orthographic turnaround sheet of {idea}. {views.capitalize()} in a row, every view the same scale and height, '
        f'plain flat white background, flat even lighting, no shadows, no text, no labels, no frame.{pose}{glow_txt} Style: {A.style}.')
single = (f'Single front view of {idea}, centred, whole object in frame, plain flat white background, flat even lighting, '
          f'no shadows, no text.{pose}{glow_txt} Style: {A.style}.')
side = (f'Left side view of the same {name.lower()}, facing LEFT (front at the left of the picture), same scale, plain white '
        f'background, flat lighting, no text.{pose}')
parts = ''
if kind in ('mech', 'vehicle', 'flyer'):
    plist = {'mech': 'head, torso, pelvis, upper arm, forearm, hand, thigh, shin, foot', 'vehicle': 'body, cabin or turret, one wheel, doors, lights',
             'flyer': 'hull, cockpit, one wing, one engine, fins, landing gear'}[kind]
    parts = (f'\n\n**3. Parts sheet (optional, for close-up parts):**\n\n> Exploded parts sheet of the {name.lower()}: {plist}, each part on its own '
             f'with space around it, same scale and style as the turnaround, plain white background, flat lighting, no text.')
tripo = {'mech': 'Multi-view image to 3D (front, left, back), PBR on, then **Segmentation**. Export GLB.',
         'vehicle': 'Multi-view image to 3D, PBR on, then **Segmentation** (wheels as their own parts). Export GLB.',
         'flyer': 'Multi-view image to 3D, PBR on. Segmentation only if it has moving parts. Export GLB.',
         'quadruped': 'Multi-view image to 3D, PBR on, then **Auto-Rig** (Rigging v2.5, quadruped). Export GLB with the rig.',
         'biped': 'Multi-view image to 3D with the T-pose option, PBR on, then **Auto-Rig** (Mixamo bones). Export GLB with the rig.',
         'prop': 'Image to 3D, PBR on. Export GLB.'}[kind]
api = {'mech': '--segment', 'vehicle': '--segment', 'biped': '--rig', 'quadruped': '--rig'}.get(kind, '')
brief = f"""# {name}

Idea: {idea}
Kind: {kind}{' (template ' + template + ')' if template else ''} · size {metres:g} m ({axis}) · id `{mid}`

## 1. Grok

**1. Turnaround (main):**

> {turn}

**2. If the turnaround comes out inconsistent, ask for the views one by one:**

> {single}

> {side}{parts}

Save the front view as `front.png` and the side view as `side.png` next to spec.json (crop each view out of the sheet).
The side view must face LEFT, so the pipeline can tell front from back.

## 2. Tripo

{tripo}

Or by script (needs `TRIPO_API_KEY`): `python3 src/tripo/tripo_api.py make front.png side.png --out {mid} {api}`

## 3. Blender (Grok bot) and the Lab

`python3 src/tripo/pipeline.py {mid}{'_parts' if api == '--segment' else '_rigged' if api == '--rig' else ''}.glb spec.json --work work --shot`

Or in Blender with the Tripo Lab add-on: pick the GLB and spec.json, press Run. Then send Claude the clean GLB.

## 4. Materials (optional)

Give a part real material detail from the Material Manager (800 materials, 216 with Parallax Texture Generator relief):
`"material": "<id>"` on a part, or on the spec for the whole model. Find more with `python3 src/tripo/materials/find.py <words>`.
{chr(10).join('- `' + x + '`' for x in spec.get('_material_suggestions', [])) or '- (no words matched a material)'}
"""
open(os.path.join(d, 'brief.md'), 'w').write(brief)
print(f'{d}/brief.md and spec.json: {kind}, {metres:g} m {axis}' + (f', template {template}' if template else ''))
