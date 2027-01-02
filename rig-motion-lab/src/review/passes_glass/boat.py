"""Patrol boat: clear tinted cabin glass with the cabin lit, warm portholes, roof searchlights with lenses, navigation lights under glass, a white stern light."""
import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes_glass")
from _heroes_kit import *
m = Model('boat', base=GLASSBASE); K = lin(24, 24, 27)
WARM = (1, .72, .38); m.tag(cabin=[28], spots=[267, 268, 270], mast=[269], red=m.sel(mat='Red lamp'), grn=m.sel(mat='Green lamp'), scr=[72]); m.delete(m.t('spots'))
gl = m.glassmat('plastic.polycarbonate', name='Lamp cover', alpha=.05); pass; shell(m, m.t('mast', 'red', 'grn'), .006, gl)
i = m.glassmat('glass.tinted', name='Cabin glass', tint=(.52, .60, .66), alpha=.10, rough=.03); m.reassign(m.t('cabin'), i)
for s, c, k in (('mast', (1, .95, .85), 2.4), ('red', (1, .05, .03), 2.6), ('grn', (.05, 1, .25), 2.4), ('scr', (.10, .70, 1), 1.2)): m.reassign(m.t(s), m.lightmat(c, k))
for x in (-.18, .02, .22): m.lens([x, 1.4, .326], [0, 0, 1], .029, bone='hull', light=((1, .92, .76), 2.6), color=K, segs=24, ring=True)
# inside: a warm strip along each side of the cabin roof, small instruments on the console
for x in (-.30, .34): m.box([x, 1.322, -.30], [.022, .010, .90], bone='hull', mat=m.lightmat(WARM, 1.6), color=W, wear=0)
for j, x in enumerate((-.20, -.10, .17, .27)): m.box([x, 1.262, .335], [.05, .012, .05], bone='hull', mat=m.lightmat((1, .5, .06) if j % 3 else (.25, 1, .45), 1.2), color=W, wear=0)
h = m.ray([0, 3, -3.98], [0, -1, 0], m.sel(prim=0)); print('stern', h)
m.cyl(h - [0, .01, 0], h + [0, .05, 0], .022, bone='hull', color=K, segs=16); m.cyl(h + [0, .05, 0], h + [0, .085, 0], .016, bone='hull', mat=m.lightmat((1, .95, .85), 2.2), color=W, wear=0, segs=16); m.cyl(h + [0, .048, 0], h + [0, .095, 0], .022, bone='hull', mat=gl, color=W, wear=0, segs=16)
L = [l for i, p in enumerate(m.P) if p['mat'] == [x['name'] for x in m.J['materials']].index('Port glass') for l in np.unique(m.L[i])]; Q = [pbox(m, l) for l in L]; N = [np.linalg.svd(m.pts(m.sel(parts=[l])) - (lo + hi) / 2)[2][2] for l, (lo, hi) in zip(L, Q)]; m.delete(m.sel(mat='Port glass'))
for (lo, hi), n in zip(Q, N):      # portholes: a lit disc and a domed pane in each ring
    c = (lo + hi) / 2; n = n * np.sign(n[0] * c[0]); r = (hi - lo)[1] * .40; c = c + n * .010; m.cyl(c - n * .016, c + n * .014, r, bev=0, bone='hull', mat=m.lightmat(WARM, .8), color=W, wear=0, segs=24); m.lathe(c + n * .014, c + n * .030, [(0, r * 1.02), (.5, r * .9), (1, r * .3)], bone='hull', mat=m.glassmat('glass.window', name='Port glass pane'), color=W, wear=0, segs=24, angle=80)
m.save()
