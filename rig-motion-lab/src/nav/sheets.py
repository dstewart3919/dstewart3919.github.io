"""The library's pictures: <work dir>/<id>.png + .json (thumbs.cjs) -> thumbs/<n>.webp and thumbs.json. python3 src/nav/sheets.py <work dir>
Pictures go on sheets of 8 x 8 in shelf order, so opening one group loads one or two sheets. Ids without a new picture keep the one they had."""
import sys, os, re, json, subprocess
from PIL import Image
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'); src = sys.argv[1]; W, H, N = 288, 216, 8; LIFT = [round(255 * (v / 255) ** .82) for v in range(256)] * 3   # a little lighter: many models are dark on dark
ids = json.loads(subprocess.run(['node', '-e', "global.window={};require(process.argv[1]+'/library.js');const s=require('fs').readFileSync(process.argv[1]+'/viewer.js','utf8');const a=s.indexOf('const MODELS = ['),t=s.slice(a,s.indexOf('\\n];',a));const all=[...t.matchAll(/^  \\{ id: ['\"]([^'\"]+)/gm)].map(m=>m[1]);const o=[];for(const g of window.LAB_LIBRARY.groups)for(const v of Object.values(g[2]))for(const k of v.split(' ')){const i=all.find(x=>x===k||x.split('_')[0]===k);if(i)o.push(i);else console.error('not in viewer.js:',k)}for(const i of all)if(!o.includes(i)){console.error('on no shelf:',i);o.push(i)}console.log(JSON.stringify(o))", os.path.abspath(R)], capture_output=True, text=True, check=True).stdout)
out = os.path.join(R, 'thumbs'); os.makedirs(out, exist_ok=True); old = json.load(open(R + '/thumbs.json')) if os.path.exists(R + '/thumbs.json') else {'m': {}}; oldpic = {}
def pic(i):
    f = f'{src}/{i}.png'
    if os.path.exists(f): return Image.open(f).convert('RGB').resize((W, H), Image.LANCZOS).point(LIFT), json.load(open(f'{src}/{i}.json'))
    if i in old['m']:
        s, k, t, c = old['m'][i]; oldpic.setdefault(s, Image.open(f'{out}/{s}.webp').convert('RGB')); return oldpic[s].crop((k % N * W, k // N * H, k % N * W + W, k // N * H + H)), dict(tris=t, clips=c)
    print('no picture:', i); return None, None
P = [(i, *pic(i)) for i in ids]; P = [p for p in P if p[1]]; M = {}
for s in range(0, len(P), N * N):
    part = P[s:s + N * N]; im = Image.new('RGB', (N * W, -(-len(part) // N) * H))
    for k, (i, q, d) in enumerate(part): im.paste(q, (k % N * W, k // N * H)); M[i] = [s // (N * N), k, d['tris'], d['clips']]
    im.save(f'{out}/{s // (N * N)}.webp', quality=75, method=6)
json.dump({'rows': [-(-len(P[s:s + N * N]) // N) for s in range(0, len(P), N * N)], 'm': M}, open(R + '/thumbs.json', 'w'), separators=(',', ':'))
print(len(P), 'pictures', sum(os.path.getsize(f'{out}/{f}') for f in os.listdir(out)) // 1024, 'KB')
