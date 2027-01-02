"""Shared steps for the hard-surface props of group propsA (w14..w25, w28, w29, w32). Uses the propsC kit (copied to propsA_kit.py: Prop.rebuild etc.)
and turns the pictures round first when the prop points left on its sheet, so that all pixel coordinates run rear (0) to front (1024)."""
import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes')

from propsA_kit import *
class Gun(Prop):
    def __init__(g, mid):
        super().__init__(mid)
        if g.S[0, 0] < 0:
            m = g.J['materials'][0]
            for k in ('base', 'normal', 'emis', 'height', 'mr'):
                if (k == 'height' and 'parallax' in m.get('extras', {})) or (k != 'height' and g._slot(m, k)):
                    im = g.image(k)[:, ::-1].copy()
                    if k == 'normal': im[..., 2] = 255 - im[..., 2]
                    g.set_image(k, im, 0, q=92)
            p = g.P[0]; p['A']['TEXCOORD_0'][:, 0] = 1 - p['A']['TEXCOORD_0'][:, 0]; g.S[:, 0] *= -1; g.S[2, 0] += 1
from propsA_org import rev
BK = np.array([.035, .035, .037]); ST = np.array([.09, .09, .095])
def ring(g, x0, x1, yt, yb, **kw):
    """turned open sleeve between two side-view columns"""
    z0, a = g.yz(x0, yt); z1, b = g.yz(x1, yb); return rev(g, [0, (a + b) / 2, z0], [0, (a + b) / 2, z1], [(0, (a - b) / 2 * .93), (.12, (a - b) / 2), (.88, (a - b) / 2), (1, (a - b) / 2 * .93)], bone='weapon', **kw)
def blade(g, px, r=1.0, col=BK):
    """trigger blade"""
    g.strap(px, .0075 * r, .0045 * r, col=col)
def under(g, x0, x1, w, col=BK, n=4, th=.004):
    """seated plate with screws on the underside between two side-view columns"""
    zs = np.linspace(g.yz(x0, 0)[0], g.yz(x1, 0)[0], n); ys = [g.top(z, 0, -1) for z in zs]; ys = [y for y in ys if y is not None]
    if not ys: return
    y = min(ys); m = np.median(ys); g.box([0, m, (zs[0] + zs[-1]) / 2], [w * 2, th, abs(zs[-1] - zs[0])], bev=th * .3, color=col, bone='weapon', rough=.5, metal=.5)
    for z in zs[1:-1]: g.cyl([0, m - th * .4, z], [0, m - th * .75, z], w * .3, segs=14, color=col * 2.2, bone='weapon', rough=.35, metal=.8)
def side_bolts(g, px, r=.004, col=(.12, .12, .13)): g.screw([g.zy([p])[0] for p in px], r, col)
