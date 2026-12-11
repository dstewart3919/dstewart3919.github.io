"""Energy rifle, second build: flowing hand-modelled surfaces measured off the reference drawing (side view).

Drawing coordinates are pixels of the reference picture (muzzle tip at x 80 on the left, butt at x 1072, barrel axis at
y 230, y down); SPX turns them into metres. The model's barrel runs along +Z with y up and x across, so the drawn side is +X.
Smooth bodies are lofts with superellipse sections:
  zbody  sections across the barrel (shroud, receiver, stock, prongs, plates), outline given as top/bottom tables
  ybody  sections across an upright part (grip, butt, magazine), outline given as front/rear tables
  sweep  a section carried along a drawn path (guard loops, struts, ribs, glow lines)
  zturn / xturn  turned parts about the barrel axis or across it (collars, scope, dial)
They go into the hardware material (mech procedural: worn paint, chipped edges, glow) except the grip wrap (Leather).
Called from build_props.rifle(); head() gives the bone pivots."""
import numpy as np
import build_hypercar as H
from build_hypercar import P
from mech_model import lin, PARTS, Fr, cyl, tube

SPX = 1.054 / 992; Y0R = 0.32; B = 'weapon'
SLATE = lin(0.22, 0.25, 0.30); TEAL = lin(0.18, 0.29, 0.31); GUN = lin(0.17, 0.18, 0.20); DARK = lin(0.09, 0.10, 0.11)
BONE = lin(0.38, 0.31, 0.25); GRIP = lin(0.36, 0.26, 0.19); RUBBER = lin(0.07, 0.07, 0.08)
L_CYAN = np.array([0.15, 0.85, 1.0]); L_ICE = np.array([0.2, 0.72, 1.0]); L_FIRE = np.array([0.5, 0.95, 1.0])
PAINT = dict(wear=0.35); METAL = dict(metal=1.0, wear=0.25); BONEW = dict(wear=0.15)
def LIT(g=0.9): return dict(glow=g, wear=0.0)

def Zp(x): return (576.0 - np.asarray(x, float)) * SPX
def Yp(y): return (230.0 - np.asarray(y, float)) * SPX
def W3(x, y, X=0.0): return np.stack(np.broadcast_arrays(np.asarray(X, float) * SPX, Yp(y), Zp(x)), -1)
def fn(v):
    """A constant, a callable, or a table [(s, value), ...] -> callable of s."""
    if callable(v): return v
    if np.ndim(v) == 0: return lambda s, v=float(v): v
    t = np.asarray(v, float); return P(t[:, 0], t[:, 1])
def se(t, p): return np.sign(t) * np.abs(t) ** (2.0 / p)

def spart(rings, col, wear=0.3, metal=0.0, glow=0.0, bone=B, caps=('fan', 'fan'), closed=False, grp='hard'):
    """Loft through rings; smooth normals on the skin, flat caps. Hardware parts carry the procedural attributes."""
    if grp != 'hard': H.loft(grp, bone, rings, col, caps, closed); return
    H.GROUPS['_tmp'] = []; H.loft('_tmp', bone, rings, col, caps, closed); m = H.GROUPS.pop('_tmp')[0]
    V, T = m['V'], m['T']; f = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); N = np.zeros_like(V)
    for k in range(3): np.add.at(N, T[:, k], f)
    N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12); D = np.zeros((len(V), 4)); D[:, 1] = wear; D[:, 2] = glow; D[:, 3] = metal
    PARTS.append(dict(V=V, N=N, T=T, C=m['C'], D=D, F=np.zeros(len(V)), bone=bone, grp='hard'))

def zbody(x0, x1, top, bot, hw, col, p=3.0, m=32, n=None, xc=0.0, groove=None, rib=None, caps=('fan', 'fan'), **kw):
    top, bot, hw, xcf = fn(top), fn(bot), fn(hw), fn(xc); n = n or max(int(abs(x1 - x0) / 4), 6)
    th = np.linspace(0, 2 * np.pi, m, endpoint=False); c, s = np.cos(th), np.sin(th); rings = []
    for x in np.linspace(x0, x1, n):
        yt, yb, w = float(top(x)), float(bot(x)), float(hw(x)); yc, hh = (yt + yb) / 2, (yb - yt) / 2
        X = w * se(c, p); Y = -hh * se(s, p)
        if groove: yg, band, d = groove; X = X * (1 - d * np.exp(-((yc + Y - yg) / band) ** 4))
        if rib: f = rib(x, yc + Y); X = X * f; Y = Y * f
        rings.append(W3(x, yc + Y, float(xcf(x)) + X))
    spart(rings, col, caps=caps, **kw); return dict(top=top, bot=bot, hw=hw, p=p, groove=groove)
def ybody(y0, y1, front, rear, hw, col, p=3.0, m=32, n=None, xc=0.0, rib=None, **kw):
    front, rear, hw = fn(front), fn(rear), fn(hw); n = n or max(int(abs(y1 - y0) / 4), 6)
    th = np.linspace(0, 2 * np.pi, m, endpoint=False); c, s = np.cos(th), np.sin(th); rings = []
    for y in np.linspace(y0, y1, n):
        xf, xr, w = float(front(y)), float(rear(y)), float(hw(y)); xm, hd = (xf + xr) / 2, (xr - xf) / 2
        D = hd * se(c, p); X = w * se(s, p)
        if rib: f = rib(xm + D, y); D = D * f; X = X * f
        rings.append(W3(xm + D, np.full(m, y), xc + X))
    spart(rings, col, **kw)
def sweep(pts, half, hw, col, p=3.0, m=16, n=None, xc=0.0, **kw):
    """Section (half: in the drawing plane, hw: across) carried along a drawn path; half, hw and xc may be per-point lists;
    xc may also be a callable (x, y) -> X, to sit a strip on a curved surface."""
    pts = np.asarray(pts, float); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]; n = n or (2 if len(pts) == 2 else max(int(d[-1] / 6), 4)); t = np.linspace(0, d[-1], n)
    C = np.stack([P(d, pts[:, k])(t) if len(pts) > 2 else np.interp(t, d, pts[:, k]) for k in range(2)], 1)
    Tg = np.gradient(C, axis=0); Tg /= np.linalg.norm(Tg, axis=1, keepdims=True); Nn = np.stack([-Tg[:, 1], Tg[:, 0]], 1)
    per = lambda v: np.interp(t, d, np.broadcast_to(np.asarray(v, float), (len(pts),)))
    hf, hx = per(half), per(hw); xs = [xc(*C[i]) for i in range(n)] if callable(xc) else per(xc)
    th = np.linspace(0, 2 * np.pi, m, endpoint=False); c, s = np.cos(th), np.sin(th)
    spart([W3(C[i, 0] + Nn[i, 0] * hf[i] * se(c, p), C[i, 1] + Nn[i, 1] * hf[i] * se(c, p), xs[i] + hx[i] * se(s, p)) for i in range(n)], col, **kw)
def zturn(prof, col, yc=230.0, m=28, **kw):
    th = np.linspace(0, 2 * np.pi, m, endpoint=False); spart([W3(x, yc - r * np.sin(th), r * np.cos(th)) for x, r in prof], col, **kw)
def xturn(cx, cy, prof, col, m=28, **kw):
    th = np.linspace(0, 2 * np.pi, m, endpoint=False); spart([W3(cx + r * np.cos(th), cy - r * np.sin(th), np.full(m, X)) for X, r in prof], col, **kw)
def surfx(b, x, y):
    """Half width of a zbody's side surface at drawing point (x, y)."""
    yt, yb, w = float(b['top'](x)), float(b['bot'](x)), float(b['hw'](x)); yc, hh = (yt + yb) / 2, (yb - yt) / 2
    X = w * max(1 - min(abs(y - yc) / hh, 1.0) ** b['p'], 0.0) ** (1 / b['p'])
    if b['groove']: yg, band, dd = b['groove']; X *= 1 - dd * np.exp(-((y - yg) / band) ** 4)
    return X
def on(b, sx, off): return lambda x, y: sx * (surfx(b, x, y) + off)
def stud(x, y, X0, h, r, col, sx, **kw):
    cyl(Fr(B), W3(x, y, sx * (X0 - 0.5)), W3(x, y, sx * (X0 + h)), r * SPX, col, segs=12, bev=0.0, **kw)
def ribs(period, slant, depth, sharp=4):
    """Grooves across a plate: a radial scale that dips every `period` px, leaning by `slant`."""
    return lambda x, y: 1 - depth * np.maximum(0, np.sin(2 * np.pi * (x + slant * (np.asarray(y) - 230)) / period)) ** sharp

def rifle(BP):
    glyphs = lambda *a, **k: BP.glyphs(*a, col=L_CYAN * 0.8, **k); mirror = lambda tab: [(x, 460 - y) for x, y in tab]
    # ---------------------------------------------------------------- muzzle and barrel collars
    mz = zbody(92, 158, [(92, 214), (158, 212)], [(92, 246), (158, 248)], [(92, 13), (158, 15)], SLATE, p=4, n=10, **PAINT)
    for yt, yb in ((213, 223), (237, 247)): zbody(80, 93, yt, yb, 12, SLATE, p=4, n=4, **PAINT)                   # forked front
    zbody(84, 93, 224, 236, 8, DARK, p=4, n=3, **METAL)
    for sx in (1, -1):                                                                                          # lit side slot in a dark frame
        zbody(97, 156, [(97, 223), (150, 223), (156, 231)], [(97, 239), (150, 239), (156, 231)], 1.0, GUN, p=6, n=8, xc=lambda x, sx=sx: sx * (surfx(mz, x, 231) - 0.1), **METAL)
        zbody(101, 152, [(101, 226.5), (142, 226.5), (152, 231)], [(101, 235.5), (142, 235.5), (152, 231)], 1.0, L_CYAN, p=6, n=8, xc=lambda x, sx=sx: sx * (surfx(mz, x, 231) + 1.0), **LIT())
    zturn([(156, 0), (156, 9), (165, 9), (165, 13), (172, 13), (172, 11.5), (176, 11.5), (176, 13), (182, 13), (182, 11.5), (186, 11.5), (186, 13), (197, 13), (197, 10),
           (205, 10), (205, 12.5), (215, 12.5), (215, 10), (230, 10), (230, 15), (245, 15), (245, 11), (262, 11), (262, 0)], GUN, **METAL)
    # ---------------------------------------------------------------- shroud with a recessed channel along each side
    sh = zbody(248, 600, [(248, 204), (258, 198), (300, 197), (360, 196), (450, 194), (540, 190), (600, 186)], [(248, 256), (258, 262), (300, 264), (400, 264), (500, 263), (600, 266)],
               [(248, 15), (270, 17), (400, 18), (600, 21)], SLATE, p=3.5, m=72, n=40, groove=(230, 15, 0.22), **PAINT)
    for sx in (1, -1):
        sf = on(sh, sx, 0.45)
        zbody(262, 356, 228.6, 231.4, 0.9, L_CYAN, p=6, n=12, xc=lambda x, sx=sx: sx * (surfx(sh, x, 230) + 0.5), **LIT())
        for x0 in (288, 302, 316, 330, 344): sweep([(x0 + 9, 221), (x0, 230), (x0 + 9, 239)], 1.1, 0.8, L_CYAN, p=4, m=8, xc=sf, **LIT())
        for x0, x1 in ((365, 395), (466, 497)): zbody(x0, x1, [(x0, 230), (x0 + 5, 226), (x1 - 5, 226), (x1, 230)], [(x0, 230), (x0 + 5, 234), (x1 - 5, 234), (x1, 230)], 1.0, L_CYAN, p=6, n=8, xc=lambda x, sx=sx: sx * (surfx(sh, x, 230) + 0.5), **LIT())
        for k in range(5): sweep([(421 + 6 * k, 217), (421 + 6 * k, 243)], 1.5, 0.8, L_CYAN, p=4, m=8, xc=sf, **LIT(0.8))
        for x in (415, 452): sweep([(x, 214), (x, 246)], 2.2, 1.2, GUN, p=4, m=8, xc=on(sh, sx, 0.6), **METAL)
        stud(458, 230, surfx(sh, 458, 230), 1.2, 4, L_CYAN, sx, **LIT())
        x, y = 247, 230; stud(x, y, surfx(sh, x, y), 1.0, 3.2, L_CYAN, sx, **LIT())                              # diamond lamp at the shroud's front
    # ---------------------------------------------------------------- prongs (claws that open on Fire and Charge)
    up_top = [(147, 198), (158, 193), (175, 189), (192, 186), (200, 183), (207, 184), (215, 187), (240, 189), (270, 192), (300, 195)]
    up_bot = [(147, 200), (160, 206), (185, 211), (220, 213), (260, 213), (300, 212)]; phw = [(147, 1.5), (170, 4), (220, 7), (300, 9)]
    for bone, top, bot in (('prongU', up_top, up_bot), ('prongL', mirror(up_bot), mirror(up_top))):
        pr = zbody(147, 300, top, bot, phw, SLATE, p=2.6, m=24, n=30, bone=bone, **PAINT); up = bone == 'prongU'; Y = (lambda y: y) if up else (lambda y: 460 - y)
        for sx in (1, -1):
            for x in (222, 234, 246): sweep([(x, Y(196)), (x + 8, Y(208))], 1.6, 0.7, DARK, p=4, m=8, xc=on(pr, sx, 0.3), bone=bone, **METAL)
            sweep([(160, Y(204)), (172, Y(207))], 1.0, 0.6, L_CYAN, p=4, m=8, xc=on(pr, sx, 0.3), bone=bone, **LIT())
    # ---------------------------------------------------------------- dorsal fin, bone straps and the lower bone handguard
    fin = zbody(352, 556, [(352, 199), (380, 194), (430, 187), (480, 182), (530, 178), (548, 172), (556, 177)], [(352, 206), (556, 204)], [(352, 6), (450, 10), (556, 6)], GUN, p=3, m=24, n=30, **PAINT)
    guard = zbody(400, 602, [(400, 281), (420, 270), (445, 263), (490, 259), (540, 257), (602, 262)], [(400, 285), (425, 293), (480, 299), (540, 300), (602, 295)],
                  [(400, 3), (420, 14), (450, 21), (602, 23.5)], BONE, p=3.4, m=40, n=50, rib=ribs(11, 0.6, 0.05), **BONEW)
    for sx in (1, -1):
        sweep([(360, 199), (420, 194), (480, 189), (540, 184)], [3, 3.6, 3.6, 2.5], 1.4, BONE, p=3, m=10, xc=on(fin, sx, 0.4), **BONEW)
        for path in ([(462, 193), (495, 210), (522, 231), (550, 250), (585, 266)], [(462, 266), (495, 250), (522, 230), (550, 210), (585, 192)]):
            sweep(path, [3, 6, 6.5, 6, 3.5], 1.8, BONE, p=3, m=12, xc=on(sh, sx, 1.2), **BONEW)
        for x, y in ((433, 281), (575, 268)): stud(x, y, surfx(guard, x, y), 2.0, 3, GUN, sx, **METAL)
    tube(Fr(B), list(W3(*np.array([(300, 262), (310, 276), (330, 290), (360, 291), (385, 281), (398, 268)]).T)), 3 * SPX, GUN, segs=8, n=24, metal=0.6)
    for x, y in ((300, 262), (398, 268)): cyl(Fr(B), W3(x, y - 6), W3(x, y + 3), 4.5 * SPX, GUN, segs=10, bev=0.0, **METAL)
    # ---------------------------------------------------------------- receiver with the energy core
    rc = zbody(560, 805, [(560, 190), (580, 183), (600, 180), (700, 179), (750, 180), (770, 186), (790, 194), (805, 200)], [(560, 266), (580, 276), (600, 283), (650, 286), (700, 287), (740, 283), (770, 280), (805, 276)],
               [(560, 21), (590, 25), (760, 25), (805, 21)], TEAL, p=4, m=40, n=36, **PAINT)
    zbody(568, 580, 192, 268, 24, GUN, p=4, m=32, n=4, **METAL)
    zbody(625, 697, 207, 251, 26.2, np.array([0.08, 0.55, 0.9]), p=5, m=40, n=14, **LIT(0.38))
    for x0 in (615, 695): zbody(x0, x0 + 12, 204, 254, 27.5, GUN, p=5, m=40, n=4, **METAL)
    zbody(632, 742, 172, 182, 10, GUN, p=6, m=24, n=14, **METAL)                                                # scope rail
    for sx in (1, -1):
        for path in ([(661, 229), (650, 220), (633, 213)], [(661, 229), (672, 238), (689, 245)], [(661, 229), (650, 238), (633, 245)], [(661, 229), (672, 220), (689, 213)], [(636, 229), (661, 229), (686, 229)]):
            sweep(path, [1.1, 0.8, 0.4], 0.5, L_FIRE, p=4, m=8, n=8, xc=sx * 26.5, **LIT(0.9))
        stud(661, 229, 26.3, 0.6, 4, L_FIRE, sx, **LIT(1.0))
        sweep([(615, 266), (742, 266)], 7, 0.6, GUN, p=6, m=12, xc=on(rc, sx, 0.1), **METAL)
        glyphs(8, [5, 2, 4, 0, 7, 3, 1, 6][::sx], 12 * SPX, lambda k, gx, gy, sx=sx: W3(624 + 15 * k + sx * (gx - 0.5) * 7.4, 266 + (0.5 - gy) * 11, sx * (surfx(rc, 624 + 15 * k, 266) + 1.0)), side_x=True)
        zbody(760, 798, [(760, 246), (765, 241), (793, 241), (798, 246)], [(760, 246), (765, 251), (793, 251), (798, 246)], 1.2, GUN, p=4, n=8, xc=lambda x, sx=sx: sx * (surfx(rc, x, 246) + 0.6), **METAL)
        for x in (768, 776, 784, 792): sweep([(x, 186), (x + 6, 198)], 1.4, 0.6, DARK, p=4, m=8, xc=on(rc, sx, 0.2), **METAL)
    stud(765, 265, surfx(rc, 765, 265), 6, 6, GUN, 1, **METAL); sweep([(765, 265), (792, 261)], 2.5, 2, GUN, p=4, m=10, xc=surfx(rc, 765, 265) + 4, **METAL)   # charging handle
    cyl(Fr(B), W3(798, 197), W3(820, 181), 6 * SPX, GUN, segs=14, bev=0.0, **METAL); cyl(Fr(B), W3(820, 181), W3(825, 177), 5.5 * SPX, L_CYAN, segs=14, bev=0.0, **LIT(0.8))
    # ---------------------------------------------------------------- magazine (its own bone for Reload)
    ybody(278, 332, [(278, 600), (332, 597)], [(278, 690), (332, 684)], [(278, 17), (332, 16)], GUN, p=5, m=32, bone='mag', **dict(metal=0.6, wear=0.3))
    ybody(330, 338, 595, 687, 18, TEAL, p=5, m=32, n=3, bone='mag', **PAINT)
    for sx in (1, -1):
        for y in (300, 314): sweep([(608, y), (676, y)], 1.3, 0.5, DARK, p=6, m=8, xc=sx * 16.8, bone='mag', **METAL)
    # ---------------------------------------------------------------- trigger group and grip
    sweep([(700, 284), (706, 300), (716, 311), (740, 313), (758, 308), (766, 296), (769, 285)], 5, 9, TEAL, p=3, m=20, **PAINT)
    sweep([(703, 288), (706, 320), (710, 350), (716, 374), (730, 386), (760, 389), (790, 386), (806, 378)], [9, 8, 7.5, 7, 6.5, 6.5, 6.5, 7], 10, TEAL, p=3, m=20, **PAINT)
    sweep([(744, 283), (746, 293), (748, 302), (744, 309)], [2.2, 2.6, 2.4, 1.5], 2.2, GUN, p=3, m=12, **METAL)
    rib_g = ribs(9, -0.5, 0.05, 6)
    ybody(282, 378, [(282, 772), (330, 782), (378, 800)], [(282, 815), (320, 830), (378, 852)], [(282, 15), (330, 16), (378, 15)], GRIP, p=3, m=40, n=32, grp='leather', rib=lambda x, y: rib_g(y, x))
    sweep([(770, 286), (776, 310), (786, 340), (800, 378)], 5, 16.5, TEAL, p=4, m=20, **PAINT)
    ybody(374, 392, [(374, 798), (392, 806)], [(374, 856), (392, 852)], 16.5, TEAL, p=4, m=32, n=4, **PAINT)
    # ---------------------------------------------------------------- stock: body, bone straps, cheek pad, butt, strut
    st = zbody(800, 1012, [(800, 201), (840, 205), (870, 207), (900, 205), (940, 203), (1012, 203)], [(800, 276), (830, 268), (870, 266), (930, 268), (1012, 268)],
               [(800, 21), (860, 18), (1012, 17)], TEAL, p=4, m=36, n=30, **PAINT)
    zbody(803, 902, [(803, 203), (840, 206), (902, 207)], [(803, 224), (840, 222), (902, 218)], [(803, 22), (902, 19)], BONE, p=3.2, m=32, n=26, rib=ribs(7, 0.35, 0.05), **BONEW)
    zbody(832, 902, [(832, 250), (902, 252)], [(832, 270), (902, 270)], [(832, 19.5), (902, 18.5)], BONE, p=3, m=32, n=18, rib=ribs(7, -0.35, 0.05), **BONEW)
    zbody(898, 1016, [(898, 203), (908, 196), (1000, 195), (1016, 199)], [(898, 206), (1016, 214)], [(898, 15), (910, 19.5), (1016, 19.5)], BONE, p=3, m=32, n=30, **BONEW)
    ybody(195, 346, [(195, 1008), (240, 1010), (270, 1022), (300, 1030), (346, 1040)], [(195, 1066), (240, 1068), (300, 1072), (346, 1068)], 18, TEAL, p=4, m=36, n=20, **PAINT)
    ybody(198, 344, [(198, 1060), (344, 1062)], [(198, 1072), (270, 1075), (344, 1071)], 19, RUBBER, p=4, m=16, n=56, rib=lambda x, y: 1 - 0.05 * np.maximum(0, np.sin(2 * np.pi * y / 8)) ** 4, wear=0.0)
    sweep([(905, 268), (940, 276), (980, 300), (1010, 322), (1040, 340)], [6, 5, 5, 5, 6], 15, TEAL, p=3.5, m=24, n=16, **PAINT)
    for sx in (1, -1):
        glyphs(3, [7, 1, 4][::sx], 10 * SPX, lambda k, gx, gy, sx=sx: W3(882 + 11 * k + sx * (gx - 0.5) * 6, 242 + (0.5 - gy) * 9, sx * (surfx(st, 882 + 11 * k, 242) + 0.8)), side_x=True)
        glyphs(5, [2, 0, 6, 3, 5][::sx], 10 * SPX, lambda k, gx, gy, sx=sx: W3(955 + 11 * k + sx * (gx - 0.5) * 6, 250 + (0.5 - gy) * 9, sx * (surfx(st, 955 + 11 * k, 250) + 0.8)), side_x=True)
        for k in range(4): sweep([(1027 + 5 * k, 288), (1035 + 5 * k, 262)], 1.3, 0.6, L_CYAN, p=4, m=8, xc=sx * 18.6, **LIT(0.85))
    # ---------------------------------------------------------------- scope: crystal objective under a bone cap, tube, dial, eyepiece
    zbody(589, 650, [(589, 140), (596, 128), (615, 122), (640, 121), (650, 128)], [(589, 149), (598, 157), (640, 158), (650, 154)], [(589, 5), (600, 11), (620, 13), (645, 13), (650, 10)], np.array([0.55, 0.85, 1.0]), p=2.2, m=32, n=16, grp='glass')       # scope lens: glass with a glow map
    zbody(586, 705, [(586, 121), (600, 116), (640, 116), (670, 122), (705, 134)], [(586, 127), (600, 123), (640, 123), (670, 130), (705, 140)], [(586, 9), (600, 15.5), (645, 15.5), (705, 11)], BONE, p=2.6, m=28, n=26, **BONEW)
    zbody(592, 648, 155, 161, 13, BONE, p=3, m=24, n=10, **BONEW)
    zturn([(648, 0), (648, 12), (660, 12), (660, 9.5), (752, 9.5), (752, 13), (760, 16), (770, 18), (772, 18.8), (776, 18.8), (778, 18), (783, 18), (785, 18.8), (788, 18.8), (791, 14), (791, 0)], GUN, yc=147, m=32, **METAL)
    xturn(712, 147, [(0, 15), (9, 15), (17, 15), (20, 13), (22, 10), (22, 0)], GUN, **METAL); xturn(712, 147, [(0, 12), (-12, 12), (-14, 9), (-14, 0)], GUN, **METAL)
    ybody(112, 128, 703, 721, 9, GUN, p=2, m=24, n=5, **METAL); ybody(108, 113, 705, 719, 7, GUN, p=2, m=24, n=3, **METAL)
    for x0, x1 in ((652, 648), (717, 720)):
        sweep([(x0, 152), ((x0 + x1) / 2, 165), (x1, 178)], 5, 6, GUN, p=4, m=16, **METAL)
        for sx in (1, -1): stud(x0, 157, 6, 2.5, 4.5, GUN, sx, **METAL)
    tube(Fr(B), list(W3(*np.array([(632, 175, 6), (628, 160, 7), (640, 141, 8)]).T)), 2 * SPX, DARK, segs=6, n=12, metal=0.3)
    tube(Fr(B), list(W3(*np.array([(745, 177, 7), (752, 166, 8), (760, 160, 7)]).T)), 2 * SPX, DARK, segs=6, n=10, metal=0.3)
    # ---------------------------------------------------------------- muzzle flash, parked inside the receiver until Fire moves it out
    cyl(Fr('flash'), (0, 0, -0.205), (0, 0, -0.09), 0.022, L_FIRE, r2=0.003, segs=16, bev=0.0, **LIT(1.0)); cyl(Fr('flash'), (0, 0, -0.205), (0, 0, -0.17), 0.01, L_FIRE, r2=0.022, segs=16, bev=0.0, **LIT(1.0))
    for a, r in zip(np.radians([0, 90, 180, 270]), (0.018, 0.045, 0.018, 0.045)):          # spikes kept inside the receiver while parked
        tip = np.array([r * np.cos(a), r * np.sin(a), -0.13]); cyl(Fr('flash'), (0, 0, -0.195), tip, 0.006, L_CYAN, r2=0.0008, segs=6, bev=0.0, **LIT(1.0))
    for p in PARTS: p['V'][:, 1] += Y0R; p.setdefault('grp', 'hard')
    for g in H.GROUPS.values():
        for m in g: m['V'][:, 1] += Y0R
    return None

def head():
    """Bone pivots: root, weapon (in the hand), magazine, upper and lower prong roots, flash."""
    return np.array([[0, 0, 0], [0, Y0R - 0.02, -0.2], [0, Y0R + Yp(283), Zp(645)], [0, Y0R + Yp(205), Zp(290)], [0, Y0R + Yp(255), Zp(290)], [0, Y0R, -0.15]], float)
