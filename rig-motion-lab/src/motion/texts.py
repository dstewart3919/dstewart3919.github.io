"""python3 src/motion/texts.py ids...: clip list, bones, weapon and triangles in viewer.js's model texts, read from the model files themselves (run after finish.mjs)"""
import re, sys, json, subprocess; from tpose import Anim; from sculpt import REPO
ARM = {'tl001_wingedmech_dark': "Carries the library's Plasma Rifle and an energy sword.", 'tl003_wingedmech_black': 'Armed with the two long guns on its arms, each with an energy blade.', 'tl006_wingedmech_black_orange': 'Armed with the gun on its left arm, two shoulder cannons that hinge forward and a sword.', 'tl007_wingedmech_white_gray': "Carries the library's long Sci-Fi Rifle, two shoulder cannons that hinge forward and a sword.", 'tl002_hornedmech_white': "Carries the library's double-barrel Sci-Fi Rifle and a sword.", 'tl004_gundam_style_mech': "Carries the library's gray and gold Sci-Fi Rifle and a sword.", 'tl005_mech_purple_white': "Carries the library's Railspear and a sword.", 'mech': "Carries the library's Anvil Cannon and a sword."}
p = f'{REPO}/viewer.js'; s = open(p).read()
for i in sys.argv[1:]:
    k = re.search(r"id: ?['\"]" + i + "['\"]", s)
    if not k: print(i, 'has no entry'); continue
    a = k.start(); b = s.index(' },\n', a); t = o = s[a:b]; m = Anim(i, base=None); names = [c['name'] for c in m.J['animations']]
    t = re.sub(r'Clips: [^.]*\.', 'Clips: ' + ', '.join(names) + '.', t, count=1); t = re.sub(r'Rigged with \d+ bones', f'Rigged with {len(m.bones)} bones', t)
    if i in ARM: t = re.sub(r" (Armed with|Carries the library\\?'s) [^.]*\.", '', t); t = t.replace('Clips: ', (ARM[i].replace("'", "\\'") if "about: '" in t else ARM[i]) + ' Clips: ', 1)
    if 'T-pose' not in t.split('about:')[1]: t = t.replace('Clips: ', ('Rests in a T-pose; the sculpted stance is the clip Style Pose. Clips: ' if 'Style Pose' in names else 'Rests in a T-pose. Clips: ') if 'thigh.FL' not in m.bones else 'Rests standing square; the sculpted stance is the clip Style Pose. Clips: ', 1) if 'standing square' not in t else t
    n = sum(len(q['F']) for q in m.P); t = re.sub(r'[\d,]+ triangles, lighter', f'{n:,} triangles, lighter', t); s = s[:a] + t + s[b:]; print(i, len(names), 'clips', n, 'triangles', '' if t != o else '(same)')
open(p, 'w').write(s)
