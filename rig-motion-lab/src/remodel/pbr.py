"""PBR side-car for remodelled weapons: parallax height, emissive glow and material-slot IDs.

Opt-in (backward compatible): core.flash_and_export calls this only when cfg['pbr'] is true or REMODEL_PBR=1.
  * height: the Parallax Texture Generator's photo path (index.html genImage, 'Height from: colour photo'):
    luminance band-pass  fine*(b1-b2)*2 + mid*(b2-b3) + large*(b3-b4)  with blurs N/512, N/96, N/24, N/6, then
    percentile-normalised; plus a geometry term (rounded fall-off at each view's silhouette edge).
  * normal: from that height (Sobel, OpenGL +Y). roughness hint: rough + 0.15*(0.5 - h) as in the generator.
  * emissive: bright, saturated pixels that stand out from their surroundings (energy cells, sights, coils, muzzles).
  * material IDs: every atlas texel gets a stable slot (SLOTS below); parts get the slot most of their faces show.
Writes <work>/<tag>.materials.json and <work>/textures/<tag>/*.webp|png; returns the extra GLB images.
"""
import os, json, numpy as np, cv2

SLOTS = [  # stable IDs across every model: (id, index, metallic, roughness, description)
    ('MAT_01_metal', 1, 0.90, 0.38, 'bare or gunmetal steel / alloy (light, unsaturated)'),
    ('MAT_02_polymer', 2, 0.00, 0.62, 'dark polymer / rubber / anodised furniture (dark, unsaturated)'),
    ('MAT_03_emissive', 3, 0.00, 0.40, 'glowing energy cells, sights, coils, vents and muzzles'),
    ('MAT_04_wood_grip', 4, 0.00, 0.70, 'wood or leather grips and stocks (brown, warm)'),
    ('MAT_05_paint', 5, 0.15, 0.50, 'painted / coloured panels and markings (saturated, not glowing)'),
    ('MAT_06_steel_tileable', 6, 0.75, 0.58, 'hidden faces the sheet never shows: tileable brushed steel from the parallax generator'),
    ('MAT_07_muzzle_flash', 7, 0.00, 0.45, 'muzzle flash (bone "flash"; emissive, shown only when firing)'),
]
STATUS = 'for when material support is added to the viewer'

def _blur(a, s): return cv2.GaussianBlur(a, (0, 0), max(s, 0.3))

def _pnorm(h, lo=1, hi=99):
    a, b = np.percentile(h, [lo, hi]); return np.clip((h - a) / max(b - a, 1e-6), 0, 1)

def height_map(atlas, fg, fine=1.0, mid=0.6, large=0.3, edge=0.35):
    L = (cv2.cvtColor(atlas, cv2.COLOR_BGR2GRAY) / 255.0).astype(np.float32); N = max(L.shape)
    b1, b2, b3, b4 = (_blur(L, N / d) for d in (512, 96, 24, 6))
    h = fine * (b1 - b2) * 2 + mid * (b2 - b3) + large * (b3 - b4)
    h = _pnorm(h)
    d = cv2.distanceTransform((fg > 0).astype(np.uint8), cv2.DIST_L2, 5); g = np.sqrt(np.clip(d / 6.0, 0, 1))   # rounded edge, ~6 px
    return np.clip((1 - edge) * h * g + edge * g, 0, 1).astype(np.float32)

def normal_map(h, strength=4.0):
    gx = cv2.Sobel(h, cv2.CV_32F, 1, 0, ksize=3) * strength; gy = cv2.Sobel(h, cv2.CV_32F, 0, 1, ksize=3) * strength
    n = np.dstack([-gx, gy, np.ones_like(h)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
    rgb = ((n * 0.5 + 0.5) * 255).round().astype(np.uint8); return rgb[..., ::-1]        # BGR for cv2

def glow_mask(atlas, fg, warm_ok=False):
    hsv = cv2.cvtColor(atlas, cv2.COLOR_BGR2HSV).astype(np.float32); V = hsv[..., 2] / 255; S = hsv[..., 1] / 255
    lift = V - _blur(V, 9)
    Hd = hsv[..., 0] * 2; warm = (Hd >= 10) & (Hd <= 70)                                # orange / yellow: usually paint, wood or a glint, glows only if very hot
    m = (V > 0.78) & (S > 0.42) & (lift > 0.06) & (fg > 0) & (~warm | warm_ok)                    # warm glows (orange plasma, hot coils): opt in per sheet with cfg glow_warm
    area = m.sum() / max((fg > 0).sum(), 1)
    if area > 0.05: m &= (V > 0.9) & (S > 0.5) & (lift > 0.12)                     # big bright panels are paint, keep only the hottest cores
    m = cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_OPEN, np.ones((2, 2), np.uint8))
    n_, lab, st, _ = cv2.connectedComponentsWithStats(m, 8); keep = np.zeros(n_, bool); keep[1:] = st[1:, cv2.CC_STAT_AREA] >= 6
    return keep[lab]

def slot_map(atlas, fg, glow):
    hsv = cv2.cvtColor(cv2.medianBlur(atlas, 5), cv2.COLOR_BGR2HSV).astype(np.float32); Hh = hsv[..., 0] * 2; S = hsv[..., 1] / 255; V = hsv[..., 2] / 255
    ids = np.where(V >= 0.36, 1, 2).astype(np.uint8)                                  # unsaturated: metal (light) or polymer (dark)
    sat = S > 0.22
    wood = sat & (Hh >= 8) & (Hh <= 42) & (V > 0.12) & (V < 0.78) & (S < 0.85)
    ids[sat & ~wood] = 5; ids[wood] = 4; ids[glow] = 3
    ids = cv2.medianBlur(ids, 5); ids[glow] = 3; ids[fg == 0] = 0
    return ids

def make(atlas, fg, part_uv, part_hidden, tag, out_dir, model_id=None, glow_strength=2.0, depth=0.004, info=None, warm_glow=False):
    """atlas: BGR uint8 (AH x AW); fg: uint8 mask of sheet pixels in the atlas; part_uv: [(part, UV (n,2))]; part_hidden: {part: hidden-face triangles}."""
    AH, AW = atlas.shape[:2]; mid_ = model_id or tag; td = os.path.join(out_dir, 'textures', tag); os.makedirs(td, exist_ok=True)
    h = height_map(atlas, fg); nrm = normal_map(h); glow = glow_mask(atlas, fg, warm_glow); ids = slot_map(atlas, fg, glow)
    emis = np.where(glow[..., None], atlas, 0).astype(np.uint8); emis = np.maximum(emis, (_blur(emis.astype(np.float32), 1.5)).astype(np.uint8))
    rough = np.clip(np.choose(ids, [0.6] + [s[3] for s in SLOTS[:5]]) + 0.15 * (0.5 - h), 0, 1)
    files = {'albedo': 'albedo.webp', 'height': 'height.webp', 'normal': 'normal.webp', 'roughness': 'roughness.webp', 'emissive': 'emissive.webp', 'emissive_mask': 'emissive_mask.png', 'material_ids': 'material_ids.png'}
    W = lambda k, img, q=90: cv2.imwrite(os.path.join(td, files[k]), img, [cv2.IMWRITE_WEBP_QUALITY, q] if files[k].endswith('webp') else [cv2.IMWRITE_PNG_COMPRESSION, 9])
    W('albedo', atlas, 88); W('height', (h * 255).round().astype(np.uint8), 92); W('normal', nrm, 90); W('roughness', (rough * 255).round().astype(np.uint8), 85)
    W('emissive', emis, 90); W('emissive_mask', glow.astype(np.uint8) * 255); W('material_ids', (ids * 32).astype(np.uint8))
    tot = max(int((fg > 0).sum()), 1); slots = []
    for sid, ix, met, ro, desc in SLOTS:
        m = ids == ix; cov = float(m.sum()) / tot
        base = (np.median(atlas[m].reshape(-1, 3), 0)[::-1] / 255).round(3).tolist() if m.any() else None
        p = {'baseColor': base, 'baseColorTexture': files['albedo'] if ix <= 5 else None, 'metallic': met, 'roughness': ro, 'roughnessTexture': files['roughness'] if ix <= 5 else None,
             'normalTexture': files['normal'] if ix <= 5 else None, 'heightTexture': files['height'] if ix <= 5 else None, 'parallaxDepth': depth if ix <= 5 else None,
             'emissiveTexture': files['emissive'] if ix in (3,) else None, 'emissiveFactor': [1, 1, 1] if ix in (3, 7) else [0, 0, 0], 'emissiveStrength': glow_strength if ix in (3, 7) else 0}
        if ix == 6: p.update(note='uses the GLB material "Tileable steel (parallax generator)" with its own base/normal/height maps, tri-planar')
        if ix == 7: p.update(note='uses the GLB "Hardware and lights" material on the flash bone')
        slots.append({'id': sid, 'index': ix, 'materialIdValue': ix * 32 if ix <= 5 else None, 'description': desc, 'atlasCoverage': round(cov, 4) if ix <= 5 else None, 'pbr': p})
    parts = {}
    for name, uv in part_uv:
        if len(uv) == 0: continue
        x = np.clip((uv[:, 0] * AW).astype(int), 0, AW - 1); y = np.clip((uv[:, 1] * AH).astype(int), 0, AH - 1); v = ids[y, x]
        parts.setdefault(name, np.zeros(8, int)); parts[name] += np.bincount(v, minlength=8)[:8]
    for name, n in part_hidden.items(): parts.setdefault(name, np.zeros(8, int)); parts[name][6] += 3 * int(n)
    part_out = {}
    for name, cnt in parts.items():
        cnt = cnt.copy(); cnt[0] = 0; t = max(cnt.sum(), 1); vis = cnt[1:6]; top = int(np.argmax(vis)) + 1 if vis.sum() else 6     # the slot most of its sheet-painted faces show
        part_out[name] = {'slot': SLOTS[top - 1][0], 'share': {SLOTS[k - 1][0]: round(cnt[k] / t, 3) for k in range(1, 8) if cnt[k]}}
    part_out['flash'] = {'slot': 'MAT_07_muzzle_flash', 'share': {'MAT_07_muzzle_flash': 1.0}}
    notes = {'model': mid_, 'status': STATUS, 'about': 'Material slots with stable IDs (same IDs on every remodelled weapon). The viewer today draws the GLB materials '
             '("Projected picture" for sheet-painted faces, "Tileable steel" for hidden faces, "Hardware and lights" for the flash); the GLB already carries the height map '
             '(extras.parallax) and the emissive map (emissiveTexture/emissiveFactor) on "Projected picture". The slot split below is per texel (material_ids.png, value = index x 32) '
             'and per part (dominant slot), ready for when material support is added to the viewer.',
             'glbMaterials': {'Projected picture': 'MAT_01..MAT_05 (by material_ids.png)', 'Tileable steel (parallax generator)': 'MAT_06_steel_tileable', 'Hardware and lights': 'MAT_07_muzzle_flash'},
             'parallax': {'method': 'parallax-texture-generator photo path: luminance band-pass (blurs N/512, N/96, N/24, N/6; fine 1, mid 0.6, large 0.3) + silhouette edge fall-off', 'depth': depth, 'units': 'share of the atlas (UV)', 'whiteIsHigh': True},
             'textureDir': 'textures/' + mid_ + '/', 'textures': files, 'atlas': {'width': AW, 'height': AH, 'layout': 'side 0-512, top 512-1024, front|back 1024-1536 (rows)'},
             'emissiveCoverage': round(float(glow.sum()) / tot, 4), 'slots': slots, 'parts': part_out}
    if info: notes.update(info)
    json.dump(notes, open(os.path.join(out_dir, tag + '.materials.json'), 'w'), indent=1)
    enc = lambda img, q: cv2.imencode('.webp', img, [cv2.IMWRITE_WEBP_QUALITY, q])[1].tobytes()
    out = {'normal': enc(nrm, 90), 'height': enc((h * 255).round().astype(np.uint8), 92), 'glow': enc(emis, 90) if glow.any() else None, 'glow_strength': glow_strength, 'depth': depth, 'coverage': notes['emissiveCoverage']}
    return out


# ------------------------------------------------------------------ vehicles (added for src/vehicle; weapons above are unchanged)
VEHICLE_SLOTS = [  # stable IDs across every vehicle model: (id, group key in the GLB, metallic, roughness, description)
    ('MAT_V01_hull_paint', 'photo', 0.25, 0.55, 'painted hull, armour, body panels (sheet colour where a view sees the face squarely, else the part colour)'),
    ('MAT_V02_glass', 'glass', 0.00, 0.06, 'canopy, windscreen, windows, vision blocks'),
    ('MAT_V03_emissive', 'emis', 0.00, 0.40, 'lights, screens, energy cells, exhaust and thruster glow'),
    ('MAT_V04_rubber_track', 'rubber', 0.00, 0.90, 'tyres, track links, road-wheel rims'),
    ('MAT_V05_bare_metal', 'bare', 0.85, 0.35, 'gun barrels, exhaust nozzles, bare steel'),
    ('MAT_V06_dark_trim', 'trim', 0.10, 0.70, 'bores, intakes, vents, undersides, gaps'),
    ('MAT_V07_paint_tileable', 'tile', 0.25, 0.55, 'painted faces no sheet view sees squarely: a seamless tile cut from the sheet (own base/normal/height maps, box-projected UVs)'),
]

def seamless_tile(img, fg, size=256, view_box=None):
    """a seamless tile cut from the cleanest (most interior) square of a sheet view, mirrored 2x2 so it repeats without seams"""
    m = (fg > 0).astype(np.uint8)
    if view_box: x0, y0, x1, y1 = view_box; mm = np.zeros_like(m); mm[y0:y1, x0:x1] = m[y0:y1, x0:x1]; m = mm
    d = cv2.distanceTransform(m, cv2.DIST_L2, 5); y, x = np.unravel_index(np.argmax(d), d.shape); h = int(max(min(d[y, x] * 0.7, 64), 12))
    crop = img[max(y - h, 0):y + h, max(x - h, 0):x + h]; t = np.vstack([np.hstack([crop, crop[:, ::-1]]), np.hstack([crop[::-1], crop[::-1, ::-1]])])
    return cv2.resize(t, (size, size), interpolation=cv2.INTER_AREA)

def tile_maps(tile):
    """height / normal for a tile (same band-pass as height_map, no silhouette term)"""
    fg = np.ones(tile.shape[:2], np.uint8) * 255; h = height_map(tile, fg, edge=0.0); return h, normal_map(h)

def make_vehicle(atlas, fg, slot_tris, tag, out_dir, glow_strength=3.0, depth=0.003, warm_glow=False, info=None):
    """Vehicle side-car: same height / normal / glow method as make(), vehicle slot IDs. slot_tris: {slot id: triangle count}.
    Writes <out_dir>/textures/<tag>/ and <out_dir>/<tag>.materials.json; returns the GLB images and the glow mask."""
    import shutil
    AH, AW = atlas.shape[:2]; td = os.path.join(out_dir, 'textures', tag); shutil.rmtree(td, ignore_errors=True); os.makedirs(td, exist_ok=True)
    h = height_map(atlas, fg); nrm = normal_map(h); glow = glow_mask(atlas, fg, warm_glow)
    emis = np.where(glow[..., None], atlas, 0).astype(np.uint8); emis = np.maximum(emis, (_blur(emis.astype(np.float32), 1.5)).astype(np.uint8))
    files = {'albedo': 'albedo.webp', 'height': 'height.webp', 'normal': 'normal.webp', 'emissive': 'emissive.webp', 'emissive_mask': 'emissive_mask.png'}
    W = lambda k, img, q=90: cv2.imwrite(os.path.join(td, files[k]), img, [cv2.IMWRITE_WEBP_QUALITY, q] if files[k].endswith('webp') else [cv2.IMWRITE_PNG_COMPRESSION, 9])
    W('albedo', atlas, 88); W('height', (h * 255).round().astype(np.uint8), 92); W('normal', nrm, 90); W('emissive', emis, 90); W('emissive_mask', glow.astype(np.uint8) * 255)
    slots = []
    for sid, key, met, ro, desc in VEHICLE_SLOTS:
        n = int(slot_tris.get(sid, 0))
        if not n: continue
        slots.append({'id': sid, 'glbMaterial': sid, 'triangles': n, 'description': desc,
                      'pbr': {'baseColorTexture': files['albedo'], 'metallic': met, 'roughness': ro, 'normalTexture': files['normal'], 'heightTexture': files['height'], 'parallaxDepth': depth,
                              'emissiveTexture': files['emissive'], 'emissiveFactor': [1, 1, 1] if glow.any() else [0, 0, 0], 'emissiveStrength': glow_strength if glow.any() else 0}})
    notes = {'model': tag, 'status': STATUS, 'about': 'One GLB material per slot, named by its stable ID (the same IDs on every vehicle). Each carries the sheet atlas (TEXCOORD_0), the normal map, '
             'the height map for parallax occlusion mapping (extras.parallax) and the emissive map (emissiveTexture/emissiveFactor, KHR_materials_emissive_strength); faces no sheet view sees '
             'squarely use a flat patch of their part colour in the atlas strip, so nothing is smeared.',
             'parallax': {'method': 'parallax-texture-generator photo path (pbr.height_map): luminance band-pass + silhouette edge fall-off', 'depth': depth, 'units': 'share of the atlas (UV)', 'whiteIsHigh': True},
             'textureDir': 'textures/' + tag + '/', 'textures': files, 'atlas': {'width': AW, 'height': AH, 'layout': 'the five-view sheet itself, plus a strip of flat part colours at the bottom'},
             'emissiveCoverage': round(float(glow.sum()) / max(int((fg > 0).sum()), 1), 4), 'slots': slots}
    if info: notes.update(info)
    json.dump(notes, open(os.path.join(out_dir, tag + '.materials.json'), 'w'), indent=1)
    enc = lambda img, q: cv2.imencode('.webp', img, [cv2.IMWRITE_WEBP_QUALITY, q])[1].tobytes()
    return {'normal': enc(nrm, 90), 'height': enc((h * 255).round().astype(np.uint8), 92), 'glow': enc(emis, 90) if glow.any() else None, 'glow_mask': glow, 'depth': depth}
