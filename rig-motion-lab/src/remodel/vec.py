"""Vectorising the weapon sheet into clean part outlines (no pixel stairs).
The sheet's cut-out (build_weapons.segment/views) is blurred and re-contoured at UP x resolution, then simplified with Douglas-Peucker:
straight runs stay straight, corners stay sharp, curves become fine polylines. A part is (silhouette AND a coarse region polygon I draw
on the sheet), so its outer edge is the sheet's real edge and its cut lines are clean straight lines."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import numpy as np, cv2
import build_weapons as BW
UP = 4

def load(sheet):
    img = cv2.imread(sheet); fgs = BW.segment(img, 115, 10); v = BW.views(fgs)
    return img, v

def big_mask(m, sigma=1.0):
    f = cv2.GaussianBlur(m.astype(np.float32), (0, 0), sigma)
    return (cv2.resize(f, None, fx=UP, fy=UP, interpolation=cv2.INTER_CUBIC) > 0.5).astype(np.uint8)

def poly_mask(shape, polys, extra=0):
    m = np.zeros((shape[0] * UP, shape[1] * UP), np.uint8)
    for p in polys: cv2.fillPoly(m, [np.round((np.asarray(p, float) + 0.5) * UP - 0.5).astype(np.int32)], 1)
    return m

def contours(bm, eps=1.3, min_area=60, open_px=2):
    """big-res binary mask -> list of dict(outer=Nx2, holes=[...]) in sheet pixel coordinates"""
    k = np.ones((open_px * 2 + 1,) * 2, np.uint8) if open_px else None
    if k is not None: bm = cv2.morphologyEx(bm, cv2.MORPH_OPEN, k)
    cs, hier = cv2.findContours(bm, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE); out = []
    if hier is None: return out
    hier = hier[0]
    conv = lambda c: (cv2.approxPolyDP(c, eps * UP, True)[:, 0, :].astype(float) + 0.5) / UP - 0.5
    for i, c in enumerate(cs):
        if hier[i][3] != -1: continue
        if cv2.contourArea(c) < min_area * UP * UP: continue
        holes = []; j = hier[i][2]
        while j != -1:
            if cv2.contourArea(cs[j]) > 25 * UP * UP: holes.append(conv(cs[j]))
            j = hier[j][0]
        out.append(dict(outer=conv(c), holes=holes))
    return out

def part_outline(sil_big, region_polys, shape, eps=1.3, sub=None, extra_and=None, **kw):
    m = sil_big & poly_mask(shape, region_polys)
    if sub:
        m = m & (1 - poly_mask(shape, sub))
    if extra_and is not None: m = m & extra_and
    return contours(m, eps=eps, **kw)

def draw(img, parts, path, crop, S=3):
    x0, y0, x1, y1 = crop; c = cv2.resize(img[y0:y1, x0:x1], None, fx=S, fy=S, interpolation=cv2.INTER_CUBIC)
    cols = [(0, 0, 255), (0, 160, 0), (255, 0, 0), (0, 160, 255), (200, 0, 200), (200, 200, 0), (0, 100, 255), (120, 0, 120), (0, 120, 120), (60, 60, 200)]
    for k, (name, cs) in enumerate(parts.items()):
        col = cols[k % len(cols)]
        for ct in cs:
            for p in [ct['outer']] + ct['holes']:
                q = np.round((p - [x0, y0] + 0.5) * S - 0.5).astype(np.int32); cv2.polylines(c, [q], True, col, 1, cv2.LINE_AA)
                for pt in q: cv2.circle(c, tuple(int(a) for a in pt), 1, col, -1)
        o = cs[0]['outer'] if cs else None
        if o is not None: cv2.putText(c, name, tuple(int(a) for a in ((o.min(0) - [x0, y0]) * S + [4, 14])), cv2.FONT_HERSHEY_SIMPLEX, 0.5, col, 1, cv2.LINE_AA)
    cv2.imwrite(path, c)
