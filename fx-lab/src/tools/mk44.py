#!/usr/bin/env python3
"""Builds new_effects44.js (Burrow, Codevember 2026 #27, MIT (c) Jaume Sanchez) from the upstream sources:
glass.js shaders and volume.js are embedded verbatim (exports stripped, depth reads patched to FX Lab's distance
buffer), sounds are re-encoded small mono MP3 as base64, and src44/burrow.js holds the native WebGL2 port."""
import base64, os, re, subprocess, sys, tempfile
SRC = '/home/claude/src_cv/cv/27'
OUT = '/home/claude/fxlab/new_effects44.js'

glass = open(f'{SRC}/glass.js').read()
a = glass.index('export const COMMON_SDF_GLSL')
b = glass.index('function makeTarget')
shaders = glass[a:b].replace('export const', 'const')
PATCHES = [
  ("""  float rawDepth = textureLod(tDepth, vUv, 0.0).r;
  float sceneDist = 1e5;
  if (rawDepth < 0.99995) {
    vec4 pSceneClip = inverseViewProjection * vec4(ndc, rawDepth * 2.0 - 1.0, 1.0);
    sceneDist = dot(pSceneClip.xyz / pSceneClip.w - roW, rdW);
  }""", """  // FX Lab: the scene pass stores the distance along the view ray in alpha.
  float sceneDist = textureLod(tDepth, vUv, 0.0).a;"""),
  ("""  float depth = textureLod(tDepth, vUv, 0.0).r;
  if (depth >= 0.9999) return 14.0;
  vec4 wp = inverseViewProjection * vec4(ndc, depth * 2.0 - 1.0, 1.0);
  return length(wp.xyz / wp.w - roW);""", """  float dist = textureLod(tDepth, vUv, 0.0).a;
  return dist > 1e4 ? 14.0 : dist;"""),
  ("""vec4 seen = inverseViewProjection * vec4(uv * 2.0 - 1.0, textureLod(tDepth, uv, 0.0).r * 2.0 - 1.0, 1.0);""",
   """vec4 seenF = inverseViewProjection * vec4(uv * 2.0 - 1.0, 1.0, 1.0);
        vec4 seen = vec4(cameraPos + normalize(seenF.xyz / seenF.w - cameraPos) * textureLod(tDepth, uv, 0.0).a, 1.0);"""),
]
for old, new in PATCHES:
    assert shaders.count(old) == 1, old[:60]
    shaders = shaders.replace(old, new)

vol = open(f'{SRC}/volume.js').read()
vol = re.sub(r'^export ', '', vol, flags=re.M)
assert 'import ' not in vol

snd = {}
with tempfile.TemporaryDirectory() as td:
    for f in sorted(os.listdir(f'{SRC}/sounds')):
        if not f.endswith('.mp3'): continue
        o = os.path.join(td, f)
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', os.path.join(SRC, 'sounds', f), '-ac', '1', '-ar', '32000',
                        '-b:a', '40k', o], check=True)
        snd[f[:-4]] = base64.b64encode(open(o, 'rb').read()).decode()

body = open('/home/claude/fxlab/src44/burrow.js').read()
out = ['/* =====================================================================',
       '   v28 — Burrow (Codevember 2026 #27) — MIT © 2026 Jaume Sanchez Elias.',
       '   Native WebGL2 port: the volume bake (volume.js) and the glass passes (glass.js) are the upstream code;',
       '   the three.js pipeline scene (cyc, plinth, studio env, shadows) is re-created as analytic passes here.',
       '   Sounds: CC0 freesound.org recordings (see credits), re-encoded mono.',
       '   ===================================================================== */',
       'function BRW_VOLMOD(){', vol,
       'return {EXTENT,BAND,BLOCK_SPECS,ARCHETYPE_NAMES,SHAPE_NAMES,NOISE_SIZE,sharedNoiseBytes,buildBurrowPrimitives,rasterizeBurrow};}',
       'function BRW_GLASS(EXTENT,BAND){', shaders,
       'return {COMMON_SDF_GLSL,INTERIOR_FRAGMENT,PYRAMID_BLUR_FRAGMENT,FINAL_GLASS_FRAGMENT,RESOLVE_FRAGMENT};}',
       'const BRW_SND=' + '{' + ','.join(f'"{k}":"{v}"' for k, v in snd.items()) + '};',
       body]
open(OUT, 'w').write('\n'.join(out))
print(OUT, os.path.getsize(OUT), {k: len(v) for k, v in snd.items()})
