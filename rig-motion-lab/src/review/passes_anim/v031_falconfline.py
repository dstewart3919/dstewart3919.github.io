import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _vehicles_air import *
m = Air('v031_falconfline')
lex, wing, tail, fin = m.foils()
m.pair('flap', *wing.cut(2.35, 3.95, .80)); m.pair('ail', *wing.cut(4.0, 5.9, .78)); m.pair('elev', *tail.cut(1.75, 3.6, .55), tn=.25); m.pair('rud', *fin.cut(3.9, 6.4, .72), tn=.22)
m.gears_(1, 1, m_tuck=0)
m.cockpit()
m.idle(); m.taxi(); m.circuit(); m.bank(); m.barrel(H=3.9); m.preflight()
m.finish('Idle', 'Taxi', 'Take Off And Land', 'Bank Turn', 'Barrel Roll', 'Preflight Check')
