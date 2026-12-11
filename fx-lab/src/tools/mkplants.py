# Bundle the pure-JS generators of DynamicPlants (dstewart3919) into one global `DP` for FX Lab.
# usage: python3 -I mkplants.py <dynamic-plants/js dir> <out.js>   (the source is read as data; nothing in it is executed here)
import re, sys, os
root, out = sys.argv[1], sys.argv[2]
order, mods = [], {}
def load(path):
    path = os.path.normpath(path)
    if path in mods: return
    src = open(path, encoding='utf8').read(); deps = []; names = []
    def imp(m):
        dep = os.path.normpath(os.path.join(os.path.dirname(path), m.group(2))); deps.append(dep)
        items = ', '.join(re.sub(r'\s+as\s+', ': ', x.strip()) for x in m.group(1).split(',') if x.strip())
        return 'const { %s } = __M[%r];' % (items, os.path.relpath(dep, root))
    body = re.sub(r"^import\s*\{([^}]*)\}\s*from\s*'([^']+)';?", imp, src, flags=re.M)
    assert not re.search(r'^import\s', body, flags=re.M), path
    def exl(m): names.extend(x.strip() for x in m.group(1).split(',') if x.strip()); return ''
    body = re.sub(r'^export\s*\{([^}]*)\};?', exl, body, flags=re.M)
    def ex(m): names.append(m.group(3)); return m.group(1) + m.group(2) + ' ' + m.group(3)
    body = re.sub(r'^export\s+(async\s+)?(function\*?|const|let|class)\s+([A-Za-z_$][\w$]*)', lambda m: (names.append(m.group(3)) or ((m.group(1) or '') + m.group(2) + ' ' + m.group(3))), body, flags=re.M)
    assert not re.search(r'^export\s', body, flags=re.M), path
    mods[path] = None
    for d in deps: load(d)
    mods[path] = (body, names); order.append(path)
entries = ['core/tree.js', 'core/grass.js', 'core/aquatic.js', 'core/flower.js', 'textures.js']
for e in entries: load(os.path.join(root, e))
o = ['/* DynamicPlants generators (github.com/dstewart3919/dstewart3919.github.io/tree/main/dynamic-plants) — bundled unchanged by tools/mkplants.py */', 'const DP=(()=>{ const __M={};']
for p in order:
    body, names = mods[p]; o.append('__M[%r]=(()=>{\n%s\nreturn { %s }; })();' % (os.path.relpath(p, root), body, ', '.join(dict.fromkeys(names))))
o.append("return { tree:__M['core/tree.js'], grass:__M['core/grass.js'], aquatic:__M['core/aquatic.js'], flower:__M['core/flower.js'], tex:__M['textures.js'] }; })();")
open(out, 'w', encoding='utf8').write('\n'.join(o) + '\n'); print('modules', len(order), 'bytes', sum(len(x) for x in o))
