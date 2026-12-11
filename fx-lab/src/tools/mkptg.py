# Wrap the material library of Parallax Texture Generator (dstewart3919) as a main-thread module `PTG` for FX Lab.
# usage: python3 -I mkptg.py <parallax-texture-generator/index.html> <out.js>   (source is read as text only)
import sys, re
src = open(sys.argv[1], encoding='utf8').read()
i = src.index('<script id="lib" type="text/plain">') + len('<script id="lib" type="text/plain">'); j = src.index('</script>', i)
lib = src[i:j]
out = ('/* Parallax Texture Generator material library (github.com/dstewart3919/dstewart3919.github.io/tree/main/parallax-texture-generator) — its worker script, unchanged, run on the main thread by tools/mkptg.py */\n'
       'const PTG=(function(self,postMessage){' + lib + '\n'
       ';return { GROUPS, META, defaults(id){ const p=META.find(m=>m.id===id), o={}; if(!p) return o; for(const a of p.p||[]) o[a[0]]=a[5]; for(const a of p.sel||[]) o[a[0]]=a[2][0][0]; return o; },\n'
       '  gen(id,N,seed){ Y0=0; Y1=N; return run(id,N,this.defaults(id),seed); }, post(h,N,D){ return { occ:occlusion(h,N), nrm:normals(h,N,D) }; } }; })({},function(){});\n')
open(sys.argv[2], 'w', encoding='utf8').write(out); print('bytes', len(out))
