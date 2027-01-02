"""Arming sword, rebuilt light: the wire, the leather strips and the fuller are pictures now (material-manager/rig-textures), not triangles.

    python3 src/review/passes_detail/sword.py [folder of rig-textures]

Same sizes, bones and clips as before (full detail: commit 4a2497e). Then: node src/reduce/finish.mjs sword"""
import sys, os, json, cv2, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [os.path.join(HERE, '..'), os.path.join(HERE, '..', '..', 'reduce')]
import animate as an
from reduce import run
RT = sys.argv[1] if len(sys.argv) > 1 else '/home/claude/dstewart3919/material-manager/rig-textures'
KEYS = ('color', 'normal', 'height', 'roughness', 'metallic', 'ao')
def tex(n): return {k: cv2.imread(f'{RT}/textures/{n}/{n}_{k}.webp', cv2.IMREAD_COLOR if k in ('color', 'normal') else cv2.IMREAD_GRAYSCALE).astype(np.float32) for k in KEYS}      # (BGR: normal[...,2] is red)
def grab(t, x, y): return {k: cv2.remap(a, x.astype(np.float32) % a.shape[1], y.astype(np.float32) % a.shape[0], cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP) for k, a in t.items()}
def mix(a, b, w): return {k: a[k] * (1 - (w if a[k].ndim == 2 else w[..., None])) + b[k] * (w if a[k].ndim == 2 else w[..., None]) for k in a}
def shrink(t, w, h): return {k: cv2.resize(a, (w, h), interpolation=cv2.INTER_AREA) for k, a in t.items()}

m = an.Anim('sword', '4a2497e'); J = m.J
def material(name, t, depth, base=(1, 1, 1)):
    n = t['normal'] / 127.5 - 1; n /= np.linalg.norm(n, axis=2, keepdims=True); ids = {}
    for k, im in (('c', t['color']), ('n', (n + 1) * 127.5), ('r', np.dstack([t['metallic'], t['roughness'], t['ao']])), ('h', np.dstack([t['height']] * 3))):
        b = cv2.imencode('.webp', np.clip(im + .5, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 90 if k != 'n' else 95])[1].tobytes(); J.setdefault('images', []).append(dict(mimeType='image/webp', _new=b)); J.setdefault('textures', []).append(dict(extensions={'EXT_texture_webp': dict(source=len(J['images']) - 1)})); ids[k] = len(J['textures']) - 1
    J['materials'].append(dict(name=name, pbrMetallicRoughness=dict(baseColorTexture=dict(index=ids['c']), metallicRoughnessTexture=dict(index=ids['r']), metallicFactor=1, roughnessFactor=1), normalTexture=dict(index=ids['n']), occlusionTexture=dict(index=ids['r']), extras=dict(parallax=dict(texture=ids['h'], depth=depth, source='material-manager rig-textures (parallax-texture-generator)')))); return len(J['materials']) - 1
def put(i, V, N, U, F, mat):
    """replaces mesh i: same bones as its first corner"""
    p = m.P[i]; n = len(V); j, w = p['A']['JOINTS_0'][0], p['A']['WEIGHTS_0'][0]; V = np.asarray(V, np.float32); N = np.asarray(N, np.float32); N /= np.linalg.norm(N, axis=1, keepdims=True); F = np.asarray(F).reshape(-1, 3)
    f = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); flip = (f * N[F].sum(1)).sum(1) < 0; F[flip] = F[flip][:, ::-1]
    p['A'] = dict(POSITION=V, NORMAL=N, TEXCOORD_0=np.asarray(U, np.float32), JOINTS_0=np.tile(j, (n, 1)), WEIGHTS_0=np.tile(w, (n, 1))); p['T'] = {k: p['T'][k] for k in ('JOINTS_0', 'WEIGHTS_0')} | dict(POSITION=(5126, False), NORMAL=(5126, False), TEXCOORD_0=(5126, False)); p['F'] = F; p['mat'] = mat

# ---- blade: a flat six-sided section; fuller, bevels and polish come from the picture, which turns into a plain ridge towards the point
V = m.P[0]['A']['POSITION']; ys = np.unique(V[:, 1].round(4)); wide = np.array([V[abs(V[:, 1] - y) < 2e-4][:, 0].max() for y in ys]); y0, y1 = ys[0], ys[-1]
t = tex('blade_fuller_edge'); H, W = 2048, 256; gv, gu = np.mgrid[0:H, 0:W]; along = gv / H * (y1 - y0) / .05 * 1024; a = grab(t, along, (gu + .5) / W * 1024); n = a['normal'].copy(); a['normal'][..., 2], a['normal'][..., 1] = 255 - n[..., 1], 255 - n[..., 2]      # turned a quarter
yy = y1 - gv / H * (y1 - y0); mid = np.clip(1 - (abs((gu + .5) / W - .5) - .19) / .03, 0, 1); end = np.clip((yy - .80) / .04, 0, 1) * mid; flat = {k: np.full_like(a[k], 0) for k in a}
flat['normal'][...] = (255, 127.5, 127.5); s = grab(t, along, np.full_like(along, 285.)); s['normal'] = flat['normal']; a = mix(a, s, end); st = mid = None
# the grinding strokes run across the edge and glitter from afar: a fine polish keeps the shape and only a breath of them
a['normal'] = .82 * cv2.GaussianBlur(a['normal'], (1, 181), 0, sigmaY=30) + .18 * a['normal']; a['color'] = np.clip(1.12 * (.6 * cv2.GaussianBlur(a['color'], (1, 121), 0, sigmaY=20) + .4 * a['color']), 0, 255); a['roughness'] = .7 * cv2.GaussianBlur(a['roughness'], (1, 181), 0, sigmaY=30) + .3 * a['roughness']
blade = material('Blade steel', a, [.02, .002])
S = [y0, .45, .64, .80, .87, .92, .955, .982, 1.004]; P, N, U, F = [], [], [], []
for side in (1, -1):
    for y in S:
        w = np.interp(y, ys, wide); th = np.interp(y, [y0, .8, 1.02], [.0017, .0011, .0009])
        for q in (-1, -.42, .42, 1): P.append((q * w, y, side * th * (abs(q) < 1))); N.append((0, 0, side)); U.append((.5 + q / 2 * .985, (y1 - y) / (y1 - y0)))
    b = len(P) - 4 * len(S)
    for r in range(len(S) - 1):
        for c in range(3): i = b + r * 4 + c; F += [(i, i + 1, i + 4), (i + 1, i + 5, i + 4)]
    P.append((0, y1, 0)); N.append((0, 0, side)); U.append((.5, 0)); e = b + (len(S) - 1) * 4; F += [(e + c, e + c + 1, len(P) - 1) for c in range(3)]
put(0, P, N, U, F, blade)

# ---- grip: leather strips with nine turns of twisted gold wire laid over them
g = m.P[3]['A']['POSITION']; ys = np.unique(g[:, 1].round(4)); rx = np.array([abs(g[abs(g[:, 1] - y) < 1e-4][:, 0]).max() for y in ys]); rz = np.array([abs(g[abs(g[:, 1] - y) < 1e-4][:, 2]).max() for y in ys]); y0, y1 = ys[0], ys[-1]; L = y1 - y0; C = 2 * np.pi * .0175
H, W = 1024, 1024; gv, gu = np.mgrid[0:H, 0:W]; a = grab(tex('leather_strip_wrap'), gu / W * 2 * 1024, gv / H * 2 * 1024)
wt = tex('wire_wrap_gold'); prof = wt['height'][:, 0] - wt['height'][:, 0].mean(); rows = int(np.argmax(abs(np.fft.rfft(cv2.GaussianBlur(prof[:, None], (0, 0), 24).ravel()))[2:20]) + 2); pitch = 1024 / rows
shift = [abs(wt['height'][:, 1023] - np.roll(wt['height'][:, 0], k)).mean() for k in range(1024)]; dirn = -1 if abs(np.roll(wt['height'][:, 0], -int(pitch / 2)) - wt['height'][:, 512]).mean() <= abs(np.roll(wt['height'][:, 0], int(pitch / 2)) - wt['height'][:, 512]).mean() + 1e-3 else 1
top = int(np.argmin(cv2.GaussianBlur(wt['height'][:, :1], (0, 0), 6).ravel()[:int(pitch)])); TURN = 9; band = .0026      # the wire is 2.6 mm across
d = ((gv / H * TURN + gu / W + .5) % 1 - .5) * L / TURN / band      # -.5 .. .5 across the wire
w = grab(wt, gu / W * 4 * 1024, top + (d + .5) * pitch + dirn * gu / W * 4 * pitch); on = np.clip((.5 - abs(d)) / .06, 0, 1); a['height'] = a['height'] * .45; a['color'] *= (.62, .62, .66); w['color'] *= .86; w['height'] = 110 + w['height'] * .56; near = np.clip(1 - (abs(d) - .5) / .35, 0, 1) * (abs(d) > .5); a['ao'] *= 1 - .55 * near; a['color'] *= (1 - .45 * near)[..., None]
side = np.zeros_like(a['normal']); a = shrink(mix(a, w, on), 512, 512)
grip = material('Grip wrap', a, [.0022 / C, .0022 / L])
SEG = 14; P, N, U, F = [], [], [], []; R = [y0, y0 + .3 * L, y0 + .53 * L, y0 + .8 * L, y1]
for y in R:
    for k in range(SEG + 1): an_ = 2 * np.pi * k / SEG; X, Z = np.interp(y, ys, rx) + .0004, np.interp(y, ys, rz) + .0004; P.append((np.cos(an_) * X, y, np.sin(an_) * Z)); N.append((np.cos(an_) / X, 0, np.sin(an_) / Z)); U.append((1 - k / SEG, (y1 - y) / L))
for r in range(len(R) - 1):
    for k in range(SEG): i = r * (SEG + 1) + k; F += [(i, i + 1, i + SEG + 1), (i + 1, i + SEG + 2, i + SEG + 1)]
put(3, P, N, U, F, grip); print('wire rows in the tile', rows, 'direction', dirn)

# ---- guard, pommel, stone settings: the full-detail parts, taken down as far as their outline allows; the modelled wire goes
size = 1.0
for i, k in ((1, .0011), (4, .0009)):
    p = m.P[i]; (f, r), = run([(p['A'], p['F'])], size, k); print(i, len(p['F']), '->', len(f)); u, q = np.unique(f, return_inverse=True); p['F'] = q.reshape(-1, 3); p['A'] = {k: v[u] for k, v in p['A'].items()}
m.P.pop(2); J['materials'][3] = dict(name='(unused)')      # the old leather's pictures go too
print('triangles', sum(len(p['F']) for p in m.P)); m.save()
