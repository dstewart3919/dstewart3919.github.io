import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes')
from _propsb import *
m = Model('w44_tusklauncher')
only_flash(m)
body(m, add=[rect(-.02, .37, .06, .42)], n=2.1, lum=.16, top=(.499, 1.18), topz=(-9, -.12), nrm=.4, wmin=.01, W=[(rect(.27, .3, .6, .5), .034)], tris=40000, rear=endv(art(113, 100, 85, 72, True), .085, .39, .085, .03))
# the two tusks of the side view become two pairs, spread as in the front view
p = m.P[0]; V = p['A']['POSITION']; f = (V[p['F']][:, :, 2] > .235).all(1); u, i = np.unique(p['F'][f], return_inverse=True); n = len(V); fan = lambda P, s: P + np.c_[s * (.012 + .05 * np.clip((P[:, 2] - .235) / .33, 0, 1) ** .8), 0 * P[:, 0], 0 * P[:, 0]]
p['A'] = {a: np.vstack([x, x[u]]) for a, x in p['A'].items()}; p['A']['POSITION'][n:] = fan(V[u], 1); p['F'] = np.vstack([p['F'], i.reshape(-1, 3) + n]); p['A']['POSITION'][:n][V[:, 2] > .235] = fan(V[V[:, 2] > .235], -1); m._lab()
m.save()
