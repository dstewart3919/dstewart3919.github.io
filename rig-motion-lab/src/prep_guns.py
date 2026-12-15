"""Four-view atlases for the four weapon sheets. Each sheet holds a top view (upper left), side view (lower left),
muzzle-end view (upper right) and butt-end view (lower right). For each weapon: crop the views, cut the silhouette
(soft shadows left out, small specks filled, real openings such as trigger guards and thumbholes kept), push-pull the
backdrop from the weapon's own colours, cut the lights out by hue into a glow map, and pack
  row 1: side | front | rear      row 2: top      scaled to 2048 wide.
Writes <name>/atlas.png, glow.png, atlas_sq.png (padded square for the Parallax tool), mask_<view>.png, regions.json."""
import os, json, numpy as np, cv2
D = '/home/claude/guns/'
GLOW_HUE = {'pistol': (45, 90), 'cannon': (135, 170), 'spine': (5, 28), 'claw': (80, 105)}     # OpenCV hue ranges of each weapon's lights

def views(sheet):
    a = sheet.astype(np.float32); lum = a.mean(2); sat = a.max(2) - a.min(2)
    m = ((lum < 175) | (sat > 45)).astype(np.uint8); m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8)); m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    k, lb, st, _ = cv2.connectedComponentsWithStats(m); big = sorted([i for i in range(1, k) if st[i, 4] > 3000], key=lambda i: -st[i, 4])[:4]
    big = sorted(big, key=lambda i: (st[i, 0] > 900, st[i, 1])); return dict(zip(('top', 'side', 'front', 'rear'), [tuple(int(v) for v in st[i, :4]) for i in big]))

def cut(crop):
    a = crop.astype(np.float32); lum = a.mean(2); sat = a.max(2) - a.min(2)
    m = ((lum < 168) | (sat > 50)).astype(np.uint8); m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8)); m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    k, lb, st, _ = cv2.connectedComponentsWithStats(m); keep = np.zeros_like(m)
    for i in range(1, k):
        if st[i, 4] > 0.02 * st[1:, 4].max(): keep[lb == i] = 1
    inv = (1 - keep).astype(np.uint8); k2, lb2, st2, _ = cv2.connectedComponentsWithStats(inv)
    for i in range(1, k2):                                          # fill specks, keep openings bigger than ~0.6% of the view
        x, y, w, h, n = st2[i]
        if n < 0.006 * keep.sum() and x > 0 and y > 0 and x + w < m.shape[1] and y + h < m.shape[0]: keep[lb2 == i] = 1
    return keep

def push_pull(img, m):
    levels = []; c = img.astype(np.float32) * m[..., None]; w = m.astype(np.float32)
    while min(w.shape) > 4: levels.append((c, w)); c = cv2.pyrDown(c); w = cv2.pyrDown(w)
    fill = c / np.maximum(w, 1e-6)[..., None]
    for c, w in reversed(levels):
        up = cv2.resize(fill, (w.shape[1], w.shape[0])); avg = c / np.maximum(w, 1e-6)[..., None]; k = np.clip(w * 4, 0, 1)[..., None]; fill = avg * k + up * (1 - k)
    return np.where(m[..., None] > 0, img.astype(np.float32), fill)

for name, (h0, h1) in GLOW_HUE.items():
    os.makedirs(D + name, exist_ok=True); sheet = cv2.imread(D + 'sheet_%s.jpg' % name); V = views(sheet); M = 8; crops = {}
    for v, (x, y, w, h) in V.items():
        box = (max(x - M, 0), max(y - M, 0), min(x + w + M, sheet.shape[1]), min(y + h + M, sheet.shape[0])); c = sheet[box[1]:box[3], box[0]:box[2]]; crops[v] = (box, c, cut(c))
        cv2.imwrite(D + name + '/mask_%s.png' % v, crops[v][2] * 255)
    ws = [crops[v][0][2] - crops[v][0][0] for v in ('side', 'front', 'rear')]; f = 2048 / sum(ws)
    hs = max(crops[v][0][3] - crops[v][0][1] for v in ('side', 'front', 'rear')); tw, th = crops['top'][0][2] - crops['top'][0][0], crops['top'][0][3] - crops['top'][0][1]
    AW, AH = 2048, int(np.ceil((hs + th) * f)); atlas = np.zeros((AH, AW, 3), np.float32); glow = np.zeros_like(atlas); places = {}; ox = 0
    for v in ('side', 'front', 'rear', 'top'):
        box, c, m = crops[v]; w, h = box[2] - box[0], box[3] - box[1]; pw, ph = int(round(w * f)), int(round(h * f))
        px, py = (ox, 0) if v != 'top' else (0, int(round(hs * f))); pw = min(pw, AW - px); ox += pw if v != 'top' else 0
        hsv = cv2.cvtColor(c, cv2.COLOR_BGR2HSV).astype(np.float32); hue, s_, val = hsv[..., 0], hsv[..., 1], hsv[..., 2]
        k = ((hue >= h0) & (hue <= h1)).astype(np.float32) * np.clip((s_ - 70) / 60, 0, 1) * np.clip((val - 110) / 60, 0, 1) * cv2.dilate(m, np.ones((3, 3), np.uint8))
        k = cv2.GaussianBlur(k, (0, 0), 0.7)[..., None]; fl = push_pull(c, cv2.erode(m, np.ones((3, 3), np.uint8)))
        atlas[py:py + ph, px:px + pw] = cv2.resize(fl, (pw, ph), interpolation=cv2.INTER_CUBIC); glow[py:py + ph, px:px + pw] = cv2.resize(np.clip(c.astype(np.float32) * 1.15, 0, 255) * k, (pw, ph), interpolation=cv2.INTER_CUBIC)
        places[v] = {'crop': box, 'place': (px, py, pw, ph)}; print(name, v, 'crop', box, 'glow %.1f%%' % (100 * (k > 0.3).mean()))
    atlas = np.clip(atlas, 0, 255).astype(np.uint8); cv2.imwrite(D + name + '/atlas.png', atlas); cv2.imwrite(D + name + '/glow.png', np.clip(glow, 0, 255).astype(np.uint8))
    cv2.imwrite(D + name + '/atlas_sq.png', cv2.copyMakeBorder(atlas, 0, AW - AH, 0, 0, cv2.BORDER_REPLICATE))
    json.dump({'size': [AW, AH], 'scale': f, 'regions': places}, open(D + name + '/regions.json', 'w'))
