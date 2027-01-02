"""The picture of the skin, drawn in metres on the plan (top half, low half, fin, tailplane in one 4096 sheet): paint tones, edge bands, panels with their own shade, sunk joints, fasteners,
hatches with toothed edges, soot and streaks. Returns albedo (BGR), normal and occlusion/roughness/metal pictures."""
import numpy as np, cv2
N = 4096
def noise(shape, cells, seed, stretch=(1, 1)):
    r = np.random.default_rng(seed); q = np.zeros(shape, np.float32); a = 1.; t = 0
    for c in cells: q += a * cv2.resize(r.standard_normal((max(2, int(shape[0] / c / stretch[0])), max(2, int(shape[1] / c / stretch[1])))).astype(np.float32), shape[::-1], interpolation=cv2.INTER_CUBIC); t += a; a *= .6
    return q / t
class Sheet:
    def __init__(g, z1, k, base, seed=1):
        g.z1, g.k = z1, k; g.c = np.empty((N, N, 3), np.float32); g.c[:] = base; g.r = np.full((N, N), .31, np.float32); g.m = np.full((N, N), .45, np.float32); g.h = np.zeros((N, N), np.float32); g.rng = np.random.default_rng(seed); g.steep = np.zeros((N, N), np.float32); g.S = 8                                # sub-pixel shift 3
    def px(g, P, row): P = np.asarray(P, float).reshape(-1, 2); r, d = row if isinstance(row, tuple) else (row, 0); return np.stack([(g.z1 - P[:, 1]) * g.k + d, r + P[:, 0] * g.k], 1)
    def mask(g, P, row, soft=0): m = np.zeros((N, N), np.uint8); cv2.fillPoly(m, [np.round(g.px(P, row) * g.S).astype(np.int32)], 255, cv2.LINE_AA, 3); m = m.astype(np.float32) / 255; return cv2.GaussianBlur(m, (0, 0), soft) if soft else m
    def area(g, P, row, color=None, tone=None, rough=None, metal=None, soft=0, high=None):
        q = g.px(P, row); a, b = np.maximum(np.floor(q.min(0)).astype(int) - 4 - 3 * int(soft), 0), np.minimum(np.ceil(q.max(0)).astype(int) + 5 + 3 * int(soft), N)
        if (b <= a).any(): return
        m = np.zeros((b[1] - a[1], b[0] - a[0]), np.uint8); cv2.fillPoly(m, [np.round((q - a) * g.S).astype(np.int32)], 255, cv2.LINE_AA, 3); m = m.astype(np.float32) / 255; m = cv2.GaussianBlur(m, (0, 0), soft) if soft else m; s = np.s_[a[1]:b[1], a[0]:b[0]]
        if color is not None: g.c[s] += (np.asarray(color, np.float32) - g.c[s]) * m[..., None]
        if tone is not None: g.c[s] *= 1 + (tone - 1) * m[..., None]
        if rough is not None: g.r[s] += (rough - g.r[s]) * m
        if metal is not None: g.m[s] += (metal - g.m[s]) * m
        if high is not None: g.h[s] += high * m
    def line(g, P, row, w=1.6, deep=1., dark=.62, close=False):
        w = w * .72; deep *= .42; dark = dark + .06
        q = g.px(P, row); a, b = np.maximum(np.floor(q.min(0)).astype(int) - 5, 0), np.minimum(np.ceil(q.max(0)).astype(int) + 6, N)
        if (b <= a).any(): return
        m = np.zeros((b[1] - a[1], b[0] - a[0]), np.uint8); cv2.polylines(m, [np.round((q - a) * g.S).astype(np.int32)], close, 255, max(1, int(round(w))), cv2.LINE_AA, 3); m = m.astype(np.float32) / 255 * min(1, w); s = np.s_[a[1]:b[1], a[0]:b[0]]; g.c[s] *= 1 - (1 - dark) * m[..., None]; g.h[s] -= deep * m; g.r[s] += .18 * m; g.m[s] *= 1 - .6 * m
    def dots(g, P, row, step=.055, r=1.25, tone=.80, inset=0., close=False):
        """fasteners along a line"""
        P = np.asarray(P, float); P = np.vstack([P, P[:1]]) if close else P; l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
        if l[-1] < step: return
        t = np.arange(step / 2, l[-1], step); q = np.stack([np.interp(t, l, P[:, k]) for k in (0, 1)], 1); q = g.px(q, row)
        for x, y in q:
            i, j = int(x), int(y)
            if 3 < i < N - 4 and 3 < j < N - 4: s = np.s_[j - 3:j + 4, i - 3:i + 4]; yy, xx = np.mgrid[-3:4, -3:4]; d = np.hypot(xx - (x - i), yy - (y - j)); m = np.clip(r + .5 - d, 0, 1).astype(np.float32); g.c[s] *= 1 - (1 - tone) * m[..., None]; g.h[s] -= .3 * m; g.m[s] += (.5 - g.m[s]) * m * .4
    def panel(g, P, row, spread=.045, bolts=True, line=1.5):
        t = 1 + g.rng.normal(0, spread); g.area(P, row, tone=np.clip(t, 1 - 2 * spread, 1 + 2 * spread), rough=float(np.clip(.31 + g.rng.normal(0, .035), .22, .42))); g.line(P, row, line, close=True)
        if bolts: q = np.asarray(P, float); c = q.mean(0); d = q - c; q = c + d * np.maximum(1 - .035 / np.maximum(np.linalg.norm(d, axis=1, keepdims=True), .05), .5); g.dots(q, row, .06, 1.1, .84, close=True)
    def hatch(g, c, w, l, row, teeth=2, dark=None):
        """small service door, toothed fore and aft"""
        x, z = c; T = teeth; f = [(x - w / 2 + w * k / (2 * T), z + l / 2 + (.03 if k % 2 else 0)) for k in range(2 * T + 1)]; b = [(x + w / 2 - w * k / (2 * T), z - l / 2 - (.03 if k % 2 else 0)) for k in range(2 * T + 1)]; g.area(f + b, row, tone=.93 if dark is None else dark, rough=.42); g.line(f + b, row, 1.8, close=True); g.dots(f + b, row, .05, 1., .85, close=True)
    def calm(g, H, row, wide):
        """where the skin stands nearly upright a plan picture is drawn out into streaks: no grain, dirt or joints there. H: height field, wide: metres of the row"""
        from airframe import gx, gz, S
        q = cv2.GaussianBlur(H.astype(np.float32), (0, 0), 1.6); dz, dx = np.gradient(q); s = np.hypot(dx, dz) / S; r = row[0] if isinstance(row, tuple) else row; n = int(wide * g.k); a = max(int(r), 0); b = min(a + n, N); y, x = np.mgrid[a:b, 0:N].astype(np.float32); m = cv2.remap(s.astype(np.float32), gx((y - r) / g.k).astype(np.float32), gz(g.z1 - x / g.k).astype(np.float32), cv2.INTER_LINEAR); g.steep[a:b] = np.maximum(g.steep[a:b], np.clip((m - .9) / 1.2, 0, 1))
    def finish(g, used):
        """streaks along the flow, blotches, grain; then the maps"""
        a = noise((N, N), (90, 40, 16), 3, (1, 7)); b = noise((N, N), (300, 120), 5); f = noise((N, N), (5, 2.5), 7); v = 1 - .92 * cv2.GaussianBlur(g.steep, (0, 0), 2); a, b, f = a * v, b * v, f * v; g.h *= v; g.r += (.30 - g.r) * (1 - v) * .8; t = 1 + .030 * a + .028 * b + .012 * f; g.c *= t[..., None]; g.r = np.clip(g.r + .035 * a - .03 * b + .02 * f, .16, .95); H = cv2.GaussianBlur(g.h, (0, 0), .8) * 1.4 + .05 * f; gx, gy = cv2.Sobel(H, cv2.CV_32F, 1, 0, ksize=3) / 8, cv2.Sobel(H, cv2.CV_32F, 0, 1, ksize=3) / 8; n = np.dstack([-gx * .8, gy * .8, np.ones_like(gx)]); n /= np.linalg.norm(n, axis=2, keepdims=True); oc = np.clip(1 + cv2.GaussianBlur(np.minimum(g.h, 0), (0, 0), 1.6) * .35, .4, 1)
        rgb = lambda A: np.clip(A * 255, 0, 255).round().astype(np.uint8); s = lambda x: np.where(x < .0031308, x * 12.92, 1.055 * np.maximum(x, 1e-9) ** (1 / 2.4) - .055); return rgb(s(np.clip(g.c, 0, 1))), rgb(n[..., ::-1] * .5 + .5), rgb(np.dstack([np.clip(g.m, 0, 1), g.r, oc]))
def cells(L, T, cols, rows):
    """quads between two edges: L(v), T(v) points at span v, cols: chord shares, rows: span shares"""
    P = lambda u, v: np.asarray(L(v)) * (1 - u) + np.asarray(T(v)) * u; return [[[P(a, c), P(b, c), P(b, d), P(a, d)] for c, d in zip(rows, rows[1:])] for a, b in zip(cols, cols[1:])]
def screens(kind, W=1024, H=384):
    """what the cockpit displays show: moving map, attitude, engine bars, stores plan. Lines only, no words"""
    im = np.zeros((H, W, 3), np.uint8); r = np.random.default_rng(4); G, C, A, Y, R_ = (90, 235, 110), (235, 200, 70), (60, 160, 250), (60, 230, 240), (70, 70, 240); ln = lambda p, q, c, t=1: (cv2.line(im, tuple(map(int, p)), tuple(map(int, q)), c, t, cv2.LINE_AA), None)[1]
    def frame(x0, y0, x1, y1): cv2.rectangle(im, (x0, y0), (x1, y1), (26, 20, 14), -1); cv2.rectangle(im, (x0, y0), (x1, y1), (60, 58, 52), 2); return x0 + 8, y0 + 8, x1 - 8, y1 - 8
    def moving_map(b):
        x0, y0, x1, y1 = frame(*b); c = ((x0 + x1) // 2, int(y0 + (y1 - y0) * .68)); q = np.clip(np.cumsum(r.normal(0, 7, (24, 1)), 0)[:, 0] + (x0 + x1) / 2 - 50, x0, x1); im[y0:y1, x0:x1] = (48, 34, 12); cv2.fillPoly(im, [np.array([(int(a), int(y0 + (y1 - y0) * i / 23)) for i, a in enumerate(q)] + [(x1, y1), (x1, y0)])], (24, 54, 34))
        for d in (30, 62, 96, 130): cv2.ellipse(im, c, (d, d), 0, 180, 360, C, 1, cv2.LINE_AA)
        ln(c, (c[0] - 60, y0 + 8), Y); [cv2.drawMarker(im, (int(r.integers(x0 + 12, x1 - 12)), int(r.integers(y0 + 12, y1 - 60))), k, cv2.MARKER_TRIANGLE_UP, 11, 1, cv2.LINE_AA) for k in (R_, R_, G, Y, G)]; cv2.fillPoly(im, [np.array([(c[0], c[1] - 9), (c[0] - 7, c[1] + 8), (c[0] + 7, c[1] + 8)])], (240, 240, 240))
    def horizon(b):
        x0, y0, x1, y1 = frame(*b); cy = (y0 + y1) // 2 + 8; im[y0:cy, x0:x1] = (150, 92, 30); im[cy:y1, x0:x1] = (20, 52, 92); ln((x0, cy), (x1, cy), (240, 240, 240), 2); cx = (x0 + x1) // 2
        for k in range(-3, 4): ln((cx - (24 if k % 2 else 14), cy + k * 17), (cx + (24 if k % 2 else 14), cy + k * 17), (230, 230, 230)) if k else None
        ln((cx - 34, cy + 2), (cx - 12, cy + 2), Y, 3); ln((cx + 12, cy + 2), (cx + 34, cy + 2), Y, 3); cv2.rectangle(im, (x0 + 4, y0 + 16), (x0 + 20, y1 - 16), (20, 20, 20), -1); cv2.rectangle(im, (x1 - 20, y0 + 16), (x1 - 4, y1 - 16), (20, 20, 20), -1); [ln((x0 + 5, y), (x0 + 12, y), G) or ln((x1 - 12, y), (x1 - 5, y), G) for y in range(y0 + 20, y1 - 16, 9)]
    def bars(b):
        x0, y0, x1, y1 = frame(*b)
        for i, v in enumerate((.72, .70, .55, .54, .83, .4)): x = x0 + 8 + i * (x1 - x0 - 12) // 6; cv2.rectangle(im, (x, y0 + 14), (x + 11, y1 - 26), (40, 42, 36), 1); cv2.rectangle(im, (x + 2, int(y1 - 28 - v * (y1 - y0 - 46))), (x + 9, y1 - 28), G if v < .8 else A, -1); ln((x, y1 - 14), (x + 11, y1 - 14), C, 2)
    def stores(b):
        x0, y0, x1, y1 = frame(*b); c = (x0 + x1) // 2; h = y1 - y0; P = [(0, .06), (.05, .3), (.42, .66), (.42, .72), (.12, .74), (.16, .92), (0, .88)]; q = [(c + int(a * h), y0 + int(d * h)) for a, d in P] + [(c - int(a * h), y0 + int(d * h)) for a, d in P[::-1]]; cv2.polylines(im, [np.array(q)], True, C, 1, cv2.LINE_AA)
        for s in (-1, 1): [cv2.ellipse(im, (c + s * d, y0 + int(.56 * h)), (3, 13), 0, 0, 360, G, -1, cv2.LINE_AA) for d in (9, 20)]
    if kind == 'four': moving_map((372, 20, 652, 364)); horizon((176, 14, 352, 200)); stores((672, 14, 848, 200)); bars((176, 214, 352, 364)); bars((672, 214, 848, 364)); [(cv2.rectangle(im, (x, 30), (x + 130, 150), (18, 26, 14), -1), None)[1] or [ln((x + 10, y), (x + 40 + int(r.integers(10, 70)), y), G, 2) for y in range(44, 144, 14)] for x in (24, 870)]
    else: horizon((30, 14, 262, 368)); moving_map((270, 14, 508, 368)); stores((516, 14, 754, 368)); bars((762, 14, 994, 190)); moving_map((762, 198, 994, 368))
    return im
