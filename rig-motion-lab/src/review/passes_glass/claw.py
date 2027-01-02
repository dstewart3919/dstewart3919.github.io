"""Claw rifle: glass sleeves over all six glow tubes and the muzzle core, with a slow breathing light inside."""
import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes_glass")
from _heroes_kit import *
m = Model('claw', base=GLASSBASE); CYA = (.12, .78, 1); m.tag(tube=[11, 12, 16, 18, 19, 20], core=[14]); sl = m.glassmat('glass.window', name='Tube glass', tint=(.64, .95, 1), alpha=.06); shell(m, m.t('tube'), .0030, sl); shell(m, m.t('core'), .0030, sl)
m.reassign(m.t('tube'), m.lightmat(CYA, 1.6, dict(mode='breathe', rate=.35, amt=.4))); m.reassign(m.t('core'), m.lightmat(CYA, 2.2)); m.save()
