import os as _os; ROOT=_os.path.dirname(_os.path.dirname(_os.path.abspath(__file__)))   # v179: the folder this script lives in (it used to be fixed to /home/claude/fxlab)
# Rebuild the module tail from source files, in order: 13 (particle smoke) → 14 (object FX) → 15 (screen-space) → 16 (render lab)
# and the FXR library block. Safe to run repeatedly.
h=open(ROOT+'/index.html').read()
M='/* =====================================================================\n   '
a=h.index(M+'75–77 — NVIDIA particle-smoke'); b=h.index(M+'REGISTRY + STATE')
lib_part=''.join(open(f'{ROOT}/new_effects{n}.js').read()+'\n' for n in (13,14,15,16))+open(ROOT+'/quarks_data.js').read()+'\n'+open(ROOT+'/new_effects17.js').read()+'\n'+open(ROOT+'/quarks_tex.js').read()+'\n'+open(ROOT+'/quarks_editor_data.js').read()+'\n'+open(ROOT+'/new_effects18.js').read()+'\n'+open(ROOT+'/new_effects19.js').read()+'\n'+open(ROOT+'/new_effects20.js').read()+'\n'+open(ROOT+'/new_effects21.js').read()+'\n'+open(ROOT+'/wind_data.js').read()+'\n'+open(ROOT+'/new_effects22.js').read()+'\n'+open(ROOT+'/new_effects23.js').read()+'\n'+open(ROOT+'/sprite_lib.js').read()+'\n'+open(ROOT+'/new_effects24.js').read()+'\n'+open(ROOT+'/new_effects25.js').read()+'\n'+open(ROOT+'/new_effects26.js').read()+'\n'+open(ROOT+'/photons_tex.js').read()+'\n'+open(ROOT+'/new_effects27.js').read()+'\n'+open(ROOT+'/new_effects28.js').read()+'\n'+open(ROOT+'/new_effects29.js').read()+'\n'+open(ROOT+'/new_effects30.js').read()+'\n'+open(ROOT+'/new_effects31.js').read()+'\n'+open(ROOT+'/new_effects32.js').read()+'\n'+open(ROOT+'/new_effects33.js').read()+'\n'+open(ROOT+'/new_effects34.js').read()+'\n'+open(ROOT+'/new_effects35.js').read()+'\n'+open(ROOT+'/new_effects36.js').read()+'\n'+open(ROOT+'/new_effects37.js').read()+'\n'+open(ROOT+'/new_effects38.js').read()+'\n'+open(ROOT+'/new_effects39.js').read()+'\n'+open(ROOT+'/new_effects40.js').read()+'\n'+open(ROOT+'/tp_data.js').read()+'\n'+open(ROOT+'/new_effects41.js').read()+'\n'+open(ROOT+'/efk_data.js').read()+'\n'+open(ROOT+'/new_effects42.js').read()+'\n'+open(ROOT+'/new_effects43.js').read()+'\n'+open(ROOT+'/new_effects44.js').read()+'\n'+open(ROOT+'/new_effects45.js').read()+'\n'+open(ROOT+'/new_effects46.js').read()+'\n'+open(ROOT+'/new_effects47.js').read()+'\n'+open(ROOT+'/new_effects47x.js').read()+'\n'+open(ROOT+'/new_effects48.js').read()+'\n'+open(ROOT+'/new_effects49.js').read()+'\n'+open(ROOT+'/new_effects50.js').read()+'\n'+open(ROOT+'/new_effects51.js').read()+'\n'+open(ROOT+'/new_effects52.js').read()+'\n'+open(ROOT+'/new_effects53.js').read()+'\n'+open(ROOT+'/new_effects54.js').read()+'\n'+open(ROOT+'/new_effects55.js').read()+'\n'+open(ROOT+'/new_effects56.js').read()+'\n'+open(ROOT+'/new_effects58.js').read()+'\n'+open(ROOT+'/new_effects57.js').read()+'\n'+open(ROOT+'/new_effects59.js').read()+'\n'+open(ROOT+'/new_effects60.js').read()+'\n'+open(ROOT+'/new_effects61.js').read()+'\n'+open(ROOT+'/new_effects62.js').read()+'\n'+open(ROOT+'/new_effects64.js').read()+'\n'+open(ROOT+'/new_effects65.js').read()+'\n'+open(ROOT+'/new_effects66.js').read()+'\n'+open(ROOT+'/new_effects68.js').read()+'\n'
import json as _json
# the engine: every file in engine/manifest.json, in order (one folder per system since v99; tools/ge_split.cjs made the layout)
import subprocess as _sp; _sp.run(['python3','-I',ROOT+'/tools/pe_manifest.py'])   # v188: engine files not in the manifest yet are added (tools/pe_manifest.py)
eng_part=''.join(open(ROOT+'/'+m['file']).read()+'\n' for m in _json.load(open(ROOT+'/engine/manifest.json')))
gpu_part=''.join(open(ROOT+'/'+m['file']).read()+'\n' for m in _json.load(open(ROOT+'/engine-gpu/manifest.json')))   # v178: the WebGPU engine, its own file in the split build
tail=lib_part+eng_part+gpu_part
h=h[:a]+tail+h[b:]
a=h.index(M+'FXR — shared render library'); b=h.index(M+'EFFECT 1 — Fluid')
h=h[:a]+open(ROOT+'/fxr_lib.js').read()+'\n'+h[b:]
open(ROOT+'/index.html','w').write(h)
# split build (v77): the same page as three files, so a change to the engine republishes only fxlab-engine.js.
# The one inline script is closed where the module tail went, the two parts load in order, and the rest reopens in a new inline script
# (top-level declarations are shared between classic scripts, so nothing else changes).
import os
import hashlib
hv=lambda t: hashlib.md5(t.encode()).hexdigest()[:8]   # in the address, so a new version is never served from an old cache
hs=h.replace(lib_part+eng_part+gpu_part,'\n</script>\n<script src="fxlab-lib.js?v=%s"></script>\n<script src="fxlab-engine.js?v=%s"></script>\n<script>\n'%(hv(lib_part),hv(eng_part)),1)
assert hs!=h
hs=hs.replace('__GPUV__',hv(gpu_part))
os.makedirs(ROOT+'/split',exist_ok=True)
open(ROOT+'/split/index.html','w').write(hs); open(ROOT+'/split/fxlab-lib.js','w').write(lib_part); open(ROOT+'/split/fxlab-engine.js','w').write(eng_part); open(ROOT+'/split/fxlab-engine-gpu.js','w').write(gpu_part)
import re
for n in ['FXR','SmokeShadows','Electrocute','HolyHeal','ScreenSpace','RenderLab']:
    print(n, len(re.findall(r'\nconst '+n+r'\s*=',h)))
