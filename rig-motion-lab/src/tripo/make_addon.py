"""Build tripo_lab.zip, the Blender add-on (Blender 4.2+: Edit > Preferences > Add-ons > Install from Disk).

    python3 src/tripo/make_addon.py [out.zip]

The zip holds blender_addon/__init__.py, blender_manifest.toml and copies of bl_tripo.py, specs.py and templates/.
"""
import os, sys, zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, 'tripo_lab.zip')
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
    for f in ('__init__.py', 'blender_manifest.toml'):
        z.write(os.path.join(HERE, 'blender_addon', f), f)
    for f in ('bl_tripo.py', 'specs.py'):
        z.write(os.path.join(HERE, f), f)
    for f in sorted(os.listdir(os.path.join(HERE, 'templates'))):
        z.write(os.path.join(HERE, 'templates', f), 'templates/' + f)
print('wrote', out)
