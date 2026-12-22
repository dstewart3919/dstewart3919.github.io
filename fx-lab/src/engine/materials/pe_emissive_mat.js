/* =====================================================================
   Predator Engine · materials · emissive materials (materials/pe_emissive_mat.js): class EmissiveMaterials (EmMat). v181.
   Any material can give off light: its `emissive` is a colour times a strength, optionally times a map. The light is added to the surface's own colour (it
   lights itself, day or night, and is not shadowed) and is handed to the one emissive layer (renderer/pe_emissive.js), so the one bloom chain makes it glow
   without lowering the bloom threshold.
   A material's emissive, written the same way everywhere (EmMat.spec):  '#ff6020'  |  [r,g,b]  |  {color, strength, map, scale, pulse, image}
   map   'flat' (default) | 'veins' (ridged noise) | 'crystal' (facets, some cells lit) | 'lava' (cracks) | 'image' (a picture, laid on three ways by the normal)
   image a URL, an <img>/<canvas>/ImageBitmap or a WebGL texture, for map 'image' (the picture's colour multiplies the colour)
   Where it is used now:
   rocks   (rocks/ge_rocks.js)  setting Glow: rocks (None, Glowing crystal, Lava rock, Glowing veins, Custom) on a share of the rocks, picked per rock; and the rock
       mix "Glowing crystals and lava" (rock-smasher's glowing crystal, magma and lava-flow shapes, always lit)
   props   (props/ge_props.js)  sea stacks (Glow: sea stacks); while it is on, the buoys' blinking lamps feed the layer too
   ground  (terrain/shaders.js) a ground layer may carry emissive (Glow: ground): Lava on the Volcanic layer, glowing veins on the dead-flesh world's raised lines
       (found in the height map itself), or Custom: any layer or every layer, with a map from the layer's own texture (its cavities or its high points)
   the car and the boat already glow from their models' emissive maps (lamps, brake lights, the boat's glowing hardware); placed objects (GE.addObject) have glow
   API: EmMat.set(target, spec) overrides the settings for 'rocks', 'props' or 'ground:<layer name or index>' (null clears); GE.emissiveMat() reports.
   Cost: nothing while every Glow setting is None: the shaders still contain the code, but their emissive slot stays off and the ground's part is compiled out
   (shader flag GE_GEM).
   ===================================================================== */
const GE_EM_MAPS = ['flat', 'veins', 'crystal', 'lava', 'image'];
const GE_EM_ROCK = ['None (old)', 'Glowing crystal', 'Lava rock', 'Glowing veins', 'Custom'];
const GE_EM_PROP = ['None (old)', 'Glowing veins', 'Lava cracks', 'Crystal', 'Custom'];
const GE_EM_GROUND = ['None (old)', 'Lava (Volcanic ground)', 'Glowing veins (raised lines)', 'Custom'];
const GE_GEM_MAPS = ['Flat colour', 'Texture cavities', 'Texture high points', 'Raised lines (from the height map)', 'Lava cracks (noise)'];
const GE_EM_PRE = { 'Glowing crystal': { color: [.35, .8, 1], strength: 2.5, map: 'crystal', scale: 1.2, pulse: .25 }, 'Lava rock': { color: [1, .32, .06], strength: 3, map: 'lava', scale: .9, pulse: .3 },
  'Glowing veins': { color: [.9, .15, .35], strength: 2, map: 'veins', scale: 1.4, pulse: .2 }, 'Lava cracks': { color: [1, .32, .06], strength: 3, map: 'lava', scale: .35, pulse: .3 },
  'Crystal': { color: [.35, .8, 1], strength: 2, map: 'crystal', scale: .5, pulse: .2 } };
/* the object shaders' part: uEmC = colour, strength; uEmM = map, scale, pulse, time */
const GE_EM_GLSL = `uniform vec4 uEmC,uEmM; uniform sampler2D uEmMap;
  float emH3(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
  float emN3(vec3 p){ vec3 i=floor(p), f=fract(p), u=f*f*(3.-2.*f); return mix(mix(mix(emH3(i),emH3(i+vec3(1,0,0)),u.x),mix(emH3(i+vec3(0,1,0)),emH3(i+vec3(1,1,0)),u.x),u.y),mix(mix(emH3(i+vec3(0,0,1)),emH3(i+vec3(1,0,1)),u.x),mix(emH3(i+vec3(0,1,1)),emH3(i+vec3(1,1,1)),u.x),u.y),u.z); }
  vec3 geEmMatP(vec3 p,vec3 n,vec4 uEmC,vec4 uEmM){ if(uEmC.a<=0.) return vec3(0.); int k=int(uEmM.x+.5); vec3 q=p*uEmM.y, mc=vec3(1.); float m=1.;
    if(k==1){ float v=1.-abs(2.*emN3(q)-1.), v2=1.-abs(2.*emN3(q*2.3+7.)-1.); m=pow(v,10.)+.5*pow(v2,14.); }
    else if(k==2){ vec3 c=floor(q*1.5); vec3 fn=normalize(vec3(emH3(c+1.),emH3(c+2.),emH3(c+3.))-.5); m=smoothstep(.55,.9,emH3(c))*(.45+.55*pow(abs(dot(n,fn)),2.))+.08; }
    else if(k==3){ float v=1.-abs(2.*emN3(q*.6)-1.); m=pow(v,7.)*1.4+.12*smoothstep(.3,.8,emN3(q*.25)); }
    else if(k==4){ vec3 w=pow(abs(n),vec3(4.)); w/=w.x+w.y+w.z+1e-4; mc=texture(uEmMap,q.zy).rgb*w.x+texture(uEmMap,q.xz).rgb*w.y+texture(uEmMap,q.xy).rgb*w.z; }
    m*=1.+uEmM.z*.5*sin(uEmM.w*2.4+emN3(q*.35)*6.283);
    return uEmC.rgb*uEmC.a*mc*max(m,0.); }
  vec3 geEmMat(vec3 p,vec3 n){ return geEmMatP(p,n,uEmC,uEmM); }
  /* a rock's glow by the fraction it carries (rocks/ge_rocks.js): .25 rock-smasher's glowing crystal, .75 its magma and lava flow (their own looks), .5 the Glow: rocks setting */
  vec3 geEmRock(vec3 p,vec3 n,float g){ if(g<.1) return vec3(0.); if(g<.4) return geEmMatP(p,n,vec4(.35,.8,1.,2.5),vec4(2.,1.2,.25,uEmM.w)); if(g>.6) return geEmMatP(p,n,vec4(1.,.32,.06,3.),vec4(3.,.9,.3,uEmM.w)); return geEmMat(p,n); }`;
/* the ground's part: uEmL[layer] = colour x strength, map (-1 = none); uGem = on, ridge threshold, time, scale */
/* glints into the emissive layer (setting glintEm): the sea's sun glint (water/shaders.js, water/ocean_surface.js) and the sand's sparkle and wet sheen
   (terrain/shaders.js), handed over by the pass that draws them, so the bloom picks them up without a lower threshold and without a pass of their own */
const GE_GLINT_GLSL = `${GE_EMIT_GLSL} uniform float uGlintEm; vec3 ocGl=vec3(0.);
  void geGlintOut(vec3 g,vec3 Vf,float dist){ geEm((geFog(g*uExp,Vf,dist)-geFog(vec3(0.),Vf,dist))*uGlintEm,1.); }`;
const GE_TEM_GLSL = `${GE_EMIT_GLSL} uniform vec4 uEmL[${GE_NL}], uGem; uniform float uGlintEm; vec3 gEm=vec3(0.), gGl=vec3(0.); float gRdg=-1.;
  float gemH(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
  float gemN(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(gemH(i),gemH(i+vec2(1,0)),f.x),mix(gemH(i+vec2(0,1)),gemH(i+vec2(1,1)),f.x),f.y); }
  float gemRidge(vec2 uc){ if(gRdg>=0.) return gRdg; ivec2 S=textureSize(uT,0), c=ivec2(uc*vec2(S)); float h=texelFetch(uT,c,0).r, a=0.;
    for(int i=0;i<4;i++){ ivec2 o=ivec2(i==0?2:i==1?-2:0,i==2?2:i==3?-2:0); a+=texelFetch(uT,clamp(c+o,ivec2(0),S-1),0).r; } gRdg=smoothstep(uGem.y*.25,uGem.y,h-a*.25); return gRdg; }
  vec3 geTEm(int i,float hh,vec2 uc,vec3 p){ vec4 L=uEmL[i]; if(L.a<-.5) return vec3(0.); int k=int(L.a+.5); float m=1.;
    if(k==1) m=1.-smoothstep(.15,.45,hh); else if(k==2) m=smoothstep(.55,.85,hh); else if(k==3) m=gemRidge(uc);
    else if(k==4){ vec2 q=p.xz*.08*uGem.w; float v=1.-abs(2.*gemN(q)-1.); m=pow(v,7.)*1.4+.12*smoothstep(.3,.8,gemN(q*.4)); m*=1.+.15*sin(uGem.z*2.+gemN(q*.5)*6.283); }
    return L.rgb*m; }
  void geGemInit(){ geEm(vec3(0.),0.); }
  void geTEmAcc(int i,float hh,vec2 uc,vec3 p,float wq){
#ifdef GE_GEM
    gEm+=geTEm(i,hh,uc,p)*wq;
#endif
  }
  void geTEmNorm(float ws){ gEm/=max(ws,1e-4); }
  vec3 geGemAdd(float mk,vec2 uc,vec3 p,vec3 V,float dist,bool fin){
#ifdef GE_GEM
    if(mk>0.){ int id=clamp(int(texelFetch(uT,ivec2(uc*vec2(textureSize(uT,0))),0).g+.5),0,${GE_NL - 1}); gEm=mix(gEm,geTEm(id,.5,uc,p),mk); }
    vec3 e=(gEm+gGl*uGlintEm)*uExp; geEm(fin?geFog(e,V,dist)-geFog(vec3(0.),V,dist):e,1.); return gEm;
#else
    return vec3(0.);
#endif
  }`;
/* the Glow settings */
GameEngine.schema['Glow (emissive materials)'] = {
  rockEm: { v: GE_EM_ROCK[0], options: GE_EM_ROCK, label: 'Glow: rocks' }, rockEmShare: [.3, 0, 1, .01, 'Rocks that glow (share, picked per rock)'],
  propEm: { v: GE_EM_PROP[0], options: GE_EM_PROP, label: 'Glow: sea stacks (and the buoys\u2019 lamps into the bloom)' },
  groundEm: { v: GE_EM_GROUND[0], options: GE_EM_GROUND, label: 'Glow: ground' }, groundEmLayer: { v: 'Volcanic', options: ['Every layer', ...GE_MATS], label: 'Ground glow (Custom): which layer' },
  groundEmMap: { v: GE_GEM_MAPS[1], options: GE_GEM_MAPS, label: 'Ground glow (Custom): map' }, groundEmRidge: [2.5, .2, 12, .1, 'Raised lines: height above the ground round them (m) for full glow'],
  emColor: { type: 'color', v: '#ff7a2a', label: 'Custom glow: colour' }, emK: [2, 0, 10, .1, 'Custom glow: strength'], emMap: { v: 'veins', options: GE_EM_MAPS, label: 'Custom glow (rocks, stacks): map' },
  emScale: [1, .05, 8, .05, 'Custom glow: map scale'], emPulse: [0, 0, 1, .05, 'Glow: pulse'],
  glintEm: { v: false, label: 'Glints into the emissive layer: the sea\u2019s sun glint, sand sparkle and wet sheen bloom without a lower threshold (same pass)' }, glintEmK: [1, 0, 4, .05, 'Glints into the emissive layer: strength'],
  _note: 'Emissive materials: a colour times a strength (times a map) that lights the surface and feeds the one emissive layer, so the bloom picks it up. None keeps the old look.'
};
/* rock-smasher's glowing shapes as a rock mix (their rules and colours, beside the others) */
GE_ROCK_MIX['Glowing crystals and lava'] = ['glowcrystal', 'glowcrystal', 'magma', 'lavaflow', 'boulder', 'gneiss', 'slab'];
Object.assign(GE_ROCK_RULE, { glowcrystal: { h: [.05, 1], s: [0, .6], w: .7, sz: [.7, 1.5] }, magma: { h: [.02, .9], s: [.05, .6], w: .6, sz: [.7, 1.4] }, lavaflow: { h: [.05, .9], s: [0, .3], w: .5, sz: [.8, 1.4] } });
Object.assign(GE_ROCK_COL, { glowcrystal: [.16, .2, .26], magma: [.09, .07, .06], lavaflow: [.08, .06, .05] });
if (GameEngine.schema.Rocks && GameEngine.schema.Rocks.rockMix)
  GameEngine.schema.Rocks.rockMix.options = Object.keys(GE_ROCK_MIX);
const GE_EM_KIND = { glowcrystal: 'Glowing crystal', magma: 'Lava rock', lavaflow: 'Lava rock' };
class EmissiveMaterials extends PESystem {
  static key = 'emissiveMat';
  static needs = [];
  constructor() {
    super('materials.emissive', { label: 'Emissive materials: a colour x strength (x map) that lights the surface and feeds the emissive layer', file: 'materials/pe_emissive_mat.js', groups: ['Glow (emissive materials)'] });
    this.over = {};
    this.tex = new Map();
    this.white = null;
    this.on = { rocks: false, props: false, ground: false };
    this.P = null;
  }
  init(R) {
    this.R = R;
    const S = this, G = R.engine;
    GameEngine.emMat = this;
    Predator.step(this.name, 'which materials glow this frame', (dt, t, P) => {
      S.P = P;
      S.t = this.R.core.time || 0;
      S.on.rocks = S.rockMode(P) !== GE_EM_ROCK[0] || /Glowing crystals/.test(P.rockMix || '');
      S.on.props = S.propSpec(P) != null;
      S.on.ground = S.groundOn(P);
      S.on.glint = P.glintEm === true && (P.glintEmK ?? 1) > 0;
      for (const [k, on, nm] of [['rock', S.on.rocks, 'rocks'], ['prop', S.on.props, 'sea stacks'], ['terrain', S.on.ground || S.on.glint, 'ground'], ['water', S.on.glint, 'sea glint']])
        if (G.p && G.p[k]) {
          G.p[k]._em = on;
          G.p[k]._tag = nm;
        }
      if (typeof OcSurf !== 'undefined' && OcSurf.prog) {
        OcSurf.prog._em = S.on.glint;
        OcSurf.prog._tag = 'ocean glint';
      }
    }, 9); /* off: their emissive slot stays off (no cost, the old picture) */
    Predator.flag(this.name, () => (this.on.ground || this.on.glint) && typeof Emissive !== 'undefined' && Emissive.active ? 'GEM' : '');
    Predator.uniforms(this.name, 3, function () {
      return S.groundU();
    });
    R.commands.on('emissiveMat', () => this.report(), 'emissive materials: which glow, their colours');
    GE.emissiveMat = () => this.report();
  }
  /* a material's emissive in any of its forms -> {c:[r,g,b], k, map, scale, pulse, image} or null */
  spec(s) {
    if (s == null || s === false)
      return null;
    if (typeof s === 'string')
      s = { color: s };
    else if (Array.isArray(s))
      s = { color: s };
    let c = s.color ?? s.colour ?? [1, 1, 1];
    if (typeof c === 'string')
      c = hex2lin(c);
    const k = s.strength ?? s.k ?? 1;
    if (!(k > 0))
      return null;
    const map = Math.max(0, GE_EM_MAPS.indexOf(s.map || (s.image ? 'image' : 'flat')));
    return { c: c.slice(0, 3), k, map, scale: s.scale ?? 1, pulse: s.pulse ?? 0, image: s.image || null };
  }
  custom(P, map) {
    return { color: P.emColor || '#ff7a2a', strength: P.emK ?? 2, map: map || P.emMap || 'veins', scale: P.emScale ?? 1, pulse: P.emPulse ?? 0 };
  }
  rockMode(P) {
    return this.over.rocks !== undefined ? (this.over.rocks ? 'Custom' : GE_EM_ROCK[0]) : (P.rockEm || GE_EM_ROCK[0]);
  }
  rockSpec(P, kind) {
    const o = this.over.rocks;
    if (o)
      return this.spec(o);
    const m = kind && GE_EM_KIND[kind] ? GE_EM_KIND[kind] : P.rockEm;
    if (!m || m === GE_EM_ROCK[0])
      return null;
    return this.spec(m === 'Custom' ? this.custom(P) : GE_EM_PRE[m]);
  }
  propSpec(P) {
    const o = this.over.props;
    if (o !== undefined)
      return this.spec(o);
    const m = P.propEm || GE_EM_PROP[0];
    if (m === GE_EM_PROP[0])
      return null;
    return this.spec(m === 'Custom' ? this.custom(P) : GE_EM_PRE[m]);
  }
  /* rocks: does this rock glow (called by rocks/ge_rocks.js as each rock is placed). A glowing kind always does; otherwise a share of the rocks, by a hash of its place */
  rockGlow(rec, P) {
    let g = 0;
    if (rec.kind === 'glowcrystal')
      g = .25;
    else if (GE_EM_KIND[rec.kind])
      g = .75;
    else if (this.rockMode(P) !== GE_EM_ROCK[0] && gpHash3(rec.x * 7.1, rec.z * 7.3, 41) < (P.rockEmShare ?? .3))
      g = .5;
    if (g)
      rec.col[3] = 1 + g;
    return g;
  } /* the fraction rides on the colour's alpha (kind index + fraction), so the merged mesh needs no new attribute */
  rockSig(P) {
    return [this.rockMode(P), P.rockEmShare].join();
  }
  /* the object shaders' uniforms for a target ('rocks', 'props'); kind: a rock kind whose own glow wins */
  u(target, P, kind) {
    P = P || this.P || {};
    const s = target === 'rocks' ? this.rockSpec(P, kind) : target === 'props' ? this.propSpec(P) : null;
    if (!s)
      return { uEmC: [0, 0, 0, 0], uEmM: [0, 1, 0, this.t || 0], uEmMap: { tex: this.whiteTex() } };
    return { uEmC: [...s.c, s.k], uEmM: [s.map, s.scale, s.pulse, this.t || 0], uEmMap: { tex: s.map === 4 ? this.image(s.image) : this.whiteTex() } };
  }
  /* ground: one entry per layer */
  groundMode(P) {
    return P.groundEm || GE_EM_GROUND[0];
  }
  groundOn(P) {
    return this.groundMode(P) !== GE_EM_GROUND[0] || Object.keys(this.over).some(k => k.startsWith('ground:') && this.over[k]);
  }
  groundU() {
    const P = this.P, gk = P && this.on.glint ? (P.glintEmK ?? 1) : 0;
    if (!P || !this.on.ground)
      return { uGem: [0, 1, 0, 1], uGlintEm: gk, uEmL: { v4: this.noneL || (this.noneL = new Float32Array(GE_NL * 4).map((v, i) => i % 4 === 3 ? -1 : 0)) } };
    const A = new Float32Array(GE_NL * 4).fill(0);
    for (let i = 0; i < GE_NL; i++)
      A[i * 4 + 3] = -1;
    const put = (i, s, map) => {
      if (i < 0 || i >= GE_NL || !s)
        return;
      A[i * 4] = s.c[0] * s.k;
      A[i * 4 + 1] = s.c[1] * s.k;
      A[i * 4 + 2] = s.c[2] * s.k;
      A[i * 4 + 3] = map;
    };
    const m = this.groundMode(P), vol = GE_MATS.findIndex(n => /^Volcanic/.test(n));
    let ridge = P.groundEmRidge ?? 2.5, scale = 1;
    if (m === GE_EM_GROUND[1])
      put(vol, this.spec({ color: [1, .3, .05], strength: 3.5 }), 4);
    else if (m === GE_EM_GROUND[2]) {
      const s = this.spec({ color: [.95, .12, .3], strength: 2.2 });
      for (let i = 0; i < GE_NL; i++)
        put(i, s, 3);
    }
    else if (m === 'Custom') {
      const s = this.spec(this.custom(P)), map = Math.max(0, GE_GEM_MAPS.indexOf(P.groundEmMap));
      scale = P.emScale ?? 1;
      if (P.groundEmLayer === 'Every layer' || !P.groundEmLayer)
        for (let i = 0; i < GE_NL; i++)
          put(i, s, map);
      else
        put(GE_MATS.indexOf(P.groundEmLayer), s, map);
    }
    for (const k in this.over) {
      if (!k.startsWith('ground:'))
        continue;
      const id = k.slice(7), i = /^\d+$/.test(id) ? +id : GE_MATS.findIndex(n => n.toLowerCase().startsWith(id.toLowerCase()));
      const o = this.over[k];
      if (o === null) {
        if (i >= 0)
          A[i * 4 + 3] = -1;
        continue;
      }
      const s = this.spec(o);
      const mp = o.map && GE_GEM_MAPS.findIndex(x => x.toLowerCase().startsWith(String(o.map).toLowerCase()));
      put(i, s, mp >= 0 ? mp : 0);
    }
    return { uEmL: { v4: A }, uGem: [1, ridge, this.t || 0, scale], uGlintEm: gk };
  }
  set(target, spec) {
    if (spec === undefined)
      delete this.over[target];
    else
      this.over[target] = spec;
    if (target === 'rocks' && typeof Rocks !== 'undefined')
      Rocks.sig = '';
    return this.report();
  }
  whiteTex() {
    if (this.white)
      return this.white;
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
    return this.white = t;
  }
  /* a picture for map 'image': a URL (loaded once), an image/canvas/bitmap, or a texture as it is */
  image(src) {
    if (!src)
      return this.whiteTex();
    if (src instanceof WebGLTexture)
      return src;
    let e = this.tex.get(src);
    if (e)
      return e.t || this.whiteTex();
    e = { t: null };
    this.tex.set(src, e);
    const up = img => {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
      e.t = t;
    };
    if (typeof src === 'string') {
      const im = new Image();
      im.crossOrigin = 'anonymous';
      im.onload = () => up(im);
      im.onerror = () => {
        if (typeof PELog !== 'undefined')
          PELog.add('emissive map', 'could not load ' + String(src).slice(0, 120));
      };
      im.src = src;
    }
    else
      up(src);
    return this.whiteTex();
  }
  report() {
    const P = this.P || {};
    return { rocks: this.on.rocks ? this.rockMode(P) + (/Glowing crystals/.test(P.rockMix || '') ? ' + glowing rock mix' : '') : 'off', glowingRocks: typeof Rocks !== 'undefined' ? Rocks.list.filter(r => r.glow && !r.smashed).length : 0,
      props: this.on.props ? (P.propEm || 'set') : 'off', ground: this.on.ground ? this.groundMode(P) : 'off', glints: this.on.glint ? 'into the emissive layer' : 'off', overrides: Object.keys(this.over) };
  }
  line() {
    const r = this.report();
    return `emissive materials: rocks ${r.rocks} (${r.glowingRocks} glowing) · sea stacks ${r.props} · ground ${r.ground} · glints ${r.glints}`;
  }
}
