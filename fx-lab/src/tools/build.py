# Rebuild the module tail from source files, in order: 13 (particle smoke) → 14 (object FX) → 15 (screen-space) → 16 (render lab)
# and the FXR library block. Safe to run repeatedly.
h=open('/home/claude/fxlab/index.html').read()
M='/* =====================================================================\n   '
a=h.index(M+'75–77 — NVIDIA particle-smoke'); b=h.index(M+'REGISTRY + STATE')
lib_part=''.join(open(f'/home/claude/fxlab/new_effects{n}.js').read()+'\n' for n in (13,14,15,16))+open('/home/claude/fxlab/quarks_data.js').read()+'\n'+open('/home/claude/fxlab/new_effects17.js').read()+'\n'+open('/home/claude/fxlab/quarks_tex.js').read()+'\n'+open('/home/claude/fxlab/quarks_editor_data.js').read()+'\n'+open('/home/claude/fxlab/new_effects18.js').read()+'\n'+open('/home/claude/fxlab/new_effects19.js').read()+'\n'+open('/home/claude/fxlab/new_effects20.js').read()+'\n'+open('/home/claude/fxlab/new_effects21.js').read()+'\n'+open('/home/claude/fxlab/wind_data.js').read()+'\n'+open('/home/claude/fxlab/new_effects22.js').read()+'\n'+open('/home/claude/fxlab/new_effects23.js').read()+'\n'+open('/home/claude/fxlab/sprite_lib.js').read()+'\n'+open('/home/claude/fxlab/new_effects24.js').read()+'\n'+open('/home/claude/fxlab/new_effects25.js').read()+'\n'+open('/home/claude/fxlab/new_effects26.js').read()+'\n'+open('/home/claude/fxlab/photons_tex.js').read()+'\n'+open('/home/claude/fxlab/new_effects27.js').read()+'\n'+open('/home/claude/fxlab/new_effects28.js').read()+'\n'+open('/home/claude/fxlab/new_effects29.js').read()+'\n'+open('/home/claude/fxlab/new_effects30.js').read()+'\n'+open('/home/claude/fxlab/new_effects31.js').read()+'\n'+open('/home/claude/fxlab/new_effects32.js').read()+'\n'+open('/home/claude/fxlab/new_effects33.js').read()+'\n'+open('/home/claude/fxlab/new_effects34.js').read()+'\n'+open('/home/claude/fxlab/new_effects35.js').read()+'\n'+open('/home/claude/fxlab/new_effects36.js').read()+'\n'+open('/home/claude/fxlab/new_effects37.js').read()+'\n'+open('/home/claude/fxlab/new_effects38.js').read()+'\n'+open('/home/claude/fxlab/new_effects39.js').read()+'\n'+open('/home/claude/fxlab/new_effects40.js').read()+'\n'+open('/home/claude/fxlab/tp_data.js').read()+'\n'+open('/home/claude/fxlab/new_effects41.js').read()+'\n'+open('/home/claude/fxlab/efk_data.js').read()+'\n'+open('/home/claude/fxlab/new_effects42.js').read()+'\n'+open('/home/claude/fxlab/new_effects43.js').read()+'\n'+open('/home/claude/fxlab/new_effects44.js').read()+'\n'+open('/home/claude/fxlab/new_effects45.js').read()+'\n'+open('/home/claude/fxlab/new_effects46.js').read()+'\n'+open('/home/claude/fxlab/new_effects47.js').read()+'\n'+open('/home/claude/fxlab/new_effects47x.js').read()+'\n'+open('/home/claude/fxlab/new_effects48.js').read()+'\n'+open('/home/claude/fxlab/new_effects49.js').read()+'\n'+open('/home/claude/fxlab/new_effects50.js').read()+'\n'+open('/home/claude/fxlab/new_effects51.js').read()+'\n'+open('/home/claude/fxlab/new_effects52.js').read()+'\n'+open('/home/claude/fxlab/new_effects53.js').read()+'\n'+open('/home/claude/fxlab/new_effects54.js').read()+'\n'+open('/home/claude/fxlab/new_effects55.js').read()+'\n'+open('/home/claude/fxlab/new_effects56.js').read()+'\n'+open('/home/claude/fxlab/new_effects58.js').read()+'\n'+open('/home/claude/fxlab/new_effects57.js').read()+'\n'+open('/home/claude/fxlab/new_effects59.js').read()+'\n'+open('/home/claude/fxlab/new_effects60.js').read()+'\n'+open('/home/claude/fxlab/new_effects61.js').read()+'\n'+open('/home/claude/fxlab/new_effects62.js').read()+'\n'+open('/home/claude/fxlab/new_effects64.js').read()+'\n'+open('/home/claude/fxlab/new_effects65.js').read()+'\n'+open('/home/claude/fxlab/new_effects66.js').read()+'\n'+open('/home/claude/fxlab/new_effects68.js').read()+'\n'
import json as _json
# the engine: every file in engine/manifest.json, in order (one folder per system since v99; tools/ge_split.cjs made the layout)
eng_part=''.join(open('/home/claude/fxlab/'+m['file']).read()+'\n' for m in _json.load(open('/home/claude/fxlab/engine/manifest.json')))
gpu_part=''.join(open('/home/claude/fxlab/'+m['file']).read()+'\n' for m in _json.load(open('/home/claude/fxlab/engine-gpu/manifest.json')))   # v178: the WebGPU engine, its own file in the split build
tail=lib_part+eng_part+gpu_part
h=h[:a]+tail+h[b:]
a=h.index(M+'FXR — shared render library'); b=h.index(M+'EFFECT 1 — Fluid')
h=h[:a]+open('/home/claude/fxlab/fxr_lib.js').read()+'\n'+h[b:]
open('/home/claude/fxlab/index.html','w').write(h)
# split build (v77): the same page as three files, so a change to the engine republishes only fxlab-engine.js.
# The one inline script is closed where the module tail went, the two parts load in order, and the rest reopens in a new inline script
# (top-level declarations are shared between classic scripts, so nothing else changes).
import os
import hashlib
hv=lambda t: hashlib.md5(t.encode()).hexdigest()[:8]   # in the address, so a new version is never served from an old cache
hs=h.replace(lib_part+eng_part+gpu_part,'\n</script>\n<script src="fxlab-lib.js?v=%s"></script>\n<script src="fxlab-engine.js?v=%s"></script>\n<script>\n'%(hv(lib_part),hv(eng_part)),1)
assert hs!=h
hs=hs.replace('__GPUV__',hv(gpu_part))
os.makedirs('/home/claude/fxlab/split',exist_ok=True)
open('/home/claude/fxlab/split/index.html','w').write(hs); open('/home/claude/fxlab/split/fxlab-lib.js','w').write(lib_part); open('/home/claude/fxlab/split/fxlab-engine.js','w').write(eng_part); open('/home/claude/fxlab/split/fxlab-engine-gpu.js','w').write(gpu_part)
import re
for n in ['FXR','SmokeShadows','Electrocute','HolyHeal','ScreenSpace','RenderLab']:
    print(n, len(re.findall(r'\nconst '+n+r'\s*=',h)))
