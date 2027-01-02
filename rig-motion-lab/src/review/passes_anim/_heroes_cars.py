from _heroes_guns import *
def wheels(turns, steer=None): o = {'wheel.' + k: dict(rot=spin(turns, 'x')) for k in ('FL', 'FR', 'RL', 'RR')}; o.update({'hub.' + k: dict(rot=lambda t: steer(t) * Y) for k in ('FL', 'FR')} if steer else {}); return o
def car(m, dive=None, roll=None, bounce=None): z = Z1; return {'body': dict(rot=lambda t: H((dive or z)(t), z(t), (roll or z)(t)), move=lambda t: (bounce or z)(t) * Y)}
hum = lambda t, f=13., p=0.: _c(np.sin(2 * np.pi * (f * P(t) + p)))
def canopy(m, parts, hinge, wiper=True):
    m.bone('canopy', 'body', hinge); m.rig(m.sel(parts=parts), 'canopy')
    if wiper: m.bone('wiper2', 'canopy', m.pivot('wiper')); m.rig(m.sel(bone='wiper'), 'wiper2')
    if not wiper: return
    a, b = m.node('wiper'), m.node('wiper2')                                       # the older clips move the wiper on its old bone: hand its keys to the new one
    for c in [c for q in m.J['animations'] for c in q['channels'] if c['target'].get('node') == a]: assert c['target']['path'] == 'rotation'; c['target']['node'] = b
__all__ = [n for n in dict(globals()) if not n.startswith('__')]
