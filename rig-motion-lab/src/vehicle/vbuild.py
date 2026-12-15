"""Vehicle builder: five-view vehicle sheet (FRONT/SIDE/BACK over TOP/UNDERSIDE) -> game-ready GLB in the Rig & Motion Lab format.

Pipeline (see /workspace/repos/remodel/BEST-PRACTICES.md, rules 3-12):
 1. segment the sheet (build_weapons.segment) and split it into the five views by layout;
 2. register the views to one metric frame (side view sets length and height; top sets plan width; front/back set the cross-section);
 3. visual hull: voxel intersection of the side, top, front and back silhouettes, slightly blurred, contoured with marching cubes
    (closed, watertight by construction); round tubes (gun barrels, booms) found where side height ~ top width are lathed instead;
 4. Blender clean-up: merge, decimate to the triangle budget, triangulate, smooth-by-angle normals; manifold stats are printed;
 5. texture: every triangle is painted only by a sheet view that looks straight at it AND sees it (voxel ray test); faces no view sees
    get a flat patch of the vehicle's own colour (no smeared projection);
 6. materials: stable slots MAT_01_hull_metal, MAT_02_glass, MAT_03_emissive_lights, MAT_04_rubber, MAT_05_bare_metal, assigned per triangle;
    height + normal maps from David's Parallax Texture Generator (photo mode on the atlas), emissive map = atlas x glow mask;
 7. export with build_hypercar.export() (one mesh, one skin, clips Display and Idle) and a <id>.materials.json notes file.
Usage: python vbuild.py v001 [v016 ...]   (env VEHICLE_WORK = output folder)"""
import sys, os, csv, glob, json, subprocess, shutil, io
HERE = os.path.dirname(os.path.abspath(__file__)); SRC = os.path.dirname(HERE); sys.path.insert(0, HERE); sys.path.insert(0, SRC)
import numpy as np, cv2
from scipy import ndimage
from skimage import measure
import build_weapons as BW
import build_hypercar as H
from mech_model import PARTS
from vspecs import VSPEC, LENGTH
SHEETS = os.environ.get('VEHICLE_SHEETS', '/workspace/models-library/vehicles')
WORK = os.environ.get('VEHICLE_WORK', '/workspace/repos/artbot-vehicles/work')
BLENDER = os.environ.get('BLENDER') or '/opt/blender/blender-4.2.3-linux-x64/blender'
PTOOL = os.environ.get('VEHICLE_PTOOL', os.path.join(HERE, 'run_ptool.py'))
SLOTS = [('MAT_01_hull_metal', 'photo'), ('MAT_02_glass', 'glass'), ('MAT_03_emissive_lights', 'emis'), ('MAT_04_rubber', 'rubber'), ('MAT_05_bare_metal', 'bare')]

def rows(): return {r['id']: r for r in csv.DictReader(open(SHEETS + '/prompts.csv'))}
def sheet_of(vid): return glob.glob('%s/*/%s_*.jpg' % (SHEETS, vid))[0]

# ------------------------------------------------------------------ 1-2: views and registration
def split_views(img, spec):
    if spec.get('seg2'):                                          # floating craft: edge + local-backdrop segmentation (keeps thin light fins)
        import vseg; return vseg.split_views2(img, spec)
    FLOAT_GC[0] = bool(spec.get('shadow_soft')); GC_DIL[0] = int(spec.get('gc_band', 15 if spec.get('shadow_soft') else 0))
    fg, _ = BW.segment(img, spec.get('shadow_dl', 115), spec.get('peel', 10)); Hh, W = fg.shape
    n, lb, st, cen = cv2.connectedComponentsWithStats(fg, 8); big = st[1:, 4].max()
    cells = {'front': (0, W / 3, 0, Hh / 2), 'side': (W / 3, 2 * W / 3, 0, Hh / 2), 'back': (2 * W / 3, W, 0, Hh / 2), 'top': (0, W / 2, Hh / 2, Hh), 'under': (W / 2, W, Hh / 2, Hh)}
    v = {}
    for k, (x0, x1, y0, y1) in cells.items():
        m = np.zeros_like(fg)
        for i in range(1, n):
            cx, cy = cen[i]
            if x0 <= cx < x1 and y0 <= cy < y1 and st[i, 4] > spec.get('min_blob', 0.004) * big: m[lb == i] = 1
        if spec.get('largest_only'):
            nn, l2, s2, _ = cv2.connectedComponentsWithStats(m, 8); keep = 1 + np.argsort(-s2[1:, 4])[:1]; m = np.isin(l2, keep).astype(np.uint8)
        ys, xs = np.nonzero(m)
        if spec.get('grabcut', 'auto') and len(ys) and (spec.get('grabcut') is True or hull_fill(m) < spec.get('gc_fill', 0.86)):
            m = grabcut_view(img, m, (int(x0), int(x1), int(y0), int(y1))); ys, xs = np.nonzero(m); fg = fg | m
        if spec.get('fill_holes', True) and len(ys):                 # enclosed holes = light paint the segmenter dropped (vehicles have no see-through holes in these views)
            ff = m.copy(); fm = np.zeros((Hh + 2, W + 2), np.uint8); cv2.floodFill(ff, fm, (0, 0), 1); m = m | (1 - ff); fg = fg | m; ys, xs = np.nonzero(m)
        if k in ('side', 'front', 'back') and spec.get('shadow_crop', True) and len(ys):
            m = crop_shadow(img, m, fg, spec.get('shadow_lim', 0.12), spec.get('shadow_soft', False)); ys, xs = np.nonzero(m)
        if k == 'side' and spec.get('side_top_cut'):                 # sheet quirk (e.g. an open door above the roof): keep only the lower share of the side view
            cut = int(ys.max() - spec['side_top_cut'] * (ys.max() - ys.min())); m[:cut] = 0; ys, xs = np.nonzero(m)
        v[k] = dict(m=m, x0=xs.min(), x1=xs.max(), y0=ys.min(), y1=ys.max())
    return fg, v

def crop_shadow(img, m, fg, lim_f=0.12, soft=False):
    """ground contact shadow under a side/front/back view: per column, peel grey pixels darker than the background off the bottom
    (at most 12 % of the view height; a dark tyre or a bright/coloured panel stops the peel), then drop any detached slivers"""
    ys, xs = np.nonzero(m); y0, y1, x0, x1 = ys.min(), ys.max(), xs.min(), xs.max(); Hv = y1 - y0 + 1
    hsv = cv2.cvtColor(img[y0:y1 + 1, x0:x1 + 1], cv2.COLOR_BGR2HSV).astype(int); sub = m[y0:y1 + 1, x0:x1 + 1].copy()
    ring = np.zeros_like(m); ring[max(y0 - 30, 0):min(y1 + 30, m.shape[0]), max(x0 - 30, 0):min(x1 + 30, m.shape[1])] = 1
    bgv = np.median(cv2.cvtColor(img, cv2.COLOR_BGR2HSV)[..., 2][(ring > 0) & (fg == 0)]) if ((ring > 0) & (fg == 0)).any() else 200
    g = cv2.GaussianBlur(cv2.medianBlur(cv2.cvtColor(img[y0:y1 + 1, x0:x1 + 1], cv2.COLOR_BGR2GRAY), 5).astype(np.float32), (0, 0), 2.5 if soft else 1.0); sd = cv2.blur(np.abs(cv2.Laplacian(g, cv2.CV_32F, ksize=3)), (5, 5))   # curvature, not slope: soft shadow edges stay low
    sh = (hsv[..., 1] < 45) & (hsv[..., 2] < bgv - 8) & ((sd < 3.0) | (hsv[..., 2] >= 70) if not soft else (sd < 1.6)); lim = int(lim_f * Hv)      # floating craft: shadows are soft (no panel lines) and may be dark
    for c in range(sub.shape[1]):
        col = np.nonzero(sub[:, c])[0]
        if not len(col): continue
        b = col.max(); k = 0
        while k < lim and b - k >= 0 and sub[b - k, c] and sh[b - k, c]: k += 1
        if k < lim or soft: sub[b - k + 1:b + 1, c] = 0
    if soft:                                                  # floating craft: soft dark-grey blobs anywhere in the lower part of the view are its shadow
        low = np.zeros_like(sub); low[int(0.6 * Hv):] = 1; rem = (low > 0) & sh & (hsv[..., 2] < bgv - 20) & (sub > 0); sub[rem] = 0
        outside = np.pad((sub == 0).astype(np.uint8), 1, constant_values=1); ff = outside.copy(); msk = np.zeros((ff.shape[0] + 2, ff.shape[1] + 2), np.uint8)
        cv2.floodFill(ff, msk, (0, 0), 2); reach = (ff[1:-1, 1:-1] == 2); sub[rem & ~reach] = 1     # dark-grey patches enclosed by the craft are part of it, not shadow
    sub = cv2.morphologyEx(sub, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)); n, lb, st, _ = cv2.connectedComponentsWithStats(sub, 8)
    if n > 1: sub = np.isin(lb, 1 + np.nonzero(st[1:, 4] > 0.02 * st[1:, 4].max())[0]).astype(np.uint8)
    out = np.zeros_like(m); out[y0:y1 + 1, x0:x1 + 1] = sub; return out

FLOAT_GC = [False]; GC_DIL = [0]   # GrabCut 'maybe vehicle' band: 0 = the convex hull, else a band of this many px around the first mask

def hull_fill(m):
    cs, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    if not cs: return 1.0
    return float(m.sum()) / max(cv2.contourArea(cv2.convexHull(np.vstack(cs))), 1.0)

def grabcut_view(img, m, cell):
    """light-coloured vehicles (white, silver) partly vanish in the grey background: refine the view with GrabCut seeded by the first mask
    (sure foreground = the mask eroded, sure background = outside its box), then keep the largest blob and fill its holes"""
    ys, xs = np.nonzero(m); pad = 12; Hh, W = m.shape
    bx0, by0, bx1, by1 = max(xs.min() - pad, 0), max(ys.min() - pad, 0), min(xs.max() + pad, W - 1), min(ys.max() + pad, Hh - 1)
    sub = img[by0:by1 + 1, bx0:bx1 + 1]; gm = np.full(sub.shape[:2], cv2.GC_PR_BGD, np.uint8); mm = m[by0:by1 + 1, bx0:bx1 + 1]
    hull = np.zeros_like(mm); cs, _ = cv2.findContours(mm, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    if cs: cv2.drawContours(hull, [cv2.convexHull(np.vstack(cs))], -1, 1, -1)
    gd = GC_DIL[0]; gm[(hull > 0) if gd <= 0 else (cv2.dilate(mm, np.ones((gd, gd), np.uint8)) > 0)] = cv2.GC_PR_FGD; gm[(cv2.dilate(mm, np.ones((2 * gd + 1, 2 * gd + 1), np.uint8)) == 0) if gd > 0 else np.zeros_like(mm, bool)] = cv2.GC_BGD; gm[cv2.erode(mm, np.ones((5, 5), np.uint8)) > 0] = cv2.GC_FGD; gm[:3] = gm[-3:] = cv2.GC_BGD; gm[:, :3] = gm[:, -3:] = cv2.GC_BGD
    bgd = np.zeros((1, 65), np.float64); fgd = np.zeros((1, 65), np.float64)
    cv2.grabCut(sub, gm, None, bgd, fgd, 5, cv2.GC_INIT_WITH_MASK); out = ((gm == cv2.GC_FGD) | (gm == cv2.GC_PR_FGD)).astype(np.uint8)
    out = cv2.morphologyEx(out, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)); n, lb, st, _ = cv2.connectedComponentsWithStats(out, 8)
    if n > 1: out = (lb == 1 + np.argmax(st[1:, 4])).astype(np.uint8)
    ff = out.copy(); h_, w_ = ff.shape; fm = np.zeros((h_ + 2, w_ + 2), np.uint8); cv2.floodFill(ff, fm, (0, 0), 1); out = out | (1 - ff)
    res = np.zeros_like(m); res[by0:by1 + 1, bx0:bx1 + 1] = out; return res

class Reg:
    """maps model metres <-> sheet pixels for every view. Model: +Z front, +Y up, +X the vehicle's left; ground at y=0."""
    def __init__(s, v, L, front_left=True):
        s.v = v; s.L = L; s.fl = front_left; S = v['side']; s.spx = L / (S['x1'] - S['x0'] + 1); s.H = (S['y1'] - S['y0'] + 1) * s.spx
        T = v['top']; s.st = L / (T['x1'] - T['x0'] + 1); U = v['under']; s.su = L / (U['x1'] - U['x0'] + 1)
        F = v['front']; s.sf = s.H / (F['y1'] - F['y0'] + 1); K = v['back']; s.sb = s.H / (K['y1'] - K['y0'] + 1)
        s.Wt = (T['y1'] - T['y0'] + 1) * s.st; s.Wf = (F['x1'] - F['x0'] + 1) * s.sf; s.Wb = (K['x1'] - K['x0'] + 1) * s.sb; s.W = max(s.Wt, s.Wf, s.Wb)
    def span_reg(s):
        """floating craft: the front/back view's ground shadow makes its pixel height useless for scale; scale it by the plan span instead
        and anchor it at the top (fin tip, or the canopy when the thin fin was lost in that view)"""
        S = s.v['side']; m = S['m']; n = S['x1'] - S['x0'] + 1
        a, b = (int(S['x0'] + 0.15 * n), int(S['x0'] + 0.6 * n)) if s.fl else (int(S['x0'] + 0.4 * n), int(S['x0'] + 0.85 * n))
        cols = [np.nonzero(m[:, c])[0] for c in range(a, b)]; cab = min(c.min() for c in cols if len(c)); hc = (S['y1'] + 0.5 - cab) * s.spx
        for k in ('front', 'back'):
            V = s.v[k]; sc = s.Wt / (V['x1'] - V['x0'] + 1); top = V['y0']; r = np.nonzero(V['m'][top + 2])[0]
            lost = len(r) and (r.max() - r.min() + 1) * sc > 0.15 * s.H
            V['yg'] = top - 0.5 + (hc if lost else s.H) / sc
            if k == 'front': s.sf = sc
            else: s.sb = sc
        s.Wf = s.Wb = s.Wt; s.W = s.Wt
    def _len(s, V, z, sc):                      # z -> image column of a length view
        t = (s.L / 2 - z) / sc if s.fl else (z + s.L / 2) / sc
        return V['x0'] + t
    def px(s, view, P):
        """model points (N,3) -> sheet pixel (u, v) in that view"""
        x, y, z = P[:, 0], P[:, 1], P[:, 2]; V = s.v[view]
        if view == 'side': return np.stack([s._len(V, z, s.spx), V['y1'] + 0.5 - y / s.spx], 1)
        if view in ('top', 'under'):
            sc = s.st if view == 'top' else s.su; sg = (1 if s.fl else -1) * (1 if view == 'top' else -1)
            return np.stack([s._len(V, z, sc), (V['y0'] + V['y1']) / 2 + sg * x / sc], 1)
        sc = s.sf if view == 'front' else s.sb; sg = 1 if view == 'front' else -1
        return np.stack([(V['x0'] + V['x1']) / 2 + sg * x / sc, V.get('yg', V['y1']) + 0.5 - y / sc], 1)

def hull(reg, spec, n_len=420):
    h = reg.L / n_len; pad = 4
    zs = np.arange(-reg.L / 2 - pad * h, reg.L / 2 + pad * h, h); ys = np.arange(-pad * h, reg.H + pad * h, h); xs = np.arange(-reg.W / 2 - pad * h, reg.W / 2 + pad * h, h)
    dil = spec.get('tol', 1)
    def sample(view, A, B, a_ax, b_ax):
        m = reg.v[view]['m']; m = cv2.dilate(m, np.ones((2 * dil + 1,) * 2, np.uint8)) if dil else m
        AA, BB = np.meshgrid(A, B, indexing='ij'); P = np.zeros(AA.shape + (3,)); P[..., a_ax] = AA; P[..., b_ax] = BB
        uv = reg.px(view, P.reshape(-1, 3)); u = np.round(uv[:, 0]).astype(int); v = np.round(uv[:, 1]).astype(int)
        ok = (u >= 0) & (u < m.shape[1]) & (v >= 0) & (v < m.shape[0]); out = np.zeros(len(u), bool); out[ok] = m[v[ok], u[ok]] > 0
        return out.reshape(AA.shape)
    S = sample('side', zs, ys, 2, 1); T = sample('top', zs, xs, 2, 0)
    if spec.get('hull', 'scaled') == 'vh':                       # plain visual hull (front/back silhouettes at their own scale)
        F = sample('front', xs, ys, 0, 1); K = sample('back', xs, ys, 0, 1)
        occ = S[:, None, :] & T[:, :, None] & F[None, :, :] & K[None, :, :]
    else:
        # scaled hull: at every station z the front (or back) silhouette is stretched to the top view's local width and the side's height,
        # so the cross-section shape comes from the front view while the sizes come from the side and top views (robust to sheet scale drift)
        occ = S[:, None, :] & T[:, :, None]
        def norm_mask(view):
            V = reg.v[view]; m = V['m'][V['y0']:V['y1'] + 1, V['x0']:V['x1'] + 1]
            if dil: m = cv2.dilate(m, np.ones((2 * dil + 1,) * 2, np.uint8))
            if view == 'back': m = m[:, ::-1]
            return m
        NF, NB = norm_mask('front'), norm_mask('back'); Hh = reg.H
        for k, z in enumerate(zs):
            cols = np.nonzero(T[k])[0]
            if not len(cols): occ[k] = False; continue
            xa, xb = xs[cols[0]], xs[cols[-1]]; c = (xa + xb) / 2; w = max((xb - xa) / 2, h)
            f = z / reg.L; use = ([NF] if f > spec.get('fb_split', 0.12) else []) + ([NB] if f < -spec.get('fb_split', 0.12) else [])
            if not use: use = [NF, NB]
            for M in use:
                mh, mw = M.shape; xi = np.clip(np.round(((xs - c) / w * 0.5 + 0.5) * (mw - 1)).astype(int), 0, mw - 1)
                yi = np.clip(np.round((1 - ys / Hh) * (mh - 1)).astype(int), 0, mh - 1)
                inside = (np.abs(xs - c) <= w * 1.02)[:, None]
                occ[k] &= (M[yi[None, :], xi[:, None]] > 0) & inside
    lab, nl = ndimage.label(occ)
    if nl > 1:                                                    # drop specks that are not part of the vehicle
        sz = ndimage.sum(occ, lab, range(1, nl + 1)); keep = np.nonzero(sz > spec.get('speck', 0.002) * sz.max())[0] + 1; occ = np.isin(lab, keep)
    return dict(occ=occ, zs=zs, ys=ys, xs=xs, h=h)

def tubes(reg, G, spec):
    """gun barrels / booms sticking out of the front (and rear) end: follow the thin side-view segment at the barrel's height inwards until it
    widens (mantlet, turret); lathe it instead of the boxy hull and remove only that segment's voxels. Returns lathe rings [(z, y, x, r)]."""
    if not spec.get('tubes', True): return []
    occ = G['occ']; h = G['h']; out = []; nz = occ.shape[0]; thin = spec.get('tube_max', 0.09) * max(reg.H, reg.W)
    hy = occ.any(1)
    for side_ in ((1, -1) if spec.get('rear_tubes') else (1,)):
        ks = np.nonzero(hy.any(1))[0]; k0 = ks.max() if side_ > 0 else ks.min(); step = -side_
        yy = np.nonzero(hy[k0])[0]
        if not len(yy) or (np.ptp(yy) + 1) * h > thin: continue
        yc = yy.mean(); xx = np.nonzero(occ[k0, :, int(round(yc))])[0]
        if not len(xx): continue
        xc = xx.mean(); hs_ = []
        for kk in range(k0 + step * 3, k0 + step * 12, step):
            if 0 <= kk < nz and hy[kk].any():
                yk = np.nonzero(hy[kk])[0]; hs_.append(np.ptp(yk) + 1); yc = 0.5 * (yc + yk.mean())
        if not hs_: continue
        r0 = np.median(hs_) / 2
        if 2 * r0 * h > thin: continue
        run = []; bad = 0; k = k0
        while 0 <= k < nz:
            col = hy[k]; y_i = int(round(yc))
            if not col[y_i]: bad += 1
            else:
                a = y_i
                while a > 0 and col[a - 1]: a -= 1
                b = y_i
                while b < len(col) - 1 and col[b + 1]: b += 1
                if (b - a + 1) > 2.8 * r0 + 1: bad += 1
                else: bad = 0; run.append((k, a, b))
            if bad > 2: break
            k += step
        if len(run) * h < spec.get('tube_min', 0.06) * reg.L: continue
        prof = []
        for k, a, b in run:
            ys_ = slice(a, b + 1); xs_ = np.nonzero(occ[k, :, int(round(yc))])[0]
            xs_ = xs_[np.abs(xs_ - xc) <= 2.5 * r0]
            rr = min((b - a + 1) / 2, (np.ptp(xs_) + 1) / 2 if len(xs_) else r0)
            prof.append((G['zs'][k], G['ys'][0] + yc * h, 0.0, rr * h))
            occ[k, max(int(xc - 2.6 * r0), 0):int(xc + 2.6 * r0) + 1, ys_] = False
        prof = np.array(prof); prof[:, 3] = ndimage.median_filter(prof[:, 3], 7, mode='nearest')
        xcm = G['xs'][0] + xc * h; prof[:, 2] = xcm if abs(xcm) > 0.08 * reg.W else 0.0
        keep_ = [0] + [i for i in range(1, len(prof) - 1) if abs(prof[i, 3] - prof[i - 1, 3]) > 0.04 * r0 * h or abs(prof[i + 1, 3] - prof[i, 3]) > 0.04 * r0 * h] + [len(prof) - 1]; prof = prof[keep_]
        kin = run[-1][0] + step * 3; prof = np.vstack([prof, [G['zs'][int(np.clip(kin, 0, nz - 1))], prof[-1, 1], prof[-1, 2], prof[-1, 3]]])
        out.append(prof[np.argsort(prof[:, 0])])
    return out

def find_wheels(reg, spec):
    """road wheels / tyres: Hough circles in the low band of the side view -> [(z, y, r)] in metres"""
    if not spec.get('wheels'): return []
    V = reg.v['side']; img = spec['_img']; x0, x1, y0, y1 = V['x0'], V['x1'], V['y0'], V['y1']; Hs = y1 - y0
    g = cv2.cvtColor(img[y0:y1 + 1, x0:x1 + 1], cv2.COLOR_BGR2GRAY); g = cv2.GaussianBlur(g, (0, 0), 1.5)
    rmin, rmax = spec.get('wheel_r', (0.1, 0.32)); cs = cv2.HoughCircles(g, cv2.HOUGH_GRADIENT, 1.2, int(rmin * Hs * 1.6), param1=110, param2=spec.get('wheel_acc', 30), minRadius=int(rmin * Hs), maxRadius=int(rmax * Hs))
    if cs is None: return []
    out = []
    for cx, cy, r in cs[0]:                                       # strongest first
        if abs(cy + r - Hs) > spec.get('wheel_lift', 0.06) * Hs: continue                            # must stand on the ground line (or the track's bottom run)
        if any(abs(cx - a) < (r + b) * 0.9 for a, _, b in out): continue
        out.append((cx, cy, r))
    if out and spec.get('wheel_same', False):                     # road wheels: keep the common size only
        med = np.median([c[2] for c in out]); out = [c for c in out if abs(c[2] - med) < 0.18 * med]
    if spec.get('wheel_count') == 2:                              # cars: best circle in each half
        Ws = x1 - x0; fr = [c for c in out if c[0] < Ws / 2]; bk = [c for c in out if c[0] >= Ws / 2]; out = fr[:1] + bk[:1]
    res = []
    for cx, cy, r in out:
        P = np.array([[x0 + cx, y0 + cy]]); z = (reg.L / 2 - (cx) * reg.spx) if reg.fl else (-reg.L / 2 + cx * reg.spx); y = (y1 + 0.5 - (y0 + cy)) * reg.spx
        res.append((z, y, r * reg.spx))
    return sorted(res)

def wheel_mesh(z, y, r, x_in, x_out, segs=40, kind='tyre'):
    """lathed wheel about the X axis: rounded tyre shoulders and a dished hub face on the outer side"""
    w = x_out - x_in; sg = 1 if x_out > x_in else -1
    if kind == 'tyre': rings = [(x_in, 0.86), (x_in + 0.12 * w, 0.99), (x_in + 0.5 * w, 1.0), (x_out - 0.12 * w, 0.99), (x_out, 0.86), (x_out - sg * 0.04 * abs(w) - 0.0 * sg, 0.66), (x_out - 0.18 * w, 0.6)]
    else: rings = [(x_in, 0.95), (x_in + 0.2 * w, 1.0), (x_out - 0.2 * w, 1.0), (x_out, 0.94), (x_out, 0.45), (x_out + 0.15 * w, 0.32)]
    prof = [(xx, y, 0.0, rr * r) for xx, rr in rings]
    V, T = lathe(prof, segs); V = np.stack([V[:, 2], V[:, 1], V[:, 0] + z], 1)       # lathe axis Z -> X, centre at (z, y)
    if sg < 0: T = T[:, ::-1]
    return V, T

def lathe(prof, segs=40):
    """closed lathe mesh from rings (z, y, x, r), capped at both ends"""
    th = np.linspace(0, 2 * np.pi, segs, endpoint=False); V = []; T = []
    for z, y, x, r in prof: V += [(x + r * np.cos(t), y + r * np.sin(t), z) for t in th]
    n = len(prof)
    for i in range(n - 1):
        for j in range(segs):
            a = i * segs + j; b = i * segs + (j + 1) % segs; c = a + segs; d = b + segs; T += [(a, c, b), (b, c, d)]
    c0 = len(V); V.append((prof[0][2], prof[0][1], prof[0][0])); c1 = len(V); V.append((prof[-1][2], prof[-1][1], prof[-1][0]))
    for j in range(segs):
        T.append((c0, j, (j + 1) % segs)); T.append((c1, (n - 1) * segs + (j + 1) % segs, (n - 1) * segs + j))
    return np.array(V, float), np.array(T, int)

def contour(G):
    f = ndimage.gaussian_filter(G['occ'].astype(np.float32), 0.75)
    V, F, _, _ = measure.marching_cubes(np.pad(f, 1), 0.5, spacing=(G['h'],) * 3)
    V = V - G['h']; V = np.stack([G['xs'][0] + V[:, 1], G['ys'][0] + V[:, 2], G['zs'][0] + V[:, 0]], 1)    # (z, x, y) grid -> (x, y, z)
    return V, F[:, ::-1].copy()

# ------------------------------------------------------------------ 4: Blender clean-up
def blender(meshes, target, tag):
    os.makedirs(WORK, exist_ok=True); inp = WORK + '/%s_raw.npz' % tag; out = WORK + '/%s_clean.npz' % tag
    np.savez(inp, **{'V%d' % i: m[0] for i, m in enumerate(meshes)}, **{'T%d' % i: m[1] for i, m in enumerate(meshes)}, **{'K%d' % i: np.array([m[2]]) for i, m in enumerate(meshes)},
             n=np.array([len(meshes)]), target=np.array([target]))
    r = subprocess.run([BLENDER, '-b', '--factory-startup', '-P', HERE + '/bl_clean.py', '--', inp, out], capture_output=True, text=True)
    if not os.path.exists(out) or r.returncode: raise SystemExit('blender failed:\n' + r.stdout[-3000:] + r.stderr[-2000:])
    for l in r.stdout.split('\n'):
        if l.startswith('STATS'): print(l)
    return np.load(out)

# ------------------------------------------------------------------ 5-6: texture, materials
def make_atlas(img, fg, v):
    """the sheet itself is the colour atlas; background next to each view is filled from the view's own edge (no grey halos);
    a strip below holds a flat patch of the vehicle's colour for faces no view sees"""
    a = img.copy(); band = np.zeros(fg.shape, np.uint8)
    for k, V in v.items():
        d = cv2.dilate(V['m'], np.ones((15, 15), np.uint8)); band |= (d > 0) & (V['m'] == 0)
    edge = cv2.erode(fg, np.ones((3, 3), np.uint8)); hole = ((band > 0) | ((fg > 0) & (edge == 0))).astype(np.uint8)
    a = cv2.inpaint(a, hole, 5, cv2.INPAINT_TELEA)
    allm = np.zeros(fg.shape, bool)
    for V in v.values(): allm |= V['m'] > 0
    med = np.median(img[allm & (edge > 0)], 0); dark = np.percentile(img[allm].reshape(-1, 3).mean(1), 8)
    strip = np.zeros((48, a.shape[1], 3), np.uint8); strip[:16] = med; strip[16:32] = np.median(img[allm & (img.mean(2) < dark + 10)], 0); strip[32:] = (150, 150, 155)
    return np.vstack([a, strip]), dict(flat_uv=(0.5, (img.shape[0] + 8) / (img.shape[0] + 48)), dark_uv=(0.5, (img.shape[0] + 24) / (img.shape[0] + 48)), metal_uv=(0.5, (img.shape[0] + 40) / (img.shape[0] + 48)))

DIRS = [('side', np.array([1, 0, 0])), ('side', np.array([-1, 0, 0])), ('top', np.array([0, 1, 0])), ('under', np.array([0, -1, 0])), ('front', np.array([0, 0, 1])), ('back', np.array([0, 0, -1]))]
def visible(G, P, d, start=2.0):
    """True where a ray from P along d leaves the hull grid without hitting an occupied voxel"""
    occ = G['occ']; h = G['h']; o = np.array([G['xs'][0], G['ys'][0], G['zs'][0]]); shp = np.array([occ.shape[1], occ.shape[2], occ.shape[0]])
    vis = np.ones(len(P), bool); Q = P + d * start * h; live = np.arange(len(P))
    for step in range(int(shp.max()) + 2):
        ij = np.floor((Q[live] - o) / h).astype(int); inside = np.all((ij >= 0) & (ij < shp), 1)
        hit = np.zeros(len(live), bool); hit[inside] = occ[ij[inside, 2], ij[inside, 0], ij[inside, 1]]
        vis[live[hit]] = False; live = live[inside & ~hit]
        if not len(live): break
        Q[live] += d * h
    return vis

def glow_mask(atlas, spec):
    hsv = cv2.cvtColor(atlas, cv2.COLOR_BGR2HSV).astype(np.float32); s_ = hsv[..., 1] / 255; v_ = hsv[..., 2] / 255
    loc = v_ - cv2.GaussianBlur(v_, (0, 0), 6)
    m = np.clip((s_ - spec.get('glow_sat', 0.45)) / 0.2, 0, 1) * np.clip((v_ - spec.get('glow_val', 0.72)) / 0.15, 0, 1) * np.clip((loc - 0.04) / 0.08, 0, 1)
    if spec.get('glow_hue') is not None:
        dh = np.abs((hsv[..., 0] * 2 - spec['glow_hue'] + 180) % 360 - 180); m *= np.clip((30 - dh) / 12, 0, 1)
    if spec.get('glow', True) is False: m[:] = 0
    m8 = (m > 0.35).astype(np.uint8); n, lb, st, _ = cv2.connectedComponentsWithStats(m8, 8)
    small = np.zeros(n, bool); small[1:] = (st[1:, 4] >= 4) & (st[1:, 4] < spec.get('glow_max_blob', 2500)); m = m * small[lb]
    return cv2.GaussianBlur(m.astype(np.float32), (0, 0), 0.8)

def classify(atlas, glow, uv_c, Pc, reg, view, spec):
    """material slot per triangle from the sheet colour under its centre"""
    AH, AW = atlas.shape[:2]; u = np.clip((uv_c[:, 0] * AW).astype(int), 0, AW - 1); v = np.clip((uv_c[:, 1] * AH).astype(int), 0, AH - 1)
    col = cv2.GaussianBlur(atlas, (0, 0), 1.5)[v, u].astype(float); hsv = cv2.cvtColor(col.astype(np.uint8).reshape(-1, 1, 3), cv2.COLOR_BGR2HSV).reshape(-1, 3) / [180, 255, 255]
    g = cv2.GaussianBlur(glow, (0, 0), 1.0)[v, u]; slot = np.full(len(Pc), 'photo', object)
    dark = hsv[:, 2] < spec.get('dark_v', 0.22); low = Pc[:, 1] < spec.get('wheel_h', 0.42) * reg.H
    if spec.get('wheels', False): slot[dark & low] = 'rubber'
    if spec.get('glass', True):
        bl = ((hsv[:, 0] > 0.45) & (hsv[:, 0] < 0.7) & (hsv[:, 1] > 0.12) | (hsv[:, 1] < 0.25)) & (hsv[:, 2] < spec.get('glass_v', 0.33)) & (Pc[:, 1] > spec.get('glass_h', 0.45) * reg.H)
        slot[bl & (slot == 'photo')] = 'glass'
    slot[g > 0.3] = 'emis'
    return slot

def paint(V, T, N, reg, G, atlas, glow, fl, spec):
    AH, AW = atlas.shape[:2]; P3 = V[T]; fn = np.cross(P3[:, 1] - P3[:, 0], P3[:, 2] - P3[:, 0]); ar = np.linalg.norm(fn, axis=1); keep = ar > 1e-12
    T = T[keep]; P3 = P3[keep]; fn = fn[keep] / ar[keep, None]; Nc = N[keep]; cen = P3.mean(1)
    best = np.full(len(T), -1); score = np.stack([fn @ d for _, d in DIRS], 1); order = np.argsort(-score, 1)
    for rank in range(3):
        cand = order[:, rank]; ok = (best < 0) & (score[np.arange(len(T)), cand] > spec.get('min_dot', 0.34))
        for di in range(6):
            sel = np.nonzero(ok & (cand == di))[0]
            if len(sel): vis = visible(G, cen[sel], DIRS[di][1]); best[sel[vis]] = di
    UV = np.zeros((len(T), 3, 2)); slots = np.full(len(T), 'photo', object)
    for di, (view, d) in enumerate(DIRS):
        sel = best == di
        if not sel.any(): continue
        px = reg.px(view, P3[sel].reshape(-1, 3)); UV[sel] = (px / [AW, AH]).reshape(-1, 3, 2)
        slots[sel] = classify(atlas, glow, UV[sel].mean(1), cen[sel], reg, view, spec)
    un = best < 0; UV[un] = fl['flat_uv']
    if spec.get('wheels'): low = un & (cen[:, 1] < 0.42 * reg.H); UV[low] = fl['dark_uv']
    return T, P3, Nc, UV, slots, best, keep

# ------------------------------------------------------------------ 7: export
def clips(L, kind):
    TAU = 2 * np.pi; ry = lambda d: BW.q_axis((0, 1, 0), d); rx = lambda d: BW.q_axis((1, 0, 0), d); rz = lambda d: BW.q_axis((0, 0, 1), d)
    def display(t, d): return {'body': ry(360 * t / d)}, {'body': np.array([0, 0, 0])}
    if kind in ('boats', 'warships'):
        def idle(t, d): w = TAU * t / d; return {'body': BW.q_mul(rx(1.2 * np.sin(w)), rz(1.6 * np.sin(2 * w + 0.7)))}, {'body': np.array([0, 0.012 * L * np.sin(w + 0.4), 0])}
    elif kind in ('jets', 'space-fighters', 'capital-ships'):
        def idle(t, d): w = TAU * t / d; return {'body': BW.q_mul(rz(2.0 * np.sin(w)), rx(0.8 * np.sin(2 * w)))}, {'body': np.array([0, 0.01 * L * np.sin(w), 0])}
    else:
        def idle(t, d): w = TAU * t / d; return {'body': BW.q_mul(rx(0.12 * np.sin(23 * w)), rz(0.1 * np.sin(17 * w)))}, {'body': np.array([0, 0.0008 * L * np.sin(29 * w), 0])}
    return [('Display', display, 10.0, dict(loop=True)), ('Idle', idle, 4.0, dict(loop=True))]

def webp(img, q=88): return BW.webp_np(img, q)

def parallax_maps(atlas, wd):
    """height + normal from David's Parallax Texture Generator (photo mode), resized back onto the atlas; falls back to a sheet-shading bake"""
    AH, AW = atlas.shape[:2]; os.makedirs(wd, exist_ok=True); cv2.imwrite(wd + '/atlas.png', atlas); src = 'parallax-texture-generator (photo mode on the sheet atlas)'
    try:
        if not glob.glob(wd + '/pmat/*height16*'):
            shutil.rmtree(wd + '/pmat', ignore_errors=True); subprocess.run([sys.executable, PTOOL, wd + '/pmat', 'photo=' + wd + '/atlas.png', 'res=2048'], check=True, capture_output=True, timeout=600)
        pm = lambda k: cv2.imread(glob.glob(wd + '/pmat/*_' + k + '.png')[0], cv2.IMREAD_UNCHANGED)
        nrm = cv2.resize(pm('normal_gl')[..., :3], (AW, AH), interpolation=cv2.INTER_AREA); hh = pm('height16').astype(np.float32); hh = (hh if hh.ndim == 2 else hh[..., 0]) / (65535 if hh.max() > 255 else 255)
        hh = cv2.resize(hh, (AW, AH), interpolation=cv2.INTER_AREA)
    except Exception as e:                                   # fallback: high-pass of the sheet shading -> height, Sobel -> normal
        print('parallax tool failed (%s); baking height from sheet shading' % str(e)[:200], file=sys.stderr); src = 'baked from sheet shading (high-pass luminance)'
        L = cv2.cvtColor(atlas, cv2.COLOR_BGR2GRAY).astype(np.float32) / 255; hh = np.clip(0.5 + 2.0 * (cv2.GaussianBlur(L, (0, 0), 1) - cv2.GaussianBlur(L, (0, 0), 12)), 0, 1)
        gx = cv2.Sobel(hh, cv2.CV_32F, 1, 0, ksize=3); gy = cv2.Sobel(hh, cv2.CV_32F, 0, 1, ksize=3); n = np.dstack([-gx * 2, gy * 2, np.ones_like(gx)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
        nrm = ((n[..., ::-1] * 0.5 + 0.5) * 255).astype(np.uint8)
    hgt = cv2.cvtColor((np.clip(hh, 0, 1) * 255).astype(np.uint8), cv2.COLOR_GRAY2BGR); return nrm, hgt, src

def build(vid):
    R = rows()[vid]; cat = R['category']; spec = dict(VSPEC.get('_' + cat, {})); spec.update(VSPEC.get(vid, {})); spec['_cat'] = cat
    L = spec.get('length', LENGTH[cat]); slug = os.path.basename(sheet_of(vid))[5:-4].replace('-', ''); mid = '%s_%s' % (vid, slug); key = mid.upper()
    img = cv2.imread(sheet_of(vid)); fg, v = split_views(img, spec); reg = Reg(v, L, spec.get('front_left', True))
    print(vid, R['name'], 'L %.2f H %.2f W(top) %.2f W(front) %.2f W(back) %.2f' % (L, reg.H, reg.Wt, reg.Wf, reg.Wb))
    spec['_img'] = img; G = hull(reg, spec, spec.get('n_len', 420)); profs = tubes(reg, G, spec); wheels = find_wheels(reg, spec)
    wm = []
    if wheels:
        occ = G['occ']; h = G['h']; ww = spec.get('wheel_w', 0.2) * reg.W; xo = reg.W / 2 * spec.get('wheel_out', 0.97)
        Z, X, Y = np.meshgrid(G['zs'], G['xs'], G['ys'], indexing='ij')
        for z, y, r in wheels:
            if spec.get('arch', True):                                   # wheel arch: clear the outer band around the tyre
                cut = ((Z - z) ** 2 + (Y - y) ** 2 < (r * 1.07) ** 2) & (np.abs(X) > xo - ww - 0.04 * reg.W); occ[cut] = False
            for sx in (1, -1): Vw, Tw = wheel_mesh(z, y, r, sx * (xo - ww), sx * xo, 40, spec.get('wheel_kind', 'tyre')); wm.append((Vw, Tw, 2))
        del Z, X, Y
    Vh, Fh = contour(G); meshes = [(Vh, Fh, 0)] + [(*lathe(p), 1) for p in profs] + wm
    print('tubes', len(profs), 'wheels', len(wheels), [tuple(round(float(a), 2) for a in w) for w in wheels])
    target = spec.get('tris', 30000); cl = blender(meshes, target, mid)
    V = cl['V']; T = cl['T']; N = cl['N']; K = cl['K']        # per-corner normals N (T*3, 3); K: 1 = lathed part
    atlas, fl = make_atlas(img, fg, v); glow = glow_mask(atlas, spec)
    Tk, P3, Nc, UV, slots, best, keep = paint(V, T, N.reshape(-1, 3, 3), reg, G, atlas, glow, fl, spec)
    lat = K[keep] == 1; whl = K[keep] == 2
    tread = whl & ~np.isin(best, (0, 1)); UV[tread] = fl['dark_uv']; slots[whl] = 'rubber'
    slots[lat & (slots == 'photo')] = 'bare' if spec.get('bare_tubes', False) else 'photo'
    counts = {k: int((slots == k).sum()) for k in ('photo', 'glass', 'emis', 'rubber', 'bare')}; vc = {DIRS[i][0] + ('+' if DIRS[i][1].sum() > 0 else '-'): int((best == i).sum()) for i in range(6)}; vc['unseen'] = int((best < 0).sum())
    print('tris', len(Tk), 'slots', counts, 'views', vc)
    # --- groups for the exporter
    PARTS.clear(); H.GROUPS.clear(); H.PHOTO.clear()
    for _, gk in SLOTS: H.GROUPS[gk] = []
    for gk in counts:
        sel = slots == gk
        if not sel.any(): continue
        Pp = P3[sel].reshape(-1, 3); Np = Nc[sel].reshape(-1, 3); Up = UV[sel].reshape(-1, 2)
        kk = np.concatenate([np.round(Pp * 1e5), np.round(Np * 300), np.round(Up * 4e4)], 1).astype(np.int64); _, idx, inv = np.unique(kk, axis=0, return_index=True, return_inverse=True)
        H.GROUPS[gk].append(dict(V=Pp[idx], N=Np[idx], T=inv.ravel().reshape(-1, 3), C=np.ones((len(idx), 3)), UV=Up[idx], bone='body'))
    for k in [k for k, g in H.GROUPS.items() if not g]: del H.GROUPS[k]
    wd = WORK + '/' + mid; nrm, hgt, hsrc = parallax_maps(atlas, wd)
    emis = np.clip(atlas.astype(np.float32) * glow[..., None] * 1.15, 0, 255).astype(np.uint8); cv2.imwrite(wd + '/emissive.png', emis); cv2.imwrite(wd + '/emissive_mask.png', (glow * 255).astype(np.uint8))
    cv2.imwrite(wd + '/normal.png', nrm); cv2.imwrite(wd + '/height.png', hgt)
    rel = spec.get('relief', 0.004 * L / 4.5) / reg.spx / max(atlas.shape[:2])        # ~4 mm of relief on a car, scaled with the vehicle, as a share of the atlas
    depth = [rel, rel]; ehex = webp(emis, 85)
    H.PHOTO.update(images=[webp(atlas, 90), webp(nrm, 88), webp(hgt, 86)], depth=depth, normal=spec.get('nscale', 0.5), rough=spec.get('rough', 0.5), metal=spec.get('metal', 0.25),
                   name='MAT_01_hull_metal', source=hsrc)
    def slot_mat(name, metal, rough, extra=None, emissive=False):
        m = {'name': name, 'doubleSided': True, 'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicFactor': metal, 'roughnessFactor': rough}, 'normalTexture': {'index': 1, 'scale': 0.5},
             'extras': {'parallax': {'texture': 2, 'depth': depth, 'source': hsrc}, 'materialId': name}}
        if emissive: m['_emisImage'] = ehex; m['emissiveFactor'] = [1.0, 1.0, 1.0]; m['extensions'] = {'KHR_materials_emissive_strength': {'emissiveStrength': spec.get('glow_strength', 3.0)}}
        if extra: m['extras'].update(extra)
        return m
    mats = {'glass': slot_mat('MAT_02_glass', 0.0, 0.08, {'glassHint': True}), 'emis': slot_mat('MAT_03_emissive_lights', 0.0, 0.35, emissive=True),
            'rubber': slot_mat('MAT_04_rubber', 0.0, 0.88), 'bare': slot_mat('MAT_05_bare_metal', 0.85, 0.35)}
    H.NAMES = ['root', 'body']; H.PARENT = [-1, 0]; H.HEAD = np.array([[0, 0, 0], [0, reg.H * 0.4, 0]], float); H.build = lambda: PARTS
    H.AO_H = spec.get('ao_h', max(L / 300, 0.015)); H.AO_DENSE = False
    H.export(out_name=mid, js_key=key, generator='vehicle-sheet-builder', mesh_name=R['name'].replace(' ', '').replace('-', ''), out_dir=WORK + '/', clips=clips(L, cat), mats=mats, scale=40.0)
    # --- materials notes
    names = {'photo': ('MAT_01_hull_metal', 'painted hull / armour plate', H.PHOTO['metal'], H.PHOTO['rough']), 'glass': ('MAT_02_glass', 'canopy / windows', 0.0, 0.08),
             'emis': ('MAT_03_emissive_lights', 'lights, screens, energy cells, exhaust and thruster glow', 0.0, 0.35), 'rubber': ('MAT_04_rubber', 'tyres / track pads', 0.0, 0.88),
             'bare': ('MAT_05_bare_metal', 'gun barrels / bare steel', 0.85, 0.35)}
    notes = {'model': mid, 'name': R['name'], 'sheet': vid, 'status': 'for when material support is added to the viewer',
             'textures': {'baseColor': 'embedded GLB image photo_colour (sheet atlas, %dx%d, WebP)' % (atlas.shape[1], atlas.shape[0]), 'normal': 'embedded photo_normal (OpenGL convention)',
                          'height': 'embedded photo_height (8-bit; parallax occlusion mapping, depth %s in UV units)' % [round(x, 6) for x in depth], 'emissive': 'embedded image "MAT_03_emissive_lights emis" (atlas x glow mask)'},
             'heightSource': hsrc, 'slots': []}
    for gk, (nm, what, mt, rg) in names.items():
        if counts.get(gk):
            notes['slots'].append({'id': nm, 'used_for': what, 'triangles': counts[gk], 'baseColor': 'photo_colour via TEXCOORD_0', 'metallic': mt, 'roughness': rg, 'normal': 'photo_normal', 'height_parallax': 'photo_height',
                                   'emissive': ('emissive map x %.1f (KHR_materials_emissive_strength)' % spec.get('glow_strength', 3.0)) if gk == 'emis' else None})
    json.dump(notes, open(WORK + '/%s.materials.json' % mid, 'w'), indent=1)
    json.dump(dict(id=vid, mid=mid, key=key, name=R['name'], category=cat, L=L, H=reg.H, W=reg.W, tris=int(len(Tk)), slots=counts, views=vc, tubes=len(profs)), open(WORK + '/%s.info.json' % mid, 'w'))
    return mid

if __name__ == '__main__':
    for a in sys.argv[1:]: build(a)
