"""Score a model's outline against the reference views (the Grok sheet). Plain Python: numpy + OpenCV.

    python3 src/tripo/score_sheet.py clean_front.png ref_front.png [out_overlay.png]
    (pipeline.py runs it for each view named in spec "reference": {"front": "...", "side": "...", "back": "...", "top": "..."})

The model's outline comes from bl_tripo.py's previews (transparent background). The reference's outline is
everything that differs from its border colour (a plain background), cleaned up. Both are cropped to their outline,
the reference is scaled to the model's height and centred on it, and then:
  score   overlap / union of the two outlines (1.0 = same silhouette)
  aspect  model width/height over reference width/height (1.0 = same proportions)
  bands   the score in five horizontal bands, top to bottom, to show where they differ
Side views: the model's left side, front on the LEFT of the picture (that is what the previews show).
Overlay colours: grey = both, red = only in the reference (missing on the model), cyan = only on the model (extra).
"""
import sys, json
import numpy as np, cv2


def model_mask(path):
    im = cv2.imread(path, cv2.IMREAD_UNCHANGED)
    if im is None:
        raise SystemExit(f'cannot read {path}')
    if im.ndim == 3 and im.shape[2] == 4:
        return (im[..., 3] > 20).astype(np.uint8)
    return ref_mask(path)


def ref_mask(path):
    im = cv2.imread(path, cv2.IMREAD_UNCHANGED)
    if im is None:
        raise SystemExit(f'cannot read {path}')
    if im.ndim == 3 and im.shape[2] == 4 and im[..., 3].min() < 200:   # a cut-out reference: use its transparency
        return (im[..., 3] > 20).astype(np.uint8)
    if im.ndim == 2:
        im = cv2.cvtColor(im, cv2.COLOR_GRAY2BGR)
    im = im[..., :3]
    lab = cv2.cvtColor(im, cv2.COLOR_BGR2LAB).astype(np.int16)
    b = np.concatenate([lab[:4].reshape(-1, 3), lab[-4:].reshape(-1, 3), lab[:, :4].reshape(-1, 3), lab[:, -4:].reshape(-1, 3)])
    bg = np.median(b, 0)
    d = np.abs(lab - bg).sum(2)
    m = (d > 18).astype(np.uint8)
    k = max(3, im.shape[0] // 150) | 1
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((k, k), np.uint8))
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    n, lab_, st, _ = cv2.connectedComponentsWithStats(m)
    if n > 1:   # keep the big pieces (drop specks, labels and stray marks)
        big = st[1:, cv2.CC_STAT_AREA].max()
        keep = [i for i in range(1, n) if st[i, cv2.CC_STAT_AREA] > big * 0.04]
        m = np.isin(lab_, keep).astype(np.uint8)
    # fill holes so a drawn outline counts as solid
    ff = m.copy()
    cv2.floodFill(ff, None, (0, 0), 2) if ff[0, 0] == 0 else None
    return np.where(ff == 2, 0, 1).astype(np.uint8) if (ff == 2).any() else m


def crop(m):
    ys, xs = np.nonzero(m)
    if not len(ys):
        raise SystemExit('empty outline')
    return m[ys.min():ys.max() + 1, xs.min():xs.max() + 1]


def score(model_png, ref_png, out=None, H=400, allow_mirror=True):
    return score_masks(model_mask(model_png), ref_mask(ref_png), out, H, allow_mirror)


def score_masks(ma, mb, out=None, H=400, allow_mirror=True):
    """ma: the model's outline, mb: the reference's (uint8 0/1). allow_mirror=False when the facing matters."""
    a = crop(ma)
    b = crop(mb)
    wa = max(1, int(round(a.shape[1] * H / a.shape[0])))
    wb = max(1, int(round(b.shape[1] * H / b.shape[0])))
    a = cv2.resize(a, (wa, H), interpolation=cv2.INTER_NEAREST)
    b = cv2.resize(b, (wb, H), interpolation=cv2.INTER_NEAREST)
    W = max(wa, wb) + 20
    A_ = np.zeros((H, W), np.uint8)
    B_ = np.zeros((H, W), np.uint8)
    A_[:, (W - wa) // 2:(W - wa) // 2 + wa] = a
    B_[:, (W - wb) // 2:(W - wb) // 2 + wb] = b
    flipped = False
    if allow_mirror and (A_ & B_[:, ::-1]).sum() / max((A_ | B_[:, ::-1]).sum(), 1) > (A_ & B_).sum() / max((A_ | B_).sum(), 1):
        B_ = np.ascontiguousarray(B_[:, ::-1])   # a side view drawn facing the other way
        flipped = True
    inter, union = (A_ & B_).sum(), (A_ | B_).sum()
    bands = []
    for i in range(5):
        s_ = slice(i * H // 5, (i + 1) * H // 5)
        u = (A_[s_] | B_[s_]).sum()
        bands.append(round(float((A_[s_] & B_[s_]).sum() / u), 3) if u else 1.0)
    res = {'score': round(float(inter / max(union, 1)), 3), 'aspect': round((wa / H) / (wb / H), 3), 'bands': bands,
           'worst_band': ['top', 'upper', 'middle', 'lower', 'bottom'][int(np.argmin(bands))], 'mirrored': flipped}
    if out:
        ov = np.full((H, W, 3), 30, np.uint8)
        ov[(A_ & B_) > 0] = (170, 170, 170)
        ov[(B_ & ~A_ & 1) > 0] = (60, 60, 230)
        ov[(A_ & ~B_ & 1) > 0] = (230, 210, 60)
        cv2.putText(ov, f"{res['score']:.2f}", (6, 22), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (255, 255, 255), 2)
        cv2.imwrite(out, ov)
        res['overlay'] = out
    return res


if __name__ == '__main__':
    print(json.dumps(score(sys.argv[1], sys.argv[2], sys.argv[3] if len(sys.argv) > 3 else None)))
