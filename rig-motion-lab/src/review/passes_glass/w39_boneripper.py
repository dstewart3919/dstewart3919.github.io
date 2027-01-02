import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes_glass")
from _propsB_kit import *
m = Model('w39_boneripper', base=GLASSBASE)
p, n = side(m, .406, .362, .016, (0, .25, .35))                                              # wet red eyes in the big sockets
eye(m, p, n, .0165, (1, .14, .05), 3.0, lid=(.10, .035, .022), sink=.35, light=dict(mode='breathe', rate=.3, amt=.3))
organ(m, [0, .326, .392], [.055, .0135, .017], (1, .12, .04), 2.4, light=dict(mode='breathe', rate=.3, amt=.4), face=(0, 0, 1), veins=12)      # wet gullet behind the teeth
m.save()
