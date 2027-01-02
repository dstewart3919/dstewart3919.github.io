"""The material and triangle pass over the whole library: plain surfaces get the shared tiles (src/tiles), equal materials become one draw call, then
finish.mjs --reduce makes the light version from full detail.

    python3 src/review/passes_detail/restage.py <id> [...|all] [--jobs 2] [--out folder] [--log file]"""
import sys, os, re, json, io, contextlib, subprocess, tempfile, collections, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..')); sys.path[:0] = [os.path.join(HERE, '..'), os.path.join(HERE, '..', '..', 'reduce')]
import animate as an, bump
from reduce import clip_poses, bends
FULL = '4a2497e'; KEEP = ('xbot', 'sword')
ALIEN = re.compile(r'w(0[1-9]|1[0-3]|39|4\d|50)_'); SHIP = re.compile(r'v(08[5-9]|09\d|100)_'); LIT = re.compile(r'^(Light|Pane|Floodlit|Engine|Glow|Core|Crystal|.*glo)', re.I)
def group(i): return 'alien' if ALIEN.match(i) else 'ship' if SHIP.match(i) else i[0] if re.match(r'[wv]\d', i) else 'other'
def rate(M): q = M.get('pbrMetallicRoughness', {}); return q.get('roughnessFactor', 1), q.get('metallicFactor', 1)
def plain(M):
    q = M.get('pbrMetallicRoughness', {}); x = M.get('extras', {}); return M.get('alphaMode', 'OPAQUE') == 'OPAQUE' and not any(k in M for k in ('normalTexture', 'emissiveTexture')) and 'baseColorTexture' not in q and max(M.get('emissiveFactor', [0])) == 0 and not any(k in x for k in ('glass', 'light', 'procedural', 'photoMaps', 'paint')) and not LIT.match(M.get('name', ''))
def choose(g, mid, name, r, m, c, dim):
    """tile name, metres a repeat, bump strength. c: mean colour (linear)"""
    L = float(np.dot(c, (.2126, .7152, .0722))); red = c[0] > 1.7 * max(c[1], c[2], 1e-4); n = name.lower()
    if re.search(r'tooth|teeth|eye|claw|horn|lens|chrome|gold|silver|mirror|ruby|gem|glass|paint|enamel|ceramic|shell|tyre|cloth|lining|plates_ker|pale alloy|photo|carbon|joints|body', n): return None
    if g == 'ship': return ('edge_wear_layer', .08 * dim, .6) if m >= .5 else None          # the ships' own machinery pictures are finer than the shared ones: they stay
    if g == 'alien':
        if m >= .5: return 'edge_wear_layer', .16 * dim, .8
        if red: return ('sinew_tendon', .10 * dim, .8)
        if L > .22: return 'bone_pores_cracks', .12 * dim, .9
        return ('carapace_plates', .11 * dim, .55) if r < .62 else ('sinew_tendon', .10 * dim, .7)
    small = .055 if g == 'w' or dim < 2.5 else .012 * dim
    if m >= .5: return ('finish_blued', small * 1.2, .7) if L < .12 and r < .47 else ('finish_phosphate', small, .8) if g == 'w' or dim < 2.5 else ('edge_wear_layer', .07 * dim, .8)
    if r >= .78 and L < .10: return 'grip_stippled', small * .7, .6
    if m < .5 and r >= .3: return 'finish_ceramic', small, .8
    return None
def smooth_ok(M): return not re.search(r'carbon|paint$|lime|gelcoat|clear|chrome|stainless|enamel|white|gloss', M.get('name', ''), re.I) and (M.get('name', '').startswith(('Projected', 'MAT_')) or rate(M)[0] >= .42 or 'metallicRoughnessTexture' in M.get('pbrMetallicRoughness', {}))      # mirrors show every crease: they keep their triangles
def hash_(s): return sum(map(ord, s))

def one(mid, out):
    with contextlib.redirect_stdout(io.StringIO()):
        m = an.Anim(mid, None if mid == 'mech' else FULL)
    J = m.J; dim = float(np.ptp(np.vstack([p['A']['POSITION'] for p in m.P]), 0).max()); g = group(mid); used = collections.Counter(); g0 = len(m.P); by = collections.defaultdict(list)
    for p in m.P: by[p['mat']].append(p)
    for i, P in by.items():
        if i is None: continue
        M = J['materials'][i]; name = M.get('name', ''); swap = False; mach = False
        if not (plain(M) or swap or mach) or 'tile' in M.get('extras', {}): continue
        C = [p['A']['COLOR_0'][:, :3].mean(0) for p in P if 'COLOR_0' in p['A']]; q = M.setdefault('pbrMetallicRoughness', {}); c = (np.mean(C, 0) if C else np.ones(3)) * q.get('baseColorFactor', [1, 1, 1, 1])[:3]; r, me = rate(M)
        if swap: t = ('finish_blued' if c.mean() < .1 else 'finish_phosphate', .066, .8); r = q['roughnessFactor'] = .42; me = q['metallicFactor'] = .85
        else: t = choose('ship' if mach else g, mid, name, r, me, c, dim)
        if not t: continue
        if swap or mach:                                   # its own pictures make way
            for k in ('baseColorTexture', 'metallicRoughnessTexture'): q.pop(k, None)
            for k in ('normalTexture', 'occlusionTexture'): M.pop(k, None)
            M.get('extras', {}).pop('parallax', None)
            if mach: q.update(roughnessFactor=.55, metallicFactor=.6)
        M.setdefault('extras', {})['tile'] = dict(id=t[0], m=round(t[1], 4), n=t[2]); used[t[0]] += sum(len(p['F']) for p in P)
        for p in P: p['A'].pop('TEXCOORD_0', None); p['T'].pop('TEXCOORD_0', None)
    # big shaped surfaces: outline in triangles, the rest in a normal map of its own
    big = [p for p in m.P if len(p['F']) > (3500 if g == 'alien' or g == 'w' else 5000) and J['materials'][p['mat']].get('alphaMode', 'OPAQUE') == 'OPAQUE' and g != 'ship' and not LIT.match(J['materials'][p['mat']].get('name', '')) and smooth_ok(J['materials'][p['mat']])]; baked = []
    if big:
        bend = {id(p): z for p, z in zip(m.P, clip_poses(m))} if any(bends(p['A']) for p in m.P) else {}
        for p in big: baked.append(bump.light(J, p, dim, {'alien': .0018, 'w': .0012}.get(g, .0011), 1024, .6, bend.get(id(p))))
    # materials that differ by a hair become one, and their meshes one draw call
    key = {}
    for i in {p['mat'] for p in m.P}:
        if i is None: continue
        M = json.loads(json.dumps(J['materials'][i])); q = M.get('pbrMetallicRoughness', {}); nm = M.pop('name', '')
        if plain(J['materials'][i]) and nm.startswith('Sculpt') and M.get('alphaMode', 'OPAQUE') == 'OPAQUE': q['roughnessFactor'] = round(q.get('roughnessFactor', 1) / .08) * .08; q['metallicFactor'] = round(q.get('metallicFactor', 1) / .15) * .15
        else: M['name'] = nm
        key[i] = json.dumps(M, sort_keys=True)
    n0 = sum(len(p['F']) for p in m.P); groups = collections.OrderedDict()
    for p in m.P: groups.setdefault((p['node'], p['mesh'], key.get(p['mat']), tuple(sorted(p['A'])), tuple(sorted((k, str(v)) for k, v in p['T'].items()))), []).append(p)
    new = []
    for P in groups.values():
        a = P[0]
        if len(P) > 1:
            big = max(P, key=lambda p: len(p['F'])); a['mat'] = big['mat']; o = np.cumsum([0] + [len(p['A']['POSITION']) for p in P]); a['F'] = np.vstack([p['F'] + k for p, k in zip(P, o)]); a['A'] = {k: np.concatenate([p['A'][k] for p in P]) for k in a['A']}
            a['w'] = np.unique(a['A']['POSITION'].round(5), axis=0, return_inverse=True)[1].ravel()
        new.append(a)
    m.P[:] = new; m._lab(); J['asset'].setdefault('extras', {}).pop('finished', None); assert sum(len(p['F']) for p in new) == n0
    dst = os.path.join(out, m.src)
    with contextlib.redirect_stdout(io.StringIO()): m.save(out)
    r = subprocess.run(['node', '--max-old-space-size=3000', os.path.join(ROOT, 'src/reduce/finish.mjs'), dst, '--reduce', 'close', '--commit', FULL, '--json'], capture_output=True, text=True); L = [l for l in r.stdout.splitlines() if l.startswith('{')]
    d = json.loads(L[0]) if L else dict(error=(r.stdout + r.stderr)[-400:]); d.update(id=mid, draws=[g0, len(new)], tiles=dict(used), baked=[b for b in baked if b]); return d
if __name__ == '__main__':
    av = sys.argv[1:]; opt = lambda k, d: av[av.index(k) + 1] if k in av else d; out = opt('--out', ROOT); os.makedirs(out, exist_ok=True); ids = [a for i, a in enumerate(av) if not a.startswith('--') and not (i and av[i - 1] in ('--jobs', '--out', '--log'))]
    if ids == ['all']: s = open(os.path.join(ROOT, 'viewer.js')).read(); ids = [x for x in re.findall(r"\{ id: ['\"]([^'\"]+)['\"],[^\n]*?src: ['\"]", s[s.index('const MODELS = ['):]) if x not in KEEP]
    if '--one' in av: print(json.dumps(one(ids[0], out))); sys.exit()
    from concurrent.futures import ThreadPoolExecutor; log = []
    def go(i):
        r = subprocess.run([sys.executable, os.path.abspath(__file__), i, '--one', '--out', out], capture_output=True, text=True); L = [l for l in r.stdout.splitlines() if l.startswith('{')]; d = json.loads(L[-1]) if L else dict(id=i, error=r.stderr[-500:]); log.append(d); print(i, d.get('error') or f"{d['tris'][0]} -> {d['tris'][2]}, draws {d['draws'][0]} -> {d['draws'][1]}, {d['kb'][1]} KB, {d['s']:.0f} s {d['tiles']} {d['baked']}", flush=True); json.dump(log, open(opt('--log', os.devnull), 'w'), indent=1)
    with ThreadPoolExecutor(int(opt('--jobs', 1))) as x: list(x.map(go, ids))
