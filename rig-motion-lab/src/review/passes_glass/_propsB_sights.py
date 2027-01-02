"""Sight dots shared by the realistic propsB models: a small lit tube with a clear cap in the back of the front blade and of both rear posts."""
from _propsB_kit import *
def parts(m, name=None):
    out = []
    for i, p in enumerate(m.P):
        V = p['A']['POSITION']; bo = m.bone_of(i)
        for l in np.unique(m.L[i][p['F'][:, 0]]) if len(p['F']) else []: k = m.L[i] == l; a, b = V[k].min(0), V[k].max(0); out.append(dict(l=int(l), mat=p['mat'], c=(a + b) / 2, s=b - a, lo=a, hi=b, prim=i))
    return out
def sights(m, color=(.2, 1, .16), strength=1.8, front=None, rear=True, k=.42, fk=None, ring=(.62, .62, .58), lift=0, back=None):
    """Finds the pale painted square on the front blade and the two rear posts, and swaps in the dots. front: another colour for the front one."""
    P = parts(m); g = [i for i, x in enumerate(m.J['materials']) if 'glow 0.50,0.55,0.45' in x.get('name', '')]; sq = [q for q in P if q['mat'] in g]; assert len(sq) == 1, len(sq); sq = sq[0]
    bl = min((q for q in P if q['mat'] not in g and abs(q['c'][0]) < 1e-3 and q['s'][0] < .4 * m.bounds()[1][0] and abs(q['lo'][2] - sq['c'][2]) < .004 * max(1, np.ptp(m.bounds()[1][2]) + 1) and abs(q['c'][1] - sq['c'][1]) < .006), key=lambda q: abs(q['lo'][2] - sq['c'][2]))
    pr = sorted((q for q in P if abs(q['c'][0]) > 1e-3 and abs(q['c'][0]) < .008 and q['c'][2] < bl['c'][2] - .05 and q['c'][1] > sq['c'][1] - .006 and q['hi'][1] > m.bounds()[1][1] - .10 * (m.bounds()[1][1] - m.bounds()[0][1])), key=lambda q: -q['hi'][1]) if rear else []
    bone = m.bones[1]; r = max(bl['s'][0] * k, sq['s'][0] * .7) if fk is None else fk; m.delete(m.sel(parts=[sq['l']])); print('front', np.round([bl['c'][1], bl['lo'][2], bl['s'][0]], 4), 'r', round(r, 5), 'posts', [np.round(q['c'], 4).tolist() for q in pr[:2]])
    def out(x, y, z, back): q = m.ray([x, y, z - back], [0, 0, 1]); return [x, y, min(q[2], z)] if q is not None and q[2] > z - back + 1e-4 else [x, y, z]      # on whatever faces the eye: some rear sights sit under the skin
    dot(m, out(0, bl['c'][1] + bl['s'][1] * .18 + lift, bl['lo'][2], back or bl['s'][2] * 1.6), [0, 0, -1], r, front or color, strength, bone=bone, ring=ring)
    if rear:
        a, b = pr[:2]; assert abs(a['c'][0] + b['c'][0]) < 1e-3; q = a if a['c'][0] > 0 else b; dot(m, out(q['c'][0], q['c'][1] + q['s'][1] * .12, q['lo'][2], q['s'][2] * 2.2), [0, 0, -1], q['s'][0] * k * .8, color, strength * .9, bone=bone, mirror=True, ring=ring)
