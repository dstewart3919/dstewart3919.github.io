"""Rifle: coated glass in the scope, panes over the core windows and muzzle lights. The crystal stays as it was."""
import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes_glass")
from _heroes_kit import *
m = Model('rifle', base=GLASSBASE); K = lin(24, 25, 28); CYA = (.10, .72, 1); m.tag(core=[4, 254], muz=[98, 175], lines=[5, 6, 253, 255]); pane = m.glassmat('glass.window', name='Core window', tint=(.6, .9, 1), alpha=.07)
shell(m, m.t('core'), .0024, pane); shell(m, m.t('muz'), .0012, pane); m.reassign(m.t('core', 'muz'), m.lightmat(CYA, 1.3, dict(mode='breathe', rate=.5, amt=.25))); m.reassign(m.t('lines'), m.lightmat((.5, .9, 1), 2.4))
h = m.ray([0, .408, -1], [0, 0, 1]); m.lens(h + [0, 0, .001], [0, 0, -1], .0150, bone='weapon', coat=[.12, .05, .4], color=K, segs=32)
m.save()
