"""Test robot: smoked visor glass over the eyes, the chest core as a lit lens, a coolant vial in the back, clear covers on the limb lights, a blinking aerial tip."""
import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes_glass")
from _heroes_kit import *
m = Model('t01_testbot', base=GLASSBASE); K = lin(28, 29, 33); CYA = (.08, .72, 1); m.tag(cy=m.sel(mat='Cyan light'), visor=m.sel(mat='Visor'), eyes=[139, 142], limb=[131, 149, 132, 150, 133, 148, 136, 147, 137, 145], core=[140, 141], tip=[166], strip=[134, 144, 135, 146, 138, 143])
shell(m, m.t('visor'), .009, m.glassmat('glass.tinted', name='Visor glass', tint=(.34, .55, .62), alpha=.06, rough=.03)); shell(m, m.t('limb'), .0025, m.glassmat('plastic.polycarbonate', name='Lamp cover', alpha=.05)); m.delete(m.t('core'))
m.reassign(m.t('eyes'), m.lightmat(CYA, 2.6)); m.reassign(m.t('limb', 'strip'), m.lightmat(CYA, 1.9)); m.reassign(m.t('tip'), m.lightmat((1, .30, .04), 2.2, dict(mode='blink', rate=.7)))
m.lens([0, 1.425, .164], [0, 0, 1], .033, bone='chest', light=(CYA, 2.2, dict(mode='breathe', rate=.4, amt=.4)), color=K, segs=32)
m.vial([0, 1.388, -.222], [0, 1.476, -.222], .011, CYA, 2.0, bone='chest', rings=1, segs=16)
m.save()
