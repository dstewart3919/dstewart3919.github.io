"""Blender (headless) half of the remodel pipeline:  blender -b -P bl_build.py -- spec.json out.npz
Each part is a clean extruded outline (or a cylinder), booleans cut ports, serrations, holes and bores, a Bevel modifier chamfers every edge
sharper than 30 degrees, Weighted Normal gives flat faces crisp shading, and the result is triangulated. Per part it writes corner positions
and corner normals. Blender axes here: x = forward (muzzle), y = lateral, z = up (metres)."""
import bpy, bmesh, json, sys, math
import numpy as np
from mathutils import Vector, Matrix
spec = json.load(open(sys.argv[sys.argv.index('--') + 1])); outp = sys.argv[sys.argv.index('--') + 2]
bpy.ops.wm.read_factory_settings(use_empty=True)
col = bpy.context.collection

def link(name, verts, faces):
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.update(); ob = bpy.data.objects.new(name, me); col.objects.link(ob); return ob

def fix(ob):
    bm = bmesh.new(); bm.from_mesh(ob.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-7); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bmesh.ops.dissolve_degenerate(bm, dist=2e-6, edges=bm.edges); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-7)
    if any(e.is_boundary for e in bm.edges):                     # close tears a boolean left (open boundary loops), then drop loose bits
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-6); bnd = [e for e in bm.edges if e.is_boundary]
        if bnd: bmesh.ops.holes_fill(bm, edges=bnd, sides=0)
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS'); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(ob.data); bm.free()

def prism(name, poly, axis, a0, a1):
    """poly: [(p, q)...] in the plane perpendicular to axis ('x','y' or 'z'), extruded from a0 to a1 along the axis"""
    n = len(poly); P = np.asarray(poly, float)
    area = 0.5 * np.sum(P[:, 0] * np.roll(P[:, 1], -1) - np.roll(P[:, 0], -1) * P[:, 1])
    if area < 0: P = P[::-1]
    def v(p, q, a): return {'x': (a, p, q), 'y': (p, a, q), 'z': (p, q, a)}[axis]
    verts = [v(p, q, a0) for p, q in P] + [v(p, q, a1) for p, q in P]
    faces = [list(range(n))[::-1], list(range(n, 2 * n))] + [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)]
    ob = link(name, verts, faces); fix(ob); return ob

def box_cutter(name, b, rot=0.0):
    x0, x1, y0, y1, z0, z1 = b; ob = prism(name, [(x0, z0), (x1, z0), (x1, z1), (x0, z1)], 'y', y0, y1)
    if rot:
        c = Vector(((x0 + x1) / 2, 0, (z0 + z1) / 2)); ob.data.transform(Matrix.Translation(-c)); ob.data.transform(Matrix.Rotation(math.radians(rot), 4, 'Y')); ob.data.transform(Matrix.Translation(c))
    return ob

def apply_mod(ob, mod):
    bpy.context.view_layer.objects.active = ob
    for o in bpy.context.selected_objects: o.select_set(False)
    ob.select_set(True); bpy.ops.object.modifier_apply(modifier=mod.name)

def boolean(ob, cutters, op='DIFFERENCE'):
    if not cutters: return
    for c in cutters[1:]: c.select_set(True)
    bpy.context.view_layer.objects.active = cutters[0]
    for o in bpy.context.selected_objects: o.select_set(False)
    for c in cutters: c.select_set(True)
    if len(cutters) > 1: bpy.ops.object.join()
    cut = bpy.context.view_layer.objects.active
    m = ob.modifiers.new('bool', 'BOOLEAN'); m.operation = op; m.object = cut; m.solver = 'EXACT'; m.use_self = True; apply_mod(ob, m)
    bpy.data.objects.remove(cut, do_unlink=True); fix(ob)

res = {}
for P in spec['parts']:
    name = P['name']; bev = P.get('bev', spec.get('bev', 0.0006)); objs = []
    if P['type'] == 'extrude':
        for k, pl in enumerate(P['polys']):
            ob = prism('%s_%d' % (name, k), pl['outer'], 'y', P['y0'], P['y1'])
            holes = [prism('h_%s_%d_%d' % (name, k, j), h, 'y', P['y0'] - 0.01, P['y1'] + 0.01) for j, h in enumerate(pl.get('holes', []))]
            boolean(ob, holes)
            if P.get('plan'):                                     # plan shape from the top view: intersect, so the slab tapers like the top view does
                zs = [q[1] for q in pl['outer']]; boolean(ob, [prism('p_%s_%d' % (name, k), P['plan'], 'z', min(zs) - 0.01, max(zs) + 0.01)], 'INTERSECT')
            objs.append(ob)
    elif P['type'] == 'loft':                                     # round section of varying radius (lathe / revolve along the barrel axis): rings [x, z, rl, rz, ly]
        n = P.get('segs', 48); th = np.arange(n) * 2 * np.pi / n; R = P['rings']; verts = []; faces = []
        for x, z, rl, rz, ly in R: verts += [(x, ly + rl * math.cos(t), z + rz * math.sin(t)) for t in th]
        for i in range(len(R) - 1):
            for j in range(n): faces.append([i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j])
        faces.append(list(range(n))[::-1]); faces.append([(len(R) - 1) * n + j for j in range(n)])
        ob = link(name, verts, faces); fix(ob); objs.append(ob)
        if P.get('bore'):
            b = P['bore']; Rs = sorted(R, key=lambda q: q[0]); end = Rs[0] if b.get('at') == 'min' else Rs[-1]
            xa_, xb_ = (end[0] - 0.01, end[0] + b['depth']) if b.get('at') == 'min' else (end[0] - b['depth'], end[0] + 0.01)
            boolean(ob, [prism(name + '_bore', [(end[4] + b['r'] * math.cos(t), end[1] + b['r'] * math.sin(t)) for t in th], 'x', xa_, xb_)])
    elif P['type'] == 'mesh':                                     # organic sculpt path: a closed surface from the smoothed visual-hull field, decimated to budget
        ob = link(name, [tuple(v) for v in P['V']], [list(f) for f in P['F']]); fix(ob)
        if P.get('target_tris') and len(ob.data.polygons) > P['target_tris']:
            m = ob.modifiers.new('dec', 'DECIMATE'); m.ratio = P['target_tris'] / len(ob.data.polygons); m.use_collapse_triangulate = True; apply_mod(ob, m)
        if P.get('smooth_iter'):
            m = ob.modifiers.new('sm', 'CORRECTIVE_SMOOTH'); m.iterations = P['smooth_iter']; m.factor = 0.5; m.use_only_smooth = True; apply_mod(ob, m)
        objs.append(ob)
    elif P['type'] == 'cyl':
        n = P.get('segs', 40); th = np.arange(n) * 2 * np.pi / n; poly = [(P.get('ly', 0.0) + P['rl'] * math.cos(t), P['rz'] * math.sin(t) + P['z']) for t in th]
        poly = [(p, q) for p, q in poly]
        ob = prism(name, poly, 'x', P['x0'], P['x1']); objs.append(ob)
        if P.get('bore'):
            b = P['bore']; bp = [(b['r'] * math.cos(t) * P['rl'] / max(P['rz'], 1e-6) * P['rz'] / P['rz'] if False else P.get('ly', 0.0) + b['r'] * math.cos(t), b['r'] * math.sin(t) + P['z']) for t in th]
            boolean(ob, [prism(name + '_bore', bp, 'x', P['x1'] - b['depth'], P['x1'] + 0.01)])
    for k, ob in enumerate(objs):
        cuts = [(box_cutter('c_%s_%d_%d' % (name, k, j), c['box'], c.get('rot', 0.0)) if 'box' in c else
                 prism('c_%s_%d_%d' % (name, k, j), [(c['cyl'][3] * math.cos(t), c['cyl'][2] + c['cyl'][3] * math.sin(t)) for t in np.arange(32) * 2 * np.pi / 32], 'x', c['cyl'][0], c['cyl'][1]))
                for j, c in enumerate(P.get('cuts', []))]
        boolean(ob, cuts)
        me = ob.data; me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
        bm = bmesh.new(); bm.from_mesh(ob.data); nm = [e for e in bm.edges if not e.is_manifold and not e.is_boundary]
        if nm: bmesh.ops.split_edges(bm, edges=nm); bm.to_mesh(ob.data)                 # two solids touching along an edge: split it so the bevel cannot tear
        bm.free()
        if bev > 0:
            m = ob.modifiers.new('bevel', 'BEVEL'); m.width = bev; m.segments = P.get('bev_seg', 2); m.limit_method = 'ANGLE'; m.angle_limit = math.radians(30); m.profile = 0.5; m.use_clamp_overlap = False; m.loop_slide = True
            if P.get('harden', True): m.harden_normals = True
            apply_mod(ob, m)
        if P.get('wn', True):
            m = ob.modifiers.new('wn', 'WEIGHTED_NORMAL'); m.mode = 'FACE_AREA'; m.weight = 50; m.thresh = 0.01; m.keep_sharp = P['type'] in ('extrude', 'cyl'); apply_mod(ob, m)
        m = ob.modifiers.new('tri', 'TRIANGULATE'); m.quad_method = 'BEAUTY'; m.ngon_method = 'BEAUTY'; apply_mod(ob, m)
    # one mesh per part
    if len(objs) > 1:
        for o in bpy.context.selected_objects: o.select_set(False)
        for o in objs: o.select_set(True)
        bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active if len(objs) > 1 else objs[0]
    me = ob.data; me.calc_loop_triangles(); nt = len(me.loop_triangles)
    pos = np.zeros((nt * 3, 3)); nor = np.zeros((nt * 3, 3)); co = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    cn = np.empty(len(me.loops) * 3); me.corner_normals.foreach_get('vector', cn); cn = cn.reshape(-1, 3)
    for i, t in enumerate(me.loop_triangles):
        for j in range(3): pos[i * 3 + j] = co[t.vertices[j]]; nor[i * 3 + j] = cn[t.loops[j]]
    res[name] = (pos, nor); print('part', name, nt, 'tris')
np.savez(outp, **{k + '__P': v[0] for k, v in res.items()}, **{k + '__N': v[1] for k, v in res.items()})
