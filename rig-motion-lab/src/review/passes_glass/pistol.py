"""Pistol: glass sleeves over the glow tubes, an emerald lens in the lower emitter, clear covers on the under rails."""
import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes_glass")
from _heroes_kit import *
m = Model('pistol', base=GLASSBASE); GRN = (.16, 1, .38); m.tag(tube=[3, 16], rail=[52, 53], ring=[6], em=[9]); br = dict(mode='breathe', rate=.4, amt=.35)
sl = m.glassmat('glass.window', name='Tube glass', tint=(.62, 1, .74), alpha=.06); shell(m, m.t('tube'), .0022, sl); shell(m, m.t('rail'), .0009, sl)
m.reassign(m.t('tube'), m.lightmat(GRN, 1.7, br)); m.reassign(m.t('rail'), m.lightmat(GRN, 1.9)); m.reassign(m.t('ring'), m.lightmat(GRN, 1.9)); m.reassign(m.t('em'), m.lightmat(GRN, 1.6))
m.lathe([0, -.013, .1372], [0, -.013, .1412], [(0, .0066), (.4, .0060), (.8, .0036), (1, .0008)], segs=24, bone='body', mat=m.glassmat('gem.emerald', name='Emitter lens', solid=0, tint=(.35, .95, .55), alpha=.07), color=W, wear=0, angle=80)
m.save()
