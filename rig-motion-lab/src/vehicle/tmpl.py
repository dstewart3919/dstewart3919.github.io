"""Procedural vehicle templates: shared machinery (sheet -> measurements -> Blender parts -> clean painting -> PBR side-car -> GLB).
A template module (tmpl_tank.py, tmpl_car.py, ...) returns parts: each a dict with name, base/ops shapes (see bl_parts.py), bevel, smooth,
slot (vehicle slot id from pbr.VEHICLE_SLOTS), paint ('project' = sheet colour on faces a view sees squarely, 'flat' = part colour), and optional
thr (per-view minimum facing for projection) and color. Painting never stretches the sheet: a face takes a view's pixels only if that view sees it
(BVH ray test in Blender), faces it within the threshold, and all its corners land on the view's own silhouette; otherwise it gets its part colour."""
import sys, os, json, glob, subprocess, time
HERE = os.path.dirname(os.path.abspath(__file__)); SRC = os.path.dirname(HERE); sys.path[:0] = [HERE, SRC, os.path.join(SRC, 'remodel')]
import numpy as np, cv2
import vbuild as VB
import build_hypercar as H
from mech_model import PARTS
import pbr as PBR
SLOT_KEY = {s[0]: s[1] for s in PBR.VEHICLE_SLOTS}; SLOT_MR = {s[0]: (s[2], s[3]) for s in PBR.VEHICLE_SLOTS}
DIRV = ['side', 'side', 'top', 'under', 'front', 'back']; DIRS = np.array([(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)], float)

class Sheet:
    def __init__(s, vid, spec):
        s.vid = vid; s.spec = spec; s.img = cv2.imread(VB.sheet_of(vid))
        if (spec.get('seg2') and spec.get('plan_rot')) or spec.get('auto_rot'):        # auto_rot: turn nose-up plan views when their height matches the side length
            import vseg; s.img, s.turned = (vseg.fix_rot_cell if spec.get('auto_rot') else vseg.fix_rot_pad if spec.get('plan_pad') else vseg.fix_rot)(s.img, spec)
        if spec.get('side_poly'):                                                       # sheet without a true side view: a hand-set side outline (u nose->tail, y / L) drawn into the side cell
            Hh, W = s.img.shape[:2]; x0, x1, y1 = W // 3, 2 * W // 3, Hh // 2; cell = s.img[:y1, x0:x1]
            fill = np.median(np.r_[cell[0], cell[:, 0], cell[:, -1]], 0); cell[:] = fill; n_ = 0.8 * (x1 - x0); yc = 0.5 * y1
            pts = np.array([[0.1 * (x1 - x0) + u * n_ if spec.get('front_left', True) else 0.9 * (x1 - x0) - u * n_, yc - y * n_] for u, y in spec['side_poly']], np.int32)
            cv2.fillPoly(cell, [pts], tuple(int(c) for c in spec.get('side_rgb', (40, 40, 46))))
        s.fg, s.v = VB.split_views(s.img, spec)
        s.reg = VB.Reg(s.v, spec['length'], spec.get('front_left', True)); s.L = spec['length']
        if spec.get('span_reg'): s.reg.span_reg()
    # pixel -> metres, per view (inverse of Reg.px)
    def side_m(s, u, v):
        V = s.v['side']; r = s.reg; z = (r.L / 2 - (u - V['x0']) * r.spx) if r.fl else (-r.L / 2 + (u - V['x0']) * r.spx); return z, (V['y1'] + 0.5 - v) * r.spx
    def top_m(s, u, v, view='top'):
        V = s.v[view]; r = s.reg; sc = r.st if view == 'top' else r.su; sg = (1 if r.fl else -1) * (1 if view == 'top' else -1)
        z = (r.L / 2 - (u - V['x0']) * sc) if r.fl else (-r.L / 2 + (u - V['x0']) * sc); return z, (v - (V['y0'] + V['y1']) / 2) * sc * sg
    def front_m(s, u, v, view='front'):
        V = s.v[view]; r = s.reg; sc = r.sf if view == 'front' else r.sb; sg = 1 if view == 'front' else -1
        return (u - (V['x0'] + V['x1']) / 2) * sc * sg, (V.get('yg', V['y1']) + 0.5 - v) * sc
    def side_row(s, y): V = s.v['side']; return V['y1'] + 0.5 - y / s.reg.spx
    def front_row(s, y, view='front'): V = s.v[view]; return V.get('yg', V['y1']) + 0.5 - y / (s.reg.sf if view == 'front' else s.reg.sb)

def outline(mask, fn, eps=0.9, close=0):
    """largest outer contour of a mask -> simplified polygon in metres via fn(u, v)"""
    m = (mask > 0).astype(np.uint8)
    if close: m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((close, close), np.uint8))
    cs, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    if not cs: return None
    c = max(cs, key=cv2.contourArea); a = cv2.approxPolyDP(c, eps, True)[:, 0, :].astype(float)
    if len(a) < 3: return None
    P = [fn(u, v) for u, v in a]; P = [(float(x), float(y)) for x, y in P]
    ar = 0.5 * sum(P[i][0] * P[(i + 1) % len(P)][1] - P[(i + 1) % len(P)][0] * P[i][1] for i in range(len(P)))
    return P if ar > 0 else P[::-1]

def prism(poly, plane, lo, hi): return {'type': 'prism', 'poly': poly, 'plane': plane, 'range': [float(lo), float(hi)]}
def box_xy(x0, y0, x1, y1, z0, z1): return prism([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], 'xy', z0, z1)

def lathe_z(rings, segs=32, x=0.0, y=0.0):
    """closed solid of revolution about an axis parallel to Z through (x, y): rings [(z, r)], capped at both ends"""
    th = np.linspace(0, 2 * np.pi, segs, endpoint=False); V = []; F = []
    for z, r in rings: V += [(x + r * np.cos(t), y + r * np.sin(t), z) for t in th]
    n = len(rings)
    for i in range(n - 1):
        for j in range(segs): a = i * segs + j; b = i * segs + (j + 1) % segs; F.append((a, b, b + segs, a + segs))
    c0 = len(V); V.append((x, y, rings[0][0])); c1 = len(V); V.append((x, y, rings[-1][0]))
    for j in range(segs): F.append((c0, (j + 1) % segs, j, -1)); F.append((c1, (n - 1) * segs + j, (n - 1) * segs + (j + 1) % segs, -1))
    return np.array(V, float), np.array(F, int)

def lathe_x(rings, segs=32, z=0.0, y=0.0):
    V, F = lathe_z(rings, segs); V = np.stack([V[:, 2], V[:, 1] + y, V[:, 0] + z], 1); return V, F

def run_blender(parts, meshes, tag, work):
    os.makedirs(work, exist_ok=True); npz = work + '/%s_meshes.npz' % tag; js = work + '/%s_parts.json' % tag; out = work + '/%s_built.npz' % tag
    arr = {}
    for k, (V, F) in meshes.items(): arr['V_' + k] = V; arr['F_' + k] = F
    np.savez(npz, **arr) if arr else np.savez(npz, dummy=np.zeros(1))
    json.dump({'parts': [{k: p[k] for k in ('name', 'base', 'ops', 'bevel', 'smooth', 'hole_tolerant', 'decimate') if k in p} for p in parts], 'npz': npz}, open(js, 'w'))
    if os.path.exists(out): os.remove(out)
    r = subprocess.run([VB.BLENDER, '-b', '--factory-startup', '-P', HERE + '/bl_parts.py', '--', js, out], capture_output=True, text=True)
    stats = [l for l in r.stdout.split('\n') if l.startswith(('STATS', 'NMAT'))]
    if not os.path.exists(out): raise SystemExit('blender failed:\n' + r.stdout[-3000:] + r.stderr[-2000:])
    return np.load(out), stats

VKEEP = [None]

def paint(sh, parts, B, glow):
    V, T, N, P, VIS = B['V'], B['T'], B['N'].reshape(-1, 3, 3), B['P'], B['VIS']; img = sh.img; Hh, W = img.shape[:2]
    fn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); ar = np.linalg.norm(fn, axis=1); keep = ar > 1e-12
    T, N, P, VIS = T[keep], N[keep], P[keep], VIS[keep]; VKEEP[0] = VIS; fn = fn[keep] / ar[keep, None]; P3 = V[T]; n = len(T)
    er = {k: cv2.erode(sh.v[k]['m'], np.ones((3, 3), np.uint8)) for k in sh.v}
    view_of = np.full(n, -1); UV = np.zeros((n, 3, 2)); dots = fn @ DIRS.T
    for pi, p in enumerate(parts):
        if p.get('paint', 'project') != 'project': continue
        thr = dict(side=0.6, top=0.5, under=0.7, front=0.5, back=0.5); thr.update(p.get('thr', {}))
        sel = np.nonzero(P == pi)[0]
        if not len(sel): continue
        best = np.full(len(sel), -1); bd = np.zeros(len(sel)); passk = np.zeros((len(sel), 6), bool)
        for k in range(6):
            ok = VIS[sel, k] & (dots[sel, k] >= max(thr[DIRV[k]], p.get('min_dot', 0.0))) & ((dots[sel, k] > bd) | bool(p.get('best_facing')))
            if k < 2 and p.get('side_absx_min') is not None: ok &= np.abs(P3[sel].mean(1)[:, 0]) >= p['side_absx_min']
            for vx, xmin, ymax in p.get('exclude', []):          # zones a view can't paint (e.g. the tyres showing in the front view's lower corners)
                if DIRV[k] == vx: cc0 = P3[sel].mean(1); ok &= ~((np.abs(cc0[:, 0]) > xmin) & (cc0[:, 1] < ymax))
            if not ok.any(): continue
            cc_ = P3[sel[ok]].mean(1, keepdims=True); px = sh.reg.px(DIRV[k], np.concatenate([(cc_ + 0.8 * (P3[sel[ok]] - cc_)).reshape(-1, 3), cc_[:, 0]])); m = er[DIRV[k]] if not p.get('erode') else cv2.erode(sh.v[DIRV[k]]['m'], np.ones((p['erode'], p['erode']), np.uint8))
            u = np.clip(np.round(px[:, 0]).astype(int), 0, W - 1); v = np.clip(np.round(px[:, 1]).astype(int), 0, Hh - 1); inside = m[v, u] > 0
            cnt = ok.sum(); inside = inside[:3 * cnt].reshape(-1, 3).all(1) & inside[3 * cnt:]
            idx = np.nonzero(ok)[0][inside]; best[idx] = k; bd[idx] = dots[sel[idx], k]; passk[idx, k] = True
        if p.get('best_facing'):                           # the best-facing view, else the runner-up if it still faces well; never a grazing view
            sn = N[sel].mean(1); sn /= np.maximum(np.linalg.norm(sn, axis=1, keepdims=True), 1e-9)            # smooth (corner) normals: seams follow the surface rows, not facet noise
            dd = (sn @ DIRS.T if p.get('smooth_pick', False) else dots[sel].copy()) + np.array([p.get('view_bias', {}).get(v_, 0.0) for v_ in DIRV]); o = np.argsort(-dd, 1); k1, k2 = o[:, 0], o[:, 1]; ar_ = np.arange(len(sel))
            best = np.where(passk[ar_, k1], k1, np.where(passk[ar_, k2] & (dd[ar_, k2] >= p.get('second_min', 0.72)), k2, -1))
            if p.get('smooth_views', 2):                   # majority filter over edge neighbours: straightens saw-tooth seams between views
                Ts = T[sel]; e = np.sort(np.stack([Ts[:, [0, 1]], Ts[:, [1, 2]], Ts[:, [2, 0]]], 1).reshape(-1, 2), 1); fid = np.repeat(np.arange(len(sel)), 3)
                key = e[:, 0].astype(np.int64) * (int(T.max()) + 1) + e[:, 1]; o_ = np.argsort(key); ks_ = key[o_]; same = np.nonzero(ks_[1:] == ks_[:-1])[0]
                a_, b_ = fid[o_[same]], fid[o_[same + 1]]; nb = [[] for _ in range(len(sel))]
                for x_, y_ in zip(a_, b_): nb[x_].append(y_); nb[y_].append(x_)
                for _ in range(p.get('smooth_views', 2)):
                    nbest = best.copy()
                    for i_ in range(len(sel)):
                        vs = [best[j_] for j_ in nb[i_] if best[j_] >= 0 and best[j_] != best[i_]]
                        if len(vs) >= 2:
                            kk_ = max(set(vs), key=vs.count)
                            if vs.count(kk_) >= 2 and passk[i_, kk_]: nbest[i_] = kk_
                    best = nbest
        for k in range(6):
            s2 = sel[best == k]
            if len(s2): view_of[s2] = k; UV[s2] = (sh.reg.px(DIRV[k], P3[s2].reshape(-1, 3)) / [W, Hh]).reshape(-1, 3, 2)
    return T, N, P, P3, view_of, UV

def blend_bake(sh, parts, T, N, P, P3, view_of, UV, atlas, fg, Hh, spec, VIS):
    """re-bake every sheet-painted face as a weighted blend of all views that see it (weight = facing^p), into a unique layout:
    the sheet is laid out twice (the second copy takes the faces painted from the other side), so no two faces share texels.
    Seams between views turn into soft blends instead of saw-tooth steps; misregistered details fade instead of tearing."""
    W = atlas.shape[1]; AH = atlas.shape[0]; strip = atlas[Hh:]; top = atlas[:Hh].astype(np.float32)
    img = sh.img.astype(np.float32); pw = spec.get('blend_pow', 4.0); er = {k: cv2.erode(sh.v[k]['m'], np.ones((spec.get('blend_erode', 9),) * 2, np.uint8)) for k in sh.v}
    bias = np.array([spec.get('blend_bias', {}).get(v_, 1.0) for v_ in DIRV])
    vpx = (UV[..., 1] * AH); upx = UV[..., 0] * W
    okp_ = np.array([bool(parts[p_].get('blend', True)) and parts[p_].get('paint', 'project') == 'project' and parts[p_].get('color') is None for p_ in P])
    sel = np.nonzero((((view_of >= 0) & (vpx.max(1) < Hh + 0.5)) | (view_of < 0)) & okp_)[0]   # faces the per-face pick left unpainted get baked too
    # layout: each face goes to the view it faces most (best texel density), whatever view painted it before
    fn = np.cross(P3[:, 1] - P3[:, 0], P3[:, 2] - P3[:, 0]); fn /= np.maximum(np.linalg.norm(fn, axis=1, keepdims=True), 1e-12); kl = np.argmax(fn @ DIRS.T, 1)
    sel = sel[(view_of[sel] >= 0) | VIS[sel, kl[sel]] | bool(spec.get('blend_all', False))]   # unpainted faces only when that view sees them (hidden ones keep the flat colour) unless blend_all
    # texels used by faces that are not re-baked (wheels, tyres, trim keeping sheet UVs) are protected from being overwritten
    keep_ = np.setdiff1d(np.nonzero((view_of >= 0) & (vpx.max(1) < Hh + 0.5))[0], sel); protect = np.zeros((2 * Hh, W), np.uint8)
    for f in keep_:
        off = Hh if view_of[f] == 1 else 0; cv2.fillPoly(protect, [np.round(np.stack([upx[f], vpx[f] + off], 1)).astype(np.int32)], 1)
    UV = UV.copy(); view_of_in = view_of; view_of = view_of.copy()
    for k in range(6):
        s2 = sel[kl[sel] == k]
        if len(s2): UV[s2] = (sh.reg.px(DIRV[k], P3[s2].reshape(-1, 3)) / [W, AH]).reshape(-1, 3, 2); view_of[s2] = k
    vpx = (UV[..., 1] * AH); upx = UV[..., 0] * W
    out = np.concatenate([top, top], 0); done = np.zeros(out.shape[:2], bool)
    allX = []; allN = []; allPix = []; allF = []
    for f in sel:
        off = Hh if view_of[f] == 1 else 0
        tu = upx[f]; tv = vpx[f] + off; x0, x1 = int(np.floor(tu.min())) - 1, int(np.ceil(tu.max())) + 1; y0, y1 = int(np.floor(tv.min())) - 1, int(np.ceil(tv.max())) + 1
        yy, xx = np.mgrid[y0:y1 + 1, x0:x1 + 1]; px = xx.ravel() + 0.5; py = yy.ravel() + 0.5
        d = (tv[1] - tv[2]) * (tu[0] - tu[2]) + (tu[2] - tu[1]) * (tv[0] - tv[2])
        if abs(d) < 1e-9: continue
        l0 = ((tv[1] - tv[2]) * (px - tu[2]) + (tu[2] - tu[1]) * (py - tv[2])) / d; l1 = ((tv[2] - tv[0]) * (px - tu[2]) + (tu[0] - tu[2]) * (py - tv[2])) / d; l2 = 1 - l0 - l1
        ins = (l0 > -0.15) & (l1 > -0.15) & (l2 > -0.15)
        if not ins.any(): continue
        L = np.clip(np.stack([l0[ins], l1[ins], l2[ins]], 1), 0, 1); L /= L.sum(1, keepdims=True)
        allX.append(L @ P3[f]); allN.append(L @ N[f]); allPix.append(np.stack([yy.ravel()[ins], xx.ravel()[ins]], 1)); allF.append(np.full(ins.sum(), f))
    if not allX: return atlas, fg, UV
    X = np.vstack(allX); Nn = np.vstack(allN); Nn /= np.maximum(np.linalg.norm(Nn, axis=1, keepdims=True), 1e-9); pix = np.vstack(allPix); F = np.concatenate(allF)
    acc = np.zeros((len(X), 3)); wsum = np.zeros(len(X)); wmax = np.zeros(len(X)); kmax = np.full(len(X), -1)
    for k in range(6):
        dk = Nn @ DIRS[k]; w = np.where((VIS[F, k] | ((kl[F] == k) & (view_of_in[F] < 0))) & (dk > 0.15), np.clip(dk, 0, 1) ** pw * bias[k], 0.0)   # unpainted faces may use their layout view even if the visibility test said no
        if not (w > 0).any(): continue
        uv = sh.reg.px(DIRV[k], X); u = np.round(uv[:, 0]).astype(int); v = np.round(uv[:, 1]).astype(int)
        ok = (u >= 0) & (u < W) & (v >= 0) & (v < Hh); ok[ok] = er[DIRV[k]][v[ok], u[ok]] > 0; w = w * ok
        c = np.zeros((len(X), 3)); c[ok] = cv2.GaussianBlur(img, (0, 0), 0.6)[v[ok], u[ok]]; acc += c * w[:, None]; wsum += w; kmax = np.where(w > wmax, k, kmax); wmax = np.maximum(w, wmax)
    # texels shared by faces at different depths (hood over bumper top): the one nearest the layout view wins (written last)
    dep = np.einsum('ij,ij->i', X, DIRS[kl[F]]); good = wsum > 1e-6; o = np.argsort(dep[good], kind='stable')
    py_, px_ = pix[good, 0][o], pix[good, 1][o]; col = (acc[good] / wsum[good][:, None])[o]; okp = (py_ >= 0) & (py_ < 2 * Hh) & (px_ >= 0) & (px_ < W); okp[okp] = protect[py_[okp], px_[okp]] == 0
    out[py_[okp], px_[okp]] = col[okp]; done[py_[okp], px_[okp]] = True
    if os.environ.get('BLEND_DEBUG'):
        dbg = np.zeros(out.shape, np.uint8); pal = np.array([(0, 0, 255), (0, 0, 160), (0, 255, 0), (255, 0, 255), (255, 0, 0), (0, 255, 255), (60, 60, 60)], np.uint8)
        dbg[py_[okp], px_[okp]] = pal[kmax[good][o][okp]]; cv2.imwrite(os.environ['BLEND_DEBUG'], dbg)
    cov = np.zeros(out.shape[:2], np.uint8); pyc, pxc = pix[:, 0], pix[:, 1]; okc = (pyc >= 0) & (pyc < 2 * Hh) & (pxc >= 0) & (pxc < W); cov[pyc[okc], pxc[okc]] = 1
    bad = (cov > 0) & ~done; out8 = np.clip(out, 0, 255).astype(np.uint8)
    if bad.any(): out8 = cv2.inpaint(out8, bad.astype(np.uint8), 5, cv2.INPAINT_TELEA)      # texels no view could fill (silhouette edges): grown in from their neighbours
    atlas2 = np.vstack([out8, strip]); AH2 = atlas2.shape[0]
    UV2 = UV.copy(); v_old = UV[..., 1] * AH; shift = np.where((view_of == 1)[:, None] & (v_old < Hh + 0.5), Hh, 0) + np.where(v_old >= Hh + 0.5, Hh, 0)
    UV2[..., 1] = (v_old + shift) / AH2
    fg2 = np.vstack([fg[:Hh], fg[:Hh], fg[Hh:]]); return atlas2, fg2, UV2

def build(vid, template, spec_extra=None):
    import vspecs
    R = VB.rows()[vid]; cat = R['category']; spec = dict(vspecs.VSPEC.get('_' + cat, {})); spec.update(vspecs.VSPEC.get(vid, {})); spec.update(spec_extra or {}); spec['_cat'] = cat
    spec.setdefault('length', vspecs.LENGTH[cat]); work = VB.WORK
    slug = os.path.basename(VB.sheet_of(vid))[5:-4].replace('-', ''); mid = '%s_%s' % (vid, slug); key = mid.upper()
    sh = Sheet(vid, spec); t0 = time.time()
    parts, meshes, meas = template.parts(sh, spec)
    print(vid, R['name'], 'measurements', {k: (round(v, 3) if isinstance(v, float) else v) for k, v in meas.items()})
    Bt, stats = run_blender(parts, meshes, mid, work)
    for l in stats: print(l)
    Hh, W = sh.img.shape[:2]
    T, N, P, P3, view_of, UV = paint(sh, parts, Bt, None)
    # atlas = sheet (background next to each view filled from the view's own edge) + a strip of flat part colours
    atlas_top, _ = VB.make_atlas(sh.img, sh.fg, sh.v); atlas_top = atlas_top[:Hh]
    ncol = len(parts); strip = np.zeros((32, W, 3), np.uint8); pw = W // max(ncol, 1); flat_uv = {}
    for pi, p in enumerate(parts):
        c = p.get('color')
        if c is None:
            s2 = (P == pi) & (view_of >= 0) & (np.isin(view_of, [0, 1]) if p.get('flat_from') == 'side' and ((P == pi) & np.isin(view_of, [0, 1])).sum() > 20 else True)
            if s2.sum() > 5:
                uv = UV[s2].mean(1); c = np.median(atlas_top[np.clip((uv[:, 1] * Hh).astype(int), 0, Hh - 1), np.clip((uv[:, 0] * W).astype(int), 0, W - 1)], 0)
            else: c = p.get('fallback_color', (90, 90, 90))
        c = np.asarray(c, float) * p.get('flat_gain', 1.0); strip[:, pi * pw:(pi + 1) * pw] = np.clip(c, 0, 255); flat_uv[pi] = ((pi + 0.5) * pw / W, (Hh + 16) / (Hh + 32))
    atlas = np.vstack([atlas_top, strip]); AH = atlas.shape[0]; UV[..., 1] *= Hh / AH
    for pi in range(ncol): s2 = (P == pi) & (view_of < 0); UV[s2] = flat_uv[pi]
    fg = np.vstack([sh.fg, np.zeros((32, W), np.uint8)])
    # slots: the part's slot; sheet-painted faces on glowing pixels go emissive; template hooks may refine (glass, bores)
    slots = np.array([parts[pi]['slot'] for pi in P], object)
    gm = PBR.glow_mask(atlas, fg, spec.get('glow_warm', False))
    if spec.get('glow', True):
        c_uv = UV.mean(1); gu = np.clip((c_uv[:, 0] * W).astype(int), 0, W - 1); gv = np.clip((c_uv[:, 1] * AH).astype(int), 0, AH - 1)
        g = cv2.dilate(gm.astype(np.uint8), np.ones((3, 3), np.uint8))[gv, gu] > 0; slots[g & (view_of >= 0)] = 'MAT_V03_emissive'
    # tileable paint for unpainted faces of 'tile' parts: box-projected UVs into a seamless tile cut from the sheet
    tilep = np.array([bool(parts[pi].get('tile')) for pi in P]) & (view_of < 0); tile_img = None
    if tilep.any():
        Vt = sh.v[spec.get('tile_view', 'top')]; tile_img = cv2.GaussianBlur(PBR.seamless_tile(sh.img, Vt['m'] * 255, 256, (Vt['x0'], Vt['y0'], Vt['x1'] + 1, Vt['y1'] + 1)), (0, 0), spec.get('tile_blur', 3.0)).astype(np.float32)
        tile_img = np.clip(tile_img.mean((0, 1)) + spec.get('tile_contrast', 0.45) * (tile_img - tile_img.mean((0, 1))), 0, 255).astype(np.uint8)
        tm = spec.get('tile_m', 0.3 * sh.L); fnn = np.cross(P3[:, 1] - P3[:, 0], P3[:, 2] - P3[:, 0]); ax = np.argmax(np.abs(fnn), 1)
        for a_, (i_, j_) in {0: (2, 1), 1: (0, 2), 2: (0, 1)}.items():
            mm = tilep & (ax == a_); UV[mm] = P3[mm][..., [i_, j_]] / tm
        slots[tilep] = 'MAT_V07_paint_tileable'
    if hasattr(template, 'refine'): template.refine(sh, spec, parts, P, P3, view_of, UV, atlas, slots, meas)
    if spec.get('blend'): atlas, fg, UV = blend_bake(sh, parts, T, N, P, P3, view_of, UV, atlas, fg, Hh, spec, VKEEP[0])
    counts = {s: int((slots == s).sum()) for s in SLOT_KEY if (slots == s).any()}
    unseen = int((view_of < 0).sum()); print('tris', len(T), 'slots', counts, 'painted %d flat %d' % (len(T) - unseen, unseen))
    # PBR side-car (vehicle slots) + export
    if not spec.get('glow', True): atlas_for = atlas
    x = PBR.make_vehicle(atlas, fg, counts, mid, work, glow_strength=spec.get('glow_strength', 3.0), depth=spec.get('parallax_depth', 0.003), warm_glow=spec.get('glow_warm', False),
                         info={'sheet': vid, 'name': R['name'], 'category': cat, 'template': template.__name__, 'measurements': {k: (round(v, 3) if isinstance(v, float) else v) for k, v in meas.items()}})
    PARTS.clear(); H.GROUPS.clear(); H.PHOTO.clear()
    for sid, gk, *_ in PBR.VEHICLE_SLOTS: H.GROUPS[gk] = []
    for sid, cnt in counts.items():
        sel = slots == sid; Pp = P3[sel].reshape(-1, 3); Np = N[sel].reshape(-1, 3); Up = UV[sel].reshape(-1, 2)
        kk = np.concatenate([np.round(Pp * 1e5), np.round(Np * 300), np.round(Up * 4e4)], 1).astype(np.int64); _, idx, inv = np.unique(kk, axis=0, return_index=True, return_inverse=True)
        H.GROUPS[SLOT_KEY[sid]].append(dict(V=Pp[idx], N=Np[idx], T=inv.ravel().reshape(-1, 3), C=np.ones((len(idx), 3)), UV=Up[idx], bone='body'))
    for k in [k for k, g in H.GROUPS.items() if not g]: del H.GROUPS[k]
    imgs = [VB.webp(atlas, 90), x['normal'], x['height']] + ([x['glow']] if x['glow'] else [])
    m01, r01 = SLOT_MR['MAT_V01_hull_paint']
    H.PHOTO.update(images=imgs, depth=[x['depth']] * 2, normal=0.5, rough=spec.get('rough', r01), metal=spec.get('metal', m01), name='MAT_V01_hull_paint', glow=spec.get('glow_strength', 3.0) if x['glow'] else 1.0,
                   source='parallax-texture-generator photo path (pbr.height_map) on the sheet atlas')
    mats = {}
    if tile_img is not None and 'MAT_V07_paint_tileable' in counts:
        th_, tn_ = PBR.tile_maps(tile_img); td = work + '/textures/' + mid
        cv2.imwrite(td + '/tile_albedo.webp', tile_img, [cv2.IMWRITE_WEBP_QUALITY, 88]); cv2.imwrite(td + '/tile_normal.webp', tn_, [cv2.IMWRITE_WEBP_QUALITY, 90]); cv2.imwrite(td + '/tile_height.webp', (th_ * 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 92])
        nt = json.load(open(work + '/%s.materials.json' % mid))
        for sl in nt['slots']:
            if sl['id'] == 'MAT_V07_paint_tileable': sl['pbr'].update(baseColorTexture='tile_albedo.webp', normalTexture='tile_normal.webp', heightTexture='tile_height.webp', tileMetres=spec.get('tile_m', 0.3 * sh.L), uv='box-projected (TEXCOORD_0 = world / tileMetres)', emissiveTexture=None, emissiveFactor=[0, 0, 0], emissiveStrength=0)
        nt['textures'].update(tile_albedo='tile_albedo.webp', tile_normal='tile_normal.webp', tile_height='tile_height.webp'); json.dump(nt, open(work + '/%s.materials.json' % mid, 'w'), indent=1)
        m01_, r01_ = SLOT_MR['MAT_V07_paint_tileable']
        mats['tile'] = {'name': 'MAT_V07_paint_tileable', 'pbrMetallicRoughness': {'metallicFactor': spec.get('metal', m01_), 'roughnessFactor': spec.get('rough', r01_)}, 'extras': {'materialId': 'MAT_V07_paint_tileable', 'tileMetres': spec.get('tile_m', 0.3 * sh.L)},
                        '_baseImage': VB.webp(tile_img, 88), '_normalImage': cv2.imencode('.webp', tn_, [cv2.IMWRITE_WEBP_QUALITY, 90])[1].tobytes(), '_heightImage': cv2.imencode('.webp', (th_ * 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 92])[1].tobytes(),
                        '_normalScale': 0.5, '_depth': [0.02, 0.02], '_source': 'pbr.tile_maps (seamless tile cut from the sheet)'}
    for sid, gk, met, ro, _ in PBR.VEHICLE_SLOTS:
        if gk in ('photo', 'tile') or sid not in counts: continue
        m = {'name': sid, 'doubleSided': True, 'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicFactor': met, 'roughnessFactor': ro}, 'normalTexture': {'index': 1, 'scale': 0.5},
             'extras': {'parallax': {'texture': 2, 'depth': [x['depth']] * 2, 'source': 'pbr.height_map'}, 'materialId': sid}}
        if x['glow']: m['emissiveTexture'] = {'index': 3}; m['emissiveFactor'] = [1.0, 1.0, 1.0]; m['extensions'] = {'KHR_materials_emissive_strength': {'emissiveStrength': spec.get('glow_strength', 3.0)}}
        mats[gk] = m
    H.NAMES = ['root', 'body']; H.PARENT = [-1, 0]; H.HEAD = np.array([[0, 0, 0], [0, sh.reg.H * 0.4, 0]], float); H.build = lambda: PARTS
    H.AO_H = spec.get('ao_h', max(sh.L / 300, 0.015)); H.AO_DENSE = False
    H.export(out_name=mid, js_key=key, generator='vehicle-template-builder (%s)' % template.__name__, mesh_name=R['name'].replace(' ', '').replace('-', ''), out_dir=work + '/', clips=VB.clips(sh.L, cat), mats=mats, scale=40.0)
    json.dump(dict(id=vid, mid=mid, key=key, name=R['name'], category=cat, L=sh.L, H=sh.reg.H, W=sh.reg.W, tris=int(len(T)), slots=counts, painted=int(len(T) - unseen), flat=unseen,
                   template=template.__name__, stats=stats), open(work + '/%s.info.json' % mid, 'w'))
    print('built', mid, '%.1fs' % (time.time() - t0))
    return mid
