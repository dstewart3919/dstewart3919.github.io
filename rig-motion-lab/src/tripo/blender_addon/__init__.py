"""Tripo Lab: a Blender panel for the Rig & Motion Lab's Tripo pipeline (3D View > sidebar > Tripo Lab).

Pick the Tripo GLB and a spec (or make one from a template), press Run: bl_tripo.py runs in a separate background
Blender (your open scene is not touched), then the cleaned, rigged result is imported into a new collection, and the
report's warnings show in the panel. Build the installable zip with: python3 src/tripo/make_addon.py
"""
bl_info = {
    'name': 'Tripo Lab',
    'author': 'Rig & Motion Lab',
    'version': (1, 0, 0),
    'blender': (4, 2, 0),
    'location': '3D View > Sidebar > Tripo Lab',
    'description': 'Clean, split, retopo and rig a Tripo GLB for the Rig & Motion Lab',
    'category': 'Import-Export',
}

import bpy, os, sys, json, subprocess

HERE = os.path.dirname(os.path.abspath(__file__))
TEMPLATES = [('none', 'No template', '')] + [(t, t, '') for t in ('biped', 'quadruped', 'mech', 'vehicle4')]


def blender_cmd():
    exe = bpy.app.binary_path
    if exe and os.path.basename(exe).lower().startswith('blender'):
        return [exe, '-b', '--factory-startup', '-P']
    return [sys.executable]   # the bpy Python module


class TRIPOLAB_Props(bpy.types.PropertyGroup):
    glb: bpy.props.StringProperty(name='Tripo GLB', subtype='FILE_PATH')
    spec: bpy.props.StringProperty(name='Spec', subtype='FILE_PATH')
    out: bpy.props.StringProperty(name='Output GLB', subtype='FILE_PATH', default='//clean.glb')
    template: bpy.props.EnumProperty(name='Template', items=TEMPLATES, default='none')
    model_id: bpy.props.StringProperty(name='Id', default='m01_model')
    axis: bpy.props.EnumProperty(name='Size axis', items=[('height', 'Height', ''), ('length', 'Length', ''), ('width', 'Width', '')])
    metres: bpy.props.FloatProperty(name='Metres', default=2.0, min=0.01)
    result: bpy.props.StringProperty(name='Result', default='')


class TRIPOLAB_OT_spec(bpy.types.Operator):
    bl_idname = 'tripolab.make_spec'
    bl_label = 'New spec from template'
    bl_description = 'Write a starter spec.json next to the output file'

    def execute(self, ctx):
        p = ctx.scene.tripolab
        spec = {'id': p.model_id, 'name': p.model_id, 'size': {'axis': p.axis, 'metres': p.metres}}
        if p.template != 'none':
            spec['template'] = p.template
        path = bpy.path.abspath(os.path.join(os.path.dirname(p.out) or '//', p.model_id + '_spec.json'))
        os.makedirs(os.path.dirname(path), exist_ok=True)
        json.dump(spec, open(path, 'w'), indent=1)
        p.spec = path
        self.report({'INFO'}, 'wrote ' + path)
        return {'FINISHED'}


class TRIPOLAB_OT_run(bpy.types.Operator):
    bl_idname = 'tripolab.run'
    bl_label = 'Run cleanup and rig'
    bl_description = 'Run bl_tripo.py in a background Blender, then import the result'

    def execute(self, ctx):
        p = ctx.scene.tripolab
        glb, spec, out = (bpy.path.abspath(x) for x in (p.glb, p.spec, p.out))
        if not (os.path.isfile(glb) and os.path.isfile(spec)):
            self.report({'ERROR'}, 'Pick the Tripo GLB and a spec first')
            return {'CANCELLED'}
        os.makedirs(os.path.dirname(out) or '.', exist_ok=True)
        cmd = blender_cmd() + [os.path.join(HERE, 'bl_tripo.py'), '--', glb, spec, out]
        r = subprocess.run(cmd, capture_output=True, text=True)
        lines = [l for l in r.stdout.splitlines() if l.startswith('[tripo]')]
        if r.returncode or not os.path.isfile(out):
            p.result = 'failed: ' + (r.stderr.strip().splitlines() or ['see the system console'])[-1][:200]
            print(r.stdout[-4000:], r.stderr[-4000:])
            self.report({'ERROR'}, p.result)
            return {'CANCELLED'}
        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=out)
        new = [o for o in bpy.data.objects if o not in before]
        col = bpy.data.collections.new(os.path.splitext(os.path.basename(out))[0])
        ctx.scene.collection.children.link(col)
        for o in new:
            for c in list(o.users_collection):
                c.objects.unlink(o)
            col.objects.link(o)
        rep = out.rsplit('.', 1)[0] + '_report.json'
        warn = json.load(open(rep)).get('warnings', []) if os.path.isfile(rep) else []
        p.result = f'{len(new)} objects imported; ' + (f'{len(warn)} warnings: ' + '; '.join(warn) if warn else 'no warnings')
        for l in lines:
            print(l)
        self.report({'INFO'}, p.result[:200])
        return {'FINISHED'}


class TRIPOLAB_PT_panel(bpy.types.Panel):
    bl_label = 'Tripo Lab'
    bl_space_type = 'VIEW_3D'
    bl_region_type = 'UI'
    bl_category = 'Tripo Lab'

    def draw(self, ctx):
        p = ctx.scene.tripolab
        L = self.layout
        L.prop(p, 'glb')
        L.prop(p, 'spec')
        L.prop(p, 'out')
        b = L.box()
        b.label(text='New spec')
        b.prop(p, 'model_id')
        b.prop(p, 'template')
        row = b.row()
        row.prop(p, 'axis', text='')
        row.prop(p, 'metres')
        b.operator('tripolab.make_spec')
        L.operator('tripolab.run', icon='PLAY')
        if p.result:
            for chunk in [p.result[i:i + 48] for i in range(0, min(len(p.result), 480), 48)]:
                L.label(text=chunk)


CLASSES = (TRIPOLAB_Props, TRIPOLAB_OT_spec, TRIPOLAB_OT_run, TRIPOLAB_PT_panel)


def register():
    for c in CLASSES:
        bpy.utils.register_class(c)
    bpy.types.Scene.tripolab = bpy.props.PointerProperty(type=TRIPOLAB_Props)


def unregister():
    del bpy.types.Scene.tripolab
    for c in reversed(CLASSES):
        bpy.utils.unregister_class(c)
