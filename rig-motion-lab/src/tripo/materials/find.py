"""Find Material Manager materials by words: "rusty metal", "olive armour", "wet asphalt". Plain Python.

    python3 src/tripo/materials/find.py rusty metal [--textured] [-n 10]

Lists the best matches from matlib.json (800 materials): id, name, group, and whether it has a Parallax Texture
Generator texture (real relief) or is a flat colour. Use the id as a part's "material" in a spec.
find(words, n, textured) is used by make_brief.py.
"""
import os, re, json, sys

HERE = os.path.dirname(os.path.abspath(__file__))
_LIB = None
SYN = {'rusty': 'rust', 'rusted': 'rust', 'army': 'mil', 'military': 'mil', 'armor': 'armour', 'armored': 'armour', 'armoured': 'armour',
       'steel': 'steel', 'metallic': 'metal', 'chromed': 'chrome', 'olive': 'olive', 'camouflage': 'camo', 'gold': 'gold', 'scaly': 'scale',
       'scales': 'scale', 'skin': 'skin', 'hide': 'hide', 'fur': 'fur', 'tarmac': 'asphalt', 'concrete': 'concrete'}


def lib():
    global _LIB
    if _LIB is None:
        _LIB = json.load(open(os.path.join(HERE, 'matlib.json')))['materials']
    return _LIB


def words(s):
    return [SYN.get(w, w) for w in re.findall(r'[a-z]+', s.lower())]


def find(query, n=10, textured=False):
    q = [w for w in words(query) if len(w) > 2]
    out = []
    for i, m in enumerate(lib()):
        hay = words(m['id'] + ' ' + m['name'] + ' ' + m.get('group', '') + ' ' + (m.get('pattern') or ''))
        sc = sum(3 if w in hay else (1 if any(w in h or h in w for h in hay if len(h) > 3) else 0) for w in q)
        if sc and (m.get('ptg') or not textured):
            out.append((sc + (0.5 if m.get('ptg') else 0) - i / 4000, m))
    out.sort(key=lambda x: -x[0])
    return [m for _, m in out[:n]]


if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if not a.startswith('-')]
    n = int(sys.argv[sys.argv.index('-n') + 1]) if '-n' in sys.argv else 10
    if '-n' in sys.argv:
        args.remove(str(n))
    for m in find(' '.join(args), n, '--textured' in sys.argv):
        print(f"{m['id']:<32} {m['name']:<34} {m.get('group', ''):<10} {'texture: ' + m['ptg'] if m.get('ptg') else 'flat colour'}")
