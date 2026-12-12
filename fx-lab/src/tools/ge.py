#!/usr/bin/env python3
"""Game Engine test client: talks to tools/ge_server.cjs (one page kept open), prints short text, not pictures.
  python3 tools/ge.py start                       start the server (loads the page once; about 2-3 min the first time)
  python3 tools/ge.py reload                      reload the page after a build
  python3 tools/ge.py goto index_old.html         load another build (before/after)
  python3 tools/ge.py run NAME '{"camDist":640}' [--js JS] [--wait MS] [--grep REGEX] [--px] [--full]
        apply settings, wait, save /tmp/ge_NAME.png; print the read-out (short), page errors, and with --px a 4x8 brightness grid
  python3 tools/ge.py eval 'JS expression'       print its value as JSON
  python3 tools/ge.py sheet OUT.png NAME... [--w 200] [--crop y0,y1]   small contact sheet of saved shots (only when looks matter)
  python3 tools/ge.py stop
"""
import json, os, re, subprocess, sys, time, urllib.request
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
def post(cmd, timeout=600):
    req = urllib.request.Request('http://127.0.0.1:8790/', data=json.dumps(cmd).encode(), headers={'Content-Type': 'application/json'})
    return json.loads(urllib.request.urlopen(req, timeout=timeout).read())
def alive():
    try: post({'op': 'eval', 'js': '1'}, timeout=45); return True
    except Exception: return False
def arg(name, default=None):
    a = sys.argv
    return a[a.index(name) + 1] if name in a and a.index(name) + 1 < len(a) else default
def short(hud, rx=None):
    parts = [p.strip() for p in re.split(r'\|\|', hud) if p.strip()]   # whole sections, so a list like the pass times stays together
    if rx: parts = [p for p in parts if re.search(rx, p)]
    else: parts = [p for p in parts if re.search(r'fps|trees|calls|triangles|MB|pass times|weather|error|effect object', p)]
    return ' | '.join(parts)[:700]
def px(path):
    from PIL import Image
    im = Image.open(path).convert('RGB'); w, h = im.size; s = im.resize((4, 8), Image.BOX); g = im.convert('L').resize((4, 8), Image.BOX)
    m = im.resize((1, 1), Image.BOX).getpixel((0, 0))
    rows = [' '.join('%3d' % g.getpixel((x, y)) for x in range(4)) for y in range(8)]
    return 'mean rgb %s | brightness 4x8 (top to bottom): %s' % (m, ' / '.join(rows))
def start():
    env = dict(os.environ, NODE_PATH='/opt/npm-tools/node_modules')
    subprocess.Popen(['setsid', 'node', os.path.join(HERE, 'ge_server.cjs')], stdout=open('/tmp/ge_server.log', 'w'), stderr=subprocess.STDOUT, env=env, cwd=ROOT, start_new_session=True)
    for i in range(400):
        time.sleep(2)
        if 'ge_server ready' in open('/tmp/ge_server.log').read() and alive(): return 2 * i + 2
    return None
cmd = sys.argv[1] if len(sys.argv) > 1 else ''
if cmd not in ('start', 'stop', 'sheet', '') and not alive():   # the server does not outlive a long pause: start it again, quietly
    t = start(); print('(server restarted, %ss)' % t)
    if cmd == 'reload': sys.exit()
if cmd == 'start':
    if alive(): print('server already running'); sys.exit()
    t = start(); print('ready after %ss' % t if t else 'not ready; log: ' + open('/tmp/ge_server.log').read()[-600:])
elif cmd == 'stop':
    subprocess.call(['pkill', '-f', '^node .*tools/ge_server']); print('stopped')
elif cmd == 'reload':
    t = time.time(); r = post({'op': 'reload'}); print('ready' if r.get('ready') else 'NOT ready', '%.0fs' % (time.time() - t), ('errors: ' + ' / '.join(r['errors'])) if r.get('errors') else '')
elif cmd == 'goto':
    t = time.time(); r = post({'op': 'goto', 'path': sys.argv[2]}); print('ready' if r.get('ready') else 'NOT ready', '%.0fs' % (time.time() - t), ('errors: ' + ' / '.join(r['errors'])) if r.get('errors') else '')
elif cmd == 'eval':
    r = post({'op': 'eval', 'js': sys.argv[2]}); print(json.dumps(r.get('value'))[:2000], r.get('error', ''), ('errors: ' + ' / '.join(r['errors'])) if r.get('errors') else '')
elif cmd == 'run':
    name, st = sys.argv[2], json.loads(sys.argv[3]) if len(sys.argv) > 3 and sys.argv[3].startswith('{') else {}
    r = post({'op': 'run', 'set': st, 'js': arg('--js', ''), 'wait': int(arg('--wait', 6000)), 'shot': name})
    print(name, '|', r.get('hud', '') if '--full' in sys.argv else short(r.get('hud', ''), arg('--grep')))
    if r.get('error'): print('ERROR', r['error'])
    if r.get('errors'): print('page errors:', ' / '.join(r['errors'])[:900])
    if '--px' in sys.argv and r.get('shot'): print(px(r['shot']))
elif cmd == 'sheet':
    from PIL import Image
    out, rest = sys.argv[2], sys.argv[3:]; names = [a for i, a in enumerate(rest) if not a.startswith('--') and not (i and rest[i-1] in ('--w', '--crop'))]
    w = int(arg('--w', 200)); crop = arg('--crop')
    ims = []
    for n in names:
        im = Image.open('/tmp/ge_%s.png' % n).convert('RGB')
        if crop: y0, y1 = map(float, crop.split(',')); im = im.crop((0, int(im.height * y0), im.width, int(im.height * y1)))
        ims.append(im.resize((w, int(im.height * w / im.width))))
    c = Image.new('RGB', (w * len(ims), max(i.height for i in ims)))
    for i, im in enumerate(ims): c.paste(im, (i * w, 0))
    c.save(out); print(out, c.size)
else:
    print(__doc__)
