"""Mech: visor glass over lit sensor eyes, real floodlights and warning lamps with lenses, glass covers on the panel lights, a reactor window in the back."""
import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes_glass")
from _heroes_kit import *
m = Model('mech', base=GLASSBASE); K = lin(24, 24, 27); AMB, RED, CYA, WHT = (1, .50, .06), (1, .05, .03), (.10, .72, 1), (1, .84, .58)
# the panel lights keep their places; each gets steady light and a cover
cover = m.glassmat('plastic.polycarbonate', name='Lamp cover', alpha=.05); m.tag(amb=[131, 134, 143, 170, 45, 332], cya=[169, 233, 244, 256, 235], red=[198, 236, 237, 238, 239], eyes=[187, 195], lamps=range(360, 368))
m.delete(m.t('eyes', 'lamps')); shell(m, m.t('amb', 'cya', 'red'), .018, cover)
for n, c, k in (('amb', AMB, 1.7), ('cya', CYA, 1.7), ('red', RED, 2.0)): m.reassign(m.t(n), m.lightmat(c, k))
# visor: three sensor eyes in the slot behind one pane
z = 1.200
m.lens([.20, 9.47, z], [0, 0, 1], .062, bone='head', light=(WHT, 2.2), color=K, segs=24); m.lens([-.20, 9.47, z], [0, 0, 1], .045, bone='head', light=(AMB, 2.2), color=K, segs=24); m.lens([0, 9.47, z], [0, 0, 1], .038, bone='head', coat=[.12, .05, .4], color=K, segs=24)
m.box([0, 9.47, 1.262], [.86, .20, .022], bev=.008, bone='head', mat=m.glassmat('glass.tinted', name='Visor glass', tint=(.75, .50, .16), alpha=.05, rough=.05), color=W, wear=0)
for x in (-.42, .42): m.box([x, 9.47, 1.225], [.035, .23, .11], bone='head', color=K, rough=.5, metal=.6)
# floodlights under the visor, shoulder lamps front and rear
m.lens([.44, 9.215, 1.205], [0, -.04, 1], .095, bone='head', light=(WHT, 2.4), color=K, segs=28, mirror=True)
m.lens([3.49, 9.2, .935], [0, 0, 1], .165, bone='upperarm.L', lib='glass.amber', light=(AMB, 2.0), tint=lin(255, 190, 90), color=K, mirror=True)
m.lens([3.49, 9.2, -.935], [0, 0, -1], .15, bone='upperarm.L', light=(RED, 2.2, dict(mode='pulse', rate=.7, amt=.6)), tint=lin(255, 110, 90), color=K, mirror=True)
# reactor window
m.window([0, 8.02, -2.085], [.72, .30], [0, 0, -1], bone='spine1', light=(AMB, 1.5, dict(mode='breathe', rate=.35, amt=.45)), tint=lin(255, 205, 130), color=K, frame=.16)
for y in (7.94, 8.02, 8.10): m.box([0, y, -2.112], [.74, .018, .012], bone='spine1', color=K, metal=.7)
m.save()
