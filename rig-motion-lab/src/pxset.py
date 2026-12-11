"""Pack a Parallax Texture Generator export folder into the four images a model material uses:
detail albedo (brightness-normalised so vertex colour still sets the hue), normal, ORM (occlusion, roughness, metal 0), height."""
import glob, io, numpy as np, cv2
from PIL import Image
def webp(bgr, q):
    b = io.BytesIO(); Image.fromarray(cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)).save(b, 'WEBP', quality=q, method=6); return b.getvalue()
def pack(folder, size=None, mean=0.8, contrast=1.0):
    g = lambda k: cv2.imread(glob.glob(folder + '/*_' + k + '.png')[0], cv2.IMREAD_UNCHANGED); g1 = lambda a: a if a.ndim == 2 else a[..., 0]
    alb = g('albedo')[..., :3].astype(np.float32); lum = alb.mean(2); det = np.clip(mean * (1 + contrast * (lum / lum.mean() - 1)), 0, 1)
    h = g('height16').astype(np.float32); h = g1(h) / (65535 if h.max() > 255 else 255)
    out = [cv2.cvtColor((det * 255).astype(np.uint8), cv2.COLOR_GRAY2BGR), g('normal_gl')[..., :3], np.dstack([np.zeros_like(g1(g('ao'))), g1(g('roughness')), g1(g('ao'))]), cv2.cvtColor((h * 255).astype(np.uint8), cv2.COLOR_GRAY2BGR)]
    if size: out = [cv2.resize(o, (size, size), interpolation=cv2.INTER_AREA) for o in out]
    return [webp(o, q) for o, q in zip(out, (90, 92, 88, 90))]
def gltf_material_bits(view, folder, depth_uv, first_image=0, **kw):
    """Returns (images, textures, material_patch) for a glTF being assembled; view(bytes) must add a bufferView and return its index."""
    blobs = pack(folder, **kw); names = ('detail', 'normal', 'orm', 'height')
    images = [{'bufferView': view(b), 'mimeType': 'image/webp', 'name': 'px_' + n} for b, n in zip(blobs, names)]
    textures = [{'extensions': {'EXT_texture_webp': {'source': first_image + i}}} for i in range(4)]
    i0 = first_image
    patch = {'pbr': {'baseColorTexture': {'index': i0}, 'metallicRoughnessTexture': {'index': i0 + 2}}, 'normalTexture': {'index': i0 + 1, 'scale': 1.0}, 'occlusionTexture': {'index': i0 + 2, 'strength': 0.9},
             'parallax': {'texture': i0 + 3, 'depth': [depth_uv, depth_uv], 'source': 'parallax-texture-generator'}}
    return images, textures, patch
