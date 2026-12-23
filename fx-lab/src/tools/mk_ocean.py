#!/usr/bin/env python3
"""Generates engine/water/ocean_surface.js from the sea-state-ocean demo's own shaders (its index.html), so the engine draws that water and not a look-alike.
  python3 -I tools/mk_ocean.py [/home/claude/sea-state-ocean/index.html]
The demo's GLSL is taken as it is and adapted by the substitutions below (each one is a place where the engine differs from the demo's page):
  names      every uniform u* becomes oc*, every function f becomes oc_f, PI becomes OC_PI: the page shares one shader vocabulary with the engine's own code
  depth      the demo reads a depth texture; the engine's scene buffer carries the distance from the eye in alpha (oc_sceneZ turns it into view depth)
  sky        the demo's sky is a panorama; the engine's is a cube map (oc_env)
  light      the engine's scene colours are already multiplied by the exposure and fogged; the water un-exposes what it reads and uses the engine's fog (geFog)
  shore      the demo is open sea; here the waves die down with the depth over the island's bed (ocShore)
  planet     the engine bends the world onto a planet in the vertex shader; the water does its screen-space work on the bent position (vB)
  far sea    past 1.2 km the scene behind the water is the planet pass's painted sea, not a sea bed: there the water is treated as deep
  left out   the skyline band (a speed-up), the de-hazing of reflections
"""
import re, sys
SRC = sys.argv[1] if len(sys.argv) > 1 else '/home/claude/sea-state-ocean/index.html'
h = open(SRC, encoding='utf-8').read()
def glsl(name):
    m = re.search(r'const ' + name + r' = `(.*?)`;', h, re.S); assert m, name; return m.group(1)
common, ocean, uw, vs, fs = glsl('G_COMMON'), glsl('G_OCEAN'), glsl('G_UW'), glsl('VS_OCEAN'), glsl('FS_OCEAN')
def rep(s, old, new, n=1):
    assert s.count(old) >= n, ('missing', old[:70], s.count(old)); return s.replace(old, new)
# ---- left out: the anime look
# ---- depth, scene colour, skyline, sky
fs = rep(fs, 'uniform sampler2D uOpaqueDepth;\n', ''); fs = rep(fs, 'uniform sampler2D uSkyline;\n', ''); fs = rep(fs, 'uniform sampler2D uEnv;\n', '')
a = fs.index('float sceneZ(vec2 uv)'); b = fs.index('// the stretch of screen height'); 
fs = fs[:a] + '''float sceneZ(vec2 uv){ float d = textureLod(uOpaque, uv, 0.0).a; if (d > 5.4e4) return uFar; vec2 c = uv * 2.0 - 1.0; return d / length(vec3(c * uTan, 1.0)); }
// the scene behind the water (blurred by lod), with the engine's exposure taken back out
vec3 sceneCol(vec2 uv, float lod){
  if (lod < 0.75) return textureLod(uOpaque, uv, 0.0).rgb / uExp;
  vec3 b = textureLod(uOpaqueBlur, uv, max(lod - 1.0, 0.0)).rgb / uExp;
  return lod < 1.25 ? mix(textureLod(uOpaque, uv, 0.0).rgb / uExp, b, (lod - 0.75) * 2.0) : b;
}
vec3 env(vec3 d, float lod){ return textureLod(uSkyCube, d, lod).rgb; }
''' + fs[b:]
a = fs.index('vec2 skySpan(){'); b = fs.index('vec3 viewPos(vec2 uv, float z)'); fs = fs[:a] + 'vec2 skySpan(){ return vec2(0.0, 1.0); }\n' + fs[b:]
fs = rep(fs, 'vec3 refl = textureLod(uEnv, envUV(R), clamp(log2(rough * 90.0), 0.0, 7.0)).rgb;', 'vec3 refl = env(R, clamp(log2(rough * 90.0), 0.0, 7.0));')
fs = rep(fs, 'vec3 sky = textureLod(uEnv, envUV(normalize(Tu + vec3(0.0, 0.001, 0.0))), 1.0).rgb;', 'vec3 sky = env(normalize(Tu + vec3(0.0, 0.001, 0.0)), 1.0);')
a = fs.index("        // what's traced already carries the haze"); b = fs.index('      }\n    }\n    vec3 H = normalize(L + V);'); fs = fs[:a] + '        refl = mix(refl, sceneCol(h.xy, lod), h.z);\n' + fs[b:]
fs = rep(fs, 'textureLod(uOpaque, h.xy, 0.0).rgb', 'sceneCol(h.xy, 0.0)', 2)
fs = rep(fs, 'float zs0 = linDepth(textureLod(uOpaqueDepth, gl_FragCoord.xy * uInvRes, 0.0).r, uNear, uFar);', 'float zs0 = sceneZ(gl_FragCoord.xy * uInvRes);')
fs = rep(fs, 'float gap0 = max(zs0 - linDepth(gl_FragCoord.z, uNear, uFar), 0.0);', 'float zw = dot(vB - uCam, uFwd);\n  float gap0 = mix(max(zs0 - zw, 0.0), 1e3, smoothstep(1200.0, 2200.0, dist));')
fs = rep(fs, '  float zw = linDepth(gl_FragCoord.z, uNear, uFar);\n', '')
# ---- planet: screen-space work on the bent position
fs = fs.replace('vWorld', 'vB'); fs = rep(fs, '(uBoatInv * vec4(vB, 1.0))', '(uBoatInv * vec4(vWorld, 1.0))'); fs = rep(fs, 'max(-vB.y, 0.0)', 'max(-vWorld.y, 0.0)')
fs = rep(fs, 'in vec3 vB;', 'in vec3 vWorld;\nin vec3 vB;')
# ---- the camera on the planet for the screen-space work; the mesh ends where the planet pass's painted sea takes over
fs = re.sub(r'\buCam\b', 'uCamB', fs)
fs = rep(fs, 'if (dot(-V, uFwd) < uLens) discard;', 'if (dot(-V, uFwd) < uLens || dot(V, V) > uReach * uReach) discard;'); fs = rep(fs, 'uniform float uLens;', 'uniform float uLens;\nuniform float uReach;')
# ---- output: the engine's fog and exposure, distance in alpha
fs = rep(fs, 'out vec4 o;\n', ''); fs = rep(fs, 'o = vec4(hazed(col, -V, dist), 1.0);', 'o0 = vec4(geFog(col * uExp, -V, dist), min(dist, 4.9e4));')
vs = rep(vs, 'out vec3 vWorld;', 'out vec3 vWorld;\nout vec3 vB;'); vs = rep(vs, 'gl_Position = uVP * vec4(vWorld, 1.0);', 'vB = geBend(vWorld);\n  gl_Position = uVP * vec4(vB, 1.0);')
# ---- shore: the demo's sea is open water; on the island the waves die down over the last metres of depth (the engine's height and water maps say how deep it is)
vs = rep(vs, 'out float vH;', 'out float vH;\nout float vK;\nuniform sampler2D ocT;\nuniform sampler2D ocW;\nuniform float ocS;\n'
  'float ocShore(vec2 p){ vec2 uv = p / ocS + 0.5; vec2 e = abs(uv - 0.5); float edge = smoothstep(0.42, 0.5, max(e.x, e.y)); if (edge >= 1.0) return 1.0;\n'
  '  vec4 t = textureLod(ocT, uv, 0.0); float d = max(textureLod(ocW, uv, 0.0).r, -t.r); return mix(smoothstep(0.15, 4.5, d), 1.0, edge); }')
vs = rep(vs, '  float wh = wakeAt(pos).x;', '  vK = ocShore(pos); d *= vK;\n  float wh = wakeAt(pos).x;')
fs = rep(fs, 'in float vH;', 'in float vH;\nin float vK;')
fs = rep(fs, 'vec2 slope = ds.xy / max(vec2(1.0) + ds.zw, vec2(0.2));', 'vec2 slope = ds.xy / max(vec2(1.0) + ds.zw, vec2(0.2)) * vK;')
fs = rep(fs, 'vec2 s0 = d0.xy / max(vec2(1.0) + d0.zw, vec2(0.2));', 'vec2 s0 = d0.xy / max(vec2(1.0) + d0.zw, vec2(0.2)) * vK;')
# ---- names
KEEP = {'uExp', 'uSkyCube'}
funcs = set(re.findall(r'\b(?:float|vec2|vec3|vec4|mat2|bool)\s+(\w+)\s*\(', common + ocean + uw + vs + fs)) - {'main'}
def names(s):
    s = re.sub(r'\bu([A-Z]\w*)\b', lambda m: m.group(0) if m.group(0) in KEEP else 'oc' + m.group(1), s)
    for f in sorted(funcs, key=len, reverse=True): s = re.sub(r'\b' + f + r'\b(?=\s*\()', 'oc_' + f, s)
    return re.sub(r'\bPI\b', 'OC_PI', s)
common, ocean, uw, vs, fs = map(names, (common, ocean, uw, vs, fs))
JS = open(__file__.replace('mk_ocean.py', 'ocean_surface.tail.js'), encoding='utf-8').read()
out = '''/* =====================================================================
   Predator Engine · water system · the ocean surface (water/ocean_surface.js): class OceanSurface (OcSurf). GENERATED by tools/mk_ocean.py from the sea-state-ocean
   demo's own shaders: change the demo's code or the tool's substitutions, not the GLSL here. The JS below the shaders comes from tools/ocean_surface.tail.js.
   One sea surface everywhere when the sea model is the FFT ocean: a quadtree mesh that follows the camera (levels morph into each other, quarter patches are culled,
   near patches draw first), displaced by the wave simulation (Sea). Shading as the demo has it: sun glitter that roughens with distance, light through the crests,
   reflections of the scene traced in screen space over the sky, the scene below seen along Snell's refracted direction with absorption, depth blur and (High tiers)
   colour dispersion, foam that follows the simulation in a lacy pattern, contact foam round anything the water touches, Snell's window and the mirror underside.
   The engine's own sea (its mesh's sea cells) is not drawn while this is on; lakes, rivers and falls still are.
     OcSurf.active(P) · OcSurf.draw(engine,X) (called from the water pass, after the lakes and rivers) · OcSurf.report()
   Needs: sea (the wave simulation), boat (the hull is cut out of the water). Not here yet: the wake, the shore run-up, curvature caustics on the bed, the anime look.
   Budget: one instanced draw (some 150 to 400 patches); per pixel up to 10 to 26 depth reads for the reflection trace by tier, 2 to 6 scene reads for refraction.
   ===================================================================== */
const OCEAN_GLSL=`''' + common + ocean + uw + '''`;
const OCEAN_VS=`#version 300 es
precision highp float; precision highp int; precision highp sampler2DArray;
${OCEAN_GLSL} ${GE_BEND}''' + vs + '''`;
const OCEAN_FS=()=>GE_HEAD+`layout(location=0) out vec4 o0; ${GE_COMMON} uniform samplerCube uSkyCube;
${OCEAN_GLSL}''' + fs + '''`;
''' + JS
open(__file__.replace('tools/mk_ocean.py', 'engine/water/ocean_surface.js'), 'w', encoding='utf-8').write(out); print('ocean_surface.js', len(out), 'functions renamed', len(funcs))
# ---- the wake: the demo's two shaders as they are (their own programs, so no renaming), the JS from tools/sea_wake.tail.js
wk = '''/* =====================================================================
   Predator Engine · water system · the boat's wake (water/sea_wake.js): class SeaWake (BoatWake). GENERATED by tools/mk_ocean.py from the sea-state-ocean demo's wake
   shaders; the JS below them comes from tools/sea_wake.tail.js. A square window of water that follows the boat (some 140 m), in which real dispersive waves run
   (iWave): the hull presses on it as it moves, so the V of the wake, the stern waves and the turbulent track come out of the simulation. It also carries the foam
   the boat makes (jet wash, bow wave, slams), which decays into a long thin trail. The ocean surface adds the window's height, slopes and foam to the sea's.
     BoatWake.step(dt,P) · BoatWake.uniforms() -> {tex, rect} or null · BoatWake.clear() · BoatWake.report()
   Needs: boat (where it is, how hard it pushes), sea (the simulation's texture format), tiers. Runs only while the boat is out on the FFT ocean.
   Budget: 1 to 3 passes of N x N (160 to 320) with a 11 x 11 or 13 x 13 kernel per frame, one slope pass, one mip chain.
   ===================================================================== */
const SEAW_FS=GO_HEAD+`''' + glsl('FS_WAKE') + '''`;
const SEAW_FSD=GO_HEAD+`''' + glsl('FS_WAKE_D') + '''`;
''' + open(__file__.replace('mk_ocean.py', 'sea_wake.tail.js'), encoding='utf-8').read()
open(__file__.replace('tools/mk_ocean.py', 'engine/water/sea_wake.js'), 'w', encoding='utf-8').write(wk); print('sea_wake.js', len(wk))

# ---- spray, splashes, marine snow and dive bubbles: the demo's own shaders (separate programs, demo names kept); JS from tools/sea_spray.tail.js
HEAD = '#version 300 es\nprecision highp float;\nprecision highp int;\nprecision highp sampler2D;\nprecision highp sampler2DArray;\n'
common_full, ocean_g, uw_g = glsl('G_COMMON'), glsl('G_OCEAN'), glsl('G_UW')
BEND = '\nuniform float uBendR;\nvec3 geBend(vec3 p){ if(uBendR<=0.) return p; float s=length(p.xz); if(s<1e-4) return p; float th=s/uBendR, hf=sin(th*.5), k=(uBendR+p.y)*sin(th)/s; return vec3(p.x*k,p.y*cos(th)-2.*uBendR*hf*hf,p.z*k); }\nuniform float uExpo;\n'
def draw_vs(src):   # placed on the planet like the rest of the world, and in the engine's exposure
    src = rep(src, 'gl_Position = uVP * vec4(wp, 1.0);', 'gl_Position = uVP * vec4(geBend(wp), 1.0);')
    return src[:src.rindex('}')] + '  vCol *= uExpo;\n}'
upd, vsp, fsp, vsn, fsn, vbu, fbu = glsl('FS_SPRAY_UPD'), draw_vs(glsl('VS_SPRAY')), glsl('FS_SPRAY'), draw_vs(glsl('VS_SNOW')), glsl('FS_SNOW'), draw_vs(glsl('VS_BUBBLE')), glsl('FS_BUBBLE')
# small drops for a stone or a tap (a burst with a negative radius)
upd = rep(upd, '2.0 * uBurstB[k].w;', '2.0 * abs(uBurstB[k].w);')
upd = rep(upd, 'V = vec4(vel, r1.w + 8.0);\n      } else {\n        // A point', 'V = vec4(vel, r1.w + (uBurstB[k].w < 0.0 ? 12.0 : 8.0));   // 12: small drops (a stone, a tap), a negative radius asks for them\n      } else {\n        // A point')
vsp = rep(vsp, '  vec3 vdir = normalize(P.xyz - uCam);\n  vec3 vp = Vv.xyz', '  if (Vv.w >= 12.0) size *= 0.11;\n  vec3 vdir = normalize(P.xyz - uCam);\n  vec3 vp = Vv.xyz')
sp = """/* =====================================================================
   Predator Engine · water system · spray and under-water particles (water/sea_spray.js): class SeaSpray (SeaSprayFx). GENERATED by tools/mk_ocean.py from the
   sea-state-ocean demo's shaders; the JS below them comes from tools/sea_spray.tail.js. One pool of GPU particles (a position and a velocity texture, 96 to 256 a side
   by tier) that holds, as the demo's does: mist blown off breaking crests round the camera, the boat's bow sheets and jet wash, slam sheets and plumes, and splashes
   where the waves drive hard into the sea stacks and the buoy (the water's speed into the rock face, from this frame's and last frame's waves). It sleeps when the sea
   is calm and the boat idle. Under water: marine snow drifting round the camera, and a burst of bubbles when the camera dives.
     SeaSprayFx.step(dt,P) · SeaSprayFx.draw(engine,X) (its own pass, after the water) · SeaSprayFx.report()
   Needs: sea (waves, last frame's waves, sea state), boat, wake, ocean (the light in the water, the camera's planes), tiers. Only with the FFT ocean.
   Budget: one update pass of W x W, one instanced draw of W x W quads (most culled in the vertex shader), 2,500 to 5,000 snow quads under water.
   ===================================================================== */
const SEAS_HEAD=`""" + HEAD + """`;
const SEAS_UPD=SEAS_HEAD+`""" + common_full + ocean_g + upd + """`;
const SEAS_VS=SEAS_HEAD+`""" + common_full + BEND + vsp + """`, SEAS_FS=SEAS_HEAD+`""" + fsp + """`;
const SEAS_SNOW_VS=SEAS_HEAD+`""" + common_full + ocean_g + uw_g + BEND + vsn + """`, SEAS_SNOW_FS=SEAS_HEAD+`""" + fsn + """`;
const SEAS_BUB_VS=SEAS_HEAD+`""" + common_full + ocean_g + uw_g + BEND + vbu + """`, SEAS_BUB_FS=SEAS_HEAD+`""" + fbu + """`;
""" + open(__file__.replace('mk_ocean.py', 'sea_spray.tail.js'), encoding='utf-8').read()
open(__file__.replace('tools/mk_ocean.py', 'engine/water/sea_spray.js'), 'w', encoding='utf-8').write(sp); print('sea_spray.js', len(sp))
