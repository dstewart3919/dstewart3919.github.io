"""Hawk-type raptor, wings spread: top-down and bottom-up views drawn feather by feather as SVG, rendered to PNG in Chrome.
Right wing is built in coordinates relative to the body axis and mirrored for the left. White background for masking.
   python3 draw_bird.py"""
import numpy as np
from scipy.interpolate import PchipInterpolator
from playwright.sync_api import sync_playwright

W, H, CX, OY = 1600, 1000, 800, 30
rng = np.random.default_rng(7)
HEIGHT = None              # set to dict(lo=..., hi=...) grey levels to draw the relief (height) version instead of the colours
def A(p): return np.array(p, float)
def lerp(a, b, f): return A(a) + (A(b) - A(a)) * f
def sstep(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def curve(pts):
    pts = A(pts); s = np.linspace(0, 1, len(pts)); fx = PchipInterpolator(s, pts[:, 0]); fy = PchipInterpolator(s, pts[:, 1]); return lambda f: A([fx(f), fy(f)])
def xy(p): return f'{CX + p[0]:.1f},{OY + p[1]:.1f}'
def smooth_path(pts):
    """Closed Catmull-Rom curve through pts as cubic Beziers."""
    P = A(pts); n = len(P); d = f'M{xy(P[0])}'
    for i in range(n):
        p0, p1, p2, p3 = P[i - 1], P[i], P[(i + 1) % n], P[(i + 2) % n]; c1 = p1 + (p2 - p0) / 6; c2 = p2 - (p3 - p1) / 6; d += f' C{xy(c1)} {xy(c2)} {xy(p2)}'
    return d + 'Z'

class Svg:
    def __init__(s): s.defs = []; s.n = 0
    def grad(s, a, b, stops):
        s.n += 1; i = f'g{s.n}'; a = A(a) + [CX, OY]; b = A(b) + [CX, OY]
        s.defs.append(f'<linearGradient id="{i}" gradientUnits="userSpaceOnUse" x1="{a[0]:.1f}" y1="{a[1]:.1f}" x2="{b[0]:.1f}" y2="{b[1]:.1f}">'
                      + ''.join(f'<stop offset="{o:.3f}" stop-color="{c}"/>' for o, c in stops) + '</linearGradient>')
        return f'url(#{i})'

def feather(sv, b, t, w, stops, kind='flight', asym=(1.0, 1.0), bend=0.0, emarg=0.0, bars=0, bar_col='#000', bar_op=0.35, shaft=None, edge=None, spots=None, n=28):
    """One feather from base b to tip t; asym = (trailing vane, leading vane) width factors. Returns SVG elements."""
    b = A(b); t = A(t); d = t - b; L = np.linalg.norm(d); u = d / L; nr = A([-u[1], u[0]]); s = np.linspace(0, 1, n)
    C = b + np.outer(s, d) + np.outer(bend * L * np.sin(np.pi * s), nr)
    if kind == 'flight': hw = w * np.minimum(1, s / 0.1) ** 0.5 * np.clip(1 - s ** 5, 0, 1) ** 0.45 * (1 - emarg * sstep(0.45, 0.75, s))
    else: hw = w * np.minimum(1, s / 0.25) ** 0.6 * np.clip(1 - s ** 2.2, 0, 1) ** 0.55
    Pa = C + nr * (hw * asym[0])[:, None]; Pb = C - nr * (hw * asym[1])[:, None]; poly = np.vstack([Pa, Pb[::-1]])
    if HEIGHT:                                                  # relief: raised along the shaft, falling to the vane edges, a groove round the outline
        m_ = n // 2; g0, g1 = HEIGHT['lo'], HEIGHT['hi']; fill = sv.grad(Pa[m_], Pb[m_], [(0, g0), (0.5 - 0.5 * (asym[0] - asym[1]) / (asym[0] + asym[1]), g1), (1, g0)])
        out = [f'<path d="M{" L".join(xy(p) for p in poly)}Z" fill="{fill}" stroke="#000" stroke-width="1.1" stroke-opacity="0.55"/>']; bars = 0; shaft = '#ffffff'
    else:
        out = [f'<path d="M{" L".join(xy(p) for p in poly)}Z" fill="{sv.grad(b, t, stops)}"' + (f' stroke="{edge}" stroke-width="0.9" stroke-opacity="0.55"' if edge else '') + '/>']
    if L > 24:                                                  # barbs: fine lines from the shaft out to the vane edge, raked toward the tip
        rake = 0.9 if kind == 'flight' else 0.6; segs = []
        for sd, aw in ((1, asym[0]), (-1, asym[1])):
            for sk in np.arange(0.06, 0.97, 3.2 / L):
                i = int(sk * (n - 1)); j = min(n - 1, int((sk + rake * hw[i] * aw / L) * (n - 1)))
                if hw[i] < 1.5: continue
                p0 = C[i] + nr * sd * hw[i] * aw * 0.12; p1 = C[j] + nr * sd * hw[j] * aw * 0.96 if hw[j] > 0.5 else C[j]; segs.append(f'M{xy(p0)} L{xy(p1)}')
        if segs:
            out.append(f'<path d="{" ".join(segs[0::2])}" stroke="#000" stroke-opacity="{0.22 if HEIGHT else 0.045}" stroke-width="0.6" fill="none"/>')
            out.append(f'<path d="{" ".join(segs[1::2])}" stroke="#fff" stroke-opacity="{0.0 if HEIGHT else 0.03}" stroke-width="0.5" fill="none"/>')
    for k in range(bars):
        sk = 0.12 + 0.8 * (k + 0.5) / bars; i = int(sk * (n - 1)); p0 = Pa[i] * 0.08 + C[i] * 0.92 + nr * hw[i] * asym[0] * 0.85; p1 = C[i] - nr * hw[i] * asym[1] * 0.9 + u * L * 0.018
        out.append(f'<path d="M{xy(p0)} Q{xy(C[i] - u * L * 0.012)} {xy(p1)}" stroke="{bar_col}" stroke-opacity="{bar_op}" stroke-width="{max(L * 0.016, 1.4):.1f}" fill="none" stroke-linecap="round"/>')
    if spots:
        col, k = spots
        for _ in range(k):
            sk = rng.uniform(0.45, 0.85); i = int(sk * (n - 1)); off = rng.uniform(-0.5, 0.5) * hw[i]; p = C[i] + nr * off
            if not HEIGHT: out.append(f'<ellipse cx="{CX + p[0]:.1f}" cy="{OY + p[1]:.1f}" rx="{max(hw[i] * 0.22, 1.2):.1f}" ry="{max(L * 0.07, 2):.1f}" transform="rotate({np.degrees(np.arctan2(u[1], u[0])) - 90:.1f} {CX + p[0]:.1f} {OY + p[1]:.1f})" fill="{col}" fill-opacity="0.75"/>')
    if shaft:
        if HEIGHT: shaft = '#ffffff'
        out.append(f'<path d="M{" L".join(xy(p) for p in C[:int(n * 0.9)])}" stroke="{shaft}" stroke-width="{max(L * 0.008, 0.8):.1f}" stroke-opacity="0.8" fill="none"/>')
    return out

# ------------------------------------------------------------------ wing layout (right wing, x out from the body axis, y back)
PRIM_TIP = curve([(468, 548), (556, 562), (634, 540), (696, 496), (736, 442), (754, 386)])
def prim(j):  f = j / 9; return lerp((428, 352), (566, 334), f), PRIM_TIP(f)
def sec(i):   f = i / 11; b = lerp((78, 366), (432, 354), f); return b, b + A([6 + 14 * f, 158 + 22 * np.sin(np.pi * (0.15 + 0.85 * f)) - 8 * f])
TAIL = [(np.radians(a), 252 - 14 * abs(a) / 36) for a in np.linspace(-36, 36, 12)]

def wing(sv, P, top):
    """Return the right wing's SVG elements (drawn bottom layer first)."""
    E = []; fl = []
    order_p = range(9, -1, -1) if top else range(10); order_s = range(11, -1, -1) if top else range(12)
    for j in order_p:                                                                            # primaries
        b, t = prim(j); fj = j / 9
        st = [(0, P['prim'][0]), (0.75, P['prim'][1]), (0.8, P['ptip']), (1, P['ptip'])]
        fl += feather(sv, b, t, 19 - 3 * fj, st, asym=(1.25, 0.55), bend=-0.02 - 0.02 * fj, emarg=(0.3 + 0.15 * (j - 5) / 4) if j >= 5 else 0.0, bars=7, bar_col=P['pbar'], bar_op=P['bar_op'], shaft=P['shaft'], edge=P['edge'])
    for i in order_s:                                                                            # secondaries
        b, t = sec(i)
        st = [(0, P['sec'][0]), (0.82, P['sec'][1]), (0.9, P['stip']), (1, P['stip'])]
        fl += feather(sv, b, t, 18.5, st, asym=(1.2, 0.7), bend=0.015, bars=6, bar_col=P['sbar'], bar_op=P['bar_op'], shaft=P['shaft'], edge=P['edge'])
    E.append(('flight', fl)); cv = []
    lead = [(40, 318), (150, 296), (300, 286), (420, 284), (470, 290), (530, 304), (585, 326), (600, 345), (560, 352), (440, 362), (300, 372), (150, 378), (60, 380)]
    cv.append(f'<path d="{smooth_path(lead)}" fill="{P["band"]}"/>')
    for i in (range(12) if top else range(11, -1, -1)):                                         # greater coverts
        f = i / 11; b = lerp((84, 350), (436, 338), f)
        cv += feather(sv, b, b + A([8 + 6 * f, 92 - 6 * f]), 17, [(0, P['cov'][0]), (0.8, P['cov'][1]), (1, P['fringe'])], 'covert', bend=0.02, edge=P['edge'], spots=P.get('spots_g'))
    for j in range(8):                                                                           # primary coverts
        f = j / 7; b, t = prim(min(9, round(j * 9 / 7))); b = lerp((440, 334), (566, 326), f)
        cv += feather(sv, b, b + (t - b) * 0.36, 15, [(0, P['cov'][0]), (0.8, P['cov'][1]), (1, P['fringe'])], 'covert', bend=-0.03, edge=P['edge'])
    for i in range(12):                                                                          # median coverts
        f = i / 11; b = lerp((84, 330), (432, 318), f)
        cv += feather(sv, b, b + A([6, 58 - 6 * f]), 14.5, [(0, P['cov'][0]), (0.75, P['cov'][1]), (1, P['fringe'])], 'covert', edge=P['edge'], spots=P.get('spots'))
    for r in range(3):                                                                           # lesser coverts, three rows toward the leading edge
        for i in range(14 + r):
            f = i / (13 + r); b = lerp((70, 312 - 9 * r), (470 + 25 * r, 300 - 7 * r), f) + A([rng.uniform(-3, 3), rng.uniform(-2, 2)])
            cv += feather(sv, b, b + A([4, 34 - 5 * r]), 12 - r, [(0, P['cov'][0]), (0.7, P['cov'][1]), (1, P['fringe'])], 'covert', edge=P['edge'], spots=P.get('spots'))
    for k in range(3):                                                                           # alula at the wrist
        b = A([452 + 6 * k, 300 + 2 * k]); cv += feather(sv, b, b + A([78 - 10 * k, 6 + 3 * k]), 9, [(0, P['cov'][0]), (1, P['alula'])], 'flight', asym=(1.2, 0.6), edge=P['edge'])
    E.append(('coverts', cv)); ex = []
    if top:
        for k in range(6):                                                                       # scapulars over the wing root
            b = A([34 + 7 * k, 326 + 18 * k]); ex += feather(sv, b, b + A([24 + 7 * k, 96 + 4 * k]), 17, [(0, P['back'][0]), (0.8, P['back'][1]), (1, P['fringe'])], 'covert', edge=P['edge'])
    else:
        ex.append(f'<path d="{smooth_path([(120, 303), (250, 292), (390, 288), (440, 294), (452, 305), (380, 302), (250, 307), (130, 314)])}" fill="{P["patagial"]}" fill-opacity="0.85"/>')
        ex.append(f'<path d="{smooth_path([(432, 300), (470, 300), (492, 318), (478, 346), (450, 352), (436, 330)])}" fill="{P["carpal"]}" fill-opacity="0.9"/>')
    E.append(('extra', ex)); return E

def body(sv, P, top):
    E = []
    for k in (list(range(6)) + list(range(11, 5, -1))) if top else (list(range(5, -1, -1)) + list(range(6, 12))):   # tail, central feathers last on top
        a, L = TAIL[k]; b = A([np.sin(a) * 26, 540]); t = b + L * A([np.sin(a), np.cos(a)])
        st = [(0, P['tail'][0]), (0.78, P['tail'][1]), (0.82, P['tband']), (0.9, P['tband']), (0.93, P['tail'][1]), (0.96, P['ttip']), (1, P['ttip'])]
        E += feather(sv, b, t, 24, st, asym=(1.0, 1.0), bars=P['tbars'], bar_col=P['tband'], bar_op=0.25, shaft=P['shaft'], edge=P['edge'])
    torso = [(0, 262), (34, 272), (66, 300), (82, 350), (84, 410), (72, 470), (52, 528), (30, 572), (0, 584), (-30, 572), (-52, 528), (-72, 470), (-84, 410), (-82, 350), (-66, 300), (-34, 272)]
    sv.defs.append(f'<clipPath id="torso"><path d="{smooth_path(torso)}"/></clipPath>')
    E.append(f'<path d="{smooth_path(torso)}" fill="{sv.grad((-80, 0), (80, 0), [(0, P["body"][1]), (0.5, P["body"][0]), (1, P["body"][1])])}"/>')
    sc = []
    for r, y in enumerate(np.arange(282, 590, 15)):                                            # small body feathers in staggered rows
        for x in np.arange(-90 + 9 * (r % 2), 92, 19):
            b = A([x + rng.uniform(-2, 2), y]); sc += feather(sv, b, b + A([rng.uniform(-2, 2), 26]), 10.5, [(0, P['body'][0]), (0.7, P['scale'][0]), (1, P['scale'][1])], 'covert', edge=P['edge'])
            if not top and 420 < y < 500 and rng.random() < 0.7:
                sc.append(f'<ellipse cx="{CX + x:.1f}" cy="{OY + y + 14:.1f}" rx="2.6" ry="7" fill="{P["streak"]}" fill-opacity="0.8"/>')
    E.append(f'<g clip-path="url(#torso)">{"".join(sc)}</g>')
    if top:
        for k in range(5):                                                                       # uppertail coverts
            x = (k - 2) * 15; b = A([x, 548]); E += feather(sv, b, b + A([x * 0.3, 46]), 14, [(0, P['back'][0]), (0.8, P['back'][1]), (1, P['fringe'])], 'covert', edge=P['edge'])
    else:
        for sx in (1, -1):                                                                       # feathered thighs and feet tucked under the tail base
            E.append(f'<path d="{smooth_path([(sx * 18, 480), (sx * 50, 492), (sx * 52, 540), (sx * 34, 566), (sx * 16, 548)])}" fill="{P["thigh"]}"/>')
            for k in range(4): E.append(f'<path d="M{xy((sx * 20, 500 + 14 * k))} q{sx * 14},4 {sx * 28},0" stroke="{P["streak"]}" stroke-opacity="0.35" stroke-width="2" fill="none"/>')
            fx, fy = sx * 24, 584
            E.append(f'<ellipse cx="{CX + fx:.1f}" cy="{OY + fy:.1f}" rx="13" ry="20" fill="{P["foot"]}" stroke="#9a6d1c" stroke-width="1.2"/>')
            for dx, dy in ((-8, 18), (0, 21), (8, 18)): E.append(f'<path d="M{xy((fx + dx, fy + dy - 4))} q{dx * 0.2:.1f},7 {-sx * 3},9" stroke="#151210" stroke-width="3.2" fill="none" stroke-linecap="round"/>')
    head = [(0, 196), (22, 202), (38, 222), (44, 252), (40, 282), (24, 300), (0, 306), (-24, 300), (-40, 282), (-44, 252), (-38, 222), (-22, 202)]
    E.append(f'<path d="{smooth_path(head)}" fill="{sv.grad((0, 196), (0, 306), [(0, P["head"][0]), (1, P["head"][1])])}"/>')
    if top:
        for k in range(9):
            x = rng.uniform(-26, 26); y = rng.uniform(214, 290); E.append(f'<path d="M{xy((x, y))} l{rng.uniform(-2, 2):.1f},10" stroke="#2a1b12" stroke-opacity="0.5" stroke-width="2.2" stroke-linecap="round"/>')
        for sx in (1, -1):
            E.append(f'<path d="M{xy((sx * 30, 226))} Q{xy((sx * 44, 236))} {xy((sx * 40, 252))}" stroke="#3a2618" stroke-width="5" fill="none" stroke-linecap="round"/>')   # brow ridge
            E.append(f'<ellipse cx="{CX + sx * 41:.1f}" cy="{OY + 240:.1f}" rx="4" ry="8" fill="#c9962e"/><ellipse cx="{CX + sx * 42:.1f}" cy="{OY + 240:.1f}" rx="2.2" ry="4.5" fill="#120d0a"/>')
        E.append(f'<path d="{smooth_path([(0, 168), (6, 176), (10, 190), (12, 204), (0, 210), (-12, 204), (-10, 190), (-6, 176)])}" fill="{sv.grad((0, 168), (0, 210), [(0, "#202022"), (0.55, "#5d5d63"), (1, "#8d8c92")])}"/>')
        E.append(f'<path d="{smooth_path([(0, 199), (13, 203), (14, 214), (0, 216), (-14, 214), (-13, 203)])}" fill="#e2b13c"/>')    # cere
    else:
        E.append(f'<path d="{smooth_path([(0, 222), (26, 240), (30, 280), (0, 300), (-30, 280), (-26, 240)])}" fill="{P["throat"]}" fill-opacity="0.9"/>')
        E.append(f'<path d="{smooth_path([(0, 170), (6, 176), (10, 190), (11, 206), (0, 214), (-11, 206), (-10, 190), (-6, 176)])}" fill="{sv.grad((0, 170), (0, 214), [(0, "#1c1c1e"), (0.5, "#56565c"), (1, "#a49c8e")])}"/>')
        E.append(f'<path d="M{xy((-12, 207))} Q{xy((0, 218))} {xy((12, 207))}" stroke="#e2b13c" stroke-width="3" fill="none"/>')   # gape
    return E

TOP = dict(prim=('#2b2119', '#3a2b20'), ptip='#1c1510', sec=('#46331f', '#4f3a27'), stip='#2a1f17', pbar='#120d09', sbar='#1d140d', bar_op=0.35, shaft='#8c7660', edge='#1a120c',
           cov=('#4f3725', '#6d4d33'), fringe='#b08a60', alula='#3a2a1e', band='#4f3725', back=('#4a3221', '#644530'), body=('#5a3e29', '#3f2a1b'), scale=('#6a4a31', '#a3815b'),
           tail=('#a24f29', '#bd6a3c'), tband='#2b1d14', ttip='#efe4d2', tbars=0, head=('#6b4a31', '#4a3220'))
BOT = dict(prim=('#efe9df', '#dbd2c5'), ptip='#2f251d', sec=('#f1ebe2', '#e0d7cb'), stip='#5b4b3e', pbar='#6d5c4c', sbar='#7a6858', bar_op=0.45, shaft='#fbf8f3', edge='#9d8f80',
           cov=('#f3eadb', '#eadcc4'), fringe='#f6efe3', alula='#e8dcc8', band='#efe4d0', patagial='#4a3322', carpal='#3d2a1c', spots=('#7a5434', 2), spots_g=('#8a6a4c', 1),
           body=('#f4ecdc', '#e3d3ba'), scale=('#efe3cf', '#f7f0e4'), streak='#6b4a30', thigh='#efe2cc', foot='#e7b33a', throat='#f5eee2',
           tail=('#efe2d4', '#e6d2c2'), tband='#5a4030', ttip='#f4eee6', tbars=0, head=('#e9dcc6', '#d9c6a8'))

def render(P, top):
    sv = Svg(); layers = []
    W1 = wing(sv, P, top); B1 = body(sv, P, top); tail = B1[:12 * 3]; rest = B1
    shadow = '<filter id="sh" x="-5%" y="-5%" width="110%" height="110%"><feDropShadow dx="0" dy="1.5" stdDeviation="1.6" flood-color="#000" flood-opacity="0.28"/></filter>'
    mir = f'translate({2 * CX},0) scale(-1,1)'
    for name, els in W1:
        g = ''.join(els); flt = ' filter="url(#sh)"' if name == 'coverts' else ''
        layers.append(f'<g{flt}>{g}</g><g transform="{mir}"{flt}>{g}</g>')
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}"><defs>{shadow}{"".join(sv.defs)}</defs>'
           f'<rect width="{W}" height="{H}" fill="#ffffff"/>' + ''.join(layers) + f'<g filter="url(#sh)">{"".join(rest)}</g></svg>')
    return svg

GREY = lambda P: {k: (tuple('#7a7a7a' for _ in v) if isinstance(v, tuple) and isinstance(v[0], str) else ('#7a7a7a' if isinstance(v, str) else v)) for k, v in P.items()}
if __name__ == '__main__':
    out = {}
    for name, P, top in (('Hawk top view', TOP, True), ('Hawk bottom view', BOT, False)):
        rng = np.random.default_rng(7); HEIGHT = None; svg = render(P, top); open(f'/home/claude/bird/{name}.svg', 'w').write(svg); out[name] = svg
        rng = np.random.default_rng(7); HEIGHT = dict(lo='#3a3a3a', hi='#9a9a9a'); HP = dict(GREY(P), bar_op=0.0, spots=P.get('spots'), spots_g=P.get('spots_g')); out[name + ' height'] = render(HP, top); HEIGHT = None
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox']); pg = b.new_page(viewport={'width': W, 'height': H}, device_scale_factor=2)
        for name, svg in out.items():
            pg.set_content(f'<html><body style="margin:0">{svg}</body></html>'); pg.wait_for_timeout(300); pg.screenshot(path=f'/home/claude/bird/{name}.png')
        b.close()
    print('ok')
