"""FX Lab effect -> model material. Baked swatches from bake_fx.py (colour + glow map) go through the Parallax Texture Generator
(photo -> normal and height); this module packs them as WebP and either
  - returns a material for build_hypercar.export (mat(...): _baseImage, _normalImage, _heightImage, _emisImage), or
  - patches a material of a model that is already packed as <name>.js (patch_js(...)), like px_patch does.
Tri-planar: tile = metres per repeat; depth_m = relief depth; glow = emissive strength (emissiveFactor, plus
KHR_materials_emissive_strength above 1)."""
import io, re, glob, json, zlib, base64, struct
import numpy as np
from PIL import Image
SW = '/home/claude/fxbake/swatches/'
def webp(im, q=90):
    b = io.BytesIO(); im.save(b, 'WEBP', quality=q, method=6); return b.getvalue()
def maps(slug, pmat=None, size=512, colour=True):
    """WebP blobs: colour (sRGB), normal, height, glow, from the swatch and its Parallax Texture Generator folder."""
    out = {}
    if colour: out['base'] = webp(Image.open(SW + slug + '_colour.png').convert('RGB').resize((size, size), Image.LANCZOS))
    if pmat:
        pm = lambda k: Image.open(glob.glob(pmat + '/*_' + k + '.png')[0])
        out['normal'] = webp(pm('normal_gl').convert('RGB').resize((size, size), Image.LANCZOS), 92)
        h = np.asarray(pm('height16'), np.float32); h = h / (65535 if h.max() > 255 else 255)
        out['height'] = webp(Image.fromarray((np.clip(h, 0, 1) * 255).astype(np.uint8)).convert('RGB').resize((size, size), Image.LANCZOS))
    out['emis'] = webp(Image.open(SW + slug + '_glow.png').convert('RGB').resize((size, size), Image.LANCZOS))
    return out
def emissive(glow, tint=(1, 1, 1)):
    f = [round(c * min(glow, 1.0), 4) for c in tint]; ext = {'KHR_materials_emissive_strength': {'emissiveStrength': round(glow, 3)}} if glow > 1 else {}
    return f, ext
def mat(name, slug, pmat=None, tile=0.5, depth_m=0.01, glow=1.0, tint=(1, 1, 1), size=512, colour=True, base=None, **extra):
    """A material dict for build_hypercar.export (images travel in _-prefixed keys)."""
    M = maps(slug, pmat, size, colour); f, ext = emissive(glow, tint)
    m = {'name': name, 'pbrMetallicRoughness': dict({'metallicFactor': 0.0, 'roughnessFactor': 0.6}, **(base or {})), 'emissiveFactor': f,
         'extras': {'texTile': round(2.0 / tile, 4), 'source': 'FX Lab effect: ' + slug}, '_emisImage': M['emis']}
    if ext: m['extensions'] = ext
    if colour: m['_baseImage'] = M['base']
    if pmat: m.update(_normalImage=M['normal'], _heightImage=M['height'], _depth=[round(depth_m / tile, 4)] * 2, _source='parallax-texture-generator (photo of the FX Lab ' + slug + ' bake)')
    for k, v in extra.items():
        if isinstance(v, dict) and isinstance(m.get(k), dict): m[k].update(v)
        else: m[k] = v
    return m
def patch_js(js_path, mat_name, slug, pmat=None, tile=0.5, depth_m=0.01, glow=1.0, tint=(1, 1, 1), size=512, colour=True, label=''):
    """Give a material of a packed model the effect's colour, relief (parallax) and glow map, replacing its old texture maps."""
    s = open(js_path).read(); m = re.match(r'window\.(\w+)="', s); b = zlib.decompress(base64.b64decode(s[m.end():s.rindex('"')]))
    jl = struct.unpack('<I', b[12:16])[0]; g = json.loads(b[20:20 + jl]); bin_ = bytearray(b[20 + jl + 8:])
    names = [x.get('name') for x in g['materials']]
    if mat_name not in names: print('no material', mat_name, 'in', js_path); return
    M = g['materials'][names.index(mat_name)]; ex = M.setdefault('extras', {}); mm = ex.get('matScale', 1.0); imgs = g.setdefault('images', []); texs = g.setdefault('textures', []); idx = {}
    for k, blob in maps(slug, pmat, size, colour).items():
        while len(bin_) % 4: bin_.append(0)
        g['bufferViews'].append({'buffer': 0, 'byteOffset': len(bin_), 'byteLength': len(blob)}); bin_ += blob
        imgs.append({'bufferView': len(g['bufferViews']) - 1, 'mimeType': 'image/webp', 'name': 'fx_' + slug + '_' + k}); texs.append({'extensions': {'EXT_texture_webp': {'source': len(imgs) - 1}}}); idx[k] = len(texs) - 1
    while len(bin_) % 4: bin_.append(0)
    g['buffers'][0]['byteLength'] = len(bin_)
    if 'base' in idx: M.setdefault('pbrMetallicRoughness', {})['baseColorTexture'] = {'index': idx['base']}
    if 'normal' in idx: M['normalTexture'] = {'index': idx['normal'], 'scale': 0.6}
    if 'height' in idx: ex['parallax'] = {'texture': idx['height'], 'depth': [round(depth_m / tile, 4)] * 2, 'source': 'parallax-texture-generator (photo of the FX Lab ' + slug + ' bake)'}
    M['emissiveTexture'] = {'index': idx['emis']}; f, ext = emissive(glow, tint); M['emissiveFactor'] = f
    if ext: M.setdefault('extensions', {}).update(ext)
    ex['texTile'] = round(2.0 / tile / mm, 4); ex['source'] = 'FX Lab effect: ' + (label or slug)
    eu = g.setdefault('extensionsUsed', [])
    for k in ['EXT_texture_webp'] + list((M.get('extensions') or {})):
        if k not in eu: eu.append(k)
    js = json.dumps(g, separators=(',', ':')).encode(); js += b' ' * ((-len(js)) % 4)
    out = struct.pack('<III', 0x46546C67, 2, 20 + len(js) + 8 + len(bin_)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(bin_), 0x004E4942) + bytes(bin_)
    open(js_path, 'w').write('window.' + m.group(1) + '="' + base64.b64encode(zlib.compress(out, 9)).decode() + '";\n'); print(js_path.split('/')[-1], '|', mat_name, '+ FX Lab', label or slug, '| tile %.2f m, glow %.2f' % (tile, glow))
