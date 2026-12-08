"""Offline bake for the Creators Guild landing page.
Produces everything the page needs so nothing is computed at load:
  logo.webp        phoenix logo, white keyed out, RGBA
  logo_fx.png      R = upward flame smear of the silhouette, G = soft halo, B = edge
  title.png        signed distance field of the title lettering (glyphs cut from the specimen)
  title.json       layout metrics for title.png
  eyes.jpg         eye albedo
  eyes_nh.png      RGBA: normal.xy, height, specular  (normal/height/spec maps)
  eyes_heat.png    L: heat map (where the fire is) -> drives the burn-in order + emissive
  noise.png        tileable fbm noise, 4 independent channels
"""
import json, sys
import numpy as np, cv2
from PIL import Image
from scipy import ndimage

SRC = sys.argv[1]; OUT = sys.argv[2]

def save_png(a, path, mode=None):
    Image.fromarray(np.clip(a * 255 + .5, 0, 255).astype(np.uint8), mode).save(path, optimize=True)

# ---------------------------------------------------------------- logo
im = np.asarray(Image.open(f"{SRC}/logo.jpg").convert("RGB")).astype(np.float32) / 255
mn = im.min(2)
a = np.clip((0.965 - mn) / 0.42, 0, 1)                      # distance from paper white
a = cv2.GaussianBlur(a, (0, 0), 0.6)
ys, xs = np.where(a > 0.05)
pad = 24
y0, y1, x0, x1 = ys.min() - pad, ys.max() + pad, xs.min() - pad, xs.max() + pad
side = max(y1 - y0, x1 - x0); cy, cx = (y0 + y1) // 2, (x0 + x1) // 2
y0, x0 = cy - side // 2, cx - side // 2
def crop(arr):
    out = np.zeros((side, side) + arr.shape[2:], arr.dtype)
    sy0, sx0 = max(y0, 0), max(x0, 0); sy1, sx1 = min(y0 + side, arr.shape[0]), min(x0 + side, arr.shape[1])
    out[sy0 - y0:sy1 - y0, sx0 - x0:sx1 - x0] = arr[sy0:sy1, sx0:sx1]
    return out
a = crop(a); rgb = crop(im)
rgb[a < 0.001] = 1
col = np.clip((rgb - (1 - a[..., None])) / np.maximum(a[..., None], 1e-3), 0, 1)   # un-mix from white
col[a < 0.02] = (1, .6, .15)
N = 1024
col = cv2.resize(col, (N, N), interpolation=cv2.INTER_AREA); a = cv2.resize(a, (N, N), interpolation=cv2.INTER_AREA)
Image.fromarray(np.dstack([col, a[..., None]]).__mul__(255).clip(0, 255).astype(np.uint8), "RGBA").save(f"{OUT}/logo.webp", quality=92)
# flame source: decaying upward smear (fire rises off every part of the silhouette)
M = 448
s = cv2.resize(a, (M, M), interpolation=cv2.INTER_AREA)
# headroom so flames can rise above the wing tips: pad L/R 8%, top 40%, bottom 4% of logo size
s = np.pad(s, ((int(.40 * M), int(.15 * M)), (int(.15 * M), int(.15 * M))))
# upward smear WITH sideways diffusion each row: plumes round off and taper instead of
# rising as straight vertical walls from the wing edges (that was the visible edge artifact)
sm = s.copy()
for y in range(s.shape[0] - 2, -1, -1):
    prev = cv2.GaussianBlur(sm[y + 1][None, :], (0, 0), sigmaX=1.1, sigmaY=0.01, borderType=cv2.BORDER_REPLICATE)[0]
    sm[y] = np.maximum(sm[y], prev * 0.985)
sm = cv2.GaussianBlur(sm, (0, 0), 2.5)
halo = cv2.GaussianBlur(s, (0, 0), 14); halo /= halo.max()
edge = np.clip(cv2.GaussianBlur(s, (0, 0), 3) * (1 - s) * 4, 0, 1)
save_png(np.dstack([sm, halo, edge]), f"{OUT}/logo_fx.png", "RGB")
print("logo", side)

# ---------------------------------------------------------------- title from the specimen glyphs
f = np.asarray(Image.open(f"{SRC}/font.jpg").convert("RGB")).astype(np.float32) / 255
fa = np.clip((0.93 - f[:, :, 2]) / 0.45, 0, 1)
BY0, BY1 = 728, 846
band = fa[BY0:BY1]
lab, n = ndimage.label(band > 0.18)
segs = [(81,127),(138,172),(183,220),(233,273),(286,317),(330,358),(371,414),(428,468),(481,496),(505,536),
        (548,587),(597,627),(637,686),(698,737),(748,792),(803,836),(847,912),(912,950),(950,980),(990,1026),
        (1037,1076),(1085,1125),(1133,1190),(1199,1238),(1245,1282),(1292,1327)]
letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
coms = ndimage.center_of_mass(band > 0.18, lab, range(1, n + 1))
sizes = ndimage.sum(band > 0.18, lab, range(1, n + 1))
owner = {}
for i, (cyy, cxx) in enumerate(coms):
    if sizes[i] < 4: continue
    for k, (sa, sb) in enumerate(segs):
        if sa - 2 <= cxx < sb + 2: owner[i + 1] = k; break
UP = 2
glyphs = {}
for k, L in enumerate(letters):
    ids = [c for c, o in owner.items() if o == k]
    m = np.isin(lab, ids)
    m = ndimage.binary_dilation(m, iterations=3)
    g = band * m
    cols = np.where(g.max(0) > 0.1)[0]
    gx0, gx1 = cols.min() - 2, cols.max() + 3
    glyphs[L] = g[:, gx0:gx1]
# digits from the numerals row, scaled to the capital height and sat on the same baseline
NB0, NB1 = 1095, 1190
nband = fa[NB0:NB1]
nlab, nn = ndimage.label(nband > 0.18)
nsegs = [(404,451),(475,497),(524,563),(588,627),(650,693),(718,757),(780,822),(843,881),(906,945),(968,1009)]
ncoms = ndimage.center_of_mass(nband > 0.18, nlab, range(1, nn + 1)); nsizes = ndimage.sum(nband > 0.18, nlab, range(1, nn + 1))
eb = np.where(glyphs["E"].max(1) > 0.3)[0]; et, ebot = eb.min(), eb.max()          # letter cap top / baseline (band rows)
capH = ebot + 1 - et
zr = None
for k, D in enumerate("0123456789"):
    ids = [i + 1 for i, (cy_, cx_) in enumerate(ncoms) if nsizes[i] >= 4 and nsegs[k][0] - 2 <= cx_ < nsegs[k][1] + 2]
    m = ndimage.binary_dilation(np.isin(nlab, ids), iterations=3)
    g = nband * m
    cols = np.where(g.max(0) > 0.1)[0]; g = g[:, cols.min() - 2: cols.max() + 3]
    if D == "0": zr = np.where(g.max(1) > 0.3)[0]
    glyphs[D] = g
dTop, dBot = zr.min(), zr.max()
sc = capH / (dBot + 1 - dTop)
for D in "0123456789":
    g = glyphs[D]
    gs = cv2.resize(g, (max(1, int(round(g.shape[1] * sc))), max(1, int(round(g.shape[0] * sc)))), interpolation=cv2.INTER_CUBIC)
    out = np.zeros((band.shape[0], gs.shape[1]), np.float32)
    off = int(round((ebot + 1) - (dBot + 1) * sc))                                    # baseline align
    y0, y1 = max(0, off), min(out.shape[0], off + gs.shape[0])
    out[y0:y1] = gs[y0 - off:y1 - off]
    glyphs[D] = np.clip(out, 0, 1)
need = list("ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789")
H = band.shape[0] * UP
SPREAD = 14 * UP / 4 * 2          # distance range encoded in the SDF (px at UP scale)
def sdf(alpha):
    big = cv2.resize(alpha, (alpha.shape[1] * UP, alpha.shape[0] * UP), interpolation=cv2.INTER_CUBIC)
    big = cv2.GaussianBlur(big, (0, 0), 1.2)
    inside = big > 0.5
    pad = int(SPREAD) + 2
    inside = np.pad(inside, pad)
    d_out = ndimage.distance_transform_edt(~inside); d_in = ndimage.distance_transform_edt(inside)
    d = d_out - d_in
    return np.clip(0.5 - d / (2 * SPREAD), 0, 1), pad
# pack into rows no wider than 2040 px (WebGL2 only guarantees 2048-px textures)
parts = []; meta = {}
x = y = 0; AH = None; MAXW = 2040; rowsW = []
for L in need:
    d, pad = sdf(glyphs[L])
    AH = d.shape[0]
    if x + d.shape[1] > MAXW: rowsW.append(x); x = 0; y += AH + 2
    ink = np.where((d > 0.5).any(0))[0]
    meta[L] = {"x": x, "y": y, "w": d.shape[1], "adv": glyphs[L].shape[1] * UP, "l": int(ink.min()), "r": int(ink.max() + 1)}
    parts.append((L, d)); x += d.shape[1] + 2
rowsW.append(x)
atlas = np.zeros((y + AH, max(rowsW)))
for L, d in parts:
    mm = meta[L]; atlas[mm["y"]:mm["y"] + AH, mm["x"]:mm["x"] + d.shape[1]] = d
save_png(atlas, f"{OUT}/glyphs.png", "L")
json.dump({"h": AH, "w": atlas.shape[1], "pad": pad, "up": UP, "spread": SPREAD, "capTop": int(et * UP + pad),
           "base": int((ebot + 1) * UP + pad), "g": meta}, open(f"{OUT}/glyphs.json", "w"))
print("glyph atlas", atlas.shape)

# ---------------------------------------------------------------- eyes: albedo + normal / height / spec + heat
e = cv2.imread(f"{SRC}/eyes.jpg")
cv2.imwrite(f"{OUT}/eyes.jpg", e, [cv2.IMWRITE_JPEG_QUALITY, 88])
ef = e[:, :, ::-1].astype(np.float32) / 255
S = 1024
ef = cv2.resize(ef, (S, S), interpolation=cv2.INTER_AREA)
lum = ef @ np.array([.3, .59, .11], np.float32)
yy, xx = np.mgrid[0:S, 0:S].astype(np.float32) / S * 1408
EYES = [(360, 693), (1095, 693)]; RX, RY = 128, 112
dome = np.zeros_like(lum); iris = np.zeros_like(lum)
for (cx, cy) in EYES:
    r2 = ((xx - cx) / RX) ** 2 + ((yy - cy) / RY) ** 2
    dome = np.maximum(dome, np.sqrt(np.clip(1 - r2, 0, 1)))
    iris = np.maximum(iris, np.clip((1.02 - np.sqrt(r2)) / 0.06, 0, 1))
    ring = np.exp(-((np.sqrt(r2) - 1.12) / 0.10) ** 2)
    dome -= 0.25 * ring                                         # socket groove around each eye
detail = lum - cv2.GaussianBlur(lum, (0, 0), 6)                 # feather strands
broad = cv2.GaussianBlur(lum, (0, 0), 24)
height = 0.5 + 1.6 * detail + 0.35 * (broad - broad.mean()) + 0.30 * dome
height = cv2.GaussianBlur(height, (0, 0), 0.8)
height = (height - height.min()) / (height.max() - height.min())
gx = cv2.Sobel(height, cv2.CV_32F, 1, 0, ksize=3); gy = cv2.Sobel(height, cv2.CV_32F, 0, 1, ksize=3)
k = 9.0
nrm = np.dstack([-gx * k, gy * k, np.ones_like(gx)])            # +y up in texture space (flipped later in shader)
nrm /= np.linalg.norm(nrm, axis=2, keepdims=True)
ridge = np.clip(detail * 6, 0, 1)
spec = np.clip(0.18 + 0.55 * ridge + 0.8 * iris * (1 - 0.6 * (lum < .12)), 0, 1)
nh = np.dstack([nrm[..., 0] * .5 + .5, nrm[..., 1] * .5 + .5, height, spec])
save_png(nh, f"{OUT}/eyes_nh.png", "RGBA")
warm = np.clip(ef[..., 0] - ef[..., 2], 0, 1)
heat = np.clip((lum * 1.4 + warm * 0.5) ** 1.3, 0, 1)
heat = cv2.GaussianBlur(heat, (0, 0), 5)
heat = np.clip((heat - np.percentile(heat, 2)) / (np.percentile(heat, 99.7) - np.percentile(heat, 2)), 0, 1)
save_png(cv2.resize(heat, (512, 512), interpolation=cv2.INTER_AREA), f"{OUT}/eyes_heat.png", "L")
print("eyes maps ok")

# ---------------------------------------------------------------- tileable fbm noise (4 channels)
rng = np.random.default_rng(7)
T = 256
fy = np.fft.fftfreq(T)[:, None]; fx = np.fft.fftfreq(T)[None, :]
fr = np.sqrt(fx ** 2 + fy ** 2); fr[0, 0] = 1
chans = []
for c in range(4):
    w = rng.standard_normal((T, T))
    spec_ = np.fft.fft2(w) / fr ** (1.9 if c < 2 else 1.4)
    spec_[0, 0] = 0
    v = np.real(np.fft.ifft2(spec_))
    v = (v - v.mean()) / v.std()
    chans.append(np.clip(v * 0.18 + 0.5, 0, 1))
save_png(np.dstack(chans), f"{OUT}/noise.png", "RGBA")
print("noise ok")
