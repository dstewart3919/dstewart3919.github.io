"""Straight-on picture of a model with a coordinate grid, to read off where parts belong. python3 _propsB_probe.py out.jpg id view[:u0,u1,v0,v1] ...   views: L R F B T U (left right front back top under)."""
import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review')
from sculpt import *
AX = dict(L=(2, 1, 0, -1, 1), R=(2, 1, 0, 1, -1), F=(0, 1, 2, 1, 1), B=(0, 1, 2, -1, -1), T=(0, 2, 1, 1, 1), U=(0, 2, 1, -1, -1))   # u axis, v axis, depth axis, u sign, depth sign
def cloud(m, dens=5e6, seed=1, skin=False):
    rs = np.random.RandomState(seed); P = []; C = []; N = []
    areas = [np.linalg.norm(np.cross(p['A']['POSITION'][p['F'][:, 1]] - p['A']['POSITION'][p['F'][:, 0]], p['A']['POSITION'][p['F'][:, 2]] - p['A']['POSITION'][p['F'][:, 0]]), axis=1) for p in m.P]; areas = [a * (m.bone_of(i)[p['F'][:, 0]] != m.bones.index('flash')) for i, (a, p) in enumerate(zip(areas, m.P))]; tot = sum(a.sum() for a in areas)
    for p, a in zip(m.P, areas):
        if not len(a) or (skin and p['mat'] != 0): continue
        n = np.floor(a / tot * dens + rs.rand(len(a))).astype(int); t = np.repeat(np.arange(len(a)), n); r = np.sqrt(rs.rand(len(t))); q = rs.rand(len(t)); w = np.c_[1 - r, r * (1 - q), r * q][..., None]; F = p['F'][t]; g = lambda k: (p['A'][k][F] * w).sum(1); mt = m.J['materials'][p['mat']]
        c = np.full((len(t), 3), 200.)
        if m._slot(mt, 'base') and 'TEXCOORD_0' in p['A']: im = m.image('base', p['mat']); uv = g('TEXCOORD_0') % 1; c = im[(uv[:, 1] * (im.shape[0] - 1)).astype(int), (uv[:, 0] * (im.shape[1] - 1)).astype(int)].astype(float)
        elif 'COLOR_0' in p['A']: c = np.clip(g('COLOR_0')[:, 2::-1], 0, 1) ** (1 / 2.2) * 255
        e = mt.get('emissiveFactor')
        if e and not m._slot(mt, 'emis'): c = np.tile(np.array(e[::-1]) * 255., (len(t), 1))
        P.append(g('POSITION')); C.append(c); N.append(g('NORMAL'))
    return np.vstack(P), np.vstack(C), np.vstack(N)
def view(m, cl, v, W=800, H=600):
    P, C, N = cl; v, _, r = v.partition(':'); ua, va, da, us, ds = AX[v]; lo, hi = P.min(0), P.max(0)
    u0, u1, v0, v1 = map(float, r.split(',')) if r else (lo[ua], hi[ua], lo[va], hi[va]); s = min(W / (u1 - u0), H / (v1 - v0)) * (1 if r else .95); cu, cv = (u0 + u1) / 2, (v0 + v1) / 2
    X = W / 2 + us * (P[:, ua] - cu) * s; Y = H / 2 - (P[:, va] - cv) * s; k = (X >= 0) & (X < W) & (Y >= 0) & (Y < H); X, Y = X[k].astype(int), Y[k].astype(int); D = P[k, da] * ds; o = np.argsort(D); im = np.full((H, W, 3), 60, np.uint8); sh = (.45 + .55 * np.clip(N[k] @ unit([.35, .75, .5]) * .5 + .5, 0, 1) + 0)[:, None]; im[Y[o], X[o]] = np.clip(C[k] * sh, 0, 255)[o]
    st = 10 ** np.floor(np.log10(W / s / 6)); st *= next(f for f in (1, 2, 5, 10) if W / s / (st * f) < 14)
    for t in np.arange(np.ceil((cu - W / s / 2) / st), (cu + W / s / 2) / st) * st: x = min(int(W / 2 + us * (t - cu) * s), W - 1); im[:, x] = im[:, x] // 2 + np.array([80, 80, 0], np.uint8); cv2.putText(im, '%.4g' % round(t, 6), (x + 2, H - 4), 0, .4, (0, 255, 255), 1)
    for t in np.arange(np.ceil((cv - H / s / 2) / st), (cv + H / s / 2) / st) * st: y = min(int(H / 2 - (t - cv) * s), H - 1); im[y] = im[y] // 2 + np.array([80, 80, 0], np.uint8); cv2.putText(im, '%.4g' % round(t, 6), (2, y - 2), 0, .4, (0, 255, 255), 1)
    cv2.putText(im, f'{m.id} {v}', (60, 16), 0, .5, (0, 255, 0), 1); return im
if __name__ == '__main__':
    m = Model(sys.argv[2], base=None if '--now' in sys.argv else GLASSBASE); cl = cloud(m); I = [view(m, cl, a) for a in sys.argv[3:] if a != '--now']
    if len(I) % 2: I.append(I[0] * 0)
    cv2.imwrite(sys.argv[1], np.vstack([np.hstack(I[i:i + 2]) for i in range(0, len(I), 2)]), [1, 90])
