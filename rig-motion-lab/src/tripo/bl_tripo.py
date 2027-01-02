"""Tripo GLB -> clean, rigged Lab parts. Runs inside Blender (4.x or 5.x), no add-ons needed.

    blender -b -P bl_tripo.py -- tripo.glb spec.json out.glb

What it does, in order (all driven by spec.json, see spec_example.json and README.md):
  1. Import the Tripo GLB, apply transforms, turn it (spec "turn", degrees about up) and scale it to real size
     (spec "size": {"axis": height|length|width, "metres": N}); stand it on the ground, centred.
  2. Split it into the spec's parts. A mesh or material whose name contains one of a part's "match" words goes
     to that part (Tripo segmentation names). Everything else is split face by face: a face goes to the
     smallest part "box" that holds its centre, else to the nearest box.
  3. Each part is cleaned (merge doubles, loose bits, normals) and then, by its "retopo" mode:
       keep      as is
       decimate  collapse to "faces" triangles; UVs and textures survive, no bake
       quad      QuadriFlow quads near "faces"; new UVs; colour and normal baked from the Tripo part
       rebuild   the part is replaced by the hand-set shapes in "rebuild" (box, cyl, sphere, each with
                 centre, size, rotation, bevel); new UVs; colour and normal baked from the Tripo part
  4. Rig. "rigid": one armature from the spec's bones, every part parented to its bone (no weights).
     "skinned": keep Tripo's own armature if the GLB has one (bones renamed by "bone_map"), else build the
     spec's armature and bind the body with automatic weights; parts with "bone" set stay rigid on that bone.
  5. Export a GLB (+Y up, front +Z) for lab_import.py.
  6. Writes <out>_front/side/back/top.png previews and <out>_report.json (parts, triangles, warnings).
Coordinates in the spec are Lab coordinates: metres, +Y up, front +Z, the model's left +X. The ground is y=0.
"""
import bpy, bmesh, sys, os, json, math
from mathutils import Vector, Matrix

argv = sys.argv[sys.argv.index('--') + 1:]
SRC, SPEC, OUT = argv[0], argv[1], argv[2]
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import specs  # noqa: E402
spec = specs.load(SPEC)
REPORT = {'source': os.path.basename(SRC), 'warnings': specs.check(spec), 'parts': {}}
TEXDIR = OUT.rsplit('.', 1)[0] + '_bake'


def L2B(v):
    """Lab (glTF, +Y up, front +Z) to Blender (+Z up, front -Y)."""
    return Vector((v[0], -v[2], v[1]))


def log(*a):
    print('[tripo]', *a, flush=True)


# ---------- 1. import, turn, scale ----------
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
shapes = {pb.custom_shape for a in bpy.data.objects if a.type == 'ARMATURE' for pb in a.pose.bones if pb.custom_shape}
for o in list(bpy.data.objects):   # bone display shapes the importer makes are not part of the model
    if o in shapes or any(c.name.startswith('glTF_not_exported') for c in o.users_collection):
        bpy.data.objects.remove(o)
meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH' and len(o.data.polygons)]
arm_src = next((o for o in bpy.context.scene.objects if o.type == 'ARMATURE'), None)
log('imported', len(meshes), 'meshes', 'with armature' if arm_src else 'no armature')
if arm_src and spec.get('kind') == 'rigid':
    for o in meshes:
        for m in [m for m in o.modifiers if m.type == 'ARMATURE']:
            o.modifiers.remove(m)
    arm_src = None
bpy.ops.object.select_all(action='DESELECT')
for o in bpy.context.scene.objects:
    o.select_set(True)
bpy.context.view_layer.objects.active = meshes[0]
bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
for o in list(bpy.context.scene.objects):
    if o.type not in ('MESH', 'ARMATURE'):
        bpy.data.objects.remove(o)


def bounds(objs):
    lo = Vector((1e9, 1e9, 1e9))
    hi = -lo
    for o in objs:
        for v in o.data.vertices:
            p = o.matrix_world @ v.co
            lo = Vector(map(min, lo, p))
            hi = Vector(map(max, hi, p))
    return lo, hi


turn = spec.get('turn', 0)
if not isinstance(turn, (int, float)):
    log('turn', repr(turn), 'is not a number (pipeline.py resolves "auto" from the reference views); using 0')
    turn = 0
turn = math.radians(turn)
size = spec.get('size', {'axis': 'height', 'metres': 2.0})
ax = {'width': 0, 'length': 1, 'height': 2}[size['axis']]


def xform_all(Mx):
    """Move every object (meshes and Tripo's armature together, so skin binding stays right) and apply it."""
    for o in bpy.context.scene.objects:
        o.matrix_world = Mx @ o.matrix_world
    bpy.ops.object.select_all(action='SELECT')
    bpy.context.view_layer.objects.active = meshes[0]
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)


if turn:
    xform_all(Matrix.Rotation(turn, 4, 'Z'))
lo, hi = bounds(meshes)
k = size['metres'] / max(hi[ax] - lo[ax], 1e-6)
c = Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z if spec.get('origin', 'ground') == 'ground' else (lo.z + hi.z) / 2))
xform_all(Matrix.Scale(k, 4) @ Matrix.Translation(-c))
log('scale', round(k, 4), 'size', size)
REPORT['scale'] = k
for w in REPORT['warnings']:
    log('warning:', w)

# ---------- 1b. pose check: T-pose, A-pose or arms down ----------
# For people and creatures with arm bones: the angle from each shoulder down to the farthest point of that arm.
# Auto-rigging and the X Bot clips expect a T-pose (about 0 degrees). With spec "arm_pose": "auto" (default) and no
# Tripo rig, the spec's arm bones are turned down to the arms the mesh really has, so automatic weights fit.
def arm_angles():
    import numpy as np
    bmap_ = {b['name']: b for b in spec.get('bones', [])}
    pts = []
    for o in meshes:
        co = np.empty(len(o.data.vertices) * 3)
        o.data.vertices.foreach_get('co', co)
        co = co.reshape(-1, 3)
        M_ = np.array(o.matrix_world)
        pts.append(co @ M_[:3, :3].T + M_[:3, 3])
    P_ = np.concatenate(pts)
    H_ = P_[:, 2].max()
    out = {}
    for side_, sg in (('L', 1), ('R', -1)):
        b = bmap_.get('arm.' + side_)
        if not b:
            continue
        sh = L2B(b['head'])
        sel = P_[(sg * P_[:, 0] > sg * sh.x * 0.85) & (P_[:, 2] > 0.3 * H_)]
        if not len(sel):
            continue
        d = np.linalg.norm(sel - np.array(sh), axis=1)
        far = sel[int(np.argmax(d))]
        out[side_] = math.degrees(math.atan2(sh.z - far[2], sg * (far[0] - sh.x)))
    return out


if spec.get('kind') == 'skinned' and any(b['name'] == 'arm.L' for b in spec.get('bones', [])):
    ang = arm_angles()
    if ang:
        a_ = sum(ang.values()) / len(ang)
        pose = 'T-pose' if a_ < 15 else 'A-pose' if a_ < 60 else 'arms down'
        REPORT['pose'] = {'arm_angle': {k_: round(v, 1) for k_, v in ang.items()}, 'pose': pose}
        log(f'pose: {pose} (arms {a_:.0f} degrees below level)')
        fit = spec.get('arm_pose', 'auto')
        if pose != 'T-pose':
            if arm_src:
                REPORT['warnings'].append(f'{pose}: Tripo rigged it as is; the X Bot clips are corrected for the arm angle when retargeted')
            elif fit == 'auto':
                bones_ = spec.get('bones', [])
                kids = {}
                for b in bones_:
                    kids.setdefault(b.get('parent'), []).append(b['name'])
                bm_ = {b['name']: b for b in bones_}
                for side_, sg in (('L', 1), ('R', -1)):
                    if side_ not in ang or 'arm.' + side_ not in bm_:
                        continue
                    phi = -sg * math.radians(ang[side_])
                    c_, s_ = math.cos(phi), math.sin(phi)
                    piv = bm_['arm.' + side_]['head']
                    stack = ['arm.' + side_]
                    while stack:
                        b = bm_[stack.pop()]
                        for key in ('head', 'tail'):
                            if key in b and (b['name'] != 'arm.' + side_ or key == 'tail'):
                                x, y = b[key][0] - piv[0], b[key][1] - piv[1]
                                b[key] = [piv[0] + x * c_ - y * s_, piv[1] + x * s_ + y * c_, b[key][2]]
                        stack += kids.get(b['name'], [])
                log(f'arm bones turned down to fit: {({k_: round(v) for k_, v in ang.items()})} degrees')
            else:
                REPORT['warnings'].append(f'{pose}: auto-rigging and the X Bot clips work best from a T-pose image')

# ---------- 2. split into parts ----------
parts = spec.get('parts', [])
for p in parts:
    if 'box' in p:
        a, b = L2B(p['box'][0]), L2B(p['box'][1])
        p['_lo'] = Vector(map(min, a, b))
        p['_hi'] = Vector(map(max, a, b))


def part_for_name(name):
    n = name.lower()
    for p in parts:
        if any(w.lower() in n for w in p.get('match', [])):
            return p
    return None


def part_for_point(q):
    best, bv = None, 1e18
    for p in parts:
        if '_lo' not in p:
            continue
        lo_, hi_ = p['_lo'], p['_hi']
        inside = all(lo_[i] <= q[i] <= hi_[i] for i in range(3))
        vol = (hi_ - lo_).x * (hi_ - lo_).y * (hi_ - lo_).z
        if inside and vol < bv:
            best, bv = p, vol
    if best:
        return best
    for p in parts:
        if '_lo' not in p:
            continue
        d = sum(max(p['_lo'][i] - q[i], 0, q[i] - p['_hi'][i]) ** 2 for i in range(3))
        if best is None or d < bv:
            best, bv = p, d
    return best


part_objs = {}
if not parts:
    parts = [{'name': 'body', 'bone': None}]
    for o in meshes:
        part_objs.setdefault('body', []).append(o)
else:
    for o in meshes:
        p = part_for_name(o.name)
        if p is None and len(o.data.materials) == 1 and o.data.materials[0]:
            p = part_for_name(o.data.materials[0].name)
        if p is not None:
            part_objs.setdefault(p['name'], []).append(o)
            continue
        # face by face into boxes
        bm = bmesh.new()
        bm.from_mesh(o.data)
        groups = {}
        for f in bm.faces:
            q = f.calc_center_median()
            pp = part_for_point(q)
            groups.setdefault(pp['name'] if pp else parts[0]['name'], []).append(f.index)
        bm.free()
        for name, idx in groups.items():
            dup = o.copy()
            dup.data = o.data.copy()
            bpy.context.collection.objects.link(dup)
            bm = bmesh.new()
            bm.from_mesh(dup.data)
            keep = set(idx)
            bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.index not in keep], context='FACES')
            bm.to_mesh(dup.data)
            bm.free()
            dup['_split'] = 1
            part_objs.setdefault(name, []).append(dup)
        bpy.data.objects.remove(o)

objs = {}
for p in parts:
    lst = part_objs.get(p['name'], [])
    if not lst and not p.get('rebuild'):
        log('part', p['name'], 'got no faces')
        continue
    if not lst:
        me = bpy.data.meshes.new(p['name'])
        lst = [bpy.data.objects.new(p['name'], me)]
        bpy.context.collection.objects.link(lst[0])
    bpy.ops.object.select_all(action='DESELECT')
    for o in lst:
        o.select_set(True)
    bpy.context.view_layer.objects.active = lst[0]
    was_split = any(x.get('_split') for x in lst)
    if len(lst) > 1:
        bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    if was_split:
        o['_split'] = 1
    o.name = p['name']
    o.data.name = p['name']
    objs[p['name']] = o


# ---------- 3. clean and retopo ----------
def clean(o):
    bm = bmesh.new()
    bm.from_mesh(o.data)
    d = max(o.dimensions) * 1e-5 if max(o.dimensions) > 0 else 1e-6
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=d)
    loose = [v for v in bm.verts if not v.link_faces]
    bmesh.ops.delete(bm, geom=loose, context='VERTS')
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(o.data)
    bm.free()


def cap(o):
    """Close the open holes a box split leaves at a joint, so a rigid part does not look hollow when it turns."""
    bm = bmesh.new()
    bm.from_mesh(o.data)
    edges = [e for e in bm.edges if e.is_boundary]
    n = 0
    if edges:
        r = bmesh.ops.holes_fill(bm, edges=edges, sides=0)
        n = len(r['faces'])
        bmesh.ops.triangulate(bm, faces=r['faces'])
    bm.to_mesh(o.data)
    bm.free()
    return n


def shade(o, angle, weighted=False):
    activate(o)
    try:
        bpy.ops.object.shade_smooth_by_angle(angle=math.radians(angle), keep_sharp_edges=True)
    except (TypeError, RuntimeError, AttributeError):
        for poly in o.data.polygons:
            poly.use_smooth = True
    if weighted:
        mod = o.modifiers.new('wn', 'WEIGHTED_NORMAL')
        mod.keep_sharp = True
        bpy.ops.object.modifier_apply(modifier='wn')


def transfer_weights(src, dst):
    for vg in src.vertex_groups:
        if vg.name not in dst.vertex_groups:
            dst.vertex_groups.new(name=vg.name)
    activate(dst)
    mod = dst.modifiers.new('wt', 'DATA_TRANSFER')
    mod.object = src
    mod.use_vert_data = True
    mod.data_types_verts = {'VGROUP_WEIGHTS'}
    mod.vert_mapping = 'POLYINTERP_NEAREST'
    mod.layers_vgroup_select_src = 'ALL'
    mod.layers_vgroup_select_dst = 'NAME'
    bpy.ops.object.modifier_move_to_index(modifier='wt', index=0)
    bpy.ops.object.modifier_apply(modifier='wt')
    if not any(m.type == 'ARMATURE' for m in dst.modifiers):
        am = next((m for m in src.modifiers if m.type == 'ARMATURE'), None)
        if am:
            dst.modifiers.new('Armature', 'ARMATURE').object = am.object


def tex_size(o, p):
    """Bake size: the spec's, or "auto" from the part's surface area at spec bake.texel metres per texel."""
    b = dict(spec.get('bake', {}), **(p.get('bake') if isinstance(p.get('bake'), dict) else {}))
    if isinstance(p.get('bake'), int):
        return p['bake']
    if b.get('size', 'auto') != 'auto':
        return b['size']
    area = sum(poly.area for poly in o.data.polygons)
    side = (area * 1.6) ** 0.5 / b.get('texel', 0.004)
    s = 128
    while s < side and s < b.get('max', 2048):
        s *= 2
    return s


def tris(o):
    return sum(len(p.vertices) - 2 for p in o.data.polygons)


def activate(o):
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o


def make_shape(s, name):
    kind = s.get('shape', 'box')
    ctr = L2B(s.get('centre', [0, 0, 0]))
    sz = s.get('size', [0.1, 0.1, 0.1])
    if kind == 'box':
        bpy.ops.mesh.primitive_cube_add(size=1)
    elif kind == 'cyl':
        bpy.ops.mesh.primitive_cylinder_add(vertices=s.get('sides', 24), radius=0.5, depth=1)
    else:
        bpy.ops.mesh.primitive_uv_sphere_add(segments=s.get('sides', 24), ring_count=12, radius=0.5)
    o = bpy.context.active_object
    o.name = name
    # size and rot are in Lab axes; a cylinder's length runs along Lab y (up) before rotation
    rx, ry, rz = (math.radians(a) for a in s.get('rot', [0, 0, 0]))
    R = Matrix.Rotation(-rz, 4, 'Y') @ Matrix.Rotation(ry, 4, 'Z') @ Matrix.Rotation(rx, 4, 'X')
    S = Matrix.Diagonal((sz[0], sz[2], sz[1], 1))
    o.matrix_world = Matrix.Translation(ctr) @ R @ S
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    if s.get('bevel', 0) > 0:
        mod = o.modifiers.new('bev', 'BEVEL')
        mod.width = s['bevel']
        mod.segments = s.get('segments', 2)
        mod.limit_method = 'ANGLE'
        bpy.ops.object.modifier_apply(modifier='bev')
    return o


def bake(src, dst, size, name):
    """Bake base colour and a tangent normal map from the Tripo part (src) onto dst."""
    import os
    os.makedirs(TEXDIR, exist_ok=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = 4
    activate(dst)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.01)
    bpy.ops.object.mode_set(mode='OBJECT')
    mat = bpy.data.materials.new(name + '_mat')
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes['Principled BSDF']
    src_mat = src.data.materials[0] if src.data.materials else None
    if src_mat and src_mat.use_nodes and 'Principled BSDF' in src_mat.node_tree.nodes:
        sb = src_mat.node_tree.nodes['Principled BSDF']
        bsdf.inputs['Metallic'].default_value = sb.inputs['Metallic'].default_value
        bsdf.inputs['Roughness'].default_value = sb.inputs['Roughness'].default_value
    dst.data.materials.clear()
    dst.data.materials.append(mat)
    out = {}
    for kind in ('DIFFUSE', 'NORMAL'):
        img = bpy.data.images.new(f'{name}_{kind.lower()}', size, size, alpha=False)
        img.colorspace_settings.name = 'sRGB' if kind == 'DIFFUSE' else 'Non-Color'
        tn = nt.nodes.new('ShaderNodeTexImage')
        tn.image = img
        nt.nodes.active = tn
        bpy.ops.object.select_all(action='DESELECT')
        src.select_set(True)
        dst.select_set(True)
        bpy.context.view_layer.objects.active = dst
        sc.render.bake.use_selected_to_active = True
        sc.render.bake.cage_extrusion = max(dst.dimensions) * 0.03
        sc.render.bake.max_ray_distance = max(dst.dimensions) * 0.08
        sc.render.bake.margin = 8
        if kind == 'DIFFUSE':
            sc.render.bake.use_pass_direct = False
            sc.render.bake.use_pass_indirect = False
            sc.render.bake.use_pass_color = True
        bpy.ops.object.bake(type=kind)
        img.filepath_raw = f'{TEXDIR}/{img.name}.png'
        img.file_format = 'PNG'
        img.save()
        out[kind] = tn
    nt.links.new(out['DIFFUSE'].outputs['Color'], bsdf.inputs['Base Color'])
    nm = nt.nodes.new('ShaderNodeNormalMap')
    nt.links.new(out['NORMAL'].outputs['Color'], nm.inputs['Color'])
    nt.links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])
    nt.nodes.active = out['DIFFUSE']


def material_overlay(o, maps, name):
    """Lay a Material Manager material (maps baked by materials/ptg_bake.cjs, tiling in metres) over a part that was
    just baked (bake() gave it new UVs, <name>_diffuse and <name>_normal). The tiled maps are projected from three
    sides in object space, baked into the part's UVs, then combined: "detail" keeps Tripo's colours and adds the
    material's variation, relief and roughness; "replace" uses the material's own colour. Writes <name>_height.png
    (the material's relief in the part's UVs) for the parallax maps."""
    import numpy as np
    sc = bpy.context.scene
    d = maps['dir']
    mat = o.data.materials[0]
    nt = mat.node_tree
    diff = next(n for n in nt.nodes if n.type == 'TEX_IMAGE' and n.image and n.image.name.endswith('_diffuse')).image
    nrm_n = next(n for n in nt.nodes if n.type == 'TEX_IMAGE' and n.image and n.image.name.endswith('_normal'))
    W, H = diff.size
    tmp = bpy.data.materials.new(name + '_proj')
    tmp.use_nodes = True
    tn = tmp.node_tree
    for n in list(tn.nodes):
        tn.nodes.remove(n)
    outn = tn.nodes.new('ShaderNodeOutputMaterial')
    em = tn.nodes.new('ShaderNodeEmission')
    tn.links.new(em.outputs['Emission'], outn.inputs['Surface'])
    tc = tn.nodes.new('ShaderNodeTexCoord')
    mp = tn.nodes.new('ShaderNodeMapping')
    k = 1.0 / max(maps.get('tile_m', 1.0) * maps.get('scale', 1.0), 1e-4)
    mp.inputs['Scale'].default_value = (k, k, k)
    tn.links.new(tc.outputs['Object'], mp.inputs['Vector'])
    src = tn.nodes.new('ShaderNodeTexImage')
    src.projection = 'BOX'
    src.projection_blend = 0.25
    tn.links.new(mp.outputs['Vector'], src.inputs['Vector'])
    tn.links.new(src.outputs['Color'], em.inputs['Color'])
    target = tn.nodes.new('ShaderNodeTexImage')
    o.data.materials[0] = tmp
    sc.render.bake.use_selected_to_active = False
    sc.render.bake.margin = 8
    got = {}
    for key, cs in (('color', 'sRGB'), ('height', 'Non-Color'), ('rough', 'Non-Color'), ('ao', 'Non-Color')):
        im = bpy.data.images.load(os.path.join(d, key + '.png'), check_existing=False)
        im.colorspace_settings.name = cs
        src.image = im
        out = bpy.data.images.new(f'{name}_m{key}', W, H, alpha=False, float_buffer=(key == 'height'))
        out.colorspace_settings.name = cs
        target.image = out
        tn.nodes.active = target
        activate(o)
        bpy.ops.object.bake(type='EMIT')
        a = np.empty(W * H * 4, np.float32)
        out.pixels.foreach_get(a)
        got[key] = a.reshape(H, W, 4)[..., :3]
    o.data.materials[0] = mat
    a = np.empty(W * H * 4, np.float32)
    diff.pixels.foreach_get(a)
    tri = a.reshape(H, W, 4)[..., :3]
    mcol, ao = got['color'], got['ao'][..., :1]
    mode = maps.get('mode', 'detail')
    if mode == 'replace':
        col = mcol * (0.35 + 0.65 * ao)
    else:   # Tripo's colour, with the material's own light and dark and its crevices
        lum = mcol.mean(2, keepdims=True)
        ratio = lum / max(float(lum.mean()), 1e-3)
        s_ = maps.get('strength', 0.6)
        col = tri * (1 - s_ + s_ * ratio) * (0.5 + 0.5 * ao)
    col = np.clip(col, 0, 1)
    diff.pixels.foreach_set(np.concatenate([col, np.ones((H, W, 1), np.float32)], 2).ravel())
    diff.save()
    # relief: tangent normals from the material's height in UV space, laid over the baked Tripo normals (whiteout blend)
    h = got['height'][..., 0]
    texel = maps.get('tile_m', 1.0) / max(maps.get('res', 512), 1)
    gy, gx = np.gradient(h)
    depth = maps.get('depth', 0.03) * maps.get('relief', 1.0)
    px_m = max(o.dimensions) / max(W, 1) * 1.6
    sx, sy = -gx * depth / px_m, -gy * depth / px_m
    a2 = np.empty(W * H * 4, np.float32)
    nrm_n.image.pixels.foreach_get(a2)
    n1 = a2.reshape(H, W, 4)[..., :3] * 2 - 1
    n2 = np.dstack([sx, sy, np.ones_like(sx)])
    nb = np.dstack([n1[..., 0] + n2[..., 0], n1[..., 1] + n2[..., 1], n1[..., 2] * n2[..., 2]])
    nb /= np.maximum(np.linalg.norm(nb, axis=2, keepdims=True), 1e-6)
    nrm_n.image.pixels.foreach_set(np.concatenate([nb * 0.5 + 0.5, np.ones((H, W, 1), np.float32)], 2).ravel())
    nrm_n.image.save()
    # roughness from the material; metal as a value
    rimg = bpy.data.images.new(f'{name}_rough', W, H, alpha=False)
    rimg.colorspace_settings.name = 'Non-Color'
    r = got['rough'][..., :1]
    rimg.pixels.foreach_set(np.concatenate([np.repeat(r, 3, 2), np.ones((H, W, 1), np.float32)], 2).ravel())
    rimg.filepath_raw = f'{TEXDIR}/{rimg.name}.png'
    rimg.file_format = 'PNG'
    rimg.save()
    bsdf = nt.nodes['Principled BSDF']
    rn = nt.nodes.new('ShaderNodeTexImage')
    rn.image = rimg
    nt.links.new(rn.outputs['Color'], bsdf.inputs['Roughness'])
    bsdf.inputs['Metallic'].default_value = maps.get('metal', 0.0)
    mat.name = f'{name} {maps.get("id", "material")}'
    hp = f'{TEXDIR}/{name}_height.png'
    hh = (np.clip(h, 0, 1) * 255).astype(np.uint8)[::-1]   # Blender rows run bottom-up
    try:
        import cv2
        cv2.imwrite(hp, hh)
    except ImportError:
        himg = bpy.data.images.new(f'{name}_height', W, H, alpha=False)
        himg.pixels.foreach_set(np.concatenate([np.repeat(h[..., None], 3, 2), np.ones((H, W, 1), np.float32)], 2).ravel())
        himg.filepath_raw = hp
        himg.file_format = 'PNG'
        himg.save()
    HEIGHTS[mat.name] = {'height': hp, 'depth': maps.get('depth', 0.03), 'material': maps.get('id')}
    bpy.data.materials.remove(tmp)
    return mat.name


HEIGHTS = {}
retopo_all = spec.get('retopo', {'mode': 'keep'})
for p in parts:
    o = objs.get(p['name'])
    if o is None:
        continue
    clean(o)
    rt = dict(retopo_all, **p.get('retopo', {}))
    mode = 'rebuild' if p.get('rebuild') else rt.get('mode', 'keep')
    before = tris(o)
    if mode == 'decimate' and before > rt.get('faces', 20000):
        activate(o)
        mod = o.modifiers.new('dec', 'DECIMATE')
        mod.ratio = rt.get('faces', 20000) / before
        bpy.ops.object.modifier_apply(modifier='dec')
    elif mode in ('quad', 'rebuild'):
        if mode == 'quad':
            lowp = o.copy()
            lowp.data = o.data.copy()
            bpy.context.collection.objects.link(lowp)
            activate(lowp)
            try:
                bpy.ops.object.quadriflow_remesh(target_faces=max(100, rt.get('faces', 8000) // 2), use_preserve_sharp=True)   # faces = triangles; QuadriFlow counts quads
            except RuntimeError as e:
                log('quadriflow failed on', p['name'], e, '- decimating instead')
                mod = lowp.modifiers.new('dec', 'DECIMATE')
                mod.ratio = min(1, rt.get('faces', 8000) / max(before, 1))
                bpy.ops.object.modifier_apply(modifier='dec')
        else:
            shapes = [make_shape(s, f"{p['name']}_s{i}") for i, s in enumerate(p['rebuild'])]
            activate(shapes[0])
            for s in shapes:
                s.select_set(True)
            if len(shapes) > 1:
                bpy.ops.object.join()
            lowp = bpy.context.active_object
        lowp.name = p['name'] + '_low'
        if o.vertex_groups:   # Tripo's skin weights: carry them over to the new mesh, keep the armature modifier
            transfer_weights(o, lowp)
        if len(o.data.polygons):
            bake(o, lowp, tex_size(lowp, p), p['name'])
        bpy.data.objects.remove(o)
        lowp.name = p['name']
        o = lowp
        objs[p['name']] = o
    activate(o)
    if p.get('_maps') and len(o.data.polygons):
        if mode in ('keep', 'decimate'):   # give the part its own UVs and texture first (Tripo's paint baked onto it)
            lowp = o.copy()
            lowp.data = o.data.copy()
            bpy.context.collection.objects.link(lowp)
            if o.vertex_groups:
                pass   # copy() keeps the weights and the armature modifier
            bake(o, lowp, tex_size(lowp, p), p['name'])
            bpy.data.objects.remove(o)
            lowp.name = p['name']
            o = lowp
            objs[p['name']] = o
        mname = material_overlay(o, p['_maps'], p['name'])
        log(f"part {p['name']}: material {p['_maps'].get('id')} ({p['_maps'].get('mode', 'detail')})")
    capped = cap(o) if o.get('_split') and spec.get('kind', 'rigid') == 'rigid' and p.get('cap', spec.get('cap', True)) else 0
    shade(o, p.get('smooth_angle', spec.get('smooth_angle', 35 if spec.get('kind', 'rigid') == 'rigid' else 70)), mode == 'rebuild')
    log(f"part {p['name']}: {mode}, {before} -> {tris(o)} tris" + (f', {capped} holes capped' if capped else ''))
    lo_, hi_ = bounds([o])
    REPORT['parts'][p['name']] = {'mode': mode, 'bone': p.get('bone'), 'tris_in': before, 'tris_out': tris(o), 'holes_capped': capped,
                                  'auto_box': bool(p.get('_auto_box')), 'size_m': [round(hi_.x - lo_.x, 3), round(hi_.z - lo_.z, 3), round(hi_.y - lo_.y, 3)]}

# ---------- 4. rig ----------
kind = spec.get('kind', 'rigid')
bones = spec.get('bones', [])
arm = arm_src
if arm and spec.get('bone_map'):
    for b in arm.data.bones:
        if b.name in spec['bone_map']:
            b.name = spec['bone_map'][b.name]
    for o in bpy.context.scene.objects:   # the skin weights are vertex groups named after the bones: rename them too
        if o.type == 'MESH':
            for vg in o.vertex_groups:
                if vg.name in spec['bone_map']:
                    vg.name = spec['bone_map'][vg.name]
# "pivot" on a part moves its bone's head (and tail, by the same amount) to the part's centre, top or bottom;
# wheels pivot on their centre unless the part says otherwise. Fixes wobbling wheels and guessed joints.
bmap = {b['name']: b for b in bones}
for p in parts:
    pv = p.get('pivot', 'centre' if (p.get('bone') or '').startswith('wheel') else None)
    o = objs.get(p['name'])
    if not pv or o is None or p.get('bone') not in bmap or not len(o.data.vertices):
        continue
    lo_, hi_ = bounds([o])
    c = (lo_ + hi_) / 2
    if pv == 'top':
        c.z = hi_.z
    elif pv == 'bottom':
        c.z = lo_.z
    lab_c = [c.x, c.z, -c.y]
    b = bmap[p['bone']]
    d = [lab_c[i] - b['head'][i] for i in range(3)]
    b['head'] = lab_c
    if 'tail' in b:
        b['tail'] = [b['tail'][i] + d[i] for i in range(3)]
    log(f"pivot of {b['name']} moved by {[round(x, 3) for x in d]}")
if arm is None and bones:
    ad = bpy.data.armatures.new('rig')
    arm = bpy.data.objects.new('rig', ad)
    bpy.context.collection.objects.link(arm)
    activate(arm)
    bpy.ops.object.mode_set(mode='EDIT')
    eb = {}
    unit = size['metres'] * 0.06
    for b in bones:
        e = ad.edit_bones.new(b['name'])
        e.head = L2B(b['head'])
        kids = [c for c in bones if c.get('parent') == b['name']]
        tail = L2B(b['tail']) if 'tail' in b else (L2B(kids[0]['head']) if kids else e.head + Vector((0, 0, unit)))
        if (tail - e.head).length < 1e-4:
            tail = e.head + Vector((0, 0, unit))
        e.tail = tail
        e.use_deform = True
        eb[b['name']] = e
    for b in bones:
        if b.get('parent'):
            eb[b['name']].parent = eb[b['parent']]
    bpy.ops.object.mode_set(mode='OBJECT')
if arm:
    body = [o for n, o in objs.items() if not next(p for p in parts if p['name'] == n).get('bone')]
    for p in parts:
        o = objs.get(p['name'])
        if o is None or not p.get('bone'):
            continue
        if p['bone'] not in arm.data.bones:
            log('missing bone', p['bone'], 'for part', p['name'])
            continue
        mw = o.matrix_world.copy()
        o.parent = arm
        o.parent_type = 'BONE'
        o.parent_bone = p['bone']
        bpy.context.view_layer.update()
        o.matrix_world = mw
    if body and kind == 'skinned':
        activate(body[0])
        for o in body:
            o.select_set(True)
        if arm_src:
            for o in body:
                o.parent = arm
        else:
            arm.select_set(True)
            bpy.context.view_layer.objects.active = arm
            bpy.ops.object.parent_set(type='ARMATURE_AUTO')
    log('rig:', kind, len(arm.data.bones), 'bones')

# ---------- 5. preview renders and report ----------
def previews(base, res=512):
    """Front, side and top orthographic renders (flat shaded, textured) to check against the sheet."""
    sc = bpy.context.scene
    sc.render.engine = 'BLENDER_WORKBENCH'
    sc.display.shading.light = 'STUDIO'
    sc.display.shading.color_type = 'TEXTURE'
    sc.render.resolution_x = sc.render.resolution_y = res
    sc.render.film_transparent = True
    meshes_ = [o for o in sc.objects if o.type == 'MESH']
    lo_, hi_ = bounds(meshes_)
    ctr = (lo_ + hi_) / 2
    ext = max(hi_ - lo_) * 1.1
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    sc.collection.objects.link(cam)
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = ext
    sc.camera = cam
    out = []
    views = {'front': ((0, -1, 0), (math.radians(90), 0, 0)), 'side': ((1, 0, 0), (math.radians(90), 0, math.radians(90))),
             'back': ((0, 1, 0), (math.radians(90), 0, math.radians(180))), 'top': ((0, 0, 1), (0, 0, 0))}
    for name, (d, rot) in views.items():
        cam.location = ctr + Vector(d) * ext * 2
        cam.rotation_euler = rot
        cam.data.clip_end = ext * 5
        sc.render.filepath = f'{base}_{name}.png'
        bpy.ops.render.render(write_still=True)
        out.append(sc.render.filepath)
    bpy.data.objects.remove(cam)
    return out


base = OUT.rsplit('.', 1)[0]
if spec.get('previews', True):
    try:
        REPORT['previews'] = previews(base)
        log('previews', REPORT['previews'])
    except Exception as e:
        log('previews failed:', e)
if HEIGHTS:
    os.makedirs(TEXDIR, exist_ok=True)
    json.dump(HEIGHTS, open(os.path.join(TEXDIR, 'heights.json'), 'w'), indent=1)
    REPORT['material_heights'] = HEIGHTS
REPORT['tris_total'] = sum(v['tris_out'] for v in REPORT['parts'].values())
REPORT['rig'] = {'kind': kind, 'bones': len(arm.data.bones) if arm else 0, 'tripo_rig': bool(arm_src)}
budget = spec.get('budget', 60000)
if REPORT['tris_total'] > budget:
    REPORT['warnings'].append(f"{REPORT['tris_total']} triangles is over the budget of {budget}")
for n, v in REPORT['parts'].items():
    if v['tris_out'] == 0:
        REPORT['warnings'].append(f'part {n} is empty')
json.dump(REPORT, open(base + '_report.json', 'w'), indent=1)

# ---------- 5b. lighter copies for phones (LOD) ----------
# spec "lods": list of triangle shares, e.g. [0.35, 0.12]; default [0.35] for parts over 2000 triangles, [] turns it off.
# Each copy is named <part>__lod1, __lod2 ..., keeps the part's bone or armature, and lab_import.py hangs it on the part.
lods = spec.get('lods', [0.35])
for p in parts:
    o = objs.get(p['name'])
    if o is None or not lods or tris(o) < p.get('lod_min', spec.get('lod_min', 2000)):
        continue
    for li, ratio in enumerate(lods, 1):
        c = o.copy()
        c.data = o.data.copy()
        c.name = f"{p['name']}__lod{li}"
        bpy.context.collection.objects.link(c)
        activate(c)
        mod = c.modifiers.new('lod', 'DECIMATE')
        mod.ratio = ratio
        mod.use_collapse_triangulate = True
        bpy.ops.object.modifier_move_to_index(modifier='lod', index=0)
        bpy.ops.object.modifier_apply(modifier='lod')
        REPORT['parts'][p['name']].setdefault('lods', []).append(tris(c))
if lods:
    log('lods:', {n: v.get('lods') for n, v in REPORT['parts'].items() if v.get('lods')})
json.dump(REPORT, open(base + '_report.json', 'w'), indent=1)

# ---------- 6. export ----------
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_yup=True, export_apply=False,
                          export_animations=bool(arm_src), export_skins=True, export_image_format='AUTO')
log('wrote', OUT)
