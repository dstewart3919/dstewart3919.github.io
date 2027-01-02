"""Walker: the front and back pictures were projected flat, so the sides, shoulders and crown were smeared into bars, with white backdrop at the edges.
A new atlas is baked instead: every triangle is unwrapped along its own main direction, and each texel blends the front, back, side and top views of
the pictures in 3D, so there are no smears or seams. The face gets a brow, eye sockets, nose, cheeks, jaw and ears, and the head is held higher in the clips."""
import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes")
from heroes_kit import *
m = Model('walker'); p = m.P[0]
# ---- source pictures, with everything outside the figure filled from the nearest clean texel
def clean(key, bad=None):
    im = m.image(key).astype(np.float32); used = m.used_mask(im.shape)
    if bad is None:
        pale = (im.min(2) > 140) & (im.max(2) - im.min(2) < 40); near = cv2.dilate((~used).astype(np.uint8), np.ones((3, 3), np.uint8), iterations=8) > 0; bad = ~used | (pale & near); bad = cv2.dilate(bad.astype(np.uint8), np.ones((3, 3), np.uint8), iterations=2) > 0
    _, lb = cv2.distanceTransformWithLabels(bad.astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); idx = np.zeros(lb.max() + 1, int); fl = np.arange(lb.size); g = ~bad.ravel(); idx[lb.ravel()[g]] = fl[g]
    o = im.reshape(-1, 3)[idx[lb]].reshape(im.shape); s = cv2.GaussianBlur(o, (0, 0), 2.5); o[bad] = s[bad]; return o, bad
base, bad = clean('base'); hgt, _ = clean('height', bad); H, W = base.shape[:2]
uv = p['A']['TEXCOORD_0']; V = p['A']['POSITION']; front = uv[:, 0] < .5; fit = lambda s, a, b: np.linalg.lstsq(np.c_[V[s, a], np.ones(s.sum())], uv[s, b], rcond=None)[0]; FU, FV, BU, BV = fit(front, 0, 0), fit(front, 1, 1), fit(~front, 0, 0), fit(~front, 1, 1)
def look(im, x, y, fr):
    U, Q = (FU, FV) if fr else (BU, BV); u = np.clip((x * U[0] + U[1]) * W - .5, 0, W - 1.001); v = np.clip((y * Q[0] + Q[1]) * H - .5, 0, H - 1.001); i, j = u.astype(int), v.astype(int); a, b = (u - i)[:, None], (v - j)[:, None]
    return (im[j, i] * (1 - a) + im[j, i + 1] * a) * (1 - b) + (im[j + 1, i] * (1 - a) + im[j + 1, i + 1] * a) * b
# ---- weld the old picture seam, refine and model the head
part = m.L[0].copy(); key = np.c_[np.round(V * 1e5), part].astype(np.int64); _, fi, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.ravel()
nn = np.zeros((len(fi), 3)); np.add.at(nn, inv, p['A']['NORMAL']); p['F'] = inv[p['F']]; p['A'] = {a: x[fi] for a, x in p['A'].items()}; p['A']['NORMAL'] = unit(nn); m._lab()
# the head stopped at the mouth and the chin was painted on the thin neck behind it: draw the jaw down to where the picture has it
ishead = m.L[0] == m.L[0][m.P[0]['A']['POSITION'][:, 1].argmax()]
m.warp([ishead], lambda P: np.c_[P[:, 0] * (1 - .10 * np.clip((1.66 - P[:, 1]) / .03, 0, 1)), np.where(P[:, 1] < 1.70, 1.70 - (1.70 - P[:, 1]) * 1.47, P[:, 1]), P[:, 2] + .003 * np.clip((1.66 - P[:, 1]) / .03, 0, 1) * (P[:, 2] > 0)])
m.subdivide(m.sel(fn=lambda P: (P[:, 1] > 1.585) & (P[:, 2] > -.01) & (np.abs(P[:, 0]) < .12))); m.smooth(m.sel(fn=lambda P: P[:, 1] > 1.63), it=3, normals=None)
def sculpt(P):
    x, y, z = P.T; f = np.clip((z - .02) / .05, 0, 1); G = lambda cx, cy, sx, sy: np.exp(-((np.abs(x) - cx) / sx) ** 2 - ((y - cy) / sy) ** 2)
    ridge = lambda sx, y0, y1, a0, a1: np.exp(-(x / sx) ** 2) * np.interp(y, [y1 - .012, y1, y0, y0 + .015], [0, a1, a0, 0])
    d = -.0125 * G(.031, 1.692, .0155, .0105) + .0075 * G(.032, 1.7165, .022, .0075) + .003 * G(0, 1.716, .02, .01) + ridge(.0085, 1.700, 1.659, .006, .0185) + .006 * G(.011, 1.662, .007, .006) + .0055 * G(.047, 1.672, .014, .011) - .0085 * G(.043, 1.643, .016, .016) - .004 * G(0, 1.6285, .024, .0028) + .0035 * G(0, 1.636, .018, .004) + .003 * G(0, 1.621, .017, .004) - .003 * G(0, 1.6125, .02, .004) + .007 * G(0, 1.602, .018, .009) + .0045 * G(.05, 1.612, .016, .012) - .004 * G(.075, 1.70, .016, .02)
    dome = .013 * np.exp(-(x / .06) ** 2 - ((z - .005) / .07) ** 2) * np.clip((y - 1.80) / .04, 0, 1)
    return P + np.c_[0 * x, dome, d * f] + np.c_[np.sign(x) * (.0035 * G(.07, 1.665, .02, .012) - .004 * G(.075, 1.64, .02, .015)) * f, 0 * x, 0 * x]
m.warp(m.sel(fn=lambda P: (P[:, 1] > 1.58) & (np.abs(P[:, 0]) < .12)), sculpt); m.normals(m.sel(), 75)
# the jaw was weighted to the neck, so the face folded in two when the head moved: jaw, chin and cheeks ride on the head bone
p = m.P[0]; V = p['A']['POSITION']; J_, W_ = p['A']['JOINTS_0'], p['A']['WEIGHTS_0']; hb = m.bones.index('head'); ih = m.L[0] == m.L[0][V[:, 1].argmax()]; s_ = np.where(ih, 1, np.clip((V[:, 1] - 1.592) / .035, 0, 1) * (V[:, 1] > 1.55))
for i in np.where(s_ > 0)[0]:
    w0 = W_[i] * (1 - s_[i]); q = np.where((J_[i] == hb) & (W_[i] > 0))[0]; q = q[0] if len(q) else W_[i].argmin(); w0[q] = (w0[q] if J_[i][q] == hb else 0) + s_[i]; J_[i][q] = hb; W_[i] = w0 / w0.sum()
# ---- charts: part group x main direction
p = m.P[0]; V = p['A']['POSITION']; F = p['F']; N = unit(np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])); C = V[F].mean(1); jb = np.array(m.bones)[m.bone_of(0)][F[:, 0]]
Ns = N.copy()                                                      # smooth the face directions a little, so charts have clean borders
e = np.vstack([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); vn = np.zeros_like(V); w_ = m.P[0]['w']; vv = np.zeros((w_.max() + 1, 3)); np.add.at(vv, w_[F].ravel(), np.repeat(N, 3, 0)); Ns = unit(unit(vv)[w_[F]].mean(1))
arm = np.char.find(jb, 'arm') >= 0; arm |= np.char.find(jb, 'hand') >= 0; arm &= np.abs(C[:, 0]) > .2; grp = np.where(arm & (C[:, 0] > 0), 1, np.where(arm, 2, np.where(C[:, 1] > 1.6, 3, np.where((C[:, 1] < .80) & (C[:, 0] > 0), 4, np.where(C[:, 1] < .80, 5, 0)))))
az = np.abs(Ns[:, 2]) > .55; ax_ = np.abs(Ns[:, 0]) > np.abs(Ns[:, 1]); dr = np.where(az, np.where(Ns[:, 2] > 0, 0, 1), np.where(ax_, np.where(Ns[:, 0] > 0, 2, 3), np.where(Ns[:, 1] > 0, 4, 5)))
AX = {0: (0, 1), 1: (0, 1), 2: (2, 1), 3: (2, 1), 4: (0, 2), 5: (0, 2)}; boxes = []
for g in range(6):
    for d in range(6):
        t = (grp == g) & (dr == d)
        if t.any(): q = V[F[t]][:, :, AX[d]].reshape(-1, 2); boxes.append((g, d, q.min(0), np.ptp(q, 0)))
def pack(ppm, S, pad=6):
    x = y = h = 0; out = {}
    for g, d, lo, sz in sorted(boxes, key=lambda b: -b[3][1]):
        w, k = int(sz[0] * ppm) + 2 * pad, int(sz[1] * ppm) + 2 * pad
        if x + w > S[0]: x = 0; y += h; h = 0
        if y + k > S[1]: return None
        out[g, d] = (x + pad, y + pad, lo); x += w; h = max(h, k)
    return out
SZ = (2048, 2048); ppm = 1000
while pack(ppm, SZ) is None: ppm -= 8
PK = pack(ppm, SZ); print('atlas', SZ, 'at', ppm, 'texels/m')
fv = np.zeros((len(F), 3, 2)); 
for (g, d), (ox, oy, lo) in PK.items(): t = (grp == g) & (dr == d); q = V[F[t]][:, :, AX[d]]; fv[t] = (q - lo) * ppm + [ox, oy]
ck = grp * 6 + dr; k2 = np.c_[F.ravel(), np.repeat(ck, 3)]; _, fi, inv = np.unique(k2, axis=0, return_index=True, return_inverse=True); VN = p['A']['NORMAL']; p['A'] = {a: x[k2[fi, 0]] for a, x in p['A'].items()}; T = fv.reshape(-1, 2)[fi]; p['A']['TEXCOORD_0'] = T / SZ; p['F'] = F = inv.reshape(-1, 3); V, VN = p['A']['POSITION'], p['A']['NORMAL']; m._lab()
# ---- bake: position, normal and group of every texel
Pm = np.zeros((SZ[1], SZ[0], 3), np.float32); Nm = Pm.copy(); Gm = np.full((SZ[1], SZ[0]), -1, np.int8)
for i, f in enumerate(F):
    t = T[f] - .5; x0, y0 = np.floor(t.min(0)).astype(int) - 1; x1, y1 = np.ceil(t.max(0)).astype(int) + 2; gx, gy = np.meshgrid(np.arange(x0, x1), np.arange(y0, y1)); a, b, c = t; D = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
    if abs(D) < 1e-9: continue
    l0 = ((b[1] - c[1]) * (gx - c[0]) + (c[0] - b[0]) * (gy - c[1])) / D; l1 = ((c[1] - a[1]) * (gx - c[0]) + (a[0] - c[0]) * (gy - c[1])) / D; l = np.stack([l0, l1, 1 - l0 - l1], -1); ok = (l > -.02).all(-1) & (gx >= 0) & (gy >= 0) & (gx < SZ[0]) & (gy < SZ[1])
    Pm[gy[ok], gx[ok]] = l[ok] @ V[f]; Nm[gy[ok], gx[ok]] = l[ok] @ VN[f]; Gm[gy[ok], gx[ok]] = grp[i]
M = Gm >= 0; Q = Pm[M].astype(float); N = unit(Nm[M]); G = Gm[M]; x, y, z = Q.T; wf = np.clip(N[:, 2], 0, 1) ** 3; wb = np.clip(-N[:, 2], 0, 1) ** 3; ws = np.abs(N[:, 0]) ** 3; wt = np.abs(N[:, 1]) ** 3
hd = G == 3; ar = (G == 1) | (G == 2); lg = G >= 4; wf[hd] *= 2.2                    # the face keeps its picture
# limb centre and half width by height, to fold the pictures round the sides
def prof(s, t, a, n=60):
    b = np.linspace(t[s].min(), t[s].max() + 1e-6, n + 1); k = np.clip(np.digitize(t[s], b) - 1, 0, n - 1); lo = np.full(n, np.nan); hi = lo.copy()
    for i in range(n):
        q = a[s][k == i]
        if len(q): lo[i], hi[i] = q.min(), q.max()
    c = (b[1:] + b[:-1]) / 2; g = np.isfinite(lo); s_ = lambda v: cv2.GaussianBlur(np.interp(c, c[g], v[g])[None], (0, 0), 1.2)[0]; return np.interp(t, c, s_(lo)), np.interp(t, c, s_(hi))
def shade(im):
    out = np.zeros((len(Q), 3)); cf, cb = look(im, x, y, True), look(im, x, y, False); cs = np.zeros_like(cf); ct = np.zeros_like(cf); sm = lambda v, w: np.clip(.5 + v / w, 0, 1)[:, None]
    for g in range(6):
        s = G == g
        if not s.any(): continue
        if g in (1, 2):                                          # arms lie along x: 'side' is top and bottom
            lo, hi = prof(s, x, y); lo, hi = lo[s], hi[s]; zl, zh = prof(s, x, z); zc = (zl + zh)[s] / 2; d = np.abs(z[s] - zc); up = N[s, 1] > 0; e = np.where(up, hi - .006 - d, lo + .006 + d); f = sm(z[s] - zc, .02); ct[s] = look(im, x[s], e, True) * f + look(im, x[s], e, False) * (1 - f); cs[s] = ct[s]
        else:
            lo, hi = prof(s, y, x); zl, zh = prof(s, y, z); lo, hi, zc = lo[s], hi[s], (zl + zh)[s] / 2; d = np.abs(z[s] - zc) * (.38 if g == 3 else 1); r = N[s, 0] > 0; mid = (lo + hi) / 2; hw = (hi - lo) / 2; e = np.where(r, 1, -1) * np.maximum(hw * .95 - d, hw * .12) + mid; f = sm(z[s] - zc - (.02 if g == 3 else 0), .03); cs[s] = look(im, e, y[s], True) * f + look(im, e, y[s], False) * (1 - f)
            if g == 3: hy = V[:, 1].max(); ct[s] = look(im, np.clip(x[s] * .8, -.06, .06), hy - .088 + np.clip(z[s], -.1, .1) * .3, False) * (.72 if im is base else 1)
            elif g == 0: ct[s] = look(im, x[s], np.minimum(y[s], 1.52) - .055 + np.where(z[s] > 0, z[s] * .8, 0) * 0 - np.abs(z[s]) * .6, False)
            else: zf = z[s & (y < .12)].max(); ct[s] = look(im, x[s], np.where(y[s] < .16, .05 + (zf - z[s]) * .5, y[s]), True)      # boots: the toe cap runs back into the laces
    W4 = np.stack([wf, wb, ws, wt], 1); W4 = W4 / W4.sum(1, keepdims=True); o = np.stack([cf, cb, cs, ct], 1); res = np.zeros((SZ[1], SZ[0], 3), np.float32); q_ = (o * W4[..., None]).sum(1)
    if im is base: q_[hd] *= [.80, .83, .82]
    res[M] = q_
    _, lb = cv2.distanceTransformWithLabels((~M).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); idx = np.zeros(lb.max() + 1, int); fl = np.arange(lb.size); idx[lb.ravel()[M.ravel()]] = fl[M.ravel()]; return res.reshape(-1, 3)[idx[lb]].reshape(res.shape)
B = shade(base); m.set_image('base', B, q=86); m.set_image('height', cv2.GaussianBlur(shade(hgt), (0, 0), .8), q=80); cv2.imwrite('/tmp/rv/tmp_heroes/w_new.jpg', cv2.resize(B, None, fx=.5, fy=.5))
par = m.J['materials'][0]['extras']['parallax']; par['depth'] = [.0022 * ppm / SZ[0]] * 2
# the unused maps of the old picture layout go
keep = {m.J['materials'][0]['pbrMetallicRoughness']['baseColorTexture']['index'], par['texture']}; old = sorted(keep); mp = {o: i for i, o in enumerate(old)}; src = [m._tex(o) for o in old]; m.J['images'] = [m.J['images'][s] for s in src]; m.J['textures'] = [{'extensions': {'EXT_texture_webp': {'source': i}}} for i in range(len(old))]; m.J['materials'][0]['pbrMetallicRoughness']['baseColorTexture']['index'] = mp[m.J['materials'][0]['pbrMetallicRoughness']['baseColorTexture']['index']]; par['texture'] = mp[par['texture']]
# ---- ears
for sg in (1, -1):
    q = m.ray([sg * .5, 1.682, -.004], [-sg, 0, 0]); q = q if q is not None else np.array([sg * .09, 1.682, -.004]); th = np.linspace(-.4 * np.pi, 1.25 * np.pi, 22); rr = 1 - .28 * (np.cos(th - .5 * np.pi) < 0); P_ = np.stack([np.full(22, q[0] + sg * .0095) + sg * .003 * np.sin(th), q[1] + .0265 * np.sin(th) * rr + .002, q[2] - .004 - .0155 * np.cos(th)], 1); P_[0, 0] = P_[-1, 0] = q[0] - sg * .002
    SK = dict(bone='head', color=(.30, .20, .145), rough=.8, metal=0., wear=.3); m.tube(P_, np.r_[.002, np.full(20, .0036), .002], 8, **SK); m.tube([[q[0] - sg * .003, q[1] + .02, q[2] - .004], [q[0] + sg * .006, q[1] + .008, q[2] - .008], [q[0] + sg * .006, q[1] - .008, q[2] - .006], [q[0] - sg * .003, q[1] - .018, q[2] + .002]], [.009, .0105, .009, .006], 12, **SK)
# ---- the head hung so low that the face was never seen
qa = lambda d: np.r_[np.sin(np.radians(d) / 2), 0, 0, np.cos(np.radians(d) / 2)]
def rmul(a, b): x1, x2 = a[:, :3], b[:3]; return np.c_[a[:, 3:] * x2 + b[3] * x1 + np.cross(x1, x2), a[:, 3] * b[3] - x1 @ x2]
for c, d in (('Idle', -36), ('Shamble', -36), ('Lunge', -42), ('Collapse', -26)):
    try: m.clip(c, 'head', lambda t, q, d=d: rmul(q, qa(d)))
    except KeyError as e_: print('no head keys', c)
m.save()
