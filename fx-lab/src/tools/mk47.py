#!/usr/bin/env python3
"""Builds new_effects47.js — Shatter (Codevember 2026 #2, MIT (c) Jaume Sanchez). fruit.js, shapes.js, subjects.js and
materials.js are embedded as written, each in its own scope, with three.js swapped for CV3 (our geometry/math layer)
and PipelineMaterial for CVK.Material (our renderer); src47/shatter.js holds the native scene and timeline."""
import re
SRC = '/home/claude/src_cv/cv/2'
OUT = '/home/claude/fxlab/new_effects47.js'
def mod(name, extra_strip=()):
    s = open(f'{SRC}/{name}').read()
    s = re.sub(r'import\s*\{([^}]*)\}\s*from\s*"three";', lambda m: 'const {' + m.group(1) + '} = CV3;', s)
    s = s.replace('import { mergeVertices } from "third_party/BufferGeometryUtils.js";', 'const { mergeVertices } = CV3;')
    s = s.replace('import { PipelineMaterial } from "modules/pipeline/PipelineMaterial.js";', 'const PipelineMaterial = CVK.Material;')
    for x in extra_strip: assert x in s, x[:40]; s = s.replace(x, '')
    m = re.search(r'^export \{([^}]*)\};\s*$', s, flags=re.M)
    names = m.group(1); s = s[:m.start()] + f'return {{{names}}};' + s[m.end():]
    assert 'import ' not in s.split('\n', 3)[0] and 'from "' not in s, name
    return f'(()=>{{\n{s}\n}})()'
fruit = mod('fruit.js')
shapes = open(f'{SRC}/shapes.js').read()
# Suzanne (an OBJ asset loaded through day 7's mesh module) is left out here.
a = shapes.index('async function suzanne()'); b = shapes.index('const SHAPES = {')
shapes = shapes[:a] + shapes[b:]
shapes = shapes.replace('  suzanne: { build: suzanne, depth: 0.3, thin: true },\n', '').replace('import { suzanneGeometry } from "modules/suzanne/suzanneMesh.js";\n', '')
open('/tmp/_shapes.js', 'w').write(shapes)
SRC2 = SRC
def modtext(s):
    s = re.sub(r'import\s*\{([^}]*)\}\s*from\s*"three";', lambda m: 'const {' + m.group(1) + '} = CV3;', s)
    s = s.replace('import { mergeVertices } from "third_party/BufferGeometryUtils.js";', 'const { mergeVertices } = CV3;')
    m = re.search(r'^export \{([^}]*)\};\s*$', s, flags=re.M)
    s = s[:m.start()] + f'return {{{m.group(1)}}};' + s[m.end():]
    assert 'from "' not in s
    return f'(()=>{{\n{s}\n}})()'
shapes = modtext(shapes)
subjects = modtext(open(f'{SRC}/subjects.js').read())
materials = mod('materials.js')
body = open('/home/claude/fxlab/src47/shatter.js').read()
out = f"""/* =====================================================================
   v28d — Shatter (Codevember 2026 #2) — MIT © 2026 Jaume Sanchez Elias.
   fruit.js (the tearing), shapes.js, subjects.js and materials.js are the upstream code, run on CV3 + CVK.
   ===================================================================== */
const SHATTER_FRUIT={fruit};
const SHATTER_SHAPES={shapes};
const SHATTER_SUBJECTS={subjects};
const SHATTER_MATS={materials};
{body}
"""
open(OUT, 'w').write(out)
print(OUT, len(out))
