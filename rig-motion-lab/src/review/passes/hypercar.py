"""Prototype hypercar: the underside was one empty black plate. It gets a stepped undertray with venturi channels, a skid plank, covers, fasteners, cooling
slots, an exhaust and driveline tunnel, jack points and suspension arms to the wheels."""
import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes")
from heroes_kit import *
from _heroes_under import undertray
m = Model('hypercar'); undertray(m, (.05, .36, 1.)); m.save()
