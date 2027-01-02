"""Winged rune sword: small cyan studs on the guard give it a real emissive material, which stops the automatic glow from turning the leather grip white."""
import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes")
from heroes_kit import *
m = Model('runesword')
for x in (-.028, .028):
    for d in (1, -1):
        c = m.ray([x, .333, d * .5], [0, 0, -d])
        if c is None: c = m.surface([[x, .335, d * .02]])[0][0]
        quiet_glow(m, 'weapon', c, .0045, (0, 0, d), (.15, .85, 1))
m.save()
