import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes')
from propsA_org import *
m = Model('w26_wardenrevolver'); s = Reskin(m); s.drop(); s.close()
s.smooth(7); push(s, .118); s.round(.35, ylow=.325, fade=.01); s.smooth(3); s.repair(pale=(150, 14)); s.uv(crease=42)
hide_flash(m, -.075, .35, (.355, .17)); St = dict(color=lin(92, 94, 100), rough=.3, metal=.9); Dk = dict(color=lin(38, 39, 42), rough=.4, metal=.8)
bore(m, .3555, .1345, .0115, .014, back=.02, col=lin(80, 82, 88), rough=.32, metal=.8)
bore(m, .3385, .131, .0055, .01, back=.02, col=lin(48, 49, 52), rough=.38, metal=.8)
for z in np.linspace(-.02, .1, 13): m.box([0, .3775, z], [.0105, .0035, .0055], .0008, **Dk)
m.box([0, .3752, .04], [.0125, .004, .135], .001, **Dk)
for z, y in ((-.045, .335), (-.02, .33), (.02, .34), (.085, .34)): q = seat(m, 1, y, z, [-1, 0, 0], .0008); m.cyl(q - [.001, 0, 0], q + [.0016, 0, 0], .0032, segs=18, mirror=True, **St); m.box(q + [.0016, 0, 0], [.0008, .0046, .0009], .0002, mirror=True, **Dk)
from propsA_tuck import tuck
tuck(m)
m.save()
