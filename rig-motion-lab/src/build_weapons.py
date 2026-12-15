"""Weapons from the 4-view weapon sheets (top and side on the left, front and back on the right), one model each.
Interpretations of the sheets, not exact replicas. Each model is built in code against its sheet:
  * the side view is cut out from the light-grey studio background (contact shadows removed) and measured;
  * the body is a two-sided "pillow" laid over the side outline: its thickness comes from the top view's width at each
    point along the barrel, rounded off at the edges (thin parts such as claws, prongs and guards get round sections);
  * the sheet itself is the paint: side view projected on side-facing surfaces, top view on up-facing ones
    and the muzzle-on and butt-end views on the faces at each end (a "Projected picture" material, ID 7 in MODEL-FORMAT.md), with normal and height maps made by the user's
    Parallax Texture Generator from that picture (photo mode, used with parallax) and a glow map from the lit strips;
  * a muzzle flash (mech hardware, glowing) is parked inside the body and moved out only during Fire.
Bones: root, weapon (grip), flash. Clips: Display, Fire, Inspect.
Export, occlusion bake and GLB writing come from build_hypercar.export(), as for the other models.
   python3 build_weapons.py 01 02 ...      (sheets from $WEAPON_SHEETS, scratch files in $WEAPON_WORK)"""
import sys, os, io, glob, csv, subprocess
import numpy as np, cv2
from PIL import Image
from scipy import ndimage
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import build_hypercar as H
from mech_model import PARTS, Fr, cyl

SHEETS = os.environ.get('WEAPON_SHEETS', '/workspace/weapons-library'); WORK = os.environ.get('WEAPON_WORK', '/workspace/repos/weapon-work'); OUT = os.path.dirname(HERE) + '/'
PTOOL = os.environ.get('PTOOL_RUNNER', os.path.join(WORK, 'run_parallax_tool.py'))     # src/run_parallax_tool.py with its paths pointed at a local copy of the tool
B = 'weapon'; Y0 = 0.32
LENGTH = {'pistol': 0.27, 'revolver': 0.30, 'smg': 0.62, 'rifle': 1.0, 'assault rifle': 0.95, 'shotgun': 1.0, 'sniper': 1.3, 'heavy cannon': 1.35, 'launcher': 1.15,
          'lmg': 1.15, 'minigun': 1.2, 'crossbow': 0.85, 'flamethrower': 1.1, 'carbine': 0.85, 'grenade launcher': 0.8, 'dmr': 1.15}

# ------------------------------------------------------------------ cut-out
def bgfit(img):
    lab = cv2.cvtColor(img, cv2.COLOR_BGR2LAB).astype(np.float32); Hh, W = lab.shape[:2]
    yy, xx = np.mgrid[0:Hh, 0:W]; xs = xx / W; ys = yy / Hh; A = np.stack([np.ones_like(xs), xs, ys, xs * xs, ys * ys, xs * ys], -1).reshape(-1, 6)
    m = np.zeros((Hh, W), bool); m[:12] = m[-12:] = True; m[:, :12] = m[:, -12:] = True
    for it in range(4):
        bg = np.zeros_like(lab)
        for c in range(3):
            coef, *_ = np.linalg.lstsq(A[m.ravel()], lab[..., c].ravel()[m.ravel()], rcond=None); bg[..., c] = (A @ coef).reshape(Hh, W)
        m = np.linalg.norm(lab - bg, axis=2) < (8 if it < 3 else 6)
    return lab, bg
def segment(img, shadow_dl=115, peel=10):
    """Foreground mask: differs from the fitted background, minus soft grey contact shadows (smooth, colourless, darker)."""
    Hh, W = img.shape[:2]; lab, bg = bgfit(img); dL = lab[..., 0] - bg[..., 0]; dC = np.hypot(lab[..., 1] - bg[..., 1], lab[..., 2] - bg[..., 2]); L = lab[..., 0]
    mu = cv2.GaussianBlur(L, (0, 0), 1.5); sd = np.sqrt(np.maximum(cv2.GaussianBlur(L * L, (0, 0), 1.5) - mu * mu, 0)); sdb = cv2.GaussianBlur(sd, (0, 0), 2)
    m1 = cv2.GaussianBlur(L, (0, 0), 0.8); sd1 = cv2.GaussianBlur(np.sqrt(np.maximum(cv2.GaussianBlur(L * L, (0, 0), 0.8) - m1 * m1, 0)), (0, 0), 0.7)
    shadow = ((dC < 3.5) & (dL < -5) & (dL > -shadow_dl) & (sdb < 7)) | ((dC < 7) & (dL < -5) & (dL > -0.8 * shadow_dl) & ((sdb < 4.5) | (sd1 < 1.6)))
    fg = (((np.abs(dL) > 14) | (dC > 7)) & ~shadow).astype(np.uint8)
    fg = cv2.morphologyEx(fg, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)); fg = cv2.morphologyEx(fg, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    soft = (dC < 10) & (dL < -3) & (dL > -125) & (sdb < 9)                       # contact shadow still touching the underside: trim it column by column from below
    for x in range(W):
        ys = np.nonzero(fg[:, x])[0]
        for y in ys[::-1]:
            if not soft[y, x]: break
            fg[y, x] = 0
    fg = cv2.morphologyEx(fg, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)); fg = cv2.morphologyEx(fg, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
    inv = (1 - fg).astype(np.uint8); n, lb, st, _ = cv2.connectedComponentsWithStats(inv, 4); dd = np.abs(dL) + dC
    for i in range(1, n):                                                       # fill pale enclosed patches; keep real holes (trigger guards) that show background
        x, y, w, h, a = st[i]
        if x == 0 or y == 0 or x + w >= W or y + h >= Hh: continue
        if a < 40 or np.median(dd[lb == i]) > 10: fg[lb == i] = 1
    soft2 = ((dC < 12) & (dL < -3) & (dL > -85)).astype(np.uint8); k3 = np.ones((3, 3), np.uint8)
    for _ in range(peel):                                                       # peel the tight contact-shadow halo off the outline from outside in (it made pale lips under grips and magazines)
        rm = fg & (1 - cv2.erode(fg, k3)) & soft2
        if not rm.any(): break
        fg[rm > 0] = 0
    fg = cv2.morphologyEx(fg, cv2.MORPH_OPEN, k3)
    return fg, sdb
def views(fgs):
    fg, sdb = fgs
    Hh, W = fg.shape; n, lb, st, cen = cv2.connectedComponentsWithStats(fg, 8); blobs = [(st[i, 4], i) for i in range(1, n) if st[i, 4] > 300]
    def pick(cond):
        c = [(a, i) for a, i in blobs if cond(cen[i])]
        if not c: return None
        i = max(c)[1]; keep = lb == i; x, y, w, h = st[i, :4]
        for a, j in blobs:                                                      # detached bits inside the same box (prong tips)
            xj, yj, wj, hj = st[j, :4]
            if j != i and cond(cen[j]) and xj > x - 25 and xj + wj < x + w + 25 and yj > y - 25 and yj + hj < y + h + 25 and a > 60 and sdb[lb == j].mean() > 8: keep |= lb == j
        return keep.astype(np.uint8)
    xl = W * 0.70
    return dict(side=pick(lambda c: c[0] < xl and c[1] > Hh * 0.45), top=pick(lambda c: c[0] < xl and c[1] < Hh * 0.55),
                front=pick(lambda c: c[0] > xl and c[1] < Hh * 0.5), back=pick(lambda c: c[0] > xl and c[1] >= Hh * 0.5))
def bbox(m):
    ys, xs = np.nonzero(m); return xs.min(), xs.max(), ys.min(), ys.max()

# ------------------------------------------------------------------ the model
def prof(t, p): return np.clip(1 - (1 - np.clip(t, 0, 1)) ** p, 0, 1) ** (1 / p)
def build_weapon(spec):
    sheet = spec['sheet']; img = cv2.imread(sheet); Hh, W = img.shape[:2]
    v = views(segment(img, spec.get('shadow_dl', 115), spec.get('peel', 10))); side, top = v['side'], v['top']
    if spec.get('largest_only'):                                                # drop small disconnected islands (floating specks) from the side and top cut-outs
        for k_ in ('side', 'top'):
            m_ = v[k_]; n_, lb_, st_, _ = cv2.connectedComponentsWithStats(m_, 8); big = 1 + int(np.argmax(st_[1:, 4]))
            v[k_] = (m_ * ((lb_ == big) | (st_[lb_, 4] > spec['largest_only'] * st_[big, 4]))).astype(np.uint8)
    side, top = v['side'], v['top']
    if spec.get('side_cut'): side[:, :spec['side_cut'][0]] = 0; side[:, spec['side_cut'][1]:] = 0
    sx0, sx1, sy0, sy1 = bbox(side); tx0, tx1, ty0, ty1 = bbox(top)
    colh = side.sum(0)[sx0:sx1 + 1].astype(float); k = max(len(colh) // 7, 4)
    muzzle = spec.get('muzzle') or ('left' if colh[:k].mean() < colh[-k:].mean() else 'right'); sgn = 1.0 if muzzle == 'left' else -1.0
    SPX = spec['length'] / (sx1 - sx0)
    # top view: half width per side-view column (top view assumed in the same orientation unless top_flip)
    tw = np.zeros(W); tcn = np.zeros(W)
    tcols = np.arange(tx0, tx1 + 1); runs = [np.nonzero(top[:, x])[0] for x in tcols]
    thw = np.array([(r.max() - r.min()) / 2 if len(r) else 0 for r in runs]); tcc = np.array([(r.max() + r.min()) / 2 if len(r) else (ty0 + ty1) / 2 for r in runs])
    thw = ndimage.median_filter(thw, 9); scale = (sx1 - sx0) / (tx1 - tx0)
    xs_side = np.arange(W).astype(float); f = np.clip((xs_side - sx0) / (sx1 - sx0), 0, 1)
    if spec.get('top_flip'): f = 1 - f
    xt = tx0 + f * (tx1 - tx0); hw_side = np.interp(xt, tcols, thw) * scale * spec.get('width', 1.0); tc_at = np.interp(xt, tcols, tcc)
    # thickness field over the side outline (pixels)
    M = side.astype(np.uint8); din = cv2.distanceTransform(M, cv2.DIST_L2, 5); dout = cv2.distanceTransform(1 - M, cv2.DIST_L2, 5)
    R = ndimage.maximum_filter(din, size=spec.get('win', 31)); Re = np.minimum(R, spec.get('edge', 18.0)); Re = np.maximum(Re, 1.0)
    wmax = np.minimum(hw_side[None, :], spec.get('round', 1.05) * R + 1.0)
    X = wmax * prof(din / Re, spec.get('p', 2.4)) * M
    Wb = cv2.GaussianBlur(M.astype(np.float32), (0, 0), 2.0); X = cv2.GaussianBlur(X.astype(np.float32), (0, 0), 2.0) / np.maximum(Wb, 1e-3) * M
    X = np.minimum(X, wmax * prof(din / Re, spec.get('p', 2.4)) * M + spec.get('lip_slack', 0.3))   # no flare at the outline: the blur's edge normalisation used to push a lip outward under grips and magazines (lit pale from above)
    sdf = cv2.GaussianBlur((dout - din).astype(np.float32), (0, 0), 1.0); gy, gx = np.gradient(sdf)
    s = spec.get('step', 2.5); pad = 8
    gxs = np.arange(sx0 - pad, sx1 + pad + 1e-6, s); gys = np.arange(sy0 - pad, sy1 + pad + 1e-6, s); GX, GY = np.meshgrid(gxs, gys)
    samp = lambda F, x, y: ndimage.map_coordinates(F, [y, x], order=1, mode='nearest')
    sd0 = samp(sdf, GX.ravel(), GY.ravel()).reshape(GX.shape); valid = sd0 < 1.2 * s
    ny, nx = GX.shape; idx = np.arange(nx * ny).reshape(ny, nx)
    q = np.stack([idx[:-1, :-1], idx[:-1, 1:], idx[1:, 1:], idx[1:, :-1]], -1).reshape(-1, 4)
    vq = valid.ravel()[q].all(1) & (sd0.ravel()[q].min(1) < 0); q = q[vq]
    used = np.unique(q); remap = np.full(nx * ny, -1); remap[used] = np.arange(len(used)); q = remap[q]
    px = GX.ravel()[used].copy(); py = GY.ravel()[used].copy(); outside = sd0.ravel()[used] > 0
    for _ in range(4):                                                          # pull the outer ring onto the outline
        d = samp(sdf, px, py); ggx = samp(gx, px, py); ggy = samp(gy, px, py); g2 = np.maximum(ggx ** 2 + ggy ** 2, 1e-4)
        mv = outside | (np.abs(d) < 0.25 * s) & (d > 0); px[mv] -= (d * ggx / g2)[mv]; py[mv] -= (d * ggy / g2)[mv]
    xh = samp(X, px, py); xh[outside] = 0.0
    T1 = np.vstack([q[:, [0, 1, 2]], q[:, [0, 2, 3]]])
    yaxis = spec.get('axis_y', (sy0 + sy1) / 2); xc = (sx0 + sx1) / 2
    Zm = sgn * (xc - px) * SPX; Ym = Y0 + (yaxis - py) * SPX
    n = len(px); V = np.vstack([np.stack([xh * SPX, Ym, Zm], 1), np.stack([-xh * SPX, Ym, Zm], 1)]); T = np.vstack([T1, T1[:, ::-1] + n])
    fn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); keep = np.linalg.norm(fn, axis=1) > 1e-14; T = T[keep]; fn = fn[keep]
    N = np.zeros_like(V)
    for c in range(3): np.add.at(N, T[:, c], fn)
    N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)
    # atlas (1024 x 1536): side crop, top crop, then front (muzzle-on) and back (butt-end) crops side by side
    cp = 6; box_ = lambda b: (max(b[0] - cp, 0), min(b[1] + cp, W - 1), max(b[2] - cp, 0), min(b[3] + cp, Hh - 1))
    cs = box_((sx0, sx1, sy0, sy1)); ct = box_((tx0, tx1, ty0, ty1))
    fr_, bk_ = v.get('front'), v.get('back'); cf = box_(bbox(fr_)) if fr_ is not None else None; cb = box_(bbox(bk_)) if bk_ is not None else None
    fgall = np.zeros((Hh, W), np.uint8)
    for m_ in (side, top, fr_, bk_):
        if m_ is not None: fgall |= m_.astype(np.uint8)
    def nearest(mask):
        d, lab_ = cv2.distanceTransformWithLabels(1 - mask, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
        fy, fx = np.nonzero(mask); src = np.zeros((lab_.max() + 1, 2), int); src[lab_[fy, fx]] = np.stack([fy, fx], 1); return d, src[lab_]
    lab_, bg_ = bgfit(img); dL_ = lab_[..., 0] - bg_[..., 0]; dC_ = np.hypot(lab_[..., 1] - bg_[..., 1], lab_[..., 2] - bg_[..., 2])
    bgish = (np.linalg.norm(lab_ - bg_, axis=2) < spec.get('bgish', 12)) | ((dC_ < 12) & (dL_ < -3) & (dL_ > -85))   # studio grey, or grey contact shadow          # pale fringe, studio grey and floor bounce caught inside the cut-out
    fin = cv2.distanceTransform(fgall, cv2.DIST_L2, 5); good = cv2.erode(fgall, np.ones((3, 3), np.uint8), iterations=spec.get('fringe', 3)).astype(bool) & ~(bgish & (fin < 8))
    _, srcp = nearest(good.astype(np.uint8)); keep_ = good[..., None]
    filled = np.where(keep_, img, img[srcp[..., 0], srcp[..., 1]])   # every pixel outside the eroded cut-out takes the colour from a few px inside the outline: the pale edge fringe and studio grey never reach rims, grip or magazine bases
    AW = 1024; AH = 1536; crop = lambda c, w, h: cv2.resize(filled[c[2]:c[3] + 1, c[0]:c[1] + 1], (w, h), interpolation=cv2.INTER_CUBIC)
    blank = np.zeros((512, 512, 3), np.uint8) + filled[cs[2]:cs[3], cs[0]:cs[1]].reshape(-1, 3).mean(0).astype(np.uint8)
    atlas = np.vstack([crop(cs, AW, 512), crop(ct, AW, 512), np.hstack([crop(cf, 512, 512) if cf else blank, crop(cb, 512, 512) if cb else blank])])
    px2 = np.concatenate([px, px]); py2 = np.concatenate([py, py]); xh2 = np.concatenate([xh, -xh])
    uv_side = np.stack([(px2 - cs[0]) / (cs[1] - cs[0] + 1), (py2 - cs[2]) / (cs[3] - cs[2] + 1) * 512 / AH], 1)
    xt2 = np.interp(px2, xs_side, xt); yt2 = np.interp(px2, xs_side, tc_at) + xh2 / scale
    uv_top = np.stack([(xt2 - ct[0]) / (ct[1] - ct[0] + 1), (512 + (yt2 - ct[2]) / (ct[3] - ct[2] + 1) * 512) / AH], 1)
    topd = cv2.dilate(top, np.ones((5, 5), np.uint8)); intop = ndimage.map_coordinates(topd.astype(np.float32), [yt2, xt2], order=0, mode='constant') > 0.5
    def endview(m_, c_, u0):
        """muzzle-on or butt-end view: height matched to the side view's height, lateral offset X at the same scale"""
        if m_ is None: return np.zeros((len(px2), 2)), np.zeros(len(px2), bool)
        bx0, bx1, by0, by1 = bbox(m_); sf = (by1 - by0) / max(sy1 - sy0, 1); yf = by0 + (py2 - sy0) * sf; xf = (bx0 + bx1) / 2 + xh2 * sf
        ins = ndimage.map_coordinates(cv2.dilate(m_, np.ones((5, 5), np.uint8)).astype(np.float32), [yf, xf], order=0, mode='constant') > 0.5
        return np.stack([(u0 + (xf - c_[0]) / (c_[1] - c_[0] + 1) * 512) / AW, (1024 + (yf - c_[2]) / (c_[3] - c_[2] + 1) * 512) / AH], 1), ins
    uv_f, inf = endview(fr_, cf, 0); uv_b, inb = endview(bk_, cb, 512)
    fu = fn / np.linalg.norm(fn, axis=1, keepdims=True); nz = fu[:, 2]
    cls = np.zeros(len(T), int)
    rim1 = samp(din, px, py) < samp(Re, px, py) + 1.5; rim = np.concatenate([rim1, rim1])           # rounded edge band only: steps on the flat sides stay on the side view
    fx_ = np.concatenate([px, px]); endb = spec.get('end_band', 0.12) * (sx1 - sx0)
    near_m = (fx_ - sx0 < endb) if muzzle == 'left' else (sx1 - fx_ < endb); near_b = (sx1 - fx_ < endb) if muzzle == 'left' else (fx_ - sx0 < endb)
    inf = inf & rim & near_m; inb = inb & rim & near_b
    ctop = np.array([np.argmax(side[:, x]) if side[:, x].any() else Hh for x in range(W)]); ctop = ndimage.minimum_filter1d(ctop, 9)
    neartop = (py2 - np.interp(fx_, np.arange(W), ctop)) < spec.get('top_band', 0.18) * (sy1 - sy0)          # the top view only shows the upper surfaces: ledges low on the weapon keep the side view
    intop = intop & rim & neartop
    cls[(fu[:, 1] > spec.get('top_ny', 0.72)) & intop[T].all(1)] = 1                          # top view only where it shows the weapon
    cls[(nz > spec.get('end_nz', 0.62)) & inf[T].all(1)] = 2; cls[(nz < -spec.get('end_nz', 0.62)) & inb[T].all(1)] = 3   # muzzle and butt faces take the end views
    cls[(cls == 0) & (fu[:, 1] < -0.55) & (rim[T].all(1) | spec.get('under_all', False))] = 4
    cls[(cls == 0) & (fu[:, 1] > spec.get('ledge_ny', 0.2)) & rim[T].all(1) & ~neartop[T].all(1)] = 5                                       # low ledges (magazine base plates, grip shelves): side view read a few px below the edge, not its highlight line                                     # undersides (grip and magazine bases): side view read a few pixels inside the outline
    uv_dn = np.stack([uv_side[:, 0], (np.maximum(py2 - spec.get('under_px', 12), cs[2]) - cs[2]) / (cs[3] - cs[2] + 1) * 512 / AH], 1)
    uv_up = np.stack([uv_side[:, 0], (np.minimum(py2 + spec.get('under_px', 12), cs[3]) - cs[2]) / (cs[3] - cs[2] + 1) * 512 / AH], 1)
    T = T + cls[:, None] * len(V); V2 = np.vstack([V] * 6); N2 = np.vstack([N] * 6); UV = np.vstack([uv_side, uv_top, uv_f, uv_b, uv_dn, uv_up])
    u = np.unique(T); rm = np.full(len(V2), -1); rm[u] = np.arange(len(u))
    C2 = np.ones((len(V2), 3)); C2[4 * len(V):5 * len(V)] = spec.get('under_shade', 0.7); C2[5 * len(V):] = spec.get('ledge_shade', 0.8)
    if spec.get('dbg_cls'):
        for c_, col_ in enumerate([(1, 1, 1), (1, 0, 0), (0, 1, 0), (0, 0, 1), (0, 0, 0), (1, 0, 1)]): C2[c_ * len(V):(c_ + 1) * len(V)] = col_                       # undersides sit in their own shade
    H.GROUPS['photo'].append(dict(V=V2[u], N=N2[u], T=rm[T], C=C2[u], bone=B, UV=UV[u]))
    # muzzle point (on the axis line, at the front-most column) and a flash parked inside
    mx = sx0 if muzzle == 'left' else sx1; L = spec['length']
    dsafe = din * (X > 0); band = np.zeros_like(dsafe); lo_, hi_ = sorted((xc, mx)); band[:, int(lo_):int(hi_) + 1] = 1   # parked flash: the thickest point of the front half,
    pyk, pxk = np.unravel_index(np.argmax(dsafe * band), din.shape); dk = din[pyk, pxk]; xk = X[pyk, pxk]          # so it stays hidden inside the body
    park = sgn * (xc - pxk) * SPX; my = spec.get('muzzle_y', pyk); mz = sgn * (xc - mx) * SPX; mY = Y0 + (yaxis - my) * SPX
    fr = min(0.025 * min(max(L, 0.4), 1.4), 0.6 * dk * SPX, 0.6 * xk * SPX); flen = min(0.12 * L + 0.04, 1.5 * dk * SPX); glowc = np.array(spec.get('flash', (1.0, 0.75, 0.35)), float)
    for a, b, r1, r2 in ((-0.25 * flen, 0.0, fr * 0.5, fr), (0.0, 0.75 * flen, fr, fr * 0.15)):
        cyl(Fr('flash'), (0, mY, park + a), (0, mY, park + b), r1, glowc, r2=r2, segs=14, bev=0.0, glow=1.0, wear=0.0, tint=0.0)
    k_ = max(int(0.03 * (sx1 - sx0)), 2); cm = side[:, mx:mx + k_] if muzzle == 'left' else side[:, mx - k_ + 1:mx + 1]; rows = np.nonzero(cm.any(1))[0]
    if spec.get('bore', False) and len(rows) > 2:                                # bore opening: a dark tube sunk into the muzzle end, as wide as the barrel allows
        bcy = spec.get('bore_y', np.median(rows)); inx = int(mx + sgn * Re[int(bcy), int(mx)] * 1.5) if 0 <= int(bcy) < Hh else int(mx)
        inx = int(np.clip(inx, sx0, sx1)); colr = np.nonzero(side[:, inx])[0]
        hh_ = min(bcy - colr.min(), colr.max() - bcy) if len(colr) else 0; xb = X[int(bcy), inx]
        br = spec.get('bore_r', 0.42) * min(hh_, xb) * SPX
        if br > 0.0015:
            bY = Y0 + (yaxis - bcy) * SPX; zout = mz + 0.002; zin = mz - min(0.06 * L, 0.05)   # the muzzle always faces +Z
            cyl(Fr(B), (0, bY, zin), (0, bY, zout), br, np.array([0.015, 0.015, 0.017]), segs=20, bev=0.0, glow=0.0, wear=0.0, tint=0.0)
    for p in PARTS: p['grp'] = 'hard'
    grip_x = spec.get('grip_x', sx0 + 0.62 * (sx1 - sx0) if muzzle == 'left' else sx0 + 0.38 * (sx1 - sx0))
    pivot = np.array([0, Y0 + (yaxis - spec.get('grip_y', yaxis)) * SPX, sgn * (xc - grip_x) * SPX])
    k_ = max(int(0.03 * (sx1 - sx0)), 2); cm = side[:, mx:mx + k_] if muzzle == 'left' else side[:, mx - k_ + 1:mx + 1]; rows = np.nonzero(cm.any(1))[0]
    flash_dy = (yaxis - (np.median(rows) if len(rows) else my)) * SPX + Y0 - mY                               # Fire lifts the flash from its parking spot to the muzzle's height
    info = dict(flash_dy=flash_dy, atlas=atlas, muzzle=np.array([0, mY, mz]), park=park, pivot=pivot, SPX=SPX, tris=len(T), muzzle_side=muzzle, size=V.max(0) - V.min(0))
    return info

def glow_map(atlas, hue=None, sat=0.42, val=0.55, gain=1.0):
    hsv = cv2.cvtColor(atlas, cv2.COLOR_BGR2HSV).astype(np.float32); hh, ss, vv = hsv[..., 0] * 2, hsv[..., 1] / 255, hsv[..., 2] / 255
    m = np.clip((ss - sat) / 0.2, 0, 1) * np.clip((vv - val) / 0.25, 0, 1)
    if hue is not None: dh = np.abs((hh - hue + 180) % 360 - 180); m *= np.clip((28 - dh) / 12, 0, 1)
    m = cv2.GaussianBlur(m, (0, 0), 0.8); return np.clip(atlas.astype(np.float32) * m[..., None] * gain, 0, 255).astype(np.uint8)

def webp_np(bgr, q):
    b = io.BytesIO(); Image.fromarray(cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)).save(b, 'WEBP', quality=q, method=6); return b.getvalue()

# ------------------------------------------------------------------ clips
def q_axis(ax, deg):
    a = np.radians(deg) / 2; ax = np.asarray(ax, float); return np.array([*(ax / np.linalg.norm(ax) * np.sin(a)), np.cos(a)])
def q_mul(a, b):
    ax, ay, az, aw = a; bx, by, bz, bw = b
    return np.array([aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz])
def clips(info, L, auto=False):
    ss = H.sstep; TAU = 2 * np.pi; Z3 = np.zeros(3); show = np.array([0, info['flash_dy'], info['muzzle'][2] - info['park'] + 0.005])
    rx = lambda d: q_axis((1, 0, 0), d); ry = lambda d: q_axis((0, 1, 0), d); rz = lambda d: q_axis((0, 0, 1), d)
    kick = 0.035 * min(max(L, 0.3), 1.4); shots = [0.3 + 0.12 * i for i in range(5 if auto else 1)]; flash_len = 0.06 if not auto else 0.045
    def fire(t, d):
        k = sum(ss(t0, t0 + 0.03, t) * (1 - ss(t0 + 0.05, t0 + (0.1 if auto else 0.45), t)) for t0 in shots); k = min(k, 1.2)
        lit = any(t0 - 1e-9 <= t < t0 + flash_len - 1e-9 for t0 in shots)
        return {B: rx(-6 * k)}, {B: np.array([0, 0.004 * k, -kick * k]), 'flash': show if lit else Z3}
    def inspect(t, d):
        a = ss(0.0, 0.6, t) * (1 - ss(d - 0.6, d, t)); w = np.sin(TAU * ss(0.6, d - 0.6, t)); return {B: q_mul(rz(55 * a * (0.6 + 0.4 * w)), ry(25 * a * w))}, {B: np.array([0, 0.06 * a, 0]), 'flash': Z3}
    brk = sorted({x for t0 in shots for x in (t0 - 1e-4, t0, t0 + flash_len - 1e-4, t0 + flash_len)})
    return [('Display', lambda t, d: ({B: ry(360 * t / d)}, {B: np.array([0, 0.012 * np.sin(TAU * t / d), 0]), 'flash': Z3}), 8.0, dict(loop=True)),
            ('Fire', fire, 1.6 if auto else 1.2, dict(loop=False, breaks=brk)), ('Inspect', inspect, 3.2, dict(loop=False))]

# ------------------------------------------------------------------ build + export one weapon
def run_ptool(out, photo):
    import hashlib, shutil
    h = hashlib.md5(open(photo, 'rb').read()).hexdigest(); stamp = os.path.join(out, 'source.md5')
    if glob.glob(out + '/*_normal_gl.png') and os.path.exists(stamp) and open(stamp).read() == h: return
    shutil.rmtree(out, ignore_errors=True); subprocess.run([sys.executable, PTOOL, out, 'photo=' + photo, 'res=1024'], check=True); open(stamp, 'w').write(h)
def make(spec):
    PARTS.clear(); H.GROUPS.clear(); H.GROUPS.update({'photo': []}); H.PHOTO.clear()
    info = build_weapon(spec); wd = os.path.join(WORK, spec['id']); os.makedirs(wd, exist_ok=True)
    cv2.imwrite(wd + '/atlas.png', info['atlas']); run_ptool(wd + '/pmat', wd + '/atlas.png')
    pm = lambda k: cv2.imread(glob.glob(wd + '/pmat/*_' + k + '.png')[0], cv2.IMREAD_UNCHANGED); AH, AW = info['atlas'].shape[:2]
    nrm = cv2.resize(pm('normal_gl')[..., :3], (AW, AH), interpolation=cv2.INTER_AREA); h = pm('height16').astype(np.float32); h = (h if h.ndim == 2 else h[..., 0]) / (65535 if h.max() > 255 else 255)
    h = cv2.resize(h, (AW, AH), interpolation=cv2.INTER_AREA); hgt = cv2.cvtColor((np.clip(h, 0, 1) * 255).astype(np.uint8), cv2.COLOR_GRAY2BGR)
    imgs = [webp_np(info['atlas'], 90), webp_np(nrm, 90), webp_np(hgt, 88)]
    if spec.get('glow_hue', -1) is not None and spec.get('glow', True):
        g = glow_map(info['atlas'], spec.get('glow_hue'), spec.get('glow_sat', 0.42), spec.get('glow_val', 0.55)); imgs.append(webp_np(g, 88))
        cv2.imwrite(wd + '/glow.png', g)
    rel = spec.get('relief', 0.0012) / info['SPX']                                                  # 1.2 mm of relief, as a share of the projected picture
    H.PHOTO.update(images=imgs, depth=[rel / 1024, rel / 1024], normal=spec.get('nscale', 0.45), rough=spec.get('rough', 0.45), metal=spec.get('metal', 0.0), glow=spec.get('glow_strength', 2.2),
                   name='Projected picture', source='parallax-texture-generator (photo material from weapon sheet %s)' % spec['id'])
    H.NAMES = ['root', B, 'flash']; H.PARENT = [-1, 0, 1]; H.HEAD = np.array([[0, 0, 0], info['pivot'], [0, info['muzzle'][1], info['park']]], float)
    H.build = lambda: PARTS
    H.export(out_name=spec['key'].lower(), js_key=spec['key'], generator='weapon-sheet-builder', mesh_name=spec['mesh'], out_dir=WORK + '/', clips=clips(info, spec['length'], spec.get('auto', False)),
             mats={'hard': {'name': 'Hardware and lights', 'pbrMetallicRoughness': {'metallicFactor': 0.0, 'roughnessFactor': 0.45}, 'extras': {'procedural': 'mech', 'matScale': 3.0}}})
    print(spec['id'], spec['name'], 'muzzle', info['muzzle_side'], 'tris', info['tris'], 'size', np.round(info['size'], 3), file=sys.stderr)
    return info

def sheet_rows():
    return {r['id'].zfill(2): r for r in csv.DictReader(open(os.path.join(SHEETS, 'prompts.csv')))}
def sheet_path(i, row):
    return glob.glob(os.path.join(SHEETS, row['style'], '%s_%s_*.jpg' % (i, row['style'])))[0]

# Per-sheet settings: model id, glow hue (degrees, None = no glow map), section shape, and fixes where the cut-out needs help.
WEAPONS = {}
def spec_for(i):
    row = sheet_rows()[i]; t = row['type'].lower(); slug = os.path.basename(sheet_path(i, row)).split('_', 2)[2][:-4].replace('-', '')
    s = dict(id=i, name=row['name'], type=t, sheet=sheet_path(i, row), length=LENGTH.get(t, 1.0), key='W%s_%s' % (i, slug.upper()), mesh=row['name'].replace(' ', '').replace('-', ''))
    pal = row['palette'].lower(); s['glow'] = 'no glow' not in pal
    for word, hue in GLOW_HUES:                                                 # glow colour named in the sheet's palette
        if word + ' glow' in pal or word + ' lines' in pal or word + ' lights' in pal: s['glow_hue'] = hue; break
    else: s['glow_hue'] = None; s['glow'] = s['glow'] and 'glow' in pal
    s.update(dict(metal=0.15, rough=0.35, p=2.3, edge=24) if row['style'] in ('alien', 'monster') else dict(metal=0.08, rough=0.62, p=3.0, edge=10, nscale=0.0, bore=True))
    s.update(WEAPONS.get(i, {})); return s
GLOW_HUES = [('toxic green', 95), ('cyan', 185), ('teal', 175), ('green', 110), ('red', 0), ('crimson', 350), ('amber', 38), ('orange', 25), ('yellow', 55), ('gold', 45),
             ('magenta', 305), ('pink', 320), ('violet', 280), ('purple', 280), ('blue', 215), ('white', None)]

if __name__ == '__main__':
    from weapon_specs import SPECS; WEAPONS.update(SPECS)
    for i in sys.argv[1:]: make(spec_for(i.zfill(2)))
