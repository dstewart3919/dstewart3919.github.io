"""Settings of repair.py for each Tripo model, and what a texel is made of. Places are metres in the model (front +Z, up +Y)."""
import numpy as np, cv2
DEFAULT = dict(kind='plain', name='Tripo skin', crease=38, panels={}, span=14, baked=.9, groove=2.2, quiet=.035, depth=.0008, delight=.75, tone=1., glow=2.3, detail=('finish_ceramic', .35, .5))
MECH = dict(kind='mech', name='Armour and frame', crease=34, detail=('finish_ceramic', .5, .5), rough=.4, coat=.12, lights=(), gold=None, frame=(.12, .5)); JET = dict(kind='jet', name='Airframe', detail=('finish_ceramic', .6, .35), delight=.6, tone=.8, tint=(.085, .07, .06), gold_coat=0)
HELI = dict(kind='heli', name='Airframe', detail=('finish_ceramic', .6, .5), delight=.6, tint=(.085, .08, .07), gold_coat=0); TANK = dict(kind='tank', name='Hull and turret', crease=42, panels=dict(turn=.24), detail=('finish_phosphate', .5, .8), delight=.6, tone=.8)
BEAST = dict(kind='mech', name='Armour and frame', crease=36, detail=('finish_ceramic', .5, .5), rough=.42, coat=.1, lights=(), gold=None, frame=(.12, .45), panels=dict(turn=.28)); GUN = dict(kind='mech', name='Weapon body', crease=36, detail=('finish_phosphate', .1, .6), rough=.42, coat=.35, lights=(), gold=None, frame=None, panels=dict(turn=.26, reach=.0009))
FLESH = dict(kind='flesh', name='Hide', crease=70, detail=('finish_phosphate', .35, .35), rough=.62, panels=dict(turn=.12, rounds=4, reach=.0005), groove=2.6, delight=.55)
STONE = dict(kind='stone', name='Polished stone', crease=60, detail=('marble', 1.2, .5), panels=dict(turn=.14, rounds=4, reach=.0005), groove=1.6, delight=.95, vein=1.)
DEAD = dict(kind='flesh', name='Skin and cloth', crease=65, detail=('finish_phosphate', .2, .3), rough=.72, panels=dict(turn=.12, rounds=3, reach=.0004), groove=2.4, delight=.5, wet=1)
SHIP = dict(kind='mech', name='Hull', crease=36, detail=('finish_ceramic', .7, .5), rough=.42, coat=.25, lights=(), gold=None, frame=(.1, .3), panels=dict(turn=.26))
BLADE = dict(GUN, name='Weapon body', detail=('finish_phosphate', .08, .4), rough=.34, frame=(.1, .62), glow=.75, gp=2.6, panels=dict(turn=.24, reach=.0009))
UPX = ((0, -1, 0), (1, 0, 0), (0, 0, 1)); DOWNX = ((0, 1, 0), (-1, 0, 0), (0, 0, 1)); XTOZ = ((0, 0, 1), (0, 1, 0), (-1, 0, 0)); KNIFE = ((-.4512, .6259, -.6361), (-.8924, -.3183, .3198), (-.0023, .712, .7022))                       # rows: what was along x stands up, or points forward
# glass: outlines seen from the side (z, y), the least and most |x|; nozzle: |x| from, to, z from, to, y below
SPECS = {
    'tl001_wingedmech_dark': dict(MECH, lights=[(80, 100, .42, .42)], gold=(12, 30, .28), coat=.35, frame=None),
    'tl002_hornedmech_white': dict(MECH, gold=(3, 18, .35), frame=(.0, .3), delight=.9, tone=1.12, coat=.05),
    'tl003_wingedmech_black': dict(MECH, coat=.3, rough=.36, frame=None, tone=1.25),
    'tl004_gundam_style_mech': dict(MECH, frame=(.1, .42)),
    'tl005_mech_purple_white': dict(MECH, lights=[(48, 90, .42, .38)], frame=(.1, .45)),
    'tl006_wingedmech_black_orange': dict(MECH, lights=[(13, 27, .62, .62)], dark=[(-1.3, 1.3, 8.7, 11)], gold=(11, 28, .3), coat=.35, frame=None, tone=.9),
    'tl007_wingedmech_white_gray': dict(MECH, lights=[(48, 90, .42, .38)], frame=(.1, .45)),
    'v101_f22raptor_multi': dict(JET, tone=.68, tint=(.028, .07, .1), gold_coat=.4, glass=[([(3.45, 3.52), (3.62, 3.42), (3.8, 3.19), (5, 3.045), (6.42, 2.955), (6.52, 3.0), (5.6, 3.56), (5.2, 3.72), (4.5, 3.76), (3.5, 3.62)], 0, .56)], nozzle=(.17, 1.24, -7.45, -6.6, 2.25)),
    'v102_f22raptor_single': dict(JET, tone=.68, tint=(.028, .07, .1), gold_coat=.4, glass=[([(3.42, 3.6), (3.75, 3.34), (5, 3.2), (6.4, 3.03), (6.5, 3.06), (5.6, 3.66), (5.1, 3.82), (4.6, 3.86), (4, 3.83), (3.4, 3.68)], 0, .56)], nozzle=(.08, 1.36, -8.2, -6.72, 2.42)),
    'v103_f35a_multi': dict(JET, glass=[([(2.72, 3.55), (2.86, 3.38), (3.02, 3.2), (3.95, 2.98), (4.42, 2.91), (4.55, 3.64), (4.2, 3.8), (3.6, 3.78), (2.72, 3.62)], 0, .72), ([(4.53, 2.91), (5.35, 2.945), (5.5, 2.985), (5.46, 3.08), (4.66, 3.66)], 0, .72)], nozzle=(0, .72, -6.45, -5.78, 2.5)),
    'v104_f35a_single': dict(JET, tone=.74, glass=[([(2.98, 3.3), (3.22, 2.985), (4.74, 2.68), (4.84, 3.36), (4, 3.46), (2.98, 3.42)], 0, .56), ([(4.8, 2.68), (5.75, 2.68), (5.8, 2.74), (5.05, 3.26), (4.93, 3.34)], 0, .56)], nozzle=(0, .64, -6.7, -5.42, 2.2)),
    'v105_apache_multi': dict(HELI, glass=[([(3.5, 3.52), (4.88, 3.43), (4.77, 2.57), (4.0, 2.62)], .36, .85), ([(5.05, 3.34), (6.15, 2.8), (6.5, 2.42), (6.49, 2.19), (4.98, 2.68)], .4, .85), ([(5.1, 4), (5.56, 4), (5.56, 2.9), (5.1, 2.9)], 0, .25), ([(5.74, 4), (6.2, 4), (6.2, 2.7), (5.74, 2.7)], 0, .25)], panes=(6.1, 6.65, 2.1, 3.1, .5)),
    'v106_apache_single': dict(HELI, glass=[([(2.88, 2.95), (3.83, 2.92), (3.86, 2.19), (3.32, 2.26)], .28, .75), ([(3.93, 2.93), (4.8, 2.54), (5.1, 2.12), (5.1, 1.87), (3.93, 2.3)], .28, .75)], panes=(3.9, 5.2, 1.95, 3.0, .4)),
    'v107_abrams_multi': dict(TANK, track=((2.1, .1, .85), (-3.55, .1, .75))), 'v108_abrams_single': dict(TANK, track=((1.62, .1, 1.05), (-3.5, .1, .75))),
    'tl008_quadruped_white': dict(BEAST), 'tl009_robotic_wolf_white_gold': dict(BEAST, gold=(16, 32, .35), gilt=1.7, lights=[(170, 184, .6, .5)], tone=.92), 'tl010_robotic_beast_blue': dict(BEAST, coat=.2),
    'tl011_robotic_lion_olive': dict(BEAST), 'tl012_robotic_wolf_brown': dict(BEAST, gold=(14, 30, .4), gilt=1.15), 'tl013_robotic_wolf_white_gray': dict(BEAST, coat=.2),
    'tl014_scifi_rifle_long_gray': dict(GUN, lights=[(92, 112, .4, .55)]), 'tl015_scifi_rifle_gray_gold': dict(GUN, gold=(14, 30, .4), gilt=1.4, lights=[(60, 90, .5, .4)]), 'tl016_scifi_rifle_double_barrel': dict(GUN, gold=(14, 30, .4), gilt=1.4, lights=[(55, 90, .5, .4)]),
    'tl017_motorcycle_black_cyan': dict(GUN, name='Bodywork', detail=('finish_ceramic', .12, .3), rough=.2, coat=.25, lights=[(82, 104, .3, .7)], glow=1.5, ink=(.75, .3)),
    'tl018_celestial_wolf_purple': dict(FLESH, name='Fur', rough=.72, tone=.82), 'tl019_werewolf_gray': dict(FLESH, rough=.78, tone=.95), 'tl020_werewolf_black_spiked': dict(FLESH, rough=.68, tone=.8, detail=('bone_pores_cracks', .5, .3)),
    'tl023_assault_rifle_black_ak': dict(GUN), 'tl024_handgun_black': dict(GUN, detail=('finish_phosphate', .05, .5), gold=(14, 30, .4), gilt=1.3),
    **{k: dict(STONE, **q) for k, q in (('tl025_angel_statue_marble', {}), ('tl026_thinker_statue_marble', {}), ('tl027_classical_bust_marble', dict(vein=.7)), ('tl028_roman_emperor_statue_marble', {}), ('tl029_seated_lady_statue_marble', {}))},
    'tl030_zombie_gray_suit': dict(DEAD, detail=('cotton', .14, .5)), 'tl031_zombie_blue_carrying': dict(DEAD, detail=('cotton', .14, .45), tone=.9), 'tl032_zombie_exposed_torso': dict(DEAD, main=1), 'tl033_zombie_hoodie': dict(DEAD, tone=1.15),
    'tl034_spaceship_gray_winged': dict(SHIP), 'tl035_spaceship_dark_gray_multifin': dict(SHIP, even=(.7, .8, .16), frame=(.0, .09)), 'tl036_spaceship_blue_gray_orange': dict(SHIP, lights=[(6, 27, .6, .72)], litz=(-9, 5.), canopy=[(-1.55, .75, 1.2, .4, 0, .6, .5)]), 'tl037_spaceship_dark_gray_flat': dict(SHIP, canopy=[(4.12, 5.55, .5, .42, 0, 1, 1)]), 'tl038_spaceship_red_black': dict(SHIP, lights=[(170, 184, .55, .93), (-4, 6, .55, .93)], coat=.35, rough=.3, canopy=[(.3, 2.75, .9, .42, 0, 1, 1)], gg=.6),
    'tl039_spaceship_bronze_blue_slender': dict(SHIP, gold=(6, 24, .3), frame=None, canopy=[(1.8, 3.25, .8, .25, 0, 1, .3)]), 'tl040_spaceship_black_cyan': dict(SHIP, lights=[(78, 98, .55, .84)], glow=.55, frame=None, coat=.35),
    'tl041_spaceship_black_batwing': dict(SHIP, frame=(.4, .75), rough=.34, coat=.35), 'tl042_spaceship_large_white': dict(SHIP, frame=(.06, .24), delight=.85, tone=.88), 'tl043_spaceship_blue_black': dict(SHIP, frame=None, rough=.3, coat=.35, lights=[(80, 95, .35, .82)], glow=1.8, canopy=[(-1.1, .8, 1.05, .36, 0, .5, 1)]),
    'tl044_spaceship_dark_gray_bulky': dict(SHIP, frame=(.0, .2), tone=.42, rough=.36, coat=.35), 'tl045_scifi_fighter_black_red': dict(SHIP, frame=(.42, .8), coat=.3, lights=[(172, 184, .5, .4), (-4, 7, .5, .4)], canopy=[(-.05, 1.42, .8, .27, 0, 1, .4)]),
    'tl046_fighter_jet_orange_gray': dict(SHIP, frame=None, rough=.36, coat=.12, lights=[(165, 184, .45, .5), (-4, 8, .45, .5)], litz=(-9, -3.2), canopy=[(.1, 2.1, .8, .37, 0, 1, .34)]), 'tl047_fighter_jet_white': dict(SHIP, frame=(.05, .24), delight=.85, tone=.78, coat=.08, lights=[(80, 115, .12, .75)], litz=(-9, -3.0), glow=1.8, canopy=[(.15, 2.0, 1.08, .3, 0, 1, 1)]),
    'tl048_soldier_olive_green': dict(DEAD, name='Uniform and kit', detail=('cotton', .1, .6), rough=.78, wet=0, crease=55, delight=.6, tone=.68, window=[(.09, .3, 1.585, 1.695, .098, 1, 1)], gc=.35, gg=.55), 'tl049_zombie_ragged_tpose': dict(DEAD, detail=('cotton', .12, .55), tone=.82),
    'tl050_supercar_silver': dict(SHIP, name='Coachwork', detail=('finish_ceramic', .25, .05), crease=44, rough=.17, coat=.82, frame=None, delight=.85, tone=1., panels=dict(turn=.2, rounds=16), lights=[(170, 184, .5, .35), (-4, 6, .5, .35)], litz=(-2.7, -2.12), glow=1.6, window=[(-1.05, 1.32, .7, 1.2, .9, .4, .3)], gc=.12, gg=.1, wheel=[(1.475, .36, .265, .375), (-1.555, .36, .265, .375)], wx=.86),
    'tl051_spaceship_blue_white': dict(SHIP, frame=(.05, .26), delight=.85, tone=.85, coat=.15, lights=[(98, 125, .45, .5)], litz=(-9, -3.2), canopy=[(-1.6, 1.8, 1.0, .62, 0, .42, .4)]), 'tl052_spaceship_purple': dict(SHIP, frame=None, rough=.34, coat=.3, lights=[(125, 165, .3, .82)], glow=2., canopy=[(.3, 3.0, .85, .42, 0, .45, 1)]),
    'tl053_energy_swords_blue_pair': dict(BLADE, pick=(0, .6, .8), place=(UPX, 1.25), lights=[(80, 106, .2, .6)], glow=.42), 'tl054_energy_swords_gold_pair': dict(BLADE, pick=(0, .6, .92), place=(UPX, 1.3), lights=[(8, 34, .32, .55)], glow=.95),
    'tl055_plasma_rifle': dict(GUN, frame=(.3, .7), tone=.75, pick=(0, .34, .19), place=(XTOZ, 1.05), lights=[(80, 108, .35, .5)]), 'tl056_energy_sword_blue': dict(BLADE, pick=(0, .55, .56), place=(DOWNX, .72), lights=[(80, 106, .2, .55)], glow=.42), 'tl057_knife_blue_dark_gray': dict(BLADE, frame=(.18, .6), place=(KNIFE, .46), lights=[(80, 106, .3, .6)], glow=1.5, gp=1.6),
    'tl021_assault_rifle_black': dict(GUN), 'tl022_smg_black_blue': dict(GUN)}
def inside(P, poly):
    x, y = P[..., 0], P[..., 1]; q = np.array(poly, float); o = np.zeros(x.shape, bool)
    for a, b in zip(q, np.roll(q, -1, 0)): o ^= ((a[1] > y) != (b[1] > y)) & (x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1] + 1e-12) + a[0])
    return o
def surfaces(mid, s, c):
    """colour, roughness, metal and light of every texel, and where the surface is as smooth as glass"""
    al, fg, pos = c['al'], c['fg'], c['pos']; soft = lambda m, r=1.2: c['blur'](m.astype(np.float32), fg, r) * fg; hsv = cv2.cvtColor(np.clip(c['blur'](c['raw'], fg, 1.5), 0, 1), cv2.COLOR_BGR2HSV); H, S, V = hsv[..., 0] / 2, hsv[..., 1], hsv[..., 2]; sm = c['smooth']; k = s['kind']; X, Y, Z = np.abs(pos[..., 0]), pos[..., 1], pos[..., 2]; zy = np.dstack([Z, Y])
    rough = np.full(V.shape, s.get('rough', .5 if k == 'jet' else .62), np.float32); metal = np.full(V.shape, s.get('coat', 0), np.float32); glow = None; glass = np.zeros_like(V); grey = 1 - sm(.12, .26, S); al = al.copy()
    def put(m, r=None, me=None, gain=None, colour=None):
        nonlocal al, rough, metal
        if r is not None: rough = rough * (1 - m) + r * m
        if me is not None: metal = metal * (1 - m) + me * m
        if gain is not None: al = al * (1 + (gain - 1) * m)[..., None]
        if colour is not None: al = al * (1 - m[..., None]) + np.asarray(colour) * m[..., None]
    rough += .1 * (sm(.1, .6, .6 - V) - .5)
    if k == 'mech':
        if s['frame']: a, b = s['frame']; put(soft(grey * sm(a - .06, a, V) * (1 - sm(b, b + .1, V))), .36, .8, 1.35)            # joints and works: gunmetal
        if s['gold']: a, b, q = s['gold']; put(soft(sm(a - 2, a, H) * (1 - sm(b, b + 3, H)) * sm(q - .06, q + .04, S) * sm(.2, .32, V)), .3, .92, 1.25); w = soft(sm(a - 2, a, H) * (1 - sm(b, b + 3, H)) * sm(q - .06, q + .04, S)); al = al * (1 + (np.array([.72, .98, 1.12]) * s.get('gilt', 1) - 1) * w[..., None] * (s.get('gilt', 1) > 1))
        if 'ink' in s: a, b = s['ink']; g = 1 - sm(.55, .8, V); L = al.mean(2, keepdims=True); al = al + ((al * (1 - a) + L * a) * b - al) * g[..., None]                      # painted reflections of a black body: dark and nearly grey again
        put(soft(1 - sm(.05, .1, V)), .7, .1)                                                                          # vents and gaps
        if s['lights']:
            g = np.zeros_like(V)
            for a, b, p, q in s['lights']: g = np.maximum(g, sm(a - 3, a, H) * (1 - sm(b, b + 3, H)) * sm(p - .08, p + .06, S) * sm(q - .08, q + .1, V))
            if 'litz' in s: g[(Z < s['litz'][0]) | (Z > s['litz'][1])] = 0                                                    # only there (engines), the same colour elsewhere is paint
            for x0, x1, y0, y1 in s.get('dark', []): g[(pos[..., 0] > x0) & (pos[..., 0] < x1) & (Y > y0) & (Y < y1)] = 0
            g = soft(g, .8); glow = np.clip(c['raw'] * g[..., None], 0, 1) ** s.get('gp', 1.15); put(g, .22, 0)
    for z0, z1, y0, xm, v0, v1, sx in s.get('canopy', []): glass = np.maximum(glass, (np.abs((Z - (z0 + z1) / 2) / ((z1 - z0) / 2)) ** 2.4 + (X / xm) ** 2.4 < 1) & (Y > y0) & (c['up'][..., 1] > .08) & (V >= v0) & (V <= v1) & (S <= sx))
    for z0, z1, y0, y1, xm, v1, sx in s.get('window', []): glass = np.maximum(glass, (Z > z0) & (Z < z1) & (Y > y0) & (Y < y1) & (X < xm) & (V <= v1) & (S <= sx))
    if 'canopy' in s or 'window' in s: glass = cv2.morphologyEx(glass.astype(np.float32), cv2.MORPH_OPEN, np.ones((5, 5))); glass = cv2.morphologyEx(glass, cv2.MORPH_CLOSE, np.ones((9, 9))); glass = np.clip(soft(glass, 1.4) * 1.6 - .3, 0, 1); put(glass, .05, s.get('gc', .3), s.get('gg', .4)); glow = glow * (1 - glass)[..., None] if glow is not None else None      # cockpit glass: dark, smooth, keeps a hint of its own colour
    for zc, yc, r0, r1 in s.get('wheel', []): q = np.hypot(Z - zc, Y - yc); out = X > s['wx']; put(soft(out & (q > r0) & (q < r1), 1.5), .82, 0, None, (.022, .022, .022)); put(soft(out & (q <= r0) & (V > .3), 1.), .3, .85)          # tyre, rim
    if 'even' in s: a, b, md = s['even']; L = np.maximum(al.mean(2, keepdims=True), .004); al = (al * (1 - b) + L * b) * (md / L) * (L / md) ** (1 - a)          # a hull the generator painted patch by patch: one paint again, the light and dark kept faint
    if k == 'stone':                                                                                                  # Material Manager's marble (stone.marble), laid on from three sides; of the old picture only a hint of its light and dark
        import os; M = cv2.imread(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'materials', 'marble.webp')).astype(np.float32) / 255; n = M.shape[0]; P = pos / 1.2 * max(1., 1.6 / c['size']); up = np.abs(c['up']) ** 4; up = up / np.maximum(up.sum(2, keepdims=True), 1e-6); t = lambda a, b: cv2.remap(M, ((P[..., a] % 1) * n).astype(np.float32), ((-P[..., b] % 1) * n).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP)
        m = t(2, 1) * up[..., :1] + t(0, 2) * up[..., 1:2] + t(0, 1) * up[..., 2:]; white = np.array([.55, .585, .61], np.float32); m = white * (1 + (m.mean(2, keepdims=True) / .82 - 1) * 1.15 * s['vein']); L = c['blur'](al.mean(2), fg, 1.); L = np.maximum(L, .02); md = np.median(L[fg]); al = np.clip(m * (np.clip(L / md, .25, 1.6) ** .3)[..., None], 0, .9)
        rough = np.full(V.shape, .3, np.float32) + .3 * (1 - c['ao']); metal = np.zeros_like(V); return al.astype(np.float32), np.clip(rough, .04, 1), metal, None, glass
    if s.get('wet'): b = soft(np.maximum(1 - sm(5, 9, H), sm(170, 174, H)) * sm(.42, .6, S) * sm(.12, .25, V)); put(b, .24, 0)            # fresh blood
    if k in ('jet', 'heli'):
        for poly, a, b in s.get('glass', []): glass = np.maximum(glass, inside(zy, poly) & (X >= a) & (X <= b) & (c['up'][..., 1] > -.35))
        if 'panes' in s: a, b, p, q, w = s['panes']; glass = np.maximum(glass, (Z > a) & (Z < b) & (Y > p) & (Y < q) & (X < w) & (V > .42) & (S < .2))
        glass = soft(glass, .9) * (fg > 0); L = np.clip(c['raw'].mean(2) / .6, 0, 1); put(glass, .05, s['gold_coat'], None, np.dstack([L * .5 + .5] * 3) * np.array(s['tint']))
        pink = soft((H > 145) & (H < 173) & (S > .25) & (V > .25), 2.); pink = np.clip(pink * 4, 0, 1)[..., None]; al = al * (1 - pink) + c['blur'](al, (fg & (pink[..., 0] < .02)), 14.) * pink          # stray pink specks of the generator
        low = (Y < (.95 if k == 'jet' else 1.0)); tyre = soft(low & (V < .27) & (S < .3 if k == 'jet' else True) & (Y < .95)); put(tyre * (1 - glass), .86, 0, .8)
        if k == 'jet':
            put(soft(low & (V > .5) & (Y < .8)) * (1 - glass), .34, .55)                                                # wheel hubs and legs
            a, b, z0, z1, y1 = s['nozzle']; n = soft((X > a) & (X < b) & (Z > z0) & (Z < z1) & (Y < y1), 2.); put(n, .38, .9, .95)
        else: put(soft((V < .2) & (Y > 3.55)), .5, .15)                                                                 # blades
    if k == 'tank':
        (z0, y0, a), (z1, y1, b) = s['track']; t = (X > .95) & ((Y < .2) | ((Z > z0) & (Y < (Z - z0) * a + y0)) | ((Z < z1) & (Y < (z1 - Z) * b + y1))); put(soft(t, 2.), .55, .7, .62)
        o = soft((H > 100) & (H < 135) & (S > .3) & (Y > 1.6), 1.5); glass = np.clip(o * 1.4, 0, 1); put(glass, .06, .25, None, (.24, .09, .06))   # coated optics
        put(soft((V < .2) & (S < .16) & (Y > 1.55), 1.5) * (1 - glass), .45, .45)                                                                    # weapons, hinges, openings
    rough = rough + .16 * (1 - c['ao']) * (1 - glass); return np.clip(al, 0, 1), np.clip(rough, .04, 1), np.clip(metal, 0, 1), glow, glass
