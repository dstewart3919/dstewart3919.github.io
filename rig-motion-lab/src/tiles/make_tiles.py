"""Shared surface tiles for the Lab: tile_<name>.js, made from the material-manager set (rig-textures). A model names a tile in material.extras.tile
{id, m (metres a repeat), n (bump strength)}; the viewer fetches it once for all models. The colour part is kept neutral so each model's own colours stay.

    python3 src/tiles/make_tiles.py [folder of rig-textures]"""
import sys, os, io, json, base64, cv2, numpy as np
RT = sys.argv[1] if len(sys.argv) > 1 else '/home/claude/dstewart3919/material-manager/rig-textures'; ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'); N = 512
# name: (how much of the tile's own light and dark is kept, how much of its own hue, bump strength)
USE = dict(finish_blued=(.35, 0, 1), finish_phosphate=(.45, 0, 1), finish_ceramic=(.6, 0, 1), edge_wear_layer=(.55, 0, 1), grip_stippled=(1, 0, 1), grip_ribbed_rubber=(1, 0, 1), grip_checkered_wood=(1, .3, 1), leather_strip_wrap=(1, .2, 1), bone_pores_cracks=(.8, .35, 1), sinew_tendon=(.8, .25, 1), carapace_plates=(.8, .15, 1), flesh_glowing_veins=(.6, .1, 1), spine_rows=(.8, .1, 1), hull_machinery_a=(.8, .5, 1), hull_machinery_b=(.8, .5, 1), hull_machinery_c=(.8, .5, 1), hull_machinery_d=(.8, .5, 1), pipe_conduit_runs=(.7, .5, 1), panel_lines_hatches=(.9, 0, 1), armour_plate_layers=(.9, 0, 1), hose_braided=(.9, 0, 1), cooling_fins=(.9, 0, 1), bellows_joint=(.9, 0, 1), vent_louvres=(.9, 0, 1), engraved_scrollwork=(.8, 0, 1), cord_wrap_diamond=(.9, .1, 1), paracord_wrap=(.9, .1, 1))
lin = lambda x: np.where(x <= .04045, x / 12.92, ((x + .055) / 1.055) ** 2.4); srgb = lambda x: np.where(x <= .0031308, x * 12.92, 1.055 * np.maximum(x, 1e-9) ** (1 / 2.4) - .055)
def pic(im, q): return base64.b64encode(cv2.imencode('.webp', np.clip(im + .5, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, q])[1].tobytes()).decode()
tot = 0
for n, (keep, hue, _) in USE.items():
    g = lambda k, f=cv2.IMREAD_GRAYSCALE: cv2.resize(cv2.imread(f'{RT}/textures/{n}/{n}_{k}.webp', f), (N, N), interpolation=cv2.INTER_AREA).astype(np.float32)
    d = lin(g('detail', cv2.IMREAD_COLOR) / 255); L = d @ (.0722, .7152, .2126); d = L[..., None] * (1 - hue) + d * hue; m = d.reshape(-1, 3).mean(0).mean(); d = np.clip(1 + (d / m - 1) * keep, .04, 2.6); d /= d.mean(); top = float(np.percentile(d, 99.7)); d = np.clip(d / top, 0, 1)
    nm = g('normal', cv2.IMREAD_COLOR) / 127.5 - 1; nm /= np.linalg.norm(nm, axis=2, keepdims=True); r = g('roughness') / 255; rm = float(r.mean()); k = .8 / max(.8, np.percentile(r, 99.5) / rm * .8); r = np.clip(r / rm * .8 * min(1, k), 0, 1); mt = g('metallic') / 255; mt = np.clip(mt / max(mt.max(), .01), 0, 1) if mt.max() - mt.min() > .3 else np.ones_like(mt)
    mt = .78 + .22 * np.clip(mt / max(float(np.percentile(mt, 90)), 1e-3), 0, 1)       # the model's own metal value decides; the tile only varies it (a low average turned gun metal into white paint)
    o = dict(d=pic(srgb(d) * 255, 88), n=pic((nm + 1) * 127.5, 93), r=pic(np.dstack([mt * 255, r * 255, g('ao')]), 88), h=pic(np.dstack([g('height')] * 3), 85), dm=round(float(np.clip(d, 0, 1).mean()), 4), rm=round(float(r.mean()), 4)); s = f"/* {n}: surface tile from material-manager/rig-textures, made by src/tiles/make_tiles.py */\n(window.LAB_TILES = window.LAB_TILES || {{}})['{n}'] = {json.dumps(o)};\n"; open(os.path.join(ROOT, f'tile_{n}.js'), 'w').write(s); tot += len(s); print(n, len(s) // 1024, 'KB', o['dm'], o['rm'])
print(tot // 1024, 'KB')
