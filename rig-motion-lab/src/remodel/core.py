"""Remodel pipeline: sheet -> clean part outlines (vec.py) -> Blender hard-surface parts (bl_build.py) -> per-face texturing -> rig/clips -> GLB.
Texturing rule: a face is only ever painted by a view that looks straight at it (dominant-axis planar projection of the sheet's side, top, front or back view)
and only if it is exposed to that view; everything else (undersides, slot floors, hidden ledges) gets a tileable material from the Parallax Texture Generator,
tinted with the part's colour, so nothing is stretched across a face that is edge-on to its picture."""
import sys, os, json, subprocess, glob, io
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.path.insert(0, os.path.dirname(HERE))
import shutil
import numpy as np, cv2
from scipy import ndimage
import vec
from vec import BW
import build_hypercar as H
from mech_model import PARTS, Fr, cyl
import pxset
BLENDER = os.environ.get('BLENDER') or shutil.which('blender') or '/opt/blender/blender-4.2.3-linux-x64/blender'
WORK = os.environ.get('REMODEL_WORK', os.path.join(BW.WORK, 'remodel')); MATS = os.path.join(HERE, 'materials', 'brushed'); B = 'weapon'; Y0 = 0.32

class Ctx: pass

def prepare(cfg):
    c = Ctx(); c.cfg = cfg; img = cv2.imread(cfg['sheet']); v = BW.views(BW.segment(img, cfg.get('shadow_dl', 115), cfg.get('peel', 10))); c.img = img; c.v = v
    if cfg.get('largest_only'):                                   # drop small disconnected islands (floating specks)
        for k_ in ('side', 'top'):
            m_ = v[k_]; n_, lb_, st_, _ = cv2.connectedComponentsWithStats(m_, 8); big = 1 + int(np.argmax(st_[1:, 4]))
            v[k_] = (m_ * ((lb_ == big) | (st_[lb_, 4] > cfg['largest_only'] * st_[big, 4]))).astype(np.uint8)
    if cfg.get('side_cut'): v['side'][:, :cfg['side_cut'][0]] = 0; v['side'][:, cfg['side_cut'][1]:] = 0
    side, top = v['side'].copy(), v['top']
    for fn in cfg.get('fix_side', []): side = fn(img, side)
    c.side = side; c.shape = side.shape; c.sil = vec.big_mask(side)
    c.sx0, c.sx1, c.sy0, c.sy1 = BW.bbox(side); c.tx0, c.tx1, c.ty0, c.ty1 = BW.bbox(top)
    c.SPX = cfg['length'] / (c.sx1 - c.sx0); c.xc = (c.sx0 + c.sx1) / 2; c.yaxis = (c.sy0 + c.sy1) / 2; c.sgn = 1.0 if cfg['muzzle'] == 'right' else -1.0
    if c.cfg.get('grip') is None: c.cfg['grip'] = (c.sx0 + (0.38 if c.sgn > 0 else 0.62) * (c.sx1 - c.sx0), c.yaxis)
    return c

def top_halfwidth(c):
    """top-view half-width (side-view pixels) for every side-view column"""
    if getattr(c, '_wt', None) is not None: return c._wt
    from scipy import ndimage as nd_
    top = c.v['top']; W = c.shape[1]; tcols = np.arange(c.tx0, c.tx1 + 1); thw = np.zeros(len(tcols))
    for i, x in enumerate(tcols):
        r = np.nonzero(top[:, x])[0]
        if len(r): thw[i] = (r.max() - r.min() + 1) / 2
    thw = nd_.median_filter(thw, 9); s_t = (c.sx1 - c.sx0) / max(c.tx1 - c.tx0, 1)
    f = np.clip((np.arange(W) - c.sx0) / max(c.sx1 - c.sx0, 1), 0, 1)
    if c.cfg.get('top_flip'): f = 1 - f
    c._wt = np.interp(c.tx0 + f * (c.tx1 - c.tx0), tcols, thw) * s_t * c.cfg.get('width', 1.0); return c._wt

def plan_poly(c, margin=1.0):
    """the top view's outline as a symmetric plan polygon [(sheet x, lateral px)], smoothed and simplified"""
    wt = top_halfwidth(c); xs = np.arange(c.sx0, c.sx1 + 1); w = cv2.GaussianBlur(wt[xs].astype(np.float32).reshape(1, -1), (0, 0), 1.5).ravel() + margin
    w = np.maximum(w, 1.0); pts = np.array([(x, y) for x, y in zip(xs, w)] + [(x, -y) for x, y in zip(xs[::-1], w[::-1])], np.float32)
    s = cv2.approxPolyDP((pts * 4).astype(np.int32).reshape(-1, 1, 2), 3, True)[:, 0, :] / 4.0
    s[:, 0] = np.clip(s[:, 0], c.sx0 - 3, c.sx1 + 3); s[s[:, 0] <= c.sx0, 0] = c.sx0 - 3; s[s[:, 0] >= c.sx1, 0] = c.sx1 + 3; return s.tolist()

def to_m(c, pts):
    p = np.asarray(pts, float); return np.stack([c.sgn * (p[:, 0] - c.xc) * c.SPX, Y0 + (c.yaxis - p[:, 1]) * c.SPX], 1)

def blender_spec(c, parts):
    out = []; S = c.SPX
    for P in parts:
        d = dict(name=P['name'], type=P['type'], bev=P.get('bev', 0.0005), bev_seg=P.get('bev_seg', 2))
        if P['type'] == 'extrude':
            d['y0'] = P['lat'][0] * S; d['y1'] = P['lat'][1] * S
            if P.get('plan'): pl_ = plan_poly(c) if P['plan'] is True else P['plan']; d['plan'] = [(c.sgn * (x - c.xc) * S, l * S) for x, l in pl_]
            d['polys'] = [dict(outer=to_m(c, q['outer']).tolist(), holes=[to_m(c, h).tolist() for h in q['holes']]) for q in P['polys']]
        elif P['type'] == 'loft':
            d['rings'] = [(c.sgn * (x - c.xc) * S, Y0 + (c.yaxis - z) * S, rl * S, rz * S, ly * S) for x, z, rl, rz, ly in P['rings']]; d['segs'] = P.get('segs', 48)
            d['rings'].sort(key=lambda q: q[0])
            if P.get('bore'): d['bore'] = dict(r=P['bore']['r'] * S, depth=P['bore']['depth'] * S, at=P['bore'].get('at', 'max'))
            d['harden'] = True
        elif P['type'] == 'mesh':
            V = np.asarray(P['V'], float); d['V'] = np.stack([c.sgn * (V[:, 0] - c.xc) * S, V[:, 2] * S, Y0 + (c.yaxis - V[:, 1]) * S], 1).round(6).tolist(); d['F'] = np.asarray(P['F']).tolist()
            d.update(target_tris=P.get('target_tris', 30000), smooth_iter=P.get('smooth_iter', 0), wn=False, bev=0.0)
            if c.sgn < 0: d['F'] = [f[::-1] for f in d['F']]
        else:
            xa, xb = sorted([c.sgn * (P['x0'] - c.xc) * S, c.sgn * (P['x1'] - c.xc) * S]); d.update(x0=xa, x1=xb, z=Y0 + (c.yaxis - P['y']) * S, rl=P['rl'] * S, rz=P['rz'] * S, ly=P.get('lat_off', 0.0) * S, segs=P.get('segs', 48))
            if P.get('bore'): d['bore'] = dict(r=P['bore']['r'] * S, depth=P['bore']['depth'] * S)
        d['cuts'] = []
        for cu in P.get('cuts', []):
            if 'bore' in cu:
                xa_, xb_, yb_, rb_ = cu['bore']; bx_ = sorted([c.sgn * (xa_ - c.xc) * S, c.sgn * (xb_ - c.xc) * S]); d['cuts'].append(dict(cyl=[bx_[0], bx_[1], Y0 + (c.yaxis - yb_) * S, rb_ * S])); continue
            x0, y0_, x1, y1_ = cu['rect']; bx = sorted([c.sgn * (x0 - c.xc) * S, c.sgn * (x1 - c.xc) * S]); bz = sorted([Y0 + (c.yaxis - y0_) * S, Y0 + (c.yaxis - y1_) * S])
            for sd in (1, -1):
                l0, l1 = sorted([sd * cu['lat'][0] * S, sd * cu['lat'][1] * S]); d['cuts'].append(dict(box=[bx[0], bx[1], l0, l1, bz[0], bz[1]], rot=cu.get('rot', 0.0) * c.sgn))
        out.append(d)
    return dict(parts=out)

def run_blender(c, parts, tag):
    os.makedirs(WORK, exist_ok=True); sp = '%s/%s_spec.json' % (WORK, tag); json.dump(blender_spec(c, parts), open(sp, 'w')); npz = '%s/%s_parts.npz' % (WORK, tag)
    r = subprocess.run([BLENDER, '-b', '-P', HERE + '/bl_build.py', '--', sp, npz], capture_output=True, text=True)
    if r.returncode or not os.path.exists(npz): print(r.stdout[-3000:], r.stderr[-3000:]); raise SystemExit('blender failed')
    print(' '.join(l for l in r.stdout.split('\n') if l.startswith('part')))
    return np.load(npz)

def srgb_lin(c): c = np.asarray(c, float); return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)

def tri_stats(P3, tris):
    """weld by position; report boundary edges (holes) and non-manifold edges"""
    k = np.round(P3 * 1e6).astype(np.int64); _, inv = np.unique(k, axis=0, return_inverse=True); inv = inv.ravel(); T = inv.reshape(-1, 3)
    T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]
    E = np.sort(np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), axis=1); _, cnt = np.unique(E, axis=0, return_counts=True)
    return dict(boundary=int((cnt == 1).sum()), nonmanifold=int((cnt > 2).sum()), tris=len(T))

def assemble(c, parts, npz, tag, extra=None):
    cfg = c.cfg; S = c.SPX; sgn = c.sgn
    # --- corner data in model axes (x lateral, y up, z forward) ----------------------------------------------------------------
    corners = []; stats = {}
    for p in parts:
        Pb = npz[p['name'] + '__P']; Nb = npz[p['name'] + '__N']; M = lambda a: np.stack([a[:, 1], a[:, 2], a[:, 0]], 1)
        Pm = M(Pb); Nm = M(Nb); stats[p['name']] = tri_stats(Pm, None)
        corners.append((p, Pm, Nm))
    # --- view mappings ---------------------------------------------------------------------------------------------------------
    img, v = c.img, c.v; Hh, W = c.shape; side, top = c.side, v['top']; fr_, bk_ = v.get('front'), v.get('back')
    cp = 6; box_ = lambda b: (max(b[0] - cp, 0), min(b[1] + cp, W - 1), max(b[2] - cp, 0), min(b[3] + cp, Hh - 1))
    cs = box_((c.sx0, c.sx1, c.sy0, c.sy1)); ct = box_((c.tx0, c.tx1, c.ty0, c.ty1)); cf = box_(BW.bbox(fr_)) if fr_ is not None else None; cb = box_(BW.bbox(bk_)) if bk_ is not None else None
    fgall = np.zeros((Hh, W), np.uint8)
    for m_ in (side, v['top'], fr_, bk_):
        if m_ is not None: fgall |= m_.astype(np.uint8)
    lab_, bg_ = BW.bgfit(img); dL_ = lab_[..., 0] - bg_[..., 0]; dC_ = np.hypot(lab_[..., 1] - bg_[..., 1], lab_[..., 2] - bg_[..., 2])
    bgish = (np.linalg.norm(lab_ - bg_, axis=2) < 12) | ((dC_ < 12) & (dL_ < -3) & (dL_ > -85)); fin = cv2.distanceTransform(fgall, cv2.DIST_L2, 5)
    good = cv2.erode(fgall, np.ones((3, 3), np.uint8), iterations=3).astype(bool) & ~(bgish & (fin < 8))
    d_, lbl = cv2.distanceTransformWithLabels(1 - good.astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); fy, fx = np.nonzero(good); srcm = np.zeros((lbl.max() + 1, 2), int); srcm[lbl[fy, fx]] = np.stack([fy, fx], 1); srcp = srcm[lbl]
    filled = np.where(good[..., None], img, img[srcp[..., 0], srcp[..., 1]])
    blur_ = cv2.GaussianBlur(filled, (0, 0), 3.0)
    def tint_at(px_, py_):                                # colour for a hidden face: the sheet's side view, blurred, at the same place
        q = blur_[np.clip(py_.astype(int), 0, Hh - 1), np.clip(px_.astype(int), 0, W - 1)][:, ::-1] / 255.0; return (srgb_lin(q) / 0.84).clip(0, 1)
    AW, AH = 1024, 1536; crop = lambda cc, w, h: cv2.resize(filled[cc[2]:cc[3] + 1, cc[0]:cc[1] + 1], (w, h), interpolation=cv2.INTER_CUBIC)
    blank = np.zeros((512, 512, 3), np.uint8) + filled[cs[2]:cs[3], cs[0]:cs[1]].reshape(-1, 3).mean(0).astype(np.uint8)
    atlas = np.vstack([crop(cs, AW, 512), crop(ct, AW, 512), np.hstack([crop(cf, 512, 512) if cf else blank, crop(cb, 512, 512) if cb else blank])])
    cropm = lambda cc, w, h: cv2.resize(fgall[cc[2]:cc[3] + 1, cc[0]:cc[1] + 1] * 255, (w, h), interpolation=cv2.INTER_NEAREST)     # sheet-pixel mask laid out like the atlas (pbr side-car)
    c.pbr_fg = np.vstack([cropm(cs, AW, 512), cropm(ct, AW, 512), np.hstack([cropm(cf, 512, 512) if cf else np.zeros((512, 512), np.uint8), cropm(cb, 512, 512) if cb else np.zeros((512, 512), np.uint8)])]); c.pbr_uv = []; c.pbr_hidden = {}
    s_t = (c.sx1 - c.sx0) / (c.tx1 - c.tx0)
    mids = [(np.nonzero(top[:, x])[0].min() + np.nonzero(top[:, x])[0].max()) / 2 for x in range(c.tx0 + (c.tx1 - c.tx0) // 3, c.tx1 - (c.tx1 - c.tx0) // 6) if top[:, x].any()]; tcen = float(cfg.get('tcen', np.median(mids)))
    def endcfg(m_, cc):
        if m_ is None: return None
        bx0, bx1, by0, by1 = BW.bbox(m_); sf = (by1 - by0) / max(c.sy1 - c.sy0, 1)
        sf = cfg.get('end_scale', {}).get('front' if m_ is fr_ else 'back', sf); return bx0, bx1, by0, by1, sf
    ecf = endcfg(fr_, cf); ecb = endcfg(bk_, cb)
    # silhouette helpers for exposure tests
    silm = c.side.astype(bool)
    for fn in cfg.get('sil_union', []): silm = silm | fn(c)
    colt = np.array([np.argmax(silm[:, x]) if silm[:, x].any() else Hh for x in range(W)]); colb = np.array([Hh - np.argmax(silm[::-1, x]) if silm[:, x].any() else 0 for x in range(W)])
    rowf = np.array([W - np.argmax(silm[y, ::-1]) if silm[y].any() else 0 for y in range(Hh)]); rowr = np.array([np.argmax(silm[y]) if silm[y].any() else W for y in range(Hh)])
    tol = cfg.get('expose_tol', 4.0)
    def px_of(P): return c.xc + sgn * P[:, 2] / S, c.yaxis - (P[:, 1] - Y0) / S, P[:, 0] / S         # sheet x, sheet y, lateral (px)
    def uv_view(P, view):
        px, py, lt = px_of(P)
        if view == 'side': return np.stack([(px - cs[0]) / (cs[1] - cs[0] + 1), (py - cs[2]) / (cs[3] - cs[2] + 1) * 512 / AH], 1)
        if view == 'top':
            f = (px - c.sx0) / (c.sx1 - c.sx0); xt = c.tx0 + f * (c.tx1 - c.tx0); yt = tcen + lt / s_t
            return np.stack([(xt - ct[0]) / (ct[1] - ct[0] + 1), (512 + (yt - ct[2]) / (ct[3] - ct[2] + 1) * 512) / AH], 1)
        ec, cc, u0 = (ecf, cf, 0) if view == 'front' else (ecb, cb, 512)
        if ec is None: return np.zeros((len(P), 2))
        bx0, bx1, by0, by1, sf = ec; xf = (bx0 + bx1) / 2 + lt * sf; yf = by0 + (py - c.sy0) * sf
        return np.stack([(u0 + (xf - cc[0]) / (cc[1] - cc[0] + 1) * 512) / AW, (1024 + (yf - cc[2]) / (cc[3] - cc[2] + 1) * 512) / AH], 1)
    # --- classify every triangle -----------------------------------------------------------------------------------------------
    G_photo = []; G_metal = []; counts = dict(side=0, top=0, front=0, back=0, metal=0)
    fwd_ax = 1.0   # model +z is the muzzle direction
    for p, Pm, Nm in corners:
        T3 = Pm.reshape(-1, 3, 3); Nn = Nm.reshape(-1, 3, 3); fn = np.cross(T3[:, 1] - T3[:, 0], T3[:, 2] - T3[:, 0]); ar = np.linalg.norm(fn, axis=1); keep = ar > 1e-13
        T3 = T3[keep]; Nn = Nn[keep]; fn = fn[keep] / ar[keep, None]; cen = T3.mean(1); px, py, lt = px_of(cen)
        ax = np.argmax(np.abs(fn), 1); sg = np.take_along_axis(fn, ax[:, None], 1)[:, 0]
        allow = p.get('views', ('side', 'top', 'front', 'back'))
        cls = np.full(len(T3), 'metal', dtype=object)
        m_side = (ax == 0) & ('side' in allow); cls[m_side] = 'side'
        m_top = (ax == 1) & (sg > 0) & ('top' in allow) & (py <= colt[np.clip(px.astype(int), 0, W - 1)] + tol); cls[m_top] = 'top'
        fwd = sg * (1 if True else 1)
        m_fr = (ax == 2) & (sg > 0) & ('front' in allow) & ((c.sgn > 0) & (px >= rowf[np.clip(py.astype(int), 0, Hh - 1)] - tol) | (c.sgn < 0) & (px <= rowr[np.clip(py.astype(int), 0, Hh - 1)] + tol)); cls[m_fr] = 'front'
        m_bk = (ax == 2) & (sg < 0) & ('back' in allow) & ((c.sgn > 0) & (px <= rowr[np.clip(py.astype(int), 0, Hh - 1)] + tol) | (c.sgn < 0) & (px >= rowf[np.clip(py.astype(int), 0, Hh - 1)] - tol)); cls[m_bk] = 'back'
        if p.get('tex') == 'metal': cls[:] = 'metal'
        for k in counts: counts[k] += int((cls == k).sum())
        for view in ('side', 'top', 'front', 'back'):
            sel = cls == view
            if not sel.any(): continue
            Pt = T3[sel].reshape(-1, 3); Nt = Nn[sel].reshape(-1, 3); UVt = uv_view(Pt, view); G_photo.append((Pt, Nt, UVt)); c.pbr_uv.append((p['name'], UVt))
        sel = cls == 'metal'
        if sel.any():
            c.pbr_hidden[p['name']] = c.pbr_hidden.get(p['name'], 0) + int(sel.sum())
            mt = T3[sel]; axs = ax[sel]; uvs = np.zeros((len(mt), 3, 2)); tile = cfg.get('metal_tile', 0.05)
            for a_, (i_, j_) in {0: (2, 1), 1: (0, 2), 2: (0, 1)}.items():
                mm_ = axs == a_; uvs[mm_] = mt[mm_][..., [i_, j_]] / tile      # box projection: each triangle is mapped along its own dominant normal axis
            G_metal.append((mt.reshape(-1, 3), Nn[sel].reshape(-1, 3), np.concatenate([(np.repeat(tint_at(px[sel], py[sel]), 3, axis=0) if isinstance(p['tint'], str) else np.tile(np.asarray(p['tint'], float), (int(sel.sum()) * 3, 1))), uvs.reshape(-1, 2)], 1)))
    def pack(items, uv):
        P_ = np.concatenate([a[0] for a in items]); N_ = np.concatenate([a[1] for a in items]); X_ = np.concatenate([a[2] for a in items])
        N_ = N_ / np.maximum(np.linalg.norm(N_, axis=1, keepdims=True), 1e-9)
        key = np.concatenate([np.round(P_ * 2e5), np.round(N_ * 500), np.round(X_ * (2e4 if uv else 1e3))], 1).astype(np.int64)
        _, idx, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.ravel()
        return P_[idx], N_[idx], X_[idx], inv.reshape(-1, 3)
    for gname, items, uv in (('photo', G_photo, True), ('metal', G_metal, False)):
        if not items: continue
        P_, N_, X_, T_ = pack(items, uv)
        if uv: H.GROUPS[gname].append(dict(V=P_, N=N_, T=T_, C=np.ones((len(P_), 3)), bone=B, UV=X_))
        else: H.GROUPS[gname].append(dict(V=P_, N=N_, T=T_, C=X_[:, :3], UV=X_[:, 3:5], bone=B))
    return atlas, stats, counts, dict(cs=cs, ct=ct)

def flash_and_export(c, atlas, tag, name_key, mesh, cfg, mat_folder):
    S = c.SPX; sgn = c.sgn; L = cfg['length']
    muz_x = c.sx1 if cfg['muzzle'] == 'right' else c.sx0; mz = c.sgn * (muz_x - c.xc) * S
    park_px = cfg['park']; park = sgn * (park_px[0] - c.xc) * S; pY = Y0 + (c.yaxis - park_px[1]) * S
    mY = Y0 + (c.yaxis - cfg['muzzle_y']) * S; fr = cfg.get('flash_r', 0.011); flen = min(0.12 * L + 0.04, 0.09); glowc = np.array(cfg.get('flash', (1.0, 0.75, 0.35)), float)
    for a, b, r1, r2 in ((-0.25 * flen, 0.0, fr * 0.5, fr), (0.0, 0.75 * flen, fr, fr * 0.15)):
        cyl(Fr('flash'), (0, pY, park + a), (0, pY, park + b), r1, glowc, r2=r2, segs=14, bev=0.0, glow=1.0, wear=0.0, tint=0.0)
    for p in PARTS: p['grp'] = 'hard'
    gx, gy = cfg['grip']; pivot = np.array([0, Y0 + (c.yaxis - gy) * S, sgn * (gx - c.xc) * S])
    info = dict(flash_dy=mY - pY, muzzle=np.array([0, mY, mz]), park=park, pivot=pivot, SPX=S)
    imgs = [BW.webp_np(atlas, 90), BW.webp_np(np.zeros((8, 8, 3), np.uint8) + np.array([255, 128, 128], np.uint8), 90), BW.webp_np(np.zeros((8, 8, 3), np.uint8) + 128, 88)]
    H.PHOTO.clear(); H.PHOTO.update(images=imgs, depth=[0.0, 0.0], normal=0.0, rough=cfg.get('rough', 0.55), metal=cfg.get('metal', 0.08), name='Projected picture', source='parallax-texture-generator (sheet %s; remodel)' % cfg['id'])
    if cfg.get('pbr', os.environ.get('REMODEL_PBR') == '1'):         # opt-in: parallax height, emissive glow, material-slot notes (pbr.py)
        import pbr as PBR
        x = PBR.make(atlas, c.pbr_fg, c.pbr_uv, c.pbr_hidden, tag, WORK, glow_strength=cfg.get('glow', 2.0), depth=cfg.get('parallax_depth', 0.004), warm_glow=cfg.get('glow_warm', False), info={'sheet': cfg['id'], 'name': cfg.get('name')})
        imgs[1] = x['normal']; imgs[2] = x['height']
        if x['glow']: imgs.append(x['glow']); H.PHOTO['glow'] = x['glow_strength']
        H.PHOTO.update(images=imgs, depth=[x['depth'], x['depth']], normal=cfg.get('photo_normal', 0.5), source='parallax-texture-generator photo path (sheet %s; remodel; height from sheet shading + silhouette)' % cfg['id'])
        print('pbr: emissive coverage %.4f, notes %s.materials.json' % (x['coverage'], tag))
    det, nrm, orm, hgt = pxset.pack(mat_folder, size=512, mean=0.84, contrast=0.3)
    mats = {'hard': {'name': 'Hardware and lights', 'pbrMetallicRoughness': {'metallicFactor': 0.0, 'roughnessFactor': 0.45}, 'extras': {'procedural': 'mech', 'matScale': 3.0}},
            'metal': {'name': 'Tileable steel (parallax generator)', 'pbrMetallicRoughness': {'metallicFactor': cfg.get('metal_m', 0.75), 'roughnessFactor': cfg.get('metal_r', 0.58)},
                      'extras': {'matScale': cfg.get('mat_scale', 40.0), 'source': 'parallax-texture-generator: ' + cfg.get('mat_name', 'brushed steel')}, '_baseImage': det, '_normalImage': nrm, '_heightImage': hgt, '_normalScale': 0.5, '_depth': [0.003, 0.003], '_source': 'parallax-texture-generator'}}
    H.NAMES = ['root', B, 'flash']; H.PARENT = [-1, 0, 1]; H.HEAD = np.array([[0, 0, 0], info['pivot'], [0, pY, park]], float); H.build = lambda: PARTS
    H.AO_H = cfg.get('ao_h', min(0.004 * L / 0.34, 0.022)); H.AO_DENSE = True
    H.export(out_name=tag, js_key=name_key, generator='weapon-remodel-builder', mesh_name=mesh, out_dir=WORK + '/', clips=BW.clips(info, L, cfg.get('auto', False)), mats=mats, scale=cfg.get('mat_scale', 40.0))

def run(cfg, make_parts, tag):
    PARTS.clear(); H.GROUPS.clear(); H.GROUPS.update({'photo': [], 'metal': []}); H.PHOTO.clear()
    c = prepare(cfg); parts = make_parts(c); npz = run_blender(c, parts, tag)
    atlas, stats, counts, _ = assemble(c, parts, npz, tag); cv2.imwrite(WORK + '/%s_atlas.png' % tag, atlas)
    print('manifold stats', {k: (v['boundary'], v['nonmanifold'], v['tris']) for k, v in stats.items()}); print('face classes', counts)
    flash_and_export(c, atlas, tag, cfg['key'], cfg['mesh'], cfg, cfg.get('mat_folder', MATS))
    return c, parts
