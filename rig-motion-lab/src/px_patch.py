"""Add Parallax Texture Generator maps to one material of a model that is already packed as <name>.js:
a brightness-only detail map (the model's own colours still set the hue), a normal map and a height map for
parallax, all tri-planar. The model's geometry, rig, clips and procedural skin are left as they are.
   from px_patch import patch;  patch('lab/mech.js', 0, 'ptool/out_rivets', tile=1.6, depth_m=0.02, label='Riveted steel')
tile = metres per texture repeat, depth_m = relief depth in metres."""
import sys, re, base64, zlib, json, struct
sys.path.insert(0, '/home/claude/ptool'); import pxset
def patch(js_path, mat, folder, tile, depth_m, normal=0.6, mean=0.88, contrast=0.3, size=512, label=''):
    s = open(js_path).read(); m = re.match(r'window\.(\w+)="', s); b = zlib.decompress(base64.b64decode(s[m.end():s.rindex('"')]))
    jl = struct.unpack('<I', b[12:16])[0]; g = json.loads(b[20:20 + jl]); bin_ = bytearray(b[20 + jl + 8:])
    if isinstance(mat, str):                      # a material may be named instead of numbered; a model without it is skipped
        names = [x.get('name') for x in g['materials']]
        if mat not in names: return
        mat = names.index(mat)
    M = g['materials'][mat]; ex = M.setdefault('extras', {})
    if 'parallax' in ex: print('already has parallax:', js_path, mat); return
    det, nrm, orm, hgt = pxset.pack(folder, size=size, mean=mean, contrast=contrast); imgs = g.setdefault('images', []); texs = g.setdefault('textures', []); t0 = len(texs)
    for blob, nm in ((det, 'detail'), (nrm, 'normal'), (hgt, 'height')):
        while len(bin_) % 4: bin_.append(0)
        g['bufferViews'].append({'buffer': 0, 'byteOffset': len(bin_), 'byteLength': len(blob)}); bin_ += blob
        imgs.append({'bufferView': len(g['bufferViews']) - 1, 'mimeType': 'image/webp', 'name': 'px_' + nm}); texs.append({'extensions': {'EXT_texture_webp': {'source': len(imgs) - 1}}})
    while len(bin_) % 4: bin_.append(0)
    g['buffers'][0]['byteLength'] = len(bin_); eu = g.setdefault('extensionsUsed', []); 'EXT_texture_webp' in eu or eu.append('EXT_texture_webp')
    M.setdefault('pbrMetallicRoughness', {})['baseColorTexture'] = {'index': t0}; M['normalTexture'] = {'index': t0 + 1, 'scale': normal}
    ex['texTile'] = round(2.0 / tile / ex.get('matScale', 1.0), 4); ex['parallax'] = {'texture': t0 + 2, 'depth': [round(depth_m / tile, 4)] * 2, 'source': 'parallax-texture-generator: ' + label}
    js = json.dumps(g, separators=(',', ':')).encode(); js += b' ' * ((-len(js)) % 4)
    out = struct.pack('<III', 0x46546C67, 2, 20 + len(js) + 8 + len(bin_)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(bin_), 0x004E4942) + bytes(bin_)
    open(js_path, 'w').write('window.' + m.group(1) + '="' + base64.b64encode(zlib.compress(out, 9)).decode() + '";\n'); print(js_path.split('/')[-1], '|', M.get('name'), '+', label, '| tile %.2f m' % tile)
if __name__ == '__main__':
    L = '/home/claude/lab/'; O = '/home/claude/lab_orig/'; PX = '/home/claude/ptool/out_'; import shutil
    JOBS = [('rex', 0, 'leather', 0.7, 0.03, dict(normal=0.5, contrast=0.3), 'Leather'), ('stego', 0, 'scales', 0.5, 0.04, dict(normal=0.6, contrast=0.3), 'Dragon scales'),
            ('meg', 0, 'leather', 0.5, 0.015, dict(normal=0.3, contrast=0.15, mean=0.92), 'Leather'), ('mech', 0, 'rivets', 1.6, 0.02, dict(normal=0.7, contrast=0.35), 'Riveted steel'),
            ('fighter', 0, 'scifi', 2.5, 0.012, dict(normal=0.5, contrast=0.25, mean=0.92), 'Sci-fi panels'), ('hovercar', 2, 'twill', 0.11, 0.002, dict(normal=0.3, contrast=0.38, mean=0.84), 'Woven fabric (twill)')]
    for name, mat, px, tile, dep, kw, label in JOBS:
        shutil.copy(O + name + '.js', L + name + '.js'); patch(L + name + '.js', mat, PX + px, tile, dep, label=label, **kw)
