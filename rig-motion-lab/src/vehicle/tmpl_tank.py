"""Tank / tracked-vehicle template. Measurements from the sheet:
  side view: barrel (thin run at the front end: height, radius, muzzle brake, where it meets the turret), deck line (rear-hull top),
             turret outline (above the deck), hull outline (below it), track band (ground .. track top), road wheels (Hough circles);
  front view: belly height (gap under the hull between the tracks), track width, turret and hull cross-sections;  top view: plan outline.
Parts: hull = side x plan x front prisms (exact booleans) minus the track channels; turret = side x front x plan prisms above the deck, sitting on a
recessed turret ring; tracks = the side-view band extruded across the track width and hollowed on the outside so the lathed road wheels sit inside;
barrel = lathe with muzzle brake and an open bore. Everything is bevelled (angle-limited, harden normals) with weighted normals."""
import numpy as np, cv2
import tmpl as TM

def column_runs(col):
    idx = np.nonzero(col)[0]
    if not len(idx): return []
    br = np.nonzero(np.diff(idx) > 1)[0]; st = np.r_[idx[0], idx[br + 1]]; en = np.r_[idx[br], idx[-1]]; return list(zip(st, en))

def find_barrel(S, x0, x1, step):
    """walk from the front end inwards following the thin segment; returns (cols, rows (a, b) per col, centre row, radius px) or None"""
    start = x0 if step > 0 else x1; tip = []
    for c in range(start + 2 * step, start + 14 * step, step):
        r = column_runs(S[:, c])
        if len(r) != 1: continue
        tip.append(r[0])
    if len(tip) < 4: return None
    vc = np.median([(a + b) / 2 for a, b in tip]); rp = np.median([(b - a + 1) / 2 for a, b in tip])
    cols, segs = [], []; bad = 0; c = start
    while x0 <= c <= x1:
        rr = [r for r in column_runs(S[:, c]) if r[0] - 1 <= vc <= r[1] + 1]
        if rr and (rr[0][1] - rr[0][0] + 1) <= 2.9 * rp + 1: cols.append(c); segs.append(rr[0]); bad = 0
        else:
            bad += 1
            if bad > 2: break
        c += step
    return cols, segs, vc, rp

def parts(sh, spec):
    r = sh.reg; V = sh.v['side']; S = V['m'].copy(); x0, x1, y0, y1 = V['x0'], V['x1'], V['y0'], V['y1']; step = 1 if r.fl else -1
    meas = {}
    # ---- barrel
    br = find_barrel(S, x0, x1, step); barrel = None
    if br and len(br[0]) * r.spx > spec.get('barrel_min', 0.12) * r.L:
        cols, segs, vc, rp = br; rads = np.array([(b - a + 1) / 2 for a, b in segs]); 
        for c, (a, b) in zip(cols, segs): S[max(a - 1, 0):b + 2, c] = 0
        S = cv2.morphologyEx(S, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
        z_m, _ = sh.side_m(cols[0], vc); z_b, yb = sh.side_m(cols[-1], vc); rad = float(np.median(rads)) * r.spx
        nb = max(len(rads) // 8, 2); brake = rads[:nb].max() * r.spx if rads[:nb].max() > 1.25 * np.median(rads) else None
        pix = np.concatenate([sh.img[a:b + 1, c] for c, (a, b) in zip(cols, segs)]); barrel = dict(z_m=z_m, z_b=z_b, y=yb, r=rad, brake=brake, brake_len=nb * r.spx, color=np.median(pix, 0)); meas.update(barrel_len=abs(z_m - z_b), barrel_r=rad)
    ys_, xs_ = np.nonzero(S); x0, x1 = xs_.min(), xs_.max()
    # ---- deck line: median top of the rear 15 % of the hull
    tops = np.array([np.nonzero(S[:, c])[0].min() if S[:, c].any() else y1 for c in range(x0, x1 + 1)])
    wr = S[:, x0:x1 + 1].sum(1); deck_v = int(np.nonzero(wr > spec.get('deck_frac', 0.7) * wr.max())[0].min()) + spec.get('deck_px', 0)      # first row (from the top) as long as the hull
    _, deck = sh.side_m(0, deck_v); deck = spec.get('deck', deck); deck_v = int(round(sh.side_row(deck))); meas['deck'] = deck
    # ---- front view: belly and track width
    F = sh.v['front']; Fm = F['m']; fxc = int((F['x0'] + F['x1']) / 2); col = np.nonzero(Fm[F['y0']:F['y1'] + 1, fxc - 2:fxc + 3].any(1))[0]
    belly = (F['y1'] - (col.max() + F['y0'])) * r.sf if len(col) else 0.0
    Htot = r.H; belly = float(np.clip(spec.get('belly', belly), 0.06 * Htot, 0.3 * Htot)); meas['belly'] = belly
    row = int(round(sh.front_row(belly * 0.5))); runs = column_runs(Fm[row, F['x0']:F['x1'] + 1]); W = r.Wt
    tw = (runs[0][1] - runs[0][0] + 1) * r.sf if len(runs) >= 2 else 0.22 * W
    tw = float(np.clip(spec.get('track_w', tw), 0.12 * W, 0.32 * W)); meas['track_w'] = tw
    # ---- road wheels -> track height
    wspec = dict(spec, wheels=True, _img=sh.img, wheel_same=True); wheels = TM.VB.find_wheels(r, wspec)
    wheels = [w for w in wheels if w[1] < 0.35 * Htot]
    if wheels: rw = float(np.median([w[2] for w in wheels])); ht = float(np.median([w[1] + w[2] for w in wheels])) + 0.3 * rw
    else: rw = 0.1 * Htot; ht = 0.3 * Htot
    ht = float(np.clip(spec.get('track_h', ht), 0.18 * Htot, min(0.42 * Htot, deck - 0.05))); meas.update(track_h=ht, wheels=len(wheels), wheel_r=rw)
    xo = W / 2; xi = xo - tw; L = r.L; bev = spec.get('bevel', 0.0028 * L)
    # ---- outlines
    side_fn = lambda u, v: sh.side_m(u, v); top_fn = lambda u, v: sh.top_m(u, v); front_fn = lambda u, v: sh.front_m(u, v)
    top_poly = TM.outline(sh.v['top']['m'], top_fn, spec.get('eps_plan', 2.0), 5)
    Sh = S.copy(); Sh[:deck_v] = 0; hull_side = TM.outline(Sh, side_fn, spec.get('eps_side', 1.5), 5)
    St = S.copy(); St[deck_v - 1:] = 0; turret_side = TM.outline(St, side_fn, spec.get('eps_side', 1.5), 5) if St.sum() > 50 else None
    fr_deck = int(round(sh.front_row(deck)))
    Fh = Fm.copy(); Fh[:fr_deck - 2] = 0; front_hull = TM.outline(Fh, front_fn, spec.get('eps_front', 3.0), 11)
    Ft = Fm.copy(); Ft[fr_deck + 2:] = 0; front_tur = TM.outline(Ft, front_fn, spec.get('eps_front', 3.0), 9)
    # procedural track loop: ground run, raised idler/sprocket ends, top run at the track height (convex hull of the end wheels and ground contact)
    def extent(y):
        row = int(round(sh.side_row(y))); cs = np.nonzero(S[row])[0]
        if not len(cs): return None
        za, _ = sh.side_m(cs.min(), row); zb, _ = sh.side_m(cs.max(), row); return min(za, zb), max(za, zb)
    e_mid = extent(0.55 * ht) or (-r.L / 2, r.L / 2); e_low = extent(0.06 * ht) or e_mid
    re = 0.42 * ht; tt = max(spec.get('track_t', 0.11) * ht, 0.04)
    def loop(z0, z1, g0, g1, rad, yc, inset=0.0):
        pts = []
        for zc in (z0 + rad, z1 - rad):
            for a_ in np.linspace(0, 2 * np.pi, 28, endpoint=False): pts.append((zc + (rad - inset) * np.cos(a_), yc + (rad - inset) * np.sin(a_)))
        pts += [(g0 + inset, inset), (g1 - inset, inset)]
        hpts = cv2.convexHull(np.array(pts, np.float32))[:, 0, :]; return [(float(p[0]), float(p[1])) for p in hpts]
    ycen = ht - re
    track_side = loop(e_mid[0], e_mid[1], e_low[0], e_low[1], re, ycen); inner = loop(e_mid[0], e_mid[1], e_low[0], e_low[1], re, ycen, tt)
    ar = 0.5 * sum(track_side[i][0] * track_side[(i + 1) % len(track_side)][1] - track_side[(i + 1) % len(track_side)][0] * track_side[i][1] for i in range(len(track_side)))
    if ar < 0: track_side = track_side[::-1]; inner = inner[::-1]
    zin0, zin1 = e_mid[0] + re, e_mid[1] - re
    wheels = [(z, tt + 0.97 * min(rw, ycen - tt + 0.02), min(rw, ycen - tt + 0.02) * 0.97) for z, y, _ in wheels if zin0 - 0.2 * rw < z < zin1 + 0.2 * rw]
    wheels += [(e_mid[0] + re, ycen, re - tt - 0.02), (e_mid[1] - re, ycen, re - tt - 0.02)]       # idler and sprocket
    meas.update(track_len=e_mid[1] - e_mid[0], track_t=tt)
    parts, meshes = [], {}
    BIG = 4 * L
    hull = dict(name='hull', base=TM.prism(hull_side, 'zy', -xo, xo), ops=[{'op': 'intersect', 'shape': TM.prism(top_poly, 'zx', -1, Htot + 1)},
                {'op': 'intersect', 'shape': TM.prism(front_hull, 'xy', -BIG, BIG)},
                {'op': 'difference', 'shape': TM.box_xy(xi - 0.01, -1, xo + 1, ht, -BIG, BIG)}, {'op': 'difference', 'shape': TM.box_xy(-xo - 1, -1, -xi + 0.01, ht, -BIG, BIG)},
                {'op': 'difference', 'shape': TM.box_xy(-BIG, -1, BIG, belly, -BIG, BIG)}],
                bevel=dict(w=bev, seg=2, angle=30), slot='MAT_V01_hull_paint', paint='project', tile=spec.get('tile', False))
    parts.append(hull)
    if turret_side and front_tur:
        tz = [p[0] for p in turret_side]; tzc = (min(tz) + max(tz)) / 2; ring_y = deck + spec.get('ring_gap', 0.022) * Htot
        St2 = St.copy(); St2[int(round(sh.side_row(ring_y))):] = 0; ts2 = TM.outline(St2, side_fn, spec.get('eps_side', 1.5), 5) or turret_side
        tur = dict(name='turret', base=TM.prism(ts2, 'zy', -xo, xo), ops=[{'op': 'intersect', 'shape': TM.prism(front_tur, 'xy', -BIG, BIG)}, {'op': 'intersect', 'shape': TM.prism(top_poly, 'zx', -1, Htot + 1)}],
                   bevel=dict(w=bev, seg=2, angle=30), slot='MAT_V01_hull_paint', paint='project', tile=spec.get('tile', False))
        parts.append(tur)
        txs = [p[0] for p in front_tur]; rr = 0.36 * min(max(txs) - min(txs), max(tz) - min(tz))
        Vr, Fr = TM.lathe_z([(deck - 0.02, rr), (ring_y + 0.02, rr)], 40); Vr = np.stack([Vr[:, 0], Vr[:, 2], Vr[:, 1] + tzc], 1)   # axis Z -> Y
        meshes['ring'] = (Vr, Fr); parts.append(dict(name='turret_ring', base={'type': 'mesh', 'key': 'ring'}, slot='MAT_V06_dark_trim', paint='flat', smooth=40, color=np.median(sh.img[sh.v['top']['m'] > 0], 0) * 0.45))
        meas['turret_z'] = tzc
    for sx, nm in ((1, 'track_l'), (-1, 'track_r')):
        lo, hi = (xi, xo) if sx > 0 else (-xo, -xi); ilo, ihi = (xi + 0.2 * tw, xo + 1) if sx > 0 else (-xo - 1, -xi - 0.2 * tw)
        ops = [{'op': 'difference', 'shape': TM.prism(inner, 'zy', ilo, ihi)}] if inner else []
        parts.append(dict(name=nm, base=TM.prism(track_side, 'zy', lo, hi), ops=ops, bevel=dict(w=bev * 0.6, seg=1, angle=35), slot='MAT_V04_rubber_track', paint='project', side_absx_min=xo - 0.2 * tw,
                          thr=dict(top=0.99, under=0.7, front=0.6, back=0.6), color=np.median(sh.img[int(sh.side_row(0.05 * ht)):int(sh.side_row(0.0)), x0:x1 + 1].reshape(-1, 3), 0) * 0.8))
    for i, (z, y, rwh) in enumerate(wheels):
        for sx in (1, -1):
            a, b = (xi + 0.22 * tw, xo - 0.12 * tw) if sx > 0 else (-xi - 0.22 * tw, -xo + 0.12 * tw); w = b - a
            rings = [(a, 0.93 * rwh), (a + 0.15 * w, rwh), (b - 0.15 * w, rwh), (b, 0.93 * rwh), (b, 0.5 * rwh), (b - 0.12 * w, 0.4 * rwh), (b - 0.12 * w, 0.22 * rwh), (b + 0.08 * w, 0.18 * rwh)]
            Vw, Fw = TM.lathe_z(rings, 32); Vw = np.stack([Vw[:, 2], Vw[:, 1] + y, Vw[:, 0] + z], 1); k = 'w%d_%d' % (i, sx > 0); meshes[k] = (Vw, Fw)
            parts.append(dict(name='wheel%d%s' % (i, 'L' if sx > 0 else 'R'), base={'type': 'mesh', 'key': k}, slot='MAT_V01_hull_paint', paint='project', smooth=35,
                              thr=dict(top=0.99, under=0.99, front=0.99, back=0.99, side=0.8)))
    # track links: a pad every pitch along the outer loop (real geometry, so the track reads as a track from any angle)
    pitch = spec.get('link_pitch', 0.022 * L); pl = 0.55 * pitch; pt = 0.35 * tt; Vg = []; Fg = []
    poly = np.array(track_side); seg = np.roll(poly, -1, 0) - poly; sl = np.linalg.norm(seg, axis=1); per = sl.sum(); cum = np.r_[0, np.cumsum(sl)]
    for d in np.arange(0, per, pitch):
        i = min(np.searchsorted(cum, d, 'right') - 1, len(poly) - 1); f = (d - cum[i]) / max(sl[i], 1e-9); p0 = poly[i] + f * seg[i]; tg = seg[i] / max(sl[i], 1e-9); nr = np.array([tg[1], -tg[0]])
        for sx in (1, -1):
            a, b = (xi + 0.02 * tw, xo - 0.02 * tw) if sx > 0 else (-xo + 0.02 * tw, -xi - 0.02 * tw); base = len(Vg)
            for xx in (a, b):
                for (u, w) in ((-pl / 2, -0.01), (pl / 2, -0.01), (pl / 2, pt), (-pl / 2, pt)):
                    q = p0 + tg * u + nr * w; Vg.append((xx, q[1], q[0]))
            Fg += [(base, base + 1, base + 2, base + 3), (base + 7, base + 6, base + 5, base + 4), (base, base + 4, base + 5, base + 1), (base + 1, base + 5, base + 6, base + 2), (base + 2, base + 6, base + 7, base + 3), (base + 3, base + 7, base + 4, base)]
    meshes['links'] = (np.array(Vg, float), np.array(Fg, int))
    parts.append(dict(name='track_links', base={'type': 'mesh', 'key': 'links'}, slot='MAT_V04_rubber_track', paint='flat', color=np.median(sh.img[int(sh.side_row(0.05 * ht)):int(sh.side_row(0.0)), x0:x1 + 1].reshape(-1, 3), 0) * 0.6))
    if barrel:
        zb, zm, rb = barrel['z_b'], barrel['z_m'], barrel['r']; sg = 1 if zm > zb else -1; zb = zb - sg * 0.15 * abs(zm - zb)       # run back into the mantlet
        rings = [(zb, rb * 1.15), (zb + sg * 0.08 * abs(zm - zb), rb * 1.15), (zb + sg * 0.1 * abs(zm - zb), rb)]
        if barrel['brake']:
            bl = barrel['brake_len']; rings += [(zm - sg * bl, rb), (zm - sg * bl, barrel['brake']), (zm, barrel['brake'])]
        else: rings += [(zm - sg * 0.04 * abs(zm - zb), rb * 1.06), (zm, rb * 1.06)]
        rings += [(zm, rb * 0.55), (zm - sg * 3 * rb, rb * 0.55)]
        if sg < 0: rings = rings
        Vb, Fb = TM.lathe_z(rings, 32, 0.0, barrel['y']); meshes['barrel'] = (Vb, Fb)
        parts.append(dict(name='barrel', base={'type': 'mesh', 'key': 'barrel'}, slot='MAT_V01_hull_paint', paint='flat', smooth=40, color=barrel['color']))
    return parts, meshes, meas

def refine(sh, spec, parts, P, P3, view_of, UV, atlas, slots, meas):
    names = [p['name'] for p in parts]
    if 'barrel' in names:
        bi = names.index('barrel'); sel = P == bi; c = P3[sel].mean(1)
        rad = np.hypot(c[:, 0], c[:, 1] - np.median(c[:, 1])); inner = rad < 0.6 * meas.get('barrel_r', 0.1) * 1.0
        s2 = np.nonzero(sel)[0]; slots[s2[inner]] = 'MAT_V06_dark_trim'
