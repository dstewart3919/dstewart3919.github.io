/* Predator Engine · the core: shader programs, feature flags and the shared shader code (core/core_shaders.js, split out of core/core.js in v136; the build joins the files in manifest order, so the code runs exactly as before) */
let GE_VF = '';
const GE_NOCACHE = { uMode: 1 };
/* v174: every engine fragment shader gets a hidden switch for the overdraw view (renderer/pe_overdraw.js): with uGE_OD set, the shader runs as it is (discards
   included) and then writes one count instead of its colour. A uniform branch at the very end: free when off. */
function geODWrap(fs) {
  if (typeof fs !== 'string' || fs.includes('uGE_OD') || !/void\s+main\s*\(\s*\)/.test(fs))
    return fs;
  const m = fs.match(/layout\s*\(\s*location\s*=\s*0\s*\)\s*out\s+(?:(?:highp|mediump|lowp)\s+)?vec4\s+(\w+)/) || fs.match(/\bout\s+(?:(?:highp|mediump|lowp)\s+)?vec4\s+(\w+)\s*;/);
  if (!m)
    return fs;
  return fs.replace(/void\s+main\s*\(\s*\)/, 'void main_od()') + `\nuniform float uGE_OD;\nvoid main(){ main_od(); if(uGE_OD>.5) ${m[1]}=vec4(1./255.); }`;
}
function geProgram(fs, vs) {
  fs = geODWrap(fs);
  const P = vs === undefined ? program(fs) : program(fs, vs);
  P._src = [fs, vs === undefined ? VS : vs];
  P.cache = { '': { p: P.p, u: P.u } };
  P.vf = '';
  return P;
}
/* a program's variant key keeps only the flags its own source mentions, so turning a feature on recompiles just the programs that use it */
/* v175: half precision per system (settings halfGround, halfPlants, halfWater, halfPost; clouds are in sky/render.js): a program whose tag is in an enabled group
   gets its own variant with mediump floats. Off by default; positions far from the origin lose detail in 16 bits, so it is an option to try on a phone. */
const GE_HALF_GROUPS = { terrain: 'halfGround', tDepth: 'halfGround', road: 'halfGround', plant: 'halfPlants', pSprite: 'halfPlants', water: 'halfWater', final: 'halfPost' };
let GE_HALF = {};
function geHalfSrc(fs) {
  return fs.replace('precision highp float;', 'precision mediump float;').replace(/\buniform\s+(float|vec2|vec3|vec4|mat2|mat3|mat4)\b/g, 'uniform highp $1');
} /* the math in 16 bits; uniforms stay 32 (they must match the vertex shader's) */
function geHalfOn(P) {
  const g = P._tag && GE_HALF_GROUPS[P._tag];
  return !!(g && GE_HALF[g]);
}
function geVFKey(P) {
  if (P._vfIn !== GE_VF) {
    if (!P._fl) {
      P._fl = new Set();
      for (const m of (P._src[0] + '\n' + (P._src[1] || '')).matchAll(/\bGE_([A-Z][A-Z0-9_]*)\b/g))
        P._fl.add(m[1]);
    }
    P._vfIn = GE_VF;
    P._vfK = GE_VF.split(',').filter(f => f && P._fl.has(f)).sort().join(',');
  }
  return P._vfK;
}
/* v197: a sampler nobody has set yet reads unit 0. When an array or cube sampler and a plain one both sit there, the browser refuses the draw ("two textures of different
   types use the same sampler location"). So a program's array, cube, 3D and shadow samplers start on units of their own, past those textures are bound to; the first real binding moves them. */
function gePark(p, all) {
  const flat = [];
  let mixed = false;
  if (gl.getParameter(gl.MAX_COMBINED_TEXTURE_IMAGE_UNITS) >= 32)
    for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) {
      const f = gl.getActiveUniform(p, i), t = f.type, n = t === gl.SAMPLER_2D_ARRAY ? 28 : t === gl.SAMPLER_CUBE ? 29 : t === gl.SAMPLER_3D ? 30 : t === gl.SAMPLER_2D_SHADOW || t === gl.SAMPLER_2D_ARRAY_SHADOW ? 31 : 0;
      if (n && f.size === 1) {
        const l = gl.getUniformLocation(p, f.name);
        mixed = true;
        if (gl.getUniform(p, l) === 0)
          gl.uniform1i(l, n);
      }
      else if (all && t === gl.SAMPLER_2D && f.size === 1)
        flat.push(f.name);
    }
  if (mixed)
    for (const k of flat) { /* and the plain ones, which geUse sets as it binds them: one left out (no leaf texture on a blade of grass) must not sit on the shadow map's unit */
      const l = gl.getUniformLocation(p, k);
      if (gl.getUniform(p, l) === 0)
        gl.uniform1i(l, 27);
    }
  return {};
}
/* build one variant of a program. A phone allows 16 textures in a pixel shader; a variant over that does not link there. v198: then the features that only save time or
   can be missed go one at a time (GE_SPARE), so what is seen stays, where before the whole variant fell back to the plain shader: that is why the sea floor had no
   caustics on phones. gl.texLimit can be set lower to try a phone's limit on a computer. */
const GE_OVER = new Set();
const GE_SPARE = ['NZTEX', 'PRINTS', 'EMIT', 'FIELD', 'FFTSEA'];
function geVariant(P, K) {
  const half = K.endsWith('|HALF'), fl = K.replace('|HALF', '').split(',').filter(Boolean), gone = [], cap = gl.texLimit || gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS);
  let err = null;
  for (;;) {
    const d = fl.filter(f => !gone.includes(f)).map(f => '#define GE_' + f + '\n').join(''), ins = s => /^#version[^\n]*\n/.test(s) ? s.replace(/^(#version[^\n]*\n)/, '$1' + d) : s;
    try {
      const q = program(half ? geHalfSrc(ins(P._src[0])) : ins(P._src[0]), ins(P._src[1])), n = geTexCount(q.p) - (P._vsOnly || 0);
      if (n > cap) {
        gl.deleteProgram(q.p);
        throw new Error(n + ' textures, this device allows ' + cap);
      }
      if (n > 16 && !GE_OVER.has(P) && Predator.R.log) { /* fine here, but a phone would have to leave something out: say so while testing */
        GE_OVER.add(P);
        Predator.R.log.add('shader', (P._tag || 'a shader') + ' [' + K + '] reads ' + n + ' textures; phones allow 16');
      }
      Predator.glForget(q); /* the variant belongs to P, whoever draws with it first */
      if (gone.length && Predator.R.log)
        console.info('shader', P._tag || '', 'without', gone.join(', '), err);
      return { p: q.p, u: q.u, gone };
    }
    catch (e) {
      err = String(e && e.message || e);
      const f = GE_SPARE.find(s => fl.includes(s) && !gone.includes(s));
      if (f) {
        gone.push(f);
        continue;
      }
      console.warn('shader variant', K, e);
      if (Predator.R.log)
        Predator.R.log.add('shader variant', '[' + (K || 'none') + '] ' + err.slice(0, 400));
      return P.cache[''];
    }
  }
}
/* a program that need not be there at once: built in the background, never in the middle of a frame. Draw with it only when geReady(P) says so (it asks for what is missing). */
function geProgramLater(fs, vs, tag) {
  const P = { p: null, u: {}, _src: [geODWrap(fs), vs === undefined ? VS : vs], cache: {}, vf: undefined, _tag: tag, later: true }, W = Predator.R && Predator.R.prewarm;
  if (W)
    W.progs.push(P);
  return P;
}
function geReady(P) {
  if (!P.later)
    return true;
  const K = geVFKey(P) + (geHalfOn(P) ? '|HALF' : ''), W = Predator.R && Predator.R.prewarm;
  if (P.cache[K] || (P.vf !== undefined && W && W.stands(P.vf, K)))
    return true;
  if (!W || !W.want(P, K)) { /* no way to build it aside, or it failed there: here and now, with what can be spared left out */
    P.cache[K] = geVariant(P, K);
    return !!P.cache[K];
  }
  return false;
}
function geTexCount(p) {
  let n = 0;
  for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) {
    const f = gl.getActiveUniform(p, i), t = f.type;
    if (t === gl.SAMPLER_2D || t === gl.SAMPLER_CUBE || t === gl.SAMPLER_3D || t === gl.SAMPLER_2D_SHADOW || t === gl.SAMPLER_2D_ARRAY || t === gl.SAMPLER_2D_ARRAY_SHADOW || t === gl.INT_SAMPLER_2D || t === gl.UNSIGNED_INT_SAMPLER_2D)
      n += f.size;
  }
  return n;
}
/* v214: a texture's place (unit) goes with its name, the same in every shader as far as they fit: most then sit where they are from one shader to the next. Left out: the places other code
   binds by hand (0 to 2, 11 to 15, 23 to 26) and where gePark leaves samplers (27 to 31). On when geUse.slots is set (renderer/pe_less_work.js) */
const GE_TEXPLACE = { home: new Map(), pool: [22, 21, 20, 19, 18, 17, 16, 10, 9, 8, 7, 6, 5, 4, 3], more: [2, 1, 0, 15, 23, 26, 25] };
function geTexPlace(L, k) {
  const G = GE_TEXPLACE, S = L.__s || (L.__s = {}), used = new Set(Object.values(S));
  let u = G.home.get(k);
  if (u === undefined)
    G.home.set(k, u = G.pool[G.home.size % G.pool.length]);
  if (used.has(u))
    u = G.pool.find(q => !used.has(q)) ?? G.more.find(q => !used.has(q)) ?? 0;
  return S[k] = u;
}
function geUse(P, uni) {
  if (typeof GE_EMHOOK === 'function')
    GE_EMHOOK(P); /* v180: the emissive layer turns its slot on for glowing programs only (renderer/pe_emissive.js) */
  if (P._src) {
    const K = geVFKey(P) + (geHalfOn(P) ? '|HALF' : '');
    if (P.vf !== K) {
      let v = P.cache[K];
      const W = Predator.R && Predator.R.prewarm; /* v199: no copy is built in the middle of a frame if the one in use can stand in for it (renderer/pe_prewarm.js) */
      if (!(W && W.hold(P, K, v))) {
        if (!v)
          v = P.cache[K] = geVariant(P, K);
        P.p = v.p;
        P.u = v.u;
        P.vf = K;
      }
    }
  }
  gl.useProgram(P.p);
  const L = P.u, C = L.__c || (L.__c = gePark(P.p, true));
  let unit = 0;
  for (const k in uni) {
    const loc = L[k];
    if (loc == null || k === '__c')
      continue;
    const v = uni[k];
    if (v && v.tex) {
      if (geUse.slots)
        unit = (L.__s && L.__s[k]) ?? geTexPlace(L, k);
      else if (unit === 13)
        unit = 15; /* 13 and 14 are bound by hand (the ground's material arrays) */
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(v.arr ? gl.TEXTURE_2D_ARRAY : v.d3 ? gl.TEXTURE_3D : gl.TEXTURE_2D, v.tex);
      if (C[k] !== unit) {
        gl.uniform1i(loc, unit);
        C[k] = unit;
      }
      unit++;
      continue;
    }
    if (typeof v === 'number') {
      if (C[k] !== v || GE_NOCACHE[k]) {
        gl.uniform1f(loc, v);
        C[k] = v;
      }
      continue;
    }
    if (v && v.i !== undefined) {
      if (C[k] !== v.i || GE_NOCACHE[k]) {
        gl.uniform1i(loc, v.i);
        C[k] = v.i;
      }
      continue;
    }
    if (v && v.u4) {
      gl.uniform4uiv(loc, v.u4);
      continue;
    } /* uvec4 arrays (bit masks): small, set every time */
    const a = v && v.v4 ? v.v4 : v;
    if (!a || a.length === undefined)
      continue;
    let c = C[k], same = !!c && c.length === a.length && !GE_NOCACHE[k];
    if (same)
      for (let i = 0; i < a.length; i++)
        if (c[i] !== a[i]) {
          same = false;
          break;
        }
    if (same)
      continue;
    if (!c || c.length !== a.length)
      c = C[k] = new Float32Array(a.length);
    c.set(a);
    if (v.v4 || a.length === 4)
      gl.uniform4fv(loc, a);
    else if (a.length === 2)
      gl.uniform2fv(loc, a);
    else if (a.length === 3)
      gl.uniform3fv(loc, a);
    else if (a.length === 16)
      gl.uniformMatrix4fv(loc, false, a);
  } /* the same shapes use() accepts */
  return P;
}
const GE_HEAD = `#version 300 es
  precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DShadow; precision highp samplerCube; precision highp sampler2DArray;
  ${NOISE}`;
const GE_BEND = `
  uniform float uBendR;
  /* The world lies on a planet of radius uBendR. A point given in flat map coordinates (x, height, z) is placed on the sphere at the same ground distance from the island's
     centre (the map is an azimuthal-equidistant chart of the planet). Only gl_Position is bent: shading, shadows and every map lookup stay in map coordinates. 0 = flat. */
  vec3 geBend(vec3 p){ if(uBendR<=0.) return p; float s=length(p.xz); if(s<1e-4) return p; float th=s/uBendR, hf=sin(th*.5), k=(uBendR+p.y)*sin(th)/s; return vec3(p.x*k,p.y*cos(th)-2.*uBendR*hf*hf,p.z*k); }`;
const GE_FLARES = ['Off', 'Cinematic (ghosts and halo)', 'Anamorphic streak', 'Starburst', 'Soft glare', 'Lens chain (from Lens Flare)', 'Hexagon aperture ghosts', 'Dirty lens', 'Sci-fi blue streak'];
/* the terrain's value noise read from a small 3D texture instead of worked out from hashes: one filtered read with the interpolation curve applied to the
   coordinate first (after Inigo Quilez), so it stays as smooth as the lib's noise() and fbm(). The ground shader calls noise about 35 times a pixel: on a GPU a filtered read
   is far cheaper than eight hashes. A software renderer (SwiftShader) is the other way round, so 'Auto' keeps the computed noise there (GE_NZTEX off). */
const GE_NOISE_T = `
#ifdef GE_NZTEX
uniform highp sampler3D uNz;
float noiseT(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return textureLod(uNz,(i+f+.5)*.015625,0.).r; }
float fbmT(vec3 p,int oc){ float a=.5,s=0.; for(int i=0;i<8;i++){ if(i>=oc)break; s+=a*noiseT(p); p=p*2.03+vec3(1.7,9.2,3.1); a*=.5; } return s; }
#define noise(x) noiseT(x)
#define fbm(p,o) fbmT(p,o)
#endif
`;
const GE_GRID = `
  uniform int uN,uStride; uniform float uS,uFar; uniform uvec4 uBL[16];
  /* grid point from gl_VertexID. It is drawn through an index buffer, so each point is shaded once instead of once per triangle corner. The grid is cut into 16 x 16
     buckets and its points are numbered bucket by bucket, so any run of buckets is one contiguous range of indices: only the buckets in view (or, for water, the ones
     that hold water) are sent. uStride = this draw's spacing in cells. Terrain detail levels: uBL holds each bucket's level (log2 of its spacing). A point on the edge
     next to a coarser bucket that the coarser bucket does not have is folded onto the nearest point it does have (same texel, so the same position bit for bit): the two
     edges are then the same segments, with no T-junctions, so no cracks and no sparkling pixels along them. The outer ring of points is pushed far out as a skirt
     (sea / plain to the horizon). geT stays 0: kept so callers can blend between two points if a mesh ever needs it. */
  ivec2 geC1; float geT;
  int geLv(int b){ return int((uBL[b>>4][(b>>2)&3]>>(8u*uint(b&3)))&255u); }
  ivec2 geCell(out bool edge){ int CS=16/uStride, V=CS+1, b=gl_VertexID/(V*V), l=gl_VertexID-b*V*V; ivec2 bc=ivec2(b%16,b/16), lc=ivec2(l%V,l/V), g=bc*16+lc*uStride;
    edge=g.x==0||g.y==0||g.x==256||g.y==256; geT=0.; geC1=ivec2(0); bool ex=lc.x==0||lc.x==CS, ez=lc.y==0||lc.y==CS;
    if(ex!=ez){ int nb=ex?(lc.x==0?(bc.x>0?b-1:-1):(bc.x<15?b+1:-1)):(lc.y==0?(bc.y>0?b-16:-1):(bc.y<15?b+16:-1));
      if(nb>=0){ int ns=1<<geLv(nb); if(ns>uStride){ int z=ex?g.y:g.x, z0=z/ns*ns, zz=(z-z0)*2<=ns?z0:z0+ns; if(ex) g.y=zz; else g.x=zz; } } }
    return min(g,ivec2(uN-1)); }
  vec2 geXZ(ivec2 c,bool edge){ vec2 p=((vec2(c)+.5)/float(uN)-.5)*uS; return edge?p*uFar:p; }`;
const GE_SEAS = ['Engine sea (analytic waves)', 'FFT ocean (sea state)'];
const GE_POM = ['Auto (the quality tier decides)', 'Occlusion (near)', 'Offset (one step)'], GE_NZ = ['Auto', 'Texture (fast on GPUs)', 'Computed (fast on software renderers)'];
const GE_PRINT_RES = ['Phone (512 px over 12 m)', 'Normal (1024 px over 16 m)', 'High (2048 px over 24 m)']; /* footprint map size and reach (ge_prints.js) */ /* the sea model (sea_fft.js has the FFT ocean) */
/* Sunlight focused by the waves onto a point a given depth below the surface, for red, green and blue (the sea demo's caustics). A ray entering the water at surface point x
   lands s * slope(x) to the side, so the light through a patch of surface is squeezed or spread by the determinant of 1 + s * (the surface's second derivatives), and
   bright lines form where that nears zero. Only waves long enough to still be focusing at this depth draw the pattern: the mip levels do that filtering, which is why
   the cells are hand-sized in the shallows and metres across on a deep bed. Needs uFG and uFL declared first (layers 1, 2 = slopes, 3, 4 = their second derivatives,
   written by the wave simulation, water/sea_fft.js); sy = the height of the refracted sun direction. */
/* The sea demo's anime look (Ocean group, "anime"): flat bands of light, hard glints, ink outlines. uAnime fades 0 -> 1 over 0.4 s (water/ocean_surface.js).
   geCelWhite = the light a white, matt surface facing up sends back (what the bands are measured against; this engine's sun colour is already divided by pi);
   geCelBands keeps a colour's hue and snaps its brightness to a few flat steps, even to the eye, with a thin soft edge between them (the demo's celBands). */
const GE_CEL = `
  uniform float uAnime;
  vec3 geCelWhite(vec3 sunC,vec3 amb,vec3 L){ return sunC*(max(L.y,0.)*.75+.1)+amb*.95; }
  vec3 geCelBands(vec3 c,float ref,float steps){ float l=max(max(c.r,c.g),max(c.b,1e-6)), x=sqrt(min(l/ref,4.))*steps, f=fract(x), q=(floor(x)+smoothstep(.4,.6,f))/steps; q=max(q,.45/steps); return c*(q*q*ref/l); }`;
const GE_CAUS = `
#if defined(GE_FIELD)&&!defined(GE_FFTSEA)
  uniform highp sampler2DArray uFG; uniform vec4 uFL,uFSV;   /* the shared wave field without the FFT ocean (water/water_field_shared.js) */
#endif
#if defined(GE_FFTSEA)||defined(GE_FIELD)
  uniform vec4 uFCP;
  vec3 geCaus(vec2 sp,float depth,float sy){ float s=.25*depth/max(sy,.2), lk=log2(uFCP.w/(s*uFCP.x)), l1=max(uFCP.y-lk,0.), l2=max(uFCP.z-lk,0.); bool fine=l2<5.5;
    vec2 g=textureLod(uFG,vec3(sp/uFL.y,1.),l1).xy; if(fine) g+=textureLod(uFG,vec3(sp/uFL.z,2.),l2).xy; vec2 x=sp-s*g;
    vec3 H=textureLod(uFG,vec3(x/uFL.y,3.),l1).xyz; if(fine) H+=textureLod(uFG,vec3(x/uFL.z,4.),l2).xyz;
    vec3 sc=s*vec3(.9,1.,1.12), det=(1.+sc*H.x)*(1.+sc*H.y)-sc*sc*H.z*H.z, I=1./max(abs(det),vec3(.1)); return mix(vec3(1.),I*.8,exp(-depth*.018)); }
#endif`;
const GE_WAVES = `
  uniform float uWaveH,uWaveL,uWind;
#ifdef GE_FFTSEA
  /* the FFT ocean (sea_fft.js): three cascades of displacement (xyz) and foam in uFD, slopes in uFG; uFL = tile sizes and N; uFSV = slope variance per cascade and Hs */
  uniform highp sampler2DArray uFD,uFG; uniform vec4 uFL,uFSV;
  vec3 geFD(vec2 x,vec3 lod){ return textureLod(uFD,vec3(x/uFL.x,0.),lod.x).xyz+textureLod(uFD,vec3(x/uFL.y,1.),lod.y).xyz+textureLod(uFD,vec3(x/uFL.z,2.),lod.z).xyz; }
  /* the sea height above a point: undo the sideways part of the displacement first (three fixed-point steps), as the example's waterHeight does */
  float geFH(vec2 x){ vec2 u=x; for(int i=0;i<3;i++){ vec3 d=textureLod(uFD,vec3(u/uFL.x,0.),0.).xyz+textureLod(uFD,vec3(u/uFL.y,1.),0.).xyz; u=x-d.xz; } return geFD(u,vec3(0.)).y; }
  /* p is the undisplaced position; g = the slope of the displaced surface, crest = foam cover (0..1) */
  float geWave(vec2 p,float t,out vec2 g,out float crest){ vec4 ds=texture(uFG,vec3(p/uFL.x,0.))+texture(uFG,vec3(p/uFL.y,1.))+texture(uFG,vec3(p/uFL.z,2.)); g=ds.xy/max(vec2(1.)+ds.zw,vec2(.2));
    vec4 a=texture(uFD,vec3(p/uFL.x,0.)), b=texture(uFD,vec3(p/uFL.y,1.)), c=texture(uFD,vec3(p/uFL.z,2.)); crest=clamp(.8*a.w+.5*b.w+.2*c.w,0.,1.); return a.y+b.y+c.y; }
#else
  /* wind sea: 7 peaked waves spread ±54° round the wind; crest = how close the big waves are to breaking here */
  float geWave(vec2 p,float t,out vec2 g,out float crest){ float h=0., a=uWaveH, L=uWaveL, an=0.; g=vec2(0.); crest=0.;
    for(int i=0;i<7;i++){ float ang=uWind+(fract(float(i)*.618)-.5)*1.9; vec2 d=vec2(cos(ang),sin(ang)); float k=6.2832/L, ph=dot(d,p)*k-sqrt(9.8*k)*t+float(i)*2.4, sn=.5+.5*sin(ph), sp=pow(sn,1.7);
      h+=a*(2.*sp-1.); g+=d*a*k*1.7*pow(sn,.7)*cos(ph); if(i<4){ crest+=a*sp*sp*sp; an+=a; } a*=.72; L*=.63; }
    crest/=max(an,1e-4); return h; }
#endif
`;
/* the FFT ocean's sun on the water (from sea-state-ocean): GGX, its roughness from the slope variance the mesh cannot show at this pixel's footprint, so the glitter path
   stays sharp up close and widens with distance. Fragment shaders only (it reads derivatives); q = the undisplaced position, L and sunC = the sun's direction and colour */
const GE_SEASUN = `
#ifdef GE_FFTSEA
  vec3 geSeaSun(vec3 n,vec3 V,vec2 q,vec3 L,vec3 sunC){ vec3 v=-V, H=normalize(L+v); float NdV=max(dot(n,v),.03), NdL=max(dot(n,L),0.), NdH=max(dot(n,H),0.), VdH=max(dot(v,H),0.);
    vec2 u0=q/uFL.x; float l0=log2(max(max(length(dFdx(u0)),length(dFdy(u0)))*uFL.w,1e-6)), var=uFSV.x*clamp(l0/6.,0.,1.)+uFSV.y*clamp((l0+log2(uFL.x/uFL.y))/6.,0.,1.)+uFSV.z*clamp((l0+log2(uFL.x/uFL.z))/6.,0.,1.);
    float a=max(sqrt(.0007+var),.035), a2=a*a, dn=NdH*NdH*(a2-1.)+1., D=a2/(3.14159*dn*dn), kk=a*.5, G=(NdV/(NdV*(1.-kk)+kk))*(NdL/(NdL*(1.-kk)+kk)), Fs=.02+.98*pow(1.-VdH,5.);
    return sunC*D*G*Fs/(4.*NdV); }
#endif
`;
/* under water (after sea-state-ocean): uUW = mode (0 above, 1 under, 2 the waterline may cross the lens), still water level at the camera, wave factor there, lens wetness;
   uUWc = the colour of light scattered in the water, uUWs = extinction per metre (red goes first), uUWr = the sun's direction below the surface (refracted) */
const GE_UW = `
  uniform vec4 uUW; uniform vec3 uUWc,uUWs,uUWr;
  float uwHG(float mu,float g){ float gg=g*g; return (1.-gg)/(12.566*pow(max(1.+gg-2.*g*mu,1e-4),1.5)); }
  vec3 uwScatter(vec3 dir,float depth){ float up=smoothstep(-.8,1.,dir.y); vec3 c=uUWc*(.07+.93*up*up*sqrt(up))+uUWc*uwHG(dot(dir,uUWr),.72)*3.; return c*exp(-uUWs*max(depth,0.)*.6); }
`;
/* light shafts, spot lights and the atmospheric sky: see ge_lights.js */
const GE_ORB_SHAPES = ['The effect\'s own model', 'Sphere', 'Cube', 'Torus']; /* the effect object's model: default, or one of the standard shapes */
const GE_SHAFTS = ['Off', 'Screen-space (GPU Gems 3)', 'Volumetric (shadow map)'];
const GE_SPOTS = ['Off', 'Flashlight', 'Volumetric beam', 'Gobo projector'];
const GE_GOBOS = ['Leaves', 'Window', 'Fan'];
/* the spot light, shared by every lit surface shader (appended to GE_COMMON; the passes that draw it are in ge_lights.js): uSpP = position, on | uSpD = direction, cos of the cone | uSpK = edge softness, pattern,
   pattern turn, tan of the cone | uSpC = colour x power */
const GE_LAMP_MAX = 8;
const GE_LAMP_GLSL = `${typeof GE_CLUST_GLSL !== 'undefined' ? GE_CLUST_GLSL : 'float geLmIn=0.; vec3 geLM(vec3 p){ return vec3(0.); }'}
  uniform vec4 uLamp[${GE_LAMP_MAX * 3}]; uniform int uLampN;
  /* the local lights: per light, uLamp[3i] = position, reach; uLamp[3i+1] = colour x power; uLamp[3i+2] = spot direction, cos of the half angle (-2 = a point light) */
  vec3 geLamps(vec3 p,vec3 n){ vec3 s=vec3(0.);
#ifdef GE_CLUST
    if(geClLamps(p,n,s)) return s;   /* clustered: only the lights of p's cluster (lighting/pe_clusters.js) */
#endif
#ifndef GE_NOLAMP
    for(int i=0;i<${GE_LAMP_MAX};i++){ if(i>=uLampN) break; vec4 a=uLamp[i*3]; vec3 d=a.xyz-p; float dd=dot(d,d); if(dd>a.w*a.w) continue; if(geLmIn>.5&&uLamp[i*3+1].w>.5) continue;   /* baked + real-time: in the light map here */
      float dl=sqrt(dd); vec3 L=d/dl; float nl=max(dot(n,L),0.); if(nl<=0.) continue; vec4 sd=uLamp[i*3+2]; float k=sd.w<-1.5?1.:smoothstep(sd.w,sd.w+(1.-sd.w)*.35,dot(-L,sd.xyz));
      float fall=1.-smoothstep(a.w*.6,a.w,dl); s+=uLamp[i*3+1].rgb*nl*k*fall/(dd+.3); }
#endif
    return s; }
  /* the deferred layers (lighting/pe_deferred.js): lit surfaces hand over their normal and colour with geGB(); only while GE_GBUF is on */
#ifdef GE_GBUF
  layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
#endif
  vec2 geOct(vec3 n){ n/=abs(n.x)+abs(n.y)+abs(n.z)+1e-6; vec2 p=n.z>=0.?n.xy:(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.); return p*.5+.5; }
  vec3 geOctD(vec2 e){ e=e*2.-1.; vec3 n=vec3(e,1.-abs(e.x)-abs(e.y)); float t=max(-n.z,0.); n.xy+=vec2(n.x>=0.?-t:t,n.y>=0.?-t:t); return normalize(n); }
  void geGB2(vec3 n,vec3 alb,float rough){
#ifdef GE_GBUF
    o1=vec4(geOct(normalize(n)),clamp(rough,0.,1.),geLmIn>.5?.75:1.);   /* .75: this surface has the light map */ o2=vec4(sqrt(clamp(alb,0.,1.)),1.);
#endif
  }
  void geGB(vec3 n,vec3 alb){ geGB2(n,alb,.85); }`;
const GE_SPOT_GLSL = `
  ${GE_LAMP_GLSL}
  uniform vec4 uSpP,uSpD,uSpK; uniform vec3 uSpC; uniform mat4 uSpM; uniform float uSpSh;
  /* the spot light's shadow: a perspective depth map seen from the light, kept in the shadow atlas's fourth tile (uSpM = its matrix, uSpSh = drawn this frame).
     taps 4 = smooth edge for lit surfaces, 1 = one filtered read for the beam's steps */
  float geSpotSh(vec3 p,int taps){ if(uSpSh<.5) return 1.; vec4 l=uSpM*vec4(p,1.); if(l.w<=0.) return 1.; vec3 q=l.xyz/l.w*.5+.5;
    if(any(lessThan(q,vec3(0.)))||any(greaterThan(q,vec3(1.)))) return 1.; vec2 c=q.xy*.5+.5; if(taps<2) return texture(uShadow,vec3(clamp(c,.5005,.9995),q.z-.00002));
    float s=0.; for(int k=0;k<4;k++){ vec2 o=(vec2(float(k%2),float(k/2))*2.-1.)*(.75/2048.); s+=texture(uShadow,vec3(clamp(c+o,.5005,.9995),q.z-.00002)); } return s*.25; }
  float spN(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); float a=fract(sin(dot(i,vec2(127.1,311.7)))*43758.5), b=fract(sin(dot(i+vec2(1.,0.),vec2(127.1,311.7)))*43758.5),
    c=fract(sin(dot(i+vec2(0.,1.),vec2(127.1,311.7)))*43758.5), d=fract(sin(dot(i+1.,vec2(127.1,311.7)))*43758.5); return mix(mix(a,b,f.x),mix(c,d,f.x),f.y); }
  /* the pattern cut into the light (from the Volumetric Spotlight example): leaves, window bars, a turning fan */
  float geGobo(vec3 D){ if(uSpK.y<.5) return 1.; vec3 a=uSpD.xyz, bu=normalize(cross(a,abs(a.y)<.95?vec3(0.,1.,0.):vec3(1.,0.,0.))), bv=cross(bu,a);
    vec2 q=vec2(dot(D,bu),dot(D,bv))/max(dot(D,a),.01)/uSpK.w; float ang=uSpK.z; q=mat2(cos(ang),-sin(ang),sin(ang),cos(ang))*q; float r=length(q);
    if(uSpK.y<1.5){ float n=spN(q*4.)*.55+spN(q*9.+3.1)*.3+spN(q*19.)*.15; return smoothstep(.5,.6,n)*smoothstep(1.05,.8,r); }
    if(uSpK.y<2.5){ vec2 g=abs(fract(q*1.6+.5)-.5); return smoothstep(.04,.07,g.x)*smoothstep(.04,.07,g.y)*step(r,1.05); }
    float an=atan(q.y,q.x); return 1.-max(smoothstep(.3,.45,sin(an*3.))*step(r,.95),step(r,.1)); }
  /* light falling on a surface at p with normal n, with its shadow (the point is pushed out along the normal by a few shadow texels, which grow with distance) */
  vec3 geSpot1(vec3 p,vec3 n){
#ifdef GE_NOSPOT
    return vec3(0.);
#endif
    if(uSpP.w<.5) return vec3(0.); vec3 d=uSpP.xyz-p; float dl=length(d); vec3 L=d/dl;
    float sp=smoothstep(uSpD.w,uSpD.w+uSpK.x,dot(-L,uSpD.xyz)), nl=max(dot(n,L),0.); if(sp*nl<=0.) return vec3(0.);
    return uSpC*sp*nl*geGobo(-L)/(dl*dl+.3)*geSpotSh(p+n*(.025+.004*dl),4); }
  /* all the local light on a surface: the flashlight and the lamps (lighting/pe_lamps.js) */
  ${GE_PROBE_GLSL}   /* the light probes' change to the sky light (lighting/ge_probes_glsl.js), added with the local light below */
  vec3 geSpot(vec3 p,vec3 n){ return geSpot1(p,n)+geLamps(p,n)+geAmbD(p,n)+(geLmIn>.5?geLM(p):vec3(0.)); }`;
const GE_COMMON = `
  ${GE_UW}
  uniform vec3 uEye,uCamF,uCR,uCU,uSunL,uSunC,uAmbS,uAmbG,uFogC; uniform float uFog,uFogH,uSea,uSeaOn,uS,uTime,uBias,uExp,uAspect,uZoom; uniform sampler2D uSkyF; uniform int uSkyMode;
  ${FXR.glsl.csm}
  ${typeof GE_SHFX_GLSL !== 'undefined' ? GE_SHFX_GLSL : 'float geCSMx(vec3 p,vec3 n,out int ci){ return fxrCSM(p,n,uEye,uCamF,ci); }'}   /* shadow filtering modes (lighting/ge_shadowfx_glsl.js) */
  uniform sampler2D uWx,uCsT; uniform vec3 uCSp; uniform vec2 uCSo; uniform vec4 uCsU;
  /* cloud shadow: follow the sun from this point up into the cloud layer and read the cloud engine's weather map there (uCSp = cloud scale, strength, coverage) */
  /* Cloud shadows come from a small map baked from above: for the 3D clouds the cloud engine draws its own sun-visibility through the cloud layer over a square of ground
     (so the shadows have the shape of the clouds you see), for the skybox the same cloud pattern is projected along the sun. One texture read per pixel; the map slides with the wind. */
  float geCloudSh(vec3 p){
#ifdef GE_NOCLOUDSH
    return 1.;
#endif
    if(uCSp.y<=0.) return 1.;
    if(uCsU.w>.5){ vec2 q=(p.xz-uSunL.xz*(max(p.y,0.)/max(uSunL.y,.12)))*uCsU.x+uCsU.yz+.5, e=smoothstep(0.,.06,q)*smoothstep(1.,.94,q); return 1.-uCSp.y*(1.-texture(uCsT,q).r)*e.x*e.y; }
    vec2 xz=uCSo+p.xz*uCSp.x+uSunL.xz*((3800.-p.y*uCSp.x)/max(uSunL.y,.18)); vec4 w=textureLod(uWx,xz/120000.,0.);
    float cd=clamp((w.r-(1.02-uCSp.z*1.05))*4.5,0.,1.), tw=smoothstep(.03,.5,clamp(w.g*(.35+uCSp.z*1.3),0.,1.)); return 1.-uCSp.y*max(cd,tw); }
#ifdef GE_HZSH
  /* horizon-map shadow (lighting/ge_horizon.js): the land's horizon angle in 8 directions per texel (sqrt-encoded, 0-3 left half, 4-7 right half); the sun is hidden
     when its elevation is below the horizon toward its azimuth (interpolated between the two nearest directions), with a soft edge (uHzP: world size, soft edge rad, blend-in, strength) */
  uniform sampler2D uHzT; uniform vec4 uHzP;
  float geHorizon(vec3 p){ vec2 uv=p.xz/uHzP.x+.5; if(any(lessThan(uv,vec2(0)))||any(greaterThan(uv,vec2(1)))) return 1.;
    vec2 hs=.5/vec2(textureSize(uHzT,0).y); uv=clamp(uv,hs,1.-hs); vec4 a=texture(uHzT,vec2(uv.x*.5,uv.y)), b=texture(uHzT,vec2(uv.x*.5+.5,uv.y));
    float hz[8]=float[8](a.x,a.y,a.z,a.w,b.x,b.y,b.z,b.w), f=fract(atan(uSunL.z,uSunL.x)/6.2831853)*8.; int k0=int(f)%8; float w=fract(f), e0=hz[k0], e1=hz[(k0+1)%8];
    float ha=mix(e0*e0,e1*e1,w)*1.5707963, el=asin(clamp(uSunL.y,-1.,1.));
    return mix(1.,smoothstep(ha-uHzP.y,ha+uHzP.y,el),uHzP.w); }
#endif
  float geShadow(vec3 p,vec3 n,out int ci){ float s=geCSMx(p+n*uBias,n,ci);
#ifdef GE_HZSH
    if(uNC>0){ float vd=dot(p-uEye,uCamF), far=uSplit[uNC-1], st=mix(far,uNC>1?uSplit[uNC-2]:0.,uHzP.z), t=ci<0?1.:clamp((vd-st)/max(far-st,1e-3),0.,1.);   /* beyond the last drawn cascade, blended in over its far part */
      if(t>0.) s=min(s,mix(1.,geHorizon(p),t)); }
#endif
    return s*geCloudSh(p); }
  /* haze colour: the sky at the horizon in this pixel's direction (read from the sky image when the cloud engine drew it) */
  /* The haze is thickest at sea level and thins with height (uFogH = the height over which it falls to about a third), so a view down from high up is not buried in it. */
  vec3 geFog(vec3 c,vec3 rd,float dist){ float od=uFog*dist; if(uFogH>0.){ float y0=max(uEye.y,0.), y1=max(uEye.y+rd.y*dist,0.), dy=y1-y0; od*=abs(dy)>1.?uFogH*(exp(-y0/uFogH)-exp(-y1/uFogH))/dy:exp(-y0/uFogH); }
    return mix(c,uFogC,1.-exp(-od)); }
  ${GE_SPOT_GLSL}`;
const GE_PVS = `#version 300 es
  precision highp float; layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec3 aC; layout(location=3) in vec2 aUV; layout(location=4) in vec4 aW; layout(location=5) in vec4 aI0; layout(location=6) in vec4 aI1;
  uniform mat4 uVP; uniform float uTime,uWindK,uWind; ${GE_BEND} out vec3 vW,vN,vC; out vec2 vUv; out float vH;
  ${GE_TOUCH_GLSL} ${GE_WIN_VS}
  /* instance: position + turn | scale, wind amount, plant height, seed.  wind attribute (DynamicPlants): g = branch / blade bend, b = phase, a = (height / plant height)^2 */
  void main(){ float c=cos(aI0.w), s=sin(aI0.w); mat3 R=mat3(c,0.,-s, 0.,1.,0., s,0.,c); vec3 lp=R*(aP*aI1.x); vec2 wd=vec2(cos(uWind),sin(uWind));
    float ph=uTime*(1.1+.5*fract(aI1.w*7.3))+aI0.x*.21+aI0.z*.17, k=uWindK*aI1.y;
    lp.xz+=wd*((.6+sin(ph)+.4*sin(ph*2.3+1.7))*aW.a*.05*aI1.z+sin(ph*3.1+aW.b*6.283)*aW.g*.03*aI1.x)*k; if(uWindK>0.) geTouch(aI0.xyz,lp,aI1.y,aI1.w); winSink(lp,aI1.y==.5?9.:aI1.z);
    vW=aI0.xyz+lp; vN=R*aN; vC=aC; vUv=aUV; vH=lp.y; gl_Position=uVP*vec4(geBend(vW),1.); }`;
const GE_CONIFERS = ['Conifer', ...Object.keys(DP.tree.TREE_PRESETS).filter(k => k !== 'Conifer' && /conifer|pine|spruce|redwood|cypress|\bfir\b|cedar|larch|sequoia/i.test(k) && !DP.tree.BUSH_PRESETS.includes(k))].filter(k => DP.tree.TREE_PRESETS[k]); /* v161: every conifer preset DynamicPlants has */
const GE_BROAD = Object.keys(DP.tree.TREE_PRESETS).filter(k => !DP.tree.BUSH_PRESETS.includes(k) && !GE_CONIFERS.includes(k));
