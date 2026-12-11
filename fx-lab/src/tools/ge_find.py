#!/usr/bin/env python3
"""Search the engine sources without dumping whole (very long) lines.
  python3 tools/ge_find.py REGEX [--ctx 90] [--max 12] [--files engine/*.js,new_effects67.js]
Prints file:line:col and the text around each match only."""
import glob, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def arg(n, d):
    a = sys.argv
    return a[a.index(n) + 1] if n in a and a.index(n) + 1 < len(a) else d
pat = re.compile(sys.argv[1]); ctx = int(arg('--ctx', 90)); mx = int(arg('--max', 12))
files = []
for g in arg('--files', 'engine/*.js,new_effects66.js,new_effects67.js,new_effects68.js').split(','): files += sorted(glob.glob(os.path.join(ROOT, g)))
n = 0
for f in files:
    for li, line in enumerate(open(f, encoding='utf-8', errors='replace'), 1):
        for m in pat.finditer(line):
            a, b = max(0, m.start() - ctx), min(len(line), m.end() + ctx)
            print('%s:%d:%d  %s' % (os.path.relpath(f, ROOT), li, m.start(), line[a:b].strip().replace('\n', ' ')))
            n += 1
            if n >= mx: print('... more (raise --max)'); sys.exit()
if not n: print('no match')
