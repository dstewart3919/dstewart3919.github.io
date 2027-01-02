"""Tank: coated glass in the sights and periscopes, headlamps behind glass, tail lamps, sensor domes. No other light."""
import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes_glass")
from _heroes_kit import *
m = Model('tank', base=GLASSBASE); K = lin(30, 32, 30); 
m.tag(peri=[553, 557, 558, 571, 572, 588, 589, 591], main=[552], pano=[630], dome=[543, 651], head=[535, 656], red=[354, 999], amb=[463, 896], rws=[562], box=[353, 895])
m.move(m.t('red', 'amb', 'box'), [0, 0, -.062])      # they sat inside the mud flaps, out of sight
m.delete(m.t('rws'))
gl = m.glassmat('car.headlight', name='Lamp glass', alpha=.06, solid=0)
shell(m, m.t('head', 'red', 'amb'), .010, gl)
for s, mat in (('peri', m.glassmat('tank.optic', coat=[.05, .22, .30])), ('main', m.glassmat('tank.optic', coat=[.42, .17, .04])), ('pano', m.glassmat('tank.optic')), ('dome', m.glassmat('tank.optic', coat=[.05, .3, .14])), ('head', m.lightmat((1, .84, .58), 2.2)), ('red', m.lightmat((1, .05, .03), 2.2)), ('amb', m.lightmat((1, .45, .05), 1.6))): m.reassign(m.t(s), mat)
m.lens([-.67, 2.97, -1.140], [0, 0, 1], .055, bone='rws', coat=[.12, .05, .4], color=K, segs=28)
for x in (.42, .62, .82): m.box([x, 1.876, 2.502], [.112, .046, .012], bev=.004, bone='hull', mat=m.glassmat('tank.optic', coat=[.05, .22, .30]), color=W, wear=0)
m.save()
