"""Make a fake 'Tripo' GLB for testing the pipeline: one fused, dense, textured robot mesh, about 1 unit tall.

    blender -b -P make_test_robot.py -- test_tripo.glb [fused|separate|car]   (or python3 make_test_robot.py ..., with the bpy module)
"""
import sys, math
import bpy, numpy as np

args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
out = args[0]
MODE = args[1] if len(args) > 1 else 'fused'   # fused | separate (like Tripo Segmentation) | car | ship (engine glow at the back)
bpy.ops.wm.read_factory_settings(use_empty=True)
S = 0.5  # half scale, so the importer has to rescale


def add(kind, loc, scale, rot=(0, 0, 0)):
    if kind == 'box':
        bpy.ops.mesh.primitive_cube_add(size=1)
    elif kind == 'cyl':
        bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=0.5, depth=1)
    else:
        bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=0.5)
    o = bpy.context.active_object
    o.location = [v * S for v in loc]
    o.scale = [v * S for v in scale]
    o.rotation_euler = rot
    return o


# Blender coords: z up, front -y
if MODE == 'ship':
    R90 = (math.radians(90), 0, 0)
    parts = [add('box', (0, 0, 1.0), (3.0, 8.0, 0.8)), add('box', (0, -2.5, 1.5), (1.0, 2.0, 0.5)),
             add('cyl', (0.9, 4.2, 1.0), (0.7, 0.7, 1.2), R90), add('cyl', (-0.9, 4.2, 1.0), (0.7, 0.7, 1.2), R90)]
    names = ['hull', 'cockpit', 'engine_l', 'engine_r']
elif MODE == 'car':
    R90 = (0, math.radians(90), 0)
    parts = [add('box', (0, 0, 0.75), (1.8, 4.4, 0.7)), add('box', (0, 0.3, 1.3), (1.5, 2.0, 0.5))]
    for x in (0.8, -0.8):
        for y in (-1.4, 1.35):
            parts.append(add('cyl', (x, y, 0.34), (0.68, 0.68, 0.28), R90))
    names = ['body', 'cabin', 'wheel_fl', 'wheel_rl', 'wheel_fr', 'wheel_rr']
else:
    parts = [add('box', (0, 0, 1.3), (0.55, 0.36, 0.55)), add('sphere', (0, 0, 1.78), (0.26, 0.28, 0.3)),
             add('cyl', (0.36, 0, 1.36), (0.14, 0.14, 0.42)), add('cyl', (0.36, 0, 0.94), (0.12, 0.12, 0.4)),
             add('cyl', (-0.36, 0, 1.36), (0.14, 0.14, 0.42)), add('cyl', (-0.36, 0, 0.94), (0.12, 0.12, 0.4)),
             add('cyl', (0.14, 0, 0.5), (0.16, 0.16, 0.92)), add('cyl', (-0.14, 0, 0.5), (0.16, 0.16, 0.92)),
             add('box', (0, 0, 1.0), (0.4, 0.3, 0.12)), add('box', (0, -0.15, 1.82), (0.18, 0.04, 0.06))]
    names = ['torso', 'head', 'upper_arm_left', 'forearm_left', 'upper_arm_right', 'forearm_right', 'leg_left', 'leg_right', 'pelvis', 'visor']
for o, nm in zip(parts, names):
    o.name = nm
bpy.ops.object.select_all(action='DESELECT')
for o in parts:
    o.select_set(True)
bpy.context.view_layer.objects.active = parts[0]
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
if MODE == 'fused':
    bpy.ops.object.join()
    parts = [bpy.context.active_object]
    parts[0].name = 'tripo_mesh'
for o in parts:
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    mod = o.modifiers.new('sub', 'SUBSURF')
    mod.levels = 2
    mod.subdivision_type = 'SIMPLE'
    bpy.ops.object.modifier_apply(modifier='sub')
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(island_margin=0.01)
    bpy.ops.object.mode_set(mode='OBJECT')
N = 512
y, x = np.mgrid[0:N, 0:N]
img = np.zeros((N, N, 4), np.float32)
base = np.array([0.42, 0.46, 0.5])
panel = ((x // 32 + y // 32) % 2) * 0.08
seam = ((x % 32) < 2) | ((y % 32) < 2)
img[..., :3] = base + panel[..., None]
img[seam, :3] = 0.15
img[(y % 128 > 60) & (y % 128 < 66), :3] = [0.2, 0.9, 1.0]
img[..., 3] = 1
im = bpy.data.images.new('tripo_albedo', N, N)
im.pixels = img.ravel()
im.pack()
mat = bpy.data.materials.new('tripo_material')
mat.use_nodes = True
tn = mat.node_tree.nodes.new('ShaderNodeTexImage')
tn.image = im
mat.node_tree.links.new(tn.outputs['Color'], mat.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
for o in parts:
    o.data.materials.append(mat)
if MODE == 'ship':   # engines: a bright orange material, so their back caps read as engine glow
    im2 = bpy.data.images.new('engine_glow', 256, 256)
    yy, xx = np.mgrid[0:256, 0:256]
    hot = (((xx % 16) - 8) ** 2 + ((yy % 16) - 8) ** 2) < 20   # hot dots on dark metal: glow stands out from its surroundings
    px = np.zeros((256, 256, 4), np.float32)
    px[..., :3] = 0.18
    px[hot, :3] = [1.0, 0.55, 0.1]
    px[..., 3] = 1
    im2.pixels = px.ravel()
    im2.pack()
    m2 = bpy.data.materials.new('engine_material')
    m2.use_nodes = True
    t2 = m2.node_tree.nodes.new('ShaderNodeTexImage')
    t2.image = im2
    m2.node_tree.links.new(t2.outputs['Color'], m2.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
    for o in parts[2:]:
        o.data.materials.clear()
        o.data.materials.append(m2)
print('test model tris', sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in parts))
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB')
