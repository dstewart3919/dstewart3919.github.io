import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes')
from propsA_org import *
m = Model('w30_solarlance'); s = Reskin(m); s.drop(); s.close()
s.smooth(8); push(s, .455); s.round(.7, ylow=.31, zr=(-.24, 9)); s.smooth(5); s.repair(inset=6, pale=None); s.uv(crease=42)
hide_flash(m, .15, .35, (.372, .57)); Au = dict(color=lin(196, 148, 62), rough=.25, metal=.95); W = dict(color=lin(196, 194, 188), rough=.35, metal=.2); S = [1.8, .85, .12]
bore(m, .371, .5, .0165, .035, back=.05, col=lin(196, 148, 62), rough=.28, metal=.8, glow=S)
for y0, y1 in ((.388, .379), (.352, .363)): spike(m, [.03, y0, .36], [.008, y1, .5], .0085, [.014, 0, 0], mirror=True, **Au)
q = seat(m, 1, .372, .36, [-1, 0, 0], .003); m.lathe(q - [.003, 0, 0], q + [.007, 0, 0], [(0, .021), (.5, .021), (.8, .017), (.8, .013), (.5, .012), (.45, .0005)], 28, True, **Au); m.lathe(q, q + [.006, 0, 0], [(0, .0125), (.6, .0115), (1, .004)], 24, True, color=np.clip(S, 0, 1), glow=S, wear=0)
from propsA_tuck import tuck
tuck(m)
m.save()
