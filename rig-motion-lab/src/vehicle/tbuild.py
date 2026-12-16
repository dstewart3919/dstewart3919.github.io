"""python src/vehicle/tbuild.py v001 [v002 ...] : build with the category's procedural template (VEHICLE_WORK = output folder)"""
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import tmpl, vbuild
TEMPLATES = {'tanks': 'tmpl_tank', 'cars': 'tmpl_car', 'jets': 'tmpl_jet3', 'space-fighters': 'tmpl_jet3', 'boats': 'tmpl_boat', 'capital-ships': 'tmpl_hull'}
if __name__ == '__main__':
    import importlib
    for v in sys.argv[1:]:
        import vspecs
        cat = vbuild.rows()[v]['category']; tmpl.build(v, importlib.import_module(vspecs.VSPEC.get(v, {}).get('tmpl', TEMPLATES[cat])))
