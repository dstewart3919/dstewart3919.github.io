"""Pistons that work: each has a barrel on one part and a rod on the other, and both always point at each other (node.extras.drive, type aim; lab-anim.js). No clip has to know about them.
    python3 src/motion/rams.py [--out folder]        the walking mech: four at the waist, two at each heel (they were welded to one side and came apart when the joint moved)
    ram(m, name, parentA, a, parentB, b, barrel, rod)      for any model: a and b are the two pins (model metres), barrel and rod the selections that belong to each, or None to build them (r: radius)"""
from motion import *
STEEL, BLACK = (.42, .43, .45), (.02, .02, .022)
def ram(m, name, pa, a, pb, b, barrel=None, rod=None, r=.13):
    a, b = np.asarray(a, float), np.asarray(b, float); A, B = name + '.barrel', name + '.rod'; m.bone(A, pa, a); m.bone(B, pb, b); N = m.J['nodes']; N[m.node(A)]['extras'] = dict(drive=dict(type='aim', at=B)); N[m.node(B)]['extras'] = dict(drive=dict(type='aim', at=A)); d = unit(b - a); L = np.linalg.norm(b - a)
    if barrel is not None: m.rig(barrel, A)
    else: m.cyl(a - d * .02, a + d * L * .72, r, segs=14, bone=A, color=BLACK, metal=.9, rough=.45)
    if rod is not None: m.rig(rod, B)
    else: m.cyl(b + d * .02, a + d * L * .17, r * .62, segs=12, bone=B, color=STEEL, metal=1, rough=.2)
def span(m, name):
    """shortest and longest the piston gets, over every clip: the rod must stay in the barrel"""
    import check; o = []
    for c in m.J['animations']: _, P, _ = check.fk(m, c); d = np.linalg.norm(P[name + '.barrel'] - P[name + '.rod'], axis=1); o.append((d.min(), d.max()))
    return min(x for x, _ in o), max(x for _, x in o)
if __name__ == '__main__':
    out = sys.argv[sys.argv.index('--out') + 1] if '--out' in sys.argv else None; m = Anim('mech', base=None)
    if 'heel1.L.rod' in m.bones: sys.exit('already there')
    for s, q in (('L', 1), ('R', -1)):
        for k, x in ((1, 1.45), (2, 2.45)):      # heel: the steel rod was there, on the foot; the barrel is new and hangs on the shin
            rod = m.sel(bone='foot.' + s, fn=lambda V: (abs(V[:, 0] - q * x) < .1) & (V[:, 1] > .72) & (V[:, 1] < 1.53) & (V[:, 2] > -.84) & (V[:, 2] < -.41)); m.rig(rod, 'foot.' + s); m.delete(rod); ram(m, f'heel{k}.{s}', 'shin.' + s, [q * x, 1.95, -.44], 'foot.' + s, [q * x, .80, -.62], r=.125)
        for k, (x0, y0, z0, x1, y1, z1) in enumerate(((.62, 5.6, .45, .75, 6.55, .62), (.7, 5.6, -.55, .8, 6.5, -.7))):      # waist: barrel on the hips, rod on the chest
            a, b = np.array([q * x0, y0, z0]), np.array([q * x1, y1, z1]); d = unit(b - a); far = lambda V: np.linalg.norm((V - a) - np.outer((V - a) @ d, d), axis=1)
            old = m.sel(bone='hips', fn=lambda V: (far(V) < .16) & (((V - a) @ d) > -.03) & (((V - a) @ d) < 1.02)); m.delete(old); ram(m, f'waist{k + 1}.{s}', 'hips', a, 'spine1', b + d * .05, r=.13)
    for b in m.bones:
        if b.endswith('.barrel'): lo, hi = span(m, b[:-7]); L = np.linalg.norm(m.W[m.node(b)][:3, 3] - m.W[m.node(b[:-7] + '.rod')][:3, 3]); print('  %-9s %.2f m at rest, %.2f .. %.2f in the clips%s' % (b[:-7], L, lo, hi, '' if hi < L * 1.56 and lo > L * .6 else '   ROD LEAVES THE BARREL'))
    m.save(out)
