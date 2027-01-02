"""Spec loading shared by bl_tripo.py (inside Blender) and lab_import.py. Plain Python, no numpy.

load(path) reads spec.json and:
  * "template": "biped" | "quadruped" | "vehicle4" | "mech": starts from templates/<name>.json, the spec's own keys win
    (bones are scaled to the spec's size; "bones" / "parts" in the spec replace the template's).
  * "mirror": true: every bone and part whose name ends in .L gets a .R twin (x flipped), unless the spec has one.
  * parts with a bone but no "box" and no "match" get a box round their bone (head to tail, padded).
check(spec) returns a list of plain warnings (missing parents, parts on missing bones, bad boxes ...).
"""
import json, os, copy

HERE = os.path.dirname(os.path.abspath(__file__))


def _flip_name(n):
    return n[:-2] + '.R' if n.endswith('.L') else n


def _flip_v(v):
    return [-v[0], v[1], v[2]]


def _flip_axis(ax):
    return [ax[0], -ax[1], -ax[2]]


def mirror(spec):
    names = {b['name'] for b in spec.get('bones', [])}
    for b in list(spec.get('bones', [])):
        if b['name'].endswith('.L') and _flip_name(b['name']) not in names:
            r = copy.deepcopy(b)
            r['name'] = _flip_name(b['name'])
            if r.get('parent'):
                r['parent'] = _flip_name(r['parent'])
            for k in ('head', 'tail'):
                if k in r:
                    r[k] = _flip_v(r[k])
            for k in ('swing', 'idle'):
                if k in r:
                    r[k] = [_flip_axis(r[k][0]), r[k][1]]
            spec['bones'].append(r)
    pn = {p['name'] for p in spec.get('parts', [])}
    for p in list(spec.get('parts', [])):
        if p['name'].endswith('.L') and _flip_name(p['name']) not in pn:
            r = copy.deepcopy(p)
            r['name'] = _flip_name(p['name'])
            if r.get('bone'):
                r['bone'] = _flip_name(r['bone'])
            if 'box' in r:
                a, b = r['box']
                r['box'] = [[-b[0], a[1], a[2]], [-a[0], b[1], b[2]]]
            r['match'] = [m[:-2] + '.R' if m.endswith('.L') else m.replace('left', 'right').replace('Left', 'Right')
                          for m in r.get('match', [])]
            for s in r.get('rebuild', []):
                s['centre'] = _flip_v(s.get('centre', [0, 0, 0]))
                rx, ry, rz = s.get('rot', [0, 0, 0])
                s['rot'] = [rx, -ry, -rz]
            spec['parts'].append(r)
    return spec


def auto_boxes(spec):
    bones = {b['name']: b for b in spec.get('bones', [])}
    size = spec.get('size', {}).get('metres', 2.0)
    for p in spec.get('parts', []):
        if 'box' in p or p.get('match') or not p.get('bone') or p['bone'] not in bones:
            continue
        b = bones[p['bone']]
        h = b['head']
        kids = [c for c in bones.values() if c.get('parent') == b['name']]
        t = b.get('tail') or (kids[0]['head'] if kids else [h[0], h[1] + size * 0.08, h[2]])
        ln = sum((t[i] - h[i]) ** 2 for i in range(3)) ** 0.5
        r = max(ln * 0.3, size * 0.04) * p.get('pad', 1.0)
        p['box'] = [[min(h[i], t[i]) - r for i in range(3)], [max(h[i], t[i]) + r for i in range(3)]]
        p['_auto_box'] = True
    return spec


def _scale_template(t, metres):
    k = metres / t.get('size', {}).get('metres', metres)
    if abs(k - 1) < 1e-9:
        return t
    for b in t.get('bones', []):
        for key in ('head', 'tail'):
            if key in b:
                b[key] = [round(v * k, 4) for v in b[key]]
    for p in t.get('parts', []):
        if 'box' in p:
            p['box'] = [[round(v * k, 4) for v in c] for c in p['box']]
    t['size'] = dict(t.get('size', {}), metres=metres)
    return t


def load(path):
    spec = json.load(open(path))
    if spec.get('template'):
        t = json.load(open(os.path.join(HERE, 'templates', spec['template'] + '.json')))
        t = _scale_template(t, spec.get('size', t.get('size', {})).get('metres', t.get('size', {}).get('metres', 2)))
        for k, v in spec.items():
            t[k] = v
        spec = t
    if spec.get('mirror'):
        mirror(spec)
    auto_boxes(spec)
    return spec


def check(spec):
    w = []
    names = [b['name'] for b in spec.get('bones', [])]
    if len(set(names)) != len(names):
        w.append('two bones share a name')
    roots = [b['name'] for b in spec.get('bones', []) if not b.get('parent')]
    if spec.get('bones') and len(roots) != 1:
        w.append(f'expected one root bone, found {roots}')
    for b in spec.get('bones', []):
        if b.get('parent') and b['parent'] not in names:
            w.append(f"bone {b['name']}: parent {b['parent']} does not exist")
        if 'head' not in b:
            w.append(f"bone {b['name']}: no head (pivot)")
    for p in spec.get('parts', []):
        if p.get('bone') and p['bone'] not in names:
            w.append(f"part {p['name']}: bone {p['bone']} does not exist")
        if 'box' in p and any(p['box'][0][i] >= p['box'][1][i] for i in range(3)):
            w.append(f"part {p['name']}: box min is not below max")
        if not p.get('box') and not p.get('match') and not p.get('rebuild'):
            w.append(f"part {p['name']}: no box, match words or rebuild shapes, so it can only get leftovers")
    if spec.get('kind') not in (None, 'rigid', 'skinned'):
        w.append('kind must be rigid or skinned')
    return w


if __name__ == '__main__':
    import sys
    s = load(sys.argv[1])
    for x in check(s):
        print('warning:', x)
    print(json.dumps({k: v for k, v in s.items()}, indent=1)[:4000] if '--show' in sys.argv else 'spec ok: '
          + f"{len(s.get('bones', []))} bones, {len(s.get('parts', []))} parts")
