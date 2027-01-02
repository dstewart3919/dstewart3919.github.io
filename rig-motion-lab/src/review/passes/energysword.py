"""Energy sword: the blade was one flat white blob. The core glow is lowered so the wedge has a readable face, with a hot cutting edge and two veins,
and one real emissive material stops the automatic glow from whitening the grip and receiver."""
import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes")
from heroes_kit import *
m = Model('energysword')
m.delete(m.sel(parts=[4])); k = Kit(m)
BODY = k.mat('Blade body', rough=.2, wear=0, glow=.2); EDGE = k.mat('Blade edge', rough=.2, wear=0, glow=.8); VEIN = k.mat('Blade veins', rough=.2, wear=0, glow=.62)
ys = np.r_[np.linspace(.33, .95, 34), np.linspace(.96, 1.05, 10)]; xe = np.interp(ys, [.33, .45, .6, .8, .9, .95, 1.0, 1.05], [-.046, -.0505, -.052, -.050, -.0435, -.036, -.02, .004]); xb = np.interp(ys, [.33, .98, 1.05], [.013, .013, .0055])
f = np.clip((xb - xe) / .06, .06, 1); bev = xe + .011 * f; zc = .0048 * np.clip(f * 1.3, .25, 1); zb = .0026 * np.clip(f * 1.3, .25, 1)
def strip(cols, mat, color):                      # cols: list of (x, z) arrays round the closed section
    n = len(ys); q = len(cols); V = np.vstack([np.stack([x, ys, z + 0 * ys], 1) for x, z in cols]); i = np.arange(n - 1); F = []
    for a in range(q): b = (a + 1) % q; F += [np.stack([a * n + i, b * n + i, b * n + i + 1], 1), np.stack([a * n + i, b * n + i + 1, a * n + i + 1], 1)]
    for e, w in ((0, 1), (n - 1, -1)): F += [np.array([[0 * n + e, (c + 1) * n + e, c * n + e][::w] for c in range(1, q - 1)])]
    F = np.vstack(F); a, b, c = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]; o = V.mean(0)
    if (np.cross(a - o, b - o) * (c - o)).sum() < 0: F = F[:, ::-1]
    m.add(V, F, bone='weapon', color=color, mat=mat, angle=25, wear=0)
strip([(bev, zb), (xb, zc), (xb, -zc), (bev, -zb)], BODY, (.05, .42, 1.0))
strip([(xe, 0 * ys), (bev, zb * 1.02), (bev, -zb * 1.02)], EDGE, (.35, .85, 1.0))
for fr, w in ((.38, .0011), (.62, .0016)):         # two bright veins that follow the edge, a hair proud of each face
    for d in (1, -1):
        yy = np.linspace(.35, .93 + .03 * fr, 40); a = np.interp(yy, ys, bev); b = np.interp(yy, ys, xb); z = np.interp(yy, ys, zb) * (1 - fr) + np.interp(yy, ys, zc) * fr; x = a + (b - a) * fr + .0012 * np.sin(yy * 60 + fr * 9)
        m.tube(np.stack([x, yy, d * z], 1), np.r_[.0003, np.full(38, w), .0002], segs=6, bone='weapon', color=(.55, .95, 1.0), mat=VEIN, wear=0)
c = m.ray([.0, .2, 1], [0, 0, -1])
for d in (1, -1):
    for x in (-.012, 0, .012):
        c = m.ray([x, .223, d], [0, 0, -d])
        if c is not None: quiet_glow(m, 'weapon', c, .003, (0, 0, d), (.15, .85, 1))
k.finish(ao=False); m.save()
