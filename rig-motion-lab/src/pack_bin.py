"""Models as plain binary for a copy of the site with a size limit (the playable artifact: 256 MB a version): python3 src/pack_bin.py <out folder> [--light] <id> [...]
Writes <out>/bin/<id>.bin (what the script file holds, without the text coding: a quarter smaller) and <out>/packed.json with all ids given. Put both beside index.html; the <id>.js files are not needed there.
--light also codes the pictures a step tighter (WebP 86; a picture is kept as it is when that gains under 10 % or the error is above 1.4 % of full scale). Shapes, clips and the files in the repo are not touched.
xbot.js stays unpacked in the repo (src/motion reads it). For the copy: finish.mjs --no-hidden --no-lods on a copy of it (3.3 -> 0.8 MB, same picture), then its text coding off.
The playable copy is at its limit of 512 files: lab-anim.js travels at the end of lab-motion.js there, lab-arms.js, lab-fight.js and lab-move.js (in this order) at the end of lab-fx.js, lab-nav.js at the end of lab-app.js, and their script lines are taken out of index.html."""
import sys, os, re, base64, json, zlib, struct, io
from multiprocessing import Pool
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
TIGHT = {i: (80, 7.) for i in ('rex', 'v108_abrams_single', 'v107_abrams_multi', 'tl044_spaceship_dark_gray_bulky', 'tl047_fighter_jet_white', 'tl008_quadruped_white', 'tl009_robotic_wolf_white_gold', 'tl010_robotic_beast_blue', 'tl011_robotic_lion_olive', 'tl012_robotic_wolf_brown', 'tl013_robotic_wolf_white_gray', 'tl015_scifi_rifle_gray_gold', 'tl036_spaceship_blue_gray_orange', 'tl039_spaceship_bronze_blue_slender', 'v105_apache_multi')}      # a step tighter still: these make room for the mechs' hands and fighting clips, and for the living bodies and the motion capture
def light(z, q_=86, most=3.6):
    import numpy as np; from PIL import Image
    b = zlib.decompress(z); n = struct.unpack('<I', b[12:16])[0]; J = json.loads(b[20:20 + n]); B = b[28 + n:]; new = {}
    for x in J.get('images', []):
        if 'bufferView' not in x or x.get('mimeType') != 'image/webp': continue
        v = J['bufferViews'][x['bufferView']]; o = v.get('byteOffset', 0); d = B[o:o + v['byteLength']]; im = Image.open(io.BytesIO(d)); im.load()
        q = io.BytesIO(); im.save(q, 'WEBP', quality=q_, method=6); c = q.getvalue()
        if len(c) > .9 * len(d): continue
        e = np.asarray(im.convert('RGB'), float) - np.asarray(Image.open(io.BytesIO(c)).convert('RGB'), float)
        if (e ** 2).mean() ** .5 <= most: new[x['bufferView']] = c
    if not new: return z
    out = bytearray(); main = [k for k, v in enumerate(J['bufferViews']) if v.get('buffer', 0) == 0]; cp = {k: v['extensions'] for k, v in enumerate(J['bufferViews']) if 'extensions' in v}
    S = []                                                                                       # every stretch of the file's one buffer: plain views and packed (meshopt) ones
    for k, v in enumerate(J['bufferViews']):
        x = next((e for n_, e in v.get('extensions', {}).items() if 'meshopt' in n_), None); t = x if x else v
        if t.get('buffer', 0) == 0: S.append((t.get('byteOffset', 0), k, t))
    seen = {}
    for o, k, t in sorted(S, key=lambda s: s[0]):
        d = new.get(k) or B[o:o + t['byteLength']]; key = (o, t['byteLength'])
        if key in seen and k not in new: t['byteOffset'] = seen[key]; continue
        while len(out) % 16: out.append(0)
        seen[key] = t['byteOffset'] = len(out); t['byteLength'] = len(d); out += d
    while len(out) % 4: out.append(0)
    J['buffers'][0]['byteLength'] = len(out); j = json.dumps(J, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
    g = struct.pack('<4sII', b'glTF', 2, 28 + len(j) + len(out)) + struct.pack('<I4s', len(j), b'JSON') + j + struct.pack('<I4s', len(out), b'BIN\0') + bytes(out); q = zlib.compress(g, 9); return q if len(q) < len(z) else z
def one(a):
    i, out, li = a; lv = TIGHT.get(i, ()); b = base64.b64decode(re.search(r'"([A-Za-z0-9+/=]{200,})"', open(f'{R}/{i}.js').read())[1]); c = light(b, *lv) if li else b; open(f'{out}/bin/{i}.bin', 'wb').write(c); return len(b), len(c)
if __name__ == '__main__':
    A = [a for a in sys.argv[1:] if a != '--light']; out, ids = A[0], A[1:]; os.makedirs(out + '/bin', exist_ok=True)
    with Pool(2) as p: n = p.map(one, [(i, out, '--light' in sys.argv and i != 'xbot') for i in ids], 4)
    json.dump(ids, open(out + '/packed.json', 'w')); print(len(ids), 'models,', round(sum(a for a, _ in n) / 1e6, 1), '->', round(sum(b for _, b in n) / 1e6, 1), 'MB')
