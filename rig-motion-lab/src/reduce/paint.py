"""Painted colour moved out of the triangles into a picture. A model without texture layout keeps triangles only so the paint between them stays sharp;
with the paint in a texture those can go too.

    python3 src/reduce/paint.py <id> [--map 2048] [--try]        (--try: only say what it would save)

The colour goes to material.extras.paint {texture} with its own layout (TEXCOORD_0), used for the paint alone: the viewer keeps projecting the material's
detail from three sides as before. Colour is read from the full-detail model (the commit noted in the file). Then run finish.mjs again."""
import sys, os, json, subprocess, tempfile, io, contextlib
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, '..', 'review')]
import numpy as np, cv2
from reduce import run, gloss, clip_poses, bends

def main(mid, size=2048, dry=False):
    import animate as an
    with contextlib.redirect_stdout(io.StringIO()): m = an.Anim(mid, None)
    red = (m.J['asset'].get('extras') or {}).get('reduced'); 
    with contextlib.redirect_stdout(io.StringIO()): full = an.Anim(mid, red['commit']) if red else m
    assert len(full.P) == len(m.P), 'the model changed since it was reduced'
    dim = float(np.ptp(np.vstack([p['A']['POSITION'] for p in full.P]), 0).max()); pz = clip_poses(full) if any(bends(p['A']) for p in full.P) else [None] * len(full.P); n = 0
    for i, (p, f) in enumerate(zip(m.P, full.P)):
        M = m.J['materials'][p['mat']] if p['mat'] is not None else {}
        if 'COLOR_0' not in p['A'] or 'TEXCOORD_0' in p['A'] or len(p['F']) < 4000 or M.get('alphaMode', 'OPAQUE') != 'OPAQUE': continue
        A = {k: v for k, v in f['A'].items() if k != 'COLOR_0'}; (F, r), = run([(A, f['F'])], dim, 'lossless', poses=[pz[i]] if pz else None, rough=[gloss(m.J, p['mat'])], move=False); print(f"{M.get('name', i)}: {len(f['F'])} at full detail, {len(p['F'])} now, {len(F)} with the paint in a texture")
        if dry or len(F) > .85 * len(p['F']): continue
        import xatlas; u, G = np.unique(F, return_inverse=True); G = G.reshape(-1, 3); V, N = f['A']['POSITION'][u].astype(np.float32), f['A']['NORMAL'][u].astype(np.float32); at = xatlas.Atlas(); at.add_mesh(V, G.astype(np.uint32), N); co, po = xatlas.ChartOptions(), xatlas.PackOptions(); co.max_iterations = 2; po.resolution = size; po.padding = 3; po.bilinear = True; at.generate(co, po); vm, I, U = at[0]; print(f'   {at.chart_count} pieces, {at.width} x {at.height}, {100 * at.utilization:.0f} % used, {len(vm)} corners (were {len(p["A"]["POSITION"])})'); w, h = at.width, at.height; assert at.atlas_count == 1, 'the layout did not fit one picture'
        blob = []; o = 0
        def put(x, dt):
            nonlocal o; b = np.ascontiguousarray(x, dt).tobytes(); q = [o, len(b) // np.dtype(dt).itemsize]; b += b'\0' * (-len(b) % 4); blob.append(b); o += len(b); return q
        C = f['A']['COLOR_0']; C = C if C.shape[1] == 4 else np.hstack([C, np.ones((len(C), 1))]); J = dict(kind='paint', w=w, h=h, V=put(f['A']['POSITION'], np.float32), C=put(C, np.float32), I=put(f['F'], np.uint32), v=put(V[vm], np.float32), n=put(N[vm], np.float32), u=put(U, np.float32), i=put(I, np.uint32))
        with tempfile.TemporaryDirectory() as d:
            J.update(bin=d + '/b', out=d + '/o'); open(d + '/b', 'wb').write(b''.join(blob)); json.dump(J, open(d + '/j', 'w')); r = subprocess.run(['node', os.path.join(HERE, 'core.mjs'), d + '/j'], capture_output=True, text=True); assert not r.returncode, r.stderr[-800:]; im = np.fromfile(d + '/o', np.uint8).reshape(h, w, 4)
        W = f['A']; p['A'] = {k: v[u][vm] for k, v in W.items() if k != 'COLOR_0'}; p['A']['TEXCOORD_0'] = U; p['T'] = {k: v for k, v in f['T'].items() if k != 'COLOR_0'}; p['T']['TEXCOORD_0'] = (5126, False); p['F'] = I.astype(np.int64)
        k = size / max(w, h); im = cv2.resize(im, (round(w * k), round(h * k)), interpolation=cv2.INTER_AREA) if k < 1 else im
        from PIL import Image; q = io.BytesIO(); Image.fromarray(im, 'RGBA').save(q, 'WEBP', quality=86, alpha_quality=60, method=6); b = q.getvalue(); m.J.setdefault('images', []).append(dict(mimeType='image/webp', _new=b)); m.J.setdefault('textures', []).append(dict(extensions={'EXT_texture_webp': {'source': len(m.J['images']) - 1}})); M.setdefault('extras', {})['paint'] = dict(texture=len(m.J['textures']) - 1); n += 1; print(f'   picture {len(b) // 1024} KB')
    if n: m.J['asset']['extras']['reduced']['to'] = sum(len(p['F']) for p in m.P); m.save()
    return n
if __name__ == '__main__': av = sys.argv[1:]; main(av[0], int(av[av.index('--map') + 1]) if '--map' in av else 2048, '--try' in av)
