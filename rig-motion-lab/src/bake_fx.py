"""Bake FX Lab's object effects (GE_ORBFX) into texture swatches: colour (sRGB, alpha = the effect's own alpha) and glow map.
Runs inside the user's FX Lab page (fx-lab/index.html) in headless Chrome and builds each effect's shader from the page's own
strings at run time (GE_HEAD, GE_COMMON, the helpers and uniforms in GameEngine.orbProg, and the effect's glsl), so nothing of
FX Lab's code is copied here. Each effect is evaluated on a flat face (p = (x, y, 1), normal +Z, seen head-on) at a fixed time.
   python3 bake_fx.py <fx-lab dir> <out dir> [size=1024] [time=3.0] [scale=1.0] [only=name,name]"""
import sys, os, json, base64, subprocess, time
from playwright.sync_api import sync_playwright
FX, OUT = os.path.abspath(sys.argv[1]), os.path.abspath(sys.argv[2]); o = dict(a.split('=', 1) for a in sys.argv[3:]); os.makedirs(OUT, exist_ok=True)
N = int(o.get('size', 1024)); T = float(o.get('time', 3.0)); SC = float(o.get('scale', 1.0)); ONLY = [x for x in o.get('only', '').split(',') if x]
PORT = 8771; srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)], cwd=FX, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
JS = r"""async ([N, T, SC, ONLY]) => {
  const src = GameEngine.orbProg.toString(), a = src.indexOf('vec3 gEm'), b = src.indexOf('${GE_ORBFX[i].glsl}'), u0 = src.indexOf('${GE_COMMON}') + 12;
  const udecl = src.slice(u0, a), helpers = src.slice(a, b);
  const cv = document.createElement('canvas'); cv.width = cv.height = N; const gl = cv.getContext('webgl2', { preserveDrawingBuffer: true, premultipliedAlpha: false });
  gl.getExtension('EXT_color_buffer_float');
  const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, N, N, 0, gl.RGBA, gl.FLOAT, null);
  const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  const vs = `#version 300 es
  layout(location=0) in vec2 aP; out vec2 vUv; void main(){ vUv = aP * 0.5 + 0.5; gl_Position = vec4(aP, 0., 1.); }`;
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x).slice(0, 400)); return x; };
  const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const out = [];
  for (let i = 0; i < GE_ORBFX.length; i++) {
    const E = GE_ORBFX[i]; if (ONLY.length && !ONLY.includes(E.name)) continue;
    const fs = GE_HEAD + 'in vec2 vUv; layout(location=0) out vec4 o0;' + GE_COMMON + udecl + helpers + E.glsl + `
    uniform float uMode, uSc; void main(){ vec2 q = (vUv * 2. - 1.) * uSc; vec3 p = vec3(q, 1.), n = vec3(0., 0., 1.), V = vec3(0., 0., -1.);
      vec4 c = fx(p, n, V, uOrbT); o0 = uMode < .5 ? c : vec4(gEm, 1.); }`;
    try {
      const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr).slice(0, 300));
      gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.viewport(0, 0, N, N);
      const U = (n, f, ...v) => { const l = gl.getUniformLocation(pr, n); if (l) gl['uniform' + f](l, ...v); };
      const K = (E.ctl || []).map(k => +GE_ORBCTL[E.name][k][0]); while (K.length < 4) K.push(1);
      U('uOrbT', '1f', T); U('uK', '4f', ...K); U('uCA', '3f', 1, 1, 1); U('uCB', '3f', 1, 1, 1); U('uGlow', '1f', 1); U('uSide', '1f', 1); U('uOpaque', '1f', 1);
      U('uQ', '4f', 0, 0, 0, 1); U('uHalf', '3f', 1, 1, 1); U('uSunC', '3f', 1, 1, 1); U('uSunL', '3f', 0.3, 0.6, 0.74); U('uExp', '1f', 1); U('uSc', '1f', SC);
      const px = []; for (const mode of [0, 1]) { U('uMode', '1f', mode); gl.drawArrays(gl.TRIANGLES, 0, 3); const f = new Float32Array(N * N * 4); gl.readPixels(0, 0, N, N, gl.RGBA, gl.FLOAT, f); px.push(f); }
      const enc = f => { let s = ''; const u8 = new Uint8Array(f.buffer); for (let k = 0; k < u8.length; k += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(k, k + 0x8000)); return btoa(s); };
      out.push({ name: E.name, blend: E.blend, c: enc(px[0]), e: enc(px[1]) });
    } catch (err) { out.push({ name: E.name, error: String(err.message || err) }); }
  }
  return out; }"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'])
    pg = b.new_page(viewport={'width': 1200, 'height': 800}); pg.goto('http://localhost:%d/index.html' % PORT, timeout=180000)
    pg.wait_for_function("typeof GE_ORBFX !== 'undefined' && typeof GameEngine !== 'undefined' && typeof GameEngine.orbProg === 'function'", timeout=180000)
    res = pg.evaluate(JS, [N, T, SC, ONLY]); b.close()
srv.terminate()
import numpy as np
from PIL import Image
idx = []
for r in res:
    slug = ''.join(ch if ch.isalnum() else '_' for ch in r['name'].lower()).strip('_')
    while '__' in slug: slug = slug.replace('__', '_')
    if 'error' in r: print('FAIL', r['name'], r['error'][:200]); idx.append(dict(name=r['name'], error=r['error'][:300])); continue
    c = np.frombuffer(base64.b64decode(r['c']), np.float32).reshape(N, N, 4)[::-1]; e = np.frombuffer(base64.b64decode(r['e']), np.float32).reshape(N, N, 4)[::-1, :, :3]
    c = np.nan_to_num(c); e = np.nan_to_num(np.maximum(e, 0)); srgb = lambda x: np.where(x <= 0.0031308, 12.92 * x, 1.055 * np.power(np.maximum(x, 0), 1 / 2.4) - 0.055)
    col = np.clip(srgb(np.clip(c[..., :3], 0, 1)), 0, 1); al = np.clip(c[..., 3], 0, 1); emax = float(np.percentile(e.max(2), 99.5)) or 1.0
    Image.fromarray((np.dstack([col, al]) * 255).astype(np.uint8), 'RGBA').save(f'{OUT}/{slug}_colour.png')
    Image.fromarray((np.clip(srgb(np.clip(e / max(emax, 1e-6), 0, 1)), 0, 1) * 255).astype(np.uint8)).save(f'{OUT}/{slug}_glow.png')
    idx.append(dict(name=r['name'], slug=slug, blend=r['blend'], glow_peak=round(float(emax), 4), alpha_mean=round(float(al.mean()), 3), colour_mean=round(float(col.mean()), 3)))
    print('ok  ', r['name'], 'glow peak %.3f' % emax, 'alpha %.2f' % al.mean(), 'colour %.2f' % col.mean())
json.dump(idx, open(f'{OUT}/index.json', 'w'), indent=1)
