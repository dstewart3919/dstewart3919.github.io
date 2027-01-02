"""Megalodon: good shape, but toy-clean paint, black and white dashes along the fin edges and a small dull eye. Darker back that fades through a
mottled flank to the white belly, clean fin edges with dusky tips, nostrils and a ridge over a larger eye, bite scars, a less glossy hide."""
import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes")
from heroes_kit import *
m = Model('meg'); p = m.P[0]
s = m.sel(parts=[97]); m.scale(s, 1.22); s = m.sel(parts=[98]); m.scale(s, 1.22)
def head(P):
    x, y, z = P.T; ax = np.abs(x); sg = np.sign(x); G = lambda c, r: np.exp(-(((ax - c[0]) / r[0]) ** 2 + ((y - c[1]) / r[1]) ** 2 + ((z - c[2]) / r[2]) ** 2)); tip = np.clip((z - 6.6) / 1.4, 0, 1)
    o = P.copy(); o[:, 0] *= 1 - .16 * tip ** 1.5 * np.clip(1 + (y - .1) * .5, .5, 1); o[:, 1] = y - .10 * tip ** 2 * np.clip((y + .1) / .5, 0, 1); br = G((.92, .50, 6.48), (.35, .085, .34)); o[:, 0] += sg * .055 * br; o[:, 1] += .02 * br; pit = G((.93, .3, 6.45), (.3, .17, .17)); o[:, 0] -= sg * .035 * pit; return o
hs = m.sel(prim=0, fn=lambda P: P[:, 2] > 5.6); m.warp(hs, head); m.normals(m.sel(prim=0, fn=lambda P: P[:, 2] > 5.5), 70); p = m.P[0]
for sx in (-1, 1):                                                 # nostrils: slanted slots under the snout
    q = m.ray([sx * .40, -2.5, 7.45], [0, 1, 0], m.sel(prim=0))
    if q is not None: m.lathe(q + [0, -.012, 0] + np.array([sx * .075, 0, -.045]), q + [0, -.012, 0] - np.array([sx * .075, 0, -.045]), [(0, .006), (.15, .024), (.5, .034), (.85, .024), (1, .006)], 14, bone='head', color=(.012, .011, .012), rough=.6, metal=0., wear=0, angle=70)
p = m.P[0]; V, C, D, N = [p['A'][k] for k in ('POSITION', 'COLOR_0', '_DETAIL', 'NORMAL')]; x, y, z = V.T; rs = np.random.default_rng(5)
def noise(f, n=26, g=(1, 1, 1)): K = rs.normal(size=(n, 3)) * f * np.array(g); return np.sin(V @ K.T + rs.uniform(0, 6.28, n)).mean(1) * np.sqrt(2 * n) * .5
n1, n2, n3 = noise(1.1), noise(3.6), noise(11.)
mouth = (D[:, 3] > .15) | (C[:, 0] > C[:, 2] * 1.35 + .02); gill = D[:, 0] > .2; bn = np.array(m.bones)[m.bone_of(0)]
fin = np.isin(bn, ['pec_L', 'pec_L2', 'pec_R', 'pec_R2', 'dorsal', 'caudal']) | (np.abs(x) > 1.7) | (y > 1.75)
bw = np.interp(z, [-6, -4, -1, 2, 5, 7, 8], [.12, .05, -.10, -.18, -.12, -.10, -.02]); t = np.clip((bw - y) / .16 + .5 + .55 * n1 + .35 * n2, 0, 1); t = t * t * (3 - 2 * t)          # 1 = belly
back = np.array([.050, .064, .078]); mid = np.array([.115, .135, .152]); bel = np.array([.66, .645, .60]); h = np.clip((y - bw) / 1.3, 0, 1)[:, None]; top = mid * (1 - h) + back * h; top = top * (1 + .20 * n2 + .13 * n3)[:, None]; dap = np.clip(n2 - .75, 0, 1)[:, None] * np.exp(-((y - bw - .28) / .24) ** 2)[:, None]; top = top * (1 - .5 * dap) + bel * .5 * dap
col = top * (1 - t[:, None]) + bel * (1 + .05 * n3)[:, None] * t[:, None]
pec = np.isin(bn, ['pec_L', 'pec_L2', 'pec_R', 'pec_R2']) & (np.abs(x) > 1.25); u = np.clip(.5 - N[:, 1] * 2.2 + .2 * n2, 0, 1)[:, None]; tipd = np.clip((np.abs(x) - 3.0) / 1.0 + .25 * n2, 0, 1)[:, None]; pc = (mid * .92 * (1 + .18 * n2)[:, None]) * (1 - u) + bel * u; pc = pc * (1 - .8 * tipd) + back * .7 * .8 * tipd; col[pec] = pc[pec]
do = fin & ~pec; dc = mid * .85 * (1 + .18 * n2 + .1 * n3)[:, None]; td = np.clip(np.where(z < -5.5, (np.abs(y - .3) - 1.6) / 1.1, (y - 2.2) / .9), 0, 1)[:, None]; dc = dc * (1 - .5 * td) + back * .8 * .5 * td; col[do & ~((y < bw) & (z > -5.5))] = dc[do & ~((y < bw) & (z > -5.5))]
keep = mouth | gill; w_ = np.zeros((p['w'].max() + 1, 3)); c_ = np.zeros(len(w_)); np.add.at(w_, p['w'], col); np.add.at(c_, p['w'], 1); col = (w_ / c_[:, None])[p['w']]; C[~keep, :3] = np.clip(col, 0, 1)[~keep]; D[~keep, 1] = np.where(pec, u[:, 0], np.where(do, 0, t))[~keep]
# old bites and scrapes: pale raked lines on the flank
for sx, z0, y0, L_, a in ((1, 2.4, .85, 1.1, .5), (1, 2.55, .75, 1.0, .5), (1, 2.7, .64, .8, .5), (-1, -.4, .55, 1.2, -.35), (-1, -.3, .42, 1.0, -.35), (1, -2.4, .5, .7, .9), (-1, 4.2, .9, .6, 1.1)):
    dz, dy = z - z0, y - y0; al = dz * np.cos(a) + dy * np.sin(a); ac = -dz * np.sin(a) + dy * np.cos(a) - .05 * np.sin(al * 5); k_ = (np.sign(x) == sx) & (np.abs(al) < L_ / 2) & ~keep; f = np.exp(-(ac / .017) ** 2) * np.clip((L_ / 2 - np.abs(al)) * 6, 0, 1) * k_; C[:, :3] = C[:, :3] * (1 - .65 * f)[:, None] + np.array([.42, .40, .38]) * .65 * f[:, None]
M = m.J['materials'][0]; M['pbrMetallicRoughness']['roughnessFactor'] = .56; M['normalTexture']['scale'] = .5
m.save()
