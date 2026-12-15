"""Remodel weapon sheets with the hard-surface pipeline:  python3 src/remodel/build.py 58 59 ...
Writes <REMODEL_WORK>/w<NN>_<slug>.js (same model id and key as the older build, so it replaces it) plus .glb, atlas and Blender spec.
Sheets come from WEAPON_SHEETS (see build_weapons.py); per-sheet overrides live in specs.py, hand-made part layouts in hand.py."""
import sys, os, time, shutil
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.path.insert(0, os.path.dirname(HERE))
import numpy as np
import build_weapons as BW
from weapon_specs import SPECS
import core, auto, hand
from specs import REMODEL

def cfg_for(i):
    BW.WEAPONS.clear(); BW.WEAPONS.update(SPECS); s = BW.spec_for(i)
    if not s.get('muzzle'):
        img = core.cv2.imread(s['sheet']); side = BW.views(BW.segment(img, s.get('shadow_dl', 115), s.get('peel', 10)))['side']; sx0, sx1, _, _ = BW.bbox(side)
        colh = side.sum(0)[sx0:sx1 + 1].astype(float); k = max(len(colh) // 7, 4); s['muzzle'] = 'left' if colh[:k].mean() < colh[-k:].mean() else 'right'
    organic = s.get('type') and BW.sheet_rows()[i]['style'] in ('alien', 'monster')
    cfg = dict(id=i, name=s['name'], sheet=s['sheet'], length=s['length'], muzzle=s['muzzle'], key=s['key'], mesh=s['mesh'], auto=s.get('auto', False),
               flash=s.get('flash', (1.0, 0.75, 0.35)), metal=s.get('metal', 0.08), rough=s.get('rough', 0.6), organic=bool(organic), mat_name='brushed steel',
               shadow_dl=s.get('shadow_dl', 115), peel=s.get('peel', 10), largest_only=s.get('largest_only'), side_cut=s.get('side_cut'), top_flip=s.get('top_flip'), width=s.get('width', 1.0))
    if s.get('grip_x') is not None: cfg['grip'] = (s['grip_x'], s.get('grip_y'))
    if s.get('muzzle_y') is not None: cfg['muzzle_y'] = s['muzzle_y']
    cfg.update(REMODEL.get(i, {}))
    if cfg.get('grip') and cfg['grip'][1] is None: cfg['grip'] = None
    return cfg

def build(i):
    t0 = time.time(); cfg = cfg_for(i); mid = cfg['key'].lower()
    mk = getattr(hand, 'parts_' + i, None) or auto.make_parts
    if hasattr(hand, 'cfg_' + i): cfg.update(getattr(hand, 'cfg_' + i))
    c, parts = core.run(cfg, mk, mid)
    info = getattr(c, 'auto_info', {}); print(i, cfg['name'], 'parts', len(parts), info, '%.1fs' % (time.time() - t0), file=sys.stderr)
    return mid

if __name__ == '__main__':
    for a in sys.argv[1:]: build(a.zfill(2))
