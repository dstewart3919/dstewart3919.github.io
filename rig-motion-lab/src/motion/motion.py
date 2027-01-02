"""Motion for everything that walks upright: clips of the test figure (X Bot) solved onto another two-legged rig.

  src = Source()                         the test figure and its 19 clips
  b = Body(m)                            m: an Anim (src/review/animate.py) with hips, spine, arms, thigh/shin/foot; finds the bones by their names
  b.take(src, 'Walk', name='Walk', style=HEAVY)        makes the clip

How a clip is carried over (not by copying joint turns, which is what broke knees and let feet slide):
  trunk  every turn away from the rest pose is copied in world space, scaled by the style
  arms   each bone has a frame: its own direction and its hinge. The source's frame at each moment is given to the target, so an arm that hangs, or is half raised, in the rest pose lands right
  legs   solved backwards from the feet: where the ankle is (scaled by leg length, kept at the body's own stance width), then the knee, always on the side the source's knee points to, which is the front.
         A knee cannot turn over, whatever the rest pose looks like: a mech whose legs rest dead straight, or a hair past straight, is no special case.
  feet   a foot that stands in the source stands here: one place for the whole contact (or an even glide at the clip's ground speed), sole on the floor by the real lowest point of the mesh
  rest   wings, tails, cables follow the trunk late and damped (Body.trail)
Checks: check.py."""
import sys, os; H_ = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [os.path.join(H_, '..', 'review'), os.path.join(H_, '..', 'tripo'), os.path.join(H_, '..')]
import numpy as np, retarget as R
from animate import Anim, unit, _thin
from scipy.ndimage import gaussian_filter1d
ROOT = os.path.abspath(os.path.join(H_, '..', '..')); mul, inv, rot, arc = R.qmul, R.qinv, R.qrot, R.arc
Y, Z = np.array([0, 1., 0]), np.array([0, 0, 1.])
def nq(q): return q / np.linalg.norm(q, axis=-1, keepdims=True)
def part(q, k):
    """k times a turn (shortest way)"""
    q = nq(np.where(q[..., 3:] < 0, -q, q)); a = np.arccos(np.clip(q[..., 3:], -1, 1)); s = np.sin(a); f = np.where(s > 1e-6, np.sin(a * k) / np.maximum(s, 1e-9), k); return nq(np.concatenate([q[..., :3] * f, np.cos(a * k)], -1))
def slerp(a, b, k): b = np.where((a * b).sum(-1, keepdims=True) < 0, -b, b); return nq(mul(part(mul(b, inv(a)), k), a))
def turn(axis, deg): h = np.radians(np.asarray(deg, float)) / 2; h = np.atleast_1d(h); return np.concatenate([np.sin(h)[:, None] * unit(axis), np.cos(h)[:, None]], 1)
def mat2q(M):
    """rotation matrices n x 3 x 3 -> xyzw"""
    from scipy.spatial.transform import Rotation; return Rotation.from_matrix(M).as_quat()
def frame(d, h):
    """frames from a direction and a hinge (made square to it)"""
    d = unit(d); h = unit(h - (h * d).sum(-1, keepdims=True) * d); return np.stack([d, h, np.cross(d, h)], -1)
def fixsign(q): f = np.cumprod(np.r_[1, np.where((q[1:] * q[:-1]).sum(1) < 0, -1, 1)]); return q * f[:, None]
def smooth(x, s, loop): return gaussian_filter1d(x, s, axis=0, mode='wrap' if loop else 'nearest') if s > 0 else x

class Clip: pass
class Source:
    """a rig with clips, read as world motion: turns away from rest (D), places (P), per named part"""
    NAMES = dict(hips='Hips', spine='Spine1', chest='Spine2', neck='Neck', head='Head', **{f'{a}.{s}': S + b for s, S in (('L', 'Left'), ('R', 'Right')) for a, b in (('arm', 'Arm'), ('fore', 'ForeArm'), ('hand', 'Hand'), ('grip', 'HandMiddle1'), ('thigh', 'UpLeg'), ('shin', 'Leg'), ('foot', 'Foot'), ('toe', 'ToeBase'))})
    def __init__(g, path=None, prefix='mixamorig:'):
        g.J, g.B = R.load_glb(path or os.path.join(ROOT, 'xbot.js')); g.R = R.Rig(g.J, g.B); g.W0, g.P0, g.S0 = g.R.world_rest(); g.n = {k: g.R.byname[prefix + v] for k, v in g.NAMES.items() if prefix + v in g.R.byname}; g.memo = {}; g.rest = {k: g.P0[i] for k, i in g.n.items()}; g.floor = 0.
    def names(g): return [a['name'] for a in g.J['animations']]
    def clip(g, name, fps=60):
        if (name, fps) in g.memo: return g.memo[name, fps]
        a = next(a for a in g.J['animations'] if a['name'] == name); T = {}
        for c in a['channels']: s = a['samplers'][c['sampler']]; T[c['target']['node'], c['target']['path']] = (R.accessor(g.J, g.B, s['input']), R.accessor(g.J, g.B, s['output']).astype(float))
        o = Clip(); o.name = name; o.ex = a.get('extras') or {}; o.dur = max(float(t.max()) for t, _ in T.values()); o.t = np.linspace(0, o.dur, max(2, int(round(o.dur * fps)) + 1)); n = len(o.t); W, P = {}, {}; S = g.R
        for i in S.order:
            r = R.slerp_track(*T[i, 'rotation'], o.t) if (i, 'rotation') in T else np.tile(S.rest_r[i], (n, 1)); x = R.slerp_track(*T[i, 'translation'], o.t) if (i, 'translation') in T else np.tile(S.rest_t[i], (n, 1))
            if i in S.parent: p = S.parent[i]; W[i] = mul(W[p], r); P[i] = P[p] + rot(W[p], x * g.S0[p])
            else: W[i], P[i] = r, x * S.rest_s[i]
        o.P = {k: P[i] for k, i in g.n.items()}; o.D = {k: fixsign(nq(mul(W[i], np.tile(inv(g.W0[i]), (n, 1))))) for k, i in g.n.items()}; o.loop = bool(o.ex.get('loop', True)) and np.abs(o.P['hips'][0] - o.P['hips'][-1]).max() < .03; g.memo[name, fps] = o; return o

class Style:
    """how a body of some kind carries the same movement"""
    def __init__(g, tempo=1., hips=1., trunk=1., head=1., swing=1., wide=0., stance=0., bob=1., sink=0., lift=1., stride=1., lean=0., weight=0., fore=0., elbow=0., asym=None, calm=0., plant=False, cross=1., own=0., pitch=1., posture=1., tilt=0.): g.__dict__.update({k: v for k, v in locals().items() if k != 'g'})
    def but(g, **k): d = dict(g.__dict__); d.update(k); return Style(**d)
HUMAN = Style()
# tempo: seconds are this much longer; hips, trunk, head, swing: share of the source's turns; wide: arms held off the body (degrees); stance: share of the body's own sideways stance (0: feet under the hips);
# sink: deeper knees (share of leg length); weight: how far the body settles after each footfall; lean: forward (degrees); fore: arms brought forward (degrees); calm: smoothing (seconds); cross: how far the feet step in under the body, as the test figure does (1) or stay on their own line (0); own: share of the body's own arm pose kept (armour, a hunch); posture: share of the test figure's mean bearing (a body already sculpted bent takes less); tilt: chest to one side, head more so (degrees); pitch: share of the foot's roll (big flat feet roll less); plant: both feet keep their first spot, in the air too (a jump on the spot)
HEAVY = Style(tempo=1.75, hips=.75, trunk=.7, head=.6, swing=.75, wide=9., stance=.10, bob=.8, sink=.02, stride=.92, weight=.012, calm=.03)
ROBOT = Style(tempo=1.06, hips=.8, trunk=.8, head=.8, swing=.9, wide=3.)
UNDEAD = Style(tempo=1.5, hips=1.25, trunk=1.3, head=1.2, swing=.55, lift=.55, stride=.62, lean=10., sink=.02, asym='R')

class Body:
    ALT = dict(hips=['hips'], spine=['spine2', 'spine'], spine0=['spine1'], chest=['chest', 'spine3', 'spine1'], neck=['neck'], head=['head'], clav=['clav'], arm=['upperarm', 'arm'], fore=['forearm', 'fore'], hand=['hand'], thigh=['thigh', 'leg'], shin=['shin'], foot=['foot'], toe=['toe'])
    def __init__(g, m, keep=()):
        """keep: bones that hold their rest pose against their parent (a hand that carries something)"""
        g.m = m; g.keep = set(keep); N = m.J['nodes']; g.b = {}
        for k in ('hips', 'neck', 'head'): g.b[k] = next((x for x in g.ALT[k] if x in m.bones), None)
        if 'spine3' in m.bones: g.b.update(spine0='spine1', spine='spine2', chest='spine3')
        elif 'chest' in m.bones: g.b.update(chest='chest', spine='spine' if 'spine' in m.bones else None)
        else: g.b.update(chest='spine1')
        if 'spine0' in m.bones: g.b['spine0'] = 'spine0'
        if 'ribs' in m.bones: g.b['ribs'] = 'ribs'
        for s in 'LR':
            for k in ('clav', 'arm', 'fore', 'hand', 'thigh', 'shin', 'foot', 'toe'): g.b[f'{k}.{s}'] = next((f'{x}.{s}' for x in g.ALT[k] if f'{x}.{s}' in m.bones), None)
        M = 'mixamorig:'
        if M + 'Hips' in m.bones: g.b = {k: M + v for k, v in Source.NAMES.items() if M + v in m.bones and not k.startswith('grip')}; g.b['spine0'] = M + 'Spine'
        g.b = {k: v for k, v in g.b.items() if v}; g.W0 = {b: nq(mat2q(m.W[m.node(b)][:3, :3] / np.linalg.norm(m.W[m.node(b)][:3, :3], axis=0))) for b in m.bones}; g.P0 = {b: m.W[m.node(b)][:3, 3].copy() for b in m.bones}; g.up = {b: N[m.par[m.node(b)]].get('name') if m.node(b) in m.par else None for b in m.bones}
        g.spread = {s: float(v) for s, v in zip('LR', (m.J['skins'][0].get('extras') or {}).get('spread', (0., 0.)))}      # how far apart the sculpted stance had its feet (tpose.py)
        g.order = []; [g._o(b) for b in m.bones]; p = g.p; g.L = {s: (np.linalg.norm(p('shin.' + s) - p('thigh.' + s)), np.linalg.norm(p('foot.' + s) - p('shin.' + s))) for s in 'LR'}; g.leg = np.mean([sum(v) for v in g.L.values()])
        # soles: the lowest points of each foot, seen from the ankle
        g.sole = {}; g.ball = {}; g.floor = min(float(q['A']['POSITION'][np.unique(q['F']), 1].min()) for q in m.P if len(q['F']))
        for s in 'LR':
            fb = [x for x in (g.b['foot.' + s], g.b.get('toe.' + s)) if x]; C = {}
            for f in fb:
                V = np.vstack([q['A']['POSITION'][np.unique(q['F'])][q['A']['JOINTS_0'][np.unique(q['F']), q['A']['WEIGHTS_0'][np.unique(q['F'])].argmax(1)] == m.bones.index(f)] for q in m.P if len(q['F'])]); wv = np.concatenate([q['A']['WEIGHTS_0'][np.unique(q['F'])].max(1)[q['A']['JOINTS_0'][np.unique(q['F']), q['A']['WEIGHTS_0'][np.unique(q['F'])].argmax(1)] == m.bones.index(f)] / 1. for q in m.P if len(q['F'])]); V = V[wv > .9 * wv.max()] if len(V) and (wv > .9 * max(wv.max(), 1e-9)).sum() > 30 else V if len(V) else V
                if not len(V): continue
                lo = V[V[:, 1] < V[:, 1].min() + .35 * max(np.ptp(V[:, 1]), 1e-3)]
                try: from scipy.spatial import ConvexHull; lo = lo[ConvexHull(lo).vertices]
                except Exception: lo = lo[:400]
                C[f] = lo - g.P0[f]
            g.sole[s] = C; assert C, 'a foot without skin'; f = [x for x in fb if x in C][-1]; c = C[f]; fr = c[c[:, 2] >= np.quantile(c[:, 2], .6)].mean(0); g.ball[s] = (f, fr)
        g.floor = min(float((g.P0[f] + c)[:, 1].min()) for C in g.sole.values() for f, c in C.items())      # the feet say where the floor is, not a skirt that hangs lower
        g.trails = []
    def _o(g, b):
        if b in g.order: return
        if g.up[b] in g.m.bones: g._o(g.up[b])
        g.order.append(b)
    def p(g, k): return g.P0[g.b[k]]
    def has(g, k): return k in g.b
    def trail(g, bones, amount=1., lag=.18, limit=14.): g.trails.append((bones, amount, lag, limit)); return g
    # ---- the solver
    def solve(g, o, st, src=None, same=False):
        """o: a source clip -> dict of world turns per bone and the hips' path, in the target's size"""
        S = src.rest; n = len(o.t); k_ = np.arange(n); D, P = dict(o.D), o.P; Q = {}; sg = {'L': 1., 'R': -1.}; step = o.t[1] - o.t[0]; calm = st.calm / st.tempo / step; loop = o.loop
        ls = np.linalg.norm(S['shin.L'] - S['thigh.L']) + np.linalg.norm(S['foot.L'] - S['shin.L']); K = g.leg / ls; z_ = ls / .889; one = np.tile([0, 0, 0, 1.], (n, 1)); X = np.array([1., 0, 0]); sm = lambda q: nq(smooth(q, calm, loop)) if calm > .3 else q
        # trunk: the clip's mean posture stays whole, what moves about it is scaled
        fz = rot(D['hips'], np.tile(Z, (n, 1))); yaw = np.unwrap(np.arctan2(fz[:, 0], fz[:, 2])); yaw = smooth(yaw, .4 / step, False); yaw = yaw if np.ptp(yaw) > 1. else yaw * 0      # a dancer who turns round: the turn itself is never scaled
        Yw = np.stack([yaw * 0, np.sin(yaw / 2), yaw * 0, np.cos(yaw / 2)], 1); Yi = inv(Yw)
        if loop: Yw[-1] = Yw[0]; Yi[-1] = Yi[0]
        def about(k, f, ps=1.): q = fixsign(mul(Yi, D[k])); mean = nq(q.mean(0)); mean = np.tile(mean, (n, 1)); return sm(mul(Yw, mul(part(mul(q, inv(mean)), f), part(mean, ps))))
        lean = np.tile(turn(X, st.lean), (n, 1)); hp = about('hips', st.hips); Q['hips'] = hp; tl = lambda a: np.tile(turn(Z, a), (n, 1)); ps = st.posture; ch = mul(tl(st.tilt), mul(lean, about('chest', st.trunk, ps))); Q['chest'] = ch
        if g.has('spine'): Q['spine'] = mul(part(lean, .5), about('spine', st.trunk, ps))
        if g.has('spine0'): Q['spine0'] = nq(hp + np.where((hp * Q['spine']).sum(1, keepdims=True) < 0, -1, 1) * Q['spine'])
        if g.has('ribs'): Q['ribs'] = slerp(Q['spine'], ch, .5)
        hd = mul(tl(st.tilt * 2.4), about('head', st.head, ps))
        if g.has('neck'): a = mul(part(lean, .6), hd); Q['neck'] = nq(ch + np.where((ch * a).sum(1, keepdims=True) < 0, -1, 1) * a)
        Q['head'] = hd
        # arms
        if same: Q.update({k: D[k] for k in D if k in g.b})
        for s in 'LR':
            if same or not g.has('arm.' + s): continue
            out = np.tile(turn(Z * sg[s], st.wide), (n, 1)); rs = {}; at = {}
            for a, b in (('arm', 'fore'), ('fore', 'hand')):
                A, B = f'{a}.{s}', f'{b}.{s}'; ds = unit(S[B] - S[A]); hs = np.array([0, 1., 0]) * sg[s]                       # test figure: arms straight out, palms down; the elbow's hinge is upright
                dt = unit(g.p(B) - g.p(A)) if g.has(B) else unit(g.p('arm.' + s) * 0 + [0, -1, 0]); al = arc(dt, ds); ht = rot(inv(al)[None], hs[None])[0]; Mt, Ms = frame(dt, ht), frame(ds, hs); C = mat2q(Ms @ Mt.T); d = D[A]
                q = mul(d, np.tile(C, (n, 1)))
                if a == 'arm':      # swing about the clip's mean, held off the body, brought forward
                    q = mul(Yi, q); mean = np.tile(nq(fixsign(q).mean(0)), (n, 1)); q = mul(Yw, mul(part(mul(q, inv(mean)), st.swing), mean)); w = mul(ch, mul(out, inv(ch))); f = np.tile(turn(X, -st.fore), (n, 1)); q = mul(mul(ch, mul(f, inv(ch))), mul(w, q)); 
                    own = st.own * float(np.clip((-dt[1] - .55) / .25, 0, 1))      # a rest pose with the arms held out to the sides is a modelling pose, not a stance
                    if own: mine = mul(mul(w, mul(mul(Yw, mul(part(mul(mul(Yi, mul(d, np.tile(C, (n, 1)))), inv(mean)), st.swing), Yi)), inv(w))), mul(w, mul(ch, mul(f, inv(ch))))); mine = mul(mine, ch); q = slerp(q, mine, own)
                    rel = mul(q, inv(mul(d, np.tile(C, (n, 1)))))
                else:
                    q = mul(rel, q); q = slerp(q, mul(Q['arm.' + s], part(mul(inv(D['arm.' + s]), D[A]), .6)), own) if own else q
                    if st.elbow: ax = rot(mul(rel, d), np.tile(hs, (n, 1))); q = mul(np.concatenate([ax * np.sin(np.radians(-st.elbow * sg[s]) / 2) * sg[s], np.full((n, 1), np.cos(np.radians(st.elbow) / 2))], 1), q)
                Q[A] = sm(q); at[a] = C
            if g.has('clav.' + s) and not same and (g.m.J['skins'][0].get('extras') or {}).get('alive'): r_ = part(mul(inv(ch), Q['arm.' + s]), .17); an = 2 * np.degrees(np.arccos(np.clip(np.abs(r_[:, 3:]), 0, 1))); Q['clav.' + s] = fixsign(mul(ch, np.concatenate([part(r_[j:j + 1], min(1., 24 / max(an[j, 0], 1e-6))) for j in range(n)])))      # the shoulder comes along
            if g.has('hand.' + s): Q['hand.' + s] = sm(mul(mul(rel, D['hand.' + s]), np.tile(at['fore'], (n, 1))))
        # legs: ankles first
        gs = S['foot.L'][1]; feet, orient, stand = {}, {}, {}; hj = (P['thigh.L'] + P['thigh.R']) / 2; mid0 = (g.p('thigh.L') + g.p('thigh.R')) / 2; flat = {s: g.p('foot.' + s)[1] - g.floor for s in 'LR'}
        vel = lambda x: np.gradient(x, step, axis=0) if not loop else np.gradient(np.vstack([x[-2:-1], x, x[1:2]]), step, axis=0)[1:-1]
        for s in 'LR':
            f = P['foot.' + s]; h = f[:, 1] - gs; tl = P['toe.' + s][:, 1] - S['toe.' + s][1]; v = vel((f + P['toe.' + s]) / 2); low = np.minimum(h, tl) < .035 * z_; c = low & (np.abs(v[:, 1]) < .45 * z_); G_ = getattr(o, 'ground', None); c = c & (np.abs(vel((f + P['toe.' + s]) / 2)[:, 2] + G_) < .55 * G_ + .05) if G_ else c; stand[s] = c      # a dragged foot is down but does not stand
        # ground speed: how fast standing feet run backwards under the body
        vz = np.concatenate([vel(P['toe.' + s])[:, 2][stand[s]] for s in 'LR']) if any(stand[s].any() for s in 'LR') else np.zeros(1); speed = max(0., -float(np.median(vz))) if loop else 0.; speed = speed if speed > .35 * z_ ** .5 * (1 + 2 * same) else 0.; speed = getattr(o, 'ground', None) or speed      # a walk from sources.py knows its own
        for s in 'LR':
            f = P['foot.' + s].copy(); h = np.maximum(f[:, 1] - gs, -.02 * z_); lag = st.asym == s; lf = st.lift * (.45 if lag else 1.); z = f[:, 2] * st.stride * (.8 if lag else 1.); bx = g.p('thigh.' + s)[0] - mid0[0]; x = bx + (g.p('foot.' + s)[0] - g.p('thigh.' + s)[0] + g.spread[s]) * st.stance + ((f[:, 0] - S['foot.' + s][0]) * (st.cross if speed else 1.) + S['foot.' + s][0] - S['thigh.' + s][0]) * K; a = np.stack([x + mid0[0], flat[s] + h * K * lf + g.floor, z * K], 1); feet[s] = a
            d = D['foot.' + s]; r_ = st.pitch * (.5 + .5 * min(lf, 1.)); orient[s] = sm(mul(Yw, part(mul(Yi, d), r_)) if r_ < 1 else d)
        # the rest pose may stand with one foot ahead: the source's feet decide, the body's own toe-out stays (it is in the mesh)
        H = np.stack([(hj[:, 0]) * K * st.bob + mid0[0], mid0[1] + (hj[:, 1] - (S['thigh.L'][1] + S['thigh.R'][1]) / 2) * K, hj[:, 2] * K * (.5 + .5 * st.stride)], 1); my = H[:, 1].mean(); H[:, 1] = my + (H[:, 1] - my) * st.bob - st.sink * g.leg
        if st.weight:      # settles after each footfall
            for s in 'LR':
                c = stand[s]; on = np.where(c & ~np.roll(c, 1))[0]
                for i in on: u = ((k_ - i) % (n - 1) if loop else k_ - i) * step * st.tempo; H[:, 1] -= np.where(u >= 0, st.weight * g.leg * np.sin(np.clip(u / .45, 0, 1) * np.pi) ** 2, 0)
        if st.plant:
            for s in 'LR': feet[s][:, [0, 2]] = feet[s][0, [0, 2]]; H[:, 2] += 0
        # soles on the floor: by the mesh, for every foot at every moment
        toe = {}
        for s in 'LR':
            F, T_ = g.b['foot.' + s], g.b.get('toe.' + s); tq = None
            if T_: tq = sm(D['toe.' + s]); toe[s] = tq
            def low(q, tq): 
                y = np.min(np.stack([rot(q, np.tile(v, (n, 1)))[:, 1] for v in g.sole[s][F]]), 0) if F in g.sole[s] else np.full(n, 9e9)
                if T_ in g.sole[s]: j = rot(q, np.tile(g.P0[T_] - g.P0[F], (n, 1))); y = np.minimum(y, np.min(np.stack([(j + rot(tq, np.tile(v, (n, 1))))[:, 1] for v in g.sole[s][T_]]), 0))
                return y
            need = g.floor - low(orient[s], tq); a = feet[s]; air = a[:, 1] - need; c = smooth(stand[s].astype(float), .03 / step / st.tempo, loop); a[:, 1] = np.where(air < 0, need, need * c + a[:, 1] * (1 - c)); a[:, 1] = np.maximum(a[:, 1], need + (.03 * g.leg * np.clip(1 - 1.15 * c, 0, 1) * (0 if getattr(o, 'ground', None) else 1) if speed else 0))      # a long foot must clear the floor as it swings
        # standing feet: one place (or an even glide at ground speed) for the whole contact
        sp = speed * K * st.stride
        for s in 'LR':
            c = stand[s]; a = feet[s]; F, T_ = g.b['foot.' + s], g.b.get('toe.' + s); f_, v_ = g.ball[s]; bl = a + (rot(orient[s], np.tile(g.P0[T_] - g.P0[F], (n, 1))) + rot(toe[s], np.tile(v_, (n, 1))) if f_ == T_ else rot(orient[s], np.tile(v_, (n, 1)))); runs = []; idx = np.where(c)[0]      # the ball of the foot is what stands still while the heel lifts
            if not len(idx): continue
            if c.all(): runs = [k_]
            else:
                start = int(np.where(~c)[0][0]) if loop else 0; oz = (k_ + start) % (n - 1) if loop else k_; cur = []
                for j in oz:
                    if c[j]: cur.append(j)
                    elif cur: runs.append(np.array(cur)); cur = []
                if cur: runs.append(np.array(cur))
            fix = np.zeros((n, 2)); w = np.zeros(n)
            for r in runs:
                if len(r) * step < .05: continue
                u = np.arange(len(r)) * step; z = bl[r, 2] + sp * u; d = np.stack([np.median(bl[r, 0]) - bl[r, 0], np.median(z) - z], 1)
                if c.all() and np.ptp(a[r][:, [0, 2]], 0).max() > .25 * g.leg: continue
                fix[r] = d; w[r] = 1
            if loop: fix[-1] = fix[0]; w[-1] = w[0]
            W_ = np.maximum(w, 0); s_ = .05 / step; num, den = smooth(fix * W_[:, None], s_, loop), smooth(W_, s_, loop); ease = num / np.maximum(den, 1e-6)[:, None] * np.clip(den * 2.1, 0, 1)[:, None]; e = np.where(W_[:, None] > 0, fix, ease); a[:, [0, 2]] += e
        # hips low enough that both feet can be reached, without a dead straight knee
        off = {s: rot(hp, np.tile(g.p('thigh.' + s) - mid0, (n, 1))) for s in 'LR'}; drop = np.zeros(n)
        for s in 'LR': r = sum(g.L[s]) * .992; d = H + off[s] - feet[s]; hz = np.hypot(d[:, 0], d[:, 2]); top = np.sqrt(np.maximum(r * r - hz * hz, 0)); far = np.where(stand[s] | (feet[s][:, 1] - flat[s] - g.floor < .25 * g.leg), d[:, 1] - top, 0); drop = np.maximum(drop, far)
        if (drop > 0).any(): q = smooth(drop, .05 / step, loop); H[:, 1] -= np.maximum(q, drop)
        for s in 'LR':
            A, B, C_ = (g.b[f'{k}.{s}'] for k in ('thigh', 'shin', 'foot')); hip = H + off[s]; t = feet[s]; l1, l2 = g.L[s]; d = t - hip; r = np.linalg.norm(d, axis=1); rc = np.clip(r, abs(l1 - l2) * 1.02 + .02 * l1, (l1 + l2) * .995); e = d / np.maximum(r, 1e-9)[:, None]; feet[s] = t = hip + e * rc[:, None]
            # the side the knee points to: the source's knee, and never behind the pelvis
            ks = P['shin.' + s] - P['thigh.' + s]; es = unit(P['foot.' + s] - P['thigh.' + s]); pole = ks - (ks * es).sum(1)[:, None] * es; lenp = np.linalg.norm(pole, axis=1, keepdims=True); fw = rot(D['thigh.' + s], np.tile(Z, (n, 1))); fw = unit(fw - (fw * es).sum(1)[:, None] * es); u = np.clip(lenp / (.06 * z_), 0, 1); pole = unit(pole / np.maximum(lenp, 1e-6) * u + fw * (1.001 - u)); hf = unit(np.cross(e, rot(hp, np.tile(X, (n, 1))))); b = (pole * hf).sum(1); pole = unit(pole + hf * np.maximum(.45 - b, 0)[:, None]); pole = unit(smooth(pole, .07 / step, loop)); pole = unit(pole - (pole * e).sum(1)[:, None] * e)
            ca = np.clip((l1 * l1 + rc * rc - l2 * l2) / (2 * l1 * rc), -1, 1); knee = hip + e * (l1 * ca)[:, None] + pole * (l1 * np.sqrt(1 - ca * ca))[:, None]; hinge = unit(np.cross(pole, e))                # square to the leg's plane
            h0 = -np.cross(Z, [0, 1., 0]) * 0 + X; dt = g.p('shin.' + s) - g.p('thigh.' + s); ds = g.p('foot.' + s) - g.p('shin.' + s); sgn = np.sign((np.cross(Z, [0, -1., 0]) @ X)) or 1.
            for k, a0, a1 in (('thigh', dt, knee - hip), ('shin', ds, t - knee)): Q[f'{k}.{s}'] = fixsign(mat2q(frame(a1, hinge) @ frame(a0, h0 * sgn).T))
            Q['foot.' + s] = orient[s]
            if s in toe: Q['toe.' + s] = toe[s]
        o2 = Clip(); o2.Q = Q; o2.H = H; o2.mid0 = mid0; o2.feet = feet; o2.stand = stand; o2.speed = sp / st.tempo; o2.t = o.t * st.tempo; o2.loop = loop; o2.hp = hp; return o2
    def write(g, o, name, speed=None, **extra):
        """world turns -> local tracks of the model"""
        m = g.m; N = m.J['nodes']; n = len(o.t); W = {}; A = dict(name=name, channels=[], samplers=[]); t = o.t; R_ = {v: o.Q[k] for k, v in g.b.items() if k in o.Q}; T = {}
        for b in g.order:
            i = m.node(b); u = g.up[b]; wp = W[u] if u in W else np.tile(nq(mat2q(m.W[m.par[i]][:3, :3] / np.linalg.norm(m.W[m.par[i]][:3, :3], axis=0))) if i in m.par else np.array([0, 0, 0, 1.]), (n, 1)); l0 = np.array(N[i].get('rotation', [0, 0, 0, 1.]), float)
            if b in R_ and b not in g.keep: W[b] = mul(R_[b], np.tile(g.W0[b], (n, 1))); T[b] = nq(mul(inv(wp), W[b]))
            else: W[b] = mul(wp, np.tile(l0, (n, 1)))
        for bones, amt, lag, lim in g.trails:      # late and damped: they hang on to where the chest was a moment ago
            dt = t[1] - t[0]; ch = o.Q['chest']; late = nq(smooth(np.roll(np.vstack([ch[:-1]] * 1), int(lag / dt), 0) if o.loop else np.vstack([np.repeat(ch[:1], int(lag / dt), 0), ch])[:n], lag * .5 / dt, o.loop)); late = np.vstack([late, late[:1]]) if o.loop else late; rel = mul(late, inv(ch)); vy = np.gradient(o.H[:, 1], dt) / g.leg; vy = smooth(vy, .06 / dt, o.loop)
            for b in bones:
                i = m.node(b); wp = W[g.up[b]]; out = np.sign(g.P0[b][0]) or 1.; ang = 2 * np.degrees(np.arccos(np.clip(np.abs(rel[:, 3]), 0, 1))); k = amt * np.minimum(1, lim / np.maximum(ang * amt, 1e-6)); flap = np.clip(vy * 16 * amt, -lim, lim); q = mul(part(rel, 1.) * 0 + np.stack([part(rel[j:j + 1], k[j])[0] for j in range(n)]), np.concatenate([np.outer(np.sin(np.radians(-flap * out) / 2), rot(ch[:1] * 0 + [0, 0, 0, 1.], Z[None])[0]), np.cos(np.radians(flap) / 2)[:, None]], 1)); l0 = np.array(N[i].get('rotation', [0, 0, 0, 1.]), float); W[b] = mul(q, mul(wp, np.tile(l0, (n, 1)))); T[b] = nq(mul(inv(wp), W[b]))
        hb = g.b['hips']; i = m.node(hb); hipw = o.H + rot(o.hp, np.tile(g.P0[hb] - o.mid0, (n, 1))); Mp = m.W[m.par[i]]; loc = (hipw - Mp[:3, 3]) @ np.linalg.inv(Mp[:3, :3]).T
        def add(b, path, v, eps):
            q, x = _thin(t, v, eps); A['samplers'].append(dict(input=m._new(q[:, None]), output=m._new(x), interpolation='LINEAR')); A['channels'].append(dict(sampler=len(A['samplers']) - 1, target=dict(node=m.node(b), path=path)))
        for b, q in T.items():
            if o.loop: q = q.copy(); q = fixsign(q); q[-1] = q[0] * np.sign(q[0] @ q[-2] or 1)
            add(b, 'rotation', fixsign(q), 7e-4)
        if o.loop: loc[-1] = loc[0]
        add(hb, 'translation', loc, 4e-4 * g.leg); A['extras'] = dict(loop=bool(o.loop), speed=round(float(o.speed if speed is None else speed), 3), motion='test figure', **extra); L = m.J['animations']; old = next((k for k, a in enumerate(L) if a['name'] == name), None)
        if old is None: L.append(A)
        else: L[old] = A
        return A
    def redo(g, name):
        """the legs of a clip the model already has, solved again: knees to the front, soles on the floor; everything above the hips, its length and extras stay"""
        S = Own(g); o = S.clip(name); q = g.solve(o, HUMAN, src=S, same=True); A = next(a for a in g.m.J['animations'] if a['name'] == name); ex = dict(A['extras']); new = g.write(q, '_', ex.get('speed', 0.)); g.m.J['animations'].remove(new); legs = {g.m.node(v) for k, v in g.b.items() if k.split('.')[0] in ('hips', 'thigh', 'shin', 'foot', 'toe')}; base = len(A['samplers']); A['channels'] = [c for c in A['channels'] if c['target']['node'] not in legs]
        for c in new['channels']:
            if c['target']['node'] in legs: A['samplers'].append(new['samplers'][c['sampler']]); A['channels'].append(dict(sampler=len(A['samplers']) - 1, target=c['target']))
        return A
    def take(g, src, clip, name=None, style=HUMAN, cut=None, loop=None, blend=.5, speed=None, **extra):
        """cut: (from, to) seconds of the source; loop=True closes a cut piece by easing its end into its beginning"""
        o = src.clip(clip)
        if cut: o = piece(o, *cut, close=bool(loop), blend=blend)
        if loop is not None and not cut: o = copy(o); o.loop = loop
        q = g.solve(o, style, src=src); q.loop = o.loop; return g.write(q, name or clip, speed, **extra)

def own_source(b):
    """the body itself as a source: its own clips, to solve the legs of again"""
    return Own(b)
class Own:
    def __init__(g, b): g.b = b; g.rest = {k: b.p(k) for k in b.b}; [g.rest.update({'toe.' + s: b.p('foot.' + s) + np.array([0, b.floor - b.p('foot.' + s)[1], .3 * b.leg])}) for s in 'LR' if not b.has('toe.' + s)]
    def clip(g, name):
        import check; b = g.b; a = next(a for a in b.m.J['animations'] if a['name'] == name); ts, P, W = check.fk(b.m, a, 30); o = Clip(); o.name = name; o.ex = a.get('extras') or {}; o.t = ts; o.dur = ts[-1]; o.loop = bool(o.ex.get('loop', True)); n = len(ts); o.P = {k: P[v].copy() for k, v in b.b.items()}; o.D = {k: fixsign(nq(mul(W[v], np.tile(inv(b.W0[v]), (n, 1))))) for k, v in b.b.items()}
        for s in 'LR':
            if not b.has('toe.' + s): o.P['toe.' + s] = o.P['foot.' + s] + rot(o.D['foot.' + s], np.tile(g.rest['toe.' + s] - g.rest['foot.' + s], (n, 1))); o.D['toe.' + s] = o.D['foot.' + s]
        return o
def copy(o): c = Clip(); c.__dict__.update(o.__dict__); return c
def piece(o, a, b, close=True, blend=.5):
    """a stretch of a clip; closed: the last `blend` seconds ease into what came just before the start, so the loop has no jump"""
    step = o.t[1] - o.t[0]; i, j = int(round(a / step)), int(round(b / step)); c = copy(o); c.t = np.arange(j - i + 1) * step; c.P = {k: v[i:j + 1].copy() for k, v in o.P.items()}; c.D = {k: v[i:j + 1].copy() for k, v in o.D.items()}; c.loop = close; c.dur = c.t[-1]
    if close:
        m = min(int(blend / step), i); assert m > 2, 'a closed piece needs some of the clip before its start'; u = np.linspace(0, 1, m + 1)[:, None]; u = u * u * (3 - 2 * u)
        sh = c.P['hips'][-1] - o.P['hips'][i]; sh[1] = 0                                                                                 # wandering about: the end is led back to the start
        for k in c.P: q = o.P[k][i - m:i + 1]; c.P[k] -= np.linspace(0, 1, len(c.t))[:, None] * sh; c.P[k][-m - 1:] = c.P[k][-m - 1:] * (1 - u) + q * u
        for k in c.D: q = o.D[k][i - m:i + 1]; e = c.D[k][-m - 1:]; q = np.where((q * e).sum(1, keepdims=True) < 0, -q, q); c.D[k][-m - 1:] = nq(e * (1 - u) + q * u); c.D[k][-1] = c.D[k][0]; c.D[k] = fixsign(c.D[k])
        for k in c.P: c.P[k][-1] = c.P[k][0]
    return c
def best_loop(o, length, lo=1., feet=True):
    """the piece of about this length whose two ends are most alike: (from, to)"""
    step = o.t[1] - o.t[0]; X = np.hstack([o.P[k] - (o.P['hips'] * [1, 0, 1]) for k in ('head', 'hand.L', 'hand.R', 'fore.L', 'fore.R', 'shin.L', 'shin.R', 'foot.L', 'foot.R')]); V = np.gradient(X, step, axis=0) * .12; X = np.hstack([X, V]); best = (9e9,)
    for i in range(int(lo / step), len(X) - int(length * .8 / step), 4):
        J = np.arange(i + int(length * .8 / step), min(i + int(length * 1.25 / step), len(X)), 4); d = np.linalg.norm(X[J] - X[i], axis=1); k = d.argmin() if len(J) else 0
        if len(J) and d[k] < best[0]: best = (d[k], i * step, J[k] * step)
    return best[1:]
