"""Bodies of flesh and cloth bend better: a twist bone in each forearm, and dual-quaternion bending switched on.   python3 src/motion/soft.py [ids ...] [--out folder]
  twist.L / twist.R   child of the forearm; the viewer turns it by 0.85 of the hand's twist (node.extras.drive, lab-anim.js). Skin takes it up bit by bit from elbow to wrist, so a turned hand no longer wrings the wrist.
                      Nothing to animate: it follows by itself, in old clips and in new ones.
  skin.extras.soft    0..1: how much of the bend is blended as a turn (dual quaternions) instead of as a straight mix. All the way (1) keeps the girth of a bent elbow but bulges on the outside; 0.6 to 0.75 sits between the two.
Machines stay as they are: their parts are rigid. Can be run again: what is there is left alone."""
from motion import *
SOFT = {**{i: .7 for i in ('tl048_soldier_olive_green', 'tl030_zombie_gray_suit', 'tl031_zombie_blue_carrying', 'tl032_zombie_exposed_torso', 'tl033_zombie_hoodie', 'tl049_zombie_ragged_tpose', 'walker', 'trooper')}, **{i: .6 for i in ('tl018_celestial_wolf_purple', 'tl019_werewolf_gray', 'tl020_werewolf_black_spiked', 'rex', 'stego')}}
def soften(m, k=.7, share=.85):
    """m: an Anim. Returns how many points each new bone holds"""
    N = m.J['nodes']; n = {}; m.J['skins'][0].setdefault('extras', {})['soft'] = k
    for s in 'LR':
        f, h = next((x for x in (f'forearm.{s}', f'fore.{s}') if x in m.bones), None), f'hand.{s}'; q = f'twist.{s}'
        if not f or h not in m.bones or q in m.bones: continue
        a, b = m.W[m.node(f)][:3, 3].copy(), m.W[m.node(h)][:3, 3].copy(); m.bone(q, f, a); N[m.node(q)]['extras'] = dict(drive=dict(type='twist', **{'from': h}, share=share)); jf, jq = m.bones.index(f), m.bones.index(q); ax = b - a; L2 = ax @ ax; c = 0
        for p in m.P:
            J, W = p['A']['JOINTS_0'], p['A']['WEIGHTS_0']; J = p['A']['JOINTS_0'] = J.astype(np.uint16); W = p['A']['WEIGHTS_0'] = W.astype(np.float32); u = np.clip(((p['A']['POSITION'] - a) @ ax) / L2, 0, 1); u = u * u * (3 - 2 * u); w = np.where(J == jf, W, 0).sum(1); r = np.where((w > 1e-4) & (u > .01))[0]
            if not len(r): continue
            free = W[r].argmin(1); was = W[r, free]; W[r, free] = 0; J[r, free] = jq; W[r, free] = w[r] * u[r]; W[r] = np.where(J[r] == jf, W[r] * (1 - u[r])[:, None], W[r]); W[r] /= np.maximum(W[r].sum(1, keepdims=True), 1e-9); c += len(r)
        n[q] = c
    return n
if __name__ == '__main__':
    av = sys.argv[1:]; out = av[av.index('--out') + 1] if '--out' in av else None
    for i in [x for x in av if x not in ('--out', out)] or SOFT: m = Anim(i, base=None); print(i, soften(m, SOFT.get(i, .7))); m.save(out)
