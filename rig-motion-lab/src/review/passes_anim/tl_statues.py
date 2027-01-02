"""Statues stand still: only the Display clip (a slow turn). python3 tl_statues.py [id ...]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _tripo_kit import *
IDS = ['tl025_angel_statue_marble', 'tl026_thinker_statue_marble', 'tl027_classical_bust_marble', 'tl028_roman_emperor_statue_marble', 'tl029_seated_lady_statue_marble']
for i in sys.argv[1:] or IDS: m = Tripo(i); m.keep('Display'); assert m.clips() == ['Display']; m.save('/tmp/f/rig'); print(i, m.clips())
