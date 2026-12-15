"""Hand-made part layouts (sheet pixel coordinates measured on a grid) for sheets where the automatic terraced hull is not enough.
parts_NN(c) returns the part list for sheet NN; cfg_NN holds its settings. Units: sheet pixels; lat = lateral range in side-view pixels."""
import numpy as np, cv2
import core, vec
from vec import BW
box = lambda x0, y0, x1, y1: [[(x0, y0), (x1, y0), (x1, y1), (x0, y1)]]

def tint(c, region):
    x0, y0, x1, y1 = region; px = c.img[y0:y1, x0:x1][c.side[y0:y1, x0:x1] > 0]
    rgb = np.median(px, 0)[::-1] / 255.0; return (core.srgb_lin(rgb) / 0.84).clip(0, 1).tolist()

def bright_mask(img, thr=4):
    lab, bg = BW.bgfit(img); b = ((lab[..., 0] - bg[..., 0]) > thr).astype(np.uint8); return cv2.morphologyEx(b, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
def fix_side_56(img, side):
    reg = np.zeros_like(side); reg[430:665, 100:300] = 1; return (side | (bright_mask(img) & reg)).astype(np.uint8)

WING_PLAN = [(490, -42), (528, -70), (612, -70), (650, -50), (650, 50), (612, 70), (528, 70), (490, 42)]   # the side plates taper front and back in the top view
cfg_55 = dict(park=(420, 395), muzzle_y=421, grip=(262, 560), tcen=147, metal=0.08, rough=0.6)
cfg_56 = dict(fix_side=[fix_side_56], park=(640, 375), muzzle_y=381, grip=(215, 560), metal=0.08, rough=0.55)

def parts_55(c):
    sh = c.shape; sil = c.sil; P = []
    po = lambda reg, **kw: vec.part_outline(sil, reg, sh, **kw)
    # stock: tan polymer block with a real through-slot
    P.append(dict(name='stock', type='extrude', polys=po(box(40, 380, 208, 556)), lat=(-43, 43), bev=0.0008, bev_seg=2,
                  cuts=[dict(rect=(112, 419, 176, 440), lat=(-60, 60))], tint=tint(c, (90, 460, 180, 520))))
    P.append(dict(name='buffer_tube', type='extrude', polys=po(box(206, 380, 242, 460)), lat=(-40, 40), bev=0.0006, tint=tint(c, (208, 395, 238, 440))))
    # black upper receiver with serrations (slanted slots) and the ejection slot
    cuts = [dict(rect=(352, 391, 406, 405), lat=(30, 44))]
    for k in range(6): xs = 262 + 14.5 * k; cuts.append(dict(rect=(xs, 389, xs + 4.5, 421), lat=(30, 44), rot=-20))
    P.append(dict(name='upper', type='extrude', polys=po(box(240, 368, 640, 442)), lat=(-36, 36), cuts=cuts, bev=0.0006, tint=tint(c, (300, 380, 440, 425))))
    P.append(dict(name='rear_sight', type='extrude', polys=po(box(244, 344, 326, 372)), lat=(-13, 13), bev=0.0004, tint=tint(c, (250, 352, 320, 368))))
    P.append(dict(name='wings', type='extrude', polys=po(box(497, 370, 645, 455)), lat=(34, 70), bev=0.0008, plan=WING_PLAN, tint=tint(c, (520, 380, 620, 410))))
    P.append(dict(name='wings_l', type='extrude', polys=po(box(497, 370, 645, 455)), lat=(-70, -34), bev=0.0008, plan=WING_PLAN, tint=tint(c, (520, 380, 620, 410))))
    P.append(dict(name='lower', type='extrude', polys=po(box(236, 436, 520, 536), sub=box(419, 468, 447, 514)), lat=(-34, 34), bev=0.0006, tint=tint(c, (260, 450, 330, 480))))
    P.append(dict(name='trigger', type='extrude', polys=po(box(419, 468, 447, 514), open_px=1), lat=(-4, 4), bev=0.0004, tint=tint(c, (425, 480, 440, 500))))
    P.append(dict(name='pistol_grip', type='extrude', polys=po(box(176, 534, 350, 662)), lat=(-28, 28), bev=0.0008, tint=tint(c, (230, 560, 290, 610))))
    hg_cuts = []
    for (x0, x1) in ((660, 686), (694, 716), (727, 747)): hg_cuts += [dict(rect=(x0, 388, x1, 401), lat=(26, 60)), dict(rect=(x0, 440, x1, 453), lat=(26, 60))]
    for (x0, x1) in ((612, 642), (660, 686), (694, 716), (727, 747), (751, 761)): hg_cuts.append(dict(rect=(x0, 413, x1, 428), lat=(26, 60)))
    P.append(dict(name='handguard', type='extrude', polys=po(box(640, 366, 786, 482)), lat=(-52, 52), cuts=hg_cuts, bev=0.0006, tint=tint(c, (650, 385, 780, 470))))
    P.append(dict(name='front_sight', type='extrude', polys=po(box(738, 346, 770, 374)), lat=(-6, 6), bev=0.0004, tint=tint(c, (742, 355, 764, 372))))
    P.append(dict(name='foregrip', type='extrude', polys=po(box(572, 446, 656, 610)), lat=(-22, 22), bev=0.0008, tint=tint(c, (590, 500, 640, 590))))
    mc = [dict(rect=(xc - 7, 414 - 7 + dy, xc + 7, 414 + 7 + dy), lat=(-40, 40)) for xc in (812, 835, 857) for dy in (0,)]
    mc += [dict(rect=(xc - 6, 436 - 5, xc + 6, 436 + 5), lat=(-40, 40)) for xc in (812, 835, 857)]
    P.append(dict(name='muzzle_brake', type='cyl', x0=785, x1=876, y=421, rl=28, rz=26, bore=dict(r=13, depth=60), cuts=mc, bev=0.0006, segs=64, tex='metal', tint=[max(v, 0.16) for v in tint(c, (790, 400, 870, 440))]))
    return P


def parts_56(c):
    sh = c.shape; sil = c.sil; P = []
    po = lambda reg, **kw: vec.part_outline(sil, reg, sh, **kw)
    # slide: flat-sided block, serrations (slanted slots) and the ejection port cut into both sides
    cuts = [dict(rect=(362, 356, 448, 384), lat=(28, 40))]
    for k in range(9): xs = 176 + 8.6 * k; cuts.append(dict(rect=(xs, 362, xs + 2.6, 402), lat=(32.6, 40), rot=-16))
    P.append(dict(name='slide', type='extrude', polys=po(box(100, 347, 851, 403)), lat=(-34, 34), cuts=cuts, bev=0.0005, tint=tint(c, (400, 355, 800, 400))))
    P.append(dict(name='muzzle', type='cyl', x0=849, x1=880, y=381, rl=30, rz=26, bore=dict(r=11, depth=28), bev=0.0005, segs=64, tex='metal', tint=tint(c, (860, 360, 876, 400))))
    P.append(dict(name='rear_sight', type='extrude', polys=po(box(120, 296, 250, 349)), lat=(-9, 9), bev=0.0004, tint=tint(c, (140, 322, 180, 345))))
    P.append(dict(name='front_sight', type='extrude', polys=po(box(790, 296, 858, 349)), lat=(-3.5, 3.5), bev=0.0004, tint=tint(c, (830, 336, 852, 348))))
    P.append(dict(name='dust_cover', type='extrude', polys=po(box(325, 402, 760, 430)), lat=(-26, 26), bev=0.0005, tint=tint(c, (450, 405, 740, 425))))
    P.append(dict(name='grip_frame', type='extrude', polys=po(box(100, 402, 332, 700), open_px=3), lat=(-22, 22), bev=0.0005, tint=tint(c, (160, 405, 330, 432))))
    g = po(box(322, 425, 450, 503)); hole = [(331 + 107 * (0.5 + 0.5 * np.cos(t)) , 430 + 62 * (0.5 + 0.5 * np.sin(t))) for t in np.linspace(0, 2 * np.pi, 48, endpoint=False)]
    # rounded-rect hole (superellipse) for the trigger guard opening
    t_ = np.linspace(0, 2 * np.pi, 64, endpoint=False); hole = [(384.5 + 53.5 * np.sign(np.cos(a)) * abs(np.cos(a)) ** 0.5, 461 + 31 * np.sign(np.sin(a)) * abs(np.sin(a)) ** 0.6) for a in t_]
    g[0]['holes'] = [np.array(hole)]; P.append(dict(name='trigger_guard', type='extrude', polys=g[:1], lat=(-11, 11), bev=0.0004, tint=tint(c, (330, 480, 440, 497))))
    trig = [(347, 430), (362, 430), (364, 448), (370, 465), (383, 484), (381, 487), (372, 486), (360, 476), (352, 460), (348, 445)]
    P.append(dict(name='trigger', type='extrude', polys=[dict(outer=np.array(trig, float), holes=[])], lat=(-4, 4), bev=0.0004, tint=tint(c, (348, 435, 380, 485))))
    # ivory grip panels (one per side): outline from the bright mask
    br = bright_mask(c.img); reg = np.zeros_like(br); reg[425:660, 112:305] = 1; pm = cv2.morphologyEx((br & reg), cv2.MORPH_CLOSE, np.ones((11, 11), np.uint8))
    n_, lb_, st_, _ = cv2.connectedComponentsWithStats(pm, 8); k = 1 + int(np.argmax(st_[1:, 4])); pm = (lb_ == k).astype(np.uint8)
    pc = [q for q in vec.contours(vec.big_mask(pm), eps=1.2)][0]; pc['holes'] = []
    for sd in (1, -1): P.append(dict(name='panel_%s' % ('r' if sd > 0 else 'l'), type='extrude', polys=[pc], lat=(22, 29) if sd > 0 else (-29, -22), bev=0.0007, bev_seg=3, tint=tint(c, (150, 470, 220, 520))))
    P.append(dict(name='baseplate', type='extrude', polys=po(box(140, 618, 290, 652), open_px=3), lat=(-27, 27), bev=0.0006, tint=tint(c, (170, 622, 260, 640))))
    return P
