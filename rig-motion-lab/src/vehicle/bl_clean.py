"""Blender (headless) clean-up for vbuild.py: merge, decimate the contoured hull to the triangle budget, keep lathed parts as authored,
triangulate (beauty), smooth-by-angle normals; writes V, T, per-corner N and per-triangle K (part kind). Prints manifold stats."""
import bpy, bmesh, sys, numpy as np
argv = sys.argv[sys.argv.index('--') + 1:]; d = np.load(argv[0]); n = int(d['n'][0]); target = int(d['target'][0])
bpy.ops.wm.read_factory_settings(use_empty=True)
objs = []
lat_tris = sum(len(d['T%d' % i]) for i in range(n) if int(d['K%d' % i][0]) == 1)
for i in range(n):
    V = d['V%d' % i]; T = d['T%d' % i]; k = int(d['K%d' % i][0])
    me = bpy.data.meshes.new('m%d' % i); me.from_pydata(V.tolist(), [], T.tolist()); me.update()
    ob = bpy.data.objects.new('o%d' % i, me); bpy.context.collection.objects.link(ob); ob['kind'] = k
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    if k == 0:
        nt = len(me.polygons); goal = max(target - lat_tris, 2000)
        if nt > goal:
            m = ob.modifiers.new('dec', 'DECIMATE'); m.decimate_type = 'COLLAPSE'; m.ratio = goal / nt; m.use_collapse_triangulate = True
    m = ob.modifiers.new('tri', 'TRIANGULATE'); m.quad_method = 'BEAUTY'; m.ngon_method = 'BEAUTY'
    bpy.context.view_layer.objects.active = ob
    for mm in list(ob.modifiers): bpy.ops.object.modifier_apply(modifier=mm.name)
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-7); bmesh.ops.triangulate(bm, faces=bm.faces); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    ob.select_set(True); bpy.ops.object.shade_smooth_by_angle(angle=0.62); ob.select_set(False)
    objs.append(ob)
Vs = []; Ts = []; Ns = []; Ks = []; off = 0
for ob in objs:
    me = ob.data; bm = bmesh.new(); bm.from_mesh(me)
    bnd = sum(1 for e in bm.edges if e.is_boundary); nm = sum(1 for e in bm.edges if not e.is_manifold); bm.free()
    print('STATS part %s kind %d boundary %d nonmanifold %d tris %d' % (ob.name, ob['kind'], bnd, nm, len(me.polygons)))
    V = np.array([v.co[:] for v in me.vertices]); T = np.array([p.vertices[:] for p in me.polygons], int)
    cn = np.array([c.vector[:] for c in me.corner_normals]); lt = np.array([p.loop_indices[:] for p in me.polygons], int)
    Vs.append(V); Ts.append(T + off); Ns.append(cn[lt]); Ks.append(np.full(len(T), ob['kind'])); off += len(V)
np.savez(argv[1], V=np.vstack(Vs), T=np.vstack(Ts), N=np.vstack(Ns).reshape(-1, 3), K=np.concatenate(Ks))
print('STATS total tris', sum(len(t) for t in Ts))
