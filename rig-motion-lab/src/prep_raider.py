"""Five-view atlas for the carapace raider: top, bottom, side, front and rear pictures, cropped and packed into one 2048 x 1050
image. Background is filled outward from the ship (push-pull) so edges never pick up the grey studio backdrop. The orange
lights become a glow map (colour x mask). Writes atlas.png, glow.png and regions.json (crop box and atlas place of each view)."""
import json, numpy as np, cv2

OUT = '/home/claude/raider/'
REG = {'top': ((95, 120, 1250, 645), (0, 0, 1155, 525)), 'bottom': ((95, 120, 1250, 645), (0, 525, 1155, 525)),
       'side': ((195, 240, 1170, 600), (1155, 0, 893, 330)), 'front': ((45, 250, 1300, 600), (1155, 330, 893, 249)),
       'rear': ((45, 240, 1300, 590), (1155, 579, 893, 249))}
AW, AH = 2048, 1050

def ship_mask(a):
    lum = a.mean(2); sat = a.max(2) - a.min(2)
    m = ((lum < 120) | ((sat > 70) & (lum < 240))).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8)); m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    n, lb, st, _ = cv2.connectedComponentsWithStats(m); keep = np.zeros_like(m)
    for i in range(1, n):
        if st[i, 4] > 0.004 * st[1:, 4].max(): keep[lb == i] = 1
    ff = keep.copy(); h, w = ff.shape; pad = np.zeros((h + 2, w + 2), np.uint8); cv2.floodFill(ff, pad, (0, 0), 2)
    return ((keep == 1) | (ff == 0)).astype(np.uint8)

def push_pull(img, m):
    """Fill pixels outside the mask with a smooth spread of the colours inside it."""
    levels = []; c = img.astype(np.float32) * m[..., None]; w = m.astype(np.float32)
    while min(w.shape) > 4:
        levels.append((c, w)); c = cv2.pyrDown(c); w = cv2.pyrDown(w)
    fill = c / np.maximum(w, 1e-6)[..., None]
    for c, w in reversed(levels):
        up = cv2.resize(fill, (w.shape[1], w.shape[0]), interpolation=cv2.INTER_LINEAR); avg = c / np.maximum(w, 1e-6)[..., None]
        k = np.clip(w * 4, 0, 1)[..., None]; fill = avg * k + up * (1 - k)
    return np.where(m[..., None] > 0, img.astype(np.float32), fill)

atlas = np.zeros((AH, AW, 3), np.float32); glow = np.zeros((AH, AW, 3), np.float32)
for name, ((x0, y0, x1, y1), (ox, oy, w, h)) in REG.items():
    a = cv2.imread(OUT + 'ref_%s.jpg' % name).astype(np.float32); m = ship_mask(a)
    a = a[y0:y1, x0:x1]; m = m[y0:y1, x0:x1]; f = push_pull(a, cv2.erode(m, np.ones((3, 3), np.uint8)))
    b, g, r = a[..., 0], a[..., 1], a[..., 2]                          # orange lights: warm, saturated, bright, on the ship
    k = np.clip((r - b - 55) / 50, 0, 1) * np.clip((r - 115) / 50, 0, 1) * np.clip((g - b - 15) / 30, 0, 1) * cv2.dilate(m, np.ones((5, 5), np.uint8))
    k = cv2.GaussianBlur(k, (0, 0), 0.8)[..., None]; gl = np.clip(a * 1.15, 0, 255) * k
    atlas[oy:oy + h, ox:ox + w] = cv2.resize(f, (w, h), interpolation=cv2.INTER_AREA); glow[oy:oy + h, ox:ox + w] = cv2.resize(gl, (w, h), interpolation=cv2.INTER_AREA)
    print(name, 'glow px %.2f%%' % (100 * (k > 0.3).mean()))
cv2.imwrite(OUT + 'atlas.png', np.clip(atlas, 0, 255).astype(np.uint8)); cv2.imwrite(OUT + 'glow.png', np.clip(glow, 0, 255).astype(np.uint8))
json.dump({'size': [AW, AH], 'regions': {k: {'crop': v[0], 'place': v[1]} for k, v in REG.items()}}, open(OUT + 'regions.json', 'w'))
