"""The upright cast: which clips of the test figure each human and robot gets, and how its kind carries them.  python3 src/motion/cast.py [ids ...] [--out folder]      --real: only the walks in character (REAL)
Clips a model already had and that are its own (a salute, a howl, a power-up) stay; where check.py finds fault with their legs they are solved again."""
import re; from motion import *; import check, tpose, anatomy; from reskin import reskin
BASE = '1bb3537'      # the living ones are made from here, so that a pass can be run again
SOLDIER = Style(hips=.7, trunk=.85, head=.8, swing=.85, wide=4, cross=.45, stance=.3)
DEAD = UNDEAD.but(own=.45, cross=.6, stance=.5, lean=11, hips=1.3, tilt=5)
MECH = HEAVY.but(tempo=1.8, cross=.25, stance=.45, own=.55, wide=3, sink=.0, weight=.01, pitch=.85)
TITAN = HEAVY.but(tempo=2., cross=0., stance=1., own=.8, wide=0, trunk=.5, hips=.45, head=.5, swing=.6, stride=.8, weight=.014, pitch=.2)
BOT = ROBOT.but(cross=.6, stance=.5)
class _Src:
    def __getattr__(g, k): _Src.s = getattr(_Src, 's', None) or Source(); return getattr(_Src.s, k)
SRC = _Src()
# name in the model: (clip of the test figure, changes to the style, cut or None, extras)
def soldier(dance, n): return dict(Idle=('Idle', dict(stance=.8)), Walk=('Walk', {}), Run=('Run', dict(lean=5)), **{'Crouch Walk': ('Crouch Walk', {}), 'Sneak Pose': ('Sneak pose', {}), 'Jump': ('Jump', dict(plant=True, stance=.8)), 'Dodge': ('Duck and Weave', {}), 'Nod': ('Agree', dict(stance=.8)), 'Shake Head': ('Head shake', dict(stance=.8)), 'Victory': ('Victory', dict(stance=.8)), n: (dance, dict(hips=1, trunk=1, swing=1, head=1, wide=5), 7.)})
def undead(walk, **k): return dict(Idle=('Sad pose', dict(own=.8, stance=1., trunk=1.5, tempo=.9, asym=None, lean=5, posture=.45, tilt=7)), Shamble=('Walk', walk), **{'Hungry Run': ('Run', dict(tempo=1.3, fore=42, swing=.35, own=.3, stride=.75, lift=.8, lean=12, tilt=3)), 'Prowl': ('Crouch Walk', dict(tempo=1.45, own=.3, asym=None, lift=.8)), 'Dead Dance': ('Hip-hop', dict(tempo=1.15, own=.35, stride=1, swing=1, lift=1, asym=None, lean=6, hips=1, trunk=1, tilt=3), 7.)})
def mecha(dance, n): d = mecha_(dance, n); return d if dance else {k: v for k, v in d.items() if k}
def mecha_(dance, n): return dict(Idle=('Idle', dict(stance=.9, own=.85, tempo=2.2)), Walk=('Walk', {}), Run=('Run', dict(tempo=1.6, lean=4)), Stalk=('Crouch Walk', dict(tempo=1.9)), Jump=('Jump', dict(tempo=1.9, plant=True, stance=.9, bob=1.35)), Evade=('Duck and Weave', dict(tempo=1.45, stance=.7)), Victory=('Victory', dict(tempo=1.6, stance=.9, own=.25)), Nod=('Agree', dict(stance=.9, own=.85)), **{n: (dance, dict(tempo=1.35, own=.3, trunk=.9, hips=.85, head=.9, swing=.95, wide=5, weight=0), 7.)})
Z_ = ['tl030_zombie_gray_suit', 'tl031_zombie_blue_carrying', 'tl032_zombie_exposed_torso', 'tl033_zombie_hoodie', 'tl049_zombie_ragged_tpose']
CAST = {
    'trooper': (SOLDIER, soldier('Hip-hop', 'Hip-Hop'), 'Throw,Take Cover,Hand Signal,Scan,Salute'), 'tl048_soldier_olive_green': (SOLDIER.but(own=.25), soldier('House', 'House Dance'), 'Crouch,Salute,Point,Display'),
    'walker': (DEAD, undead(dict(fore=30)), 'Lunge,Swipe,Howl,Stagger,Collapse'),
    Z_[0]: (DEAD, undead(dict(fore=8)), 'Lunge,Scream,Collapse,Display'), Z_[1]: (DEAD.but(own=.75), undead(dict(fore=6, stride=.5)), 'Lunge,Scream,Collapse,Display'), Z_[2]: (DEAD, undead(dict(fore=18, asym='L')), 'Lunge,Scream,Collapse,Display'), Z_[3]: (DEAD.but(own=.6), undead(dict(tempo=1.7, stride=.5)), 'Lunge,Scream,Collapse,Display'), Z_[4]: (DEAD, undead(dict(fore=36, asym='L')), 'Lunge,Scream,Collapse,Display'),
    'tl019_werewolf_gray': (HUMAN.but(tempo=1.25, lean=16, wide=16, trunk=1.15, hips=1.15, sink=.05, stance=.5, cross=.5), dict(Walk=('Walk', {}), Run=('Run', dict(lean=26, tempo=1.1)), Prowl=('Crouch Walk', {}), Leap=('Jump', dict(plant=True, stance=.9)), Dodge=('Duck and Weave', {})), 'Idle,Howl,Swipe,Snarl,Display'),
    'mech': (TITAN, {**mecha('Hip-hop', 'Hip-Hop'), 'March': ('Walk', dict(tempo=1.5, lift=1.5, stride=.95, swing=.9))}, 'Side Step,Punch,Hammer Smash,Guard,Stomp,Overload,Kneel,Scan,Power Cycle'),
    't01_testbot': (BOT, dict(Idle=('Idle', dict(stance=.9)), Walk=('Walk', {}), Run=('Run', {}), **{'Crouch Walk': ('Crouch Walk', {}), 'Jump': ('Jump', dict(plant=True, stance=.9)), 'Evade': ('Duck and Weave', {}), 'Victory': ('Victory', dict(stance=.9)), 'Nod': ('Agree', dict(stance=.9)), 'Samba': ('Samba', dict(hips=1, trunk=1, swing=1, head=1), 7.)}), 'Wave,Look Around,Bow,Dance Step,Boot Up,Joint Test'),
    **{i: (MECH, mecha(d, n), 'Glide,Guard,Power Up,Boost,Display') for i, d, n in (('tl001_wingedmech_dark', 'Salsa', 'Salsa'), ('tl002_hornedmech_white', None, ''), ('tl004_gundam_style_mech', 'Hip-hop', 'Hip-Hop'), ('tl005_mech_purple_white', 'Wave', 'Wave Dance'), ('tl003_wingedmech_black', 'Samba', 'Samba'), ('tl006_wingedmech_black_orange', 'House', 'House Dance'), ('tl007_wingedmech_white_gray', 'Belly dance', 'Belly Dance'))}}
# for a new figure:  python3 src/motion/cast.py --as soldier|robot|undead|mech|titan <id>      (every other clip it has stays)
# walks of real people in character (styles.npz, 100STYLE): every dead one has its own, and a few more for robots and soldiers
REAL = {Z_[0]: dict(Shamble=('Drunk_FW', dict(tempo=1.35, own=.15, lean=4, tilt=3, posture=.6))), Z_[1]: dict(Shamble=('LimpRight_FW', dict(tempo=1.2, own=.75, lean=0, posture=.3))), Z_[2]: dict(Shamble=('DragRightLeg_FW', dict(tempo=1.15, own=.15, lean=5, tilt=5))), Z_[3]: dict(Shamble=('Old_FW', dict(tempo=1.05, own=.3, lean=2, posture=.35))), Z_[4]: dict(Shamble=('Zombie_FW', dict(tempo=1.2, own=0, lean=5, tilt=6))),
        'walker': dict(Shamble=('DragLeftLeg_FW', dict(tempo=1.15, own=.2, lean=6, tilt=5)), **{'Grasping Walk': ('Zombie_FW', dict(tempo=1.15, own=0, lean=6, tilt=4))}), 't01_testbot': {'Robot Walk': ('Robot_FW', dict(stance=.6)), 'Strut': ('Strutting_FW', dict(stance=.5))}, 'tl048_soldier_olive_green': {'March': ('March_FW', dict(own=0))}, 'trooper': {'March': ('March_FW', {})}}
RAW = Style(cross=.7, stance=.35)      # the walk itself has the character: nothing is scaled down
def real_clips(m, b, i, old):
    from sources import Styles; src = Styles()
    for n, (c, ch) in REAL[i].items(): b.take(src, c, n, RAW.but(**ch), source=src.CREDIT, **{k: v for k, v in old.get(n, {}).items() if k in ('sound', 'soundAt', 'power', 'glow')})
def real(i, out=None, src=None):
    from sources import Styles; src = src or Styles(); m = Anim(i, base=None); b = Body(m); old = {a['name']: dict(a.get('extras') or {}) for a in m.J['animations']}
    for n, (c, ch) in REAL[i].items(): b.take(src, c, n, RAW.but(**ch), source=src.CREDIT, **{k: v for k, v in old.get(n, {}).items() if k in ('sound', 'soundAt', 'power', 'glow')}); check.look(m, b, only=[n])
    o = list(old); [o.insert(o.index('Walk' if 'Walk' in o else 'Shamble') + 1, n) for n in REAL[i] if n not in o]; m.order(*o); m.save(out)
KIND = dict(soldier=(SOLDIER, soldier('Hip-hop', 'Hip-Hop'), None), robot=(BOT, CAST['t01_testbot'][1], None), undead=(DEAD, undead({}), None), mech=(MECH, mecha('Hip-hop', 'Hip-Hop'), None), titan=(TITAN, CAST['mech'][1], None))
# what a model cannot do as others do
BLADES = dict(own=.95, swing=.5, wide=6)      # its forearms are long blades: they stay at its sides
HUNCH = dict(posture=.35, lean=0)
TWEAK = {'tl019_werewolf_gray': {'Leap': dict(swing=.72)}, 'tl031_zombie_blue_carrying': dict({'Hungry Run': HUNCH, 'Prowl': HUNCH, 'Dead Dance': dict(posture=.5, lean=0), 'Shamble': dict(posture=.5, lean=2)}, Idle=dict(posture=.1, lean=0, tilt=3)), 'tl033_zombie_hoodie': dict({k: dict(posture=.3, lean=0) for k in ('Hungry Run', 'Prowl', 'Dead Dance')}, Idle=dict(posture=.1, lean=0), Shamble=dict(lean=2)),
         'tl003_wingedmech_black': {**{k: BLADES for k in ('Idle', 'Walk', 'Run', 'Stalk', 'Jump', 'Nod')}, 'Evade': dict(own=.7, wide=8), 'Victory': dict(own=.6, wide=10), 'Samba': dict(own=.75, wide=10)},
         'mech': {'Run': dict(trunk=.3, lean=3, swing=.5), 'Evade': dict(trunk=.35), 'Hip-Hop': dict(own=.5, trunk=.6, pitch=.4)}}
RESKIN = {'tl030_zombie_gray_suit': 'LR', 'tl032_zombie_exposed_torso': 'R', 'tl033_zombie_hoodie': 'LR'}      # arms grown together with the body
ALIVE = {'trooper', 'walker', 'tl048_soldier_olive_green', 'tl019_werewolf_gray', *Z_}
# fingers (index pair, ring pair, thumb): 0 open, .3 as sculpted, 1 a fist; or a list of (time, three numbers)
GRIPS = [(r'^(Run|Jump|Dodge|Sprint)', (.78, .85, .7)), (r'^(Jog|Crouch|Walk|March|Sneak|Take Cover)', (.48, .56, .4)), (r'Victory', (1, 1, .9)), (r'Salute', (.0, .02, .1)), (r'^(Point|Hand Signal)', (-.05, .95, .8)), (r'(Dance|Hip-Hop)', (.18, .24, .1)), (r'^(Lunge|Hungry|Swipe|Leap|Grasp)', (.0, .06, -.1)), (r'^(Scream|Howl|Snarl|Prowl)', (.08, .14, 0)), (r'Roll|Get Up|Hurdle|Duck', (.35, .45, .3))]
# how far a jaw opens in the clips that cry out, degrees: (time in shares of the clip, degrees)
JAWS = {'Scream': [(0, 2), (.12, 2), (.25, 17), (.6, 15), (.8, 6), (1, 2)], 'Lunge': [(0, 2), (.3, 5), (.45, 16), (.65, 12), (1, 2)], 'Howl': [(0, 2), (.25, 14), (.7, 12), (1, 2)], 'Collapse': [(0, 2), (.3, 8), (1, 4)], 'Hungry Run': [(0, 7), (.5, 10), (1, 7)]}
def hands(m, i):
    N = m.J['nodes']; g = [k for k, n in enumerate(N) if n.get('name') in ('grip.L', 'grip.R')]
    for a in m.J['animations']:
        v = None if any(c['target'].get('node') in g for c in a['channels']) else next((v for r, v in GRIPS if re.search(r, a['name'])), None); T = check.length(m, a)
        if v:
            for k in g: a['channels'] = [c for c in a['channels'] if c['target'].get('node') != k]; a['samplers'].append(dict(input=m._new(np.array([[0.], [T]])), output=m._new(np.array([v, v], float)), interpolation='LINEAR')); a['channels'].append(dict(sampler=len(a['samplers']) - 1, target=dict(node=k, path='translation')))
        if a['name'] in JAWS and 'jaw' in m.bones and not any(c['target'].get('node') == m.node('jaw') for c in a['channels']): ex = dict(a.get('extras') or {}); kj = anatomy.JAW.get(i, {}).get('k', .9); m.play(a['name'], T, {'jaw': dict(rot=[(t * T, (d * kj * 1.3, 0, 0)) for t, d in JAWS[a['name']]])}, loop=ex.get('loop', True), speed=ex.get('speed', 0.), extend=True)
def build(i, src, out=None):
    st, want, keep = CAST[i]; live = i in ALIVE; m = Anim(i, base=('80d7b8e' if 'tl019' in i else BASE) if live else None); old = {a['name']: dict(a.get('extras') or {}) for a in m.J['animations']}; keep = [k for k in (keep.split(',') if keep is not None else old) if k in old and (keep is not None or k not in want)]; m.J['animations'] = [a for a in m.J['animations'] if a['name'] in [*keep, 'Style Pose']]; b = Body(m)
    if i in RESKIN and 'twist.L' not in m.bones: reskin(b, sides=RESKIN[i]); b = Body(m)
    t_ = tpose.tee(m)      # the rule: everything counts from the T-pose
    if t_ is not None: print('  T-pose; head was turned, tilted', np.round(t_, 1)); b = Body(m)
    if live: anatomy.add(m); b = Body(m)
    w = [x for x in m.bones if x.startswith('wing')]
    if w: b.trail(w)
    for k in keep:
        if 'Collapse' in k or 'Kneel' in k: continue
        if check.look(m, b, only=[k], quiet=True): b.redo(k); print('  legs solved again:', k)
    for n, (c, ch, *cut) in want.items():
        t = TWEAK.get(i, {}).get(n, {}); s = st.but(**{**ch, **t}); ex = {k: v for k, v in old.get(n, {}).items() if k in ('sound', 'soundAt', 'power', 'glow')}; o = src.clip(c)
        for k in ('sound', 'soundAt'):
            if k in o.ex and k not in ex and not (k == 'soundAt' and 'sound' not in ex): ex[k] = o.ex[k] * (s.tempo if k == 'soundAt' else 1)
        if cut: b.take(src, c, n, s, cut=best_loop(o, cut[0], lo=1.2), loop=True, blend=.7, **ex)
        else: b.take(src, c, n, s, **ex)
    if i in REAL: real_clips(m, b, i, old)
    if live:
        import captured; L = captured.DEAD if st.tempo > 1.3 and i != 'tl019_werewolf_gray' else captured.WOLF if 'tl019' in i else captured.SOLDIER; captured.go(m, b, L, st, dead=L is captured.DEAD); want = {**want, **{n: 0 for n in L}}; hands(m, i)
    rw = REAL.get(i, {}); m.order(*[x for n in want for x in ([n] + ([r for r in rw if r not in want] if n in ('Walk', 'Shamble') else []))], *[k for k in keep if k != 'Display'], 'Style Pose', 'Display'); bad = check.look(m, b); m.save(out); return bad
if __name__ == '__main__':
    av = sys.argv[1:]; out = av[av.index('--out') + 1] if '--out' in av else None; src = Source(); n = 0
    kind = av[av.index('--as') + 1] if '--as' in av else None; ids = [x for x in av if x not in ('--out', out, '--as', kind)]
    if kind: CAST.update({i: KIND[kind] for i in ids})
    if '--real' in av: [(print(i), real(i, out)) for i in ([x for x in ids if x != '--real'] or REAL)]; sys.exit()
    for i in ids or [i for i in CAST if not i.startswith(('tl00', 'mech'))]: print(i); n += build(i, src, out)
    print('wrong:', n); sys.exit(bool(n))
