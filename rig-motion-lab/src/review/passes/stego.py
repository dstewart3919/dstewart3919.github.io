"""Stegosaurus: the skin looked knitted (rows of identical scales) and the limbs were ringed like a spring. Leather-like dinosaur hide in place of the
row pattern, finer and fainter folds only at the joints, shoulders and hips blended into the body, a back pattern and warmer, flushed plates."""
import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes")
from heroes_kit import *
m = Model('stego'); p = m.P[0]
# hide: the rex's Leather set from the same generator
r = Model('rex')
for k in ('base', 'normal', 'height'): a = r.image(k); m.set_image(k, a, q=74)
M = m.J['materials'][0]; M['extras']['texTile'] = 2.4; M['extras']['parallax'].update(depth=[.05, .05], source='parallax-texture-generator: Leather'); M['normalTexture']['scale'] = .6; M['pbrMetallicRoughness']['roughnessFactor'] = .7
# the rex's scanned-looking skin layers (body, belly, legs, head) at half size, blended by region
ids = {}
for k, i in (('albedo', 0), ('normal', 1), ('spec', 2)):
    v = r.J['bufferViews'][r.J['images'][i]['bufferView']]; o = v.get('byteOffset', 0); im = cv2.imdecode(np.frombuffer(r.B[o:o + v['byteLength']], np.uint8), 1); im = cv2.resize(im, None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA)
    m.J['images'].append(dict(name='hide_' + k, mimeType='image/webp', _new=cv2.imencode('.webp', im, [cv2.IMWRITE_WEBP_QUALITY, 50])[1].tobytes())); m.J['textures'].append({'extensions': {'EXT_texture_webp': {'source': len(m.J['images']) - 1}}}); ids[k] = len(m.J['textures']) - 1
M['extras']['photoMaps'] = dict(ids, tileMeters=2.6, layers=['body', 'belly', 'legs', 'head'], grid=2, source="the Rex skin's layers")
# shoulders and hips stood off the body like balls
for x in (1, -1):
    for c, rad, it in (((.62, 1.62, 2.12), .62, 26), ((.62, 1.95, -.45), .75, 18), ((.35, 1.62, 2.75), .45, 14)):
        c = np.array(c) * [x, 1, 1]; m.smooth(m.sel(prim=0, fn=lambda P: np.linalg.norm(P - c, axis=1) < rad), it, .55, weight=lambda P: np.clip(1.25 - np.linalg.norm(P - c, axis=1) / rad, 0, 1), normals=None)
def slim(P):                                                       # draw the shoulder ball in, fill the hollow in front of and behind it
    x, y, z = P.T; s = np.sign(x); a = np.exp(-((z - 2.14) / .42) ** 2 - ((y - 1.62) / .38) ** 2); b = np.exp(-((z - 1.45) / .4) ** 2 - ((y - 1.45) / .4) ** 2); c = np.exp(-((z - 2.75) / .3) ** 2 - ((y - 1.5) / .3) ** 2); f = np.clip((np.abs(x) - .15) / .3, 0, 1)
    return P + np.c_[s * f * (-.075 * a + .03 * b + .05 * c), 0 * x, 0 * x]
m.warp(m.sel(prim=0), slim); m.normals(m.sel(prim=0), 80)
p = m.P[0]; V = p['A']['POSITION']; D = p['A']['_DETAIL']; C = p['A']['COLOR_0']; N = p['A']['NORMAL']; x, y, z = V.T
bn = np.array(m.bones)[m.bone_of(0)]; R = np.zeros((len(V), 4)); lg = np.clip((1.35 - y) / .5, 0, 1) * np.isin(bn, [b for b in m.bones if b[-2:] in ('_L', '_R')]); hd = np.clip((z - 3.2) / .35, 0, 1); be = np.clip(.3 - N[:, 1] * .8, 0, 1) * (1 - lg) * (1 - hd); R[:, 2] = lg; R[:, 3] = hd * .8; R[:, 1] = be; R[:, 0] = np.clip(1 - R[:, 1:].sum(1), .02, 1); p['A']['_REGION'] = R / R.sum(1, keepdims=True); p['T']['_REGION'] = (5121, True)
J_ = lambda q, r_: np.clip(1 - np.linalg.norm(V - np.array(q), axis=1) / r_, 0, 1)
near = np.max([J_(m.pivot(b) * [1, 1, 1], .42) for b in ('shin_L', 'shin_R', 'foot_L', 'foot_R', 'fore_L', 'fore_R', 'hand_L', 'hand_R', 'neck1', 'neck2', 'arm_L', 'arm_R')], 0); D[:, 0] = np.minimum(D[:, 0], .16 + .40 * near); D[:, 2] = np.clip(D[:, 2] * .6 + .12, 0, 1)
p['A']['_FOLD'] *= .62
# colour: olive back with broken dark bars, buff belly and throat, dusty feet
rs = np.random.default_rng(4); K = rs.normal(size=(24, 3)) * [2.2, 2.2, 1.4]; ph = rs.uniform(0, 6.28, 24); nz = np.sin(V @ K.T + ph).mean(1) * 2.2; K2 = rs.normal(size=(24, 3)) * 6; n2 = np.sin(V @ K2.T + ph).mean(1) * 2.2
col = np.array([.072, .061, .029]) * np.ones((len(V), 1)); up = np.clip(N[:, 1] * .7 + .45 + .25 * nz, 0, 1)[:, None]; bar = np.clip((np.sin(z * 4.6 + 1.3 * nz + .5 * np.abs(x)) - .15) * 2.2, 0, 1)[:, None] * np.clip((y - 1.2) / .8, 0, 1)[:, None] * np.clip(up * 1.3, 0, 1)
buff = np.array([.21, .155, .075]); dark = np.array([.022, .022, .013]); legs = np.isin(np.array(m.bones)[m.bone_of(0)], [b for b in m.bones if b[-2:] in ('_L', '_R')]); under = np.clip(.35 - N[:, 1] * .9 + .2 * nz, 0, 1)[:, None] * ~legs[:, None]; foot = np.clip((.55 - y) / .45, 0, 1)[:, None] * legs[:, None]
col = col * (1 - .78 * bar) + dark * .78 * bar; col = col * (1 - .7 * under) + buff * .7 * under; col = col * (1 - .5 * foot) + np.array([.12, .095, .06]) * .5 * foot; col *= (1 + .16 * n2)[:, None]; mouth = C[:, 0] > C[:, 1] * 2.2; C[~mouth, :3] = np.clip(col, 0, 1)[~mouth]
# plates: dark horn roots, rust flush, pale rim
q = m.P[1]; V = q['A']['POSITION']; C = q['A']['COLOR_0']; L = m.L[1]; big = np.zeros(len(V), bool)
for l in np.unique(L):
    s = L == l; lo, hi = V[s].min(0), V[s].max(0)
    if hi[1] - lo[1] < .24 or lo[1] < 1.1 or V[s][:, 2].mean() < -3.6: continue
    h = ((V[s, 1] - lo[1]) / (hi[1] - lo[1]))[:, None]; f = np.sin(np.clip(h, 0, 1) * np.pi * .95) ** 1.2; st = (.5 + .5 * np.sin(V[s, 2] * 95 + np.sin(V[s, 1] * 23) * 1.3))[:, None]; C[s, :3] = np.clip(C[s, :3] * (1 - .55 * f) + np.array([.16, .055, .025]) * .55 * f * (.7 + .5 * st), 0, 1)
m.save()
