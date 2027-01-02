import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review'); sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes_glass')
from _propsC_kit import *
m = Prop('w94_pyreflamethrower')
for i, a in enumerate(m.J['materials']):                                  # the flame flickers
    if ' glow ' in a.get('name', ''): a.setdefault('extras', {})['light'] = dict(mode='flicker', rate=6, amt=.25); print('flame', i)
p = m.hit([0, .3235, .60], [0, 0, -1]); p = p if p is not None and p[2] < .42 else np.array([0, .3235, .388]); print('pilot', p)
m.turn(p, [0, 0, 1], [(-.004, .0072), (.004, .0072), (.005, .0062), (.005, .0052), (.001, .005)], 18, color=(.16, .13, .11), rough=.4, metal=.8, angle=30)
FL = dict(mode='flicker', rate=7, amt=.3); m.turn(p, [0, 0, 1], [(.001, .0036), (.007, .0046), (.014, .0034), (.021, .0004)], 16, mat=m.lightmat((.10, .35, 1), 2.4, FL), color=(1, 1, 1), wear=0, angle=80)
for s in (1, -1):
    q = m.hit([s * .3, .3955, -.1005], [-s, 0, 0]); print('gauge', q); m.gauge(q, [s, 0, 0], .0165, needle=48 * s, rim=np.array([.30, .27, .23]))
    q = m.hit([s * .3, .3560, .0050], [-s, 0, 0]); print('fuel', q); m.window(q + [s * .0008, 0, 0], (.046, .026), [s, 0, 0], bone='weapon', light=((1, .30, .03), .55), tint=[1, .72, .40], color=(.05, .045, .04))
m.done()
