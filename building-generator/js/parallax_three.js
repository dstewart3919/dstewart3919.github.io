// Adds parallax occlusion mapping to a building exported by Building generator, for three.js r150 or newer.
//
//   import { applyParallax } from './shaders/parallax_three.js';
//   const gltf = await new GLTFLoader().loadAsync('tower.glb');
//   const manifest = await (await fetch('manifest.json')).json();
//   await applyParallax(THREE, gltf.scene, manifest, './');
//
// It reads each material's height map and relief from manifest.json and moves every texture lookup to the point the
// eye really sees. Within `near` metres it adds the material's close-up tile, which has parallax of its own. Lights, shadows, fog and tone mapping keep working because it patches MeshStandardMaterial.
export async function applyParallax(THREE, root, manifest, baseUrl = './', { steps = 32, scale = 1, detail = true, near = 7 } = {}) {
  const load = new THREE.TextureLoader(), done = new Map(), jobs = [];
  root.traverse((o) => { if (o.name.startsWith('UCX_')) o.visible = false; for (const m of [].concat(o.material || [])) if (!done.has(m)) { done.set(m, 1); jobs.push(patch(m)); } });
  async function patch(m) {
    const e = manifest.materials[m.name]; if (!e || !e.maps.height16 || e.alphaTest) return;
    const h = await load.loadAsync(baseUrl + e.maps.height16); h.wrapS = h.wrapT = THREE.RepeatWrapping; h.flipY = false; h.colorSpace = THREE.NoColorSpace; h.anisotropy = m.map ? m.map.anisotropy : 1; h.needsUpdate = true;
    const D = detail && e.detail && e.detail.maps.height16 ? e.detail : null, T = D ? await Promise.all([D.maps.albedo, D.maps.normal_gl || D.maps.normal_dx, D.maps.height16].map(async (p, i) => { const t = await load.loadAsync(baseUrl + p); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.flipY = false; t.colorSpace = i ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true; return t; })) : null;
    m.onBeforeCompile = (s) => {
      s.uniforms.bgHeight = { value: h }; if (T) { s.uniforms.bgDA = { value: T[0] }; s.uniforms.bgDN = { value: T[1] }; s.uniforms.bgDH = { value: T[2] }; s.uniforms.bgDS = { value: new THREE.Vector4(e.tileMetres[0] / D.tileMetres[0], e.tileMetres[1] / D.tileMetres[1], D.reliefMetres * scale / D.tileMetres[0], D.maps.normal_gl ? 1 : -1) }; s.uniforms.bgDM = { value: new THREE.Color().setRGB(...D.meanColour, THREE.SRGBColorSpace) }; s.uniforms.bgNear = { value: near }; }
      s.uniforms.bgRelief = { value: new THREE.Vector2(e.reliefUV[0] * scale, e.reliefUV[1] * scale) };

      let f = s.fragmentShader.replace('#include <map_fragment>', THREE.ShaderChunk.map_fragment).replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps).replace('#include <roughnessmap_fragment>', THREE.ShaderChunk.roughnessmap_fragment).replace('#include <metalnessmap_fragment>', THREE.ShaderChunk.metalnessmap_fragment).replace('#include <aomap_fragment>', THREE.ShaderChunk.aomap_fragment).replace('#include <emissivemap_fragment>', THREE.ShaderChunk.emissivemap_fragment);
      f = f.replace(/texture2D\(\s*(\w+)\s*,\s*v\w*Uv\s*\)/g, 'textureGrad($1, bgUv, bgX, bgY)');
      if (T) f = f.replace('#include <color_fragment>', '#include <color_fragment>\n  if(bgK > 0.0) diffuseColor.rgb *= mix(vec3(1.0), textureGrad(bgDA, bgDuv, bgX * bgDS.xy, bgY * bgDS.xy).rgb / max(bgDM, vec3(0.02)), bgK);').replace('mapN.xy *= normalScale;', 'if(bgK > 0.0) mapN.xy += bgK * (textureGrad(bgDN, bgDuv, bgX * bgDS.xy, bgY * bgDS.xy).xy * 2.0 - 1.0) * vec2(1.0, bgDS.w); mapN.xy *= normalScale;');
      s.fragmentShader = f.replace('void main() {', `uniform sampler2D bgHeight; uniform vec2 bgRelief; vec2 bgUv, bgX, bgY; vec3 bgV; ${T ? 'uniform sampler2D bgDA, bgDN, bgDH; uniform vec4 bgDS; uniform vec3 bgDM; uniform float bgNear; vec2 bgDuv; float bgK = 0.0;' : ''}
vec2 bgParallax(vec2 uv){
  vec3 N = normalize(vNormal), V = normalize(vViewPosition), a = dFdx(-vViewPosition), b = dFdy(-vViewPosition), p = cross(b, N), q = cross(N, a);
  vec3 T = p * bgX.x + q * bgY.x, B = p * bgX.y + q * bgY.y; T *= inversesqrt(max(dot(T, T), 1e-20)); B *= inversesqrt(max(dot(B, B), 1e-20));
  vec3 v = normalize(vec3(dot(V, T), dot(V, B), max(dot(V, N), 0.02))); bgV = v; float n = floor(mix(float(${steps}), 8.0, v.z)), l = 1.0 / n, c = 0.0; vec2 d = v.xy / max(v.z, 0.12) * bgRelief * l; float h = 1.0 - textureGrad(bgHeight, uv, bgX, bgY).r;
  for(int i = 0; i < 96; i++){ if(c >= h || float(i) >= n) break; uv -= d; h = 1.0 - textureGrad(bgHeight, uv, bgX, bgY).r; c += l; }
  for(int i = 0; i < 4; i++){ d *= 0.5; l *= 0.5; h = 1.0 - textureGrad(bgHeight, uv, bgX, bgY).r; if(c > h){ uv += d; c -= l; } else { uv -= d; c += l; } }
  return uv;
}
${T ? `vec2 bgFine(vec2 uv){                                       // the same walk again through the close-up tile, a few millimetres deep
  vec2 d = bgV.xy / max(bgV.z, 0.2) * bgDS.z / 14.0, gx = bgX * bgDS.xy, gy = bgY * bgDS.xy; float c = 0.0, h = 1.0 - textureGrad(bgDH, uv, gx, gy).r;
  for(int i = 0; i < 14; i++){ if(c >= h) break; uv -= d; h = 1.0 - textureGrad(bgDH, uv, gx, gy).r; c += 1.0 / 14.0; } return uv;
}` : ''}
void main() {
  bgX = dFdx(vMapUv); bgY = dFdy(vMapUv); bgUv = bgParallax(vMapUv);${T ? ' bgK = 1.0 - smoothstep(bgNear * 0.45, bgNear, length(vViewPosition)); bgDuv = bgUv * bgDS.xy;\n#ifdef USE_ROUGHNESSMAP\n  bgK *= smoothstep(0.25, 0.45, textureGrad(roughnessMap, bgUv, bgX, bgY).g);   // not on the glass\n#endif\n  if(bgK > 0.0) bgDuv = bgFine(bgDuv);' : ''}`);
    };
    m.customProgramCacheKey = () => 'bg-parallax-' + steps + (T ? '-fine' : ''); m.needsUpdate = true;
  }
  await Promise.all(jobs); return root;
}
