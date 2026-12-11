#!/usr/bin/env python3
"""Builds new_effects45.js — Bolt (Codevember 2026 #21, MIT (c) Jaume Sanchez). Upstream code is embedded verbatim where
it is plain JS/GLSL (shapes.js, grow.worker.js's grow(), the glass/bolt/caustics shaders, bolt.js's strike logic,
sound.js); three.js math is replaced by a tiny Vector3 shim; src45/bolt.js holds the native WebGL2 port."""
import base64, os, re, subprocess, tempfile
SRC = '/home/claude/src_cv/cv/21'
OUT = '/home/claude/fxlab/new_effects45.js'
rd = lambda f: open(f'{SRC}/{f}').read()
def strip_mod(s):
    s = re.sub(r'^import[^;]*;\s*$', '', s, flags=re.M | re.S)
    s = re.sub(r'^export \{[^}]*\};\s*$', '', s, flags=re.M)
    return s.replace('nativeRandom', 'Math.random')

# shapes.js without Suzanne (her 1.7 MB baked grid is an asset of day 7)
shapes = strip_mod(rd('shapes.js'))
a = shapes.index('let suzanne = null;'); b = shapes.index('let last = {')
shapes = shapes[:a] + shapes[b:]
shapes = shapes.replace('  suzanne: null,\n', '')
assert 'import.meta' not in shapes and 'fetch(' not in shapes
grow = strip_mod(rd('grow.worker.js'))
grow = grow[:grow.index('self.onmessage')]

def grab(src, start, end_marker='`;\n'):
    i = src.index(start); j = src.index(end_marker, i) + len(end_marker); return src[i:j]
glass = rd('glass.js')
gfrag = grab(glass, 'const fragment = /* glsl */ `')
for old, new in [
    ("""  vec4 behindView = inverseProjection * vec4(vUv * 2.0 - 1.0, textureLod(tDepth, vUv, 0.0).r * 2.0 - 1.0, 1.0);
  float seen = length(behindView.xyz / behindView.w);""", """  float seen = textureLod(tDepth, vUv, 0.0).a; // FX Lab: distance along the ray in alpha"""),
    ("""    vec4 v = inverseProjection * vec4(vUv * 2.0 - 1.0, textureLod(tDepth, vUv, 0.0).r * 2.0 - 1.0, 1.0);
    end = min(end, length(v.xyz / v.w) / objectScale);""", """    end = min(end, textureLod(tDepth, vUv, 0.0).a / objectScale);"""),
]:
    assert gfrag.count(old) == 1, old[:50]; gfrag = gfrag.replace(old, new)
gfrag = gfrag.replace('const fragment =', 'const GLASS_FS =')

bolt = strip_mod(rd('bolt.js'))
bconst = bolt[bolt.index('const MAX_PIECES'):bolt.index('class Bolt {')]
bconst = bconst.replace('const vertex = /* glsl */', 'const BOLT_VS = /* glsl */').replace('const fragment = /* glsl */', 'const BOLT_FS = /* glsl */')
methods = bolt[bolt.index('  // hit: where it lands, in world space.'):bolt.index('  compile(renderer, camera) {')]

caus = strip_mod(rd('caustics.js'))
cconst = caus[caus.index('const REACH'):caus.index('class Caustics {')]
cconst = cconst.replace('const vertex = /* glsl */', 'const CAUS_VS = /* glsl */').replace('const fragment = /* glsl */', 'const CAUS_FS = /* glsl */').replace('const blurFragment = /* glsl */', 'const CAUS_BLUR = /* glsl */')

sound = strip_mod(rd('sound.js'))
sound = sound.replace('const url = (name) => new URL(`./sounds/${name}.mp3`, import.meta.url).href;\n', '')
old = 'const data = await (await fetch(url(name))).arrayBuffer();'
assert old in sound
sound = sound.replace(old, 'const data = Uint8Array.from(atob(BOLT_SND[name]), (c) => c.charCodeAt(0)).buffer;')
assert 'import.meta' not in sound

snd = {}
with tempfile.TemporaryDirectory() as td:
    for f in sorted(os.listdir(f'{SRC}/sounds')):
        if not f.endswith('.mp3'): continue
        o = os.path.join(td, f)
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'{SRC}/sounds/{f}', '-ac', '1', '-ar', '32000', '-b:a', '40k', o], check=True)
        snd[f[:-4]] = base64.b64encode(open(o, 'rb').read()).decode()

body = open('/home/claude/fxlab/src45/bolt.js').read()
out = f"""/* =====================================================================
   v28b — Bolt (Codevember 2026 #21) — MIT © 2026 Jaume Sanchez Elias.
   shapes.js, grow.worker.js, the glass / bolt / caustics shaders, bolt.js's strike logic and sound.js are the
   upstream code (three.js math swapped for a small Vector3 shim); the pipeline scene is re-created natively.
   Sounds: CC0 freesound.org recordings (see credits), re-encoded mono.
   ===================================================================== */
const BOLT_SND={{{','.join(f'"{k}":"{v}"' for k, v in snd.items())}}};
// The object grids and the figure's growth: also the body of the growth worker (Function.toString()).
function BOLT_GROWMOD(){{
{shapes}
const BAND = 3;
{grow}
return {{N,EXTENT,CELL,shapeNames,FACETED,sdfGLSL,bake,sample,trace,grow,BAND}};
}}
function BOLT_MOD(V3){{
const Vector3 = V3;
const {{N,EXTENT,CELL,shapeNames,FACETED,sdfGLSL,bake,sample,trace,BAND}} = BOLT_GROWMOD();
{gfrag}
{bconst}
{cconst}
class BoltLogic {{
{methods}
}}
{sound}
return {{N,EXTENT,CELL,shapeNames,FACETED,sdfGLSL,bake,sample,trace,BAND,GLASS_FS,BOLT_VS,BOLT_FS,MAX_PIECES,STEPS,CAUS_VS,CAUS_FS,CAUS_BLUR,REACH,HALF,SPLAT,BoltLogic,createSound,displaced}};
}}
{body}
"""
open(OUT, 'w').write(out)
print(OUT, os.path.getsize(OUT))
