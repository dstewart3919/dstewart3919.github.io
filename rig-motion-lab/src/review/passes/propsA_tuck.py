"""Finds a resting place for the muzzle light where the body hides all of it, and moves the rest pose and the waiting Fire keys there (the shot itself is not touched)."""
import numpy as np
def exposed(m, P, body):
    n = 0
    for p in P: n += not all(m.ray(p, d, body) is not None for d in ([1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]))
    return n
def exposure(m):
    i = m.bones.index('flash'); m.world(); off = m.pivot('flash') + m.acc(m.J['skins'][0]['inverseBindMatrices']).reshape(-1, 4, 4)[i][3, :3]; return exposed(m, np.unique(np.round(m.pts(m.sel(bone='flash')) + off, 4), axis=0)[::2], m.sel(bone='weapon'))
def tuck(m, step=(.012, .025)):
    m.world(); F, B = m.sel(bone='flash'), m.sel(bone='weapon'); off = m.pivot('flash') + m.acc(m.J['skins'][0]['inverseBindMatrices']).reshape(-1, 4, 4)[m.bones.index('flash')][3, :3]; P = m.pts(F) + off; P = P[np.unique(np.round(P, 4), axis=0, return_index=True)[1]]; lo, hi = P.min(0), P.max(0); c = (lo + hi) / 2; E = P[np.unique(np.r_[P.argmin(0), P.argmax(0), np.arange(0, len(P), 5)])]; b0, b1 = m.bounds(B); m.world(); n0 = exposed(m, P[::3], B)
    if n0 == 0: return 0
    k = (b1[2] - b0[2]); best = (n0, 0, np.zeros(3)); h = (hi - lo) / 2
    for z in np.arange(b0[2] + h[2], b1[2] - h[2], k * step[1]):
        for y in np.arange(b0[1] + h[1], b1[1] - h[1], k * step[0]):
            d = np.array([0, y - c[1], z - c[2]])
            if exposed(m, (P[P.shape[0] // 2] + d)[None], B): continue
            n = exposed(m, E + d, B)
            if n < best[0]: n = max(n, exposed(m, P[::3] + d, B)) if n == 0 else n
            if n < best[0]: best = (n, 0, d)
        if best[0] == 0: break
    n, _, d = best; b = m.J['nodes'][m.joints[m.bones.index('flash')]]; o = np.array(b['translation'], float); b['translation'] = (o + d).tolist()
    m.clip('Fire', 'flash', lambda t, v: np.where((np.abs(v - o) < 2e-3).all(1)[:, None], o + d, v), 'translation'); print('  light tucked in: exposed %d -> %d, moved' % (n0, n), np.round(d, 3)); return n
