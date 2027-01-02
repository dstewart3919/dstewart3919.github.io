/* Rig & Motion Lab — basic material system (presets, sidecar maps, emissive, parallax).
   ---------------------------------------------------------------------
   PRESETS   glass, tinted glass, sheet glass, mirror, chrome, silver, gold, copper, brass, bronze, aluminium, brushed steel,
             glossy (reflective, keeps the model's colours), plastic, rubber, glow. Metal colours are measured linear
             reflectances (F0); the shader's probe reflections and GGX highlights do the rest.
   WHERE A MATERIAL GETS ITS PRESET (first match wins)
     1. the user's pick in Maps > Materials
     2. the model entry:   mats: { 'Material name': 'gold', ... }
     3. the glTF material: extras.preset = 'gold'  (or extras.reflect = 'Mirror' / 'Chrome')
     4. the material name: *glass*, *canopy*, *windscreen*, *window* -> glass; *chrome*, *mirror*, *gold*, *silver*, *copper*, *brass*, *bronze*
   SIDECARS  <id>.materials.json (the remodel and vehicle pipelines): per material slot, the emissive map (emissive.webp, factor
             x KHR-style strength), plus the height map for parallax and the normal map when the GLB lacks them; *_glass slots
             become sheet glass. Loaded once per model from textureDir.
   EMISSIVE  any material: emissiveTexture x emissiveFactor x emissiveStrength (viewer), the sidecar map, or the 'glow' preset;
             a model whose description names a glow but has no emissive map gets one cut from its colour map. Maps > Glow scales all.
   PARALLAX  a material with a height map always uses parallax occlusion (UV meshes directly, tri-planar otherwise); presets
             that must stay perfectly smooth (glass, mirror, chrome) switch it off. */
(() => {
  const H = window.LabHost, S = H.S; if (!H) return;
  const P = {
    asbuilt:   { label: 'As built' },
    glass:     { label: 'Glass', base: [1, 1, 1, 0.1], metal: 0, rough: 0.03, glass: [0.92, 0.97, 1], drop: true, smooth: true },
    glasstint: { label: 'Tinted glass', base: [0.32, 0.4, 0.46, 0.45], metal: 0, rough: 0.04, glass: [0.5, 0.64, 0.74], drop: true, smooth: true },
    glasssheet:{ label: 'Sheet glass (keeps colours)', alpha: 0.4, metal: 0, rough: 0.05, glass: [1, 1, 1], smooth: true },
    mirror:    { label: 'Mirror', base: [0.98, 0.98, 0.98, 1], metal: 1, rough: 0.012, drop: true, smooth: true },
    chrome:    { label: 'Chrome', base: [0.55, 0.556, 0.554, 1], metal: 1, rough: 0.05, drop: true, smooth: true },
    silver:    { label: 'Silver', base: [0.972, 0.96, 0.915, 1], metal: 1, rough: 0.16, drop: true },
    gold:      { label: 'Gold', base: [1.0, 0.766, 0.336, 1], metal: 1, rough: 0.18, drop: true },
    copper:    { label: 'Copper', base: [0.955, 0.638, 0.538, 1], metal: 1, rough: 0.22, drop: true },
    brass:     { label: 'Brass', base: [0.91, 0.778, 0.423, 1], metal: 1, rough: 0.25, drop: true },
    bronze:    { label: 'Bronze', base: [0.714, 0.428, 0.18, 1], metal: 1, rough: 0.32, drop: true },
    aluminium: { label: 'Aluminium', base: [0.913, 0.922, 0.924, 1], metal: 1, rough: 0.3, drop: true },
    steel:     { label: 'Brushed steel', base: [0.56, 0.57, 0.58, 1], metal: 1, rough: 0.38, drop: true },
    glossy:    { label: 'Reflective (keeps colours)', metalMin: 0.7, rough: 0.08 },
    plastic:   { label: 'Plastic (keeps colours)', metal: 0, rough: 0.32 },
    rubber:    { label: 'Rubber (keeps colours)', metal: 0, rough: 0.95 },
    glow:      { label: 'Glow (keeps colours)', glow: 2.2 },
  };
  const NAME_RULES = [[/glass|canopy|windscreen|window|visor|lens/i, 'glass'], [/chrome/i, 'chrome'], [/mirror/i, 'mirror'], [/\bgold/i, 'gold'],
    [/silver/i, 'silver'], [/copper/i, 'copper'], [/brass/i, 'brass'], [/bronze/i, 'bronze']];
  const SIDECARS = new Set(['v001_ironwarden','v002_ridgeback','v003_steelhound','v017_thunderhawk','v031_falconfline','v032_razorstrike','v033_nightglidebomber','v034_titanheavybomber','v035_hogbackattack','v036_skylancevtol','v037_phantomwraith','v038_mirageinterceptor','v039_stormcrownaval','v040_warhawktwinboom','v041_silverarrow','v042_vanguardtiltrotor','v043_cobragunshipjet','v044_aurorahypersonic','v045_wasplightstrike','v046_starling','v047_voidneedle','v048_crabskirmisher','v049_pylonwasp','v050_marauderbrute','v052_crystaldart','v053_bomberhammer','v054_scoutpebble','v055_deltashrike','v056_twinhullcobra','v057_gravitylancer','v058_ghostraptor','v059_saberwing','v060_hivedronefighter','v062_harborguard','v068_riverraider','v070_tugmaster','v085_dominionbattlecruiser','v086_arkofhelios','v087_hammerheaddreadnought','v088_shardcarrier','v089_biomechhiveship','v090_spearoforion','v091_titanfortressship','v092_crimsoncorsaircruiser','v093_aegiscommandship','v094_obsidiandagger','v095_leviathanfreighter','v096_crystalcathedral','v097_ironcladharbinger','v098_solarlancecruiser','v099_gargantuasiegeship','v100_wraithship','w100_pioneerlonggun','w14_rangerar9','w15_breacher12','w16_longwatch','w17_hornetsmg','w18_anvilcannon','w19_hammerfall','w20_sentry45','w21_marauderdmr','w22_rivetgun','w23_grenadiergl','w24_vanguardcarbine','w25_ironcladautoshotgun','w29_arcpulse','w32_photonpistol','w63_riotpump','w66_drumsweeper','w69_leverhunter','w70_salvagescattergun','w76_vulcancompact','w77_pintleheavymg','w78_tripodgatling','w79_scrapchaingun','w80_supportsquadgun','w81_bunkerbusterhmg','w82_riotrotary','w84_courierpdw','w85_mobdrumsmg','w86_ravensuppressedsmg','w87_dustersmg','w88_hawkeyemicrosmg','w89_urbancobrapdw','w90_fieldmastertrenchsmg','w91_sentinelbattlerifle','w93_tankhunteratlauncher','w94_pyreflamethrower','w97_boomstickdmr','w98_hexpumplauncher','w99_hunterlongshot']);
  const mats = m => { const s = new Set(); for (const ps of m.meshes) for (const p of ps) if (p.mat) s.add(p.mat); return [...s]; };
  const KEYS = ['base', 'metal', 'rough', 'tBase', 'tNormal', 'normalScale', 'tHeight', 'pxDepth', 'tEmis', 'emissive', 'glass', 'alphaMode', 'doubleSided'];
  const snap = mat => { if (!mat._orig) { mat._orig = {}; for (const k of KEYS) mat._orig[k] = Array.isArray(mat[k]) ? [...mat[k]] : mat[k]; } };
  function apply(mat, key) {
    snap(mat); const o = mat._orig; for (const k of KEYS) mat[k] = Array.isArray(o[k]) ? [...o[k]] : o[k];
    mat.preset = key = P[key] ? key : 'asbuilt'; const p = P[key]; if (key === 'asbuilt') return;
    if (p.base) mat.base = [...p.base]; if (p.drop) mat.tBase = null; if (p.alpha !== undefined) mat.base = [...mat.base.slice(0, 3), p.alpha];
    if (p.metal !== undefined) mat.metal = p.metal; if (p.metalMin !== undefined) mat.metal = Math.max(mat.metal, p.metalMin); if (p.rough !== undefined) mat.rough = p.rough;
    if (p.glass) { mat.glass = { tint: p.glass }; mat.alphaMode = 'BLEND'; mat.doubleSided = true; } else if (o.glass) { mat.glass = null; mat.alphaMode = o.alphaMode === 'BLEND' ? 'OPAQUE' : o.alphaMode; }
    if (p.smooth) { mat.tHeight = null; mat.normalScale = (o.normalScale || 1) * 0.15; }
    if (p.glow) { mat.tEmis = o.tEmis || o.tBase; mat.emissive = [p.glow, p.glow, p.glow]; }
  }
  function auto(m) {
    const e = m.entry || {}, pick = (S.matSel && S.matSel[e.id]) || {};
    for (const mat of mats(m)) {
      let k = pick[mat.name] || (e.mats && e.mats[mat.name]);
      const x = mat.extras || {};
      if (!k && x.preset) k = x.preset;
      if (!k && x.reflect) k = String(x.reflect.type || x.reflect).toLowerCase() === 'mirror' ? 'mirror' : 'chrome';
      if (!k && mat._sideGlass) k = 'glasssheet';
      if (!k && !mat.glass && !mat.photo) for (const [re, kk] of NAME_RULES) if (re.test(mat.name)) { k = kk === 'glass' && mat.tBase ? 'glasssheet' : kk; break; }
      apply(mat, k || 'asbuilt');
    }
  }
  const texCache = new Map(), shared = new Set();      // sidecar textures are shared by URL and kept; the viewer frees the rest of a model's textures
  async function tex(url, srgb) {
    if (!texCache.has(url)) texCache.set(url, fetch(url).then(r => r.ok ? r.blob() : null).then(b => b ? createImageBitmap(b) : null).then(b => { if (!b) return null; const t = texFromImage(b, srgb, null); b.close && b.close(); shared.add(t); return t; }).catch(() => null));
    return texCache.get(url);
  }
  async function sidecar(m) {
    const e = m.entry; if (!e || m._side || !(SIDECARS.has(e.id) || e.sidecar)) return; m._side = 1;
    let j; try { const r = await fetch(e.id + '.materials.json'); if (!r.ok) return; j = await r.json(); } catch (err) { return; }
    const dir = j.textureDir || ('textures/' + e.id + '/'), T = j.textures || {}, by = new Map(mats(m).map(x => [x.name, x]));
    const dflt = ((j.parallax || {}).depth) || 0.003;
    for (const s of j.slots || []) {
      const mat = by.get(s.glbMaterial || s.id); if (!mat) continue; const p = s.pbr || {};
      if (mat._orig) apply(mat, 'asbuilt'); mat._orig = null;                      // the sidecar edits the as-built state
      if ((p.emissiveStrength || 0) > 0 && T.emissive) { const t = await tex(dir + T.emissive, true); if (t) { mat.tEmis = t; mat.emissive = (p.emissiveFactor || [1, 1, 1]).map(v => v * p.emissiveStrength); } }
      if (!mat.tHeight && T.height) { const t = await tex(dir + T.height, false); if (t) { const d = p.parallaxDepth || dflt; mat.tHeight = t; mat.pxDepth = Array.isArray(d) ? d : [d, d]; } }
      if (!mat.tNormal && T.normal) { const t = await tex(dir + T.normal, false); if (t) mat.tNormal = t; }
      if (/_glass$/i.test(s.id) && !mat.glass) mat._sideGlass = true;
    }
    if (S.model === m) { auto(m); list(m); }
  }
  // ---- UI: Maps > Materials (a preset per material) and Glow
  let box = null;
  function ui() {
    if (box) return box; const ml = document.getElementById('maplist'); if (!ml) return null;
    const sec = document.createElement('div'); sec.className = 'sec';
    sec.innerHTML = '<h3>Materials</h3><div id="matlist"></div><div class="row"><label for="glowk">Glow</label><input type="range" id="glowk" min="0" max="4" step="0.05" value="1"><output id="glowk-o">1.00</output></div>' +
      '<p class="note">Pick a preset for any part of the model: glass, mirror, chrome, metals, or keep its colours and change only the finish. Glow scales every emissive map.</p>';
    ml.closest('.sec').after(sec); box = sec.querySelector('#matlist');
    const g = sec.querySelector('#glowk'), go = sec.querySelector('#glowk-o'); g.oninput = () => { S.glow = +g.value; go.textContent = (+g.value).toFixed(2); };
    return box;
  }
  function list(m) {
    const b = ui(); if (!b) return; b.textContent = ''; const e = m.entry || {};
    for (const mat of mats(m)) {
      const row = document.createElement('div'); row.className = 'row';
      const lab = document.createElement('label'); lab.textContent = (mat.name || 'material').replace(/^MAT_(V?\d+)_/, '').replace(/_/g, ' '); lab.title = mat.name;
      const sel = document.createElement('select'); sel.className = 'lab-select'; sel.setAttribute('aria-label', 'Material preset for ' + lab.textContent);
      for (const [k, p] of Object.entries(P)) { const o = document.createElement('option'); o.value = k; o.textContent = p.label; sel.append(o); }
      sel.value = mat.preset || 'asbuilt';
      sel.onchange = () => { S.matSel = S.matSel || {}; (S.matSel[e.id] = S.matSel[e.id] || {})[mat.name] = sel.value; apply(mat, sel.value); };
      row.append(lab, sel); b.append(row);
    }
  }
  // ---- glow from the colour map: a model whose description names a glow but that has no emissive map anywhere gets one,
  // cut from its own colour texture (near-white texels for a white glow, bright texels of the named hue otherwise)
  const HUES = { cyan: 190, teal: 170, green: 120, lime: 90, red: 0, crimson: 350, orange: 28, amber: 40, yellow: 55, gold: 45, blue: 220, violet: 270, purple: 285, magenta: 305, pink: 330 };
  function autoGlow(m) {
    const e = m.entry || {}, ab = (e.about || '').toLowerCase(), g = ab.match(/([a-z]+(?: [a-z]+)?) glow\b/);
    if (!g || /\bno glow/.test(ab) || m._autoGlow) return; const ms = mats(m); if (ms.some(x => x.tEmis || (x.emissive || []).some(v => v > 0))) return; m._autoGlow = 1;
    let hue = null; for (const [k, h] of Object.entries(HUES)) if (g[1].includes(k)) hue = h;
    for (const mat of ms) {
      if (mat.texTile) continue;                                   // a tiling detail map is not a painted skin: nothing to cut a glow from
      const bmp = mat.tBase && H.TEXSRC.get(mat.tBase); if (!bmp) continue;
      const k = Math.min(1, 1024 / Math.max(bmp.width, bmp.height)), w = Math.round(bmp.width * k), h = Math.round(bmp.height * k);
      const cv = new OffscreenCanvas(w, h), cx = cv.getContext('2d'); cx.drawImage(bmp, 0, 0, w, h); const im = cx.getImageData(0, 0, w, h), d = im.data; let lit = 0;
      for (let i = 0; i < d.length; i += 4) {
        const r = d[i] / 255, gg = d[i + 1] / 255, b = d[i + 2] / 255, mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), sat = mx > 0 ? (mx - mn) / mx : 0;
        let on = false;
        if (hue === null) on = mx > 0.86 && sat < 0.22;
        else { let hh = mx === mn ? 0 : mx === r ? 60 * (((gg - b) / (mx - mn)) % 6) : mx === gg ? 60 * ((b - r) / (mx - mn) + 2) : 60 * ((r - gg) / (mx - mn) + 4); hh = (hh + 360) % 360;
          const dh = Math.min(Math.abs(hh - hue), 360 - Math.abs(hh - hue)); on = mx > 0.62 && sat > 0.35 && dh < 28; }
        if (!on) { d[i] = d[i + 1] = d[i + 2] = 0; } else lit++;
      }
      if (lit < w * h * 0.0005) continue; cx.putImageData(im, 0, 0);
      mat.tEmis = texFromImage(cv.transferToImageBitmap ? cv.transferToImageBitmap() : cv, true, null); mat.emissive = [1.8, 1.8, 1.8]; if (mat._orig) { mat._orig.tEmis = mat.tEmis; mat._orig.emissive = [...mat.emissive]; }
    }
  }
  H.HOOKS.model.push(m => { autoGlow(m); auto(m); list(m); sidecar(m); });
  H.materials = { PRESETS: P, apply, auto, sidecar, mats, autoGlow, shared };
})();
