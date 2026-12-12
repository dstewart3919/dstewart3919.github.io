"""Test figure for the Lab from FX Lab's Cocoon pack (cv/20.pack.json): the X Bot character (Xbot.glb, 67-bone Mixamo rig, 7 built-in
clips) plus the pack's 8 dance clips, which FX Lab stores as raw bone data (<name>.json: frames, bone names, hips bone; <name>.bin:
float32 times[F], hips position[F][3] in the rig's centimetres, rotations for each bone and frame). The dances become glTF clips on the
same skeleton, every clip gets extras.loop, materials get plain names, and the result is packed as xbot.js for the Lab.
Provenance: X Bot and the clips are Mixamo (Adobe) assets that reached FX Lab via three.js's examples (the dances retargeted from
Michelle.glb); Mixamo's terms apply to them, not the MIT licence of the Codevember code.
   python3 make_xbot.py <dir with the unpacked 20/assets files> <out.js>"""
import sys, json, struct, zlib, base64, numpy as np
SRC, OUT = sys.argv[1], sys.argv[2]
b = open(SRC + '/Xbot.glb', 'rb').read(); jl = struct.unpack('<I', b[12:16])[0]; g = json.loads(b[20:20 + jl]); bin_ = bytearray(b[20 + jl + 8:])
node_of = {n.get('name', '').replace(':', ''): i for i, n in enumerate(g['nodes'])}
def acc(i):
    A = g['accessors'][i]; bv = g['bufferViews'][A['bufferView']]; n = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4}[A['type']]
    return np.frombuffer(bytes(bin_), np.float32, A['count'] * n, bv.get('byteOffset', 0) + A.get('byteOffset', 0)).reshape(A['count'], n).copy()
def qmul(a, b):
    ax, ay, az, aw = np.moveaxis(a, -1, 0); bx, by, bz, bw = np.moveaxis(b, -1, 0)
    return np.stack([aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz], -1)
def qinv(q): return q * np.array([-1, -1, -1, 1.0])
def qax(axis, deg):
    h = np.radians(np.asarray(deg, float))[..., None] / 2; return np.concatenate([np.asarray(axis, float) * np.sin(h), np.cos(h)], -1)
def slerp(a, b, t):
    d = np.sum(a * b, -1, keepdims=True); b = np.where(d < 0, -b, b); d = np.abs(d); om = np.arccos(np.clip(d, -1, 1)); so = np.sin(om)
    w0 = np.where(so > 1e-5, np.sin((1 - t) * om) / np.maximum(so, 1e-9), 1 - t); w1 = np.where(so > 1e-5, np.sin(t * om) / np.maximum(so, 1e-9), t); q = w0 * a + w1 * b
    return q / np.linalg.norm(q, axis=-1, keepdims=True)
parent = {}
for i, n in enumerate(g['nodes']):
    for c in n.get('children', []): parent[c] = i
def blob(arr, typ):
    a = np.ascontiguousarray(arr, np.float32)
    while len(bin_) % 4: bin_.append(0)
    g['bufferViews'].append({'buffer': 0, 'byteOffset': len(bin_), 'byteLength': a.nbytes}); bin_.extend(a.tobytes())
    acc = {'bufferView': len(g['bufferViews']) - 1, 'componentType': 5126, 'count': len(a), 'type': typ}
    if typ == 'SCALAR': acc.update(min=[float(a.min())], max=[float(a.max())])
    g['accessors'].append(acc); return len(g['accessors']) - 1
NICE = {'agree': 'Agree', 'headShake': 'Head shake', 'idle': 'Idle', 'run': 'Run', 'sad_pose': 'Sad pose', 'sneak_pose': 'Sneak pose', 'walk': 'Walk'}
IDLE0 = {}
for a in g['animations']:
    pose = a.get('name') in ('sad_pose', 'sneak_pose')
    for c in a['channels']:
        sm = a['samplers'][c['sampler']]
        if a.get('name') == 'idle' and c['target']['path'] in ('rotation', 'translation'): IDLE0[(c['target']['node'], c['target']['path'])] = acc(sm['output'])[0]
        if pose:                                      # two keys 0.07 s apart flicker when looped: hold the pose (its last key) for 2 s
            v = acc(sm['output'])[-1:]; sm['input'] = blob(np.array([0.0, 2.0]), 'SCALAR'); sm['output'] = blob(np.vstack([v, v]), {1: 'SCALAR', 3: 'VEC3', 4: 'VEC4'}[v.shape[1]])
    a['name'] = NICE.get(a.get('name'), a.get('name')); a['extras'] = {'loop': True, 'source': 'Xbot.glb (built in)' + ('; held pose' if pose else '')}
DANCES = [('samba', 'Samba'), ('salsa', 'Salsa'), ('swing', 'Swing'), ('hiphop', 'Hip-hop'), ('house', 'House'), ('belly', 'Belly dance'), ('capoeira', 'Capoeira'), ('wave', 'Wave')]
for key, title in DANCES:
    meta = json.load(open(f'{SRC}/{key}.json')); F = meta['frames']; nb = len(meta['bones']); s = np.frombuffer(open(f'{SRC}/{key}.bin', 'rb').read(), np.float32)
    assert len(s) == F + F * 3 + nb * F * 4, key
    t = s[:F]; hips = s[F:F * 4].reshape(F, 3); q = s[F * 4:]
    bm, fm = q.reshape(nb, F, 4), q.reshape(F, nb, 4).transpose(1, 0, 2)                 # bone-major or frame-major: keep the smoother
    rough = lambda a: float(np.abs(np.diff(a, axis=1)).mean()); Q = bm if rough(bm) <= rough(fm) else fm; olabel = 'bone' if Q is bm else 'frame'
    blendT = 0.8; w = np.clip((t - (t[-1] - blendT)) / blendT, 0, 1); w = (w * w * (3 - 2 * w))[:, None]
    Q = np.stack([slerp(Q[bi], np.repeat(Q[bi][:1], F, 0), w) for bi in range(nb)])
    hips = hips.copy(); hips[:, [0, 2]] -= (hips[-1, [0, 2]] - hips[0, [0, 2]]) * (t / t[-1])[:, None]; hips[:, 1] += (hips[0, 1] - hips[:, 1]) * w[:, 0]
    ti = blob(t, 'SCALAR'); samplers, channels = [], []
    for bi, name in enumerate(meta['bones']):
        if name not in node_of: continue
        qq = Q[bi].copy(); qq[1:][np.sum(qq[1:] * qq[:-1], axis=1) < 0] *= -1               # keep each track on one hemisphere
        for k in range(1, F):
            if np.dot(qq[k], qq[k - 1]) < 0: qq[k] *= -1
        samplers.append({'input': ti, 'output': blob(qq / np.linalg.norm(qq, axis=1, keepdims=True), 'VEC4'), 'interpolation': 'LINEAR'}); channels.append({'sampler': len(samplers) - 1, 'target': {'node': node_of[name], 'path': 'rotation'}})
    hn = node_of[meta['hips']]; samplers.append({'input': ti, 'output': blob(hips, 'VEC3'), 'interpolation': 'LINEAR'}); channels.append({'sampler': len(samplers) - 1, 'target': {'node': hn, 'path': 'translation'}})
    g['animations'].append({'name': title, 'samplers': samplers, 'channels': channels, 'extras': {'loop': True, 'source': 'FX Lab Cocoon pack: ' + str(meta.get('source', ''))[:120]}})
    print('%-11s %3d frames %5.1fs  %d bone tracks (%s order)' % (title, F, float(t[-1]), len(channels) - 1, 'bone' if Q is bm else 'frame'))
# ---------------------------------------------------------------- Jump: crouch, take-off with the arms thrown up, tucked flight, landing, recovery
from scipy.interpolate import PchipInterpolator
KT = [0.0, 0.30, 0.45, 0.75, 1.05, 1.18, 1.45, 1.70]
KEYS = {'hipsY': [0, -28, 6, 55, 12, -26, -6, 0], 'hips': [0, 14, 4, -2, 4, 12, 3, 0], 'spine': [0, 10, -4, 6, 2, 10, 2, 0], 'head': [0, -12, 4, -4, 0, -8, 0, 0],
        'thigh': [0, -69, -9, -43, -29, -64, -14, 0], 'knee': [0, 95, 12, 70, 30, 90, 20, 0], 'foot': [0, -40, 28, 5, 18, -38, -6, 0],
        'arm': [0, 40, -150, -125, -70, 15, -5, 0], 'fore': [0, -25, -10, -20, -15, -30, -5, 0]}
DELTA = {'Hips': ('hips', 1), 'Spine': ('spine', 1 / 3), 'Spine1': ('spine', 1 / 3), 'Spine2': ('spine', 1 / 3), 'Neck': ('head', 0.5), 'Head': ('head', 0.5)}
for sd in ('Left', 'Right'): DELTA.update({sd + 'UpLeg': ('thigh', 1), sd + 'Leg': ('knee', 1), sd + 'Foot': ('foot', 1), sd + 'Arm': ('arm', 1), sd + 'ForeArm': ('fore', 1)})
JF = 52; jt = np.linspace(0, KT[-1], JF); kv = {k: PchipInterpolator(KT, v)(jt) for k, v in KEYS.items()}
skin = g['skins'][0]['joints']; base = {j: np.array(IDLE0.get((j, 'rotation'), g['nodes'][j].get('rotation', [0, 0, 0, 1])), float) for j in skin}
def depth(j):
    d = 0
    while j in parent: j = parent[j]; d += 1
    return d
order = sorted(skin, key=depth); X = np.array([1.0, 0, 0]); tracks = {j: np.zeros((JF, 4)) for j in skin}
for f in range(JF):
    Wn = {}
    for j in order:
        p = parent.get(j); Wp = Wn.get(p, np.array([0, 0, 0, 1.0])) if p in skin else np.array([0, 0, 0, 1.0])
        L = base[j]; nm = g['nodes'][j]['name'].replace('mixamorig:', '')
        if nm in DELTA: key, k = DELTA[nm]; L = qmul(qmul(qmul(qinv(Wp), qax(X, kv[key][f] * k)), Wp), L)
        L = L / np.linalg.norm(L); tracks[j][f] = L; Wn[j] = qmul(Wp, L)
ti = blob(jt, 'SCALAR'); samplers, channels = [], []
for j in skin:
    samplers.append({'input': ti, 'output': blob(tracks[j], 'VEC4'), 'interpolation': 'LINEAR'}); channels.append({'sampler': len(samplers) - 1, 'target': {'node': j, 'path': 'rotation'}})
hj = node_of['mixamorigHips']; h0 = np.array(IDLE0.get((hj, 'translation'), g['nodes'][hj].get('translation', [0, 100, 0])), float)
samplers.append({'input': ti, 'output': blob(np.stack([h0 + [0, y, 0] for y in kv['hipsY']]), 'VEC3'), 'interpolation': 'LINEAR'}); channels.append({'sampler': len(samplers) - 1, 'target': {'node': hj, 'path': 'translation'}})
g['animations'].insert(0, {'name': 'Jump', 'samplers': samplers, 'channels': channels, 'extras': {'loop': True, 'source': 'keyed for the Lab on the idle stance'}})
print('Jump       %3d frames %5.1fs  %d bone tracks' % (JF, jt[-1], len(skin)))
for m in g.get('materials', []): m['name'] = {'Beta_Joints_MAT': 'Joints', 'asdf1:Beta_HighLimbsGeoSG2': 'Body'}.get(m.get('name'), m.get('name'))
g['asset']['generator'] = 'xbot-from-fxlab-cocoon (Khronos glTF Blender I/O source)'
while len(bin_) % 4: bin_.append(0)
g['buffers'][0]['byteLength'] = len(bin_)
js = json.dumps(g, separators=(',', ':')).encode(); js += b' ' * ((-len(js)) % 4)
glb = struct.pack('<III', 0x46546C67, 2, 20 + len(js) + 8 + len(bin_)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(bin_), 0x004E4942) + bytes(bin_)
open(OUT, 'w').write('window.XBOT_GLB_DEFLATE_B64="' + base64.b64encode(zlib.compress(glb, 9)).decode() + '";\n')
print('xbot.js: %.2f MB GLB, %d clips' % (len(glb) / 1e6, len(g['animations'])))
