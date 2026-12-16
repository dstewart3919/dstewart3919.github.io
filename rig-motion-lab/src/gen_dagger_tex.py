"""High-fidelity textures for the Obsidian Dagger: two 2048 x 2048 plan maps (top, underside) at 3.8 cm per texel, six times
the sheet's detail. The sheet's own top and underside views are warped into the plan frame and kept as the low-frequency
colour and as the source of the violet light strips; everything finer is generated: armour plating that fans from the nose
with swept cross seams (two levels), bevelled groove edges, louvre vents, rivets, flow-wise scratches and plate-to-plate
tone. Writes top.png, under.png, glow_top.png, glow_under.png, hint_*.png (height hint).  python3 gen_dagger_tex.py"""
import numpy as np, cv2
OUT = '/home/claude/dagger/'; N = 2048; LEN = 78.6; K = LEN / N; S = 78.0 / 347; XN = 321.5; YC = 540.0
sheet = cv2.imread(OUT + 'sheet.png'); py, px = np.mgrid[0:N, 0:N].astype(np.float32); Z = 39.3 - px * K; X = (N / 2 - py) * K
def h2(a, b, k=0.0): return np.modf(np.sin(a * 127.1 + b * 311.7 + k * 74.7) * 43758.5453)[0] % 1.0
def vnoise(sx, sy, seed):
    rs = np.random.RandomState(seed); g = rs.rand(int(N / sy) + 3, int(N / sx) + 3).astype(np.float32); return cv2.resize(g, None, fx=sx, fy=sy, interpolation=cv2.INTER_CUBIC)[:N, :N]
def make(view):
    mx, my = (XN - Z / S, YC - X / S) if view == 'top' else (XN + 645 - Z / S, YC + X / S)
    src = cv2.remap(sheet, mx.astype(np.float32), my.astype(np.float32), cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_REPLICATE).astype(np.float32) / 255
    lum = src.mean(2); m = (cv2.GaussianBlur((lum < 0.47).astype(np.float32), (0, 0), 5) > 0.5)
    hw = np.array([np.abs(X[:, 0][m[:, c]]).max() if m[:, c].any() else 0.0 for c in range(N)]); hw = np.maximum(cv2.GaussianBlur(hw.reshape(1, -1).astype(np.float32), (0, 0), 12).ravel(), 0.3)
    a = px / N; s = np.clip(X / hw[None, :], -1.3, 1.3)
    # ---- plating: longitudinal seams fan from the nose (constant s), cross seams swept back (constant a'), brick-staggered
    def level(ns, da, sweep, seed):
        si = np.floor(s * ns); sf = s * ns - si; ap = (a - sweep * np.abs(s)) / da + h2(si, seed) ; ai = np.floor(ap); af = ap - ai
        wpx = hw[None, :] / K / ns; d = np.minimum(np.minimum(sf, 1 - sf) * wpx, np.minimum(af, 1 - af) * da * N); return si, ai, d, sf, af
    si, ai, d1, sf, af = level(7, 0.045, 0.2, 1.0); si2, ai2, d2, _, _ = level(21, 0.015, 0.2, 2.0); fine = h2(si, ai, 3.0) < 0.55; d2 = np.where(fine, d2, 99.0)
    g1 = np.clip(1 - d1 / 2.2, 0, 1); g2 = np.clip(1 - d2 / 1.3, 0, 1) * 0.6; groove = np.maximum(g1, g2); bevel = np.clip(1 - np.abs(np.minimum(d1, d2 + 1.5) - 3.5) / 1.6, 0, 1)
    tone = (h2(si, ai, 5.0) - 0.5) * 0.30 + np.where(fine, (h2(si2, ai2, 6.0) - 0.5) * 0.16, 0)
    # ---- small parts: louvre vents, rivets at plate corners, flow-wise scratches, fine grain
    vent = (h2(si, ai, 7.0) < 0.07) & (sf > 0.2) & (sf < 0.8) & (af > 0.25) & (af < 0.75); louvre = vent * (np.sin(af * 0.045 * N * 1.1) > 0.2)
    wpx = hw[None, :] / K / 7; rx_ = np.minimum(sf, 1 - sf) * wpx; ra = np.minimum(af, 1 - af) * 0.045 * N; rivet = np.clip(1 - np.hypot(rx_ - 7, ra - 7) / 2.2, 0, 1)
    scr = vnoise(90, 2.5, 11 if view == 'top' else 12); scr = np.clip((scr - 0.72) * 6, 0, 1) * 0.5; grain = (vnoise(3, 3, 21) - 0.5) * 0.10 + (vnoise(24, 24, 22) - 0.5) * 0.12
    # ---- colour: the sheet's large-scale shading and hue, obsidian plates on top
    low = cv2.GaussianBlur(src, (0, 0), 7); mid = np.clip(lum - cv2.GaussianBlur(lum, (0, 0), 4), -0.2, 0.2)
    base = np.stack([0.050 + 0 * lum, 0.040 + 0 * lum, 0.046 + 0 * lum], 2) * (0.16 + 0.75 * low.mean(2, keepdims=True))                 # BGR: near-black with a violet cast
    v = (1 + tone + grain + mid * 1.6)[..., None] * base; v = v * (1 - 0.8 * groove[..., None]) + 0.012 * bevel[..., None] + 0.008 * scr[..., None] + 0.02 * rivet[..., None]; v = v * (1 - 0.6 * louvre[..., None])
    # ---- lights: the sheet's violet strips, made crisp, plus lit seams near the spine
    hsv = cv2.cvtColor((src * 255).astype(np.uint8), cv2.COLOR_BGR2HSV).astype(np.float32); kv = ((hsv[..., 0] > 116) & (hsv[..., 0] < 152)) * np.clip((hsv[..., 1] - 45) / 40, 0, 1) * np.clip((hsv[..., 2] - 75) / 40, 0, 1)
    kvb = cv2.GaussianBlur(kv.astype(np.float32), (0, 0), 7); _, _, _, sf3, af3 = level(21, 0.03, 0.2, 4.0)                              # the sheet's blotchy strips become crisp light bars set into the plates under them
    kv = ((kvb > 0.16) & (np.abs(sf3 - 0.5) < 0.16) & (af3 > 0.1) & (af3 < 0.9)).astype(np.float32); kv = cv2.GaussianBlur(kv, (0, 0), 0.8)
    seam = (h2(si, ai, 9.0) < 0.10) & (np.abs(s) < 0.75) & (a > 0.12); lit = np.clip(1 - np.minimum(sf, 1 - sf) * wpx / 2.0, 0, 1) * seam * (af > 0.15) * (af < 0.85)
    glow = np.clip(np.maximum(kv, lit), 0, 1) * m; vio = np.array([1.0, 0.36, 0.66], np.float32)                                          # BGR violet
    col = v * (1 - glow[..., None]) + vio * 0.9 * glow[..., None]
    hint = np.clip(0.6 + tone * 0.6 - 0.55 * groove + 0.12 * bevel - 0.3 * louvre + 0.2 * rivet + grain * 0.5, 0, 1)                  # height: plates high, seams and louvres low
    cv2.imwrite(OUT + view + '.png', np.clip(col ** (1 / 2.2) * 255, 0, 255).astype(np.uint8)); cv2.imwrite(OUT + 'glow_' + view + '.png', np.clip(glow[..., None] * vio * 255 * 1.0, 0, 255).astype(np.uint8))
    cv2.imwrite(OUT + 'hint_' + view + '.png', (hint * 255).astype(np.uint8)); print(view, 'lit %.2f%%' % (100 * (glow > 0.5).mean()))
make('top'); make('under')
