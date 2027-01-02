"""Energy sword: the blade is a clear blue glass blade with a lit edge and bright veins inside instead of a flat white glow; a pane over the core window."""
import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes_glass")
from _heroes_kit import *
m = Model('energysword', base=GLASSBASE); CYA = (.12, .66, 1); m.tag(body=[80], edge=[81], vein=[82, 83, 84, 85], hot=[5, 6, 7, 8, 9, 10, 11, 12, 21, 22, 29, 30], win=[28], gem=[44])
gb = m.glassmat('glass.cobalt', name='Blade glass', tint=(.30, .66, .98), alpha=.16, solid=0, depth=1.0, rough=.04); x = m.J['materials'][gb]; x['emissiveFactor'] = [.01, .16, .42]; x['pbrMetallicRoughness']['baseColorFactor'] = [.25, .60, 1, .16]
shell(m, m.t('gem'), .0016, m.glassmat('gem.aquamarine', name='Aquamarine', tint=(.42, .88, .96), solid=0, alpha=.05, depth=1)); shell(m, m.t('win'), .0016, m.glassmat('glass.window', name='Core window', tint=(.6, .9, 1), alpha=.07))
m.reassign(m.t('body'), gb); m.reassign(m.t('edge'), m.lightmat((.03, .34, 1), .9, dict(mode='breathe', rate=.5, amt=.2))); m.reassign(m.t('vein'), m.lightmat((.35, .85, 1), 2.4)); m.reassign(m.t('hot'), m.lightmat((.45, .88, 1), 1.8)); m.reassign(m.t('win', 'gem'), m.lightmat(CYA, 1.3))
m.save()
