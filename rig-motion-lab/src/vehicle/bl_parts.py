"""Blender (headless) part builder for the vehicle templates.
Input JSON: {"parts": [{name, base, ops, bevel, smooth, kind}], "npz": path}. A shape is
  {"type": "prism", "poly": [[a, b], ...], "plane": "zy"|"zx"|"xy", "range": [lo, hi]}   (zy: (z, y) outline extruded along x; zx: (z, x) along y; xy: (x, y) along z)
  {"type": "mesh", "key": "name"}                                                         (V_name / F_name arrays in the npz; F may hold -1 padding for tris)
ops: [{"op": "intersect"|"difference"|"union", "shape": {...}}] with the EXACT solver; then merge, bevel (angle-limited, harden normals),
weighted normal (face area, keep sharp), triangulate. Output npz: V, T, N (per corner), P (part index per tri), VIS (tri x 6: +X -X +Y -Y +Z -Z seen from outside)."""
import bpy, bmesh, sys, json, math, numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
argv = sys.argv[sys.argv.index('--') + 1:]; spec = json.load(open(argv[0])); D = np.load(spec['npz']); out = argv[1]
bpy.ops.wm.read_factory_settings(use_empty=True)

def to3(plane, a, b, c):
    if plane == 'zy': return (c, b, a)
    if plane == 'zx': return (b, c, a)
    return (a, b, c)

def make(shape, name):
    me = bpy.data.meshes.new(name); bm = bmesh.new()
    if shape['type'] == 'prism':
        P = shape['poly']; lo, hi = shape['range']; pl = shape['plane']
        v0 = [bm.verts.new(to3(pl, a, b, lo)) for a, b in P]; v1 = [bm.verts.new(to3(pl, a, b, hi)) for a, b in P]; n = len(P)
        bm.faces.new(v0[::-1]); bm.faces.new(v1)
        for i in range(n): j = (i + 1) % n; bm.faces.new((v0[i], v0[j], v1[j], v1[i]))
    else:
        V = D['V_' + shape['key']]; F = D['F_' + shape['key']]; vs = [bm.verts.new(tuple(map(float, v))) for v in V]
        for f in F:
            f = [int(i) for i in f if i >= 0]
            try: bm.faces.new([vs[i] for i in f])
            except ValueError: pass
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob); return ob

def apply_all(ob):
    bpy.context.view_layer.objects.active = ob
    for m in list(ob.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)

objs = []
for pi, p in enumerate(spec['parts']):
    ob = make(p['base'], p['name'])
    for k, o in enumerate(p.get('ops', [])):
        cut = make(o['shape'], p['name'] + '_op%d' % k); m = ob.modifiers.new('b%d' % k, 'BOOLEAN'); m.operation = o['op'].upper(); m.object = cut; m.solver = 'EXACT'; m.use_hole_tolerant = bool(p.get('hole_tolerant'))
        apply_all(ob); bpy.data.objects.remove(cut, do_unlink=True)
    bm = bmesh.new(); bm.from_mesh(ob.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-6)
    bmesh.ops.dissolve_limit(bm, angle_limit=0.0175, verts=bm.verts, edges=bm.edges, delimit=set())
    if p.get('ops'):                                      # boolean leftovers: weld near-coincident verts, drop loose bits, close small open loops
        sc = max(ob.dimensions) or 1.0; bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-4 * sc)
        loose = [v for v in bm.verts if not v.link_faces]
        if loose: bmesh.ops.delete(bm, geom=loose, context='VERTS')
        bnd = [e for e in bm.edges if e.is_boundary]
        if bnd: bmesh.ops.holes_fill(bm, edges=bnd, sides=0)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(ob.data); bm.free()
    bv = p.get('bevel')
    if bv and bv.get('w', 0) > 0:
        ob.data.polygons.foreach_set('use_smooth', [True] * len(ob.data.polygons))
        m = ob.modifiers.new('bev', 'BEVEL'); m.width = bv['w']; m.segments = bv.get('seg', 2); m.limit_method = 'ANGLE'; m.angle_limit = math.radians(bv.get('angle', 30))
        m.use_clamp_overlap = True; m.harden_normals = True; m.miter_outer = 'MITER_ARC'
    if p.get('decimate'): m = ob.modifiers.new('dec', 'DECIMATE'); m.ratio = float(p['decimate']); m.use_collapse_triangulate = True
    m = ob.modifiers.new('tri', 'TRIANGULATE'); m.quad_method = 'BEAUTY'; m.ngon_method = 'BEAUTY'; m.keep_custom_normals = True
    m = ob.modifiers.new('wn', 'WEIGHTED_NORMAL'); m.mode = 'FACE_AREA'; m.weight = 50; m.keep_sharp = True
    apply_all(ob)
    bm = bmesh.new(); bm.from_mesh(ob.data); bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 3]); bm.to_mesh(ob.data); bm.free()
    if p.get('smooth') is not None:
        ob.select_set(True); bpy.context.view_layer.objects.active = ob
        if not (bv and bv.get('w', 0) > 0): bpy.ops.object.shade_smooth_by_angle(angle=math.radians(p['smooth']))
        ob.select_set(False)
    objs.append(ob)

Vs = []; Ts = []; Ns = []; Ps = []; off = 0
for pi, ob in enumerate(objs):
    me = ob.data; bm = bmesh.new(); bm.from_mesh(me)
    bnd = sum(1 for e in bm.edges if e.is_boundary); nm = sum(1 for e in bm.edges if not e.is_manifold)
    if nm: print('NMAT', ob.name, [tuple(round(c, 2) for c in ((e.verts[0].co + e.verts[1].co) / 2)) + (len(e.link_faces),) for e in bm.edges if not e.is_manifold][:8])
    bm.free()
    print('STATS part %s boundary %d nonmanifold %d tris %d' % (ob.name, bnd, nm, len(me.polygons)))
    if not len(me.polygons): continue
    V = np.array([v.co[:] for v in me.vertices]); T = np.array([pp.vertices[:] for pp in me.polygons], int)
    cn = np.array([c.vector[:] for c in me.corner_normals]); lt = np.array([pp.loop_indices[:] for pp in me.polygons], int)
    Vs.append(V); Ts.append(T + off); Ns.append(cn[lt]); Ps.append(np.full(len(T), pi)); off += len(V)
V = np.vstack(Vs); T = np.vstack(Ts)
bvh = BVHTree.FromPolygons([tuple(v) for v in V], [tuple(t) for t in T], epsilon=0.0)
dirs = [Vector(d) for d in ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1))]
C = V[T].mean(1); FN = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); FN /= np.maximum(np.linalg.norm(FN, axis=1, keepdims=True), 1e-12)
VIS = np.zeros((len(T), 6), bool); eps = 1e-3 * float(np.ptp(V, 0).max())
for i in range(len(T)):
    c = Vector(C[i]) + Vector(FN[i]) * eps
    for k, d in enumerate(dirs):
        if FN[i] @ np.array(d) <= 0.05: continue
        VIS[i, k] = bvh.ray_cast(c, d)[0] is None
np.savez(out, V=V, T=T, N=np.vstack(Ns).reshape(-1, 3), P=np.concatenate(Ps), VIS=VIS)
print('STATS total tris', len(T))
