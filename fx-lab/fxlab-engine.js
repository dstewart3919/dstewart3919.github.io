/* Predator Engine · core · from ge_core.js (split by system in v99) */
/* the core shader programs by name, filled by each system's shaders.js and built at the engine's init (core2.js) */
const GE_PROG={};
/* GAME ENGINE 1/5 — constants, schema, presets, buttons, and init() with every shader program. */
/* =====================================================================
   v43 — GAME ENGINE (replaces Render Lab as the second top-level mode). A small-scale terrain editor that doubles as
   the engine sandbox: FX Lab's best pieces working together on one world.
   THE WORLD IS A SET OF 2D MAPS (256², all paintable, importable and exportable as images):
     height     metres above the base. "Base is water": the base is an ocean floor oceanDepth below sea level, so anything
                pushed higher than oceanDepth is above sea level. "Base is land": the base is ground level, no sea.
     materials  one id per cell: 0 Auto (the mapping rules decide) · 1 beach · 2 grass · 3 forest floor · 4 rock · 5 snow · 6 dirt · 7 seabed
     springs    where water is added on land (lakes, rivers, waterfalls come from the simulation, not from drawing)
     plants     density per type: conifers, broadleaf trees, bushes, sea plants (placeholder meshes); grass tufts follow the grass material
   WATER — hybrid. One depth field covers sea, lakes, rivers and waterfalls:
     LIVE   a shallow-water simulation (virtual pipes, Mei et al. 2007): flux between cells from the water-surface difference,
            depth update, velocity, foam; the sea is a fixed-level boundary (cells below sea level connected to the map edge).
     BAKED  when the depth stops changing the simulation stops: depth and velocity stay as a flow map (ripples and foam still
            scroll along it), the water level is read back for plant placement, and the cost drops to zero sim passes.
            Any edit of terrain, water or springs wakes it.
     SHORELINE a blurred wet mask gives distance to the water's edge on both sides, split into sea shore and fresh-water bank:
            it drives wet sand / wet rock, beach and bank materials, shore foam and the Shoreline view.
   RENDER  sky: the Cloud Lab engine (Cloud Surfing, volumetric) or a fast procedural skybox · shadows: FXR cascaded shadow
     maps with PCF (terrain + plants) · water: refraction with depth absorption, sky reflection, planar reflection of the
     land on the sea (FXR.refl), wind waves on the sea that calm in the shallows, flow-mapped ripples and foam, caustics.
   ===================================================================== */

/* Predator Engine · the core: lists the engine shares (ground layers, tools, views, worlds, skies...) (core/core_lists.js, split out of core/core.js in v136; the build joins the files in manifest order, so the code runs exactly as before) */
const GE_N=256;
const GE_TOOLS=['Camera · orbit','Camera · pan','Raise','Lower','Smooth','Flatten','Paint material','Add water (pour)','Remove water','Add spring','Remove springs','Plant conifers','Plant broadleaf','Plant bushes','Plant sea plants','Erase plants','Plant grass','Plant flowers','Draw road','Erase road','Climate: warmer','Climate: cooler','Climate: wetter','Climate: drier'];
/* the terrain's texture layers: [name, settings key, default texture, library groups offered, map colour, roughness]. 0-19 are ground (rules, biomes, paint), 20-23 are the road surfaces */
const GE_LAYERS=[['Auto (rules)',null,null,null,[20,20,20],.9],['Beach (soft sand)','beachSet','Wet beach',[6,'pebbles'],[230,210,140],.9,1.4,[1.16,1.12,1.02]],['Grass','grassSet','Lawn',[5,'mosscarpet'],[90,170,60],.9],['Forest floor','forestSet','Leaf litter',[10],[30,95,45],.9],
  ['Rock','rockSet','Cliff strata',[13],[135,135,140],.8],['Snow','snowSet','Fresh powder',[7,8],[240,245,250],.5],['Dirt / mud','dirtSet','Rocky soil',[4],[120,85,50],.85],['Seabed and waterline (ripple sand)','seabedSet','Sand ripples',[6,13,'pebbles'],[50,120,150],.8],
  ['Flower meadow','meadowSet','Lawn',[5],[150,200,80],.9,1.7,[1.1,1.06,.78]],['Dry grassland','dryGrassSet','Dry grassland',[5,4],[190,175,90],.9],['Jungle floor','jungleSet','Moss carpet',[10,5,9],[20,120,40],.9,.6],['Swamp','swampSet','Peat bog',[9,'trampled','mud'],[70,80,45],.6],
  ['Tundra','tundraSet','Melting snow',[7,5,8],[150,150,110],.8],['Taiga floor','taigaSet','Pine needles',[10],[95,70,45],.9],['Desert','desertSet','Desert dunes',[6,4],[225,185,120],.9],['Glacier ice','iceSet','Glacier ice',[8,7],[150,205,235],.25],
  ['Wet sand (paint only)','wetSet','Seaweed shore',[6,'pebbles'],[170,150,110],.45],['Scree / gravel','screeSet','River pebbles',[1,13,4],[160,150,140],.85],['Volcanic','lavaSet','Volcanic scoria',[13],[110,40,30],.85],['Farmland','farmSet','Ploughed field',[4,5],[100,65,40],.9],
  ['Road: asphalt','road0Set','Asphalt road',[0,1],[60,60,65],.7],['Road: dirt track','road1Set','Dirt track',[0,1],[150,110,70],.9],['Road: boardwalk / paved','road2Set','Wood boardwalk',[1,0],[165,125,80],.8],['Road: gravel','road3Set','Gravel road',[0,1],[175,170,160],.9],
  ['Dune grass (sand to grass)','duneSet','Patchy grass',[5,6,4],[185,190,110],.9,1,[1.12,1.05,.82]],
  ['Shore rock (steep faces by water)','shoreRockSet','Granite rock face',[13],[70,75,85],.6,1.5,[.6,.62,.66]]];
const GE_NL=GE_LAYERS.length, GE_MATS=GE_LAYERS.map(l=>l[0]), GE_ROADS=['Asphalt road','Dirt track','Boardwalk / paved','Gravel road'], GE_ROAD_SINK=.04 /* the land under a road sits this far below it (m) */, GE_ROAD_KEEP=new Set([1,4,5,7,14,15,16,18,25]) /* ground that keeps its own material on a road's shoulder: beach, rock, snow, seabed sand, desert, ice, wet sand, volcanic, shore rock */, GE_CAM=['Orbit','Player \u00b7 third person','Player \u00b7 first person','Fly (steer, climbs with pitch)','Car cameras (rigs)','Boat (drive the patrol boat)'];
/* the car, its camera rigs and the waterfall styles (ge_car.js, ge_cams.js, ge_falls.js) */
const GE_CARS=['Silver supercar','Prototype hypercar'], GE_FALL_STYLES=['Natural','Anime','Silky','Glow'];
const GE_RIG_NAMES=['Director','Bumper','Splitter','Hood','Cockpit','Roof','Side \u00b7 forward','Side \u00b7 back','Mirror','Wheel','Rear','Wing','Front pole','Tail pole','Chase','Far chase','Loose chase','Left behind','FPV drone','Helicopter','Orbit','Fly on rail','Trackside TV','Dolly rail','Top down','Falls backdrop','Waterfall flyby','3rd person (game)','1st person (game)','Crane (jib)','Whip pan','Dolly zoom (vertigo)','Bullet time','Tracking car','Flyover reveal'];
const GE_VIEWS=['Final','Height map','Material map','Water depth','Flow speed + foam','Shoreline','Plants map','Shadow cascades','Temperature map','Moisture map','Erosion maps (wear, deposit, flow)','Occlusion'];
const GE_WORLDS=['Island: ocean, waterfall, streams','River valley (land base)','Archipelago','Blank','Falls circuit: race track and waterfalls'];
const GE_SKY=['Volumetric clouds (Cloud Lab engine)','Skybox (procedural, fast)','Atmospheric (GPU Gems 2, scattering)'];
const GE_WMODE=['Hybrid (simulate, then bake)','Always simulate','Frozen'];
const GE_IO=['Height (grey)','Materials (colour ids)','Plants (R conifer · G broadleaf · B bush)','Sea plants (grey)','Springs (grey)','Ground plants (R grass · G flowers)'];
const GE_PAL=GE_LAYERS.map(l=>l[4]);
const GE_TX=g=>PTG.META.filter(m=>g.includes(m.g)||g.includes(m.id)).map(m=>m.name);   /* texture choices per terrain type, from the Parallax Texture Generator library */
const GE_SLOTS=GE_LAYERS.map(l=>l[1]);
/* library textures that show countable things (stones, pavers, leaves, prints): these are never enlarged with distance */
const GE_OBJ=['grassrocks','mosscarpet','pebbles','gravel','melting','meadow','seaweed','sandprints','desertpave','scoria','rocky','treeroots','lilypads','duckweed','swamproots','reedbed','peatbog','ploughed','footpath','trampled','mud','ice','fracturedice','frozenleaves','snowprints','skitracks','seafloor','leaflitter','mulch','lava','crystals'];

/* Predator Engine · the core: CPU noise and hash helpers (core/core_noise.js, split out of core/core.js in v136; the build joins the files in manifest order, so the code runs exactly as before) */
const geSS=(a,b,x)=>{ const t=Math.min(1,Math.max(0,(x-a)/(b-a))); return t*t*(3-2*t); };
const geH=(x,y,s)=>{ let n=Math.imul((x*374761393+y*668265263)^(s*1274126177),1103515245); n=(n^(n>>>15))>>>0; n=Math.imul(n,2246822519)>>>0; return ((n^(n>>>13))>>>0)/4294967296; };
const geVN=(x,y,s)=>{ const xi=Math.floor(x), yi=Math.floor(y), fx=x-xi, fy=y-yi, u=fx*fx*(3-2*fx), v=fy*fy*(3-2*fy), a=geH(xi,yi,s), b=geH(xi+1,yi,s), c=geH(xi,yi+1,s), d=geH(xi+1,yi+1,s); return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v; };
const geFbm=(x,y,s,o=5)=>{ let a=.5,t=0; for(let i=0;i<o;i++){ t+=a*geVN(x,y,s+i*17); x=x*2.03+1.7; y=y*2.03+9.2; a*=.5; } return t; };

/* ---- shader variants and cached uniforms (v77) ----------------------------------------------------------------------------------------------
   geProgram(fs,vs) compiles a program as usual and keeps its source. geUse(P,uniforms) is use() with two savings:
   - variants: while a feature is off for the whole frame (GE_VF, e.g. 'NOSPOT,NOCLOUDSH'), the program is swapped, in place, for a copy compiled
     with #define GE_NOSPOT etc., so the switched-off code is not in the shader at all (compiled once, on first need);
   - cached uniforms: each program remembers what it was last sent and skips unchanged values, so the shared settings cost one call per
     program per change instead of one per draw. Uniforms that code also sets directly with gl.uniform* are listed in GE_NOCACHE. */

/* Predator Engine · the core: shader programs, feature flags and the shared shader code (core/core_shaders.js, split out of core/core.js in v136; the build joins the files in manifest order, so the code runs exactly as before) */
let GE_VF='';
const GE_NOCACHE={uMode:1};
function geProgram(fs,vs){ const P=vs===undefined?program(fs):program(fs,vs); P._src=[fs,vs===undefined?VS:vs]; P.cache={'':{p:P.p,u:P.u}}; P.vf=''; return P; }
/* a program's variant key keeps only the flags its own source mentions, so turning a feature on recompiles just the programs that use it */
function geVFKey(P){ if(P._vfIn!==GE_VF){ if(!P._fl){ P._fl=new Set(); for(const m of (P._src[0]+'\n'+(P._src[1]||'')).matchAll(/\bGE_([A-Z][A-Z0-9_]*)\b/g)) P._fl.add(m[1]); }
    P._vfIn=GE_VF; P._vfK=GE_VF.split(',').filter(f=>f&&P._fl.has(f)).sort().join(','); } return P._vfK; }
function geUse(P,uni){
  if(P._src){ const K=geVFKey(P); if(P.vf!==K){ let v=P.cache[K];
    if(!v){ const d=K.split(',').filter(Boolean).map(f=>'#define GE_'+f+'\n').join(''), ins=s=>/^#version[^\n]*\n/.test(s)?s.replace(/^(#version[^\n]*\n)/,'$1'+d):s;
      try{ const q=program(ins(P._src[0]),ins(P._src[1])); v=P.cache[K]={p:q.p,u:q.u}; }catch(e){ console.warn('shader variant',K,e); if(typeof PELog!=='undefined') PELog.add('shader variant','['+(K||'none')+'] '+String(e&&e.message||e).slice(0,400)); v=P.cache[K]=P.cache['']; } }
    P.p=v.p; P.u=v.u; P.vf=K; } }
  gl.useProgram(P.p); const L=P.u, C=L.__c||(L.__c={}); let unit=0;
  for(const k in uni){ const loc=L[k]; if(loc==null||k==='__c') continue; const v=uni[k];
    if(v&&v.tex){ gl.activeTexture(gl.TEXTURE0+unit); gl.bindTexture(v.arr?gl.TEXTURE_2D_ARRAY:v.d3?gl.TEXTURE_3D:gl.TEXTURE_2D,v.tex); if(C[k]!==unit){ gl.uniform1i(loc,unit); C[k]=unit; } unit++; continue; }
    if(typeof v==='number'){ if(C[k]!==v||GE_NOCACHE[k]){ gl.uniform1f(loc,v); C[k]=v; } continue; }
    if(v&&v.i!==undefined){ if(C[k]!==v.i||GE_NOCACHE[k]){ gl.uniform1i(loc,v.i); C[k]=v.i; } continue; }
    if(v&&v.u4){ gl.uniform4uiv(loc,v.u4); continue; }   /* uvec4 arrays (bit masks): small, set every time */
    const a=v&&v.v4?v.v4:v; if(!a||a.length===undefined) continue; let c=C[k], same=!!c&&c.length===a.length&&!GE_NOCACHE[k];
    if(same) for(let i=0;i<a.length;i++) if(c[i]!==a[i]){ same=false; break; }
    if(same) continue; if(!c||c.length!==a.length) c=C[k]=new Float32Array(a.length); c.set(a);
    if(v.v4||a.length===4) gl.uniform4fv(loc,a); else if(a.length===2) gl.uniform2fv(loc,a); else if(a.length===3) gl.uniform3fv(loc,a); else if(a.length===16) gl.uniformMatrix4fv(loc,false,a); }   /* the same shapes use() accepts */
  return P; }
const GE_HEAD=`#version 300 es
  precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DShadow; precision highp samplerCube; precision highp sampler2DArray;
  ${NOISE}`;
const GE_BEND=`
  uniform float uBendR;
  /* The world lies on a planet of radius uBendR. A point given in flat map coordinates (x, height, z) is placed on the sphere at the same ground distance from the island's
     centre (the map is an azimuthal-equidistant chart of the planet). Only gl_Position is bent: shading, shadows and every map lookup stay in map coordinates. 0 = flat. */
  vec3 geBend(vec3 p){ if(uBendR<=0.) return p; float s=length(p.xz); if(s<1e-4) return p; float th=s/uBendR, hf=sin(th*.5), k=(uBendR+p.y)*sin(th)/s; return vec3(p.x*k,p.y*cos(th)-2.*uBendR*hf*hf,p.z*k); }`;
const GE_FLARES=['Off','Cinematic (ghosts and halo)','Anamorphic streak','Starburst','Soft glare','Lens chain (from Lens Flare)','Hexagon aperture ghosts','Dirty lens','Sci-fi blue streak'];
/* the terrain's value noise read from a small 3D texture instead of worked out from hashes: one filtered read with the interpolation curve applied to the
   coordinate first (after Inigo Quilez), so it stays as smooth as the lib's noise() and fbm(). The ground shader calls noise about 35 times a pixel: on a GPU a filtered read
   is far cheaper than eight hashes. A software renderer (SwiftShader) is the other way round, so 'Auto' keeps the computed noise there (GE_NZTEX off). */
const GE_NOISE_T=`
#ifdef GE_NZTEX
uniform highp sampler3D uNz;
float noiseT(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return textureLod(uNz,(i+f+.5)*.015625,0.).r; }
float fbmT(vec3 p,int oc){ float a=.5,s=0.; for(int i=0;i<8;i++){ if(i>=oc)break; s+=a*noiseT(p); p=p*2.03+vec3(1.7,9.2,3.1); a*=.5; } return s; }
#define noise(x) noiseT(x)
#define fbm(p,o) fbmT(p,o)
#endif
`;
const GE_GRID=`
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
const GE_SEAS=['Engine sea (analytic waves)','FFT ocean (sea state)'];
const GE_POM=['Auto (the quality tier decides)','Occlusion (near)','Offset (one step)'], GE_NZ=['Auto','Texture (fast on GPUs)','Computed (fast on software renderers)'];
const GE_PRINT_RES=['Phone (512 px over 12 m)','Normal (1024 px over 16 m)','High (2048 px over 24 m)'];   /* footprint map size and reach (ge_prints.js) */   /* the sea model (sea_fft.js has the FFT ocean) */
/* Sunlight focused by the waves onto a point a given depth below the surface, for red, green and blue (the sea demo's caustics). A ray entering the water at surface point x
   lands s * slope(x) to the side, so the light through a patch of surface is squeezed or spread by the determinant of 1 + s * (the surface's second derivatives), and
   bright lines form where that nears zero. Only waves long enough to still be focusing at this depth draw the pattern: the mip levels do that filtering, which is why
   the cells are hand-sized in the shallows and metres across on a deep bed. Needs uFG and uFL declared first (layers 1, 2 = slopes, 3, 4 = their second derivatives,
   written by the wave simulation, water/sea_fft.js); sy = the height of the refracted sun direction. */
/* The sea demo's anime look (Ocean group, "anime"): flat bands of light, hard glints, ink outlines. uAnime fades 0 -> 1 over 0.4 s (water/ocean_surface.js).
   geCelWhite = the light a white, matt surface facing up sends back (what the bands are measured against; this engine's sun colour is already divided by pi);
   geCelBands keeps a colour's hue and snaps its brightness to a few flat steps, even to the eye, with a thin soft edge between them (the demo's celBands). */
const GE_CEL=`
  uniform float uAnime;
  vec3 geCelWhite(vec3 sunC,vec3 amb,vec3 L){ return sunC*(max(L.y,0.)*.75+.1)+amb*.95; }
  vec3 geCelBands(vec3 c,float ref,float steps){ float l=max(max(c.r,c.g),max(c.b,1e-6)), x=sqrt(min(l/ref,4.))*steps, f=fract(x), q=(floor(x)+smoothstep(.4,.6,f))/steps; q=max(q,.45/steps); return c*(q*q*ref/l); }`;
const GE_CAUS=`
#ifdef GE_FFTSEA
  uniform vec4 uFCP;
  vec3 geCaus(vec2 sp,float depth,float sy){ float s=.25*depth/max(sy,.2), lk=log2(uFCP.w/(s*uFCP.x)), l1=max(uFCP.y-lk,0.), l2=max(uFCP.z-lk,0.); bool fine=l2<5.5;
    vec2 g=textureLod(uFG,vec3(sp/uFL.y,1.),l1).xy; if(fine) g+=textureLod(uFG,vec3(sp/uFL.z,2.),l2).xy; vec2 x=sp-s*g;
    vec3 H=textureLod(uFG,vec3(x/uFL.y,3.),l1).xyz; if(fine) H+=textureLod(uFG,vec3(x/uFL.z,4.),l2).xyz;
    vec3 sc=s*vec3(.9,1.,1.12), det=(1.+sc*H.x)*(1.+sc*H.y)-sc*sc*H.z*H.z, I=1./max(abs(det),vec3(.1)); return mix(vec3(1.),I*.8,exp(-depth*.018)); }
#endif`;
const GE_WAVES=`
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
const GE_SEASUN=`
#ifdef GE_FFTSEA
  vec3 geSeaSun(vec3 n,vec3 V,vec2 q,vec3 L,vec3 sunC){ vec3 v=-V, H=normalize(L+v); float NdV=max(dot(n,v),.03), NdL=max(dot(n,L),0.), NdH=max(dot(n,H),0.), VdH=max(dot(v,H),0.);
    vec2 u0=q/uFL.x; float l0=log2(max(max(length(dFdx(u0)),length(dFdy(u0)))*uFL.w,1e-6)), var=uFSV.x*clamp(l0/6.,0.,1.)+uFSV.y*clamp((l0+log2(uFL.x/uFL.y))/6.,0.,1.)+uFSV.z*clamp((l0+log2(uFL.x/uFL.z))/6.,0.,1.);
    float a=max(sqrt(.0007+var),.035), a2=a*a, dn=NdH*NdH*(a2-1.)+1., D=a2/(3.14159*dn*dn), kk=a*.5, G=(NdV/(NdV*(1.-kk)+kk))*(NdL/(NdL*(1.-kk)+kk)), Fs=.02+.98*pow(1.-VdH,5.);
    return sunC*D*G*Fs/(4.*NdV); }
#endif
`;
/* under water (after sea-state-ocean): uUW = mode (0 above, 1 under, 2 the waterline may cross the lens), still water level at the camera, wave factor there, lens wetness;
   uUWc = the colour of light scattered in the water, uUWs = extinction per metre (red goes first), uUWr = the sun's direction below the surface (refracted) */
const GE_UW=`
  uniform vec4 uUW; uniform vec3 uUWc,uUWs,uUWr;
  float uwHG(float mu,float g){ float gg=g*g; return (1.-gg)/(12.566*pow(max(1.+gg-2.*g*mu,1e-4),1.5)); }
  vec3 uwScatter(vec3 dir,float depth){ float up=smoothstep(-.8,1.,dir.y); vec3 c=uUWc*(.07+.93*up*up*sqrt(up))+uUWc*uwHG(dot(dir,uUWr),.72)*3.; return c*exp(-uUWs*max(depth,0.)*.6); }
`;
/* light shafts, spot lights and the atmospheric sky: see ge_lights.js */
const GE_ORB_SHAPES=['The effect\'s own model','Sphere','Cube','Torus'];   /* the effect object's model: default, or one of the standard shapes */
const GE_SHAFTS=['Off','Screen-space (GPU Gems 3)','Volumetric (shadow map)'];
const GE_SPOTS=['Off','Flashlight','Volumetric beam','Gobo projector'];
const GE_GOBOS=['Leaves','Window','Fan'];
/* the spot light, shared by every lit surface shader (appended to GE_COMMON; the passes that draw it are in ge_lights.js): uSpP = position, on | uSpD = direction, cos of the cone | uSpK = edge softness, pattern,
   pattern turn, tan of the cone | uSpC = colour x power */
const GE_LAMP_MAX=8;
const GE_LAMP_GLSL=`
  uniform vec4 uLamp[${GE_LAMP_MAX*3}]; uniform int uLampN;
  /* the local lights: per light, uLamp[3i] = position, reach; uLamp[3i+1] = colour x power; uLamp[3i+2] = spot direction, cos of the half angle (-2 = a point light) */
  vec3 geLamps(vec3 p,vec3 n){ vec3 s=vec3(0.);
#ifndef GE_NOLAMP
    for(int i=0;i<${GE_LAMP_MAX};i++){ if(i>=uLampN) break; vec4 a=uLamp[i*3]; vec3 d=a.xyz-p; float dd=dot(d,d); if(dd>a.w*a.w) continue;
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
    o1=vec4(geOct(normalize(n)),clamp(rough,0.,1.),1.); o2=vec4(sqrt(clamp(alb,0.,1.)),1.);
#endif
  }
  void geGB(vec3 n,vec3 alb){ geGB2(n,alb,.85); }`;
const GE_SPOT_GLSL=`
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
  vec3 geSpot(vec3 p,vec3 n){ return geSpot1(p,n)+geLamps(p,n); }`;

const GE_COMMON=`
  ${GE_UW}
  uniform vec3 uEye,uCamF,uCR,uCU,uSunL,uSunC,uAmbS,uAmbG,uFogC; uniform float uFog,uFogH,uSea,uSeaOn,uS,uTime,uBias,uExp,uAspect,uZoom; uniform sampler2D uSkyF; uniform int uSkyMode;
  ${FXR.glsl.csm}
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
  float geShadow(vec3 p,vec3 n,out int ci){ return fxrCSM(p+n*uBias,n,uEye,uCamF,ci)*geCloudSh(p); }
  /* haze colour: the sky at the horizon in this pixel's direction (read from the sky image when the cloud engine drew it) */
  /* The haze is thickest at sea level and thins with height (uFogH = the height over which it falls to about a third), so a view down from high up is not buried in it. */
  vec3 geFog(vec3 c,vec3 rd,float dist){ float od=uFog*dist; if(uFogH>0.){ float y0=max(uEye.y,0.), y1=max(uEye.y+rd.y*dist,0.), dy=y1-y0; od*=abs(dy)>1.?uFogH*(exp(-y0/uFogH)-exp(-y1/uFogH))/dy:exp(-y0/uFogH); }
    return mix(c,uFogC,1.-exp(-od)); }
  ${GE_SPOT_GLSL}`;
const GE_PVS=`#version 300 es
  precision highp float; layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec3 aC; layout(location=3) in vec2 aUV; layout(location=4) in vec4 aW; layout(location=5) in vec4 aI0; layout(location=6) in vec4 aI1;
  uniform mat4 uVP; uniform float uTime,uWindK,uWind; ${GE_BEND} out vec3 vW,vN,vC; out vec2 vUv; out float vH;
  /* instance: position + turn | scale, wind amount, plant height, seed.  wind attribute (DynamicPlants): g = branch / blade bend, b = phase, a = (height / plant height)^2 */
  void main(){ float c=cos(aI0.w), s=sin(aI0.w); mat3 R=mat3(c,0.,-s, 0.,1.,0., s,0.,c); vec3 lp=R*(aP*aI1.x); vec2 wd=vec2(cos(uWind),sin(uWind));
    float ph=uTime*(1.1+.5*fract(aI1.w*7.3))+aI0.x*.21+aI0.z*.17, k=uWindK*aI1.y;
    lp.xz+=wd*((.6+sin(ph)+.4*sin(ph*2.3+1.7))*aW.a*.05*aI1.z+sin(ph*3.1+aW.b*6.283)*aW.g*.03*aI1.x)*k;
    vW=aI0.xyz+lp; vN=R*aN; vC=aC; vUv=aUV; vH=lp.y; gl_Position=uVP*vec4(geBend(vW),1.); }`;
const GE_CONIFERS=['Conifer','Pine (evergreen recursive)','Norway spruce (drop + climb)','Coast redwood','Wind-swept cypress'].filter(k=>DP.tree.TREE_PRESETS[k]);
const GE_BROAD=Object.keys(DP.tree.TREE_PRESETS).filter(k=>!DP.tree.BUSH_PRESETS.includes(k)&&!GE_CONIFERS.includes(k));

/* Predator Engine · camera · its settings groups for the panel (split out of the core's one list in v105; GameEngine.schema lists them in panel order, core/core2.js) */
/* the lens presets (camera/pe_lens.js) */
const GE_LENSES=['Normal','Fisheye','Anamorphic (2.39:1 letterbox)'];
const GE_SENSORS=['Free (the Field of view slider)','Phone main camera (26 mm)','Full frame 24 mm','Full frame 35 mm','Full frame 50 mm','Full frame 85 mm','APS-C 35 mm','Super 35 cinema 40 mm'];
const GE_SENSOR_DEF=[null,[12,26],[12,24],[12,35],[12,50],[12,85],[7.85,35],[6.95,40]];   /* half the sensor's height (mm), focal length (mm) */
/* the "Camera" group of the panel */
const GE_SET_CAMERA={ camMode:{v:GE_CAM[0],options:GE_CAM,label:'Camera mode (double-tap the view to switch)'}, flyDive:{v:true,label:'Fly camera can dive under water'}, camDist:[560,15,2400000,1,'Camera distance (m; pinch out as far as the whole planet)'], orbit:[.75,-3.14,3.14,.01,'Orbit (rad)'], pitch:[26,4,85,.5,'Pitch°'], tx:[10,-900,900,.5,'Target X (m)'], tz:[10,-900,900,.5,'Target Z (m)'], ty:[0,0,400,1,'Target height above the ground (m)'], fov:[50,25,90,1,'Field of view°'], sensor:{v:GE_SENSORS[0],options:GE_SENSORS,label:'Camera and lens (sets the field of view the way that lens would)'}, lens:{v:GE_LENSES[0],options:GE_LENSES,label:'Lens look'}, headBob:[1,0,2,.05,'Walking camera: head bob and sway with the footsteps (\u00d7; first person)'], autoOrbit:[.012,0,.3,.002,'Auto orbit (rad/s)'],
      meshRes:{v:'Full (256)',options:['Full (256)','Half (128)'],label:'Terrain mesh',keep:true}, meshLod:{v:true,label:'Terrain detail levels (fewer triangles on flat and far ground; the shading keeps full detail; the water keeps every vertex)',keep:true}, meshErr:{v:3,min:.25,max:8,step:.25,label:'Terrain detail levels: largest shape error allowed (pixels; the per-pixel shading hides it)',when:P=>P.meshLod!==false,keep:true}, aa:{v:true,label:'Anti-aliasing (FXAA)',keep:true} };

/* Predator Engine · core · the starting presets the panel offers (split out of the engine object in v105) */
const GE_PRESETS={ 'Island demo: ocean, waterfall, streams':{}, 'Racer and waterfalls (car cameras, director)':{world:GE_WORLDS[4],baseWater:true,car:true,camMode:GE_CAM[4],carRig:GE_RIG_NAMES[0],autoOrbit:0}, 'Racer: waterfall flyby':{world:GE_WORLDS[4],baseWater:true,car:true,camMode:GE_CAM[4],carRig:'Waterfall flyby',autoOrbit:0},
    'Boat: drive the patrol boat':{boat:true,camMode:GE_CAM[5],autoOrbit:0}, 'Boat on the FFT ocean, Force 5':{boat:true,camMode:GE_CAM[5],autoOrbit:0,seaModel:GE_SEAS[1],seaForce:5}, 'Racer: loose chase':{world:GE_WORLDS[4],baseWater:true,car:true,camMode:GE_CAM[4],carRig:'Loose chase',autoOrbit:0}, 'Racer: game 3rd person (drag to look)':{world:GE_WORLDS[4],baseWater:true,car:true,camMode:GE_CAM[4],carRig:'3rd person (game)',autoOrbit:0}, 'Racer: bullet time':{world:GE_WORLDS[4],baseWater:true,car:true,camMode:GE_CAM[4],carRig:'Bullet time',autoOrbit:0}, 'Racer on the island ring road':{world:GE_WORLDS[0],car:true,camMode:GE_CAM[4],carRig:GE_RIG_NAMES[0],autoOrbit:0}, 'Waterfalls: anime':{fallStyle:'Anime'}, 'Waterfalls: silky':{fallStyle:'Silky'}, 'Waterfalls: glow (night)':{fallStyle:'Glow',hour:21.5}, 'Waterfall close-up':{camDist:170,tx:78,tz:52,orbit:2.2,pitch:14,autoOrbit:0}, 'Stream to the sea':{camDist:190,tx:238,tz:-290,orbit:1.3,pitch:20,autoOrbit:0}, 'Ring road and flowers':{camDist:110,tx:250,tz:150,orbit:.4,pitch:16,autoOrbit:0}, 'Marsh':{camDist:160,tx:-160,tz:200,orbit:-.6,pitch:20,autoOrbit:0},
    'Sculpt: raise land':{tool:GE_TOOLS[2],autoOrbit:0}, 'Paint: add a spring':{tool:GE_TOOLS[9],autoOrbit:0},
    'River valley (base is land)':{world:GE_WORLDS[1],baseWater:false,camDist:300,pitch:28,tx:0,tz:0}, 'Archipelago':{world:GE_WORLDS[2],camDist:330,pitch:30,tx:0,tz:0}, 'Blank ocean (sculpt your own)':{world:GE_WORLDS[3],tool:GE_TOOLS[2],autoOrbit:0,tx:0,tz:0,brushR:40,brushS:2.5},
    'Blank land (sculpt your own)':{world:GE_WORLDS[3],baseWater:false,tool:GE_TOOLS[2],autoOrbit:0,tx:0,tz:0,brushR:40,brushS:2.5},
    'Textures: tropical':{beachSet:'Sand ripples',grassSet:'Lawn',forestSet:'Leaf litter',rockSet:'Mossy cliff',waterCol:'#10a0a8'}, 'Textures: volcanic':{beachSet:'Desert pavement',grassSet:'Moss carpet',rockSet:'Volcanic scoria',forestSet:'Pine needles',dirtSet:'Dried mud'},
    'Textures: arid':{beachSet:'Desert dunes',grassSet:'Dry grassland',rockSet:'Cliff strata',dirtSet:'Red clay'}, 'Textures: alpine (low snow line)':{snowH:38,rockSet:'Granite rock face',grassSet:'Patchy grass',forestSet:'Pine needles',snowSet:'Wind-carved snow'},
    'Map: materials':{view:GE_VIEWS[2]}, 'Map: temperature':{view:GE_VIEWS[8]}, 'Map: moisture':{view:GE_VIEWS[9]}, 'Climate: ice age':{seaTemp:9}, 'Climate: hot and dry':{seaTemp:34,rain:.2}, 'Climate: wet tropics':{seaTemp:30,rain:.9}, 'Map: shoreline':{view:GE_VIEWS[5]}, 'Map: water depth + springs':{view:GE_VIEWS[3]}, 'Map: flow':{view:GE_VIEWS[4]},
    'Sunset':{hour:18.5}, 'Night':{hour:23.5}, 'Always simulate (no baking)':{waterMode:GE_WMODE[1]} };

/* Predator Engine · effects · its settings groups for the panel (split out of the core's one list in v105; GameEngine.schema lists them in panel order, core/core2.js) */
/* the "Effect object" group of the panel */
const GE_SET_EFFECT_OBJECT={ orbFx:{v:'Chrome mirror (static cube map)',options:[],label:'Effect on the floating object'}, orbShape:{v:GE_ORB_SHAPES[0],options:GE_ORB_SHAPES,label:'Object model'}, orbCycle:[0,0,30,.5,'Change effect every (s; 0 = by hand)'], orbSpin:[1,0,4,.05,'Object spin (\u00d7)'], orbGlow:[1,0,4,.05,'Effect brightness (\u00d7)'],
      _note:'Effects from the FX Lab library, one at a time on the large floating object. Each effect starts on its own model (some have a special one: card, torus knot, cube); Object model swaps in the sphere, cube or torus for any effect. Bright parts bloom (Post \u00b7 Lens). The button "Next object effect" steps through them.' };

/* Predator Engine · gui · its settings groups for the panel (split out of the core's one list in v105; GameEngine.schema lists them in panel order, core/core2.js) */
/* the "Tool" group of the panel */
const GE_SET_TOOL={ uiText:[1,.7,2,.05,'Text size of the panel and readouts (\u00d7)'], tool:{v:GE_TOOLS[0],options:GE_TOOLS,label:'Tool'}, brushR:[14,2,80,.5,'Brush radius (m)'], brushS:[1,.05,4,.05,'Brush strength (\u00d7)'], paintMat:{v:GE_MATS[4],options:GE_MATS,label:'Material to paint'}, roadType:{v:GE_ROADS[1],options:GE_ROADS,label:'Road to draw'}, roadW:[7,3,16,.5,'Road width (m)'],
      view:{v:GE_VIEWS[0],options:GE_VIEWS,label:'View'}, ioMap:{v:GE_IO[0],options:GE_IO,label:'Map for Import / Export'}, ioMax:[160,10,600,1,'Height image: white = m above base'] };

/* Predator Engine · lighting · its settings groups for the panel (split out of the core's one list in v105; GameEngine.schema lists them in panel order, core/core2.js) */
/* the "Light shafts and spot lights" group of the panel */
const GE_LIGHTPATH=['Auto (deferred on High and up)','Forward only','Hybrid (deferred + forward)'];
const GE_SET_LIGHT_SHAFTS_AND_SPOT_LIGHTS={ streetLamps:{v:true,label:'Street lamps along the roads (on at dusk)'}, streetLampSpace:{v:35,min:12,max:120,step:1,label:'Street lamps: spacing (m)'}, streetLampPower:{v:1,min:0,max:4,step:.05,label:'Street lamps: brightness'}, lightPath:{v:GE_LIGHTPATH[0],options:GE_LIGHTPATH,label:'Local lights: how they are drawn'}, lamps:{v:true,label:'Local lights: car headlights, buoy lamps'}, lampPower:[1,0,4,.05,'Local lights: power (\u00d7)'], lampSprites:{v:true,label:'Local lights: a small glow on each light (shows in reflections)'}, shafts:{v:GE_SHAFTS[2],options:GE_SHAFTS,label:'Sun light shafts'}, shaftI:[.8,0,4,.05,'Shafts: strength (\u00d7)'], shaftSteps:[16,6,32,1,'Shafts: march steps (volumetric)'],
      shaftDist:[160,30,600,10,'Shafts: reach (m, volumetric)'], shaftG:[.72,0,.95,.01,'Shafts: forward scattering (g)'],
      spot:{v:GE_SPOTS[0],options:GE_SPOTS,label:'Player spot light (third and first person)'}, spotShadow:{v:true,label:'Spot light casts shadows (a depth map from the light; shares the sun shadow map, so up to 3 sun cascades)',when:P=>P.spot!=='Off'}, spotPower:[80,0,400,5,'Spot: power'], spotAngle:[1,.4,2.5,.05,'Spot: cone width (\u00d7)'],
      spotFog:[.5,0,3,.05,'Spot: dust in the beam'], spotDust:[.7,0,1,.01,'Spot: dust variation'], spotRange:[45,10,120,1,'Spot: beam reach (m)'],
      gobo:{v:GE_GOBOS[0],options:GE_GOBOS,label:'Gobo pattern'}, goboSpin:[.4,-3,3,.05,'Gobo: turn (rad/s)'],
      _note:'Light shafts from the Light Shafts example (screen-space, GPU Gems 3 ch.13) or after NVIDIA Volumetric Lighting (marches the sun shadow maps). The spot light comes from the Volumetric Spotlight example: in third or first person press Light (or L) to step through Flashlight, Volumetric beam and Gobo projector.' };

/* the "Shadows" group of the panel */
const GE_SET_SHADOWS={ groundBounce:[1,0,3,.05,'Light bounced off the ground (one-bounce GI)'], contactShadows:{v:true,label:'Contact shadows (short sun march in screen space; with ambient occlusion)'}, contactK:[.45,0,1,.05,'Contact shadows: strength'], shadowPolicy:{v:true,label:'Shadows: nearest cascade every frame (wind), far ones baked until the sun or camera moves; baked while moving fast'}, shadowFastV:[20,5,80,1,'Shadows: camera speed (m/s) above which shadows stay baked'], ssao:{v:'Auto (High tier and up)',options:['Auto (High tier and up)','On','Off'],label:'Ambient occlusion (soft darkening in creases)'}, ssaoK:[1,0,3,.05,'Ambient occlusion: strength'], ssaoR:[1.6,.3,6,.1,'Ambient occlusion: radius (m)'], shadowCull:{v:true,label:'Shadows: each cascade draws only the trees in its own box'}, cascades:{v:3,min:0,max:4,step:1,label:'Cascades (0 = off)',keep:true}, shadowFar:[520,60,1500,5,'Shadow distance (m)'], pcf:[1.3,.5,3,.05,'Shadow softness (texels)'], bias:[.3,0,1.5,.01,'Bias (m)'] };

/* Predator Engine · materials · its settings groups for the panel (split out of the core's one list in v105; GameEngine.schema lists them in panel order, core/core2.js) */
/* the "Mapping rules" group of the panel */
const GE_SET_MAPPING_RULES={ macroVar:[.5,0,1.5,.05,'Ground colour varies over the land, as seen from a satellite (\u00d7)'], glints:[.6,0,2,.05,'Glints: sand and snow sparkle in the sun (\u00d7)'], beachH:[4.5,0,14,.1,'Beach: up to (m above sea)'], rockSlope:[.36,.05,.9,.01,'Rock: slopes steeper than (0\u20131; 0.36 is about 50\u00b0)'], snowH:[95,10,400,1,'Snow: above (m) where no climate biome is painted'], blend:[3,1,8,.5,'Blend zone between textures (cells)'], blendN:[1.6,0,4,.05,'Blend edge noise (cells)'],
      steepRock:{v:true,label:'Painted areas: steep slopes still turn to rock'}, wet:[1,0,2,.01,'Wet shoreline (wet sand / wet rock)'],
      ...Object.fromEntries(GE_LAYERS.slice(1).map(l=>[l[1],{v:l[2],options:GE_TX(l[3]),label:l[0]+' texture'}])),
      texScale:[2.4,.5,8,.1,'Texture tile size (\u00d7)'], texBlend:[.4,0,1,.01,'Height blend at texture edges (0 = plain fade)'], texBump:[.06,0,.5,.01,'Extra relief where textures blend'], texNormal:[1,0,3,.05,'Normal map strength (\u00d7)'], parallax:[1.8,0,4,.05,'Parallax depth (\u00d7; ground, roads, objects)'], groundPom:{v:GE_POM[0],options:GE_POM,label:'Ground parallax (occlusion: near the camera the view is marched into the texture, so pebbles, ripples and stones stand out and hide what is behind them)',keep:true}, texRes:{v:'256',options:['256','512'],label:'Texture resolution',keep:true}, texCompress:{v:true,label:'Compress ground textures (ETC2 on phones, DXT5 on desktops: a quarter of the memory)',keep:true} };

/* Predator Engine · planet · its settings groups for the panel (split out of the core's one list in v105; GameEngine.schema lists them in panel order, core/core2.js) */
/* the "Planet" group of the panel */
const GE_SET_PLANET={ planet:{v:true,label:'The world is a planet (pinch out to see it)'}, planetR:{v:100,min:5,max:400,step:1,label:'Planet radius (km)'}, planetSeed:{v:3,min:1,max:99,step:1,label:'Continents seed'}, hazeH:[600,100,3000,10,'Haze thins with height over (m)'], atmoScale:[1,.3,3,.05,'Atmosphere thickness (\u00d7)'], cloudSpeedP:[1,0,6,.05,'Planet cloud speed (\u00d7)'] };

/* Predator Engine · player · its settings groups for the panel (split out of the core's one list in v105; GameEngine.schema lists them in panel order, core/core2.js) */
/* the "Player & physics" group of the panel */
const GE_SET_PLAYER_PHYSICS={ gravity:[18,1,40,.5,'Gravity (m/s\u00b2)'], shotSpeed:[34,5,90,1,'Shot speed (m/s)'], shotSize:[.45,.15,2.5,.05,'Shot radius (m)'], shotBounce:[.55,0,.95,.01,'Shot bounce'],
      prints:{v:true,label:'Footprints in soft ground (deep in wet sand, mud and snow; faint on dirt and grass; none on rock, roads and ice)'}, printDepth:{v:1,min:.2,max:3,step:.05,label:'Footprints: depth (\u00d7)',when:P=>P.prints!==false},
      printSettle:{v:true,label:'Footprints settle (dry sand slumps, mud oozes, water seeps into deep prints)',when:P=>P.prints!==false}, printRes:{v:GE_PRINT_RES[1],options:GE_PRINT_RES,label:'Footprints: detail (map size and how far round the player)',when:P=>P.prints!==false,keep:true},
      floaters:{v:true,label:'Floating objects (3 giant, the rest small)'}, playHud:{v:true,label:'Show buckets and physics in the read-out',keep:true} };

/* Predator Engine · renderer · its settings groups for the panel (split out of the core's one list in v105; GameEngine.schema lists them in panel order, core/core2.js) */
/* colour grading and colour-blind help (renderer/pe_grade.js) */
const GE_GRADES=['None','Teal and orange','Warm film','Cool night','Bleach bypass','Sepia','Vivid'];
const GE_CBLIND=['Off','Protanopia (red-weak)','Deuteranopia (green-weak)','Tritanopia (blue-weak)'];
/* the "Lens (engine)" group of the panel */
const GE_SET_LENS_ENGINE={ prewarm:{v:true,label:'Shader pre-warm: compile feature copies ahead (no hitch when a feature turns on)'}, tileHints:{v:true,label:'Tile hints: tell phone GPUs which buffers need not be kept'}, glCache:{v:true,label:'GL state cache: drop GL calls that change nothing (faster; off only to compare)'}, autoExp:{v:true,label:'Auto exposure (eases toward the scene\'s brightness, as sea-state-ocean does: a low sun no longer burns the sky and sea to white)',keep:true}, autoExpKey:{v:.28,min:.05,max:1.5,step:.01,label:'Auto exposure: key (higher = brighter)',when:P=>P.autoExp!==false}, taa:{v:true,label:'Temporal anti-aliasing (reuses the last frame: smooth edges, steady grass)'}, taaBlend:[.88,.5,.96,.01,'TAA: how much of the last frame is kept'], flare:{v:GE_FLARES[3],options:GE_FLARES,label:'Sun lens flare'}, flareI:[1,0,3,.05,'Flare strength (\u00d7)'], dof:[0,0,3,.05,'Depth of field (aperture; 0 = off)'], dofFocus:[0,0,2000,1,'Focus distance (m; 0 = whatever is at the centre)'], motionBlur:[0,0,1.5,.05,'Camera motion blur (shutter; 0 = off)'], chroma:[0,0,1,.01,'Chromatic aberration (0 = off)'], grade:{v:GE_GRADES[0],options:GE_GRADES,label:'Colour grade (a look-up table after tone mapping)'}, gradeK:{v:1,min:0,max:1,step:.05,label:'Colour grade strength',when:P=>P.grade!==GE_GRADES[0]}, cblind:{v:GE_CBLIND[0],options:GE_CBLIND,label:'Colour-blind help (moves colours that eye confuses into ones it sees)'},
      _note:'Bloom, HDR tone mapping (ACES, AgX, PBR Neutral), vignette and grain are in Post \u00b7 Lens and Post \u00b7 Color below. Anti-aliasing is in this panel (FXAA).' };

/* Predator Engine · sky · its settings groups for the panel (split out of the core's one list in v105; GameEngine.schema lists them in panel order, core/core2.js) */
/* the "Sky & light" group of the panel */
const GE_SET_SKY_LIGHT={ aurora:[.5,0,2,.05,'Aurora at night (\u00d7; 0 = off)'], sky:{v:GE_SKY[0],options:GE_SKY,label:'Sky',keep:true}, atmRayleigh:[1,0,5,.05,'Atmospheric sky: Rayleigh (blue)'], atmMie:[1,0,20,.1,'Atmospheric sky: Mie (haze)'], atmMieG:[.76,0,.99,.01,'Atmospheric sky: sun halo (g)'], atmSun:[9,1,40,.5,'Atmospheric sky: sun intensity'], cloudQ:{v:'Low',options:['Low','Medium','High'],label:'Cloud quality',keep:true}, cloudMarch:[.65,.4,1.5,.01,'Cloud detail (march steps)'], cloudRes:[0,0,1,.01,'Cloud resolution (share of the screen width; 0 = automatic)'], hour:[10.5,0,24,.05,'Time of day (h)'], dayRun:{v:false,label:'Let the day run'}, daySpeed:[.25,.01,3,.01,'Day speed (h/s)'],
      coverage:[.42,0,1,.01,'Cloud coverage (0\u20131)'], cloudScale:[8,1,16,.5,'Cloud scale (world size vs clouds)'], cloudShadow:[.7,0,1,.01,'Cloud shadows'], cloudRise:{v:true,label:'Let the camera rise through the clouds'}, distFog:[650,0,3000,10,'Distance fog near the ground (m; 0 = off)'], fog:[.35,0,3,.01,'Haze (\u00d7)'], exposure:[1,.2,3,.01,'Terrain exposure (\u00d7)'] };

/* Predator Engine · terrain · its settings groups for the panel (split out of the core's one list in v105; GameEngine.schema lists them in panel order, core/core2.js) */
/* the "Baked ground" group of the panel */
const GE_SET_BAKED_GROUND={ macroRes:{v:'2048',options:['Off','1024','2048'],label:'Ground texture baked for distance'}, macroNear:[160,40,600,5,'Baked ground takes over from (m)'] };

/* Predator Engine · tiers · its settings groups for the panel (split out of the core's one list in v105; GameEngine.schema lists them in panel order, core/core2.js) */
/* the "Performance" group of the panel */
const GE_SET_PERFORMANCE={ perf:{v:'Auto (director)',options:['Auto (director)','All on','All off'],label:'Performance techniques',keep:true}, perfTarget:{v:25,min:15,max:120,step:5,label:'Target frame rate (the quality tiers are tuned to it; it no longer changes detail)',keep:true}, perfHud:{v:true,label:'Show what the director is doing',keep:true}, treeSprites:{v:true,label:'Far trees as flat sprites',keep:true}, groundNoise:{v:GE_NZ[0],options:GE_NZ,label:'Ground noise (the ground shader\'s colour drift and borders; Auto reads it from a small texture on a GPU and works it out on a software renderer)',keep:true} };

/* Predator Engine · vegetation · its settings groups for the panel (split out of the core's one list in v105; GameEngine.schema lists them in panel order, core/core2.js) */
/* the "Plants on the ground" group of the panel */
const GE_SET_PLANTS_ON_THE_GROUND={ plantSpec:{v:.6,min:0,max:2,step:.05,label:'Shine on grass and leaves (Phong highlight; 0 = the old look)'}, leafGlow:{v:.8,min:0,max:2,step:.05,label:'Backlit leaves glow (sun shining through)'}, treeSpread:{v:.6,min:0,max:1,step:.01,label:'Spread trees out (0 = dense forests)'}, groundBlend:[.35,0,1.5,.01,'Plants fade into the ground over (m)'], roots:{v:true,label:'Root flare under trees and bushes'}, rootSize:[1,.4,2.5,.01,'Root flare size'] };

/* the "Plants" group of the panel */
const GE_SET_PLANTS={ plants:{v:true,label:'Show plants'}, conifer:{v:GE_CONIFERS[0],options:GE_CONIFERS,label:'Conifer map grows'}, broadleaf:{v:'Broadleaf (oak)',options:GE_BROAD,label:'Broadleaf map grows'}, bush:{v:'Rounded shrub',options:DP.tree.BUSH_PRESETS,label:'Bush map grows'},
      grassType:{v:'Meadow grass',options:Object.keys(DP.grass.GRASS_PRESETS),label:'Grass'}, seaPlant:{v:'Giant kelp',options:Object.keys(DP.aquatic.AQUATIC_PRESETS),label:'Sea plant map grows'}, flowerType:{v:'Daisy',options:Object.keys(DP.flower.FLOWER_PRESETS),label:'Flower map grows'},
      grassClumps:[4,0,16,1,'Grass clumps per cell near the camera'], grassLen:[1.15,.4,4,.05,'Grass length (\u00d7)'], grassWid:[1.4,.5,5,.05,'Grass blade width (\u00d7)'], grassRange:[70,20,160,1,'Grass and flower range (m)'], flowerDensity:[1,0,3,.05,'Flower density (\u00d7)'],
      plantSeed:{v:7,min:1,max:999,step:1,label:'Plant seed (new shapes)'}, plantVariants:{v:3,min:1,max:4,step:1,label:'Variants per type',keep:true}, plantDetail:{v:'Medium',options:['Low','Medium','High'],label:'Plant detail (near; far plants use a simpler mesh)',keep:true},
      plantScale:[1.3,.4,2.5,.05,'Plant size (\u00d7)'], plantDensity:[1,0,3,.05,'Tree and bush density (\u00d7)'], treeDetail:{v:'Ultra',options:['Medium','High','Ultra'],label:'Tree model detail (near mesh)',keep:true}, treeDensity:[.35,0,1,.05,'Trees: how many (\u00d7)'], treeSize:[2,.5,3,.05,'Trees: size (\u00d7)'], grassFar:[.6,0,3,.05,'Far grass density (\u00d7)'] };

/* Predator Engine · vehicles · its settings groups for the panel (split out of the core's one list in v105; GameEngine.schema lists them in panel order, core/core2.js) */
/* the "Car and camera rigs" group of the panel */
const GE_SET_CAR_AND_CAMERA_RIGS={ car:{v:false,label:'Car on the road (the Rig & Motion Lab supercar laps the first closed road; the car cameras turn it on too)'}, carModel:{v:GE_CARS[0],options:GE_CARS,label:'Car',when:P=>P.car||P.camMode===GE_CAM[4]},
      carSpeed:{v:1,min:.3,max:1.5,step:.05,label:'Pace (\u00d7 a top speed of 56 m/s; corners, braking and acceleration follow)',when:P=>P.car||P.camMode===GE_CAM[4]}, carJump:{v:true,label:'Kicker ramp on the fastest straight',when:P=>P.car||P.camMode===GE_CAM[4]}, carPause:{v:false,label:'Pause the car',when:P=>P.car||P.camMode===GE_CAM[4]},
      carRig:{v:GE_RIG_NAMES[0],options:GE_RIG_NAMES,label:'Car camera (CAM 01\u201335)',when:P=>P.camMode===GE_CAM[4]}, shotLen:{v:4.6,min:2,max:12,step:.5,label:'Director: shot length (s)',when:P=>P.camMode===GE_CAM[4]&&P.carRig===GE_RIG_NAMES[0]}, rigShake:{v:1,min:0,max:2,step:.05,label:'Camera shake and vibration (\u00d7)',when:P=>P.camMode===GE_CAM[4]}, camFx:{v:true,label:'Screen effects (speed blur, colour fringe, letterbox, hit flash)',when:P=>P.camMode===GE_CAM[4]},
      _note:'Camera mode "Car cameras (rigs)" films the car with the Camera Systems Lab rigs: 13 mounts on the body, chase, loose chase, left behind, drone, helicopter, orbit, fly on rail, trackside TV, dolly, top down, the falls backdrop, the waterfall flyby, a game 3rd-person and 1st-person camera (drag for free look, Aim to zoom), six cinematic moves (crane, whip pan, dolly zoom, bullet time, tracking car, flyover reveal) and a director that cuts between them. Spin out, Hit and Recoil are on the on-screen bar; one shared shake (trauma) drives the game cameras and the hit flash.' };

/* Predator Engine · water · its settings groups for the panel (split out of the core's one list in v105; GameEngine.schema lists them in panel order, core/core2.js) */
/* the "Ocean" group of the panel */
const GE_SET_OCEAN={ seaModel:{v:GE_SEAS[0],options:GE_SEAS,label:'Sea model (FFT ocean: the sea-state-ocean demo\'s water)'}, seaForce:{v:-1,min:-1,max:12,step:.1,label:'Sea state: Beaufort force 0 (calm) to 12 (hurricane); -1 = from the wind speed',when:P=>P.seaModel===GE_SEAS[1]}, windSpeed:[14,0,30,.5,'Wind speed (m/s): waves, whitecaps, drift'], wind:[40,-180,180,1,'Wind direction (deg)'], boat:{v:false,label:'Patrol boat on the sea (from sea-state-ocean; camera mode "Boat" drives it and turns it on too)'}, props:{v:true,label:'Sea stacks and floating buoys (from sea-state-ocean)'}, spray:{v:true,label:'Spray, splashes and under-water particles',when:P=>P.seaModel===GE_SEAS[1]}, anime:{v:false,label:'Anime look (the sea demo\'s): flat bands, hard glints, ink outlines',when:P=>P.seaModel===GE_SEAS[1]}, waveFloat:{v:true,label:'Shots, the player and cameras ride the waves (off: a flat sea level for the physics)'}, swash:[1,0,3,.05,'Swash and wave run-up on the beach (\u00d7)'],
      waveH:{v:.3,min:0,max:2,step:.01,label:'Sea wave height at 10 m/s (m)',when:P=>P.seaModel!==GE_SEAS[1]}, waveL:{v:30,min:5,max:90,step:.5,label:'Sea wavelength (m)',when:P=>P.seaModel!==GE_SEAS[1]}, shoreFoam:{v:2,min:0,max:5,step:.05,label:'Shore foam and surf (\u00d7)',when:P=>P.seaModel!==GE_SEAS[1]}, planar:{v:true,label:'Planar reflection of land on the sea',keep:true,when:P=>P.seaModel!==GE_SEAS[1]}, mirrorCoarse:{v:true,label:'Sea mirror: the land in it with a coarser mesh (seen through waves)',when:P=>P.seaModel!==GE_SEAS[1]}, mirrorLod:{v:true,label:'Sea mirror: near trees and plants in it with their far mesh',when:P=>P.seaModel!==GE_SEAS[1]} };

/* the "Water" group of the panel */
const GE_SET_WATER={ waterMode:{v:GE_WMODE[0],options:GE_WMODE,label:'Simulation'}, simSteps:{v:3,min:1,max:8,step:1,label:'Sim steps per frame',keep:true}, springRate:[.5,0,3,.01,'Spring flow (\u00d7)'], friction:[.5,0,4,.01,'Flow friction (\u00d7)'], evap:[0,0,5,.01,'Evaporation (\u00d7)'],
      bakeThr:[3,.2,40,.1,'Bake when change per step < (×0.01 mm)'], bakeAfter:[40,5,300,1,'Bake anyway after (s)'],
      waterCol:'#0b7f90', shoreW:[10,2,20,.5,'Shoreline width (cells)'],
      /* lakes, rivers and the old sea: how their water is shaded (the FFT ocean shades the sea as the demo does and reads none of these) */
      absorb:[.2,.02,1.5,.01,'Depth absorption (per m of water)'], foam:[1,0,3,.01,'Foam (\u00d7)'], foamSpeed:[3.4,.3,10,.05,'Foam starts at speed (m/s)'], refract:[.03,0,.12,.002,'Refraction (screen fraction)'], caustics:{v:.6,min:0,max:2,step:.01,label:'Caustics (\u00d7)',when:P=>P.seaModel!==GE_SEAS[1]}, waterShafts:{v:true,label:'Light shafts in the water, seen from above'} };

/* the "Waterfalls" group of the panel */
const GE_SET_WATERFALLS={ falls:{v:true,label:'Waterfall curtains (found in the water simulation wherever a river drops over a cliff)'}, fallLens:{v:true,label:'Water runs over the screen when the camera is in a waterfall'}, fallLensK:{v:1,min:0,max:2,step:.05,label:'Water on the screen: strength'}, fallStyle:{v:GE_FALL_STYLES[0],options:GE_FALL_STYLES,label:'Water style (from the Waterfalls demo)',when:P=>P.falls!==false},
      fallSpray:{v:1,min:0,max:2,step:.05,label:'Spray and drops (\u00d7)',when:P=>P.falls!==false}, fallMist:{v:1,min:0,max:2,step:.05,label:'Mist (\u00d7)',when:P=>P.falls!==false}, rainbow:{v:.8,min:0,max:2,step:.05,label:'Rainbow in the spray (\u00d7; shows with the sun behind you)',when:P=>P.falls!==false} };

/* Predator Engine · worldgen · its settings groups for the panel (split out of the core's one list in v105; GameEngine.schema lists them in panel order, core/core2.js) */
/* the "World" group of the panel */
const GE_SET_WORLD={ world:{v:GE_WORLDS[0],options:GE_WORLDS,label:'Starting world',rebuild:1}, seed:{v:7,min:1,max:99,step:1,label:'Seed',rebuild:1}, span:{v:900,min:200,max:1800,step:20,label:'World size (m)',rebuild:1},
      baseWater:{v:true,label:'Base is water (off = base is land)'}, oceanDepth:[32,2,120,.5,'Ocean floor depth (m)'] };

/* the "Erosion & relief" group of the panel */
const GE_SET_EROSION_RELIEF={ erosion:{v:.35,min:0,max:1,step:.01,label:'Rain erosion (0 = the old soft hills)',rebuild:1}, thermal:{v:.4,min:0,max:1,step:.01,label:'Talus slides',rebuild:1}, talus:{v:38,min:25,max:50,step:1,label:'Angle loose rock rests at (deg)',rebuild:1},
      reliefRes:{v:'1024',options:['256','512','1024'],label:'Finest erosion grid (cells a side)',rebuild:1}, relief:[1,0,2,.01,'Fine relief in the shading (\u00d7)'], occlusion:[.8,0,1,.01,'Shade in hollows'], scree:[.6,0,1.5,.01,'Scree, worn rock and damp gullies'] };

/* the "Climate" group of the panel */
const GE_SET_CLIMATE={ seaTemp:[26,-10,40,.5,'Temperature at sea level (°C)'], lapse:[.3,0,1,.01,'Colder with height (°C per m)'], tempVar:[4,0,15,.5,'Warm and cool patches (°C)'], rain:[.55,0,1,.01,'Rainfall (0 dry \u2013 1 wet)'], rainShadow:[1,0,3,.05,'Wet windward slopes, dry lee (uses wind direction)'],
      autoClimate:{v:true,label:'Re-apply biomes when these change'} };

/* Predator Engine · living · its settings groups for the panel (GameEngine.schema lists them in panel order, core/core2.js) */
const GE_FLOCKS=['Birds','Paper planes'];
/* the "Wildlife" group of the panel */
const GE_SET_WILDLIFE={ wildlife:[1,0,2,.05,'Wildlife: birds by day, bats at dusk and at night, fish under the sea (×; 0 = none)'], flock:{v:GE_FLOCKS[0],options:GE_FLOCKS,label:'The flocks are'} };

/* Predator Engine · sound · its settings group for the panel (GameEngine.schema lists them in panel order, core/core2.js) */
/* the "Sound" group of the panel */
const GE_SET_SOUND={ sound:{v:true,label:'Sound (starts at the first tap or key: browsers allow sound only after one)'}, soundVol:[.8,0,1,.01,'Sound: volume'], soundAmb:[1,0,2,.05,'Sound: ambience (wind, surf, rain, birds)'],
  soundOcclusion:{v:true,label:'Sound: walls and ground muffle, trees soften'}, soundDoppler:{v:true,label:'Sound: Doppler shift for things that pass'}, soundHRTF:{v:'Auto',options:['Auto','On','Off'],label:'Sound: 3D panning by head shape (HRTF; Auto = High tier and up, never on phones)'} };

/* Predator Engine · core · from ge_core.js (split by system in v99) */
const GameEngine={
  id:'game_engine', name:'Game Engine', tag:'Terrain editor · hybrid water · volumetric clouds · cascaded shadows',
  blurb:'A small terrain editor built from FX Lab’s best parts. The world is a set of 2D maps you can paint, import and export: height, material ids, springs and plants. Set whether the base is water (an ocean floor at a depth you choose, land is whatever rises above sea level) or land. Water is one hybrid system: a shallow-water simulation fills lakes, runs rivers downhill and over waterfalls into the sea, then bakes to a flow map when it settles so it costs nothing until you edit again. Mapping rules pick materials (beach by the shore, rock on steep slopes, snow up high, wet sand and wet rock at the water’s edge) with blend zones and swappable texture sets. Pick a tool, then drag on the terrain; pinch or wheel to zoom.',
  schema:{
    Tool:GE_SET_TOOL, World:GE_SET_WORLD, Ocean:GE_SET_OCEAN, Water:GE_SET_WATER, 'Erosion & relief':GE_SET_EROSION_RELIEF, 'Plants on the ground':GE_SET_PLANTS_ON_THE_GROUND, 'Effect object':GE_SET_EFFECT_OBJECT, 'Lens (engine)':GE_SET_LENS_ENGINE, 'Light shafts and spot lights':GE_SET_LIGHT_SHAFTS_AND_SPOT_LIGHTS, Planet:GE_SET_PLANET, 'Baked ground':GE_SET_BAKED_GROUND, 'Mapping rules':GE_SET_MAPPING_RULES, Climate:GE_SET_CLIMATE, Plants:GE_SET_PLANTS, 'Sky & light':GE_SET_SKY_LIGHT, Shadows:GE_SET_SHADOWS, 'Player & physics':GE_SET_PLAYER_PHYSICS, Performance:GE_SET_PERFORMANCE, 'Car and camera rigs':GE_SET_CAR_AND_CAMERA_RIGS, Waterfalls:GE_SET_WATERFALLS, Camera:GE_SET_CAMERA, Wildlife:GE_SET_WILDLIFE, Sound:GE_SET_SOUND },
  postDefaults:{bloom:.5,bloomThresh:1.35,rays:.15,raySamples:40,vignette:.15,sharpen:.25},
  presets:GE_PRESETS,
  buttons:[ ['Regenerate world',()=>{ GameEngine.regen=true; GameEngine.build(state.game_engine.fx); }], ['Settle water',()=>GameEngine.settle(state.game_engine.fx,500)], ['Drain water',()=>GameEngine.drain()], ['Next camera mode',()=>GameEngine.playCycle(state.game_engine.fx)], ['Next object effect',()=>GameEngine.orbNext(state.game_engine.fx,1)], ['Next spot light',()=>GameEngine.spotNext(state.game_engine.fx)], ['Time each pass (30 frames)',()=>GameEngine.profStart()], ['Clear shots',()=>{ GameEngine.balls=[]; }], ['Apply climate (materials + plants)',()=>GameEngine.applyClimate(state.game_engine.fx,true)],
    ['Random plants',()=>{ state.game_engine.fx.plantSeed=1+Math.floor(Math.random()*998); }], ['Import map',()=>GameEngine.importMap(state.game_engine.fx)], ['Export map',()=>GameEngine.exportMap(state.game_engine.fx)] ],
  init(){ const N=GE_N;
    /* every core shader program, built from the systems' own shader files (GE_PROG.<name>, filled by <system>/shaders.js) in this order */
    this.p={}; for(const k of ['flux','depth','act','shore','skyGen','bgCube','bgTex','final','csBake','road','tDepth','terrain','water','pBake','pSprite','pDepth','plant']) this.p[k]=GE_PROG[k]();
    this.veg={sets:[],queue:[],total:0,sig:'',tex:{},cnt:[0,0,0,0,0,0]}; this.tx={res:0,sig:[],queue:[],tile:[],depth:[],fix:[]};
    this.T=fbo(N,N,{fmt:FULL,filter:gl.LINEAR}); this.W=dfbo(N,N,{fmt:FULL,filter:gl.LINEAR}); this.Fl=dfbo(N,N,{fmt:FULL,filter:gl.NEAREST}); this.Sh=dfbo(N,N,{filter:gl.LINEAR});
    this.A1=fbo(16,16,{fmt:FULL,filter:gl.NEAREST}); this.A2=fbo(1,1,{fmt:FULL,filter:gl.NEAREST});
    this.plT=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,this.plT); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,N,N,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    for(const k of ['TEXTURE_MIN_FILTER','TEXTURE_MAG_FILTER']) gl.texParameteri(gl.TEXTURE_2D,gl[k],gl.LINEAR); for(const k of ['TEXTURE_WRAP_S','TEXTURE_WRAP_T']) gl.texParameteri(gl.TEXTURE_2D,gl[k],gl.CLAMP_TO_EDGE);
    this.plT2=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,this.plT2); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,N,N,0,gl.RGBA,gl.UNSIGNED_BYTE,null); for(const k of ['TEXTURE_MIN_FILTER','TEXTURE_MAG_FILTER']) gl.texParameteri(gl.TEXTURE_2D,gl[k],gl.LINEAR); for(const k of ['TEXTURE_WRAP_S','TEXTURE_WRAP_T']) gl.texParameteri(gl.TEXTURE_2D,gl[k],gl.CLAMP_TO_EDGE);
    this.atlas=FXR.shadowAtlas(2048); this.sky=FXR.refl.cube(256); this.envSig='';
    this.Tbuf=new Float32Array(N*N*4); this.HW=new Float32Array(N*N); this.OC=new Uint8Array(N*N);
    this.time=0; this.ot=0; this.frameN=0; this.brush=[0,0,-9]; this.act=0; this.live=true; this.calm=0; this.liveT=0; this.state=''; }
};


/* Predator Engine · renderer · its core shader programs (split out of the core's init in v105). Each is built once, at the engine's init: GE_PROG.<name>() -> this.p.<name> */
GE_PROG.final=()=>geProgram(GE_HEAD+`in vec2 vUv; out vec4 o; ${FXR.glsl.cam} uniform sampler2D uScene,uCl,uM,uSky; uniform samplerCube uSkyCube; uniform vec2 uPx,uClK,uDF; uniform vec4 uSlab,uLens,uFl; uniform vec3 uFlC,uSkyTD; uniform float uFogSky; uniform vec3 uPRo,uPF,uPR,uPU; uniform sampler2D uLx; uniform vec3 uLxK; uniform float uNight,uDeep,uWB,uFade,uAE; ${GE_WAVES} ${GE_UW} uniform float uTime,uUWb,uAnime; uniform vec2 uAur; uniform vec3 uSunC2,uInkFar;
#ifdef GE_FFTSEA
        uniform sampler2D uFC;
#endif
        /* the sea surface exactly as the water mesh draws it: the waves at the mesh's own vertices (uUWg = cell size, half the map, N, stride), faded by the ocean mask and
           the depth there as the mesh's vertex shader fades them, blended across the cell. The waterline and the swimmer then agree with what is on screen. */
        uniform sampler2D uWT,uWW,uWkT; uniform vec4 uUWg,uWkR; uniform float uOcOn;
        float uwVert(ivec2 c){ vec2 x=(vec2(c)+.5)*uUWg.x-uUWg.y; vec4 t=texelFetch(uWT,c,0); float d=texelFetch(uWW,c,0).r, k=t.a*smoothstep(.3,4.,d); if(k<=0.) return 0.;
#ifdef GE_FFTSEA
          vec3 lod=log2(max(vec3(uUWg.x*uUWg.w)/(uFL.xyz/uFL.w),vec3(1.))); vec2 u=x; for(int i=0;i<3;i++){ vec3 dd=textureLod(uFD,vec3(u/uFL.x,0.),lod.x).xyz+textureLod(uFD,vec3(u/uFL.y,1.),lod.y).xyz; u=x-dd.xz; } return geFD(u,lod).y*k;
#else
          vec2 g; float cr; vec2 wu=(x-uWkR.xy)/uWkR.z; float wh=uWkR.w>.5&&wu.x>0.&&wu.y>0.&&wu.x<1.&&wu.y<1.?textureLod(uWkT,wu,0.).x:0.; return geWave(x,uTime,g,cr)*k+wh;   /* and the boat's wake (v147: added unmasked, as the water mesh adds it) */
#endif
        }
        float uwLevel(vec2 x){
#ifdef GE_FFTSEA
          if(uOcOn>.5){ /* the ocean surface (water/ocean_surface.js): the sea's height over this point, as the sea demo's waterHeight finds it, dying down at the shore as the mesh's waves do; it carries on past the map */
            vec2 uv=x/(uUWg.y*2.)+.5, e=abs(uv-.5); float edge=smoothstep(.42,.5,max(e.x,e.y)), k=1.; if(edge<1.){ float d=max(textureLod(uWW,uv,0.).r,-textureLod(uWT,uv,0.).r); k=mix(smoothstep(.15,4.5,d),1.,edge); }
            vec2 wu=(x-uWkR.xy)/uWkR.z; float wh=uWkR.w>.5&&wu.x>0.&&wu.y>0.&&wu.x<1.&&wu.y<1.?textureLod(uWkT,wu,0.).x:0.;   /* the boat's wake (water/sea_wake.js) */
            return uUW.y+(geFH(x)+wh)*k*uUW.z; }
#endif
          if(max(abs(x.x),abs(x.y))>uUWg.y) return uUW.y;   /* past the map the sea is the planet's flat surface */
          float st=uUWg.w, N=uUWg.z; vec2 u=(x+uUWg.y)/uUWg.x-.5, i0=floor(u/st)*st, f=clamp((u-i0)/st,0.,1.); ivec2 c=ivec2(clamp(i0,vec2(0.),vec2(N-1.))), e=ivec2(int(st));
          ivec2 c1=min(c+ivec2(e.x,0),ivec2(int(N)-1)), c2=min(c+ivec2(0,e.y),ivec2(int(N)-1)), c3=min(c+e,ivec2(int(N)-1));
          float a=uwVert(c), b=uwVert(c1), cc=uwVert(c2), d=uwVert(c3);   /* v147: the mesh's own two triangles per cell (diagonal corner to corner), not bilinear: the lens's waterline now meets the drawn surface exactly, no band where the cut surface shows the bed behind it */
          return uUW.y+(f.x>=f.y?a+(b-a)*f.x+(d-b)*f.y:a+(cc-a)*f.y+(d-cc)*f.x)*uUW.z; }
        float uwCaus(vec2 sp,float dep){
#ifdef GE_FFTSEA
          return textureLod(uFC,sp/uFL.y,clamp(log2(1.+dep*.35),0.,5.)).g;   /* the FFT ocean's own caustics map */
#else
          vec2 cp=sp*.55; float ca=noise(vec3(cp+uTime*.35,uTime*.5)), cb=noise(vec3(cp*1.7-uTime*.3+4.,uTime*.4)); return .85+pow(max(1.-abs(ca-cb)*2.,0.),8.)*2.;   /* the seabed's caustics */
#endif
        }
        /* sea-state-ocean's waterline: where this pixel's ray meets a lens plane 0.9 m ahead, how far above the water that point is (below zero: under water there) */
        float uwSide(vec2 uv){ if(uUW.x<1.5) return uUW.x>.5?-1.:1.; vec3 rd=rayDir(uv), pn=uRo+rd*(.9/max(dot(rd,uF),.05)); return pn.y-uwLevel(pn.xz); }
        /* under water: the scene fades with distance into the light scattered in the water, plus shafts where the caustics focus the sun */
        vec3 uwApply(vec3 col,vec2 uv,float D,float under,bool rays){ if(under<=0.) return col; vec3 rd=rayDir(uv); float d=D>5.5e4?3000.:min(D,3000.); vec3 T=exp(-uUWs*d), sh=vec3(0.);
          if(rays){ float tmax=min(d,50.), jit=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+uTime*7.13), sy=max(uUWr.y,.15), tp=0.;
            for(int i=0;i<10;i++){ float u=(float(i)+jit)/10., t=tmax*u*u, dt=t-tp; tp=t; vec3 p=uRo+rd*t; float dep=max(uUW.y-p.y,0.), upd=dep/sy; sh+=(max(uwCaus(p.xz+uUWr.xz*upd,dep)-.85,0.)*2.2+.08)*dt*exp(-uUWs*(upd+t)); }
            sh*=uSunC2*uwHG(dot(rd,uUWr),.8)*.09; }
          return mix(col,col*T+uwScatter(rd,max(uUW.y-uRo.y,0.))*(1.-T)+sh,under); }

        float Lm(vec3 c){ return dot(c/(1.+c),vec3(.299,.587,.114)); }
        /* distance haze ends in the sky that is actually behind it, so the far sea meets the cloud engine's horizon without a seam. Sky pixels (huge distance) map to the
           sky texture too, which keeps filtered taps across the horizon clean; each sky pixel is held close to the rows above and below it, which drops the flecks of the cloud engine's own ground */
        float fadeK(float d){ return uFade>0.?smoothstep(.7,.995,1.-exp(-d*uFade)):0.; }
        vec3 skyAt(vec2 uv){ vec3 c=texture(uSky,uv).rgb, a=(texture(uSky,uv+vec2(0.,2.5*uPx.y)).rgb+texture(uSky,uv-vec2(0.,2.5*uPx.y)).rgb+texture(uSky,uv+vec2(0.,5.*uPx.y)).rgb+texture(uSky,uv-vec2(0.,5.*uPx.y)).rgb)*.25; return clamp(c,a*.88,a*1.12); }
        /* distance fog near the ground (uDF = where it starts, where it is complete): far land and sea fade into the sky behind them, so the horizon, the edge of detail and
           distant pop-in are never seen sharp. Its distance grows with the camera's height, so views from above stay clear */
        float dfK(float d){ return uDF.y>0.?smoothstep(uDF.x,uDF.y,d):0.; }
        vec3 fogSky(vec2 uv){ if(uFogSky>.5) return skyAt(uv); vec3 rd=rayDir(uv); return textureLod(uSkyCube,normalize(vec3(rd.x,max(rd.y,.015),rd.z)),0.).rgb; }
        /* distances are read from the nearest texel, never filtered: a filtered tap across an edge between something near and the sky (6.5e4) makes up a distance of
           tens of km, which the fog then paints as a dark or hazy line (it showed inside see-through effects); colours are still filtered */
        float Dn(vec2 uv){ return texelFetch(uScene,ivec2(clamp(uv,0.,.99999)*vec2(textureSize(uScene,0))),0).a; }
        /* the aurora: curtains of light high over the night sky, folded and streaked into rays, green low and violet high (cheap: 14 layers of noise along the view ray) */
        vec3 geAurora(vec3 rd,float t){ if(rd.y<.03) return vec3(0.); vec3 acc=vec3(0.); for(int i=0;i<14;i++){ float fi=float(i)/14., h=1.+fi*.6; vec2 p=rd.xz/rd.y*h*.35;
            float w=p.y+.55*sin(p.x*.6+t*.03)+.25*sin(p.x*1.7-t*.05)+.3*(noise(vec3(p*1.3,t*.02))-.5), band=exp(-w*w*16.), rays=.15+1.6*pow(noise(vec3(p.x*11.,fi*4.,t*.12)),2.5);
            acc+=mix(vec3(.08,1.,.42),vec3(.6,.18,.95),fi*fi)*band*rays*(1.-fi); } return acc*smoothstep(.03,.25,rd.y)*.06; }
        float geInvZ(vec2 uv){ return 1./max(Dn(uv)*max(dot(rayDir(uv),uF),.05),.05); }   /* 1 / view depth: straight across a flat surface on screen (the anime look's ink outlines) */
        vec3 S(vec2 uv){ vec4 q=texture(uScene,uv); q.a=Dn(uv); if(q.a>5.5e4) return q.rgb; float f=max(uFogSky>.5?fadeK(q.a):0.,dfK(q.a)); return f>0.?mix(q.rgb,fogSky(uv),f):q.rgb; }
        vec3 SW(vec2 uv){ return uwApply(S(uv),uv,Dn(uv),uwSide(uv)<0.?1.:0.,false); }
        /* drops left on the lens after surfacing: each refracts the image behind it, with a small highlight */
        vec3 uwDrops(vec2 uv,vec3 col,float sc,float seed){ vec2 asp=vec2(uAspect,1.), p=uv*asp*sc+vec2(0.,uTime*.02*sc/7.), id=floor(p), f=fract(p)-.5; vec3 h=fract(sin(vec3(id.x*71.3+id.y*17.9+seed)*vec3(12.9898,78.233,37.719))*43758.5453);
          if(h.z>uUW.w) return col; vec2 c=(h.xy-.5)*.5; float r=mix(.12,.3,h.x*h.y); vec2 q=(f-c)/r; float d2=dot(q,q); if(d2>=1.) return col;
          float z=sqrt(1.-d2); vec2 off=-q*(1.-z*.6)*r/(asp*sc)*1.6; vec3 dc=SW(uv+off)*(.78+.3*z)+vec3(1.)*pow(max(0.,1.-length(q-vec2(-.35,.4))*2.2),4.)*.6; return mix(col,dc,1.-smoothstep(.8,1.,d2)); }
        uniform vec3 uFish;   /* the fisheye lens (camera/pe_lens.js): strength, half-diagonal angle of the view drawn, aspect */
        vec2 geUvIn(){ return vUv; } vec2 vUvF;
        /* an equidistant fisheye from the wider rectilinear view: the distance from the centre is the angle, so the middle is magnified and the corners squeezed (corners stay corners) */
        vec2 geFish(vec2 uv){ if(uFish.x<=0.) return uv; vec2 d=(uv-.5)*vec2(uFish.z,1.); float R=length(vec2(uFish.z,1.))*.5, r=length(d); if(r<1e-5) return uv; float rs=tan(r/R*uFish.y)/tan(uFish.y)*R; return d*mix(1.,rs/r,uFish.x)/vec2(uFish.z,1.)+.5; }
#define vUv vUvF
void main(){ vUvF=geFish(geUvIn()); vec4 m=texture(uScene,vUv); m.a=Dn(vUv); float fd=m.a<5.5e4?max(uFogSky>.5?fadeK(m.a):0.,dfK(m.a)):1.; vec3 col=S(vUv);
          if(uSlab.w>.5){ vec3 nw=S(vUv+vec2(-1.,-1.)*uPx), ne=S(vUv+vec2(1.,-1.)*uPx), sw=S(vUv+vec2(-1.,1.)*uPx), se=S(vUv+vec2(1.,1.)*uPx);
            float a=Lm(nw), b=Lm(ne), c=Lm(sw), d=Lm(se), e=Lm(col), mn=min(e,min(min(a,b),min(c,d))), mx=max(e,max(max(a,b),max(c,d)));
            vec2 dir=vec2(-((a+b)-(c+d)),(a+c)-(b+d)); float rc=1./(min(abs(dir.x),abs(dir.y))+max((a+b+c+d)*.03125,1./128.)); dir=clamp(dir*rc,vec2(-8.),vec2(8.))*uPx;
            vec3 A=.5*(S(vUv+dir*(1./3.-.5))+S(vUv+dir*(2./3.-.5))), B=A*.5+.25*(S(vUv-dir*.5)+S(vUv+dir*.5)); float lb=Lm(B); col=(lb<mn||lb>mx)?A:B; }
          /* Lens (each costs nothing when its setting is 0). uLens = depth-of-field aperture, focus distance (0 = whatever is at the centre of the view), motion blur shutter, chromatic aberration.
             The scene's alpha is each pixel's distance from the camera, which is all three of these need. */
          if(uLens.w>0.){ vec2 dc=(vUv-.5)*uLens.w*.006*dot(vUv-.5,vUv-.5)*4.; col=vec3(S(vUv+dc).r,col.g,S(vUv-dc).b); }   /* chromatic aberration: red and blue pulled apart toward the corners */
          if(uLens.z>0.){ /* camera motion blur: where this point was on screen last frame (from its distance and last frame's camera), blurred along the way it moved */
            vec3 wp=uRo+rayDir(vUv)*min(m.a,3e4)-uPRo; float z=dot(wp,uPF); if(z>.05){ vec2 pv=vec2(dot(wp,uPR)/uAspect,dot(wp,uPU))/z*uZoom*.5+.5, vel=clamp((vUv-pv)*uLens.z,vec2(-.06),vec2(.06));
              if(dot(vel,vel)>1e-7){ vec3 acc=col; for(int i=1;i<6;i++) acc+=S(vUv-vel*(float(i)/5.)); col=acc/6.; } } }
          if(uLens.x>0.){ /* depth of field: the further a point is from the focus distance (in lens terms, 1/d), the wider it is spread */
            float fd0=uLens.y>0.?uLens.y:texture(uScene,vec2(.5,.48)).a, coc=min(abs(1./max(fd0,.5)-1./max(m.a,.5))*uLens.x*900.,14.);
            if(coc>.6){ vec3 acc=col; float wsum=1.; for(int i=0;i<10;i++){ float an=float(i)*2.39996, rr=sqrt((float(i)+.5)/10.)*coc; vec2 uv2=vUv+vec2(cos(an),sin(an))*rr*uPx; float d2=Dn(uv2), c2=min(abs(1./max(fd0,.5)-1./max(d2,.5))*uLens.x*900.,14.), w2=d2<m.a-.5?smoothstep(.3,2.,c2):1.;   /* a sharp thing in front does not smear over the blur behind it */
                acc+=S(uv2)*w2; wsum+=w2; } col=mix(col,acc/wsum,smoothstep(.6,2.,coc)); } }
          /* clouds are real volumes above the world: where the view ray enters the cloud layer before it reaches the scene, lay the cloud buffer over it */
          if(uSlab.z>.5&&m.a<5e4){ vec3 rd=rayDir(vUv); float t0=0.; if(uRo.y<uSlab.x) t0=rd.y>1e-4?(uSlab.x-uRo.y)/rd.y:1e9; else if(uRo.y>uSlab.y) t0=rd.y<-1e-4?(uSlab.y-uRo.y)/rd.y:1e9;
            float k=smoothstep(t0,t0*1.1+25.,m.a)*(1.-fd)*uClK.x*(1.-smoothstep(uClK.y*.6,uClK.y,t0)); if(k>0.){ vec4 c=texture(uCl,vUv); float ex=clamp(.33/pow(max(exp(texture(uM,vec2(.5)).r),1e-4),.8),.004,mix(mix(60.,600.,uNight),16.,uDeep));
              col=mix(col,col*c.a+c.rgb*ex*mix(vec3(1.),vec3(.93,1.,1.09),uWB)*.81,k); } }
          /* light shafts and the spot's beam (drawn at quarter size by ge_lights.js): five taps, each weighted by how close its distance is to this pixel's, so the light does not bleed across edges */
          if(uLxK.x>.5){ float dc=max(m.a,.1); vec3 ls=vec3(0.); float ws=0.;
            for(int i=0;i<5;i++){ vec2 o=i==0?vec2(0.):vec2(i==1?1.:i==2?-1.:0.,i==3?1.:i==4?-1.:0.)*uLxK.yz*1.6; vec4 q=texture(uLx,vUv+o); float wq=(i==0?2.:1.)/(.03+abs(q.a-dc)/dc); ls+=q.rgb*wq; ws+=wq; }
            col+=ls/ws; }
          /* the anime look: ink outlines where the depth breaks (silhouettes of rocks, the boat and the nearer crests). 1 / view depth runs straight across any flat surface on
             screen, so its second difference is zero there and only real steps and creases are left; it is scaled to a jump relative to the distance and fades out far away (the sea demo's FS_FINAL) */
          if(uAur.x>0.&&m.a>5.5e4) col+=geAurora(rayDir(vUv),uAur.y)*uAur.x;   /* sky pixels only */
          if(uAnime>0.){ float w0=geInvZ(vUv), lap=abs(geInvZ(vUv-vec2(uPx.x,0.))+geInvZ(vUv+vec2(uPx.x,0.))-2.*w0)+abs(geInvZ(vUv-vec2(0.,uPx.y))+geInvZ(vUv+vec2(0.,uPx.y))-2.*w0), z=1./w0;
            float ink=smoothstep(.05,.1,lap*z)*(1.-smoothstep(uInkFar.x,uInkFar.y,z)); col=mix(col,col*vec3(.05,.08,.16),ink*uInkFar.z*uAnime);
            float lu=dot(col,vec3(.2126,.7152,.0722)); col=max(mix(vec3(lu),col,1.+.28*uAnime),0.); }   /* and the colours a little stronger, as the demo's final pass has them */
          if(uUW.x>.5){ float s=uwSide(vUv), px=s/max(fwidth(s),1e-7), under=clamp(.5-px,0.,1.); col=uwApply(col,vUv,m.a,under,true);
            /* the meniscus band where the waterline crosses the lens: it refracts and magnifies, splits the colours a little and has a bright rim */
            float bw=uUWb, ax=abs(px); if(uUW.x>1.5&&ax<bw*3.){ vec2 g=vec2(dFdx(px),dFdy(px)); float gl2=length(g); vec2 nb=gl2>1e-4?g/gl2:vec2(0.,1.), tg=vec2(nb.y,-nb.x); float x=px/bw, al=dot(vUv/uPx,tg);
              float wob=.75+.25*sin(al*.05+uTime*2.1)*sin(al*.013-uTime*.7), prof=exp(-x*x*.7); vec2 off=-nb*x*prof*wob*bw*1.25*uPx;
              vec3 b=vec3(SW(vUv+off*1.1).r,SW(vUv+off).g,SW(vUv+off*.9).b), bl=SW(vUv+off+tg*2.*uPx)+SW(vUv+off-tg*2.*uPx); b=mix(b,bl*.5,.35); b*=1.-.55*exp(-x*x*10.);
              float rim=exp(-(x-.55)*(x-.55)*14.)+.6*exp(-(x+.7)*(x+.7)*10.); b+=(b*.6+.05)*rim; col=mix(col,b,1.-smoothstep(1.6,3.,ax/bw)); } }
          /* Lens flare from the sun (uFl = style, strength, the sun's place on screen; uFlC = its colour). How much of it shows depends on how much of the sun's disc is
             actually bright on screen, so the flare fades as the sun slips behind land, the planet or a cloud. All of it is bright enough to pass through the bloom. */
          if(uFl.x>.5&&uFl.y>0.){ vec2 sp=uFl.zw, e=vec2(uAspect,1.); float v=0.;
            for(int i=0;i<5;i++){ vec2 q=sp+vec2(i==1?1.:i==2?-1.:0.,i==3?1.:i==4?-1.:0.)*.004/e; if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.) v+=smoothstep(2.5,9.,dot(texture(uScene,q).rgb,vec3(.3,.6,.1))); }
            v*=.2*smoothstep(-.05,.08,min(min(sp.x,1.-sp.x),min(sp.y,1.-sp.y)))*.55;
            if(v>.001){ vec2 d=(vUv-sp)*e, ax=(vec2(.5)-sp)*e; float r=length(d), an=atan(d.y,d.x), st=uFl.x; vec3 f=vec3(0.);
              if(st<1.5){ f+=uFlC*(exp(-r*16.)*.25+exp(-r*45.)*.8);
                for(int i=0;i<7;i++){ float fi=float(i), k=fract(fi*.618+.17)*2.2-.25, sz=.012+.07*fract(fi*.371+.4); vec3 gc=.5+.5*cos(6.2832*(fi*.19+vec3(0.,.33,.67)));
                  float gr=length(d-ax*k*2.); f+=gc*smoothstep(sz,sz*.8,gr)*(.25+.75*smoothstep(sz*.45,sz*.95,gr))*.11; }   /* ghosts along the line through the centre, brighter at their rims */
                float hr=length(d-ax*2.); f+=(.5+.5*cos(6.2832*(hr*3.+vec3(0.,.33,.67))))*smoothstep(.03,0.,abs(hr-.38))*.06;   /* a faint rainbow halo */
                f+=uFlC*pow(abs(cos(an*3.)),90.)*exp(-r*9.)*.6; }
              else if(st<2.5){ f+=uFlC*exp(-r*18.)*.25+vec3(.35,.55,1.)*exp(-abs(d.y)*220.)*exp(-abs(d.x)*1.6)*1.1+vec3(.6,.75,1.)*exp(-abs(d.y)*900.)*exp(-abs(d.x)*4.)*1.5;   /* a long blue streak across the frame */
                for(int i=0;i<3;i++){ float fi=float(i); vec2 gp=d-ax*(.6+fi*.7)*2.; f+=vec3(.3,.5,1.)*exp(-pow(length(gp*vec2(.35,1.))/(.02+fi*.015),2.))*.12; } }
              else if(st<3.5){ float sp1=pow(abs(cos(an*3.)),70.)+.6*pow(abs(cos(an*3.+.5236)),110.), jit=.65+.35*noise(vec3(an*9.,0.,1.));
                f+=uFlC*(exp(-r*16.)*.22+sp1*jit*exp(-r*3.6)*.85+exp(-r*45.)*1.1);   /* diffraction spikes from a six-bladed aperture */
                for(int i=0;i<3;i++){ float fi=float(i), sz=.02+.02*fi; float gr=length(d-ax*(.7+fi*.55)*2.); f+=vec3(.5,.7,1.)*smoothstep(sz,sz*.7,gr)*.08; } }
              else if(st<4.5) f+=uFlC*(exp(-r*5.)*.2+exp(-r*16.)*.5);   /* soft glare */
              else { /* the Lens Flare effect's chain: ghost discs and hexagons mirrored through the centre, a chromatic halo, a streak, a starburst and lit dirt on the lens.
                        weights per style: ghosts, halo, streak, star (w) and dirt (wd) */
                vec4 w=st<5.5?vec4(1.,1.,.6,.7):st<6.5?vec4(1.7,.35,0.,.3):st<7.5?vec4(.45,.3,.25,.45):vec4(.6,.4,2.,.5); float wd=st<5.5?.5:st<6.5?0.:st<7.5?1.7:.3, allHex=st>5.5&&st<6.5?1.:0.;
                vec3 tn=st>7.5?vec3(.25,.6,1.):vec3(.6,.72,1.); f+=uFlC*(exp(-r*16.)*.22+exp(-r*45.)*1.);
                for(int i=0;i<7;i++){ float k=float(i), pos=.35+k*.28-(k>3.?.1:0.), rad=.03+.05*fract(sin(k*91.7)*437.5)+.02*k*(k>4.?1.:.3); vec2 g=d-ax*pos*2., ga=abs(g);
                  float gd=(allHex>.5||i==2||i==5)?max(dot(ga,vec2(.5,.866)),ga.x):length(g); vec3 tc=mix(tn,vec3(1.,.6,.3),fract(sin(k*37.1)*913.7));
                  f+=tc*(smoothstep(rad,rad*.8,gd)*.08+smoothstep(.006,0.,abs(gd-rad))*.06)*w.x; }
                f+=vec3(smoothstep(.02,0.,abs(r-.32)),smoothstep(.02,0.,abs(r-.3312)),smoothstep(.02,0.,abs(r-.3424)))*.12*w.y;
                f+=mix(tn,uFlC,.3)*exp(-abs(d.y)*120.)*exp(-abs(d.x)*1.8)*w.z*.6;
                f+=uFlC*(pow(abs(cos(an*3.)),60.)+pow(abs(cos(an*5.+.3)),90.)*.6+noise(vec3(an*40.,0.,1.))*.3)*exp(-r*5.)*w.w*.5;
                float dt=smoothstep(.55,.8,noise(vec3(vUv*8.,3.))*.6+noise(vec3(vUv*17.,5.))*.4)+step(.997,fract(sin(dot(floor(vUv*vec2(60.,40.)),vec2(12.99,78.23)))*43758.5))*.5;
                f+=uFlC*dt*exp(-r*2.5)*wd*.35; }
              col+=f*v*uFl.y; } }
          if(m.a>=5.5e4) col*=1.+uSkyTD;   /* the sky's colour controls, for the skies that are not painted from them (volumetric, atmospheric): sky pixels only; 0 = no change */
          if(uUW.w>0.){ col=uwDrops(vUv,col,7.,3.); col=uwDrops(vUv,col,13.,9.); }
          o=vec4(col*uAE,1.); }   /* auto exposure (ge_exposure.js) */`);

/* Predator Engine · sky · its core shader programs (split out of the core's init in v105). Each is built once, at the engine's init: GE_PROG.<name>() -> this.p.<name> */
GE_PROG.skyGen=()=>geProgram(RL_HEAD+`in vec2 vUv; out vec4 o; uniform vec3 uSunL,uSunC; ${FXR.glsl.cam} ${RL_SKY}
        void main(){ vec3 rd=rayDir(vUv), c=skyCol(rd); float mu=dot(rd,uSunL);
          /* the bright haze round the sun (Mie forward scattering, as in the atmospheric sky), fading below the horizon and once the sun has set */
          c+=uSunC*.018*.4224/pow(max(1.5776-1.52*mu,1e-3),1.5)*smoothstep(-.05,.1,rd.y)*smoothstep(-.2,.05,uSunL.y); o=vec4(c,1.); }`);

GE_PROG.bgCube=()=>geProgram(GE_HEAD+`in vec2 vUv; layout(location=0) out vec4 o0; ${FXR.glsl.cam} uniform samplerCube uSkyCube; void main(){ o0=vec4(textureLod(uSkyCube,rayDir(vUv),0.).rgb,6e4); }`);

GE_PROG.bgTex=()=>geProgram(GE_HEAD+`in vec2 vUv; layout(location=0) out vec4 o0; uniform sampler2D uS; void main(){ o0=vec4(texture(uS,vUv).rgb,6e4); }`);

GE_PROG.csBake=()=>geProgram(RL_HEAD+`in vec2 vUv; out vec4 o; uniform vec3 uSunL; uniform float uHalf;
        void main(){ vec2 xz=(vUv*2.-1.)*uHalf+uSunL.xz*(700./max(uSunL.y,.15)), cp=xz/700.*1.4; o=vec4(1.-.85*smoothstep(.5,.85,fbm(vec3(cp,1.7),5))); }`);

/* Predator Engine · terrain · its core shader programs (split out of the core's init in v105). Each is built once, at the engine's init: GE_PROG.<name>() -> this.p.<name> */
/* the terrain mesh's vertex shader (shared by the terrain, its depth pass and the roads) */
const GE_TVS=`#version 300 es
      precision highp float; precision highp int; precision highp sampler2D; invariant gl_Position; uniform sampler2D uT; uniform mat4 uVP; ${GE_GRID} ${GE_BEND} out vec3 vP;
      void main(){ bool e; ivec2 c=geCell(e); vec2 xz=geXZ(c,e); float h=texelFetch(uT,c,0).r; if(geT>0.){ xz=mix(xz,geXZ(geC1,e),geT); h=mix(h,texelFetch(uT,geC1,0).r,geT); } vP=vec3(xz.x,h,xz.y); gl_Position=uVP*vec4(geBend(vP),1.); }`;

GE_PROG.tDepth=()=>geProgram(`#version 300 es
        precision highp float; in vec3 vP; out vec4 o; void main(){ o=vec4(0.); }`,GE_TVS);

GE_PROG.terrain=()=>geProgram(GE_HEAD+`in vec3 vP; layout(location=0) out vec4 o0; ${GE_COMMON}
        uniform sampler2D uT,uW,uSh,uPlants,uPlants2; uniform vec4 uMA[${GE_NL}],uMB[${GE_NL}],uPal[${GE_NL}],uBrush; uniform vec4 uSw; uniform vec2 uMacro; uniform float uBeachH,uRockS,uSnowH,uBlend,uBlendN,uCaust,uWetI,uClipY; uniform float uOcOn;
#ifdef GE_FFTSEA
        uniform highp sampler2DArray uFG; uniform vec4 uFL;
#endif
        ${GE_CAUS} ${GE_CEL}
 uniform int uView,uSteep,uN,uClip;
        uniform sampler2DArray uMat,uMat2; uniform sampler2D uRel,uRelM,uMac; uniform vec3 uMacD; uniform int uBake; uniform float uGI,uHB,uBump,uLodD,uNrm,uPar,uPom,uUnder,uRelK,uRelO,uRelS; uniform vec3 uTS; float gH,gDist,gRo,gAo; vec3 gN,gE; vec2 gNx,gPo;${GE_PRINT_FS}${GE_NOISE_T}
        /* one tileable material per id (albedo + height in alpha). Rock is triplanar so cliffs do not stretch; a second, larger-scale sample and slow noise hide the repeat */
        vec2 gDx,gDy;
        /* a tile sampled without a visible repeat (after Inigo Quilez): slow noise picks two of eight shifted copies and cross-fades them, keeping the stronger features */
        /* parallax occlusion: from the top of the relief, step the view ray down into the texture until it is under the surface, then interpolate the crossing.
           d = how far a point at height h shows from its own place, per unit of (h - .5). gPN = steps for this pixel (1 = the single offset step) */
        float gPN=1.;
        vec2 pomUV(float L,vec2 u,vec2 d,vec2 dx,vec2 dy){ float st=1./gPN, s=1., sp=1., hp=1.; vec2 q=u+d*.5; float h=textureGrad(uMat,vec3(q,L),dx,dy).a;
          for(int i=0;i<8;i++){ if(float(i)>=gPN||h>=s) break; sp=s; hp=h; s-=st; q=u+d*(s-.5); h=textureGrad(uMat,vec3(q,L),dx,dy).a; }
          float a0=sp-hp, a1=s-h; return u+d*(mix(sp,s,clamp(a0/max(a0-a1,1e-4),0.,1.))-.5); }
        vec4 matTex(float L,vec2 uv,float sc){ vec2 q=mat2(.8,.6,-.6,.8)*uv; float k=(noise(vec3(q*.17,L*5.3))*.65+noise(vec3(q.yx*.47+9.,L*2.1))*.35)*8., i=floor(k), f=fract(k);
          /* each copy is shifted and also mirrored, so neighbouring patches never line up */
          vec2 oa=sin(vec2(3.,7.)*i), ob=sin(vec2(3.,7.)*(i+1.)), fa=vec2(mod(i,2.)<1.?1.:-1.,mod(i,4.)<2.?1.:-1.), fc=vec2(mod(i+1.,2.)<1.?1.:-1.,mod(i+1.,4.)<2.?1.:-1.);
          vec2 ua=uv*fa+oa, ub=uv*fc+ob, dxa=gDx*sc*fa, dya=gDy*sc*fa, dxb=gDx*sc*fc, dyb=gDy*sc*fc; vec4 a=textureGrad(uMat,vec3(ua,L),dxa,dya), b=textureGrad(uMat,vec3(ub,L),dxb,dyb);
          if(dot(gPo,gPo)>0.){ if(gPN>1.5){ ua=pomUV(L,ua,gPo*sc*fa,dxa,dya); ub=pomUV(L,ub,gPo*sc*fc,dxb,dyb); } else { ua+=gPo*sc*fa*(a.a-.5); ub+=gPo*sc*fc*(b.a-.5); } a=textureGrad(uMat,vec3(ua,L),dxa,dya); b=textureGrad(uMat,vec3(ub,L),dxb,dyb); }   /* parallax: near the camera an occlusion march, further out each copy slides toward the eye by its own height */
          float w=smoothstep(.2,.8,f-.1*((a.r+a.g+a.b)-(b.r+b.g+b.b)));
          if(gDist<uLodD){ vec4 na=textureGrad(uMat2,vec3(ua,L),dxa,dya), nb=textureGrad(uMat2,vec3(ub,L),dxb,dyb); na.xy=(na.xy*2.-1.)*fa; nb.xy=(nb.xy*2.-1.)*fc; vec4 nm=mix(na,nb,w); float fl=1.-smoothstep(uLodD*.55,uLodD,gDist); gNx=nm.xy*fl; gRo=mix(gRo,nm.b,fl); gAo=mix(1.,nm.a,fl); }   /* the generator's normal map, roughness and occlusion */
          return mix(a,b,w); }
        /* one tileable material per id (albedo + height in alpha). As the camera pulls back the tile is swapped for a 5x larger copy of itself, so there is always a pattern to see instead of a flat repeat; rock is triplanar */
        /* Tile size does not follow each pixel's distance (that shows as the texture sliding while you zoom). The whole frame uses one size, chosen from how far the camera is;
           when that changes, the new size is faded in over about a second (uTS = size now, size coming in, how far the fade has got) */
        vec4 matS(int id,float L,vec3 p,float ss,float sc){ if(id==4||id==25){ vec3 w=pow(abs(gN),vec3(4.)); w/=w.x+w.y+w.z; return matTex(L,p.xz*ss,ss)*w.y+texture(uMat,vec3(p.zy*ss,L))*w.x+texture(uMat,vec3(p.xy*ss,L))*w.z; }
          return matTex(L,p.xz*ss+(sc>.99?0.:.37),ss); }
        vec3 matCol(int id,vec3 p,out float ro){ float s=uMB[id].a, L=float(id), sa=mix(1.,uTS.x,uMB[id].y), sb=mix(1.,uTS.y,uMB[id].y), fz=sa==sb?0.:uTS.z; vec4 t=vec4(0.); gNx=vec2(0.); gRo=uMA[id].a; gAo=1.;
          gPo=(gDist<48.&&id!=4&&id!=25&&sa>.99&&fz<.01)?gE.xz/max(gE.y,.3)*uMB[id].x*uPar*(1.-smoothstep(24.,48.,gDist)):vec2(0.);
          if(fz<1.) t=matS(id,L,p,s*sa,sa);
          if(fz>0.){ vec2 n0=gNx; float q0=gRo, a0=gAo; gPo=vec2(0.); vec4 tf=matS(id,L,p,s*sb,sb); if(fz<1.){ t=mix(t,tf,fz); gNx=mix(n0,gNx,fz); gRo=mix(q0,gRo,fz); gAo=mix(a0,gAo,fz); } else t=tf; }
          vec2 pr=mat2(.6,.8,-.8,.6)*p.xz, ps=mat2(.96,-.28,.28,.96)*p.xz; float m1=fbm(vec3(pr*.03,L*3.7),3)/.875, m2=fbm(vec3(ps*.006+3.,L*1.9),3)/.875, m3=noise(vec3(pr.yx*.19+7.,L));   /* large, medium and small colour drift, always on */
          gH=t.a; ro=gRo; vec3 c=pow(t.rgb,vec3(2.2))*mix(1.,gAo,.6)*(.7+.34*m1+.26*m2)*(.92+.16*m3); return mix(c,c*vec3(1.08,1.,.86),m2)*uMA[id].rgb; }
        /* height blend: inside a blend zone the texture that stands higher shows through first (sand fills between pebbles, grass tips over soil) */
        float hmx(float w,float h0,float h1){ return clamp(w+(h1-h0)*uHB*(1.-abs(2.*w-1.)),0.,1.); }
        void main(){ if(uClip==1&&vP.y<uClipY) discard; vec2 uc=clamp(vP.xz/uS+.5,0.,1.); float tx=1./float(uN), cell=uS*tx;
          vec4 t=texture(uT,uc), w=texture(uW,uc), sh=texture(uSh,uc);
          float hL=texture(uT,uc-vec2(tx,0.)).r, hR=texture(uT,uc+vec2(tx,0.)).r, hB=texture(uT,uc-vec2(0.,tx)).r, hT=texture(uT,uc+vec2(0.,tx)).r; /* fine relief from the erosion grid: slope the 256 height map cannot hold, so gullies and ridges shade (and turn to rock) at four times the mesh's detail */
          vec4 rl=texture(uRel,uc), rm=texture(uRelM,uc); float rk=uRelK*(1.-smoothstep(.3,1.2,w.r)); vec3 n=normalize(vec3(hL-hR-rl.x*rk*2.*cell,2.*cell,hB-hT-rl.y*rk*2.*cell));
          float dist=length(vP-uEye); if(uUnder>.5&&dist>120.&&vP.y<uUW.y-1.){ o0=vec4(0.,0.,0.,min(dist,4.9e4)); return; }   /* a diver cannot see sea bed this far: the underwater composite fogs it to the water's colour, so it is not shaded */
          vec3 V=(vP-uEye)/dist; float slope=1.-n.y, hs=vP.y-uSea, nz=fbm(vec3(vP.xz*.06,7.),3), du=max(w.r,uSeaOn*step(.5,t.a)*max(uSea-t.r,0.));   /* open sea: the simulation keeps its outer rim dry, but the sea is there (and on past the map, under the skirt) */
          /* mapping rules (material id 0 = Auto) */
          gN=n; gDist=dist; gE=-V; gDx=dFdx(vP.xz); gDy=dFdy(vP.xz); gPN=uPom>.5?clamp(ceil(5.*(1.-dist/14.)*(1.25-gE.y)),1.,5.):1.;   /* more steps close up and at low angles; the single offset step past 14 m */
          /* Far ground comes from the baked ground texture: every layer, border and rule below was blended once, from above, into one map with mipmaps.
             A distant pixel does one lookup instead of the whole blend; near the camera the blend runs live, and the two cross-fade between uMacD.x and uMacD.y metres. */
          float mk=uMacD.z*smoothstep(uMacD.x,uMacD.y,dist); vec3 col=vec3(0.), ac=vec3(0.); float ro=.9, hf=.5; vec2 nf=vec2(0.); int top=0;
          if(mk<1.){ float r0=.9,r1=.8,ra,hGr=.5,hRk=.5,hc,k,kR; vec3 cGrass=vec3(0.),cRock=vec3(0.),c1; vec2 nGr=vec2(0.),nRk=vec2(0.);
          float seaSh=smoothstep(0.,.1,sh.g)*uSeaOn, frSh=smoothstep(.04,.4,max(sh.r-sh.g,0.));
          float tanS=min(length(n.xz)/max(n.y,.2),3.), bw=1.8+5.*tanS, nz2=noise(vec3(vP.xz*.21,11.));   /* borders set by height keep about the same width on the ground however steep the bank is */
          float wB=uSeaOn*(1.-smoothstep(uBeachH-bw*.75,uBeachH+bw*.25,hs+(nz-.5)*(1.6+2.*tanS)+(nz2-.5)*bw*.5)), wR=smoothstep(uRockS-.09,uRockS+.09,slope+(nz-.5)*.1+(nz2-.5)*.05), bT=uBeachH+bw*.25,
            wD=uSeaOn*(1.-smoothstep(bT-.3,bT+1.4+bw*.9,hs+(nz2-.5)*(1.+bw*.45)+(nz-.5)*1.2)), wU=uSeaOn*(1.-smoothstep(-.3,.1,hs+(nz2-.5)*.2)), wS=smoothstep(-5.,5.,hs-uSnowH+(nz-.5)*16.)*(1.-smoothstep(.3,.6,slope));
          wR=max(wR,uRelS*smoothstep(.55,.95,rm.r+(nz2-.5)*.2)*smoothstep(.07,.16,slope));   /* where the rain cut deepest the rock is bare, even on a gentler slope */
          /* painted and climate ids over two jittered lattices (one blend zone wide, one about twice that), so every border is a broad, gradual cross-fade with a wandering edge */
          float wI[${GE_NL}]; for(int i=0;i<${GE_NL};i++) wI[i]=0.;
          for(int oc=0;oc<2;oc++){ float bz=uBlend*(oc==0?1.:2.3), fq=oc==0?.3:.11; vec2 g=uc*float(uN)/bz+(vec2(noise(vec3(vP.xz*fq,3.+float(oc)*5.)),noise(vec3(vP.xz*fq,9.+float(oc)*5.)))-.5)*uBlendN-.5+float(oc)*.37, gi=floor(g), gf=fract(g);
            for(int q4=0;q4<4;q4++){ vec2 o2=vec2(float(q4&1),float(q4>>1)); ivec2 q=clamp(ivec2((gi+o2+.5-float(oc)*.37)*bz),ivec2(0),ivec2(uN-1)); int id=clamp(int(texelFetch(uT,q,0).g+.5),0,${GE_NL-1}); vec2 ww=mix(1.-gf,gf,o2); wI[id]+=ww.x*ww.y*.5; } }
          /* sample only what this pixel can show: grass and rock are shared by the rules and the painted ids, everything else is fetched where it has weight */
          bool au=wI[0]>.002, deep=du>.7, nR=wI[4]>.002||(wR>.001&&(au||uSteep==1)), nG=wI[2]>.002||(au&&wD<.999&&!deep);
          if(nG){ cGrass=matCol(2,vP,r0); hGr=gH; nGr=gNx; }
          if(nR){ float nw=max(smoothstep(.12,.55,sh.r),uSeaOn*(1.-smoothstep(2.5,7.,hs+(nz2-.5)*2.)));   /* how much this face belongs to the water's edge: beside any water, or within a few metres of sea level */
            if(nw<.999){ cRock=matCol(4,vP,r1); hRk=gH; nRk=gNx; } if(nw>.01){ float rs; vec3 cs=matCol(25,vP,rs); cRock=mix(cRock,cs,nw); r1=mix(r1,rs,nw); hRk=mix(hRk,gH,nw); nRk=mix(nRk,gNx,nw); } }
          ac=cGrass; float aro=r0; hc=hGr; vec2 nc=nGr; kR=wR;
          if(au){   /* mapping rules (material id 0 = Auto) */
            if(wD>.001&&wB<.999&&!deep){ c1=matCol(24,vP,ra); k=hmx(wD,hc,gH); ac=mix(ac,c1,k); aro=mix(aro,ra,k); hc=mix(hc,gH,k); nc=mix(nc,gNx,k); }
            if(wB>.001&&!deep){ c1=matCol(1,vP,ra); k=hmx(wB,hc,gH); ac=mix(ac,c1,k); aro=mix(aro,ra,k); hc=mix(hc,gH,k); nc=mix(nc,gNx,k); }   /* one soft sand; where the water has run up it is only darker and glossier (below) */
            if(frSh>.001&&!deep){ c1=matCol(6,vP,ra); k=hmx(frSh*.8*(1.-wB),hc,gH); ac=mix(ac,c1,k); hc=mix(hc,gH,k); nc=mix(nc,gNx,k); }
            k=hmx(wR,hc,hRk); ac=mix(ac,cRock,k); aro=mix(aro,r1,k); hc=mix(hc,hRk,k); nc=mix(nc,nRk,k); kR=k;
            if(wS>.001){ c1=matCol(5,vP,ra); k=hmx(wS,hc,gH); ac=mix(ac,c1,k); aro=mix(aro,ra,k); hc=mix(hc,gH,k); nc=mix(nc,gNx,k); }
            k=max(smoothstep(.02,.7,du),wU*(1.-kR)); if(k>.001){ c1=matCol(7,vP,ra); ac=mix(ac,mix(c1,cRock,kR),k); aro=mix(aro,ra,k); hc=mix(hc,gH,k); nc=mix(nc,gNx,k); } }
          col=vec3(0.); ro=0.; hf=0.; top=0; nf=vec2(0.); float ws=0., tw=wI[0]; vec2 nn;
          for(int i=0;i<${GE_NL};i++){ if(wI[i]>.002){ float rr,hh; vec3 c; if(i==0){ c=ac; rr=aro; hh=hc; nn=nc; } else if(i==2){ c=cGrass; rr=r0; hh=hGr; nn=nGr; } else if(i==4){ c=cRock; rr=r1; hh=hRk; nn=nRk; } else { c=matCol(i,vP,rr); hh=gH; nn=gNx; }
              float wq=wI[i]*wI[i]*(3.-2.*wI[i])*exp((hh-.5)*uHB*6.*(1.-abs(2.*wI[i]-1.)));   /* a plain fade, pushed by texture height only inside the overlap */ col+=c*wq; ro+=rr*wq; hf+=hh*wq; nf+=nn*wq; ws+=wq; if(wI[i]>tw){ tw=wI[i]; top=i; } } }
          col/=max(ws,1e-4); ro/=max(ws,1e-4); hf/=max(ws,1e-4); nf/=max(ws,1e-4);
          if(uSteep==1){ float k2=kR*(1.-wI[0]); col=mix(col,cRock,k2); ro=mix(ro,r1,k2); hf=mix(hf,hRk,k2); nf=mix(nf,nRk,k2); }
          /* from the erosion maps: scree where material came to rest on a slope, damp dark earth along the lines the land drains by */
          float lnd=1.-smoothstep(.02,.3,du), kD=uRelS*smoothstep(.3,.8,rm.g+(nz2-.5)*.25)*(1.-kR)*smoothstep(.05,.13,slope)*lnd;
          if(kD>.01){ float rs; vec3 cs=matCol(17,vP,rs); float kq=hmx(kD,hf,gH); col=mix(col,cs,kq); ro=mix(ro,rs,kq); hf=mix(hf,gH,kq); nf=mix(nf,gNx,kq); }
          col*=1.-.28*min(uRelS,1.)*smoothstep(.5,.85,rm.b)*lnd; }
          if(uBake==1){ o0=vec4(sqrt(clamp(col,0.,1.)),ro); return; }   /* the bake stops here: colour (square-rooted, so dark ground keeps its steps) and roughness */
          if(mk>0.){ vec4 mc=texture(uMac,uc); col=mix(col,mc.rgb*mc.rgb,mk); ro=mix(ro,mc.a,mk); hf=mix(hf,.5,mk); nf*=1.-mk; }
          /* relief from the blended height (derivative bump mapping), fading with distance */
          n=normalize(n+vec3(nf.x,0.,nf.y)*uNrm*(1.-smoothstep(uLodD*.6,uLodD+.01,dist)));   /* the material's normal map, laid on the ground plane */
          if(dist<uLodD){ vec3 dpx=dFdx(vP), dpy=dFdy(vP), r1v=cross(dpy,n), r2v=cross(n,dpx); float det=dot(dpx,r1v); if(abs(det)>1e-9) n=normalize(n-(r1v*dFdx(hf)+r2v*dFdy(hf))/det*uBump/(1.+dist*.03)); }
          /* under the sea demo's ocean the bed is its sand: an even colour where the water is too deep for detail to show, ripples, grain and weed where it can
             (its FS_OPAQUE); the beach's own ground keeps its look over the first 2 m of water, and steep ground keeps its rock */
          if(uOcOn>.5&&du>.3){ float ks=smoothstep(.3,2.,du)*(1.-smoothstep(.35,.6,slope)), dw=smoothstep(-30.,-18.,-du); vec3 sa=vec3(.64,.57,.44)*.79;
            if(dw>.01&&ks>0.){ float ph=dot(vP.xz,vec2(1.3,.45))*1.9+noise(vec3(vP.xz*.35,1.7))*5., rip=sin(ph)*.6+sin(ph*2.+1.3)*.25;
              vec3 a2=vec3(.64,.57,.44)*(.65+.35*fbm(vec3(vP.xz*.08,3.1),3))*(.85+.3*noise(vec3(vP.xz*3.,5.2))); a2=mix(a2,vec3(.12,.16,.08),smoothstep(.6,.75,fbm(vec3(vP.xz*.05,7.3),3))*.7);
              sa=mix(sa,a2,dw); n=normalize(n+vec3(1.3,0.,.45)*rip*.14*dw*ks); }
            col=mix(col,sa,ks); }
          float wet=clamp(max(smoothstep(.04,.45,sh.r),step(.01,du))*uWetI,0.,1.);
          /* Swash zone: after each wave a sheet of water runs up the beach face (quick), then slides back as backwash (slower). How high it climbs is the wave run-up, set by wave
             height and wind (uSw.x). Waves come in at the wind's angle, so the sheet travels along the shore as it rises; each wave reaches a different height, which makes the cusps. */
          float swF=0., swS=0.; if(uSeaOn>.5&&uSw.x>.01&&sh.g>.02&&hs>-.4&&hs<uSw.x*1.7+.5&&du<.4){ /* a wave runs out of push about 16 m in: on a very flat shore the height it may climb is scaled down, so the sheet rolls up the beach face but no longer floods inland */
            float tS0=length(vec2(hL-hR,hB-hT))/(2.*cell), hsw=hs*max(1.,uSw.x/(tS0*16.+.3));
            vec2 wd=uSw.zw; float pq=uTime/uSw.y+dot(vP.xz,wd)*.011+noise(vec3(vP.xz*.03,1.7))*1.4, ph=fract(pq), wv=floor(pq);
            float up=ph<.3?sin(ph/.3*1.5708):pow(max(cos((ph-.3)/.7*1.5708),0.),1.35), zf=uSw.x*up*(.55+.75*noise(vec3(vP.xz*.09+wd*wv*3.7,wv)))-.05;
            swS=(1.-smoothstep(zf-.05,zf+.015,hsw))*(1.-smoothstep(.2,.4,slope))*smoothstep(-.4,-.15,hs);   /* under the sheet */
            vec2 fu=vP.xz*1.3+wd*uTime*(ph<.3?.5:.1)+n.xz*uTime*(ph<.3?-.6:1.1); float lace=noise(vec3(fu,uTime*.4))*.6+noise(vec3(fu*2.7,uTime*.7))*.4, strk=noise(vec3(dot(vP.xz,vec2(-n.z,n.x))*2.2,dot(vP.xz,n.xz)*.3+uTime*.8,4.));
            float front=swS*smoothstep(zf-.1-.25*uSw.x*up,zf,hsw);   /* the foamy leading edge */
            swF=clamp(front*(.45+.9*lace)+swS*(ph<.3?.22*lace:.5*smoothstep(.45,.8,strk)*(1.-up)*up*2.),0.,1.)*smoothstep(.02,.1,sh.g);
            wet=max(wet,max(swS,(1.-smoothstep(uSw.x*.75,uSw.x*1.35+.2,hsw+(nz-.5)*.3))*.9)); }
          col*=1.-.42*wet*(1.-uOcOn*smoothstep(0.,.3,du)); ro=mix(ro,.06,wet); if(swS>0.) col=mix(col,col*vec3(.72,.9,.94),swS*.6);
          if(uMacro.x>0.&&du<=.01){ float mv=noise(vec3(vP.xz*.0032,7.1))*.65+noise(vec3(vP.xz*.013,3.3))*.35, mh=noise(vec3(vP.xz*.0021,11.7));   /* the satellite look: wide patches of drier, greener, redder ground over the land */
            col*=max(vec3(.3),1.+uMacro.x*((mv-.5)*vec3(.55,.42,.3)+(mh-.5)*vec3(.12,-.2,.08))); }
          ${GE_PRINT_MAIN}int ci; float shd=geShadow(vP,n,ci)*prS, nl=max(dot(n,uSunL),0.); vec3 sun=uSunC*nl*shd+geSpot(vP,n); geGB2(n,col,ro);
          vec3 gb=vec3(0.); if(uGI>0.&&uMacD.z>.5){ vec3 mc=textureLod(uMac,uc,4.).rgb; gb=mc*mc*uSunC*max(uSunL.y,0.)*uGI*.45; }   /* v146: one bounce: sunlight off the ground around this point (its baked colour, blurred) lights faces that look down or sideways */
          vec3 ambK=vec3(1.), ambW=mix(uAmbG+gb,uAmbS,n.y*.5+.5);
#ifdef GE_FFTSEA
          if(uOcOn>.5&&du>0.){ float sy=max(uUWr.y,.2), kw=smoothstep(0.,.3,du); vec3 cc=geCaus(vP.xz+uUWr.xz*(du/sy),du,sy); if(uAnime>0.) cc=mix(cc,uUnder>.5?vec3(.75)+2.*smoothstep(1.3,1.6,cc.g):mix(vec3(1.),cc,.3),uAnime); sun*=exp(-uUWs*du/sy)*mix(vec3(1.),cc,smoothstep(0.,.8,du));
            ambW=mix(ambW,uUWc*1.4*(.5+.5*n.y)*exp(-uUWs*du*.5),kw); ambK=vec3(1.-kw); }   /* as the sea demo lights its bed: the light scattered in the water instead of the sky's, no glint */   /* under the ocean surface the bed is lit as the sea demo lights its bed: the sun dimmed by the water it came through and focused by the waves, the sky light fading with depth */
          else
#endif
          if(uUW.x>.5&&du>0.) sun*=exp(-uUWs*du/max(uUWr.y,.2));   /* the water column dims the sun on the seabed (the view from above gets its absorption from the water shader) */
          if(du>.03&&uOcOn<.5){ vec2 cp=vP.xz*.55, cq=vP.xz*1.25+7.; float ca=noise(vec3(cp+uTime*.35,uTime*.5)), cb=noise(vec3(cp*1.7-uTime*.3+4.,uTime*.4)), cc=noise(vec3(cq-uTime*.4,uTime*.6)), cd=noise(vec3(cq*1.6+uTime*.3+2.,uTime*.5));
            float c1=pow(max(1.-abs(ca-cb)*2.,0.),5.), c2=pow(max(1.-abs(cc-cd)*2.,0.),6.), fk=min(uCaust,2.)*exp(-du*.15)*smoothstep(.03,.4,du); sun*=1.+fk*(c1*2.6+c2*1.1-.35); }   /* the bed's caustics (lakes, rivers, the analytic sea): two scales of bright lines, a little darker between them. v139 made them wider and brighter: thin lines were lost under the lake's surface */
          { vec3 dn=fwidth(n); ro=min(1.,sqrt(ro*ro+min(2.*dot(dn,dn),.18))); }   /* specular anti-aliasing: a surface that turns within the pixel cannot glint sharper than that */
          float spec=pow(max(dot(n,normalize(uSunL-V)),0.),mix(12.,160.,1.-ro))*(1.-ro)*(1.-ro)*.6*nl*shd;   /* dry ground barely glints; wet ground shines */
          if(uMacro.y>0.&&du<=.01){ float gd=length(vP-uEye); if(gd<70.){ vec3 gc=floor(vP*24.); float gr=fract(sin(dot(gc,vec3(12.9898,78.233,37.719)))*43758.5453);   /* glints: a few grains in each patch face the sun just so */
            vec3 gn=normalize(vec3(fract(gr*7.13),fract(gr*3.71)+.6,fract(gr*5.37))-vec3(.5,.5,.5)); float lum=dot(col,vec3(.3,.6,.1));
            spec+=pow(max(dot(gn,normalize(uSunL-V)),0.),900.)*step(.55,gr)*uMacro.y*40.*nl*shd*(1.-wet)*smoothstep(.12,.35,lum)*(1.-smoothstep(25.,70.,gd))*(1.-smoothstep(.35,.6,slope)); } }
          float t3=tx*3., ao=clamp(1.-((texture(uT,uc-vec2(t3,0.)).r+texture(uT,uc+vec2(t3,0.)).r+texture(uT,uc-vec2(0.,t3)).r+texture(uT,uc+vec2(0.,t3)).r)*.25-t.r)/(cell*3.)*1.5,.4,1.); ao*=mix(1.,rl.z,uRelO);
          vec3 lit=col*(sun*mix(1.,ao,.35)+ambW*ao)+uSunC*spec*ambK; if(prW>0.) lit+=uAmbS*1.4*prW*(.03+.97*pow(1.-max(dot(n,-V),0.),5.));   /* water seeped into a print mirrors the sky */
          if(uAnime>0.&&du<=.01){ vec3 W=geCelWhite(uSunC,uAmbS,uSunL); lit=mix(lit,geCelBands(lit,max(W.r,max(W.g,W.b)),5.),uAnime); }   /* the anime look: flat bands above the water */ bool fin=uView==0||uView==7;
          if(swF>0.) lit=mix(lit,uSunC*(.25+.75*shd)*max(uSunL.y*.8+.2,0.)*.32+uAmbS*.9,swF);
          if(uView==7&&ci>=0) lit*=ci==0?vec3(1.,.5,.5):ci==1?vec3(.5,1.,.5):ci==2?vec3(.5,.6,1.):vec3(1.,1.,.4);
          if(!fin){ float lam=.45+.55*max(dot(n,normalize(vec3(.4,.8,.3))),0.); vec3 m=vec3(.3);
            if(uView==1){ m=(hs<0.&&uSeaOn>.5)?mix(vec3(.02,.06,.3),vec3(.3,.7,.9),clamp(1.+hs/30.,0.,1.)):mix(mix(vec3(.2,.5,.2),vec3(.6,.5,.3),clamp(hs/40.,0.,1.)),vec3(1.),clamp((hs-40.)/60.,0.,1.)); m*=1.-.5*smoothstep(.9,1.,abs(fract(vP.y/5.)*2.-1.)); }
            else if(uView==2) m=top==0?ac*1.6:uPal[top].rgb;
            else if(uView==3){ m=mix(vec3(.3),mix(vec3(.1,.75,.95),vec3(.02,.1,.6),smoothstep(0.,6.,du)),step(.01,du)); m=mix(m,vec3(1.,.1,.8),smoothstep(.1,.5,t.b)); }
            else if(uView==4){ float sp=length(w.gb); m=mix(vec3(.3),mix(vec3(.05,.2,.9),vec3(1.,.9,.15),clamp(sp/4.,0.,1.)),step(.01,du))+vec3(w.a); }
            else if(uView==5){ float land=1.-step(.01,du); m=mix(vec3(.28),vec3(1.,.8,.15),smoothstep(.04,.45,sh.r)*land); m=mix(m,vec3(.15,1.,.85),smoothstep(0.,.1,sh.g)*land*.6);
              m=mix(m,mix(vec3(.1,.25,.8),vec3(0.,.35,.45),t.a)+(1.-smoothstep(.5,.93,sh.r))*.5,1.-land); }
            else if(uView==8){ float tc=texture(uPlants2,uc).b; m=tc<.27?mix(vec3(.1,.2,.9),vec3(.92,.96,1.),tc/.27):tc<.45?mix(vec3(.92,.96,1.),vec3(.25,.7,.3),(tc-.27)/.18):tc<.7?mix(vec3(.25,.7,.3),vec3(.95,.85,.2),(tc-.45)/.25):mix(vec3(.95,.85,.2),vec3(.9,.2,.1),(tc-.7)/.3); }   /* blue below freezing, white at 0 C, green mild, yellow warm, red hot */
            else if(uView==9){ m=mix(vec3(.85,.75,.4),vec3(.05,.35,.75),texture(uPlants2,uc).a); }
            else if(uView==10) m=vec3(.07)+rm.r*vec3(1.,.4,.15)+rm.g*vec3(.85,.8,.4)+smoothstep(.3,.9,rm.b)*vec3(.15,.55,1.);
            else if(uView==11) m=vec3(rl.z*ao)/lam;
            else if(uView==6){ vec4 pm=texture(uPlants,uc), p2=texture(uPlants2,uc); m=vec3(.12)+p2.r*vec3(.05,.22,.05)+p2.g*vec3(.7,.2,.6)+pm.r*vec3(.1,.7,.3)+pm.g*vec3(.6,.8,.1)+pm.b*vec3(.9,.45,.1)+pm.a*vec3(.2,.6,1.); }
            lit=m*lam; }
          float bd=length(vP.xz-uBrush.xy); lit+=vec3(1.,.8,.2)*uBrush.w*(smoothstep(.07,0.,abs(bd/uBrush.z-1.))+.2*step(bd,uBrush.z*.05));
          o0=vec4(fin?geFog(lit*uExp,V,dist):lit,min(dist,4.9e4)); }`,GE_TVS);

/* Predator Engine · roads · the road ribbon's shader (moved from terrain/shaders.js in v112) */
GE_PROG.road=()=>geProgram(GE_HEAD+`in vec3 vP; in vec4 vU; in float vL,vF; layout(location=0) out vec4 o0; ${GE_COMMON} uniform sampler2D uT,uW; uniform sampler2DArray uMat,uMat2; uniform float uNrm,uPar;
        void main(){ vec2 uc=vP.xz/uS+.5; float wd=texture(uW,uc).r; if(wd>.03&&texture(uT,uc).r+wd>vP.y+.03) discard;
          vec3 q=vec3(vU.x,vU.y,floor(vL+.5)); vec2 tg=normalize(vU.zw); float dq=length(vP-uEye); vec3 Vq=(vP-uEye)/dq;
          /* parallax: the lookup slides toward the eye by the surface's own height (ruts, stones and cracks stand in relief) */
          vec2 gx=dFdx(q.xy)*.6, gy=dFdy(q.xy)*.6;   /* the road's texture is read a little sharper than the screen footprint asks (anisotropic filtering does the rest) */
          if(dq<70.&&uPar>0.) for(int pi=0;pi<2;pi++) q.xy+=vec2(dot(-Vq.xz,vec2(-tg.y,tg.x)),dot(-Vq.xz,tg))/max(-Vq.y,.22)*min(1.,max(-Vq.y,0.)/.22)*(textureGrad(uMat,q,gx,gy).a-.5)*uPar*.03*(1.-smoothstep(35.,70.,dq));   /* at a grazing view the slide shrinks to nothing: a camera a hand's width off the road (splitter, bumper) used to see the lines smeared sideways */   /* parallax in two steps, so deep ruts and cracks stand up without smearing */
          vec4 t=textureGrad(uMat,q,gx,gy), m=textureGrad(uMat2,q,gx,gy); vec2 nx=(m.xy*2.-1.)*uNrm; vec3 n=normalize(vec3(0.,1.,0.)+vec3(-tg.y,0.,tg.x)*nx.x+vec3(tg.x,0.,tg.y)*nx.y);
          float dist=length(vP-uEye); vec3 V=(vP-uEye)/dist; int ci; float sh=geShadow(vP,n,ci), nl=max(dot(n,uSunL),0.), ro=m.b; vec3 alb=pow(t.rgb,vec3(2.2))*mix(1.,m.a,.6);
          { vec3 dn=fwidth(n); ro=min(1.,sqrt(ro*ro+min(2.*dot(dn,dn),.18))); }   /* specular anti-aliasing: a surface that turns within the pixel cannot glint sharper than that */
          float spec=pow(max(dot(n,normalize(uSunL-V)),0.),mix(12.,160.,1.-ro))*(1.-ro)*(1.-ro)*.6*nl*sh;
          vec3 c=alb*(uSunC*nl*sh+geSpot(vP,n)+mix(uAmbG,uAmbS,n.y*.5+.5))+uSunC*spec; geGB(n,alb); o0=vec4(geFog(c*uExp,V,dist),smoothstep(0.,.06,vU.x)*smoothstep(1.,.94,vU.x)*smoothstep(0.,1.,vF)); }`,`#version 300 es
        precision highp float; precision highp sampler2D; layout(location=0) in vec4 aP; layout(location=1) in vec4 aU; uniform sampler2D uT; uniform mat4 uVP; uniform float uS; uniform vec3 uEye; ${GE_BEND} out vec3 vP; out vec4 vU; out float vL,vF;
        /* the ground's height exactly as the terrain mesh draws it: the same two triangles per cell, not a smooth lookup. The ribbon then never dips under a triangle it lies on */
        float hT(vec2 xz){ float n=float(textureSize(uT,0).x); vec2 g=(xz/uS+.5)*n-.5; ivec2 c=ivec2(clamp(floor(g),0.,n-2.)); vec2 f=clamp(g-vec2(c),0.,1.);
          float a=texelFetch(uT,c,0).r, b=texelFetch(uT,c+ivec2(1,0),0).r, d=texelFetch(uT,c+ivec2(1,1),0).r, e=texelFetch(uT,c+ivec2(0,1),0).r; return f.x>=f.y?a+(b-a)*f.x+(d-b)*f.y:a+(d-e)*f.x+(e-a)*f.y; }
        void main(){ vec3 p=vec3(aP.x,max(hT(aP.xy),aP.z),aP.y); p.y+=.02+length(p-uEye)*.0015;   /* 2 cm (was 7): the land under a road now sits 4 cm below it (roadSeat), so the ribbon no longer has to be held clear of it, and low cameras are not left looking under its edge */ vP=p; vU=aU; vL=floor(aP.w); vF=fract(aP.w)/.49; gl_Position=uVP*vec4(geBend(p),1.); }`);

/* Predator Engine · vegetation · its core shader programs (split out of the core's init in v105). Each is built once, at the engine's init: GE_PROG.<name>() -> this.p.<name> */
GE_PROG.pBake=()=>geProgram(`#version 300 es
        precision highp float; in vec3 vN,vC; in vec2 vUv; out vec4 o; uniform sampler2D uTex; uniform int uMode;
        void main(){ vec3 alb=vC; if(uMode>0){ vec4 t=texture(uTex,vUv); if(uMode==2&&t.a<.35) discard; alb*=pow(t.rgb,vec3(2.2)); } o=vec4(sqrt(alb*(.5+.5*clamp(normalize(vN).y*.5+.5,0.,1.))),1.); }`,`#version 300 es
        precision highp float; layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec3 aC; layout(location=3) in vec2 aUV; uniform vec2 uBx; out vec3 vN,vC; out vec2 vUv;
        void main(){ vN=aN; vC=aC; vUv=aUV; gl_Position=vec4(aP.x/uBx.x,aP.y/uBx.y*2.-1.,-aP.z/uBx.x*.5,1.); }`);

GE_PROG.pSprite=()=>geProgram(GE_HEAD+`in vec3 vW; in vec2 vUv; layout(location=0) out vec4 o0; uniform sampler2D uTex; ${GE_COMMON}
        void main(){ vec4 t=texture(uTex,vUv); if(t.a<.45) discard; vec3 alb=t.rgb*t.rgb; float dist=length(vW-uEye); int ci; float sh=geShadow(vW,vec3(0.,1.,0.),ci);
          vec3 c=alb*(uSunC*(.5+.3*max(uSunL.y,0.))*sh+geSpot(vW,normalize(uEye-vW))*.8+mix(uAmbG,uAmbS,.75)); geGB(normalize(uEye-vW),alb); o0=vec4(geFog(c*uExp,(vW-uEye)/dist,dist),min(dist,4.9e4)); }`,`#version 300 es
        precision highp float; layout(location=0) in vec3 aP; layout(location=3) in vec2 aUV; layout(location=5) in vec4 aI0; layout(location=6) in vec4 aI1; uniform mat4 uVP; uniform vec3 uEye; uniform vec2 uSpr; ${GE_BEND} out vec3 vW; out vec2 vUv;
        void main(){ vec3 d=uEye-aI0.xyz; vec2 r=normalize(vec2(d.z,-d.x)+1e-5); vec3 p=aI0.xyz+vec3(r.x,0.,r.y)*(aP.x*uSpr.x*aI1.x)+vec3(0.,aP.y*uSpr.y*aI1.x,0.); vW=p; vUv=aUV; gl_Position=uVP*vec4(geBend(p),1.); }`);

GE_PROG.pDepth=()=>geProgram(GE_HEAD+`in vec2 vUv; uniform sampler2D uTex; uniform int uMode; void main(){ if(uMode==2&&texture(uTex,vUv).a<.4) discard; }`,GE_PVS);

GE_PROG.plant=()=>geProgram(GE_HEAD+`in vec3 vW,vN,vC; in vec2 vUv; in float vH; layout(location=0) out vec4 o0; uniform sampler2D uTex,uMac; uniform vec2 uGB; uniform int uMode,uClip; uniform float uClipY,uLeafT,uGI,uPSpec; ${GE_COMMON}
        void main(){ if(uClip==1&&vW.y<uClipY) discard; vec3 alb=vC; if(uMode>0){ vec4 t=texture(uTex,vUv); if(uMode==2&&t.a<mix(.4,.1,smoothstep(30.,140.,length(vW-uEye)))) discard; alb*=pow(t.rgb,vec3(2.2)); }
          /* where a plant meets the ground it takes the ground's own colour (from the baked ground texture) and a little contact shade, so trunks and blades grow out of the land instead of cutting into it */
          if(uGB.y>0.&&vH<uGB.x){ vec3 g=texture(uMac,vW.xz/uS+.5).rgb; float k=1.-smoothstep(0.,uGB.x,vH); alb=mix(alb,g*g,k*uGB.y)*(1.-.3*k*k); }
          vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n; int ci; float sh=geShadow(vW,n,ci), dist=length(vW-uEye), nl=max(dot(n,uSunL),0.);
          if(uMode!=1) nl=nl*.7+.3*max(dot(-n,uSunL),0.)+.08;   /* leaves and blades let some light through */
          vec3 gb=vec3(0.); if(uGI>0.&&uGB.y>0.){ vec3 mc=textureLod(uMac,vW.xz/uS+.5,4.).rgb; gb=mc*mc*uSunC*max(uSunL.y,0.)*uGI*.45; }   /* v146: one bounce off the ground below (trunks and the undersides of leaves) */
          vec3 c=alb*(uSunC*nl*sh+geSpot(vW,n)+mix(uAmbG+gb,uAmbS,n.y*.5+.5));
          if(uMode!=1&&uPSpec>0.){ vec3 V=(uEye-vW)/dist, Hh=normalize(uSunL+V); float nh=max(dot(n,Hh),0.), fr=.04+.96*pow(1.-max(dot(n,V),0.),5.);
            float ms=uMode==0?20.:36., sp=pow(nh,ms)*(ms+8.)/25.;   /* v148: Blinn-Phong highlight on blades and leaves (their waxy skin catches the sun); stronger at grazing angles */
            c+=uSunC*sh*nl*sp*mix(.12,.6,fr)*uPSpec*vec3(1.,1.,.92)*(1.-smoothstep(60.,160.,dist)); }
          if(uMode!=1&&uLeafT>0.){ float bk=pow(max(dot((vW-uEye)/dist,uSunL),0.),3.)*(.35+.65*sh); c+=alb*vec3(1.05,1.25,.55)*uSunC*bk*uLeafT*1.6; }   /* v144: backlit leaves and blades glow, the sun shining through them (subsurface scattering); trunks do not */
          geGB(n,alb); o0=vec4(geFog(c*uExp,(vW-uEye)/dist,dist),min(dist,4.9e4)); }`,GE_PVS);

/* Predator Engine · water · its core shader programs (split out of the core's init in v105). Each is built once, at the engine's init: GE_PROG.<name>() -> this.p.<name> */
/* the boat's wake (water/sea_wake.js) on the engine sea: x = height, yz = slope, w = foam; zero outside its window */
const GE_WAKE=`uniform sampler2D uWkT; uniform vec4 uWkR; vec4 geWk(vec2 x){ vec2 u=(x-uWkR.xy)/uWkR.z; if(uWkR.w<.5||u.x<=0.||u.y<=0.||u.x>=1.||u.y>=1.) return vec4(0.); return textureLod(uWkT,u,0.); }`;
/* the water mesh's vertex shader */
const GE_WVS=`#version 300 es
      precision highp float; precision highp int; precision highp sampler2D; uniform sampler2D uT,uW; uniform mat4 uVP; uniform float uTime; ${GE_GRID} ${GE_WAVES} ${GE_WAKE} ${GE_BEND} out vec3 vP; out vec2 vQ;
      void main(){ bool e; ivec2 c=geCell(e); vec4 t=texelFetch(uT,c,0); float d=texelFetch(uW,c,0).r, y;
        if(d>.01) y=t.r+d; else if(t.a>.5&&t.r<-.5) y=0.; /* open sea the simulation keeps dry (its outer rim): the sea is still there */ else { float s=0., k=0.; /* dry vertex: continue the neighbours' water level so the surface meets the bank at the true waterline */
          for(int i=0;i<4;i++){ ivec2 q=clamp(c+(i==0?ivec2(-1,0):i==1?ivec2(1,0):i==2?ivec2(0,-1):ivec2(0,1)),ivec2(0),ivec2(uN-1)); float dn=texelFetch(uW,q,0).r; if(dn>.01){ s+=texelFetch(uT,q,0).r+dn; k+=1.; } }
          y=k>0.?min(s/k,t.r):t.r-1.; }
        vec2 xz=geXZ(c,e), g; float cr; vQ=xz;
#ifdef GE_FFTSEA
        if(!e){ float cs=uS/float(uN)*float(uStride); vec3 lod=log2(max(vec3(cs)/(uFL.xyz/uFL.w),vec3(1.))); vec3 fd=geFD(xz,lod)*t.a*smoothstep(.3,4.,d); xz+=fd.xz; y+=fd.y; }   /* choppy: the FFT moves the surface sideways too, filtered to the mesh's spacing */
#else
        if(!e) y+=geWave(xz,uTime,g,cr)*t.a*smoothstep(.3,4.,d)+geWk(xz).x;   /* and the boat's wake (on any water) */
#endif
        vP=vec3(xz.x,y,xz.y); gl_Position=uVP*vec4(geBend(vP),1.); }`;

GE_PROG.flux=()=>frag(`uniform sampler2D uT,uW,uFl; uniform float uDt,uL,uDamp; uniform int uN,uOpen;
        void main(){ ivec2 c=ivec2(gl_FragCoord.xy); float h=texelFetch(uT,c,0).r, d=texelFetch(uW,c,0).r, Hs=h+d; vec4 f=texelFetch(uFl,c,0), nf=vec4(0.);
          for(int k=0;k<4;k++){ ivec2 q=c+(k==0?ivec2(-1,0):k==1?ivec2(1,0):k==2?ivec2(0,-1):ivec2(0,1)); float Hn;
            if(q.x<0||q.y<0||q.x>=uN||q.y>=uN) Hn=uOpen==1?h-.3:Hs; else Hn=texelFetch(uT,q,0).r+texelFetch(uW,q,0).r;
            nf[k]=max(0.,f[k]*uDamp+uDt*uL*9.81*(Hs-Hn)); }
          float ov=(nf.x+nf.y+nf.z+nf.w)*uDt; o=nf*(ov>1e-9?min(1.,d*uL*uL/ov):0.); }`);

GE_PROG.depth=()=>frag(`uniform sampler2D uT,uW,uFl; uniform float uDt,uL,uSea,uSrc,uEvap,uFoamV,uS; uniform int uN,uOpen; uniform vec4 uPour;
        vec4 F(ivec2 q){ return (q.x<0||q.y<0||q.x>=uN||q.y>=uN)?vec4(0.):texelFetch(uFl,q,0); }
        float Ht(ivec2 q){ return texelFetch(uT,clamp(q,ivec2(0),ivec2(uN-1)),0).r; }
        void main(){ ivec2 c=ivec2(gl_FragCoord.xy); vec4 t=texelFetch(uT,c,0), w=texelFetch(uW,c,0), f=texelFetch(uFl,c,0);
          float iL=F(c+ivec2(-1,0)).y, iR=F(c+ivec2(1,0)).x, iB=F(c+ivec2(0,-1)).w, iT=F(c+ivec2(0,1)).z;
          float d=w.r+uDt*(iL+iR+iB+iT-(f.x+f.y+f.z+f.w))/(uL*uL)+t.b*uSrc*uDt;
          vec2 p=((vec2(c)+.5)/float(uN)-.5)*uS, dp=p-uPour.xy; d+=uPour.w*exp(-dot(dp,dp)/(uPour.z*uPour.z))*uDt;
          d=max(0.,d-uEvap*uDt); if(t.a>.5) d=max(uSea-t.r,0.);
          if(uOpen==1&&(c.x==0||c.y==0||c.x==uN-1||c.y==uN-1)) d=0.;
          float dm=max((w.r+d)*.5,.03); vec2 v=vec2(iL-f.x+f.y-iR,iB-f.z+f.w-iT)*.5/(uL*dm); float sp=length(v); if(sp>12.) v*=12./sp; v=mix(w.gb,v,.4)*step(.004,d);
          vec2 uvp=(vec2(c)+.5-v*uDt/uL)/float(uN); float foam=texture(uW,uvp).a*(1.-uDt*.35);
          float hd=max(max(Ht(c+ivec2(-1,0)),Ht(c+ivec2(1,0))),max(Ht(c+ivec2(0,-1)),Ht(c+ivec2(0,1))))-t.r;
          foam=min(1.,foam+(smoothstep(uFoamV,uFoamV*2.5,length(v))+smoothstep(.6,1.8,hd)*step(.03,d)*(1.-step(.5,t.a)))*uDt*1.5)*step(.004,d);
          o=vec4(d,v,foam); }`);

GE_PROG.act=()=>frag(`uniform sampler2D uA,uB,uT; uniform int uMode;
        void main(){ ivec2 c=ivec2(gl_FragCoord.xy)*16; float s=0.; for(int y=0;y<16;y++) for(int x=0;x<16;x++){ ivec2 q=c+ivec2(x,y);
            if(uMode==0) s+=abs(texelFetch(uA,q,0).r-texelFetch(uB,q,0).r)*(1.-step(.5,texelFetch(uT,q,0).a)); else s+=texelFetch(uA,q,0).r; } o=vec4(s/256.); }`);

GE_PROG.shore=()=>frag(`uniform sampler2D uT,uW,uSrcT; uniform vec2 uDir; uniform int uFirst; uniform float uRad;
        void main(){ vec2 tx=uDir/vec2(textureSize(uW,0)), s=vec2(0.); float ws=0.; for(int i=-6;i<=6;i++){ vec2 uv=vUv+tx*float(i)*uRad/6., m; float k=exp(-float(i*i)*.09);
            if(uFirst==1){ float wet=smoothstep(.01,.05,texture(uW,uv).r); m=vec2(wet,wet*texture(uT,uv).a); } else m=texture(uSrcT,uv).rg; s+=m*k; ws+=k; } o=vec4(s/ws,0.,1.); }`);

GE_PROG.water=()=>geProgram(GE_HEAD+`in vec3 vP; in vec2 vQ; layout(location=0) out vec4 o0; ${GE_COMMON} ${GE_WAVES} ${GE_WAKE}
${GE_SEASUN}
        uniform sampler2D uT,uW,uSh,uScene,uPl,uFallM; uniform samplerCube uSkyCube; uniform vec2 uRes; uniform vec3 uWCol; uniform float uCaust,uWShaft,uAbs,uFoamI,uFoamV,uRefr,uPlanar,uWindK,uShoreF,uLodD,uOcOn; uniform vec3 uRefD;
        vec3 skyRefl(vec3 R){ vec3 c=textureLod(uSkyCube,R,0.).rgb; if(uSkyMode==0){
            if(uRefD.y>.05){ float a=dot(texture(uSkyF,vec2(.5,.85)).rgb,vec3(.3,.6,.1)), b=dot(textureLod(uSkyCube,uRefD,3.).rgb,vec3(.3,.6,.1)); c*=clamp((a+.02)/(b+.02),.5,1.8); }
            float z=dot(R,uCamF); if(z>.05){ vec2 uv=vec2(dot(R,uCR)/uAspect,dot(R,uCU))/z*uZoom*.5+.5, e=smoothstep(0.,.22,uv)*smoothstep(1.,.78,uv); c=mix(c,texture(uSkyF,clamp(uv,0.,1.)).rgb,e.x*e.y); } } return c; }
        float rip(vec2 p){ return noise(vec3(p,uTime*.6))+.5*noise(vec3(p*2.3+5.,uTime*.9)); }
        vec2 ripG(vec2 p){ float e=.12, c=rip(p); return vec2(rip(p+vec2(e,0.))-c,rip(p+vec2(0.,e))-c)/e; }
        float foamPat(vec2 p){ return smoothstep(.42,.7,noise(vec3(p*1.1,uTime*.25))*.6+noise(vec3(p*2.7+3.,uTime*.4))*.4); }
        void main(){ if(dot(vP-uEye,uCamF)<.9) discard;   /* the lens plane: the under-water look takes over within 0.9 m of the eye (as the FFT ocean and the sea demo do), so the surface never cuts across the lens */
          vec2 uv=clamp(vP.xz/uS+.5,0.,1.); vec4 t=texture(uT,uv), w=texture(uW,uv), sh=texture(uSh,uv); float dW=vP.y-t.r; if(dW<0.) discard; if(texture(uFallM,uv).r>.5) discard;
          if(uOcOn>.5&&t.r<0.&&t.r+w.r<.15) discard;   /* the sea belongs to the ocean surface (water/ocean_surface.js); this mesh keeps lakes, rivers and falls */   /* a waterfall curtain is drawn here (ge_falls.js) */
          float dist=length(vP-uEye); vec3 V=(vP-uEye)/dist; vec2 suv=gl_FragCoord.xy/uRes;
          vec3 ng=normalize(cross(dFdx(vP),dFdy(vP))); if(ng.y<0.) ng=-ng;
          float oc=t.a*smoothstep(.2,3.5,dW), fade=1./(1.+dist*.006); vec2 wg, wdir=vec2(cos(uWind),sin(uWind)); float crest, wh=geWave(vQ,uTime,wg,crest);
          /* flow map: two phases of the ripple and foam patterns slide along the baked velocity and cross-fade */
          vec2 fl=w.gb+wdir*uWindK*1.3*t.a; float sp=length(w.gb), ph=uTime*.35, p0=fract(ph), p1=fract(ph+.5), bl=abs(p0-.5)*2.;
          vec2 rg=dist<uLodD*2.5?mix(ripG(vP.xz*.9-fl*p0*1.4),ripG(vP.xz*.9-fl*p1*1.4+3.7),bl)*(.25+.5*min(sp,3.))*.45:vec2(0.);
          vec3 n=normalize(mix(vec3(0.,1.,0.),ng,min(fade*1.5,1.))+vec3(-wg.x*oc-rg.x,0.,-wg.y*oc-rg.y)*fade);   /* far off, the mesh's own facets flatten out as the open sea's waves do, so the two match */
          vec4 wkA=geWk(vQ); n=normalize(n+vec3(-wkA.y,0.,-wkA.z));   /* the wake's ripples and the boat's bow wave */
          float eK=smoothstep(.38,.49,max(abs(uv.x-.5),abs(uv.y-.5))); n=normalize(mix(n,normalize(vec3(-wg.x*fade,1.,-wg.y*fade)),eK));   /* toward the map's edge the water is shaded exactly as the open sea beyond it, so no square shows */
          vec2 ruv=suv+n.xz*uRefr*min(dW*2.,1.)*fade; vec4 sc=texture(uScene,ruv); if(sc.a<dist) sc=texture(uScene,suv);
          float thick=clamp(sc.a-dist,0.,60.)+400.*t.a*smoothstep(.4,.492,max(abs(uv.x-.5),abs(uv.y-.5))); vec3 T=exp(-thick*uAbs*vec3(1.,.22,.12));   /* toward the edge of the map the sea deepens to open ocean, the colour the planet's sea continues with */
          int ci; float shd=mix(1.,geShadow(vP,vec3(0.,1.,0.),ci),.55);   /* water takes shadows softly: it mostly shows the sky it reflects and the light scattered inside it */
          vec3 body=sc.rgb*T+uWCol*(uSunC*(.25+.75*shd)*max(uSunL.y,0.)*.35+uAmbS*.6)*uExp*(1.-T.g)+uWCol*uSunC*uExp*shd*max(wh,0.)/max(uWaveH*2.5,.05)*.1*oc;
#ifdef GE_FFTSEA
          { vec4 d0=texture(uFG,vec3(vQ/uFL.x,0.)); vec2 s0=d0.xy/max(vec2(1.)+d0.zw,vec2(.2)); vec3 Nm=normalize(vec3(-s0.x,1.,-s0.y)); float Hn=max(wh/max(uFSV.w*.5,.25)+.15,0.);
            float k1=Hn*pow(clamp(dot(uSunL,V),0.,1.),4.)*pow(clamp(.5-.5*dot(uSunL,Nm),0.,1.),3.), k2=pow(clamp(dot(-V,Nm),0.,1.),2.);
            body=sc.rgb*T+(uWCol*(uSunC*(.25+.75*shd)*max(uSunL.y,0.)*.35+uAmbS*.6)+vec3(.022,.1,.08)*uSunC*shd*(k1*2.4+k2*.06+max(dot(n,uSunL),0.)*.03))*uExp*(1.-T.g); }   /* light through the crests (the example's subsurface term) */
#endif
          if(uWShaft>0.&&uCaust>0.&&uSunL.y>.05&&dist<160.){   /* v140: light shafts in the water seen from above: the light that came in through the moving caustic pattern, scattered back along this pixel's ray (lakes, rivers, the sea) */
            float dm=min(thick,9.), acc=0., sy=max(uSunL.y,.2); vec3 rw=refract(V,n,.75);
            for(int i=0;i<4;i++){ float s=(float(i)+.5)*.25*dm; vec3 p=vP+rw*s; float dep=max(vP.y-p.y,0.); vec2 q=(p.xz+uSunL.xz/sy*dep)*.3;
              float c=pow(max(1.-abs(noise(vec3(q+uTime*.15,uTime*.3))-noise(vec3(q*1.6-uTime*.12+4.,uTime*.25)))*2.,0.),3.); acc+=c*exp(-(dep/sy+s)*uAbs*1.2); }
            body+=uWCol*uSunC*uExp*shd*acc*dm*.012*min(uCaust,2.)*(1.-eK)*smoothstep(160.,60.,dist); }
          vec3 R=reflect(V,n); R.y=abs(R.y)+.02; R=normalize(R); vec3 refl=skyRefl(R);
          if(uPlanar>.5){ vec4 pr=textureLod(uPl,suv+n.xz*.04*fade,0.); refl=mix(refl,pr.rgb,smoothstep(.15,.85,pr.a)*t.a*smoothstep(1.5,.4,abs(vP.y-uSea))); }
          float F=(.02+.98*pow(1.-max(dot(n,-V),.06+.2*fade),5.))*.9;   /* the same rough-sea Fresnel the open sea beyond the map uses, so the two meet without a seam */
          #ifdef GE_FFTSEA
          vec3 col=mix(body,refl,F)+geSeaSun(n,V,vQ,uSunL,uSunC)*uExp*shd;
#else
          vec3 col=mix(body,refl,F)+uSunC*uExp*pow(max(dot(R,uSunL),0.),350.)*4.*shd;
#endif
          float st=1.-ng.y, shore=pow(1.-smoothstep(.72,.985,sh.r),.8)*.7*(1.-t.a*smoothstep(4.,10.,-t.r)) /* deep open sea is no shoreline, whatever the simulation's rim says */, lap=.5+.5*sin(shore*9.-uTime*1.6+noise(vec3(vP.xz*.2,1.))*6.);
          float lap2=pow(.5+.5*sin(shore*16.-uTime*2.3+noise(vec3(vP.xz*.35,4.))*5.),3.), wk=min(uWindK,2.);
          float brk=smoothstep(.72,.96,.5+.5*sin(dW*3.4+uTime*1.3+noise(vec3(vP.xz*.11,2.))*7.))*(.4+.6*noise(vec3(vP.xz*.5,uTime*.3)));   /* lines of breakers rolling in over the shelf */
          float surf=t.a*((1.-smoothstep(.04,.5,dW))*(.25+.75*lap2)+(1.-smoothstep(.6,3.5,dW))*brk*.6)*(.6+.5*wk);   /* breaking water in the shallows round the coast */
          float fShore=((shore*(.6+.6*lap)+shore*lap2*.9+(1.-smoothstep(0.,.2,dW))*.7)*(.12+.88*t.a)+surf)*uShoreF*.55;
          float gust=noise(vec3(vP.xz*.022+uTime*.03,5.))*.7+noise(vec3(vP.xz*.07-uTime*.04,8.))*.45;   /* gusts: whitecaps come in irregular patches, not on every crest */
          float cap=smoothstep(.76-.16*min(wk,1.6),.97,crest*(.55+.6*gust))*oc*wk*1.2/(1.+dist*.0012)*(1.-smoothstep(450.,1000.,dist));   /* whitecaps on breaking crests, more with wind; gone where the far sea mesh is too coarse to carry them */
          float wstr=smoothstep(.6,.84,noise(vec3(dot(vP.xz,vec2(-wdir.y,wdir.x))*.5,dot(vP.xz,wdir)*.055-uTime*.25,3.)))*oc*.14*wk*gust/(1.+dist*.006);   /* foam streaks drawn out along the wind */
          float fall=smoothstep(.25,.55,st)*smoothstep(.02,.1,dW), fFlow=smoothstep(uFoamV,uFoamV*2.6,sp)*.55+fall+w.a*.35;
          float pat=mix(foamPat(vP.xz*.55-fl*p0*1.2),foamPat(vP.xz*.55-fl*p1*1.2+2.1),bl);
          float streak=smoothstep(.25,.6,noise(vec3(vP.xz*2.5,vP.y*.6+uTime*3.)));
          float foam=clamp((fShore*(.45+.85*pat)+fFlow*mix(.35+.9*pat,.5+.6*streak,fall)+(cap*(.35+.9*foamPat(vP.xz*1.6-fl*p0))+wstr*pat))*uFoamI,0.,1.)*(1.-eK);
          { float cw=clamp(wkA.w*2.2+.08,0.,1.6)*step(.004,wkA.w), pw=noise(vec3(vP.xz*.9,uTime*.2))*.6+noise(vec3(vP.xz*2.3+5.,uTime*.35))*.4; foam=max(foam,smoothstep(1.-cw,1.42-cw,pw+.1)*(1.-eK)); }   /* the wake's lacy foam trail, the FFT ocean's way: the cover thresholds a foam pattern */
          col=mix(col,(uSunC*(.25+.75*shd)*max(uSunL.y*.8+.2,0.)*.32+uAmbS*.9)*uExp,foam);
          bool und=uEye.y<vP.y-.01;
          if(und){   /* seen from below (sea-state-ocean's underside): the sky through Snell's window, total internal reflection outside it, foam as a pale underside */
            vec3 nu=-n; float NdV=dot(nu,-V); if(NdV<.03){ nu=normalize(nu-V*(.03-NdV)); NdV=dot(nu,-V); }
            vec3 Tr=refract(V,nu,1.333), Rf=reflect(V,nu), below=uwScatter(Rf,max(uUW.y-vP.y,0.)+2.);
            if(dot(Tr,Tr)<1e-4) col=below; else { float Ft=.02+.98*pow(1.-max(dot(Tr,-nu),0.),5.); vec3 Tu=Tr; Tu.y=max(Tu.y,0.);
              col=(skyRefl(normalize(Tu+vec3(0.,.001,0.)))+uSunC*uExp*pow(max(dot(Tr,uSunL),0.),900.)*6.)*(1.-Ft)+below*Ft; }
            col=mix(col,uUWc*2.5+uSunC*uExp*.03*max(uSunL.y,0.),foam*.8); }
          o0=vec4(mix(texture(uScene,suv).rgb,und?col:geFog(col,V,dist),smoothstep(0.,.3,dW)),min(dist,4.9e4)); }   /* the first 30 cm of water thins out to nothing, so the waterline is soft, not a cut */`,GE_WVS);

/* =====================================================================
   Predator Engine · core: systems, the step list, the job list and the pass list.
   The engine is a small core plus systems. A system does one job. It signs in here with its name, the settings groups it owns and the tier settings it reads,
   and hands the core the update steps it runs each frame, the background jobs it has and the render passes it draws. The core runs them:
     update   every step, in order (input, simulation, world upkeep, effects, player, GUI, events), then at most one background job
     render   every pass, in order, sharing one frame context X (camera, sun, matrices, culling results, the uniform block)
   Nothing else calls a step or a pass, so the order of a frame is written in one place and a system can be read, timed, switched or moved on its own.
     Predator.system('water',{label,groups,tier,file})   sign a system in (or get it back, adding to what it declared)
     Predator.step('water','simulate',fn,40)             an update step fn(dt,t,P), run with `this` = the engine; the number is its place in the frame
     Predator.job('materials','ground textures',fn,10)   a background job fn(P): the first one that returns true is the frame's one job
     Predator.pass({fn,sys,label,reads,makes,at})        a render pass: the engine method fn(X), what it reads from X and what it puts there
     Predator.busyIf('water',fn)                         fn(P) names what the system is still building (or returns nothing): Predator.busy() is the whole list
     Predator.freshIf('lighting',fn)                     fn() forgets the system's frame-to-frame memory (history buffers, cached bands), for a repeatable shot
     Predator.keep('core',['time','frameN'])             engine fields saved before a repeatable shot and put back after it
     Predator.expose(engine,system,{old:'new'},{...})    old engine names kept working for a system that has moved its state into its own class
     Predator.part('water',{fields,methods})           one file's share of a system spread over several files (made by partClass in main.js)
     Predator.uniforms('lights',2,X=>({...}))             the system's share of the shared uniform block U, built in passSetup at stage 1, 2 or 3 (its old place in U)
     Predator.flag('lights',(U,X)=>'NOLAMP'|'')          a shader feature flag the system turns on for the frame (GE_VF: its code is compiled out or in)
     Predator.uniformReport()                            which system gives which shared uniforms (GE.uniforms())
     Predator.report(P)                                  every system with its steps, jobs, passes, and (debug on) the time its steps and jobs took last frame
   State: systems written since v90 keep their own (PESystem subclasses). The older ones still keep theirs on the one engine object; engine/SYSTEMS.md
   (tools/ge_owners.cjs) lists what each owns and who else reaches into it, and each release moves one system's state behind its own class.
   ===================================================================== */
const PE_VERSION='152';   /* stamped by tools/release.py */
class PESystem {
  constructor(name,def={}){ this.name=name; this.label=name; this.groups=[]; this.tier=[]; this.file=''; this.steps=[]; this.jobs=[]; this.passes=[]; this.ms=0; this.msPass=0; this.declare(def); }
  declare(def){ if(def.label) this.label=def.label; if(def.file) this.file=def.file; if(def.groups) this.groups=[...new Set([...this.groups,...def.groups])]; if(def.tier) this.tier=[...new Set([...this.tier,...def.tier])]; if(def.isOn) this.isOn=def.isOn; return this; }
  isOn(P){ return true; }   /* whether the system has anything switched on (for the report; a system's passes still decide for themselves what to draw) */
}
class PECore {
  constructor(){ this.systems=new Map(); this.steps=[]; this.jobs=[]; this.passes=[]; this.busyFns=[]; this.freshFns=[]; this.kept=[]; this.lastJob=null; this.jobMs=0; }
  system(name,def){ let s=this.systems.get(name); if(!s){ s=def instanceof PESystem?def:new PESystem(name,def||{}); this.systems.set(name,s); } else if(def&&!(def instanceof PESystem)) s.declare(def); return s; }
  _add(list,e){ list.push(e); list.sort((a,b)=>a.at-b.at); return e; }
  /* shared uniforms: each system hands over its own part of the block every pass reads; the renderer only merges them (stage = place in the block, later wins) */
  uniforms(sys,stage,fn){ const u=(this.uni||(this.uni=[])); u.push({sys:this.system(sys),stage,fn,ks:new Set()}); u.sort((a,b)=>a.stage-b.stage); return fn; }
  shared(host,X,stage){ const out={}; if(this.uni) for(const u of this.uni){ if(u.stage!==stage) continue; const r=u.fn.call(host,X); if(r){ Object.assign(out,r); for(const k in r) u.ks.add(k); } } return out; }
  flag(sys,fn){ (this.flagFns||(this.flagFns=[])).push({sys:this.system(sys),fn}); return fn; }
  flags(host,U,X){ const o=[]; if(this.flagFns) for(const f of this.flagFns){ const v=f.fn.call(host,U,X); if(v) o.push(v); } return o; }
  uniformReport(){ return {uniforms:(this.uni||[]).map(u=>({system:u.sys.name,stage:u.stage,uniforms:[...u.ks]})),flags:(this.flagFns||[]).map(f=>f.sys.name)}; }
  step(sys,name,fn,at){ const s=this.system(sys); s.steps.push(name); return this._add(this.steps,{sys:s,name,fn,at:at??(this.steps.length+1)*10}); }
  job(sys,name,fn,at){ const s=this.system(sys); s.jobs.push(name); return this._add(this.jobs,{sys:s,name,fn,at:at??(this.jobs.length+1)*10}); }
  pass(def){ const s=this.system(def.sys); s.passes.push(def.label||def.fn); return this._add(this.passes,{...def,sys:s,at:def.at??(this.passes.length+1)*10}); }
  /* one update: every step in order. Timed per system only while the debug switch is on. */
  /* v140: a system's update steps are skipped while fn(P) says it is switched off (the debug boxes) */
  pauseIf(sys,fn){ (this.pauses||(this.pauses={}))[sys]=fn; }
  paused(e,P){ const f=this.pauses&&this.pauses[e.sys.name]; return !!(f&&f(P)); }
  update(host,dt,t,P){ if(typeof PE_DEBUG!=='undefined'&&PE_DEBUG){ for(const s of this.systems.values()) s.ms=0; for(const e of this.steps){ if(this.paused(e,P)) continue; this.jobMs=0; const t0=performance.now(); e.fn.call(host,dt,t,P); e.sys.ms+=performance.now()-t0-this.jobMs; } }
    else for(const e of this.steps){ if(!this.paused(e,P)) e.fn.call(host,dt,t,P); } }
  /* at most one background job a frame: the first whose fn does some work. Its time goes to its own system, not to the core. */
  runJob(host,P){ const dbg=typeof PE_DEBUG!=='undefined'&&PE_DEBUG; for(const j of this.jobs){ const t0=dbg?performance.now():0, did=j.fn.call(host,P); if(dbg){ const d=performance.now()-t0; j.sys.ms+=d; this.jobMs+=d; } if(did) return this.lastJob=j; } return this.lastJob=null; }
  busyIf(sys,fn){ this.busyFns.push({sys:this.system(sys),fn}); } freshIf(sys,fn){ this.freshFns.push({sys:this.system(sys),fn}); } keep(sys,names){ this.system(sys); this.kept.push(...names); }
  busy(host,P){ const why=[]; for(const b of this.busyFns){ const w=b.fn.call(host,P); if(w) why.push(w); } return why; }
  fresh(host){ for(const f of this.freshFns) f.fn.call(host); }
  /* The standard form (engine/README.md): engine/main.js makes every system in one list with make(), then wire() hands each one R (every system by its key, the
     scheduler, the old engine object, gl) in init(R). A system reaches the others only through R, so what it depends on is written in one place. */
  /* a system spread over several files: each file adds its part, Predator.part('water',{fields:[...],methods:{...}}). make() puts the methods on the system;
     wire() keeps the engine's old names working for them and for the fields (read and written through to the system). The fields start undefined, as before. */
  part(sys,def){ const P=this.parts||(this.parts={}); (P[sys]||(P[sys]=[])).push(def); this.forward(sys,Object.fromEntries(Object.keys(def.methods).map(m=>[m,m]))); }
  /* the class for a system made only of parts */
  partClass(name,key){ return class extends PESystem { static key=key; static needs=[]; constructor(){ super(name,{}); } }; }
  make(Cls){ const s=new Cls(), old=this.systems.get(s.name);
    for(const d of (this.parts&&this.parts[s.name])||[]) for(const [k,f] of Object.entries(d.methods)) s[k]=f;
    if(old&&old!==s){ /* steps or passes were signed in under this name before the system itself was made: they are its own */ s.steps.push(...old.steps); s.jobs.push(...old.jobs); s.passes.push(...old.passes); s.groups=[...new Set([...s.groups,...old.groups])];
      if(s.label===s.name&&old.label) s.label=old.label; if(!s.file&&old.file) s.file=old.file; if(Object.prototype.hasOwnProperty.call(old,'isOn')&&s.isOn===PESystem.prototype.isOn) s.isOn=old.isOn;
      for(const L of [this.steps,this.jobs,this.passes,this.busyFns,this.freshFns]) for(const e of L) if(e.sys===old) e.sys=s; }
    this.systems.set(s.name,s); (this.made||(this.made=[])).push(s); return s; }
  wire(engine){ const R=this.R={core:this,engine,gl:typeof gl!=='undefined'?gl:null}; for(const s of this.made||[]) R[s.constructor.key||s.name]=s;
    for(const s of this.made||[]){ const P=this.parts&&this.parts[s.name]; if(!P) continue; s.R=R; s.G=engine;
      for(const d of P) this.expose(engine,s,Object.fromEntries((d.fields||[]).map(f=>[f,f])),Object.fromEntries(Object.keys(d.methods).map(m=>[m,m]))); }
    for(const s of this.made||[]){ for(const n of s.constructor.needs||[]) if(!R[n]) throw new Error('system '+s.name+' needs '+n+', which engine/main.js has not made'); if(s.init) s.init(R); } return R; }
  /* a system that keeps its own state: the engine's old names for its fields and methods go on working, read and written through to the system */
  expose(host,sys,fields={},methods={}){ for(const [old,now] of Object.entries(fields)) Object.defineProperty(host,old,{get(){ return sys[now]; },set(v){ sys[now]=v; },configurable:true,enumerable:true});
    for(const [old,now] of Object.entries(methods)) if(!Object.prototype.hasOwnProperty.call(host,old)) host[old]=(...a)=>sys[now](...a); }   /* a forwarder (or a wrapper put round it at load) is already there: keep it */
  /* at load, for each method a system took over: the engine's old name forwards to the system once it is made. Code that keeps or wraps an engine method at load
     (const sct=G.scatter; G.scatter=function(P){ sct.call(this,P); ... }) keeps working; expose() then leaves that name alone. */
  forward(sys,methods){ const self=this; for(const [old,now] of Object.entries(methods)) GameEngine[old]=function(...a){ const s=self.systems.get(sys); return s[now](...a); }; }
  /* glCheck > 0 (the report asked): that many frames, note for each pass its draw calls, triangles and any GL error straight after it */
  render(host,X){ this.lastX=X; if(this.glCheck>0){ this.glCheck--; const log=[]; while(gl.getError()); for(const p of this.passes){ const K=gl.__ge, c0=K?K.c:0, t0=K?K.t:0; host[p.fn](X); const K2=gl.__ge, e=gl.getError(); log.push({name:p.label||p.fn,calls:Math.max(0,(K2?K2.c:0)-c0),tris:Math.max(0,(K2?K2.t:0)-t0),err:e,px:this.probe?this.probe(host,X,p):null}); } this.passLog=log; return; }
    for(const p of this.passes) host[p.fn](X); }
  report(P){ const out=[]; for(const s of this.systems.values()) out.push({system:s.name,label:s.label,file:s.file,on:!!s.isOn(P),ownState:s.constructor!==PESystem,settings:s.groups,tierSettings:s.tier,steps:s.steps,jobs:s.jobs,passes:s.passes,stepMs:+s.ms.toFixed(2)});
    return {systems:out,order:{update:this.steps.map(e=>e.sys.name+': '+e.name),jobs:this.jobs.map(e=>e.sys.name+': '+e.name),render:this.passes.map(p=>p.sys.name+': '+(p.label||p.fn))},lastJob:this.lastJob?this.lastJob.sys.name+': '+this.lastJob.name:null}; }
}
const Predator=new PECore();
/* the systems that exist today, in the order of the design's system map; each file adds its steps, jobs and passes below its own code */
Predator.system('core',{label:'Core: frame scheduler, clock, seeds',file:'pe_core.js, ge_clock.js, ge_core.js',groups:['Performance']});
Predator.system('player',{label:'Player and character controller',file:'new_effects67.js',groups:['Player & physics'],isOn:P=>GE_CAM.indexOf(P.camMode)===1||GE_CAM.indexOf(P.camMode)===2});
Predator.system('camera',{label:'Camera',file:'ge_bookmarks.js, new_effects67.js',groups:['Camera']});
Predator.system('renderer',{label:'Renderer',file:'ge_render.js, ge_taa.js, ge_exposure.js',groups:['Lens (engine)']});
Predator.system('effects',{label:'Effects and particles',file:'ge_orbfx.js',groups:['Effect object'],isOn:P=>P.onEffect!==false&&(typeof GE_ORBFX_OFF==='undefined'||P.orbFx!==GE_ORBFX_OFF)});
Predator.system('terrain',{label:'Terrain',file:'ge_world.js',groups:['Tool','World','Erosion & relief','Mapping rules','Climate']});
Predator.system('water',{label:'Terrain: water, ice and lava',file:'ge_water.js, sea_state.js, sea_fft.js, ge_under.js',groups:['Water']});
Predator.system('physics',{label:'Collision and physics',file:'new_effects66.js, new_effects67.js',groups:['Player & physics']});
Predator.system('gui',{label:'GUI',file:'new_effects67.js'});
/* the engine's update is the core's step list; the frame's one background job runs between world upkeep and plant placing, where it always has */
GameEngine.update=function(dt,t,P){ Predator.update(this,dt,t,P); };
Predator.step('core','one background job',function(dt,t,P){ Predator.runJob(this,P); },70);

/* =====================================================================
   Predator Engine · the one shared spatial index.
   Every system that asks "what is in view?" or "what could touch this?" asks here, so nothing keeps a private grid or tree. Things are filed in named
   layers; a layer is a set of boxes with a bounding-volume tree (FXR.bvh) over them, and what each box stands for (the owner's items). Static layers are
   rebuilt when their owner says they changed; the moving layer is rebuilt every physics step. The index keeps its own state (a PESystem subclass).
   Layers today:
     bucket   the 16 x 16 pieces of the world: each box holds its terrain, water and plants (culling for the camera, the shadow bands and the sea mirror)
     object   floating and placed objects (culling, collision, the camera's own clearance)
     trunk    tree trunks: hard        bush   bushes: soft (they slow you down)        shot   shots in flight (moving; shot against shot)
   Calls:
     Spatial.set('object',boxes,n,items)     replace a layer: n x 6 floats (min xyz, max xyz); items is what the owner wants back for an id (an array, or a typed array it indexes itself)
     Spatial.frustum('bucket',planes,out)    ids in view (six planes from FXR.planes) -> count        Spatial.box('object',mn,mx,out)   ids whose box overlaps mn..mx -> count
     Spatial.ray('object',o,d,tmax,out)      ids whose box the ray crosses -> count
     Spatial.query(mask,mn,mx,fn)            every layer in the mask: fn(layerName,id,item); the mask comes from Spatial.mask('trunk','bush','object')
     Spatial.report()                        each layer: how many boxes, tree nodes, how often it was rebuilt and asked
   Sound, streaming, AI and water spray will file and ask here as they are built; a new kind of thing is a new layer, not a new structure.
   ===================================================================== */
class SpatialIndex extends PESystem { static key='spatial'; static needs=[];
  constructor(){ super('spatial',{label:'Spatial index',file:'pe_spatial.js'}); this.L=new Map(); this.asked=0; }
  layer(name){ let l=this.L.get(name); if(!l){ l={name,bit:1<<this.L.size,n:0,B:null,tree:null,items:null,built:0,asked:0,ids:new Int32Array(64)}; this.L.set(name,l); } return l; }
  mask(...names){ let m=0; for(const n of names) m|=this.layer(n).bit; return m; }
  set(name,B,n,items){ const l=this.layer(name); l.B=B; l.n=n; l.items=items||null; l.tree=FXR.bvh.build(B,n); l.built++; return l; }
  frustum(name,pl,out){ const l=this.layer(name); l.asked++; this.asked++; return l.tree?FXR.bvh.frustum(l.tree,pl,out):0; }
  box(name,mn,mx,out){ const l=this.layer(name); l.asked++; this.asked++; return l.tree?FXR.bvh.overlap(l.tree,mn,mx,out):0; }
  ray(name,o,d,tmax,out){ const l=this.layer(name); l.asked++; this.asked++; return l.tree?FXR.bvh.ray(l.tree,o,d,tmax,out):0; }
  /* several layers at once. fn must not ask the same layer again while it is being walked (each layer has one scratch list). */
  query(mask,mn,mx,fn){ let n=0; for(const l of this.L.values()){ if(!(l.bit&mask)||!l.tree||!l.n) continue; if(l.ids.length<l.n) l.ids=new Int32Array(l.n); l.asked++; this.asked++;
      const k=FXR.bvh.overlap(l.tree,mn,mx,l.ids); for(let q=0;q<k;q++){ const id=l.ids[q]; fn(l.name,id,l.items&&!ArrayBuffer.isView(l.items)?l.items[id]:id); } n+=k; } return n; }
  report(){ return [...this.L.values()].map(l=>({layer:l.name,boxes:l.n,treeNodes:l.tree?l.tree.nn:0,rebuilt:l.built,asked:l.asked})); }
  /* wired by engine/main.js once every system has been made (R: the systems by key, R.core the scheduler, R.engine the old engine object): old names, steps, passes, script calls */
  init(R){ this.R=R;

  }
}

/* =====================================================================
   Predator Engine · system switches (for debugging) and the sky's colour controls.
   One checkbox per system, in the panel's first group. Off, that system stops drawing, so a problem can be narrowed down by switching systems off one at a
   time. With every switch on, nothing here changes a pixel.
   How: once per frame the settings are looked at through sysView(P): a switched-off system reads as its own setting turned off (plants: off, weather: Off,
   shadows: 0 cascades, clouds: no cover ...). Systems with no setting of their own (terrain, roads, water, planet, objects, the effect object) are skipped
   where they are drawn (the passes in ge_render.js ask P.onTerrain and so on). v140: a switched-off system's own update steps stop too (Predator.pauseIf, below), so
   with every box off nothing of theirs runs; switching back on carries on from where it stopped.
   ===================================================================== */
const GE_SWITCH=[['onTerrain','Terrain (the land)'],['onRoads','Roads'],['onWater','Water (sea, lakes, rivers)'],['onFalls','Waterfalls'],['onPlanet','Planet and space'],['onPlants','Plants'],['onProps','Rocks and props'],
  ['onObjects','Objects (shapes, shots, the player)'],['onEffect','Effect object'],['onCar','Car'],['onBoat','Boat'],['onPrints','Footprints'],['onClouds','Clouds (off = a clear sky)'],['onWeather','Weather'],['onShadows','Shadows'],
  ['onShafts','Light shafts and spot lights'],['onFlare','Lens flare'],['onWildlife','Birds, bats and fish'],['onPost','Post effects (bloom, light rays)']];   /* v140: wildlife and post effects get boxes too */
GameEngine.schema={ 'Systems on / off (debugging)':Object.fromEntries(GE_SWITCH.map(([k,l])=>[k,{v:true,label:l}])), ...GameEngine.schema };
Object.assign(GameEngine.schema['Sky & light'],{ skyTop:{type:'color',v:'#ffffff',label:'Sky colour: tint at the top'}, skyHorizon:{type:'color',v:'#ffffff',label:'Sky colour: tint at the horizon'}, skyGain:[1,0,3,.05,'Sky brightness (×)'] });
Object.assign(GameEngine,{
  /* the frame's settings with switched-off systems reading as off */
  sysView(P){ let Q=null; const set=(k,v)=>{ if(!Q) Q=Object.create(P); Q[k]=v; };
    if(P.onPlants===false) set('plants',false); if(P.onProps===false) set('props',false); if(P.onPrints===false) set('prints',false); if(P.onWeather===false) set('weather','Off');
    if(P.onShafts===false){ set('shafts',GE_SHAFTS[0]); set('spot',GE_SPOTS[0]); } if(P.onFlare===false) set('flare',GE_FLARES[0]); if(P.onCar===false) set('car',false); if(P.onFalls===false) set('falls',false);
    if(P.onShadows===false) set('cascades',0); if(P.onClouds===false){ set('coverage',0); set('cloudShadow',0); } if(P.onWater===false) set('planar',false);
    return Q||P; },
  /* the sky's two tints, times its brightness: [top, horizon], each r g b */
  skyTints(P){ const g=P.skyGain??1, a=hex2lin(P.skyTop||'#ffffff'), b=hex2lin(P.skyHorizon||'#ffffff'); return [a.map(v=>v*g),b.map(v=>v*g)]; },
});
{ const on=k=>P=>P[k]!==false;
  for(const [s,k] of [['water','onWater'],['water.spray','onWater'],['water.wake','onWater'],['water.ocean','onWater'],['effects','onEffect'],['vehicles','onCar'],['water.boat','onBoat']]) Predator.pauseIf(s,P=>P[k]===false);
  Predator.system('terrain',{isOn:on('onTerrain')}); Predator.system('water',{isOn:on('onWater')});

 }

/* =====================================================================
   Predator Engine · event bus. Systems never call each other directly: they publish events here, and any system that cares subscribes.
   Queued by default: emit() stores the event, and flush() hands the queue out at one fixed point in each frame (the end of update,
   after the simulation and before rendering), so events always arrive in the same order. {now:true} delivers at once.
   Every event is stamped with the frame it was emitted in, and the last 256 are kept: GE.events() reads them, and replay will.
   Payloads (all positions in metres, world space):
     footstep        {at:[x,y,z], code, layer, ground, speed}   code = the terrain layer id under the foot, layer = its name,
                                                                ground = what a footprint there is made of (null on rock, road, ice)
     impact          {at, normal, codes, force}
     shot            {origin:[x,y,z], dir:[x,y,z], speed, n}
     splash          {at, size}
     material.change {entity, from, to}
     weather.change  {from, to, mode}
     time.change     {hour, from, running}   once per whole hour, or when the hour is moved
     state.change    {machine, from, to}     machine: 'camera' | 'player'
     entity.added    {id, kind}   entity.removed {id}
     asset.loaded    {id}
     tier.change     {tier, auto, why, gpu}
     vehicle.jump    {at, speed}   vehicle.land {at, airtime, height, impact}   vehicle.spin {at, speed}   vehicle.spinEnd {at}   vehicle.lap {lap, time}
     camera.cut      {rig, label}   a car camera rig cut (ge_cams.js)
   ===================================================================== */
/* the debug switch (top left of the page, or GE.debug()): off, no debugging feature runs (read-outs, the event log, profiling read-out);
   error catching is not behind it. Remembered per browser. */
let PE_DEBUG=(()=>{ try{ return localStorage.getItem('pe_debug')==='1'; }catch(e){ return false; } })();
const GE_EVENTS=['footstep','impact','shot','splash','material.change','weather.change','time.change','state.change','entity.added','entity.removed','asset.loaded','tier.change','vehicle.jump','vehicle.land','vehicle.spin','vehicle.spinEnd','vehicle.lap','camera.cut','boat.hit','asset.fetched','cmd.run'];
class EventSystem extends PESystem { static key='events'; static needs=[];
  constructor(){ super('events',{label:'Event system',file:'events/ge_events.js'}); this.subs=new Map(); this.q=[]; this.log=[]; this.count={}; this.frame=0; this.warned=new Set(); this.W={}; }
  /* made first in engine/main.js, so every other system's init can subscribe through R.events (the old engine object keeps its name for it: GameEngine.events) */
  init(R){ this.R=R; const G=R.engine; G.events=this;
    R.core.step('events','watch and hand out',(dt,t,P)=>{ this.watch(P,G); this.flush(G.frameN); },120); }
  on(name,fn){ this.known(name); let a=this.subs.get(name); if(!a) this.subs.set(name,a=[]); a.push(fn); return ()=>this.off(name,fn); }
  off(name,fn){ const a=this.subs.get(name); if(a){ const i=a.indexOf(fn); if(i>=0) a.splice(i,1); } }
  emit(name,data,o){ this.known(name); const e={name,frame:this.frame,data:data||{}}; if(o&&o.now) this.deliver(e); else this.q.push(e); }
  flush(frame){ const q=this.q; this.q=[]; for(const e of q) this.deliver(e); this.frame=frame; }
  deliver(e){ if(PE_DEBUG){ this.log.push(e); if(this.log.length>256) this.log.splice(0,this.log.length-256); this.count[e.name]=(this.count[e.name]||0)+1; }   /* the log is a debugging feature */
    const a=this.subs.get(e.name); if(a) for(const fn of a.slice()){ try{ fn(e.data,e); }catch(err){ console.error('event '+e.name,err); } } }
  known(name){ if(!GE_EVENTS.includes(name)&&!this.warned.has(name)){ this.warned.add(name); console.warn('Predator Engine: "'+name+'" is not in the event list (GE_EVENTS)'); } }
  recent(n=32,name){ const l=name?this.log.filter(e=>e.name===name):this.log; return l.slice(-n); }
  /* settings and states that publish events when they change: the hour, the weather, the camera mode and the player's state.
     The first frame only records them, so a page load publishes nothing. */
  watch(P,G){ const W=this.W, E=this, Y=G.ply;
    { const hr=P.hour, hf=Math.floor(hr); if(W.hr!=null&&(hf!==W.hf||Math.abs(hr-W.hr)>.25)) E.emit('time.change',{hour:+hr.toFixed(2),from:+W.hr.toFixed(2),running:!!P.dayRun}); if(W.hr==null||hf!==W.hf||Math.abs(hr-W.hr)>.25) W.hf=hf; W.hr=hr; }
    { const wx=P.weather+'|'+P.wxMode; if(W.wx!=null&&wx!==W.wx) E.emit('weather.change',{from:W.wxName,to:P.weather,mode:P.wxMode}); W.wx=wx; W.wxName=P.weather; }
    if(W.cam!=null&&P.camMode!==W.cam) E.emit('state.change',{machine:'camera',from:W.cam,to:P.camMode}); W.cam=P.camMode;
    { const st=!(Y&&Y.on)?'off':Y.swim?'swim':'walk'; if(W.ply!=null&&st!==W.ply) E.emit('state.change',{machine:'player',from:W.ply,to:st}); W.ply=st; } }
}
GameEngine.setDebug=function(on){ PE_DEBUG=!!on; try{ localStorage.setItem('pe_debug',PE_DEBUG?'1':'0'); }catch(e){} const cb=typeof document!=='undefined'&&document.getElementById('dbg'); if(cb) cb.checked=PE_DEBUG; if(!PE_DEBUG) this.stat=''; if(typeof PELog!=='undefined') PELog.badge(); return PE_DEBUG; };

/* =====================================================================
   Game Engine · clock, seeded random numbers and repeatable frames.
   Every system reads the time from GameEngine.now() and random numbers from geRnd(), never from the browser directly, so a frame can be drawn again
   exactly: the same clock, the same seed, the same pixels. That is what bookmark shots and the render farm (ge_bookmarks.js) stand on.
     now()            milliseconds: the real clock, or the stepped one while frames are being drawn by hand
     rnd() / geRnd()  the next number in [0,1) from the engine's generator; seed(n) restarts it
     busy(P)          what is still being built ([] when the scene is finished); each system reports its own (Predator.busyIf)
     capBegin(o)      take over the clock: hold the page's loop, start time, frame count, seed and every frame-to-frame memory from a known state
     capFrame()       draw one frame with the fixed time step        capEnd()   give the clock back and put the scene's own time back
   ===================================================================== */
const geRnd=()=>GameEngine.rnd();
Object.assign(GameEngine,{
  now(){ return this.cap?this.cap.clock:performance.now(); },
  seed(n){ this.rs0=(n==null?0x2545f491:n)>>>0; return this.rs0; },
  rnd(){ let t=this.rs0=((this.rs0??0x2545f491)+0x6D2B79F5)>>>0; t=Math.imul(t^(t>>>15),t|1); t^=t+Math.imul(t^(t>>>7),t|61); return ((t^(t>>>14))>>>0)/4294967296; },   /* mulberry32 */
  /* what is still being made: every system names its own unfinished work (Predator.busyIf). A shot waits for this to come back empty, so two runs draw the same finished scene. */
  busy(P){ return Predator.busy(this,P||state.game_engine.fx); },
  /* A repeatable shot: the clock, frame count, seed and physics clock start from known values, and every system forgets its frame-to-frame memory
     (Predator.freshIf: each system's own list, next to its code). The fields in Predator.keep are put back afterwards. */
  capBegin(o={}){ if(this.cap) this.capEnd(); const P=state.game_engine.fx, keep={}; for(const k of Predator.kept) keep[k]=this[k];
    this.cap={keep,hour:P.hour,autoOrbit:P.autoOrbit,simT:FXHost.clock(),clock:1e6,dt:o.dt||1/30,n:0}; FXHost.hold(true);
    P.autoOrbit=0; this.time=o.t??60; this.frameN=0; this.seed(o.seed??1); FXHost.clock(this.time); Predator.fresh(this); return this.cap; },
  capFrame(){ const C=this.cap; if(!C) return; C.clock+=C.dt*1000; C.n++; FXHost.step(C.dt); },
  capEnd(){ const C=this.cap; if(!C) return; const P=state.game_engine.fx; this.cap=null; Predator.fresh(this); for(const k of Predator.kept) this[k]=C.keep[k];   /* systems start their frame memory again; the kept fields get their own values back */
    if(!P.dayRun) P.hour=C.hour; P.autoOrbit=C.autoOrbit; FXHost.clock(C.simT); FXHost.hold(false); },
});
Predator.keep('core',['time','frameN','rs0']);
Predator.busyIf('core',function(P){ return this.setAt&&performance.now()-this.setAt<450?'settings changing':null; });
/* the frame's clock: the world is built on the first frame; time, the frame count and the time of day move on */
Predator.step('core','clock',function(dt,t,P){ if(!this.H) this.build(P); this.time+=dt; this.ot+=dt*P.autoOrbit; this.frameN++; this.lastDt=dt; if(P.dayRun) P.hour=(P.hour+dt*P.daySpeed)%24; },20);

/* =====================================================================
   Predator Engine · quality tiers. Quality is set once, at load, from a snapshot of the device: one of six tiers, the same six names
   in every system. The frame rate never changes quality mid-run; the director keeps only its camera and scene switches.
   A tier is one column of the table below, and Medium is the engine's old defaults. A tier only sets device settings (the "keep" ones,
   which never travel with a scene or a link), so a scene made on a desktop opens at the phone's own tier.
   The table is applied when the pick changes: on a first visit, on a new device, or when a tier is chosen in the panel. On the same
   device it is not applied again, so tweaks made after it stay.
   The snapshot: GPU name, largest texture, the extensions present, screen, pixel ratio, memory hint, cores, phone or not, software or not.
   The pick (Auto): software renderer Extra Low; phone Medium, or Low with little memory or small textures; desktop with an integrated
   GPU Medium; desktop with a large discrete GPU Extra High; other desktops High. Super is never picked: it is for choosing by hand.
   Rendering path by tier (from the design): the phone tiers (Extra Low to Medium) stay forward; the PC tiers (High and up) go deferred.
   ===================================================================== */
const GE_TIERS=['Extra Low','Low','Medium','High','Extra High','Super'], GE_TIER_OPTS=['Auto (from the device)',...GE_TIERS];
/* one row per setting, one column per tier: Extra Low, Low, Medium, High, Extra High, Super */
const GE_TIER_REV='150';   /* bump when a row is added or changed, so devices pick the new values up once */
const GE_TIER_TABLE={
  cascades:     [1,2,3,3,4,4],
  planar:       [false,true,true,true,true,true],
  plantDetail:  ['Low','Low','Medium','High','High','High'],
  plantVariants:[2,2,3,3,4,4],
  treeDetail:   ['Medium','High','Ultra','Ultra','Ultra','Ultra'],
  printRes:     [GE_PRINT_RES[0],GE_PRINT_RES[0],GE_PRINT_RES[1],GE_PRINT_RES[1],GE_PRINT_RES[2],GE_PRINT_RES[2]],
  texRes:       ['256','256','256','512','512','512'],
  cloudQ:       ['Low','Low','Low','Medium','High','High'],
  meshRes:      ['Half (128)','Full (256)','Full (256)','Full (256)','Full (256)','Full (256)'],
  meshErr:      [5,4,3,2,1.5,1],
  simSteps:     [2,2,3,3,4,4],
  macroNear:    [40,50,70,160,160,160],
  cloudRes:     [.28,.32,.36,0,0,0],   /* v150: the cloud march's share of the screen's width (0 = from its own pixel budget, .44 at a phone's 645x1229). The iPhone report put the clouds at 15 ms of 40 */
  cloudMarch:   [.5,.55,.55,.65,.65,.65] };   /* v139: where the baked ground takes over from the live blend (m). The live blend is the ground's dearest part on a phone: the iPhone report showed the land worth 25 fps */
/* the director's two old frame-rate choices, now fixed per tier: plant and shader detail distance, and parallax occlusion on the ground */
const GE_TIER_K={ bias:[.35,.5,1,1,1,1], pom:[false,false,false,true,true,true], path:['forward','forward','forward','deferred','deferred','deferred'] };
GameEngine.schema.Performance={ tier:{v:GE_TIER_OPTS[0],options:GE_TIER_OPTS,label:'Quality tier (picked once at load from the device; choose one to override)',keep:true}, ...GameEngine.schema.Performance };
/* The tier system keeps its own state: the setting it last saw (sel), the tier in use (now), that tier's fixed choices (K) and the device snapshot.
   The engine's old names (tierNow, tierK, device, tierCheck...) read and write through to it (Predator.expose, below). */
class TierSystem extends PESystem { static key='tiers'; static needs=[];
  constructor(){ super('tiers',{label:'Tiers and the device snapshot',file:'ge_tiers.js',groups:['Performance'],tier:Object.keys(GE_TIER_TABLE)}); this.sel=undefined; this.now=null; this.K=null; this.device=null; }
  snap(){ const d={gpu:'unknown'}; try{ const e=gl.getExtension('WEBGL_debug_renderer_info'); d.gpu=String(e?gl.getParameter(e.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)); }catch(e){}
    d.maxTex=gl.getParameter(gl.MAX_TEXTURE_SIZE);
    /* what the GPU offers, read from the list of supported extensions: asking for an extension switches it on, and a snapshot must not change what it measures
       (v88 asked, which switched parallel shader compiling on for every shader built afterwards on phones that have it) */
    const sup=new Set(gl.getSupportedExtensions()||[]), has=n=>sup.has(n);
    d.ext={etc2:has('WEBGL_compressed_texture_etc'),dxt:has('WEBGL_compressed_texture_s3tc'),astc:has('WEBGL_compressed_texture_astc'),floatRT:has('EXT_color_buffer_float'),floatLin:has('OES_texture_float_linear'),
      timer:has('EXT_disjoint_timer_query_webgl2'),multiDraw:has('WEBGL_multi_draw'),parallelCompile:has('KHR_parallel_shader_compile')};
    d.lim={texUnits:gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS),fragUni:gl.getParameter(gl.MAX_FRAGMENT_UNIFORM_VECTORS),vertUni:gl.getParameter(gl.MAX_VERTEX_UNIFORM_VECTORS),vary:gl.getParameter(gl.MAX_VARYING_VECTORS),tex3d:gl.getParameter(gl.MAX_3D_TEXTURE_SIZE),layers:gl.getParameter(gl.MAX_ARRAY_TEXTURE_LAYERS),drawBuf:gl.getParameter(gl.MAX_DRAW_BUFFERS)};
    const nav=typeof navigator!=='undefined'?navigator:{}; d.screen=typeof screen!=='undefined'?[screen.width,screen.height]:null; d.dpr=(typeof devicePixelRatio!=='undefined'&&devicePixelRatio)||1;
    d.mem=nav.deviceMemory||null; d.cores=nav.hardwareConcurrency||null; d.os=((nav.userAgent||'').match(/(iPhone OS|CPU OS|Android|Mac OS X|Windows NT) [\d_.]+/)||[''])[0].replace(/_/g,'.');
    d.mobile=/iPhone|iPad|iPod|Android|Mobile/i.test(nav.userAgent||'')||(nav.maxTouchPoints>1&&/Macintosh/.test(nav.userAgent||''));
    d.software=/SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(d.gpu); return d; }
  pick(d){ if(d.software) return 'Extra Low';
    if(d.mobile) return (d.mem&&d.mem<=3)||d.maxTex<8192?'Low':'Medium';
    if(/Intel|UHD|Iris|Mali|Adreno|PowerVR/i.test(d.gpu)) return 'Medium';
    if(d.maxTex>=16384&&/RTX|Radeon RX|Radeon Pro|Arc A|Apple M\d (Pro|Max|Ultra)/i.test(d.gpu)) return 'Extra High';
    return 'High'; }
  /* called at the top of every update; does work only when the tier setting changes (and once, at load) */
  check(P){ if(P.tier===this.sel) return; const first=this.sel===undefined; this.sel=P.tier; if(!this.device) this.device=this.snap();
    const auto=!GE_TIERS.includes(P.tier), name=auto?this.pick(this.device):P.tier, i=GE_TIERS.indexOf(name);
    this.now=name; this.K={bias:GE_TIER_K.bias[i],pom:GE_TIER_K.pom[i],path:GE_TIER_K.path[i]};
    let last=null; try{ last=localStorage.getItem('pe_tier'); }catch(e){} if(last&&last.split('|')[1]!==GE_TIER_REV) last=null; else if(last) last=last.split('|')[0];   /* the table changed since this device last saw it: apply it again once */
    const vals={}; if(!GE_POM.includes(P.groundPom)) vals.groundPom=GE_POM[0];   /* an old saved name for the parallax mode */
    if(!(first&&last===name)) for(const k in GE_TIER_TABLE) vals[k]=GE_TIER_TABLE[k][i];   /* the same tier as last time on this device: keep the tweaks made since */
    if(Object.keys(vals).length){
      if(first&&!GameEngine.H){ Object.assign(P,vals); if(typeof refresh==='function') refresh(Object.keys(vals)); if(typeof save==='function') save(); }   /* before the first build: nothing to rebuild yet */
      else GE.set(vals); }   /* later: the panel's own path, which rebuilds what needs it */
    try{ localStorage.setItem('pe_tier',name+'|'+GE_TIER_REV); }catch(e){}
    GameEngine.events.emit('tier.change',{tier:name,auto,why:first?'load':'chosen',gpu:this.device.gpu}); }
  /* wired by engine/main.js once every system has been made (R: the systems by key, R.core the scheduler, R.engine the old engine object): old names, steps, passes, script calls */
  init(R){ this.R=R;
Predator.expose(GameEngine,Tiers,{tierSel:'sel',tierNow:'now',tierK:'K',device:'device'},{tierCheck:'check',tierPick:'pick',deviceSnap:'snap'});
Predator.step('tiers','tier check',function(dt,t,P){ Tiers.check(P); },10);
  }
}

/* Predator Engine · terrain · the baked ground: the whole world's blended ground drawn once from above, for the distance (split from ge_world.js in v99; erosion and climate moved to worldgen, roads to roads, in v112) */
Predator.part('terrain',{fields:["_all", "_mk", "mac", "macDirty", "macN", "macSig", "macT"],methods:{
  /* The ground's colour is decided by maps (material ids, climate, slope, height, the erosion maps) and blended per pixel from up to several textures. That is worth doing near the
     camera and wasted far away. So the whole world's blended ground is drawn once from above into one texture with mipmaps; beyond "Baked ground takes over" the terrain reads that.
     It is redrawn only when something that decides the ground changes: the land, a painted id, a texture, a rule, the shoreline. */
  macTick(P,U,fin){ const res=+P.macroRes||0; if(!res){ if(this.mac){ gl.deleteTexture(this.mac.tex); gl.deleteFramebuffer(this.mac.fb); this.mac=null; } return; }
    const ks=this._mk||(this._mk=Object.keys(this.G.schema['Mapping rules']).concat(['relief','scree','baseWater','oceanDepth','texRes'])), sig=(this.G.frameN|0)%8&&this.macSig?this.macSig:res+'|'+ks.map(k=>P[k]).join('|'); if(sig!==this.macSig){ this.macSig=sig; this.macDirty=true; }   /* the settings are compared every 8th frame, not every frame */
    const busy=!!this.G.ptrDown&&this.G.time-(this.G.ptrT||0)<1.5&&GE_TOOLS.indexOf(P.tool)>1, gap=this.G.time-(this.macT??-99);
    if((this.macDirty||!this.mac||this.mac.res!==res)&&!busy&&gap>(this.G.live?4:.5)&&this.G.time-(this.G.texBusyT??-99)>.5&&this.G.matT){ this.G.macBake(P,U,res); this.macDirty=false; this.macT=this.G.time; this.macN=(this.macN||0)+1; }
    if(this.mac&&this.mac.ok){ U.uMac={tex:this.mac.tex}; U.uMacD=[P.macroNear,P.macroNear*1.7,fin&&!busy?1:0]; U.uGB=[Math.max(P.groundBlend,.01),P.groundBlend>0?.85:0]; } },
  macBake(P,U,res){ gl.activeTexture(gl.TEXTURE0);
    if(!this.mac||this.mac.res!==res){ if(this.mac){ gl.deleteTexture(this.mac.tex); gl.deleteFramebuffer(this.mac.fb); } const tex=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,tex); gl.texStorage2D(gl.TEXTURE_2D,Math.log2(res)+1,gl.RGBA8,res,res);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      const fb=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,fb); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0); this.mac={tex,fb,res,ok:false}; }
    const S=this.G.S, t=this.G.p.terrain, all=this._all||(this._all=new Uint8Array(256).fill(1));
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.mac.fb); gl.viewport(0,0,res,res); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.disable(gl.SCISSOR_TEST); gl.colorMask(true,true,true,true); gl.clearColor(.3,.3,.3,.9); gl.clear(gl.COLOR_BUFFER_BIT);
    /* straight down, the world square filling the texture; the far tile size, no close-up detail */
    geUse(t,{...U,uVP:new Float32Array([2/S,0,0,0, 0,0,-1e-5,0, 0,2/S,0,0, 0,0,0,1]),uEye:[0,3e4,0],uTS:[.15,.15,0],uMacD:[0,1,0],uBake:{i:1},uClip:{i:0},uView:{i:0},uBrush:[0,0,1,0],uStride:{i:1},uLodD:0,uBendR:0,uFar:1,uBL:{u4:ZBL}});
    gl.activeTexture(gl.TEXTURE14); gl.bindTexture(gl.TEXTURE_2D_ARRAY,this.G.matT); gl.uniform1i(t.u.uMat,14); gl.activeTexture(gl.TEXTURE13); gl.bindTexture(gl.TEXTURE_2D_ARRAY,this.G.matT2); gl.uniform1i(t.u.uMat2,13); gl.activeTexture(gl.TEXTURE0);
    gl.bindVertexArray(emptyVAO); if(!this.bk) this.G.bucketsBuild(); this.G.gridDraw(1,all); gl.bindVertexArray(quadVAO);
    gl.bindTexture(gl.TEXTURE_2D,this.mac.tex); gl.generateMipmap(gl.TEXTURE_2D); gl.bindFramebuffer(gl.FRAMEBUFFER,null); this.mac.ok=true; },
}});

/* Predator Engine · core · from ge_world.js (split by system in v99) */
Object.assign(GameEngine,{
   /* the strand and the shallows are smoothed flat: sand, not gullies */
  build(P){ const sig=[P.world,P.seed,P.span].join('|'); if(sig!==this.genSig||this.regen||!this.H){ this.genSig=sig; this.regen=false; this.generate(P); } }
});

/* Predator Engine · worldgen · the world from a seed: heights, coast, rivers, materials and plants (split from ge_world.js in v99; erosion.js and climate.js beside it) */
Object.assign(GameEngine,{
  generate(P){ const N=GE_N, D=P.oceanDepth, s=P.seed, H=this.H=new Float32Array(N*N), ID=this.ID=new Uint8Array(N*N), SRC=this.SRC=new Float32Array(N*N), PL=this.PL=new Uint8Array(N*N*4), PL2=this.PL2=new Uint8Array(N*N*4), W0=new Float32Array(N*N*4), wi=GE_WORLDS.indexOf(P.world);
    this.S=P.span; this.WD=null; this.RC=null; this.rel=null; const U=i=>(i+.5)/N*2-1, E=new Float32Array(N*N), RD=new Float32Array(N*N).fill(99);
    const shelf=e=>e>-8&&e<10?(e>0?10*Math.pow(e/10,1.9):-8*Math.pow(-e/8,1.6)):e;   /* coastal shelf: land flattens toward the waterline and the sea stays shallow for a while */
    const spring=(u,v,r=1.6)=>{ const ci=(u+1)/2*N-.5, cj=(v+1)/2*N-.5; for(let j=Math.floor(cj-r);j<=cj+r;j++) for(let i=Math.floor(ci-r);i<=ci+r;i++) if(i>1&&j>1&&i<N-2&&j<N-2&&Math.hypot(i-ci,j-cj)<=r) SRC[j*N+i]=1; };
    /* carve a river corridor along a path. bed(t) = bed height, over = also raise ground to the corridor (true) or only cut (false) */
    const carve=(pt,bed,w,over,wet)=>{ const M=220, px=[], pz=[]; for(let k=0;k<=M;k++){ const q=pt(k/M); px.push(q[0]); pz.push(q[1]); }
      for(let j=0;j<N;j++) for(let i=0;i<N;i++){ const u=U(i), v=U(j); let bd=1e9, bk=0; for(let k=0;k<=M;k+=2){ const d=(u-px[k])*(u-px[k])+(v-pz[k])*(v-pz[k]); if(d<bd){ bd=d; bk=k; } }
        const dn=Math.sqrt(bd)/w; if(dn>14) continue; const c=j*N+i, t=bk/M, tg=bed(t)+1.3*Math.min(dn*dn,1)+Math.max(dn-1,0)*.8; let h=tg+(E[c]-tg)*geSS(2,14,dn); if(!over(t)) h=Math.min(h,E[c]); E[c]=h; RD[c]=Math.min(RD[c],dn);
        if(dn<1&&t<.97) W0[c*4]=Math.max(W0[c*4],wet); } };
    if(wi===0){ const peak=96, Lc=[-.18,-.14], rl=.072, Lh=72, ang=.62+((s%7)-3)*.05, dx=Math.cos(ang), dz=Math.sin(ang), tf=.36, hb=16, SW=[-.36,.44], HL=[.42,-.36];
      /* a volcano with a crater lake in the north-west, a range of hills in the east, rolling lowland between them, a marsh in the south-west and two islets off the coast */
      for(let j=0;j<N;j++) for(let i=0;i<N;i++){ const u=U(i), v=U(j), r=Math.hypot(u*1.02,v*.95)*(1+.55*(geFbm(u*1.6+5,v*1.6+3,s,4)-.5))-.06*(geFbm(u*5+1,v*5+8,s+2,3)-.44), m=1-geSS(.3,.96,r), t=(m-.3)/.7;
        let e; if(t<0) e=-D*geSS(0,.43,-t)+Math.exp(-((u-.76)*(u-.76)+(v+.6)*(v+.6))/.0045)*(D+11)+Math.exp(-((u+.8)*(u+.8)+(v-.56)*(v-.56))/.003)*(D+8);
        else { const wu=u+.22*(geFbm(u*1.4+31,v*1.4+17,s+21,3)-.5), wv=v+.22*(geFbm(u*1.4+3,v*1.4+41,s+22,3)-.5), rg=(1-Math.abs(2*geFbm(wu*2.1+11,wv*2.1+7,s+3,5)-1))*(.9+.2*(1-Math.abs(2*geFbm(wu*5.3+2,wv*5.3+9,s+5,3)-1))),
            ms=Math.exp(-((u-Lc[0])*(u-Lc[0])+(v-Lc[1])*(v-Lc[1]))/.15), hl=Math.exp(-((u-HL[0])*(u-HL[0])+(v-HL[1])*(v-HL[1]))/.06), sb=.88*Math.exp(-((u-SW[0])*(u-SW[0])+(v-SW[1])*(v-SW[1]))/.022);
          e=t*6+Math.pow(t,1.15)*(20*rg+peak*ms*(.5+.62*rg*rg)+34*hl*(.45+.6*rg))+(geFbm(u*9,v*9,s+9,3)-.5)*3*t; e=e*(1-sb)+3.4*sb; }
        E[j*N+i]=e; }
      this.erodeHi(P,E,s,24000,3);
      const RC=this.RC=new Float32Array(N*N);
      for(let j=0;j<N;j++) for(let i=0;i<N;i++){ const u=U(i), v=U(j), c=j*N+i, e0=E[c]; let e=shelf(e0);
        /* a real shore is either a smooth beach or a low, nearly vertical rock face: stretches of this coast (chosen by a slow noise round the island, never the marsh) get the rock bank */
        const an=Math.atan2(v,u), kr=geSS(.5,.58,geFbm(Math.cos(an)*1.9+5,Math.sin(an)*1.9+9,s+77,3)/.875)*geSS(.24,.36,Math.hypot(u-SW[0],v-SW[1])); if(kr>0&&e0>-12&&e0<40){ const bank=3.4+2.2*geFbm(u*7+3,v*7+1,s+78,2), er=e0>.25?e0+bank:e0*1.7-.5; e+=(er-e)*kr; RC[c]=kr; }
        const ds=Math.hypot(u-SW[0],v-SW[1]); if(ds<.2&&e>.3&&e<2.6){ const pk=geFbm(u*26,v*26,s+44,3); if(pk<.4){ e-=.55*(1-ds/.2); W0[c*4]=.3; } }   /* pools standing in the marsh */
        const dl=Math.hypot(u-Lc[0],v-Lc[1]); if(dl<rl) e=Lh-.9-3.5*(1-(dl/rl)*(dl/rl)); else if(dl<rl*1.8){ const k=geSS(rl,rl*1.8,dl); e=(Lh+1.5)*(1-k)+Math.max(e,Lh+1.5)*k; }
        E[c]=e; if(dl<rl*1.1&&e<Lh-.7) W0[c*4]=Lh-.7-e; }
      carve(t=>{ const l=rl*.9+t*1.04, m=Math.sin(t*7+s)*.045*Math.sqrt(t); return [Lc[0]+dx*l-dz*m,Lc[1]+dz*l+dx*m]; },
        t=>t<tf?Lh-.9-t/tf*6:t<tf+.012?Lh-6.9-(t-tf)/.012*(Lh-6.9-hb):t<tf+.07?hb-2.2:hb-(t-tf-.07)/(1-tf-.07)*(hb+1.2), .016, t=>t<tf+.08, .3);
      const S2=[HL[0]-.03,HL[1]+.02], e2=E[Math.floor((S2[1]+1)/2*N)*N+Math.floor((S2[0]+1)/2*N)];
      carve(t=>{ const m=Math.sin(t*6+s*2)*.04; return [S2[0]+.24*t+m,S2[1]-.62*t]; }, t=>e2-1.5-t*(e2-.3), .013, t=>false, .2);
      spring(Lc[0],Lc[1],2.2); spring(S2[0],S2[1]); for(let c=0;c<N*N;c++) H[c]=Math.max(0,E[c]+D);
      this.isl={Lc,rl,ang};
    } else if(wi===1){ for(let j=0;j<N;j++) for(let i=0;i<N;i++){ const u=U(i), v=U(j), xc=.25*Math.sin(v*2.6+s), dxx=Math.abs(u-xc), hv=30-(v+1)*10-9*geSS(.08,.1,v);
        let e=hv+Math.pow(dxx,1.5)*95+(geFbm(u*4,v*4,s,5)-.5)*12*geSS(.05,.4,dxx)-1.8*(1-geSS(0,.035,dxx)); e*=geSS(1,.84,Math.max(Math.abs(u),Math.abs(v))); E[j*N+i]=e; H[j*N+i]=Math.max(0,e); RD[j*N+i]=dxx/.03; if(dxx<.03&&Math.abs(v)<.8) W0[(j*N+i)*4]=.3; }
      if(P.erosion>0){ const E0=Float32Array.from(E); this.erodeHi(P,E,s,0,-1e30); for(let c=0;c<N*N;c++){ const k=geSS(1.3,3.5,RD[c]); E[c]=E0[c]+(E[c]-E0[c])*k; H[c]=Math.max(0,E[c]); } }
      spring(.25*Math.sin(-.86*2.6+s),-.86,2.2);
    } else if(wi===2){ for(let j=0;j<N;j++) for(let i=0;i<N;i++){ const u=U(i), v=U(j); let e=(geFbm(u*2.2+3,v*2.2+8,s,5)-.5)*150*geSS(1,.7,Math.hypot(u,v))-10; e=e<0?Math.max(-D,e*D/22):e*.9+(geFbm(u*8,v*8,s+4,3)-.5)*3; E[j*N+i]=e; }
      this.erodeHi(P,E,s,18000,3); for(let c=0;c<N*N;c++){ E[c]=shelf(E[c]); H[c]=Math.max(0,E[c]+D); }
    } else if(wi===4){
      /* Falls circuit (for the racer and the waterfalls): a horseshoe of cliffs round a basin lake in the north, three rivers running off the plateau over
         the rim, and rolling lowland to the south for the road. The land is shaped and eroded first; the basin, the cliff, the lake and the channels are cut
         afterwards, so the rain never wears the cliff into a slope. */
      const B=[0,-.15], rb=.32, rl=.15, LK=7, cw=.006, ss=geSS;
      const rim=th=>rb+.012*Math.sin(th*7+s)+.01*(geFbm(Math.cos(th)*2+4,Math.sin(th)*2+1,s+31,3)-.5);
      for(let j=0;j<N;j++) for(let i=0;i<N;i++){ const u=U(i), v=U(j), r=Math.hypot(u*.93,v*.9)*(1+.16*(geFbm(u*1.5+5,v*1.5+3,s,4)-.5)), t=1-ss(.72,.98,r);
        const land=-3+15*Math.pow(t,.6)+5*(geFbm(u*2.4+1,v*2.4+7,s+2,4)-.5)*t+1.5*(geFbm(u*9,v*9,s+9,3)-.5)*t, band=(1-ss(-.26,.05,v))*ss(0,.25,t), plat=58+9*(geFbm(u*2+11,v*2+3,s+5,4)-.5)+6*ss(-.3,-.75,v);
        E[j*N+i]=r>=.98?-3-(D-3)*ss(.98,1.15,r):land+(Math.max(land,plat*Math.min(1,t*3))-land)*band; }
      this.erodeHi(P,E,s,22000,3);
      const ang=[235,270,305].map(a=>a*Math.PI/180), lipH=[];
      /* the basin: inside the rim the ground drops to the lake's shore; the step is one or two cells wide, so it stands as a cliff */
      for(let j=0;j<N;j++) for(let i=0;i<N;i++){ const u=U(i), v=U(j), c=j*N+i, dx=u-B[0], dz=v-B[1], dB=Math.hypot(dx,dz), th=Math.atan2(dz,dx), R=rim(th);
        const floor=LK+1.2+2.2*ss(rl,R,dB)+.6*(geFbm(u*12,v*12,s+12,2)-.5), k=ss(R-.004,R+.01,dB); let e=E[c]; if(dB<R+.01) e=floor+(Math.max(e,floor)-floor)*k;
        if(dB<rl){ const q=dB/rl; e=LK-.6-4.2*(1-q*q)+.4*(geFbm(u*14,v*14,s+13,2)-.5); W0[c*4]=Math.max(0,LK-.3-e); } E[c]=e; }
      /* a channel cut along a path: bed(t) metres, half-width w (uv), marked in the river map so roads bridge it */
      const chan=(pt,bed,w,wet)=>{ const M=160, P2=[]; for(let k=0;k<=M;k++) P2.push(pt(k/M));
        for(let j=0;j<N;j++) for(let i=0;i<N;i++){ const u=U(i), v=U(j); let bd=1e9, bk=0; for(let k=0;k<=M;k++){ const d=(u-P2[k][0])**2+(v-P2[k][1])**2; if(d<bd){ bd=d; bk=k; } } const dn=Math.sqrt(bd)/w; if(dn>3.5) continue;
          const c=j*N+i, tg=bed(bk/M)+1.1*Math.min(dn*dn,1)+Math.max(dn-1,0)*1.4; if(tg<E[c]){ E[c]=tg; } RD[c]=Math.min(RD[c],dn); if(dn<1&&wet) W0[c*4]=Math.max(W0[c*4],wet); } };
      ang.forEach((a,q)=>{ const R=rim(a), lip=[B[0]+Math.cos(a)*(R+.006),B[1]+Math.sin(a)*(R+.006)], st=[B[0]+Math.cos(a)*(R+.2),B[1]+Math.sin(a)*(R+.2)];
        const hS=E[Math.floor((st[1]+1)/2*N)*N+Math.floor((st[0]+1)/2*N)], hL=E[Math.floor((lip[1]+1)/2*N)*N+Math.floor((lip[0]+1)/2*N)], top=Math.min(hS,hL)-1.6; lipH.push(top);
        chan(t=>{ const m=Math.sin(t*5+q*2)*.018*Math.sin(Math.PI*t); return [st[0]+(lip[0]-st[0])*t-Math.sin(a)*m,st[1]+(lip[1]-st[1])*t+Math.cos(a)*m]; },t=>top+1.4*(1-t),cw*(1.3+.25*q),.25);
        spring(st[0],st[1],1.6+.3*q);
        /* the plunge: a short channel from the foot of the fall to the lake */
        const f0=[B[0]+Math.cos(a)*(R-.012),B[1]+Math.sin(a)*(R-.012)], f1=[B[0]+Math.cos(a+.05)*(rl-.01),B[1]+Math.sin(a+.05)*(rl-.01)];
        chan(t=>[f0[0]+(f1[0]-f0[0])*t,f0[1]+(f1[1]-f0[1])*t],t=>LK+.4-1.4*t,.007,.2); });
      /* the outlet: from the lake south to the sea */
      chan(t=>{ const m=Math.sin(t*6+s)*.05*Math.sqrt(t); return [B[0]+.02+m+t*.07,B[1]+rl-.01+t*(.98-B[1]-rl)]; },t=>LK-.9-t*(LK+1.5),.01,.25);
      for(let c=0;c<N*N;c++){ const e=E[c]>-8&&E[c]<10?shelf(E[c]):E[c]; E[c]=e; H[c]=Math.max(0,e+D); }
      this.fc={B,rb,rl,rim,ang,LK};
    } else { E.fill(-D); }
    /* starting materials and plants: the climate maps decide (temperature falls with height, rain follows the sea, rivers and the wind), exactly as "Apply climate" does later */
    this.RD=RD; this.BIO=new Uint8Array(N*N).fill(1); this.TO=new Float32Array(N*N); this.WO=new Float32Array(N*N); this.TMP=new Float32Array(N*N); this.WET=new Float32Array(N*N); this.roads=[]; this.bridges=[]; this.draft=null; this.RM=null;
    this.composeT(P); this.climate(P); this.biomes(P,true);
    if(wi===0&&this.isl){ const {Lc,rl,ang}=this.isl, hs=P.span/2, BIO=this.BIO, cell=P.span/N, HW=this.HW;
      for(let j=2;j<N-2;j++) for(let i=2;i<N-2;i++){ const c=j*N+i, u=U(i), v=U(j), dl=Math.hypot(u-Lc[0],v-Lc[1]);   /* the crater is volcanic ground whatever the climate */
        if(dl<rl*2.3&&geFbm(u*9,v*9,s+81,3)>.3+.25*dl/(rl*2.3)){ ID[c]=18; BIO[c]=0; PL[c*4]=PL[c*4+1]=0; PL[c*4+2]*=.3; PL2[c*4]*=.3; PL2[c*4+1]=0; } }
      /* ring road on the first contour above the beach, a track spiralling up to the crater, a boardwalk out over the water, and a lane to some fields */
      const ring=[], M=120, rr=[]; for(let a=0;a<M;a++){ const th=a/M*6.2832; let r=1; for(;r>.15;r-=.008) if(this.hAt(Math.cos(th)*r*hs,Math.sin(th)*r*hs)>=P.beachH+4.5) break; rr.push(r-.03); }
      for(let k=0;k<6;k++){ const q=rr.slice(); for(let a=0;a<M;a++) rr[a]=(q[(a+M-2)%M]+q[(a+M-1)%M]+q[a]*2+q[(a+1)%M]+q[(a+2)%M])/6; }
      for(let a=0;a<M;a++){ const th=a/M*6.2832; ring.push([Math.cos(th)*rr[a]*hs,Math.sin(th)*rr[a]*hs]); }
      this.roadAdd(P,ring,0,7.5,true);
      const cx=Lc[0]*hs, cz=Lc[1]*hs, a0=ang+.6, sweep=6.2832-1.2; let R0=1e9; for(const q of ring){ let da=Math.atan2(q[1]-cz,q[0]-cx)-a0; da=Math.abs(Math.atan2(Math.sin(da),Math.cos(da))); if(da<.06) R0=Math.min(R0,Math.hypot(q[0]-cx,q[1]-cz)); }
      if(R0<1e8){ const sp=[]; for(let k=0;k<=110;k++){ const q=k/110, th=a0+q*sweep, rad=R0+(rl*hs*1.75-R0)*(q*q*(3-2*q)); sp.push([cx+Math.cos(th)*rad,cz+Math.sin(th)*rad]); } this.roadAdd(P,sp,1,5,false); }
      const pa=Math.round(((ang+3.3)/6.2832%1+1)%1*M)%M, pq=ring[pa], pl=Math.hypot(pq[0],pq[1]), pier=[]; for(let k=0;k<=24;k++){ const f=1+k/24*.5; pier.push([pq[0]*f,pq[1]*f]); } this.roadAdd(P,pier,2,4,false,1.5);
      const fa=Math.round(((1.75)/6.2832)*M)%M, fq=ring[fa], lane=[]; for(let k=0;k<=20;k++){ const f=1-k/20*.42; lane.push([fq[0]*f+Math.sin(k*.5)*6,fq[1]*f]); } this.roadAdd(P,lane,3,4.5,false);
      const fe=lane[lane.length-1]; for(let f=0;f<4;f++){ const fx=fe[0]+[-58,34,-30,62][f], fz=fe[1]+[-26,-44,42,30][f], rot=.5+f*.4, ca=Math.cos(rot), sa=Math.sin(rot);   /* ploughed fields beside the lane */
        for(let j=2;j<N-2;j++) for(let i=2;i<N-2;i++){ const c=j*N+i, x=U(i)*hs-fx, z=U(j)*hs-fz, lx=x*ca+z*sa, lz=z*ca-x*sa; if(Math.abs(lx)<34&&Math.abs(lz)<22&&BIO[c]&&HW[c]>P.beachH+1&&HW[c]<40&&(ID[c]===2||ID[c]===8||ID[c]===9||ID[c]===3)){ const sl=(Math.abs(HW[c+1]-HW[c-1])+Math.abs(HW[c+N]-HW[c-N]))/(2*cell);
            if(sl<.22){ ID[c]=19; BIO[c]=0; PL[c*4]=PL[c*4+1]=PL[c*4+2]=0; PL2[c*4]=0; PL2[c*4+1]=0; } } } } }
    if(wi===4&&this.fc){ const {B,rim}=this.fc, hs=P.span/2, A=a=>a*Math.PI/180, pts=[];
      /* the loop: round the basin under the falls (between the lake and the cliff), out to the east, down the long east straight (the kicker), a hairpin
         in the south-east, back west across the south and up the west side */
      for(let a=158;a<=382;a+=4){ const t=A(a), R=(rim(t)+this.fc.rl)/2+.012; pts.push([(B[0]+Math.cos(t)*R)*hs,(B[1]+Math.sin(t)*R)*hs]); }
      for(const q of [[.4,-.02],[.52,.1],[.55,.24],[.56,.38],[.55,.5],[.5,.6],[.42,.63],[.35,.58],[.33,.48],[.32,.38],[.22,.32],[.06,.36],[-.1,.46],[-.28,.52],[-.44,.46],[-.52,.32],[-.52,.16],[-.44,.03],[-.34,-.04]]) pts.push([q[0]*hs,q[1]*hs]);
      this.roadAdd(P,pts,0,7.5,true); }
    this.coastFinish(P); this.roadMesh();
    for(let c=0;c<N*N;c++) W0[c*4+3]=0;
    this.W0=W0; this.waterStart();
    this.composeT(P); this.reliefBake(P); this.dPl=true; this.settle(P,wi===3?2:420); this.dScatter=0; this.cSig=''; },
  /* Build the relief maps for the finished world. The beach and the river beds were smoothed after the erosion and stay smooth; under water the shader leaves the relief out. Two textures: (extra slope x, extra slope z, shade in hollows) and (worn, laid down, drained). */
  reliefBake(P){ const N=GE_N, r=this.rel; gl.activeTexture(gl.TEXTURE0);
    if(!this.relT){ const mk=()=>{ const t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE); return t; }; this.relT=mk(); this.relMT=mk(); }
    if(!r){ gl.bindTexture(gl.TEXTURE_2D,this.relT); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA16F,1,1,0,gl.RGBA,gl.FLOAT,new Float32Array([0,0,1,1])); gl.bindTexture(gl.TEXTURE_2D,this.relMT); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([0,0,0,255])); this.relInfo=''; this.relLow=null; return; }
    const t0=performance.now(), n=r.n, cell=P.span/n, cl=P.span/N, hi=r.hi, low=r.low, HW=this.HW, RD=this.RD, bw=this.baseWater, bh=P.beachH, Bx=new Float32Array(N*N), Bz=new Float32Array(N*N), Mk=new Float32Array(N*N);
    /* the slope the shader already reads from the 256 grid, so the relief map holds only what is missing from it */
    for(let j=0;j<N;j++) for(let i=0;i<N;i++){ const c=j*N+i, e=HW[c]; Bx[c]=(low[j*N+Math.min(i+1,N-1)]-low[j*N+Math.max(i-1,0)])/(2*cl); Bz[c]=(low[Math.min(j+1,N-1)*N+i]-low[Math.max(j-1,0)*N+i])/(2*cl);
      Mk[c]=(RD?geSS(1.1,2.6,RD[c]):1)*(bw?geSS(bh+1.5,bh+8,e):1); }
    const bx=TER.resize(Bx,N,n), bz=TER.resize(Bz,N,n), mk=TER.resize(TER.blur(Mk,N,1.2),N,n), acc=TER.flow(TER.blur(hi,n,1),n), ao=TER.occl(hi,n,cell), wb=TER.blur(r.wear,n,1.5), db=TER.blur(r.dep,n,1.5),
      kw=1/Math.max(TER.pct(wb,.995,11),1e-6), kd=1/Math.max(TER.pct(db,.995,11),1e-6), kf=1/Math.log(n*n*.02), G=new Float32Array(n*n*4), M=new Uint8Array(n*n*4);
    for(let y=0;y<n;y++){ const ym=Math.max(y-1,0), yp=Math.min(y+1,n-1); for(let x=0;x<n;x++){ const c=y*n+x, xm=Math.max(x-1,0), xp=Math.min(x+1,n-1), m=mk[c];
        G[c*4]=clamp(((hi[y*n+xp]-hi[y*n+xm])/((xp-xm)*cell)-bx[c])*m,-4,4); G[c*4+1]=clamp(((hi[yp*n+x]-hi[ym*n+x])/((yp-ym)*cell)-bz[c])*m,-4,4); G[c*4+2]=1-(1-ao[c])*m; G[c*4+3]=1;
        M[c*4]=Math.min(wb[c]*kw,1)*m*255; M[c*4+1]=Math.min(db[c]*kd,1)*m*255; M[c*4+2]=clamp(Math.log(acc[c])*kf,0,1)*m*255; M[c*4+3]=255; } }
    /* the slope map's smaller copies are averaged here (a float texture cannot always make its own) */
    gl.bindTexture(gl.TEXTURE_2D,this.relT); for(let w=n, D=G, lv=0;;lv++){ gl.texImage2D(gl.TEXTURE_2D,lv,gl.RGBA16F,w,w,0,gl.RGBA,gl.FLOAT,D); if(w===1) break; const h2=w>>1, D2=new Float32Array(h2*h2*4);
      for(let y=0;y<h2;y++) for(let x=0;x<h2;x++){ const a=(2*y*w+2*x)*4, b=a+w*4, o=(y*h2+x)*4; for(let q=0;q<4;q++) D2[o+q]=(D[a+q]+D[a+4+q]+D[b+q]+D[b+4+q])*.25; } D=D2; w=h2; }
    gl.bindTexture(gl.TEXTURE_2D,this.relMT); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,n,n,0,gl.RGBA,gl.UNSIGNED_BYTE,M); gl.generateMipmap(gl.TEXTURE_2D);
    const sm=(A,ch)=>{ const o=new Float32Array(N*N), f=n/N; for(let j=0;j<N;j++) for(let i=0;i<N;i++){ let s=0; for(let b=0;b<f;b++) for(let a=0;a<f;a++) s+=A[((j*f+b)*n+i*f+a)*4+ch]; o[j*N+i]=s/(f*f*255); } return o; };
    this.relLow={wear:sm(M,0),dep:sm(M,1),flow:sm(M,2)};   /* the same maps on the 256 grid, for rules that run on the CPU */
    this.relInfo=`erosion ${n}\u00b2, ${Math.round(r.drops/1000)}k drops, ${Math.round(r.ms+performance.now()-t0)} ms`; this.rel=null; }
});

/* Predator Engine · worldgen · erosion: rain droplets cut gullies and drop silt; the coast is finished; the fine erosion pass (moved here from terrain in v112) */
Object.assign(GameEngine,{
  /* rain erosion: droplets run downhill, cut gullies where they speed up and drop silt where they slow (after Hans Beyer / Sebastian Lague) */
  erode(E,size,seed,count){ const N=GE_N, cs=size/N; let rs=(seed*9301+49297)>>>0; const rnd=()=>{ rs=(Math.imul(rs,1664525)+1013904223)>>>0; return rs/4294967296; };
    for(let d=0;d<count;d++){ let x=3+rnd()*(N-7), y=3+rnd()*(N-7), dx=0, dy=0, sp=1, wt=1, sed=0;
      for(let l=0;l<56;l++){ const xi=x|0, yi=y|0, c=yi*N+xi, fx=x-xi, fy=y-yi, a=E[c], b=E[c+1], g=E[c+N], q=E[c+N+1], h=a*(1-fx)*(1-fy)+b*fx*(1-fy)+g*(1-fx)*fy+q*fx*fy; if(h<3) break;   /* rain stops cutting on the coastal flat */
        dx=dx*.15-((b-a)*(1-fy)+(q-g)*fy)*.85; dy=dy*.15-((g-a)*(1-fx)+(q-b)*fx)*.85; const ln=Math.hypot(dx,dy); if(ln<1e-7) break; dx/=ln; dy/=ln; x+=dx; y+=dy; if(x<3||y<3||x>N-4||y>N-4) break;
        const xj=x|0, yj=y|0, c2=yj*N+xj, ux=x-xj, uy=y-yj, dh=(E[c2]*(1-ux)*(1-uy)+E[c2+1]*ux*(1-uy)+E[c2+N]*(1-ux)*uy+E[c2+N+1]*ux*uy-h)/cs, cap=Math.max(-dh*sp*wt*4,.01); let m;
        if(sed>cap||dh>0){ m=dh>0?Math.min(dh,sed):(sed-cap)*.25; sed-=m; } else { m=-Math.min((cap-sed)*.045,-dh); sed-=m; }
        m*=cs; E[c]+=m*(1-fx)*(1-fy); E[c+1]+=m*fx*(1-fy); E[c+N]+=m*(1-fx)*fy; E[c+N+1]+=m*fx*fy; sp=Math.sqrt(Math.max(sp*sp-dh*4,.01)); wt*=.985; } }
    for(let k=0;k<2;k++){ const B=new Float32Array(E); for(let j=1;j<N-1;j++) for(let i=1;i<N-1;i++){ const c=j*N+i; E[c]=B[c]*.4+(B[c-1]+B[c+1]+B[c-N]+B[c+N])*.15; } }
    for(let k=0;k<8;k++){ const B=new Float32Array(E); for(let j=1;j<N-1;j++) for(let i=1;i<N-1;i++){ const c=j*N+i, e=B[c]; if(e>-4&&e<11) E[c]=e+((B[c-1]+B[c+1]+B[c-N]+B[c+N])*.25-e)*.8*(1-geSS(4.5,11,e)); } } },
  /* The waterline: after erosion, banks and road works, the ground within a few metres of sea level is relaxed into an even ramp (not the rock banks, which are meant to be steep,
     and not river mouths). On a 3.5 m grid any bump there shows as a sawtooth where the flat sea cuts it; a smooth ramp gives a smooth shoreline for the waves to run up. */
  coastFinish(P){ if(!P.baseWater||!this.H) return; const N=GE_N, D=P.oceanDepth, H=this.H, RC=this.RC, RD=this.RD;
    for(let it=0;it<18;it++){ const B=Float32Array.from(H); for(let j=2;j<N-2;j++) for(let i=2;i<N-2;i++){ const c=j*N+i, e=B[c]-D; if(e<-3.4||e>4.2||(RC&&RC[c]>.3)||(RD&&RD[c]<3)||(this.RM&&this.RM[c])) continue;
        H[c]=B[c]+((B[c-1]+B[c+1]+B[c-N]+B[c+N])*.2+(B[c-N-1]+B[c-N+1]+B[c+N-1]+B[c+N+1])*.05-B[c])*.9*(1-geSS(2.2,3.8,Math.abs(e-.4))); } } },
  /* ---------- erosion and fine relief ---------- */
  /* The land is worn on a grid four times finer than the one the engine simulates and draws (1024 against 256). The finer grid is rained on and its loose slopes slide (TER, after the
     order of work in Terrabanana); its average goes back to the 256 grid, and what the 256 grid cannot hold is kept as a relief map: the extra slope for the shading, shade in hollows,
     and where ground was worn, laid down or drained. E = heights in metres on the 256 grid (changed in place); old = drops for the old soft erosion when the new one is off. */
  erodeHi(P,E,seed,old,floor){ const N=GE_N; if(!(P.erosion>0)){ if(old) this.erode(E,P.span,seed,old); return; }
    const t0=performance.now(), n=+P.reliefRes||1024; let h=Float32Array.from(E), m=N, wear=new Float32Array(N*N), dep=new Float32Array(N*N), drops=0, lo=1e30, top=-1e30; for(let c=0;c<h.length;c++){ const e=h[c]; if(e<lo) lo=e; if(e>top) top=e; }
    /* the same rain at each scale in turn, so the land drains the way real ground does: valleys on the 256 grid, gullies running into them on the 512, rills on the 1024 */
    for(let lv=N;lv<=n;lv*=2){ if(lv>m){ const f=lv/m; h=TER.blur(TER.resize(h,m,lv),lv,f*.6); m=lv;   /* a smooth finer copy: no creases for the rain to follow */
        const a1=lv===n?2.2:1.2, a2=lv===n?.8:0; for(let j=0;j<lv;j++) for(let i=0;i<lv;i++){ const c=j*lv+i, e=h[c]; if(e>floor){ const u=(i+.5)/lv*2-1, v=(j+.5)/lv*2-1, k=geSS(floor,floor+14,e); h[c]=e+k*((geFbm(u*lv/44+3,v*lv/44+7,seed+31+lv,3)-.4375)*a1+(a2?(geFbm(u*61+1,v*61+5,seed+32,2)-.375)*a2:0)); } } }   /* ground too fine for the coarser grid, for the rain to branch on */
      const d=Math.round(400000*P.erosion*(lv/1024)*(lv/1024)*(lv===N?8:lv===2*N?2.5:1)),   /* most of the work goes into the coarse grid, where it becomes real valleys in the mesh */
        maps=TER.rain(h,lv,{drops:d,seed:seed+lv,relief:top-lo,floor}); drops+=d;
      TER.talus(h,lv,Math.tan(P.talus*Math.PI/180)*P.span/lv,Math.round(40*P.thermal),maps.deposit,floor); if(lv===n){ wear=maps.wear; dep=maps.deposit; } }   /* the maps come from the finest pass, so they are thin lines: rills and the fans at their feet */
    const low=n===N?Float32Array.from(h):TER.shrink(h,n,N); for(let c=0;c<N*N;c++) if(E[c]>floor-6||low[c]>floor-6) E[c]=low[c];
    for(let k=0;k<8;k++){ const B=new Float32Array(E); for(let j=1;j<N-1;j++) for(let i=1;i<N-1;i++){ const c=j*N+i, e=B[c]; if(e>-4&&e<11) E[c]=e+((B[c-1]+B[c+1]+B[c-N]+B[c+N])*.25-e)*.8*(1-geSS(4.5,11,e)); } }   /* the strand and the shallows stay smooth: sand, not gullies */
    this.rel={n,hi:h,low:Float32Array.from(low),wear,dep,drops,ms:performance.now()-t0}; },
  /* ---------- baked ground texture ---------- */
});

/* Predator Engine · worldgen · climate and biomes: temperature and moisture maps, then the plants and ground they decide (moved here from terrain in v112) */
Object.assign(GameEngine,{
  /* Two maps, kept in the spare channels of the ground-plants texture: temperature (falls with height, warm and cool patches, plus what was painted) and moisture
     (wetter by the sea, beside rivers and on slopes the wind climbs; drier inland and in the lee). After the climate layer of SamG-Coder's SmartCoreScene1 (MIT). */
  climate(P){ const N=GE_N, S=this.S, cell=S/N, HW=this.HW, TMP=this.TMP, WET=this.WET, OC=this.OC, RD=this.RD, s=P.seed, PL2=this.PL2, sd=this.SD||(this.SD=new Float32Array(N*N)), bw=this.baseWater;
    for(let c=0;c<N*N;c++) sd[c]=bw?(OC[c]?0:1e4):30;
    if(bw){ for(let j=1;j<N;j++) for(let i=1;i<N-1;i++){ const c=j*N+i; sd[c]=Math.min(sd[c],sd[c-1]+1,sd[c-N]+1,sd[c-N-1]+1.41,sd[c-N+1]+1.41); }
      for(let j=N-2;j>=0;j--) for(let i=N-2;i>0;i--){ const c=j*N+i; sd[c]=Math.min(sd[c],sd[c+1]+1,sd[c+N]+1,sd[c+N+1]+1.41,sd[c+N-1]+1.41); } }
    const wa=P.wind*Math.PI/180, wi=Math.round(Math.cos(wa)*5), wj=Math.round(Math.sin(wa)*5);
    for(let j=0;j<N;j++) for(let i=0;i<N;i++){ const c=j*N+i, u=(i+.5)/N*2-1, v=(j+.5)/N*2-1, e=Math.max(HW[c],0), ia=clamp(i+wi,0,N-1), ja=clamp(j+wj,0,N-1), ib=clamp(i-wi,0,N-1), jb=clamp(j-wj,0,N-1);
      const T=P.seaTemp-P.lapse*e+(geFbm(u*1.7+40,v*1.7+12,s+31,3)-.44)*2*P.tempVar+this.TO[c];
      const oro=clamp((Math.max(HW[ja*N+ia],0)-Math.max(HW[jb*N+ib],0))/45,-.35,.35)*P.rainShadow, wr=RD?1-geSS(1.5,10,RD[c]):0;
      const W=clamp(P.rain+(geFbm(u*2.1+7,v*2.1+19,s+37,4)-.47)*.6-.22*clamp(sd[c]*cell/(S*.3),0,1)+.4*wr+oro+.12*Math.min(e/120,1)+this.WO[c],0,1);
      TMP[c]=T; WET[c]=W; PL2[c*4+2]=clamp((T+15)/55,0,1)*255; PL2[c*4+3]=W*255; } },
  /* what grows where: each cell the climate still owns (not painted by hand, not a road shoulder) takes the ground texture and the plants its warmth and rain call for */
  biomes(P,plants){ const N=GE_N, S=this.S, cell=S/N, HW=this.HW, ID=this.ID, PL=this.PL, PL2=this.PL2, BIO=this.BIO, RD=this.RD, s=P.seed, sea=this.baseWater, bh=sea?P.beachH:0;
    for(let j=2;j<N-2;j++) for(let i=2;i<N-2;i++){ const c=j*N+i; if(!BIO[c]) continue; const e=HW[c], sl=(Math.abs(HW[c+1]-HW[c-1])+Math.abs(HW[c+N]-HW[c-N]))/(2*cell), u=(i+.5)/N*2-1, v=(j+.5)/N*2-1, rd=RD?RD[c]:99;
      let id=0, co=0, br=0, bu=0, sp=0, gr=0, fl=0;
      if(sea&&e<.2){ if(e<-1.2&&e>-10&&geFbm(u*7,v*7,s+70,3)>.5) sp=200; }
      else if(sea&&e<bh+3.2&&!(this.RC&&this.RC[c]>.5)){ if(e>bh+.5){ gr=65; bu=e>bh+1.6?22:0; } }   /* beach and the sand-and-grass band above it: the mapping rules draw these */
      else { const jt=geH(i,j,s+5)-.5, T=this.TMP[c]+jt*1.4+(geFbm(u*11,v*11,s+61,2)-.37)*3, W=this.WET[c]+jt*.05+(geFbm(u*13+5,v*13,s+63,2)-.37)*.12, n1=geFbm(u*5+2,v*5+6,s+50,4);
        if(T<-7) id=15; else if(T<-1.5) id=5; else if(T<3){ id=n1>.6?5:12; if(id===12){ gr=110; bu=20; } }
        else if(W>.78&&sl<.07&&e<bh+16&&T>8){ id=11; gr=215; bu=80; br=30; }
        else if(T<10){ if(W<.34){ id=9; gr=140; bu=30; } else { id=13; co=215; gr=90; bu=25; } }
        else if(T<19){ if(W<.26){ id=9; gr=160; bu=90; } else if(W<.5){ id=n1>.5?8:2; gr=255; fl=id===8?95:0; br=id===8?25:50; bu=35; } else if(W<.8){ id=3; br=190; co=45; bu=60; gr=120; } else { id=10; br=225; bu=120; gr=180; } }
        else if(W<.2){ id=14; bu=10; } else if(W<.42){ id=9; gr=150; bu=110; br=12; } else if(W<.68){ id=n1>.55?8:2; gr=255; fl=id===8?95:0; br=55; bu=45; } else { id=10; br=235; bu=130; gr=190; }
        if(sl>.5&&sl<.8&&n1>.46){ id=17; co*=.2; br*=.2; gr*=.3; fl=0; }
        if(sl>.8||rd<2.5) co=br=bu=0; if(sl>.95) gr=fl=0;
        if(rd>1.4&&rd<4.5) bu=Math.max(bu,150); }
      ID[c]=id; if(plants){ PL[c*4]=co; PL[c*4+1]=br; PL[c*4+2]=bu; PL[c*4+3]=sp; PL2[c*4]=gr; PL2[c*4+1]=fl; } }
    if(plants) for(const r of this.roads) this.roadVerge(P,r); },
  applyClimate(P,plants){ if(!this.H||!this.TMP) return; this.climate(P); this.biomes(P,plants); this.dT=true; this.dPl=true; if(plants) this.dScatter=this.time+.2; },
});

/* =====================================================================
   Predator Engine · roads (roads/roads.js). A road is a line drawn on the map: smoothed, graded, the ground cut and filled under it, its verges
   turned to gravel, and drawn as a ribbon lying on the terrain. Old form (methods on the engine object): roadAdd, roadNear, roadGrade, roadSeat, roadVerge, roadMesh, drawRoads.
   Its shader is GE_PROG.road (roads/shaders.js). Moved out of terrain in v112.
   ===================================================================== */
Predator.system('roads',{label:'Roads',file:'roads/roads.js',isOn:P=>P.roads!==false});
Predator.part('roads',{fields:["RM", "bridges", "road", "roadSeated"],methods:{
  /* A road is a line drawn on the map: smoothed, given an even gradient, the ground cut and filled to carry it (never across a river: there it is left as a bridge deck),
     its shoulders turned to gravel and flowers sown along both sides. It is drawn as a ribbon lying on the terrain, with the road texture running along it. */
  roadAdd(P,pts,type,w,closed,minY){ if(pts.length<2) return; let q=pts.map(p=>[p[0],p[1]]);
    for(let it=0;it<2;it++){ const o=[]; const n=q.length; if(!closed) o.push(q[0]); for(let k=0;k<(closed?n:n-1);k++){ const a=q[k], b=q[(k+1)%n]; o.push([a[0]*.75+b[0]*.25,a[1]*.75+b[1]*.25],[a[0]*.25+b[0]*.75,a[1]*.25+b[1]*.75]); } if(!closed) o.push(q[n-1]); q=o; }
    if(closed) q.push(q[0]); const ds=2;
    const measure=q=>{ const out=[q[0]]; let acc=0; for(let k=1;k<q.length;k++){ let a=q[k-1]; const b=q[k]; let L=Math.hypot(b[0]-a[0],b[1]-a[1]); while(acc+L>=ds){ const f=(ds-acc)/L; a=[a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f]; out.push(a); L=Math.hypot(b[0]-a[0],b[1]-a[1]); acc=0; } acc+=L; } return out; };
    let out=measure(q);
    /* A bend is never tighter than the road can turn. Where the line turns more sharply than a radius of 1.7 half-widths plus 2 m, the points there are eased toward
       their neighbours until it does not, and the line is measured out again. A corner drawn too sharp folded the ribbon's inner edge over itself and left a point on the
       outer one. Roads without such a corner are not moved at all. */
    { const rmin=w*.5*1.7+2, m=out.length; let any=false;
      for(let it=0;it<120;it++){ let moved=0; const o=out.map(p=>[p[0],p[1]]);
        for(let k=closed?0:1;k<(closed?m:m-1);k++){ const a=o[(k-1+m)%m], b=o[k], c=o[(k+1)%m], ux=b[0]-a[0], uz=b[1]-a[1], vx=c[0]-b[0], vz=c[1]-b[1], la=Math.hypot(ux,uz), lb=Math.hypot(vx,vz); if(la<1e-6||lb<1e-6) continue;
          if(Math.abs(Math.atan2(ux*vz-uz*vx,ux*vx+uz*vz))*rmin>(la+lb)*.5){ out[k]=[b[0]*.5+(a[0]+c[0])*.25,b[1]*.5+(a[1]+c[1])*.25]; moved++; } }
        if(!moved) break; any=true; }
      if(any) out=measure(closed?[...out,out[0]]:out); }
    if(closed) out.push(out[0]);   /* close the loop exactly */
    const n=out.length; if(n<3) return; let y=out.map(p=>this.G.hAt(p[0],p[1])); const lo=minY!=null?minY:(this.G.baseWater?1.3:-1e9), win=Math.max(2,Math.round(28/ds));
    /* where the line crosses a river the deck runs level from bank to bank, so the water passes under it and never over it */
    const N=GE_N, S=this.G.S, RD=this.G.RD, inR=out.map(p=>{ if(!RD) return false; const i=clamp(Math.floor((p[0]/S+.5)*N),0,N-1), j=clamp(Math.floor((p[1]/S+.5)*N),0,N-1); return RD[j*N+i]<4.2; });
    const span=()=>{ for(let k=0;k<n;k++) if(inR[k]){ let a=k-1, b=k; while(b<n&&inR[b]) b++; if(a>=0&&b<n){ const top=Math.max(y[a],y[b]); for(let m=k;m<b;m++) y[m]=Math.max(y[m],top+.25); (this.bridges=this.bridges||[]).push([out[(k+b)>>1][0],out[(k+b)>>1][1]]); } k=b; } };
    span(); for(let it=0;it<4;it++){ const o=y.slice(); for(let k=0;k<n;k++){ let t=0, m=0; for(let d=-win;d<=win;d++){ const kk=closed?((k+d)%(n-1)+(n-1))%(n-1):clamp(k+d,0,n-1); t+=o[kk]; m++; } y[k]=t/m; } }
    span();
    /* no step where the road climbs onto a bridge's deck: each point is lifted to the mean of its two neighbours when it lies below it, six times over. The deck keeps its
       height; the 25 cm step at each end becomes a ramp some 12 m long that the land's 3.5 m grid can follow. A smooth road moves by millimetres. */
    for(let it=0;it<6;it++){ const o=y.slice(), e=closed?n-1:n; for(let k=closed?0:1;k<(closed?n-1:n-1);k++){ const a=o[closed?(k-1+e)%e:k-1], b=o[closed?(k+1)%e:k+1]; y[k]=Math.max(o[k],(a+b)*.5); } if(closed) y[n-1]=y[0]; }
    y=y.map(v=>Math.max(v,lo)); const r={pts:new Float32Array(n*3),n,type,w,closed:!!closed}; for(let k=0;k<n;k++){ r.pts[k*3]=out[k][0]; r.pts[k*3+1]=out[k][1]; r.pts[k*3+2]=y[k]; }
    this.G.roads.push(r); this.G.roadGrade(P,r); this.G.roadSeat(P); this.G.roadVerge(P,r); },
  /* nearest road sample to every cell near the road: calls f(cell, distance in half-widths, sample) */
  roadNear(r,reach,f){ const N=GE_N, S=this.G.S, cell=S/N, hw=r.w/2, R=reach*hw, pts=r.pts; let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9; for(let k=0;k<r.n;k++){ x0=Math.min(x0,pts[k*3]); x1=Math.max(x1,pts[k*3]); z0=Math.min(z0,pts[k*3+1]); z1=Math.max(z1,pts[k*3+1]); }
    const i0=Math.max(2,Math.floor(((x0-R)/S+.5)*N)), i1=Math.min(N-3,Math.ceil(((x1+R)/S+.5)*N)), j0=Math.max(2,Math.floor(((z0-R)/S+.5)*N)), j1=Math.min(N-3,Math.ceil(((z1+R)/S+.5)*N)), st=Math.max(1,Math.floor(cell/2/2));
    for(let j=j0;j<=j1;j++) for(let i=i0;i<=i1;i++){ const x=((i+.5)/N-.5)*S, z=((j+.5)/N-.5)*S; let bd=1e18, bk=0; for(let k=0;k<r.n;k+=st){ const dx=x-pts[k*3], dz=z-pts[k*3+1], d=dx*dx+dz*dz; if(d<bd){ bd=d; bk=k; } }
        const dn=Math.sqrt(bd)/hw; if(dn<reach) f(j*N+i,dn,bk); } },
  /* the bed is flat across the road and well past its edges, eases back into the land over several road-widths, and that whole strip is then smoothed so no bump or gully runs up to the road */
  roadGrade(P,r){ const base=this.G.baseWater?-P.oceanDepth:0, H=this.G.H, HW=this.G.HW, RD=this.G.RD, N=GE_N, wide=Math.max(1,(this.G.S/N)/(r.w/2)), cells=[], wts=[];
    const RM=this.RM||(this.RM=new Uint8Array(N*N)), pt=r.pts, S=this.G.S;
    /* The ground is brought up (or cut down) to the road itself: each cell takes the road's height at the nearest point ON the line, measured along the segment it falls beside,
       so the land under the ribbon is the same sloping plane as the ribbon and not a flight of steps. Cells that carry the road are marked (RM) so later passes leave them alone. */
    this.G.roadNear(r,9*wide,(c,dn,k)=>{ if(RD&&RD[c]<2.6) return; const ci=c%N, cj=(c/N)|0, x=((ci+.5)/N-.5)*S, z=((cj+.5)/N-.5)*S; let y=pt[k*3+2], bd=1e18;
      for(let a=k-1;a<=k;a++){ const b=a+1; if(a<0||b>=r.n) continue; const ax=pt[a*3], az=pt[a*3+1], ex=pt[b*3]-ax, ez=pt[b*3+1]-az, t=clamp(((x-ax)*ex+(z-az)*ez)/Math.max(ex*ex+ez*ez,1e-9),0,1), dx=x-ax-ex*t, dz=z-az-ez*t, d2=dx*dx+dz*dz; if(d2<bd){ bd=d2; y=pt[a*3+2]+(pt[b*3+2]-pt[a*3+2])*t; } }
      if(y<.6&&this.G.baseWater) return; if(dn<2.4*wide) RM[c]=1; const w=1-geSS(2.4*wide,7*wide,dn); if(w>0){ H[c]=Math.max(0,H[c]+(y-HW[c])*w); HW[c]=base+H[c]; } cells.push(c); wts.push((1-geSS(2.4*wide,9*wide,dn))*geSS(2.4*wide,3.4*wide,dn)); });
    for(let it=0;it<5;it++){ const B=cells.map(c=>(H[c-1]+H[c+1]+H[c-N]+H[c+N])*.25); for(let q=0;q<cells.length;q++){ const c=cells[q]; H[c]+=(B[q]-H[c])*.7*wts[q]; HW[c]=base+H[c]; } } },
  /* The land never stands above a road. For every stretch of every road, the cells under it and a cell and a half to each side are held at or below the road's own
     height there, less GE_ROAD_SINK. Where two stretches at different heights lie close together (a hairpin on a slope, a bridge's ramp, two roads meeting) the cell takes
     the lower one, so the lower road is never buried and the upper one overhangs. Run for all roads each time one is added: it only ever lowers, so the order does not matter.
     Without this the ground took the height of whichever stretch was nearest, and stood up to 1 m above the road's edge on tight bends (the car then sank into the road). */
  roadSeat(P){ const base=this.G.baseWater?-P.oceanDepth:0, H=this.G.H, HW=this.G.HW, N=GE_N, S=this.G.S, cell=S/N, RM=this.RM||(this.RM=new Uint8Array(N*N)); let n=0, deep=0;
    for(const r of this.G.roads){ const pt=r.pts, reach=r.w/2+cell*1.5;
      for(let a=0;a<r.n-1;a++){ const ax=pt[a*3], az=pt[a*3+1], ay=pt[a*3+2], ex=pt[a*3+3]-ax, ez=pt[a*3+4]-az, ey=pt[a*3+5]-ay, L2=ex*ex+ez*ez; if(L2<1e-6) continue; const L=Math.sqrt(L2);
        const i0=Math.max(2,Math.floor(((Math.min(ax,ax+ex)-reach)/S+.5)*N)), i1=Math.min(N-3,Math.ceil(((Math.max(ax,ax+ex)+reach)/S+.5)*N)), j0=Math.max(2,Math.floor(((Math.min(az,az+ez)-reach)/S+.5)*N)), j1=Math.min(N-3,Math.ceil(((Math.max(az,az+ez)+reach)/S+.5)*N));
        for(let j=j0;j<=j1;j++) for(let i=i0;i<=i1;i++){ const x=((i+.5)/N-.5)*S-ax, z=((j+.5)/N-.5)*S-az, t=(x*ex+z*ez)/L2; if(t<-.02||t>1.02) continue; const lat=Math.abs(x*ez-z*ex)/L; if(lat>reach) continue;
          const c=j*N+i, top=ay+ey*clamp(t,0,1)-GE_ROAD_SINK, over=HW[c]-top; if(over>0){ H[c]=Math.max(0,H[c]-over); HW[c]=base+H[c]; n++; if(over>deep) deep=over; } if(lat<r.w/2+cell) RM[c]=1; } } }
    this.roadSeated={cells:n,deepest:+deep.toFixed(2)}; },
  /* The roadside, dressed so the road meets the land the way a built road does. Under the road and just past its edge: the bed (gravel; packed dirt under a dirt track;
     nothing under a boardwalk), bare of plants. Then a shoulder one cell wide: dirt where the land is green or wooded, with a little thin grass and no trees, bushes or
     flowers; sand, rock, snow, ice and lava keep their own ground there, so on a beach the bed's stones thin out into the sand. Past the shoulder, flowers are sown and the
     trees thinned, as before. The ground shader blends each band into the next with the materials' own height maps (parallax textures), so stones sit proud of the dirt. */
  roadVerge(P,r){ const PL=this.G.PL, PL2=this.G.PL2, ID=this.G.ID, BIO=this.G.BIO, HW=this.G.HW, wide=Math.max(1,(this.G.S/GE_N)/(r.w/2)), fw=9/(r.w/2), wet=this.G.baseWater?.4:-1e9, KEEP=GE_ROAD_KEEP;
    this.G.roadNear(r,1.4*wide+fw,(c,dn,k)=>{ if(HW[c]<wet) return;
      if(dn<1.25*wide){ PL[c*4]=PL[c*4+1]=PL[c*4+2]=0; PL2[c*4]=PL2[c*4+1]=0; if(r.type!==2){ const sand=ID[c]===0&&this.G.baseWater&&HW[c]<(P.beachH??0)+.6; ID[c]=r.type===1?6:sand?25:17; BIO[c]=0; } }   /* on a beach the bed is darker shore stone, so it shows against the pale sand */
      else if(dn<2.2*wide){ PL[c*4]=PL[c*4+1]=PL[c*4+2]=0; PL2[c*4+1]=0; PL2[c*4]=Math.floor(PL2[c*4]*.3);
        /* ground left to the rules (id 0) is sand below the beach line and snow near the snow line: those keep their own ground too */
        const auto=ID[c]===0, beach=auto&&this.G.baseWater&&HW[c]<(P.beachH??0)+.6, snow=auto&&HW[c]>(P.snowH??1e9)-3; if(r.type!==2&&!KEEP.has(ID[c])&&ID[c]!==17&&!beach&&!snow) ID[c]=6; }
      else if(ID[c]!==14&&ID[c]!==5&&ID[c]!==15&&ID[c]!==19){ PL2[c*4+1]=Math.max(PL2[c*4+1],150+Math.floor(105*geH(c%GE_N,(c/GE_N)|0,3))); PL[c*4]*=.35; PL[c*4+1]*=.35; } }); },
  roadMesh(){ if(this.road){ gl.deleteVertexArray(this.road.vao); gl.deleteBuffer(this.road.vb); gl.deleteBuffer(this.road.ib); this.road=null; } const V=[], I=[]; let base=0;
    /* where two roads meet or cross, the lesser one (dirt under gravel under boardwalk under asphalt) dissolves into the other, and the better road is drawn on top */
    const PR=[3,0,2,1], order=this.G.roads.slice().sort((a,b)=>PR[a.type]-PR[b.type]);
    for(const r of order){ const p=r.pts, n=r.n, hw=r.w/2, over=this.G.roads.filter(o=>o!==r&&PR[o.type]>PR[r.type]); let sl=0, LL=0; for(let k=1;k<n;k++) LL+=Math.hypot(p[k*3]-p[k*3-3],p[k*3+1]-p[k*3-2]);
      for(let k=0;k<n;k++){ const a=Math.max(0,k-1), b=Math.min(n-1,k+1); let tx=p[b*3]-p[a*3], tz=p[b*3+1]-p[a*3+1]; if(r.closed&&(k===0||k===n-1)){ tx=p[3]-p[(n-2)*3]; tz=p[4]-p[(n-2)*3+1]; } const L=Math.hypot(tx,tz)||1; tx/=L; tz/=L;
        if(k) sl+=Math.hypot(p[k*3]-p[k*3-3],p[k*3+1]-p[k*3-2]);
        let fe=r.closed?1:clamp(Math.min(sl,LL-sl)/(r.w*1.6),0,1); for(const o of over){ let bd=1e18; for(let m=0;m<o.n;m+=2){ const dx=p[k*3]-o.pts[m*3], dz=p[k*3+1]-o.pts[m*3+1], d=dx*dx+dz*dz; if(d<bd) bd=d; } fe=Math.min(fe,clamp((Math.sqrt(bd)-o.w*.42)/(r.w*1.1),0,1)); } for(let q=0;q<5;q++){ const o=(q/4-.5)*r.w; V.push(p[k*3]-tz*o,p[k*3+1]+tx*o,p[k*3+2],20+r.type+.49*fe,q/4,sl/r.w,tx,tz); }
        if(k<n-1) for(let q=0;q<4;q++){ const a0=base+k*5+q; I.push(a0,a0+5,a0+1,a0+1,a0+5,a0+6); } }
      base+=n*5; }
    if(!I.length) return; const vao=gl.createVertexArray(), vb=gl.createBuffer(), ib=gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER,vb); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(V),gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,4,gl.FLOAT,false,32,0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1,4,gl.FLOAT,false,32,16);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(I),gl.STATIC_DRAW); gl.bindVertexArray(null); this.road={vao,vb,ib,n:I.length}; },
  drawRoads(U){ const R=this.road, pr=this.G.p.road; if(!R||!R.n||!this.G.matT2) return; geUse(pr,U); gl.activeTexture(gl.TEXTURE14); gl.bindTexture(gl.TEXTURE_2D_ARRAY,this.G.matT); gl.uniform1i(pr.u.uMat,14); gl.activeTexture(gl.TEXTURE13); gl.bindTexture(gl.TEXTURE_2D_ARRAY,this.G.matT2); gl.uniform1i(pr.u.uMat2,13); gl.activeTexture(gl.TEXTURE0);
    gl.enable(gl.DEPTH_TEST); gl.depthMask(false); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-2,-6);
    gl.bindVertexArray(R.vao); gl.drawElements(gl.TRIANGLES,R.n,gl.UNSIGNED_INT,0); gl.disable(gl.POLYGON_OFFSET_FILL); gl.disable(gl.BLEND); gl.depthMask(true); gl.bindVertexArray(quadVAO); }
}});

/* Predator Engine · terrain · from ge_world.js (split by system in v99) */
/* terrain's update steps: put the height map together again when it changed; apply the climate when its settings changed */
Predator.step('terrain','compose heights',function(dt,t,P){ if(this.tSig!==(!!P.baseWater)+'|'+P.oceanDepth||this.dT){ this.composeT(P); this.wake(); this.dScatter=this.time+.4; } },30);
Predator.step('terrain','climate',function(dt,t,P){
    { const cs=[P.seaTemp,P.lapse,P.tempVar,P.rain,P.rainShadow,P.wind,P.beachH].join('|'); if(cs!==this.cSig){ if(this.cSig&&P.autoClimate){ this.dClim=this.time+.4; this.climPl=true; } this.cSig=cs; } }
    if(this.dClim&&this.time>this.dClim&&this.TMP){ this.dClim=0; this.applyClimate(P,!!this.climPl); this.climPl=false; } },50);
Predator.busyIf('terrain',function(P){ return !this.H||!this.HW?'world':this.dT?'terrain':this.dClim?'climate':(+P.macroRes||0)&&(!(this.mac&&this.mac.ok)||this.macDirty)?'ground bake':null; });

/* GAME ENGINE 3/5 — terrain compose, water simulation, bake, shore map, and the per-frame update. */
Predator.part('water',{fields:["WD", "bakeAtStep", "bakedWhy", "baseWater", "calm", "dShore", "live", "liveN", "liveT", "peakY", "sea", "shDirty", "tSig"],methods:{
  /* world heights = base + height map; sea = cells below sea level connected to the map edge */
  composeT(P){ const N=GE_N, bw=!!P.baseWater, base=bw?-P.oceanDepth:0, HW=this.G.HW, H=this.G.H, T=this.G.Tbuf, OC=this.G.OC; this.baseWater=bw; this.sea=bw?0:-1e4; this.tSig=bw+'|'+P.oceanDepth;
    for(let j=0;j<N;j++) for(let i=0;i<N;i++){ const c=j*N+i; HW[c]=base+((i<2||j<2||i>N-3||j>N-3)?0:H[c]); }
    OC.fill(0); if(bw){ const st=[]; const push=c=>{ if(!OC[c]&&HW[c]<0){ OC[c]=1; st.push(c); } };
      for(let k=0;k<N;k++){ push(k); push((N-1)*N+k); push(k*N); push(k*N+N-1); }
      while(st.length){ const c=st.pop(), i=c%N; if(i>0) push(c-1); if(i<N-1) push(c+1); if(c>=N) push(c-N); if(c<N*(N-1)) push(c+N); } }
    for(let c=0;c<N*N;c++){ T[c*4]=HW[c]; T[c*4+1]=this.G.ID[c]; T[c*4+2]=this.G.SRC[c]; T[c*4+3]=OC[c]; }
    GPX.upload(this.G.T.tex,N,N,T); this.G.dT=false; this.dShore=true; this.shDirty=true; let pk=-1e9; for(let c=0;c<N*N;c++) if(HW[c]>pk) pk=HW[c]; this.peakY=pk; },
  wake(){ this.live=true; this.calm=0; this.liveT=0; this.liveN=0; },
  /* the water as the world was generated: the starting pools, nothing flowing */
  waterStart(){ const N=GE_N; GPX.upload(this.G.W.read.tex,N,N,this.G.W0); GPX.upload(this.G.W.write.tex,N,N,this.G.W0); target(this.G.Fl.read); gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT); target(this.G.Fl.write); gl.clear(gl.COLOR_BUFFER_BIT); },
  /* A repeatable water state: start again from the generated pools and bake after exactly n simulation steps (the usual rule, 'calm, or after so many seconds',
     ends on a different step on every device). Used by the render farm so two runs draw the same rivers. n = 0 goes back to the usual rule. */
  waterFixed(n){ this.bakeAtStep=n|0; if(!this.G.H||!this.G.W0) return; if(n){ this.G.waterStart(); this.G.wake(); this.dShore=true; } },
  /* ---------- water ---------- */
  step(P,dt){ const N=GE_N, U={uT:this.G.T,uN:{i:N},uL:this.G.S/N,uDt:dt,uSea:this.sea,uOpen:{i:this.baseWater?0:1}}, pr=this.G.pour&&this.G.pour.n>0?this.G.pour:null; gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    pass(this.G.p.flux,{...U,uW:this.G.W.read,uFl:this.G.Fl.read,uDamp:Math.max(0,1-dt*P.friction)},this.G.Fl.write); this.G.Fl.swap();
    pass(this.G.p.depth,{...U,uW:this.G.W.read,uFl:this.G.Fl.read,uSrc:P.springRate,uEvap:P.evap*.01,uFoamV:P.foamSpeed,uS:this.G.S,uPour:pr?[pr.x,pr.z,pr.r,pr.a]:[0,0,1,0]},this.G.W.write); this.G.W.swap(); },
  settle(P,n){ if(!this.G.H) return; for(let i=0;i<n;i++) this.G.step(P,.08); this.dShore=true; this.G.wake(); },
  drain(){ for(const f of [this.G.W.read,this.G.W.write,this.G.Fl.read,this.G.Fl.write]){ target(f); gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT); } this.G.wake(); this.dShore=true; },
  activity(){ pass(this.G.p.act,{uA:this.G.W.read,uB:this.G.W.write,uT:this.G.T,uMode:{i:0}},this.G.A1); pass(this.G.p.act,{uA:this.G.A1,uB:this.G.A1,uT:this.G.T,uMode:{i:1}},this.G.A2);
    const a=new Float32Array(4); gl.bindFramebuffer(gl.FRAMEBUFFER,this.G.A2.fb); gl.readPixels(0,0,1,1,gl.RGBA,gl.FLOAT,a); return a[0]; },
  bake(why){ const N=GE_N; if(!this.WD) this.WD=new Float32Array(N*N*4); gl.bindFramebuffer(gl.FRAMEBUFFER,this.G.W.read.fb); gl.readPixels(0,0,N,N,gl.RGBA,gl.FLOAT,this.WD); this.G.dScatter=0; this.bakedWhy=why; },
  shoreMap(P){ pass(this.G.p.shore,{uT:this.G.T,uW:this.G.W.read,uSrcT:this.G.T,uDir:[1,0],uFirst:{i:1},uRad:P.shoreW},this.G.Sh.write); this.G.Sh.swap();
    pass(this.G.p.shore,{uT:this.G.T,uW:this.G.W.read,uSrcT:this.G.Sh.read,uDir:[0,1],uFirst:{i:0},uRad:P.shoreW},this.G.Sh.write); this.G.Sh.swap(); this.dShore=false; },
}});
/* the water's update step: simulate while it is live, bake when it settles, redraw the shore map when the water moved */
Predator.step('water','simulate, bake, shore map',function(dt,t,P){
    const ws=[P.springRate,P.friction,P.evap,P.waterMode].join('|'); if(ws!==this.wSig){ this.wSig=ws; this.wake(); }
    const mode=GE_WMODE.indexOf(P.waterMode), live=mode===1||(mode===0&&this.live); this.simPasses=0;
    if(live){ const fix=mode===0&&this.bakeAtStep>0, n=fix?Math.min(48,this.bakeAtStep-this.liveN):Math.round(P.simSteps); for(let i=0;i<n;i++) this.step(P,.07); this.simPasses=n*2; this.liveT+=dt; this.liveN=(this.liveN||0)+n; this.dShore=true; if(this.pour&&this.pour.n>0) this.pour.n--;
      if(fix){ if(this.liveN>=this.bakeAtStep){ this.live=false; this.bake('fixed '+this.bakeAtStep+' steps'); } }   /* a fixed number of steps, run as fast as they go */
      else if(mode===0&&this.frameN%12===0){ this.act=this.activity(); this.calm=this.act<P.bakeThr*1e-5?this.calm+1:0;
        if(this.calm>=3||this.liveT>P.bakeAfter){ this.live=false; this.bake(this.calm>=3?'settled':'time limit'); } }
      this.state=mode===1?'LIVE (always simulate)':`LIVE sim · change ${(this.act*1e5).toFixed(1)}×0.01 mm/step`; }
    else this.state=mode===2?'FROZEN':`BAKED flow map (${this.bakedWhy||'settled'})`;
    if(this.dShore) this.shoreMap(P); },40);
Predator.busyIf('water',function(P){ return GE_WMODE.indexOf(P.waterMode)===0&&this.live?'water settling':null; });
Predator.freshIf('water',function(){ this.plOK=false; });   /* the mirror is drawn again on the first frame */

/* GAME ENGINE 4/5 — plants: meshes, textures, growth queue, sprites, scatter, occlusion and culling. */
class VegetationSystem extends PESystem { static key='vegetation'; static needs=[];
  constructor(){ super('vegetation',{label:'Vegetation',file:'vegetation/ge_plants.js',groups:['Plants','Plants on the ground']}); this.treeM=null; }
  isOn(P){ return P.plants!==false&&P.onPlants!==false; }
  /* the engine's old names go on working: they read and call through to this system */
  init(R){ this.R=R; this.G=R.engine; Predator.expose(this.G,this,{"treeM": "treeM"},{"vegMesh": "vegMesh", "vegTex": "vegTex", "vegPlan": "vegPlan", "vegGrow": "vegGrow", "vegSprite": "vegSprite", "scatter": "scatter", "vegOcc": "vegOcc", "vegCull": "vegCull"}); }
  /* ---------- plants from the maps ---------- */
  /* plants come from the user's DynamicPlants generators: each map channel gets a species and a few grown variants */
  vegMesh(g,inst){ const n=g.position.length/3, vao=gl.createVertexArray(), bufs=[]; gl.bindVertexArray(vao);
    const att=(loc,arr,size)=>{ const b=gl.createBuffer(); bufs.push(b); gl.bindBuffer(gl.ARRAY_BUFFER,b); gl.bufferData(gl.ARRAY_BUFFER,arr,gl.STATIC_DRAW); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc,size,gl.FLOAT,false,0,0); };
    att(0,new Float32Array(g.position),3); att(1,new Float32Array(g.normal),3); att(2,g.color&&g.color.length===n*3?new Float32Array(g.color):new Float32Array(n*3).fill(1),3);
    att(3,g.uv&&g.uv.length===n*2?new Float32Array(g.uv):new Float32Array(n*2),2); att(4,g.wind&&g.wind.length===n*4?new Float32Array(g.wind):new Float32Array(n*4),4);
    gl.bindBuffer(gl.ARRAY_BUFFER,inst); for(const [loc,off] of [[5,0],[6,16]]){ gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc,4,gl.FLOAT,false,32,off); gl.vertexAttribDivisor(loc,1); }
    const ib=gl.createBuffer(); bufs.push(ib); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(g.index),gl.STATIC_DRAW); gl.bindVertexArray(quadVAO); return {vao,bufs,count:g.index.length}; }
  vegTex(key,make,repeat){ const T=this.G.veg.tex; if(T[key]) return T[key]; const cv=make(), t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,cv); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
    gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR); if(!repeat) gl.texParameterf(gl.TEXTURE_2D,gl.TEXTURE_MAX_LOD,3);
    const wr=repeat?gl.REPEAT:gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,wr); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,wr); return T[key]=t; }
  vegPlan(P){ this.G.veg.gl=[P.grassLen,P.grassWid]; const lod={Low:3,Medium:2,High:1}[P.plantDetail]??2, V=Math.round(P.plantVariants), jobs=[];
    for(const s of this.G.veg.sets) for(const va of s.vars){ if(va.spr) gl.deleteTexture(va.spr.tex); va.ib.forEach(b=>gl.deleteBuffer(b)); for(const d of va.draw) for(const pt of d){ gl.deleteVertexArray(pt.vao); pt.bufs.forEach(b=>gl.deleteBuffer(b)); } }
    this.G.veg.sets=[['conifer',P.conifer,'tree',1],['broad',P.broadleaf,'tree',1],['bush',P.bush,'tree',1],['sea',P.seaPlant,'aq',0],['grass',P.grassType,'grass',0],['flower',P.flowerType,'flower',0]].map(([key,name,kind,big],si)=>{ const set={key,kind,shadow:big,refl:big,vars:[]};
      for(let v=0;v<V;v++){ const va={ib:[gl.createBuffer(),gl.createBuffer(),gl.createBuffer(),gl.createBuffer()],draw:[[],[],[],[]],bk:[{n:0},{n:0},{n:0},{n:0}],cap:0,h:1}; set.vars.push(va); jobs.push(()=>{ try{ this.vegGrow(va,kind,name,P.plantSeed*37+si*11+v*101,si<2?({Medium:2,High:1,Ultra:0}[P.treeDetail]??0):lod,v,V); }catch(e){ console.warn('plant',name,e); } }); } return set; });
    this.G.veg.queue=jobs; this.G.veg.total=jobs.length; this.G.veg.cnt=[0,0,0,0,0]; this.G.veg.ch=null; }
  /* each variant is grown twice: a near mesh and a cheaper far mesh (level of detail); the far mesh also casts the shadows */
  vegGrow(va,kind,name,seed,lod,v,V){ let near, far, mk;
    if(kind==='tree'){ const TP=DP.tree.TREE_PRESETS, p={...(TP[name]||TP['Broadleaf (oak)']),seed}; near=DP.tree.generateTree(p,lod); far=lod>=3?near:DP.tree.generateTree(p,3); va.h=near.height||1;
      mk=(r,inst)=>{ const o=[{...this.vegMesh(r.bark,inst),mode:1,tex:this.vegTex('bark|'+(p.barkStyle||'oak')+'|'+(p.barkHue??28),()=>DP.tex.barkMaps(p.barkStyle||'oak',p.barkHue??28).albedo,true)}];
        if(r.leaves&&r.leaves.index.length) o.push({...this.vegMesh(r.leaves,inst),mode:2,tex:this.vegTex('leaf|'+[p.leafStyle,p.leafHue,p.flowerHue].join('|'),()=>DP.tex.leafAtlasCanvas(p.leafStyle||'broadleaf',p.leafHue??105,3,p.flowerHue??330,{}),false)}); return o; }; }
    else { const gl2=this.G.veg.gl||[1,1]; const M={grass:DP.grass,aq:DP.aquatic,flower:DP.flower}[kind], PR=M.GRASS_PRESETS||M.AQUATIC_PRESETS||M.FLOWER_PRESETS, P0={...(PR[name]||Object.values(PR)[0]),seed}, Vs=(M.makeGrassVariants||M.makeAquaticVariants||M.makeVariants)(P0,V), bl=M.buildGrass||M.buildAquatic||M.buildFlower, l0=Math.max(0,lod-1);
      if(kind==='grass'){ for(const k of ['heightMin','heightMax']) if(P0[k]) P0[k]*=gl2[0]; if(P0.width) P0.width*=gl2[1]; if(P0.blades) P0.blades=Math.round(P0.blades*1.5); }   /* longer, wider, fuller blades than the library default */
      near=bl(P0,Vs[v],l0); far=l0>=2?near:bl(P0,Vs[v],l0+1); va.h=near.height||1; mk=(g,inst)=>[{...this.vegMesh(g,inst),mode:0,tex:null}]; }
    va.draw=[mk(near,va.ib[0]),mk(far,va.ib[1]),mk(far,va.ib[2]),[]]; va.drawM=near===far?null:mk(far,va.ib[0]);   /* v139: the near plants drawn with the far mesh, for the sea mirror (a reflection never needs the near detail) */ if(kind==='tree') this.vegSprite(va,far); }
  /* a picture of the far mesh, drawn once from the side: beyond the far distance a tree is this picture on one upright quad turned to the camera (2 triangles, no wind) */
  vegSprite(va,g){ let r=.1; for(const m of [g.bark,g.leaves]) if(m&&m.position) for(let i=0;i<m.position.length;i+=3) r=Math.max(r,Math.abs(m.position[i]),Math.abs(m.position[i+2])); const h=(va.h||1)*1.03, W=128, HH=256;
    const tex=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,tex); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,W,HH,0,gl.RGBA,gl.UNSIGNED_BYTE,null); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR); gl.texParameterf(gl.TEXTURE_2D,gl.TEXTURE_MAX_LOD,3); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    const fb=gl.createFramebuffer(), rb=gl.createRenderbuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,fb); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0); gl.bindRenderbuffer(gl.RENDERBUFFER,rb); gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,W,HH); gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,rb);
    gl.viewport(0,0,W,HH); gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.CULL_FACE); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.clearColor(.07,.13,.04,0); gl.clearDepth(1); gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.bindBuffer(gl.ARRAY_BUFFER,va.ib[1]); gl.bufferData(gl.ARRAY_BUFFER,32,gl.DYNAMIC_DRAW); const pr=this.G.p.pBake; geUse(pr,{uBx:[r,h]});
    for(const pt of va.draw[1]){ gl.uniform1i(pr.u.uMode,pt.mode); if(pt.tex){ gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D,pt.tex); gl.uniform1i(pr.u.uTex,15); } gl.bindVertexArray(pt.vao); gl.drawElementsInstanced(gl.TRIANGLES,pt.count,gl.UNSIGNED_INT,0,1); }
    gl.activeTexture(gl.TEXTURE0); gl.bindVertexArray(quadVAO); gl.bindFramebuffer(gl.FRAMEBUFFER,null); gl.deleteFramebuffer(fb); gl.deleteRenderbuffer(rb); gl.disable(gl.DEPTH_TEST); gl.clearColor(0,0,0,0); gl.bindTexture(gl.TEXTURE_2D,tex); gl.generateMipmap(gl.TEXTURE_2D);
    va.spr={tex,r,h}; va.draw[3]=[{...this.vegMesh({position:[-1,0,0,1,0,0,1,1,0,-1,1,0],normal:[0,0,1,0,0,1,0,0,1,0,0,1],uv:[0,0,1,0,1,1,0,1],index:[0,1,2,0,2,3]},va.ib[3]),mode:3,tex}]; }
  /* place the grown variants from the plant maps into a uniform grid of 16 x 16 chunks (the spatial partition: one bucket list serves frustum, distance and occlusion tests) */
  scatter(P){ const sets=this.G.veg.sets; if(!sets.length||this.G.veg.queue.length) return; const N=GE_N, S=this.G.S, cell=S/N, HW=this.G.HW, WD=this.G.WD, PL=this.G.PL, sea=this.G.sea, K=[1.05,.95,.6,.35], thin=[1,1,1,1], sum=[0,0,0,0], capN=[2200,2200,2600,600], V=sets[0].vars.length, cnt=[0,0,0,0,0,0], GM=new Uint8Array(N*N), FM=new Uint8Array(N*N), CH=Array.from({length:256},()=>[]), cap=sets.map(s=>s.vars.map(()=>0));
    const put=(k,va,i,j,x,y,z,rot,sc,wind,sz)=>{ const hp=sets[k].vars[va].h; CH[(j>>4)*16+(i>>4)].push(x,y,z,rot,sc,wind,hp*sc,sz,k,va); cap[k][va]++; cnt[k]++; };
    /* Spread: trees follow a flattened version of the density map (thin forests lose less than thick ones gain) and never stand in two neighbouring cells, so the same number of trees covers more land with less crown overlap */
    const tsp=P.treeSpread??0, tg=1-.75*tsp, dq=(k,dn)=>k<2?Math.pow(dn/255,tg):dn/255, TM=this.treeM=new Uint8Array(N*N);   /* kept: no grass under the trees */
    for(let c=0;c<N*N;c++) for(let k=0;k<4;k++) sum[k]+=dq(k,PL[c*4+k])*K[k]*P.plantDensity; for(let k=0;k<4;k++) thin[k]=Math.min(1,capN[k]*Math.max(P.plantDensity,.2)/Math.max(sum[k],1));   /* a budget per plant type: a world that would grow more is thinned evenly */
    for(let j=2;j<N-2;j++) for(let i=2;i<N-2;i++){ const c=j*N+i, h=HW[c], wet=WD?WD[c*4]:0, land=wet<.04&&h>sea+.25;
      for(let k=0;k<4;k++){ const dn=PL[c*4+k]; if(!dn||geH(i,j,k*7+3)>dq(k,dn)*K[k]*P.plantDensity*thin[k]*(k<2&&tsp>.3?2.6:1)) continue;   /* the neighbour rule turns some trees away, so more are offered */ if(k<2&&tsp>.3&&(TM[c]||TM[c-1]||TM[c-N]||TM[c-N-1]||TM[c-N+1])) continue; if(k<3?!land:!(this.G.OC[c]&&sea-h>.8)) continue;
        if(k<2){ TM[c]=1; if(geH(i,j,57+k)>(P.treeDensity??.35)) continue; }   /* tree count: the spot stays reserved, so the count scales straight with the slider and the trees that remain have room to grow */ const va=Math.min(V-1,Math.floor(geH(i,j,91+k)*V)), hp=sets[k].vars[va].h, sz=geH(i,j,31+k), x=((i+.5+geH(i,j,11+k)-.5)/N-.5)*S, z=((j+.5+geH(i,j,23+k)-.5)/N-.5)*S;
        let sc=(k<2?(.8+.6*sz)*(P.treeSize??2):k===2?.9+.7*sz:1+sz)*P.plantScale;   /* fewer, bigger trees */ if(k===3) sc=Math.min(sc,Math.max(.15,(sea-h-.25)/hp));   /* sea plants stay under the surface */
        put(k,va,i,j,x,h-(k<3?.1:.02),z,sz*6.28,sc,k===3?.5:1,sz); }
      if(land){ const gd=GM[c]=this.G.PL2[c*4]; FM[c]=this.G.PL2[c*4+1];   /* far grass: sparse big clumps from the ground-plant map (the dense blades are placed round the camera each frame) */
        if(gd&&P.grassFar>0&&cnt[4]<16000&&geH(i,j,77)<.5*P.grassFar*gd/255){ const sz=geH(i,j,78), va=Math.min(V-1,Math.floor(geH(i,j,95)*V));
          put(4,va,i,j,((i+.5+geH(i,j,79)-.5)/N-.5)*S,h-.03,((j+.5+geH(i,j,80)-.5)/N-.5)*S,sz*6.28,(1.8+1.8*sz)*P.plantScale,1.5,sz); } } }
    cap[4]=cap[4].map(v=>v+Math.ceil(70000/V)); cap[5]=cap[5].map(v=>v+Math.ceil(6000/V)); this.G.veg.gm=GM; this.G.veg.fm=FM;
    /* chunk bounds: terrain span plus the tallest plant in it */
    const box=[]; for(let cj=0;cj<16;cj++) for(let ci=0;ci<16;ci++){ let mn=1e9, mx=-1e9; for(let j=cj*16;j<cj*16+16;j+=3) for(let i=ci*16;i<ci*16+16;i+=3){ const h=HW[j*N+i]; if(h<mn) mn=h; if(h>mx) mx=h; }
      const a=CH[cj*16+ci]; let ph=0; for(let q=6;q<a.length;q+=10) if(a[q]>ph) ph=a[q]; box.push([(ci*16/N-.5)*S-2,mn-1,(cj*16/N-.5)*S-2,((ci+1)*16/N-.5)*S+2,mx+ph+1,((cj+1)*16/N-.5)*S+2]); }
    this.G.veg.ch=CH.map(a=>new Float32Array(a)); this.G.veg.box=box; this.G.veg.occ=new Uint8Array(256); this.G.veg.cnt=cnt; this.G.shDirty=true;
    sets.forEach((s,si)=>s.vars.forEach((va,vi)=>{ va.cap=cap[si][vi]; va.bk.forEach((b,q)=>{ b.arr=new Float32Array(Math.max(1,va.cap)*8); b.n=0; gl.bindBuffer(gl.ARRAY_BUFFER,va.ib[q]); gl.bufferData(gl.ARRAY_BUFFER,b.arr.byteLength,gl.DYNAMIC_DRAW); }); })); }
  /* is a chunk hidden behind terrain? rays from the eye to the top of its box, walked across the height map */
  vegOcc(eye,b){ const N=GE_N, S=this.G.S, HW=this.G.HW, ty=b[4]+.5, P5=[(b[0]+b[3])/2,(b[2]+b[5])/2,b[0],b[2],b[3],b[2],b[0],b[5],b[3],b[5]];
    for(let q=0;q<10;q+=2){ const dx=P5[q]-eye[0], dz=P5[q+1]-eye[2], dy=ty-eye[1], len=Math.hypot(dx,dz), n=Math.min(64,Math.ceil(len/(S/N*2))); if(n<8) return false; let hit=false;
      for(let k=1;k<n;k++){ const t=k/n; if(t>.88) break; const i=Math.floor(((eye[0]+dx*t)/S+.5)*N), j=Math.floor(((eye[2]+dz*t)/S+.5)*N); const x=eye[0]+dx*t, z=eye[2]+dz*t; if(x>b[0]-3&&x<b[3]+3&&z>b[2]-3&&z<b[5]+3) break;   /* reached the chunk: its own hill does not hide it */
        if(i<0||j<0||i>=N||j>=N) continue; if(HW[j*N+i]>eye[1]+dy*t+1){ hit=true; break; } }
      if(!hit) return false; } return true; }
  /* per frame: walk the chunks, drop what the camera cannot see, and sort the rest into near / far / shadow lists */
  vegCull(P,eye,VP,F){ const V=this.G.veg, sets=V.sets; if(!V.ch||V.queue.length) return; V.cullN=(V.cullN||0)+1; const pl=FXR.planes(VP), st=F.st={chVis:0,chFr:0,chOcc:0,near:0,far:0,culled:0,sh:0}, b=F.bias, shD=P.shadowFar*.9;
    const maxD=F.cull?[1e9,1e9,420*b+80,260*b+60,150*b+30,1e9]:[1e9,1e9,1e9,1e9,1e9,1e9], lodD=F.lod?[130*b,130*b,70*b,60*b,50*b,50*b]:[1e9,1e9,1e9,1e9,1e9,1e9], sprD=F.lod&&P.treeSprites?[240*b+50,240*b+50,130*b+40]:[1e9,1e9,1e9]; st.spr=0;
    for(const s of sets) for(const va of s.vars) for(const k of va.bk) k.n=0;
    for(let c=0;c<256;c++){ const a=V.ch[c]; if(!a.length) continue; const B=V.box[c], cx=Math.max(B[0],Math.min(eye[0],B[3]))-eye[0], cy=Math.max(B[1],Math.min(eye[1],B[4]))-eye[1], cz=Math.max(B[2],Math.min(eye[2],B[5]))-eye[2], cd=Math.hypot(cx,cy,cz);
      let vis=true; if(F.frustum&&(this.G.bk?!this.G.bk.vis[c]:!FXR.boxVisible(pl,B,[B[3],B[4],B[5]]))){ vis=false; st.chFr++; }
      else if(F.occl){ if((c+this.G.frameN)%3===0) V.occ[c]=this.vegOcc(eye,B)?1:0; if(V.occ[c]){ vis=false; st.chOcc++; } }
      const shIn=cd<shD; if(vis) st.chVis++; if(!vis&&!shIn){ st.culled+=a.length/10; continue; }
      for(let q=0;q<a.length;q+=10){ const k=a[q+8], va=sets[k].vars[a[q+9]], d=Math.hypot(a[q]-eye[0],a[q+1]-eye[1],a[q+2]-eye[2]);
        if(vis&&d<maxD[k]){ const fd=maxD[k]>1e8?1:Math.min(1,(maxD[k]-d)/(maxD[k]*.2)), li=d<lodD[k]?0:(k<3&&va.spr&&d>sprD[k])?3:1, bk=va.bk[li], o=bk.n*8, A=bk.arr; A[o]=a[q]; A[o+1]=a[q+1]; A[o+2]=a[q+2]; A[o+3]=a[q+3]; A[o+4]=a[q+4]*fd; A[o+5]=a[q+5]; A[o+6]=a[q+6]*fd; A[o+7]=a[q+7]; bk.n++; if(li===0) st.near++; else if(li===3) st.spr++; else st.far++; } else st.culled++;
        if(shIn&&sets[k].shadow&&d<shD&&d<maxD[k]&&d<Math.max(220,(sprD[k]||1e9)*1.4)){ const bk=va.bk[2], o=bk.n*8, A=bk.arr; for(let m=0;m<8;m++) A[o+m]=a[q+m]; bk.n++; st.sh++; } } }
    /* near field: blades of grass and flowers are placed on the fly in a disc round the camera, from the ground-plant map */
    if(V.gm&&sets[5]){ const N=GE_N, S=this.G.S, cell=S/N, R=F.cull?P.grassRange*(.5+.5*b):P.grassRange;
      if(eye[1]-this.G.hAt(eye[0],eye[2])<R*1.3){ const ci=Math.floor((eye[0]/S+.5)*N), cj=Math.floor((eye[2]/S+.5)*N), rc=Math.ceil(R/cell), f=this.G.cam.f, nG=P.grassClumps, Vn=sets[4].vars.length, ka=clamp(cell*cell/2.7,1,6);   /* clumps per cell follow the cell's area, so a bigger world keeps the same meadow */
        const add=(k,i,j,q,x0,z0,fd,s0,s1,li)=>{ const va=sets[k].vars[Math.min(Vn-1,Math.floor(geH(i,j,300+q+k)*Vn))], bk=va.bk[li]; if((bk.n+1)*8>bk.arr.length) return; const sz=geH(i,j,310+q+k), x=x0+(geH(i,j,320+q+k)-.5)*cell, z=z0+(geH(i,j,330+q+k)-.5)*cell, sc=(s0+s1*sz)*P.plantScale*fd, o=bk.n*8, A=bk.arr;
          A[o]=x; A[o+1]=this.G.hAt(x,z)-.03; A[o+2]=z; A[o+3]=sz*6.28; A[o+4]=sc; A[o+5]=1.5; A[o+6]=va.h*sc; A[o+7]=sz; bk.n++; if(li) st.far++; else st.near++; };
        for(let j=Math.max(2,cj-rc);j<=Math.min(N-3,cj+rc);j++) for(let i=Math.max(2,ci-rc);i<=Math.min(N-3,ci+rc);i++){ const c=j*N+i, gd=V.gm[c], fl=V.fm[c]; if(!gd&&!fl) continue; if((this.G.ID&&this.G.ID[c]===17)||(this.treeM&&this.treeM[c])) continue;   /* none on the road surface or at a tree's foot */
          const x0=((i+.5)/N-.5)*S, z0=((j+.5)/N-.5)*S, dx=x0-eye[0], dz=z0-eye[2], d=Math.hypot(dx,this.G.HW[c]-eye[1],dz); if(d>R||dx*f[0]+dz*f[2]<-6) continue; const fd=Math.min(1,(R-d)/(R*.3)), close=d<R*.2, kd=close?4:Math.max(.3,1-(d-R*.2)/(R*.8)*.7), nf0=nG*ka*kd*gd/255, n=Math.floor(nf0)+(geH(i,j,402)<nf0%1?1:0), wb=close?1:Math.min(1.25,1/Math.sqrt(kd));   /* thick close to the camera with the detailed mesh; further out fewer clumps, a little larger, so the meadow still reads as full */
          for(let q=0;q<n;q++) add(4,i,j,q,x0,z0,fd*wb,1.3,.9,close?0:1); if(fl){ const ef=fl/255*.6*P.flowerDensity*ka, nf=Math.floor(ef)+(geH(i,j,400)<ef%1?1:0); for(let q=0;q<nf;q++) add(5,i,j,40+q,x0,z0,fd,1.4,.9,close?0:1); } } } }
    for(const s of sets) for(const va of s.vars) va.bk.forEach((k,q)=>{ if(k.n){ gl.bindBuffer(gl.ARRAY_BUFFER,va.ib[q]); gl.bufferSubData(gl.ARRAY_BUFFER,0,k.arr,0,k.n*8); } });
    if(F.auto&&F.occl){ F.occLow=st.chOcc?0:F.occLow+1; if(F.occLow>90){ F.occOff=this.G.frameN+240; F.occLow=0; } } }
}
Predator.forward('vegetation',{"vegMesh": "vegMesh", "vegTex": "vegTex", "vegPlan": "vegPlan", "vegGrow": "vegGrow", "vegSprite": "vegSprite", "scatter": "scatter", "vegOcc": "vegOcc", "vegCull": "vegCull"});   /* the engine's old method names, usable from load (see Predator.forward) */
/* vegetation's update steps: upload the plant maps and plan the plant types when they changed; place the plants when placing is due.
   Its background job grows one plant mesh per frame, so the page never stalls. */
Predator.step('vegetation','plant maps and plan',function(dt,t,P){
    if(this.dPl){ gl.bindTexture(gl.TEXTURE_2D,this.plT); gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,GE_N,GE_N,gl.RGBA,gl.UNSIGNED_BYTE,this.PL); gl.bindTexture(gl.TEXTURE_2D,this.plT2); gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,GE_N,GE_N,gl.RGBA,gl.UNSIGNED_BYTE,this.PL2); this.dPl=false; }
    const vsig=[P.conifer,P.broadleaf,P.bush,P.grassType,P.seaPlant,P.flowerType,P.grassLen,P.grassWid,P.plantSeed,P.plantVariants,P.plantDetail,P.treeDetail].join('|'); if(vsig!==this.veg.sig){ this.veg.sig=vsig; this.vegPlan(P); } },60);
Predator.job('vegetation','grow one plant',function(P){ if(!this.veg.queue.length) return false; this.veg.queue.shift()(); gl.bindVertexArray(quadVAO); if(!this.veg.queue.length) this.dScatter=this.time; return true; },20);
Predator.step('vegetation','place plants',function(dt,t,P){
    const psig=[P.plantDensity,P.grassFar,P.beachH,P.snowH,P.plantScale,P.treeSpread,P.treeDensity,P.treeSize].join('|'); if(psig!==this.pSig){ this.pSig=psig; this.dScatter=Math.min(this.dScatter??1e9,this.time+.3); }
    if(this.dScatter!=null&&this.time>=this.dScatter){ this.dScatter=null; this.scatter(P); } },80);
Predator.busyIf('vegetation',function(P){ const V=this.veg; return V&&V.queue&&V.queue.length?'plants ('+V.queue.length+' left)':this.dScatter!=null?'placing plants':null; });

/* Predator Engine · renderer · from ge_render.js (split by system in v99) */
/* GAME ENGINE 5/5 — performance director, editing tools, import / export, materials, render(), read-out; then registration and credits. */
const ZBL=new Uint32Array(64);   /* every bucket at level 0: no edge stitching (water, shadows, or detail levels off) */
/* The frame's passes, in order. render() runs them through the core's pass list; each takes what it reads from the frame context X and puts back what it makes.
   reads / makes are worked out from the code by tools/ge_passes.cjs. */
const GE_PASSES=[
  {fn:'frameSetup',sys:'core',label:null,reads:'out P',makes:'P N D w h RF sunUp L sunC skyT skyH gnd cloud ambS ambG fogC eye fov aspect zoom PN V cam alt Rp volK atmK geoOn geoK agl0 Pm VP F'},
  {fn:'passClouds',sys:'sky',label:'clouds (volumetric sky)',reads:'P RF sunUp L sunC skyT skyH gnd cloud eye fov aspect cam volK F',makes:'skyMode csR HW2 ck cwind wk'},
  {fn:'passCull',sys:'vegetation',label:'culling, sea sim',reads:'P N D L eye fov aspect PN cam geoOn VP F wk',makes:'NC csm stride view fin G0 plants visM SU'},
  {fn:'passFootprints',sys:'decals',label:'footprints',reads:'P',makes:''},
  {fn:'passShadows',sys:'lighting',label:'sun shadow cascades',reads:'P N D geoOn F wk NC csm G0 plants SU',makes:'SM'},
  {fn:'passSetup',sys:'renderer',label:'setup, ground bake',reads:'P D RF L sunC ambS ambG fogC eye fov aspect zoom PN cam Rp atmK geoOn VP F skyMode csR HW2 ck cwind wk NC csm stride view fin G0 plants visM SU SM',makes:'LV BL UW U world'},
  {fn:'passPlanar',sys:'water',label:'water reflection (planar)',reads:'P RF eye V geoOn Pm F fin U world',makes:'usePl'},
  {fn:'passPlanet',sys:'planet',label:'planet, misc',reads:'P zoom PN cam alt volK atmK geoK csR ck wk U usePl',makes:'g'},
  {fn:'passSky',sys:'sky',label:'sky',reads:'RF eye aspect zoom PN cam skyMode g',makes:''},
  {fn:'passWorld',sys:'terrain',label:'terrain, plants, objects',reads:'P PN Rp geoOn VP F stride fin G0 visM LV BL U world g',makes:''},
  {fn:'passWater',sys:'water',label:'water, effect object',reads:'P w h RF zoom cam geoOn VP fin visM U usePl g',makes:''},
  {fn:'passShafts',sys:'lighting',label:'light shafts, spot beam',reads:'P w h eye aspect zoom cam geoK fin U',makes:''},
  {fn:'passAtmosphere',sys:'planet',label:'atmosphere',reads:'P aspect zoom PN atmK fin g',makes:'scT'},
  {fn:'passFinal',sys:'renderer',label:'final pass',reads:'P D w out h RF sunC eye aspect zoom PN cam alt volK geoK agl0 csR ck wk fin UW g scT',makes:''},
  {fn:'frameEnd',sys:'gui',label:null,reads:'P PN alt volK geoOn F skyMode NC',makes:''} ];
const GE_F32LIN=!!gl.getExtension('OES_texture_float_linear');
/* Predator Engine · renderer · from ge_render.js (split by system in v99) */
   /* can this GPU smooth 32-bit float textures? (the page asks for it at start-up too) */
/* the frame, its setup pass and the final pass (v133): a part of the renderer system; its own state (nzOn, pomOn, swH, lvOn, tTris) lives in the system, everything else is reached through the engine (this.G) */
Predator.part('renderer',{fields:["nzOn", "pomOn", "swH", "lvOn", "tTris"],methods:{
  /* one frame: the core runs the pass list (GE_PASSES, plus any pass another file signed in), all sharing the frame context X */
  render(out,P,t){ Predator.render(this.G,{out,P,t,P0:P}); },
  /* pass 'setup, ground bake' (renderer) */
  passSetup(X){ const {P,D,RF,L,sunC,ambS,ambG,fogC,eye,fov,aspect,zoom,PN,cam,Rp,atmK,geoOn,VP,F,skyMode,csR,HW2,ck,cwind,wk,NC,csm,stride,view,fin,G0,plants,visM,SU,SM}=X; const bt=this.G.time-this.G.brush[2], ID4=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
    const lb=P.meshRes==='Half (128)'?1:0, LV=F.tlod!==false&&P.meshLod!==false&&geoOn?this.G.meshLod(P,eye,fov,lb):null, BL=LV?this.G.bk.lvU:ZBL; this.lvOn=!!LV;   /* terrain detail levels per bucket (null: one spacing for all) */
    const UW=Predator.shared(this.G,X,1.5);   /* v142: the under-water state (water, water/ge_under.js) and the ocean surface's under-water light (water.ocean) are providers now */
    const U={...G0(),...SU,...Predator.shared(this.G,X,1),...UW,uLampN:{i:0},...Predator.shared(this.G,X,2),uLodD:F.shaderLod,uTS:this.G.texScale(P),uSh:this.G.Sh.read,uStride:{i:stride},uEye:eye,uCamF:cam.f,uCR:cam.r,uCU:cam.u,uAspect:aspect,uZoom:zoom,uSunL:L,uSunC:sunC,uAmbS:ambS,uAmbG:ambG,uFogC:fogC,uFog:P.fog*.0012*(1-atmK),uFogH:PN?P.hazeH:0,uBendR:Rp,
      uSea:0,uSeaOn:this.G.baseWater?1:0,uBias:P.bias,uExp:P.exposure,uSkyF:this.G.skyF,uSkyMode:{i:skyMode},uBeachH:P.beachH,uMacro:[P.macroVar??.5,P.glints??.6],uRockS:P.rockSlope,uRel:{tex:this.G.relT},uRelM:{tex:this.G.relMT},uRelK:P.relief,uRelO:P.occlusion,uRelS:P.scree,uSnowH:P.snowH,uBlend:P.blend,uBlendN:P.blendN,uSteep:{i:P.steepRock?1:0},uHB:P.texBlend,uBump:P.texBump,uNrm:P.texNormal,uPar:P.parallax,uWetI:P.wet,uCaust:P.caustics,
      uView:{i:view},uBrush:[this.G.brush[0],this.G.brush[1],P.brushR,clamp(1.6-bt,0,1)],uPlants:{tex:this.G.plT},uPlants2:{tex:this.G.plT2},uClip:{i:0},uClipY:0,uVP:VP,uBake:{i:0},uMac:{tex:RF.dummy2D().tex},uMacD:[0,1,0],uGB:[.35,0],...Predator.shared(this.G,X,3),uBL:{u4:BL},uNz:{tex:this.G.noiseTex(),d3:1},uUnder:this.G.uw&&this.G.uw.under?1:0,uPom:P.groundPom===GE_POM[2]?0:P.groundPom===GE_POM[1]?1:(F.pomOn?1:0)}; this.pomOn=!!U.uPom; this.swH=U.uSw[0];
    this.nzOn=P.groundNoise===GE_NZ[1]||(P.groundNoise!==GE_NZ[2]&&!this.G.softGL()); GE_VF=[U.uSpP&&U.uSpP[3]>0?'':'NOSPOT',csR?'':'NOCLOUDSH',this.nzOn?'NZTEX':'',...Predator.flags(this.G,U,X)].filter(Boolean).join(',');   /* features off for this.G whole frame: their code is compiled out (see geUse) */
    this.G.macTick(P,U,fin); this.G.wxApply(P,U);   /* weather: haze and a dimmer sun */
    const world=(U2,refl)=>{ geUse(this.G.p.terrain,U2); gl.activeTexture(gl.TEXTURE14); gl.bindTexture(gl.TEXTURE_2D_ARRAY,this.G.matT); gl.uniform1i(this.G.p.terrain.u.uMat,14); gl.activeTexture(gl.TEXTURE13); gl.bindTexture(gl.TEXTURE_2D_ARRAY,this.G.matT2); gl.uniform1i(this.G.p.terrain.u.uMat2,13); gl.activeTexture(gl.TEXTURE0); gl.bindVertexArray(emptyVAO); if(P.onTerrain!==false){ const t=this.G.gridDraw(refl&&P.mirrorCoarse!==false?Math.min(4,stride*2):stride,refl?this.G.bucketsVis(FXR.planes(U2.uVP),2):visM,false,LV&&!(refl&&P.mirrorCoarse!==false)?this.G.p.terrain:null,LV); if(!refl) this.tTris=t; } gl.depthMask(true); if(fin) plants(false,U2,refl); };
    this.G.pm('setup, ground bake');
    Object.assign(X,{LV,BL,UW,U,world}); },
  /* pass 'final pass' (renderer) */
  passFinal(X){ const {P,D,w,out,h,RF,sunC,eye,aspect,zoom,PN,cam,alt,volK,geoK,agl0,csR,ck,wk,fin,UW,g,scT}=X; const ocF=typeof OcSurf!=='undefined'&&X.geoOn&&OcSurf.active(P)?OcSurf.light(X.L,sunC,X.ambS):null;   /* under the FFT ocean the water's light is the sea demo's (water/ocean_surface.js) */ if(fin){ const FL=this.G.flareU(P,PN?PN.camB:cam,zoom,aspect,PN?[2.85,2.78,2.62]:sunC);
      if(geoK!==1) this.G.lxOn=0; geUse(this.G.p.final,{...FXR.camU(eye,cam,zoom,aspect),...this.G.lxU(),uSkyTD:(()=>{ if(P.sky===GE_SKY[1]) return [0,0,0]; const k=this.G.skyTints(P); return [0,1,2].map(i=>(k[0][i]+k[1][i])*.5-1); })(),uScene:scT,uFl:FL.u,uFlC:FL.c,uCl:{tex:csR?CloudSurf.tHist[CloudSurf.hi]:RF.dummy2D().tex},uM:{tex:csR?csR.meter:RF.dummy2D().tex},uSky:csR?this.G.skyF:{tex:RF.dummy2D().tex},uLens:[P.dof,P.dofFocus,this.G.pcamPrev?P.motionBlur:0,P.chroma],uPRo:(this.G.pcamPrev||cam).ro,uPF:(this.G.pcamPrev||cam).f,uPR:(this.G.pcamPrev||cam).r,uPU:(this.G.pcamPrev||cam).u,uFade:csR?Math.max(P.fog,.12)*.0012*(1-geSS(1500,4000,alt)):0,uClK:[volK,PN?Math.max(6000,4*alt):1e9],uPx:[1/w,1/h],uSlab:[1340/ck,9340/ck,csR&&P.cloudRise?1:0,P.aa?1:0],...UW,...(ocF?{uUWc:ocF.uUWc,uUWs:ocF.uUWs,uUWr:ocF.uUWr}:{}),...this.G.oceanU(P),uWaveH:P.waveH*wk,uWaveL:P.waveL,uWind:P.wind*D,uTime:this.G.time,uFish:typeof Lens!=='undefined'?Lens.fish(P,aspect):[0,0,1],uAur:[(P.aurora??0)*clamp((-.04-(this.G.sunEl??1))/.14,0,1),this.G.time],uSunC2:ocF?ocF.sun:sunC,uAnime:ocF?OcSurf.animeK:0,uInkFar:[this.G.uw&&this.G.uw.under?14:140,this.G.uw&&this.G.uw.under?45:420,.8*clamp(h/900,.45,1)],uUWb:Math.max(7,h*.028),uWT:this.G.T,uWW:this.G.W.read,uUWg:[this.G.S/GE_N,this.G.S*.5,GE_N,this.G.wStride],uOcOn:(typeof OcSurf!=='undefined'&&OcSurf.active(P))?1:0,...(()=>{ const k=typeof BoatWake!=='undefined'?BoatWake.uniforms():null; return {uWkT:{tex:k?k.tex:RF.dummy2D().tex},uWkR:k?k.rect:[0,0,1,0]}; })(),uAE:this.G.ae??1,uNight:csR?csR.night:0,uDeep:csR?csR.deep:0,uWB:csR?csR.wb:0,uDF:P.distFog>0?[(P.distFog+Math.max(agl0,0)*12)*.3,P.distFog+Math.max(agl0,0)*12]:[0,0],uFogSky:csR?1:0}); RF.bindCube(this.G.p.final,'uSkyCube',this.G.sky.tex,12); gl.activeTexture(gl.TEXTURE0); const TA=this.G.taaOn?this.G.taaInit(w,h):null; target(TA?TA.cur:out); gl.bindVertexArray(quadVAO); gl.drawArrays(gl.TRIANGLES,0,3); if(TA) this.G.taaResolve(P,eye,cam,zoom,aspect,scT,out); if(fin) this.G.aeStep(P,out,this.G.lastDt||.016); } else pass(PP.blit,{uSrc:g.T[0]},out);
    this.G.pcamPrev={ro:eye.slice(),f:cam.f,r:cam.r,u:cam.u};
    this.G.pm('final pass'); }
,
  /* the run-up on the beach (the engine's own addition to the sea demo's ocean): how far up the sand it reaches and its period. Under the FFT ocean both come from the
     sea state (a third of the significant wave height, the peak period); under the old sea, from its wave height and wavelength. */
  swashU(P,wk,D){ const S=typeof Sea!=='undefined'&&Sea.sim&&Sea.sim.SP&&P.seaModel===GE_SEAS[1]?Sea.sim.SP:null;
    const a=S?S.Hs*.4:P.waveH*wk*1.7, per=S?clamp(2*Math.PI/Math.max(S.wp,.05),4,14):5+P.waveL/12;
    return [clamp((a+.1+.12*wk)*P.swash,0,3.5),per,Math.cos(P.wind*D),Math.sin(P.wind*D)]; }
}});
/* Predator Engine · materials · from ge_render.js (split by system in v99) */
Object.assign(GameEngine,{
  /* the 64^3 random lattice behind GE_NOISE_T (fixed seed, so the ground looks the same every time) */
  /* a software renderer (no GPU): texture reads cost more than arithmetic there */
  softGL(){ if(this._soft!==undefined) return this._soft; let r=''; try{ const e=gl.getExtension('WEBGL_debug_renderer_info'); r=String(e?gl.getParameter(e.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)); }catch(err){}
    return this._soft=/SwiftShader|llvmpipe|softpipe|software/i.test(r); },
  noiseTex(){ if(this.nzT) return this.nzT; const n=64, d=new Uint8Array(n*n*n); let r=2463534242; for(let i=0;i<d.length;i++){ r^=r<<13; r^=r>>>17; r^=r<<5; d[i]=(r>>>0)&255; }
    const t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D,t); gl.pixelStorei(gl.UNPACK_ALIGNMENT,1); gl.texImage3D(gl.TEXTURE_3D,0,gl.R8,n,n,n,0,gl.RED,gl.UNSIGNED_BYTE,d); gl.pixelStorei(gl.UNPACK_ALIGNMENT,4);
    for(const w of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T,gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D,w,gl.REPEAT); gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MIN_FILTER,gl.LINEAR); gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.bindTexture(gl.TEXTURE_3D,null); return this.nzT=t; },
  mats(P){ const MA=[], MB=[], ro=GE_LAYERS.map(l=>l[5]); for(let i=0;i<GE_NL;i++){ const tile=Math.max(.2,(this.tx.tile[i]||1.5)*P.texScale*(GE_LAYERS[i][6]||1)); MA.push(...(GE_LAYERS[i][7]||[1,1,1]),ro[i]); MB.push((this.tx.depth[i]||.05)*tile,this.tx.fix[i]?0:1,0,1/tile); }   /* MB.x = relief depth in metres (for parallax), MB.a = 1 / tile size */
    return {uMA:{v4:MA},uMB:{v4:MB},uPal:{v4:GE_PAL.flatMap(p=>[...p.map(v=>Math.pow(v/255,2.2)),1])}}; },
  /* terrain textures: one layer per material id, generated by the Parallax Texture Generator library (tileable albedo + height), one per frame */
  /* Each layer is a full material set from the library: albedo with cavities darkened + height (array 1), normal map + roughness + occlusion (array 2) */
  texStep(P){ const res=+P.texRes||256, X=this.tx;
    if(X.res!==res){ const mk=(old,fill)=>{ if(old) gl.deleteTexture(old); const t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY,t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY,Math.log2(res)+1,gl.RGBA8,res,res,GE_NL);
        gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR); { const ax=gl.getExtension('EXT_texture_filter_anisotropic'); if(ax) gl.texParameterf(gl.TEXTURE_2D_ARRAY,ax.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(16,gl.getParameter(ax.MAX_TEXTURE_MAX_ANISOTROPY_EXT))); }   /* anisotropic filtering: ground and road seen at a low angle stay sharp instead of dropping to a blurred mip level */ gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MAG_FILTER,gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_S,gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_T,gl.REPEAT);
        const b=new Uint8Array(res*res*4); for(let L=0;L<GE_NL;L++){ const f=fill(L); for(let i=0;i<res*res;i++){ b[i*4]=f[0]; b[i*4+1]=f[1]; b[i*4+2]=f[2]; b[i*4+3]=f[3]; } gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,0,L,res,res,1,gl.RGBA,gl.UNSIGNED_BYTE,b); } gl.generateMipmap(gl.TEXTURE_2D_ARRAY); return t; };
      const flat=GE_PAL.map((c,k)=>k?c.map(v=>v*.8):[90,130,60]); this.matT=mk(this.matT,L=>[...flat[L],128]); this.matT2=mk(this.matT2,L=>[128,128,210,255]); X.res=res; X.sig=[]; X.queue=[]; X.cpu=[]; X.comp=false; }
    for(const id of [2,1,7,16,24,4,25,3,6,8,9,10,5,13,12,11,14,17,20,21,22,23,18,19,15]){ const name=P[GE_SLOTS[id]]; if(X.sig[id]!==name){ X.sig[id]=name; X.queue=X.queue.filter(j=>j.id!==id); X.queue.push({id,name}); } }   /* the layers seen first are made first */
    if(!X.queue.length){ this.texCompress(P); return false; } if(X.comp) this.texUncompress(); const job=X.queue.shift(), m=PTG.META.find(q=>q.name===job.name)||PTG.META.find(q=>q.id==='lawn');
    try{ const n=res*res, M=PTG.gen(m.id,res,7+job.id), R=PTG.post(M.h,res,m.look.depth||.05), b=new Uint8ClampedArray(n*4), b2=new Uint8ClampedArray(n*4);
      for(let i=0;i<n;i++){ const oc=R.occ[i]*2.2, k=(1-Math.min(.4,oc*.7))*255; b[i*4]=M.alb[i*3]*k; b[i*4+1]=M.alb[i*3+1]*k; b[i*4+2]=M.alb[i*3+2]*k; b[i*4+3]=M.h[i]*255;
        b2[i*4]=R.nrm[i*4]; b2[i*4+1]=255-R.nrm[i*4+1]; b2[i*4+2]=M.r[i]*255; b2[i*4+3]=(1-Math.min(1,oc))*255; }   /* the library's normal map has +y up the image; here +v is world +z */
      const up=(t,d,L)=>{ gl.bindTexture(gl.TEXTURE_2D_ARRAY,t); const u8=new Uint8Array(d.buffer); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,0,L,res,res,1,gl.RGBA,gl.UNSIGNED_BYTE,u8); if(L===2) gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,0,0,res,res,1,gl.RGBA,gl.UNSIGNED_BYTE,u8); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); };
      up(this.matT,b,job.id); up(this.matT2,b2,job.id); X.cpu=X.cpu||[]; X.cpu[job.id]=new Uint8Array(b.buffer.slice(0)); if(job.id===2) X.cpu[0]=X.cpu[2]; X.ver=(X.ver||0)+1;   /* kept for compression */ X.tile[job.id]=m.look.tile||1.5; X.depth[job.id]=m.look.depth||.05; X.fix[job.id]=(m.g<=3||GE_OBJ.includes(m.id))?1:0; if(job.id===2){ X.tile[0]=X.tile[2]; X.depth[0]=X.depth[2]; X.fix[0]=X.fix[2]; } }catch(e){ console.warn('texture',job.name,e); }
    return true; }
});

/* the ground layers' tiling, colours and roughness in the shared uniforms (stage 2) */
Predator.uniforms('materials',2,function(X){ return this.mats(X.P); });

/* Predator Engine · tiers · from ge_render.js (split by system in v99) */
Object.assign(GameEngine,{
  /* the performance director: looks at the camera and the scene every frame and switches each saving on only where it pays */
  director(P,eye,cam){ const mode=P.perf, auto=mode==='Auto (director)', all=mode==='All on', now=this.now(), F=this.pf||(this.pf={bias:1,fps:60,last:now,occOff:0,occLow:0}), why=F.why={};
    const dtF=Math.min(.25,(now-F.last)/1000); F.fps+=(1/Math.max(dtF,1e-3)-F.fps)*.08; F.last=now; F.auto=auto;
    const ground=Math.max(this.hAt(eye[0],eye[2]),this.sea>-1e3?0:-1e4), agl=eye[1]-ground, orb=P.orbit+this.ot, moved=F.pe?Math.hypot(eye[0]-F.pe[0],eye[1]-F.pe[1],eye[2]-F.pe[2])+Math.abs(orb-F.po)*50:9; F.pe=eye.slice(); F.po=orb; const turned=cam&&F.pf?(1-V3.dot(cam.f,F.pf))*600:0; if(cam) F.pf=cam.f.slice(); const moving=moved+turned>.02; F.moving=moving;   /* turning the camera counts as moving (first person and fly look around without the eye moving) */
    if(P.hour!==F.ph||P.plants!==F.pp){ F.ph=P.hour; F.pp=P.plants; this.shDirty=true; } const dirty=this.shDirty||this.veg.queue.length>0||this.live;
    F.bias=auto&&this.tierK?this.tierK.bias:1;   /* detail distance comes from the quality tier, set once at load; the frame rate no longer changes it */
    /* dynamic resolution: once detail is already cut back and the frame rate is still short, draw the 3D scene smaller and scale it up; give it back when there is room */
    F.rs=1;   /* always drawn at full size: no dynamic or capped resolution */
    if(mode==='All off'){ Object.assign(F,{frustum:false,occl:false,prepass:false,planar:true,stride:1,shInt:[1,1,1,1],cloudEvery:1,lod:false,cull:false,shaderLod:1e6,tlod:false,pomOn:true}); return F; }
    F.tlod=true; F.pomOn=all?false:(this.tierK?this.tierK.pom:true);   /* ground parallax occlusion in Auto: from the quality tier (occlusion from Medium up, the one-step offset below) */
    F.cull=F.lod=F.frustum=true;
    if(all) F.occl=true; else if(eye[1]>(this.peakY||100)+12){ F.occl=false; why.occl='off, camera is above all terrain'; } else if(this.frameN<F.occOff){ F.occl=false; why.occl='off, it hid nothing here'; } else { F.occl=true; why.occl='on, hills can hide things'; }
    F.prepass=all||(P.pitch<32&&agl<160); why.pre=F.prepass?'on, grazing view':'off, looking down';
    F.planar=all||P.pitch<55; { const sd=F.stride||1; F.stride=all?1:sd===1?(P.camDist>330?2:1):sd===2?(P.camDist<280?1:P.camDist>810?4:2):(P.camDist<700?2:4); }   /* with a dead band, so the mesh does not flip at the border */
    F.shInt=all?[1,2,3,4]:dirty?[1,1,1,1]:(moving||P.dayRun)?[1,2,3,4]:[2,16,24,32]; F.cloudEvery=all?1:(moving||P.dayRun?1:F.still>60?3:2); F.still=moving?0:(F.still||0)+1;   /* still camera and sun: the far shadow bands are reused for up to half a second, the sky every 2nd or 3rd frame */ /* ground detail is one mode for the whole frame: on near the ground or zoomed in, faded out over a second when far (no ring sweeping across the land) */
    F.nearK=F.nearK??1; F.nearK+=(((P.camDist<320||agl<70)?1:0)-F.nearK)*Math.min(1,dtF*2.5); F.shaderLod=all?160:150*F.nearK*(F.bias<.5?.75:1); return F; },
  /* texture size level for this frame: three sizes by camera distance with a dead band between them; a change is faded in over time, one change at a time */
  texScale(P){ const now=this.now(), SC=[1,.38,.15], up=[105,370], dn=[85,300], d=P.camDist; let T=this.tsc; if(!T) T=this.tsc={a:d<95?0:d<335?1:2,f:1,t:now}, T.b=T.a;
    const dt=Math.min(.1,(now-T.t)/1000); T.t=now; let lv=T.b; if(lv<2&&d>up[lv]) lv++; else if(lv>0&&d<dn[lv-1]) lv--;
    if(T.f>=1){ T.a=T.b; if(lv!==T.b){ T.b=lv; T.f=0; } } else T.f=Math.min(1,T.f+dt/.9);
    return [SC[T.a],SC[T.b],T.a===T.b?0:T.f*T.f*(3-2*T.f)]; }
});

/* Predator Engine · sky · from ge_render.js (split by system in v99) */
class SkySystem extends PESystem { static key='sky'; static needs=[];
  constructor(){ super('sky',{label:'Sky, atmosphere and clouds',file:'sky/render.js',groups:['Sky & light']}); this.csR=null; this.csWarm=null; this.cshSig=null; this.cshT=null; this.shSig=null; }
  isOn(P){ return P.onClouds!==false; }
  /* the engine's old names go on working: they read and call through to this system */
  init(R){ this.R=R; this.G=R.engine; Predator.expose(this.G,this,{"csR": "csR", "csWarm": "csWarm", "cshSig": "cshSig", "cshT": "cshT", "shSig": "shSig"},{"cloudShadowU": "cloudShadowU", "passClouds": "passClouds", "passSky": "passSky", "flareU": "flareU", "light": "light"}); }
  /* where the scene reads cloud shadows from: the cloud engine's baked map (slid by how far the wind has carried the clouds since it was drawn), or one baked here for the skybox */
  cloudShadowU(P,csR,L,HW2,ck,cwind){ const none={uCsT:{tex:FXR.refl.dummy2D().tex},uCsU:[0,0,0,0]}; if(P.cloudShadow<=0) return none;
    if(csR){ if(!CloudSurf.shOK||!CloudSurf.tSh) return none; const d=(cwind-CloudSurf.shWind)/(2*HW2*ck); return {uCsT:{tex:CloudSurf.tSh},uCsU:[1/(2*HW2),d*Math.cos(.336),d*Math.sin(.336),1]}; }
    if(!this.cshT) this.cshT=fbo(256,256); const sig=L.map(v=>v.toFixed(3)).join()+'|'+HW2; if(sig!==this.cshSig){ this.cshSig=sig; gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); pass(this.G.p.csBake,{uSunL:L,uHalf:HW2},this.cshT); }
    return {uCsT:this.cshT,uCsU:[1/(2*HW2),0,0,1]}; }
  /* pass 'clouds (volumetric sky)' (sky) */
  passClouds(X){ const {P,RF,sunUp,L,sunC,skyT,skyH,gnd,cloud,eye,fov,aspect,cam,volK,F}=X; /* sky: procedural cubemap (skybox, and reflection fallback); optional volumetric clouds drawn by the Cloud Lab engine */
    const envU={uSunL:L,uSunC:sunC,uSkyT:skyT,uSkyH:skyH,uGnd:gnd,uCloud:cloud,uNoCloud:P.onClouds===false?1:0,uEnv:{i:sunUp?0:2}}, sig=JSON.stringify(envU);
    if(P.sky===GE_SKY[2]) this.G.atmSky(P,L,gnd); else if(sig!==this.G.envSig){ this.G.envSig=sig; for(let i=0;i<6;i++){ const b=RF.faceBasis(i); pass(this.G.p.skyGen,{...envU,uRo:[0,0,0],uF:b.f,uR:b.r,uU:b.u,uAspect:1,uZoom:1},this.G.sky.faces[i]); } this.G.sky.mip(); }
    let skyMode=1, csR=null; const HW2=Math.max(1800,this.G.S*2.5), ck=P.cloudScale*420/this.G.S,   /* the cloud layer keeps its height relative to the world, so a bigger island does not put the camera inside it */  cwind=this.G.time*30, wk=P.windSpeed/10; if(P.sky===GE_SKY[0]&&volK>.002&&P.onClouds!==false){   /* v140: Clouds off skips the cloud engine's march entirely (the clear cubemap sky instead) */ if(!CloudLab3D._ready){ CloudLab3D.init(); CloudLab3D._ready=true; } CloudSurf.init();
      if(CloudSurf.ok){ const skip=!!this.csR&&((F.cloudEvery>1&&this.G.frameN%F.cloudEvery!==0)||!!(this.G.uw&&this.G.uw.under&&this.G.uw.mode===1));   /* well under the water the sky is only a blur through the surface: the last clouds are reused */ F.csSkip=skip; const r=skip?this.csR:CloudSurf.render({x:eye[0]*ck,z:eye[2]*ck,alt:P.cloudRise?Math.max(eye[1],0)*ck+60:60+1150*(1-Math.exp(-Math.max(eye[1],0)*ck/1150)),B:{f:cam.f,r:cam.r,u:cam.u},fov:aspect>=1?fov:2*Math.atan(Math.tan(fov/2)*aspect)},{cov:P.coverage,hour:P.hour,ev:0,qv:{Low:0,Medium:1,High:2}[P.cloudQ]??0,layers:false,ground:0,time:this.G.time,wind:cwind,windDir:.336,dt:this.G.lastDt||.016,grade:false,teleport:!this.csWarm,temporalMin:.06,scale:P.cloudRes||0,steps:P.cloudMarch,shadow:(P.cloudShadow>0&&(this.G.frameN%6===0||P.dayRun||this.shSig!==(this.shSig=[P.hour,P.coverage,ck,HW2].join('|'))))?{res:384,half:HW2*ck,alt:60}:null,base:1400,top:9400,K:{},tint:{ground:[.18,.42,.55]}});
        this.csWarm=true; csR=this.csR=r; gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); if(!skip) pass(CloudLab3D.out,{uS:{tex:r.hdr},uM:{tex:r.meter},uMode:0,uNight:r.night,uDeep:r.deep,uWB:r.wb,uEV:0,uTM:0,uPE:1},this.G.skyF); skyMode=0; } }
    this.G.pm('clouds (volumetric sky)');
    Object.assign(X,{skyMode,csR,HW2,ck,cwind,wk}); }
  /* pass 'sky' (sky) */
  passSky(X){ const {RF,eye,aspect,zoom,PN,cam,skyMode,g}=X; if(!PN){ if(skyMode===0) pass(this.G.p.bgTex,{uS:this.G.skyF},g); else { geUse(this.G.p.bgCube,FXR.camU(eye,cam,zoom,aspect)); RF.bindCube(this.G.p.bgCube,'uSkyCube',this.G.sky.tex,8); target(g); gl.bindVertexArray(quadVAO); gl.drawArrays(gl.TRIANGLES,0,3); } }
    this.G.pm('sky'); }
  /* where the sun is on screen, for the lens flare (and the god rays): on the planet the view is the planet camera's */
  flareU(P,cb,zoom,aspect,sc){ const L=this.G.sunL||[0,1,0], z=V3.dot(L,cb.f), st=Math.max(0,GE_FLARES.indexOf(P.flare)), m=Math.max(sc[0],sc[1],sc[2],1e-3);
    return {u:[z>.02?st:0,P.flareI??1,z>.02?V3.dot(L,cb.r)/z*zoom/aspect*.5+.5:-9,z>.02?V3.dot(L,cb.u)/z*zoom*.5+.5:-9],c:sc.map(v=>v/m)}; }
  light(){ if(!this.G.cam||!this.G.sunL) return [.5,.7]; if(this.G.pcam){ const b=this.G.pcam.camB, z=V3.dot(this.G.sunL,b.f); if(z<=.01) return [.5,-4]; return [V3.dot(this.G.sunL,b.r)/z*(this.G.zf||2)/(this.G.aspect||1)*.5+.5,V3.dot(this.G.sunL,b.u)/z*(this.G.zf||2)*.5+.5]; } const r=this.G.cam.ro; return camProject(this.G.cam,[r[0]+this.G.sunL[0]*1e5,r[1]+this.G.sunL[1]*1e5,r[2]+this.G.sunL[2]*1e5],this.G.zf||2); }
}
Predator.forward('sky',{"cloudShadowU": "cloudShadowU", "passClouds": "passClouds", "passSky": "passSky", "flareU": "flareU", "light": "light"});   /* the engine's old method names, usable from load (see Predator.forward) */

/* the clouds' weather map and their shadows on the ground, in the shared uniforms (stage 2) */
Predator.uniforms('sky',2,function(X){ const {P,csR,RF,L,HW2,ck,cwind}=X; return {uWx:{tex:csR?CloudSurf.tWeather:RF.dummy2D().tex},uCSp:[ck,P.cloudShadow,P.coverage],...this.cloudShadowU(P,csR,L,HW2,ck,cwind),uCSo:[cwind*Math.cos(.336),cwind*Math.sin(.336)]}; });

/* Predator Engine · terrain · from ge_render.js (split by system in v99) */
Predator.part('terrain',{fields:["dClim", "dPl", "draft", "flatH", "pour", "rel", "relInfo", "roads"],methods:{
  /* ---------- editing ---------- */
  hAt(x,z){ const N=GE_N, u=(x/this.G.S+.5)*N-.5, v=(z/this.G.S+.5)*N-.5, i=Math.max(0,Math.min(N-2,Math.floor(u))), j=Math.max(0,Math.min(N-2,Math.floor(v))), fx=clamp(u-i,0,1), fy=clamp(v-j,0,1), H=this.G.HW, a=H[j*N+i], b=H[j*N+i+1], c=H[(j+1)*N+i], d=H[(j+1)*N+i+1]; return a+(b-a)*fx+(c-a)*fy+(a-b-c+d)*fx*fy; },
  pick(e){ if(!this.G.cam) return null; const c=this.G.cam, x=(e.x*2-1)*this.G.aspect, y=e.y*2-1, z=this.G.zf, rd=V3.nrm([c.f[0]*z+c.r[0]*x+c.u[0]*y,c.f[1]*z+c.r[1]*x+c.u[1]*y,c.f[2]*z+c.r[2]*x+c.u[2]*y]), ro=this.G.eye; let t=1, pt=0;
    for(let k=0;k<500&&t<5000;k++){ if(ro[1]+rd[1]*t<this.G.hAt(ro[0]+rd[0]*t,ro[2]+rd[2]*t)){ let a=pt, b=t; for(let i=0;i<8;i++){ const m=(a+b)/2; if(ro[1]+rd[1]*m<this.G.hAt(ro[0]+rd[0]*m,ro[2]+rd[2]*m)) b=m; else a=m; }
        const px=ro[0]+rd[0]*b, pz=ro[2]+rd[2]*b; return Math.abs(px)<this.G.S/2&&Math.abs(pz)<this.G.S/2?{x:px,z:pz}:null; } pt=t; t+=Math.max(.8,t*.02); } return null; },
  dab(ti,hit,P,first){ const N=GE_N, S=this.G.S, cell=S/N, R=P.brushR/cell, ci=(hit.x/S+.5)*N-.5, cj=(hit.z/S+.5)*N-.5, s=P.brushS, H=this.G.H, mat=GE_MATS.indexOf(P.paintMat);
    if(ti===18){ const d=this.draft; if(first||!d) this.draft={pts:[[hit.x,hit.z]]}; else { const l=d.pts[d.pts.length-1]; if(Math.hypot(hit.x-l[0],hit.z-l[1])>Math.max(4,P.roadW*.7)) d.pts.push([hit.x,hit.z]); } return; }
    if(ti===19){ const n0=this.roads.length; this.roads=this.roads.filter(r=>{ for(let k=0;k<r.n;k++) if(Math.hypot(r.pts[k*3]-hit.x,r.pts[k*3+1]-hit.z)<P.brushR) return false; return true; }); if(this.roads.length!==n0) this.G.roadMesh(); return; }
    if(ti===7||ti===8){ this.pour={x:hit.x,z:hit.z,r:Math.max(P.brushR*.6,cell*1.5),a:ti===7?s*2:-s*6,n:6}; this.G.wake(); return; }
    if(ti===5&&first) this.flatH=H[clamp(Math.round(cj),0,N-1)*N+clamp(Math.round(ci),0,N-1)];
    const rr=ti===9?1.6:R;
    for(let j=Math.max(2,Math.floor(cj-rr));j<=Math.min(N-3,Math.ceil(cj+rr));j++) for(let i=Math.max(2,Math.floor(ci-rr));i<=Math.min(N-3,Math.ceil(ci+rr));i++){ const d=Math.hypot(i-ci,j-cj)/rr; if(d>1) continue; const c=j*N+i, f=(1-d*d)*(1-d*d);
      if(ti===2) H[c]=Math.min(600,H[c]+s*.6*f); else if(ti===3) H[c]=Math.max(0,H[c]-s*.6*f);
      else if(ti===4) H[c]+=((H[c-1]+H[c+1]+H[c-N]+H[c+N])/4-H[c])*Math.min(1,f*s*.6); else if(ti===5) H[c]+=(this.flatH-H[c])*Math.min(1,f*s*.4);
      else if(ti===6){ if(d<.85+.3*(geH(i,j,5)-.5)){ this.G.ID[c]=mat; this.G.BIO[c]=0; } } else if(ti===20||ti===21) this.G.TO[c]+=(ti===20?1:-1)*f*s*1.2; else if(ti===22||ti===23) this.G.WO[c]=clamp(this.G.WO[c]+(ti===22?1:-1)*f*s*.05,-1,1); else if(ti===9) this.G.SRC[c]=1; else if(ti===10) this.G.SRC[c]=0;
      else if(ti>=11&&ti<=14){ const k=c*4+ti-11; this.G.PL[k]=Math.min(255,this.G.PL[k]+f*s*70); } else if(ti===15){ for(let k=0;k<4;k++){ this.G.PL[c*4+k]=Math.max(0,this.G.PL[c*4+k]-f*s*120); if(k<2) this.G.PL2[c*4+k]=Math.max(0,this.G.PL2[c*4+k]-f*s*120); } } else if(ti===16||ti===17){ const k=c*4+ti-16; this.G.PL2[k]=Math.min(255,this.G.PL2[k]+f*s*70); } }
    if(ti>=20){ this.dClim=this.G.time+.25; return; }
    if(ti>=11){ this.dPl=true; this.G.dScatter=this.G.time+.35; } else { this.G.dT=true; } },
  /* ---------- map images ---------- */
  exportMap(P){ if(!this.G.H) return; const N=GE_N, cv=document.createElement('canvas'); cv.width=cv.height=N; const cx=cv.getContext('2d'), im=cx.createImageData(N,N), k=GE_IO.indexOf(P.ioMap);
    for(let i=0;i<N*N;i++){ let r,g,b; if(k===0) r=g=b=Math.round(clamp(this.G.H[i]/P.ioMax,0,1)*255); else if(k===1) [r,g,b]=GE_PAL[this.G.ID[i]]; else if(k===2){ r=this.G.PL[i*4]; g=this.G.PL[i*4+1]; b=this.G.PL[i*4+2]; } else if(k===3) r=g=b=this.G.PL[i*4+3]; else if(k===5){ r=this.G.PL2[i*4]; g=this.G.PL2[i*4+1]; b=0; } else r=g=b=this.G.SRC[i]>0?255:0;
      im.data[i*4]=r; im.data[i*4+1]=g; im.data[i*4+2]=b; im.data[i*4+3]=255; }
    cx.putImageData(im,0,0); cv.toBlob(bl=>{ const a=document.createElement('a'); a.href=URL.createObjectURL(bl); a.download='terrain-'+['height','materials','plants','seaplants','springs','groundplants'][k]+'.png'; a.click(); }); },
  importMap(P){ const inp=document.createElement('input'); inp.type='file'; inp.accept='image/*,.r16,.raw'; inp.onchange=()=>{ const f=inp.files[0]; if(!f||!this.G.H) return;
      if(/\.(r16|raw)$/i.test(f.name)){ f.arrayBuffer().then(b=>this.G.importR16(P,new Uint16Array(b,0,b.byteLength>>1))); return; } const img=new Image();
      img.onload=()=>{ const N=GE_N, cv=document.createElement('canvas'); cv.width=cv.height=N; const cx=cv.getContext('2d'); cx.drawImage(img,0,0,N,N); const d=cx.getImageData(0,0,N,N).data, k=GE_IO.indexOf(P.ioMap);
        for(let i=0;i<N*N;i++){ const r=d[i*4], g=d[i*4+1], b=d[i*4+2];
          if(k===0) this.G.H[i]=(r*.299+g*.587+b*.114)/255*P.ioMax; else if(k===1){ let best=0, bd=1e9; GE_PAL.forEach((p,q)=>{ const dd=(p[0]-r)*(p[0]-r)+(p[1]-g)*(p[1]-g)+(p[2]-b)*(p[2]-b); if(dd<bd){ bd=dd; best=q; } }); this.G.ID[i]=best; }
          else if(k===2){ this.G.PL[i*4]=r; this.G.PL[i*4+1]=g; this.G.PL[i*4+2]=b; } else if(k===3) this.G.PL[i*4+3]=r; else if(k===5){ this.G.PL2[i*4]=r; this.G.PL2[i*4+1]=g; } else this.G.SRC[i]=r>127?1:0; }
        if(k===0){ this.G.composeT(P); this.rel=null; this.G.reliefBake(P); }   /* a new height map: the old world's fine relief no longer fits */
        this.G.dT=true; this.dPl=true; this.G.dScatter=this.G.time+.3; }; img.src=URL.createObjectURL(f); }; inp.click(); },
  /* A 16-bit raw height map (.r16: square, little-endian, the format terrain tools such as Terrabanana export). White = the "Height image" slider in metres above the base.
     The file's own detail is kept: the 256 grid takes its average, the relief map takes the rest. */
  importR16(P,U){ const N=GE_N, m=Math.round(Math.sqrt(U.length)); if(m<16||m*m!==U.length){ this.relInfo='that .r16 file is not a square 16-bit height map'; return; }
    const n=+P.reliefRes||1024, F=new Float32Array(m*m), k=P.ioMax/65535; for(let i=0;i<F.length;i++) F[i]=U[i]*k;
    const hi=m===n?F:(m>n&&m%n===0?TER.shrink(F,m,n):TER.resize(F,m,n)), low=TER.shrink(hi,n,N), base=P.baseWater?-P.oceanDepth:0; this.G.H.set(low); this.G.composeT(P);
    for(let i=0;i<hi.length;i++) hi[i]+=base; this.rel={n,hi,low:Float32Array.from(this.G.HW),wear:new Float32Array(n*n),dep:new Float32Array(n*n),drops:0,ms:0}; this.G.reliefBake(P); this.relInfo=`relief from ${m}\u00b2 height file`;
    this.G.dT=true; this.dPl=true; this.G.dScatter=this.G.time+.3; },
  /* pass 'terrain, plants, objects' (terrain) */
  passWorld(X){ const {P,PN,Rp,geoOn,VP,F,stride,fin,G0,visM,LV,BL,U,world,g}=X; target(g); gl.enable(gl.DEPTH_TEST); if(!PN) gl.clear(gl.DEPTH_BUFFER_BIT);
    if(F.prepass&&geoOn&&P.onTerrain!==false){ gl.colorMask(false,false,false,false); geUse(this.G.p.tDepth,{...G0(),uVP:VP,uStride:{i:stride},uBendR:Rp,uBL:{u4:BL}}); gl.bindVertexArray(emptyVAO); this.G.gridDraw(stride,visM,false,LV?this.G.p.tDepth:null,LV); gl.colorMask(true,true,true,true); gl.depthMask(false); }   /* depth first: the heavy terrain shader then runs once per visible pixel */
    if(geoOn){ world(U,false); if(fin){ if(P.onRoads!==false) this.G.drawRoads(U); this.G.rootsDraw(P,U); if(P.onObjects!==false) this.G.objDraw(false,U,FXR.planes(VP)); this.G.propsDraw(P,U,false); } }
    this.G.pm('terrain, plants, objects'); }
}});

/* Predator Engine · input · from ge_render.js (split by system in v99) */
class InputSystem extends PESystem { static key='input'; static needs=[];
  constructor(){ super('input',{label:'Input and controls',file:'input/render.js',groups:[]}); this.brush=null; }
  /* the engine's old names go on working: they read and call through to this system */
  init(R){ this.R=R; this.G=R.engine; Predator.expose(this.G,this,{"brush": "brush"},{"pointer": "pointer", "pointerUp": "pointerUp"}); }
  pointer(e,P){ const ti=GE_TOOLS.indexOf(P.tool);
    if(ti===0){ let o=P.orbit-e.dx*3; if(o>3.14) o-=6.28; if(o<-3.14) o+=6.28; P.orbit=o; P.pitch=clamp(P.pitch-e.dy*60,4,85); return ['orbit','pitch']; }
    if(ti===1){ if(!this.G.cam) return; const k=P.camDist*1.1, r=this.G.cam.r, a=P.orbit+this.G.ot, fx=-Math.sin(a), fz=-Math.cos(a); P.tx=clamp(P.tx-(r[0]*e.dx*this.G.aspect+fx*e.dy)*k,-900,900); P.tz=clamp(P.tz-(r[2]*e.dx*this.G.aspect+fz*e.dy)*k,-900,900); return ['tx','tz']; }
    const hit=this.G.pick(e); if(!hit) return; this.brush=[hit.x,hit.z,this.G.time]; this.G.dab(ti,hit,P,!!e.first); return []; }
  pointerUp(){ if(this.G.draft){ const d=this.G.draft, P=state.game_engine.fx; this.G.draft=null; if(d.pts.length>1&&this.G.H){ this.G.roadAdd(P,d.pts,Math.max(0,GE_ROADS.indexOf(P.roadType)),P.roadW,false); this.G.roadMesh(); this.G.dT=true; this.G.dPl=true; this.G.dScatter=this.G.time+.2; } }
    if(this.G.dScatter!=null) this.G.dScatter=Math.min(this.G.dScatter,this.G.time+.05); }
}
Predator.forward('input',{"pointer": "pointer", "pointerUp": "pointerUp"});   /* the engine's old method names, usable from load (see Predator.forward) */

/* Predator Engine · core · from ge_render.js (split by system in v99) */
/* the frame's setup: buffers by size, the camera and the sun for this frame (v134): a system of its own (core.frame); its state (_linkDone, ambS, aspect, cam, csR, eye, fin, finT, g, oh, ow, pl, sunCol, sunEl, sunL, taaOn, zf, skyF) lives in the system and the engine's old names read and write through to it */
Predator.part('core.frame',{fields:["_linkDone", "ambS", "aspect", "cam", "csR", "eye", "fin", "finT", "g", "oh", "ow", "pl", "sunCol", "sunEl", "sunL", "taaOn", "zf", "skyF"],methods:{
  /* ---------- rendering ---------- */
  sized(w,h){ if(this.ow===w&&this.oh===h) return; this.G.dispose(); this.g=FXR.gbuffer(w,h,[{fmt:FULL,filter:GE_F32LIN||FULL===HALF?gl.LINEAR:gl.NEAREST},...(typeof Deferred!=='undefined'?Deferred.formats():[])]); if(this.g.T.length>1){ gl.bindFramebuffer(gl.FRAMEBUFFER,this.g.fb); gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.NONE,gl.NONE]); }   /* a 32-bit float texture cannot be smoothed on GPUs without OES_texture_float_linear (many phones): read with smoothing it comes back black, so there it is read point by point */ this.skyF=fbo(w,h); this.finT=fbo(w,h);
    const fb=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,fb); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,this.finT.tex,0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,this.g.db); gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    this.fin={fb,w,h,tex:this.finT.tex}; this.pl=FXR.refl.planar(Math.max(8,w>>1),Math.max(8,h>>1)); this.G.plOK=false; this.ow=w; this.oh=h; },
  dispose(){ this.csR=null; for(const k of ['g','skyF','finT','pl']) if(this.G[k]){ this.G[k].dispose(); this.G[k]=null; } if(this.fin){ gl.deleteFramebuffer(this.fin.fb); this.fin=null; } this.ow=0; },
  /* the frame: sizes, sun and sky colours, camera, projection, the director (core) */
  frameSetup(X){ const {out}=X; let {P}=X; this.G.pm0(); if(!this._linkDone&&this.G.veg&&this.G.veg.ch){ this._linkDone=true; GE._fromLink(); }   /* a scene link (#game_engine&ge=...) is applied once the world is up */ { const v=GE_VIEWS.indexOf(P.view); this.taaOn=P.taa!==false&&(v===0||v===7); }   /* temporal anti-aliasing only in the finished views */ if(!this.G.H) this.G.build(P); P=this.G.playView(P); P=this.G.sysView(P);   /* switched-off systems read as off (pe_switches.js) */ const N=GE_N, D=Math.PI/180, rsc=(this.G.pf&&this.G.pf.rs)||1, w=Math.max(64,Math.round(out.w*rsc)), h=Math.max(64,Math.round(out.h*rsc)), RF=FXR.refl, mix3=(a,b,k)=>a.map((v,i)=>v+(b[i]-v)*k); this.G.sized(w,h);
    /* sun, moon and sky colours from the time of day */
    const C=csCelestial(P.hour), sunUp=C.sunEl>-.06, sunEl=this.sunEl=C.sunEl, L=sunUp?C.sun:C.moon, se=Math.sin(C.sunEl), day=geSS(-.1,.3,se), dusk=clamp(1-Math.abs(se-.06)*5,0,1)*(sunUp?1:.3);
    const sunC=sunUp?mix3([1,.42,.18],[1,.96,.9],geSS(0,.35,se)).map(v=>v*2.7*geSS(-.03,.12,se)):[.1,.12,.2]; this.sunCol=sunC;
    const skyK=this.G.skyTints(P), skyT=mix3([.002,.004,.012],[.1,.24,.62],day).map((v,i)=>v*skyK[0][i]), skyH=mix3(mix3([.018,.022,.045],[.55,.68,.88],day),[.95,.5,.28],dusk*.75).map((v,i)=>v*skyK[1][i]),   /* the sky's colour controls tint the top and the horizon (and so the sky light and the fog) */ gnd=mix3([.01,.01,.012],[.1,.1,.09],day), cloud=mix3(mix3([.03,.035,.06],[1.1,1.1,1.15],day),[1,.6,.45],dusk*.7);
    const ambS=mix3(skyT,skyH,.4).map(v=>v*1.1+.004), ambG=gnd.map(v=>v*1.6+.002), fogC=mix3(skyH,skyT,.2); this.ambS=ambS;
    /* camera */
    const kP=geSS(600,4000,P.camDist)*(1-geSS(40000,90000,P.camDist)), a=P.orbit+this.G.ot, el=Math.max(P.pitch,P.pitch+(72-P.pitch)*kP)*D,   /* between ground and globe the camera is held looking down, so the hand-over at the horizon is not in view */ ta=[P.tx,Math.max(this.G.hAt(P.tx,P.tz),this.G.sea>-1e3?0:-1e4)+2,P.tz]; let eye=[ta[0]+Math.sin(a)*Math.cos(el)*P.camDist,ta[1]+Math.sin(el)*P.camDist,ta[2]+Math.cos(a)*Math.cos(el)*P.camDist];
    const gh=Math.max(this.G.hAt(eye[0],eye[2]),this.G.sea>-1e3?0:-1e4)+2.5; if(eye[1]<gh) eye[1]=gh; this.G.playCam(P,eye,ta);
    const fov=(typeof Lens!=='undefined'?Lens.fov(P):P.fov)*D, aspect=w/h, zoom=1/Math.tan(fov/2), PN=this.G.planetCam(P,eye,ta,a,el);   /* the same camera placed on the planet; null when the world is flat */
    let V, cam; if(PN){ V=M4.look(PN.eyeB,PN.taB,PN.upB); eye=PN.eye; cam=PN.cam; }   /* from here on eye and cam are in map coordinates (shading, culling, shadows); the view matrix is on the planet */
    else { V=M4.look(eye,ta,this.G.camUp||[0,1,0]); cam=this.G.camUp?(()=>{ const f=V3.nrm(V3.sub(ta,eye)), r=V3.nrm(V3.crs(f,this.G.camUp)); return {ro:eye,f,r,u:V3.crs(r,f)}; })():camBasis(eye,ta); }
    const alt=PN?PN.alt:0, Rp=PN?PN.R:0, volK=PN?1-geSS(Math.min(6000,.06*Rp),Math.min(15000,.15*Rp),alt):1, AT=PN?this.G.atmoParams(P):null, atmK=PN?geSS(.7*AT.HR,3*AT.HR,alt):0, geoOn=!PN||PN.dist0<Math.max(30000,this.G.S*25), geoK=!PN?1:!geoOn?0:PN.dist0<8000?1:.5;   /* geoK: 1 = the island's geometry covers it, .5 = drawn but small (the planet pass paints a copy under it), 0 = painted only */   /* high up: the cloud engine hands over to the planet's cloud layer, the sky to space, the island's geometry to its painted copy */
    const agl0=eye[1]-Math.max(this.G.hAt(eye[0],eye[2]),this.G.baseWater?0:-1e4), zn=this.G.zNear||clamp(Math.min(agl0,P.camDist)*.06,.3,30),   /* rigs on the car ask for a closer near plane */ zf=Math.max((P.sky===GE_SKY[0]&&CloudSurf.ok)?Math.min(250000,5.6/(Math.max(P.fog,.12)*.0012)+4000):250000,PN&&geoOn?PN.dist0+this.G.S*2:0),   /* far enough to hold the whole island however far back the camera is (otherwise it is clipped away) */ Pm=this.G.taaJitter(M4.persp(fov,aspect,zn,zf),w,h), VP=M4.mul(Pm,V); this.cam=cam; this.eye=eye; this.zf=zoom; this.aspect=aspect; this.sunL=L; const F=this.G.director(P,eye,cam); F.draws=0;
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
    Object.assign(X,{P,N,D,w,h,RF,sunUp,L,sunC,skyT,skyH,gnd,cloud,ambS,ambG,fogC,eye,fov,aspect,zoom,PN,V,cam,alt,Rp,volK,atmK,geoOn,geoK,agl0,Pm,VP,F}); }
}});

/* Predator Engine · vegetation · from ge_render.js (split by system in v99) */
Object.assign(GameEngine,{
  /* pass 'culling, sea sim' (vegetation) */
  passCull(X){ const {P,N,D,L,eye,fov,aspect,PN,cam,geoOn,VP,F,wk}=X; /* cascaded shadow maps: terrain + plants */
    const NC=Math.round(P.cascades), csm=FXR.cascades({eye,cam,fov,aspect,near:1,far:P.shadowFar,count:NC,sunL:L,res:1024}), stride=Math.max(P.meshRes==='Half (128)'?2:1,F.stride), M=Math.floor((N-1)/stride), nV=M*M*6, view=GE_VIEWS.indexOf(P.view), fin=view===0||view===7;
    const G0=()=>({uT:this.T,uW:this.W.read,uN:{i:N},uS:this.S,uFar:PN?(this.uw&&this.uw.under?3:1):500,uTime:this.time,uWaveH:P.waveH*wk,uWaveL:P.waveL,uWind:P.wind*D,uWindK:wk,uShoreF:P.shoreFoam});
    const plants=(depth,U2,refl)=>{ if(!P.plants) return; const prog=depth?this.p.pDepth:this.p.plant; geUse(prog,U2); const u=prog.u;
      for(const s of this.veg.sets){ if((depth&&!s.shadow)||(refl&&!s.refl)) continue; for(const va of s.vars) for(const li of depth?[2]:[0,1]){ const n=va.bk[li].n; if(!n) continue; gl.uniform1f(u.uWindK,li===0?wk:0);   /* only the near mesh sways */ for(const pt of refl&&li===0&&va.drawM&&P.mirrorLod!==false?va.drawM:va.draw[li]){ gl.uniform1i(u.uMode,pt.mode); if(pt.tex){ gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D,pt.tex); gl.uniform1i(u.uTex,15); }
            if(pt.mode===1&&!depth&&F.cull){ gl.enable(gl.CULL_FACE); gl.cullFace(refl?gl.FRONT:gl.BACK); } else gl.disable(gl.CULL_FACE);
            gl.bindVertexArray(pt.vao); gl.drawElementsInstanced(gl.TRIANGLES,pt.count,gl.UNSIGNED_INT,0,n); F.draws++; } } }
      if(!depth){ const sp=this.p.pSprite; let on=false; for(const s of this.veg.sets) for(const va of s.vars){ const n=va.bk[3]?va.bk[3].n:0; if(!n||!va.spr) continue; if(!on){ geUse(sp,U2); on=true; gl.disable(gl.CULL_FACE); }
          gl.uniform2f(sp.u.uSpr,va.spr.r,va.spr.h); gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D,va.spr.tex); gl.uniform1i(sp.u.uTex,15); gl.bindVertexArray(va.draw[3][0].vao); gl.drawElementsInstanced(gl.TRIANGLES,6,gl.UNSIGNED_INT,0,n); F.draws++; } }
      gl.disable(gl.CULL_FACE); gl.bindVertexArray(quadVAO); gl.activeTexture(gl.TEXTURE0); };
    const visM=this.bucketsVis(FXR.planes(VP),0);   /* which of the 256 ground buckets the camera can see: terrain, water and plants all use it */
    if(geoOn) this.vegCull(P,eye,VP,F);
    this.curP=P; this.wStride=P.meshRes==='Half (128)'?2:1;   /* the water keeps its full mesh: the director's coarser mesh is for the land only */ this.oceanStep(P,Math.min(this.lastDt||.016,.1)); { const Y=this.ply, c=Y&&Y.on?Y.pos:eye; this.seaProbe(P,c[0],c[2]); }   /* the FFT sea's heights round the player, for the physics */ const SU=this.spotU(P);   /* the FFT ocean's cascades for this frame (nothing when the analytic sea is on) */
    this.pm('culling, sea sim');
    Object.assign(X,{NC,csm,stride,view,fin,G0,plants,visM,SU}); }
});

/* Per-cascade culling of the plants' shadow set (trees and bushes). Each sun cascade used to draw every shadow-casting plant in shadow range, so a tree near the camera
   was drawn three times. Now each cascade gets only the plants inside its own box (sideways: the four side planes; along the light every caster is kept, so a tree
   between the sun and the box still casts into it). The full list stays on the CPU; the GPU buffer holds the current cascade's share. pl = null puts the full list
   back (the spot light's shadow uses it). Setting shadowCull. */
function geVegShadowCull(G,pl){ const V=G.veg; if(!V||!V.sets) return 0; let kept=0;
  for(const s of V.sets){ if(!s.shadow) continue; for(const va of s.vars){ const b=va.bk[2]; if(!b||!b.arr) continue; if(b.nAll===undefined||b.fresh!==V.cullN) { b.nAll=b.n; b.fresh=V.cullN; }
      const n=b.nAll; if(!n) continue; let out=b.arr, m=n;
      if(pl){ const C=va.shC&&va.shC.length>=b.arr.length?va.shC:(va.shC=new Float32Array(b.arr.length)), A=b.arr; m=0;
        for(let i=0;i<n;i++){ const o=i*8, x=A[o], y=A[o+1], z=A[o+2], H=Math.max(2,A[o+4]*(va.h||8)), r=Math.max(2,H*.6); let inside=true;   /* the tree's box: its height up, 0.6 of it sideways */
          for(let k=0;k<4;k++){ const p=pl[k], px=p[0]>0?x+r:x-r, py=p[1]>0?y+H:y-1, pz=p[2]>0?z+r:z-r; if(p[0]*px+p[1]*py+p[2]*pz+p[3]<0){ inside=false; break; } }
          if(inside){ C.set(A.subarray(o,o+8),m*8); m++; } } out=C; }
      gl.bindBuffer(gl.ARRAY_BUFFER,va.ib[2]); if(m) gl.bufferSubData(gl.ARRAY_BUFFER,0,out,0,m*8); b.n=m; kept+=m; } }
  return kept; }

/* v144: how strongly backlit leaves glow (setting leafGlow) */
Predator.uniforms('vegetation',2,function(X){ return {uLeafT:X.P.plants?(X.P.leafGlow??.8):0,uPSpec:X.P.plantSpec??.6}; });

/* Predator Engine · decals · from ge_render.js (split by system in v99) */
Object.assign(GameEngine,{
  /* pass 'footprints' (decals) */
  passFootprints(X){ const {P}=X; this.prTick(P,Math.min(this.lastDt||.016,.1)); this.pm('footprints'); }
});

/* Predator Engine · lighting · from ge_render.js (split by system in v99) */
Object.assign(GameEngine,{
  /* pass 'sun shadow cascades' (lighting) */
  passShadows(X){ const {P,N,D,geoOn,F,wk,NC,csm,G0,plants,SU}=X; /* footprints: this frame's prints and their settling (ge_prints.js) */
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.atlas.fb); gl.viewport(0,0,2048,2048); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.enable(gl.SCISSOR_TEST); if(!this.shC) this.shC=[]; F.shDrawn=0; F.spSh=0;
    /* when a cascade is redrawn (setting shadowPolicy): the nearest one every frame, so the trees close by sway in the wind; the far ones stay baked until the sun
       moves or the camera has gone a fifth of their reach from where they were drawn; while the camera moves fast (riding the car) even the nearest one stays baked,
       until it too would no longer cover the view. Off: the performance director's fixed intervals, as before. */
    const pol=P.shadowPolicy!==false, eye=X.eye||[0,0,0], Ls=X.L||[0,1,0], SS=this.shS||(this.shS=[]), le=this.shEye||eye, dtF=Math.max(this.lastDt||.016,.004);
    const spd=Math.hypot(eye[0]-le[0],eye[1]-le[1],eye[2]-le[2])/dtF; this.shEye=eye.slice(); this.shSpd=spd; const fast=spd>(P.shadowFastV??20);
    for(let i=0;i<NC&&geoOn;i++){ const iv=F.shInt[i];
      if(pol&&this.shC[i]&&SS[i]){ const s=SS[i], moved=Math.hypot(eye[0]-s.e[0],eye[1]-s.e[1],eye[2]-s.e[2]), reach=(csm.splits[i]||200)*.2, sunMoved=1-(Ls[0]*s.L[0]+Ls[1]*s.L[1]+Ls[2]*s.L[2])>2e-6;
        const must=moved>reach||sunMoved||(F.shForce&&F.shForce>0); if(!must&&!(i===0&&!fast)) { F.shBaked=(F.shBaked||0)+1; continue; } }
      else if(this.shC[i]&&iv>1&&(this.frameN+i)%iv!==0) continue;   /* cached cascade: keep the matrix it was drawn with */
      SS[i]={e:eye.slice(),L:[Ls[0],Ls[1],Ls[2]]};
      this.shC[i]=csm.mats[i]; this.atlas.tile(i); gl.scissor((i%2)*1024,(i>>1)*1024,1024,1024); gl.clear(gl.DEPTH_BUFFER_BIT); const ss=F.stride>=2?4:2, M2=Math.floor((N-1)/ss);
      geUse(this.p.tDepth,{...G0(),uVP:csm.mats[i],uStride:{i:ss},uBendR:0,uBL:{u4:ZBL}}); gl.bindVertexArray(emptyVAO); { const spl=FXR.planes(csm.mats[i]); this.gridDraw(ss,this.bucketsVis(spl,1)); if(P.shadowCull!==false) F.shPl=(F.shPl||0)+geVegShadowCull(GameEngine,spl); plants(true,{uVP:csm.mats[i],uTime:this.time,uWindK:wk,uWind:P.wind*D},false); this.objDraw(true,{uVP:csm.mats[i]},spl); this.propsDraw(P,{uVP:csm.mats[i]},true); this.vehDraw(P,{uVP:csm.mats[i]},true,i); if(typeof Boat!=='undefined') Boat.draw(this,P,{uVP:csm.mats[i]},true,i); } F.shDrawn++; }
    /* the spot light's shadow: a perspective depth map from the light, in the atlas's fourth tile (free while the sun uses three cascades or fewer). Casters: the plants' shadow set
       and the objects (the ground only receives: it hardly ever stands between a hand-held light and what it lights, and it was half the cost). Kept for a frame when nothing has moved and the camera is still. */
    if(P.shadowCull!==false&&F.shDrawn) geVegShadowCull(GameEngine,null);   /* the full shadow set back for the spot light and the next frame */
    let SM=null; if(SU.uSpP[3]>0&&P.spotShadow!==false&&NC<4&&geoOn){ const p=SU.uSpP, d=SU.uSpD, ang=Math.acos(d[3]), far=Math.min(90,(P.spotRange??45)*1.4), sig=[p[0],p[1],p[2],d[0],d[1],d[2]].map(v=>v.toFixed(3)).join();
      SM=M4.mul(M4.persp(Math.min(2.6,ang*2+.12),1,.12,far),M4.look([p[0],p[1],p[2]],[p[0]+d[0],p[1]+d[1],p[2]+d[2]],Math.abs(d[1])>.97?[1,0,0]:[0,1,0]));
      if(sig!==this.spSig||!F.still||this.frameN%2===0||(this.balls&&this.balls.length)){ this.spSig=sig; this.atlas.tile(3); gl.scissor(1024,1024,1024,1024); gl.clear(gl.DEPTH_BUFFER_BIT); const spl=FXR.planes(SM);
        plants(true,{uVP:SM,uTime:this.time,uWindK:wk,uWind:P.wind*D},false); this.objDraw(true,{uVP:SM},spl); F.spSh=1; } } this.spOn=!!SM;
    gl.disable(gl.SCISSOR_TEST); this.shDirty=false; this.pm('sun shadow cascades');
    Object.assign(X,{SM}); },
  /* pass 'light shafts, spot beam' (lighting) */
  passShafts(X){ const {P,w,h,eye,aspect,zoom,cam,geoK,fin,U}=X; if(fin){ if(geoK===1) this.lightsDraw(P,U,eye,cam,zoom,aspect,w,h);   /* light shafts and the spot light's beam */
      this.pm('light shafts, spot beam'); } }
});

/* the sun's shadow cascades and the spot light's shadow in the shared uniforms (stage 2) */
const GE_ID4=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
Predator.uniforms('lighting',2,function(X){ const {P,SM,csm,NC}=X, ID4=GE_ID4; return {uSpM:SM||ID4,uSpSh:SM?1:0,...FXR.csmU(this.atlas,{mats:this.shC,splits:csm.splits},NC,P.pcf,ID4)}; });

/* v146: one bounce of sunlight off the ground (setting groundBounce; 0 = off) */
Predator.uniforms('lighting',2,function(X){ return {uGI:X.P.groundBounce??1}; });

/* Predator Engine · water · from ge_render.js (split by system in v99) */
Predator.part('water',{fields:["plOK"],methods:{
  /* pass 'water reflection (planar)' (water) */
  passPlanar(X){ const {P,RF,eye,V,geoOn,Pm,F,fin,U,world}=X; /* planar reflection of the land on the sea: the world through a camera mirrored at sea level, clipped at the surface */
    const usePl=fin&&P.planar&&this.baseWater&&F.planar&&geoOn&&!(typeof OcSurf!=='undefined'&&OcSurf.active(P));   /* the ocean surface traces its own reflections */
    if(usePl&&!(this.plOK&&!F.moving&&(this.G.frameN&1))){ this.plOK=true; const n=[0,1,0], Rm=RF.mirror(n,0), VR=M4.mul(V,Rm), PV=RF.oblique(Pm,RF.planeView(VR,n,[0,.02,0])); target(this.G.pl); gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      world({...U,uVP:M4.mul(PV,VR),uEye:RF.mirrorPoint(eye,n,0),uClip:{i:1},uClipY:.03,uBrush:[0,0,1,0],uPrH:[0,0,0,0],uPom:0},true); }
    this.G.pm('water reflection (planar)');
    Object.assign(X,{usePl}); },
  /* pass 'water, effect object' (water) */
  passWater(X){ const {P,w,h,RF,zoom,cam,geoOn,VP,fin,visM,U,usePl,g}=X; /* water: one mesh for sea, lakes, rivers and falls, drawn over a copy of the scene it refracts */
    gl.disable(gl.DEPTH_TEST); const ocOn=typeof OcSurf!=='undefined'&&geoOn&&OcSurf.active(P);   /* the FFT ocean: one camera-following sea surface (water/ocean_surface.js) */
    if(fin&&ocOn&&geoOn) OcSurf.bed(this.G,X);   /* the sea bed past the map, into the scene the water refracts */
    if(fin){ pass(PP.blit,{uSrc:g.T[0]},this.G.fin); if(geoOn){ gl.enable(gl.DEPTH_TEST);
      geUse(this.G.p.water,{...U,uWShaft:P.waterShafts===false||P.onShafts===false?0:1,uScene:g.T[0],uPl:{tex:this.G.pl.tex},uPlanar:usePl?1:0,uOcOn:ocOn?1:0,uRes:[w,h],uRefD:V3.nrm([cam.f[0]*zoom+cam.u[0]*.7,cam.f[1]*zoom+cam.u[1]*.7,cam.f[2]*zoom+cam.u[2]*.7]),uWCol:hex2lin(P.waterCol),uAbs:P.absorb,uFoamI:P.foam,uFoamV:P.foamSpeed,uRefr:P.refract,uStride:{i:this.G.wStride},uBL:{u4:ZBL},uFallM:{tex:this.fallMT&&P.falls!==false?this.fallMT:RF.dummy2D().tex}}); RF.bindCube(this.G.p.water,'uSkyCube',this.G.sky.tex,12);   /* uFallM: the waterfall cells (ge_falls.js) */
      target(this.G.fin); gl.bindVertexArray(emptyVAO); if(P.onWater!==false) this.G.gridDraw(this.G.wStride,visM,true); if(ocOn){ OcSurf.draw(this.G,X); target(this.G.fin); gl.enable(gl.DEPTH_TEST); } gl.bindVertexArray(quadVAO); if(P.onEffect!==false) this.G.orbDraw(P,U); this.G.wxDraw(P,U,VP); } gl.disable(gl.DEPTH_TEST); this.G.pm('water, effect object'); } }
}});

/* Predator Engine · planet · from ge_render.js (split by system in v99) */
Object.assign(GameEngine,{
  /* pass 'planet, misc' (planet) */
  passPlanet(X){ const {P,zoom,PN,cam,alt,volK,atmK,geoK,csR,ck,wk,U,usePl}=X; /* main pass: sky, terrain, plants → colour + view distance, with depth */
    const g=this.g; gl.disable(gl.DEPTH_TEST);
    if(PN){ target(g); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); if(P.onPlanet===false){ gl.clearColor(0,0,0,6e4); gl.clear(gl.COLOR_BUFFER_BIT); } else this.planetDraw(P,U,{...PN,volK:csR?volK:0,clFar:Math.max(6000,4*alt),geo:geoK,shellH:2200/ck,bandK:geSS(300,1500,alt),atmK,usePl,wk,refD:V3.nrm([cam.f[0]*zoom+cam.u[0]*.7,cam.f[1]*zoom+cam.u[1]*.7,cam.f[2]*zoom+cam.u[2]*.7])},g); }
        this.pm('planet, misc');
    Object.assign(X,{g}); },
  /* pass 'atmosphere' (planet) */
  passAtmosphere(X){ const {P,aspect,zoom,PN,atmK,fin,g}=X; let scT=this.fin; if(fin){ if(PN&&atmK>.001) scT=this.atmoDraw(P,{...PN,atmK,zoom,aspect},this.fin,g);   /* the air, over everything */
      this.pm('atmosphere'); }
    Object.assign(X,{scT}); }
});

/* Predator Engine · gui · from ge_render.js (split by system in v99) */
/* the read-out after the passes (v132): a part of the gui system; its own state (stat, statT, planetInfo) lives in the system, everything else is reached through the engine (this.G) */
Predator.part('gui',{fields:["stat", "statT", "planetInfo"],methods:{
  /* after the passes: the read-out (gui) */
  frameEnd(X){ const {P,PN,alt,volK,geoOn,F,skyMode,NC}=X; this.G.pmEnd(); if(PE_DEBUG&&(this.G.time-(this.statT??-9)>.25||(this.G.prof&&this.G.prof.on))){ this.statT=this.G.time;   /* the read-out text: only with the debug switch on, rebuilt four times a second, not every frame */
    const vc=this.G.veg.cnt; this.planetInfo=PN?`planet ${P.planetR} km, camera ${alt<2000?Math.round(alt)+' m':(alt/1000).toFixed(1)+' km'} up${geoOn?'':', island painted (too far for its geometry)'}${volK<1&&volK>0?', clouds handing over':''}`:''; this.stat=`water: ${this.G.state} \u00b7 ${this.G.simPasses} sim passes/frame \u00b7 ${this.G.veg.queue.length?'growing plants '+(this.G.veg.total-this.G.veg.queue.length)+'/'+this.G.veg.total:(vc[0]+vc[1])+' trees, '+vc[2]+' bushes, '+vc[3]+' sea plants, '+vc[4]+' grass clumps'} · ${NC} cascades · ${skyMode===0?'volumetric clouds':'skybox'}`; if(GE_WX[P.weather]) this.stat+=' || weather '+P.weather+' \u00b7 '+(this.G.wxN||0)+' particles'; if(this.G.prof&&this.G.prof.res) this.stat+=' || pass times (ms, '+this.G.prof.n+' frames): '+this.G.prof.res; if(P.perfHud&&F.st){ const t=F.st, w=F.why; this.stat+=` || perf ${P.perf.split(' ')[0]} ${Math.round(F.fps)} fps \u00b7 tier ${this.G.tierNow||'?'} \u00b7 frustum ${F.frustum?'on':'off'} \u00b7 occlusion ${w.occl||(F.occl?'on':'off')} \u00b7 depth pre-pass ${w.pre||(F.prepass?'on':'off')} \u00b7 sea mirror ${F.planar?'on':'off'} \u00b7 terrain mesh ${this.G.lvOn?'by detail level, '+Math.round((this.G.tTris||0)/1000)+'k triangles':'1/'+F.stride} \u00b7 ground parallax ${this.G.pomOn?'occlusion':'offset'}${this.G.nzOn?', noise texture':''} \u00b7 shadows ${F.shDrawn}/${NC} redrawn${this.G.spOn?(F.spSh?' + spot light':' + spot light (kept)'):''} \u00b7 clouds ${F.csSkip?'reused':'drawn'} \u00b7 detail ${Math.round(F.bias*100)}% | chunks ${t.chVis} seen, ${t.chFr} outside view, ${t.chOcc} hidden | plants ${t.near} near, ${t.far} far, ${t.spr||0} sprites, ${t.culled} skipped, ${F.draws} draws`; } } },
  hud(){ return this.stat||''; }
}});

/* Predator Engine · renderer · from ge_render.js (split by system in v99) */
RenderLab.name='Render Lab (city sandbox)'; CATEGORIES['Light & Shadow'].push('renderlab');
CREDITS[0][1].push(['Game Engine erosion and relief maps','The order of work (erode, then measure wear, deposit, flow and occlusion and paint rock, scree and soil from those maps) follows Terrabanana by xikhar. No code or textures of it are used: the rain erosion is our own version of Hans Beyer\u2019s particle method, with talus slides and D8 flow.','https://github.com/xikhar/terrabanana','Game Engine']);
CREDITS[0][1].push(['Game Engine plants and textures','Trees, bushes, grass and sea plants are grown by DynamicPlants; terrain textures come from the Parallax Texture Generator material library. Both by dstewart3919, bundled unchanged.','https://github.com/dstewart3919/dstewart3919.github.io','Game Engine']);
CREDITS[0][1].push(['Game Engine','Terrain editor built from FX Lab parts: Cloud Surfing sky (Aurélien / Lumaris, MIT), FXR cascaded shadows and planar reflection. Water: shallow-water "virtual pipes" simulation after Mei, Decaudin and Hu, "Fast Hydraulic Erosion Simulation and Visualization on GPU" (2007), written for FX Lab; flow-map shading after Valve (Vlachos, 2010).','https://inria.hal.science/inria-00402079/document','Game Engine']);
/* Predator Engine · materials · from ge_render.js (split by system in v99) */
/* materials' background job: make the next ground texture (and, when none is left, pack them) */
Predator.job('materials','ground textures',function(P){ return this.texStep(P); },10);
/* Predator Engine · renderer · from ge_render.js (split by system in v99) */
GE_PASSES.forEach((p,i)=>Predator.pass({...p,at:(i+1)*10}));
/* Predator Engine · materials · from ge_render.js (split by system in v99) */
Predator.busyIf('materials',function(P){ const X=this.tx; return X&&X.queue&&X.queue.length?'textures ('+X.queue.length+' left)':X&&X.busy?'compressing textures':null; });
/* Predator Engine · tiers · from ge_render.js (split by system in v99) */
Predator.freshIf('tiers',function(){ this.pf=null; this.tsc=null; });
/* Predator Engine · gui · from ge_render.js (split by system in v99) */
   /* the director's and the texture-size step's running state */
Predator.freshIf('gui',function(){ this.statT=-9; });
/* Predator Engine · renderer · from ge_render.js (split by system in v99) */
GameEngine.rayFade=true;   /* the page's light rays: short dense steps, and none once the sun is well outside the frame (see PP.rays) */

/* GAME ENGINE — planet: the world on a sphere, the sea to the horizon, and the view from space.
   ---------------------------------------------------------------------
   MODEL   The engine's world (terrain, water, plants, physics) stays a flat map. The map is a chart of a planet: a point at ground distance s from the island's centre sits on a
           sphere of radius R at arc distance s from the point where the map touches it (azimuthal-equidistant). Vertex shaders bend positions onto the sphere (GE_BEND);
           everything else (shadows, shading, map lookups, physics) keeps working in map coordinates.
   SEA     Beyond the island's square there is no mesh. One full-screen pass finds, per pixel, where the view ray meets the sea sphere and shades it there with the same waves,
           colours and haze as the island's own water. Nothing is stretched, at any distance: this replaces the old skirt of long triangles.
   PLANET  The same pass draws the rest of the planet: continents and their climates from a cube map baked once, two cloud layers that drift with the winds of their latitude
           and change shape (from a second cube map), sunlight reddened by the air it came through. A scattering pass adds the atmosphere (blue limb, red terminator, haze),
           stars, a galaxy and the sun's disc once the camera is high enough to need them. The island itself is painted from the baked ground texture when the camera is too far for its geometry to matter; closer in,
           the real geometry is drawn over it. So the whole planet is one lookup per pixel far away and full detail near the island.
   LIMIT   Only the island's square has real geometry, plants and simulated water. Other land is colour and shading on the sphere.
   ===================================================================== */
const GPL={
  /* map coordinates (x, height, z) -> position on the planet */
  bend(p,R){ const s=Math.hypot(p[0],p[2]); if(!R||s<1e-9) return [p[0],p[1],p[2]]; const th=s/R, hf=Math.sin(th/2), k=(R+p[1])*Math.sin(th)/s; return [p[0]*k,p[1]*Math.cos(th)-2*R*hf*hf,p[2]*k]; },
  /* position on the planet -> map coordinates */
  unbend(q,R){ const y=q[1]+R, hz=Math.hypot(q[0],q[2]), r=Math.hypot(hz,y), s=Math.atan2(hz,y)*R, k=hz>1e-9?s/hz:1; return [q[0]*k,r-R,q[2]*k]; },
  /* a direction given in the map's frame at map point q -> the planet's frame (sg = -1: the other way) */
  rot(q,v,R,sg=1){ const s=Math.hypot(q[0],q[2]); if(!R||s<1e-9) return [v[0],v[1],v[2]]; const th=sg*s/R, c=Math.cos(th), sn=Math.sin(th), dx=q[0]/s, dz=q[2]/s, a=v[0]*dx+v[2]*dz, b=v[1], a2=a*c+b*sn, b2=-a*sn+b*c; return [v[0]+(a2-a)*dx,b2,v[2]+(a2-a)*dz]; },
  rotInv(q,v,R){ return GPL.rot(q,v,R,-1); }
};
class PlanetSystem extends PESystem { static key='planet'; static needs=[];
  constructor(){ super('planet',{label:'Planet and space',file:'planet/ge_planet.js',groups:['Planet']}); this.res=null; this.pcam=null; this.bendR=null; }
  isOn(P){ return P.planet!==false&&P.onPlanet!==false; }
  /* the engine's old names go on working: they read and call through to this system */
  init(R){ this.R=R; this.G=R.engine; Predator.expose(this.G,this,{"pcam": "pcam", "bendR": "bendR", "pn": "res"},{"planetCam": "cam", "planetInit": "build", "atmoParams": "atmoParams", "planetBake": "bake", "planetDraw": "draw", "atmoDraw": "atmoDraw"}); }
  /* The frame's camera placed on the planet. Player and fly cameras are bent like everything else; the orbit camera circles its target in straight lines, and as it pulls
     back past about half a radius it turns to look at the planet's centre, so the whole globe comes into view. Returns null when the world is flat. */
  cam(P,eye,ta,a,el){ if(!P.planet){ if(this.bendR){ this.bendR=0; this.G.bkDirty=true; this.G.obSig=''; } this.pcam=null; return null; }
    const R=P.planetR*1000; if(R!==this.bendR){ this.bendR=R; this.G.bkDirty=true; this.G.obSig=''; }
    const Y=this.G.ply, free=(Y&&(Y.on||Y.fly))||this.G.rigFree; let eyeB, taB, upB;   /* rigFree: a car camera rig places the eye (ge_cams.js) */
    if(free){ eyeB=GPL.bend(eye,R); taB=GPL.bend(ta,R); upB=GPL.rot(eye,this.G.camUp||[0,1,0],R); }
    else { const tf=[P.tx,Math.max(this.G.hAt(P.tx,P.tz),this.G.baseWater?0:-1e4)+2+(P.ty||0),P.tz], T=GPL.bend(tf,R), d=P.camDist, ob=GPL.rot(tf,[Math.sin(a)*Math.cos(el)*d,Math.sin(el)*d,Math.cos(a)*Math.cos(el)*d],R); eyeB=[T[0]+ob[0],T[1]+ob[1],T[2]+ob[2]];
      const eF=GPL.unbend(eyeB,R), g=Math.max(this.G.hAt(eF[0],eF[2]),this.G.baseWater?0:-1e4)+2.5; if(eF[1]<g){ eF[1]=g; eyeB=GPL.bend(eF,R); }
      const k=geSS(.4*R,2.5*R,d); taB=[T[0]*(1-k),T[1]+(-R-T[1])*k,T[2]*(1-k)]; upB=GPL.rot(tf,[0,1,0],R);
      const f0=V3.nrm(V3.sub(taB,eyeB)); if(Math.abs(V3.dot(f0,upB))>.995) upB=GPL.rot(tf,[-Math.sin(a),0,-Math.cos(a)],R); }
    const f=V3.nrm(V3.sub(taB,eyeB)), r=V3.nrm(V3.crs(f,upB)), u=V3.crs(r,f), eF=GPL.unbend(eyeB,R);
    return this.pcam={R,eyeB,taB,upB,camB:{ro:eyeB,f,r,u},eye:eF,cam:{ro:eF,f:GPL.rotInv(eF,f,R),r:GPL.rotInv(eF,r,R),u:GPL.rotInv(eF,u,R)},alt:Math.max(eF[1],1),dist0:Math.hypot(eyeB[0],eyeB[1],eyeB[2])}; }

  build(){ if(this.res) return;
    const cube8=size=>{ const lv=Math.round(Math.log2(size))+1, tex=gl.createTexture(); gl.bindTexture(gl.TEXTURE_CUBE_MAP,tex); gl.texStorage2D(gl.TEXTURE_CUBE_MAP,lv,gl.RGBA8,size,size);
      gl.texParameteri(gl.TEXTURE_CUBE_MAP,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_CUBE_MAP,gl.TEXTURE_MAG_FILTER,gl.LINEAR); for(const k of ['TEXTURE_WRAP_S','TEXTURE_WRAP_T','TEXTURE_WRAP_R']) gl.texParameteri(gl.TEXTURE_CUBE_MAP,gl[k],gl.CLAMP_TO_EDGE);
      const faces=[0,1,2,3,4,5].map(i=>{ const fb=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,fb); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_CUBE_MAP_POSITIVE_X+i,tex,0); return {fb,w:size,h:size}; });
      gl.bindFramebuffer(gl.FRAMEBUFFER,null); return {tex,faces,size,mip(){ gl.bindTexture(gl.TEXTURE_CUBE_MAP,tex); gl.generateMipmap(gl.TEXTURE_CUBE_MAP); }}; };
    /* The planet's surface, baked once into a cube map: land colour by climate (colder toward the poles and with height, wet and dry regions) and, in alpha, how far each point
       stands above or below sea level. A second cube holds three cloud fields: two cumulus fields the clouds morph between (r, b) and stretched cirrus (g). Coverage is applied when read. */
    const gen=geProgram(GE_HEAD+`in vec2 vUv; out vec4 o; uniform vec3 uF,uR,uU,uIsl; uniform float uSeed,uNearR,uLandW,uMode;
      void main(){ vec3 d=normalize(uF+uR*(vUv.x*2.-1.)+uU*(vUv.y*2.-1.));
        if(uMode>.5){ vec3 q=d*5.5+uSeed*1.7, w=vec3(fbm(q*.6+1.3,3),fbm(q*.6+7.1,3),fbm(q*.6+4.4,3))/.875-.5; float lat=abs(d.y);
          float lb=.12*exp(-pow(lat/.16,2.))-.13*exp(-pow((lat-.42)/.13,2.))+.08*exp(-pow((lat-.78)/.17,2.));   /* wet tropics, dry subtropics, stormy higher latitudes */
          float cu=fbm(q+w*1.4,5)/.97+.22*fbm(q*4.+3.,2)/.75-.11+lb, cb=fbm(q*1.07+13.7+w*1.4,5)/.97+.22*fbm(q*4.3+9.,2)/.75-.11+lb, ci=fbm(vec3(d.x*4.,d.y*16.,d.z*4.)+uSeed+w*2.,4)/.94;
          o=vec4(cu,ci,cb,1.); return; }
        float cont=fbm(d*1.7+uSeed,5)/.97-.56+(fbm(d*6.+uSeed*2.,4)/.94-.5)*.09, near=exp(-pow(acos(clamp(dot(d,uIsl),-1.,1.))/uNearR,2.));
        cont=uLandW>.5?mix(cont,max(cont,.06),near):cont-.5*near;   /* the island's own square lies in open sea (or, for a land world, on a plain) */
        float lat=abs(d.y), elev=max(cont,0.)*4000., W=fbm(d*3.3+uSeed+11.,3)/.875, T=31.-52.*pow(lat,1.35)-elev*.0065+(fbm(d*9.+5.,2)/.75-.5)*5.;
        vec3 warm=mix(mix(vec3(.5,.38,.22),vec3(.3,.27,.12),smoothstep(.3,.42,W)),vec3(.035,.1,.03),smoothstep(.5,.62,W)), temp=mix(vec3(.16,.21,.07),vec3(.05,.11,.04),smoothstep(.4,.52,W));
        vec3 alb=mix(vec3(.75,.78,.82),vec3(.2,.19,.15),smoothstep(-8.,-3.,T)); alb=mix(alb,vec3(.045,.08,.045),smoothstep(0.,4.,T)); alb=mix(alb,temp,smoothstep(7.,11.,T)); alb=mix(alb,warm,smoothstep(17.,22.,T));
        alb=mix(alb,vec3(.24,.22,.2),smoothstep(.2,.3,cont)*smoothstep(-8.,-3.,T)); alb=mix(vec3(.55,.48,.33),alb,smoothstep(0.,.012,cont)); alb*=.82+.36*noise(d*70.);
        o=vec4(sqrt(clamp(alb,0.,1.)),clamp(cont+.5,0.,1.)); }`);
    /* Transmittance through the planet's air, baked into a small table: how much sunlight of each colour survives from a point at height h, looking at an angle mu above the
       horizon, out to space (0 where the ground is in the way). Read by the surface (reddened light at dawn and dusk), the clouds, and the scattering pass. */
    const lut=geProgram(GE_HEAD+`in vec2 vUv; out vec4 o; uniform vec4 uAtm; uniform vec3 uBR; uniform float uBM,uPR;
      void main(){ float Ht=uAtm.z, h=vUv.y*vUv.y*Ht, m=vUv.x*2.-1., mu=sign(m)*m*m, R=uPR, r=R+h, b=r*mu, cG=h*(h+2.*R);
        if(mu<0.&&b*b-cG>=0.){ o=vec4(0.,0.,0.,1.); return; }
        float cT=(h-Ht)*(2.*R+h+Ht), tT=-b+sqrt(max(b*b-cT,0.)), ds=tT/40., oR=0., oM=0.;
        for(int i=0;i<40;i++){ float t=(float(i)+.5)*ds, hh=sqrt(max(r*r+t*t+2.*r*t*mu,0.))-R; oR+=exp(-max(hh,0.)/uAtm.x); oM+=exp(-max(hh,0.)/uAtm.y); }
        o=vec4(exp(-(uBR*oR+uBM*1.11*oM)*ds),1.); }`);
    const ATM=`uniform sampler2D uTrans; uniform vec4 uAtm; uniform vec3 uSunSpace;
      vec3 transL(float h,float mu){ return texture(uTrans,vec2(.5+.5*sign(mu)*sqrt(abs(mu)),sqrt(clamp(h/uAtm.z,0.,1.)))).rgb; }
      float hash3(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }`;
    const prog=geProgram(GE_HEAD+`in vec2 vUv; layout(location=0) out vec4 o0; ${GE_COMMON} ${GE_WAVES} ${GE_SEASUN} ${ATM}
      uniform vec3 uRoB0,uFB,uRB,uUB,uWCol,uRefD; uniform float uUnder,uPR,uH,uClK,uClFar,uGeo,uMacOn,uShellH,uBandK,uAtmK,uPlanar,uWindK,uDrift,uCT,uCSpan,uOcR; uniform vec2 uRes;
      uniform samplerCube uSkyCube,uCubeA,uCubeB; uniform sampler2D uMac,uT,uW,uPlants,uPl; uniform mat4 uVP;
      /* a direction in the planet's frame -> the frame of the ground at the point whose up is n (so the sky, the sun and reflections are local to each place) */
      vec3 toLocal(vec3 v,vec3 n){ float sh=length(n.xz); if(sh<1e-7) return v; vec2 d=n.xz/sh; float a=dot(v.xz,d); vec2 t=v.xz-a*d; float a2=a*n.y-v.y*sh; return vec3(t.x+a2*d.x,a*sh+v.y*n.y,t.y+a2*d.y); }
      vec2 chartQ(vec3 n){ float sh=length(n.xz); return sh<1e-9?vec2(0.):n.xz/sh*(atan(sh,n.y)*uPR); }
      /* nearest hit of a ray with a sphere, from the camera's height above it (kept as a separate number, so a camera a metre above a 100 km sphere still works in 32-bit) */
      float hitS(vec3 oc,vec3 rd,float Rr,float h){ float b=dot(oc,rd), c=h*(h+2.*Rr), dc=b*b-c; if(dc<0.) return -1.; float sq=sqrt(dc); if(c>0.) return b>0.?-1.:c/(-b+sq); return -b+sq; }
      float fogOD(float d,float y0,float y1){ float od=uFog*d; if(uFogH>0.){ y0=max(y0,0.); y1=max(y1,0.); float dy=y1-y0; od*=abs(dy)>1.?uFogH*(exp(-y0/uFogH)-exp(-y1/uFogH))/dy:exp(-y0/uFogH); } return od; }
      vec3 planetP(vec3 n){ return vec3(n.x,n.y*.342-n.z*.94,n.y*.94+n.z*.342); }   /* the island sits at 20 degrees north */
      vec3 rotA(vec3 p,float a){ float c=cos(a), s=sin(a); return vec3(p.x*c-p.z*s,p.y,p.x*s+p.z*c); }
      /* Clouds that drift and change shape: two cloud fields take turns. Each slides along the wind of its latitude (trade winds, westerlies, polar easterlies) for half a cycle
         and then hands over to the other, so the clouds keep moving and morphing without ever being smeared out. x = cumulus cover, y = cirrus. */
      vec2 cloudS(vec3 n,float lod){ vec3 p=planetP(n); float al=abs(p.y), u=-.6+1.6*smoothstep(.3,.62,al)-1.25*smoothstep(.85,.97,al), f0=fract(uCT), f1=fract(uCT+.5), bl=abs(.5-f0)*2.;
        vec4 a=textureLod(uCubeB,rotA(p,uDrift+u*(f0-.5)*uCSpan),lod), b=textureLod(uCubeB,rotA(p,uDrift+u*(f1-.5)*uCSpan+.9),lod);
        float cu=.5+(mix(a.r,b.b,bl)-.5)*inversesqrt(bl*bl+(1.-bl)*(1.-bl)), ci=.5+(mix(a.g,b.g,bl)-.5)*inversesqrt(bl*bl+(1.-bl)*(1.-bl));   /* the blend keeps the fields' contrast, so cover does not breathe */
        if(lod<2.5) cu+=(noise(p*95.+uCT*.7)-.5)*.1*(1.-lod/2.5);   /* finer edges when seen close */
        float th=.63-uCSp.z*.33; return vec2(smoothstep(th,th+.1,cu),smoothstep(.56,.8,ci)*.8); }
      vec3 sunAt(float h,float mu,float rel){ return mix(uSunC*rel,uSunSpace*transL(h,mu),uAtmK); }
      vec3 ambAt(float mu,float rel,float up){ return mix(mix(uAmbG,uAmbS,up)*rel,vec3(.16,.22,.34)*(.12+.88*smoothstep(-.25,.2,mu))*.75+vec3(.003,.004,.008),uAtmK); }
      vec3 skyRefl(vec3 R){ vec3 c=textureLod(uSkyCube,R,0.).rgb; if(uSkyMode==0){
          if(uRefD.y>.05){ float a=dot(texture(uSkyF,vec2(.5,.85)).rgb,vec3(.3,.6,.1)), b=dot(textureLod(uSkyCube,uRefD,3.).rgb,vec3(.3,.6,.1)); c*=clamp((a+.02)/(b+.02),.5,1.8); }
          float z=dot(R,uCamF); if(z>.05){ vec2 uv=vec2(dot(R,uCR)/uAspect,dot(R,uCU))/z*uZoom*.5+.5, e=smoothstep(0.,.22,uv)*smoothstep(1.,.78,uv); c=mix(c,texture(uSkyF,clamp(uv,0.,1.)).rgb,e.x*e.y*uClK); } } return c; }
      /* open water, shaded as the island's own sea is: the same wave set, colour, sky reflection, sun glint and whitecaps, all fading with distance */
      vec3 ocean(vec2 q,vec3 V,vec3 Lc,float dist,vec3 sun,vec3 amb,float rel,float sh,float shallow,float deep){ vec3 nn=vec3(0.,1.,0.); float fade=1./(1.+dist*.006), cr=0.;
        if(dist<5000.){ vec2 g; geWave(q,uTime,g,cr); nn=normalize(vec3(-g.x*fade,1.,-g.y*fade)); }
        vec3 R=reflect(V,nn); R.y=abs(R.y)+.02; R=normalize(R); vec3 refl=mix(skyRefl(R)*mix(.25,1.,min(rel,1.)),amb*1.6+vec3(.01,.02,.04),uAtmK);
        if(uPlanar>.5&&dist<3000.){ vec4 pr=textureLod(uPl,gl_FragCoord.xy/uRes+nn.xz*.04*fade,0.); refl=mix(refl,pr.rgb,smoothstep(.15,.85,pr.a)); }
        float F=(.02+.98*pow(1.-max(dot(nn,-V),.06+.2*fade),5.))*.9; vec3 wc=mix(mix(uWCol,uWCol*.55,deep),uWCol*vec3(.7,1.7,1.5)+vec3(.01,.05,.05),shallow);
#ifdef GE_FFTSEA
        vec3 c=mix(wc*(sun*(.25+.75*sh)*max(Lc.y,0.)*.35+amb*.6)*uExp,refl,F)+geSeaSun(nn,V,q,Lc,sun)*uExp*sh*step(0.,Lc.y);   /* the FFT ocean's glitter, rougher with distance */
#else
        vec3 c=mix(wc*(sun*(.25+.75*sh)*max(Lc.y,0.)*.35+amb*.6)*uExp,refl,F)+sun*uExp*sh*pow(max(dot(R,Lc),0.),mix(40.,350.,fade))*mix(1.1,4.,fade)*step(0.,Lc.y);   /* far away the sea is rough: a broad sun glitter */
#endif
        if(dist<1000.){ float wk=min(uWindK,2.), gust=noise(vec3(q*.022+uTime*.03,5.))*.7+noise(vec3(q*.07-uTime*.04,8.))*.45, cap=smoothstep(.76-.16*min(wk,1.6),.97,cr*(.55+.6*gust))*wk*1.2/(1.+dist*.0012)*(1.-smoothstep(450.,1000.,dist));
          c=mix(c,(sun*(.25+.75*sh)*max(Lc.y*.8+.2,0.)*.32+amb*1.5)*uExp,clamp(cap*.75*(1.-shallow),0.,1.)); }
        return c; }
      /* a cloud layer seen from above: lit by sunlight that has come through the air (red at dawn and dusk), shaded where its own sun side is thicker, silver at thin edges against the sun */
      vec3 cloudLit(vec3 nS,float hS,float d,float lod,vec3 rd,float day0){ vec3 Ls=toLocal(uSunL,nS); float relS=clamp(smoothstep(-.12,.25,Ls.y)/day0,0.,1.6);
        vec3 tg=normalize(uSunL-nS*dot(uSunL,nS)+1e-5); float dS=cloudS(normalize(nS+tg*.006),lod+1.).x, self=mix(1.,.55,clamp(dS-d*.6,0.,1.)), fw=pow(max(dot(rd,uSunL),0.),6.)*(1.-d)*.8;
        return (sunAt(hS,Ls.y,relS)*(max(Ls.y,0.)*.8+.2)*.45*self*(1.+fw)+ambAt(Ls.y,relS,1.)*1.25)*uExp; }
      vec3 uRoB;   /* the camera for the sky, the air and the planet: lifted to 1 m above the sea when it dives (from below, the air would start inside the planet); the underwater composite covers the rest */
      void main(){ uRoB=uRoB0; { vec3 c0=vec3(0.,-uPR,0.), oc0=uRoB-c0; float l0=length(oc0); if(l0<uPR+1.) uRoB=c0+oc0*((uPR+1.)/l0); } vec2 sp=vUv*2.-1.; vec3 rd=normalize(uFB*uZoom+uRB*sp.x*uAspect+uUB*sp.y), C=vec3(0.,-uPR,0.), oc=uRoB-C; float dE=length(oc); vec3 rdE=toLocal(rd,oc/dE);
        /* the sky, as the background pass drew it. From higher up, below the flat horizon, the cloud engine's flat world is not what is there: the sky dome's horizon is used instead */
        vec3 cube=textureLod(uSkyCube,normalize(vec3(rdE.x,max(rdE.y,.012),rdE.z)),0.).rgb, sky=cube; if(uSkyMode==0) if(rdE.y>0.) sky=mix(cube,texture(uSkyF,vUv).rgb,uClK);
          else { vec3 hf=normalize(vec3(uCamF.x,.03,uCamF.z)); float hy=clamp(dot(hf,uCU)/max(dot(hf,uCamF),.05)*uZoom*.5+.5,.02,.98); vec3 hz=vec3(0.);
            for(int k=0;k<5;k++) hz+=texture(uSkyF,vec2(.1+.2*float(k),hy)).rgb; hz*=.2; vec3 ch=textureLod(uSkyCube,hf,0.).rgb; sky=mix(cube,cube*hz/max(ch,vec3(.02)),uClK); }   /* the sky's own gradient, matched in brightness to the cloud sky's horizon */
          if(uSkyMode==0&&rdE.y>0.&&rdE.y<.04){ vec3 hf2=normalize(vec3(uCamF.x,.03,uCamF.z)), ch2=textureLod(uSkyCube,hf2,0.).rgb; float hy2=clamp(dot(hf2,uCU)/max(dot(hf2,uCamF),.05)*uZoom*.5+.5,.02,.98); vec3 hz2=vec3(0.); for(int k=0;k<5;k++) hz2+=texture(uSkyF,vec2(.1+.2*float(k),hy2)).rgb; hz2*=.2;
            sky=mix(mix(cube,cube*hz2/max(ch2,vec3(.02)),uClK),sky,smoothstep(0.,.04,rdE.y)); }   /* and a soft hand-over just above the flat horizon */   /* between the flat horizon the cloud sky knows and the planet's lower one: the cloud sky's own horizon colour, averaged across the view (no dark band, no streaks) */
        float day0=max(smoothstep(-.12,.25,uSunL.y),.05), t=hitS(oc,rd,uPR,uH), lodK=2./(uZoom*uRes.y*uPR*.00307); vec3 col; float outA=6e4; bool ocSkip=false; gl_FragDepth=1.;
        if(t<0.) col=mix(sky,vec3(.0004,.0005,.0011),uAtmK);   /* past the planet: the sky; from high up, the dark of space (the scattering pass adds the air, the stars and the sun) */
        else { vec3 X=uRoB+rd*t, n=normalize(X-C); vec2 q=chartQ(n); float hw=(.5-.5/256.)*uS; bool tile=abs(q.x)<hw&&abs(q.y)<hw, band=false;
          if(uUnder>.5&&!tile){ o0=vec4(0.,0.,0.,6e4); return; }   /* the camera is under the sea: this surface is where a ray from 1 m ABOVE the sea would meet it, which is not what the diver sees.
             Nothing is drawn here: the sea bed and the sea's underside carried on past the map (the skirt, see GE_GRID) cover it, and the underwater composite fogs the rest */
          if(tile&&uGeo>.75){ if(max(abs(q.x),abs(q.y))<hw-8.){ o0=vec4(0.,0.,0.,uOcR>0.?4.9e4:min(t,4.9e4)); return; }   /* under the ocean surface's mesh a bed the terrain does not draw (too deep to matter) is deep water, not a floor at the surface */ tile=false; band=true; }   /* the island's own geometry is drawn over this. Its last 8 m are
             shaded as open sea at the far depth, so wherever the island's water mesh leaves a gap at the edge (its waves rise and fall, this surface does not) the sea shows, not a dotted black line */
          if(uGeo>.25&&!tile&&!band){ vec4 cp=uVP*vec4(X,1.); gl_FragDepth=clamp(cp.z/cp.w*.5+.5,0.,1.); }   /* the sea outside the map has a depth, so the map's sea bed cannot be seen through its open side */
          vec3 V=toLocal(rd,n), Lc=toLocal(uSunL,n); float rel=clamp(smoothstep(-.12,.25,Lc.y)/day0,0.,1.6), lod=max(0.,log2(t*lodK/max(-V.y,.08))), hgt=0.;
          /* shadow of the clouds: near the island from the cloud engine's own map, further off from the planet's cloud layers */
          vec3 Xs=X+uSunL*(uShellH/max(dot(uSunL,n),.15)); vec2 cs=cloudS(normalize(Xs-C),lod+1.); float nearK=uClK*(1.-smoothstep(4000.,12000.,length(q))), sh=mix(1.-.6*uCSp.y*min(cs.x+cs.y*.3,1.),geCloudSh(vec3(q.x,0.,q.y)),nearK);
          vec3 sun=sunAt(0.,Lc.y,rel);
          if(tile){ /* the island from far away: the baked ground texture, the height map for its relief, the water map for its lakes and sea, the plant maps for its forests */
            vec2 uv=q/uS+.5; vec4 tt=texture(uT,uv); float wd=texture(uW,uv).r, e=1./256., cl=uS*e; hgt=max(tt.r+wd,0.);
            if(wd>.05||(uSeaOn>.5&&tt.r<0.)) col=ocean(q,V,Lc,t,sun,ambAt(Lc.y,rel,1.),rel,sh,1.-smoothstep(1.,9.,max(wd,-tt.r)),0.);
            else { vec3 nn=normalize(vec3(texture(uT,uv-vec2(e,0.)).r-texture(uT,uv+vec2(e,0.)).r,2.*cl,texture(uT,uv-vec2(0.,e)).r-texture(uT,uv+vec2(0.,e)).r));
              vec4 mc=texture(uMac,uv), pl=texture(uPlants,uv); vec3 alb=uMacOn>.5?mc.rgb*mc.rgb:vec3(.2,.24,.13); alb=mix(alb,vec3(.025,.06,.022),clamp((pl.r+pl.g)*.9+pl.b*.35,0.,.8));
              col=alb*(sun*max(dot(nn,Lc),0.)*sh+ambAt(Lc.y,rel,nn.y*.5+.5))*uExp; } }
          else { vec3 Pp=planetP(n); vec4 la=textureLod(uCubeA,Pp,lod); float cont=la.a-.5;
            if(cont<0.){ float away=smoothstep(uS*.55,uS*4.,max(abs(q.x),abs(q.y)));   /* around the island the open sea starts as the same water the map's edge ends with, so no square shows */ col=ocean(q,V,Lc,t,sun,ambAt(Lc.y,rel,1.),rel,sh,smoothstep(-.035,0.,cont)*away,smoothstep(-.04,-.3,cont)*away); float ice=smoothstep(.8,.86,abs(Pp.y)+noise(Pp*40.)*.04); col=mix(col,vec3(.7,.75,.8)*(sun*max(Lc.y,0.)*sh+ambAt(Lc.y,rel,1.))*uExp*.5,ice);
              float nearF=1.-smoothstep(uS*.55,uS*1.6,max(abs(q.x),abs(q.y)));   /* the sea floor carried on past the map (its nearest edge repeated), seen through the same water, so the map's square does not show */
              if(nearF>0.){ vec2 ue=clamp(q/uS+.5,.002,.998); float fd=max(-texture(uT,ue).r,.5), th=min(fd/max(-V.y,.06),60.); vec3 Tr=exp(-th*.2*vec3(1.,.22,.12)), mc=texture(uMac,ue).rgb;
                vec3 fl=(uMacOn>.5?mc*mc:vec3(.35,.3,.22))*(sun*max(Lc.y,0.)*sh+ambAt(Lc.y,rel,1.))*uExp; col+=fl*Tr*nearF*(1.-(.04+.96*pow(1.-max(-V.y,0.),5.)))*.9; }
              if(uOcR>0.&&t<uOcR&&ice<.01){ col=vec3(0.); outA=4.9e4; gl_FragDepth=1.; ocSkip=true; } }   /* the ocean surface's mesh draws the sea here (water/ocean_surface.js): deep water behind it, and no depth of its own */
            else { vec3 Ls=planetP(uSunL), tg=normalize(Ls-Pp*dot(Ls,Pp)+1e-5); float c2=textureLod(uCubeA,normalize(Pp+tg*.006),lod).a-.5, bump=clamp(1.-(c2-cont)*26.,.45,1.6);   /* relief: the land's height is read again a step toward the sun */
              vec3 alb=la.rgb*la.rgb; if(t<6000.) alb*=.8+.4*noise(vec3(q*.012,3.));
              col=alb*(sun*max(Lc.y,0.)*bump*sh+ambAt(Lc.y,rel,.85))*uExp; } }
          if(!ocSkip){ col=mix(col,uFogC*rel,1.-exp(-fogOD(t,uH,hgt))); outA=min(t,4.9e4); } }
        /* the planet's cloud layers, seen from above them: cumulus low, thin cirrus higher (further off than the cloud engine's own clouds reach, and everywhere once the camera is too high for those) */
        for(int L=0;L<2;L++){ float hs=L==0?uShellH:uShellH*2.6; if(uH<=hs) continue; float ts=hitS(oc,rd,uPR+hs,uH-hs); if(ts<=0.||(t>=0.&&ts>=t)) continue;
          vec3 nS=normalize(uRoB+rd*ts-C); float lodS=max(0.,log2(ts*lodK*.5)); vec2 cd=cloudS(nS,lodS); float d=L==0?cd.x:cd.y;
          float a=d*(L==0?.93:.45)*mix(1.,smoothstep(uClFar*.6,uClFar,ts),uClK)*smoothstep(hs,hs*2.5,uH); if(a<.002) continue;
          vec3 cc=cloudLit(nS,hs,d,lodS,rd,day0)*(L==0?1.:1.15); cc=mix(cc,uFogC*clamp(smoothstep(-.12,.25,dot(nS,uSunL))/day0,0.,1.6),1.-exp(-fogOD(ts,uH,hs)));
          col=mix(col,cc,a); if(a>.5) outA=min(ts,4.9e4); }
        o0=vec4(col,outA); }`);
    /* Scattering of sunlight in the air (single scattering, Rayleigh + Mie), marched along each view ray to whatever the ray hits: blue sky and limb, red sunsets along the
       terminator, haze over distant land, the Earth's shadow. Then stars (hidden by a bright sky), a faint galaxy and the sun's disc. Only drawn once the camera is high enough to
       need it; below that the sky dome and the haze do the job. */
    const atmo=geProgram(GE_HEAD+`in vec2 vUv; out vec4 o; ${ATM} uniform sampler2D uScene; uniform vec3 uRoB0,uFB,uRB,uUB,uSunL,uBR; uniform float uPR,uZoom,uAspect,uAtmK,uBM,uSeed; uniform vec2 uRes;
      vec3 stars(vec3 d,float px){ vec3 s=vec3(0.);
        for(int L=0;L<2;L++){ float sc=L==0?150.:380.; vec3 c=floor(d*sc); float h=hash3(c+uSeed); if(h<(L==0?.955:.965)) continue;
          vec3 sd=normalize((c+.2+.6*vec3(hash3(c+1.7),hash3(c+3.1),hash3(c+5.3)))/sc); float m=pow(hash3(c+9.1),L==0?8.:14.)*(L==0?18.:4.)+.08, k=hash3(c+11.7);
          s+=mix(vec3(1.,.72,.48),vec3(.72,.82,1.),k)*m*exp(-pow(length(d-sd)/(px*1.15),2.)); }   /* each star a soft point about a pixel wide, so they hold still as the view moves; a few are bright enough to bloom */
        float gb=dot(d,normalize(vec3(.31,.86,-.4))), band=exp(-gb*gb*22.); s+=vec3(.42,.46,.62)*band*(fbm(d*6.+3.,4)/.94)*.06*(.5+band);   /* the galaxy */
        return s; }
      vec3 uRoB;   /* the camera for the sky, the air and the planet: lifted to 1 m above the sea when it dives (from below, the air would start inside the planet); the underwater composite covers the rest */
      void main(){ uRoB=uRoB0; { vec3 c0=vec3(0.,-uPR,0.), oc0=uRoB-c0; float l0=length(oc0); if(l0<uPR+1.) uRoB=c0+oc0*((uPR+1.)/l0); } vec4 sc=texture(uScene,vUv); vec2 sp=vUv*2.-1.; vec3 rd=normalize(uFB*uZoom+uRB*sp.x*uAspect+uUB*sp.y), ro=uRoB+vec3(0.,uPR,0.);
        bool sky=sc.a>5.5e4; float dist=sky?1e12:sc.a, Ra=uPR+uAtm.z, r0=length(ro), b=dot(ro,rd), c=(r0-Ra)*(r0+Ra), dsc=b*b-c; vec3 col=sc.rgb, Tt=vec3(1.), inS=vec3(0.);
        if(dsc>0.){ float sq=sqrt(dsc), tA=max(-b-sq,0.), tB=min(-b+sq,dist);
          if(tB>tA){ float ds=(tB-tA)/16., jit=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))), oR=0., oM=0.; vec3 aR=vec3(0.), aM=vec3(0.);
            for(int i=0;i<16;i++){ vec3 p=ro+rd*(tA+(float(i)+jit)*ds); float rr=length(p), h=max(rr-uPR,0.), dR=exp(-h/uAtm.x)*ds, dM=exp(-h/uAtm.y)*ds;
              oR+=dR*.5; oM+=dM*.5; vec3 w=exp(-(uBR*oR+uBM*1.11*oM))*transL(h,dot(p,uSunL)/rr); aR+=dR*w; aM+=dM*w; oR+=dR*.5; oM+=dM*.5; }
            Tt=exp(-(uBR*oR+uBM*1.11*oM)); float mu=dot(rd,uSunL), g=.76, pR=.0596831*(1.+mu*mu), pM=.1193662*(1.-g*g)*(1.+mu*mu)/((2.+g*g)*pow(max(1.+g*g-2.*g*mu,1e-4),1.5));
            inS=uSunSpace*uAtm.w*(aR*uBR*pR+aM*uBM*pM); } }
        if(sky){ float px=2./(uZoom*uRes.y), a=length(rd-uSunL), rs=.0085;
          col+=stars(rd,px)*(1.-smoothstep(.012,.1,dot(inS,vec3(.3,.6,.1))));
          col+=uSunSpace*(smoothstep(rs+px,rs-px,a)*(1.-.55*(1.-sqrt(max(1.-a*a/(rs*rs),0.))))*24.+exp(-a/.01)*.5+exp(-a/.05)*.06);   /* the sun: a limb-darkened disc, very bright (it blooms), and a thin corona */ }
        o=vec4(mix(sc.rgb,col*Tt+inS,uAtmK),sc.a); }`);
    this.res={gen,lut,prog,atmo,land:cube8(512),cloud:cube8(512),trans:fbo(256,64,{fmt:FULL,filter:gl.LINEAR}),sig:'',lsig:''}; }
  /* the planet's air, in world units: Rayleigh scale height tied to the cloud layer's scale (Earth's 8 km in the cloud engine's metres), Mie 0.15 of that, the top at 8 heights.
     Scattering strengths are Earth's, scaled so that the air's total thickness (optical depth) is Earth's too: the colours come out the same at any size. */
  atmoParams(P){ const HR=8000/(P.cloudScale*420/this.G.S)*(P.atmoScale??1), k=8000/HR; return {HR,HM:HR*.15,Ht:HR*8,BR:[5.8e-6*k,13.5e-6*k,33.1e-6*k],BM:21e-6*k,I:8}; }
  bake(P,R){ const N=this.res, A=this.atmoParams(P), sig=[P.planetSeed,R,this.G.S,this.G.baseWater].join('|'), ls=[R,A.HR].join('|'); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
    if(ls!==N.lsig){ N.lsig=ls; pass(N.lut,{uAtm:[A.HR,A.HM,A.Ht,A.I],uBR:A.BR,uBM:A.BM,uPR:R},N.trans); }
    if(sig===N.sig) return; N.sig=sig;
    for(const [cube,mode] of [[N.land,0],[N.cloud,1]]){ for(let i=0;i<6;i++){ const b=FXR.refl.faceBasis(i); pass(N.gen,{uF:b.f,uR:b.r,uU:b.u,uIsl:[0,.342,.94],uSeed:P.planetSeed*3.17,uNearR:7*this.G.S/R,uLandW:this.G.baseWater?0:1,uMode:mode},cube.faces[i]); } cube.mip(); }
    N.bakes=(N.bakes||0)+1; }
  /* the background of the frame: sky, the sea and the planet. X = this frame's planet camera and fades. */
  draw(P,U,X,g){ this.build(); this.bake(P,X.R); const N=this.res, RF=FXR.refl, A=this.atmoParams(P), sp=P.cloudSpeedP??1;
    geUse(N.prog,{...U,uRoB0:X.eyeB,uFB:X.camB.f,uRB:X.camB.r,uUB:X.camB.u,uPR:X.R,uH:X.alt,uClK:X.volK,uClFar:X.clFar,uGeo:X.geo,uOcR:(typeof OcSurf!=='undefined'&&X.geo>.75&&OcSurf.active(P))?OcSurf.reach:0,uMacOn:this.G.mac&&this.G.mac.ok?1:0,uShellH:X.shellH,uBandK:X.bandK,uAtmK:X.atmK,
      uPlanar:X.usePl?1:0,uPl:{tex:this.G.pl.tex},uRes:[g.w,g.h],uRefD:X.refD,uWCol:hex2lin(P.waterCol),uWindK:X.wk,uDrift:this.G.time*.0012*sp,uCT:this.G.time*.025*sp,uCSpan:.07,uTrans:N.trans,uAtm:[A.HR,A.HM,A.Ht,A.I],uSunSpace:[2.85,2.78,2.62]});
    RF.bindCube(N.prog,'uSkyCube',this.G.sky.tex,12); RF.bindCube(N.prog,'uCubeA',N.land.tex,10); RF.bindCube(N.prog,'uCubeB',N.cloud.tex,11); gl.activeTexture(gl.TEXTURE0);
    target(g); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.ALWAYS); gl.depthMask(true); gl.bindVertexArray(quadVAO); gl.drawArrays(gl.TRIANGLES,0,3); gl.depthFunc(gl.LEQUAL); gl.disable(gl.DEPTH_TEST); }
  /* the air over everything already drawn (island geometry included, so it and the planet around it get the same haze); returns the texture that holds the result */
  atmoDraw(P,X,src,g){ const N=this.res, A=this.atmoParams(P);
    pass(N.atmo,{uScene:src,uTrans:N.trans,uAtm:[A.HR,A.HM,A.Ht,A.I],uBR:A.BR,uBM:A.BM,uSunSpace:[2.85,2.78,2.62],uRoB0:X.eyeB,uFB:X.camB.f,uRB:X.camB.r,uUB:X.camB.u,uSunL:this.G.sunL,uPR:X.R,uZoom:X.zoom,uAspect:X.aspect,uAtmK:X.atmK,uSeed:P.planetSeed,uRes:[g.w,g.h]},g);
    return g.T[0]; }
}
Predator.forward('planet',{"planetCam": "cam", "planetInit": "build", "atmoParams": "atmoParams", "planetBake": "bake", "planetDraw": "draw", "atmoDraw": "atmoDraw"});   /* the engine's old method names, usable from load (see Predator.forward) */
CREDITS[0][1].push(['Game Engine planet','The flat world as a chart of a sphere (vertices bent in the vertex shader, shading kept in map coordinates), an analytic sea and planet drawn by ray and sphere per pixel, surface and clouds baked to cube maps, single-scattering atmosphere (Rayleigh and Mie, after Nishita et al. 1993, with a transmittance table after Bruneton and Neyret 2008). Written for FX Lab.','','Game Engine']);

/* GAME ENGINE — effect object: FX Lab's object effects, shown one at a time on a large floating object (the effect's own model, or a standard sphere, cube or torus).
   ---------------------------------------------------------------------
   HOW TO ADD AN EFFECT   Push one entry onto GE_ORBFX:
       { name, from, blend, glsl }
     name   what the dropdown shows
     from   the FX Lab effect it comes from (for the credits and the index)
     blend  'opaque' (writes depth), 'alpha' (see-through, back faces drawn first), 'add' (pure light: rgb is added as it is, and a is only the density that fog and light shafts see),
            'premul' (gEm is added and a is how much of what is behind it is covered: it can dim the background and add light, like the examples' own compositing)
     pad    optional: draw the mesh this much larger than the object (halos, lensing), with orbRay() to march the effect's own ray
     glsl   one function:  vec4 fx(vec3 p, vec3 n, vec3 V, float t)
              p = the point on the unit sphere in the sphere's own (turning) space      n = world normal      V = view direction (eye to point)      t = seconds
            Return rgb = surface colour that the sun and sky light (only used when gLit > 0) and a = opacity.
            Set  gEm  to the light the surface gives off (HDR: above about 1.4 it blooms)  and  gLit  to how much of the returned colour is lit (0..1).
            Helpers: noise(vec3), fbm(vec3,int), skyC(dir,lod) = the static sky cube map, fres(n,V,power), hexEdge(vec2) = distance to the nearest hexagon edge,
                     tri(p) weights for laying a 2D pattern on from three sides, uSunL, uSunC.
   RULES   No latitude / longitude textures (they pinch at the poles): use 3D patterns in p, or a 2D pattern laid on from three sides. An angle round the axis is fine when the
           pattern repeats a whole number of times. One mesh, one call per pass. A program is compiled the first time its effect is shown, so unused effects cost nothing.
   ===================================================================== */

/* Predator Engine · the effect object: shared shader code (GE_FOS_GLSL) and colour palettes (effects/orbfx_glsl.js, split out of effects/ge_orbfx.js in v136; the build joins the files in manifest order, so the code runs exactly as before) */
const GE_ORBFX_OFF='Off (plain material)';
/* Fire Orb Shield (new_effects37), shared by the two fire orbs: its flame layers, colour ramp (cool, mid, hot), soot pool, rim, crackles and halo, in the object's own space */
const GE_FOS_GLSL=`
      const vec3 foMid=vec3(1.,.101,.0023), foHot=vec3(1.,.797,.358);
      vec3 foRamp(float t){ t=clamp(t,0.,1.6); return t<.3?mix(vec3(0.),vec3(.198,.0008,0.),t/.3):t<.68?mix(vec3(.198,.0008,0.),foMid,(t-.3)/.38):mix(foMid,foHot,min((t-.68)/.6,1.)); }
      vec3 foFlame(vec3 dir,float seed,float T,float spd){ vec3 fq=dir*vec3(2.6,1.3,2.6)+vec3(seed,-T*spd*.6,seed*.7);
        vec3 w=vec3(noise(fq*.7+vec3(T*.15,0.,0.)),noise(fq*.7+vec3(5.2,T*.11,1.3)),noise(fq*.7+vec3(2.,7.,T*.13)))-.5;
        float n=fbm(fq+w*1.5,4), d=n+.3*(.5-dir.y*.5)-.53, fil=exp(-d*d/.00018), dens=smoothstep(0.,.05,d)+fil*.35; return foRamp(clamp(d*3.,0.,1.5)+fil*.8)*dens*1.3; }
      /* glass = 1: the whole shield (soot, rim, crackles, dark glass); 0: the flame layers alone */
      vec4 foShield(vec3 V,float T,float spd,float Int,float Soot,float Shell,float glass){ vec3 ro,rd; gLit=0.; gEm=vec3(0.); if(!orbRay(V,ro,rd)) return vec4(0.);
        float b=dot(ro,rd), bb=dot(ro,ro), h=b*b-bb+1., dmin=sqrt(max(bb-b*b,0.)), a=0.; vec3 col=vec3(0.);
        if(h>0.){ h=sqrt(h); float t0=max(-b-h,0.), t1=-b+h, trS=1., dt=(t1-t0)/16.; vec3 arc=vec3(0.), nn=normalize(ro+rd*t0);
          if(glass>.5) for(int i=0;i<16;i++){ vec3 q=ro+rd*(t0+dt*(float(i)+.5)); float y=q.y, r=length(q);
            float soot=smoothstep(-.02,-.3,y)*(.55+.6*noise(q*2.4+vec3(0.,T*.25,0.)))*Soot;
            arc+=trS*mix(foMid,foHot,.25)*exp(-pow((y+.04+.03*noise(q*3.+T*.3))/.016,2.))*smoothstep(.84,.95,r)*(1.-smoothstep(.97,1.,r))*smoothstep(.35,-.25,dot(q,-rd)/max(r,1e-4))*dt*2.6;
            trS*=exp(-soot*35.*dt); if(trS<.02) break; }
          vec3 acc=arc*Int*Soot;
          for(int L=0;L<3;L++){ float k=L==1?.8:.97, hk=b*b-bb+k*k; if(hk<=0.) continue; float tk=L==2?-b-sqrt(hk):-b+sqrt(hk); if(tk<=0.) continue;
            vec3 dir=normalize(ro+rd*tk), e=foFlame(dir,float(L)*3.1,T,spd)*Int; if(L==0) acc+=e*trS*1.25; else if(L==1) acc+=e*trS*.5; else acc+=e*.8*pow(1.-max(dot(dir,-rd),0.),2.2); }
          col=acc;
          if(glass>.5){ float nv=max(dot(nn,-rd),0.), fn=fbm(nn*3.64+vec3(0.,-T*spd*1.2,0.),3), rim=(pow(1.-nv,9.)*1.4+pow(1.-nv,3.)*.07)*(.45+.9*smoothstep(.42,.7,fn));
            vec3 Lk=toL(normalize(vec3(-.45,.85,.35))); float rl=max(dot(reflect(rd,nn),Lk),0.), sp=pow(rl,260.)*.32+pow(rl,14.)*.035, ck=0.;
            for(int j=0;j<2;j++){ float ph=T*1.7+float(j)*.5, tw=floor(ph), life=fract(ph); vec3 o=vec3(hash(vec3(tw,float(j),1.)),hash(vec3(tw,float(j),2.)),hash(vec3(tw,float(j),3.)))*20.;
              vec3 cq=nn*2.2+o+.22*(vec3(noise(nn*9.+o),noise(nn*9.+o+5.1),noise(nn*9.+o+9.7))-.5); float l=abs(noise(cq)-.5), lw=fwidth(l)*1.3+1e-4;
              ck+=step(.6,hash(vec3(tw,float(j),4.)))*smoothstep(0.,.04,life)*(1.-smoothstep(.12,.24,life))*(1.-smoothstep(lw*.25,lw*.9,l))*smoothstep(.5,.62,noise(nn*1.3+o.yzx)); }
            col+=vec3(1.,.198,.025)*rim*Shell*Int*.85+vec3(1.,.92,.8)*sp*Shell+vec3(1.,.86,.6)*ck*Int*.75; a=.85-.25*trS; } }   /* the glass dims what is behind it to 15-40% */
        col+=foMid*Int*.06*exp(-max(dmin-1.,0.)/.07)*step(1.,dmin);   /* the halo just outside the glass */
        gEm=col; return vec4(0.,0.,0.,a); }`;
/* Chroma Lightning (new_effects38): its 'Rainbow mix' palette and its bolt: recursive midpoint displacement with forks. Segments [a, b, width scale, intensity, t0, t1];
   o = {chaos, gens, branch, blen, lim}: lim keeps every point inside that radius (the example keeps them above the ground) */
const GE_CL_PAL=[['#3fffe0','#ffe94a'],['#ff3fd0','#ff9a2a'],['#c04dff','#ff5ad8'],['#8cff4a','#fff27a'],['#4ab8ff','#d0f4ff'],['#ff4a7a','#ffd04a']];
function geBolt(a,b,o){ const R=geRnd, add=(x,y)=>[x[0]+y[0],x[1]+y[1],x[2]+y[2]], scl=(x,k)=>[x[0]*k,x[1]*k,x[2]*k], len=x=>Math.hypot(x[0],x[1],x[2]), keep=q=>{ const l=len(q); return l>o.lim?scl(q,o.lim/l):q; };
  let segs=[[a,b,1,1,0,1]], off=o.chaos*len(V3.sub(b,a));
  for(let g=0;g<o.gens;g++){ const ns=[]; for(const [p,q,w,it,t0,t1] of segs){ const d=V3.sub(q,p), l=len(d)||1e-6, pr=V3.nrm(V3.crs(scl(d,1/l),[R()-.5,R()-.5,R()-.5])), m=keep(add(scl(add(p,q),.5),scl(pr,(R()*2-1)*off))), tm=(t0+t1)/2;
      ns.push([p,m,w,it,t0,tm],[m,q,w,it,tm,t1]);
      if(g<o.gens-1&&R()<o.branch*(it>.5?.45:.2)){ const bd=V3.nrm(add(scl(V3.sub(m,p),1/(l*.5)),scl([R()-.5,R()-.5,R()-.5],.9))); ns.push([m,keep(add(m,scl(bd,l*o.blen*(1.5+R()*1.5)))),w*.55,it*.6,tm,Math.min(1,tm+.35)]); } }
    segs=ns; off*=.5; } return segs; }

/* Predator Engine · the effect object: the effects themselves (GE_ORBFX), one recipe each (effects/orbfx_list.js, split out of effects/ge_orbfx.js in v136; the build joins the files in manifest order, so the code runs exactly as before) */
const GE_ORBFX=[
  { name:'Chrome mirror (static cube map)', from:'FXR reflections (static cube map)', blend:'opaque', glsl:`
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ vec3 R=reflect(V,n); gEm=(R.y>0.?skyC(R,0.):skyC(vec3(R.x,-R.y,R.z),1.)*vec3(.3,.45,.55))*vec3(.94,.96,1.)+uSunC*pow(max(dot(R,uSunL),0.),700.)*10.;   /* below the horizon it sees the sea, which mirrors the sky */ return vec4(0.,0.,0.,1.); }` },
  { name:'Energy shield (hex cells)', from:'Hex Shield Bubble (force field)', blend:'add', glsl:`
      /* ported from Hex Shield Bubble (FF_GLSL, type 0): hex lattice with twinkling cells, Fresnel rim, base glow, pulse, a scan band rising over it, and bolts that strike at random
         points, each lighting the cells near it and sending a ripple round the bubble. Changes: the lattice is laid on from three sides (the original wraps it in latitude and
         longitude, which pinches at the top), and the bolts are timed by a hash instead of being fired from the scene. */
      float ffHexD(vec2 p){ p=abs(p); return max(dot(p,vec2(.5,.8660254)),p.x); }
      vec3 ffHex(vec2 uv){ const vec2 r=vec2(1.,1.7320508), h=r*.5; vec2 a=mod(uv,r)-h, b=mod(uv-h,r)-h; vec2 g=dot(a,a)<dot(b,b)?a:b; return vec3(.5-ffHexD(g),uv-g); }
      vec4 fx(vec3 p,vec3 n,vec3 V,float T){ float PL=1.+.15*sin(T*3.), N=max(floor(uK.x*4.),3.), fr=pow(1.-abs(dot(n,V)),2.5), rip=0., flash=0.;
        if(uK.w>0.){ float i0=floor(T*uK.w); for(int j=0;j<4;j++){ float i=i0-float(j), a=T-(i+.6*h31(vec3(i,3.,1.)))/uK.w; if(a<0.) continue;
          vec3 hp=normalize(vec3(h31(vec3(i,1.,7.)),h31(vec3(i,2.,7.)),h31(vec3(i,4.,7.)))-.5); float d=length(p-hp);
          rip+=exp(-pow((d-a*1.5)/.1,2.))*exp(-a*1.6); flash+=exp(-d*d*66.7)*exp(-a*6.)*2.+exp(-d*3.2)*exp(-a*2.5)*.5; } }
        vec3 w=tri(p); vec2 Q[3]; Q[0]=p.zy; Q[1]=p.xz; Q[2]=p.xy; float pat=0.;
        for(int k=0;k<3;k++){ if(w[k]<.01) continue; vec3 h=ffHex(Q[k]*N/6.2832); float cell=h31(vec3(h.yz,1.+float(k))), tw=.5+.5*sin(T*2.+cell*40.);
          pat+=w[k]*(smoothstep(.07,0.,h.x)*(.45+.55*tw)+smoothstep(.06,.25,h.x)*(flash+rip)*.7+smoothstep(.06,.2,h.x)*step(.93,h31(vec3(h.yz,floor(T*3.)+float(k)*7.)))*.35); }
        float sy=(fract(T*.22)*1.3-.15)*1.8-.8, scan=exp(-pow((p.y-sy)/.144,2.))*uK.z;
        gEm=(vec3(.04,.43,1.)*(.05+fr*uK.y+pat*.8*(.35+fr)+scan)*PL+(rip+flash*1.4)*2.)*(uSide>.5?1.:.45); gLit=0.;   /* the far wall shows through at .45, as in the original */
        return vec4(0.,0.,0.,clamp(fr*uK.y*.5+pat*.6+rip,0.,1.)); }` },
  { name:'Fire orb', from:'Fire Orb Shield (its flame layers, without the glass)', blend:'premul', pad:1.3, glsl:`${GE_FOS_GLSL}
      vec4 fx(vec3 p,vec3 n,vec3 V,float T){ return foShield(V,T,uK.x,uK.y,0.,0.,0.); }` },
  { name:'Vortex shield (ribbons)', from:'Vortex Shield', blend:'premul', pad:1.5, glsl:`
      /* ported from Vortex Shield (new_effects37): four nested shells (each 7.5% smaller), each with ribbons on helices whose phase is broken up by fbm into watery strokes,
         a bright crest on each ribbon, streaks, a Fresnel edge and a denser band at the base; shells composited back to front exactly as the example does
         (each dims what is behind it by 40% of its opacity and adds its light); sparks orbit and climb round it. Changes: the dome becomes the whole sphere (the helices carry on
         below the equator and the base band is mirrored), and the refraction of the background is left out (this pass cannot read the scene behind it). */
      const vec3 vsDeep=vec3(.0097,.0759,1.), vsMid=vec3(.0462,.465,1.), vsCrest=vec3(.812,.966,1.);
      vec4 vsRibbon(vec3 q,float R,float k,vec3 n,vec3 rd,float T){ float y=q.y, el=asin(clamp(y/R,-1.,1.)), az=atan(q.z,q.x);
        vec3 wq=vec3(cos(az),el*1.6,sin(az))*2.2+vec3(0.,-T*.35,k*3.1); float w=fbm(wq+vec3(T*.15,0.,0.),4)-.5;
        float ph=az*uK.z-el*uK.y*uK.z-T*uK.x*(1.+.18*k)+k*1.9+w*uK.w*3., s=.5+.5*sin(ph), band=pow(smoothstep(.35,1.,s),2.2), crest=exp(-pow((s-.95)*12.,2.));
        float streak=.6+.4*noise(vec3(ph*3.,el*24.,k*7.)), fr=pow(1.-abs(dot(n,rd)),2.), base=1.+1.4*exp(-abs(y)*4.5/R), a=clamp((band*streak*(.12+.96*fr)+crest*.35)*base*.7,0.,1.);
        return vec4((mix(vsDeep,vsMid,band*.85)*(.6+.6*fr)+vsCrest*crest*.45+vsMid*w*.1)*.66,a); }
      vec4 fx(vec3 p,vec3 n,vec3 V,float T){ vec3 ro,rd; gLit=0.; gEm=vec3(0.); if(!orbRay(V,ro,rd)) return vec4(0.);
        float b=dot(ro,rd), bb=dot(ro,ro), T0[4], T1[4], M=1.; vec3 P=vec3(0.);
        for(int k=0;k<4;k++){ float Rk=1.-float(k)*.075, h=b*b-bb+Rk*Rk; T0[k]=-1.; T1[k]=-1.; if(h<0.) continue; h=sqrt(h); T0[k]=-b-h; T1[k]=-b+h; }
        for(int pass=0;pass<2;pass++) for(int j=0;j<4;j++){ int k=pass==0?j:3-j; float t=pass==0?T1[k]:T0[k]; if(t<=0.) continue; float Rk=1.-float(k)*.075; vec3 q=ro+rd*t;
          vec4 r=vsRibbon(q,Rk,float(k),q/Rk,rd,T); if(pass==0) r.a*=.55; float m=1.-r.a*.4; P=P*m+r.rgb*r.a; M*=m; }   /* back walls outer to inner, then front walls inner to outer */
        float sg=uK.x<0.?-1.:1.;
        for(int i=0;i<10;i++){ float sd=hash(vec3(float(i),12.9,4.)), ph=fract(T*(.18+.15*sd)+sd), a=T*(1.4+sd)*sg+sd*6.28+ph*3., rr=1.02+.35*ph*ph;
          vec3 sp=vec3(cos(a)*rr,-1.+ph*2.3,sin(a)*rr), ba=-normalize(vec3(-sin(a),.35,cos(a))*sg)*.133, oa=ro-sp, cb=cross(rd,ba);
          float x=clamp(dot(cb,cross(rd,oa))/max(dot(cb,cb),1e-6),0.,1.); vec3 q=sp+ba*x; if(dot(q-ro,rd)<=0.) continue; float dl=length(cross(q-ro,rd));
          P+=(vsCrest*exp(-dl*dl*10890.)*1.92*sin(ph*3.1416)+vsMid*exp(-dl*dl*817.)*.15)*(1.-x); }   /* sparks: a bright streak with a soft glow, fading in and out as they climb */
        gEm=P; return vec4(0.,0.,0.,1.-M); }` },
  { name:'Plasma lightning', from:'Chroma Lightning', blend:'premul', core:1.4, halo:1, glsl:`
      /* ported from Chroma Lightning (new_effects38): the bolts are the example's own (midpoint displacement with forks, re-strikes, its Rainbow mix colours, impact
         flares and sparks, drawn with its core-and-halo ribbon shader); its storm mix becomes arcs between two points of the surface and strikes from the core.
         Its ground pools become the glass: light samples along each live bolt light the inside of the globe with the example's falloff. */
      uniform vec4 uLP[12], uLC[12]; uniform int uNL;
      vec4 fx(vec3 p,vec3 n,vec3 V,float T){ vec3 L=vec3(0.), pn=normalize(p); for(int i=0;i<12;i++){ if(i>=uNL) break; vec3 d=uLP[i].xyz-p; float r2=dot(d,d);
          L+=uLC[i].rgb*uLP[i].w*max(dot(-pn,d),.05)*inversesqrt(r2+1e-5)/(r2*40.+.35); }
        float f=fres(n,V,3.); gLit=0.; gEm=L*.07+vec3(.01,.012,.02)*f; return vec4(0.,0.,0.,.15+.3*f); }`,
    uni(S){ return {uLP:{v4:S.LP||new Float32Array(48)},uLC:{v4:S.LC||new Float32Array(48)},uNL:{i:S.nl||0}}; },
    strips(S,dt,P,K,seg){ const R=geRnd, rate=2.2*K[0], I=1.6*K[1], W=.022*K[2], BO={chaos:.22,gens:6,branch:.45,blen:.55,lim:1.02};
      if(!S.pal){ S.pal=GE_CL_PAL.map(pr=>pr.map(hex2lin)); S.bolts=[]; S.sparks=[]; S.LP=new Float32Array(48); S.LC=new Float32Array(48); }
      const onS=()=>{ const z=R()*2-1, t=R()*6.283, r=Math.sqrt(1-z*z); return [r*Math.cos(t),z,r*Math.sin(t)]; };
      const strike=(a,b)=>{ const c=S.pal[(R()*S.pal.length)|0]; S.bolts.push({a,b,c,segs:geBolt(a,b,BO),age:0,life:.45*(.7+R()*.6),next:0,strikes:3});
        for(let i=0;i<30;i++){ const sp=.5+R()*1.25, v=V3.nrm([b[0]+(R()-.5)*1.6,b[1]+(R()-.5)*1.6,b[2]+(R()-.5)*1.6]); S.sparks.push({p:b.slice(),v:[v[0]*sp,v[1]*sp,v[2]*sp],age:0,life:.3+R()*.6,c:R()<.5?c[1]:[1,1,1]}); } };
      const spawn=()=>{ if(R()<.65){ const a=onS(); let b=onS(); for(let j=0;j<8&&V3.dot(a,b)<-.2;j++) b=onS(); strike(a,b); } else strike([(R()-.5)*.2,(R()-.5)*.2,(R()-.5)*.2],onS()); };
      S.acc=(S.acc||0)+dt*rate; while(S.acc>=1){ S.acc-=1; spawn(); } if(R()<dt*rate) spawn();
      for(const b of S.bolts){ b.age+=dt; b.next-=dt; if(b.strikes>0&&b.next<=0&&b.age<b.life){ b.segs=geBolt(b.a,b.b,BO); b.strikes--; b.next=b.life/4; b.flash=1; } b.flash=(b.flash||1)*Math.exp(-dt*12); }
      S.bolts=S.bolts.filter(b=>b.age<b.life);
      for(const s of S.sparks){ s.age+=dt; s.v[1]-=2.4*dt; s.p=[s.p[0]+s.v[0]*dt,s.p[1]+s.v[1]*dt,s.p[2]+s.v[2]*dt]; } S.sparks=S.sparks.filter(s=>s.age<s.life);
      let nl=0; const mixc=(c,u)=>c[0].map((v,k)=>v+(c[1][k]-v)*u);
      for(const b of S.bolts){ const fl=(.55+.45*R())*Math.pow(1-b.age/b.life,.6)*(1+(b.flash||0)*.8)*I;
        for(const [a,q,w,it,t0,t1] of b.segs) seg(a,q,W*w*(.6+.4*it)*(1+.15*(1-t0)),mixc(b.c,t0),mixc(b.c,t1),fl*it,false);
        const g=b.b, fs=(.35+.4*R())*.2; seg([g[0]*(1-fs*.5),g[1]*(1-fs*.5),g[2]*(1-fs*.5)],[g[0]*(1+fs*1.1),g[1]*(1+fs*1.1),g[2]*(1+fs*1.1)],fs*1.2,b.c[1],b.c[1],fl*.9,true);   /* the flare where it lands */
        const fade=Math.pow(1-b.age/b.life,1.5)*(.55+.45*R())*(1+(b.flash||0));
        for(const u of [1,.6,.25]){ if(nl>=12) break; S.LP.set([b.a[0]+(b.b[0]-b.a[0])*u,b.a[1]+(b.b[1]-b.a[1])*u,b.a[2]+(b.b[2]-b.a[2])*u,fade*I*(u===1?2.2:1)],nl*4); S.LC.set([...mixc(b.c,u),1],nl*4); nl++; } }
      S.nl=nl;
      for(const s of S.sparks){ const k=1-s.age/s.life; seg([s.p[0]-s.v[0]*.025,s.p[1]-s.v[1]*.025,s.p[2]-s.v[2]*.025],s.p,.0045,s.c,[1,1,1],k*2*I,false); } } },
  { name:'Magma (lit crust, glowing cracks)', from:'Lava Flow', blend:'opaque', glsl:`
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ vec3 q=p*3.; float cr=abs(fbm(q+fbm(q*1.7+t*.03,3),4)/.94-.5)*2., crack=1.-smoothstep(0.,.13+.05*sin(t*.7),cr);
        gLit=1.; gEm=mix(vec3(2.4,.5,.05),vec3(3.4,1.7,.4),crack)*crack*(1.4+.5*sin(t*1.3+q.x*2.)); return vec4(vec3(.05,.045,.04)*(.6+.8*fbm(q*5.,3)),1.); }` },
  { name:'Reflect (glossy gradient)', from:'Reflect (Codevember 2022)', blend:'opaque', glsl:`
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ vec3 R=reflect(V,n); float g=toL(n).y*.5+.5; vec3 pal=mix(vec3(.95,.35,.55),vec3(.25,.45,1.),g); pal=mix(pal,vec3(1.,.8,.35),smoothstep(.6,1.,fres(n,V,1.5)));   /* gradient paint under a clear glossy coat */
        float F=.08+.92*fres(n,V,4.); gLit=.7; gEm=skyC(R,.5)*F*1.2+uSunC*pow(max(dot(R,uSunL),0.),400.)*3.; return vec4(pal,1.); }` },
  { name:'Magma (cracked plates)', from:'Magma (Codevember)', blend:'opaque', glsl:`
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ vec3 v=vor(p*uK.w); float crack=1.-smoothstep(0.,uK.x,v.y), pulse=.75+.25*sin(t*uK.y+v.z*6.28);
        gLit=1.; gEm=(mix(vec3(3.,.6,.06),vec3(4.,2.,.5),crack*crack)*crack*1.5+vec3(1.2,.2,.02)*smoothstep(uK.x*2.8,0.,v.y)*.25)*pulse*uK.z;
        return vec4(mix(vec3(.06,.05,.045),vec3(.16,.12,.1),fbm(p*9.,3))*(1.-.5*smoothstep(.2,0.,v.y)),1.); }` },
  { name:'Volumetric light (core through a cage)', from:'Volumetric Light (Codevember 2022)', blend:'opaque', shafts:true, glsl:`
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ float a=atan(p.z,p.x), op=uK.y, slat=smoothstep(.55-op*.45,.7-op*.45,abs(fract(a*1.5/3.14159+t*.04)-.5)*2.), lat=smoothstep(.0,.05,abs(fract(p.y*3.5+.5)-.5)-(.3-op*.25)), gap=slat*lat;
        float core=.85+.15*sin(t*2.3)+.1*noise(p*4.+t);   /* the light inside flickers a little */
        gLit=1.-gap; gEm=vec3(3.6,2.6,1.5)*gap*uK.x*core*(1.+.7*fres(n,V,2.)); return vec4(vec3(.035,.03,.028)*(.7+.3*fbm(p*12.,2)),1.); }` },
  { name:'Glitch art (torus knot)', from:'Glitch Art (Generative 2023)', blend:'opaque', shape:'knot', glsl:`
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ float sl=floor(gl_FragCoord.y/7.), r=h31(vec3(sl,floor(t*6.),1.)); if(r>.94) discard;
        float sh=r>.72?(r-.72)*4.:0.; vec3 b=.5+.5*cos(6.2832*(p.y*.6+t*.1+vec3(0.,.33,.67)));
        vec3 c=vec3(b.r*(.6+.4*sin(p.x*20.+sh*30.)),b.g,b.b*(.6+.4*sin(p.x*20.-sh*30.)))*(.8+.2*step(.5,fract(gl_FragCoord.y*.5)));
        float blk=step(.975,h31(vec3(floor(gl_FragCoord.xy/12.),floor(t*10.)))); gLit=.6; gEm=(vec3(c.r,0.,c.b)*sh*2.+vec3(0.,1.,.8)*blk)*1.5+c*fres(n,V,2.)*.8; return vec4(c,1.); }` },
  { name:'Dissolve (burn to ash)', from:'Dissolve & Burn, Dissolve (Codevember)', blend:'opaque', twoSided:true, glsl:`
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ float th=max(fract(t*uK.x)*2.-1.,0.)*1.35-.15, k=fbm(p*2.5,4)*.55+(p.y*.5+.5)*.45-th; if(k<0.) discard;
        float e=1.-smoothstep(0.,uK.y,k); gLit=1.-e; gEm=mix(vec3(4.,1.2,.2),vec3(5.,3.5,1.5),e*e)*e*2.+vec3(1.,.25,.03)*(1.-smoothstep(.06,.16,k))*.6;
        return vec4(mix(vec3(.55,.5,.46)*(.7+.3*fbm(p*7.,3)),vec3(.08,.06,.05),1.-smoothstep(.06,.2,k)),1.); }` },
  { name:"Will-o'-the-wisp", from:"Will-o'-the-wisp (Codevember 2022)", blend:'add', glsl:`
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ float h=p.y*.5+.5, f=fbm(vec3(p.x*2.,p.y*2.-t*1.6,p.z*2.)+fbm(p*3.+t*.5,2)*.6,4), core=pow(max(dot(n,-V),0.),2.);
        float fl=smoothstep(.38,.8,f+(1.-h)*.45-.2)*core, sp=step(.985,h31(floor(p*30.+vec3(0.,-t*4.,0.))))*core;
        gEm=mix(vec3(.1,.45,1.6),vec3(.9,1.9,2.4),fl*fl)*fl*1.1+vec3(1.2,2.,2.6)*sp*1.6; return vec4(0.,0.,0.,clamp(max(fl,sp),0.,1.)); }` },
  { name:'Pigment clouds', from:'Pigment Clouds (Codevember 2022)', blend:'alpha', glsl:`
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ vec3 q=p*1.6, w=vec3(fbm(q+t*.05,3),fbm(q+5.2-t*.04,3),fbm(q+9.1+t*.03,3)); float d=fbm(q+w*1.8+t*.03,4);
        vec3 c=.5+.5*cos(6.2832*(w.x*1.6+w.y*.7+vec3(0.,.3,.6)+t*.01)); c*=c*1.3; float a=smoothstep(uK.x,uK.x+.34,d)*(.45+.55*pow(max(dot(n,-V),0.),.6));   /* saturated pigment, denser toward the middle */
        gLit=.8; gEm=c*a*.35; return vec4(c,min(a*1.25,.95)); }` },
  { name:'Glow cube (popping tiles)', from:'Glow Cube', blend:'opaque', shape:'cube', glsl:`
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ vec3 a=abs(toL(n)); vec2 uv=a.x>.5?p.yz:a.y>.5?p.xz:p.xy; vec2 f=fract(uv/.78*5.)-.5; vec3 cid=floor(p/.78*4.999)+.5;
        float pop=smoothstep(uK.x,uK.x+.1,noise(cid*.35+vec3(0.,0.,t*.25)))+step(.995,h31(cid+floor(t*3.))), bev=smoothstep(.5,.42,max(abs(f.x),abs(f.y)));
        gLit=.4; gEm=vec3(.5,.8,1.6)*pop*bev*(1.2+1.5*smoothstep(.35,0.,length(f)))+skyC(reflect(V,n),2.)*fres(n,V,3.)*.6; return vec4(vec3(.02,.025,.035)*bev,1.); }` },
  { name:'Glass caustics (morphing)', from:'Glass Caustics (morphing)', blend:'alpha', morph:true, glsl:`
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ vec3 hue=.5+.5*cos(6.2832*(t*.03+vec3(0.,.33,.67))); float th=max(dot(n,-V),0.);
        vec3 rf=vec3(skyC(refract(V,n,.69),1.).r,skyC(refract(V,n,.68),1.).g,skyC(refract(V,n,.667),1.).b)*mix(vec3(1.),hue,.6+.3*th);
        float F=.04+.96*fres(n,V,5.), cs=pow(max(noise(p*6.+t*.3)*.5+noise(p*13.-t*.2)*.5,0.),4.)*6.; gEm=mix(rf*(1.+cs*hue),skyC(reflect(V,n),0.),F); return vec4(0.,0.,0.,.88); }` },
  { name:'Tesseract (infinity mirror)', from:'Tesseract (Codevember)', blend:'opaque', shape:'cube', glsl:`
      float e2(vec3 q){ vec3 e=uHalf-abs(q); return e.x+e.y+e.z-min(e.x,min(e.y,e.z))-max(e.x,max(e.y,e.z)); }   /* distance to the nearest edge on the face q lies on */
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ vec3 rd=toL(V), ro=clamp(p,-uHalf*.999,uHalf*.999), acc=vec3(0.); float w=1.;   /* any model is a window into a mirrored box its own size */
        for(int b=0;b<6;b++){ vec3 tx=(sign(rd)*uHalf-ro)/rd; float tt=min(tx.x,min(tx.y,tx.z)); vec3 h=ro+rd*tt; float ed=e2(h);
          acc+=w*(.5+.5*cos(6.2832*(float(b)*.13+t*.05+vec3(0.,.33,.67))))*exp(-ed*ed*1500.)*2.5; vec3 m=1.-step(vec3(tt+1e-4),tx); rd*=1.-2.*m; ro=h; w*=uK.x; }
        float ed0=max(uHalf.x-abs(p.x),max(uHalf.y-abs(p.y),uHalf.z-abs(p.z)))<.01?e2(p):1.; gLit=.3; gEm=acc+vec3(2.4,2.,3.)*exp(-ed0*ed0*2500.)*1.5+skyC(reflect(V,n),1.)*fres(n,V,4.)*.5; return vec4(vec3(.02),1.); }` },
  { name:'Hollow (cut shells)', from:'Hollow (Codevember)', blend:'opaque', twoSided:true, glsl:`
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ bool outer=uSide>.5; vec3 v=vor(p*2.2+3.7);
        if(!outer){ float g=.55+.45*sqrt(max(.4-p.y*.8,0.)); gLit=.2; gEm=vec3(3.2,1.9,.9)*g*uK.x; return vec4(.9,.7,.5,1.); }   /* the lit volume inside, seen through the cuts */
        if(v.x<uK.y) discard;   /* windows cut in the outer shell only */
        float lines=0.; for(int i=0;i<5;i++){ vec3 ax=normalize(vec3(h31(vec3(i,1,1))-.5,h31(vec3(i,2,1))-.5,h31(vec3(i,3,1))-.5)); lines=max(lines,1.-smoothstep(.004,.012,abs(dot(p,ax)))); }   /* sketched construction lines */
        float hatch=step(.5,fract((p.x+p.y)*70.))*.14*(1.-max(dot(n,uSunL),0.)), rim=1.-smoothstep(uK.y,uK.y+.05,v.x);
        gLit=1.; gEm=vec3(2.8,1.6,.7)*rim*.6*uK.x; return vec4(vec3(.9,.89,.86)*(1.-.7*lines)*(1.-hatch),1.); }` },
  { name:'Fibonacci strands (torus)', from:'Fibonacci Strands (Generative 2026)', blend:'opaque', shape:'torus', glsl:`
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ float u=atan(p.z,p.x); vec2 q=vec2(length(p.xz)-.68,p.y); float v=atan(q.y,q.x), best=-1., ao=1., sid=0., pb=0.;
        for(int L=0;L<4;L++){ float N=(L==0?8.:L==1?13.:L==2?21.:34.)*uK.x, sg=L%2==0?1.:-1., a=(v+sg*(1.+float(L)*.5)*u+t*.04*sg)/6.2832*floor(N+.5), f=2.*fract(a)-1., pr=sqrt(max(1.-f*f,0.)), h=pr*(1.-float(L)*.16);   /* nested layers, wound both ways, in Fibonacci counts */
          if(h>best){ best=h; pb=pr; sid=floor(a)+float(L)*100.; } else ao*=1.-.4*smoothstep(best-.3,best,h); }   /* where strands cross, the lower ones fall into shadow */
        gLit=1.; return vec4(mix(vec3(.93,.89,.82),vec3(.74,.82,.92),fract(sid*.618034))*ao*(.35+.65*pb),1.); }` },
  { name:'Mirage card (holographic foil)', from:'Mirage (Codevember), the card only', blend:'opaque', shape:'card', sway:true, glsl:`
      vec3 wl(float l){ return clamp(vec3(exp(-pow((l-605.)/48.,2.))+.35*exp(-pow((l-420.)/22.,2.)),exp(-pow((l-545.)/42.,2.)),exp(-pow((l-455.)/34.,2.))),0.,1.); }   /* a wavelength (nm) as a colour */
      float gear(vec2 q,float r,float k,float a){ float an=atan(q.y,q.x), l=length(q); return max(l-r*(1.+.12*smoothstep(-.2,.2,sin(an*k+a))),r*.38-l); }   /* a toothed ring */
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ vec3 ln=toL(n), lv=toL(V); vec2 uv=p.xy/vec2(.62,1.);
        if(uHalf.z<.1&&abs(ln.z)<.5){ gLit=1.; return vec4(.75,.72,.68,1.); }   /* the card's edge */
        bool front=ln.z>0.; vec2 par=lv.xy/max(abs(lv.z),.25); float bd=uK.y, inner=step(max(abs(uv.x),abs(uv.y)),1.-bd);
        vec3 Rf=reflect(lv,ln); float ang=dot(Rf.xy,vec2(.45,.9));
        vec3 foil=wl(430.+260.*fract(ang*1.3+dot(uv,vec2(.35,.6))*.8+length(uv)*.4))*(.6+.4*fres(n,V,1.));   /* the border: a diffraction grating, the colour turns with the tilt */
        if(!front||inner<.5){ float rings=.5+.5*sin(length(uv)*60.-ang*20.); gLit=.4; gEm=foil*(.5+.5*rings)*uK.z; return vec4(.08,.08,.09,1.); }
        float zone=smoothstep(.15,.6,-lv.z), lam=uK.x+120.*ang, h=0.;   /* the hologram: gears at three depths behind the surface, seen with parallax, lit in one band of colour that slides with the angle */
        vec3 holo=vec3(0.);
        for(int k=0;k<3;k++){ float z=.1+.14*float(k); vec2 q=uv*vec2(.62,1.)+par*z; float sp=(k%2==0?1.:-1.)*t*.5;
          float g=min(min(gear(q-vec2(-.18,.32),.2,12.,sp),gear(q-vec2(.17,.02),.16,10.,-sp*1.2+.3)),gear(q-vec2(-.06,-.36),.13,8.,sp*1.5));
          float on=smoothstep(.012,-.004,g); holo+=wl(lam+float(k)*22.)*on*(1.-float(k)*.25); h+=on; }
        float rings=.25+.25*sin(length(uv*vec2(.62,1.))*90.+ang*30.);
        gLit=.25; gEm=(holo*1.6+wl(lam-40.)*rings*.25)*zone*uK.z+foil*.08; return vec4(vec3(.03,.03,.035),1.); }` },
  { name:'Melt (glossy drips)', from:'Melt (Codevember)', blend:'opaque', glsl:`
      float sm(float e,float x){ return smoothstep(e-.012,e+.012,x); }
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ float a=atan(p.z,p.x)*14./6.2832, id=floor(a), fk=fract(a)-.5, y0=.3+.12*noise(vec3(p.xz*2.,1.)), r1=h31(vec3(id,1.,7.)), r2=h31(vec3(id,2.,7.));
        float tip=y0-(.25+.9*r1)*(.55+.45*sin(t*uK.x*(.4+r2)+r2*6.)), w=.2*(.6+.4*r2)*mix(1.,.45,clamp((y0-p.y)/max(y0-tip,.01),0.,1.));   /* drips run down from the coat, thinning, with a bead at the tip */
        float drip=sm(abs(fk),w)*sm(tip,p.y)*sm(p.y,y0), bead=1.-sm(w*1.4+.04,length(vec2(fk*1.3,(p.y-tip)*2.2))), cov=max(max(sm(y0,p.y),drip),bead);
        vec3 R=reflect(V,n); float F=.04+.96*fres(n,V,5.); gLit=1.; gEm=(skyC(R,.4)*mix(.25,1.,F)+uSunC*pow(max(dot(R,uSunL),0.),200.)*2.)*cov*.8;
        return vec4(mix(vec3(.16,.15,.14)*(.7+.3*fbm(p*8.,3)),vec3(.85,.18,.3)*(.75+.25*fbm(p*3.+t*.1,2)),cov),1.); }` },
  { name:'Tension (clinging water)', from:'Tension (Codevember)', blend:'opaque', glsl:`
      vec3 ry(vec3 q,float a){ float c=cos(a), s=sin(a); return vec3(c*q.x+s*q.z,q.y,-s*q.x+c*q.z); }
      float box(vec3 q){ vec3 b=abs(q)-vec3(.4); return length(max(b,0.))+min(max(b.x,max(b.y,b.z)),0.)-.08; }   /* the floating object inside the water */
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ float k=floor(t/3.), ag=fract(t/3.)*3.; vec3 tp=normalize(vec3(sin(k*12.9),cos(k*7.3),sin(k*4.1)));   /* a tap every 3 s rings the water */
        float d=acos(clamp(dot(normalize(p),tp),-1.,1.)), rip=sin(d*28.-ag*9.)*exp(-ag*1.2*uK.x)*exp(-d*1.5); vec3 ln=toL(n); ln=normalize(ln+rip*.15*normalize(cross(ln,vec3(.3,1.,.2))));
        vec3 rr=refract(toL(V),ln,.75), q=p; float tt=0., an=t*.2; bool hit=false;
        for(int i=0;i<28;i++){ q=p+rr*tt; float sd=box(ry(q,an)); if(sd<.003){ hit=true; break; } tt+=sd; if(tt>2.2) break; }
        vec3 L=toL(uSunL), inner=skyC(rr,1.)*vec3(.7,.85,.9);
        if(hit){ vec2 e=vec2(.003,0.); vec3 on=normalize(vec3(box(ry(q+e.xyy,an))-box(ry(q-e.xyy,an)),box(ry(q+e.yxy,an))-box(ry(q-e.yxy,an)),box(ry(q+e.yyx,an))-box(ry(q-e.yyx,an))));
          inner=vec3(.9,.45,.12)*(uSunC*max(dot(on,L),0.)*.8+uAmbS*.6)*vec3(.75,.9,.95); }   /* seen through the water, tinted */
        float F=.03+.97*fres(n,V,5.); gLit=0.; gEm=mix(inner,skyC(reflect(V,n),0.),F)+vec3(.8,.9,1.)*max(rip,0.)*.3+uSunC*pow(max(dot(reflect(V,n),uSunL),0.),300.)*3.; return vec4(0.,0.,0.,1.); }` },
  { name:'Neural sphere (firing nodes)', from:'Neural Sphere', blend:'opaque', twoSided:true, glsl:`
      vec3 toW(vec3 v){ return v+2.*cross(uQ.xyz,cross(uQ.xyz,v)+uQ.w*v); }
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ vec3 ln=toL(n)*(uSide>.5?1.:-1.), q=p*3., i=floor(q), c1=vec3(0.), c2=vec3(0.); float d1=9., d2=9., id=0., id2=0.;
        for(int z=-1;z<=1;z++) for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec3 g=i+vec3(x,y,z), c=g+vec3(h31(g),h31(g+17.3),h31(g+41.9))*.8+.1; c-=ln*dot(c-q,ln); float d=dot(q-c,q-c);   /* nodes laid onto the surface here */
          if(d<d1){ d2=d1; c2=c1; id2=id; d1=d; c1=c; id=h31(g+5.1); } else if(d<d2){ d2=d; c2=c; id2=h31(g+5.1); } }
        vec3 ba=c1-c2; float al=clamp(dot(q-c2,ba)/dot(ba,ba),0.,1.); vec3 lp=c2+ba*al; float nr=.2, lr=.055, nd=sqrt(d1)/nr, ld=length(q-lp)/lr; if(nd>1.&&ld>1.) discard;
        bool isN=nd<=1.; vec3 off=isN?(q-c1)/nr:(q-lp)/lr; float bu=sqrt(max(1.-dot(off,off),0.)); vec3 nw=toW(normalize(ln*bu+off*.9));   /* rounded: a ball or a tube, not a flat disc */
        float f1=pow(max(sin(t*uK.x+id*60.),0.),30.), f2=pow(max(sin(t*uK.x+id2*60.),0.),30.), pulse=isN?0.:f2*smoothstep(.15,0.,abs(al-fract(t*1.5)))+f1*smoothstep(.15,0.,abs(1.-al-fract(t*1.5)));
        vec3 R=reflect(V,nw), alb=isN?vec3(.03,.035,.045):vec3(.2,.24,.3);
        gLit=0.; gEm=alb*(uSunC*max(dot(nw,uSunL),0.)+uAmbS*.6)+skyC(R,1.)*(.06+.94*fres(nw,V,4.))*.7+uSunC*pow(max(dot(R,uSunL),0.),150.)*1.5+vec3(.6,.85,1.6)*((isN?f1*3.:0.)+pulse*2.5); return vec4(0.,0.,0.,1.); }` },
  { name:'Bolt (lightning in glass)', from:'Bolt (Codevember 2026)', blend:'alpha', glsl:`
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ float s=fract(t/uK.x), ch=smoothstep(0.,.25,s)*(1.-smoothstep(.3,.45,s)), fl=exp(-pow((s-.27)*30.,2.));   /* charge, strike, fade: every 4 s */
        float f1=abs(noise(p*3.+vec3(0.,t*3.,0.))-.5), f2=abs(noise(p*5.-vec3(t*2.,0.,0.))-.5), arc=(exp(-f1*f1*3000.)+exp(-f2*f2*5000.)*.6)*max(ch,.2);
        float F=.04+.96*fres(n,V,5.); gEm=mix(skyC(refract(V,n,.7),1.)*.9,skyC(reflect(V,n),0.),F)+vec3(.6,.7,1.6)*arc*3.+vec3(2.5,2.6,3.)*fl*1.5; return vec4(0.,0.,0.,.8+.2*fl); }` },
  { name:'Plasma globe', from:'Plasma Globe, Plasma Dome', blend:'alpha', glsl:`
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ vec3 rd=toL(V), acc=vec3(0.); float tE=max(-2.*dot(p,rd),0.);   /* march the chord through the globe: filaments are zero-crossings of noise over direction, so they radiate from the core */
        for(int i=1;i<=14;i++){ vec3 q=p+rd*tE*float(i)/15.; float r=length(q), f=abs(noise(q/max(r,1e-3)*3.5+vec3(0.,t*.8,t*.3)+r*.6)-.5);
          acc+=vec3(1.,.35,1.6)*exp(-f*f*uK.x*1000.)*smoothstep(.12,.3,r)*(1.2-r)+vec3(1.6,.8,2.)*exp(-r*r*40.)*.15; }
        float c=abs(noise(normalize(p)*3.5+vec3(0.,t*.8,t*.3)+.6)-.5); gEm=acc*.25+vec3(1.4,.6,2.)*exp(-c*c*1800.)*1.5+skyC(reflect(V,n),0.)*fres(n,V,4.)*.5; return vec4(0.,0.,0.,.85); }` },
  { name:'Fire orb shield (flames in glass)', from:'Fire Orb Shield', blend:'premul', pad:1.3, glsl:`${GE_FOS_GLSL}
      /* ported from Fire Orb Shield: three flame layers seen through the glass (the back wall, an inner shell and the front at grazing angles), a dark soot pool in the
         lower half with a glowing line where it meets the flames, the glass rim flickering with the flames, a key-light highlight, crackles that race over the glass,
         and a halo. Left out: the floor, its smoke ring, the embers and the cast and burn-out cycle, which belong to the example's stage. */
      vec4 fx(vec3 p,vec3 n,vec3 V,float T){ return foShield(V,T,uK.x,uK.y,uK.z,uK.w,1.); }` },
  { name:'Shatter (high-speed burst)', from:'Shatter — High-Speed Burst', blend:'opaque', twoSided:true, glsl:`
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ float ph=fract(t*.12*uK.x), op=smoothstep(.15,.85,ph); vec3 v=vor(p*2.6+vec3(0.,0.,floor(t*.12*uK.x)*3.1));   /* pieces open along wandering cracks, then mend for the next burst */
        float cw=.015+op*.22*(.6+.8*fbm(p*5.,2)); if(uSide>.5&&v.y<cw) discard;   /* the cracks, wider as it bursts: you see the filling through them */
        if(uSide<.5){ gLit=.3; gEm=mix(vec3(3.,1.4,.4),vec3(1.2,.25,.06),op)*(1.2-op*.6); return vec4(.9,.6,.3,1.); }
        float edge=1.-smoothstep(cw,cw+.05,v.y); gLit=1.; gEm=vec3(2.,.9,.3)*edge*(1.-op*.5)*1.5+skyC(reflect(V,n),1.)*fres(n,V,4.)*.5;   /* hot torn edges */
        return vec4(mix(vec3(.75,.78,.82),vec3(.5,.55,.6),v.z)*(.85+.15*h31(vec3(v.z*99.))),1.); }` },
  { name:'Gravity well (lensing void)', from:'Gravity Well', blend:'opaque', glsl:`
      vec3 toW2(vec3 v){ return v+2.*cross(uQ.xyz,cross(uQ.xyz,v)+uQ.w*v); }
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ vec3 rd=toL(V); float b=length(cross(p,rd)), rh=.3*uK.x;   /* b: how close the line of sight passes the centre */
        if(b<rh){ gLit=0.; gEm=vec3(0.); return vec4(0.,0.,0.,1.); }   /* the event horizon */
        vec3 c=normalize(-(p-rd*dot(p,rd))); float bend=min(.25*uK.x/(b-rh*.8),2.5); vec3 d=normalize(rd+c*bend);   /* light bent toward the centre: the sky behind is warped into rings */
        vec3 col=skyC(toW2(d),0.)*(1.-exp(-(b-rh)*12.));
        float ty=-p.y/rd.y; if(ty>0.){ vec3 h=p+rd*ty; float r=length(h.xz); if(r>rh*1.4&&r<.95){ float a=atan(h.z,h.x)+t*1.2/r, sw=fbm(vec3(cos(a)*3.,r*9.,sin(a)*3.),3);   /* the accretion swarm, faster near the centre */
          col+=mix(vec3(2.4,.9,.25),vec3(3.,2.,1.2),smoothstep(.6,.2,r))*smoothstep(.45,.8,sw)*smoothstep(.95,.7,r)*1.4; } }
        gLit=0.; gEm=col; return vec4(0.,0.,0.,1.); }` },
  { name:'Stencil worlds cube', from:'Stencil Worlds Cube', blend:'opaque', shape:'cube', glsl:`
      vec3 worldC(int w,vec3 d,float t){ float sky=d.y*.5+.5;   /* each face is a window into its own world */
        if(w==0){ float du=.05*sin(d.x*9.+1.)+.03*sin(d.z*17.); return d.y<du-.05?vec3(.85,.6,.32)*(.7+.3*sin(d.x*40.+d.z*20.)):mix(vec3(1.,.75,.45),vec3(.35,.55,.9),sky)+vec3(3.,2.4,1.5)*pow(max(dot(d,normalize(vec3(.4,.25,.8))),0.),200.); }   /* desert */
        if(w==1){ if(d.y<0.){ vec2 s=d.xz/(-d.y+.02); return vec3(.03,.18,.3)*(.8+.4*noise(vec3(s*3.,t)))+vec3(1.)*step(.97,noise(vec3(s*8.,t*2.))); } return mix(vec3(.75,.85,.95),vec3(.2,.45,.85),sky); }   /* ocean */
        if(w==2) return vec3(.01,.01,.03)+vec3(1.)*step(.996,h31(floor(d*300.)))+vec3(.5,.2,.8)*smoothstep(.55,.9,fbm(d*3.,4))*.5;   /* deep space */
        if(w==3){ if(d.y<-.02){ vec2 g=d.xz/(-d.y)*2.+vec2(0.,t); vec2 f=abs(fract(g)-.5); return vec3(.05,0.,.1)+vec3(1.,.2,.9)*smoothstep(.45,.5,max(f.x,f.y))*2.; } return mix(vec3(.9,.2,.5),vec3(.05,.02,.15),sky*1.5)+vec3(2.,1.,.3)*smoothstep(.2,.18,length(d.xy-vec2(0.,.15)))*step(.5,fract(d.y*30.)); }   /* neon grid */
        vec3 v=vor(d*6.); return vec3(.05,.12,.25)*(.5+v.y*3.)+vec3(.4,.8,1.4)*(1.-smoothstep(0.,.05,v.y))*.6; }   /* crystal cave */
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ vec3 ln=toL(n), a=abs(ln); int w=a.x>.5?(ln.x>0.?0:1):a.y>.5?(ln.y>0.?2:2):(ln.z>0.?3:4);
        vec3 col=worldC(w,toL(V),t); vec2 fp=a.x>.5?p.yz:a.y>.5?p.xz:p.xy; float fr=1.-smoothstep(.0,.03,uHalf.x-max(abs(fp.x),abs(fp.y)));   /* a thin frame on the cube's edges */
        gLit=fr; gEm=col*(1.-fr)*uK.x; return vec4(vec3(.15),1.); }` },
];
/* each effect's own controls (after the original examples): shown in the panel only while that effect is on; up to four, passed as uK */

/* Predator Engine · the effect object: controls (GE_ORBCTL) and the system part (effects/orbfx_system.js, split out of effects/ge_orbfx.js in v136; the build joins the files in manifest order, so the code runs exactly as before) */
const GE_ORBCTL={
  'Plasma lightning':{ plRate:[1,0,4,.05,'Lightning: strikes (\u00d7)'], plInt:[1,0,3,.05,'Lightning: intensity (\u00d7)'], plWidth:[1,.3,3,.05,'Lightning: width (\u00d7)'] },
  'Vortex shield (ribbons)':{ vsSpin:[1.1,-4,4,.05,'Vortex: spin'], vsTwist:[2.2,0,6,.05,'Vortex: twist'], vsBands:[3,1,7,1,'Vortex: ribbons'], vsWarp:[1.2,0,3,.05,'Vortex: turbulence'] },
  'Fire orb':{ foSpeed:[1.5,0,5,.05,'Fire orb: flame speed'], foHeat:[1.45,0,6,.05,'Fire orb: fire intensity'] },
  'Energy shield (hex cells)':{ esScale:[5,1,12,.1,'Shield: pattern scale'], esRim:[1.2,0,6,.05,'Shield: rim'], esScan:[.5,0,3,.05,'Shield: scan band'], esRate:[1.5,0,8,.1,'Shield: impacts per second'] },
  'Magma (cracked plates)':{ mgCrack:[.09,.02,.3,.005,'Magma: crack width'], mgPulse:[1.6,0,6,.1,'Magma: pulse speed'], mgGlow:[1.5,0,4,.05,'Magma: crack glow'], mgSize:[3.2,1,8,.1,'Magma: plate count'] },
  'Volumetric light (core through a cage)':{ vlGlow:[1.6,0,5,.05,'Light: core brightness'], vlOpen:[.5,0,1,.01,'Light: cage openness'], vlShaft:[.45,0,3,.05,'Light: shaft strength'], vlLen:[.7,.1,1.5,.05,'Light: shaft length'] },
  'Dissolve (burn to ash)':{ dsSpeed:[.06,.01,.3,.005,'Dissolve: cycles per second'], dsEdge:[.06,.01,.2,.005,'Dissolve: burning edge width'] },
  'Plasma globe':{ pgSharp:[1.8,.3,5,.05,'Plasma: filament sharpness'] },
  'Bolt (lightning in glass)':{ btEvery:[4,1,12,.5,'Bolt: strike every (s)'] },
  'Glow cube (popping tiles)':{ gcPop:[.6,.3,.9,.01,'Glow cube: how few tiles pop'] },
  'Tesseract (infinity mirror)':{ tsFade:[.7,.3,.95,.01,'Tesseract: mirror reflectivity'] },
  'Neural sphere (firing nodes)':{ nsRate:[.8,.1,4,.05,'Neural: firing rate'] },
  'Fire orb shield (flames in glass)':{ fsSpeed:[1.5,0,5,.05,'Fire shield: flame speed'], fsHeat:[1.45,0,6,.05,'Fire shield: fire intensity'], fsSoot:[1,0,2,.01,'Fire shield: soot pool'], fsRim:[1,0,3,.05,'Fire shield: glass rim'] },
  'Shatter (high-speed burst)':{ shRate:[1,.2,3,.05,'Shatter: bursts per cycle (\u00d7)'] },
  'Gravity well (lensing void)':{ gwMass:[1,.3,2,.05,'Gravity well: mass'] },
  'Stencil worlds cube':{ swBright:[1,.2,2,.05,'Stencil cube: world brightness'] },
  'Hollow (cut shells)':{ hwGlow:[1,0,3,.05,'Hollow: inner light'], hwCut:[.32,.1,.6,.01,'Hollow: window size'] },
  'Fibonacci strands (torus)':{ fbCount:[1,.5,2,.05,'Fibonacci: strand count (\u00d7)'] },
  'Mirage card (holographic foil)':{ mgNm:[575,500,640,1,'Mirage: hologram colour (nm)'], mgBorder:[.08,.02,.2,.005,'Mirage: border'], mgBright:[1,.2,2,.05,'Mirage: brightness'] },
  'Melt (glossy drips)':{ mtSpeed:[1,0,4,.05,'Melt: drip speed'] },
  'Tension (clinging water)':{ tnDamp:[1,.2,3,.05,'Tension: how fast the ringing settles'] },
  'Pigment clouds':{ pcDens:[.28,0,.6,.01,'Pigment: thinness'] } };
{ const G=GameEngine.schema['Effect object'];
  G.orbColA={type:'color',v:'#ffffff',label:'Glow colour (tints the light)'}; G.orbColB={type:'color',v:'#ffffff',label:'Surface colour (tints the material)'}; G.orbSpeed=[1,0,4,.05,'Effect speed (×)']; G.orbDay=[3,0,12,.1,'Glow boost in daylight (the examples are lit for a dark scene)'];
  for(const E of GE_ORBFX){ const C=GE_ORBCTL[E.name]; if(!C) continue; E.ctl=Object.keys(C); for(const k of E.ctl){ const d=C[k]; G[k]={v:d[0],min:d[1],max:d[2],step:d[3],label:d[4],when:P=>P.orbFx===E.name}; } } }
GameEngine.schema['Effect object'].orbFx.options=[GE_ORBFX_OFF,...GE_ORBFX.map(e=>e.name)];
/* the effect object, a system of its own (v130): its state is the system's; the engine's old names read and write through to it (Predator.part) */
Predator.part('effects',{fields:['orbS','orbCT','orbG','orbLast','orbET','orbA','_pm'],methods:{
  /* shared meshes, built once each and only when an effect needs them; all are in the shape's own frame, about one unit across */
  orbShape(k){ const G=this.orbG||(this.orbG={sh:{},progs:{}}); if(G.sh[k]) return G.sh[k]; const P=[], N=[], I=[];
    const grid=(nu,nv,f)=>{ const b=P.length/3; for(let j=0;j<=nv;j++) for(let i=0;i<=nu;i++){ const r=f(i/nu,j/nv); P.push(...r[0]); N.push(...r[1]); }
      for(let j=0;j<nv;j++) for(let i=0;i<nu;i++){ const a=b+j*(nu+1)+i; I.push(a,a+1,a+nu+2,a,a+nu+2,a+nu+1); } };
    const box=(hx,hy,hz,s)=>{ const H=[hx,hy,hz]; for(let ax=0;ax<3;ax++) for(const sg of [-1,1]){ const u=(ax+1)%3, v=(ax+2)%3;
        grid(s,s,(a,b)=>{ const q=[0,0,0], nn=[0,0,0]; q[ax]=sg*H[ax]; q[u]=(a*2-1)*H[u]*sg; q[v]=(b*2-1)*H[v]; nn[ax]=sg; return [q,nn]; }); } };
    const tube=(c,nu,nv,r)=>grid(nu,nv,(a,b)=>{ const t=a*Math.PI*2, e=1e-3, p0=c(t), p1=c(t+e), T=V3.nrm(V3.sub(p1,p0)), Nn=V3.nrm(V3.crs(T,Math.abs(T[1])<.95?[0,1,0]:[1,0,0])), B=V3.crs(T,Nn), w=b*Math.PI*2, d=[Nn[0]*Math.cos(w)+B[0]*Math.sin(w),Nn[1]*Math.cos(w)+B[1]*Math.sin(w),Nn[2]*Math.cos(w)+B[2]*Math.sin(w)];
      return [[p0[0]+d[0]*r,p0[1]+d[1]*r,p0[2]+d[2]*r],d]; });
    if(k==='cube') box(.78,.78,.78,6); else if(k==='card') box(.62,1,.025,4);
    else if(k==='torus') tube(t=>[Math.cos(t)*.68,0,Math.sin(t)*.68],128,32,.3);
    else if(k==='knot') tube(t=>{ const r=(Math.cos(3*t)+2)*.27; return [r*Math.cos(2*t),-Math.sin(3*t)*.27,r*Math.sin(2*t)]; },384,20,.16);
    else { const g=FXR.geo.sph(128,80); for(let i=0;i<g.P.length;i+=3){ P.push(g.P[i]*2,(g.P[i+1]-.5)*2,g.P[i+2]*2); N.push(g.N[i],g.N[i+1],g.N[i+2]); } I.push(...g.I); }
    const vao=gl.createVertexArray(); gl.bindVertexArray(vao); const nv=P.length/3, VB=new Float32Array(nv*6); for(let i=0;i<nv;i++){ VB.set(P.slice(i*3,i*3+3),i*6); VB.set(N.slice(i*3,i*3+3),i*6+3); }
    const vb=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,vb); gl.bufferData(gl.ARRAY_BUFFER,VB,gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,3,gl.FLOAT,false,24,0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1,3,gl.FLOAT,false,24,12);
    const eb=gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,eb); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(I),gl.STATIC_DRAW); gl.bindVertexArray(quadVAO); return G.sh[k]={vao,count:I.length}; },
  orbProg(i){ const G=this.orbG; if(G.progs[i]) return G.progs[i];
    return G.progs[i]=geProgram(GE_HEAD+`in vec3 vW,vN,vL; layout(location=0) out vec4 o0; ${GE_COMMON} uniform samplerCube uSkyCube; uniform float uOrbT,uOpaque,uGlow,uSide,uAOnly,uAdd,uDayB,uPre,uRad,uPad; uniform vec3 uC; uniform vec4 uQ,uK; uniform vec3 uHalf,uCA,uCB;   /* uK: the effect's own controls; uCA / uCB: glow and surface colour */ vec3 gEm=vec3(0.); float gLit=0.;
      vec3 skyC(vec3 d,float lod){ return textureLod(uSkyCube,d,lod).rgb; }
      float fres(vec3 n,vec3 V,float p){ return pow(1.-max(dot(n,-V),0.),p); }
      vec3 tri(vec3 p){ vec3 w=pow(abs(p),vec3(6.)); return w/(w.x+w.y+w.z); }
      vec3 toL(vec3 v){ vec3 q=-uQ.xyz; return v+2.*cross(q,cross(q,v)+uQ.w*v); }
      vec3 orbEye(){ return toL(uEye-uC)/uRad; }   /* the camera in the object's own space (the object's radius = 1) */
      /* for effects that march their own ray: the ray in the object's own space. False on the wall that should draw nothing: the far wall while the camera is outside the
         (padded) mesh, the near wall while it is inside, so the whole ray is handled once. */
      bool orbRay(vec3 V,out vec3 ro,out vec3 rd){ ro=orbEye(); rd=normalize(toL(V)); bool inside=dot(ro,ro)<uPad*uPad; return (uSide>.5)!=inside; }
      float h31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }   /* no sine: the sine hash falls apart on many phone GPUs */
      vec3 vor(vec3 p){ vec3 i=floor(p), f=fract(p); float d1=8., d2=8., id=0.;
        for(int z=-1;z<=1;z++) for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec3 g=vec3(x,y,z), r=g+vec3(h31(i+g),h31(i+g+17.3),h31(i+g+41.9))-f; float d=dot(r,r); if(d<d1){ d2=d1; d1=d; id=h31(i+g+5.1); } else if(d<d2) d2=d; }
        return vec3(sqrt(d1),sqrt(d2)-sqrt(d1),id); }
      float hexEdge(vec2 uv){ vec2 r=vec2(1.,1.7320508), h=r*.5, a=mod(uv,r)-h, b=mod(uv-h,r)-h, g=dot(a,a)<dot(b,b)?a:b; g=abs(g); return .5-max(dot(g,normalize(r)),g.x); }
      ${GE_ORBFX[i].glsl}
      void main(){ vec3 n=normalize(vN); float dist=length(vW-uEye); vec3 V=(vW-uEye)/dist; bool nearWall=dot(n,V)<0.;
        /* which wall this is comes from the shape's own outward normal, not from triangle winding: uSide 1 = the wall facing us, 0 = the far wall seen from inside (normal turned to face us) */
        if(nearWall!=(uSide>.5)) discard; if(!nearWall) n=-n; vec4 c=fx(vL,n,V,uOrbT); vec3 col=gEm*uGlow*uCA*(1.+uDayB*dot(uAmbS,vec3(.2126,.7152,.0722)));   /* glows are boosted by how bright the sky is: none at night */
        if(gLit>0.){ int ci; float sh=geShadow(vW,n,ci); col+=c.rgb*uCB*(uSunC*max(dot(n,uSunL),0.)*sh+geSpot(vW,n)+mix(uAmbG,uAmbS,n.y*.5+.5))*gLit; }
        if(uAOnly>.5){ o0=vec4(0.,0.,0.,c.a>.35?min(dist,4.9e4):6.5e4); return; }   /* distance-only pass for see-through effects */
        vec3 fc=geFog(col*uExp,V,dist); if(uAdd>.5) fc-=geFog(vec3(0.),V,dist); else if(uPre>.5) fc-=(1.-c.a)*geFog(vec3(0.),V,dist);   /* premultiplied: the light it adds, plus fog only over what it covers */   /* light that is added: only what the fog lets through, no second helping of fog */
        o0=vec4(fc,uOpaque>.5?min(dist,4.9e4):c.a); }`,`#version 300 es
      precision highp float; layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; uniform mat4 uVP; uniform vec3 uC; uniform float uRad,uMorph,uPad; uniform vec4 uQ; ${GE_BEND} out vec3 vW,vN,vL;
      vec3 rot(vec4 q,vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
      void main(){ vec3 l=aP, nn=aN;
        if(uMorph>0.){ vec3 a=abs(aP); float m=max(a.x,max(a.y,a.z)); l=mix(aP,aP/m*.8,uMorph); vec3 cn=a.x>=a.y&&a.x>=a.z?vec3(sign(aP.x),0.,0.):a.y>=a.z?vec3(0.,sign(aP.y),0.):vec3(0.,0.,sign(aP.z)); nn=normalize(mix(aN,cn,uMorph*uMorph)); }   /* the sphere eased into a cube */
        l*=uPad; vL=l; vW=uC+rot(uQ,l)*uRad;   /* uPad > 1: the mesh is drawn larger than the object, for halos and lensing outside its edge */ vN=rot(uQ,nn); gl_Position=uVP*vec4(geBend(vW),1.); }`); },
  /* drawn after the water, into the finished scene: see-through effects then sit over whatever is behind them, sea included */
  orbDraw(P,U){ const o=this.G.orb, i=GE_ORBFX.findIndex(e=>e.name===P.orbFx); if(!o||i<0) return; if(this.orbLast!==P.orbFx){ if(this.orbLast!==undefined&&P.orbShape!==GE_ORB_SHAPES[0]){ P.orbShape=GE_ORB_SHAPES[0]; if(typeof refresh==='function'){ refresh(['orbShape']); save(); } } this.orbLast=P.orbFx; }   /* a new effect starts on its own model */
    const E=GE_ORBFX[i], ET=(this.orbET=(this.orbET||0)+(this.G.lastDt||.016)*(P.orbSpeed??1)), sk=['','sphere','cube','torus'][Math.max(0,GE_ORB_SHAPES.indexOf(P.orbShape))]||E.shape||'sphere', G=this.G.orbShape(sk), pr=this.G.orbProg(i), sp=P.orbSpin??1, T=this.G.time||0;
    const a=(this.orbA=(this.orbA||0)+(this.G.lastDt||.016)*.07*sp)*1, opq=E.blend==='opaque', yaw=E.sway?a*.3+.7*Math.sin(T*.4):a, tl=E.sway?.3*Math.sin(T*.7):0,
      cy=Math.cos(yaw*.5), sy=Math.sin(yaw*.5), cx=Math.cos(tl*.5), sx=Math.sin(tl*.5), q=[cy*sx,sy*cx,-sy*sx,cy*cx];   /* turn about up, then (the card) a tilt about its own x */
    const K=(E.ctl||[]).map(k=>+(P[k]??GE_ORBCTL[E.name][k][0])); while(K.length<4) K.push(1);
    const S=E.strips?(this.orbS&&this.orbS.E===E?this.orbS:(this.orbS={E,segs:[]})):null;   /* effects made of lines (bolts, strands): the entry makes segments in the object's own space each frame */
    if(S){ S.segs.length=0; E.strips(S,Math.min(this.G.lastDt||.016,.1)*(P.orbSpeed??1),P,K,(a,b,w,ca,cb,al,fl)=>S.segs.push([a,b,w,ca,cb,al,fl])); }
    geUse(pr,{...U,uC:o.c,uRad:o.s,uQ:q,uOrbT:ET,uK:K,uCA:hex2lin(P.orbColA||'#ffffff'),uCB:hex2lin(P.orbColB||'#ffffff'),uOpaque:opq?1:0,uAdd:E.blend==='add'?1:0,uPre:E.blend==='premul'?1:0,uPad:E.pad||1,uDayB:P.orbDay??3,uGlow:P.orbGlow??1,uMorph:E.morph&&sk==='sphere'?.5-.5*Math.cos(T*.35):0,uHalf:{cube:[.78,.78,.78],card:[.62,1,.025],torus:[.98,.3,.98],knot:[.9,.3,.9]}[sk]||[1,1,1],...(E.uni&&S?E.uni(S,P,K):{})});   /* uHalf: the model's half-size, for effects that need its box */ FXR.refl.bindCube(pr,'uSkyCube',this.G.sky.tex,12); gl.activeTexture(gl.TEXTURE0);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.bindVertexArray(G.vao);
    gl.disable(gl.CULL_FACE); const side=v=>gl.uniform1f(pr.u.uSide,v);
    if(opq){ gl.disable(gl.BLEND); gl.depthMask(true); if(E.twoSided){ side(0); gl.drawElements(gl.TRIANGLES,G.count,gl.UNSIGNED_SHORT,0); } side(1); gl.drawElements(gl.TRIANGLES,G.count,gl.UNSIGNED_SHORT,0); }   /* with holes, the inside wall first */
    else { gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFuncSeparate(E.blend==='add'||E.blend==='premul'?gl.ONE:gl.SRC_ALPHA,E.blend==='add'?gl.ONE:gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE); gl.uniform1f(pr.u.uAOnly,0);
      side(0); gl.drawElements(gl.TRIANGLES,G.count,gl.UNSIGNED_SHORT,0); side(1); gl.drawElements(gl.TRIANGLES,G.count,gl.UNSIGNED_SHORT,0); gl.colorMask(false,false,false,true); gl.blendEquation(gl.MIN); gl.uniform1f(pr.u.uAOnly,1); gl.drawElements(gl.TRIANGLES,G.count,gl.UNSIGNED_SHORT,0); gl.uniform1f(pr.u.uAOnly,0); gl.blendEquation(gl.FUNC_ADD); gl.colorMask(true,true,true,true);
      gl.disable(gl.BLEND); gl.depthMask(true); }   /* inside of the far wall first, then the near wall; then, where the effect is dense, its distance (kept if nearer), so fog and light shafts treat it as the near object it is */
    if(S&&S.segs.length) this.G.orbStrips(S.segs,o,q,U,P,E);
    gl.disable(gl.CULL_FACE); gl.bindVertexArray(quadVAO); },
  /* glowing strips, after Chroma Lightning's ribbons: each segment becomes a quad facing the camera, shaded with the example's core-and-halo profile and added to the scene
     through the fog. Segments [a, b, half-width, colour at a, colour at b, intensity, flare] are in the object's own space (radius 1) and turn with it. One draw. */
  orbStrips(segs,o,q,U,P,E){ const G=this.orbG, n=Math.min(segs.length,4000);
    if(!G.st){ const vao=gl.createVertexArray(); gl.bindVertexArray(vao); const mk=(loc,size)=>{ const b=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,b); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc,size,gl.FLOAT,false,0,0); return b; };
      G.st={vao,pb:mk(0,3),nb:mk(1,3),cb:mk(2,4),P:new Float32Array(24000*3),N:new Float32Array(24000*3),C:new Float32Array(24000*4),
        prog:geProgram(GE_HEAD+`in vec3 vN,vW; in vec4 vC; layout(location=0) out vec4 o0; ${GE_COMMON} uniform float uCore,uHalo,uDayB,uGlow; uniform vec3 uCA;
          void main(){ float u=abs(vN.x), halo=(exp(-u*u*2.2)-.11)*uHalo*1.1, core=exp(-u*u*45.)*uCore; vec3 c=vC.rgb*max(halo,0.)+mix(vC.rgb,vec3(1.),.55)*core;
            c*=vC.a*(vN.z>1.5?exp(-vN.y*vN.y*3.):1.)*uGlow*uCA*(1.+uDayB*dot(uAmbS,vec3(.2126,.7152,.0722))); float dist=length(vW-uEye); vec3 V=(vW-uEye)/dist;
            o0=vec4(geFog(c*uExp,V,dist)-geFog(vec3(0.),V,dist),0.); }`,`#version 300 es
          precision highp float; layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aC; uniform mat4 uVP; ${GE_BEND} out vec3 vN,vW; out vec4 vC;
          void main(){ vN=aN; vC=aC; vW=aP; gl_Position=uVP*vec4(geBend(aP),1.); }`)}; gl.bindVertexArray(quadVAO); }
    const T=G.st, Pa=T.P, Na=T.N, Ca=T.C, eye=U.uEye, R=o.s, c=o.c, x=q, w4=q[3];
    const W=l=>{ const u=[x[1]*l[2]-x[2]*l[1]+w4*l[0],x[2]*l[0]-x[0]*l[2]+w4*l[1],x[0]*l[1]-x[1]*l[0]+w4*l[2]]; return [c[0]+(l[0]+2*(x[1]*u[2]-x[2]*u[1]))*R,c[1]+(l[1]+2*(x[2]*u[0]-x[0]*u[2]))*R,c[2]+(l[2]+2*(x[0]*u[1]-x[1]*u[0]))*R]; };
    let k=0; for(let i=0;i<n;i++){ const sg=segs[i], a=W(sg[0]), b=W(sg[1]), d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]], m=[eye[0]-(a[0]+b[0])*.5,eye[1]-(a[1]+b[1])*.5,eye[2]-(a[2]+b[2])*.5];
      let s=[d[1]*m[2]-d[2]*m[1],d[2]*m[0]-d[0]*m[2],d[0]*m[1]-d[1]*m[0]]; const f=sg[2]*R/(Math.hypot(s[0],s[1],s[2])||1); s=[s[0]*f,s[1]*f,s[2]*f];
      const A0=[a[0]-s[0],a[1]-s[1],a[2]-s[2]], A1=[a[0]+s[0],a[1]+s[1],a[2]+s[2]], B0=[b[0]-s[0],b[1]-s[1],b[2]-s[2]], B1=[b[0]+s[0],b[1]+s[1],b[2]+s[2]], ca=sg[3], cb=sg[4], al=sg[5], fl=sg[6]?2:1;
      for(const [pp,uu,cc,vv] of [[A0,-1,ca,-1],[A1,1,ca,-1],[B1,1,cb,1],[A0,-1,ca,-1],[B1,1,cb,1],[B0,-1,cb,1]]){ Pa.set(pp,k*3); Na[k*3]=uu; Na[k*3+1]=vv; Na[k*3+2]=fl; Ca[k*4]=cc[0]; Ca[k*4+1]=cc[1]; Ca[k*4+2]=cc[2]; Ca[k*4+3]=al; k++; } }
    gl.bindVertexArray(T.vao); gl.bindBuffer(gl.ARRAY_BUFFER,T.pb); gl.bufferData(gl.ARRAY_BUFFER,Pa.subarray(0,k*3),gl.DYNAMIC_DRAW); gl.bindBuffer(gl.ARRAY_BUFFER,T.nb); gl.bufferData(gl.ARRAY_BUFFER,Na.subarray(0,k*3),gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER,T.cb); gl.bufferData(gl.ARRAY_BUFFER,Ca.subarray(0,k*4),gl.DYNAMIC_DRAW);
    geUse(T.prog,{...U,uCore:E.core??1.4,uHalo:E.halo??1,uDayB:P.orbDay??3,uGlow:P.orbGlow??1,uCA:hex2lin(P.orbColA||'#ffffff')});
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(false); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE,gl.ONE,gl.ZERO,gl.ONE);
    gl.drawArrays(gl.TRIANGLES,0,k); gl.disable(gl.BLEND); gl.depthMask(true); },
  orbNext(P,d){ const L=GE_ORBFX.map(e=>e.name), i=L.indexOf(P.orbFx); P.orbFx=L[((i<0?-1:i)+d+L.length)%L.length]; if(typeof refresh==='function'){ refresh(['orbFx']); save(); } },
  orbTick(dt,P){ if(P.orbCycle>0&&P.orbFx!==GE_ORBFX_OFF){ this.orbCT=(this.orbCT||0)+dt; if(this.orbCT>=P.orbCycle){ this.orbCT=0; this.G.orbNext(P,1); } }
    /* once per browser: give saved settings the bloom and god rays the engine now ships with (new visitors get them from the defaults) */
    if(!this._pm){ this._pm=1; try{ if(!localStorage.getItem('ge_post_v63')){ localStorage.setItem('ge_post_v63','1'); const S=state.game_engine.post; S.bloom=Math.max(S.bloom,.5); S.bloomThresh=Math.min(S.bloomThresh,1.35); if(!(S.rays>0)){ S.rays=.15; S.raySamples=40; } refresh(['bloom','bloomThresh','rays','raySamples'],'post.'); save(); } }catch(e){} } }
}});
CREDITS[0][1].push(['Game Engine effect viewer','Surface versions of FX Lab effects (energy shield, Fire Orb Shield, Vortex Shield, Chroma Lightning, Lava Flow, Magma, Reflect, Volumetric Light, Glitch Art, Dissolve, Will-o\'-the-wisp, Pigment Clouds, Glow Cube, Glass Caustics, Tesseract, Hollow, Fibonacci Strands, the Mirage card, Melt, Tension, Neural Sphere, Bolt, Plasma Globe, Fire Orb Shield, Shatter, Gravity Well, Stencil Worlds Cube) and a static cube-map mirror, shown one at a time on shared floating shapes (sphere, cube, card, torus, knot). Written for FX Lab; inspired by the original examples, no code copied from the Codevember sources.','','Game Engine']);
Predator.step('effects','effect object',function(dt,t,P){ this.orbTick(dt,P); },90);
Predator.keep('effects',['orbET','orbA','orbCT','orbS']);
Predator.freshIf('effects',function(){ this.orbET=0; this.orbA=0; this.orbCT=0; this.orbS=null; });


/* =====================================================================
   Game Engine · lights: sun light shafts, the player's spot lights, and the atmospheric sky.
   - Light shafts: two ways, from the library's examples.
       Screen-space (Light Shafts, GPU Gems 3 ch.13): the sky around the sun is blurred toward the sun's place on screen, so land, trees and clouds in front of it cut rays.
       Volumetric (after NVIDIA Volumetric Lighting): each pixel marches its view ray through the air and asks the sun's shadow cascades whether each step is lit,
       so shafts show through the canopy from any angle, not only when the sun is in view.
   - Spot lights (Volumetric Spotlight example): the player carries one in third and first person, three kinds, cycled with the Light button or the L key:
       Flashlight (lights surfaces only), Volumetric beam (Henyey-Greenstein scattering in drifting dust), Gobo projector (a pattern cut into the beam and the ground).
   - Atmospheric sky (Atmospheric Sky, GPU Gems 2 ch.16): Rayleigh + Mie single scattering. A small sky-view table (128 x 64, by height above the horizon and angle
     from the sun) is computed when the sun moves, and the sky cube is painted from it, so reflections, fog and the background all use the same sky.
   The shafts and spot volume are drawn at half resolution into one texture and added over the scene. Everything here costs nothing when switched off.
   ===================================================================== */
class LightingSystem extends PESystem { static key='lighting'; static needs=[];
  constructor(){ super('lighting',{label:'Lighting and shadows',file:'lighting/ge_lights.js',groups:['Shadows','Light shafts and spot lights']}); this._pm66=null; this.envSig=null; this.lx=null; this.lxOn=null; this.lxPx=null; this.prof=null; this.spotVol=null; }
  isOn(P){ return P.onShadows!==false; }
  /* the engine's old names go on working: they read and call through to this system */
  init(R){ this.R=R; this.G=R.engine; Predator.expose(this.G,this,{"_pm66": "_pm66", "envSig": "envSig", "lx": "lx", "lxOn": "lxOn", "lxPx": "lxPx", "prof": "prof", "spotVol": "spotVol"},{"lightsInit": "lightsInit", "spotU": "spotU", "obShaftU": "obShaftU", "pmGq": "pmGq", "pmBegin": "pmBegin", "pmClose": "pmClose", "pmPoll": "pmPoll", "pm0": "pm0", "pmSync": "pmSync", "pm": "pm", "pmEnd": "pmEnd", "profStart": "profStart", "spotNext": "spotNext", "spotLabel": "spotLabel", "lightsDraw": "lightsDraw", "lxU": "lxU", "atmSky": "atmSky"}); }
  lightsInit(){ if(this.lx) return this.lx; const LX={};
    /* half-resolution pass: sun shafts (either way) plus the spot light's beam, already exposed, added over the scene afterwards */
    LX.vol=geProgram(GE_HEAD+`in vec2 vUv; layout(location=0) out vec4 o; ${GE_COMMON} uniform vec3 uRo,uF,uR,uU; vec3 rayDir(vec2 uv){ vec2 q=(uv*2.-1.)*vec2(uAspect,1.); return normalize(uF*uZoom+q.x*uR+q.y*uU); }
      uniform sampler2D uScene; uniform vec4 uSh,uSun2,uSpV,uOb; uniform float uG; uniform vec2 uJit;
      float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
      /* one shadow tap per step (the cascades' own 2x2 filter): the march averages many steps, so the 9-tap soft filter surfaces use is not needed here */
      float sh1(vec3 p,vec2 jo){ if(uNC<=0) return 1.; float vd=dot(p-uEye,uCamF); int ci=-1; for(int i=0;i<4;i++){ if(i>=uNC) break; if(vd<uSplit[i]){ ci=i; break; } } if(ci<0) return 1.;
        mat4 M=ci==0?uC0:ci==1?uC1:ci==2?uC2:uC3; vec4 l=M*vec4(p,1.); vec3 q=l.xyz/l.w*.5+.5; if(any(lessThan(q,vec3(0.)))||any(greaterThan(q,vec3(1.)))) return 1.;
        vec2 off=vec2(float(ci%2),float(ci/2))*.5; return texture(uShadow,vec3(clamp(q.xy*.5+off+jo,off+.0005,off+.4995),q.z-.0015)); }   /* jo: a small turning offset per step, so coarse shadow texels do not show as stair steps */
      float hgN(float c,float g){ return (1.-g*g)/pow(max(1.+g*g-2.*g*c,1e-4),1.5); }   /* Henyey-Greenstein, 1 when g = 0 */
      void main(){ vec3 rd=rayDir(vUv); float D=texelFetch(uScene,ivec2(vUv*vec2(textureSize(uScene,0))),0).a, j=ign(gl_FragCoord.xy+uJit); vec3 acc=vec3(0.);
        if(uSh.x>1.5){   /* volumetric: march the view ray through the sun's shadow cascades */
          float tE=min(D,uSh.w), n=uSh.z, dt=tE/n, t=dt*j, s=0., tr=1., ext=uSh.y*.004, c0=geCloudSh(uEye+rd*min(tE,30.)), c1=geCloudSh(uEye+rd*tE);   /* cloud shadow changes slowly: read twice, blend between */
          for(int i=0;i<32;i++){ if(float(i)>=n) break; vec3 p=uEye+rd*t;
            float ja=j*6.2832+float(i)*2.4; float den=exp(-max(p.y,0.)/max(uFogH,60.)); s+=sh1(p,vec2(cos(ja),sin(ja))*(1.6/2048.))*mix(c0,c1,t/tE)*den*tr*smoothstep(0.,12.,t)*exp(-t/(uSh.w*.6))*dt;   /* rays thin out: the air dims what lies beyond it, far air counts less, and none right at the lens */
            tr*=exp(-den*ext*dt); t+=dt; }
          vec3 ins=uSunC*s*hgN(dot(rd,uSunL),uG)*uSh.y*.0006*max(uSunL.y*4.,0.)/(1.+max(uSunL.y*4.,0.)); acc+=ins/(1.+dot(ins,vec3(.3,.6,.1))*.8); }   /* soft roll-off: looking into the sun the rays glow instead of burning out */
        else if(uSh.x>.5&&uSun2.z>0.){   /* screen-space (GPU Gems 3 ch.13): sky near the sun, blurred toward it; anything in front of the sun cuts the rays */
          vec2 st=(uSun2.xy-vUv)/uSh.z, uv=vUv+st*j; float il=1., s=0.;
          for(int i=0;i<48;i++){ if(float(i)>=uSh.z) break; if(uv.x<0.||uv.x>1.||uv.y<0.||uv.y>1.) break; float sky=step(5.5e4,texture(uScene,uv).a);
            vec2 dd=(uv-uSun2.xy)*vec2(uAspect,1.); s+=sky*il*exp(-dot(dd,dd)/(uSun2.w*uSun2.w)); il*=.96; uv+=st; }
          acc+=uSunC*s/uSh.z*uSh.y*uSun2.z*.35; }
        if(uSpV.x>.5&&uSpP.w>.5){   /* the spot light's beam: scattering in dusty air, only inside the cone and through its pattern */
          float tE=min(D,uSpV.w), dt=tE/24., t=dt*j; vec3 s=vec3(0.);
          for(int i=0;i<24;i++){ vec3 p=uEye+rd*t, d=uSpP.xyz-p; float dl=length(d); vec3 L=d/dl; float sp=smoothstep(uSpD.w,uSpD.w+uSpK.x,dot(-L,uSpD.xyz));
            if(sp>0.){ float den=max(1.+uSpV.z*(spN(p.xz*.9+vec2(uSpK.z*.7,p.y*.6))+spN(p.zy*2.1-vec2(0.,uSpK.z))-1.)*1.6,0.); s+=vec3(sp*geGobo(-L)*den*hgN(dot(rd,L),.45)/(dl*dl+1.)*geSpotSh(p,1))*dt; }   /* the beam is shadowed too: shafts through leaves and past trunks */
            t+=dt; }
          acc+=uSpC*s*uSpV.y; }
        vec3 oa=vec3(0.); if(uOb.z>0.){ vec2 st=(uOb.xy-vUv)*uOb.w/24., uv=vUv+st*j; float il=1.;   /* light streaming out of a glowing effect object: its bright gaps blurred away from its centre (as in the Volumetric Light example) */
          for(int i=0;i<24;i++){ oa+=max(texture(uScene,uv).rgb-vec3(1.6),0.)*il; il*=.93; uv+=st; } oa*=uOb.z/24.; }
        o=vec4(acc*uExp+oa,min(D,6e4)); }`);   /* alpha: this pixel's distance, so the final pass can upsample without bleeding across edges */
    /* a 4x4-tap blur at quarter size (cheap: 1/16 of the pixels), weighted by distance so edges stay put: it turns the march's sampling noise into smooth light */
    LX.blur=geProgram(`#version 300 es
      precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D uL; uniform vec2 uPx;
      void main(){ vec4 c=texture(uL,vUv); float dc=max(c.a,.1), ws=0.; vec3 s=vec3(0.);
        for(int y=0;y<4;y++) for(int x=0;x<4;x++){ vec4 q=texture(uL,vUv+(vec2(x,y)-1.5)*uPx*1.5); float w=1./(.03+abs(q.a-dc)/dc); s+=q.rgb*w; ws+=w; }
        o=vec4(s/ws,c.a); }`);
    /* the atmospheric sky (Atmospheric Sky example): Nishita single scattering through a spherical atmosphere */
    const NISH=`const float Re=6360e3,Ra=6420e3,Hr=7994.,Hm=1200.,PI=3.14159265; uniform vec3 uSunA; uniform vec4 uAt; vec3 BR; float BM;
      vec2 rs(vec3 ro,vec3 rd,float r){ float b=dot(ro,rd), c=dot(ro,ro)-r*r, d=b*b-c; if(d<0.) return vec2(-1.); d=sqrt(d); return vec2(-b-d,-b+d); }
      vec3 trans(vec3 p,vec3 d){ float tl=rs(p,d,Ra).y, sl=tl/8., r=0., m=0.; for(int j=0;j<8;j++){ vec3 q=p+d*(sl*(float(j)+.5)); float h=length(q)-Re; if(h<0.) return vec3(0.); r+=exp(-h/Hr)*sl; m+=exp(-h/Hm)*sl; }
        return exp(-(BR*r+BM*1.1*m)); }
      void coef(){ BR=vec3(5.8e-6,13.5e-6,33.1e-6)*uAt.x; BM=21e-6*uAt.y; }`;
    LX.lut=geProgram(`#version 300 es
      precision highp float; in vec2 vUv; out vec4 o; ${NISH}
      void main(){ coef(); float az=vUv.x*PI, s=vUv.y*2.-1., el=sign(s)*s*s*PI*.5; vec3 rd=vec3(sin(az)*cos(el),sin(el),cos(az)*cos(el)), ro=vec3(0.,Re+2.,0.);
        float tmax=rs(ro,rd,Ra).y; vec2 g=rs(ro,rd,Re); if(g.x>0.) tmax=g.x; float sl=tmax/16., oR=0., oM=0.; vec3 sR=vec3(0.), sM=vec3(0.);
        for(int i=0;i<16;i++){ vec3 p=ro+rd*(sl*(float(i)+.5)); float h=length(p)-Re, hr=exp(-h/Hr)*sl, hm=exp(-h/Hm)*sl; oR+=hr; oM+=hm; vec3 at=exp(-(BR*oR+BM*1.1*oM))*trans(p,uSunA); sR+=at*hr; sM+=at*hm; }
        float mu=dot(rd,uSunA), g2=uAt.z*uAt.z, pR=3./(16.*PI)*(1.+mu*mu), pM=3./(8.*PI)*((1.-g2)*(1.+mu*mu))/((2.+g2)*pow(1.+g2-2.*uAt.z*mu,1.5));
        o=vec4(uAt.w*(sR*BR*pR+sM*BM*pM),1.); }`);
    LX.gen=geProgram(`#version 300 es
      precision highp float; in vec2 vUv; out vec4 o; ${FXR.glsl.cam} ${NISH} uniform sampler2D uLut; uniform vec3 uSunL,uGnd;
      vec3 lut(vec3 d){ float el=asin(clamp(d.y,-1.,1.)), s=sqrt(abs(el)/(PI*.5))*sign(el); vec2 a=normalize(vec2(d.x,d.z)+1e-6), b=normalize(uSunL.xz+1e-6);
        return texture(uLut,vec2(acos(clamp(dot(a,b),-1.,1.))/PI,s*.5+.5)).rgb; }
      void main(){ coef(); vec3 rd=rayDir(vUv), c; if(rd.y<0.){ vec3 hz=lut(normalize(vec3(rd.x,.01,rd.z))); c=uGnd*(hz*.8+trans(vec3(0.,Re+2.,0.),uSunA)*max(uSunL.y,0.)*uAt.w*.004); c=mix(c,hz,exp(rd.y*30.)); }
        else { c=lut(rd); float sd=dot(rd,uSunL); c+=smoothstep(.99985,.99993,sd)*trans(vec3(0.,Re+2.,0.),uSunA)*uAt.w*5.;   /* the sun's disc, bright enough to bloom */
          if(uSunL.y<.08){ vec3 q=floor(rd*350.); c+=step(.9986,fract(sin(dot(q,vec3(12.99,78.23,37.71)))*43758.5))*smoothstep(.06,-.12,uSunL.y)*vec3(.9,.95,1.); } }   /* stars at twilight */
        o=vec4(c,1.); }`);
    LX.lutT=fbo(128,64); return this.lx=LX; }

  /* the spot light the player carries: where it is and where it points, by camera mode */
  spotU(P){ if(!this._pm66){ this._pm66=1; try{ if(!localStorage.getItem('ge_perf_v66')){ localStorage.setItem('ge_perf_v66','1'); P.perfTarget=Math.min(P.perfTarget,25); } }catch(e){ } }   /* once: the new frame-rate floor */
    if(this.G.spotBtn&&this.G.spotBtn.textContent!==this.spotLabel(P)) this.G.spotBtn.textContent=this.spotLabel(P);
    const Y=this.G.ply, m=GE_SPOTS.indexOf(P.spot); if(m<1||!Y||!Y.on||Y.fly) return {uSpP:[0,0,0,0]};
    const fp=Y.fp, el=fp?Y.fpPitch-.04:Math.max(-.6,Math.min(.5,.42-Y.pitch*.75))-.28, ce=Math.cos(el), dir=[-Math.sin(Y.yaw)*ce,Math.sin(el),-Math.cos(Y.yaw)*ce], rt=[Math.cos(Y.yaw),0,-Math.sin(Y.yaw)],
      H=typeof GP_HALF!=='undefined'?GP_HALF:.48, R=typeof GP_R!=='undefined'?GP_R:.35, p=Y.pos, up=fp?H+R*.35-.22:H*.7, sd=fp?.28:.38, fw=fp?.15:.45,
      pos=[p[0]+rt[0]*sd+dir[0]*fw,p[1]+up+dir[1]*fw,p[2]+rt[2]*sd+dir[2]*fw],
      K=[[20,.35,'#ffe6c4'],[15,.22,'#fff0d8'],[22,.05,'#fffaf0']][m-1], ang=K[0]*(P.spotAngle??1)*Math.PI/180, c=hex2lin(K[2]), pw=P.spotPower??80, t=(this.G.time||0);
    this.spotVol=m>1?[1,(P.spotFog??.5)*.05*(m===3?.8:1),P.spotDust??.7,P.spotRange??45]:[0,0,0,0];
    return {uSpP:[...pos,1],uSpD:[...dir,Math.cos(ang)],uSpK:[(1-Math.cos(ang))*K[1],m===3?1+Math.max(0,GE_GOBOS.indexOf(P.gobo)):0,t*(P.goboSpin??.4),Math.tan(ang)],uSpC:[c[0]*pw,c[1]*pw,c[2]*pw]}; }
  /* screen place, strength and length of the light shafts from an effect object that asks for them (shafts:true in GE_ORBFX) */
  obShaftU(P,eye,cam,zoom,aspect){ const o=this.G.orb, E=typeof GE_ORBFX!=='undefined'&&GE_ORBFX.find(e=>e.name===P.orbFx); if(!o||!E||!E.shafts||P.onEffect===false) return [0,0,0,0];   /* v139: the Effect object switch turns its light shafts off too */ const d=V3.sub(o.c,eye), z=V3.dot(d,cam.f); if(z<1) return [0,0,0,0];
    return [V3.dot(d,cam.r)/aspect/z*zoom*.5+.5,V3.dot(d,cam.u)/z*zoom*.5+.5,P.vlShaft??.45,P.vlLen??.7]; }
  /* timing each pass on the device itself (iPhone browsers have no GPU timer queries): while on, each mark waits for the GPU to finish (a 1-pixel read) and
     books the time since the last mark to its pass. It slows those frames, so it runs for 30 frames when asked, then shows the averages in the read-out. */
  /* GPU timers (EXT_disjoint_timer_query_webgl2), where the browser has them: each pass gets its own query, read a few frames later, so the profile no longer
     stalls the GPU after every pass. Without them, each pass is timed by waiting for the GPU (pmSync). */
  pmGq(f){ const G=this.prof&&this.prof.gq; if(!G) return; try{ f(G); }catch(e){ this.prof.gq=null; } }
  pmBegin(G){ const q=gl.createQuery(); gl.beginQuery(G.ext.TIME_ELAPSED_EXT,q); G.open=q; }
  pmClose(G,lab){ if(!G.open) return; gl.endQuery(G.ext.TIME_ELAPSED_EXT); G.pend.push({q:G.open,lab}); G.open=null; }
  pmPoll(G){ const dis=gl.getParameter(G.ext.GPU_DISJOINT_EXT); while(G.pend.length){ const p=G.pend[0]; if(!gl.getQueryParameter(p.q,gl.QUERY_RESULT_AVAILABLE)) break; G.pend.shift();
      if(!dis){ G.acc[p.lab]=(G.acc[p.lab]||0)+gl.getQueryParameter(p.q,gl.QUERY_RESULT)/1e6; G.n[p.lab]=(G.n[p.lab]||0)+1; } gl.deleteQuery(p.q); } }
  pm0(){ const R=this.prof; if(!R||!R.on) return; if(R.gq){ this.pmGq(G=>{ if(!G.drain) this.pmBegin(G); }); if(R.gq){ R.t0=performance.now(); return; } } this.pmSync(); R.t0=performance.now(); }
  pmSync(){ const R=this.prof, fb=gl.getParameter(gl.FRAMEBUFFER_BINDING); gl.bindFramebuffer(gl.FRAMEBUFFER,null); gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,R.px||(R.px=new Uint8Array(4))); gl.bindFramebuffer(gl.FRAMEBUFFER,fb); }
  pm(lab){ const R=this.prof; if(!R||!R.on||R.t0==null) return; if(R.gq){ this.pmGq(G=>{ if(!G.drain){ this.pmClose(G,lab); this.pmBegin(G); } }); if(R.gq){ const now=performance.now(); R.acc[lab]=(R.acc[lab]||0)+now-R.t0; R.t0=now; return; } } this.pmSync(); const now=performance.now(); R.acc[lab]=(R.acc[lab]||0)+now-R.t0; R.t0=now; }
  pmEnd(){ const R=this.prof; if(!R||!R.on) return;
    if(R.gq){ let done=false; this.pmGq(G=>{ this.pmClose(G,'frame end'); this.pmPoll(G); if(!G.drain){ R.f=(R.f||0)+1; if(R.f>=30) G.drain=1; return; } G.drain++; if(G.pend.length&&G.drain<90) return;
        const E=Object.entries(G.acc).filter(([k])=>k!=='frame end').map(([k,v])=>[k,v/(G.n[k]||1)]), tot=E.reduce((a,b)=>a+b[1],0); R.on=false; R.n=R.f;
        R.res=E.map(([k,v])=>k+' '+v.toFixed(2)).join(' \u00b7 ')+' \u00b7 total '+tot.toFixed(2)+' \u00b7 gpu timers 1'; done=true; }); if(R.gq||done) return; }
    R.f=(R.f||0)+1; if(R.f>=30){ R.on=false; R.n=R.f; const E=Object.entries(R.acc).map(([k,v])=>[k,v/R.f]), tot=E.reduce((a,b)=>a+b[1],0);
      R.res=E.map(([k,v])=>k+' '+v.toFixed(1)).join(' \u00b7 ')+' \u00b7 total '+tot.toFixed(1); } }
  profStart(){ const ext=gl.getExtension('EXT_disjoint_timer_query_webgl2'); this.prof={on:true,f:0,acc:{},res:this.prof&&this.prof.res||'',gq:ext?{ext,open:null,pend:[],acc:{},n:{},drain:0}:null}; }
  spotNext(P){ P.spot=GE_SPOTS[(GE_SPOTS.indexOf(P.spot)+1)%GE_SPOTS.length]; if(this.G.spotBtn) this.G.spotBtn.textContent=this.spotLabel(P); return P.spot; }
  spotLabel(P){ return ['Light','Torch','Beam','Gobo'][Math.max(0,GE_SPOTS.indexOf(P.spot))]; }

  /* shafts and the spot's beam at half resolution, added over the finished scene (its alpha, the distance, is left alone) */
  lightsDraw(P,U,eye,cam,zoom,aspect,w,h){ this.lxOn=0; const ob=this.obShaftU(P,eye,cam,zoom,aspect), L0=this.G.sunL||[0,1,0], sm=L0[1]>-.02?GE_SHAFTS.indexOf(P.shafts):0, sv=this.spotVol||[0,0,0,0], spOn=U.uSpP&&U.uSpP[3]>0&&sv[0]>0; if(sm<1&&!spOn&&!ob[2]) return;   /* no sun, no shafts */
    const LX=this.lightsInit(), hw=Math.max(8,w>>2), hh=Math.max(8,h>>2);   /* quarter resolution (1/16 of the pixels): shafts and beams are soft, the final pass upsamples by depth */ if(!LX.half||LX.half.w!==hw||LX.half.h!==hh){ if(LX.half){ LX.half.dispose(); LX.half2.dispose(); } LX.half=fbo(hw,hh); LX.half2=fbo(hw,hh); LX.half.w=hw; LX.half.h=hh; }
    let sun2=[0,0,0,.05]; const L=this.G.sunL||[0,1,0];
    if(sm===1){ const z=V3.dot(L,cam.f); if(z>.05){ const u=V3.dot(L,cam.r)/aspect/z*zoom*.5+.5, v=V3.dot(L,cam.u)/z*zoom*.5+.5, e=Math.min(u+.3,1.3-u,v+.3,1.3-v); sun2=[u,v,Math.max(0,Math.min(1,e/.3))*Math.min(1,z*4),.11]; } }
    pass(LX.vol,{...U,...FXR.camU(eye,cam,zoom,aspect),uScene:{tex:this.G.fin.tex},uSh:[sm<1?0:sm,P.shaftI??1,sm===2?(P.shaftSteps??16):40,P.shaftDist??160],uSun2:sun2,uSpV:spOn?sv:[0,0,0,0],uOb:ob,uJit:this.G.taaOn?[((this.G.frameN|0)%8)*7.13,((this.G.frameN|0)%8)*3.71]:[0,0],   /* with TAA the noise moves every frame and the blend averages it */uG:P.shaftG??.6},LX.half);
    pass(LX.blur,{uL:{tex:LX.half.tex},uPx:[1/hw,1/hh]},LX.half2); this.lxOn=1; this.lxPx=[1/hw,1/hh]; }
  lxU(){ return this.lxOn?{uLx:{tex:this.lx.half2.tex},uLxK:[1,...this.lxPx]}:{uLx:{tex:FXR.refl.dummy2D().tex},uLxK:[0,0,0]}; }

  /* the atmospheric sky into the sky cube; returns true when it did the job */
  atmSky(P,L,gnd){ const LX=this.lightsInit(), at=[P.atmRayleigh??1,P.atmMie??1,P.atmMieG??.76,P.atmSun??9], sa=[0,L[1],Math.hypot(L[0],L[2])],
      sig='atm'+at.join(',')+sa.map(x=>x.toFixed(3)).join(',')+gnd.join(',');
    if(sig===this.envSig) return; this.envSig=sig;
    pass(LX.lut,{uSunA:sa,uAt:at},LX.lutT);
    for(let i=0;i<6;i++){ const b=FXR.refl.faceBasis(i); pass(LX.gen,{uLut:{tex:LX.lutT.tex},uSunA:sa,uAt:at,uSunL:L,uGnd:gnd,uRo:[0,0,0],uF:b.f,uR:b.r,uU:b.u,uAspect:1,uZoom:1},this.G.sky.faces[i]); }
    this.G.sky.mip(); }
}
Predator.forward('lighting',{"lightsInit": "lightsInit", "spotU": "spotU", "obShaftU": "obShaftU", "pmGq": "pmGq", "pmBegin": "pmBegin", "pmClose": "pmClose", "pmPoll": "pmPoll", "pm0": "pm0", "pmSync": "pmSync", "pm": "pm", "pmEnd": "pmEnd", "profStart": "profStart", "spotNext": "spotNext", "spotLabel": "spotLabel", "lightsDraw": "lightsDraw", "lxU": "lxU", "atmSky": "atmSky"});   /* the engine's old method names, usable from load (see Predator.forward) */
Predator.freshIf('lighting',function(){ this.shDirty=true; this.spSig=null; });   /* shadow bands and the spot light's map are drawn again on the first frame */

/* =====================================================================
   Game Engine · weather (after the Blizzard & Storms example): rain, storm, hail, snow, blizzard, sandstorm, ash and fire.
   Global: everywhere, with its haze and dimmed sun. Regional: falls only under the clouds (read from the cloud-shadow map), so it follows them.
   Cheap by design: nothing is simulated or stored. Each particle's place is worked out in the vertex shader from its number, the wind and the time,
   wrapped into a box that travels with the camera; one instanced draw, capped count, nothing at all when the weather is Off.
   ===================================================================== */
/* kind: 0 streak (rain), 1 flake (snow, ash), 2 pellet (hail), 3 grain (sand) | n: particles | box: metres around the camera | fall, wind: m/s |
   size, len: metres | col: rgb, a | haze: extra fog | sun: how much sunlight is left | glow: share of embers (ash) */
const GE_WX={
  'Rain':        {kind:0,n:7000,box:16,fall:9, wind:2, size:.02,len:.55,col:[.8,.86,.95,.5],haze:3,sun:.55},
  'Storm':       {kind:0,n:11000,box:16,fall:12,wind:7, size:.024,len:.75, col:[.78,.84,.94,.55], haze:6,sun:.3, flash:1},
  'Hail':        {kind:2,n:3000,box:16,fall:14,wind:3, size:.03,len:0,  col:[.92,.95,1,.9],   haze:3,sun:.5},
  'Snow':        {kind:1,n:7000,box:22,fall:1.1,wind:.8,size:.035,len:0,  col:[1,1,1,.85],      haze:3,sun:.75},
  'Blizzard':    {kind:1,n:12000,box:18,fall:2.2,wind:9, size:.03,len:0, col:[.95,.97,1,.8],   haze:9,sun:.45},
  'Sandstorm':   {kind:3,n:12000,box:20,fall:.4,wind:11,size:.018,len:.1, col:[.78,.6,.38,.6], haze:11,sun:.5,fog:[.75,.58,.38]},
  'Ash and fire':{kind:1,n:6000,box:22,fall:.7,wind:1.5,size:.03,len:0,  col:[.25,.22,.2,.8],  haze:5,sun:.55,fog:[.45,.3,.22],glow:.12} };
const GE_WX_LIST=['Off',...Object.keys(GE_WX)], GE_WX_MODE=['Global','Regional (follows the clouds)'];
GameEngine.schema.Weather={ weather:{v:'Off',options:GE_WX_LIST,label:'Weather'}, wxMode:{v:GE_WX_MODE[0],options:GE_WX_MODE,label:'Where it falls'},
  wxDensity:[1,0,2.5,.05,'Amount (×)'], wxWind:[1,0,3,.05,'Wind (×)'], wxDir:[30,0,360,5,'Wind from (°)'], wxHaze:[1,0,3,.05,'Haze (×)'],
  _note:'After the Blizzard & Storms example. Global weather covers the world and dims the sun; Regional only falls under clouds and moves with them (use the volumetric cloud sky).' };
class WeatherSystem extends PESystem { static key='weather'; static needs=[];
  constructor(){ super('weather',{label:'Weather',file:'weather/ge_weather.js',groups:['Weather']}); this.prog=null; this.flash=0; this.n=0; }
  isOn(P){ return !!GE_WX[P.weather]; }
  /* the old engine names go on working (render2 calls wxApply, the water pass calls wxDraw); the flash is kept and cleared for repeatable shots */
  init(R){ this.R=R; const G=R.engine; Predator.expose(G,this,{wxFlash:'flash',wxN:'n'},{wxApply:'apply',wxDraw:'draw'});
    Predator.keep('weather',['wxFlash']); Predator.freshIf('weather',()=>{ this.flash=0; }); }
  program(){ if(this.prog) return this.prog;
    const prog=geProgram(GE_HEAD+`in vec2 vQ; in float vA, vG; in vec3 vW; layout(location=0) out vec4 o0; ${GE_COMMON} uniform vec4 uWCol; uniform int uKind; uniform float uReg;
      void main(){ float a;
        if(uKind==0) a=(1.-abs(vQ.x))*smoothstep(1.,.3,abs(vQ.y));                        /* a thin streak */
        else if(uKind==2) a=smoothstep(1.,.55,length(vQ));                                  /* a hard pellet */
        else a=smoothstep(1.,.2,length(vQ));                                               /* a soft flake or grain */
        a*=vA*uWCol.a; if(uReg>.5) a*=clamp((1.-geCloudSh(vW))/max(uCSp.y,.05),0.,1.);     /* regional: only under the clouds */
        if(a<.004) discard; vec3 c=uWCol.rgb*(uSunC*.35*max(uSunL.y,0.)+mix(uAmbG,uAmbS,.7))*1.4+vec3(4.,1.5,.4)*vG;   /* lit by the sky; embers glow */
        o0=vec4(c*uExp,max(a,vG*vA)); }`,`#version 300 es
      precision highp float; uniform mat4 uVP; uniform vec3 uEye; uniform float uT,uBox,uFall,uSize,uLen,uGlow; uniform vec3 uWv; ${GE_BEND} out vec2 vQ; out float vA, vG; out vec3 vW;
      float h(float n){ vec3 p=fract(vec3(n)*vec3(.1031,.1030,.0973)); p+=dot(p,p.yzx+33.33); return fract((p.x+p.y)*p.z); }
      void main(){ float s=float(gl_InstanceID); vec3 r=vec3(h(s),h(s+17.3),h(s+41.9)); int v=gl_VertexID; vec2 c=vec2(v==1||v==4||v==5?1.:-1.,v==2||v==3||v==5?1.:-1.); vQ=c;
        vec3 vel=uWv*(.8+.4*r.z)+vec3(0.,-uFall*(.75+.5*r.y),0.), g=vec3(sin(uT*.9+s*.7),sin(uT*1.3+s)*.3,cos(uT*.8+s*1.3))*length(uWv)*.12;   /* gusts */
        vec3 p=r*uBox+vel*uT+g; p=mod(p-uEye+uBox*.5,uBox)+uEye-uBox*.5;   /* wrapped into a box that moves with the camera */
        vec3 V=normalize(p-uEye), rt=normalize(cross(V,vec3(0.,1.,0.))), up=cross(rt,V), w;
        if(uLen>0.){ vec3 d=normalize(vel), sd=normalize(cross(d,V)); w=p+sd*c.x*uSize+d*c.y*uLen; } else w=p+(rt*c.x+up*c.y)*uSize*(.7+.6*r.x);
        float dc=length(p-uEye); vA=smoothstep(uBox*.5,uBox*.3,dc)*smoothstep(1.,3.,dc)*(uLen>0.?.55:1.);   /* none right at the lens: near streaks would be huge */ vG=step(1.-uGlow,r.z)*(.6+.4*sin(uT*6.+s)); vW=p;
        gl_Position=uVP*vec4(geBend(w),1.); }`);
    return this.prog=prog; }
  /* the weather's haze and dimmed sun, applied to every lit surface (regional weather: half, since it is patchy) */
  apply(P,U){ const W=GE_WX[P.weather]; if(!W) return; const k=(P.wxMode===GE_WX_MODE[1]?.5:1)*(P.wxHaze??1);
    U.uFog=(U.uFog||0)+W.haze*.0012*k; const sk=1-(1-W.sun)*Math.min(k,1); if(U.uSunC) U.uSunC=U.uSunC.map(x=>x*sk);
    if(W.fog&&U.uFogC) U.uFogC=U.uFogC.map((x,i)=>x+(W.fog[i]*(U.uSunC?1:1)-x)*Math.min(.6*k,1));
    if(W.flash){ const dt=this.R.engine.lastDt||.016, f=this.flash=Math.max(0,this.flash-dt*4); if(geRnd()<dt*.15) this.flash=1;   /* storms: now and then the whole sky flashes */
      if(f>0&&U.uAmbS){ U.uAmbS=U.uAmbS.map(x=>x+f*1.5); U.uAmbG=U.uAmbG.map(x=>x+f*.8); } } }
  draw(P,U,VP){ const W=GE_WX[P.weather]; if(!W) return; const prog=this.program(), n=Math.min(14000,Math.round(W.n*(P.wxDensity??1))); if(n<1) return;
    const a=(P.wxDir??30)*Math.PI/180, ws=W.wind*(P.wxWind??1);
    geUse(prog,{...U,uVP:VP,uT:this.R.engine.time||0,uBox:W.box,uFall:W.fall,uSize:W.size,uLen:W.len,uGlow:W.glow||0,uWv:[-Math.sin(a)*ws,0,-Math.cos(a)*ws],uWCol:W.col,uKind:{i:W.kind},uReg:P.wxMode===GE_WX_MODE[1]?1:0});
    gl.enable(gl.DEPTH_TEST); gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);
    gl.bindVertexArray(emptyVAO); gl.drawArraysInstanced(gl.TRIANGLES,0,6,n); gl.disable(gl.BLEND); gl.depthMask(true); gl.bindVertexArray(quadVAO);
    this.n=n; }
}Predator.forward('weather',{wxApply:'apply',wxDraw:'draw'});   /* the engine's old method names, usable from load (see Predator.forward) */


/* =====================================================================
   Game Engine · temporal anti-aliasing (TAA): reuse the last frame.
   Each frame the projection is nudged by a sub-pixel amount (a Halton 2,3 sequence over 8 frames). The finished image is blended with the previous
   result, found again by reprojecting each pixel through the previous camera (its distance is in the scene's alpha), and clamped to the colours
   around it this frame, so moving things do not smear. Edges, grass and thin lines settle into smooth, steady lines; the noisy passes
   (light shafts, spot beam) vary their noise per frame so the blend averages it away.
   Off: one switch, and nothing is allocated or drawn.
   ===================================================================== */
/* temporal anti-aliasing (v133): a part of the renderer system; its own state (taa, taaJ) lives in the system, everything else is reached through the engine (this.G) */
Predator.part('renderer',{fields:["taa", "taaJ"],methods:{
  /* the sub-pixel nudge for this.G frame, in clip space (added to the projection's third column) */
  taaJitter(Pm,w,h){ if(!this.G.taaOn){ this.taaJ=[0,0]; return Pm; } const H=(i,b)=>{ let f=1,r=0; while(i>0){ f/=b; r+=f*(i%b); i=Math.floor(i/b); } return r; }, k=(this.G.frameN|0)%8+1,
      jx=(H(k,2)-.5)*2/w, jy=(H(k,3)-.5)*2/h, P=Pm.slice(); P[8]+=jx; P[9]+=jy; this.taaJ=[jx,jy]; return P; },
  taaInit(w,h){ const T=this.taa||(this.taa={});
    if(!T.prog) T.prog=geProgram(GE_HEAD+`in vec2 vUv; out vec4 o; ${FXR.glsl.cam} uniform sampler2D uCur,uHist,uScene; uniform vec3 uPRo,uPF,uPR,uPU; uniform vec2 uPx; uniform float uBlend;
      vec3 tm(vec3 c){ return c/(1.+dot(c,vec3(.3,.59,.11))); } vec3 itm(vec3 c){ return c/max(1.-dot(c,vec3(.3,.59,.11)),.02); }   /* blend in a compressed range, so one bright pixel cannot flicker */
      void main(){ vec3 c=tm(texture(uCur,vUv).rgb), mn=c, mx=c;
        for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ if(x==0&&y==0) continue; vec3 s=tm(texture(uCur,vUv+vec2(x,y)*uPx).rgb); mn=min(mn,s); mx=max(mx,s); }
        float d=texelFetch(uScene,ivec2(vUv*vec2(textureSize(uScene,0))),0).a; vec3 wp=uRo+rayDir(vUv)*min(d,5e4), q=wp-uPRo; float z=dot(q,uPF);   /* where this.G pixel was last frame */
        vec2 pu=vec2(dot(q,uPR)/uAspect,dot(q,uPU))/max(z,1e-3)*uZoom*.5+.5; float ok=step(0.,z)*step(0.,pu.x)*step(pu.x,1.)*step(0.,pu.y)*step(pu.y,1.);
        vec3 h=clamp(tm(texture(uHist,pu).rgb),mn,mx); o=vec4(itm(mix(c,h,uBlend*ok)),1.); }`);
    if(!T.cur||T.w!==w||T.h!==h){ for(const k of ['cur','a','b']) if(T[k]) T[k].dispose(); T.cur=fbo(w,h); T.a=fbo(w,h); T.b=fbo(w,h); T.w=w; T.h=h; T.valid=false; }
    return T; },
  /* blend this.G frame (in T.cur) with the history, write the result to the history and to out */
  taaResolve(P,eye,cam,zoom,aspect,scT,out){ const T=this.taa, prev=this.G.pcamPrev||{ro:eye,f:cam.f,r:cam.r,u:cam.u},
      far=this.G.taaCut||Math.hypot(eye[0]-prev.ro[0],eye[1]-prev.ro[1],eye[2]-prev.ro[2])>Math.max(30,(P.camDist||10)*.5); this.G.taaCut=false;   /* a camera cut (rigs) starts again too */   /* a jump: start again */
    pass(T.prog,{...FXR.camU(eye,cam,zoom,aspect),uCur:{tex:T.cur.tex},uHist:{tex:T.a.tex},uScene:{tex:scT.tex||scT},uPRo:prev.ro,uPF:prev.f,uPR:prev.r,uPU:prev.u,uPx:[1/T.w,1/T.h],uBlend:T.valid&&!far?(P.taaBlend??.88):0},T.b);
    pass(PP.blit,{uSrc:T.b.tex},out); const t=T.a; T.a=T.b; T.b=t; T.valid=true; }
}});
Predator.freshIf('renderer',function(){ if(this.taa) this.taa.valid=false; this.pcamPrev=null; });   /* anti-aliasing history */

/* =====================================================================
   Game Engine · compressed textures. Ground materials (colour + height, 26 layers) and the baked ground texture are block-compressed once
   they are made: ETC2 + EAC on phones (WEBGL_compressed_texture_etc), DXT5 on desktops (WEBGL_compressed_texture_s3tc). A quarter of the memory
   and of the bandwidth each sample reads. Encoding runs in a worker, so nothing stalls; until it is done the uncompressed texture is used.
   Safe by construction: at start a small test image is encoded, uploaded and read back through the device's own decoder; if it does not come
   back close to the original, compression stays off on that device.
   ===================================================================== */
const GE_TC_WORKER=`
const ETC_T=[[2,8],[5,17],[9,29],[13,42],[18,60],[24,80],[33,106],[47,183]];
const EAC_T=[[-3,-6,-9,-15,2,5,8,14],[-3,-7,-10,-13,2,6,9,12],[-2,-5,-8,-13,1,4,7,12],[-2,-4,-6,-13,1,3,5,12],[-3,-6,-8,-12,2,5,7,11],[-3,-7,-9,-11,2,6,8,10],[-4,-7,-8,-11,3,6,7,10],[-3,-5,-8,-11,2,4,7,10],
  [-2,-6,-8,-10,1,5,7,9],[-2,-5,-8,-10,1,4,7,9],[-2,-4,-8,-10,1,3,7,9],[-2,-5,-7,-10,1,4,6,9],[-3,-4,-7,-10,2,3,6,9],[-1,-2,-3,-10,0,1,2,9],[-4,-6,-8,-9,3,5,7,8],[-3,-5,-7,-9,2,4,6,8]];
const cl=v=>v<0?0:v>255?255:v;
/* ETC1-style colour half of an ETC2 block (individual or differential mode, never the ETC2-only modes) -> 8 bytes at out[o..] */
function etcRGB(px,out,o){ let best=null;
  for(let flip=0;flip<2;flip++){ const sub=[[],[]]; for(let x=0;x<4;x++) for(let y=0;y<4;y++) sub[flip?(y<2?0:1):(x<2?0:1)].push(x*4+y);
    const avg=sub.map(S=>{ const a=[0,0,0]; for(const p of S) for(let c=0;c<3;c++) a[c]+=px[p*4+c]; return a.map(v=>v/S.length); });
    const q5=avg.map(a=>a.map(v=>Math.round(v*31/255))), d=[0,1,2].map(c=>q5[1][c]-q5[0][c]), diff=d.every(v=>v>=-4&&v<=3);
    const bases=diff?q5.map(q=>q.map(v=>(v<<3)|(v>>2))):avg.map(a=>a.map(v=>{ const q=Math.round(v*15/255); return q*17; }));
    let err=0; const tbl=[0,0], idx=new Array(16).fill(0);
    for(let s=0;s<2;s++){ let be=1e18, bt=0, bi=null;
      for(let t=0;t<8;t++){ const m=[ETC_T[t][0],ETC_T[t][1],-ETC_T[t][0],-ETC_T[t][1]]; let e=0; const ii=[];
        for(const p of sub[s]){ let pe=1e9, pk=0; for(let k=0;k<4;k++){ let q=0; for(let c=0;c<3;c++){ const v=cl(bases[s][c]+m[k])-px[p*4+c]; q+=v*v; } if(q<pe){ pe=q; pk=k; } } e+=pe; ii.push(pk); if(e>=be) break; }
        if(e<be){ be=e; bt=t; bi=ii; } }
      err+=be; tbl[s]=bt; sub[s].forEach((p,n)=>idx[p]=bi[n]); }
    if(!best||err<best.err) best={err,flip,diff,q5,d,avg,tbl,idx}; }
  const B=best; let b0,b1,b2;
  if(B.diff){ const q=B.q5[0]; b0=(q[0]<<3)|(B.d[0]&7); b1=(q[1]<<3)|(B.d[1]&7); b2=(q[2]<<3)|(B.d[2]&7); }
  else { const a=B.avg.map(x=>x.map(v=>Math.round(v*15/255))); b0=(a[0][0]<<4)|a[1][0]; b1=(a[0][1]<<4)|a[1][1]; b2=(a[0][2]<<4)|a[1][2]; }
  out[o]=b0; out[o+1]=b1; out[o+2]=b2; out[o+3]=(B.tbl[0]<<5)|(B.tbl[1]<<2)|(B.diff?2:0)|B.flip;
  let msb=0, lsb=0; for(let p=0;p<16;p++){ const k=B.idx[p]; if(k&2) msb|=1<<p; if(k&1) lsb|=1<<p; }   /* index k: 0 +a, 1 +b, 2 -a, 3 -b; pixel p = x*4+y */
  out[o+4]=msb>>8&255; out[o+5]=msb&255; out[o+6]=lsb>>8&255; out[o+7]=lsb&255; }
/* EAC alpha (8 bytes) */
function eacA(px,out,o){ let mn=255, mx=0; for(let p=0;p<16;p++){ const a=px[p*4+3]; if(a<mn) mn=a; if(a>mx) mx=a; }
  let best=null; const base=Math.round((mn+mx)/2);
  for(let t=0;t<16;t++){ const T=EAC_T[t], span=T[7]-T[3]; for(let mul=Math.max(1,Math.floor((mx-mn)/Math.max(span,1))),mE=Math.min(15,mul+2);mul<=mE;mul++){ let e=0; const id=[];
      for(let p=0;p<16;p++){ const a=px[p*4+3]; let pe=1e9, pk=0; for(let k=0;k<8;k++){ const v=cl(base+T[k]*mul)-a; if(v*v<pe){ pe=v*v; pk=k; } } e+=pe; id.push(pk); }
      if(!best||e<best.e) best={e,t,mul,id}; } }
  out[o]=base; out[o+1]=(best.mul<<4)|best.t; let hi=0, lo=0;   /* 48 bits of 3-bit indices, pixel x*4+y, first pixel in the top bits */
  for(let i=0;i<16;i++){ const v=best.id[i]; if(i<8) hi=hi*8+v; else lo=lo*8+v; }
  out[o+2]=hi>>>16&255; out[o+3]=hi>>>8&255; out[o+4]=hi&255; out[o+5]=lo>>>16&255; out[o+6]=lo>>>8&255; out[o+7]=lo&255; }
/* the 16 pixels of block (bx,by), x-major order (ETC) */
function blockETC(src,w,h,bx,by,px){ for(let x=0;x<4;x++) for(let y=0;y<4;y++){ const sx=Math.min(w-1,bx*4+x), sy=Math.min(h-1,by*4+y), s=(sy*w+sx)*4, d=(x*4+y)*4; px[d]=src[s]; px[d+1]=src[s+1]; px[d+2]=src[s+2]; px[d+3]=src[s+3]; } }
/* DXT5: alpha block then colour block, pixels row-major */
function bc3(src,w,h,bx,by,out,o){ const P=[]; for(let y=0;y<4;y++) for(let x=0;x<4;x++){ const sx=Math.min(w-1,bx*4+x), sy=Math.min(h-1,by*4+y), s=(sy*w+sx)*4; P.push([src[s],src[s+1],src[s+2],src[s+3]]); }
  let a0=0,a1=255; for(const p of P){ if(p[3]>a0) a0=p[3]; if(p[3]<a1) a1=p[3]; } if(a0===a1){ a1=Math.max(0,a0-1); if(a0===0){ a0=1; a1=0; } }
  const av=[a0,a1]; for(let i=1;i<7;i++) av.push(Math.round(((7-i)*a0+i*a1)/7)); let ab=[0,0];
  P.forEach((p,i)=>{ let be=1e9, bk=0; for(let k=0;k<8;k++){ const e=Math.abs(av[k]-p[3]); if(e<be){ be=e; bk=k; } } const bit=i*3; if(bit<24) ab[0]|=bk<<bit; else ab[1]|=bk<<(bit-24); if(bit<24&&bit+3>24) ab[1]|=bk>>(24-bit); });
  out[o]=a0; out[o+1]=a1; out[o+2]=ab[0]&255; out[o+3]=ab[0]>>8&255; out[o+4]=ab[0]>>16&255; out[o+5]=ab[1]&255; out[o+6]=ab[1]>>8&255; out[o+7]=ab[1]>>16&255;
  const mn=[255,255,255], mx=[0,0,0]; for(const p of P) for(let c=0;c<3;c++){ if(p[c]<mn[c]) mn[c]=p[c]; if(p[c]>mx[c]) mx[c]=p[c]; }
  const m=[0,1,2].map(c=>(mn[c]+mx[c])/2); let cv=[0,0]; for(const p of P){ cv[0]+=(p[0]-m[0])*(p[1]-m[1]); cv[1]+=(p[0]-m[0])*(p[2]-m[2]); }   /* pick the box diagonal the colours lie along */
  const e0=[mx[0],cv[0]<0?mn[1]:mx[1],cv[1]<0?mn[2]:mx[2]], e1=[mn[0],cv[0]<0?mx[1]:mn[1],cv[1]<0?mx[2]:mn[2]];
  const to565=c=>((Math.round(c[0]*31/255)<<11)|(Math.round(c[1]*63/255)<<5)|Math.round(c[2]*31/255)), fr=v=>[((v>>11)&31)*255/31,((v>>5)&63)*255/63,(v&31)*255/31];
  let c0=to565(e0), c1=to565(e1); if(c0<c1){ const t=c0; c0=c1; c1=t; }
  const A=fr(c0), Bc=fr(c1), pal=[A,Bc,A.map((v,i)=>(2*v+Bc[i])/3),A.map((v,i)=>(v+2*Bc[i])/3)]; let bits=0;
  P.forEach((p,i)=>{ let be=1e9, bk=0; for(let k=0;k<4;k++){ const e=(pal[k][0]-p[0])**2+(pal[k][1]-p[1])**2+(pal[k][2]-p[2])**2; if(e<be){ be=e; bk=k; } } bits|=bk<<(i*2); });
  if(c0===c1) bits=0;
  out[o+8]=c0&255; out[o+9]=c0>>8; out[o+10]=c1&255; out[o+11]=c1>>8; out[o+12]=bits&255; out[o+13]=bits>>>8&255; out[o+14]=bits>>>16&255; out[o+15]=bits>>>24&255; }
function encode(src,w,h,fmt){ const bw=Math.max(1,Math.ceil(w/4)), bh=Math.max(1,Math.ceil(h/4)), out=new Uint8Array(bw*bh*16), px=new Uint8Array(64);
  for(let by=0;by<bh;by++) for(let bx=0;bx<bw;bx++){ const o=(by*bw+bx)*16; if(fmt==='etc'){ blockETC(src,w,h,bx,by,px); eacA(px,out,o); etcRGB(px,out,o+8); } else bc3(src,w,h,bx,by,out,o); }
  return out; }
function down(src,w,h){ const W=Math.max(1,w>>1), H=Math.max(1,h>>1), d=new Uint8Array(W*H*4);
  for(let y=0;y<H;y++) for(let x=0;x<W;x++) for(let c=0;c<4;c++){ let s=0; for(let j=0;j<2;j++) for(let i=0;i<2;i++) s+=src[((Math.min(h-1,y*2+j))*w+Math.min(w-1,x*2+i))*4+c]; d[(y*W+x)*4+c]=(s+2)>>2; }
  return [d,W,H]; }
onmessage=e=>{ const {id,layers,w,h,fmt,mips}=e.data, res=[];
  for(const L of layers){ let s=L, W=w, H=h; const lv=[]; for(;;){ lv.push(encode(s,W,H,fmt)); if(!mips||(W===1&&H===1)) break; [s,W,H]=down(s,W,H); } res.push(lv); }
  postMessage({id,res},res.flat().map(a=>a.buffer)); };`;
class TexCompSystem extends PESystem { static key='texcomp'; static needs=[];
  constructor(){ super('materials',{label:'Materials and textures',file:'materials/ge_texcomp.js',groups:['Baked ground']}); this.matT=null; this.tc=null; }
  /* the engine's old names go on working: they read and call through to this system */
  init(R){ this.R=R; this.G=R.engine; Predator.expose(this.G,this,{"matT": "matT", "tc": "tc"},{"tcInit": "tcInit", "tcEncode": "tcEncode", "tcArray": "tcArray", "texCompress": "texCompress", "texUncompress": "texUncompress", "tc2D": "tc2D"}); }
  /* which format this device decodes, proven by a round trip through its own decoder */
  tcInit(){ if(this.tc) return this.tc; const T=this.tc={fmt:null,cb:{},n:0};
    const etc=gl.getExtension('WEBGL_compressed_texture_etc'), s3=gl.getExtension('WEBGL_compressed_texture_s3tc');
    const cands=[]; if(etc) cands.push(['etc',etc.COMPRESSED_RGBA8_ETC2_EAC]); if(s3) cands.push(['bc3',s3.COMPRESSED_RGBA_S3TC_DXT5_EXT]);
    gl.getError(); try{ const fn=new Function(GE_TC_WORKER.replace('onmessage=','const _om=')+'; return encode;')();
      for(const [name,glf] of cands){ const w=16, h=16, src=new Uint8Array(w*h*4); for(let y=0;y<h;y++) for(let x=0;x<w;x++){ const i=(y*w+x)*4; src[i]=x*16; src[i+1]=y*16; src[i+2]=(x+y)*8; src[i+3]=255-(x*y);   /* smooth, like real ground colours: a wrong bit layout gives errors of 50 and more */ }
        const t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t); gl.compressedTexImage2D(gl.TEXTURE_2D,0,glf,w,h,0,fn(src,w,h,name)); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
        const f=fbo(w,h,{fmt:{internal:gl.RGBA8,type:gl.UNSIGNED_BYTE},filter:gl.NEAREST}); pass(PP.blit,{uSrc:{tex:t}},f); gl.bindFramebuffer(gl.FRAMEBUFFER,f.fb); const got=new Uint8Array(w*h*4); gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,got); gl.bindFramebuffer(gl.FRAMEBUFFER,null);
        let e=0, ea=0; for(let i=0;i<w*h;i++){ for(let c=0;c<3;c++) e+=Math.abs(got[i*4+c]-src[i*4+c]); ea+=Math.abs(got[i*4+3]-src[i*4+3]); } e/=w*h*3; ea/=w*h; gl.deleteTexture(t); f.dispose();
        T.test=(T.test||'')+name+' colour error '+e.toFixed(1)+', alpha error '+ea.toFixed(1)+'; ';
        if(gl.getError()===0&&e<10&&ea<8){ T.fmt=name; T.glf=glf; break; } } }catch(err){ T.test=(T.test||'')+'self-test failed: '+err; }
    if(T.fmt){ T.w=new Worker(URL.createObjectURL(new Blob([GE_TC_WORKER],{type:'text/javascript'}))); T.w.onmessage=e=>{ const cb=T.cb[e.data.id]; delete T.cb[e.data.id]; if(cb) cb(e.data.res); }; }
    return T; }
  tcEncode(layers,w,h,mips,cb){ const T=this.tcInit(); if(!T.fmt) return false; const id=++T.n; T.cb[id]=cb; T.w.postMessage({id,layers,w,h,fmt:T.fmt,mips}); return true; }
  /* a compressed 2D-array texture from the worker's levels (one list of mip levels per layer) */
  tcArray(res,w,h,aniso){ const T=this.tc, nl=res.length, lv=res[0].length, t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY,t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY,lv,T.glf,w,h,nl);
    for(let l=0;l<lv;l++){ const W=Math.max(1,w>>l), H=Math.max(1,h>>l); for(let L=0;L<nl;L++) gl.compressedTexSubImage3D(gl.TEXTURE_2D_ARRAY,l,0,0,L,W,H,1,T.glf,res[L][l]); }
    gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MAG_FILTER,gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_S,gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_T,gl.REPEAT);
    if(aniso){ const ax=gl.getExtension('EXT_texture_filter_anisotropic'); if(ax) gl.texParameterf(gl.TEXTURE_2D_ARRAY,ax.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(16,gl.getParameter(ax.MAX_TEXTURE_MAX_ANISOTROPY_EXT))); }
    return t; }
  /* ground materials: once every layer is made, compress them all in the worker and swap the array in; a later change of material swaps the
     uncompressed array back (kept on the CPU) until the next compression */
  texCompress(P){ const X=this.G.tx; if(X&&X.comp&&P.texCompress===false){ this.texUncompress(); return; } if(!X||!X.cpu||X.comp||X.busy||P.texCompress===false) return; for(let L=0;L<GE_NL;L++) if(!X.cpu[L]) return;
    const res=X.res, ver=X.ver=(X.ver||0)+1; X.busy=true;
    if(!this.tcEncode(X.cpu.map(a=>a.slice()),res,res,true,R=>{ X.busy=false; if(X.res!==res||X.ver!==ver||X.queue.length) return; const t=this.tcArray(R,res,res,true); if(this.matT) gl.deleteTexture(this.matT); this.matT=t; X.comp=true; })) X.busy=false; }
  texUncompress(){ const X=this.G.tx, res=X.res; if(!X.comp) return; const t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY,t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY,Math.log2(res)+1,gl.RGBA8,res,res,GE_NL);
    for(let L=0;L<GE_NL;L++) if(X.cpu[L]) gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,0,L,res,res,1,gl.RGBA,gl.UNSIGNED_BYTE,X.cpu[L]);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MAG_FILTER,gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_S,gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_T,gl.REPEAT);
    { const ax=gl.getExtension('EXT_texture_filter_anisotropic'); if(ax) gl.texParameterf(gl.TEXTURE_2D_ARRAY,ax.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(16,gl.getParameter(ax.MAX_TEXTURE_MAX_ANISOTROPY_EXT))); }
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY); gl.deleteTexture(this.matT); this.matT=t; X.comp=false; }
  tc2D(lv,w,h){ const T=this.tc, t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t); gl.texStorage2D(gl.TEXTURE_2D,lv.length,T.glf,w,h);
    lv.forEach((d,l)=>gl.compressedTexSubImage2D(gl.TEXTURE_2D,l,0,0,Math.max(1,w>>l),Math.max(1,h>>l),T.glf,d));
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE); return t; }
}
Predator.forward('materials',{"tcInit": "tcInit", "tcEncode": "tcEncode", "tcArray": "tcArray", "texCompress": "texCompress", "texUncompress": "texUncompress", "tc2D": "tc2D"});   /* the engine's old method names, usable from load (see Predator.forward) */

/* =====================================================================
   Game Engine · API: one small surface for people, scripts and AI to read and change the scene without touching the code.
   window.GE (see tools/ge_api.md for the short guide):
     GE.help()                       the list below
     GE.keys('fog')                  find controls: key, group, label, type, range or options (search by words)
     GE.get(['hour','weather'])      current values (all when no keys)
     GE.set({hour:17.5, weather:'Storm'})
                                     change controls: unknown keys and bad values are reported, numbers are clamped to their range, option
                                     names match loosely ('storm' -> 'Storm'); controls that need a rebuild get one
     GE.camera({mode:'orbit', target:[x,z], height:0, dist:300, pitch:30, orbit:1.2})   or {look:'effect'} to frame the effect object, or {mode:'first'|'third'|'fly'}; returns the camera
     GE.addObject({kind:'sphere'|'box'|'ring', at:[x,z], height:12, size:3, color:[r,g,b], material:15, mirror:.5, spin:.2})
                                     material = terrain layer id (4 rock, 14 desert, 15 ice, 17 scree, 18 volcanic, 25 shore rock); colour alone = plain colour
     GE.objects() / GE.clearObjects()
     GE.height(x,z) / GE.water(x,z)  ground and water level (m)
     GE.probe()                      numbers instead of the read-out text: fps, counts, budget, camera, weather...
     GE.prints()                     footprints: how many are in the map round the player, and what the ground under the player does with a step
     GE.profile(frames)              time each pass for N frames; resolves to {pass: ms}
     GE.scene() / GE.load(scene)     everything that differs from the defaults (and added objects), as JSON, and back
     GE.link()                       an address that opens this exact scene (#game_engine&ge=...)
     GE.events(n, name)              the last n events (all kinds, or one kind), with counts per kind and the list of kinds
     GE.on(name, fn) / GE.off(name, fn)   subscribe to an event (footstep, shot, weather.change, time.change, state.change...); on returns an off
     GE.debug(on)                    the debug switch: on, the read-outs GE.probe() reads and the event log GE.events() reads are kept; returns the state
     GE.tier()                       the quality tier in use, how it was picked, its rendering path, and the device snapshot
     GE.bookmark(name) / GE.bookmarks() / GE.goto(name)     named views: camera, time of day, weather, tier and clock (ge_bookmarks.js)
     GE.ready(ms)                    resolves when nothing is still being built
     GE.shots({views,frames})        repeatable pictures of bookmarked views: fixed clock, time step and seed; a hash of every pixel
     GE.survey(n,seed) / GE.seed(n)  n generated views over the map; restart the engine's random numbers
     GE.near([x,y,z],r,layers)       what the spatial index holds within r metres: trunks, bushes, objects, shots, world buckets (layers: a list of names; default all but buckets)
     GE.spatial()                    the spatial index's layers: boxes, tree size, rebuilds, how often asked
     GE.report() / GE.crashes() / GE.crashClear()   the device report as text (also the Report button, top left); the recorded errors; forget them
     GE.systems()                    the engine's systems and the frame's order: each system's update steps, background jobs and render passes (what each pass reads and makes)
   ===================================================================== */
const GE={
  help(){ return 'GE.keys(words) | GE.get(keys) | GE.set({key:value}) | GE.camera({mode,target,dist,pitch,orbit}) | GE.addObject({kind,at,height,size,color,material,mirror,spin}) | GE.objects() | GE.clearObjects() | GE.height(x,z) | GE.water(x,z) | GE.probe() | GE.prints() | GE.profile(frames) | GE.scene() | GE.load(scene) | GE.link() | GE.events(n,name) | GE.on(name,fn) | GE.off(name,fn) | GE.debug(on) | GE.tier() | GE.bookmark(name) | GE.bookmarks() | GE.goto(name) | GE.ready(ms) | GE.shots({views,frames,every,warm}) | GE.survey(n,seed) | GE.seed(n) | GE.systems() | GE.near([x,y,z],r,layers) | GE.spatial() | GE.report() | GE.crashes() | GE.crashClear()'; },
  _defs(){ if(this.__d) return this.__d; const D={}, S=GameEngine.schema; for(const g in S) for(const k in S[g]){ if(k==='_note') continue; const d=normDef(S[g][k]); D[k]={...d,group:g}; } return this.__d=D; },
  keys(words){ const D=this._defs(), rx=words?new RegExp(String(words).split(/\s+/).join('|'),'i'):null, out=[];
    for(const k in D){ const d=D[k], row={key:k,group:d.group,label:d.label||k,type:d.type,v:d.v}; if(d.type==='range') Object.assign(row,{min:d.min,max:d.max,step:d.step}); if(d.options) row.options=d.options;
      if(!rx||rx.test(k+' '+row.label+' '+d.group)) out.push(row); } return out; },
  get(keys){ const P=state.game_engine.fx; if(!keys) return {...P}; const r={}; for(const k of [].concat(keys)) r[k]=P[k]; return r; },
  set(vals){ const D=this._defs(), P=state.game_engine.fx, done=[], unknown=[], fixed={}; let rebuild=false;
    for(const k in vals){ const d=D[k]; let v=vals[k]; if(!d){ unknown.push(k); continue; }
      if(d.options){ const m=d.options.find(o=>o===v)||d.options.find(o=>String(o).toLowerCase()===String(v).toLowerCase())||d.options.find(o=>String(o).toLowerCase().includes(String(v).toLowerCase())); if(m===undefined){ fixed[k]='no option like '+v+' (one of: '+d.options.join(', ')+')'; continue; } if(m!==v) fixed[k]=m; v=m; }
      else if(d.type==='range'){ v=+v; if(!isFinite(v)){ fixed[k]='not a number'; continue; } const c=Math.min(d.max,Math.max(d.min,v)); if(c!==v) fixed[k]=c; v=c; }
      else if(d.type==='bool') v=!!v;
      P[k]=v; done.push(k); if(d.rebuild) rebuild=true; }
    if(rebuild) GameEngine.setAt=performance.now();   /* a rebuild is on its way (busy() counts it) */
    if(typeof refresh==='function') refresh(done);
    if(typeof changed==='function') done.forEach(k=>changed(k,D[k]));   /* same path as the panel: save, and a debounced rebuild (or resize) for controls that need one */
    else if(rebuild) GameEngine.build(P);
    return {set:done,unknown,fixed}; },
  camera(o={}){ const P=state.game_engine.fx, D=this._defs(), modes=(D.camMode&&D.camMode.options)||[], set={};
    if(o.mode){ const want={orbit:/orbit/i,first:/first/i,third:/third/i,fly:/fly/i}[o.mode]||new RegExp(o.mode,'i'), m=modes.find(x=>want.test(x)); if(m) set.camMode=m; }
    if(o.look==='effect'||o.look==='object'){ const b=GameEngine.orb; if(b){ set.tx=b.c[0]; set.tz=b.c[2]; set.ty=Math.max(0,b.c[1]-Math.max(GameEngine.hAt(b.c[0],b.c[2]),0)-2); if(o.dist==null) set.camDist=b.s*3.4; if(o.pitch==null) set.pitch=8; } }   /* frame the effect object */
    if(o.target){ set.tx=o.target[0]; set.tz=o.target[1]; } if(o.height!=null) set.ty=o.height; if(o.dist!=null) set.camDist=o.dist; if(o.pitch!=null) set.pitch=o.pitch; if(o.orbit!=null) set.orbit=o.orbit;
    if(Object.keys(set).length) this.set(set); const G=GameEngine;
    if(o.at&&/fly/i.test(P.camMode)){ const put=(n)=>{ const F=G.fly; if(!F){ if(n>0) requestAnimationFrame(()=>put(n-1)); return; } F.x=o.at[0]; F.y=o.at[1]; F.z=o.at[2]; if(o.yaw!=null) F.yaw=o.yaw; if(o.pitchRad!=null) F.pitch=o.pitchRad; if(o.speed!=null) F.speed=o.speed; F.yawV=F.pitchV=0; }; put(90); }   /* fly camera: position (m), yaw and pitch (rad), speed (m/s) */ return {mode:P.camMode,target:[P.tx,P.tz],height:P.ty,dist:P.camDist,pitch:P.pitch,orbit:P.orbit,eye:G.eye&&G.eye.map(v=>+v.toFixed(2)),forward:G.cam&&G.cam.f.map(v=>+v.toFixed(3))}; },
  addObject(o={}){ const G=GameEngine, kind={sphere:0,ball:0,box:1,cube:1,ring:2,torus:2}[o.kind||'sphere']??0, at=o.at||[0,0], s=o.size||2;
    (G.userObjs||(G.userObjs=[])).push({kind,x:at[0],z:at[1],height:o.height??s+2,s,o:{col:o.color,mat:o.material??(o.color?-1:undefined),mir:o.mirror,w:o.spin,tilt:o.tilt,bob:o.bob,h:kind===1?(o.half||[s,s,s]):undefined,glow:o.glow}});
    G.obSig=null; const id=G.userObjs.length-1; G.events.emit('entity.added',{id,kind:['sphere','box','ring'][kind]}); return id; },
  objects(){ return (GameEngine.userObjs||[]).map((u,i)=>({i,kind:['sphere','box','ring'][u.kind],at:[u.x,u.z],height:u.height,size:u.s})); },
  clearObjects(){ const G=GameEngine; (G.userObjs||[]).forEach((u,i)=>G.events.emit('entity.removed',{id:i})); G.userObjs=[]; G.obSig=null; },
  height(x,z){ return GameEngine.hAt(x,z); }, water(x,z){ return GameEngine.waterAt?GameEngine.waterAt(x,z):0; },
  prints(){ const G=GameEngine, S=G.prS, Y=G.ply, P=state.game_engine.fx, m=Y&&Y.pos?G.prGround(P,Y.pos[0],Y.pos[2]):null;
    return {on:P.prints!==false,count:S?S.n:0,made:S?S.made:0,map:S?S.N+' px over '+S.L+' m':null,settling:S?S.act.length:0,ground:m?m.name:'none (rock, road, ice or scree)',depthCm:m?+(m.depth*(P.printDepth??1)*100).toFixed(1):0}; },
  probe(){ const G=GameEngine, P=state.game_engine.fx, F=G.pf||{}, b=G.budget||{}, h=G.stat||'', n=re=>{ const m=h.match(re); return m?+m[1]:null; };
    return {fps:Math.round(F.fps||0),calls:b.calls,tris:b.tris,texMB:b.texMB,trees:n(/(\d+) trees/),bushes:n(/(\d+) bushes/),grass:n(/(\d+) grass clumps/),camera:this.camera(),
      weather:P.weather,sky:P.sky,hour:P.hour,effectObject:P.orbFx,taa:P.taa,texCompressed:!!(G.tx&&G.tx.comp),tier:G.tierNow||null,variants:GE_VF,passTimes:G.prof&&G.prof.res||null,errors:G.err||null}; },
  profile(frames=30){ const G=GameEngine; G.profStart(); return new Promise(res=>{ const t=setInterval(()=>{ if(!G.prof.on){ clearInterval(t); const o={}; String(G.prof.res).split(' · ').forEach(s=>{ const m=s.match(/^(.*) ([\d.]+)$/); if(m) o[m[1]]=+m[2]; }); res(o); } },250); }); },
  scene(){ const D=this._defs(), P=state.game_engine.fx, fx={}; for(const k in D){ if(D[k].keep&&!/^(perf|perfTarget|perfHud)$/.test(k)) continue; if(JSON.stringify(P[k])!==JSON.stringify(D[k].v)) fx[k]=P[k]; }
    return {fx,objects:GameEngine.userObjs||[]}; },
  load(sc){ if(!sc) return; if(sc.fx) this.set(sc.fx); if(sc.objects){ GameEngine.userObjs=sc.objects; GameEngine.obSig=null; } return true; },
  events(n=32,name){ const E=GameEngine.events; return {recent:E.recent(n,name).map(e=>({name:e.name,frame:e.frame,data:e.data})),counts:{...E.count},kinds:GE_EVENTS}; },
  debug(on){ return on===undefined?PE_DEBUG:GameEngine.setDebug(on); },
  spatial(){ return Spatial.report(); },
  near(p,r=10,layers){ const G=GameEngine; if(G.veg&&G.veg.ch&&G.colCh!==G.veg.ch) G.colBuild(); const names=layers||['trunk','bush','object','shot'], out=[], kinds=['sphere','box','ring'];
    Spatial.query(Spatial.mask(...names),[p[0]-r,p[1]-r,p[2]-r],[p[0]+r,p[1]+r,p[2]+r],(layer,id,it)=>{ const L=Spatial.layer(layer), B=L.B, o=id*6, e={layer,id,box:[B[o],B[o+1],B[o+2],B[o+3],B[o+4],B[o+5]].map(v=>Math.abs(v)>9e4?null:+v.toFixed(2))};
      if(layer==='trunk'||layer==='bush'){ const I=L.items, q=id*4; e.at=[+I[q].toFixed(2),+I[q+1].toFixed(2)]; e.radius=+I[q+2].toFixed(2); e.height=+I[q+3].toFixed(2); } else if(layer==='object'&&it){ e.kind=kinds[it.kind]; e.at=[+it.x.toFixed(1),+it.z.toFixed(1)]; e.size=it.s; } else if(layer==='shot'&&it&&it.p){ e.at=it.p.map(v=>+v.toFixed(2)); e.radius=it.r; }
      out.push(e); }); return out; },
  systems(){ const R=Predator.report(state.game_engine.fx); R.passes=Predator.passes.map(p=>({pass:p.label||p.fn,system:p.sys.name,reads:p.reads?p.reads.split(' '):[],makes:p.makes?p.makes.split(' '):[]})); R.busy=GameEngine.busy(); return R; },
  on(name,fn){ return GameEngine.events.on(name,fn); }, off(name,fn){ GameEngine.events.off(name,fn); },
  tier(){ const G=GameEngine, P=state.game_engine.fx, K=G.tierK||{}; return {tier:G.tierNow||null,setting:P.tier,autoPick:G.device?G.tierPick(G.device):null,path:K.path||null,detailBias:K.bias??null,groundParallax:K.pom==null?null:K.pom?'occlusion':'offset',device:G.device||null}; },
  link(){ const j=JSON.stringify(this.scene()), b=btoa(unescape(encodeURIComponent(j))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''); return location.origin+location.pathname+location.search+'#game_engine&ge='+b; },
  _fromLink(){ const m=String(location.hash).match(/[&#]ge=([\w-]+)/); if(!m) return; try{ const b=m[1].replace(/-/g,'+').replace(/_/g,'/'); this.load(JSON.parse(decodeURIComponent(escape(atob(b))))); }catch(e){ console.warn('GE link',e); } }
};
window.GE=GE;

/* =====================================================================
   Game Engine · camera bookmarks and repeatable shots (the render farm's in-page half).
   A bookmark is a named view: the camera (mode, orbit target and angles, or where the player stands, or where the fly camera is), the time of day, the weather,
   the quality tier and the animation clock. Going back to one puts all of that back, so a tuning shot always comes back identical.
     GE.bookmark(name)          save the view on screen (kept in this browser);  GE.bookmark(name,null) forgets it
     GE.bookmarks()             every bookmark: yours, then the standard views;   GE.bookmarks(list) replaces yours
     GE.goto(name)              go to one (a name or a bookmark object)
     GE.ready(ms)               resolves when nothing is still being built (or with what is, after ms)
     GE.shots({views,frames,every,warm,dt,type,thumb,base})
                                draw each view with a fixed clock, time step and seed and return its pictures, a hash of every pixel and the frame's numbers.
                                Needs the debug switch on. The page's own loop is held while a view is drawn, so nothing else moves.
     GE.survey(n,seed)          n generated views spread over the map (near, mid, low flight; several times of day), for a wide look at a scene
   Standard views (GE_BM_STD) name places by what they are ('shore', 'forest', 'road'), found on whatever world is loaded, so every tool can open on the same shots.
   ===================================================================== */
const GE_BM_STD=[
  {name:'overview', mode:GE_CAM[0], view:{tx:10,tz:10,camDist:640,pitch:34,orbit:.75}},
  {name:'mid', mode:GE_CAM[0], view:{tx:40,tz:-200,camDist:230,pitch:28,orbit:2.4}},
  {name:'shore', mode:GE_CAM[0], at:'shore', turn:1.25, view:{camDist:30,pitch:14}},
  {name:'shore low sun', mode:GE_CAM[0], at:'shore', turn:-.6, view:{camDist:46,pitch:9}, hour:18.4},
  {name:'sea', mode:GE_CAM[0], at:'sea', turn:.4, view:{camDist:38,pitch:8}},
  {name:'sea fft', mode:GE_CAM[0], at:'sea', turn:.4, view:{camDist:38,pitch:8}, set:{seaModel:GE_SEAS[1],seaForce:5}},   /* the FFT ocean, so every release's picture check runs the wave simulation too (v100 shipped with it broken and no standard view showed it) */
  {name:'underwater', mode:GE_CAM[3], fly:{at:'sea',up:-3,turn:Math.PI,pitch:.05,speed:0}},
  {name:'sea above', mode:GE_CAM[3], fly:{at:'sea',up:2.8,turn:Math.PI,pitch:-.09,speed:0,float:2.8}, set:{seaModel:GE_SEAS[1],seaForce:5}},   /* the sea demo's four views: Above, Waterline, Underwater, and the Boat camera mode */
  {name:'waterline', mode:GE_CAM[3], fly:{at:'sea',up:.15,turn:Math.PI,pitch:0,speed:0,float:.05}},
  {name:'waterfall', mode:GE_CAM[0], at:'falls', turn:0, view:{camDist:55,pitch:16}},
  {name:'forest', mode:GE_CAM[0], at:'forest', turn:.5, view:{camDist:34,pitch:12}},
  {name:'grass', mode:GE_CAM[0], at:'grass', turn:.9, view:{camDist:16,pitch:9}},
  {name:'flowers', mode:GE_CAM[0], at:'flowers', turn:2.2, view:{camDist:16,pitch:14}},
  {name:'road', mode:GE_CAM[0], at:'road', turn:.25, view:{camDist:26,pitch:10}},
  {name:'peak', mode:GE_CAM[0], at:'peak', turn:1.1, view:{camDist:120,pitch:22}},
  {name:'lake', mode:GE_CAM[0], at:'lake', turn:.7, view:{camDist:60,pitch:16}},
  {name:'top down', mode:GE_CAM[0], view:{tx:0,tz:0,camDist:520,pitch:85,orbit:0}},
  {name:'player third', mode:GE_CAM[1], player:{at:'spawn'}},
  {name:'player first', mode:GE_CAM[2], player:{at:'spawn'}},
  {name:'player road', mode:GE_CAM[1], player:{at:'road'}},
  {name:'fly', mode:GE_CAM[3], fly:{at:'shore',up:38,turn:Math.PI,pitch:-.12,speed:30}},
  {name:'effect object', mode:GE_CAM[0], at:'effect', view:{pitch:8}},
  {name:'sunset', mode:GE_CAM[0], view:{tx:10,tz:10,camDist:420,pitch:16,orbit:-1.9}, hour:18.6},
  {name:'night', mode:GE_CAM[0], view:{tx:10,tz:10,camDist:300,pitch:20,orbit:.75}, hour:23.5},
  {name:'night flashlight', mode:GE_CAM[1], player:{at:'road'}, hour:23.5, set:{spot:GE_SPOTS[1]}},
  {name:'storm', mode:GE_CAM[0], at:'shore', turn:2.2, view:{camDist:60,pitch:12}, weather:'Storm'},
  {name:'snow', mode:GE_CAM[0], at:'forest', turn:-1, view:{camDist:50,pitch:14}, weather:'Snow'},
  {name:'sandstorm', mode:GE_CAM[0], at:'road', turn:2, view:{camDist:40,pitch:12}, weather:'Sandstorm'},
  {name:'planet', mode:GE_CAM[0], view:{tx:10,tz:10,camDist:160000,pitch:30,orbit:.75}},
  {name:'map materials', mode:GE_CAM[0], view:{tx:0,tz:0,camDist:640,pitch:60,orbit:0}, set:{view:GE_VIEWS[2]}},
  {name:'map water', mode:GE_CAM[0], view:{tx:0,tz:0,camDist:640,pitch:60,orbit:0}, set:{view:GE_VIEWS[3]}},
  {name:'map plants', mode:GE_CAM[0], view:{tx:0,tz:0,camDist:640,pitch:60,orbit:0}, set:{view:GE_VIEWS[6]}},
  {name:'map shadows', mode:GE_CAM[0], view:{tx:40,tz:-200,camDist:230,pitch:28,orbit:2.4}, set:{view:GE_VIEWS[7]}},
];
Predator.part('camera',{fields:["bmA", "bmAt", "bmL", "ot", "sayEl", "sayT"],methods:{
  bmUser(){ if(!this.bmL){ try{ this.bmL=JSON.parse(localStorage.getItem('pe_bookmarks')||'[]')||[]; }catch(e){ this.bmL=[]; } } return this.bmL; },
  bmStore(){ try{ localStorage.setItem('pe_bookmarks',JSON.stringify(this.bmL||[])); }catch(e){} },
  bmFind(name){ if(name&&typeof name==='object') return name; const n=String(name).toLowerCase(); return this.G.bmUser().find(b=>String(b.name).toLowerCase()===n)||GE_BM_STD.find(b=>b.name===n)||null; },
  /* the view on screen, as a bookmark */
  bmTake(name){ const P=state.game_engine.fx, Y=this.G.ply, F=this.G.fly, mi=GE_CAM.indexOf(P.camMode), r=v=>+(+v).toFixed(3), wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
    const b={name:name||'View '+(this.G.bmUser().length+1),mode:P.camMode,view:{tx:r(P.tx),tz:r(P.tz),ty:r(P.ty||0),camDist:r(P.camDist),pitch:r(P.pitch),orbit:r(wrap(P.orbit+(this.ot||0))),fov:P.fov},hour:r(P.hour),weather:P.weather,tier:this.G.tierNow||null,t:r((this.G.time||0)%3600)};
    if((mi===1||mi===2)&&Y) b.player={pos:Y.pos.map(r),yaw:r(Y.yaw),pitch:r(Y.pitch),fpPitch:r(Y.fpPitch),camD:r(Y.camD)};
    if(mi===3&&F) b.fly={pos:[r(F.x),r(F.y),r(F.z)],yaw:r(F.yaw),pitch:r(F.pitch),speed:r(F.speed)}; if(mi===3&&F&&F.float!=null) b.fly.float=F.float;
    return b; },
  /* A place named by what it is, found on the loaded world: {x,z,a}; a = the heading (as the orbit angle: sin a along x, cos a along z) that points out from the
     island's middle, or along the road. Found once per world. */
  bmAnchor(key){ const C=this.bmA&&this.bmA.gen===this.G.genN?this.bmA:(this.bmA={gen:this.G.genN}); if(C[key]) return C[key]; if(!this.G.HW) return {x:0,z:0,a:0};
    const N=GE_N, S=this.G.S, HW=this.G.HW, PL=this.G.PL, PL2=this.G.PL2, OC=this.G.OC, WD=this.G.WD, out=(x,z)=>({x,z,a:Math.atan2(x,z)});
    const best=score=>{ let b=-1e30, bi=N>>1, bj=N>>1; for(let j=8;j<N-8;j+=2) for(let i=8;i<N-8;i+=2){ const s=score(j*N+i); if(s>b){ b=s; bi=i; bj=j; } } return out(((bi+.5)/N-.5)*S,((bj+.5)/N-.5)*S); };
    const near=(A,o,c)=>A[c*4+o]+.5*(A[(c-4)*4+o]+A[(c+4)*4+o]+A[(c-4*N)*4+o]+A[(c+4*N)*4+o]), trees=c=>near(PL,0,c)+near(PL,1,c), dry=c=>HW[c]>2&&!(OC&&OC[c])&&!(WD&&WD[c*4]>.05);
    let A;
    if(key==='spawn'){ const s=this.G.playSpawnAt(); A={x:s[0],z:s[2],a:s[3]}; }
    else if(key==='shore'||key==='sea'){ const th=1.9, hs=S/2; let r=1; for(;r>.2;r-=.004) if(this.G.hAt(Math.cos(th)*r*hs,Math.sin(th)*r*hs)>.3) break; const d=r*hs+(key==='sea'?70:0); A=out(Math.cos(th)*d,Math.sin(th)*d); }
    else if(key==='peak') A=best(c=>HW[c]);
    else if(key==='forest') A=best(c=>dry(c)?trees(c):-1);
    else if(key==='grass') A=best(c=>dry(c)?near(PL2,0,c)-trees(c)*2:-1e9);
    else if(key==='flowers') A=best(c=>dry(c)?near(PL2,1,c)-trees(c):-1e9);
    else if(key==='falls'){ const F=(this.G.falls||[]).slice().sort((a,b)=>b.h*b.w-a.h*a.w)[0]; A=F?{x:F.base[0],z:F.base[2],a:Math.atan2(F.dir[0],F.dir[1])}:best(c=>WD&&!(OC&&OC[c])&&HW[c]>1?WD[c*4]:-1); }   /* the biggest waterfall's foot, looking back up at it (no falls: the lake) */
    else if(key==='lake') A=best(c=>WD&&!(OC&&OC[c])&&HW[c]>1?WD[c*4]:-1);
    else if(key==='road'){ const r=this.G.roads&&this.G.roads[0]; if(r&&r.n>4){ const k=Math.floor(r.n/3), k2=Math.min(r.n-1,k+2); A={x:r.pts[k*3],z:r.pts[k*3+1],a:Math.atan2(r.pts[k2*3]-r.pts[k*3],r.pts[k2*3+1]-r.pts[k*3+1])}; } else { const s=this.G.playSpawnAt(); A={x:s[0],z:s[2],a:s[3]}; } }
    else if(key==='effect'){ const o=this.G.orb; A=o?{x:o.c[0],z:o.c[2],a:Math.atan2(o.c[0],o.c[2]),orb:o}:out(0,0); return A; }   /* the effect object can move: not kept */
    else A=out(0,0);
    return C[key]=A; },
  /* go to a bookmark. o.base: settings put under the bookmark's own (the render farm's scene); o.tier===false leaves the quality tier alone. Returns what GE.set reported. */
  bmApply(b,o={}){ const P=state.game_engine.fx, set={...(o.base||{})}, V={...(b.view||{})}, wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)), sea=this.G.baseWater?0:-1e9, lim=v=>clamp(v,-900,900);
    if(b.at){ const A=this.G.bmAnchor(b.at); V.tx=lim(A.x); V.tz=lim(A.z); if(V.orbit==null) V.orbit=A.a+(b.turn||0);
      if(A.orb){ V.ty=Math.max(0,A.orb.c[1]-Math.max(this.G.hAt(A.x,A.z),0)-2); if(V.camDist==null) V.camDist=A.orb.s*3.4; } else if(V.ty==null) V.ty=0; }
    for(const k of ['tx','tz','ty','camDist','pitch','orbit','fov']) if(V[k]!=null) set[k]=k==='orbit'?+wrap(V[k]).toFixed(3):V[k];
    if(b.mode) set.camMode=b.mode; if(b.hour!=null) set.hour=b.hour; if(b.weather) set.weather=b.weather; if(b.tier&&o.tier!==false&&b.tier!==this.G.tierNow) set.tier=b.tier;   /* the tier is only touched when the bookmark's is not the one in use: choosing a tier puts its table back over any tweaks */ Object.assign(set,b.set||{});
    const diff={}; for(const k in set) if(P[k]!==set[k]) diff[k]=set[k];
    const res=Object.keys(diff).length?GE.set(diff):{set:[],unknown:[],fixed:{}};
    this.ot=0; this.G.tierCheck(P); this.G.playSync(P); const Y=this.G.playInit(), mi=GE_CAM.indexOf(P.camMode);
    if(mi===1||mi===2){ const p=b.player||{}; let pos=p.pos, yaw=p.yaw; if(!pos){ const A=this.G.bmAnchor(p.at||b.at||'spawn'); pos=[A.x,Math.max(this.G.hAt(A.x,A.z),sea)+GP_HALF+GP_R+.3,A.z]; if(yaw==null) yaw=(p.at||b.at)==='road'?A.a+Math.PI:Math.atan2(A.x,A.z); }
      Y.pos=pos.slice(); Y.yaw=yaw??0; Y.pitch=p.pitch??.42; Y.fpPitch=p.fpPitch??0; Y.camD=p.camD??5.2; Y.vel=[0,0,0]; Y.ms=RP.createMotorState(); Y.spawned=true; Y.genN=this.G.genN; Y.depth=0; }
    if(mi===3){ const f=b.fly||{}; if(!this.G.fly) this.G.flyStart(); let pos=f.pos, yaw=f.yaw; if(!pos){ const A=this.G.bmAnchor(f.at||b.at||'spawn'); pos=[A.x,Math.max(this.G.hAt(A.x,A.z),sea)+(f.up??30),A.z]; if(yaw==null) yaw=A.a+(f.turn||0); }
      Object.assign(this.G.fly,{x:pos[0],y:pos[1],z:pos[2],yaw:yaw??0,pitch:f.pitch??0,roll:0,yawV:0,pitchV:0,speed:f.speed??30,float:f.float??null}); }
    this.bmAt=b.name; return res; },
  /* n views spread evenly over the map (a Halton sequence), each one of four kinds in turn: close orbit, mid orbit, low flight, high orbit; times of day rotate too */
  bmSurvey(n=100,seed=1){ const H=(i,b)=>{ let f=1,r=0; while(i>0){ f/=b; r+=f*(i%b); i=Math.floor(i/b); } return r; }, S=this.G.S||1000, hours=[13.5,9,16.5,18.4,13.5,22.5,11,7.2], L=[];
    for(let i=0;i<n;i++){ const k=i+1+seed*97, x=clamp((H(k,2)-.5)*S*.86,-900,900), z=clamp((H(k,3)-.5)*S*.86,-900,900), q=H(k,5), u=H(k,7), kind=i%4, hour=hours[(i>>2)%hours.length], name='survey '+String(i+1).padStart(3,'0');
      if(kind===0) L.push({name,mode:GE_CAM[0],view:{tx:x,tz:z,ty:0,camDist:Math.round(14+q*50),pitch:Math.round(6+u*22),orbit:+((q*2-1)*3.1).toFixed(2)},hour});
      else if(kind===1) L.push({name,mode:GE_CAM[0],view:{tx:x,tz:z,ty:0,camDist:Math.round(110+q*260),pitch:Math.round(14+u*30),orbit:+((u*2-1)*3.1).toFixed(2)},hour});
      else if(kind===2) L.push({name,mode:GE_CAM[3],fly:{pos:[x,Math.max(this.G.hAt?this.G.hAt(x,z):0,0)+6+Math.round(q*40),z],yaw:+((u*2-1)*3.1).toFixed(2),pitch:+(-.05-q*.2).toFixed(2),speed:30},hour});
      else L.push({name,mode:GE_CAM[0],view:{tx:x*.4,tz:z*.4,ty:0,camDist:Math.round(420+q*500),pitch:Math.round(24+u*40),orbit:+((q*2-1)*3.1).toFixed(2)},hour}); }
    return L; },
  /* the buttons: save the view on screen, and step through the saved and standard views */
  bmNext(d=1){ const L=[...this.G.bmUser(),...GE_BM_STD], i=L.findIndex(b=>b.name===this.bmAt), b=L[((i<0?(d>0?-1:0):i)+d+L.length)%L.length]; this.G.bmApply(b,{tier:false}); this.G.say(`view: ${b.name}`); return b; },
  /* a short message over the view, gone after two seconds */
  say(t){ if(typeof document==='undefined') return; let d=this.sayEl; if(!d){ d=this.sayEl=document.createElement('div'); d.style.cssText='position:fixed;left:50%;top:46px;transform:translateX(-50%);padding:6px 14px;border-radius:14px;background:rgba(18,20,26,.72);color:#fff;font:500 12.5px system-ui,sans-serif;z-index:60;pointer-events:none;transition:opacity .4s'; document.body.appendChild(d); }
    d.textContent=t; d.style.opacity=1; clearTimeout(this.sayT); this.sayT=setTimeout(()=>{ d.style.opacity=0; },1800); },
}});
Object.assign(GE,{
  bookmark(name,v){ const G=GameEngine, L=G.bmUser(); if(v===null){ const i=L.findIndex(b=>b.name===name); if(i>=0){ L.splice(i,1); G.bmStore(); } return i>=0; }
    const b=G.bmTake(name), i=L.findIndex(q=>q.name===b.name); if(i>=0) L[i]=b; else L.push(b); G.bmStore(); G.bmAt=b.name; return b; },
  bookmarks(list){ const G=GameEngine; if(Array.isArray(list)){ G.bmL=list.filter(b=>b&&b.name); G.bmStore(); } return [...G.bmUser().map(b=>({...b,yours:true})),...GE_BM_STD]; },
  goto(name,o){ const G=GameEngine, b=G.bmFind(name); if(!b) return {error:'no bookmark called '+name,names:this.bookmarks().map(q=>q.name)}; const r=G.bmApply(b,o||{}); return {bookmark:b.name,...r}; },
  ready(ms=120000){ const G=GameEngine, t0=performance.now(); let ok=0; return new Promise(res=>{ const t=setInterval(()=>{ const w=G.busy(); ok=w.length?0:ok+1;
    if(ok>=3||performance.now()-t0>ms){ clearInterval(t); res({ready:!w.length,waiting:w,ms:Math.round(performance.now()-t0)}); } },120); }); },
  survey(n,seed){ return GameEngine.bmSurvey(n,seed); },
  seed(n){ return GameEngine.seed(n); },
  /* Draw views repeatably. views: names or bookmark objects (default: your bookmarks, or the standard views when you have none). frames pictures per view, `every` frames
     apart, after `warm` frames; dt the fixed time step (s). type 'image/png' | 'image/jpeg' | 'none' (hashes only); thumb: longest side in px for a small JPEG instead.
     base: settings under every view. Each view = the scene as it was when the run started + base + the view's own settings, so one view's weather never leaks into the next.
     water: n restarts the rivers and lakes and bakes them after exactly n simulation steps (the farm uses 600), so two runs draw the same water. */
  async shots(o={}){ const G=GameEngine, P=state.game_engine.fx; if(!PE_DEBUG) return {error:'the debug switch is off: tick Debug (top left) or call GE.debug(true) first'}; if(G.shotBusy) return {error:'a run is already going'}; G.shotBusy=true;
    const mine=G.bmUser(), views=(o.views||(mine.length?mine:GE_BM_STD)).map(v=>G.bmFind(v)).filter(Boolean), frames=o.frames||1, every=Math.max(1,o.every||6), warm=o.warm??10, dt=o.dt||1/30, out=[];
    const keys=new Set(['hour','weather','tier','camMode']); for(const b of views) for(const k in (b.set||{})) keys.add(k); for(const k in (o.base||{})) keys.add(k);
    const scene0={}; for(const k of keys) scene0[k]=P[k]; const before=G.bmTake('before the run'); before.tier=null;
    if(o.water!=null&&G.bakeAtStep!==(o.water|0)) G.waterFixed(o.water);   /* rivers and lakes from a fixed number of steps, so two runs match */
    try{ for(const b of views){ G.bmApply(b,{base:{...scene0,...(o.base||{})},tier:o.tier});
        const rd=await this.ready(o.wait??180000); G.bmA=null; G.bmApply(b,{base:{...scene0,...(o.base||{})},tier:o.tier});   /* again once the world is up: places named by what they are need the finished map */
        const row={name:b.name,bookmark:b,ready:rd.ready,waiting:rd.waiting,frames:[]}; G.capBegin({t:b.t??60,seed:b.seed??1,dt});
        try{ for(let i=0;i<warm;i++) G.capFrame();
          for(let k=0;k<frames;k++){ for(let i=0;i<(k?every-1:0);i++) G.capFrame(); G.statT=-9; G.capFrame(); row.frames.push(this._grab(o,G.cap.n)); }
          const pr=this.probe(); row.meta={size:FXHost.size(),t0:b.t??60,dt,warm,every,seed:b.seed??1,tier:pr.tier,hour:+P.hour.toFixed(3),weather:P.weather,camera:pr.camera,calls:pr.calls,tris:pr.tris,texMB:pr.texMB,trees:pr.trees,bushes:pr.bushes,grass:pr.grass,readout:G.stat||''};
        } finally { G.capEnd(); }
        out.push(row); if(o.each) await o.each(row); await new Promise(r=>setTimeout(r,0)); }
    } finally { G.bmApply(before,{base:scene0,tier:false}); G.shotBusy=false; }
    return out; },
  _grab(o,n){ const px=FXHost.grab(), [w,h]=FXHost.size(); let hsh=2166136261; for(let i=0;i<px.length;i++){ hsh^=px[i]; hsh=Math.imul(hsh,16777619); }
    const f={frame:n,hash:(hsh>>>0).toString(16).padStart(8,'0')}, c=gl.canvas;
    if(o.thumb){ const k=o.thumb/Math.max(w,h), t=document.createElement('canvas'); t.width=Math.max(1,Math.round(w*k)); t.height=Math.max(1,Math.round(h*k)); t.getContext('2d').drawImage(c,0,0,t.width,t.height); f.url=t.toDataURL('image/jpeg',o.quality??.85); }
    else if(o.type!=='none') f.url=c.toDataURL(o.type||'image/png',o.quality);
    return f; },
});
GameEngine.buttons.push(['Save this view (bookmark)',()=>{ const b=GE.bookmark(); GameEngine.say(`saved: ${b.name}`); }],['Next saved view',()=>GameEngine.bmNext(1)]);

/* =====================================================================
   Predator Engine · crash and error log, and the on-screen report (so bugs that only show on a phone can be found).
   Always on, and cheap: it only listens. It records page errors, failed promises, engine errors (the red box), shader and shader-variant failures and a lost
   GPU context, each with the frame, the tier and the shader flags in force, and keeps the last 20 in this browser. The Report button (top left, beside Debug:
   shown while Debug is ticked, or as soon as anything has been recorded) opens one page of plain text to screenshot or copy:
   the device and its limits, the tier, the scene, what the world is still building, the frame's numbers, what each pass drew (draw calls, triangles, any GL
   error straight after it) and the recorded errors.
     GE.report()        the report as text (asks the next frames to check each pass; call again a second later for the pass lines)
     GE.crashes()       the recorded errors          GE.crashClear()   forget them
   ===================================================================== */
class CrashLog extends PESystem { static key='log'; static needs=[];
  constructor(){ super('log',{label:'Crash and error log, device report',file:'pe_log.js'}); this.list=[]; try{ this.list=JSON.parse(localStorage.getItem('pe_crash')||'[]')||[]; }catch(e){} this.old=this.list.length; this.hook(); }
  add(kind,msg,more){ try{ const G=typeof GameEngine!=='undefined'?GameEngine:{}, m=String(msg).slice(0,700), last=this.list[this.list.length-1];
      if(last&&last.kind===kind&&last.msg===m){ last.n=(last.n||1)+1; last.at=new Date().toISOString(); }
      else { this.list.push({at:new Date().toISOString(),kind,msg:m,frame:G.frameN|0,tier:G.tierNow||null,flags:typeof GE_VF!=='undefined'?GE_VF:'',...(more||{})}); if(this.list.length>20) this.list.splice(0,this.list.length-20); }
      try{ localStorage.setItem('pe_crash',JSON.stringify(this.list)); }catch(e){} this.badge(); }catch(e){} }
  clear(){ this.list=[]; this.old=0; try{ localStorage.removeItem('pe_crash'); }catch(e){} this.badge(); }
  hook(){ if(typeof window==='undefined') return; const self=this;
    if(typeof showErr==='function'){ const base=showErr; showErr=function(m,err){ self.add(/Shader error|Link error/.test(String(m))?'shader':'engine',m,err&&err.stack?{stack:String(err.stack).slice(0,500)}:null); base(m); }; }   /* the page's red error box */
    window.addEventListener('error',ev=>{ const m=String(ev.message).slice(0,700), e=this.list[this.list.length-1], where=String(ev.filename||'').split('/').pop().split('?')[0]+':'+ev.lineno+':'+ev.colno, stack=ev.error&&ev.error.stack?String(ev.error.stack).slice(0,500):undefined;
      if(e&&e.msg===m){ e.where=where; if(stack) e.stack=stack; try{ localStorage.setItem('pe_crash',JSON.stringify(this.list)); }catch(q){} } else this.add('error',m,{where,stack}); });
    window.addEventListener('unhandledrejection',ev=>{ const r=ev.reason; this.add('promise',r&&r.message?r.message:String(r),r&&r.stack?{stack:String(r.stack).slice(0,500)}:null); });
    if(typeof canvas!=='undefined'&&canvas){ canvas.addEventListener('webglcontextlost',()=>this.add('gpu context lost','the browser took the GPU context away (often memory); reload the page')); canvas.addEventListener('webglcontextrestored',()=>this.add('gpu context restored','')); }
    if(typeof document!=='undefined'){ const go=()=>this.badge(); if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',go); else setTimeout(go,0); } }
  /* the Report button: there while Debug is ticked, or once anything has been recorded */
  badge(){ if(typeof document==='undefined') return; const top=document.getElementById('top'); if(!top) return; let b=this.btn;
    if(!b){ b=this.btn=document.createElement('button'); b.id='peRep'; b.style.cssText='margin:0 6px 0 2px;padding:3px 9px;border-radius:10px;border:1px solid rgba(255,255,255,.25);background:rgba(18,20,26,.55);color:#fff;font:600 11px system-ui,sans-serif;pointer-events:auto'; b.onclick=()=>this.show(); const lab=top.querySelector('.dbg'); top.insertBefore(b,lab?lab.nextSibling:top.firstChild); }
    const n=this.list.length, dbg=typeof PE_DEBUG!=='undefined'&&PE_DEBUG; b.style.display=dbg||n?'':'none'; b.textContent=n?`Report (${n})`:'Report'; b.style.borderColor=n?'#ff6b5e':'rgba(255,255,255,.25)'; }
  text(){ const G=GameEngine, P=state.game_engine&&state.game_engine.fx||{}, d=G.device||(typeof Tiers!=='undefined'?Tiers.snap():{}), X=Predator.lastX||{}, L=d.lim||{}, E=d.ext||{}, yes=v=>v?'yes':'no', K=G.bk||{}, b=G.budget||{}, r=v=>v==null?'?':Math.round(v), out=[];
    let lo=1e9, hi=-1e9; if(G.HW) for(let i=0;i<G.HW.length;i+=7){ const v=G.HW[i]; if(v<lo) lo=v; if(v>hi) hi=v; }
    out.push(`Predator Engine report · v${PE_VERSION} · ${new Date().toISOString().slice(0,16)}Z`);
    out.push(`device: ${d.gpu||'?'} · ${d.mobile?'phone or tablet':'desktop'}${d.software?' (software renderer)':''} · ${d.os||''} · screen ${d.screen?d.screen.join('x'):'?'} @${d.dpr} · memory ${d.mem||'?'} GB · cores ${d.cores||'?'}`);
    out.push(`canvas: ${gl.drawingBufferWidth}x${gl.drawingBufferHeight} · context ${gl.isContextLost()?'LOST':'ok'}`);
    out.push(`limits: textures per shader ${L.texUnits} · fragment uniforms ${L.fragUni} · vertex uniforms ${L.vertUni} · varyings ${L.vary} · max texture ${d.maxTex} · 3D ${L.tex3d} · layers ${L.layers} · targets ${L.drawBuf}`);
    { const W=Predator.webgpu||(Predator.webgpu={state:typeof navigator!=='undefined'&&navigator.gpu?'checking':'no (not in this browser)'});
      if(W.state==='checking'&&!W.asked){ W.asked=true; navigator.gpu.requestAdapter().then(a=>{ if(!a){ W.state='no (no adapter)'; return; } const f=a.features; W.state='yes'+(f&&f.has('shader-f16')?' · half precision (shader-f16) yes':' · half precision no')+(a.info&&a.info.vendor?' · '+a.info.vendor+' '+(a.info.architecture||''):''); }).catch(e=>{ W.state='no ('+String(e&&e.message||e).slice(0,60)+')'; }); }
      out.push(`WebGPU: ${W.state}   (v148: Safari reports iOS 26 as 18.x in its user agent, so this line is the real check)`); }
    out.push(`extensions: float targets ${yes(E.floatRT)} · float filtering ${yes(E.floatLin)} · ETC2 ${yes(E.etc2)} · ASTC ${yes(E.astc)} · DXT ${yes(E.dxt)} · multi-draw ${yes(E.multiDraw)} · parallel compile ${yes(E.parallelCompile)} · GPU timer ${yes(E.timer)}`);
    out.push(`tier: ${G.tierNow} (setting: ${P.tier}) · path ${G.tierK?G.tierK.path:'?'} · debug ${typeof PE_DEBUG!=='undefined'&&PE_DEBUG?'on':'off'}`);
    out.push(`scene: ${P.world} · camera ${P.camMode} dist ${r(P.camDist)} pitch ${r(P.pitch)} target ${r(P.tx)},${r(P.tz)} · eye ${G.eye?G.eye.map(r).join(','):'?'} · hour ${P.hour!=null?(+P.hour).toFixed(1):'?'} · weather ${P.weather} · view ${P.view}`);
    out.push(`sky: ${P.sky} · sea: ${P.seaModel} · planet ${yes(P.planet)} · plants ${yes(P.plants)} · TAA ${yes(P.taa!==false)} · compressed textures ${yes(G.tx&&G.tx.comp)} · performance ${P.perf}`);
    out.push(`world: ${G.H?'built':'NOT BUILT'} · heights ${G.HW?lo.toFixed(0)+' to '+hi.toFixed(0)+' m':'none'} · size ${r(G.S)} m · water ${G.state||'?'} · still building: ${(G.busy?G.busy():[]).join(', ')||'nothing'}`);
    out.push(`frame ${G.frameN} · ${r(G.pf&&G.pf.fps)} fps · draw calls ${b.calls} · triangles ${b.tris} · textures ${b.texMB} MB`);
    if(typeof FrameT!=='undefined') out.push(`frame time: ${FrameT.line()}`);   /* what limits the frame rate here (renderer/pe_frametime.js) */
    if(typeof GpuTest!=='undefined') out.push('GPU speed test: '+GpuTest.line());
    if(typeof Costs!=='undefined'){ const C=Costs.last; out.push(C?`cost finder (frame ${C.baseMs} ms, ${C.baseFps} fps at ${C.screen.join('x')}, tier ${C.tier}): `+C.costs.map(c=>`${c.feature} ${c.ms} ms${c.note?' ('+c.note+')':''}`).join(' · '):'cost finder: not run yet (Tweak → Cost finder, keep the camera still about 40 s)'); }
    out.push(`terrain: geometry ${X.geoOn===undefined?'?':X.geoOn?'on':'OFF (island painted only)'} (cover ${X.geoK}) · final view ${yes(X.fin)} · pieces in view ${K.nVis}/256 · grid draws ${K.draws} · detail levels ${yes(G.lvOn)} · parallax ${yes(G.pomOn)} · noise texture ${yes(G.nzOn)} · shader flags ${typeof GE_VF!=='undefined'&&GE_VF||'none'}`);
    { const keep=gl.getParameter(gl.FRAMEBUFFER_BINDING), st=f=>{ if(!f||!f.fb) return 'none'; gl.bindFramebuffer(gl.FRAMEBUFFER,f.fb); const s=gl.checkFramebufferStatus(gl.FRAMEBUFFER); return (s===gl.FRAMEBUFFER_COMPLETE?'ok':'INCOMPLETE 0x'+s.toString(16))+' '+f.w+'x'+f.h; };
      out.push(`buffers: scene (32-bit float${typeof GE_F32LIN!=='undefined'&&!GE_F32LIN?', point-read':''}) ${st(G.g)} · final ${st(G.fin)} · sky ${st(G.skyF)} · mirror ${st(G.pl)} · output ${st(X.out)}`); gl.bindFramebuffer(gl.FRAMEBUFFER,keep); }
    const pc=Predator.passLog; out.push('passes (draw calls / triangles / GL error):'); if(pc&&pc.length) for(const p of pc) out.push(`  ${p.name}: ${p.calls} / ${p.tris}${p.err?' / GL ERROR 0x'+p.err.toString(16):''}${p.px?p.px.mode==='unreadable'?' · picture unreadable':` · picture: ${p.px.lit} lit, ${p.px.zero} black, ${p.px.nan} NaN of 9${p.px.mid?', mid '+p.px.mid.map(v=>v!==v?'NaN':(+v).toFixed(2)).join(' '):''}${p.px.mode==='byte'?' (8-bit read)':''}`:''}`); else out.push('  (checking: shown a second after the report opens)');
    out.push(`errors recorded: ${this.list.length}`); for(const e of this.list.slice(-8).reverse()) out.push(`  ${e.at.slice(5,16)} [${e.kind}${e.n?' x'+e.n:''}] ${e.msg.slice(0,300).replace(/\s+/g,' ')}${e.where?' @'+e.where:''} (frame ${e.frame}, ${e.tier}, ${e.flags||'no flags'})`);
    return out.join('\n'); }
  show(){ if(typeof document==='undefined') return; let o=this.box; if(!o){ o=this.box=document.createElement('div'); o.style.cssText='position:fixed;inset:0;z-index:99999;background:rgba(10,12,16,.96);color:#e8ecf1;display:flex;flex-direction:column;padding:10px;font:11.5px/1.45 ui-monospace,Menlo,monospace';
      const pre=document.createElement('pre'); pre.style.cssText='flex:1;overflow:auto;white-space:pre-wrap;word-break:break-word;margin:0 0 8px;user-select:text;-webkit-user-select:text'; const row=document.createElement('div'); row.style.cssText='display:flex;gap:8px';
      const mk=(t,f)=>{ const b=document.createElement('button'); b.textContent=t; b.style.cssText='flex:1;padding:10px;border-radius:10px;border:1px solid rgba(255,255,255,.25);background:#1c212b;color:#fff;font:600 13px system-ui,sans-serif'; b.onclick=f; row.appendChild(b); return b; };
      const cp=mk('Copy',()=>{ const t=pre.textContent, done=()=>{ cp.textContent='Copied'; setTimeout(()=>cp.textContent='Copy',1200); }; if(navigator.clipboard&&navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(done,()=>{}); else { const a=document.createElement('textarea'); a.value=t; document.body.appendChild(a); a.select(); try{ document.execCommand('copy'); done(); }catch(e){} a.remove(); } });
      mk('Clear errors',()=>{ this.clear(); pre.textContent=this.text(); }); mk('Close',()=>{ o.style.display='none'; }); o.appendChild(pre); o.appendChild(row); document.body.appendChild(o); o._pre=pre; }
    o.style.display='flex'; Predator.passLog=null; Predator.glCheck=3; o._pre.textContent=this.text(); setTimeout(()=>{ if(o.style.display!=='none') o._pre.textContent=this.text(); },1300); }
  /* wired by engine/main.js once every system has been made (R: the systems by key, R.core the scheduler, R.engine the old engine object): old names, steps, passes, script calls */
  init(R){ this.R=R;
/* What a pass left in the picture, read back straight after it (only on the frames the report asks for): nine points of the buffer that pass draws into.
   'lit' = points with any light, 'black' = all zero, 'NaN' = not a number (a broken sum: the final pass turns those black). mid = the middle point's colour. */
Predator.probe=function(host,X,p){ const T={'sky':X.g&&X.g.T&&X.g.T[0],'planet, misc':X.g&&X.g.T&&X.g.T[0],'terrain, plants, objects':X.g&&X.g.T&&X.g.T[0],'water, effect object':host.fin,'light shafts, spot beam':host.fin,'atmosphere':X.scT||host.fin,'final pass':X.out,'clouds (volumetric sky)':host.skyF,'water reflection (planar)':host.pl}[p.label]; if(!T||!T.fb) return null;
  const w=T.w, h=T.h, f=new Float32Array(4), b=new Uint8Array(4), keep=gl.getParameter(gl.FRAMEBUFFER_BINDING); let nan=0, zero=0, lit=0, mid=null, mode='float'; gl.bindFramebuffer(gl.FRAMEBUFFER,T.fb); while(gl.getError());
  for(let j=0;j<3;j++) for(let i=0;i<3;i++){ const x=Math.floor(w*(.2+.3*i)), y=Math.floor(h*(.2+.3*j)); let v=null;
    if(mode==='float'){ gl.readPixels(x,y,1,1,gl.RGBA,gl.FLOAT,f); if(gl.getError()) mode='byte'; else v=[f[0],f[1],f[2]]; }
    if(mode==='byte'){ gl.readPixels(x,y,1,1,gl.RGBA,gl.UNSIGNED_BYTE,b); if(gl.getError()){ mode='unreadable'; break; } v=[b[0]/255,b[1]/255,b[2]/255]; }
    if(v.some(q=>q!==q)) nan++; else if(Math.abs(v[0])+Math.abs(v[1])+Math.abs(v[2])<1e-5) zero++; else lit++; if(i===1&&j===1) mid=v; }
  gl.bindFramebuffer(gl.FRAMEBUFFER,keep); return {lit,zero,nan,mid,mode}; };
Object.assign(GE,{ report(){ if(!Predator.passLog) Predator.glCheck=3; return PELog.text(); }, crashes(){ return PELog.list.slice(); }, crashClear(){ PELog.clear(); return true; } });
  }
}

/* =====================================================================
   Predator Engine · water system · sea state (sea_state.js): the physics of a wind-driven sea on the CPU, with no drawing in it.
   From the wind speed or a chosen Beaufort force it gives everything the wave simulation (sea_fft.js) and the sea's shaders need: the spectrum's peak and level
   (JONSWAP wind sea + swell, Donelan-Banner spreading), the significant wave height, the slope variance of each wave layer (the glitter's roughness), the foam
   thresholds per force, and the rescale that makes the two large wave layers as high as the spectrum says. Ported from sea-state-ocean (after NVIDIA WaveWorks).
     SeaState.force(P)            Beaufort force 0-12: the Sea state slider, or from the wind speed (U10 = 0.836·B^1.5) when the slider is at -1
     SeaState.name(B)             'Fresh breeze' ...
     SeaState.params(sim,B,wa)    the sea for force B and wind direction wa (sim: the simulation's size and its fixed noise, for the rescale)
   ===================================================================== */
const GO_G=9.81, GO_LC=[500,68,9.4], GO_KMIN=[2*Math.PI/500,2*Math.PI*6/68,2*Math.PI*6/9.4,0], GO_KMAX=[2*Math.PI*6/68,2*Math.PI*6/9.4,1e9,0], GO_REPEAT=400;
function goJonswap(w,wp,alpha){ if(w<=0) return 0; const s=w<=wp?.07:.09, r=Math.exp(-((w-wp)**2)/(2*s*s*wp*wp)); return alpha*GO_G*GO_G/w**5*Math.exp(-1.25*(wp/w)**4)*Math.pow(3.3,r); }
function goInteg(f,a,b,n){ const h=(b-a)/n; let s=0; for(let i=0;i<n;i++) s+=f(a+(i+.5)*h); return s*h; }
const GO_SWS=14, GO_SWN=1/goInteg(t=>Math.pow(Math.max(Math.cos(t*.5),0),2*GO_SWS),-Math.PI,Math.PI,2000), GO_SWWP=2*Math.PI/11.5, GO_SWU=goInteg(w=>goJonswap(w,GO_SWWP,1),.05,6,1500);
const goWrap=a=>{ a=(a+Math.PI)%(2*Math.PI); if(a<0) a+=2*Math.PI; return a-Math.PI; };
function goSpread(th,w,wp){ const r=w/wp; let b; if(r<.95) b=2.61*r**1.3; else if(r<1.6) b=2.28*r**-.65; else b=10**(-.4+.8393*Math.exp(-.567*Math.log(r*r))); const ch=Math.cosh(b*th); return b/(2*Math.tanh(b*Math.PI))/(ch*ch); }
function goPsi(kx,kz,wp,alpha,swA,wa){ const kl=Math.hypot(kx,kz), w=Math.sqrt(GO_G*kl), ang=Math.atan2(kz,kx);
  let S=goJonswap(w,wp,alpha)*goSpread(goWrap(ang-wa),w,wp); S+=goJonswap(w,GO_SWWP,swA)*GO_SWN*Math.pow(Math.max(Math.cos(goWrap(ang-wa-.6)*.5),0),2*GO_SWS); return S*(GO_G/(2*w))/kl*Math.exp(-kl*kl*1e-4); }
const GO_KF=[9,6,4,2.6,2.1,1.8,1.6,1.45,1.3,1.15,1,.85,.7];   /* whitecap amount per Beaufort force */

const GO_NAMES=['Calm','Light air','Light breeze','Gentle breeze','Moderate breeze','Fresh breeze','Strong breeze','Near gale','Gale','Strong gale','Storm','Violent storm','Hurricane'];
class SeaState {
  static force(P){ const f=+P.seaForce; return f>=0?clamp(f,0,12):clamp(Math.pow(Math.max(P.windSpeed??8,0)/.836,2/3),0,12); }
  static name(B){ return GO_NAMES[clamp(Math.round(B),0,12)]; }
  /* the realised wave height of the two large layers, rescaled to the spectrum (the noise is fixed, so this is cached per force and wind) */
  static amp(O,B,wp,alpha,swA,wa){ const key=B+':'+O.N+':'+wa.toFixed(3); if(O.ampC.has(key)) return O.ampC.get(key); const N=O.N, nz=O.nz, out=[1,1,1,1];
    for(let c=0;c<2;c++){ const dk=2*Math.PI/GO_LC[c], nmax=Math.min(N/2-1,Math.ceil(GO_KMAX[c]/dk)); let real=0;
      for(let iz=-nmax;iz<=nmax;iz++) for(let ix=-nmax;ix<=nmax;ix++){ const kx=ix*dk, kz=iz*dk, kl=Math.hypot(kx,kz); if(kl<GO_KMIN[c]||kl>=GO_KMAX[c]) continue;
        const i=((c*N+(iz+N)%N)*N+(ix+N)%N)*4; real+=(nz[i]*nz[i]+nz[i+1]*nz[i+1])*goPsi(kx,kz,wp,alpha,swA,wa)*dk*dk*.25; }
      real*=2; const target=goInteg(w=>goJonswap(w,wp,alpha)+goJonswap(w,GO_SWWP,swA),Math.sqrt(GO_G*GO_KMIN[c]),Math.sqrt(GO_G*GO_KMAX[c]),800); out[c]=real>0?clamp(Math.sqrt(target/real),.6,2.2):1; }
    O.ampC.set(key,out); return out; }
  /* the sea state for force B: spectrum peak and level, swell, significant wave height, slope variance per layer, foam thresholds, the quick caustics' strength */
  static params(O,B,wa){ const F=300e3, pr=b=>{ const U=Math.max(.5,.836*Math.pow(b,1.5)); return {U,wp:Math.max(22*Math.pow(GO_G*GO_G/(U*F),1/3),.855*GO_G/U),alpha:.076*Math.pow(U*U/(F*GO_G),.22),swA:((.55+.04*b)/4)**2/GO_SWU}; };
    const q=pr(B), S=w=>goJonswap(w,q.wp,q.alpha)+goJonswap(w,GO_SWWP,q.swA), m0=goInteg(w=>goJonswap(w,q.wp,q.alpha),.05,40,2500), Hs=4*Math.sqrt(m0+((.55+.04*B)/4)**2);
    const nyq=Math.PI*O.N/GO_LC[2], band=[[GO_KMIN[0],GO_KMAX[0]],[GO_KMIN[1],GO_KMAX[1]],[GO_KMIN[2],nyq]];
    const sv=band.map(([a,b])=>goInteg(w=>(w**4/(GO_G*GO_G))*S(w),Math.sqrt(GO_G*a),Math.sqrt(GO_G*b),600)), lap=band.map(([a,b])=>Math.sqrt(goInteg(w=>(w**8/GO_G**4)*S(w),Math.sqrt(GO_G*a),Math.sqrt(GO_G*b),600)));
    const b0=Math.floor(B), b1=Math.min(12,b0+1), f=B-b0, pa=b=>{ const r=pr(b); return SeaState.amp(O,b,r.wp,r.alpha,r.swA,wa); }, A0=pa(b0), A1=pa(b1), amp=A0.map((v,i)=>v+(A1[i]-v)*f);
    const lambda=1.15-.03*Math.max(B-5,0), bi=Math.min(11,b0), kf=GO_KF[bi]+(GO_KF[bi+1]-GO_KF[bi])*(B-bi), sj=sv.map((v,c)=>lambda*Math.sqrt(v)*(c<2?amp[c]:1));
    return {B,...q,Hs,sv,lap,amp,lambda,foamC:sj.map(sg=>[1-kf*sg,4.5/Math.max(sg,.02),Math.LN2/(1.1+2.2*B/12),0]),causK:[Math.min(.45/Math.max(lap[2],1e-3),1.5),Math.min(.45/Math.max(lap[1],1e-3),6)],
      /* for the sea bed's caustics: x = the surface's rms curvature per rad/m of the shortest wave counted; y, z turn a cut-off wavenumber into a mip level of the 68 m and 9.4 m
         layers; w = how hard the waves kept at each depth should focus (rms of s * curvature) */
      causP:[Math.max(Math.hypot(lap[1]*amp[1],lap[2])/nyq,2e-3),Math.log2(4*O.N/GO_LC[1]),Math.log2(4*O.N/GO_LC[2]),.85]}; }
}

/* =====================================================================
   Predator Engine · water system · the wave simulation (sea_fft.js): class SeaSim, a system that keeps its own state (Sea). Ported from sea-state-ocean.
   Three FFT wave layers (500 m, 68 m, 9.4 m tiles) of the sea state's spectrum (sea_state.js). A Stockham inverse FFT runs in fragment shaders with 8 real fields packed
   into 4 complex ones, mixed radix: 8 passes a frame. Then the layers are put together (displacement, slopes, foam that grows where crests fold and decays) and a quick
   caustics map is made from the surface curvature.
     Sea.step(P,dt)     one step when the sea model is the FFT ocean (nothing is allocated or run otherwise)
     Sea.uniforms(P)    what the sea's shaders read: uFD displacement xyz + foam (3 layers, mipmapped), uFG slopes and derivatives, uFC caustics, uFL tile sizes and N, uFSV
     Sea.sim            the simulation's textures and the sea state in use (Sea.sim.SP); the engine's old name for it is `oc`
     Sea.safe           self-check: every other frame the rms height of the layers as the GPU really made them is read back (without stalling). The spectrum is scaled so the
                        two large layers have an rms of a quarter of the significant wave height; if they stay far below that for about a second the simulation is not
                        working on this GPU, and it is rebuilt on a safer path instead of being left a flat sea: level 1 the plain radix-2 FFT with no tile clears,
                        level 2 the other float format (half floats instead of full, or the reverse). The read-out and the Report say which path is in use.
   Phone GPUs that render in tiles get a clear before each pass that redraws its whole target (the old pixels are then never read back from memory).
   Budget at N = 128: 1 + 8 + 3 + 1 small passes a frame (N x 3N and N x N), two mipmap builds, one 1 x 1 readback every other frame.
   ===================================================================== */
const GO_HEAD=`#version 300 es
  precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DArray; const float PI=3.14159265359;
  vec2 cm(vec2 a,vec2 b){ return vec2(a.x*b.x-a.y*b.y,a.x*b.y+a.y*b.x); }`;
const GO_FS={
  /* initial spectrum h0(k): dual JONSWAP (wind sea + swell); the cascades are stacked vertically */
  spec:`uniform sampler2D uNoise; uniform int uN; uniform vec4 uL,uKmin,uKmax,uWind,uSwell,uAmp; uniform float uSwellNorm; out vec4 o;
    float jonswap(float w,float wp,float alpha){ float s=w<=wp?.07:.09, r=exp(-(w-wp)*(w-wp)/(2.*s*s*wp*wp)); return alpha*96.2361/pow(w,5.)*exp(-1.25*pow(wp/w,4.))*pow(3.3,r); }
    float wrapA(float a){ return mod(a+PI,2.*PI)-PI; }
    float spreadDB(float th,float w,float wp){ float r=w/wp, b; if(r<.95) b=2.61*pow(r,1.3); else if(r<1.6) b=2.28*pow(r,-.65); else b=pow(10.,-.4+.8393*exp(-.567*log(r*r))); float ch=cosh(b*th); return b/(2.*tanh(b*PI))/(ch*ch); }
    void main(){ ivec2 p=ivec2(gl_FragCoord.xy); int N=uN, c=p.y/N, qy=p.y-c*N, nx=p.x<N/2?p.x:p.x-N, nz=qy<N/2?qy:qy-N; float L=c==0?uL.x:(c==1?uL.y:uL.z), kmin=c==0?uKmin.x:(c==1?uKmin.y:uKmin.z), kmax=c==0?uKmax.x:(c==1?uKmax.y:uKmax.z), dk=2.*PI/L;
      vec2 k=vec2(float(nx),float(nz))*dk; float kl=length(k); if(kl<max(kmin,1e-6)||kl>=kmax){ o=vec4(0.); return; }
      float w=sqrt(9.81*kl), dwdk=9.81/(2.*w), ang=atan(k.y,k.x), S=jonswap(w,uWind.x,uWind.y)*spreadDB(wrapA(ang-uWind.z),w,uWind.x);
      S+=jonswap(w,uSwell.x,uSwell.y)*uSwellNorm*pow(max(cos(wrapA(ang-uSwell.z)*.5),0.),2.*uSwell.w);
      float amp=sqrt(S*dwdk/kl*exp(-kl*kl*1e-4))*dk*.5*(c==0?uAmp.x:(c==1?uAmp.y:1.)); o=vec4(texelFetch(uNoise,p,0).xy*amp,0.,0.); }`,
  /* time evolution: 8 real fields packed into 4 complex ones (h + iDx, Dz + i hx, hz + i Dxx, Dzz + i Dxz); frequencies quantised so it repeats every 400 s */
  evolve:`uniform sampler2D uH0; uniform int uN; uniform vec4 uL; uniform float uT,uW0; layout(location=0) out vec4 oA; layout(location=1) out vec4 oB;
    void main(){ ivec2 p=ivec2(gl_FragCoord.xy); int N=uN, c=p.y/N, qx=p.x, qy=p.y-c*N, nx=qx<N/2?qx:qx-N, nz=qy<N/2?qy:qy-N;
      if(nx==-N/2||nz==-N/2||(nx==0&&nz==0)){ oA=vec4(0.); oB=vec4(0.); return; }
      float L=c==0?uL.x:(c==1?uL.y:uL.z); vec2 k=vec2(float(nx),float(nz))*(2.*PI/L); float kl=length(k);
      vec2 h0=texelFetch(uH0,p,0).xy, h0m=texelFetch(uH0,ivec2((N-qx)%N,(N-qy)%N+c*N),0).xy; float w=floor(sqrt(9.81*kl)/uW0)*uW0, ph=mod(w*uT,2.*PI); vec2 e=vec2(cos(ph),sin(ph));
      vec2 h=cm(h0,e)+cm(vec2(h0m.x,-h0m.y),vec2(e.x,-e.y)), ih=vec2(-h.y,h.x), kn=k/kl, Dx=ih*kn.x, Dz=ih*kn.y, hx=ih*k.x, hz=ih*k.y, Dxx=-h*(k.x*kn.x), Dzz=-h*(k.y*kn.y), Dxz=-h*(k.x*kn.y);
      oA=vec4(h+vec2(-Dx.y,Dx.x),Dz+vec2(-hx.y,hx.x)); oB=vec4(hz+vec2(-Dxx.y,Dxx.x),Dzz+vec2(-Dxz.y,Dxz.x)); }`,
  /* Stockham inverse FFT pass, mixed radix (rows, then columns); the cascades are stacked vertically. uR = 4 takes two radix-2 stages in one pass
     (uR = 2 is the plain pass): 8 passes a frame at N = 128 or 256 instead of 14 or 16. uL = the transform length reached after this pass. */
  fft:`uniform sampler2D uA,uB; uniform int uN,uL,uR,uHoriz; layout(location=0) out vec4 oA; layout(location=1) out vec4 oB;
    void main(){ ivec2 p=ivec2(gl_FragCoord.xy); int N=uN, idx=p.x, base=0; if(uHoriz==0){ base=(p.y/N)*N; idx=p.y-base; }
      int q=uL/uR, j=idx%uL, src=(idx/uL)*q+j%q, G=N/uR; ivec2 p0=uHoriz==1?ivec2(src,p.y):ivec2(p.x,base+src), st=uHoriz==1?ivec2(G,0):ivec2(0,G);
      oA=texelFetch(uA,p0,0); oB=texelFetch(uB,p0,0);
      for(int m=1;m<4;m++){ if(m>=uR) break; float ang=2.*PI*float((j*m)%uL)/float(uL); vec2 tw=vec2(cos(ang),sin(ang)); vec4 a=texelFetch(uA,p0+st*m,0), b=texelFetch(uB,p0+st*m,0);
        oA+=vec4(cm(tw,a.xy),cm(tw,a.zw)); oB+=vec4(cm(tw,b.xy),cm(tw,b.zw)); } }`,
  /* displacement, slopes and Jacobian foam, which builds where crests fold (J below the threshold) and decays */
  asm:`uniform sampler2D uA,uB; uniform highp sampler2DArray uPrev; uniform int uN,uC; uniform float uLambda,uDt; uniform vec4 uFoam; layout(location=0) out vec4 oD; layout(location=1) out vec4 oG;
    void main(){ ivec2 q=ivec2(gl_FragCoord.xy), p=ivec2(q.x,q.y+uC*uN); vec4 A=texelFetch(uA,p,0), B=texelFetch(uB,p,0); float lam=uLambda, jxx=1.+lam*B.y, jzz=1.+lam*B.z, jxz=lam*B.w, J=jxx*jzz-jxz*jxz;
      float f=texelFetch(uPrev,ivec3(q,uC),0).w*exp(-uFoam.z*uDt)+max(uFoam.x-J,0.)*uFoam.y*uDt; oD=vec4(lam*A.y,A.x,lam*A.z,clamp(f,0.,1.8)); oG=vec4(A.w,B.x,lam*B.y,lam*B.z); }`,
  /* caustics: how the surface curvature focuses light (from the two small cascades) */
  /* caustics: the quick map (how hard each of the two short layers focuses at one fixed depth: light shafts read it) and, for the sea bed, each layer's second derivatives
     (hxx, hzz, hxz): the bed works out the focusing at its own depth from them (terrain shader, geCaus) */
  caus:`uniform highp sampler2DArray uDeriv; uniform int uN; uniform vec4 uL; uniform vec2 uK; layout(location=0) out vec4 o; layout(location=1) out vec4 oH1; layout(location=2) out vec4 oH2;
    vec3 hess(int c,ivec2 q,float texel){ int N=uN; vec2 r=texelFetch(uDeriv,ivec3((q.x+1)%N,q.y,c),0).xy, l=texelFetch(uDeriv,ivec3((q.x+N-1)%N,q.y,c),0).xy, u=texelFetch(uDeriv,ivec3(q.x,(q.y+1)%N,c),0).xy, d=texelFetch(uDeriv,ivec3(q.x,(q.y+N-1)%N,c),0).xy;
      return vec3(r.x-l.x,u.y-d.y,.5*(u.x-d.x+r.y-l.y))/(2.*texel); }
    void main(){ ivec2 q=ivec2(gl_FragCoord.xy); float n=float(uN); vec3 h2=hess(2,q,uL.z/n), h1=hess(1,q,uL.y/n); float J2=1.+uK.x*(h2.x+h2.y), J1=1.+uK.y*(h1.x+h1.y);
      o=vec4(min(1./max(abs(J2),.1),6.),min(1./max(abs(J1),.1),6.),0.,1.); oH1=vec4(h1,0.); oH2=vec4(h2,0.); }`,
  /* the self-check's read-out: the rms height of each wave layer as the GPU really produced it, over a scatter of 36 texels */
  rms:`uniform highp sampler2DArray uFD; out vec4 o;
    void main(){ int n=textureSize(uFD,0).x; vec3 m=vec3(0.); for(int j=0;j<6;j++) for(int k=0;k<6;k++){ ivec2 q=ivec2(((k*n)/6+3*j+1)%n,((j*n)/6+5*k+2)%n);
        for(int c=0;c<3;c++){ float h=texelFetch(uFD,ivec3(q,c),0).y; m[c]+=h*h; } } o=vec4(sqrt(m/36.),1.); }`
};

class SeaSim extends PESystem { static key='sea'; static needs=['tiers'];
  constructor(){ super('water.sea',{label:'Water: sea state and wave simulation',file:'sea_state.js, sea_fft.js',groups:['Ocean'],isOn:P=>P.seaModel===GE_SEAS[1]});
    this.sim=null; this.safe={level:0,half:!EXT_CBF,radix2:!EXT_CBF,dead:false}; this.health={bad:0,ratio:1,n:0}; this.rb=null; this.frame=0; this.testFail=0; }
  /* a GPU that renders in tiles (phones, Apple silicon) */
  get tiled(){ if(this._tiled==null){ const g=String((typeof Tiers!=='undefined'&&Tiers.device&&Tiers.device.gpu)||''); this._tiled=/Apple|Mali|Adreno|PowerVR/i.test(g)||(typeof matchMedia==='function'&&matchMedia('(pointer: coarse)').matches); } return this._tiled; }
  /* texture filtering across the waves follows the tier: 2x on the low tiers, 4x Medium, 8x High, 16x above */
  aniso(){ const t=String((typeof Tiers!=='undefined'&&Tiers.now)||'Medium'); return /Low/i.test(t)?2:/Medium/i.test(t)?4:/High/i.test(t)?8:16; }
  setAniso(){ const O=this.sim, an=gl.getExtension('EXT_texture_filter_anisotropic'); if(!O||!an) return; const a=Math.min(this.aniso(),gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT)); if(O.an===a) return; O.an=a;
    for(const t of [...O.disp,O.deriv]){ gl.bindTexture(gl.TEXTURE_2D_ARRAY,t); gl.texParameterf(gl.TEXTURE_2D_ARRAY,an.TEXTURE_MAX_ANISOTROPY_EXT,a); } gl.bindTexture(gl.TEXTURE_2D_ARRAY,null); }
  alloc(N){ const O=this.sim; if(O&&O.N===N) return O; if(O) this.free();
    const C=3, lv=Math.log2(N)+1, half=this.safe.half, SIMF=half?gl.RGBA16F:gl.RGBA32F, SIMT=half?gl.HALF_FLOAT:gl.FLOAT;
    const tex2=(w,h,fmt,type,data,o={})=>{ const t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t); const lvl=o.levels||1; gl.texStorage2D(gl.TEXTURE_2D,lvl,fmt,w,h); if(data) gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,w,h,gl.RGBA,type,data);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,lvl>1?gl.LINEAR_MIPMAP_LINEAR:o.lin?gl.LINEAR:gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,o.lin||lvl>1?gl.LINEAR:gl.NEAREST);
      const wr=o.rep?gl.REPEAT:gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,wr); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,wr); return t; };
    const arr=(layers=C)=>{ const t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY,t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY,lv,gl.RGBA16F,N,N,layers);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_S,gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_T,gl.REPEAT); return t; };
    const fb=(atts)=>{ const f=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,f); atts.forEach((a,i)=>{ if(a.layer!=null) gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+i,a.tex,0,a.layer); else gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+i,gl.TEXTURE_2D,a.tex||a,0); });
      gl.drawBuffers(atts.map((a,i)=>gl.COLOR_ATTACHMENT0+i)); return f; };
    /* the fixed Gaussian noise the spectrum is drawn with (a seeded generator, so the sea is the same every time) */
    let a=90210; const rnd=()=>{ a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; };
    const nz=new Float32Array(N*N*C*4); for(let i=0;i<nz.length;i+=2){ let u=0; while(u===0) u=rnd(); const v=rnd(), m=Math.sqrt(-2*Math.log(u)); nz[i]=m*Math.cos(2*Math.PI*v); nz[i+1]=m*Math.sin(2*Math.PI*v); }
    const noise=tex2(N,N*C,gl.RGBA32F,gl.FLOAT,nz), h0=tex2(N,N*C,SIMF,SIMT,null), fa=[tex2(N,N*C,SIMF,SIMT,null),tex2(N,N*C,SIMF,SIMT,null)], fbb=[tex2(N,N*C,SIMF,SIMT,null),tex2(N,N*C,SIMF,SIMT,null)];
    const disp=[arr(),arr()], deriv=arr(C+2) /* layers 3, 4: the second derivatives of layers 1, 2 */, caus=tex2(N,N,gl.RGBA16F,gl.HALF_FLOAT,null,{levels:lv,rep:1,lin:1}), hess=[tex2(N,N,gl.RGBA16F,gl.HALF_FLOAT,null),tex2(N,N,gl.RGBA16F,gl.HALF_FLOAT,null)];
    const pr=this.p||(this.p=(()=>{ const P=s=>program(GO_HEAD+s); return {spec:P(GO_FS.spec),evolve:P(GO_FS.evolve),fft:P(GO_FS.fft),asm:P(GO_FS.asm),caus:P(GO_FS.caus),rms:P(GO_FS.rms)}; })());
    const n={N,lv,nz,noise,h0,fa,fb:fbb,disp,deriv,caus,cur:0,ampC:new Map(),h0F:fb([h0]),fftF:[fb([fa[0],fbb[0]]),fb([fa[1],fbb[1]])],asmF:[0,1].map(p=>[0,1,2].map(c=>fb([{tex:disp[p],layer:c},{tex:deriv,layer:c}]))),causF:fb([caus,hess[0],hess[1]]),hess,p:pr,spD:true,t:0,half};
    for(const p of [0,1]) for(const f of n.asmF[p]){ gl.bindFramebuffer(gl.FRAMEBUFFER,f); gl.viewport(0,0,N,N); gl.clearBufferfv(gl.COLOR,0,[0,0,0,0]); gl.clearBufferfv(gl.COLOR,1,[0,0,0,0]); }
    gl.bindFramebuffer(gl.FRAMEBUFFER,null); this.sim=n; this.setAniso(); return n; }
  free(){ const O=this.sim; if(!O) return; [O.noise,O.h0,...O.fa,...O.fb,...O.disp,O.deriv,O.caus,...O.hess].forEach(t=>gl.deleteTexture(t)); [O.h0F,...O.fftF,O.causF,...O.asmF.flat()].forEach(f=>gl.deleteFramebuffer(f)); this.sim=null; }
  /* one step of the sea: the spectrum when the sea state changes, then evolve, the FFT passes, the three layers put together, mipmaps, caustics, the self-check */
  step(P,dt){ const on=P.seaModel===GE_SEAS[1]; if(!on){ if(this.sim) this.free(); return; }
    const tn=GE_TIERS.indexOf(this.R&&this.R.tiers?this.R.tiers.now:''), N=P.fftRes?(P.fftRes==='256 (desktop)'?256:128):(tn>=3?256:128),   /* grid size by tier, as the demo's quality levels have it */  O=this.alloc(N), B=SeaState.force(P), wa=(P.wind||0)*Math.PI/180, sig=B.toFixed(2)+':'+wa.toFixed(3)+':'+N;
    if(O.sig!==sig){ O.sig=sig; O.SP=SeaState.params(O,B,wa); O.spD=true; } const SP=O.SP; O.t=(O.t+dt*(P.seaSpeed??1))%GO_REPEAT; this.setAniso();
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindVertexArray(quadVAO); const clr=this.tiled&&!this.safe.level, Z=SeaSim.ZERO;
    const draw=(f,w,h,na=1)=>{ gl.bindFramebuffer(gl.FRAMEBUFFER,f); gl.viewport(0,0,w,h); if(clr) for(let i=0;i<na;i++) gl.clearBufferfv(gl.COLOR,i,Z); gl.drawArrays(gl.TRIANGLES,0,3); };
    if(O.spD){ use(O.p.spec,{uNoise:{tex:O.noise},uN:{i:N},uL:[...GO_LC,N],uKmin:GO_KMIN,uKmax:GO_KMAX,uWind:[SP.wp,SP.alpha,wa,0],uSwell:[GO_SWWP,SP.swA,wa+.6,GO_SWS],uSwellNorm:GO_SWN,uAmp:SP.amp}); draw(O.h0F,N,N*3); O.spD=false; }
    use(O.p.evolve,{uH0:{tex:O.h0},uN:{i:N},uL:[...GO_LC,N],uT:O.t,uW0:2*Math.PI/GO_REPEAT}); draw(O.fftF[0],N,N*3,2);
    let src=0; const lg=Math.log2(N), radix=this.safe.radix2?Array(lg).fill(2):lg%2?[2,...Array((lg-1)/2).fill(4)]:Array(lg/2).fill(4);
    for(let d=0;d<2;d++){ let L=1; for(const r of radix){ L*=r; const dst=1-src; use(O.p.fft,{uA:{tex:O.fa[src]},uB:{tex:O.fb[src]},uN:{i:N},uL:{i:L},uR:{i:r},uHoriz:{i:d===0?1:0}}); draw(O.fftF[dst],N,N*3,2); src=dst; } }
    const prev=O.cur, nxt=1-prev; gl.useProgram(O.p.asm.p);
    for(let c=0;c<3;c++){ use(O.p.asm,{uA:{tex:O.fa[src]},uB:{tex:O.fb[src]},uN:{i:N},uC:{i:c},uLambda:SP.lambda,uDt:Math.min(dt,.1),uFoam:SP.foamC[c]}); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D_ARRAY,O.disp[prev]); gl.uniform1i(O.p.asm.u.uPrev,2); draw(O.asmF[nxt][c],N,N,2); }
    O.cur=nxt; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY,O.disp[nxt]); gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    use(O.p.caus,{uN:{i:N},uL:[...GO_LC,N],uK:SP.causK}); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY,O.deriv); gl.uniform1i(O.p.caus.u.uDeriv,0); draw(O.causF,N,N,3);
    /* the second derivatives go into layers 3 and 4 of the slope texture (one texture for the shaders that light the bed), then its mip chain is built */
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,O.causF); for(let k=0;k<2;k++){ gl.readBuffer(gl.COLOR_ATTACHMENT1+k); gl.copyTexSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,0,3+k,0,0,N,N); } gl.readBuffer(gl.COLOR_ATTACHMENT0); gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    gl.bindTexture(gl.TEXTURE_2D,O.caus); gl.generateMipmap(gl.TEXTURE_2D); this.watch(O);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY,null); gl.bindFramebuffer(gl.FRAMEBUFFER,null); }
  /* the self-check's readback: a 1 x 1 float pixel through a pixel buffer and a fence, so nothing waits for the GPU */
  watch(O){ if(!EXT_CBF||this.safe.dead) return; const R=this.rb||(this.rb=(()=>{ const t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t); gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA32F,1,1); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
      const f=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,f); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0); const b=gl.createBuffer(); gl.bindBuffer(gl.PIXEL_PACK_BUFFER,b); gl.bufferData(gl.PIXEL_PACK_BUFFER,16,gl.STREAM_READ); gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);
      return {tex:t,fbo:f,pbo:b,sync:null,data:new Float32Array(4)}; })());
    if(R.sync){ const st=gl.clientWaitSync(R.sync,0,0); if(st===gl.TIMEOUT_EXPIRED) return; gl.deleteSync(R.sync); R.sync=null; if(st!==gl.WAIT_FAILED){ gl.bindBuffer(gl.PIXEL_PACK_BUFFER,R.pbo); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER,0,R.data); gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null); this.check(R.data[0],R.data[1]); if(!this.sim) return; } }
    if((this.frame++&1)||!this.sim) return;
    use(O.p.rms,{}); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY,O.disp[O.cur]); gl.uniform1i(O.p.rms.u.uFD,0); gl.bindFramebuffer(gl.FRAMEBUFFER,R.fbo); gl.viewport(0,0,1,1); gl.drawArrays(gl.TRIANGLES,0,3);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER,R.pbo); gl.readPixels(0,0,1,1,gl.RGBA,gl.FLOAT,0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null); R.sync=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0); }
  /* r0, r1: the rms height of the two large layers as the GPU made them; they should come to a quarter of the significant wave height */
  check(r0,r1){ const S=this.safe, O=this.sim, H=this.health; if(S.dead||!O||!O.SP||O.SP.Hs<.2) return; const got=this.testFail>0?(this.testFail--,0):Math.hypot(r0,r1), want=O.SP.Hs/4; H.ratio=got/want; H.n++;
    if(got>.2*want){ H.bad=0; return; }   /* a NaN fails this test too */
    if(++H.bad<30) return; H.bad=0;
    if(S.level===0){ S.level=1; S.radix2=true; } else if(S.level===1&&EXT_CBF){ S.level=2; S.half=!S.half; } else { S.dead=true; }
    const msg=S.dead?'the wave simulation does not work on this GPU (flat sea)':'the wave simulation came out flat; rebuilt on safe path '+S.level+(S.level===1?' (plain FFT, no tile clears)':' ('+(S.half?'half':'full')+' floats)');
    if(typeof PELog!=='undefined') PELog.add('sea',msg); if(!S.dead) this.free(); }
  /* what the sea's shaders read, and for the glitter's roughness the slope variance per layer */
  uniforms(P){ const O=this.sim; if(!O||P.seaModel!==GE_SEAS[1]) return {};
    const SP=O.SP; return {uFD:{tex:O.disp[O.cur],arr:1},uFG:{tex:O.deriv,arr:1},uFC:{tex:O.caus},uFL:[...GO_LC,O.N],uFSV:[SP.sv[0]*SP.amp[0]**2,SP.sv[1]*SP.amp[1]**2,SP.sv[2],SP.Hs],uFCP:SP.causP}; }
  /* for the read-out line: the sea state in words, and the self-check's verdict when it is not the normal path */
  hud(){ const O=this.sim; if(!O||!O.SP) return ''; const S=this.safe; return 'sea: Force '+O.SP.B.toFixed(1)+' ('+SeaState.name(O.SP.B)+'), waves '+O.SP.Hs.toFixed(1)+' m'+(S.dead?' · wave sim failed on this GPU':S.level?' · safe wave sim '+S.level:''); }
  /* wired by engine/main.js once every system has been made (R: the systems by key, R.core the scheduler, R.engine the old engine object): old names, steps, passes, script calls */
  init(R){ Predator.uniforms(this.name,1,X=>this.uniforms(X.P)); Predator.flag(this.name,U=>U.uFD?'FFTSEA':''); R.commands.on('sea.force',f=>GE.set({seaModel:GE_SEAS[1],seaForce:+f}),'sea.force 0..12: the FFT ocean at that Beaufort force'); R.commands.on('sea',()=>this.hud?GE.sea():null,'the wave simulation\'s state'); this.R=R;
/* the engine's old names (oc, oceanStep, oceanU, oceanFree, oceanB) go on working, read and written through to the system */
Predator.expose(GameEngine,Sea,{oc:'sim'},{oceanStep:'step',oceanU:'uniforms',oceanFree:'free',seaHud:'hud'});
GameEngine.oceanB=P=>SeaState.force(P);
/* a repeatable shot starts the sea from the same moment: its clock at zero and no foam left from before */
Predator.freshIf('water.sea',function(){ const O=Sea.sim; if(!O) return; O.t=0; for(const p of [0,1]) for(const f of O.asmF[p]){ gl.bindFramebuffer(gl.FRAMEBUFFER,f); gl.viewport(0,0,O.N,O.N); gl.clearBufferfv(gl.COLOR,0,SeaSim.ZERO); gl.clearBufferfv(gl.COLOR,1,SeaSim.ZERO); } gl.bindFramebuffer(gl.FRAMEBUFFER,null); });
Object.assign(GE,{ /* GE.sea(): the sea state in use and the wave simulation's self-check */
  sea(){ const O=Sea.sim; return {on:!!O,force:O&&O.SP?+O.SP.B.toFixed(2):null,name:O&&O.SP?SeaState.name(O.SP.B):null,waveHeight:O&&O.SP?+O.SP.Hs.toFixed(2):null,n:O?O.N:null,safe:{...Sea.safe},measured:+Sea.health.ratio.toFixed(2),checks:Sea.health.n,fftPasses:O?2*(Sea.safe.radix2?Math.log2(O.N):Math.ceil(Math.log2(O.N)/2)):0}; } });
  }
}
SeaSim.ZERO=new Float32Array(4);

/* =====================================================================
   Game Engine · auto exposure (after sea-state-ocean). The frame's log-average brightness is measured in a 1-pixel pass (144 taps over the image) and read back a frame
   or two later without stalling (a pixel buffer and a fence). The exposure eases toward key / brightness, within limits that keep night dark: looking toward a low sun
   no longer burns the sky and the sea to white. Applied in the final pass (uAE). Off, or without float render targets: exposure 1, nothing runs.
   ===================================================================== */
/* auto exposure (v133): a part of the renderer system; its own state (ae, aeJump, aeS) lives in the system, everything else is reached through the engine (this.G) */
Predator.part('renderer',{fields:["ae", "aeJump", "aeS"],methods:{
  aeStep(P,src,dt){ if(P.autoExp===false||!EXT_CBF){ this.ae=1; return; }
    const A=this.aeS||(this.aeS={ fb:fbo(1,1,{fmt:FULL,filter:gl.NEAREST}), sync:[null,null], ae:[1,1], i:0, data:new Float32Array(4),
      pbo:[0,1].map(()=>{ const b=gl.createBuffer(); gl.bindBuffer(gl.PIXEL_PACK_BUFFER,b); gl.bufferData(gl.PIXEL_PACK_BUFFER,16,gl.STREAM_READ); gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null); return b; }),
      prog:geProgram(GE_HEAD+`in vec2 vUv; out vec4 o; uniform sampler2D uSrc;
        void main(){ float s=0.; for(int y=0;y<12;y++) for(int x=0;x<12;x++){ vec3 c=textureLod(uSrc,(vec2(float(x),float(y))+.5)/12.,0.).rgb; s+=log(max(dot(c,vec3(.2126,.7152,.0722)),1e-4)); } o=vec4(exp(s/144.),0.,0.,1.); }`) });
    if(this.G.cap) gl.finish();   /* repeatable frames (bookmark shots): every reading has arrived by the next frame, however fast the GPU is */
    for(let k=0;k<2;k++){ const s=A.sync[k]; if(!s) continue; if(gl.clientWaitSync(s,0,0)===gl.TIMEOUT_EXPIRED) continue;   /* a reading that has arrived */
      gl.deleteSync(s); A.sync[k]=null; gl.bindBuffer(gl.PIXEL_PACK_BUFFER,A.pbo[k]); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER,0,A.data); gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);
      const raw=A.data[0]/Math.max(A.ae[k],1e-3); if(Number.isFinite(raw)&&raw>0) A.lum=raw; }
    if(A.lum){ const tgt=clamp((P.autoExpKey??.28)/A.lum,P.autoExpMin??.25,P.autoExpMax??1.3), a=this.ae??1; this.ae=this.aeJump?tgt:a+(tgt-a)*(1-Math.exp(-Math.min(dt,.2)*1.8)); this.aeJump=false; }
    const i=A.i; if(!A.sync[i]){ geUse(A.prog,{uSrc:{tex:src.tex}}); target(A.fb); gl.bindVertexArray(quadVAO); gl.drawArrays(gl.TRIANGLES,0,3);   /* start the next reading */
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER,A.fb.fb); gl.bindBuffer(gl.PIXEL_PACK_BUFFER,A.pbo[i]); gl.readPixels(0,0,1,1,gl.RGBA,gl.FLOAT,0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);
      A.sync[i]=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0); A.ae[i]=this.ae??1; A.i=1-i; } }
}});
Predator.keep('renderer',['ae']);
Predator.freshIf('renderer',function(){ this.ae=1; this.aeJump=true; if(this.aeS){ const A=this.aeS; A.lum=0; for(let k=0;k<2;k++) if(A.sync[k]){ gl.deleteSync(A.sync[k]); A.sync[k]=null; } A.i=0; } });   /* exposure meters again */

/* =====================================================================
   Game Engine · under water and the waterline (after sea-state-ocean), for every sea model. Each frame: is the camera under water, could the waterline cross the lens
   (then the final pass decides it per pixel, at a lens plane 0.9 m ahead), how wet the lens is after surfacing, and the light under water: the colour scattered in the
   water and the sun's direction after refraction. The shading is in the water shader (its underside: Snell's window), the ground shader (sunlight dimmed by the
   water above) and the final pass (absorption, scattering, light shafts, the meniscus band, drops).
   ===================================================================== */
Predator.part('water',{fields:["uw"],methods:{
  /* the analytic sea's height at x,z (the same seven waves as geWave in GE_WAVES), for the camera and the physics */
  waveJS(x,z,P,t){ const wk=(P.windSpeed??10)/10, D=Math.PI/180; let h=0, a=P.waveH*wk, L=P.waveL;
    for(let i=0;i<7;i++){ const ang=P.wind*D+((i*.618)%1-.5)*1.9, k=6.2832/L, ph=(Math.cos(ang)*x+Math.sin(ang)*z)*k-Math.sqrt(9.8*k)*t+i*2.4, sn=.5+.5*Math.sin(ph); h+=a*(2*Math.pow(sn,1.7)-1); a*=.72; L*=.63; } return h; },
  uwU(P,eye){ const S=this.uw||(this.uw={under:false,wetT:-99}), lvl=this.G.stillWaterAt?this.G.stillWaterAt(eye[0],eye[2]):this.G.waterAt(eye[0],eye[2]); if(!(lvl>-1e6)){ S.under=false; S.mode=0; return {uUW:[0,0,0,0]}; }
    const sea=!!(this.baseWater&&lvl===0), fft=P.seaModel===GE_SEAS[1]&&this.G.oc&&this.G.oc.SP, k=sea?1:0, wk=(P.windSpeed??10)/10, amp=k*(fft?this.G.oc.SP.Hs*.9:P.waveH*wk*1.7);
    const hc=lvl+(k&&this.G.seaWave?this.G.seaWave(eye[0],eye[2]):0), under=S.under?eye[1]<hc+.08:eye[1]<hc-.6;   /* with a little hysteresis, as the example has */
    if(S.under&&!under) S.wetT=this.G.time; S.under=under;
    const near=Math.abs(eye[1]-lvl)<amp+1.3, wet=under?0:clamp(1-(this.G.time-S.wetT)/5,0,1), mode=near?2:under?1:0; S.mode=mode;
    if(!mode&&!wet) return {uUW:[0,lvl,k,0]};
    /* the light under water (the example's computeLight, scaled to this engine's sun) */
    const L=this.G.sunL||[0,1,0], sc=this.G.sunCol||[1,1,1], am=this.G.ambS||[.3,.4,.6], sinEl=Math.max(L[1],.02), Lin=[0,1,2].map(c=>sc[c]*sinEl*.5+am[c]*1.2), tint=[.03,.25,.32];
    const ce=Math.sqrt(Math.max(0,1-L[1]*L[1])), st=ce/1.333, ct=Math.sqrt(1-st*st), hl=Math.hypot(L[0],L[2])||1;
    return {uUW:[mode,lvl,k,wet*.85],uUWc:Lin.map((v,c)=>v*tint[c]),uUWs:[.3,.056,.043],uUWr:[L[0]/hl*st,ct,L[2]/hl*st]}; }
}});

/* v142: the under-water uniforms as a provider of the shared block (stage 1.5: after the sea's own, before the lamps), then the FFT ocean's under-water light, then the beach run-up */
Predator.uniforms('water',1.5,function(X){ return this.uwU(X.P,X.eye); });
Predator.uniforms('water.ocean',1.5,function(X){ const {P,L,sunC,ambS,geoOn}=X; return (typeof OcSurf!=='undefined'&&geoOn&&OcSurf.active(P))?OcSurf.light(L,sunC,ambS):{uOcOn:0,uAnime:0}; });
Predator.uniforms('water',3,function(X){ return {uSw:this.swashU(X.P,X.wk,X.D)}; });

/* =====================================================================
   Game Engine · sea props from sea-state-ocean (dstewart3919/sea-state-ocean). Its six sea stacks (lathe meshes shaped by layered noise: ledges, ridges, a lean, a
   rounded top) stand in the island's deep water, and its buoys float near the coast the way the example floats its buoy: in the vertex shader, lifted and tilted from
   the sea height at the buoy and at four points 1.1 m round it (no inertia, nearly free). Both work with either sea model. Shaded like the example (rock strata,
   green tops, a dark wet band at the waterline; red and white buoy with a blinking lamp) under the engine's sun, shadows, spot light, fog and underwater light.
   They cast shadows. Placed once per world, where the water is deep enough.
   ===================================================================== */
const GP_ROCKS=[[9,26,1.3],[13,46,2.1],[20,58,3.7],[8,16,4.2],[4.5,1.4,5.9],[5.5,34,6.6]];   /* radius, height, seed (the example's ROCKS) */
function gpHash3(x,y,z){ let h=Math.imul(x|0,374761393)^Math.imul(y|0,668265263)^Math.imul(z|0,1440662683); h=Math.imul(h^(h>>>13),1274126177); h^=h>>>16; return (h>>>0)/4294967296; }
function gpVn3(x,y,z){ const xi=Math.floor(x), yi=Math.floor(y), zi=Math.floor(z), xf=x-xi, yf=y-yi, zf=z-zi, u=xf*xf*(3-2*xf), v=yf*yf*(3-2*yf), w=zf*zf*(3-2*zf), l=(a,b,t)=>a+(b-a)*t, H=gpHash3;
  return l(l(l(H(xi,yi,zi),H(xi+1,yi,zi),u),l(H(xi,yi+1,zi),H(xi+1,yi+1,zi),u),v),l(l(H(xi,yi,zi+1),H(xi+1,yi,zi+1),u),l(H(xi,yi+1,zi+1),H(xi+1,yi+1,zi+1),u),v),w); }
function gpFbm3(x,y,z,o){ let s=0,a=.5; for(let i=0;i<o;i++){ s+=a*gpVn3(x,y,z); x=x*2.03+11.3; y=y*2.03+7.1; z=z*2.03+3.7; a*=.5; } return s; }
const GE_PROP_VS=`#version 300 es
  precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DArray; layout(location=0) in vec3 aP; layout(location=1) in vec3 aN;
  uniform mat4 uVP; uniform float uTime; uniform vec4 uBuoy; ${GE_WAVES} ${GE_BEND} out vec3 vP,vN,vL;
  float propSea(vec2 x){
#ifdef GE_FFTSEA
    return geFH(x);
#else
    vec2 g; float c; return geWave(x,uTime,g,c);
#endif
  }
  void main(){ vec3 p=aP, n=aN;
    if(uBuoy.w>.5){ vec2 c=uBuoy.xz; float h0=propSea(c), hx1=propSea(c+vec2(1.1,0.)), hx0=propSea(c-vec2(1.1,0.)), hz1=propSea(c+vec2(0.,1.1)), hz0=propSea(c-vec2(0.,1.1));   /* the example's float */
      vec3 up=normalize(vec3(-(hx1-hx0)/2.2*.8,1.,-(hz1-hz0)/2.2*.8)), rt=normalize(cross(up,vec3(0.,0.,1.))), fw=cross(rt,up); float hy=uBuoy.y+(h0*2.+hx1+hx0+hz1+hz0)/6.-.1;
      p=rt*aP.x+up*aP.y+fw*aP.z+vec3(c.x,hy,c.y); n=rt*aN.x+up*aN.y+fw*aN.z; }
    vP=p; vN=n; vL=aP; gl_Position=uVP*vec4(geBend(p),1.); }`;
class PropSystem extends PESystem { static key='props'; static needs=[];
  constructor(){ super('props',{label:'Rocks and props',file:'props/ge_props.js',groups:[]}); this.st=null; this.sig=null; }
  isOn(P){ return P.props!==false&&P.onProps!==false; }
  /* the engine's old names go on working: they read and call through to this system */
  init(R){ this.R=R; this.G=R.engine; Predator.expose(this.G,this,{"props": "st", "propSig": "sig"},{"propRock": "rock", "propMesh": "mesh", "propsBuild": "build", "propsDraw": "draw"}); }
  /* the example's stack: rings up a noisy profile, flaring below the sea, leaning a little, with a rounded top */
  rock(pos,idx,cx,cz,R,Ht,sd){ const SEG=80, y0=-46, rim=Math.min(3,Math.max(.8,Ht*.16)), ys=[], base=pos.length/3, F=gpFbm3;
    for(let j=0;j<=54;j++) ys.push(y0+(Ht-rim-y0)*(j/54)); for(let j=1;j<=10;j++) ys.push(Ht-rim+rim*(j/10));
    const lx=(gpHash3(sd*99,1,2)-.5)*.16, lz=(gpHash3(sd*99,3,4)-.5)*.16;
    ys.forEach((y,j)=>{ const vprof=.8+.42*F(sd*3.3,y*.035+sd,sd*1.7,3); let prof=R*vprof*(1+.55*Math.max(0,-y-2)/44)*(1-.16*Math.max(0,y)/Ht); prof*=1-.11*Math.exp(-(((y-.9)/2.2)**2));
      const tt=(y-(Ht-rim))/rim; if(tt>0) prof*=Math.sqrt(Math.max(0,1-tt**4)); if(j===ys.length-1) prof=0; const oy=Math.max(y,0);
      for(let i=0;i<=SEG;i++){ const a=(i%SEG)/SEG*Math.PI*2, ca=Math.cos(a), sa=Math.sin(a), n=F(ca*1.1+sd*7,y*.022+sd,sa*1.1-sd*3,5), ridge=Math.abs(F(ca*5.5+sd*2,y*.035,sa*5.5-sd,3)-.47)*2,
          fine=F(ca*9+sd,y*.3,sa*9,3), ledge=.03*Math.sin(y*1.35+n*9)*(.5+F(ca*2+sd,y*.05,sa*2,2)), r=prof*(.52+.95*n-.17*ridge+.08*fine+ledge); pos.push(cx+ca*r+lx*oy,y,cz+sa*r+lz*oy); } });
    const RING=ys.length-1; for(let j=0;j<RING;j++) for(let i=0;i<SEG;i++){ const a=base+j*(SEG+1)+i, b=a+1, c=a+SEG+1, d=c+1; idx.push(a,c,b,b,c,d); }
    /* the outline where the sea meets it: 16 radii round the row nearest sea level (what the spray's splashes start from, as the demo's ROCK_RING) */
    let jw=0; ys.forEach((y,j)=>{ if(Math.abs(y)<Math.abs(ys[jw])) jw=j; }); const ring=[]; for(let k=0;k<16;k++){ const q=(base+jw*(SEG+1)+k*(SEG/16))*3; ring.push(Math.hypot(pos[q]-cx,pos[q+2]-cz)); } return ring; }
  mesh(pos,idx,nor){ const P=new Float32Array(pos), I=new Uint32Array(idx); let N=nor?new Float32Array(nor):null;
    if(!N){ N=new Float32Array(P.length); for(let i=0;i<I.length;i+=3){ const a=I[i]*3, b=I[i+1]*3, c=I[i+2]*3, e1=[P[b]-P[a],P[b+1]-P[a+1],P[b+2]-P[a+2]], e2=[P[c]-P[a],P[c+1]-P[a+1],P[c+2]-P[a+2]], n=V3.crs(e1,e2); for(const v of [a,b,c]){ N[v]+=n[0]; N[v+1]+=n[1]; N[v+2]+=n[2]; } }
      for(let i=0;i<N.length;i+=3){ const l=Math.hypot(N[i],N[i+1],N[i+2])||1; N[i]/=l; N[i+1]/=l; N[i+2]/=l; } }
    const vao=gl.createVertexArray(); gl.bindVertexArray(vao); const add=(d,loc)=>{ const b=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,b); gl.bufferData(gl.ARRAY_BUFFER,d,gl.STATIC_DRAW); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc,3,gl.FLOAT,false,0,0); };
    add(P,0); add(N,1); const ib=gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,I,gl.STATIC_DRAW); gl.bindVertexArray(quadVAO); return {vao,n:I.length}; }
  /* where they go: stacks in water at least 12 m deep inside the map (so the island's water mesh refracts over them), buoys in 4-25 m of water off the coast */
  build(P){ const Hh=this.G.S*.5, rocks=[], buoys=[], far=(L,x,z,m)=>L.every(q=>Math.hypot(q[0]-x,q[1]-z)>m);
    for(let k=0;k<720&&rocks.length<GP_ROCKS.length;k++){ const a=k*2.39996, r=Hh*(.8+.15*((k*.618)%1)), x=Math.cos(a)*r, z=Math.sin(a)*r; if(Math.abs(x)>Hh*.95||Math.abs(z)>Hh*.95) continue;
      if(this.G.hAt(x,z)<-12&&far(rocks,x,z,90)) rocks.push([x,z]); }
    for(let k=0;k<720&&buoys.length<4;k++){ const a=k*2.39996+1., r=Hh*(.45+.4*((k*.381)%1)), x=Math.cos(a)*r, z=Math.sin(a)*r, d=-this.G.hAt(x,z); if(d>4&&d<25&&far(buoys,x,z,60)&&far(rocks,x,z,40)) buoys.push([x,z,k]); }
    const pos=[], idx=[]; rocks.forEach((q,i)=>{ const [R,Ht,sd]=GP_ROCKS[i]; q[2]=this.rock(pos,idx,q[0],q[1],R,Ht,sd); });
    const prof=[[0,-1],[.45,-.96],[.78,-.75],[.9,-.35],[.9,.15],[.84,.2],[.8,.25],[.78,1.3],[.7,1.38],[.3,1.5],[.12,1.56],[.1,2.6],[.05,2.66],[.22,2.7],[.3,2.85],[.22,3],[.06,3.04],[.1,3.08],[.1,3.36],[.05,3.42],[0,3.44]], bp=[], bn=[], bi=[], seg=28, nP=prof.length;
    for(let j=0;j<nP;j++){ const [r,y]=prof[j], p0=prof[Math.max(0,j-1)], p1=prof[Math.min(nP-1,j+1)]; let tr=p1[0]-p0[0], ty=p1[1]-p0[1]; const tl=Math.hypot(tr,ty)||1; tr/=tl; ty/=tl;
      for(let i=0;i<=seg;i++){ const a=i/seg*Math.PI*2, ca=Math.cos(a), sa=Math.sin(a); bp.push(r*ca,y,r*sa); bn.push(ty*ca,-tr,ty*sa); } }
    for(let j=0;j<nP-1;j++) for(let i=0;i<seg;i++){ const a=j*(seg+1)+i, b=a+1, c=a+seg+1, d=c+1; bi.push(a,c,b,b,c,d); }
    if(this.st){ for(const m of [this.st.rock,this.st.buoy]) if(m) gl.deleteVertexArray(m.vao); }
    this.st={rocks,buoys,rock:rocks.length?this.mesh(pos,idx):null,buoy:this.mesh(bp,bi,bn),sig:this.sig}; }
  draw(P,U,depth){ if(P.props===false||!this.G.baseWater) return; const sig=this.G.S+':'+(this.G.HW?this.G.HW.length:0)+':'+(this.G.veg&&this.G.veg.sig);
    if(!this.st||this.sig!==sig){ this.sig=sig; this.build(P); } const S=this.st; if(!S||(!S.rock&&!S.buoys.length)) return;
    const pr=depth?(this.G.p.propD||(this.G.p.propD=geProgram(GE_HEAD+`out vec4 o; void main(){ o=vec4(0.); }`,GE_PROP_VS))):(this.G.p.prop||(this.G.p.prop=geProgram(GE_HEAD+`in vec3 vP,vN,vL; layout(location=0) out vec4 o0; ${GE_COMMON} ${GE_WAVES} ${GE_CEL}
        uniform vec4 uBuoy; uniform float uBlink;
        float h13(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
        float vn3(vec3 p){ vec3 i=floor(p), f=fract(p), u=f*f*(3.-2.*f); float a=mix(mix(h13(i),h13(i+vec3(1.,0.,0.)),u.x),mix(h13(i+vec3(0.,1.,0.)),h13(i+vec3(1.,1.,0.)),u.x),u.y), b=mix(mix(h13(i+vec3(0.,0.,1.)),h13(i+vec3(1.,0.,1.)),u.x),mix(h13(i+vec3(0.,1.,1.)),h13(i+vec3(1.,1.,1.)),u.x),u.y); return mix(a,b,u.z); }
        float fbm3(vec3 p,int oc){ float s=0., a=.5; for(int i=0;i<5;i++){ if(i>=oc) break; s+=a*vn3(p); p=p*2.03+17.1; a*=.5; } return s; }
        float seaAt(vec2 x){
#ifdef GE_FFTSEA
          return geFH(x);
#else
          vec2 g; float c; return geWave(x,uTime,g,c);
#endif
        }
        void main(){ vec3 n=normalize(vN), alb; float gloss=0.; vec3 emis=vec3(0.); float wl=seaAt(vP.xz);
          if(uBuoy.w<.5){   /* the example's rock: strata, bumps, green where it is flat and high, a dark wet band at the waterline */
            float f=fbm3(vP*.22,4), strata=vn3(vec3(vP.x*.3,vP.y*2.2,vP.z*.3)); alb=mix(vec3(.12,.115,.105),vec3(.34,.31,.27),f)*(.75+.5*strata);
            float e=.12, b0=fbm3(vP*1.4,2); vec3 gr=vec3(fbm3((vP+vec3(e,0.,0.))*1.4,2)-b0,fbm3((vP+vec3(0.,e,0.))*1.4,2)-b0,fbm3((vP+vec3(0.,0.,e))*1.4,2)-b0)/e; n=normalize(n-(gr-n*dot(gr,n))*.3);
            alb=mix(alb,vec3(.1,.15,.06),smoothstep(.62,.9,n.y)*smoothstep(4.,9.,vP.y)*.85);
            float band=smoothstep(-2.2,-.6,vP.y-wl)*(1.-smoothstep(.6,2.,vP.y-wl)); alb=mix(alb,vec3(.07,.085,.045),band*.7); alb*=1.+.25*smoothstep(8.,30.,vP.y)*vn3(vP*vec3(.8,.08,.8)); }
          else {   /* the example's buoy: red, two white quarters, a dark band, a lamp that blinks */
            float y=vL.y, ang=atan(vL.z,vL.x); bool white=fract(ang/6.2832*4.+.125)<.5; alb=white&&y>.25&&y<1.4?vec3(.85):vec3(.62,.05,.035);
            if(y>1.4&&y<2.65) alb=vec3(.12); if(y>=3.06){ alb=vec3(.95); emis=vec3(1.,.95,.82)*uBlink*6.; } gloss=1.; }
          float dist=length(vP-uEye); vec3 V=(vP-uEye)/dist; int ci; float sh=geShadow(vP,n,ci), nl=max(dot(n,uSunL),0.), depth=wl-vP.y, wet=1.-smoothstep(0.,1.8,-depth);
          vec3 sun=uSunC*nl*sh; if(depth>0.) sun*=exp(-uUWs*depth/max(uUWr.y,.2));   /* under the sea the sun dims with the water above */
          alb*=mix(1.,.6,wet*step(depth,0.)); vec3 dn=fwidth(n); gloss*=1.-clamp(2.*dot(dn,dn)/.18,0.,1.); vec3 H=normalize(uSunL-V); float sp=pow(max(dot(n,H),0.),mix(24.,90.,gloss))*(.03+.3*wet+.25*gloss);
          vec3 c=alb*(sun+geSpot(vP,n)+mix(uAmbG,uAmbS,n.y*.5+.5))+uSunC*sp*nl*sh+emis; geGB(n,alb);
          if(uAnime>0.&&depth<=0.){ vec3 W=geCelWhite(uSunC,uAmbS,uSunL); c=mix(c,geCelBands(c,max(W.r,max(W.g,W.b)),5.),uAnime); }
          o0=vec4(geFog(c*uExp,V,dist),min(dist,4.9e4)); }`,GE_PROP_VS)));
    const wk=(P.windSpeed??10)/10; geUse(pr,{...this.G.oceanU(P),uWaveH:P.waveH*wk,uWaveL:P.waveL,uWind:(P.wind||0)*Math.PI/180,...U,uTime:this.G.time||0,uBlink:(this.G.time||0)%4<.35?1:0});   /* the shadow pass passes only its matrix: the sea's own uniforms come first */ const bu=pr.u.uBuoy;
    if(S.rock){ gl.uniform4f(bu,0,0,0,0); gl.bindVertexArray(S.rock.vao); gl.drawElements(gl.TRIANGLES,S.rock.n,gl.UNSIGNED_INT,0); }
    gl.bindVertexArray(S.buoy.vao); for(const b of S.buoys){ gl.uniform4f(bu,b[0],0,b[1],1); gl.drawElements(gl.TRIANGLES,S.buoy.n,gl.UNSIGNED_INT,0); }
    gl.bindVertexArray(quadVAO); }
}
Predator.forward('props',{"propRock": "rock", "propMesh": "mesh", "propsBuild": "build", "propsDraw": "draw"});   /* the engine's old method names, usable from load (see Predator.forward) */

/* Predator Engine · water · the sea's height for physics: seaWave(x,z) and the read-back patch round the player (seaProbe). Moved out of props/ge_props.js in v113. */
Predator.part('water',{fields:["wvG"],methods:{
  /* the sea's height at x,z for the physics (shots float, the player swims and bobs, cameras clear the waves): the analytic waves directly, or for the FFT ocean a 64 m
     patch round the player read back from the GPU a frame later; faded out in the shallows as the water shader fades the waves */
  seaWave(x,z){ const P=this.G.curP; if(!P||P.waveFloat===false) return 0; const d=-this.G.hAt(x,z); if(d<=.3) return 0; const k=d>=4?1:(t=>t*t*(3-2*t))((d-.3)/3.7);
    if(P.seaModel===GE_SEAS[1]){ const W=this.wvG; if(!W||!W.ok) return 0; const u=(x-W.x0)/W.cs, v=(z-W.z0)/W.cs, n=W.n; if(!(u>=0&&v>=0&&u<n-1&&v<n-1)) return 0;
      const i=Math.floor(u), j=Math.floor(v), fu=u-i, fv=v-j, h=W.h, a=h[(j*n+i)*4], b=h[(j*n+i+1)*4], c=h[((j+1)*n+i)*4], e=h[((j+1)*n+i+1)*4]; return (a+(b-a)*fu+(c-a)*fv+(a-b-c+e)*fu*fv)*k; }
    /* the analytic sea as the mesh draws it: the waves at its vertices (ocean cells, faded with depth as the vertex shader fades them), blended across the cell */
    const N=GE_N, cs=this.G.S/N, st=this.G.wStride||1, u=(x+this.G.S*.5)/cs-.5, v=(z+this.G.S*.5)/cs-.5, i0=Math.floor(u/st)*st, j0=Math.floor(v/st)*st, fu=clamp((u-i0)/st,0,1), fv=clamp((v-j0)/st,0,1), WD=this.WD, t=this.G.time||0;
    const vert=(i,j)=>{ i=clamp(i,0,N-1); j=clamp(j,0,N-1); const c=j*N+i; if(!this.G.OC[c]) return 0; const dd=WD?WD[c*4]:4, kk=dd<=.3?0:dd>=4?1:(q=>q*q*(3-2*q))((dd-.3)/3.7); return kk?this.G.waveJS((i+.5)*cs-this.G.S*.5,(j+.5)*cs-this.G.S*.5,P,t)*kk:0; };
    const a=vert(i0,j0), b=vert(i0+st,j0), c=vert(i0,j0+st), e=vert(i0+st,j0+st); return fu>=fv?a+(b-a)*fu+(e-b)*fv:a+(c-a)*fv+(e-c)*fu; },   /* v147: the same two triangles per cell as the water mesh (diagonal from the cell's corner to the opposite one), not a bilinear patch: the probe, the lens and the drawn surface now agree exactly */
  /* the FFT patch: 32 x 32 sea heights (2 m apart) round the player or the camera, computed on the GPU and read back without stalling */
  seaProbe(P,cx,cz){ const O=this.G.oc; if(!O||P.seaModel!==GE_SEAS[1]||!EXT_CBF) return; const n=32, cs=2;
    const W=this.wvG||(this.wvG={n,cs,fb:fbo(n,n,{fmt:FULL,filter:gl.NEAREST}),h:new Float32Array(n*n*4),pbo:gl.createBuffer(),sync:null,ok:false,
      prog:program(`#version 300 es
        precision highp float; precision highp int; precision highp sampler2DArray;
#define GE_FFTSEA
        ${GE_WAVES} in vec2 vUv; out vec4 o; uniform vec2 uO; uniform float uCs; void main(){ vec2 x=uO+(floor(gl_FragCoord.xy))*uCs; o=vec4(geFH(x),0.,0.,1.); }`)});
    const held=!!this.G.cap||(typeof FXHost!=='undefined'&&FXHost.held&&FXHost.held());   /* a repeatable shot (capture mode) or a held clock */ if(held&&W.sync){ gl.deleteSync(W.sync); W.sync=null; }   /* a held clock reads at once (below): an older pending read is dropped */
    if(W.sync){ if(gl.clientWaitSync(W.sync,0,0)===gl.TIMEOUT_EXPIRED) return; gl.deleteSync(W.sync); W.sync=null; gl.bindBuffer(gl.PIXEL_PACK_BUFFER,W.pbo); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER,0,W.h); gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null); W.x0=W.nx0; W.z0=W.nz0; W.ok=true; }
    W.nx0=Math.round(cx/cs)*cs-n*cs/2; W.nz0=Math.round(cz/cs)*cs-n*cs/2;
    use(W.prog,{uO:[W.nx0,W.nz0],uCs:cs,uFL:[...GO_LC,O.N]}); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY,O.disp[O.cur]); gl.uniform1i(W.prog.u.uFD,0);
    target(W.fb); gl.bindVertexArray(quadVAO); gl.drawArrays(gl.TRIANGLES,0,3); gl.bindFramebuffer(gl.READ_FRAMEBUFFER,W.fb.fb);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER,W.pbo); if(!W.sized){ gl.bufferData(gl.PIXEL_PACK_BUFFER,n*n*16,gl.STREAM_READ); W.sized=true; } gl.readPixels(0,0,n,n,gl.RGBA,gl.FLOAT,0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);
    /* with the page's clock held (repeatable shots) the patch is read at once, so a picture never depends on when the GPU happened to finish */
    if(held){ gl.bindBuffer(gl.PIXEL_PACK_BUFFER,W.pbo); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER,0,W.h); gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null); W.x0=W.nx0; W.z0=W.nz0; W.ok=true; gl.bindTexture(gl.TEXTURE_2D_ARRAY,null); return; }
    W.sync=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0); gl.bindTexture(gl.TEXTURE_2D_ARRAY,null); }
}});

/* =====================================================================
   Game Engine · footprints (after sand-snow-mud-sandbox). A deformation map follows the player: each step presses a boot sole into it and raises a rim of the
   ground it pushed aside, a landing presses both feet, and balls rolling on soft ground leave grooves. The ground under the foot decides how: wet sand, mud and
   snow take deep, crisp prints (water seeps into them at the waterline and in mud), dry sand slumps to its angle of repose, dirt and grass take only a faint
   press, and rock, roads, scree and ice take none. Nothing is added to the mesh: the terrain shader marches the view ray through the map near the camera
   (parallax occlusion, GE_PRINTS in ge_core.js), with the print's own normal, tint, cavity shade and a short self-shadow toward the sun.
   Map texel: r = height offset (m), g = pressed, b = rim already raised (so overlapping rims do not stack), a = water seeped in.
   GPU work happens only on the frame a print is made or while it settles, and only over each print's own rectangle (one instanced draw for all of them,
   then one to copy the result back). Off: no map, no passes, and the shader code is compiled out.
   ===================================================================== */

/* Predator Engine · footprints: sizes, materials and the stamp, relax and ground shader code (decals/prints_shaders.js, split out of decals/ge_prints.js in v137; the build joins the files in manifest order, so the code runs exactly as before) */
const GE_PRINT_N=[512,1024,2048], GE_PRINT_L=[12,16,24], GE_PRINT_STEPS=[16,24,32];
/* how each ground takes a print (after the sandbox's materials). depth: metres for a walking boot | rim: height of the pushed-up ring (x depth) | edge: softness of the
   outline (m) | tread: how much sole pattern is kept | kick: material thrown forward at push-off | lumpy: rim noise | tan: steepest wall that stands after settling
   (0 = no slumping) | rate: how fast it slumps | settle: seconds it keeps settling | seep: how fast water fills deep prints */
const GE_PRINT_MAT=(()=>{ const m={
    sand:   {depth:.022,rim:.4, edge:.004, tread:.25,kick:.5, lumpy:.8, tan:.67,rate:.2, settle:2.5,seep:0},
    wetSand:{depth:.02, rim:.55,edge:.0025,tread:.7, kick:.2, lumpy:.35,tan:0,  rate:0,  settle:0,  seep:0},
    snow:   {depth:.07, rim:.07,edge:.0012,tread:.9, kick:.35,lumpy:1,  tan:0,  rate:0,  settle:0,  seep:0},
    mud:    {depth:.04, rim:.8, edge:.0025,tread:.75,kick:.1, lumpy:.25,tan:.9, rate:.06,settle:7,  seep:.55},
    dirt:   {depth:.008,rim:.5, edge:.003, tread:.6, kick:.45,lumpy:1,  tan:1,  rate:.15,settle:1.6,seep:0},
    grass:  {depth:.004,rim:.15,edge:.004, tread:.2, kick:.1, lumpy:1,  tan:0,  rate:0,  settle:0,  seep:0} };
  m.seabed={...m.wetSand}; m.shore={...m.wetSand,settle:5,seep:.3};   /* shore: the wet band by the water's edge, where water seeps back into a print */ m.dune={...m.sand,depth:.012}; m.litter={...m.grass,depth:.007,rim:.3}; m.wetGrass={...m.grass,depth:.007}; m.swamp={...m.mud,depth:.05};
  for(const k in m) m[k].name=k; return m; })();
/* painted ground ids (GE_LAYERS) to the ground they print like; anything not listed (rock, ice, scree, roads, shore rock) takes no print */
const GE_PRINT_ID={1:'beach',2:'grass',3:'litter',5:'snow',6:'dirtmud',7:'wetSand',8:'grass',9:'grass',10:'litter',11:'swamp',12:'grass',13:'litter',14:'desert',16:'wetSand',18:'dirt',19:'soil',21:'soil',24:'dune'};
/* the passes draw one quad per print rectangle (texels x0, y0, x1, y1 in uR), all in one instanced draw */
const GE_PRINT_VS=`#version 300 es
precision highp float; uniform vec4 uR[32]; uniform float uN; out vec2 vUv;
void main(){ vec4 r=uR[gl_InstanceID]; int v=gl_VertexID; vec2 c=vec2((v==1||v==2||v==4)?r.z:r.x,(v==2||v==4||v==5)?r.w:r.y); vUv=c/uN; gl_Position=vec4(c/uN*2.-1.,0.,1.); }`;
/* stamp: up to 16 prints a pass. sA = x, z (m), angle, length (m) | sB = shape (0 groove, 1 boot, 2 paw), depth (m), side, lumps | sC = rim, edge (m), tread kept, kick */
const GE_PRINT_STAMP=`out vec4 o; uniform sampler2D uPrev; uniform vec4 sA[16],sB[16],sC[16],uWin; uniform int uCount;
  float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
  float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
  float sdE(vec2 p,vec2 c,vec2 r){ p-=c; return (length(p/r)-1.)*min(r.x,r.y); }
  /* x: signed distance to the outline (m), y: depth multiplier (the sole's shape, tread lugs) */
  vec2 shape(int type,vec2 q,float S,float side,float treadK){
    if(type==0){ float r=length(q), R=.5*S; return vec2(r-R,sqrt(max(0.,1.-r*r/(R*R)))); }   /* a ball's groove: round bottomed */
    if(type==1){ vec2 p=vec2(q.x*side,q.y);   /* boot: forefoot, arch, heel; +x is the outer side */
      float d=min(min(sdE(p,vec2(.01,.17)*S,vec2(.195,.31)*S),sdE(p,vec2(0.,-.31)*S,vec2(.165,.19)*S)),sdE(p,vec2(.035,-.08)*S,vec2(.13,.24)*S));
      float u=p.x/S, v=p.y/S, lug; if(v>-.12){ float t=fract(v*13.+abs(u)*5.); lug=smoothstep(.12,.22,t)*smoothstep(.62,.52,t); } else { float t=fract(v*11.); lug=smoothstep(.15,.25,t)*smoothstep(.65,.55,t); }
      float w=.82+.18*max(exp(-pow((v+.31)/.12,2.)),exp(-pow((v-.12)/.14,2.)));   /* heel strike and push-off press deepest */
      return vec2(d,w*(1.-treadK*.45*(1.-lug))); }
    vec2 p=vec2(q.x*side,q.y); float pad=sdE(p,vec2(0.,-.16)*S,vec2(.3,.25)*S);   /* paw: pad, four toes */
    float toes=min(min(sdE(p,vec2(.33,.14)*S,vec2(.11,.14)*S),sdE(p,vec2(-.33,.14)*S,vec2(.11,.14)*S)),min(sdE(p,vec2(.12,.33)*S,vec2(.11,.14)*S),sdE(p,vec2(-.12,.33)*S,vec2(.11,.14)*S)));
    float d=min(pad,toes); return vec2(d,(d==pad?.9:1.)*(.75+.25*smoothstep(0.,-.06*S,d))); }
  void main(){ vec4 v=texelFetch(uPrev,ivec2(gl_FragCoord.xy),0); float tx=uWin.z/uWin.w; vec2 p=uWin.xy+(gl_FragCoord.xy/uWin.w-.5)*uWin.z;
    for(int i=0;i<16;i++){ if(i>=uCount) break; vec4 A=sA[i], B=sB[i], C=sC[i]; int type=int(B.x+.5); vec2 d=p-A.xy; float S=A.w, depth=B.y;
      if(dot(d,d)>pow(S*.75+depth*2.+.06,2.)) continue;
      float ca=cos(A.z), sa=sin(A.z); vec2 q=vec2(d.x*ca-d.y*sa,d.x*sa+d.y*ca);   /* x = across the line of travel, y = forward */
      vec2 sh=shape(type,q,S,B.z,C.z); float es=max(C.y,tx*.6), mask=smoothstep(es,-es*.5,sh.x);
      v.r=mix(v.r,min(v.r,-depth*sh.y),mask);   /* a press never lifts ground that is already deeper */
      v.g=max(v.g,mask); v.b*=1.-mask; v.a*=1.-mask;
      if(sh.x>0.){ float wf=type==0?1.:(type==1?.38:.6), x=sh.x/max(tx*1.2,.9*depth+.06*S*wf), rp=smoothstep(0.,.3,x)*(1.-smoothstep(.3,1.3,x));   /* the ring of displaced ground */
        float lump=mix(1.,.5+vnoise(p*min(90.,.4/tx)),B.w), kick=type>0?1.+C.w*2.*smoothstep(.25*S,.55*S,q.y)*vnoise(p*min(150.,.6/tx)):1.;
        float rh=C.x*depth*rp*lump*kick*(1.-v.g), add=max(0.,rh-v.b); v.r+=add; v.b+=add; } }   /* rims from overlapping prints do not stack */
    o=v; }`;
/* settling: walls steeper than the ground can hold slump onto their neighbours (material is conserved); water seeps into prints deeper than about a centimetre */
const GE_PRINT_RELAX=`out vec4 o; uniform sampler2D uPrev; uniform vec4 uRx;   /* steepest step between texels (m), rate, seep this pass, slump on/off */
  float ex(float hn,float h,float t){ float d=hn-h; return sign(d)*max(abs(d)-t,0.); }
  float F(ivec2 p){ return texelFetch(uPrev,clamp(p,ivec2(0),textureSize(uPrev,0)-1),0).r; }
  void main(){ ivec2 ip=ivec2(gl_FragCoord.xy); vec4 c=texelFetch(uPrev,ip,0);
    if(uRx.w>.5){ float h=c.r, t=uRx.x, t2=t*1.41421;
      float s=ex(F(ip+ivec2(1,0)),h,t)+ex(F(ip-ivec2(1,0)),h,t)+ex(F(ip+ivec2(0,1)),h,t)+ex(F(ip-ivec2(0,1)),h,t);
      float sd=ex(F(ip+ivec2(1,1)),h,t2)+ex(F(ip-ivec2(1,1)),h,t2)+ex(F(ip+ivec2(1,-1)),h,t2)+ex(F(ip+ivec2(-1,1)),h,t2);
      c.r=h+uRx.y*(s+.5*sd); }
    if(uRx.z>0.) c.a=clamp(c.a+uRx.z*smoothstep(-.006,-.014,c.r),0.,1.);
    o=c; }`;
/* the terrain's part (ge_core.js): uniforms, and the march near the camera. uPrO = window origin x, z, size (m), texel (m) | uPrH = top and bottom of the print
   layer (m), most march steps, fade distance (m) | uPrM = 32 x 32 bits: cells that hold a print (one cell either side), so bare ground skips all of it */
const GE_PRINT_FS=`
#ifdef GE_PRINTS
uniform sampler2D uPr; uniform vec4 uPrO,uPrH; uniform uvec4 uPrM[8]; float prK=0.;
float prH(vec2 xz){ return textureLod(uPr,(xz-uPrO.xy)/uPrO.z+.5,0.).r*prK; }
bool prOcc(vec2 xz){ vec2 q=((xz-uPrO.xy)/uPrO.z+.5)*32.; if(q.x<0.||q.y<0.||q.x>=32.||q.y>=32.) return false; ivec2 c=ivec2(q); uint w=uPrM[c.y>>2][c.y&3]; return ((w>>uint(c.x))&1u)!=0u; }
#endif
`;
/* in main, after the ground's colour, roughness, normal and wetness are known: find where the view ray meets the pressed ground (the local ground plane plus the
   map's height), then shade from there: the print's own normal, pressed and deep tints (damp sand, blue-grey snow, wet mud), the cavity shade, water seeped into
   deep prints, and a short march toward the sun so a low sun fills the hollow with shadow */
const GE_PRINT_MAIN=`
float prS=1., prW=0.;
#ifdef GE_PRINTS
if(dist<uPrH.w&&prOcc(vP.xz)){ vec2 pq=(vP.xz-uPrO.xy)/uPrO.z; prK=(1.-smoothstep(uPrH.w*.55,uPrH.w,dist))*(1.-smoothstep(.42,.49,max(abs(pq.x),abs(pq.y))));
  if(prK>.002){ vec2 g=-gN.xz/max(gN.y,.25); float vy=min(V.y-dot(g,V.xz),-.03), top=uPrH.x*prK, bot=uPrH.y*prK, px=max(length(gDx),length(gDy)), sl=max(uPrO.w*.7,px*.8);
    float t0=max(top/vy,-.97*dist), t1=bot/vy, ns=clamp(ceil(length(V.xz)*(t1-t0)/sl),3.,uPrH.z), st=(t1-t0)/ns, ta=t0, da=t0*vy-prH(vP.xz+V.xz*t0), tb=ta, db=da, th=t0;
    if(da>0.){ for(int i=0;i<48;i++){ if(float(i)>=ns) break; tb=ta+st; db=tb*vy-prH(vP.xz+V.xz*tb); if(db<=0.) break; ta=tb; da=db; }
      for(int k=0;k<4;k++){ float tm=mix(ta,tb,da/max(da-db,1e-7)), dm=tm*vy-prH(vP.xz+V.xz*tm); if(dm>0.){ ta=tm; da=dm; } else { tb=tm; db=dm; } }
      th=mix(ta,tb,da/max(da-db,1e-7)); }
    vec2 hx=vP.xz+V.xz*th, hu=(hx-uPrO.xy)/uPrO.z+.5; float tu=uPrO.w/uPrO.z; vec4 dv=textureLod(uPr,hu,0.); dv.r*=prK;
    vec2 dH=vec2(textureLod(uPr,hu+vec2(tu,0.),0.).r-textureLod(uPr,hu-vec2(tu,0.),0.).r,textureLod(uPr,hu+vec2(0.,tu),0.).r-textureLod(uPr,hu-vec2(0.,tu),0.).r)*prK/(2.*uPrO.w);
    float dc=(textureLod(uPr,hu+vec2(2.*tu,0.),0.).r+textureLod(uPr,hu-vec2(2.*tu,0.),0.).r+textureLod(uPr,hu+vec2(0.,2.*tu),0.).r+textureLod(uPr,hu-vec2(0.,2.*tu),0.).r)*.25*prK;
    n=normalize(n/max(n.y,.25)-vec3(dH.x,0.,dH.y));
    float lum=dot(col,vec3(.2126,.7152,.0722)), cmx=max(col.r,max(col.g,col.b)), sat=(cmx-min(col.r,min(col.g,col.b)))/max(cmx,1e-4), snw=smoothstep(.22,.45,lum)*(1.-smoothstep(.12,.3,sat));
    float comp=clamp(dv.g,0.,1.)*prK, dp=smoothstep(0.,mix(.03,.09,snw),-dv.r);   /* pressed ground: packed (and on a wet shore, squeezed wet); deeper: damper sand, wetter mud, blue snow */
    col*=mix(vec3(1.),mix(mix(vec3(.84,.8,.76),vec3(.72,.68,.64),wet),vec3(.8,.86,.97),snw),comp)*mix(vec3(1.),mix(vec3(.72,.65,.58),vec3(.6,.8,1.),snw),dp)*clamp(1.+9.*(dv.r-dc),.45,1.);
    ro=mix(ro,mix(mix(.85,.4,snw),.3,wet),comp);
    float wl=-.016+.01*dv.a; prW=smoothstep(.1,.5,dv.a)*smoothstep(0.,.002,wl-dv.r)*prK;
    if(prW>0.){ n=normalize(mix(n,gN,prW*.92)); ro=mix(ro,.03,prW); col=mix(col,col*.55,prW); }
    float hh=th*vy, Ln=uSunL.y-dot(g,uSunL.xz);
    if(Ln>.02&&top>hh){ float tm=(top-hh)/Ln, s=1., ts=.004; for(int i=0;i<10;i++){ if(ts>tm) break; float d=hh+Ln*ts-prH(hx+uSunL.xz*ts); if(d<0.){ s=0.; break; } s=min(s,12.*d/ts); ts+=max(.006,ts*.35); } prS=clamp(s,0.,1.); } } }
#endif
`;

/* Predator Engine · footprints: the system (decals/prints_system.js, split out of decals/ge_prints.js in v137; the build joins the files in manifest order, so the code runs exactly as before) */
class FootprintSystem extends PESystem { static key='prints'; static needs=[];
  constructor(){ super('decals',{label:'Decals and footprints',file:'decals/ge_prints.js',groups:[]}); this.st=null; this.on=false; this.progs=null; this.pn=[0,1,0]; }
  isOn(P){ return P.prints!==false&&P.onPrints!==false; }
  /* the engine's old names go on working: the footprint pass calls prTick, the terrain pass reads prU, the API reads prS and prGround */
  init(R){ this.R=R; this.G=R.engine; Predator.uniforms(this.name,3,X=>this.uniforms(X.P)); Predator.flag(this.name,U=>U.uPr?'PRINTS':''); Predator.expose(this.G,this,{prS:'st',prOn:'on',prP:'progs'},{prTick:'tick',prU:'uniforms',prGround:'ground',prFree:'free'}); }
  /* the map and its passes, made when the player first walks (nothing exists before) */
  alloc(ri){ const N=GE_PRINT_N[ri], L=GE_PRINT_L[ri], o={fmt:HALF,filter:gl.LINEAR};
    if(!this.progs) this.progs={ stamp:geProgram(GE_HEAD+GE_PRINT_STAMP,GE_PRINT_VS), relax:geProgram(GE_HEAD+GE_PRINT_RELAX,GE_PRINT_VS),
      copy:geProgram(GE_HEAD+`out vec4 o; uniform sampler2D uSrc; void main(){ o=texelFetch(uSrc,ivec2(gl_FragCoord.xy),0); }`,GE_PRINT_VS) };
    return this.st={ri,N,L,tx:L/N,A:fbo(N,N,o),B:fbo(N,N,o),ox:NaN,oz:0,occ:new Uint32Array(32),q:[],act:[],top:0,bot:0,n:0,made:0,gen:this.G.genN,
      side:1,lx:null,acc:0,air:false,vy:0,rAcc:null,R:new Float32Array(128),sa:new Float32Array(64),sb:new Float32Array(64),sc:new Float32Array(64)}; }
  free(){ const S=this.st; if(S){ S.A.dispose(); S.B.dispose(); } this.st=null; this.on=false; }
  /* once a frame, before the shadows: follow the player, make this frame's prints, let recent ones settle */
  tick(P,dt){ if(P.prints===false||!EXT_CBF){ if(this.st) this.free(); this.on=false; return; }
    const ri0=GE_PRINT_RES.indexOf(P.printRes), ri=ri0<0?1:ri0, Y=this.G.ply, on=!!(Y&&Y.on); let S=this.st;
    if(S&&(S.ri!==ri||S.gen!==this.G.genN)){ this.free(); S=null; }   /* a new map size or a new world: start clean */
    if(!S){ this.on=false; if(!on) return; S=this.alloc(ri); }
    if(on){ this.centre(Y.pos[0],Y.pos[2]); this.feet(P,dt); } this.shots(P);
    this.run(P,dt); this.on=S.n>0; }
  /* the window recentres in whole occupancy cells once the player is a fifth of it from the middle: the map is shifted by a copy, the strip that comes in is cleared */
  centre(cx,cz){ const S=this.st, cell=S.L/32;
    if(!Number.isFinite(S.ox)){ S.ox=Math.round(cx/cell)*cell; S.oz=Math.round(cz/cell)*cell; return; }
    const dx=cx-S.ox, dz=cz-S.oz; if(Math.abs(dx)<S.L*.2&&Math.abs(dz)<S.L*.2) return;
    const sx=Math.round(dx/cell), sz=Math.round(dz/cell), N=S.N, k=N/32, tx=sx*k, tz=sz*k, cc=gl.getParameter(gl.COLOR_CLEAR_VALUE);
    target(S.B); gl.disable(gl.SCISSOR_TEST); gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT); gl.clearColor(cc[0],cc[1],cc[2],cc[3]);
    const x0=Math.max(0,tx), x1=Math.min(N,N+tx), y0=Math.max(0,tz), y1=Math.min(N,N+tz);
    if(x1>x0&&y1>y0){ gl.bindFramebuffer(gl.READ_FRAMEBUFFER,S.A.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,S.B.fb); gl.blitFramebuffer(x0,y0,x1,y1,x0-tx,y0-tz,x1-tx,y1-tz,gl.COLOR_BUFFER_BIT,gl.NEAREST);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER,null); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,null); }
    else { S.top=0; S.bot=0; S.n=0; }   /* moved clean out of the window: nothing is left */
    const t=S.A; S.A=S.B; S.B=t; S.ox+=sx*cell; S.oz+=sz*cell;
    const o=S.occ, w=new Uint32Array(32); for(let r=0;r<32;r++){ const s=r+sz; if(s<0||s>31) continue; const b=o[s]; w[r]=sx>=32||sx<=-32?0:sx>=0?b>>>sx:(b<<-sx)>>>0; } S.occ=w;
 }
  /* what the ground under a foot does with it (GE_PRINT_MAT), or null where it takes no print */
  ground(P,x,z){ const M=GE_PRINT_MAT, c=this.G.cellAt(x,z), id=this.G.ID?this.G.ID[c]:0, h=this.G.hAt(x,z), sea=!!this.G.baseWater, du=this.G.WD?this.G.WD[c*4]:0;
    if(du>.02||(sea&&h<-.05)) return M.seabed;   /* under the sea or a stream: a firm wet bed; nothing seeps in, it is under water already */
    const rain=P.weather==='Rain'||P.weather==='Storm', swash=sea&&h<(this.G.swH??.5)*1.15+.35, k=GE_PRINT_ID[id], bh=P.beachH??4.5;   /* swash: as high as the waves run up the beach */
    if(id===0){ const n=this.G.nAt(x,z,this.pn||(this.pn=[0,1,0])), sl=1-n[1];   /* the Auto rules, as the terrain shader applies them */
      if(sl>(P.rockSlope??.36)+.03) return null;
      if(h>(P.snowH??95)&&sl<.45) return M.snow;
      if(sea&&h<bh) return swash||rain?(h<(this.G.swH??.5)*.6+.15?M.shore:M.wetSand):M.sand;
      if(this.fresh(x,z)) return M.mud;
      if(sea&&h<bh+3) return M.dune;
      return rain?M.wetGrass:M.grass; }
    switch(k){ case 'beach': return swash||rain?(h<(this.G.swH??.5)*.6+.15?M.shore:M.wetSand):M.sand; case 'desert': return rain?M.wetSand:M.sand; case 'dirtmud': return rain||this.fresh(x,z)?M.mud:M.dirt;
      case 'soil': return rain?M.mud:M.dirt; case 'grass': return rain?M.wetGrass:M.grass; case undefined: return null; default: return M[k]||null; } }
  /* fresh water within two cells (a river or lake bank) */
  fresh(x,z){ const N=GE_N, WD=this.G.WD, OC=this.G.OC; if(!WD) return false; const c=this.G.cellAt(x,z), i=c%N, j=(c-i)/N;
    for(let b=-2;b<=2;b++) for(let a=-2;a<=2;a++){ const u=i+a, v=j+b; if(u<0||v<0||u>=N||v>=N) continue; const q=v*N+u; if(WD[q*4]>.05&&!(this.G.baseWater&&OC&&OC[q])) return true; } return false; }
  /* one print: queued for this frame's stamp pass; its cells are marked so the terrain shader looks there; prints that settle keep their rectangle a while */
  rect(x,z,R,pad){ const S=this.st, N=S.N, tx=S.tx, i0=Math.floor((x-R-S.ox)/tx+N/2)-pad, i1=Math.ceil((x+R-S.ox)/tx+N/2)+pad, j0=Math.floor((z-R-S.oz)/tx+N/2)-pad, j1=Math.ceil((z+R-S.oz)/tx+N/2)+pad;
    return i1<=0||j1<=0||i0>=N||j0>=N?null:[Math.max(0,i0),Math.max(0,j0),Math.min(N,i1),Math.min(N,j1)]; }   /* a print's rectangle in map texels, for the current window */
  push(x,z,a,sz,type,depth,side,m){ const S=this.st, N=S.N, R=sz*.75+depth*2+.06, r=this.rect(x,z,R,3); if(!r) return;
    S.q.push({x,z,a,sz,type,depth,side,m,R}); S.n++; S.made++;
    S.top=Math.max(S.top,m.rim*depth*(1+.5*m.lumpy)*(1+2*m.kick)+.002); S.bot=Math.min(S.bot,-(depth*1.2+.002));
    const cell=S.L/32, D=R+.35, c0=Math.max(0,Math.floor((x-D-S.ox)/cell+16)), c1=Math.min(31,Math.floor((x+D-S.ox)/cell+16)), r0=Math.max(0,Math.floor((z-D-S.oz)/cell+16)), r1=Math.min(31,Math.floor((z+D-S.oz)/cell+16));
    let bits=0; for(let q=c0;q<=c1;q++) bits|=1<<q; for(let q=r0;q<=r1;q++) S.occ[q]|=bits;
    if(m.settle>0){ S.act.push({m,t:m.settle,x,z,R}); if(S.act.length>32) S.act.shift(); } }
  /* a boot print beside the line of travel (left and right in turn), turned out a little, its depth from the ground and the pace */
  foot(P,x,z,fx,fz,side,mul){ const s=.29, g=.2*s*side, px=x+fz*g, pz=z-fx*g, m=this.ground(P,px,pz), id=this.G.ID?this.G.ID[this.G.cellAt(px,pz)]:0, Y=this.G.ply;
    this.G.events.emit('footstep',{at:[+px.toFixed(2),+this.G.hAt(px,pz).toFixed(2),+pz.toFixed(2)],code:id,layer:GE_MATS[id]||'Auto',ground:m?m.name:null,speed:Y?+Math.hypot(Y.vel[0],Y.vel[2]).toFixed(2):0});   /* every stride, on any ground (a print is made or not); sound will pick the footstep by this material code. Strides are found by the footprint system, so this needs footprints on */
    if(!m) return;
    this.push(px,pz,Math.atan2(fx,fz)+side*.07+(geRnd()-.5)*.06,s,1,m.depth*(P.printDepth??1)*mul*(.9+.2*geRnd()),side,m); }
  /* the player's feet: a print every stride along the ground walked (longer strides when running), both feet on landing from a fall; none while swimming or off the ground */
  feet(P,dt){ const S=this.st, Y=this.G.ply, p=Y.pos, ms=Y.ms, foot=p[1]-GP_HALF-GP_R, h=this.G.hAt(p[0],p[2]), fx=-Math.sin(Y.yaw), fz=-Math.cos(Y.yaw);
    const down=!!(ms&&ms.grounded)&&!Y.swim&&foot-h<.15;
    if(!down){ if(S.lx!=null) S.air=true; S.lx=null; S.vy=Y.vel[1]; return; }
    if(S.lx==null){ S.lx=p[0]; S.lz=p[2]; S.acc=.3; if(S.air&&S.vy<-4){ const k=clamp(-S.vy/8,1,1.8); this.foot(P,p[0],p[2],fx,fz,1,k); this.foot(P,p[0],p[2],fx,fz,-1,k); } S.air=false; return; }
    const dx=p[0]-S.lx, dz=p[2]-S.lz, d=Math.hypot(dx,dz); if(d<1e-4) return; if(d>4){ S.lx=p[0]; S.lz=p[2]; return; }   /* a teleport, not a walk */
    const sp=Math.hypot(Y.vel[0],Y.vel[2]), step=clamp(.62+(sp-1.4)*.09,.62,1.05), mul=1+.2*clamp((sp-6)/4,0,1), ux=dx/d, uz=dz/d; let x=S.lx, z=S.lz, rem=d;
    while(S.acc+rem>=step){ const need=step-S.acc; x+=ux*need; z+=uz*need; rem-=need; S.acc=0; this.foot(P,x,z,fx,fz,S.side,mul); S.side=-S.side; }
    S.acc+=rem; S.lx=p[0]; S.lz=p[2]; }
  /* balls on soft ground: a dent where they land, a groove while they roll */
  shots(P){ const A=this.G.balls, S=this.st; if(!A||!A.length||!S) return; let k=0;
    for(const b of A){ const p=b.p, r=b.r, h=this.G.hAt(p[0],p[2]); if(p[1]-r>h+.04){ b.prL=null; continue; }
      if(Math.abs(p[0]-S.ox)>S.L*.5||Math.abs(p[2]-S.oz)>S.L*.5) continue; const m=this.ground(P,p[0],p[2]); if(!m) { b.prL=null; continue; }
      const w=Math.min(2*r*.7,1.2), dep=m.depth*(P.printDepth??1)*clamp(r/.3,.3,1.4)*.6;
      if(!b.prL){ b.prL=[p[0],p[2]]; this.push(p[0],p[2],0,w,0,dep*clamp(-b.v[1]/6,.6,1.6),1,m); k++; continue; }
      const dx=p[0]-b.prL[0], dz=p[2]-b.prL[1], d=Math.hypot(dx,dz), sp=Math.max(.03,w*.18); if(d<sp) continue;
      const n=Math.min(Math.floor(d/sp),8); for(let i=1;i<=n;i++) this.push(b.prL[0]+dx*i*sp/d,b.prL[1]+dz*i*sp/d,Math.atan2(dx,dz),w,0,dep,1,m);
      b.prL=[b.prL[0]+dx*n*sp/d,b.prL[1]+dz*n*sp/d]; if(++k>12) break; } }
  /* the GPU side: stamp the queued prints (16 a pass), then let recent ones settle; each pass draws only the prints' rectangles and is copied back over them */
  run(P,dt){ const S=this.st, PP=this.progs, N=S.N; for(const a of S.act) a.t-=dt; if(S.act.length) S.act=S.act.filter(a=>a.t>0);
    if(!S.q.length&&!(S.act.length&&P.printSettle!==false)) return;
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.CULL_FACE); gl.bindVertexArray(emptyVAO);
    const win=[S.ox,S.oz,S.L,N], R=S.R, draw=(prog,uni,dst,rects)=>{ R.fill(0); const n=Math.min(rects.length,32); for(let i=0;i<n;i++) R.set(rects[rects.length-n+i],i*4); geUse(prog,{...uni,uR:{v4:R},uN:N}); target(dst); gl.drawArraysInstanced(gl.TRIANGLES,0,6,n); };
    while(S.q.length){ const b=S.q.splice(0,16); for(let i=0;i<b.length;i++){ const s=b[i], m=s.m; S.sa.set([s.x,s.z,s.a,s.sz],i*4); S.sb.set([s.type,s.depth,s.side,m.lumpy],i*4); S.sc.set([m.rim,m.edge,m.tread,m.kick],i*4); }
      const rects=b.map(s=>this.rect(s.x,s.z,s.R,0)).filter(Boolean); if(!rects.length) continue; draw(PP.stamp,{uPrev:{tex:S.A.tex},sA:{v4:S.sa},sB:{v4:S.sb},sC:{v4:S.sc},uCount:{i:b.length},uWin:win},S.B,rects); draw(PP.copy,{uSrc:{tex:S.B.tex}},S.A,rects); }
    if(S.act.length&&P.printSettle!==false){ const G=new Map(); for(const a of S.act){ const r=this.rect(a.x,a.z,a.R,3); if(!r) continue; if(!G.has(a.m)) G.set(a.m,[]); G.get(a.m).push(r); }   /* each ground settles its own way */
      const acc=S.rAcc||(S.rAcc={}); for(const [m,rects] of G){ const ips=m.tan>0?(m.tan<.8?150:110):30; acc[m.name]=Math.min((acc[m.name]||0)+dt*ips,4); const n=Math.floor(acc[m.name]); acc[m.name]-=n;
        const u={uPrev:{tex:S.A.tex},uRx:[m.tan*S.tx,m.rate,m.seep/ips,m.tan>0?1:0]}; for(let i=0;i<n;i++){ draw(PP.relax,u,S.B,rects); draw(PP.copy,{uSrc:{tex:S.B.tex}},S.A,rects); } } }
    gl.bindVertexArray(quadVAO); }
  /* the terrain's uniforms (nothing while there are no prints) */
  uniforms(P){ const S=this.st; if(!S||!this.on) return {}; return {uPr:{tex:S.A.tex},uPrO:[S.ox,S.oz,S.L,S.tx],uPrH:[S.top,S.bot,GE_PRINT_STEPS[S.ri],S.L*.5+16],uPrM:{u4:S.occ}}; }
}
Predator.forward('decals',{prTick:'tick',prU:'uniforms',prGround:'ground',prFree:'free'});   /* the engine's old method names, usable from load (see Predator.forward) */



/* Predator Engine · player · from new_effects67.js (split by system in v99) */
/* =====================================================================
   GAME ENGINE · PLAY LAYER — buckets, player pill, physics, floating objects
   ---------------------------------------------------------------------
   BUCKETS   The world is cut into 16 x 16 ground buckets. Each has one box (its terrain, its water and its plants) in a bounding-volume
             tree (FXR.bvh). Every pass asks the tree which buckets it can see and draws only those runs of the grid: the main view, the
             mirror for the sea, each shadow cascade. Water is drawn only for buckets that hold water. Plants read the same flags.
   PHYSICS   physics-core from Roll Pit (the RP namespace: character motor, contact impulses, drag, buoyancy, rolling, materials), with a
             small solver of our own under it where Roll Pit uses Rapier: the ground is the height map, objects are exact signed-distance
             shapes (sphere, box, torus) found through a second tree, shots are rigid spheres.
   PLAYER    The Roll Pit pill. Double-tap the view (or Camera mode) to drop in and out. Stick / WASD to move, drag to look, Jump, Run,
             Shoot (20 shots at most; the oldest goes first). Pinch or wheel all the way in for first person.
   ===================================================================== */
/* IMPLEMENTATION RULE (dstewart3919, Dec 2026): everything that can be is instanced and batch drawn.
   - A thing that appears more than once has ONE mesh in memory and an instance buffer; all its copies go out in one draw call per pass.
   - Variety comes from a small set of generated variants (a few trees per type, not a new tree per tree), each variant instanced.
   - Static geometry of one kind is merged into one buffer (roads); grids are drawn as runs (terrain and water buckets).
   - A new feature that draws one call per object does not ship: give it an instance buffer first. */
const GP_R=.34, GP_HALF=.48, GP_MAX=20, GP_H=1/60;
const GP_COL=[[.95,.35,.12],[.15,.55,.95],[.95,.8,.15],[.3,.8,.35],[.75,.3,.85],[.92,.92,.95]];
const P_orbOn=G=>{ const P=typeof state!=='undefined'&&state.game_engine?state.game_engine.fx:null; return !!(P&&P.orbFx&&P.orbFx!==GE_ORBFX_OFF); };
const GP_MATS=[4,18,25,14,17,15];   /* materials for the objects, by terrain layer id: rock, volcanic, shore rock, desert, scree, ice */
const GP_GRIP={5:.5,15:.03,16:.7,11:.6};
/* Predator Engine · player · from new_effects67.js (split by system in v99) */
   /* ground grip by texture layer: glacier ice slides, snow and swamp drag a little */

Predator.part('player',{fields:["_md", "balls", "camUp", "gIdx", "obSig", "ply", "ptime", "rt"],methods:{
  /* index buffers for the grid, one per spacing (1, 2, 4, 8, 16 cells): each bucket's (16/s + 1)^2 points are numbered in turn, the same way GE_GRID reads gl_VertexID */
  gridIdx(){ if(this.gIdx) return this.gIdx; const out=[];
    for(let L=0;L<5;L++){ const CS=16>>L, V=CS+1, per=CS*CS*6, I=new Uint32Array(256*per); let k=0;
      for(let b=0;b<256;b++){ const o=b*V*V; for(let j=0;j<CS;j++) for(let i=0;i<CS;i++){ const a=o+j*V+i; I[k++]=a; I[k++]=a+1; I[k++]=a+V+1; I[k++]=a; I[k++]=a+V+1; I[k++]=a+V; } }
      const vao=gl.createVertexArray(); gl.bindVertexArray(vao); const buf=gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,buf); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,I,gl.STATIC_DRAW); out.push({vao,per}); }
    gl.bindVertexArray(emptyVAO); return this.gIdx=out; },
  /* draw the grid for the flagged buckets: runs of visible buckets go out as one call each, and a run carries on over a gap of a few hidden buckets (their triangles are
     clipped away, which costs less than another call). With detail levels (lv, and the program P whose uStride is set per level) each level is its own set of runs,
     and a run never spans a visible bucket of another level. Returns the triangles sent. */
  gridDraw(stride,vis,wetOnly,P,lv){ const K=this.G.bk, wet=K.wet, all=!wetOnly||this.G.live, gap=wetOnly?1:3, F=K.rf||(K.rf=new Int32Array(256)), C=K.rc||(K.rc=new Int32Array(256)), G=this.G.gridIdx();
    const md=this._md===undefined?(this._md=gl.getExtension('WEBGL_multi_draw')||null):this._md, L0=Math.round(Math.log2(stride)), on=c=>vis[c]&&(all||wet[c]); let n=0, tris=0;
    for(let L=0;L<5;L++){ if(lv?false:L!==L0) continue; const per=G[L].per; let a=-1, last=-1, nr=0;
      for(let c=0;c<256;c++){ if(!on(c)||(lv&&lv[c]!==L)) continue; n++;
        if(a>=0){ let br=c-last-1>gap; if(!br&&lv) for(let q=last+1;q<c;q++) if(on(q)){ br=true; break; } if(br){ F[nr]=a*per*4; C[nr++]=(last+1-a)*per; a=-1; } }
        if(a<0) a=c; last=c; }
      if(a>=0){ F[nr]=a*per*4; C[nr++]=(last+1-a)*per; }
      if(!nr) continue;
      if(lv&&P){ const s=1<<L, u=P.u; gl.uniform1i(u.uStride,s); if(u.__c) u.__c.uStride=s; }
      gl.bindVertexArray(G[L].vao); for(let r=0;r<nr;r++) tris+=C[r]/3;
      if(md&&nr>1){ md.multiDrawElementsWEBGL(gl.TRIANGLES,C,0,gl.UNSIGNED_INT,F,0,nr); K.draws++; if(gl.__ge){ gl.__ge.c++; for(let r=0;r<nr;r++) gl.__ge.t+=C[r]/3; } } else for(let r=0;r<nr;r++){ gl.drawElements(gl.TRIANGLES,C[r],gl.UNSIGNED_INT,F[r]); K.draws++; } }
    gl.bindVertexArray(emptyVAO); if(wetOnly) K.nWet=n; return tris; },
  /* terrain detail level per bucket: the coarsest spacing whose largest height error (worked out in bucketsBuild) stays under meshErr pixels at the bucket's nearest
     distance from the eye. Flat ground and far ground get few triangles; slopes near the camera keep every one. The outer ring (the skirt) stays at the base level. */
  meshLod(P,eye,fov,base){ const K=this.G.bk; if(!K||!K.err) return null; const lv=K.lv||(K.lv=new Uint8Array(256)), U4=K.lvU||(K.lvU=new Uint32Array(64)), N=GE_N, S=this.G.S, cs=S/N,
      pxA=2*Math.tan(fov*.5)/Math.max(1,gl.drawingBufferHeight), tau=P.meshErr??1; U4.fill(0);
    for(let b=0;b<256;b++){ const bx=b&15, bz=b>>4; let L=base;
      if(bx>0&&bx<15&&bz>0&&bz<15){ const x0=((bx*16+.5)/N-.5)*S, z0=((bz*16+.5)/N-.5)*S, x1=x0+16*cs, z1=z0+16*cs, y0=K.lo[b], y1=K.hi[b];
        const dx=Math.max(x0-eye[0],0,eye[0]-x1), dy=Math.max(y0-eye[1],0,eye[1]-y1), dz=Math.max(z0-eye[2],0,eye[2]-z1), lim=tau*Math.max(Math.hypot(dx,dy,dz),1)*pxA;
        while(L<4&&K.err[b*5+L+1]<=lim) L++; }
      lv[b]=L; U4[b>>2]|=L<<(8*(b&3)); }
    K.lvBase=base; return lv; },

  /* ---------- world queries for physics ---------- */
  nAt(x,z,o){ const d=this.G.S/GE_N, nx=this.G.hAt(x-d,z)-this.G.hAt(x+d,z), nz=this.G.hAt(x,z-d)-this.G.hAt(x,z+d), l=Math.hypot(nx,2*d,nz); o[0]=nx/l; o[1]=2*d/l; o[2]=nz/l; return o; },
  gripAt(x,z){ const g=GP_GRIP[this.G.ID[this.G.cellAt(x,z)]]; return g===undefined?.9:g; },

  /* ---------- root flares ---------- */
  /* Four generated root patterns (height, root mask, crease shade, cover) in one texture. Every near tree and bush gets one, turned and sized to the plant, laid on the ground
     as a quad that takes the terrain's height at its corners. The lookup slides toward the eye by the root's height (parallax) and the slope of that height lights it,
     so roots stand up off the soil. Soil colour comes from the baked ground texture. All of them go out in ONE instanced call. */
  rootsInit(){ const R=256, W=R*2, A=new Uint8Array(W*W*4);
    for(let v=0;v<4;v++){ const ox=(v&1)*R, oy=(v>>1)*R, nr=5+(v%3)+Math.floor(geH(v,3,91)*2), roots=[]; for(let k=0;k<nr;k++) roots.push({a:(k+geH(v,k,92)*.7)/nr*6.2832,len:.55+.42*geH(v,k,93),w:.085+.06*geH(v,k,94),wig:(geH(v,k,95)-.5)*1.6,f:2+3*geH(v,k,96)});
      for(let y=0;y<R;y++) for(let x=0;x<R;x++){ const px=(x+.5)/R*2-1, py=(y+.5)/R*2-1, r=Math.hypot(px,py), ph=Math.atan2(py,px); let H=Math.max(0,1-r/.2);   /* the foot of the trunk */
        for(const q of roots){ if(r>q.len) continue; let da=ph-(q.a+q.wig*r*Math.sin(r*q.f)); da=Math.atan2(Math.sin(da),Math.cos(da)); if(Math.abs(da)>1.2) continue; const d=Math.abs(Math.sin(da))*r, t=1-r/q.len, w=q.w*(.25+.75*t), hh=1-(d/w)*(d/w); if(hh>0) H=Math.max(H,hh*Math.pow(t,.6)*(.6+.4*geVN(px*9+v*7,py*9,5))); }
        const o=((oy+y)*W+ox+x)*4, soil=(1-geSS(.3,.98,r))*.8; A[o]=H*255; A[o+1]=geSS(.06,.3,H)*255; A[o+2]=(.5+.5*geSS(0,.25,H))*255*(.8+.2*geVN(px*14,py*14+v,9)); A[o+3]=Math.max(geSS(.04,.22,H),soil)*255; } }
    gl.activeTexture(gl.TEXTURE0); const tex=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,tex); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,W,W,0,gl.RGBA,gl.UNSIGNED_BYTE,A); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    const cap=1024, vao=gl.createVertexArray(); gl.bindVertexArray(vao); const vb=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,vb); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,1,1,-1,1]),gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,2,gl.FLOAT,false,8,0);
    const ia=new Float32Array(cap*8), ib=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,ib); gl.bufferData(gl.ARRAY_BUFFER,ia.byteLength,gl.DYNAMIC_DRAW); for(let q=0;q<2;q++){ gl.enableVertexAttribArray(1+q); gl.vertexAttribPointer(1+q,4,gl.FLOAT,false,32,q*16); gl.vertexAttribDivisor(1+q,1); }
    const eb=gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,eb); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array([0,1,2,0,2,3]),gl.STATIC_DRAW); gl.bindVertexArray(quadVAO);
    const prog=geProgram(GE_HEAD+`in vec3 vW; in vec2 vUv,vT; in vec4 vI; layout(location=0) out vec4 o0; uniform sampler2D uRoot,uMac; uniform vec2 uGB; uniform float uFade; ${GE_COMMON}
      float rh(vec2 tile,vec2 uv){ return texture(uRoot,tile+clamp(uv,.004,.996)*.5).r; }
      void main(){ float dist=length(vW-uEye); vec3 V=(vW-uEye)/dist; vec2 tile=vec2(mod(vI.x,2.),floor(vI.x*.5))*.5, vl=vec2(V.x*vT.x-V.z*vT.y,V.x*vT.y+V.z*vT.x);
        vec2 uv=vUv-vl/max(-V.y,.3)*rh(tile,vUv)*.08;   /* parallax */
        vec4 t=texture(uRoot,tile+clamp(uv,.004,.996)*.5); float e=.012; vec2 gq=vec2(rh(tile,uv+vec2(e,0.))-t.r,rh(tile,uv+vec2(0.,e))-t.r)*(.08/e), gw=vec2(gq.x*vT.x+gq.y*vT.y,-gq.x*vT.y+gq.y*vT.x); vec3 n=normalize(vec3(-gw.x,1.,-gw.y));
        vec3 g=uGB.y>0.?texture(uMac,vW.xz/uS+.5).rgb:vec3(.45,.4,.32); g*=g; float rootK=t.g*(vI.y>.5?.35:1.);   /* bushes: mostly soil and litter */
        vec3 alb=mix(g*.55,mix(vec3(.05,.034,.022),vec3(.13,.09,.06),t.r),rootK)*t.b; int ci; float sh=geShadow(vW,n,ci), nl=max(dot(n,uSunL),0.);
        vec3 c=alb*(uSunC*nl*sh+geSpot(vW,n)+mix(uAmbG,uAmbS,n.y*.5+.5)); geGB(n,alb); o0=vec4(geFog(c*uExp,V,dist),t.a*(1.-smoothstep(uFade*.75,uFade,dist))); }`,`#version 300 es
      precision highp float; precision highp sampler2D; layout(location=0) in vec2 aP; layout(location=1) in vec4 i0; layout(location=2) in vec4 i1; uniform mat4 uVP; uniform sampler2D uT; uniform float uS; ${GE_BEND} out vec3 vW; out vec2 vUv,vT; out vec4 vI;
      void main(){ float c=cos(i0.w), s=sin(i0.w); vec2 xz=i0.xy+vec2(c*aP.x+s*aP.y,-s*aP.x+c*aP.y)*i0.z; vW=vec3(xz.x,texture(uT,xz/uS+.5).r+.05,xz.y); vUv=aP*.5+.5; vT=vec2(c,s); vI=i1; gl_Position=uVP*vec4(geBend(vW),1.); }`);
    this.rt={tex,vao,ib,ia,cap,prog,n:0}; },
  rootsDraw(P,U){ const V=this.G.veg; if(!P.roots||!P.plants||!V||!V.sets.length||V.queue.length||!this.G.eye) return; if(!this.rt) this.G.rootsInit(); const R=this.rt, A=R.ia, eye=this.G.eye, far=95, rs=P.rootSize||1; let n=0;
    for(let k=0;k<3&&k<V.sets.length;k++) for(const va of V.sets[k].vars){ const b=va.bk&&va.bk[0]; if(!b||!b.n) continue; const a=b.arr; for(let q=0;q<b.n&&n<R.cap;q++){ const o=q*8, x=a[o], z=a[o+2]; if(Math.hypot(x-eye[0],z-eye[2])>far) continue; const hg=a[o+6], i=n++*8;
        A[i]=x; A[i+1]=z; A[i+2]=(k<2?clamp(hg*.17,.7,2.2):clamp(hg*.5,.4,1.1))*rs; A[i+3]=a[o+3]; A[i+4]=Math.floor(a[o+7]*3.999); A[i+5]=k<2?0:1; A[i+6]=0; A[i+7]=0; } }
    R.n=n; if(!n) return; geUse(R.prog,{...U,uRoot:{tex:R.tex},uFade:far});
    gl.enable(gl.DEPTH_TEST); gl.depthMask(false); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-2,-8);
    gl.bindBuffer(gl.ARRAY_BUFFER,R.ib); gl.bufferSubData(gl.ARRAY_BUFFER,0,A,0,n*8); gl.bindVertexArray(R.vao); gl.drawElementsInstanced(gl.TRIANGLES,6,gl.UNSIGNED_SHORT,0,n);
    gl.disable(gl.POLYGON_OFFSET_FILL); gl.disable(gl.BLEND); gl.depthMask(true); gl.bindVertexArray(quadVAO); },

  /* ---------- player ---------- */
  playInit(){ if(!this.ply) this.ply={on:false,fp:false,pos:[0,0,0],vel:[0,0,0],yaw:0,pitch:.42,fpPitch:0,camD:5.2,ms:RP.createMotorState(),cfg:{...RP.DEFAULT_MOTOR},inp:{moveX:0,moveZ:0,yaw:0,sprint:false,jump:false},keys:new Set(),stick:[0,0],run:false,jump:false,fire:false,acc:0,shootT:0,shots:0,swim:false,depth:0}; if(!this.balls) this.balls=[]; return this.ply; },
  /* where the player starts: on the ring road, facing the mountain; without a road, the nearest dry land to the middle */
  playSpawnAt(){ const r=this.G.roads&&this.G.roads[0]; let x=0, z=0; if(r){ x=r.pts[0]; z=r.pts[1]; } else { const N=GE_N; let best=1e9; for(let j=8;j<N-8;j+=4) for(let i=8;i<N-8;i+=4){ const h=this.G.HW[j*N+i]; if(h>1.5&&h<60){ const px=((i+.5)/N-.5)*this.G.S, pz=((j+.5)/N-.5)*this.G.S, d=Math.hypot(px,pz); if(d<best){ best=d; x=px; z=pz; } } } }
    return [x,Math.max(this.G.hAt(x,z),this.G.baseWater?0:-1e9)+GP_HALF+GP_R+.3,z,Math.atan2(x,z)]; },
  playRespawn(){ const Y=this.G.playInit(), s=this.G.playSpawnAt(); Y.pos=[s[0],s[1],s[2]]; Y.yaw=s[3]; Y.ms=RP.createMotorState(); Y.vel=[0,0,0]; },
  playSync(P){ const Y=this.G.playInit(), mi=GE_CAM.indexOf(P.camMode), player=mi===1||mi===2, fly=mi===3;
    if(fly&&!Y.fly){ this.G.flyStart(); Y.fly=true; } else if(!fly&&Y.fly){ Y.fly=false; this.camUp=null; }
    if(player&&!Y.on){ Y.on=true; if(!Y.spawned||Y.genN!==this.G.genN||Y.pos[1]<-50){ this.G.playRespawn(); Y.genN=this.G.genN; Y.spawned=true; } Y.fp=mi===2; }
    else if(!player&&Y.on) Y.on=false; else if(Y.on){ const fp=mi===2; if(fp!==Y.fp){ Y.fp=fp; if(!fp&&Y.camD<1.2) Y.camD=5.2; } }
    const ui=player?'play':fly?'fly':''; if(ui!==(Y.ui||'')){ Y.ui=ui; this.G.playUI(ui); } },   /* the pill is under: keep the camera under the surface with it, not skimming the waves */
  /* push the pill (three spheres up its axis) out of the ground and out of any object it touches; what it touched goes to the motor as contacts */
  /* the deepest the swim level may go here: the bottom of the pill stays just above the bed */
  diveMax(x,z){ return Math.max(0,this.G.stillWaterAt(x,z)-1.1-this.G.hAt(x,z)-.05); },
  /* one fixed step of the Roll Pit motor: input and gravity in, move and slide here, contact rules out, then ride whatever floor is moving */
  playStep(P,dt){ const Y=this.ply, ms=Y.ms, cfg=Y.cfg, K=Y.keys, inp=Y.inp; cfg.gravity=P.gravity; cfg.walkSpeed=Y.swim?3.2:6.4; cfg.runSpeed=Y.swim?4.6:10;
    inp.moveX=clamp(Y.stick[0]+(K.has('KeyD')||K.has('ArrowRight')?1:0)-(K.has('KeyA')||K.has('ArrowLeft')?1:0),-1,1); inp.moveZ=clamp(Y.stick[1]+(K.has('KeyW')||K.has('ArrowUp')?1:0)-(K.has('KeyS')||K.has('ArrowDown')?1:0),-1,1);
    inp.yaw=Y.yaw; inp.sprint=Y.run||K.has('ShiftLeft')||K.has('ShiftRight'); inp.jump=Y.jump||K.has('Space');
    if(this.G.inBush(Y.pos[0],Y.pos[2])){ inp.moveX*=.45; inp.moveZ*=.45; inp.sprint=false; }   /* bushes slow you down, they do not stop you */
    /* swimming: look down and swim forward to dive along the view (less forward speed the steeper); look up to swim up; jump under water swims straight up.
       Otherwise the pill floats slowly back up to the surface and stays held there, as before. Y.depth = how far below the surface float level it is. */
    if(Y.swim){ const el=Y.fp?Y.fpPitch:clamp(.45-Y.pitch*1.05,-1,.9), sp=inp.sprint?cfg.runSpeed:cfg.walkSpeed, f=inp.moveZ, d0=Y.depth||0; let vy=.6;
      if(f>.1&&el<-.2){ vy=sp*f*Math.sin(el+.2); const c=Math.cos(el); inp.moveX*=c; inp.moveZ*=c; }   /* past about 11 degrees down, so a glance at the water does not dive */
      else if(f>.1&&el>.2&&d0>0) vy=Math.max(vy,sp*f*Math.sin(el-.2));
      if(inp.jump&&d0>.05){ vy=Math.max(vy,sp); inp.jump=false; }
      Y.depth=clamp(d0-vy*dt,0,this.G.diveMax(Y.pos[0],Y.pos[2])); }
    else Y.depth=0;
    const pre=RP.motorPreStep(ms,inp,cfg,dt), d=pre.desired, p=Y.pos, x0=p[0], y0=p[1], z0=p[2], C=[], n=Math.max(1,Math.ceil(Math.hypot(d.x,d.y,d.z)/(GP_R*.5)));
    for(let k=0;k<n;k++){ p[0]+=d.x/n; p[1]+=d.y/n; p[2]+=d.z/n; this.G.playCollide(p,C); }
    if(pre.snap&&ms.grounded&&!Y.swim){ const foot=p[1]-GP_HALF-GP_R, h=this.G.hAt(p[0],p[2]), gap=foot-h; if(gap>0&&gap<.28){ p[1]-=gap; const N3=this.G.nAt(p[0],p[2],this.G._n3); C.push({normal:{x:N3[0],y:N3[1],z:N3[2]},friction:this.G.gripAt(p[0],p[2]),restitution:0}); } }   /* stay on the ground going downhill */
    const out=RP.motorPostStep(ms,C,d,{x:p[0]-x0,y:p[1]-y0,z:p[2]-z0},cfg,dt); p[0]=x0+out.x+pre.carry.x; p[1]=y0+out.y+pre.carry.y; p[2]=z0+out.z+pre.carry.z; this.G.playCollide(p,null);
    const lim=this.G.S*.75; p[0]=clamp(p[0],-lim,lim); p[2]=clamp(p[2],-lim,lim); Y.vel[0]=(p[0]-x0)/dt; Y.vel[1]=(p[1]-y0)/dt; Y.vel[2]=(p[2]-z0)/dt; if(p[1]<-120) this.G.playRespawn();
    Y.shootT-=dt; if((Y.fire||K.has('KeyF')||K.has('KeyE'))&&Y.shootT<=0){ this.G.playShoot(P); Y.shootT=.22; } },
  playUpdate(dt,P){ const Y=this.G.playInit(); this.G.playSync(P); const sig=(P.floaters?1:0)+'|'+this.G.genN+'|'+(this.G.bendR||0); if(sig!==this.obSig&&this.G.HW){ this.obSig=sig; this.G.objBuild(P); }
    if(Y.fly) this.G.flyStep(dt,P);
    Y.acc=Math.min(Y.acc+dt,4*GP_H); while(Y.acc>=GP_H){ Y.acc-=GP_H; this.G.objUpdate((this.ptime=(this.ptime||0)+GP_H)); if(Y.on) this.G.playStep(P,GP_H); this.G.ballsStep(P,GP_H); } },
  /* pinch or wheel: in player mode it moves the chase camera in and out, and all the way in is first person */
  zoom(f,P){ const Y=this.ply; if(Y&&Y.fly&&this.G.fly){ this.G.fly.speed=clamp((this.G.fly.speed+4)/f-4,0,400); return null; }
    if(Y&&Y.on){ if(Y.fp){ if(f>1.02){ Y.fp=false; Y.camD=1.6; P.camMode=GE_CAM[1]; return ['camMode']; } return null; } Y.camD=clamp(Y.camD*f,.9,16); if(Y.camD<=.95){ Y.fp=true; P.camMode=GE_CAM[2]; return ['camMode']; } return null; }
    P.camDist=clamp(P.camDist*f,15,P.planet?P.planetR*6000:4000); return ['camDist']; }
}});

/* Predator Engine · terrain · from new_effects67.js (split by system in v99) */
Predator.part('terrain',{fields:["bk", "bkDirty"],methods:{
  /* ---------- buckets ---------- */
  bucketsBuild(){ const N=GE_N, S=this.G.S, HW=this.G.HW, OC=this.G.OC, WD=this.G.WD, V=this.G.veg, sea=this.G.baseWater, B=new Float32Array(256*6), wet=new Uint8Array(256);
    for(let cz=0;cz<16;cz++) for(let cx=0;cx<16;cx++){ const c=cz*16+cx, i1=Math.min(N-1,cx*16+16), j1=Math.min(N-1,cz*16+16); let lo=1e9, hi=-1e9, w=0;
      for(let j=cz*16;j<=j1;j++) for(let i=cx*16;i<=i1;i++){ const k=j*N+i, h=HW[k]; if(h<lo) lo=h; if(h>hi) hi=h; if(!w&&((sea&&OC[k])||(WD?WD[k*4]>.01:true))) w=1; }
      let x0=((cx*16+.5)/N-.5)*S, x1=((i1+.5)/N-.5)*S, z0=((cz*16+.5)/N-.5)*S, z1=((j1+.5)/N-.5)*S, y0=lo-1, y1=hi+3; if(sea) y1=Math.max(y1,3);
      const BR=this.G.bendR||0; if(cx===0||cx===15||cz===0||cz===15){ w=1; y0=Math.min(y0,-2); y1=Math.max(y1,3); const far=BR?S*1.5:1e7; if(cx===0) x0=-far; if(cx===15) x1=far; if(cz===0) z0=-far; if(cz===15) z1=far; }   /* the rim carries the skirt: to the horizon on a flat world; on the planet, three map widths out while the camera is under the sea */
      const vb=V&&V.box&&V.ch&&V.ch[c]&&V.ch[c].length?V.box[c]:null; if(vb){ x0=Math.min(x0,vb[0]); y0=Math.min(y0,vb[1]); z0=Math.min(z0,vb[2]); x1=Math.max(x1,vb[3]); y1=Math.max(y1,vb[4]); z1=Math.max(z1,vb[5]); }
      if(BR){ const rm=Math.hypot(Math.max(Math.abs(x0),Math.abs(x1)),Math.max(Math.abs(z0),Math.abs(z1))); y0-=rm*rm/(2*BR)*1.1+.5; }   /* on the planet the far corner of a bucket sits lower: its box reaches down to it */
      B.set([x0,y0,z0,x1,y1,z1],c*6); wet[c]=w; }
    /* detail levels: for each bucket and each coarser spacing (2, 4, 8, 16 cells), the largest gap between the full grid's points and that coarser mesh (same diagonal) */
    const err=new Float32Array(256*5), lo=new Float32Array(256), hi=new Float32Array(256), Hc=(i,j)=>HW[Math.min(j,N-1)*N+Math.min(i,N-1)]; const RMk=this.G.RM;
    for(let b=0;b<256;b++){ const bx=(b&15)*16, bz=(b>>4)*16; let l=1e9, h=-1e9; for(let j=0;j<=16;j++) for(let i=0;i<=16;i++){ const v=Hc(bx+i,bz+j); if(v<l) l=v; if(v>h) h=v; } lo[b]=l; hi[b]=h;
      for(let L=1;L<5;L++){ const s=1<<L; let e=0;
        for(let j=0;j<=16;j++) for(let i=0;i<=16;i++){ const ci=Math.floor(i/s)*s, cj=Math.floor(j/s)*s; if(ci===i&&cj===j) continue; const u=(i-ci)/s, v=(j-cj)/s, h00=Hc(bx+ci,bz+cj), h11=Hc(bx+ci+s,bz+cj+s);
          const m=u>=v?h00+(Hc(bx+ci+s,bz+cj)-h00)*u+(h11-Hc(bx+ci+s,bz+cj))*v:h00+(h11-Hc(bx+ci,bz+cj+s))*u+(Hc(bx+ci,bz+cj+s)-h00)*v, hh=Hc(bx+i,bz+j), d=Math.abs(hh-m); if(d>e) e=d; if(RMk&&m-hh>.06&&RMk[Math.min(bz+j,N-1)*N+Math.min(bx+i,N-1)]) e=1e6; }   /* a coarser mesh that would stand 6 cm or more over a road's bed (the road is drawn 6 cm above its bed, and more with distance) is never used there: it would bury the road */
        err[b*5+L]=Math.max(e,err[b*5+L-1]); } }   /* never smaller than the finer level's: a coarser mesh cannot be closer */
    const o=this.bk||{}; Spatial.set('bucket',B,256); this.bk={B,wet,ids:new Int32Array(256),vis:o.vis||new Uint8Array(256),visS:o.visS||new Uint8Array(256),visR:o.visR||new Uint8Array(256),nVis:256,nWet:0,tests:0,draws:0,err,lo,hi,lv:o.lv,lvU:o.lvU}; this.bkDirty=false; },
  /* flags for the buckets a view can see. slot 0 = the camera (kept for plants and the read-out), 1 = scratch for shadow cascades, 2 = the sea mirror */
  bucketsVis(pl,slot){ if(!this.bk||this.bkDirty) this.G.bucketsBuild(); const K=this.bk, out=slot===0?K.vis:slot===1?K.visS:K.visR;
    if(this.G.pf&&this.G.pf.frustum===false){ out.fill(1); if(slot===0){ K.nVis=256; K.tests=0; } return out; }
    out.fill(0); const n=Spatial.frustum('bucket',pl,K.ids); for(let q=0;q<n;q++) out[K.ids[q]]=1; if(slot===0){ K.nVis=n; K.tests=Spatial.layer('bucket').tree.tests; K.draws=0; } return out; },
  cellAt(x,z){ const N=GE_N; return clamp(Math.floor((z/this.G.S+.5)*N),0,N-1)*N+clamp(Math.floor((x/this.G.S+.5)*N),0,N-1); }
}});

/* Predator Engine · water · from new_effects67.js (split by system in v99) */
Predator.part('water',{fields:[],methods:{
  /* height of the water surface over a spot, or -1e9 where it is dry */
  stillWaterAt(x,z){ const c=this.G.cellAt(x,z); if(this.baseWater&&this.G.OC[c]) return 0; const WD=this.WD; return WD&&WD[c*4]>.05?this.G.HW[c]+WD[c*4]:-1e9; },   /* the water level without the sea's waves */
  waterAt(x,z){ const c=this.G.cellAt(x,z); if(this.baseWater&&this.G.OC[c]) return this.G.seaWave?this.G.seaWave(x,z):0;   /* the open sea moves with its waves (ge_props.js) */ const WD=this.WD; return WD&&WD[c*4]>.05?this.G.HW[c]+WD[c*4]:-1e9; }
}});

/* Predator Engine · entities · from new_effects67.js (split by system in v99) */
class EntitySystem extends PESystem { static key='entities'; static needs=[];
  constructor(){ super('entities',{label:'Entities and scenes',file:'entities/play.js',groups:[]}); this.gm=null; this.ob=null; this.orb=null; }
  isOn(P){ return P.onObjects!==false; }
  /* the engine's old names go on working: they read and call through to this system */
  init(R){ this.R=R; this.G=R.engine; Predator.expose(this.G,this,{"gm": "gm", "ob": "ob", "orb": "orb"},{"objSdf": "objSdf", "objBuild": "objBuild", "objUpdate": "objUpdate", "objDraw": "objDraw"}); }
  /* signed distance from a point to a floating object; the outward normal is written to n */
  objSdf(o,x,y,z,n){ const dx=x-o.c[0], dy=y-o.c[1], dz=z-o.c[2], R=o.R, lx=R[0]*dx+R[3]*dy+R[6]*dz, ly=R[1]*dx+R[4]*dy+R[7]*dz, lz=R[2]*dx+R[5]*dy+R[8]*dz; let d, nx=0, ny=0, nz=0;
    if(o.k===0){ const l=Math.hypot(lx,ly,lz)||1e-9; d=l-o.s; nx=lx/l; ny=ly/l; nz=lz/l; }
    else if(o.k===1){ const qx=Math.abs(lx)-o.h[0], qy=Math.abs(ly)-o.h[1], qz=Math.abs(lz)-o.h[2], ox=Math.max(qx,0), oy=Math.max(qy,0), oz=Math.max(qz,0), ol=Math.hypot(ox,oy,oz);
      if(ol>0){ d=ol; nx=ox/ol*(lx<0?-1:1); ny=oy/ol*(ly<0?-1:1); nz=oz/ol*(lz<0?-1:1); } else { d=Math.max(qx,qy,qz); if(qx>=qy&&qx>=qz) nx=lx<0?-1:1; else if(qy>=qz) ny=ly<0?-1:1; else nz=lz<0?-1:1; } }
    else { const rr=Math.hypot(lx,lz)||1e-9, qx=rr-o.s, ql=Math.hypot(qx,ly)||1e-9; d=ql-o.r; nx=lx/rr*qx/ql; ny=ly/ql; nz=lz/rr*qx/ql; }
    n[0]=R[0]*nx+R[1]*ny+R[2]*nz; n[1]=R[3]*nx+R[4]*ny+R[5]*nz; n[2]=R[6]*nx+R[7]*ny+R[8]*nz; return d; }

  /* ---------- floating objects ---------- */
  objBuild(P){ const S=this.G.S, k=S/900, L=[], sp=this.G.playSpawnAt(), fx=-Math.sin(sp[3]), fz=-Math.cos(sp[3]), rx=Math.cos(sp[3]), rz=-Math.sin(sp[3]), gy=(x,z)=>Math.max(this.G.hAt(x,z),this.G.baseWater?0:-1e9);
    const add=(kind,x,y,z,s,o={})=>{ const h=kind===1?(o.h||[s,s,s]):null, r=kind===2?s*.22:0, br=kind===0?s:kind===1?Math.hypot(h[0],h[1],h[2]):s+r;
      const mat=o.mat??GP_MATS[L.length%GP_MATS.length], c3=o.col||GP_COL[L.length%GP_COL.length];
      L.push({k:kind,x,y0:y,z,s,r,h,br,tilt:o.tilt||0,w:o.w||0,ph:o.ph||0,bob:o.bob||0,bw:o.bw||.5,col:[c3[0],c3[1],c3[2],mat+(o.glow||0)],grid:o.tile||clamp(s*.9,1.4,34),mu:o.mu??.8,e:o.e??.2,c:[x,y,z],R:new Float32Array(9),vb:0,mir:o.mir||0,fx:!!o.fx}); };
    if(P.floaters){
      /* three giants, each about a third of the island across */
      add(2,600*k,186*k,40*k,150*k,{tilt:Math.PI/2,w:.05,col:[.95,.6,.3],mat:18,tile:30*k});
      add(0,-170*k,330*k,-540*k,120*k,{w:.03,bob:8*k,bw:.15,col:[.55,.75,1],mat:15,tile:34*k,mir:.6});
      add(1,-590*k,250*k,380*k,105*k,{tilt:.62,w:.035,ph:.6,col:[.8,.6,.55],mat:25,tile:30*k});
      /* a flight of slabs up from the start to a ring you can walk round as it turns */
      for(let i=0;i<6;i++){ const x=sp[0]+fx*(5+i*2.7)+rx*2.2, z=sp[2]+fz*(5+i*2.7)+rz*2.2; add(1,x,gy(x,z)+.7+i*1.05,z,1.3,{h:[1.3,.18,1.3],col:GP_COL[5],mat:22,tile:1.6}); }
      { const x=sp[0]+fx*31+rx*2.2, z=sp[2]+fz*31+rz*2.2; add(2,x,gy(sp[0]+fx*18,sp[2]+fz*18)+6.6,z,8,{w:.22,col:[.95,.85,.5],mat:14,tile:4,mir:.45}); }
      /* a bounce pad and a sheet of ice beside the start */
      { const x=sp[0]+rx*-7+fx*6, z=sp[2]+rz*-7+fz*6; add(1,x,gy(x,z)+.25,z,2,{h:[2,.2,2],col:[.95,.3,.6],mat:20,tile:2,e:.96}); }
      { const x=sp[0]+rx*-9+fx*16, z=sp[2]+rz*-9+fz*16; add(1,x,gy(x,z)+.2,z,5,{h:[5,.15,5],col:[.7,.9,1],mat:15,tile:4,mu:.02,mir:.7}); }
      /* small things hanging in the air round the start and further off: targets to shoot, things to jump on */
      for(let q=0;q<14;q++){ const a=q*2.399+sp[3], d=14+q*11, x=sp[0]+Math.cos(a)*d, z=sp[2]+Math.sin(a)*d, s=1.1+geH(q,3,11)*2.6, kind=q%3, y=gy(x,z)+s+1.5+geH(q,5,12)*6;
        add(kind,x,y,z,s,{tilt:kind?geH(q,7,13)*1.4:0,w:(geH(q,9,14)-.5)*1.2,ph:q,bob:.4+geH(q,2,15)*.8,bw:.5+geH(q,4,16),tile:clamp(s*.9,1.4,4)}); }
      /* the effect sphere: a large ball that shows one surface effect at a time (see GE_ORBFX) */
      add(0,150*k,150*k,235*k,52*k,{w:.07,col:[.8,.85,.9],mat:15,tile:20*k,mir:.5,fx:true});
      /* two of middle size, high over the island */
      add(0,sp[0]*.35,gy(sp[0]*.35,sp[2]*.35)+46,sp[2]*.35,13,{w:.1,bob:2,bw:.3,col:GP_COL[3],mat:4,tile:9}); add(1,-sp[0]*.3,gy(-sp[0]*.3,60*k)+60,60*k,10,{tilt:.7,w:.15,ph:1,col:GP_COL[4],mat:18,tile:8}); }
    for(const u of (this.G.userObjs||[])) add(u.kind,u.x,gy(u.x,u.z)+u.height,u.z,u.s,u.o||{});   /* objects added through GE.addObject */
    this.orb=L.find(o=>o.fx)||null;
    const n=L.length, B=new Float32Array(Math.max(1,n)*6); const BR=this.G.bendR||0; L.forEach((o,i)=>{ const b=o.br+.5, rm=Math.hypot(o.x,o.z)+b, dp=BR?rm*rm/(2*BR)*1.1:0; B.set([o.x-b,o.y0-b-o.bob-dp,o.z-b,o.x+b,o.y0+b+o.bob,o.z+b],i*6); });
    Spatial.set('object',B,n,L); this.ob={list:L,B,ids:new Int32Array(n+2)}; this.objUpdate(this.G.time||0);
    if(!this.gm){
      /* One vertex buffer per shape, shared by every copy of it. Each copy is 16 floats in an instance buffer (centre + grid size, rotation as a quaternion, scale + lift, colour + glow),
         so all the spheres go out in one draw call, all the boxes in one, all the rings in one, all the shots in one. */
      const mk=(g,cap)=>{ const vao=gl.createVertexArray(); gl.bindVertexArray(vao); const nv=g.P.length/3, V=new Float32Array(nv*6); for(let i=0;i<nv;i++){ V[i*6]=g.P[i*3]; V[i*6+1]=g.P[i*3+1]; V[i*6+2]=g.P[i*3+2]; V[i*6+3]=g.N[i*3]; V[i*6+4]=g.N[i*3+1]; V[i*6+5]=g.N[i*3+2]; }
        const vb=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,vb); gl.bufferData(gl.ARRAY_BUFFER,V,gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,3,gl.FLOAT,false,24,0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1,3,gl.FLOAT,false,24,12);
        const ia=new Float32Array(cap*20), ib=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,ib); gl.bufferData(gl.ARRAY_BUFFER,ia.byteLength,gl.DYNAMIC_DRAW); for(let q=0;q<5;q++){ gl.enableVertexAttribArray(2+q); gl.vertexAttribPointer(2+q,4,gl.FLOAT,false,80,q*16); gl.vertexAttribDivisor(2+q,1); }
        const big=nv>65535, eb=gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,eb); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,big?new Uint32Array(g.I):new Uint16Array(g.I),gl.STATIC_DRAW); gl.bindVertexArray(quadVAO); return {vao,ib,ia,cap,n:0,count:g.I.length,type:big?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT}; };
      const cap=(()=>{ const P_=[],N_=[],I=[], nu=24, nv=8; for(let half=0;half<2;half++) for(let j=0;j<=nv;j++) for(let i=0;i<=nu;i++){ const t=(half+j/nv)*Math.PI/2, a=i/nu*Math.PI*2, n=[Math.sin(t)*Math.cos(a),Math.cos(t),Math.sin(t)*Math.sin(a)]; N_.push(...n); P_.push(n[0]*GP_R,n[1]*GP_R+(half?-GP_HALF:GP_HALF),n[2]*GP_R); }
        const rows=2*(nv+1); for(let j=0;j<rows-1;j++) for(let i=0;i<nu;i++){ const a=j*(nu+1)+i, b=a+nu+1; I.push(a,b,a+1,a+1,b,b+1); } return {P:P_,N:N_,I}; })();
      this.gm={sph:mk(FXR.geo.sph(96,64),48),ball:mk(FXR.geo.sph(24,16),GP_MAX),box:mk(FXR.geo.box(),64),tor:mk(FXR.geo.torus(1,.22,96,28),48),cap:mk(cap,2)};
      const VS=`#version 300 es
        precision highp float; layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 iC; layout(location=3) in vec4 iQ; layout(location=4) in vec4 iS; layout(location=5) in vec4 iK; layout(location=6) in vec4 iE;
        uniform mat4 uVP; ${GE_BEND} out vec3 vW,vN,vL,vM; out vec4 vK; flat out vec4 vQ,vE; out float vG; vec3 rot(vec4 q,vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
        void main(){ vec3 l=(aP+vec3(0.,iS.w,0.))*iS.xyz; vL=l; vM=normalize(aN/iS.xyz); vW=iC.xyz+rot(iQ,l); vN=rot(iQ,vM); vK=iK; vQ=iQ; vE=iE; vG=iC.w; gl_Position=uVP*vec4(geBend(vW),1.); }`;
      /* RULE FOR ROUND AND FREE-STANDING SHAPES: never wrap a texture round a sphere with latitude / longitude coordinates (it pinches at the poles and leaves a seam).
         A tileable material is laid on from three sides in the object's own space and the three are blended by which way the surface faces, so there is no seam, no pinch,
         and the texture turns with the object. Each side gets parallax (the lookup slides toward the eye by the material's height) and the material's normal map.
         vK.a = material layer + glow; a layer below zero keeps the plain measured grid (the pill). */
      this.G.p.obj=geProgram(GE_HEAD+`in vec3 vW,vN,vL,vM; in vec4 vK; flat in vec4 vQ,vE; in float vG; layout(location=0) out vec4 o0; uniform sampler2DArray uMat,uMat2; uniform samplerCube uSkyCube; uniform float uPar,uNrm,uTexOn; ${GE_COMMON}
        vec3 rot(vec4 q,vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
        vec3 gA; vec2 gNm; float gRo;
        void side(vec2 st,vec2 ve,float L,float w,float par){ vec2 dx=dFdx(st), dy=dFdy(st); if(par>0.) st+=ve*(textureGrad(uMat,vec3(st,L),dx,dy).a-.5)*par; vec4 a=textureGrad(uMat,vec3(st,L),dx,dy), m=textureGrad(uMat2,vec3(st,L),dx,dy); gA+=w*pow(a.rgb,vec3(2.2))*mix(1.,m.a,.6); gNm=(m.xy*2.-1.); gRo+=w*m.b; }
        void main(){ vec3 n=normalize(vN); float dist=length(vW-uEye); vec3 V=(vW-uEye)/dist; float lay=floor(vK.a+.001), glow=vK.a-lay; vec3 alb; float ro=.6;
          if(lay>=0.&&uTexOn>.5){ vec3 nl_=normalize(vM), w=pow(abs(nl_),vec3(5.)); w/=w.x+w.y+w.z; vec3 q=vL/vG, ve=rot(vec4(-vQ.xyz,vQ.w),-V), nn=nl_;   /* ve = direction to the eye in the object's space */
            float par=uPar*.035*(1.-smoothstep(30.,90.,dist/max(vG*.4,1.))); gA=vec3(0.); gRo=0.;
            if(w.x>.02){ side(q.zy,ve.zy/max(abs(ve.x),.35),lay,w.x,par); nn+=w.x*uNrm*vec3(0.,gNm.y,gNm.x); }
            if(w.y>.02){ side(q.xz,ve.xz/max(abs(ve.y),.35),lay,w.y,par); nn+=w.y*uNrm*vec3(gNm.x,0.,gNm.y); }
            if(w.z>.02){ side(q.xy,ve.xy/max(abs(ve.z),.35),lay,w.z,par); nn+=w.z*uNrm*vec3(gNm.x,gNm.y,0.); }
            alb=gA*mix(vec3(1.),vK.rgb*1.5,.5); ro=gRo; n=normalize(rot(vQ,normalize(nn))); }
          else { vec3 q=vL/vG, fw=fwidth(q), g=abs(fract(q)-.5); float far=clamp(max(fw.x,max(fw.y,fw.z))*2.,0.,1.), line=(1.-smoothstep(.0,1.5*max(fw.x,max(fw.y,fw.z))+.02,.5-max(g.x,max(g.y,g.z))))*(1.-far);
            float chk=mix(mod(floor(q.x)+floor(q.y)+floor(q.z),2.),.5,far); alb=vK.rgb*(.8+.2*chk)*(1.-.4*line); }
          int ci; float sh=geShadow(vW,n,ci), nl=max(dot(n,uSunL),0.), spec=pow(max(dot(n,normalize(uSunL-V)),0.),mix(12.,120.,1.-ro))*(1.-ro)*.5*nl*sh, rim=pow(1.-max(dot(n,-V),0.),3.)*.12;
          vec3 c=alb*(uSunC*nl*sh+geSpot(vW,n)+mix(mix(uAmbG,uAmbS,n.y*.5+.5),textureLod(uSkyCube,n,6.).rgb*.9,.6))+uSunC*spec+uAmbS*rim*alb*2.+alb*glow; geGB(n,alb);   /* light from the whole sky (its blurriest cube level), so objects are not black against a dusk sky */
          /* mirror layer: the static sky cube map laid over the material. A rougher material reads a blurrier level of the cube; the layer is strongest at grazing angles */
          if(vE.x>0.){ vec3 R=reflect(V,n); float fr=.25+.75*pow(1.-max(dot(n,-V),0.),4.); c=mix(c,textureLod(uSkyCube,R,ro*5.).rgb*mix(vec3(1.),alb*3.,.35)+uSunC*pow(max(dot(R,uSunL),0.),300.)*4.*sh,clamp(vE.x*fr,0.,1.)); }
          o0=vec4(geFog(c*uExp,V,dist),min(dist,4.9e4)); }`,VS);
      this.G.p.objD=geProgram(`#version 300 es
        precision highp float; out vec4 o; void main(){ o=vec4(0.); }`,VS); } }
  objUpdate(t){ const O=this.ob; if(!O) return; for(const o of O.list){ const a=o.ph+o.w*t, c=Math.cos(a), s=Math.sin(a), ct=Math.cos(o.tilt), st=Math.sin(o.tilt), R=o.R;
      R[0]=c; R[1]=s*st; R[2]=s*ct; R[3]=0; R[4]=ct; R[5]=-st; R[6]=-s; R[7]=c*st; R[8]=c*ct; o.c[1]=o.y0+o.bob*Math.sin(o.bw*t+o.ph); o.vb=o.bob*o.bw*Math.cos(o.bw*t+o.ph);
      const ch=Math.cos(a*.5), sh=Math.sin(a*.5), cx=Math.cos(o.tilt*.5), sx=Math.sin(o.tilt*.5), Q=o.q||(o.q=[0,0,0,1]); Q[0]=ch*sx; Q[1]=sh*cx; Q[2]=-sh*sx; Q[3]=ch*cx; } }
  objDraw(depth,U,pl){ const O=this.ob, Y=this.G.ply, G=this.gm; if(!O||!G) return; const balls=this.G.balls||[], pill=Y&&Y.on&&(depth||!Y.fp), n=Spatial.frustum('object',pl,O.ids); if(!n&&!balls.length&&!pill) return;
    for(const k in G) G[k].n=0;
    const add=(m,c,q,sx,sy,sz,off,col,grid,mir)=>{ if(m.n>=m.cap) return; const A=m.ia, o=m.n++*20; A[o+16]=mir||0; A[o+17]=A[o+18]=A[o+19]=0; A[o]=c[0]; A[o+1]=c[1]; A[o+2]=c[2]; A[o+3]=grid; A[o+4]=q[0]; A[o+5]=q[1]; A[o+6]=q[2]; A[o+7]=q[3]; A[o+8]=sx; A[o+9]=sy; A[o+10]=sz; A[o+11]=off; A[o+12]=col[0]; A[o+13]=col[1]; A[o+14]=col[2]; A[o+15]=col[3]??-1; };
    for(let q=0;q<n;q++){ const o=O.list[O.ids[q]]; if(o.fx&&!depth&&P_orbOn(this.G)) continue;   /* the effect sphere is drawn by its own pass */
      if(o.k===0) add(G.sph,o.c,o.q,2*o.s,2*o.s,2*o.s,-.5,o.col,o.grid,o.mir); else if(o.k===1) add(G.box,o.c,o.q,2*o.h[0],2*o.h[1],2*o.h[2],-.5,o.col,o.grid,o.mir); else add(G.tor,o.c,o.q,o.s,o.s,o.s,0,o.col,o.grid,o.mir); }
    for(const b of balls) add(G.ball,b.p,b.q,2*b.r,2*b.r,2*b.r,-.5,b.col,Math.max(b.r*1.6,.5));
    if(pill){ const s=Math.sin(Y.yaw), c=Math.cos(Y.yaw), Q=Y.Q||(Y.Q=[0,0,0,1]); Q[1]=Math.sin(Y.yaw*.5); Q[3]=Math.cos(Y.yaw*.5); add(G.cap,Y.pos,Q,1,1,1,0,[1,.48,.1,-1],.4);
      if(!depth) add(G.box,[Y.pos[0]-s*(GP_R-.02),Y.pos[1]+.22,Y.pos[2]-c*(GP_R-.02)],Q,.4,.16,.1,-.5,[.05,.06,.08,-1],9); }   /* a dark visor shows which way the pill faces */
    const pr=depth?this.G.p.objD:this.G.p.obj; geUse(pr,U);
    if(!depth){ const on=!!(this.G.matT&&this.G.matT2); if(on){ gl.activeTexture(gl.TEXTURE14); gl.bindTexture(gl.TEXTURE_2D_ARRAY,this.G.matT); gl.uniform1i(pr.u.uMat,14); gl.activeTexture(gl.TEXTURE13); gl.bindTexture(gl.TEXTURE_2D_ARRAY,this.G.matT2); gl.uniform1i(pr.u.uMat2,13); gl.activeTexture(gl.TEXTURE0); } gl.uniform1f(pr.u.uTexOn,on?1:0); FXR.refl.bindCube(pr,'uSkyCube',this.G.sky.tex,12); gl.activeTexture(gl.TEXTURE0); }
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); let calls=0;
    for(const k in G){ const m=G[k]; if(!m.n) continue; gl.bindBuffer(gl.ARRAY_BUFFER,m.ib); gl.bufferSubData(gl.ARRAY_BUFFER,0,m.ia,0,m.n*20); gl.bindVertexArray(m.vao); gl.drawElementsInstanced(gl.TRIANGLES,m.count,m.type,0,m.n); calls++; }
    gl.bindVertexArray(quadVAO); if(!depth){ O.drawn=n; O.calls=calls; O.inst=n+balls.length+(pill?2:0); } }
}
Predator.forward('entities',{"objSdf": "objSdf", "objBuild": "objBuild", "objUpdate": "objUpdate", "objDraw": "objDraw"});   /* the engine's old method names, usable from load (see Predator.forward) */

/* Predator Engine · camera · from new_effects67.js (split by system in v99) */
/* camera modes and the free-flight camera (v131): a part of the camera system; its own state (fly, _n3) lives in the system, everything else is reached through the engine (this.G) */
Predator.part("camera",{fields:["fly", "_n3"],methods:{
  /* camera modes: 0 orbit, 1 pill from behind, 2 through the pill's eyes, 3 free flight. A double tap steps to the next one. */
  playCycle(P){ P.camMode=GE_CAM[(Math.max(0,GE_CAM.indexOf(P.camMode))+1)%GE_CAM.length]; this.G.playSync(P); if(typeof refresh==='function'){ refresh(['camMode']); save(); } },
  playToggle(P){ P.camMode=P.camMode===GE_CAM[0]?GE_CAM[1]:GE_CAM[0]; this.G.playSync(P); if(typeof refresh==='function'){ refresh(['camMode']); save(); } },
  /* Free flight, as in Cloud Lab 3D (after Cloud Surfing): always moving forward, a drag or the stick steers, pitch climbs and dives, the view banks into a turn.
     It starts from wherever the camera was looking. Speeds are in this world's metres, so the island is about half a minute across at the starting speed. */
  flyStart(){ const e=this.G.eye||[0,80,this.G.S*.6], f=this.G.cam?this.G.cam.f:[0,-.2,-1], g=Math.max(this.G.hAt(e[0],e[2]),this.G.baseWater?0:-1e9)+3, o=this.fly;
    const low=e[1]<g+8;   /* leaving the pill: take off from just above the grass, nose a little up */
    this.fly={x:e[0],y:low?g+8:e[1],z:e[2],yaw:Math.atan2(f[0],f[2]),pitch:low?Math.max(.12,Math.asin(clamp(f[1],-1,1))):clamp(Math.asin(clamp(f[1],-1,1)),-1.2,1.2),roll:0,yawV:0,pitchV:0,speed:o?Math.min(o.speed,60):30}; },
  flyStep(dt,P){ const F=this.fly, Y=this.G.ply, K=Y.keys; if(!F) return; dt=Math.min(dt,.05);
    const kx=(K.has('KeyD')||K.has('ArrowRight')?1:0)-(K.has('KeyA')||K.has('ArrowLeft')?1:0)+Y.stick[0], ky=(K.has('ArrowUp')?1:0)-(K.has('ArrowDown')?1:0)+Y.stick[1]; F.yawV-=kx*dt*2.4; F.pitchV+=ky*dt*1.6;
    const thr=(Y.fast||K.has('KeyW')?1:0)-(Y.slow||K.has('KeyS')?1:0); if(thr) F.speed=clamp((F.speed+4)*Math.exp(thr*dt*1.2)-4,0,400);
    F.yaw+=F.yawV*dt; F.pitch=clamp(F.pitch+F.pitchV*dt,-1.45,1.45); F.roll+=((-F.yawV*.42)-F.roll)*Math.min(1,dt*2.5); const damp=Math.exp(-dt*3.2); F.yawV*=damp; F.pitchV*=damp;
    const cp=Math.cos(F.pitch), lim=this.G.S*12; F.x=clamp(F.x+Math.sin(F.yaw)*cp*F.speed*dt,-lim,lim); F.y+=Math.sin(F.pitch)*F.speed*dt; F.z=clamp(F.z+Math.cos(F.yaw)*cp*F.speed*dt,-lim,lim);
    /* a floating camera (the waterline view): it rides the water at a set height above it, as the sea demo's waterline view does, until it is flown away */
    if(F.float!=null){ if(F.speed>.5||Math.abs(ky)>.2) F.float=null; else { const lv=this.G.waterAt(F.x,F.z); if(lv>-1e6){ const snap=!!this.G.cap||(typeof FXHost!=='undefined'&&FXHost.held&&FXHost.held()); F.y=snap?lv+F.float:F.y+(lv+F.float-F.y)*(1-Math.exp(-dt*12)); } } }   /* a repeatable shot sits exactly at the float height (the eased height would depend on when earlier sea reads came back) */
    const g=P.flyDive!==false?this.G.hAt(F.x,F.z)+1.5:Math.max(this.G.hAt(F.x,F.z),this.G.waterAt(F.x,F.z),this.G.baseWater?0:-1e9)+2; if(F.y<g){ F.y=g; if(F.pitch<0) F.pitch*=Math.exp(-dt*5); }   /* skims the ground and the sea instead of passing through */
    F.y=Math.min(F.y,P.planet?P.planetR*3000:9000); },
  /* in player mode the rest of the engine sees a short camera distance, so detail levels, depth range and mesh density follow the pill, not the orbit sliders */
  playView(P){ const Y=this.G.ply; if(!Y||!(Y.on||Y.fly)) return P; const Q=Object.create(P);
    if(Y.fly&&this.fly){ const F=this.fly, agl=F.y-Math.max(this.G.hAt(F.x,F.z),this.G.baseWater?0:-1e9); Q.camDist=clamp(agl*1.3+4,6,1e6); Q.pitch=clamp(-F.pitch*57.3,4,80); Q.tx=F.x; Q.tz=F.z; return Q; } Q.camDist=Y.fp?3:Y.camD+1; Q.pitch=Y.fp?clamp(-Y.fpPitch*57.3,4,80):clamp(Y.pitch*57.3,4,80); Q.tx=Y.pos[0]; Q.tz=Y.pos[2]; return Q; },
  playCam(P,eye,ta){ const Y=this.G.ply; this.G.camUp=null; if(Y&&Y.fly&&this.fly){ const F=this.fly, cp=Math.cos(F.pitch), f=[Math.sin(F.yaw)*cp,Math.sin(F.pitch),Math.cos(F.yaw)*cp], rl=Math.hypot(f[0],f[2])||1e-6, r=[-f[2]/rl,0,f[0]/rl], u=[r[1]*f[2]-r[2]*f[1],r[2]*f[0]-r[0]*f[2],r[0]*f[1]-r[1]*f[0]], cb=Math.cos(F.roll), sb=Math.sin(F.roll);
      eye[0]=F.x; eye[1]=F.y; eye[2]=F.z; ta[0]=F.x+f[0]; ta[1]=F.y+f[1]; ta[2]=F.z+f[2]; this.G.camUp=[u[0]*cb+r[0]*sb,u[1]*cb+r[1]*sb,u[2]*cb+r[2]*sb]; return; }   /* the up direction leans into the turn */
    if(!Y||!Y.on) return; const p=Y.pos, fx=-Math.sin(Y.yaw), fz=-Math.cos(Y.yaw);
    if(Y.fp){ const ce=Math.cos(Y.fpPitch); eye[0]=p[0]+fx*.05; eye[1]=p[1]+GP_HALF+GP_R*.35; eye[2]=p[2]+fz*.05; ta[0]=eye[0]+fx*ce; ta[1]=eye[1]+Math.sin(Y.fpPitch); ta[2]=eye[2]+fz*ce; return; }
    const sp=Math.sin(Y.pitch), cp=Math.cos(Y.pitch), fy=p[1]+.55, N3=this._n3||(this._n3=[0,0,0]); let d=Y.camD; ta[0]=p[0]; ta[1]=fy; ta[2]=p[2];
    for(let it=0;it<10&&d>.8;it++){ const ex=p[0]-fx*d*cp, ey=fy+d*sp, ez=p[2]-fz*d*cp; let ok=ey>Math.max(this.G.hAt(ex,ez),Y.swim&&Y.depth>.3?-1e9:this.G.waterAt(ex,ez))+.3;   /* pull in until the camera clears the ground, the water (unless the pill has dived: then it follows it under) and any object */
      if(ok&&this.G.ob){ const O=this.G.ob, m=Spatial.box('object',[ex-.3,ey-.3,ez-.3],[ex+.3,ey+.3,ez+.3],O.ids); for(let q=0;q<m;q++) if(this.G.objSdf(O.list[O.ids[q]],ex,ey,ez,N3)<.3){ ok=false; break; } }
      if(ok) break; d*=.8; }
    eye[0]=p[0]-fx*d*cp; eye[1]=fy+d*sp; eye[2]=p[2]-fz*d*cp;
    if(Y.swim&&Y.depth>.3){ const w=this.G.waterAt(eye[0],eye[2]); if(p[1]+GP_HALF+GP_R<w-.25&&eye[1]>w-.45) eye[1]=Math.max(w-.45,this.G.hAt(eye[0],eye[2])+.3); } }
}});

/* Predator Engine · physics · from new_effects67.js (split by system in v99) */
Predator.part('physics',{fields:["_bb", "_bi", "_c3", "_f3", "_fl", "_n3", "_v3"],methods:{
  playCollide(pos,C){ const O=this.G.ob, N3=this._n3||(this._n3=[0,0,0]), Y=this.G.ply; Y.swim=false; this.G.trunkCollide(pos,C);
    for(let it=0;it<3;it++){ let any=false; for(let s=0;s<3;s++){ const oy=(s-1)*GP_HALF; let x=pos[0], y=pos[1]+oy, z=pos[2];
        let h=this.G.hAt(x,z), ws=this.G.waterAt(x,z); if(s===0&&ws-1.1>h){ const dp=Y.depth||0, st=dp>0?this.G.stillWaterAt(x,z):ws, gap=y-GP_R-(st+(ws-st)*Math.exp(-dp*.7)-1.1-dp); Y.swim=true;   /* deep water carries the pill chest-deep: it swims; diving lowers that level (and the waves fade with depth) */
          if(gap<0||(dp>0&&gap<.3&&Y.vel[1]<.5)){ pos[1]-=gap; if(gap<0) any=true; if(C) C.push({normal:{x:0,y:1,z:0},friction:.6,restitution:0}); } }   /* held to the level as it sinks while diving */
        else if(y-GP_R<h+.05){ this.G.nAt(x,z,N3); const pen=GP_R-(y-h)*N3[1]; if(pen>0){ pos[0]+=N3[0]*pen; pos[1]+=N3[1]*pen; pos[2]+=N3[2]*pen; any=true; if(C) C.push({normal:{x:N3[0],y:N3[1],z:N3[2]},friction:this.G.gripAt(x,z),restitution:0}); } }
        if(O&&O.list.length){ x=pos[0]; y=pos[1]+oy; z=pos[2]; const m=Spatial.box('object',[x-GP_R,y-GP_R,z-GP_R],[x+GP_R,y+GP_R,z+GP_R],O.ids);
          for(let q=0;q<m;q++){ const o=O.list[O.ids[q]], d=this.G.objSdf(o,pos[0],pos[1]+oy,pos[2],N3)-GP_R; if(d<0){ pos[0]-=N3[0]*d; pos[1]-=N3[1]*d; pos[2]-=N3[2]*d; any=true;
              if(C){ const rx=pos[0]-o.c[0], rz=pos[2]-o.c[2]; C.push({normal:{x:N3[0],y:N3[1],z:N3[2]},friction:o.mu,restitution:o.e,surfaceVelocity:{x:o.w*rz,y:o.vb,z:-o.w*rx}}); } } } } }
      if(!any) break; } },
  /* a shot leaves the pill along the view; the twenty-first shot replaces the oldest */
  playShoot(P){ const Y=this.G.playInit(), el=Y.fp?Y.fpPitch:clamp(.42-Y.pitch*.75,-.5,.75), ce=Math.cos(el), dx=-Math.sin(Y.yaw)*ce, dy=Math.sin(el), dz=-Math.cos(Y.yaw)*ce, r=P.shotSize, m=RP.massOf(300,RP.sphereVolume(r)), o=GP_R+r+.25;
    const b={p:[Y.pos[0]+dx*o,Y.pos[1]+.3+dy*o,Y.pos[2]+dz*o],v:[dx*P.shotSpeed+Y.vel[0]*.5,dy*P.shotSpeed+Math.max(0,Y.vel[1])*.5,dz*P.shotSpeed+Y.vel[2]*.5],w:[0,0,0],q:[0,0,0,1],R:new Float32Array([1,0,0,0,1,0,0,0,1]),r,m,col:GP_COL[Y.shots%GP_COL.length].concat(GP_MATS[Y.shots%GP_MATS.length]+.05),air:true};
    Y.shots++; this.G.balls.push(b); while(this.G.balls.length>GP_MAX) this.G.balls.shift(); this.G.events.emit('shot',{origin:b.p.slice(),dir:[dx,dy,dz],speed:P.shotSpeed,n:Y.shots}); },
  /* rigid spheres: gravity, air drag, buoyancy and water drag from physics-core; impulses with restitution and Coulomb friction against the ground, the objects, each other and the pill */
  ballsStep(P,dt){ const A=this.G.balls, n=A.length; if(!n) return; const O=this.G.ob, Y=this.G.ply, g={x:0,y:-P.gravity,z:0}, F=this._f3||(this._f3={x:0,y:0,z:0}), Cc=this._c3||(this._c3={x:0,y:0,z:0}), Vv=this._v3||(this._v3={x:0,y:0,z:0}), N3=this._n3||(this._n3=[0,0,0]), fluid=this._fl||(this._fl={surfaceY:0,density:RP.RHO_WATER,linearDamping:1.4,dragCd:RP.CD.sphere}), STILL={mass:Infinity,v:{x:0,y:0,z:0}};
    const hit=(b,nx,ny,nz,e,mu,sv)=>{ const other=sv?{mass:Infinity,v:sv}:STILL, rv=(b.v[0]-(sv?sv.x:0))*nx+(b.v[1]-(sv?sv.y:0))*ny+(b.v[2]-(sv?sv.z:0))*nz, res=RP.resolveContact({mass:b.m,v:{x:b.v[0],y:b.v[1],z:b.v[2]}},other,{x:-nx,y:-ny,z:-nz},rv>-1.2?0:e,mu); b.v[0]=res.va.x; b.v[1]=res.va.y; b.v[2]=res.va.z;
      if(rv<-2.5){ const t=this.G.time||0; if(!(b.lastHit>t-.12)){ b.lastHit=t; this.G.events.emit('impact',{at:b.p.slice(),speed:+(-rv).toFixed(1),moving:!!sv}); } } };   /* sounds (sound/pe_sound_world.js) and effects follow it */
    for(let i=n-1;i>=0;i--){ const b=A[i], p=b.p, v=b.v, r=b.r; let gx=0, gy=0, gz=0;
      /* forces */
      RP.quadraticDragInto(F,{x:v[0],y:v[1],z:v[2]},RP.RHO_AIR,RP.CD.sphere,Math.PI*r*r); let ax=F.x/b.m, ay=F.y/b.m-P.gravity, az=F.z/b.m;
      const ws=this.G.waterAt(p[0],p[2]); if(ws>p[1]-r){ fluid.surfaceY=ws; Cc.x=p[0]; Cc.y=p[1]; Cc.z=p[2]; Vv.x=v[0]; Vv.y=v[1]; Vv.z=v[2]; RP.fluidForceOnSphereInto(F,Cc,Vv,r,b.m,fluid,g); ax+=F.x/b.m; ay+=F.y/b.m; az+=F.z/b.m; }
      v[0]+=ax*dt; v[1]+=ay*dt; v[2]+=az*dt; const sp=Math.hypot(v[0],v[1],v[2]), cap=r*.9/dt; if(sp>cap){ const k=cap/sp; v[0]*=k; v[1]*=k; v[2]*=k; }   /* never more than a radius a step, so nothing is tunnelled */
      p[0]+=v[0]*dt; p[1]+=v[1]*dt; p[2]+=v[2]*dt;
      /* ground */
      const h=this.G.hAt(p[0],p[2]); if(p[1]-r<h+.02){ this.G.nAt(p[0],p[2],N3); const pen=r-(p[1]-h)*N3[1]; if(pen>0){ p[0]+=N3[0]*pen; p[1]+=N3[1]*pen; p[2]+=N3[2]*pen; const id=this.G.ID[this.G.cellAt(p[0],p[2])]; hit(b,N3[0],N3[1],N3[2],P.shotBounce*(id===0||id===1||id===24||id===5?.35:1),id===15?.03:.6); gx=N3[0]; gy=N3[1]; gz=N3[2]; } }
      /* trees: a trunk bounces the ball; the leafy crown and bushes take its speed */
      this.G.colNear(p[0],p[2],(t,x,z,rr,th)=>{ const gy=this.G.hAt(x,z); if(p[1]<gy-r||p[1]>gy+th) return; const dx=p[0]-x, dz=p[2]-z, d=Math.hypot(dx,dz);
        if(t===0){ if(p[1]<gy+th*.45){ const R=rr+r; if(d<R&&d>1e-4){ const nx=dx/d, nz=dz/d; p[0]=x+nx*R; p[2]=z+nz*R; hit(b,nx,0,nz,P.shotBounce*.6,.5); } } else if(d<th*.32){ v[0]*=.92; v[1]*=.95; v[2]*=.92; } }
        else if(d<rr+r){ v[0]*=.9; v[1]*=.93; v[2]*=.9; } });
      /* floating objects, found through their tree */
      if(O&&O.list.length){ const m=Spatial.box('object',[p[0]-r,p[1]-r,p[2]-r],[p[0]+r,p[1]+r,p[2]+r],O.ids); for(let q=0;q<m;q++){ const o=O.list[O.ids[q]], d=this.G.objSdf(o,p[0],p[1],p[2],N3)-r; if(d<0){ p[0]-=N3[0]*d; p[1]-=N3[1]*d; p[2]-=N3[2]*d;
            const rx=p[0]-o.c[0], rz=p[2]-o.c[2]; hit(b,N3[0],N3[1],N3[2],Math.max(P.shotBounce,o.e),o.mu,{x:o.w*rz,y:o.vb,z:-o.w*rx}); if(N3[1]>.5){ gx=N3[0]; gy=N3[1]; gz=N3[2]; } } } }
      /* the pill kicks shots out of its way */
      if(Y&&Y.on){ const cy=clamp(p[1],Y.pos[1]-GP_HALF,Y.pos[1]+GP_HALF), dx=p[0]-Y.pos[0], dy=p[1]-cy, dz=p[2]-Y.pos[2], l=Math.hypot(dx,dy,dz), d=l-r-GP_R; if(d<0&&l>1e-6){ const nx=dx/l, ny=dy/l, nz=dz/l; p[0]-=nx*d; p[1]-=ny*d; p[2]-=nz*d; hit(b,nx,ny,nz,.3,.4,{x:Y.vel[0],y:Y.vel[1],z:Y.vel[2]}); } }
      /* rolling: on a surface the spin follows the slide-free rule, and rolling resistance slows it */
      if(gy>0){ const k=Math.exp(-.35*dt); v[0]*=k; v[2]*=k; const w=RP.rollingAngularVelocity({x:v[0],y:v[1],z:v[2]},r,{x:gx,y:gy,z:gz}); b.w[0]=w.x; b.w[1]=w.y; b.w[2]=w.z; }
      const q=b.q, wx=b.w[0]*dt*.5, wy=b.w[1]*dt*.5, wz=b.w[2]*dt*.5, qx=q[0]+wx*q[3]+wy*q[2]-wz*q[1], qy=q[1]+wy*q[3]+wz*q[0]-wx*q[2], qz=q[2]+wz*q[3]+wx*q[1]-wy*q[0], qw=q[3]-wx*q[0]-wy*q[1]-wz*q[2], ql=Math.hypot(qx,qy,qz,qw)||1; q[0]=qx/ql; q[1]=qy/ql; q[2]=qz/ql; q[3]=qw/ql;
      if(p[1]<-150||Math.abs(p[0])>this.G.S*2||Math.abs(p[2])>this.G.S*2) A.splice(i,1); }
    /* shot against shot: pairs come from a small tree rebuilt each step */
    const m=A.length; if(m||Spatial.layer('shot').n){ const B=this._bb&&this._bb.length>=m*6?this._bb:(this._bb=new Float32Array(GP_MAX*6)), ids=this._bi||(this._bi=new Int32Array(GP_MAX+2)); for(let i=0;i<m;i++){ const b=A[i]; B[i*6]=b.p[0]-b.r; B[i*6+1]=b.p[1]-b.r; B[i*6+2]=b.p[2]-b.r; B[i*6+3]=b.p[0]+b.r; B[i*6+4]=b.p[1]+b.r; B[i*6+5]=b.p[2]+b.r; }
      Spatial.set('shot',B,m,A);   /* the moving layer of the spatial index: anything may ask what shots are near */
      if(m>1) for(let i=0;i<m;i++){ const a=A[i], k=Spatial.box('shot',[B[i*6],B[i*6+1],B[i*6+2]],[B[i*6+3],B[i*6+4],B[i*6+5]],ids); for(let q=0;q<k;q++){ const j=ids[q]; if(j<=i) continue; const b=A[j], dx=b.p[0]-a.p[0], dy=b.p[1]-a.p[1], dz=b.p[2]-a.p[2], l=Math.hypot(dx,dy,dz), d=l-a.r-b.r; if(d>=0||l<1e-6) continue;
            const nx=dx/l, ny=dy/l, nz=dz/l, ka=b.m/(a.m+b.m), kb=1-ka; a.p[0]+=nx*d*ka; a.p[1]+=ny*d*ka; a.p[2]+=nz*d*ka; b.p[0]-=nx*d*kb; b.p[1]-=ny*d*kb; b.p[2]-=nz*d*kb;
            const res=RP.resolveContact({mass:a.m,v:{x:a.v[0],y:a.v[1],z:a.v[2]}},{mass:b.m,v:{x:b.v[0],y:b.v[1],z:b.v[2]}},{x:nx,y:ny,z:nz},P.shotBounce,.4); a.v[0]=res.va.x; a.v[1]=res.va.y; a.v[2]=res.va.z; b.v[0]=res.vb.x; b.v[1]=res.vb.y; b.v[2]=res.vb.z; } } }
    for(const b of A){ const q=b.q, x=q[0], y=q[1], z=q[2], w=q[3], R=b.R; R[0]=1-2*(y*y+z*z); R[1]=2*(x*y-z*w); R[2]=2*(x*z+y*w); R[3]=2*(x*y+z*w); R[4]=1-2*(x*x+z*z); R[5]=2*(y*z-x*w); R[6]=2*(x*z-y*w); R[7]=2*(y*z+x*w); R[8]=1-2*(x*x+y*y); } }
}});

/* Predator Engine · gui · from new_effects67.js (split by system in v99) */
/* the player overlay (v132): a part of the gui system; its own state (_uiT) lives in the system, everything else is reached through the engine (this.G) */
Predator.part('gui',{fields:["_uiT"],methods:{
  /* ---------- controls on screen ---------- */
  playUI(on){ const old=document.getElementById('gePlayUI'); if(old) old.remove(); if(this._uiT){ clearInterval(this._uiT); this._uiT=0; } const Y=this.G.ply, fly=on==='fly'; Y.stick=[0,0]; Y.jump=Y.fire=Y.fast=Y.slow=false; if(!on) return;
    const root=document.createElement('div'); root.id='gePlayUI'; root.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:30;font:600 13px system-ui,-apple-system,sans-serif;color:#fff;user-select:none;-webkit-user-select:none';
    const mk=(css,label)=>{ const d=document.createElement('div'); d.style.cssText='position:absolute;pointer-events:auto;touch-action:none;display:flex;align-items:center;justify-content:center;border-radius:999px;background:rgba(18,20,26,.5);border:1px solid rgba(255,255,255,.22);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);'+css; if(label) d.textContent=label; root.appendChild(d); return d; };
    const pad=mk('left:22px;bottom:118px;width:124px;height:124px;'), nub=document.createElement('div'); nub.style.cssText='width:52px;height:52px;border-radius:50%;background:rgba(255,255,255,.3);border:1px solid rgba(255,255,255,.5);pointer-events:none'; pad.appendChild(nub);
    let pid=null; const move=e=>{ const r=pad.getBoundingClientRect(), dx=e.clientX-(r.left+r.width/2), dy=e.clientY-(r.top+r.height/2), l=Math.hypot(dx,dy), k=l>44?44/l:1; nub.style.transform=`translate(${dx*k}px,${dy*k}px)`; Y.stick=[dx*k/44,-dy*k/44]; }, end=e=>{ if(e.pointerId!==pid) return; pid=null; nub.style.transform=''; Y.stick=[0,0]; };
    pad.addEventListener('pointerdown',e=>{ pid=e.pointerId; try{ pad.setPointerCapture(pid); }catch(_){ } move(e); e.preventDefault(); }); pad.addEventListener('pointermove',e=>{ if(e.pointerId===pid) move(e); }); pad.addEventListener('pointerup',end); pad.addEventListener('pointercancel',end);
    const hold=(el,set)=>{ const dn=e=>{ set(true); el.style.background='rgba(255,122,26,.75)'; try{ el.setPointerCapture(e.pointerId); }catch(_){ } e.preventDefault(); }, up=()=>{ set(false); el.style.background='rgba(18,20,26,.5)'; }; el.addEventListener('pointerdown',dn); el.addEventListener('pointerup',up); el.addEventListener('pointercancel',up); };
    if(fly){ hold(mk('right:22px;bottom:200px;width:72px;height:72px;border-color:rgba(255,122,26,.9);','Faster'),v=>{ Y.fast=v; }); hold(mk('right:22px;bottom:118px;width:72px;height:72px;','Slower'),v=>{ Y.slow=v; }); } else {
    hold(mk('right:22px;bottom:118px;width:78px;height:78px;border-color:rgba(255,122,26,.9);','Shoot'),v=>{ Y.fire=v; });
    hold(mk('right:112px;bottom:112px;width:62px;height:62px;','Jump'),v=>{ Y.jump=v; });
    const run=mk('right:34px;bottom:208px;width:62px;height:62px;','Run'); run.addEventListener('pointerdown',e=>{ Y.run=!Y.run; run.style.background=Y.run?'rgba(255,122,26,.75)':'rgba(18,20,26,.5)'; e.preventDefault(); }); if(Y.run) run.style.background='rgba(255,122,26,.75)';
    const lb=mk('right:118px;bottom:190px;width:56px;height:56px;',GameEngine.spotLabel(state.game_engine.fx)); GameEngine.spotBtn=lb; lb.addEventListener('pointerdown',e=>{ e.preventDefault(); GameEngine.spotNext(state.game_engine.fx); }); }   /* the spot light: Off, Torch, Beam, Gobo */
    const exit=mk('left:50%;top:58px;transform:translateX(-50%);padding:7px 14px;','Orbit camera'); exit.addEventListener('pointerdown',e=>{ e.preventDefault(); this.G.playToggle(state.game_engine.fx); });
    const tip=mk('left:50%;bottom:74px;transform:translateX(-50%);padding:5px 12px;border:none;background:rgba(18,20,26,.35);font-weight:500;font-size:11.5px;white-space:nowrap;pointer-events:none;',fly?'Drag or stick to steer · pinch for speed · double-tap: next mode':'Drag to look · stick to move · double-tap: next mode'); setTimeout(()=>tip.remove(),6000);
    document.body.appendChild(root); this._uiT=setInterval(()=>{ if(typeof cur==='undefined'||cur!==GameEngine){ Y.on=false; Y.fly=false; Y.ui=''; this.G.camUp=null; this.G.playUI(false); } },600);
    if(!window.__geKeys){ window.__geKeys=1; const ok=e=>typeof cur!=='undefined'&&cur===GameEngine&&GameEngine.ply&&(GameEngine.ply.on||GameEngine.ply.fly)&&!/INPUT|SELECT|TEXTAREA/.test((e.target||{}).tagName||'');
      window.addEventListener('keydown',e=>{ if(!ok(e)) return; if(e.code==='Escape'){ GameEngine.playToggle(state.game_engine.fx); return; } if(e.code==='KeyL'){ GameEngine.spotNext(state.game_engine.fx); return; } GameEngine.ply.keys.add(e.code); if(e.code==='Space'||e.code.startsWith('Arrow')) e.preventDefault(); });
      window.addEventListener('keyup',e=>{ if(GameEngine.ply) GameEngine.ply.keys.delete(e.code); }); window.addEventListener('blur',()=>{ if(GameEngine.ply) GameEngine.ply.keys.clear(); }); } }
}});

/* Predator Engine · player · from new_effects67.js (split by system in v99) */
/* hooks into the engine: the play layer rides on its update, input, world generation and read-out */
/* Which controls show: a control that cannot do anything in the current mode is hidden (road settings without a road tool, brush settings with a camera tool, and so on).
   Rules are by setting name; the panel is re-checked when one of the settings they read changes or the panel is rebuilt. */
const GE_WHEN={ wxMode:P=>P.weather!=='Off', wxDensity:P=>P.weather!=='Off', wxWind:P=>P.weather!=='Off', wxDir:P=>P.weather!=='Off', wxHaze:P=>P.weather!=='Off', shaftI:P=>P.shafts!==GE_SHAFTS[0], shaftG:P=>P.shafts!==GE_SHAFTS[0], shaftSteps:P=>P.shafts===GE_SHAFTS[2], shaftDist:P=>P.shafts===GE_SHAFTS[2],
  spotPower:P=>P.spot!==GE_SPOTS[0], spotAngle:P=>P.spot!==GE_SPOTS[0], spotFog:P=>GE_SPOTS.indexOf(P.spot)>1, spotDust:P=>GE_SPOTS.indexOf(P.spot)>1, spotRange:P=>GE_SPOTS.indexOf(P.spot)>1, gobo:P=>P.spot===GE_SPOTS[3], goboSpin:P=>P.spot===GE_SPOTS[3],
  atmRayleigh:P=>P.sky===GE_SKY[2], atmMie:P=>P.sky===GE_SKY[2], atmMieG:P=>P.sky===GE_SKY[2], atmSun:P=>P.sky===GE_SKY[2], brushR:P=>GE_TOOLS.indexOf(P.tool)>1, brushS:P=>GE_TOOLS.indexOf(P.tool)>1, paintMat:P=>P.tool==='Paint material', roadType:P=>/road/i.test(P.tool), roadW:P=>/road/i.test(P.tool),
  ioMax:P=>P.ioMap===GE_IO[0], daySpeed:P=>!!P.dayRun, macroNear:P=>P.macroRes!=='Off', rootSize:P=>!!P.roots, talus:P=>P.thermal>0&&P.erosion>0, thermal:P=>P.erosion>0, reliefRes:P=>P.erosion>0,
  cloudQ:P=>P.sky===GE_SKY[0], cloudMarch:P=>P.sky===GE_SKY[0], cloudRise:P=>P.sky===GE_SKY[0], oceanDepth:P=>!!P.baseWater };
const GE_WHEN_GROUP={ 'Player & physics':P=>P.camMode!==GE_CAM[0] };
/* Each rule is written into its setting's schema entry as `when`, so the schema is the one place that says what a control is and when it shows.
   A new control can carry `when:P=>...` directly in the schema; this table only exists because the older entries are short arrays. */
for(const g in GameEngine.schema) for(const k in GameEngine.schema[g]) if(GE_WHEN[k]){ const d=GameEngine.schema[g][k]; GameEngine.schema[g][k]=Array.isArray(d)?{v:d[0],min:d[1],max:d[2],step:d[3],label:d[4],when:GE_WHEN[k]}:{...d,when:GE_WHEN[k]}; }
/* Predator Engine · gui · from new_effects67.js (split by system in v99) */
GameEngine.panelSync=function(P){ if(typeof panel==='undefined'||!panel) return; const first=panel.querySelector('.row'); if(!first) return;
  const sig=['tool','ioMap','dayRun','macroRes','roots','thermal','erosion','sky','baseWater','camMode'].map(k=>P[k]).join('|'); if(first.dataset.ge===sig) return; first.dataset.ge=sig;
  const L=this._lab||(this._lab=Object.fromEntries(Object.entries(this.defs).map(([k,d])=>[d.label||k,k])));
  for(const row of panel.querySelectorAll('.row')){ const lab=row.querySelector('label'), d=lab&&this.defs[L[lab.textContent]], w=d&&d.when; if(w) row.style.display=w(P)?'':'none'; }
  for(const d of panel.querySelectorAll('details')){ const sm=d.querySelector('summary'), w=sm&&GE_WHEN_GROUP[sm.textContent]; if(w) d.style.display=w(P)?'':'none'; } };
/* Predator Engine · player · from new_effects67.js (split by system in v99) */
/* Budget: what a frame costs, counted at the source. Every draw call the engine makes is counted with its triangles (copies included); texture memory is summed from the textures it owns.
   Shown in the read-out and exposed as GameEngine.budget for the test script. A feature states these three numbers before it ships. */
GameEngine.countOn=function(){ if(gl.__ge) return; const K=gl.__ge={c:0,t:0}; for(const n of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){ const f=gl[n];
    gl[n]=function(m,a,b,c,d){ K.c++; K.t+=Math.floor((n[4]==='A'?b:a)/3)*(n==='drawArraysInstanced'?c:n==='drawElementsInstanced'?d:1); return f.apply(gl,arguments); }; } };
GameEngine.texMB=function(P){ const mip=1.333, r=+P.texRes||256, m=this.mac?this.mac.res:0, n=+P.reliefRes||1024; let b=(this.tx&&this.tx.comp?1.25:2)*GE_NL*r*r*4*mip+m*m*4*mip+(this.relInfo?n*n*(16+4)*mip:0)+2048*2048*4+512*512*4*mip+5*GE_N*GE_N*16;
  if(this.g) b+=(this.g.w||this.ow||0)*(this.g.h||this.oh||0)*4*3; return Math.round(b/1048576); };
{ const G=GameEngine, ptr=G.pointer, ptrUp=G.pointerUp, gen=G.generate, cmp=G.composeT, bake=G.bake, sct=G.scatter, hud=G.hud, tst=G.texStep, shm=G.shoreMap, rlb=G.reliefBake;
  G.texStep=function(P){ const r=tst.call(this,P); if(r){ this.macDirty=true; this.texBusyT=this.time; } return r; };
  G.shoreMap=function(P){ shm.call(this,P); this.macDirty=true; };
  G.reliefBake=function(P){ rlb.call(this,P); this.macDirty=true; };
  /* the frame's draw-call and triangle count: two small passes round the others */
  G.statsBegin=function(X){ this.countOn(); const K=gl.__ge; K.c=0; K.t=0; }; G.statsEnd=function(X){ const K=gl.__ge; this.budget={calls:K.c,tris:K.t,texMB:this.texMB(X.P0)}; };
  Predator.pass({fn:'statsBegin',sys:'renderer',label:null,reads:'',makes:'',at:0}); Predator.pass({fn:'statsEnd',sys:'renderer',label:null,reads:'P0',makes:'',at:1000});
  Predator.keep('camera',['ot']); Predator.keep('physics',['ptime']);
  Predator.freshIf('physics',function(){ this.ptime=this.time; if(this.ply) this.ply.acc=0; });   /* the physics clock (moving objects, the player, shots) starts on a whole step */
  Predator.freshIf('sky',function(){ this.shSig=null; this.csWarm=false; this.csR=null; if(typeof CloudSurf!=='undefined') CloudSurf.frame=0; });   /* clouds: no history, the same noise sequence; their shadow map again */
  Predator.step('player','player, physics, moving objects, fly camera',function(dt,t,P){ this.playUpdate(dt,P); },100);
  Predator.step('gui','panel sync',function(dt,t,P){ const now=performance.now(); if(now-(this._psT||0)>350){ this._psT=now; this.panelSync(P); } },110);
  G.generate=function(P){ if(this.mac) this.mac.ok=false; gen.call(this,P); this.genN=(this.genN||0)+1; this.balls=[]; this.macDirty=true; };
  G.composeT=function(P){ cmp.call(this,P); this.bkDirty=true; this.macDirty=true; };
  G.bake=function(why){ bake.call(this,why); this.bkDirty=true; this.macDirty=true; };
  G.scatter=function(P){ sct.call(this,P); this.bkDirty=true; };
  G.pointer=function(e,P){ const Y=this.playInit(); this.ptrDown=true; this.ptrT=this.time; if(e.first) Y.tap={t:performance.now(),moved:0}; else if(Y.tap) Y.tap.moved+=Math.abs(e.dx)+Math.abs(e.dy);
    if(Y.fly&&this.fly){ if(!e.first){ this.fly.yawV-=e.dx*7; this.fly.pitchV+=e.dy*7; } return; }   /* a drag steers: right turns right, up climbs */
    if(Y.on){ if(!e.first){ Y.yaw-=e.dx*3.4; if(Y.fp) Y.fpPitch=clamp(Y.fpPitch+e.dy*2.4,-1.35,1.35); else Y.pitch=clamp(Y.pitch-e.dy*2.4,.05,1.3); } return; }
    return ptr.call(this,e,P); };
  /* a double tap on the view (two short taps, no drag) swaps orbit camera and player; in orbit it only counts with a camera tool selected, so sculpting is never interrupted */
  G.pointerUp=function(e,P){ this.ptrDown=false; const Y=this.playInit(), now=performance.now(), tp=Y.tap; Y.tap=null; let dbl=false; P=P||state.game_engine.fx;
    if(tp&&tp.moved<.02&&now-tp.t<330){ if(now-(Y.lastTap||-1e9)<430){ dbl=true; Y.lastTap=-1e9; } else Y.lastTap=now; }
    if(dbl&&(Y.on||Y.fly||GE_TOOLS.indexOf(P.tool)<=1)){ this.draft=null; this.playCycle(P); return; }
    if(Y.on||Y.fly) return; return ptrUp.call(this,e,P); };
  G.hud=function(){ let s=hud.call(this); const K=this.bk, Y=this.ply, P=typeof state!=='undefined'&&state.game_engine?state.game_engine.fx:null; if(!K||!P||!P.playHud) return s;
    s+=` || buckets ${K.nVis}/256 in view (${K.tests} plane tests, ${K.draws} grid draws), water in ${K.nWet} · ${this.ob?(this.ob.drawn||0)+'/'+this.ob.list.length:0} objects in view (${this.ob?this.ob.inst||0:0} copies in ${this.ob?this.ob.calls||0:0} calls), ${this.balls?this.balls.length:0}/${GP_MAX} shots`;
    if(this.orb&&P.orbFx&&P.orbFx!==GE_ORBFX_OFF) s+=` \u00b7 effect object: ${P.orbFx}`;
    if(this.planetInfo) s+=` \u00b7 ${this.planetInfo}`;
    if(this.budget) s+=` \u00b7 budget ${this.budget.calls} calls, ${Math.round(this.budget.tris/1000)}k triangles, about ${this.budget.texMB} MB of textures`;
    if(this.mac&&this.mac.ok) s+=` · ground baked ${this.mac.res}² (${this.macN||0}x), used beyond ${P.macroNear} m`;
    if(this.relInfo) s+=` · ${this.relInfo}`;
    if(Y&&Y.fly&&this.fly) s+=` · flying ${Math.round(this.fly.speed*3.6)} km/h, ${Math.round(this.fly.y-Math.max(this.hAt(this.fly.x,this.fly.z),this.baseWater?0:-1e9))} m up`;
    if(Y&&Y.on) s+=` · player ${Y.fp?'first':'third'} person ${Math.hypot(Y.vel[0],Y.vel[2]).toFixed(1)} m/s ${Y.swim?(Y.depth>.15?'diving '+Y.depth.toFixed(1)+' m':'swimming'):Y.ms.grounded?'on ground':'in air'}${this.prS&&this.prS.n?' \u00b7 footprints '+this.prS.n:''}`; return s; }; }
CREDITS[0][1].push(['Game Engine player and physics','The pill, its character motor and the physics maths (contact impulses, drag, buoyancy, rolling, materials) are physics-core from Roll Pit · Physics Lab by dstewart3919. Roll Pit runs them on Rapier; here they run on a small height-map and signed-distance solver.','https://github.com/dstewart3919/roll-pit','Game Engine']);
/* Predator Engine · physics · from new_effects67.js (split by system in v99) */
/* collisions with plants: a tree's trunk is a hard cylinder (about 3% of its height, at least 22 cm); a bush is a soft disc that only slows the player.
   Kept in a 4 m grid, built with the plants, so a step checks a handful of nearby stems. */
Predator.part('physics',{fields:["colCh"],methods:{
  /* Plants you can bump into are filed in the spatial index from the plant chunks (also after a cached load): layer 'trunk' (hard) and layer 'bush' (soft).
     One box per plant, as wide as its trunk or bush and as tall as the world: height is the caller's own test. Items are x, z, radius, height. */
  colBuild(){ const ch=this.G.veg&&this.G.veg.ch; if(!ch) return; let nt=0, nb=0; for(const a of ch) for(let q=0;q+9<a.length;q+=10){ const k=a[q+8]; if(k<2) nt++; else if(k<3) nb++; }
    const mk=n=>({B:new Float32Array(Math.max(1,n)*6),I:new Float32Array(Math.max(1,n)*4),n:0}), T=mk(nt), U=mk(nb);
    for(const a of ch) for(let q=0;q+9<a.length;q+=10){ const k=a[q+8]; if(k>=3) continue; const x=a[q], z=a[q+2], h=a[q+6], r=k<2?Math.max(.22,h*.03):Math.max(.45,h*.42), L=k<2?T:U, i=L.n++; L.B.set([x-r,-1e5,z-r,x+r,1e5,z+r],i*6); L.I.set([x,z,r,h],i*4); }
    Spatial.set('trunk',T.B,T.n,T.I); Spatial.set('bush',U.B,U.n,U.I); this.colCh=ch; },
  /* every trunk (type 0) and bush (type 1) within reach of x, z: f(type, x, z, radius, height) */
  colNear(x,z,f,reach=4){ if(this.G.veg&&this.G.veg.ch&&this.colCh!==this.G.veg.ch) this.G.colBuild(); if(!this.colCh) return; const mn=[x-reach,-1,z-reach], mx=[x+reach,1,z+reach];
    for(let t=0;t<2;t++){ const L=Spatial.layer(t?'bush':'trunk'); if(!L.n) continue; if(L.ids.length<L.n) L.ids=new Int32Array(L.n); const I=L.items, k=Spatial.box(L.name,mn,mx,L.ids); for(let q=0;q<k;q++){ const o=L.ids[q]*4; f(t,I[o],I[o+1],I[o+2],I[o+3]); } } },
  trunkCollide(p,C){ this.G.colNear(p[0],p[2],(t,x,z,r)=>{ if(t!==0) return; const dx=p[0]-x, dz=p[2]-z, d=Math.hypot(dx,dz), R=r+GP_R; if(d<R&&d>1e-4){ const nx=dx/d, nz=dz/d; p[0]=x+nx*R; p[2]=z+nz*R; if(C) C.push({normal:{x:nx,y:0,z:nz},friction:.3,restitution:0}); } }); },
  inBush(x,z){ let b=false; this.G.colNear(x,z,(t,bx,bz,r)=>{ if(t===1&&!b&&Math.hypot(x-bx,z-bz)<r+GP_R*.5) b=true; }); return b; }
}});


/* =====================================================================
   Predator Engine · vehicles. The Rig & Motion Lab cars (cv/cars/*.js: a deflated, base64 glTF; every vertex is bound rigidly to one joint) lap the
   world's first closed road, for the camera rigs (ge_cams.js) to film. No real physics, as in the Camera Systems Lab: the car rides the road's centre line
   at a speed worked out once from the road's bends (grip 11.5 m/s², braking 10, accelerating 6, top 56 m/s), flies where it crosses the kicker ramp on the
   longest straight (or where a crest drops away faster than gravity), spins out on request, and its body rolls, pitches and heaves on springs.
   Drawn by the engine's own renderer: one interleaved mesh in one call, the ten joints as a uniform array of matrices; the glass is a second call only in
   the cockpit view, where it turns see-through and the inside of the shell reads as a dark cabin. Lit like everything else (sun, cascaded shadows, sky
   cube reflections, fog); the carbon weave is the cars' own Parallax Texture Generator twill, laid on from three sides.
   Events: vehicle.jump, vehicle.land, vehicle.spin, vehicle.spinEnd, vehicle.lap (ge_events.js).
   Budget: 1 call (2 in the cockpit view) + 1 for the ramp, 1 per near shadow cascade (the two nearest); 132k triangles; 3.3 MB of vertices, 1.6 MB of
   indices, two 512² carbon textures (2.8 MB with mipmaps). Off (Car unticked and no car camera): nothing loads, nothing runs.
   ===================================================================== */

/* Predator Engine · the car: the cars, driving constants, maths helpers and its vertex shader (vehicles/car_data.js, split out of vehicles/ge_car.js in v137; the build joins the files in manifest order, so the code runs exactly as before) */
const GC_CARS=[{id:'supercar',name:'Silver supercar',src:'cv/cars/supercar.js',mb:2.2},{id:'hypercar',name:'Prototype hypercar',src:'cv/cars/hypercar.js',mb:2.3}];
GE_NOCACHE.uCabin=1; GE_NOCACHE.uGlassA=1;   /* set directly with gl.uniform* inside one draw */
const GC_G=9.81, GC_VTOP=56, GC_ALAT=11.5, GC_AACC=6, GC_ABRK=10, GC_RAMP=[10,1.6];   /* m/s², m/s; kicker length and lip height (m) */
const gcWrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const gcSpring=(x,v,t,w,z,dt)=>{ const a=-w*w*(x-t)-2*z*w*v; v+=a*dt; return [x+v*dt,v]; };
/* small column-major 4x4 helpers (rigid transforms only) */
const GM={ T:(x,y,z)=>new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,x,y,z,1]),
  Rx:a=>{ const c=Math.cos(a), s=Math.sin(a); return new Float32Array([1,0,0,0,0,c,s,0,0,-s,c,0,0,0,0,1]); },
  Ry:a=>{ const c=Math.cos(a), s=Math.sin(a); return new Float32Array([c,0,-s,0,0,1,0,0,s,0,c,0,0,0,0,1]); },
  Rz:a=>{ const c=Math.cos(a), s=Math.sin(a); return new Float32Array([c,s,0,0,-s,c,0,0,0,0,1,0,0,0,0,1]); },
  basis:(l,u,f,p)=>new Float32Array([l[0],l[1],l[2],0,u[0],u[1],u[2],0,f[0],f[1],f[2],0,p[0],p[1],p[2],1]),
  inv:m=>{ const r=new Float32Array(16); for(let i=0;i<3;i++) for(let j=0;j<3;j++) r[i*4+j]=m[j*4+i]; for(let i=0;i<3;i++) r[12+i]=-(r[i]*m[12]+r[4+i]*m[13]+r[8+i]*m[14]); r[15]=1; return r; },
  pt:(m,v)=>[m[0]*v[0]+m[4]*v[1]+m[8]*v[2]+m[12],m[1]*v[0]+m[5]*v[1]+m[9]*v[2]+m[13],m[2]*v[0]+m[6]*v[1]+m[10]*v[2]+m[14]],
  dir:(m,v)=>[m[0]*v[0]+m[4]*v[1]+m[8]*v[2],m[1]*v[0]+m[5]*v[1]+m[9]*v[2],m[2]*v[0]+m[6]*v[1]+m[10]*v[2]] };

const GEV_CAR_VS=`#version 300 es
  precision highp float; precision highp int; layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aC; layout(location=3) in vec4 aD; layout(location=4) in vec2 aJ;
  uniform mat4 uVP, uJ[11], uCarInv; uniform vec3 uJB[11]; ${GE_BEND} out vec3 vW,vN,vB,vBN,vCab; out vec4 vC,vD; flat out int vM;
  void main(){ int j=int(aJ.x+.5); mat4 M=uJ[j]; vec4 w=M*vec4(aP-uJB[j],1.); vW=w.xyz; vN=mat3(M)*aN; vB=aP; vBN=aN; vC=aC; vD=aD; vM=int(aJ.y+.5); vCab=(uCarInv*w).xyz;
    gl_Position=uVP*vec4(geBend(vW),1.); }`;


/* Predator Engine · the car: the system (loading, rig, driving, drawing) (vehicles/car_system.js, split out of vehicles/ge_car.js in v137; the build joins the files in manifest order, so the code runs exactly as before) */
class CarSystem extends PESystem { static key='vehicles'; static needs=[];
  constructor(){ super('vehicles',{label:'Vehicles',file:'vehicles/ge_car.js',groups:['Car and camera rigs']}); this.car=null; this.loading=null; this.msg=null; this.on=null; this.ramp=null; this.sim=null; this.vis=null; this.trk=null; this.trkSig=null; }
  isOn(P){ return !!(P.car||P.camMode===GE_CAM[4]); }
  /* the engine's old names go on working: they read and call through to this system */
  init(R){ this.R=R; this.G=R.engine; Predator.expose(this.G,this,{"car": "car", "carLoading": "loading", "carMsg": "msg", "carOn": "on", "carRamp": "ramp", "carSim": "sim", "carVis": "vis", "trk": "trk", "trkSig": "trkSig"},{"carLoad": "load", "carBuild": "build", "carFree": "free", "carAttribs": "attribs", "carMetrics": "metrics", "carTrack": "track", "carSpeeds": "speeds", "carKicker": "kicker", "tf": "tf", "tYaw": "tYaw", "rampAt": "rampAt", "rampMesh": "rampMesh", "carReset": "reset", "carSpin": "spin", "carStep": "stepSim", "carPlace": "place", "carMats": "mats", "carUpdate": "update", "vehDraw": "draw", "carHud": "hud"}); }
  /* ---------- loading: fetch the packed model, inflate it, split it by joint and material into one interleaved buffer ---------- */
  load(P){ const def=GC_CARS.find(c=>c.name===P.carModel)||GC_CARS[0]; if(this.car&&this.car.id===def.id) return; if(this.loading===def.id) return; this.loading=def.id; this.msg='Loading '+def.name+' ('+def.mb+' MB)';
    (async()=>{ try{ const buf=await Assets.packed(def.src);   /* the asset manager fetches and unpacks it (once) */ const C=await this.build(def,buf);
        if(this.loading!==def.id){ this.free(C); return; } if(this.car) this.free(this.car); this.car=C; this.loading=null; this.msg=''; this.sim=null; if(this.G.rigs) this.G.rigsRemount(); this.G.events.emit('asset.loaded',{id:'car.'+def.id}); }
      catch(e){ console.error('car',e); this.msg='Car model could not load ('+String(e.message||e).slice(0,60)+')'; this.loading=null; } })(); }
  free(C){ for(const k of ['vao','rvao']) if(C[k]) gl.deleteVertexArray(C[k]); for(const b of C.bufs||[]) gl.deleteBuffer(b); for(const t of [C.tA,C.tN]) if(t) gl.deleteTexture(t); }
  async build(def,buf){ const G=Models.glb(buf), J=G.json;   /* the model system's reader (models/pe_models.js), the same one the boat uses */
    const acc=i=>{ const r=G.acc(i); return {d:r.data,n:r.nc,count:r.count}; };
    /* joints: the node tree (root > body > flap, wiper; root > hubs > front wheels; root > rear wheels); their rest positions in car space */
    const sk=J.skins[0], par=new Array(J.nodes.length).fill(-1); J.nodes.forEach((n,i)=>(n.children||[]).forEach(c=>par[c]=i));
    const jn=sk.joints, jName=jn.map(i=>J.nodes[i].name), jT=jn.map(i=>J.nodes[i].translation||[0,0,0]), jPar=jn.map(i=>jn.indexOf(par[i]));
    const ibm=acc(sk.inverseBindMatrices).d, jB=jn.map((_,k)=>[-ibm[k*16+12],-ibm[k*16+13],-ibm[k*16+14]]);   /* rest positions (the bind has no rotation) */
    /* materials: 0 paint, 1 carbon, 2 glass, 3 tyre, 4 mirror, 5 hardware and lights (6 = the kicker ramp, drawn with the same program) */
    const matFor=n=>/carbon/i.test(n)?1:/glass/i.test(n)?2:/tyre|tire/i.test(n)?3:/mirror/i.test(n)?4:/light|hardware/i.test(n)?5:0;
    const ST=36, prims=J.meshes[0].primitives; let nV=0; for(const p of prims) nV+=J.accessors[p.attributes.POSITION].count;
    const vb=new ArrayBuffer(nV*ST), F=new Float32Array(vb), B8=new Uint8Array(vb), op=[], gi=[], all=[], gl_=[], mir=[]; let base=0;
    for(const p of prims){ const A=p.attributes, pos=acc(A.POSITION), nrm=acc(A.NORMAL), col=A.COLOR_0!=null?acc(A.COLOR_0):null, jt=acc(A.JOINTS_0), wt=acc(A.WEIGHTS_0), det=A._DETAIL!=null?acc(A._DETAIL):null, idx=acc(p.indices).d, mk=matFor(J.materials[p.material].name), n=pos.count;
      for(let v=0;v<n;v++){ const o=(base+v)*ST, f=o>>2; let b=0; for(let c=1;c<4;c++) if(wt.d[v*4+c]>wt.d[v*4+b]) b=c; const x=pos.d[v*3], y=pos.d[v*3+1], z=pos.d[v*3+2];
        F[f]=x; F[f+1]=y; F[f+2]=z; F[f+3]=nrm.d[v*3]; F[f+4]=nrm.d[v*3+1]; F[f+5]=nrm.d[v*3+2];
        for(let c=0;c<4;c++) B8[o+24+c]=col?(col.n===4?col.d[v*4+c]:(c<3?col.d[v*3+c]:255)):255; for(let c=0;c<4;c++) B8[o+28+c]=det?det.d[v*4+c]:0; B8[o+32]=jt.d[v*4+b]; B8[o+33]=mk;
        if(mk!==3) all.push(x,y,z); if(mk===2) gl_.push(x,y,z); if(mk===4) mir.push(x,y,z); }
      const L=mk===2?gi:op; for(let t=0;t<idx.length;t++) L.push(idx[t]+base); base+=n; }
    const I=new Uint32Array(op.length+gi.length); I.set(op); I.set(gi,op.length);
    const vao=gl.createVertexArray(), vbo=gl.createBuffer(), ibo=gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER,vbo); gl.bufferData(gl.ARRAY_BUFFER,vb,gl.STATIC_DRAW); this.attribs();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,I,gl.STATIC_DRAW); gl.bindVertexArray(quadVAO);
    /* the carbon weave (the model's own twill images) */
    const img=n=>{ const k=J.images.findIndex(m=>m.name===n); if(k<0) return null; const im=J.images[k], bv=J.bufferViews[im.bufferView], o=bv.byteOffset||0; return new Blob([G.bin.slice(o,o+bv.byteLength)],{type:im.mimeType}); };
    const tex=async(n)=>{ const b=img(n); if(!b) return null; const bm=await createImageBitmap(b,{colorSpaceConversion:'none'}), t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,bm);
      gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT); gl.bindTexture(gl.TEXTURE_2D,null); return t; };
    const C={id:def.id,name:def.name,vao,bufs:[vbo,ibo],nOp:op.length,nGl:gi.length,tris:I.length/3,tA:await tex('carbon_detail'),tN:await tex('carbon_normal'),jName,jT,jPar,jB,jBf:new Float32Array(33)};
    jB.forEach((b,k)=>C.jBf.set(b,k*3)); C.K=this.metrics(all,gl_,mir,jName,jT,jB); return C; }
  attribs(){ const ST=36; gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,3,gl.FLOAT,false,ST,0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1,3,gl.FLOAT,false,ST,12);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2,4,gl.UNSIGNED_BYTE,true,ST,24); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3,4,gl.UNSIGNED_BYTE,true,ST,28); gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4,2,gl.UNSIGNED_BYTE,false,ST,32); }
  /* the body's key points for the camera mounts (as in the lab): nose, tail, half width, roof, windscreen, wing, mirrors, wheels, the driver's eye */
  metrics(P,G,M,jName,jT,jB){ let halfW=0, noseZ=-9, tailZ=9, roofY=0; for(let i=0;i<P.length;i+=3){ const x=P[i], y=P[i+1], z=P[i+2]; if(y>.35&&y<.75) halfW=Math.max(halfW,Math.abs(x)); noseZ=Math.max(noseZ,z); tailZ=Math.min(tailZ,z); }
    for(let i=0;i<G.length;i+=3) if(G[i+1]>roofY) roofY=G[i+1];
    const topAt=(z0,w=.12)=>{ let y=0; for(let i=0;i<P.length;i+=3) if(Math.abs(P[i+2]-z0)<w&&Math.abs(P[i])<.45) y=Math.max(y,P[i+1]); return y; };
    const mir=sg=>{ const c=[0,0,0]; let n=0; for(let i=0;i<M.length;i+=3) if(M[i]*sg>0){ c[0]+=M[i]; c[1]+=M[i+1]; c[2]+=M[i+2]; n++; } return n?c.map(v=>v/n):[sg*.8,.8,.8]; };
    let wingY=0, wingZ=tailZ; for(let i=0;i<P.length;i+=3) if(P[i+2]<tailZ+.45&&Math.abs(P[i])<.5&&P[i+1]>wingY){ wingY=P[i+1]; wingZ=P[i+2]; }
    const j=n=>jName.indexOf(n), fw=jB[j('hub.FL')], rw=jB[j('wheel.RL')];
    let wsZ=-9; for(let i=0;i<G.length;i+=3) if(G[i+1]>roofY-.07) wsZ=Math.max(wsZ,G[i+2]);
    let roofTop=0; for(let i=0;i<P.length;i+=3) if(Math.abs(P[i])<.4&&Math.abs(P[i+2]-(wsZ-.5))<.5) roofTop=Math.max(roofTop,P[i+1]);
    const K={halfW,noseZ,tailZ,roofY,roofZ:wsZ-.5,roofTop,wsZ,wingY,wingZ,bodyY:jT[j('body')][1],wheelR:fw[1],frontZ:fw[2],rearZ:rw[2],track:fw[0],wb:fw[2]-rw[2],hoodY:topAt(fw[2]+.1),hoodZ:fw[2]+.1,mirrorL:mir(1),mirrorR:mir(-1),noseY:topAt(noseZ-.08,.08)};
    K.eye=[.3*halfW/.97,roofY-.13,wsZ-.55]; let gx=0, gz0=9, gz1=-9, gy0=9; for(let i=0;i<G.length;i+=3){ gx=Math.max(gx,Math.abs(G[i])); gz0=Math.min(gz0,G[i+2]); gz1=Math.max(gz1,G[i+2]); gy0=Math.min(gy0,G[i+1]); }
    Object.assign(K,{glassHalfW:gx,glassZ0:gz0,glassZ1:gz1,glassY0:gy0}); return K; }

  /* ---------- the track: the first closed road (asphalt first), resampled every 2 m, with its bends, slopes and a speed for every point ---------- */
  track(P){ const rs=(this.G.roads||[]).filter(r=>r.closed&&r.n>40); const r=rs.find(r=>r.type===0)||rs[0]; if(!r) return null; const p=r.pts, DS=2;
    const pts=[]; for(let k=0;k<r.n;k++) pts.push([p[k*3],p[k*3+1],p[k*3+2]]); const out=[pts[0]]; let acc=0;
    for(let k=1;k<pts.length;k++){ let a=pts[k-1]; const b=pts[k]; let L=Math.hypot(b[0]-a[0],b[1]-a[1]); while(acc+L>=DS){ const f=(DS-acc)/L; a=[a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f,a[2]+(b[2]-a[2])*f]; out.push(a); L=Math.hypot(b[0]-a[0],b[1]-a[1]); acc=0; } acc+=L; }
    if(Math.hypot(out[out.length-1][0]-out[0][0],out[out.length-1][1]-out[0][1])<DS*.6) out.pop(); const n=out.length, L=n*DS, X=new Float32Array(n), Z=new Float32Array(n), Y=new Float32Array(n), yaw=new Float32Array(n), kD=new Float32Array(n), sl=new Float32Array(n), ypp=new Float32Array(n), v=new Float32Array(n);
    out.forEach((q,k)=>{ X[k]=q[0]; Z[k]=q[1]; Y[k]=q[2]; }); const w=k=>(k%n+n)%n;
    const box=(A,R,it)=>{ for(let t=0;t<it;t++){ const o=A.slice(); for(let k=0;k<n;k++){ let s=0; for(let d=-R;d<=R;d++) s+=o[w(k+d)]; A[k]=s/(2*R+1); } } };
    for(let k=0;k<n;k++) yaw[k]=Math.atan2(X[w(k+1)]-X[w(k-1)],Z[w(k+1)]-Z[w(k-1)]);
    for(let k=0;k<n;k++){ kD[k]=gcWrap(yaw[w(k+2)]-yaw[w(k-2)])/(4*DS); sl[k]=(Y[w(k+1)]-Y[w(k-1)])/(2*DS); } box(kD,3,2); box(sl,2,2);
    for(let k=0;k<n;k++) ypp[k]=(sl[w(k+1)]-sl[w(k-1)])/(2*DS); box(ypp,3,1);
    const T={n,DS,L,X,Z,Y,yaw,kD,sl,ypp,v,road:r,lip:-1,RL:GC_RAMP[0],RH:GC_RAMP[1]};
    this.speeds(T,P); if(P.carJump!==false) this.kicker(T); this.rampMesh(T); return T; }
  speeds(T,P){ const n=T.n, v=T.v, top=GC_VTOP*(P.carSpeed||1); for(let k=0;k<n;k++) v[k]=Math.min(top,Math.sqrt(GC_ALAT/Math.max(Math.abs(T.kD[k]),1e-5)));
    for(let it=0;it<2;it++){ for(let k=2*n-1;k>=0;k--){ const a=k%n, b=(k+1)%n; v[a]=Math.min(v[a],Math.sqrt(v[b]*v[b]+2*GC_ABRK*T.DS)); } for(let k=0;k<2*n;k++){ const a=k%n, b=(k+n-1)%n; v[a]=Math.min(v[a],Math.sqrt(v[b]*v[b]+2*GC_AACC*T.DS)); } } }
  /* the kicker: the fastest point that has a straight, level run-up and a clear landing (no climb, no water) */
  kicker(T){ const n=T.n, w=k=>(k%n+n)%n; let best=-1, bv=0;
    for(const lim of [.0045,.008,.013]){ for(let k=0;k<n;k++){ let ok=true; for(let d=-36;d<=30&&ok;d++){ const q=w(k+d); if(Math.abs(T.kD[q])>lim) ok=false; if(d>0&&T.Y[q]>T.Y[k]+1.5) ok=false; if(d>-8&&d<4&&Math.abs(T.sl[q])>.07) ok=false; }
        if(!ok||T.v[k]<26) continue; const x=T.X[k], z=T.Z[k]; if(this.G.waterAt(x,z)>this.G.hAt(x,z)+.05||T.Y[k]<1.5) continue; if(T.v[k]>bv){ bv=T.v[k]; best=k; } } if(best>=0) break; }
    T.lip=best>=0?best*T.DS:-1; }
  tf(A,s,T=this.trk){ const u=((s%T.L)+T.L)%T.L/T.DS, i=Math.floor(u), f=u-i, a=A[i%T.n], b=A[(i+1)%T.n]; return a+(b-a)*f; }
  tYaw(s,T=this.trk){ const u=((s%T.L)+T.L)%T.L/T.DS, i=Math.floor(u), f=u-i, a=T.yaw[i%T.n], b=T.yaw[(i+1)%T.n]; return a+gcWrap(b-a)*f; }
  /* height of the kicker over the road at s (0 off the ramp) and its slope */
  rampAt(s){ const T=this.trk; if(!T||T.lip<0) return [0,0]; let d=s-T.lip; d=((d%T.L)+T.L)%T.L; if(d>T.L/2) d-=T.L; return d<=0&&d>-T.RL?[T.RH*(1+d/T.RL),T.RH/T.RL]:[0,0]; }
  /* the ramp: a wedge on the road (dark asphalt, black-and-yellow chevrons on its face), same vertex layout and program as the car */
  rampMesh(T){ const C=this.ramp||(this.ramp={}); if(C.vao){ gl.deleteVertexArray(C.vao); gl.deleteBuffer(C.vb); gl.deleteBuffer(C.ib); C.vao=null; } if(T.lip<0) return;
    const hw=T.road.w/2-.7, M=24, V=[], I=[], push=(p,n,m)=>V.push(p,n,m), s0=T.lip-T.RL;
    const at=(s,side,up)=>{ const x=this.tf(T.X,s,T), z=this.tf(T.Z,s,T), y=this.tf(T.Y,s,T), a=this.tYaw(s,T), lx=Math.cos(a), lz=-Math.sin(a); return [x+lx*side,y+up,z+lz*side]; };
    const quad=(a,b,c,d,mat)=>{ const e1=V3.sub(b,a), e2=V3.sub(d,a), n=V3.nrm(V3.crs(e2,e1)), o=V.length; for(const p of [a,b,c,d]) V.push({p,n,mat}); I.push(o,o+3,o+2,o,o+2,o+1); };   /* counter-clockwise round the outward normal */
    for(let i=0;i<M;i++){ const sa=s0+T.RL*i/M, sb=s0+T.RL*(i+1)/M, ha=T.RH*i/M+.03, hb=T.RH*(i+1)/M+.03;
      quad(at(sa,hw,ha),at(sb,hw,hb),at(sb,-hw,hb),at(sa,-hw,ha),6); quad(at(sa,-hw,ha),at(sb,-hw,hb),at(sb,-hw,-.1),at(sa,-hw,-.1),7); quad(at(sa,hw,-.1),at(sb,hw,-.1),at(sb,hw,hb),at(sa,hw,ha),7); }
    quad(at(T.lip,hw,T.RH+.03),at(T.lip,hw,-.1),at(T.lip,-hw,-.1),at(T.lip,-hw,T.RH+.03),8);
    const ST=36, buf=new ArrayBuffer(V.length*ST), F=new Float32Array(buf), B=new Uint8Array(buf); V.forEach((v,k)=>{ const o=k*ST; F.set(v.p,o>>2); F.set(v.n,(o>>2)+3); B.set([255,255,255,255],o+24); B[o+32]=10; B[o+33]=v.mat; });
    C.vao=gl.createVertexArray(); gl.bindVertexArray(C.vao); C.vb=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,C.vb); gl.bufferData(gl.ARRAY_BUFFER,buf,gl.STATIC_DRAW); this.attribs();
    C.ib=gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,C.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(I),gl.STATIC_DRAW); C.n=I.length; gl.bindVertexArray(quadVAO);
    const a=at(s0,0,0), b=at(T.lip,0,T.RH); C.mn=[Math.min(a[0],b[0])-6,Math.min(a[1],b[1])-1,Math.min(a[2],b[2])-6]; C.mx=[Math.max(a[0],b[0])+6,Math.max(a[1],b[1])+2,Math.max(a[2],b[2])+6]; }

  /* ---------- the drive ---------- */
  reset(s=4){ const T=this.trk; this.sim={s,lap:0,lapT:0,lastLap:0,v:this.tf(T.v,s),y:this.tf(T.Y,s),vy:0,air:false,airT:0,airMaxH:0,pitchAir:0,pitchAirV:0,yawOff:0,spin:null,spinQ:false,slide:0,drift:0,
      roll:0,rollV:0,bp:0,bpV:0,heave:0,heaveV:0,steer:0,wheel:0,wheelR:0,brake:0,accLong:0,accLat:0,yawRate:0,speedK:1,smoke:0,rec:0,pos:[0,0,0],f:[0,0,1],u:[0,1,0],l:[1,0,0],vel:[0,0,0],heading:0,prevYaw:null,prev:null,time:0};
    this.place(0); }
  spin(){ const C=this.sim; if(C&&!C.spin&&!C.air) C.spinQ=true; }
  stepSim(dt,P){ const T=this.trk, C=this.sim; dt=Math.min(dt,.05); C.time+=dt; C.lapT+=dt; const E=this.G.events;
    if(C.spinQ&&!C.spin&&Math.abs(this.tf(T.kD,C.s))>.009&&C.v>15){ C.spinQ=false; const sg=Math.sign(this.tf(T.kD,C.s))||1; C.spin={t:0,dur:2.1,dir:sg,side:-sg}; E.emit('vehicle.spin',{at:C.pos.slice(),speed:+C.v.toFixed(1)}); }
    let k=1; if(C.spin){ const sp=C.spin; sp.t+=dt; const u=Math.min(1,sp.t/sp.dur), e=u*u*u*(u*(u*6-15)+10); C.yawOff=sp.dir*2*Math.PI*e; C.slide=sp.side*3.2*Math.sin(Math.PI*Math.min(1,u*1.15))*(1-.3*u);
        k=.38+.62*Math.abs(Math.cos(Math.PI*u*.5))**3; C.smoke=Math.sin(Math.PI*u); if(sp.t>=sp.dur){ C.spin=null; C.yawOff=0; C.slide=0; C.rec=1.6; E.emit('vehicle.spinEnd',{at:C.pos.slice()}); } }
    else C.smoke=Math.max(0,C.smoke-dt*2);
    if(C.rec>0){ C.rec-=dt; k=Math.min(k,.38+.62*(1-C.rec/1.6)); } C.speedK+=(k-C.speedK)*Math.min(1,dt*6);
    const v0=C.v; C.v=this.tf(T.v,C.s)*C.speedK; const sPrev=C.s; C.s+=C.v*dt; if(C.s>=T.L){ C.s-=T.L; C.lap++; C.lastLap=C.lapT; C.lapT=0; E.emit('vehicle.lap',{lap:C.lap,time:+C.lastLap.toFixed(2)}); }
    const aL=(C.v-v0)/Math.max(dt,1e-4); C.accLong+=(aL-C.accLong)*Math.min(1,dt*8); C.brake+=((C.accLong<-2.5?Math.min(1,-C.accLong/9):0)-C.brake)*Math.min(1,dt*10);
    const kD=this.tf(T.kD,C.s); C.accLat=C.v*C.v*kD; const [rh,rs]=this.rampAt(C.s), slope=this.tf(T.sl,C.s)+rs, yG=this.tf(T.Y,C.s)+rh;
    const crossed=T.lip>=0&&((sPrev<T.lip&&C.s>=T.lip)||(sPrev>C.s&&T.lip<C.s));
    if(!C.air){ const crest=C.v*C.v*this.tf(T.ypp,C.s)<-GC_G*1.08&&C.v>18;
      if((crossed&&C.v>18)||crest){ C.air=true; C.airT=0; C.airMaxH=0; C.vy=C.v*(crossed?T.RH/T.RL+this.tf(T.sl,C.s):slope); C.y=yG+(crossed?T.RH:0); C.pitchAir=Math.atan(crossed?T.RH/T.RL:slope); C.pitchAirV=0; E.emit('vehicle.jump',{at:C.pos.slice(),speed:+C.v.toFixed(1)}); }
      else { C.y=yG; C.vy=C.v*slope; } }
    if(C.air){ C.airT+=dt; C.vy-=GC_G*dt; C.y+=C.vy*dt; const h=C.y-yG; C.airMaxH=Math.max(C.airMaxH,h); [C.pitchAir,C.pitchAirV]=gcSpring(C.pitchAir,C.pitchAirV,Math.atan(slope)-.03,1.9,.7,dt);
      if(h<=0&&C.airT>.25){ const imp=C.v*slope-C.vy; C.air=false; C.y=yG; C.heaveV-=Math.min(2.2,imp*.22); C.bpV+=imp*.05; E.emit('vehicle.land',{at:C.pos.slice(),airtime:+C.airT.toFixed(2),height:+C.airMaxH.toFixed(2),impact:+imp.toFixed(1)}); } }
    const n=4, h=dt/n; for(let i=0;i<n;i++){ [C.roll,C.rollV]=gcSpring(C.roll,C.rollV,C.air?0:clamp(C.accLat*.0046,-.07,.07),9,.45,h); [C.bp,C.bpV]=gcSpring(C.bp,C.bpV,C.air?.012:clamp(-C.accLong*.0034,-.04,.05),8,.5,h); [C.heave,C.heaveV]=gcSpring(C.heave,C.heaveV,C.air?.045:0,11,.35,h); }
    C.drift+=((C.spin||C.air?0:clamp(C.accLat*.011,-.12,.12)*(C.v>18?1:0))-C.drift)*Math.min(1,dt*3);
    const K=this.car.K; C.steer+=((C.air?C.steer*.5:Math.atan(K.wb*kD)*1.5-C.drift*.9+(C.spin?-C.spin.dir*.35:0))-C.steer)*Math.min(1,dt*7);
    C.wheel+=C.v/K.wheelR*dt; C.wheelR+=(C.v/K.wheelR+(C.spin?40*C.smoke:0)+(C.air?8:0))*dt; this.place(dt); }
  place(dt){ const T=this.trk, C=this.sim, a=this.tYaw(C.s), lx=Math.cos(a), lz=-Math.sin(a), off=C.slide;
    C.pos=[this.tf(T.X,C.s)+lx*off,C.y,this.tf(T.Z,C.s)+lz*off]; const yaw=a+C.drift+C.yawOff, pitch=C.air?C.pitchAir:Math.atan(this.tf(T.sl,C.s)+this.rampAt(C.s)[1]), cp=Math.cos(pitch), sp=Math.sin(pitch);
    C.f=[Math.sin(yaw)*cp,sp,Math.cos(yaw)*cp]; C.u=[-Math.sin(yaw)*sp,cp,-Math.cos(yaw)*sp]; C.l=V3.crs(C.u,C.f);
    if(C.prev&&dt>0) C.vel=C.pos.map((v,i)=>(v-C.prev[i])/dt); C.prev=C.pos.slice();
    if(C.prevYaw!=null&&dt>0) C.yawRate+=(gcWrap(a-C.prevYaw)/dt-C.yawRate)*Math.min(1,dt*6); C.prevYaw=a; C.heading=a; }
  /* the joints this frame: car matrix x the node chain (body on its springs, steering hubs, spinning wheels, the brake flap) x the joint's rest offset */
  mats(){ const C=this.sim, R=this.car; if(R._t===C.time&&R._s===C.s&&R.Jm) return R.Jm; R._t=C.time; R._s=C.s; const Mc=GM.basis(C.l,C.u,C.f,C.pos), loc=[], W=[], out=R.Jm||(R.Jm=new Float32Array(16*11));
    R.jName.forEach((nm,k)=>{ const t=R.jT[k]; let m=GM.T(t[0],t[1]+(nm==='body'?C.heave:0),t[2]);
      if(nm==='body') m=M4.mul(m,M4.mul(GM.Rx(C.bp),GM.Rz(C.roll))); else if(nm==='flap') m=M4.mul(m,GM.Rx(.7*C.brake)); else if(nm==='hub.FL'||nm==='hub.FR') m=M4.mul(m,GM.Ry(C.steer));
      else if(nm==='wheel.FL'||nm==='wheel.FR') m=M4.mul(m,GM.Rx(C.wheel%(Math.PI*2))); else if(nm==='wheel.RL'||nm==='wheel.RR') m=M4.mul(m,GM.Rx(C.wheelR%(Math.PI*2)));
      loc.push(m); });
    for(let k=0;k<loc.length;k++){ const p=R.jPar[k]; W[k]=p<0?M4.mul(Mc,loc[k]):M4.mul(W[p],loc[k]); out.set(W[k],k*16); }   /* the vertex shader subtracts the joint's rest position */
    out.set([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],160); R.W=W; R.Mc=Mc; const bi=R.jName.indexOf('body'); R.body=M4.mul(W[bi],GM.T(...R.jB[bi].map(v=>-v))); return out; }   /* body: car-space points of the body at rest -> world (the camera mounts) */
  /* per frame (from update): load, track, drive. The car exists while the Car box is ticked or a car camera is on */
  update(dt,P){ const want=P.car||P.camMode===GE_CAM[4]; this.on=false; if(!want){ return; } this.load(P); if(!this.car||!this.G.H) return;
    const sig=this.G.genN+'|'+(this.G.roads?this.G.roads.length:0)+'|'+(this.G.roadSig||0)+'|'+P.carSpeed+'|'+P.carJump; if(sig!==this.trkSig){ this.trkSig=sig; this.trk=this.track(P); this.sim=null; if(this.G.rigs) this.G.rigsTrack(); }
    if(!this.trk){ this.msg='No closed road for the car (draw a loop with Draw road)'; return; } if(this.msg&&this.msg.startsWith('No closed')) this.msg='';
    if(!this.sim) this.reset(); if(!P.carPause) this.stepSim(dt,P); this.on=true; }
  /* ---------- drawing: the main pass and the near shadow cascades ---------- */
  draw(P,U,depth,ci){ if(!this.on) return; const R=this.car, C=this.sim; if(depth&&ci>1) return;
    const Jm=this.mats(); if(!depth){ const pl=FXR.planes(U.uVP), r=3.2, p=C.pos; this.vis=FXR.boxVisible(pl,[p[0]-r,p[1]-r,p[2]-r],[p[0]+r,p[1]+r,p[2]+r]); if(!this.vis&&!(this.ramp&&this.ramp.vao)) return; }
    const pr=depth?(this.G.p.carD||(this.G.p.carD=geProgram(GE_HEAD+`out vec4 o; void main(){ o=vec4(0.); }`,GEV_CAR_VS))):(this.G.p.car||(this.G.p.car=geProgram(GE_HEAD+`in vec3 vW,vN,vB,vBN,vCab; in vec4 vC,vD; flat in int vM; layout(location=0) out vec4 o0; ${GE_COMMON}
        uniform sampler2D uCA,uCN; uniform samplerCube uSkyCube; uniform float uBrake,uCabin,uGlassA; uniform vec3 uCabMin,uCabMax;
        float ggx(float nh,float a){ float a2=a*a, d=nh*nh*(a2-1.)+1.; return a2/(3.14159*d*d); }
        vec3 env(vec3 R,float r){ vec3 c=textureLod(uSkyCube,R,r*7.).rgb; return mix(c,mix(uAmbG,uAmbS,.3)*.6,smoothstep(0.,-.25,R.y)); }
        void main(){ vec3 n=normalize(vN); bool back=!gl_FrontFacing; if(back) n=-n; float dist=length(vW-uEye); vec3 V=(uEye-vW)/dist;
          vec3 alb=vC.rgb; float metal=0., rough=.5, cc=0.; vec3 emis=vec3(0.); int m=vM;
          if(m==0){ metal=.72; rough=.3; cc=1.; }
          else if(m==1){ vec3 w=pow(abs(normalize(vBN)),vec3(4.)); w/=w.x+w.y+w.z; vec3 q=vB*9.;   /* the carbon twill from three sides in the body's own space */
            vec3 ca=texture(uCA,vec2(q.z,-q.y)).rgb*w.x+texture(uCA,q.xz).rgb*w.y+texture(uCA,vec2(q.x,-q.y)).rgb*w.z; alb=alb*ca+.03*ca*ca; rough=.34; cc=.8;
            vec2 tx=(texture(uCN,vec2(q.z,-q.y)).xy*2.-1.)*.3, ty=(texture(uCN,q.xz).xy*2.-1.)*.3, tz=(texture(uCN,vec2(q.x,-q.y)).xy*2.-1.)*.3;
            vec3 nb=normalize(normalize(vBN)+w.x*vec3(0.,-tx.y,tx.x)+w.y*vec3(ty.x,0.,ty.y)+w.z*vec3(tz.x,-tz.y,0.)); if(!back) n=normalize(n+(nb-normalize(vBN))); }
          else if(m==2){ rough=.04; }
          else if(m==3){ alb*=7.; rough=.86; }
          else if(m==4){ metal=1.; rough=.03; alb=vec3(.92); }
          else if(m==5){ alb*=1.-.35*vD.w; rough=mix(.45,.42,vD.w); metal=.8*vD.w; if(vD.z>.01){ float red=step(.7,vC.r)*step(vC.g,.3); emis=vC.rgb*vD.z*2.4*(1.+red*(.6+2.6*uBrake)); alb=vC.rgb*.12; rough=.2; metal=0.; } }
          else if(m==6){ float st=step(.5,fract((vW.x+vW.z)*.35)); alb=mix(vec3(.05),vec3(.07,.068,.065),st); rough=.85; }
          else if(m==7){ alb=vec3(.12); rough=.8; }
          else { float st=step(.5,fract((vW.x-vW.z+vW.y)*1.3)); alb=mix(vec3(.02),vec3(.9,.65,.02),st); rough=.6; }
          bool cab=back||(uCabin>.5&&all(greaterThan(vCab,uCabMin))&&all(lessThan(vCab,uCabMax))); if(cab&&m!=2){ alb=back?vec3(.014,.015,.017):vec3(.03,.031,.034); metal=0.; rough=.8; cc=0.; emis=vec3(0.); }
          int ci; float sh=geShadow(vW,n,ci); float nl=max(dot(n,uSunL),0.), nv=max(dot(n,V),.001); vec3 H=normalize(uSunL+V); float nh=max(dot(n,H),0.), lh=max(dot(uSunL,H),.05);
          vec3 F0=mix(vec3(.04),alb,metal); float a=max(rough*rough,.003); vec3 Fh=F0+(1.-F0)*pow(1.-lh,5.);
          vec3 amb=mix(uAmbG,uAmbS,n.y*.5+.5); vec3 R=reflect(-V,n); float ao=cab?.3:1.;
          vec3 Fr=F0+(max(vec3(1.-rough),F0)-F0)*pow(1.-nv,5.);
          vec3 c=alb*(1.-metal)*(uSunC*nl*sh+amb*ao)+uSunC*sh*nl*ggx(nh,a)*Fh/(4.*lh*lh)+env(R,rough)*Fr*ao*(.55+.45*sh);
          if(cc>0.){ float Fc=.04+.96*pow(1.-nv,5.); c=c*(1.-Fc*cc)+cc*(Fc*env(R,.06)*(.6+.4*sh)+uSunC*sh*nl*ggx(nh,.004)*.04/(4.*lh*lh)); }
          float al=1.; if(m==2){ float Fg=.06+.94*pow(1.-nv,5.); c=alb*.25*(uSunC*nl*sh*.3+amb)+env(R,.02)*Fg; al=uGlassA>0.?mix(uGlassA,1.,Fg):1.; }
          c+=alb*(1.-metal)*geSpot(vW,n); geGB2(n,alb*(1.-metal)+metal*.3,rough); c+=emis; o0=vec4(geFog(c*uExp,-V,dist),min(dist,4.9e4)); if(al<1.) o0=vec4(o0.rgb*al,al); }`,GEV_CAR_VS)));
    const cab=!!(this.G.rigCur&&this.G.rigCur.interior), K=R.K, CI=GM.inv(R.Mc||GM.basis(C.l,C.u,C.f,C.pos));
    geUse(pr,depth?{uVP:U.uVP,uBendR:0,uCarInv:CI}:{...U,uCA:{tex:R.tA||FXR.refl.dummy2D().tex},uCN:{tex:R.tN||FXR.refl.dummy2D().tex},uBrake:C.brake,uCabin:cab?1:0,uCabMin:[-K.glassHalfW-.08,.2,K.glassZ0+.02],uCabMax:[K.glassHalfW+.08,K.glassY0+.14,K.glassZ1-.08],uGlassA:0,uCarInv:CI});
    if(!depth) FXR.refl.bindCube(pr,'uSkyCube',this.G.sky.tex,12);
    gl.uniformMatrix4fv(pr.u.uJ,false,Jm); gl.uniform3fv(pr.u.uJB,R.jBf);
    if(this.vis||depth){ gl.bindVertexArray(R.vao); gl.drawElements(gl.TRIANGLES,cab?R.nOp:R.nOp+R.nGl,gl.UNSIGNED_INT,0);
      if(cab&&!depth){ gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE); gl.depthMask(false); gl.uniform1f(pr.u.uGlassA,.16); gl.drawElements(gl.TRIANGLES,R.nGl,gl.UNSIGNED_INT,R.nOp*4); gl.depthMask(true); gl.disable(gl.BLEND); gl.uniform1f(pr.u.uGlassA,0); } }
    const RM=this.ramp; if(RM&&RM.vao&&(depth||FXR.boxVisible(FXR.planes(U.uVP),RM.mn,RM.mx))){ gl.uniform1f(pr.u.uCabin,0); gl.bindVertexArray(RM.vao); gl.drawElements(gl.TRIANGLES,RM.n,gl.UNSIGNED_SHORT,0); }
    gl.bindVertexArray(quadVAO); }
  hud(){ const C=this.sim; if(this.msg) return this.msg; if(!this.on||!C) return ''; return `car: ${this.car.name} · ${Math.round(C.v*3.6)} km/h · lap ${C.lap+1} (${C.lapT.toFixed(1)} s, last ${C.lastLap?C.lastLap.toFixed(1):'–'} s) · ${C.air?'airborne':C.spin?'spinning':'on the road'} · track ${Math.round(this.trk.L)} m${this.trk.lip>=0?', kicker at '+Math.round(this.trk.lip)+' m':''} · ${Math.round(this.car.tris/1000)}k triangles`; }
}
Predator.forward('vehicles',{"carLoad": "load", "carBuild": "build", "carFree": "free", "carAttribs": "attribs", "carMetrics": "metrics", "carTrack": "track", "carSpeeds": "speeds", "carKicker": "kicker", "tf": "tf", "tYaw": "tYaw", "rampAt": "rampAt", "rampMesh": "rampMesh", "carReset": "reset", "carSpin": "spin", "carStep": "stepSim", "carPlace": "place", "carMats": "mats", "carUpdate": "update", "vehDraw": "draw", "carHud": "hud"});   /* the engine's old method names, usable from load (see Predator.forward) */


/* =====================================================================
   Predator Engine · camera rigs (the camera system's first rigs as data, ported from the Camera Systems Lab). Every rig is a small object with its settings
   (id, name, group, hint, params with units and ranges) and one update(dt,C) that writes a position, a forward and an up direction and a field of view.
   All rigs update every frame, so a cut to any of them is seamless; the live one drives the engine camera through the "Car cameras" mode (playView/playCam).
     Attached  13 mounts rigid on the car's sprung body: bumper, splitter, hood, cockpit (see-through glass, dark cabin), roof, side forward, side back,
               mirror (low on the door looking up at the wing mirror), wheel, rear, wing, front pole, tail pole. Vibration grows with speed, horizon lock.
     Follow    chase and far chase (spring arms in the car's frame), loose chase (under-damped, overshoots, swings wide, Dutch tilt, FOV punch),
               left behind (chases until a jump or a spin, then stays put and zooms after the car), FPV drone, helicopter, orbit (drag to circle).
     Track     fly on rail (a flying camera on a rail round the circuit that leads, trails and swoops), trackside TV towers (auto-cut, operator pan and zoom),
               a dolly cart on rails beside the longest straight, top down, the waterfall backdrop (a tower that frames the car against the nearest fall).
     Auto      the director cuts between them (dolly on the straight, left-behind for the jump and spins, the falls backdrop near the falls);
               the waterfall flyby flies its own shots past every fall the water simulation made (ge_falls.js), as the Waterfalls demo does.
   Cuts publish camera.cut and restart temporal anti-aliasing. Budget: no draws; about 30 small updates a frame while the car cameras are on, none when off.
   ===================================================================== */

/* Predator Engine · car camera rigs: maths helpers, the follow spring, the rig base class and the car-mounted rigs (camera/rigs_lib.js, split out of camera/ge_cams.js in v136; the build joins the files in manifest order, so the code runs exactly as before) */
const GR_D2R=Math.PI/180, GR_UP=[0,1,0];
const gr={ add:(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]], sub:(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]], mul:(a,k)=>[a[0]*k,a[1]*k,a[2]*k], ad:(a,b,k)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k],
  len:a=>Math.hypot(a[0],a[1],a[2]), nrm:a=>{ const l=Math.hypot(a[0],a[1],a[2])||1; return [a[0]/l,a[1]/l,a[2]/l]; }, crs:(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],
  dot:(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2], lerp:(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t],
  rot:(v,ax,an)=>{ const c=Math.cos(an), s=Math.sin(an), d=ax[0]*v[0]+ax[1]*v[1]+ax[2]*v[2], x=[ax[1]*v[2]-ax[2]*v[1],ax[2]*v[0]-ax[0]*v[2],ax[0]*v[1]-ax[1]*v[0]]; return [v[0]*c+x[0]*s+ax[0]*d*(1-c),v[1]*c+x[1]*s+ax[1]*d*(1-c),v[2]*c+x[2]*s+ax[2]*d*(1-c)]; } };
const grLook=(o,pos,ta,up=GR_UP)=>{ const f=gr.nrm(gr.sub(ta,pos)); let r=gr.crs(f,up); if(gr.len(r)<1e-4) r=gr.crs(f,[0,0,1]); r=gr.nrm(r); o.f=f; o.u=gr.crs(r,f); };
const grNoise=(t,s)=>Math.sin(t*1.13+s)*.5+Math.sin(t*2.71+s*1.7)*.3+Math.sin(t*5.93+s*2.3)*.2;
/* small rotation (degrees) about the rig's own axes: yaw round up, pitch round right, roll round forward */
function grShake(o,amp,t,fr,sd){ if(amp<=0) return; const r=gr.nrm(gr.crs(o.f,o.u)), y=grNoise(t*fr,sd+9)*amp*GR_D2R, p=grNoise(t*fr,sd)*amp*GR_D2R, rl=grNoise(t*fr,sd+21)*amp*.5*GR_D2R;
  o.f=gr.rot(gr.rot(o.f,o.u,y),r,p); o.u=gr.rot(gr.rot(o.u,r,p),o.f,rl); }
const grFrame=(dist,size,frac)=>clamp(2*Math.atan(size/(2*Math.max(dist,.1)*frac))/GR_D2R,5,100);
const grYaw=y=>[Math.sin(y),0,Math.cos(y)];
const grWrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
function grSpring1(o,k,t,w,z,dt,tv=0){ const n=Math.max(1,Math.ceil(dt*w*2)), h=dt/n; for(let i=0;i<n;i++){ const a=-w*w*(o[k]-t)-2*z*w*(o[k+'V']-tv); o[k+'V']+=a*h; o[k]+=o[k+'V']*h; } }
function grSpringV(x,v,t,w,z,dt){ const n=Math.max(1,Math.ceil(dt*w*2)), h=dt/n; for(let i=0;i<n;i++) for(let c=0;c<3;c++){ const a=-w*w*(x[c]-t[c])-2*z*w*v[c]; v[c]+=a*h; x[c]+=v[c]*h; } }
/* horizontal offsets from the car are sprung (so speed alone adds no lag); height is sprung in the world but told how fast the road climbs, so only jumps and bumps make it trail */
class GRFollow{ constructor(){ this.off=[0,0,0]; this.offV=[0,0,0]; this.y=0; this.yV=0; }
  snap(c,d){ this.off=[d[0]-c[0],0,d[2]-c[2]]; this.offV=[0,0,0]; this.y=d[1]; this.yV=0; return this; }
  go(C,d,w,z,wy,zy,dt){ const c=C.sim.pos; grSpringV(this.off,this.offV,[d[0]-c[0],0,d[2]-c[2]],w,z,dt); grSpring1(this,'y',d[1],wy,zy,dt,C.sim.air?0:C.sim.vy); return [c[0]+this.off[0],this.y,c[2]+this.off[2]]; } }
const GRP=(k,label,min,max,step,d,unit='')=>({k,label,min,max,step,d,unit});
class GRRig{ constructor(id,name,group,hint,params,extra={}){ this.id=id; this.name=name; this.group=group; this.hint=hint; this.params=params; this.v={}; this.def={}; for(const p of params) this.v[p.k]=this.def[p.k]=p.d;
    this.pos=[0,0,0]; this.f=[0,0,1]; this.u=[0,1,0]; this.fov=60; this.interior=false; this.kind='world'; Object.assign(this,extra); } reset(){} event(){} }

/* ---------- attached ---------- */
function grMountDefs(K){ const L=K.mirrorL, aim=(a,b)=>{ const d=gr.sub(b,a); return [Math.atan2(d[0],d[2])/GR_D2R,Math.atan2(d[1],Math.hypot(d[0],d[2]))/GR_D2R]; };
  const mc=[L[0]+.13,L[1]-.05,L[2]-.42], [mY,mP]=aim(mc,L), wc=[K.track+.56,.3,K.frontZ-.78], [wY,wP]=aim(wc,[K.track,K.wheelR,K.frontZ]);
  return [['bumper','Bumper','Low on the nose, looking down the road',[0,.3,K.noseZ+.04],[0,-1.5,0],76,.2],['splitter','Splitter','A hand’s width off the tarmac under the nose',[0,.13,K.noseZ+.08],[0,1,0],84,.25],
    ['hood','Hood','On the bonnet, the classic racing view',[0,K.hoodY+.07,K.hoodZ],[0,-4,0],70,.15],['cockpit','Cockpit','Driver’s eye, through the glass',K.eye.slice(),[0,-5,0],74,.15,{interior:true}],
    ['roof','Roof','Above the cabin, looking ahead',[0,K.roofTop+.09,K.roofZ],[0,-7,0],74,.2],['sideF','Side · forward','On the rocker panel: the flank and the road ahead',[K.halfW+.1,.48,K.rearZ+.45],[-4,0,0],78,.25],
    ['sideB','Side · back','On the door, looking back past the rear wheel',[K.halfW+.1,.52,K.frontZ-.2],[184,-2,0],78,.25],['mirror','Mirror','Low on the door, looking up at the wing mirror',mc,[mY,mP,0],34,.2],
    ['wheel','Wheel','Outside the front wheel: steering, spin, kerbs',wc,[wY,wP,0],62,.3],['rear','Rear','Reversing camera on the tail',[0,.5,K.tailZ-.04],[180,-10,0],86,.2],
    ['wing','Wing','On the rear wing, over the engine and roof',[0,K.wingY+.1,K.wingZ+.1],[0,-8,0],76,.2],['nosePole','Front pole','On a pole ahead of the nose, looking back at the cabin',[0,1.05,K.noseZ+1.8],[180,-10,0],58,.3],
    ['tailPole','Tail pole','Rigid pole behind: no lag, the car never moves in frame',[0,1.8,K.tailZ-3.6],[0,-10,0],62,.25]]; }
class GRMount extends GRRig{ constructor(m){ const [id,name,hint,p,r,fov,sh,ex]=m;
    super(id,name,'Attached',hint,[GRP('x','Across (+ left)',-3,3,.01,+p[0].toFixed(2),'m'),GRP('y','Height',-.2,3,.01,+p[1].toFixed(2),'m'),GRP('z','Along (+ forward)',-8,6,.01,+p[2].toFixed(2),'m'),
      GRP('yaw','Yaw',-180,180,1,Math.round(r[0]>180?r[0]-360:r[0]),'°'),GRP('pitch','Pitch',-60,60,.5,+r[1].toFixed(1),'°'),GRP('roll','Roll',-45,45,.5,r[2],'°'),
      GRP('fov','Field of view',10,110,1,fov,'°'),GRP('shake','Vibration',0,2,.05,sh),GRP('gimbal','Horizon lock',0,1,.05,0)],ex||{}); this.kind='mount'; }
  update(dt,C){ const v=this.v, B=C.body, cy=Math.cos((180+v.yaw)*GR_D2R), sy=Math.sin((180+v.yaw)*GR_D2R), cp=Math.cos(v.pitch*GR_D2R), sp=Math.sin(v.pitch*GR_D2R), cr=Math.cos(v.roll*GR_D2R), sr=Math.sin(v.roll*GR_D2R);
    /* R = Ry(180+yaw) Rx(pitch) Rz(roll); a camera looks down its -Z */
    const fL=[-cp*sy,sp,-cp*cy], uL=[-sr*cy+cr*sp*sy,cr*cp,sr*sy+cr*sp*cy];
    this.pos=GM.pt(B,[v.x,v.y,v.z]); this.f=gr.nrm(GM.dir(B,fL)); this.u=gr.nrm(GM.dir(B,uL));
    if(v.gimbal>0){ const o={}; grLook(o,this.pos,gr.add(this.pos,this.f)); this.u=gr.nrm(gr.lerp(this.u,o.u,v.gimbal)); }
    const s=C.sim.v/56; grShake(this,(v.shake*(.05+.28*s*s)+C.jolt*1.2)*C.shakeK,C.t,23,this.id.length*3.1); this.fov=v.fov; } }


/* Predator Engine · car camera rigs: the follow rigs (chase, loose, left behind, orbit, helicopter, drone) (camera/rigs_follow.js, split out of camera/ge_cams.js in v136; the build joins the files in manifest order, so the code runs exactly as before) */
/* ---------- follow ---------- */
class GRChase extends GRRig{ constructor(id,name,hint,d){ super(id,name,'Follow',hint,[GRP('dist','Distance',2,30,.1,d.dist,'m'),GRP('height','Height',.3,12,.05,d.h,'m'),GRP('lag','Stiffness',.5,12,.1,d.lag),
      GRP('yawLag','Swing follow',.3,10,.1,d.yawLag),GRP('ahead','Look ahead',0,20,.5,d.ahead,'m'),GRP('fov','Field of view',20,100,1,d.fov,'°'),GRP('speedFov','Speed widening',0,25,1,d.sf,'°'),GRP('shake','Shake',0,2,.05,d.shake)]);
    this.yaw=0; this.fl=new GRFollow(); this.a=new GRFollow(); this.aim=[0,0,0]; this.kind='chase'; }
  want(C){ const s=C.sim; return gr.ad(gr.ad(s.pos,grYaw(this.yaw),-this.v.dist),GR_UP,this.v.height); }
  aimAt(C){ const s=C.sim; return gr.ad(gr.ad(s.pos,GR_UP,.85),grYaw(s.heading),this.v.ahead); }
  reset(C){ this.yaw=C.sim.heading; this.pos=this.want(C); this.fl.snap(C.sim.pos,this.pos); this.aim=this.aimAt(C); this.a.snap(C.sim.pos,this.aim); }
  update(dt,C){ const v=this.v, s=C.sim; this.yaw=s.heading-grWrap(s.heading-this.yaw)*Math.exp(-v.yawLag*dt);
    this.pos=C.floor(this.fl.go(C,this.want(C),v.lag*1.6,1,v.lag,.8,dt),.45); this.aim=this.a.go(C,this.aimAt(C),12,1,7,.9,dt);
    grLook(this,this.pos,this.aim); grShake(this,v.shake*.25*(s.v/56)*C.shakeK+C.jolt*.6,C.t,9,4.2); this.fov=v.fov+v.speedFov*(s.v/56); } }
/* the loose, wild chase: an under-damped yaw that swings wide in corners, overshooting springs, handheld shake, a Dutch tilt */
class GRLoose extends GRRig{ constructor(){ super('loose','Loose chase','Follow','A wild, under-damped chase: swings wide, overshoots, shakes, tilts',[GRP('dist','Distance',2,25,.1,7.2,'m'),GRP('height','Height',.3,10,.05,2.1,'m'),GRP('loose','Looseness',.2,3,.05,1),
      GRP('over','Overshoot',0,1,.02,.62),GRP('swing','Corner swing',0,3,.05,1),GRP('shake','Handheld shake',0,3,.05,1),GRP('tilt','Dutch tilt',0,3,.05,1),GRP('fov','Field of view',20,110,1,66,'°'),GRP('punch','FOV punch',0,30,1,12,'°')]);
    this.yaw=0; this.yawV=0; this.fl=new GRFollow(); this.a=new GRFollow(); this.aim=[0,0,0]; this.rollA=0; this.rollAV=0; this.fovS=66; this.fovSV=0; this.kind='chase'; }
  want(C){ const v=this.v, s=C.sim, d=grYaw(this.yaw); let o=gr.ad(gr.ad(s.pos,d,-v.dist-s.v*.05*v.loose),GR_UP,v.height+.25*grNoise(C.t*.7,3)); return gr.ad(o,[d[2],0,-d[0]],-s.accLat*.16*v.swing); }
  reset(C){ this.yaw=C.sim.heading; this.yawV=0; this.pos=this.want(C); this.fl.snap(C.sim.pos,this.pos); this.aim=gr.ad(C.sim.pos,GR_UP,.75); this.a.snap(C.sim.pos,this.aim); }
  update(dt,C){ const v=this.v, s=C.sim, z=1-v.over*.82, w=1.9/v.loose; const o={y:grWrap(this.yaw-s.heading),yV:this.yawV}; grSpring1(o,'y',0,w,z,dt); this.yaw=s.heading+o.y; this.yawV=o.yV;
    this.pos=C.floor(this.fl.go(C,this.want(C),2.8/v.loose,z*1.05,2.4/v.loose,z,dt),.4); this.aim=this.a.go(C,gr.ad(s.pos,GR_UP,.75),4.4/Math.sqrt(v.loose),.55,3.4,.6,dt); grLook(this,this.pos,this.aim);
    const ro={r:this.rollA,rV:this.rollAV}; grSpring1(ro,'r',clamp(-s.accLat*.012*v.tilt,-.3,.3),3,.45,dt); this.rollA=ro.r; this.rollAV=ro.rV; this.u=gr.rot(this.u,this.f,-this.rollA);
    const sp=s.v/56; grShake(this,(v.shake*(.35+1.5*sp*sp)+C.jolt*2.5)*C.shakeK,C.t,2.3,7.7); grShake(this,v.shake*.25*sp*C.shakeK,C.t,17,2.2);
    const fo={f:this.fovS,fV:this.fovSV}; grSpring1(fo,'f',v.fov+v.punch*(.55*sp+.45*clamp(s.accLong/6,-1,1)),4,.4,dt); this.fovS=fo.f; this.fovSV=fo.fV; this.fov=this.fovS; } }
/* the camera that gets left behind: follows like a chase, detaches on a jump or a spin, holds its ground and zooms after the car, then catches up */
class GRLeft extends GRRig{ constructor(){ super('left','Left behind','Follow','Chases until a jump or a spin, then stays put and zooms after the car',[GRP('dist','Distance',2,25,.1,6.6,'m'),GRP('height','Height',.3,10,.05,2,'m'),GRP('drift','Momentum',0,1.5,.05,.3),
      GRP('hold','Hold after landing',0,4,.1,1.1,'s'),GRP('zoom','Zoom in',0,1,.05,.85),GRP('recover','Catch-up speed',.3,5,.1,1.5),GRP('fov','Field of view',20,100,1,60,'°')]);
    this.yaw=0; this.fl=new GRFollow(); this.a=new GRFollow(); this.aim=[0,0,0]; this.wv=[0,0,0]; this.state='follow'; this.timer=0; this.k=1; this.kind='chase'; this.fovS=60; this.lastVel=[0,0,0]; }
  want(C){ return gr.ad(gr.ad(C.sim.pos,grYaw(this.yaw),-this.v.dist),GR_UP,this.v.height); }
  reset(C){ this.yaw=C.sim.heading; this.pos=this.want(C); this.fl.snap(C.sim.pos,this.pos); this.aim=gr.ad(C.sim.pos,GR_UP,.7); this.a.snap(C.sim.pos,this.aim); this.state='follow'; this.fovS=this.v.fov; }
  drop(){ if(this.state==='dropped') return; this.state='dropped'; this.timer=0; this.ended=false; this.wv=gr.mul(this.lastVel,.6); }
  event(t){ if(t==='jump'||t==='spin') this.drop(); if((t==='land'||t==='spinEnd')&&this.state==='dropped'){ this.ended=true; this.timer=0; } }
  update(dt,C){ const v=this.v, s=C.sim; this.timer+=dt; this.yaw=s.heading-grWrap(s.heading-this.yaw)*Math.exp(-3*dt); const before=this.pos.slice();
    if(this.state==='dropped'){ this.wv=gr.mul(this.wv,Math.exp(-dt/Math.max(.05,v.drift*.8))); this.pos=gr.ad(this.pos,this.wv,dt); if((this.ended&&this.timer>v.hold)||(!this.ended&&this.timer>9)){ this.state='recover'; this.timer=0; this.k=.2; this.fl.snap(s.pos,this.pos); } }
    else if(this.state==='recover'){ this.k=Math.min(4.2,this.k+dt*v.recover*2.2); const w=this.want(C); this.pos=this.fl.go(C,w,this.k*1.4,1,this.k,.9,dt); if(gr.len(gr.sub(this.pos,w))<.5) this.state='follow'; }
    else this.pos=this.fl.go(C,this.want(C),6,1,4,.8,dt);
    this.pos=C.floor(this.pos,.45); if(dt>0) this.lastVel=gr.mul(gr.sub(this.pos,before),1/dt);
    this.aim=this.a.go(C,gr.ad(s.pos,GR_UP,.7),this.state==='dropped'?7:14,.9,7,.9,dt); grLook(this,this.pos,this.aim); grShake(this,(.12+C.jolt*.8)*C.shakeK,C.t,3,5.5);
    const d=gr.len(gr.sub(this.pos,s.pos)), zf=this.state==='follow'?v.fov:v.fov+(grFrame(d,6.5,.5)-v.fov)*v.zoom; this.fovS+=(Math.min(v.fov,zf)-this.fovS)*Math.min(1,dt*3.5); this.fov=this.fovS; } }
class GROrbit extends GRRig{ constructor(){ super('orbit','Orbit','Follow','Drag to circle the car, pinch to zoom',[GRP('dist','Distance',2,40,.1,8,'m'),GRP('el','Elevation',-5,85,1,14,'°'),GRP('spin','Auto-rotate',-30,30,1,8,'°/s'),GRP('fov','Field of view',15,100,1,50,'°'),GRP('carRel','Turn with car',0,1,1,1)]);
    this.az=2.4; this.idle=9; this.kind='orbit'; }
  input(dx,dy,dz){ this.az-=dx*.008; this.v.el=clamp(this.v.el+dy*.3,-5,85); this.v.dist=clamp(this.v.dist*Math.exp(dz),2,40); this.idle=0; }
  update(dt,C){ const v=this.v, s=C.sim; this.idle+=dt; if(this.idle>2.5) this.az+=v.spin*GR_D2R*dt; const a=(v.carRel?s.heading+Math.PI:0)+this.az, e=v.el*GR_D2R, aim=gr.ad(s.pos,s.u,.65);
    this.pos=C.floor(gr.ad(aim,[Math.sin(a)*Math.cos(e),Math.sin(e),Math.cos(a)*Math.cos(e)],v.dist),.25); grLook(this,this.pos,aim); this.fov=v.fov; } }
class GRHeli extends GRRig{ constructor(){ super('heli','Helicopter','Follow','High, wide and slow: a long lens from a circling helicopter',[GRP('radius','Radius',20,200,1,72,'m'),GRP('height','Altitude',10,150,1,30,'m'),GRP('orbit','Orbit speed',-12,12,.5,3.5,'°/s'),GRP('frame','Car size in frame',.05,.8,.01,.2),GRP('lag','Lag',.2,3,.05,.7)]);
    this.az=1; this.fl=new GRFollow(); this.a=new GRFollow(); this.aim=[0,0,0]; this.fovS=20; }
  want(C){ return gr.add(C.sim.pos,[Math.cos(this.az)*this.v.radius,this.v.height+2*grNoise(C.t*.3,1),Math.sin(this.az)*this.v.radius]); }
  reset(C){ this.pos=this.want(C); this.fl.snap(C.sim.pos,this.pos); this.aim=C.sim.pos.slice(); this.a.snap(C.sim.pos,this.aim); }
  update(dt,C){ const v=this.v, s=C.sim; this.az+=v.orbit*GR_D2R*dt; this.pos=C.floor(this.fl.go(C,this.want(C),v.lag,1,v.lag,1,dt),12); this.aim=this.a.go(C,s.pos,5,.9,4,.9,dt);
    grLook(this,this.pos,this.aim); grShake(this,.22*C.shakeK,C.t,1.1,8.8); this.fovS+=(grFrame(gr.len(gr.sub(this.pos,s.pos)),5,v.frame)-this.fovS)*Math.min(1,dt*2); this.fov=this.fovS; } }
class GRDrone extends GRRig{ constructor(){ super('drone','FPV drone','Follow','A racing drone chasing low, banking hard through the turns',[GRP('dist','Distance',2,25,.1,8.5,'m'),GRP('height','Height',.5,15,.1,2.6,'m'),GRP('bank','Bank',0,3,.05,1),GRP('tilt','Nose-down tilt',0,40,1,12,'°'),GRP('fov','Field of view',60,130,1,104,'°'),GRP('lag','Stiffness',.5,8,.1,2.4)]);
    this.yaw=0; this.rollA=0; this.fl=new GRFollow(); }
  want(C){ return gr.ad(gr.ad(C.sim.pos,grYaw(this.yaw),-this.v.dist),GR_UP,this.v.height+.8*Math.sin(C.t*.5)); }
  reset(C){ this.yaw=C.sim.heading; this.pos=this.want(C); this.fl.snap(C.sim.pos,this.pos); }
  update(dt,C){ const v=this.v, s=C.sim; this.yaw=s.heading-grWrap(s.heading-this.yaw)*Math.exp(-2.6*dt); this.pos=C.floor(this.fl.go(C,this.want(C),v.lag,.75,v.lag,.7,dt),.8);
    grLook(this,this.pos,gr.ad(gr.ad(s.pos,grYaw(s.heading),9),GR_UP,.4)); this.rollA+=(clamp(-s.yawRate*.55*v.bank,-.6,.6)-this.rollA)*Math.min(1,dt*4);
    const r=gr.nrm(gr.crs(this.f,this.u)), tl=-v.tilt*GR_D2R*.3; this.f=gr.rot(this.f,r,tl); this.u=gr.rot(this.u,r,tl); this.u=gr.rot(this.u,this.f,-this.rollA);
    grShake(this,(.35+s.v/56)*C.shakeK,C.t,6,3.3); this.fov=v.fov; } }


/* Predator Engine · car camera rigs: the track rigs (rail, trackside TV, dolly, top down, falls backdrop, waterfall flyby) (camera/rigs_track.js, split out of camera/ge_cams.js in v136; the build joins the files in manifest order, so the code runs exactly as before) */
/* ---------- track ---------- */
class GRRail extends GRRig{ constructor(){ super('rail','Fly on rail','Track','A flying camera on a rail round the circuit: leads, trails and swoops',[GRP('lead','Lead / trail swing',0,120,1,42,'m'),GRP('period','Swing period',4,40,.5,15,'s'),GRP('bias','Offset along rail',-80,80,1,6,'m'),GRP('frame','Car size in frame',.08,.9,.01,.3),GRP('lag','Smoothing',.5,8,.1,2.6)]);
    this.a=new GRFollow(); this.aim=[0,0,0]; this.fovS=40; this.du=0; this.duV=0; }
  reset(C){ this.du=this.v.bias; this.duV=0; this.pos=C.rail(C.sim.s+this.du); this.aim=C.sim.pos.slice(); this.a.snap(C.sim.pos,this.aim); }
  update(dt,C){ const v=this.v, s=C.sim; grSpring1(this,'du',v.bias+v.lead*Math.sin(2*Math.PI*C.t/v.period),v.lag,1,dt); this.pos=C.rail(s.s+this.du);
    this.aim=this.a.go(C,s.pos,9,.9,7,.9,dt); grLook(this,this.pos,this.aim); grShake(this,.15*C.shakeK,C.t,1.6,6.1); this.fovS+=(grFrame(gr.len(gr.sub(this.pos,s.pos)),5,v.frame)-this.fovS)*Math.min(1,dt*3); this.fov=clamp(this.fovS,8,95); } }
class GRTV extends GRRig{ constructor(){ super('tv','Trackside TV','Track','Broadcast towers round the circuit: auto-cut to the next one, operator pan and zoom',[GRP('frame','Car size in frame',.08,.9,.01,.33),GRP('pan','Operator speed',1,12,.1,4.5),GRP('reach','Cut ahead',60,300,5,170,'m'),GRP('shake','Handheld',0,2,.05,.35)]);
    this.cur=-1; this.a=new GRFollow(); this.aim=[0,0,0]; this.fovS=30; this.held=0; }
  ds(C,i){ const T=C.T; let d=T.tv[i].s-C.sim.s; d=((d%T.L)+T.L)%T.L; if(d>T.L-70) d-=T.L; return d; }
  pick(C){ const T=C.T; let best=-1, bd=1e9; for(let i=0;i<T.tv.length;i++){ const d=this.ds(C,i); if(d>-40&&d<this.v.reach&&d<bd){ bd=d; best=i; } }
    if(best<0){ let dm=1e9; T.tv.forEach((c,i)=>{ const d=gr.len(gr.sub(c.eye,C.sim.pos)); if(d<dm){ dm=d; best=i; } }); } return best; }
  reset(C){ this.cur=this.pick(C); this.held=0; this.pos=C.T.tv[this.cur].eye.slice(); this.aim=C.sim.pos.slice(); this.a.snap(C.sim.pos,this.aim); }
  update(dt,C){ const T=C.T, s=C.sim; if(!T.tv.length) return; this.held+=dt; const d=this.cur>=0?this.ds(C,this.cur):-999;
    if(this.cur<0||(d<-45&&this.held>1.2)||d>this.v.reach+80){ const n=this.pick(C); if(n!==this.cur){ this.cur=n; this.held=0; this.a.snap(s.pos,s.pos); this.cutNow=true; } }
    this.pos=T.tv[this.cur].eye.slice(); const t=gr.ad(s.pos,s.vel,-.05); t[1]+=.5; this.aim=this.a.go(C,t,this.v.pan,.8,this.v.pan,.8,dt); grLook(this,this.pos,this.aim); grShake(this,this.v.shake*.3*C.shakeK,C.t,2.2,this.cur*1.7);
    const f=grFrame(gr.len(gr.sub(this.pos,this.aim)),5,this.v.frame); this.fovS+=(f-this.fovS)*Math.min(1,dt*(this.cutNow?99:2.5)); this.cutNow=false; this.fov=clamp(this.fovS,3,80); this.label='Tower '+(this.cur+1); } }
class GRDolly extends GRRig{ constructor(){ super('dolly','Dolly rail','Track','A camera cart on rails beside the longest straight, racing the car',[GRP('lead','Lead',-1,1.5,.05,.25,'s'),GRP('lag','Cart smoothing',.5,8,.1,2.2),GRP('frame','Car size in frame',.1,1,.01,.42),GRP('h','Camera height',.5,4,.05,1.8,'m')]);
    this.t=0; this.dd=0; this.ddV=0; this.a=new GRFollow(); this.aim=[0,0,0]; this.fovS=40; }
  carT(C){ const D=C.T.dolly, e=gr.sub(D.b,D.a); return gr.dot(gr.sub(C.sim.pos,D.a),e)/gr.dot(e,e); }
  reset(C){ this.dd=0; this.ddV=0; this.aim=C.sim.pos.slice(); this.a.snap(C.sim.pos,this.aim); }
  update(dt,C){ const D=C.T.dolly; if(!D) return; const len=gr.len(gr.sub(D.b,D.a)); grSpring1(this,'dd',C.sim.v*this.v.lead/len,this.v.lag,.95,dt); this.t=clamp(this.carT(C)+this.dd,0,1);
    this.pos=gr.lerp(D.a,D.b,this.t); this.pos[1]=Math.max(this.pos[1],C.ground(this.pos))+this.v.h; this.aim=this.a.go(C,C.sim.pos,10,.9,8,.9,dt); grLook(this,this.pos,this.aim); grShake(this,(.12+C.sim.v/56*.12)*C.shakeK,C.t,9,1.4);
    this.fovS+=(grFrame(gr.len(gr.sub(this.pos,C.sim.pos)),5,this.v.frame)-this.fovS)*Math.min(1,dt*3); this.fov=clamp(this.fovS,6,80); } }
class GRTop extends GRRig{ constructor(){ super('top','Top down','Track','Straight down from above, turning with the car',[GRP('h','Height',8,300,1,55,'m'),GRP('turn','Turn with car',0,1,1,1),GRP('fov','Field of view',10,90,1,40,'°')]); this.fl=new GRFollow(); }
  reset(C){ this.pos=gr.add(C.sim.pos,[0,this.v.h,0]); this.fl.snap(C.sim.pos,this.pos); }
  update(dt,C){ const w=gr.ad(C.sim.pos,C.sim.vel,.2); w[1]+=this.v.h; this.pos=this.fl.go(C,w,3.5,1,3,1,dt); this.f=[0,-1,0]; this.u=this.v.turn?grYaw(C.sim.heading):[0,0,-1]; this.fov=this.v.fov; } }
/* a tower that frames the car against the nearest waterfall: it stands beyond the road from the fall, at the point where the road passes closest to it */
class GRFallsTV extends GRRig{ constructor(){ super('fallsTV','Falls backdrop','Track','A tower beyond the road frames the car against the nearest waterfall as it passes',[GRP('back','Distance beyond the road',8,80,1,30,'m'),GRP('h','Tower height',1,30,.5,4,'m'),GRP('frame','Car size in frame',.05,.6,.01,.16),GRP('pan','Operator speed',1,12,.1,3.5)]);
    this.a=new GRFollow(); this.aim=[0,0,0]; this.fovS=30; this.cur=-1; }
  pick(C){ const T=C.T; let best=-1, bd=1e9; (C.falls||[]).forEach((F,i)=>{ if(!F.road) return; let d=F.road.s-C.sim.s; d=((d%T.L)+T.L)%T.L; if(d>T.L-120) d-=T.L; if(d>-90&&d<bd){ bd=d; best=i; } }); return best; }
  reset(C){ this.cur=this.pick(C); this.place(C); this.aim=C.sim.pos.slice(); this.a.snap(C.sim.pos,this.aim); }
  place(C){ const F=this.cur>=0?C.falls[this.cur]:null; if(!F){ this.pos=gr.ad(C.sim.pos,GR_UP,30); return; } const R=F.road, n=R.away, p=gr.ad(R.p,[n[0],0,n[1]],this.v.back); p[1]=C.ground(p)+this.v.h; this.pos=p; }
  update(dt,C){ const n=this.pick(C); if(n!==this.cur){ this.cur=n; this.a.snap(C.sim.pos,C.sim.pos); this.cutNow=true; } this.place(C); const t=gr.ad(C.sim.pos,GR_UP,.6); this.aim=this.a.go(C,t,this.v.pan,.85,this.v.pan,.85,dt);
    grLook(this,this.pos,this.aim); grShake(this,.2*C.shakeK,C.t,2,3.3); const f=grFrame(gr.len(gr.sub(this.pos,C.sim.pos)),5,this.v.frame); this.fovS+=(f-this.fovS)*Math.min(1,dt*(this.cutNow?99:2)); this.cutNow=false; this.fov=clamp(this.fovS,6,75);
    this.label=this.cur>=0?'Fall '+(this.cur+1):''; } }
/* the waterfall flyby: three shots per fall (push in, rise past the lip, cross the face), as the Waterfalls demo flies; without falls it circles the car high up */
class GRFlyby extends GRRig{ constructor(){ super('flyby','Waterfall flyby','Auto','Flies its own shots past every waterfall: push in, rise past the lip, cross the face',[GRP('shot','Shot length',3,16,.5,7,'s'),GRP('dist','Distance (× fall height)',.6,3,.05,1.4),GRP('fov','Field of view',25,90,1,52,'°')]);
    this.t=0; this.k=0; this.aim=[0,0,0]; }
  reset(){ this.t=0; }
  update(dt,C){ const L=C.falls||[], v=this.v; this.t+=dt; if(!L.length){ const a=C.t*.08; this.pos=C.floor(gr.add(C.sim.pos,[Math.cos(a)*90,45,Math.sin(a)*90]),20); grLook(this,this.pos,C.sim.pos); this.fov=v.fov; this.label=''; return; }
    if(this.t>v.shot){ this.t=0; this.k++; this.cutNow=true; } const n=L.length*3, i=this.k%n, F=L[Math.floor(i/3)], sh=i%3, u=this.t/v.shot, e=u*u*(3-2*u), H=Math.max(F.h,12), D=H*v.dist;
    const o=[F.dir[0],0,F.dir[1]], sd=[-F.dir[1],0,F.dir[0]], mid=gr.ad(F.lip,GR_UP,-H*.45), base=F.base; let a, b, ta;
    if(sh===0){ a=gr.ad(gr.ad(base,o,D*1.9),GR_UP,H*.28); b=gr.ad(gr.ad(base,o,D*.95),GR_UP,H*.42); ta=mid; }
    else if(sh===1){ a=gr.ad(gr.ad(base,o,D*.8),GR_UP,3); b=gr.ad(gr.ad(F.lip,o,D*.55),GR_UP,H*.35); ta=gr.lerp(mid,F.lip,e); }
    else { const c=gr.ad(gr.ad(base,o,D*1.05),GR_UP,H*.5); a=gr.ad(c,sd,-H*.9); b=gr.ad(c,sd,H*.9); ta=mid; }
    this.pos=C.floor(gr.lerp(a,b,e),2.5); grLook(this,this.pos,ta); grShake(this,.12*C.shakeK,C.t,1.3,2.7); this.fov=v.fov; this.label=['Push in','Rise past the lip','Across the face'][sh]+' · fall '+(Math.floor(i/3)+1); } }


/* Predator Engine · car camera rigs: the director, who cuts between them (camera/rigs_director.js, split out of camera/ge_cams.js in v136; the build joins the files in manifest order, so the code runs exactly as before) */
/* ---------- the director ---------- */
class GRDirector extends GRRig{ constructor(by){ super('director','Director','Auto','Cuts between all the cameras on its own: dolly on the straight, left behind for the jump, the falls backdrop near the falls',[GRP('shot','Shot length',2,12,.5,4.6,'s'),GRP('variety','Variety',0,1,.05,.7)]);
    this.by=by; this.sub=null; this.t=0; this.len=4; this.kind='director'; this.last=[]; }
  near(C,s0,a,b){ const T=C.T; let d=s0-C.sim.s; d=((d%T.L)+T.L)%T.L; if(d>T.L/2) d-=T.L; return d>a&&d<b; }
  choose(C,force){ const pool=[['chase',1],['loose',1.6],['sideF',.7],['sideB',.6],['mirror',.6],['wheel',.7],['hood',.5],['cockpit',.8],['bumper',.6],['nosePole',.5],['rail',1.3],['tv',1.2],['heli',.7],['drone',1],['splitter',.4],['wing',.4],['chaseFar',.5],...(this.extra||[])];   /* extra: the cinematic moves (ge_gamecams.js) */
    let id=force; const D=C.T.dolly, onD=D&&this.near(C,D.s1,10,9999)&&this.near(C,D.s0,-9999,-10);
    if(!id&&onD&&C.rnd()<.6) id=C.rnd()<.6?'dolly':'tv';
    if(!id&&(C.falls||[]).some(F=>F.road&&this.near(C,F.road.s,-20,160))&&!this.last.includes('fallsTV')) id='fallsTV';
    if(!id){ const cand=pool.filter(([k])=>!this.last.includes(k)), tot=cand.reduce((a,b)=>a+b[1],0); let r=C.rnd()*tot; for(const [k,w] of cand){ r-=w; if(r<=0){ id=k; break; } } id=id||'chase'; }
    this.last.push(id); if(this.last.length>4) this.last.shift(); const R=this.by[id]; if(R.kind!=='mount'&&R.kind!=='director'&&!(id==='left'&&R.state!=='follow')) R.reset(C); this.sub=R; this.t=0; this.len=this.v.shot*(1+(C.rnd()-.5)*this.v.variety)*(id==='fallsTV'?1.6:1); this.cutNow=true; }
  event(t){ if(t==='spin') this.pending='left'; }
  update(dt,C){ this.t+=dt; const T=C.T, nearJump=T.lip>=0&&this.near(C,T.lip,25,130);
    if(this.pending){ this.choose(C,this.pending); this.pending=null; this.len=5; }
    else if(!this.sub) this.choose(C);
    else if(nearJump&&this.sub.id!=='left'){ if(this.by.left.state!=='dropped') this.by.left.reset(C); this.choose(C,'left'); this.len=6.5; }
    else if(this.t>this.len&&!(this.sub.id==='left'&&this.by.left.state!=='follow')) this.choose(C);
    const r=this.sub; this.pos=r.pos; this.f=r.f; this.u=r.u; this.fov=r.fov; this.interior=r.interior; this.label=r.name+(r.label?' · '+r.label:''); } }



/* Predator Engine · car camera rigs: the camera system part, its steps and the car pass (camera/rigs_system.js, split out of camera/ge_cams.js in v136; the build joins the files in manifest order, so the code runs exactly as before) */
/* the car camera rigs (v131): a part of the camera system; its own state (rigCur, rigs, rigEl, rigLabel, rigCtx, rigsReady, _rigSub, _joltSub) lives in the system, everything else is reached through the engine (this.G) */
Predator.part("camera",{fields:["rigCur", "rigs", "rigEl", "rigLabel", "rigCtx", "rigsReady", "_rigSub", "_joltSub"],methods:{
  rigsBuild(){ const K=this.G.car.K, list=[]; for(const m of grMountDefs(K)) list.push(new GRMount(m));
    list.push(new GRChase('chase','Chase','The standard third-person spring arm',{dist:6.2,h:1.9,lag:4.2,yawLag:3.5,ahead:3,fov:62,sf:9,shake:.4}),new GRChase('chaseFar','Far chase','Further back and higher, steadier',{dist:12.5,h:3.8,lag:2.6,yawLag:2.2,ahead:6,fov:52,sf:5,shake:.25}));
    list.push(new GRLoose(),new GRLeft(),new GRDrone(),new GRHeli(),new GROrbit(),new GRRail(),new GRTV(),new GRDolly(),new GRTop(),new GRFallsTV(),new GRFlyby());
    const by={}; list.forEach(r=>by[r.id]=r); const d=new GRDirector(by); list.unshift(d); by.director=d; this.rigs={list,by};
    const E=this.G.events; if(!this._rigSub){ this._rigSub=true; for(const [n,t] of [['vehicle.jump','jump'],['vehicle.land','land'],['vehicle.spin','spin'],['vehicle.spinEnd','spinEnd']]) E.on(n,()=>{ if(!this.rigs) return; for(const r of this.rigs.list) r.event(t); }); }
    this.G.rigsTrack(); this.rigCur=null; },
  rigsRemount(){ if(!this.rigs) return; for(const m of grMountDefs(this.G.car.K)){ const r=this.rigs.by[m[0]], fresh=new GRMount(m); r.def=fresh.def; r.params=fresh.params; Object.assign(r.v,fresh.def); } },
  /* the track furniture: the flying camera's rail, TV towers on the outside of the bends, the dolly beside the longest straight, and for each fall the road's closest point */
  rigsTrack(){ const T=this.G.trk; if(!T||!this.rigs) return; const n=T.n, w=k=>(k%n+n)%n; let cx=0, cz=0; for(let k=0;k<n;k++){ cx+=T.X[k]; cz+=T.Z[k]; } cx/=n; cz/=n;
    const side=k=>{ const a=T.yaw[k], lx=Math.cos(a), lz=-Math.sin(a); return (T.X[k]-cx)*lx+(T.Z[k]-cz)*lz>0?1:-1; };   /* +1: the car's left is the outside of the loop */
    T.railAt=s=>{ const k=w(Math.round(s/T.DS)), a=this.G.tYaw(s), sg=side(k), lx=Math.cos(a)*sg, lz=-Math.sin(a)*sg, x=this.G.tf(T.X,s)+lx*15, z=this.G.tf(T.Z,s)+lz*15, y=this.G.tf(T.Y,s)+7+4*Math.sin(s/95); return [x,Math.max(y,this.G.camGround([x,0,z])+4),z]; };
    T.tv=[]; const cnt=Math.max(5,Math.round(T.L/230)); for(let i=0;i<cnt;i++){ let k=Math.round(i*n/cnt); let bk=k, bv=0; for(let d=-25;d<=25;d++){ const q=w(k+d), c=Math.abs(T.kD[q]); if(c>bv){ bv=c; bk=q; } }   /* the tightest bend nearby */
      const a=T.yaw[bk], sg=-(Math.sign(T.kD[bk])||1), lx=Math.cos(a)*sg, lz=-Math.sin(a)*sg; let x=T.X[bk]+lx*24, z=T.Z[bk]+lz*24; if(this.G.waterAt(x,z)>this.G.hAt(x,z)){ x=T.X[bk]-lx*20; z=T.Z[bk]-lz*20; }
      T.tv.push({s:bk*T.DS,eye:[x,this.G.camGround([x,0,z])+9,z]}); } T.tv.sort((a,b)=>a.s-b.s);
    let bs=-1, bl=0; for(let k=0;k<n;k++){ let L=0; while(L<n&&Math.abs(T.kD[w(k+L)])<.004) L++; if(L>bl){ bl=L; bs=k; } }
    if(bl>30){ const k0=w(bs+4), k1=w(bs+bl-4), sg=-side(k0), a=T.yaw[k0], lx=Math.cos(a)*sg*5.6, lz=-Math.sin(a)*sg*5.6;   /* on the shoulder, clear of the plants */ T.dolly={s0:k0*T.DS,s1:(bs+bl-4)*T.DS,a:[T.X[k0]+lx,T.Y[k0],T.Z[k0]+lz],b:[T.X[k1]+lx,T.Y[k1],T.Z[k1]+lz]}; } else T.dolly=null;
    this.G.rigsFalls(); },
  rigsFalls(){ const T=this.G.trk; if(!T||!this.G.falls) return; for(const F of this.G.falls){ let bd=1e18, bk=0; for(let k=0;k<T.n;k++){ const d=(T.X[k]-F.base[0])**2+(T.Z[k]-F.base[2])**2; if(d<bd){ bd=d; bk=k; } }
      const away=[T.X[bk]-F.base[0],T.Z[bk]-F.base[2]], l=Math.hypot(away[0],away[1])||1; F.road=Math.sqrt(bd)<420?{s:bk*T.DS,p:[T.X[bk],T.Y[bk],T.Z[bk]],away:[away[0]/l,away[1]/l]}:null; } },
  camGround(p){ return Math.max(this.G.hAt(p[0],p[2]),this.G.waterAt(p[0],p[2]),this.G.baseWater?0:-1e9); },
  rigsUpdate(dt,P){ if(!this.G.carOn){ this.rigCur=null; return; } if(!this.rigs) this.G.rigsBuild(); const C=this.rigCtx||(this.rigCtx={}), S=this.G.carSim;
    Object.assign(C,{rnd:()=>geRnd(),sim:S,T:this.G.trk,t:this.G.time,falls:this.G.falls,shakeK:P.rigShake??1,jolt:Math.max(0,(C.jolt||0)-dt*2.5),rail:s=>this.G.trk.railAt(s),ground:p=>this.G.camGround(p),floor:(p,h)=>{ const g=this.G.camGround(p)+h; if(p[1]<g) p[1]=g; return p; }});
    if(!this._joltSub){ this._joltSub=true; this.G.events.on('vehicle.land',d=>{ if(this.rigCtx) this.rigCtx.jolt=Math.min(1.5,(d.impact||0)*.12); }); }
    this.G.carMats(); C.body=this.G.car.body; this.rigs.by.director.v.shot=P.shotLen??4.6;
    if(!this.rigsReady){ this.rigsReady=true; for(const r of this.rigs.list) if(r.kind!=='director') r.reset(C); }
    for(const r of this.rigs.list) if(r.kind!=='director') r.update(dt,C); const d=this.rigs.by.director; d.update(dt,C);
    const R=this.rigs.list[Math.max(0,GE_RIG_NAMES.indexOf(P.carRig))]||d; if(R!==this.rigCur){ if(R.kind!=='mount'&&R.kind!=='director') R.reset(C); this.rigCur=R; this.G.rigCutNow(R); }
    if(R.cutNow||(R===d&&d.cutNow)){ R.cutNow=false; d.cutNow=false; this.G.rigCutNow(R); } this.rigLabel=R.label||R.name;
    if(this.rigEl) this.G.rigUI(P); },
  rigCutNow(R){ this.G.taaCut=true; this.G.events.emit('camera.cut',{rig:R.id,label:R.label||R.name}); },
  rigNext(P,d){ const i=GE_RIG_NAMES.indexOf(P.carRig); P.carRig=GE_RIG_NAMES[((i<0?0:i)+d+GE_RIG_NAMES.length)%GE_RIG_NAMES.length]; if(typeof refresh==='function'){ refresh(['carRig']); save(); } },
  /* the on-screen switcher in the car cameras mode: tally, camera number and name, hint; previous, next, director, spin out, back to orbit */
  rigOverlay(on){ const old=document.getElementById('geRigUI'); if(old) old.remove(); this.rigEl=null; if(!on) return; const P=state.game_engine.fx;
    const root=document.createElement('div'); root.id='geRigUI'; root.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:30;font:600 13px system-ui,-apple-system,sans-serif;color:#fff;user-select:none;-webkit-user-select:none';
    const pill='position:absolute;pointer-events:auto;touch-action:none;display:flex;align-items:center;justify-content:center;gap:6px;border-radius:999px;background:rgba(14,15,18,.62);border:1px solid rgba(255,255,255,.2);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);';
    const head=document.createElement('div'); head.style.cssText=pill+'left:50%;top:58px;transform:translateX(-50%);padding:6px 14px 6px 10px;max-width:calc(100vw - 24px);pointer-events:none;white-space:nowrap';
    head.innerHTML='<span style="width:10px;height:10px;border-radius:50%;background:#ff3b30;box-shadow:0 0 8px #ff3b30;flex:none"></span><span data-n style="background:#ff3b30;border-radius:3px;padding:0 5px;font-variant-numeric:tabular-nums"></span><span data-t style="overflow:hidden;text-overflow:ellipsis"></span>';
    root.appendChild(head); const hint=document.createElement('div'); hint.style.cssText='position:absolute;left:50%;top:94px;transform:translateX(-50%);font:500 12px system-ui,sans-serif;color:rgba(255,255,255,.85);text-shadow:0 1px 3px rgba(0,0,0,.7);white-space:nowrap;max-width:calc(100vw - 24px);overflow:hidden;text-overflow:ellipsis'; root.appendChild(hint);
    const btn=(css,label,fn)=>{ const b=document.createElement('button'); b.type='button'; b.textContent=label; b.style.cssText=pill+'color:#fff;font:600 13px system-ui,sans-serif;'+css; b.addEventListener('pointerdown',e=>{ e.preventDefault(); e.stopPropagation(); fn(); }); root.appendChild(b); return b; };
    btn('left:14px;bottom:118px;width:52px;height:52px;','◀',()=>this.G.rigNext(P,-1)); btn('left:74px;bottom:118px;width:52px;height:52px;','▶',()=>this.G.rigNext(P,1));
    const dir=btn('right:14px;bottom:118px;height:46px;padding:0 16px;','Director',()=>{ P.carRig=GE_RIG_NAMES[0]; if(typeof refresh==='function'){ refresh(['carRig']); save(); } });
    btn('right:14px;bottom:172px;height:46px;padding:0 16px;','Spin out',()=>this.G.carSpin());
    btn('left:50%;top:14px;transform:translateX(-50%);padding:7px 14px;display:none;','Orbit camera',()=>{ P.camMode=GE_CAM[0]; this.G.playSync(P); if(typeof refresh==='function'){ refresh(['camMode']); save(); } });
    this.rigEl={root,n:head.querySelector('[data-n]'),t:head.querySelector('[data-t]'),hint,dir,key:''}; document.body.appendChild(root); },
  rigUI(P){ const E=this.rigEl, i=Math.max(0,GE_RIG_NAMES.indexOf(P.carRig)), R=this.rigCur, D=R&&R.kind==='director'?R.sub:R, k=i+'|'+(R?this.rigLabel:'')+'|'+(D?D.id:''); if(!R||k===E.key) return; E.key=k;
    E.n.textContent='CAM '+String(i+1).padStart(2,'0'); E.t.textContent=R.kind==='director'?'Director · '+this.rigLabel:this.rigLabel; E.hint.textContent=(D&&D.hint)||''; E.dir.style.background=R.kind==='director'?'rgba(255,59,48,.75)':'rgba(14,15,18,.62)'; },
  rigHud(){ const R=this.rigCur; return R?'car camera: '+(R.kind==='director'?'director → ':'')+this.rigLabel+' · '+Math.round(R.fov)+'°':''; },
}});
/* the engine's camera follows the live rig: playView reports a short camera distance round the car (detail levels, depth range); playCam places the eye, the aim and the roll */
{ const G=GameEngine, pv=G.playView, pc=G.playCam, ps=G.playSync, zm=G.zoom, ptr=G.pointer;
  G.playView=function(P){ if(P.camMode===GE_CAM[4]&&this.rigCur&&this.carOn){ const Q=Object.create(P), R=this.rigCur, C=this.carSim; Q.camDist=clamp(gr.len(gr.sub(R.pos,C.pos)),3,4000); Q.tx=C.pos[0]; Q.tz=C.pos[2]; Q.pitch=clamp(-Math.asin(clamp(R.f[1],-1,1))/GR_D2R,4,80); Q.fov=clamp(R.fov,3,120);
      this.zNear=R.kind==='mount'||R.interior?(R.interior?.06:.1):R.kind==='chase'||R.kind==='orbit'||R.kind==='game'?.25:null; return Q; } this.zNear=null; return pv.call(this,P); };
  G.playCam=function(P,eye,ta){ if(P.camMode===GE_CAM[4]&&this.rigCur&&this.carOn){ const R=this.rigCur; eye[0]=R.pos[0]; eye[1]=R.pos[1]; eye[2]=R.pos[2]; ta[0]=R.pos[0]+R.f[0]; ta[1]=R.pos[1]+R.f[1]; ta[2]=R.pos[2]+R.f[2]; this.camUp=R.u.slice(); this.rigFree=true; return; } this.rigFree=false; return pc.call(this,P,eye,ta); };
  G.playSync=function(P){ const car=P.camMode===GE_CAM[4]; if(car){ const Y=this.playInit(); if(Y.on){ Y.on=false; } if(Y.fly){ Y.fly=false; this.camUp=null; } if(Y.ui){ Y.ui=''; this.playUI(''); } if(!this.rigEl) this.rigOverlay(true); return; }
    if(this.rigEl) this.rigOverlay(false); this.camUp=null; return ps.call(this,P); };
  G.zoom=function(f,P){ if(P&&P.camMode===GE_CAM[4]&&this.rigCur&&this.rigCur.id==='orbit'){ this.rigCur.input(0,0,Math.log(1/f)); return null; } return zm.call(this,f,P); };
  G.pointer=function(e,P){ if(P&&P.camMode===GE_CAM[4]){ if(this.rigCur&&this.rigCur.id==='orbit'&&!e.first) this.rigCur.input(e.dx*900,-e.dy*400,0); return; } return ptr.call(this,e,P); }; }
/* signed in with the core: the car drives after the effects and before the player step; the rigs run after the player step; the car is its own pass after the
   world (into the scene buffer, with depth), its shadow goes into the near cascades from the shadow pass */
Predator.system('camera',{file:'ge_cams.js'});
Predator.step('vehicles','drive the car',function(dt,t,P){ this.carUpdate(dt,P); },95);
Predator.step('camera','car camera rigs',function(dt,t,P){ const on=P.camMode===GE_CAM[4]; if(on&&!this.rigEl) this.playSync(P); if(!on&&this.rigEl) this.rigOverlay(false); if(on) this.rigsUpdate(dt,P); else this.rigCur=null; },105);
Predator.busyIf('vehicles',function(P){ return this.carLoading?'loading the car':''; });
Predator.freshIf('vehicles',function(){ this.carSim=null; this.rigsReady=false; this.rigCur=null; });
Object.assign(GameEngine,{ passVehicles(X){ const {P,geoOn,fin,U,g}=X; if(!geoOn||!fin||!this.carOn) return; target(g); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); this.vehDraw(P,U,false); this.pm('car'); },
  passRigStat(X){ if(this.stat&&this.stat!==this._statX){ const ex=[this.carHud(),this.rigHud(),this.fallsHud(),this.seaHud?this.seaHud():'',this.boatHud?this.boatHud():''].filter(Boolean); if(ex.length) this.stat+=' || '+ex.join(' \u00b7 '); this._statX=this.stat; } } });
Predator.pass({fn:'passVehicles',sys:'vehicles',label:'car',reads:'P geoOn fin U g',makes:'',at:101});
Predator.pass({fn:'passRigStat',sys:'gui',label:null,reads:'',makes:'',at:165});


/* =====================================================================
   Predator Engine · game cameras, cinematic moves, shared shake and screen effects (the rest of the Camera Systems Lab: its gamecams.js and postfx.js)
     Game       3rd person and 1st person cameras built the way games build them. Both: attach strength (a soft spring arm up to a camera welded to the car),
                free look by dragging that re-centres on its own, aim zoom. 3rd person: separate position and rotation stiffness, a yaw dead zone, look-ahead,
                shoulder offset, ground collision (pulls in fast, eases out), speed pull-back and speed FOV. 1st person: the driver's head leans and nods with
                the g-forces, looks into turns, bobs with the road, dips on landings, steadies the horizon and kicks the FOV on acceleration.
     Cinematic  crane (jib), whip pan, dolly zoom (vertigo), bullet time (slows the whole scene while circling the car), tracking car, flyover reveal. Letterboxed.
     Shake      one trauma value shared by every camera (0–1, shake follows trauma², so small knocks stay small): landings, spins, kerbs and grass, Hit and
                Recoil add to it and it drains on its own; each game camera scales it.
     Screen     each camera asks for its own speed blur, colour fringe, vignette, grain and letterbox (rig.fx); the hit flash comes from the trauma. The page's
                post pass draws them (cur.camFx); nothing changes in the picture when the car cameras are off or Screen effects is off.
   Budget: eight more small rig updates a frame while the car cameras are on; the screen effects add ten texture reads per pixel only while a camera asks for blur or fringe.
   ===================================================================== */
const GG_SPD=56, GG_BARS=.11;
const ggSS=(a,b,x)=>{ const t=clamp((x-a)/(b-a),0,1); return t*t*(3-2*t); }, ggEase=t=>t*t*(3-2*t);
/* turn a rig's view the way three.js turns a camera by an Euler 'YXZ': yaw round its up, then pitch round its right (+ looks up), then roll round its forward */
function ggTurn(o,yaw,pitch,roll){ if(yaw) o.f=gr.rot(o.f,o.u,yaw); const r=gr.nrm(gr.crs(o.f,o.u)); if(pitch){ o.f=gr.rot(o.f,r,pitch); o.u=gr.rot(o.u,r,pitch); } if(roll) o.u=gr.rot(o.u,o.f,-roll); o.f=gr.nrm(o.f); o.u=gr.nrm(o.u); }

/* ---------- the shared shake ---------- */
class GGTrauma{ constructor(){ this.t=0; this.kick=0; this.kickV=0; this.flash=0; this.flashC=[1,1,1]; }
  add(x){ this.t=Math.min(1,this.t+x); }
  hit(x=.55){ this.add(x); this.flash=Math.max(this.flash,.55); this.flashC=[1,.25,.2]; }
  recoil(x=1){ this.kickV+=9*x; this.add(.18*x); }   /* a sharp pitch kick that springs back (degrees) */
  update(dt,sim,onRoad){ const s=sim.v/GG_SPD; this.t=Math.max(0,this.t-dt*.9);
    if(!sim.air) this.t=Math.max(this.t,.1*s*s);   /* speed rumble keeps a floor under it */
    if(onRoad===false&&sim.v>8&&!sim.air) this.add(dt*.9);   /* off the tarmac: kerbs and grass */
    grSpring1(this,'kick',0,14,.55,dt); this.flash=Math.max(0,this.flash-dt*2.4); }
  /* on a rig: rotation (degrees at full trauma) and a little movement (metres at full trauma) in the camera's own axes */
  apply(r,t,k,deg=6,m=.08,f=17){ const a=this.t*this.t*k;
    if(a>0){ ggTurn(r,grNoise(t*f,7)*deg*a*GR_D2R,grNoise(t*f,1)*deg*a*GR_D2R,grNoise(t*f,13)*deg*.6*a*GR_D2R);
      const rt=gr.nrm(gr.crs(r.f,r.u)), x=grNoise(t*f*.8,3)*m*a, y=grNoise(t*f*.8,5)*m*a, z=grNoise(t*f*.8,11)*m*a; r.pos=gr.ad(gr.ad(gr.ad(r.pos,rt,x),r.u,y),r.f,-z); }
    if(this.kick) ggTurn(r,0,this.kick*GR_D2R,0); } }

/* free look by dragging: yaw and pitch offsets that drift back to centre after a pause */
class GGLook{ constructor(){ this.yaw=0; this.pitch=0; this.idle=9; }
  input(dx,dy){ this.yaw-=dx*.006; this.pitch=clamp(this.pitch-dy*.004,-1,1); this.idle=0; }
  update(dt,delay){ this.idle+=dt; if(this.idle>delay){ const k=Math.min(1,dt*3.2); this.yaw=grWrap(this.yaw)*(1-k); this.pitch*=1-k; } } }

/* ---------- game · third person ---------- */
class GGTps extends GRRig{ constructor(){ super('tps','3rd person','Game','A game’s third-person camera: attach strength, dead zone, look-ahead, shoulder, collision, free look (drag), aim zoom',[
      GRP('attach','Attach strength (0 spring arm → 1 welded)',0,1,.01,.3),GRP('dist','Distance',2,15,.1,5.6,'m'),GRP('height','Height',.3,5,.05,1.65,'m'),GRP('shoulder','Shoulder offset',-2,2,.05,.55,'m'),
      GRP('posK','Position stiffness',.5,20,.1,5),GRP('rotK','Rotation stiffness',.5,20,.1,7),GRP('dead','Yaw dead zone',0,30,.5,4,'°'),GRP('lead','Look-ahead',0,1.5,.05,.35,'s'),
      GRP('collide','Collision (pull in at the ground)',0,1,1,1),GRP('pull','Speed pull-back',0,6,.1,2.2,'m'),GRP('fov','Field of view',30,110,1,66,'°'),GRP('speedFov','Speed FOV',0,30,1,10,'°'),
      GRP('aimFov','Aim zoom FOV',10,60,1,42,'°'),GRP('recenter','Free-look re-centre after',.2,6,.1,1.5,'s'),GRP('trauma','Shake (× trauma)',0,2,.05,1),GRP('blur','Speed blur',0,2,.05,.8)]);
    this.kind='game'; this.yaw=0; this.yawV=0; this.fl=new GRFollow(); this.lk=new GGLook(); this.col=1; this.aimK=0; this.aim=[0,0,0]; this.fx={}; }
  input(dx,dy){ this.lk.input(dx,dy); }
  want(C,yaw=this.yaw){ const v=this.v, s=C.sim, d=(v.dist+v.pull*s.v/GG_SPD)*this.col*(1-.25*this.aimK), f=grYaw(yaw+this.lk.yaw), left=[f[2],0,-f[0]];
    return gr.ad(gr.ad(gr.ad(s.pos,f,-d*Math.cos(this.lk.pitch*.6)),GR_UP,v.height+d*Math.sin(this.lk.pitch*.6)),left,-v.shoulder*(1+this.aimK*.5)); }
  reset(C){ this.yaw=C.sim.heading; this.yawV=0; this.col=1; this.pos=this.want(C); this.fl.snap(C.sim.pos,this.pos); }
  update(dt,C){ const v=this.v, s=C.sim; this.lk.update(dt,v.recenter); this.aimK+=((C.aiming?1:0)-this.aimK)*Math.min(1,dt*8);
    /* rotation follow with a dead zone: only the part of the heading change beyond the zone pulls the camera round */
    let err=grWrap(s.heading-this.yaw); const dz=v.dead*GR_D2R; err=Math.abs(err)<=dz?0:err-Math.sign(err)*dz;
    const o={y:0,yV:this.yawV}; grSpring1(o,'y',err,v.rotK,1,dt); this.yaw+=o.y; this.yawV=o.yV;
    const soft=this.fl.go(C,this.want(C),v.posK,.95,v.posK*.8,.9,dt), rigid=this.want(C,s.heading); this.pos=gr.lerp(soft,rigid,v.attach*v.attach);
    this.aim=gr.ad(gr.ad(s.pos,GR_UP,1.1),s.vel,v.lead); const ad=gr.sub(this.aim,s.pos); if(gr.len(ad)>14) this.aim=gr.ad(s.pos,gr.nrm(ad),14);
    /* collision: march from the car to the camera; if the ground cuts the line, pull in fast and ease back out slowly */
    const a=gr.ad(s.pos,GR_UP,1); let hit=1; if(v.collide) for(let i=1;i<=12;i++){ const w=gr.lerp(a,this.pos,i/12); if(w[1]<C.ground(w)+.35){ hit=Math.max(.25,(i-1)/12); break; } }
    this.col+=(hit-this.col)*Math.min(1,dt*(hit<this.col?14:1.6)); if(hit<1) this.pos=gr.lerp(a,this.pos,hit);
    C.floor(this.pos,.3); grLook(this,this.pos,this.aim); C.trauma.apply(this,C.t,v.trauma*C.shakeK);
    const sp=s.v/GG_SPD; this.fov=v.fov+v.speedFov*sp+(v.aimFov-v.fov)*this.aimK; this.fx={blur:v.blur*sp*sp*.7,vig:.22+.25*this.aimK,ca:.25*C.trauma.t+.15*sp*sp*v.blur}; } }

/* ---------- game · first person (the driver's head) ---------- */
class GGFps extends GRRig{ constructor(K){ super('fps','1st person','Game','The driver’s head: g-force lean and nod, look into the turn, road bob, landing dip, horizon steadying, free look (drag), aim zoom',[
      GRP('attach','Attach strength (head stiffness)',0,1,.01,.55),GRP('g','G-force head motion',0,3,.05,1),GRP('turn','Look into the turn',0,3,.05,1),GRP('bob','Road bob',0,3,.05,.7),
      GRP('dip','Landing dip',0,3,.05,1),GRP('level','Horizon steadying',0,1,.01,.45),GRP('fov','Field of view',40,120,1,76,'°'),GRP('kick','Acceleration FOV kick',0,20,.5,7,'°'),
      GRP('aimFov','Aim zoom FOV',10,60,1,38,'°'),GRP('recenter','Free-look re-centre after',.2,6,.1,1.2,'s'),GRP('trauma','Shake (× trauma)',0,2,.05,1),GRP('blur','Speed blur',0,2,.05,.5)],{interior:true});
    this.kind='game'; this.K=K; this.h=[0,0,0]; this.hV=[0,0,0]; this.lk=new GGLook(); this.yawL=0; this.aimK=0; this.kickF=0; this.fx={}; }
  setK(K){ this.K=K; }
  input(dx,dy){ this.lk.input(dx,dy); }
  event(type,d){ if(type==='land'&&d) this.hV[1]-=Math.min(3.5,(d.impact||4)*.3)*this.v.dip; }   /* the engine's own land event (with the impact) calls this; the plain one does not */
  reset(){ this.h=[0,0,0]; this.hV=[0,0,0]; }
  update(dt,C){ const v=this.v, s=C.sim, K=this.K, B=C.body; this.lk.update(dt,v.recenter); this.aimK+=((C.aiming?1:0)-this.aimK)*Math.min(1,dt*8);
    /* the head on its neck, in the car's own frame (+x left, +z forward): pushed against the g-forces and sprung back, stiffer the more it is attached */
    const w=3+16*v.attach, g=v.g*.012, sp=s.v/GG_SPD, bob=v.bob*(s.air?0:1)*(.004+.012*sp)*(grNoise(C.t*9,3)+.5*Math.sin(C.t*23));
    grSpringV(this.h,this.hV,[-s.accLat*g,-Math.abs(s.accLong)*g*.25+bob,-s.accLong*g],w,.6,dt);
    this.pos=GM.pt(B,gr.add(K.eye,this.h)); this.f=gr.nrm(GM.dir(B,[0,0,1])); this.u=gr.nrm(GM.dir(B,[0,1,0]));
    /* where the eyes point: the car's forward, turned into the bend, nodded by braking, rolled with the lean; then steadied toward a level horizon */
    this.yawL+=(clamp(s.yawRate*.32*v.turn,-.5,.5)-this.yawL)*Math.min(1,dt*4);
    ggTurn(this,this.yawL+this.lk.yaw,clamp(-s.accLong*.006*v.g,-.12,.12)+this.lk.pitch,clamp(s.accLat*.006*v.g,-.15,.15));
    if(v.level>0){ const o={}; grLook(o,this.pos,gr.add(this.pos,this.f)); this.u=gr.nrm(gr.lerp(this.u,o.u,v.level)); }
    C.trauma.apply(this,C.t,v.trauma*C.shakeK*.8,5,.02,19);
    this.kickF+=(clamp(s.accLong/6,0,1)-this.kickF)*Math.min(1,dt*3);
    this.fov=v.fov+v.kick*this.kickF+6*sp*sp+(v.aimFov-v.fov)*this.aimK; this.fx={blur:v.blur*sp*sp*.8,vig:.3+.2*this.aimK,ca:.3*C.trauma.t}; } }

/* ---------- cinematic ---------- */
/* a spot on the track ahead of the car, on the outside of the bend there (+1 = the car's left); how far the car is past a spot (+ = past) */
const ggAhead=(C,ahead)=>{ const T=C.T, s=(C.sim.s+ahead)%T.L, k=C.kAt(s); return {s,side:k>0?-1:1}; };
const ggPast=(C,s)=>{ const L=C.T.L; let d=C.sim.s-s; d=((d%L)+L)%L; if(d>L/2) d-=L; return d; };
class GGCrane extends GRRig{ constructor(){ super('crane','Crane (jib)','Cinematic','A jib arm beside the track rises and swings as the car passes, from road level to a high look down the road',[
      GRP('ahead','Set up ahead',60,300,5,140,'m'),GRP('reach','Boom height',4,30,.5,16,'m'),GRP('off','Distance from the road',6,30,.5,12,'m'),GRP('frame','Car size in frame',.08,.7,.01,.26)]);
    this.spot=null; this.aim=[0,0,0]; this.fovS=40; this.fx={bars:GG_BARS,vig:.3}; }
  reset(C){ this.spot=ggAhead(C,this.v.ahead); this.cut=true; this.cutNow=true; }
  update(dt,C){ if(!this.spot||ggPast(C,this.spot.s)>70) this.reset(C); const d=ggPast(C,this.spot.s), k=ggSS(-80,50,d), v=this.v;
    const p=C.surf(this.spot.s+clamp(-d*.12,-7,7),this.spot.side*(v.off+3*k),0); p[1]=Math.max(p[1],C.ground(p))+1.2+(v.reach-1.2)*k; this.pos=p;
    this.aim=gr.lerp(this.aim,gr.ad(C.sim.pos,GR_UP,.6),this.cut?1:Math.min(1,dt*6)); grLook(this,this.pos,this.aim);
    const f=grFrame(gr.len(gr.sub(this.pos,C.sim.pos)),5,v.frame); this.fovS+=(f-this.fovS)*Math.min(1,dt*(this.cut?99:2)); this.fov=clamp(this.fovS,8,80); this.cut=false; } }
class GGWhip extends GRRig{ constructor(){ super('whip','Whip pan','Cinematic','A tripod at the roadside holds on the approach, then whips round after the car as it flashes past, overshooting',[
      GRP('ahead','Set up ahead',60,300,5,150,'m'),GRP('off','Distance from the road',3,15,.5,5.5,'m'),GRP('fov','Lens (field of view)',10,70,1,30,'°'),GRP('snap','Whip speed',4,30,.5,16),GRP('over','Overshoot',0,.9,.01,.45)]);
    this.spot=null; this.aim=[0,0,0]; this.aimV=[0,0,0]; this.fx={bars:GG_BARS,vig:.3}; }
  reset(C){ const T=C.T; this.spot=ggAhead(C,this.v.ahead); const p=C.surf(this.spot.s,this.spot.side*(T.road.w/2+this.v.off),0); p[1]=C.ground(p)+1.9; this.pos=p;   /* 1.9 m (the lab's 1.25 m sat in this world's roadside grass) */
    this.aim=C.surf((this.spot.s-60+T.L)%T.L,0,.6); this.aimV=[0,0,0]; this.cutNow=true; }
  update(dt,C){ if(!this.spot||ggPast(C,this.spot.s)>60) this.reset(C); const near=Math.abs(ggPast(C,this.spot.s))<28, v=this.v;
    grSpringV(this.aim,this.aimV,gr.ad(C.sim.pos,GR_UP,.6),near?v.snap:2.2,near?1-v.over:1,dt); grLook(this,this.pos,this.aim); this.fov=v.fov;
    const sw=gr.len(this.aimV)/Math.max(1,gr.len(gr.sub(this.pos,this.aim)));   /* how fast the camera turns (rad/s): motion blur */
    this.fx={bars:GG_BARS,vig:.3,blur:clamp(sw*.12,0,1.4)}; } }
class GGVertigo extends GRRig{ constructor(){ super('vertigo','Dolly zoom','Cinematic','Vertigo: the camera pulls back as the lens zooms in, so the car stays the same size while the world stretches behind it',[
      GRP('near','Closest',3,15,.5,5,'m'),GRP('far','Furthest',15,80,1,34,'m'),GRP('period','Cycle',3,16,.5,8,'s'),GRP('frame','Car size in frame',.15,.9,.01,.46),GRP('height','Height',.3,5,.05,1.2,'m')]);
    this.ph=0; this.yaw=0; this.fx={bars:GG_BARS,vig:.35}; }
  reset(C){ this.ph=0; this.yaw=C.sim.heading; }
  update(dt,C){ const v=this.v, s=C.sim; this.ph=(this.ph+dt/v.period)%1; const e=ggEase(.5-.5*Math.cos(this.ph*Math.PI*2)), d=v.near+(v.far-v.near)*e;
    this.yaw=s.heading-grWrap(s.heading-this.yaw)*Math.exp(-4*dt); this.pos=C.floor(gr.ad(gr.ad(s.pos,grYaw(this.yaw),-d),GR_UP,v.height),.3);
    grLook(this,this.pos,gr.ad(s.pos,GR_UP,.55)); this.fov=grFrame(gr.len(gr.sub(this.pos,s.pos)),4.6,v.frame); } }
class GGBullet extends GRRig{ constructor(){ super('bullet','Bullet time','Cinematic','Time slows to a crawl while the camera circles the car low, then speeds back up',[
      GRP('radius','Radius',3,15,.1,6.5,'m'),GRP('height','Height',.2,5,.05,.8,'m'),GRP('turn','Turns per shot',.25,2,.05,1),GRP('slow','Time scale',.05,1,.01,.22),GRP('shot','Shot length (real time)',2,12,.5,6,'s'),GRP('fov','Field of view',20,90,1,46,'°')]);
    this.a=0; this.t=0; this.timeK=1; this.fx={bars:GG_BARS,vig:.4}; }
  reset(){ this.t=0; this.a=0; }
  update(dt,C){ const v=this.v, s=C.sim, real=dt/Math.max(.02,this.timeK); this.t=(this.t+real)%v.shot; const u=this.t/v.shot;
    this.timeK=1-(1-v.slow)*ggSS(0,.18,u)*ggSS(1,.82,u);   /* ramps down, holds, ramps back up (the engine scales its time step by this) */
    this.a=s.heading+Math.PI*.7+u*v.turn*Math.PI*2; this.pos=C.floor([s.pos[0]+Math.sin(this.a)*v.radius,s.pos[1]+v.height,s.pos[2]+Math.cos(this.a)*v.radius],.2);
    grLook(this,this.pos,gr.ad(s.pos,GR_UP,.5)); this.fov=v.fov; this.fx={bars:GG_BARS,vig:.4,ca:.25*(1-this.timeK)}; } }
class GGTracking extends GRRig{ constructor(){ super('tracking','Tracking car','Cinematic','A camera car drives alongside at road level, drifting from the rear quarter to the front quarter and back',[
      GRP('side','Beside (+ left)',-9,9,.1,-4.8,'m'),GRP('swing','Rear to front drift',0,12,.1,6,'m'),GRP('period','Drift period',4,30,.5,11,'s'),GRP('height','Height',.3,4,.05,.85,'m'),
      GRP('fov','Field of view',15,90,1,38,'°'),GRP('lag','Driver smoothness',.5,8,.1,2.2),GRP('shake','Car shake',0,2,.05,.6)]);
    this.fl=new GRFollow(); this.ph=0; this.fx={bars:GG_BARS,vig:.3}; }
  want(C){ const s=C.sim, f=grYaw(s.heading), left=[f[2],0,-f[0]]; return gr.ad(gr.ad(gr.ad(s.pos,left,this.v.side),f,this.v.swing*Math.sin(this.ph)),GR_UP,this.v.height); }
  reset(C){ this.pos=this.want(C); this.fl.snap(C.sim.pos,this.pos); }
  update(dt,C){ const v=this.v; this.ph+=dt*Math.PI*2/v.period; this.pos=C.floor(this.fl.go(C,this.want(C),v.lag,.9,v.lag,.9,dt),.3);
    grLook(this,this.pos,gr.ad(C.sim.pos,GR_UP,.5)); ggTurn(this,grNoise(C.t*3,5)*.25*v.shake*GR_D2R,grNoise(C.t*3,2)*.25*v.shake*GR_D2R,grNoise(C.t*2,8)*.3*v.shake*GR_D2R); this.fov=v.fov; } }
class GGReveal extends GRRig{ constructor(){ super('reveal','Flyover reveal','Cinematic','Starts high, looking straight down on the car, then descends and tilts into a chase behind it',[
      GRP('high','Start height',20,200,1,85,'m'),GRP('shot','Shot length',3,16,.5,8,'s'),GRP('end','End distance behind',3,20,.5,7.5,'m'),GRP('fov','Field of view',20,90,1,55,'°')]);
    this.t=0; this.fx={bars:GG_BARS,vig:.3}; }
  reset(){ this.t=0; this.cutNow=true; }
  update(dt,C){ const v=this.v, s=C.sim; this.t+=dt; if(this.t>v.shot+1.5) this.reset(C); const e=ggEase(clamp(this.t/v.shot,0,1)), f=grYaw(s.heading);
    const a=gr.ad(gr.ad(s.pos,f,6),GR_UP,v.high), b=gr.ad(gr.ad(s.pos,f,-v.end),GR_UP,2.2); this.pos=C.floor(gr.lerp(a,b,e),.5);   /* from above and a little ahead, down to behind */
    grLook(this,this.pos,gr.ad(gr.ad(s.pos,f,9*e),GR_UP,.6*e),e<.02?f:GR_UP); this.fov=v.fov; } }
/* rig ids for the panel names that follow the 27 in GE_RIG_NAMES (ge_core.js) */
const GG_IDS=['tps','fps','crane','whip','vertigo','bullet','tracking','reveal'];

{ const G=GameEngine, rb=G.rigsBuild, rr=G.rigsRemount, ru=G.rigsUpdate, ro=G.rigOverlay, ptr=G.pointer, up=G.update;
  G.rigsBuild=function(){ rb.call(this); const K=this.car.K, add=[new GGTps(),new GGFps(K),new GGCrane(),new GGWhip(),new GGVertigo(),new GGBullet(),new GGTracking(),new GGReveal()];
    for(const r of add){ this.rigs.list.push(r); this.rigs.by[r.id]=r; }
    this.rigs.by.director.extra=[['crane',.9],['whip',.8],['vertigo',.6],['tracking',1],['reveal',.5]];   /* bullet time slows the whole scene: only when chosen */
    if(!this._ggSub){ this._ggSub=true; const E=this.events, tr=()=>this.rigCtx&&this.rigCtx.trauma;
      E.on('vehicle.land',d=>{ const T=tr(); if(T) T.add(Math.min(.85,.15+((d&&d.impact)||0)*.07)); if(this.rigs&&this.rigs.by.fps) this.rigs.by.fps.event('land',d||{}); });
      E.on('vehicle.spin',()=>{ const T=tr(); if(T) T.add(.4); }); E.on('vehicle.jump',()=>{ const T=tr(); if(T) T.add(.15); }); } };
  G.rigsRemount=function(){ rr.call(this); if(this.rigs&&this.rigs.by.fps) this.rigs.by.fps.setK(this.car.K); };
  G.rigsUpdate=function(dt,P){ if(!this.carOn){ this.timeK=1; this.camFx=null; return ru.call(this,dt,P); }
    const C=this.rigCtx||(this.rigCtx={}), S=this.carSim, T=this.trk; if(!C.trauma){ C.trauma=new GGTrauma(); C.aiming=false; }
    C.surf=(s,side,h)=>{ const a=this.tYaw(s); return [this.tf(T.X,s)+Math.cos(a)*side,this.tf(T.Y,s)+h,this.tf(T.Z,s)-Math.sin(a)*side]; };   /* a point on the track: s along, side to the car's left, h up */
    C.kAt=s=>this.tf(T.kD,s);
    if(S) C.trauma.update(dt,S,Math.abs(S.slide||0)<T.road.w/2+.6);
    ru.call(this,dt,P); const R=this.rigCur, L=R&&(R.kind==='director'?R.sub:R); if(L&&L!==R&&L.cutNow){ L.cutNow=false; this.rigCutNow(R); }   /* a cinematic move that sets up again under the director is a cut */
    this.timeK=L&&L.timeK||1; const fx=P.camFx!==false&&L&&L.fx, tr=C.trauma;
    this.camFx=fx||tr.flash>0?{blur:fx&&fx.blur||0,ca:fx&&fx.ca||0,vig:fx&&fx.vig||0,grain:fx?(fx.grain??.35):0,bars:fx&&fx.bars||0,flash:tr.flash,flashC:tr.flashC}:null;
    if(this.ggAim){ const on=!!(L&&L.kind==='game'); if(on!==this.ggAim.on){ this.ggAim.on=on; this.ggAim.style.display=on?'flex':'none'; } this.ggAim.style.background=C.aiming?'rgba(255,59,48,.75)':'rgba(14,15,18,.62)'; } };
  /* the on-screen bar gains Hit, Recoil and (on a game camera) Aim */
  G.rigOverlay=function(on){ ro.call(this,on); this.ggAim=null; if(!on||!this.rigEl) return; const root=this.rigEl.root, P=state.game_engine.fx;
    const pill='position:absolute;pointer-events:auto;touch-action:none;display:flex;align-items:center;justify-content:center;border-radius:999px;background:rgba(14,15,18,.62);border:1px solid rgba(255,255,255,.2);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);color:#fff;font:600 13px system-ui,sans-serif;';
    const btn=(css,label,fn)=>{ const b=document.createElement('button'); b.type='button'; b.textContent=label; b.style.cssText=pill+css; b.addEventListener('pointerdown',e=>{ e.preventDefault(); e.stopPropagation(); fn(); }); root.appendChild(b); return b; };
    btn('left:14px;bottom:178px;height:40px;padding:0 14px;','Hit',()=>GE.hit()); btn('left:72px;bottom:178px;height:40px;padding:0 14px;','Recoil',()=>GE.recoil());
    this.ggAim=btn('right:14px;bottom:226px;height:46px;padding:0 16px;display:none;','Aim',()=>GE.aim()); this.ggAim.on=false; };
  /* dragging on a game camera is free look */
  G.pointer=function(e,P){ if(P&&P.camMode===GE_CAM[4]&&this.rigCur&&this.rigCur.kind==='game'){ if(!e.first) this.rigCur.input(e.dx*900,-e.dy*400); return; } return ptr.call(this,e,P); };
  /* bullet time: the whole scene runs on the slowed clock */
  G.update=function(dt,t,P){ return up.call(this,dt*(this.timeK||1),t,P); };
  G.timeK=1; G.camFx=null; }
Object.assign(GE,{
  /* GE.hit() a hit: shake and a red flash · GE.recoil() a sharp pitch kick · GE.aim(on) aim zoom on the game cameras (no argument: toggle) · GE.trauma() the shared shake now */
  hit(x){ const C=GameEngine.rigCtx; if(C&&C.trauma) C.trauma.hit(x); return !!C; }, recoil(x){ const C=GameEngine.rigCtx; if(C&&C.trauma) C.trauma.recoil(x); return !!C; },
  aim(on){ const C=GameEngine.rigCtx; if(!C) return false; C.aiming=on==null?!C.aiming:!!on; return C.aiming; }, trauma(){ const C=GameEngine.rigCtx; return C&&C.trauma?+C.trauma.t.toFixed(3):0; } });

/* =====================================================================
   Predator Engine · waterfalls (the "waterfall arcs" of the water system), from the Waterfalls demo (dstewart3919/waterfalls). The falls are not drawn by
   hand: they are found in the water simulation. Wherever water runs off a drop steeper than about 50° (a wet cell whose downhill neighbour is more than
   4.5 m lower), the cells are grouped into one fall; its lip, width, flow and the pool it lands in are read from the baked water and the ground.
     curtain  a sheet thrown from the lip on a ballistic arc (pushed clear of the rock face), two layers, the pattern riding the water so streaks
              stretch as it speeds up; white rims and a white plunge; lit by the sun, the cascaded shadows and the sky. Four styles, as in the demo:
              Natural, Anime (flat bands, speed lines, crisp foam), Silky (long exposure), Glow (lit from within).
     spray    splash thrown up and out at the plunge, and drops shed from the lip falling with the sheet (instanced streaks)
     mist     soft puffs rolling out from the plunge and drifting with the wind (soft against the scene's depth)
     rainbow  fine droplets hanging in front of the plunge, each showing only the colour of its angle to the antisolar point: the primary bow at
              40.6–42.4°, a faint reversed secondary at 50–53°, so it appears in the spray where a real one would
   The simulation's own thin film on the cliff (the jagged white triangles) is hidden on the fall cells, through a 256² mask the water shader reads.
   Rebuilt when the water bakes (or every 4 s while it always simulates). Budget: 5 calls (curtain, plunge spray, lip drops, mist, rainbow),
   about 2k triangles per fall for the curtain, up to 4,800 particles; one 256² R8 mask (64 KB). Off: nothing is built or drawn.
   ===================================================================== */

/* Predator Engine · waterfalls: styles, noise and the sheet and particle shaders (water/falls_shaders.js, split out of water/ge_falls.js in v137; the build joins the files in manifest order, so the code runs exactly as before) */
const GF_STYLES=GE_FALL_STYLES;
const GF_NOISE=`
  float fh12(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
  float fvn(vec2 p){ vec2 i=floor(p), f=fract(p), u=f*f*(3.-2.*f); return mix(mix(fh12(i),fh12(i+vec2(1.,0.)),u.x),mix(fh12(i+vec2(0.,1.)),fh12(i+vec2(1.,1.)),u.x),u.y); }
  float ffbm(vec2 p){ float s=0., a=.5; for(int i=0;i<4;i++){ s+=a*fvn(p); p=p*2.03+vec2(17.1,9.3); a*=.5; } return s; }
  float fwor(vec2 p){ vec2 i=floor(p), f=fract(p); float d=8.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(float(x),float(y)), r=g+vec2(fh12(i+g),fh12(i+g+17.3))*.8+.1-f; d=min(d,dot(r,r)); } return sqrt(d); }`;
const GF_SHEET_VS=`#version 300 es
  precision highp float; layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aU; layout(location=3) in vec4 aF;
  uniform mat4 uVP; uniform float uTime; ${GE_BEND} ${GF_NOISE} out vec3 vW,vN; out vec4 vU,vF; out float vTau,vLay;
  void main(){ float lay=float(gl_InstanceID), d=aU.z, tau=sqrt(2.*(d+.05)/9.81), fy=(tau-uTime)*1.6;
    float w=fvn(vec2(aU.w*.18+lay*13.1,fy*.9))-.5, w2=fvn(vec2(aU.w*.6+3.+lay*5.,fy*2.3))-.5;
    vec3 p=aP+aN*((w*.8+w2*.35)*(.12+.045*d)*smoothstep(0.,1.5,d)+lay*(.35+.02*d));
    vW=p; vN=aN; vU=aU; vF=aF; vTau=tau; vLay=lay; gl_Position=uVP*vec4(geBend(p),1.); }`;
const GF_PART_VS=`#version 300 es
  precision highp float; layout(location=0) in vec2 aC; layout(location=1) in vec4 aR;
  uniform mat4 uVP; uniform float uTime,uMode,uEmitN,uSize,uStyle,uMistA,uMistS; uniform vec4 uEmit[24],uLip[24]; uniform vec3 uEye,uCR,uCU,uSunL; uniform vec2 uWind; ${GE_BEND}
  out vec2 vC,vS; out float vA; out vec3 vW;
  void main(){ float r1=fract(aR.x*97.13), r2=fract(aR.y*57.31), r3=fract(aR.w*13.7), r4=fract(aR.z*29.3); int ei=int(min(aR.x*uEmitN,uEmitN-1.));
    vec4 e=uMode>.5&&uMode<1.5?uLip[ei]:uEmit[ei]; vec2 N=vec2(cos(e.w),sin(e.w)), T=vec2(-N.y,N.x); vec3 p, vel=vec3(0.); float a, rd, life, age, k;
    if(uMode<1.5){ vec3 v0, p0;
      if(uMode<.5){ life=mix(.7,1.9,aR.y); k=1.3; v0=vec3(N.x,0.,N.y)*mix(.4,6.,r3)+vec3(T.x,0.,T.y)*(r1-.5)*5.+vec3(0.,mix(1.5,9.,r2*r2),0.); p0=e.xyz+vec3(T.x,0.,T.y)*(r4-.5)*4.+vec3(N.x,0.,N.y)*(r2-.3)*1.5; }   /* splash at the plunge: thrown up and out, falls back */
      else { life=mix(1.6,2.4,aR.y); k=.15; v0=vec3(N.x,0.,N.y)*mix(1.5,4.,r3)+vec3(T.x,0.,T.y)*(r1-.5)*.9+vec3(0.,(r2-.3)*.8,0.); p0=e.xyz+vec3(T.x,0.,T.y)*(r4-.5)*4.; }   /* drops shed from the lip */
      age=fract(uTime/life+aR.z)*life; float ex=exp(-k*age), ek=(1.-ex)/k; vec3 g=vec3(0.,-9.81,0.); p=p0+v0*ek+g*(age-ek)/k; vel=v0*ex+g*ek;
      a=smoothstep(0.,.06,age)*(1.-smoothstep(.75,1.,age/life))*step(e.y-.6,p.y+1.); rd=uSize*mix(.6,1.4,r1)*(1.+length(p-uEye)*.006);
      vec3 sx=normalize(cross(normalize(p-uEye),normalize(vel+vec3(0.,1e-4,0.)))), sy=normalize(vel+vec3(0.,1e-4,0.));
      float L=clamp(length(vel)*.045,1.,6.); vW=p+sx*aC.x*rd+sy*aC.y*rd*L; }
    else if(uMode<2.5){ life=mix(6.,13.,aR.y); age=fract(uTime/life+aR.z)*life; k=age/life; vec2 wd=vec2(cos(uWind.x),sin(uWind.x))*uWind.y;   /* mist rolling out from the plunge */
      p=e.xyz+vec3(N.x,0.,N.y)*(mix(.3,6.,r3)+age*mix(.3,1.6,r1))+vec3(T.x,0.,T.y)*(r4-.5)*5.+vec3(0.,.3+mix(.25,1.3,r2)*age*(1.-k*.45),0.)+vec3(wd.x,0.,wd.y)*age*.35;
      rd=mix(1.,5.5,sqrt(k))*uMistS*mix(.7,1.35,r1); a=smoothstep(0.,.16,k)*(1.-smoothstep(.5,1.,k))*uMistA; if(uStyle>.5&&uStyle<1.5){ rd*=.5; a*=1.-smoothstep(.25,.5,k); }
      float an=aR.w*6.2832+age*(r2-.5)*.3; vec2 cs=vec2(cos(an),sin(an)), c=vec2(aC.x*cs.x-aC.y*cs.y,aC.x*cs.y+aC.y*cs.x); vW=p+(uCR*c.x+uCU*c.y)*rd; }
    else { life=mix(2.5,5.,aR.y); age=fract(uTime/life+aR.z)*life; k=age/life;   /* rainbow droplets hanging in front of the plunge */
      p=e.xyz+vec3(N.x,0.,N.y)*mix(.6,14.,r3*r3)+vec3(T.x,0.,T.y)*(r4-.5)*9.+vec3(0.,mix(.4,14.,pow(r2,1.4))-age*1.3,0.)+vec3(cos(uWind.x),0.,sin(uWind.x))*uWind.y*age*.25;
      a=smoothstep(0.,.15,k)*(1.-smoothstep(.75,1.,k))*(1.-r3*.55); rd=.012*length(p-uEye)*mix(1.,1.6,r1)+.03; vW=p+(uCR*aC.x+uCU*aC.y)*rd; }
    vA=a; vC=aC; vS=aR.xy; gl_Position=uVP*vec4(geBend(vW),1.); }`;


/* Predator Engine · waterfalls: the water system part, its steps and pass (water/falls_system.js, split out of water/ge_falls.js in v137; the build joins the files in manifest order, so the code runs exactly as before) */
Predator.part('water',{fields:["fWD", "fallMT", "falls", "fallsKey", "fallsR", "fallsSig", "fallsT"],methods:{
  /* ---------- finding the falls in the baked water ---------- */
  fallsFind(P){ const N=GE_N, S=this.G.S, cs=S/N, HW=this.G.HW, WD=this.fWD||this.WD, OC=this.G.OC; if(!WD||!HW) return [];
    const M=new Uint8Array(N*N), DX=new Float32Array(N*N), DZ=new Float32Array(N*N), nb=[[1,0],[-1,0],[0,1],[0,-1]];
    for(let j=2;j<N-2;j++) for(let i=2;i<N-2;i++){ const c=j*N+i, d=WD[c*4]; if(d<.02||(this.baseWater&&OC[c])) continue; let dx=0, dz=0, best=0;
      for(const [a,b] of nb){ const n=c+b*N+a, gd=HW[c]-HW[n]; if(gd>4.5&&HW[c]+d>HW[n]+WD[n*4]+3){ dx+=a*gd; dz+=b*gd; best=Math.max(best,gd); } }
      if(best>0){ const l=Math.hypot(dx,dz)||1; M[c]=1; DX[c]=dx/l; DZ[c]=dz/l; } }
    /* group touching fall cells (8 neighbours) */
    const lab=new Int32Array(N*N).fill(-1), groups=[]; for(let c=0;c<N*N;c++){ if(!M[c]||lab[c]>=0) continue; const g=[], st=[c]; lab[c]=groups.length;
      while(st.length){ const q=st.pop(); g.push(q); const qi=q%N, qj=(q/N)|0; for(let b=-1;b<=1;b++) for(let a=-1;a<=1;a++){ const n=(qj+b)*N+qi+a; if((a||b)&&M[n]&&lab[n]<0){ lab[n]=groups.length; st.push(n); } } } groups.push(g); }
    const X=i=>((i+.5)/N-.5)*S, falls=[];
    for(const g of groups){ let dx=0, dz=0, top=-1e9, flow=0, sp=0; for(const c of g){ dx+=DX[c]; dz+=DZ[c]; top=Math.max(top,HW[c]+WD[c*4]); } const dl=Math.hypot(dx,dz)||1; dx/=dl; dz/=dl;
      const tops=g.filter(c=>HW[c]+WD[c*4]>top-3); let lx=0, lz=0; for(const c of tops){ lx+=X(c%N); lz+=X((c/N)|0); flow+=WD[c*4]*Math.min(12,Math.hypot(WD[c*4+1],WD[c*4+2]))*cs; sp+=Math.hypot(WD[c*4+1],WD[c*4+2]); } lx/=tops.length; lz/=tops.length; sp/=tops.length;
      let p0=1e9, p1=-1e9; for(const c of g){ const pp=(X(c%N)-lx)*-dz+(X((c/N)|0)-lz)*dx; p0=Math.min(p0,pp); p1=Math.max(p1,pp); } let w=Math.max(4,p1-p0+cs*.9), mid=(p0+p1)/2; lx+=-dz*mid; lz+=dx*mid;
      /* the lip: walk back upstream to the last point still near the top, then downstream to where the ground stops falling (the pool) */
      let ax=lx, az=lz; for(let k=0;k<12;k++){ const h=this.G.hAt(ax+dx*.5,az+dz*.5); if(h<top-1.2) break; ax+=dx*.5; az+=dz*.5; }
      let bx=ax, bz=az, bh=this.G.hAt(ax,az); for(let k=0;k<160;k++){ const nx=bx+dx*.5, nz=bz+dz*.5, nh=this.G.hAt(nx,nz); bx=nx; bz=nz; if(bh-nh<.18&&bh<top-4) break; bh=nh; }
      const base=[bx,Math.max(bh,this.G.waterAt(bx,bz)),bz], H=top-base[1]; if(H<6) continue;
      falls.push({lip:[ax,top,az],base,dir:[dx,dz],w,h:H,flow,v0:clamp(sp*.45,1.6,5.5),cells:g}); }
    /* one fall per cliff: merge falls whose lips are close */
    for(let i=0;i<falls.length;i++) for(let j=falls.length-1;j>i;j--){ const a=falls[i], b=falls[j]; if(Math.hypot(a.lip[0]-b.lip[0],a.lip[2]-b.lip[2])<Math.max(10,(a.w+b.w)*.5)){ if(b.h*b.w>a.h*a.w) falls[i]=b; falls[i].cells=a.cells.concat(b.cells); falls.splice(j,1); } }
    falls.sort((a,b)=>b.h*b.w-a.h*a.w); return falls.slice(0,24); },
  /* ---------- the curtain mesh: every fall in one buffer ---------- */
  fallsMesh(L){ const V=[], I=[]; let base=0;
    L.forEach((F,fi)=>{ const [dx,dz]=F.dir, px=-dz, pz=dx, K=Math.max(6,Math.round(F.w/1.1)), MR=30, g=9.81, tEnd=Math.sqrt(2*(F.h+2)/g);
      for(let i=0;i<=K;i++){ const u=i/K; let push=0; const rows=[];
        for(let r=0;r<=MR;r++){ const t=tEnd*Math.pow(r/MR,1.35), fall=.5*g*t*t; const fl=1+.18*Math.min(1,fall/F.h), ox=px*(u-.5)*F.w*fl, oz=pz*(u-.5)*F.w*fl;
          let out=F.v0*t+push, x=F.lip[0]+dx*out+ox, z=F.lip[2]+dz*out+oz, y=F.lip[1]+.05-fall;
          for(let s=0;s<80;s++){ const gh=this.G.hAt(x,z); if(y>=gh+.5+.03*fall) break; push+=.4; out+=.4; x+=dx*.4; z+=dz*.4; }
          const gy=Math.max(this.G.hAt(x,z),this.G.waterAt(x,z)); if(y<gy-.6&&r>2){ rows.push([x,gy-.6,z,fall]); break; } rows.push([x,y,z,fall]); }
        rows.forEach((q,r)=>{ const a=rows[Math.max(0,r-1)], b=rows[Math.min(rows.length-1,r+1)], tx=b[0]-a[0], ty=b[1]-a[1], tz=b[2]-a[2], n=gr.nrm(gr.crs([px,0,pz],[tx,ty,tz]));   /* outward, away from the rock */
          V.push(q[0],q[1],q[2],n[0],n[1],n[2],u,r/MR,q[3],(u-.5)*F.w,fi,F.h,F.w,clamp(F.flow/6,.45,1)); });
        F._cols=F._cols||[]; F._cols[i]=rows.length; }
      for(let i=0;i<K;i++){ const a0=base+F._cols.slice(0,i).reduce((s,v)=>s+v,0), b0=a0+F._cols[i], n=Math.min(F._cols[i],F._cols[i+1]); for(let r=0;r<n-1;r++) I.push(a0+r,b0+r,a0+r+1,a0+r+1,b0+r,b0+r+1); }
      base+=F._cols.reduce((s,v)=>s+v,0); delete F._cols; });
    return {V:new Float32Array(V),I:new Uint32Array(I)}; },
  fallsBuild(P){ const R=this.fallsR||(this.fallsR={}); for(const k of ['vao','pvao']) if(R[k]){ gl.deleteVertexArray(R[k]); R[k]=null; } for(const b of R.bufs||[]) gl.deleteBuffer(b); R.bufs=[];
    const L=this.falls=this.G.fallsFind(P); this.fallsSig=this.G.genN+'|'+(this.bakedWhy||'')+'|'+this.G.frameN;
    /* the mask: the water shader hides its film on these cells (the curtain is drawn there) */
    const N=GE_N, MK=new Uint8Array(N*N), HW=this.G.HW; for(const F of L) for(const c of F.cells){ MK[c]=255; }
    /* and the steep cells round them (a cell on either side of each fall), where the film would show as a sliver beside the curtain */
    for(const F of L) for(const c of F.cells){ const i=c%N, j=(c/N)|0; for(let b=-2;b<=2;b++) for(let a=-2;a<=2;a++){ const n=(j+b)*N+i+a; if(n<0||n>=N*N||MK[n]) continue; const g=Math.max(Math.abs(HW[n]-HW[n+1]||0),Math.abs(HW[n]-HW[n-1]||0),Math.abs(HW[n]-HW[n+N]||0),Math.abs(HW[n]-HW[n-N]||0)); if(g>2.5) MK[n]=255; } }
    if(!this.fallMT){ this.fallMT=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,this.fallMT); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE); }
    gl.bindTexture(gl.TEXTURE_2D,this.fallMT); gl.pixelStorei(gl.UNPACK_ALIGNMENT,1); gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,N,N,0,gl.RED,gl.UNSIGNED_BYTE,MK); gl.pixelStorei(gl.UNPACK_ALIGNMENT,4); gl.bindTexture(gl.TEXTURE_2D,null);
    if(!L.length){ R.n=0; return; } const {V,I}=this.G.fallsMesh(L); R.n=I.length; R.tris=I.length/3;
    R.vao=gl.createVertexArray(); gl.bindVertexArray(R.vao); const vb=gl.createBuffer(), ib=gl.createBuffer(); R.bufs.push(vb,ib); gl.bindBuffer(gl.ARRAY_BUFFER,vb); gl.bufferData(gl.ARRAY_BUFFER,V,gl.STATIC_DRAW);
    const ST=56; gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,3,gl.FLOAT,false,ST,0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1,3,gl.FLOAT,false,ST,12); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2,4,gl.FLOAT,false,ST,24); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3,4,gl.FLOAT,false,ST,40);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,I,gl.STATIC_DRAW);
    /* particles: one unit quad, one random vec4 per instance */
    R.np=4800; R.pvao=gl.createVertexArray(); gl.bindVertexArray(R.pvao); const qb=gl.createBuffer(), rb=gl.createBuffer(), qi=gl.createBuffer(); R.bufs.push(qb,rb,qi); gl.bindBuffer(gl.ARRAY_BUFFER,qb); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,1,1,-1,1]),gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
    const rnd=new Float32Array(R.np*4); let sd=1234567; for(let i=0;i<rnd.length;i++){ sd=(Math.imul(sd,1103515245)+12345)>>>0; rnd[i]=sd/4294967296; } gl.bindBuffer(gl.ARRAY_BUFFER,rb); gl.bufferData(gl.ARRAY_BUFFER,rnd,gl.STATIC_DRAW); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1,4,gl.FLOAT,false,0,0); gl.vertexAttribDivisor(1,1);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,qi); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array([0,1,2,0,2,3]),gl.STATIC_DRAW); gl.bindVertexArray(quadVAO);
    R.emit=new Float32Array(96); R.lipE=new Float32Array(96); L.forEach((F,i)=>{ const a=Math.atan2(F.dir[1],F.dir[0]); R.emit.set([F.base[0]+F.dir[0]*1.5,F.base[1],F.base[2]+F.dir[1]*1.5,a],i*4); R.lipE.set([F.lip[0]+F.dir[0]*.6,F.lip[1],F.lip[2]+F.dir[1]*.6,a],i*4); });
    if(this.G.rigs) this.G.rigsFalls(); },
  /* per frame (from update): rebuild after the water bakes, or every 4 s while it always simulates */
  fallsUpdate(P){ if(P.falls===false){ if(this.falls&&this.falls.length){ this.falls=[]; this.fallsR&&(this.fallsR.n=0); this.fallsKey=''; } return; } if(!this.G.H) return;
    const live=GE_WMODE.indexOf(P.waterMode)===1, key=this.G.genN+'|'+(this.bakedWhy||'')+'|'+(this.G.bakeN||0)+'|'+(this.live?'L':'B');
    if(live){ if(this.G.time-(this.fallsT||-99)>4){ this.fallsT=this.G.time; const N=GE_N; if(!this.fWD) this.fWD=new Float32Array(N*N*4); gl.bindFramebuffer(gl.FRAMEBUFFER,this.G.W.read.fb); gl.readPixels(0,0,N,N,gl.RGBA,gl.FLOAT,this.fWD); this.G.fallsBuild(P); } return; }
    this.fWD=null; if(this.live||!this.WD) return; if(key!==this.fallsKey){ this.fallsKey=key; this.G.fallsBuild(P); } },
  fallsDraw(P,U){ const R=this.fallsR; if(P.falls===false||!R||!R.n) return; const L=this.falls, st=Math.max(0,GF_STYLES.indexOf(P.fallStyle)), D=Math.PI/180;
    gl.enable(gl.DEPTH_TEST); gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE); gl.disable(gl.CULL_FACE);   /* premultiplied colour; the distance in alpha is kept */
    const sp=this.G.p.fSheet||(this.G.p.fSheet=geProgram(GE_HEAD+`in vec3 vW,vN; in vec4 vU,vF; in float vTau,vLay; layout(location=0) out vec4 o0; ${GE_COMMON} ${GF_NOISE}
        uniform samplerCube uSkyCube; uniform float uStyle;
        void main(){ float d=vU.z, u=vU.x, lx=vU.w, H=vF.y, Wd=vF.z, op=vF.w*(vLay>.5?.55:1.); bool AN=uStyle>.5&&uStyle<1.5, SI=uStyle>1.5&&uStyle<2.5, GL=uStyle>2.5;
          float fy=(vTau-uTime)*1.6+vLay*3.7, fq=SI?fy*.22:fy, s1=ffbm(vec2(lx*.55,fq*.42)), s2=fvn(vec2(lx*2.2+7.,fq*1.3)), cl=1.-fwor(vec2(lx*.7,fq*.6)), val=s1*1.05+s2*.3+cl*.45-.55, aer=smoothstep(.15,3.2,d);
          float ed=min(u,1.-u)*Wd*(1.+.18*min(1.,d/H)), rag=fvn(vec2(lx*.7,fy*1.3+31.))*(1.+d*.05), edgeA=smoothstep(0.,.8,ed-rag*.9+.3); val+=smoothstep(1.4,0.,ed)*.4; float hb=H-d; val+=smoothstep(5.5,0.,hb)*.55; val=clamp(val,0.,1.);
          if(SI) val=mix(val,.62+.38*val,.6);
          float a=mix(.3,1.,smoothstep(.1,.65,val))*mix(.65,1.,aer)*edgeA*op*smoothstep(-.4,1.4,hb+.6)*smoothstep(0.,.25,d+.1); if(AN) a=step(.5,edgeA)*op*mix(.88,1.,step(.38,val))*smoothstep(-.4,1.4,hb+.6);
          if(a<.004) discard; float dist=length(vW-uEye); vec3 V=(vW-uEye)/dist, n=normalize(vN); if(dot(n,V)>0.) n=-n; int ci; float sv=mix(.4,1.,geShadow(vW,n,ci));
          float wrap=clamp(dot(n,uSunL)*.5+.55,0.,1.), back=pow(max(dot(V,uSunL),0.),4.)*(1.2-val*.6); vec3 Lt=uSunC*(wrap*.45+back*.9)*sv+uAmbS*1.25+uAmbG*.35, white=Lt*mix(.68,1.08,val);
          vec3 R=reflect(V,n), glassy=textureLod(uSkyCube,R,2.).rgb*mix(.85,.4,smoothstep(0.,1.2,d))+uAmbS*.15; vec3 col=mix(glassy,white,clamp(val*aer*1.3+aer*.25,0.,1.));
          col+=uSunC*pow(max(dot(R,uSunL),0.),70.)*.6*sv*(1.-aer*.5);
          if(AN){ float lines=step(.8,fvn(vec2(lx*3.3,fy*.07)))*step(.3,val), b1=step(.38,val), b2=step(.7,val); vec3 c=mix(mix(vec3(.16,.48,.82),vec3(.55,.84,1.),b1),vec3(1.),max(max(b2,lines),step(ed,.3)));
            c=mix(c,vec3(1.),step(hb,2.2+.8*fvn(vec2(lx*.9,fy*.3)))); col=c*(uSunC*.42*mix(.7,1.,step(.15,dot(n,uSunL)+.35))*sv+uAmbS*1.3+uAmbG*.4); }
          if(SI) col=mix(col,white*1.05,.55); if(GL){ col=col*.3+vec3(.22,1.,.92)*(.35+2.2*val*val)*(.55+.45*aer)*1.6; }
          o0=vec4(geFog(col*uExp,V,dist)*a,a); }`,GF_SHEET_VS));
    geUse(sp,{...U,uStyle:st,uTime:this.G.time}); FXR.refl.bindCube(sp,'uSkyCube',this.G.sky.tex,12); gl.bindVertexArray(R.vao); gl.drawElementsInstanced(gl.TRIANGLES,R.n,gl.UNSIGNED_INT,0,2);
    /* spray, lip drops, mist and the rainbow: one instanced call each */
    const pp=this.G.p.fPart||(this.G.p.fPart=geProgram(GE_HEAD+`in vec2 vC,vS; in float vA; in vec3 vW; layout(location=0) out vec4 o0; ${GE_COMMON} ${GF_NOISE}
        uniform float uMode,uStyle,uBow; uniform sampler2D uScene; uniform vec2 uRes;
        vec3 hue(float h){ return clamp(vec3(abs(h*6.-3.)-1.,2.-abs(h*6.-2.),2.-abs(h*6.-4.)),0.,1.); }
        void main(){ float dist=length(vW-uEye); vec3 V=(vW-uEye)/dist; bool AN=uStyle>.5&&uStyle<1.5; float a; vec3 col; float sc=texture(uScene,gl_FragCoord.xy/uRes).a;
          if(uMode<1.5){ float r=length(vC*vec2(1.,.8)); a=vA*smoothstep(1.,.25,r); if(AN) a=vA*step(r,.7); else if(uStyle>1.5&&uStyle<2.5) a*=.3; float mu=max(dot(V,uSunL),0.);
            col=uSunC*(.3+2.*pow(mu,6.))+uAmbS*1.3; if(uStyle>2.5) col=vec3(.3,1.,.92)*(1.2+2.*fh12(vW.xz*7.)); }
          else if(uMode<2.5){ float r=length(vC), nz=fvn(vC*2.1+vS*37.)*.62+fvn(vC*4.7+vS*19.+3.)*.38; a=vA*smoothstep(1.,.12,r)*(.35+.85*nz)*smoothstep(1.5,8.,dist);
            if(AN) a=step(.42,smoothstep(1.,.12,r)*(.35+.85*nz))*min(vA*3.,.85)*smoothstep(1.5,8.,dist); else if(uStyle>1.5&&uStyle<2.5) a*=1.5;
            a*=clamp((sc-dist)/2.2,0.,1.); int ci; float sv=geShadow(vW,vec3(0.,1.,0.),ci), mu=dot(V,uSunL), hg=(1.-.3025)/pow(1.3025-1.1*mu,1.5)*.25;
            col=uSunC*(.1+hg*.42)*mix(.35,1.,sv)+mix(uAmbS,vec3(dot(uAmbS,vec3(.3333))),.55)*1.15+uAmbG*.3; if(AN) col=mix(col*.78,col*1.15,step(0.,vC.y+.15*nz)); if(uStyle>2.5) col=mix(col,vec3(.2,.85,.8)*1.4,.6); }
          else { float th=degrees(acos(clamp(dot(V,-uSunL),-1.,1.))), b1=(th-40.6)/1.8, b2=(53.-th)/3., w1=smoothstep(-.2,.15,b1)*smoothstep(1.2,.85,b1), w2=smoothstep(-.1,.15,b2)*smoothstep(1.1,.85,b2)*.12;
            vec3 c=hue((1.-clamp(b1,0.,1.))*.78)*w1+hue((1.-clamp(b2,0.,1.))*.78)*w2; int ci; float sv=.45+.55*geShadow(vW,vec3(0.,1.,0.),ci); a=vA*smoothstep(1.,.2,length(vC))*uBow*sv/(1.+dist/25.)*step(dist,sc);
            if(a*(w1+w2)<.002) discard; o0=vec4(uSunC*mix(c,vec3(dot(c,vec3(.33))),.15)*.18*a*uExp,0.); return; }
          if(a<.003) discard; o0=vec4(geFog(col*uExp,V,dist)*a,a*.8); }`,GF_PART_VS));
    const wk=P.windSpeed/10, base={...U,uStyle:st,uTime:this.G.time,uEmit:null,uEmitN:L.length,uWind:[P.wind*D,Math.min(3,wk*1.2)],uRes:[this.G.ow,this.G.oh],uScene:this.G.g.T[0],uSize:st===1?.09:.055};
    const N=R.np, nf=L.length; geUse(pp,base); gl.uniform4fv(pp.u.uEmit,R.emit); gl.uniform4fv(pp.u.uLip,R.lipE); gl.bindVertexArray(R.pvao); const k=P.fallSpray??1;
    const draw=(mode,n)=>{ n=Math.min(N,Math.round(n)); if(n<1) return; gl.uniform1f(pp.u.uMode,mode); gl.drawElementsInstanced(gl.TRIANGLES,6,gl.UNSIGNED_SHORT,0,n); };
    draw(0,nf*240*k); draw(1,nf*90*k); gl.uniform1f(pp.u.uMistA,.32*(P.fallMist??1)); gl.uniform1f(pp.u.uMistS,1.1); draw(2,nf*46*(P.fallMist??1));
    if((P.rainbow??0)>0&&this.G.sunL&&this.G.sunL[1]>.05){ gl.blendFuncSeparate(gl.ONE,gl.ONE,gl.ZERO,gl.ONE); gl.uniform1f(pp.u.uBow,P.rainbow*(st===1?1.4:1)); draw(3,Math.min(1400,nf*500)); }
    gl.disable(gl.BLEND); gl.depthMask(true); gl.bindVertexArray(quadVAO); },
  fallsHud(){ const L=this.falls; if(!L||!L.length) return ''; return 'waterfalls: '+L.length+' ('+L.map(F=>Math.round(F.h)+' m high, '+Math.round(F.w)+' m wide').slice(0,4).join('; ')+') · '+Math.round((this.fallsR.tris||0)/1000*2)+'k curtain triangles'; },
}});
{ const G=GameEngine, bk=G.bake; G.bake=function(why){ bk.call(this,why); this.bakeN=(this.bakeN||0)+1; }; }
/* signed in with the core, as part of the water system: found after the water steps; drawn as its own pass after the water, into the same buffer */
Predator.system('water',{file:'ge_falls.js',groups:['Waterfalls']});
Predator.step('water','waterfalls',function(dt,t,P){ this.fallsUpdate(P); },45);
Object.assign(GameEngine,{ passFalls(X){ const {P,geoOn,fin,U}=X; if(!geoOn||!fin||P.falls===false||!this.fallsR||!this.fallsR.n) return; target(this.fin); this.fallsDraw(P,U); gl.disable(gl.DEPTH_TEST); this.pm('waterfalls'); } });
Predator.pass({fn:'passFalls',sys:'water',label:'waterfalls',reads:'P geoOn fin U',makes:'',at:111});
GE_NOCACHE.uMode=1; GE_NOCACHE.uBow=1; GE_NOCACHE.uMistA=1; GE_NOCACHE.uMistS=1;


/* =====================================================================
   Predator Engine · water · water running over the lens at a waterfall (water/fall_lens.js): class FallLens (FallLensFx). v143.
   When the camera goes into a waterfall's curtain, water runs down the whole screen: columns of water slide down at their own speeds, bending the picture
   behind them, with bright streaks where the sheet is thick and a cool tint over everything. Near the foot of the fall, in the mist, a lighter version
   shows. It is one full-screen pass in the engine's post chain (renderer/pe_post.js asks GameEngine.screenFx), drawn before the bloom, and costs nothing
   while the camera is away from the falls (the pass is skipped when its strength is 0).
   Where: each fall's curtain leaves its lip moving forward at v0 and falls freely, so at a drop d below the lip the sheet is about v0*sqrt(2d/g) out from it.
   The camera is "in the curtain" when it is within the fall's width of its centre line, between its lip and its foot, and within a couple of metres of that
   sheet. The strength eases in and out over about half a second, so passing through gives a short wash, not a flicker.
   Settings: fallLens (on/off), fallLensK (strength). The Post effects and Waterfalls boxes switch it off too.
   ===================================================================== */
const GE_FALL_LENS=`uniform sampler2D uSrc; uniform float uT,uK,uA,uSheet;
  float h21(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
  float n1(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
  void main(){ vec2 uv=vUv; float x=uv.x*uA*7.;
    float rate=1.2+n1(vec2(x*.6,3.))*1.4;                       /* each column of water runs at its own speed */
    vec2 q=vec2(x,uv.y*2.6+uT*rate*2.4);
    float s=n1(q)*.6+n1(q*vec2(2.3,1.7)+5.)*.4, s2=n1(vec2(x*3.1,uv.y*6.+uT*rate*4.5)), dr=n1(vec2(uv.x*uA*18.,uv.y*18.+uT*.6));
    vec2 off=vec2((s-.5)*.07+(s2-.5)*.025,(s-.5)*.035)*uK*uSheet;
    float drop=smoothstep(.82,.93,dr)*(1.-uSheet)*uK;            /* in the mist: beads on the lens instead of a running sheet */
    off+=vec2(dFdx(dr),dFdy(dr))*drop*6.;
    float b=.012*uK*uSheet; vec3 c=(texture(uSrc,uv+off).rgb*2.+texture(uSrc,uv+off+vec2(0.,b)).rgb+texture(uSrc,uv+off-vec2(0.,b)).rgb)*.25;   /* smeared down the run */
    float streak=smoothstep(.6,.9,s2)*uK*uSheet, lum=dot(c,vec3(.3,.5,.2));
    c=mix(c,c*1.12+vec3(.07,.09,.1)*(lum+.15),streak*.7);
    c=mix(c,c*vec3(.84,.94,1.)+vec3(.02,.03,.04)*(lum+.2),uK*.4*uSheet);
    o=vec4(c,1.); }`;
class FallLens extends PESystem { static key='fallLens'; static needs=[];
  constructor(){ super('water.fallLens',{label:'Water running over the lens at a waterfall',file:'water/fall_lens.js',groups:['Water']}); this.k=0; this.sheet=1; this.p=null; this.f=null; }
  init(R){ this.R=R; const S=this;
    Predator.step('water.fallLens','how far the camera is inside a waterfall',function(dt,t,P){ S.update(this,P,dt); },99);
    (GameEngine.screenFx||(GameEngine.screenFx=[])).push({name:'water on the lens',on:()=>this.k>.01,apply:(src,t)=>this.apply(src,t)});
    R.commands.on('fallLens',()=>({k:+this.k.toFixed(2),sheet:+this.sheet.toFixed(2)}),'how much water is running over the lens'); }
  /* target strength: inside a curtain 1, in the mist at its foot up to .45 (beads, no sheet) */
  aim(G,P){ const L=G.falls, e=G.eye; if(!L||!L.length||!e||P.falls===false||P.onFalls===false||P.fallLens===false) return [0,1]; let best=0, sheet=1;
    for(const F of L){ const [dx,dz]=F.dir, px=-dz, pz=dx, rx=e[0]-F.lip[0], rz=e[2]-F.lip[2], side=Math.abs(rx*px+rz*pz), along=rx*dx+rz*dz, drop=F.lip[1]-e[1];
      if(side>F.w*.62+1.2) continue;
      if(drop>-.5&&drop<F.h+1.5){ const out=F.v0*Math.sqrt(2*Math.max(drop,0)/9.81), k=(1-geSS(1.2,3.2,Math.abs(along-out)))*(1-geSS(F.w*.5,F.w*.62+1.2,side)); if(k>best){ best=k; sheet=1; } }
      const b=F.base, dB=Math.hypot(e[0]-b[0],e[1]-b[1],e[2]-b[2]), m=.45*(1-geSS(F.w*.4+3,F.w*.8+10,dB)); if(m>best){ best=m; sheet=0; } }
    return [best*(P.fallLensK??1),sheet]; }
  update(G,P,dt){ const [a,s]=this.aim(G,P), r=Math.min(1,(dt||.016)*(a>this.k?5:2.2)); this.k+=(a-this.k)*r; this.sheet+=(s-this.sheet)*Math.min(1,(dt||.016)*3); if(this.k<.004) this.k=0; }
  apply(src,t){ if(!this.p) this.p=frag(GE_FALL_LENS); if(!this.f||this.f.w!==src.w||this.f.h!==src.h){ this.f&&this.f.dispose(); this.f=fbo(src.w,src.h); }
    pass(this.p,{uSrc:src,uT:t,uK:Math.min(this.k,1.2),uA:src.w/src.h,uSheet:this.sheet},this.f); return this.f; }
}

/* =====================================================================
   Predator Engine · water system · the patrol boat (sea_boat.js): class SeaBoat, a system that keeps its own state (Boat). Ported from sea-state-ocean.
   The patrol boat from the Rig & Motion Lab (cv/boats/patrol.js, the same packed glTF format as the cars), drawn with its own materials: the photo-textured deck,
   tri-planar gelcoat and carbon, rubber, chrome, tinted glass, glowing hardware. Its two jet nozzles are skinned bones that swing as it steers.
     Float    cell buoyancy (from roll-pit): 28 columns are ray-cast through the hull mesh at load. Each feels the sea's real height under it (GameEngine.waterAt, so it
              works on both sea models), with damping. On top: hull drag, planing lift that raises the bow as speed builds, jet thrust that only bites while the stern is
              wet, a planing-hull roll moment that leans it into turns. It rights itself if it capsizes.
     Hits     it bounces off the sea stacks and the buoys, and it grounds on the land and the sea bed in the shallows (a spring under each column the ground reaches).
     Drive    camera mode "Boat": W / S or the arrows throttle, A / D steer the jets, Shift boosts, Space brakes; on a phone a stick, Boost and Brake.
     Camera   a chase camera that swings back behind the boat; drag to orbit, pinch or wheel for distance. Looking down it rides at least 1.1 m above the waves; drag
              upward and that floor lets go, so it sinks through the surface (and the waterline lens) to watch the hull from below.
     Boat.update(engine,dt,P) · Boat.draw(engine,P,U,depth,cascade) · Boat.drive{x,y,boost,brake} · GE.boat() / GE.boat({throttle,steer,boost,brake,reset})
   Not here yet (next stages of the port): the wake and its foam (sea_wake.js), spray and splashes (sea_spray.js), the water clipped inside the hull.
   Budget: 7 draws (about 57,000 triangles) while the boat is in view, 2 more in each near shadow cascade; the physics is a few hundred multiplications a frame.
   ===================================================================== */

/* Predator Engine · the patrol boat: constants, quaternion helpers and its shaders (water/sea_boat_shaders.js, split out of water/sea_boat.js in v137; the build joins the files in manifest order, so the code runs exactly as before) */
const SEAB_RHO=1025, SEAB_G=9.81, SEAB_SRC='cv/boats/patrol.js';
const seabQmul=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]], seabQconj=q=>[-q[0],-q[1],-q[2],q[3]];
function seabQrot(q,v){ const x=q[0], y=q[1], z=q[2], w=q[3], tx=2*(y*v[2]-z*v[1]), ty=2*(z*v[0]-x*v[2]), tz=2*(x*v[1]-y*v[0]); return [v[0]+w*tx+y*tz-z*ty,v[1]+w*ty+z*tx-x*tz,v[2]+w*tz+x*ty-y*tx]; }
function seabQnorm(q){ const l=Math.hypot(q[0],q[1],q[2],q[3])||1; return [q[0]/l,q[1]/l,q[2]/l,q[3]/l]; }
const SEAB_VS=`#version 300 es
  precision highp float; precision highp int; layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec4 aCol; layout(location=3) in float aJoint; layout(location=4) in vec2 aUV; layout(location=5) in vec4 aDet;
  uniform mat4 uVP,uModel,uBones[4]; uniform vec4 uWL; ${GE_BEND} out vec3 vW,vN,vOP,vON; out vec4 vCol,vDet; out vec2 vUV; out float vWL;
  void main(){ mat4 Bm=uBones[int(clamp(aJoint,0.,3.)+.5)]; vec4 lp=Bm*vec4(aPos,1.), wp=uModel*lp; vW=wp.xyz; vN=mat3(uModel)*(mat3(Bm)*aNor); vCol=aCol; vUV=aUV; vDet=aDet; vOP=aPos; vON=aNor;
    vWL=uWL.x+uWL.y*(wp.x-uModel[3].x)+uWL.z*(wp.z-uModel[3].z);   /* the sea's height here: its level under the boat and its slope (the waves are far longer than the hull's triangles) */
    gl_Position=uVP*vec4(geBend(vW),1.); }`;
const SEAB_FS=()=>GE_HEAD+`in vec3 vW,vN,vOP,vON; in vec4 vCol,vDet; in vec2 vUV; in float vWL; layout(location=0) out vec4 o0; ${GE_COMMON} ${GE_CEL}
  uniform samplerCube uSkyCube; uniform sampler2D uBaseTex,uNormTex; uniform int uMat,uTri,uHasBase,uHasNorm; uniform vec4 uBaseCol; uniform float uRough,uMetal,uNScale,uTexS; uniform vec3 uTint; uniform mat3 uRot;
  float ggx(float nh,float a){ float a2=a*a, d=nh*nh*(a2-1.)+1.; return a2/(3.14159*d*d); }
  vec3 env(vec3 R,float r){ vec3 c=textureLod(uSkyCube,R,r*7.).rgb; return mix(c,mix(uAmbG,uAmbS,.3)*.6,smoothstep(0.,-.25,R.y)); }
  vec4 triS(sampler2D t,vec3 p,vec3 w){ return texture(t,p.zy)*w.x+texture(t,p.xz)*w.y+texture(t,p.xy)*w.z; }
  void main(){ vec3 n=normalize(vN); float dist=length(vW-uEye); vec3 V=(uEye-vW)/dist; vec3 alb=vCol.rgb*uBaseCol.rgb, emis=vec3(0.); float ao=1., rough=uRough, metal=uMetal;
    vec3 wn=pow(abs(vON),vec3(4.)); wn/=wn.x+wn.y+wn.z+1e-5; vec3 tp=vOP*uTexS;
    if(uMat==5){ ao=vCol.a; metal=vDet.w; emis=vCol.rgb*vDet.z*4.; }   /* hardware: baked occlusion in the colour's alpha, metal and glow in the detail stream */
    if(uHasBase==1) alb*=uTri==1?triS(uBaseTex,tp,wn).rgb:texture(uBaseTex,vUV).rgb;
    if(uHasNorm==1){ if(uTri==1){ vec3 tx=texture(uNormTex,tp.zy).xyz*2.-1., ty=texture(uNormTex,tp.xz).xyz*2.-1., tz=texture(uNormTex,tp.xy).xyz*2.-1.;
        n=normalize(uRot*normalize(vON+(wn.x*vec3(0.,tx.y,tx.x)+wn.y*vec3(ty.x,0.,ty.y)+wn.z*vec3(tz.x,tz.y,0.))*uNScale)); }
      else { vec3 tn=texture(uNormTex,vUV).xyz*2.-1.; tn.xy*=uNScale; vec3 dp1=dFdx(vW), dp2=dFdy(vW); vec2 du1=dFdx(vUV), du2=dFdy(vUV); vec3 p2=cross(dp2,n), p1=cross(n,dp1), T=p2*du1.x+p1*du2.x, B=p2*du1.y+p1*du2.y;
        float im=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-12)); n=normalize(mat3(T*im,B*im,n)*tn); } }
    if(!gl_FrontFacing) n=-n;
    float wet=1.-smoothstep(0.,.55,vW.y-vWL); if(uMat!=8&&uMat!=9){ alb*=mix(1.,.72,wet); rough=mix(rough,rough*.5,wet); }   /* a dark, glossy band where the sea has just been */
    int ci; float sh=geShadow(vW,n,ci), nl=max(dot(n,uSunL),0.), nv=max(dot(n,V),.02); vec3 H=normalize(uSunL+V); float nh=max(dot(n,H),0.), lh=max(dot(uSunL,H),.05);
    vec3 dn=fwidth(n); rough=min(1.,sqrt(rough*rough+min(2.*dot(dn,dn),.18)));   /* specular anti-aliasing */
    vec3 F0=mix(vec3(.04),alb,metal); float a=max(rough*rough,.0036); vec3 Fh=F0+(1.-F0)*pow(1.-lh,5.), Fr=F0+(max(vec3(1.-rough),F0)-F0)*pow(1.-nv,5.), amb=mix(uAmbG,uAmbS,n.y*.5+.5), R=reflect(-V,n);
    vec3 spec=uSunC*sh*nl*ggx(nh,a)/(4.*lh*lh);
    if(uMat==8){ float Fg=.04+.96*pow(1.-nv,5.); vec3 refl=env(R,.02)*Fg+spec*Fg, body=(uSunC*nl*sh*.3+amb)*uTint; float al=clamp(uBaseCol.a+(1.-uBaseCol.a)*Fg+dot(refl,vec3(.2126,.7152,.0722))*.3,.04,1.);
      vec3 gc=min(refl+body*uBaseCol.a,vec3(3e4)); o0=vec4(geFog(gc*uExp,-V,dist)*al,al); return; }   /* tinted glass: mostly reflection, premultiplied */
    vec3 c=alb*(1.-metal)*(uSunC*nl*sh+amb*ao+geSpot(vW,n))+env(R,rough)*Fr*ao*(.55+.45*sh)+spec*Fh+emis; geGB2(n,alb*(1.-metal)+metal*.3,rough);
    if(uAnime>0.){ vec3 W=geCelWhite(uSunC,uAmbS,uSunL); c=mix(c,geCelBands(min(c,vec3(3e4)),max(W.r,max(W.g,W.b)),4.),uAnime); }
    o0=vec4(geFog(min(c,vec3(3e4))*uExp,-V,dist),min(dist,4.9e4)); }`;


/* Predator Engine · the patrol boat: the system (buoyancy, drive, collisions, controls), its pass and GE.boat (water/sea_boat_system.js, split out of water/sea_boat.js in v137; the build joins the files in manifest order, so the code runs exactly as before) */
class SeaBoat extends PESystem { static key='boat'; static needs=['assets','models'];
  constructor(){ super('water.boat',{label:'Water: patrol boat',file:'sea_boat.js',groups:['Ocean'],isOn:P=>!!(P.boat||P.camMode===GE_CAM[5])});
    Object.assign(this,{ready:false,loading:false,failed:'',on:false,msg:'',prims:[],jets:[],cells:[],wh:[],beam:new Float32Array(16),
      pos:[0,.25,0],q:[0,0,0,1],v:[0,0,0],w:[0,0,0],cg:[0,.55,0],mass:3000,I:[1,1,1],throttle:0,nozzle:0,boost:0,speed:0,draft:.3,pdraft:.3,flipT:0,slam:0,sternWet:0,wet:0,aground:0,
      M:new Float32Array(16),rot:new Float32Array(9),bones:new Float32Array(64),wl:[0,0,0,0],
      Tmax:18000,cFwd:70,cFwdL:300,cLat:4000,cLatL:1500,cYaw:38000,cYaw2:30000,cLift:61,liftX:2.2,cdamp:900,
      drive:{x:0,y:0,boost:0,brake:0},api:null,keys:new Set(),gen:-1,
      chaseYaw:0,orbYaw:0,orbPitch:.2,orbDist:11,orbIdle:9,chaseT:[0,1.5,0],camE:[0,3,-11],ui:null}); }
  /* ---------- loading: fetch the packed model, inflate it, one vertex array per material, the jets' pivots, the buoyancy columns ---------- */
  load(host){ if(this.ready||this.loading||this.failed) return; this.loading=true; this.msg='Loading the patrol boat (1.7 MB)';
    (async()=>{ try{ this.build(await this.R.assets.packed(SEAB_SRC)); this.loading=false; this.ready=true; this.msg=''; this.gen=-1; host.events.emit('asset.loaded',{id:'boat.patrol'}); }
      catch(e){ console.error('boat',e); this.failed=String(e&&e.message||e).slice(0,80); this.msg='The boat could not load ('+this.failed+')'; this.loading=false; if(typeof PELog!=='undefined') PELog.add('boat',this.failed); } })(); }
  build(buf){ const Md=this.R.models, M=Md.glb(buf), js=M.json, acc=M.acc, TA=Md.TA, GLT=Md.GL;   /* the model system reads the file */
    const an=gl.getExtension('EXT_texture_filter_anisotropic'), texs=new Map();
    /* a texture starts as one flat texel and is filled in when its picture has been decoded (the hull is drawn straight away) */
    const loadTex=(ti,srgb)=>{ if(ti===undefined) return null; const key=ti+(srgb?'s':'l'); if(texs.has(key)) return texs.get(key); const t=gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,t);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(srgb?[225,225,225,255]:[128,128,255,255])); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR); gl.bindTexture(gl.TEXTURE_2D,null); texs.set(key,t);
      const im=M.imageBytes(ti); if(!im) return t;
      this.R.assets.bitmap(im.bytes,im.mime).then(bmp=>{ const fy=gl.getParameter(gl.UNPACK_FLIP_Y_WEBGL), pm=gl.getParameter(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,t);
        gl.texImage2D(gl.TEXTURE_2D,0,srgb?gl.SRGB8_ALPHA8:gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,bmp); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT); if(an) gl.texParameterf(gl.TEXTURE_2D,an.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(8,gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
        gl.bindTexture(gl.TEXTURE_2D,null); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,fy); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,pm); if(bmp.close) bmp.close(); }).catch(()=>{});
      return t; };
    const prims=js.meshes[0].primitives; this.prims=[]; let tris=0;
    for(const pr of prims){ const at=pr.attributes, vao=gl.createVertexArray(); gl.bindVertexArray(vao);
      const put=(ai,loc,size,normDefault)=>{ if(ai===undefined) return false; const a=acc(ai), b=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,b); gl.bufferData(gl.ARRAY_BUFFER,a.data,gl.STATIC_DRAW); gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc,size||a.nc,GLT[a.ct],a.ct===5126?false:(normDefault!==undefined?normDefault:a.norm),size&&size<a.nc?a.nc*TA[a.ct].BYTES_PER_ELEMENT:0,0); return true; };
      put(at.POSITION,0); put(at.NORMAL,1); const has={col:put(at.COLOR_0,2,0,true),joint:put(at.JOINTS_0,3,1,false),uv:put(at.TEXCOORD_0,4),det:put(at._DETAIL,5,0,true)};
      const ia=acc(pr.indices), ib=gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,ia.data,gl.STATIC_DRAW); gl.bindVertexArray(null); tris+=ia.count/3;
      const mat=js.materials[pr.material]||{}, pbr=mat.pbrMetallicRoughness||{}, ex=mat.extras||{}, glass=!!(ex.glass||(mat.extensions&&mat.extensions.KHR_materials_transmission));
      this.prims.push({vao,count:ia.count,itype:GLT[ia.ct],has,name:mat.name||'',mat:glass?8:(ex.reflect?9:(ex.procedural==='mech'||ex.procedural==='hull'?5:0)),tri:has.uv?0:1,
        base:loadTex(pbr.baseColorTexture&&pbr.baseColorTexture.index,true),norm:loadTex(mat.normalTexture&&mat.normalTexture.index,false),baseCol:pbr.baseColorFactor||[1,1,1,1],rough:pbr.roughnessFactor??1,metal:pbr.metallicFactor??1,
        nScale:mat.normalTexture&&mat.normalTexture.scale!==undefined?mat.normalTexture.scale:1,texS:(ex.matScale||1)*(ex.texTile||1)*.5,tint:(ex.glass&&ex.glass.tint)||[1,1,1],blend:glass||mat.alphaMode==='BLEND'}); }
    gl.bindVertexArray(typeof quadVAO!=='undefined'?quadVAO:null); this.tris=tris;
    /* the jets' pivots from the skeleton (the bones carry a translation only) */
    const gpos=M.worldPos;
    const skin=js.skins&&js.skins[0]; this.jets=[]; if(skin) skin.joints.forEach((j,k)=>{ if(/jet/i.test(js.nodes[j].name||'')&&k<4) this.jets.push({k,p:gpos(j)}); });
    /* the hull's hydrostatics: vertical ray casts give the buoyancy columns */
    const hp=prims.find(pr=>/hull/i.test((js.materials[pr.material]||{}).name||''))||prims[0], HP=acc(hp.attributes.POSITION).data, HI=acc(hp.indices).data; let hbMax=0, zMin=1e9, zMax=-1e9;
    for(let i=0;i<HP.length;i+=3){ if(HP[i+1]<.9) hbMax=Math.max(hbMax,Math.abs(HP[i])); zMin=Math.min(zMin,HP[i+2]); zMax=Math.max(zMax,HP[i+2]); }
    const NXc=4, NZc=9, cw=hbMax*2/NXc, cl=(zMax-zMin)/NZc; this.cells=[];
    for(let kz=0;kz<NZc;kz++) for(let kx=0;kx<NXc;kx++){ const px=-hbMax+(kx+.5)*cw, pz=zMin+(kz+.5)*cl; let lo=1e9;
      for(let t=0;t<HI.length;t+=3){ const a=HI[t]*3, b=HI[t+1]*3, c=HI[t+2]*3, ax=HP[a], az=HP[a+2], bx=HP[b], bz=HP[b+2], cx=HP[c], cz=HP[c+2], d=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz); if(Math.abs(d)<1e-12) continue;
        const u=((bz-cz)*(px-cx)+(cx-bx)*(pz-cz))/d, v=((cz-az)*(px-cx)+(ax-cx)*(pz-cz))/d, w=1-u-v; if(u<-1e-6||v<-1e-6||w<-1e-6) continue; lo=Math.min(lo,u*HP[a+1]+v*HP[b+1]+w*HP[c+1]); }
      if(lo<.9) this.cells.push({x:px,z:pz,yb:lo,h:1-lo,A:cw*cl}); }
    /* the hull's half-beam at 16 stations from stern to bow, below the sheer line: the ocean cuts the water out inside it and the wake presses with it */
    for(let k=0;k<16;k++){ const zs=-4.15+8.65*k/15; let m=0;
      for(let t=0;t<HI.length;t+=3) for(let e=0;e<3;e++){ const a=HI[t+e]*3, b=HI[t+(e+1)%3]*3, za=HP[a+2]-zs, zb=HP[b+2]-zs; if(za*zb>0||za===zb) continue;
        const f=za/(za-zb), y=HP[a+1]+(HP[b+1]-HP[a+1])*f; if(y<.9) m=Math.max(m,Math.abs(HP[a]+(HP[b]-HP[a])*f)); }
      this.beam[k]=m; }
    const D0=.3; let V0=0, Mz=0; for(const c of this.cells){ const s=c.A*clamp(D0-c.yb,0,c.h); V0+=s; Mz+=s*c.z; }
    this.mass=SEAB_RHO*V0; this.cg=[0,.55,Mz/V0]; const Lh=zMax-zMin, Bh=hbMax*2, Hh=1.4, m=this.mass; this.I=[m*(Lh*Lh+Hh*Hh)/12*.75,m*(Lh*Lh+Bh*Bh)/12*.75,m*(Bh*Bh+Hh*Hh)/12*.75]; this.wh=this.cells.map(()=>0); this.len=Lh; this.beamW=Bh; }
  /* ---------- where it starts: on the open sea off the island's shore, beam on to the land ---------- */
  spawn(host){ const A=host.bmAnchor?host.bmAnchor('sea'):{x:0,z:0,a:0}, yaw=A.a+Math.PI/2, lvl=host.stillWaterAt?host.stillWaterAt(A.x,A.z):0;
    this.pos=[A.x,(lvl>-1e6?lvl:0)+.25,A.z]; this.q=[0,Math.sin(yaw/2),0,Math.cos(yaw/2)]; this.v=[0,0,0]; this.w=[0,0,0]; this.throttle=0; this.nozzle=0; this.boost=0; this.flipT=0; this.slam=0;
    this.chaseYaw=yaw; this.orbYaw=0; this.orbIdle=9; this.chaseT=[this.pos[0],this.pos[1]+1.25,this.pos[2]]; this.gen=host.genN; this.matrices(); }
  point(l){ const r=seabQrot(this.q,[l[0]-this.cg[0],l[1]-this.cg[1],l[2]-this.cg[2]]); return [this.pos[0]+r[0],this.pos[1]+r[1],this.pos[2]+r[2]]; }
  vel(p){ const r=[p[0]-this.pos[0],p[1]-this.pos[1],p[2]-this.pos[2]], v=this.v, w=this.w; return [v[0]+w[1]*r[2]-w[2]*r[1],v[1]+w[2]*r[0]-w[0]*r[2],v[2]+w[0]*r[1]-w[1]*r[0]]; }
  /* ---------- one physics sub-step ---------- */
  substep(h,host,land){ const B=this, F=[0,-B.mass*SEAB_G,0], T=[0,0,0];
    const add=(f,p)=>{ F[0]+=f[0]; F[1]+=f[1]; F[2]+=f[2]; const r=[p[0]-B.pos[0],p[1]-B.pos[1],p[2]-B.pos[2]]; T[0]+=r[1]*f[2]-r[2]*f[1]; T[1]+=r[2]*f[0]-r[0]*f[2]; T[2]+=r[0]*f[1]-r[1]*f[0]; };
    let wet=0, stern=0, slam=0, keel=-1, ground=0;
    for(let i=0;i<B.cells.length;i++){ const c=B.cells[i], pb=B.point([c.x,c.yb,c.z]), depth=B.wh[i]-pb[1]; if(Math.abs(c.x)<.6) keel=Math.max(keel,depth);
      if(land){ const g=host.hAt(pb[0],pb[2]); if(g>pb[1]){ const pen=Math.min(g-pb[1],.6), vp=B.vel(pb); add([-vp[0]*c.A*7000*pen,(70000*pen-9000*vp[1])*c.A,-vp[2]*c.A*7000*pen],pb); ground++; } }   /* aground: the sea bed holds it up and drags at it */
      const sub=Math.min(Math.max(depth,0),c.h); if(sub<=0) continue; const f=sub/c.h, p=[pb[0],pb[1]+sub*.5,pb[2]], vp=B.vel(p); wet+=f;
      if(c.z<-2.5) stern=Math.max(stern,Math.min(1,depth/.2)); if(c.z>1.5&&vp[1]<-1.5) slam+=(-vp[1]-1.5)*f;
      const dmp=-B.cdamp*c.A*f; add([vp[0]*dmp*.1,SEAB_RHO*SEAB_G*c.A*sub+vp[1]*dmp,vp[2]*dmp*.1],p); }
    wet/=Math.max(1,B.cells.length); const wf=Math.min(1,wet*5), qi=seabQconj(B.q), vb=seabQrot(qi,B.v), wb=seabQrot(qi,B.w);
    if(wf>0){ add(seabQrot(B.q,[-(B.cLatL*vb[0]+B.cLat*vb[0]*Math.abs(vb[0]))*wf,0,0]),B.point([0,B.cg[1]-.12,B.cg[2]-.35])); add(seabQrot(B.q,[0,0,-(B.cFwdL*vb[2]+B.cFwd*vb[2]*Math.abs(vb[2]))*wf]),B.point([0,.35,B.cg[2]]));
      /* planing lift saturates as the hull rises, and its centre moves aft with speed, flattening the trim */
      const u=Math.max(vb[2],0), up=seabQrot(B.q,[0,1,0]), lift=Math.min(B.cLift*u*u,.9*B.mass*SEAB_G)*wf; add([up[0]*lift,up[1]*lift,up[2]*lift],B.point([0,.2,B.cg[2]+B.liftX*clamp(1.45-u/30,.6,1)])); }
    if(stern>0){ const tq=(B.throttle>=0?B.throttle*B.Tmax*(1+.45*B.boost):B.throttle*B.Tmax*.5)*stern, d=seabQrot(B.q,[Math.sin(B.nozzle),0,Math.cos(B.nozzle)]); add([d[0]*tq,d[1]*tq,d[2]*tq],B.point([0,.45,-4.2])); }
    const yd=(B.cYaw*wf+3000)*wb[1]+B.cYaw2*wf*wb[1]*Math.abs(wb[1]);
    /* a planing V-bottom carries its lift on the low side, so it stays level and leans into turns */
    const xw=seabQrot(B.q,[1,0,0]), pf=clamp(wet*20,0,1), dyn=pf*clamp(vb[2]/6,0,1), roll=Math.asin(clamp(xw[1],-1,1)), rollT=clamp(-.05*wb[1]*Math.max(vb[2],0),-.3,.3);
    const tRoll=-B.mass*SEAB_G*.75*dyn*(roll-rollT)-(2500+6500*pf)*wb[2], td=seabQrot(B.q,[-wb[0]*(4000+9000*pf),-yd,tRoll]); T[0]+=td[0]; T[1]+=td[1]; T[2]+=td[2];
    for(let k=0;k<3;k++){ B.v[k]+=F[k]/B.mass*h; B.pos[k]+=B.v[k]*h; }
    const tb=seabQrot(qi,T), I=B.I, Iw=[I[0]*wb[0],I[1]*wb[1],I[2]*wb[2]], gy=[wb[1]*Iw[2]-wb[2]*Iw[1],wb[2]*Iw[0]-wb[0]*Iw[2],wb[0]*Iw[1]-wb[1]*Iw[0]]; for(let k=0;k<3;k++) wb[k]+=(tb[k]-gy[k])/I[k]*h;
    B.w=seabQrot(B.q,wb); const dq=seabQmul([B.w[0],B.w[1],B.w[2],0],B.q); B.q=seabQnorm([B.q[0]+.5*dq[0]*h,B.q[1]+.5*dq[1]*h,B.q[2]+.5*dq[2]*h,B.q[3]+.5*dq[3]*h]);
    B.wet=wet; B.sternWet=stern; B.slam=Math.max(B.slam,slam); B.draft=clamp(keel,0,.7); B.aground=ground; B.pdraft+=(Math.min(B.draft,.42)-B.pdraft)*Math.min(1,h*3);   /* the draft the wake presses with: eased, so a slam does not punch a hole in the wake */ }
  /* it bounces off the sea stacks and the buoys (circles in plan, as the example has them) */
  collide(host,P){ const B=this, S=host.props, obs=[]; if(S&&P.props!==false&&host.baseWater){ S.rocks.forEach((q,i)=>obs.push([q[0],q[1],GP_ROCKS[i][0]*1.05])); S.buoys.forEach(q=>obs.push([q[0],q[1],1])); } B.hit=0;
    for(const lp of [[0,.5,4.35],[0,.5,-4.05],[1.05,.6,.2],[-1.05,.6,.2],[.8,.6,2.6],[-.8,.6,2.6],[.95,.6,-3.5],[-.95,.6,-3.5]]){ const p=B.point(lp);
      for(const [ox,oz,r] of obs){ const dx=p[0]-ox, dz=p[2]-oz, d=Math.hypot(dx,dz); if(d>=r||d<1e-4) continue; const nx=dx/d, nz=dz/d; B.pos[0]+=nx*(r-d); B.pos[2]+=nz*(r-d);
        const vp=B.vel(p), vn=vp[0]*nx+vp[2]*nz; if(vn<0){ B.v[0]-=1.35*vn*nx; B.v[2]-=1.35*vn*nz; B.w=B.w.map(x=>x*.6); B.slam=Math.max(B.slam,-vn*1.5); if(vn<-1.2){ B.hit=-vn; host.events.emit('boat.hit',{at:p,speed:+(-vn).toFixed(1)}); } } } } }
  matrices(){ const B=this, x=B.q[0], y=B.q[1], z=B.q[2], w=B.q[3], r00=1-2*(y*y+z*z), r01=2*(x*y-z*w), r02=2*(x*z+y*w), r10=2*(x*y+z*w), r11=1-2*(x*x+z*z), r12=2*(y*z-x*w), r20=2*(x*z-y*w), r21=2*(y*z+x*w), r22=1-2*(x*x+y*y), c=B.cg, p=B.pos;
    const tx=p[0]-(r00*c[0]+r01*c[1]+r02*c[2]), ty=p[1]-(r10*c[0]+r11*c[1]+r12*c[2]), tz=p[2]-(r20*c[0]+r21*c[1]+r22*c[2]); B.M.set([r00,r10,r20,0,r01,r11,r21,0,r02,r12,r22,0,tx,ty,tz,1]); B.rot.set([r00,r10,r20,r01,r11,r21,r02,r12,r22]);
    for(let j=0;j<4;j++) B.bones.set([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],j*16); const cb=Math.cos(B.nozzle), sb=Math.sin(B.nozzle);
    for(const jt of B.jets){ const px=jt.p[0], pz=jt.p[2]; B.bones.set([cb,0,-sb,0,0,1,0,0,sb,0,cb,0,px-(cb*px+sb*pz),0,pz-(-sb*px+cb*pz),1],jt.k*16); } }
  /* ---------- per frame: load, place, read the controls, float, hit things, right itself, follow with the camera ---------- */
  update(host,dt,P){ const B=this, mode=P.camMode===GE_CAM[5], want=!!(P.boat||mode); B.on=false; if(mode&&!B.ui) host.playSync(P); if(!mode&&B.ui) B.overlay(host,false); if(!want) return;
    if(!host.baseWater){ B.msg='The boat needs a sea (turn on "Base water")'; return; } B.load(host); if(!B.ready||!host.HW) return; if(B.msg&&!B.failed) B.msg=''; if(B.gen!==host.genN) B.spawn(host); B.on=true;
    let thr=0, st=0, boost=0, brake=0; const K=B.keys, D=B.drive, A=B.api;
    if(mode){ if(K.has('KeyW')||K.has('ArrowUp')) thr+=1; if(K.has('KeyS')||K.has('ArrowDown')) thr-=1; if(K.has('KeyD')||K.has('ArrowRight')) st+=1; if(K.has('KeyA')||K.has('ArrowLeft')) st-=1; thr+=D.y; st+=D.x; boost=(K.has('ShiftLeft')||K.has('ShiftRight')||D.boost)?1:0; brake=(K.has('Space')||D.brake)?1:0; }
    if(A){ thr+=A.throttle||0; st+=A.steer||0; boost=boost||A.boost?1:0; brake=brake||A.brake?1:0; }
    thr=clamp(thr,-1,1); st=clamp(st,-1,1); const vb=seabQrot(seabQconj(B.q),B.v); if(brake) thr=vb[2]>.6?-1:0;
    B.throttle+=(thr-B.throttle)*(1-Math.exp(-dt*2.6)); B.boost+=(boost-B.boost)*(1-Math.exp(-dt*3)); B.nozzle+=clamp(st*.5-B.nozzle,-2.4*dt,2.4*dt);   /* steering right aims the jets' push to port (the hull's +x): the stern goes left and the bow turns right */
    for(let i=0;i<B.cells.length;i++){ const c=B.cells[i], p=B.point([c.x,c.yb,c.z]), h=host.waterAt(p[0],p[2]); B.wh[i]=h>-1e6?h:-1e6; }
    /* the sea's level and slope under the hull, for the wet band the shader draws */
    { const p=B.pos, h0=host.waterAt(p[0],p[2]), hx=host.waterAt(p[0]+2,p[2]), hz=host.waterAt(p[0],p[2]+2); B.wl=[h0,(hx-h0)/2,(hz-h0)/2,0]; }
    const e=4, land=Math.max(host.hAt(B.pos[0],B.pos[2]),host.hAt(B.pos[0]+e,B.pos[2]),host.hAt(B.pos[0]-e,B.pos[2]),host.hAt(B.pos[0],B.pos[2]+e),host.hAt(B.pos[0],B.pos[2]-e))>B.pos[1]-2.5;
    B.slam*=Math.exp(-dt*6); const n=Math.max(1,Math.min(8,Math.ceil(dt*120))); for(let i=0;i<n;i++) B.substep(dt/n,host,land);
    B.collide(host,P);
    if(![...B.pos,...B.v,...B.w,...B.q].every(Number.isFinite)) B.spawn(host);
    B.speed=Math.hypot(B.v[0],B.v[2]); const up=seabQrot(B.q,[0,1,0]); B.flipT=up[1]<.3?B.flipT+dt:0;
    if(B.flipT>1.6){ const f=seabQrot(B.q,[0,0,1]), yaw=Math.atan2(f[0],f[2]); B.q=[0,Math.sin(yaw/2),0,Math.cos(yaw/2)]; B.v=[0,0,0]; B.w=[0,0,0]; B.pos[1]+=.6; B.flipT=0; }   /* capsized for a while: set upright again */
    B.matrices(); B.chase(host,dt); if(B.ui) B.uiTick(); }
  /* the chase camera: behind the boat, eased; the drag's orbit swings back after two seconds under way */
  chase(host,dt){ const B=this, f=seabQrot(B.q,[0,0,1]); let dy=Math.atan2(f[0],f[2])-B.chaseYaw; dy=Math.atan2(Math.sin(dy),Math.cos(dy)); B.chaseYaw+=dy*(1-Math.exp(-dt*2.4));
    B.orbYaw=Math.atan2(Math.sin(B.orbYaw),Math.cos(B.orbYaw)); B.orbIdle+=dt; if(B.orbIdle>2&&B.speed>3) B.orbYaw*=Math.exp(-dt*.9);
    const cy=B.chaseYaw+B.orbYaw, tg=[B.pos[0],B.pos[1]+1.25,B.pos[2]]; for(let k=0;k<3;k++) B.chaseT[k]+=(tg[k]-B.chaseT[k])*(1-Math.exp(-dt*9));
    const p=B.orbPitch, D=B.orbDist, c=Math.cos(p), cam=[B.chaseT[0]-Math.sin(cy)*c*D,B.chaseT[1]+Math.sin(p)*D,B.chaseT[2]-Math.cos(cy)*c*D];
    /* looking down at the boat the camera rides at least 1.1 m above the waves; dragging it low lets that floor go gradually, so it sinks through the surface instead of popping under */
    const hc=host.waterAt(cam[0],cam[2]), t=clamp((.05-p)/.37,0,1), keep=1-t*t*(3-2*t); if(hc>-1e6) cam[1]+=keep*Math.max(hc+1.1-cam[1],0); cam[1]=Math.max(cam[1],host.hAt(cam[0],cam[2])+.8); B.camE=cam; }
  /* ---------- drawing: the main pass (opaque parts, then the glass) and the two near shadow cascades ---------- */
  draw(host,P,U,depth,ci){ const B=this; if(!B.on||!B.ready||P.onBoat===false) return; if(depth&&ci>1) return;
    if(!depth){ const p=B.pos, r=6.5; if(!FXR.boxVisible(FXR.planes(U.uVP),[p[0]-r,p[1]-r,p[2]-r],[p[0]+r,p[1]+r,p[2]+r])){ B.vis=false; return; } B.vis=true; }
    const pr=depth?(B.pD||(B.pD=geProgram(GE_HEAD+`out vec4 o; void main(){ o=vec4(0.); }`,SEAB_VS))):(B.pM||(B.pM=geProgram(SEAB_FS(),SEAB_VS)));
    geUse(pr,depth?{uVP:U.uVP,uBendR:0}:U); const L=pr.u; if(!depth){ FXR.refl.bindCube(pr,'uSkyCube',host.sky.tex,12); gl.uniformMatrix3fv(L.uRot,false,B.rot); gl.uniform1i(L.uBaseTex,13); gl.uniform1i(L.uNormTex,14); }
    gl.uniformMatrix4fv(L.uModel,false,B.M); gl.uniformMatrix4fv(L.uBones,false,B.bones); gl.uniform4fv(L.uWL,B.wl);
    gl.vertexAttrib4f(2,1,1,1,1); gl.vertexAttrib4f(3,1,0,0,0); gl.vertexAttrib4f(4,0,0,0,1); gl.vertexAttrib4f(5,0,0,0,0);   /* for the streams a part does not carry */
    const W=B.white||(B.white=(()=>{ const t=gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,t); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,255])); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR); return t; })());
    const part=q=>{ if(!depth){ gl.uniform1i(L.uMat,q.mat); gl.uniform1i(L.uTri,q.tri); gl.uniform1i(L.uHasBase,q.base?1:0); gl.uniform1i(L.uHasNorm,q.norm?1:0); gl.uniform4fv(L.uBaseCol,q.baseCol); gl.uniform1f(L.uRough,q.rough); gl.uniform1f(L.uMetal,q.metal); gl.uniform1f(L.uNScale,q.nScale); gl.uniform1f(L.uTexS,q.texS); gl.uniform3fv(L.uTint,q.tint);
        gl.activeTexture(gl.TEXTURE13); gl.bindTexture(gl.TEXTURE_2D,q.base||W); gl.activeTexture(gl.TEXTURE14); gl.bindTexture(gl.TEXTURE_2D,q.norm||W); }
      gl.bindVertexArray(q.vao); gl.drawElements(gl.TRIANGLES,q.count,q.itype,0); };
    gl.disable(gl.CULL_FACE); for(const q of B.prims) if(!q.blend) part(q);
    if(!depth){ gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE); gl.depthMask(false); for(const q of B.prims) if(q.blend) part(q); gl.depthMask(true); gl.disable(gl.BLEND); }
    gl.vertexAttrib4f(2,0,0,0,1); gl.vertexAttrib4f(3,0,0,0,1); gl.activeTexture(gl.TEXTURE0); gl.bindVertexArray(typeof quadVAO!=='undefined'?quadVAO:null); }
  /* ---------- controls on a phone: a stick for throttle and steering, Boost and Brake to hold ---------- */
  overlay(host,on){ const old=document.getElementById('geBoatUI'); if(old) old.remove(); this.ui=null; this.drive.x=this.drive.y=this.drive.boost=this.drive.brake=0; this.keys.clear(); if(!on) return;
    const root=document.createElement('div'); root.id='geBoatUI'; root.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:30;font:600 13px system-ui,-apple-system,sans-serif;color:#fff;user-select:none;-webkit-user-select:none';
    const glass='position:absolute;pointer-events:auto;touch-action:none;background:rgba(14,15,18,.5);border:1px solid rgba(255,255,255,.22);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);';
    const stick=document.createElement('div'); stick.style.cssText=glass+'left:18px;bottom:112px;width:118px;height:118px;border-radius:50%'; const knob=document.createElement('div'); knob.style.cssText='position:absolute;left:50%;top:50%;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;background:rgba(255,255,255,.75)'; stick.appendChild(knob); root.appendChild(stick);
    const D=this.drive, pt=e=>{ const r=stick.getBoundingClientRect(), max=r.width*.34; let dx=e.clientX-(r.left+r.width/2), dy=e.clientY-(r.top+r.height/2); const l=Math.hypot(dx,dy); if(l>max){ dx*=max/l; dy*=max/l; } knob.style.transform='translate('+dx+'px,'+dy+'px)'; D.x=max>0?dx/max:0; D.y=max>0?-dy/max:0; };
    const up=e=>{ if(stick.hasPointerCapture(e.pointerId)) stick.releasePointerCapture(e.pointerId); D.x=0; D.y=0; knob.style.transform=''; };
    stick.addEventListener('pointerdown',e=>{ e.preventDefault(); e.stopPropagation(); stick.setPointerCapture(e.pointerId); pt(e); }); stick.addEventListener('pointermove',e=>{ if(stick.hasPointerCapture(e.pointerId)) pt(e); }); stick.addEventListener('pointerup',up); stick.addEventListener('pointercancel',up);
    const hold=(css,label,key)=>{ const b=document.createElement('button'); b.type='button'; b.textContent=label; b.style.cssText=glass+'display:flex;align-items:center;justify-content:center;border-radius:999px;color:#fff;font:600 13px system-ui,sans-serif;'+css;
      const set=v=>e=>{ e.preventDefault(); e.stopPropagation(); D[key]=v; b.style.background=v?'rgba(255,255,255,.35)':'rgba(14,15,18,.5)'; }; b.addEventListener('pointerdown',set(1)); b.addEventListener('pointerup',set(0)); b.addEventListener('pointercancel',set(0)); b.addEventListener('pointerleave',set(0)); root.appendChild(b); return b; };
    hold('right:18px;bottom:176px;width:84px;height:52px;','Boost','boost'); hold('right:18px;bottom:112px;width:84px;height:52px;','Brake','brake');
    const info=document.createElement('div'); info.style.cssText='position:absolute;right:14px;top:58px;text-align:right;font:600 13px system-ui,sans-serif;text-shadow:0 1px 3px rgba(0,0,0,.7);font-variant-numeric:tabular-nums'; root.appendChild(info);
    const tip=document.createElement('div'); tip.style.cssText='position:absolute;left:50%;bottom:74px;transform:translateX(-50%);padding:5px 12px;border-radius:999px;background:rgba(18,20,26,.4);font:500 11.5px system-ui,sans-serif;white-space:nowrap;max-width:calc(100vw - 24px);overflow:hidden;text-overflow:ellipsis'; tip.textContent='Stick or W A S D to drive · drag to look round · drag up to go under'; root.appendChild(tip); setTimeout(()=>tip.remove(),7000);
    document.body.appendChild(root); this.ui={root,info,key:''};
    if(!window.__geBoatKeys){ window.__geBoatKeys=1; const ok=e=>typeof cur!=='undefined'&&cur===GameEngine&&Boat.ui&&!/INPUT|SELECT|TEXTAREA/.test((e.target||{}).tagName||'');
      window.addEventListener('keydown',e=>{ if(!ok(e)) return; Boat.keys.add(e.code); if(e.code==='Space'||e.code.startsWith('Arrow')) e.preventDefault(); }); window.addEventListener('keyup',e=>Boat.keys.delete(e.code)); window.addEventListener('blur',()=>Boat.keys.clear()); } }
  uiTick(){ const U=this.ui, k=Math.round(this.speed*1.944)+'|'+Math.round(this.throttle*100)+'|'+this.msg; if(k===U.key) return; U.key=k; U.info.textContent=this.msg||(Math.round(this.speed*1.944)+' kn · throttle '+Math.round(this.throttle*100)+'%'); }
  hud(){ return this.msg?this.msg:this.on?'boat: '+Math.round(this.speed*1.944)+' kn, throttle '+Math.round(this.throttle*100)+'%'+(this.aground?' (aground)':''):''; }
  /* wired by engine/main.js once every system has been made (R: the systems by key, R.core the scheduler, R.engine the old engine object): old names, steps, passes, script calls */
  init(R){ this.R=R;
    R.commands.on('boat.drive',(x=0,y=0,boost=0,brake=0)=>{ Object.assign(this.drive,{x:+x,y:+y,boost:+boost,brake:+brake}); return this.drive; },'boat.drive steer throttle [boost brake]: steer -1..1, throttle -1..1 (holds until changed)');
    R.commands.on('boat.take',()=>GE.set({camMode:GE_CAM[5]}),'the boat camera: drive the patrol boat');
Predator.step('water.boat','float and drive the boat',function(dt,t,P){ Boat.update(this,dt,P); },96);
Predator.busyIf('water.boat',function(P){ return Boat.loading?'loading the boat':''; });
Predator.freshIf('water.boat',function(){ Boat.gen=-1; });   /* a repeatable shot starts the boat from its mooring */
Object.assign(GameEngine,{ passBoat(X){ const {P,geoOn,fin,U,g}=X; if(!geoOn||!fin||!Boat.on) return; target(g); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); Boat.draw(this,P,U,false); this.pm('boat'); }, boatHud(){ return Boat.hud(); } });
Predator.pass({fn:'passBoat',sys:'water.boat',label:'boat',reads:'P geoOn fin U g',makes:'',at:102});
/* camera mode "Boat": the engine's camera follows the chase camera; dragging orbits it and a pinch or the wheel sets its distance */
{ const G=GameEngine, pv=G.playView, pc=G.playCam, ps=G.playSync, zm=G.zoom, ptr=G.pointer, live=P=>P&&P.camMode===GE_CAM[5]&&Boat.on&&Boat.ready;
  G.playView=function(P){ if(live(P)){ const Q=Object.create(P), e=Boat.camE, p=Boat.pos; Q.camDist=clamp(Math.hypot(e[0]-p[0],e[1]-p[1],e[2]-p[2]),3,4000); Q.tx=p[0]; Q.tz=p[2]; Q.pitch=clamp(Boat.orbPitch*57.3,4,80); this.zNear=.25; return Q; } return pv.call(this,P); };
  G.playCam=function(P,eye,ta){ if(live(P)){ const e=Boat.camE, t=Boat.chaseT; eye[0]=e[0]; eye[1]=e[1]; eye[2]=e[2]; ta[0]=t[0]; ta[1]=t[1]; ta[2]=t[2]; this.camUp=[0,1,0]; this.rigFree=true; return; } return pc.call(this,P,eye,ta); };
  G.playSync=function(P){ if(P.camMode===GE_CAM[5]){ const Y=this.playInit(); if(Y.on){ Y.on=false; } if(Y.fly){ Y.fly=false; this.camUp=null; } if(Y.ui){ Y.ui=''; this.playUI(''); } if(this.rigEl) this.rigOverlay(false); if(!Boat.ui) Boat.overlay(this,true); return; } if(Boat.ui) Boat.overlay(this,false); return ps.call(this,P); };
  G.zoom=function(f,P){ if(P&&P.camMode===GE_CAM[5]){ Boat.orbDist=clamp(Boat.orbDist/f,4,40); return null; } return zm.call(this,f,P); };
  G.pointer=function(e,P){ if(P&&P.camMode===GE_CAM[5]){ if(!e.first){ Boat.orbYaw-=e.dx*900*.006; Boat.orbPitch=clamp(Boat.orbPitch+e.dy*400*.004,-.5,1.25); Boat.orbIdle=0; } return; } return ptr.call(this,e,P); }; }
Object.assign(GE,{ /* GE.boat(): where the boat is and what it is doing · GE.boat({throttle,steer,boost,brake}) holds the controls from a script (null lets go) · GE.boat({reset:true}) back to its mooring */
  boat(o){ if(o===null) Boat.api=null; else if(o){ if(o.reset) Boat.gen=-1; const {reset,...d}=o; if(Object.keys(d).length) Boat.api={...(Boat.api||{}),...d}; }
    return {on:Boat.on,ready:Boat.ready,message:Boat.msg,pos:Boat.pos.map(v=>+v.toFixed(2)),speedKnots:+(Boat.speed*1.944).toFixed(1),throttle:+Boat.throttle.toFixed(2),nozzle:+Boat.nozzle.toFixed(2),draft:+Boat.draft.toFixed(2),wet:+Boat.wet.toFixed(2),aground:Boat.aground,
      up:+seabQrot(Boat.q,[0,1,0])[1].toFixed(3),massKg:Math.round(Boat.mass),columns:Boat.cells.length,triangles:Boat.tris||0,camera:Boat.camE.map(v=>+v.toFixed(2))}; } });
  }
}


/* =====================================================================
   Predator Engine · water system · the boat's wake (water/sea_wake.js): class SeaWake (BoatWake). GENERATED by tools/mk_ocean.py from the sea-state-ocean demo's wake
   shaders; the JS below them comes from tools/sea_wake.tail.js. A square window of water that follows the boat (some 140 m), in which real dispersive waves run
   (iWave): the hull presses on it as it moves, so the V of the wake, the stern waves and the turbulent track come out of the simulation. It also carries the foam
   the boat makes (jet wash, bow wave, slams), which decays into a long thin trail. The ocean surface adds the window's height, slopes and foam to the sea's.
     BoatWake.step(dt,P) · BoatWake.uniforms() -> {tex, rect} or null · BoatWake.clear() · BoatWake.report()
   Needs: boat (where it is, how hard it pushes), sea (the simulation's texture format), tiers. Runs only while the boat is out on the FFT ocean.
   Budget: 1 to 3 passes of N x N (160 to 320) with a 11 x 11 or 13 x 13 kernel per frame, one slope pass, one mip chain.
   ===================================================================== */
const SEAW_FS=GO_HEAD+`
uniform sampler2D uW;
uniform float uK[169];   // the 13 x 13 kernel. It used to be a texture, fetched once for every tap of every texel.
uniform int uN;
uniform int uP;
uniform ivec2 uShift;
uniform vec2 uOrigin;
uniform float uDx;
uniform float uDt;
uniform float uAlpha;
uniform vec3 uBP;
uniform vec2 uBF;
uniform vec2 uBR;
uniform float uDraft;
uniform float uBeamA[16];
uniform vec4 uFoamSrc;
uniform float uFoamDecay;
uniform float uFoamQ;
uniform float uVisc;
layout(location = 0) out vec4 o;
float beamAt(float z){
  float t = clamp((z + 4.15) / 8.65, 0.0, 1.0) * 15.0;
  int i = int(t); int j = min(i + 1, 15);
  return mix(uBeamA[i], uBeamA[j], t - float(i));
}
vec4 S(ivec2 q){
  q += uShift;
  if (q.x < 0 || q.y < 0 || q.x >= uN || q.y >= uN) return vec4(0.0);
  return texelFetch(uW, q, 0);
}
void main(){
  ivec2 q = ivec2(gl_FragCoord.xy);
  vec4 c = S(q);
  float vd = 0.0;
  for (int j = -6; j <= 6; j++) {
    if (j < -uP || j > uP) continue;
    for (int i = -6; i <= 6; i++) {
      if (i < -uP || i > uP) continue;
      vec4 n = S(q + ivec2(i, j));
      vd += uK[(j + 6) * 13 + i + 6] * (n.x + n.w);
    }
  }
  vec4 nx1 = S(q + ivec2(1, 0)), nx0 = S(q - ivec2(1, 0)), nz1 = S(q + ivec2(0, 1)), nz0 = S(q - ivec2(0, 1));
  float a = uAlpha * uDt;
  float hn = (c.x * (2.0 - a) - c.y - 9.81 * uDt * uDt / uDx * vd) / (1.0 + a);
  // viscous damping of the surface velocity: removes grid-scale ripples that otherwise stand in the track
  hn += uVisc * ((nx1.x + nx0.x + nz1.x + nz0.x - 4.0 * c.x) - (nx1.y + nx0.y + nz1.y + nz0.y - 4.0 * c.y));
  float e = float(min(min(q.x, q.y), min(uN - 1 - q.x, uN - 1 - q.y)));
  float edge = smoothstep(0.0, 18.0, e);
  vec2 wp = uOrigin + (vec2(q) + 0.5) * uDx;
  vec2 d = wp - uBP.xz;
  float lz = dot(d, uBF), lx = dot(d, uBR);
  float hb = beamAt(clamp(lz, -4.15, 4.5));
  float pr = 0.0;
  if (lz > -5.6 && lz < 4.8) {
    float w = max(beamAt(clamp(lz, -3.6, 4.5)), 0.3) * 0.95;
    pr = uDraft * exp(-lx * lx / (w * w)) * smoothstep(-5.4, -3.6, lz) * (1.0 - smoothstep(0.6, 4.6, lz));
  }
  float g = length(vec2(nx1.x - nx0.x, nz1.x - nz0.x)) / (2.0 * uDx);
  float side = abs(lx) - hb;
  float wr = 0.75 + max(-4.2 - lz, 0.0) * 0.12;
  float src = uFoamSrc.x * smoothstep(-9.0, -5.5, lz) * (1.0 - smoothstep(-4.4, -3.9, lz)) * (1.0 - smoothstep(wr * 0.7, wr * 1.25, abs(lx)));
  src += uFoamSrc.y * smoothstep(-0.3, 0.1, side) * (1.0 - smoothstep(0.25, 1.1, side)) * smoothstep(-2.5, 0.5, lz) * (1.0 - smoothstep(3.4, 4.5, lz));
  src += uFoamSrc.z * smoothstep(-0.4, 0.2, side) * (1.0 - smoothstep(0.5, 2.4, side)) * step(-4.8, lz) * step(lz, 5.2);
  float near = 1.0 - smoothstep(18.0, 45.0, length(d));
  // only crests tall enough to break, or slopes steep enough to spill, whiten near the hull; low wake ridges stay clear
  src += (max(c.x - 0.3, 0.0) * 9.0 * uFoamSrc.w + max(g - 0.22, 0.0) * 4.0) * near;
  // Aerated white water collapses fast and leaves a long, thin trail: thick foam also decays in proportion to
  // itself, so the boil behind the transom stays dense for a few metres and then breaks into lace.
  float fn = c.z * exp(-uFoamDecay * uDt) / (1.0 + uFoamQ * c.z * uDt) + src * uDt;
  fn = mix(fn, (nx1.z + nx0.z + nz1.z + nz0.z) * 0.25, 0.05);
  o = vec4(hn * edge, c.x * edge, min(fn, 2.0) * edge, pr);
}`;
const SEAW_FSD=GO_HEAD+`
uniform sampler2D uW;
uniform int uN;
uniform float uDx;
out vec4 o;
void main(){
  ivec2 q = ivec2(gl_FragCoord.xy);
  int m = uN - 1;
  vec4 c = texelFetch(uW, q, 0);
  float x1 = texelFetch(uW, clamp(q + ivec2(1, 0), ivec2(0), ivec2(m)), 0).x;
  float x0 = texelFetch(uW, clamp(q - ivec2(1, 0), ivec2(0), ivec2(m)), 0).x;
  float z1 = texelFetch(uW, clamp(q + ivec2(0, 1), ivec2(0), ivec2(m)), 0).x;
  float z0 = texelFetch(uW, clamp(q - ivec2(0, 1), ivec2(0), ivec2(m)), 0).x;
  o = vec4(c.x, (x1 - x0) / (2.0 * uDx), (z1 - z0) / (2.0 * uDx), c.z);
}`;
/* window size (cells), cell size (m), kernel half-width and steps per second by tier (the demo's low / medium / high / ultra) */
const SEAW_QUAL={'Extra Low':{N:160,dx:.85,P:5,hz:30},'Low':{N:160,dx:.85,P:5,hz:30},'Medium':{N:192,dx:.72,P:5,hz:30},'High':{N:256,dx:.6,P:6,hz:60},'Extra High':{N:320,dx:.55,P:6,hz:60},'Super':{N:320,dx:.55,P:6,hz:60}};
class SeaWake extends PESystem {
  static key='wake'; static needs=['boat','sea','tiers'];
  constructor(){ super('water.wake',{label:'Water: boat wake',file:'sea_wake.js',groups:['Ocean'],isOn:P=>!!(P.boat||P.camMode===GE_CAM[5])}); this.W=null; this.p=null; this.ran=0; }
  init(R){ this.R=R; Predator.uniforms(this.name,3,()=>this.shared()); Predator.step('water.wake','the wake behind the boat',function(dt,t,P){ BoatWake.step(dt,P); },97);
    Predator.freshIf('water.wake',()=>{ BoatWake.clear(); });   /* a repeatable shot starts from flat water */
    GE.wake=()=>BoatWake.report(); }
  /* Lattice kernel for G(k) = k^2/sqrt(k^2 + k0^2) * exp(-s k^2): deep-water dispersion (omega^2 = g|k|) for the short and middle wavelengths, rolling over to a finite
     speed for the longest ones so the kernel decays fast enough to truncate. The truncated remainder goes back in as a small blur, which keeps G(0) = 0 and G(k) >= 0. */
  kernel(P){ const k0=P>=6?.5:.6, sg=.15, n=64, G=new Float64Array(n*n), cs=[], kf=a=>(a<n/2?a:a-n)*2*Math.PI/n;
    for(let b=0;b<n;b++) for(let a=0;a<n;a++){ const kx=kf(a), ky=kf(b), k2=kx*kx+ky*ky; G[b*n+a]=k2/Math.sqrt(k2+k0*k0)*Math.exp(-sg*k2); }
    for(let i=0;i<=6;i++){ const c=new Float64Array(n); for(let a=0;a<n;a++) c[a]=Math.cos(kf(a)*i); cs.push(c); }
    const g=[]; for(let j=0;j<=6;j++) for(let i=0;i<=6;i++){ let v=0; for(let b=0;b<n;b++){ let r=0; for(let a=0;a<n;a++) r+=G[b*n+a]*cs[i][a]; v+=r*cs[j][b]; } g[j*7+i]=v/(n*n); }
    const K=new Float32Array(169); let sum=0; for(let j=-P;j<=P;j++) for(let i=-P;i<=P;i++){ const v=g[Math.abs(j)*7+Math.abs(i)]; K[(j+6)*13+i+6]=v; sum+=v; }
    let bs=0; const B=[]; for(let j=-3;j<=3;j++) for(let i=-3;i<=3;i++){ const w=Math.exp(-(i*i+j*j)/(2*1.44)); B.push([i,j,w]); bs+=w; }
    for(const [i,j,w] of B) K[(j+6)*13+i+6]-=sum*w/bs; return K; }
  alloc(N,dx,P){ this.free(); const half=this.R.sea.safe&&this.R.sea.safe.half, lv=Math.floor(Math.log2(N))+1;
    const tex=(fmt,levels,lin)=>{ const t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t); gl.texStorage2D(gl.TEXTURE_2D,levels,fmt,N,N); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,lin?gl.LINEAR_MIPMAP_LINEAR:gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,lin?gl.LINEAR:gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE); return t; };
    const fb=t=>{ const f=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,f); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0); gl.viewport(0,0,N,N); gl.clearBufferfv(gl.COLOR,0,[0,0,0,0]); return f; };
    const st=[tex(half?gl.RGBA16F:gl.RGBA32F,1,false),tex(half?gl.RGBA16F:gl.RGBA32F,1,false)], der=tex(gl.RGBA16F,lv,true);
    if(!this.p) this.p={wake:program(SEAW_FS),der:program(SEAW_FSD)};
    this.W={N,dx,P,st,der,ker:this.kernel(P),cur:0,fbo:[fb(st[0]),fb(st[1])],derFbo:fb(der),ox:0,oz:0,acc:0,placed:false}; gl.bindFramebuffer(gl.FRAMEBUFFER,null); return this.W; }
  free(){ const W=this.W; if(!W) return; [...W.st,W.der].forEach(t=>gl.deleteTexture(t)); [...W.fbo,W.derFbo].forEach(f=>gl.deleteFramebuffer(f)); this.W=null; }
  clear(){ const W=this.W; if(!W) return; for(const f of [...W.fbo,W.derFbo]){ gl.bindFramebuffer(gl.FRAMEBUFFER,f); gl.viewport(0,0,W.N,W.N); gl.clearBufferfv(gl.COLOR,0,[0,0,0,0]); } gl.bindFramebuffer(gl.FRAMEBUFFER,null); W.placed=false; W.acc=0; }
  /* iWave: dispersive surface waves in a window that follows the boat; the hull is a moving pressure patch. Up to 3 fixed steps a frame, then the slopes for the surface. */
  step(dt,P){ const B=this.R.boat; if(!(B.on&&B.ready)){ if(this.W) this.free(); return; }
    const Q=SEAW_QUAL[this.R.tiers.now]||SEAW_QUAL.Medium; let W=this.W; if(!W||W.N!==Q.N||W.P!==Q.P||W.dx!==Q.dx) W=this.alloc(Q.N,Q.dx,Q.P);
    const f=seabQrot(B.q,[0,0,1]), fl=Math.hypot(f[0],f[2])||1, fx=f[0]/fl, fz=f[2]/fl, l=seabQrot(B.q,[1,0,0]), ll=Math.hypot(l[0],l[2])||1;
    const L=W.N*W.dx, ox=Math.round((B.pos[0]-fx*L*.2)/W.dx-W.N/2), oz=Math.round((B.pos[2]-fz*L*.2)/W.dx-W.N/2); if(!W.placed){ W.ox=ox; W.oz=oz; W.placed=true; }
    const stp=1/Q.hz; W.acc=Math.min(W.acc+dt,3*stp); let n=0; gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindVertexArray(quadVAO); const pw=this.p.wake, u=pw.u, loc=k=>u[k]||u[k+'[0]'];
    while(W.acc>=stp-1e-6&&n<3){ const sh=n===0?[ox-W.ox,oz-W.oz]:[0,0]; if(n===0){ W.ox=ox; W.oz=oz; } const nx=1-W.cur; gl.bindFramebuffer(gl.FRAMEBUFFER,W.fbo[nx]); gl.viewport(0,0,W.N,W.N);
      use(pw,{uW:{tex:W.st[W.cur]},uN:{i:W.N},uP:{i:W.P},uOrigin:[W.ox*W.dx,W.oz*W.dx],uDx:W.dx,uDt:stp,uAlpha:.07,uBP:[B.M[12],B.M[13],B.M[14]],uBF:[fx,fz],uBR:[l[0]/ll,l[2]/ll],uDraft:B.pdraft*(1+1.5*clamp(B.speed/7,0,1)),
        /* foam only where the boat works the water: jet wash scales with thrust and speed, so an idling or drifting hull leaves the sea clean, and only a real bow slam throws white water */
        uFoamSrc:[B.sternWet*(1.1*Math.abs(B.throttle)*(1+.4*B.boost)+clamp((B.speed-1)/8,0,1.3))*1.6,clamp((B.speed-2.5)/8,0,1.4)*2.4*Math.min(1,B.wet*20),clamp(B.slam-.6,0,4)*.9,clamp(B.speed/9,0,1.2)],uFoamDecay:Math.LN2/5,uFoamQ:.9,uVisc:.6*stp});
      gl.uniform1fv(loc('uK'),W.ker); gl.uniform1fv(loc('uBeamA'),B.beam); gl.uniform2i(loc('uShift'),clamp(sh[0],-W.N,W.N),clamp(sh[1],-W.N,W.N));
      gl.drawArrays(gl.TRIANGLES,0,3); W.cur=nx; W.acc-=stp; n++; this.ran++; }
    if(n){ gl.bindFramebuffer(gl.FRAMEBUFFER,W.derFbo); gl.viewport(0,0,W.N,W.N); use(this.p.der,{uW:{tex:W.st[W.cur]},uN:{i:W.N},uDx:W.dx}); gl.drawArrays(gl.TRIANGLES,0,3);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,W.der); gl.generateMipmap(gl.TEXTURE_2D); gl.bindTexture(gl.TEXTURE_2D,null); }
    gl.bindFramebuffer(gl.FRAMEBUFFER,null); }
  /* what the ocean surface reads: (height, slope x, slope z, foam) and the window (x0, z0, size, on) */
  /* the shared uniforms: the engine sea's water pass reads the wake from U */
  shared(){ const k=this.uniforms(); return {uWkT:{tex:k?k.tex:FXR.refl.dummy2D().tex},uWkR:k?k.rect:[0,0,1,0]}; }
  uniforms(){ const W=this.W; return W&&W.placed?{tex:W.der,rect:[W.ox*W.dx,W.oz*W.dx,W.N*W.dx,1]}:null; }
  report(){ const W=this.W; return W?{on:true,cells:W.N,cell:W.dx,window:+(W.N*W.dx).toFixed(1),steps:this.ran,at:[W.ox*W.dx,W.oz*W.dx]}:{on:false,steps:this.ran}; }
}

/* =====================================================================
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
const OCEAN_GLSL=`
const float OC_PI = 3.14159265359;
float oc_hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec3 oc_hash31(float p){ vec3 p3 = fract(vec3(p) * vec3(0.1031, 0.1030, 0.0973)); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xxy + p3.yzz) * p3.zyx); }
vec4 oc_hash43(vec3 p){ vec4 p4 = fract(vec4(p.xyzx) * vec4(0.1031, 0.1030, 0.0973, 0.1099)); p4 += dot(p4, p4.wzxy + 33.33); return fract((p4.xxyz + p4.yzzw) * p4.zywx); }
float oc_vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(oc_hash12(i), oc_hash12(i + vec2(1.0, 0.0)), u.x), mix(oc_hash12(i + vec2(0.0, 1.0)), oc_hash12(i + vec2(1.0, 1.0)), u.x), u.y); }
float oc_fbm(vec2 p, int oct){ float a = 0.5, s = 0.0; mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 6; i++){ if (i >= oct) break; s += a * oc_vnoise(p); p = m * p; a *= 0.5; } return s; }
vec2 oc_envUV(vec3 d){ float az = atan(d.z, d.x); float el = asin(clamp(d.y, 0.0, 1.0)); return vec2(az * 0.15915494 + 0.5, sqrt(el * 0.63661977)); }
float oc_linDepth(float d, float n, float f){ float z = d * 2.0 - 1.0; return 2.0 * n * f / (f + n - z * (f - n)); }
float oc_hgPhase(float mu, float g){ float gg = g * g; return (1.0 - gg) / (4.0 * OC_PI * pow(max(1.0 + gg - 2.0 * g * mu, 1e-4), 1.5)); }
// Anime mode (0 = off, 1 = on, in between while it fades over).
uniform float ocAnime;
// The light a white, matt surface facing up would send back: what the cel colours are painted in.
vec3 oc_celWhite(vec3 sunCol, vec3 amb, vec3 sunDir){ return sunCol * (max(sunDir.y, 0.0) * 0.75 + 0.1) / OC_PI + amb * 0.95; }
// Cel shading: keeps a colour's hue and snaps its brightness to a few flat steps, with a thin soft edge between
// them. The steps are even to the eye (square-root spacing) and measured against ref, the brightness of white.
vec3 oc_celBands(vec3 c, float ref, float steps){
  float l = max(max(c.r, c.g), max(c.b, 1e-6));
  float x = sqrt(min(l / ref, 4.0)) * steps, f = fract(x);
  float q = (floor(x) + smoothstep(0.4, 0.6, f)) / steps;
  q = max(q, 0.45 / steps);
  return c * (q * q * ref / l);
}

uniform highp sampler2DArray ocDisp;
uniform vec4 ocL;
vec3 oc_dispAt(vec2 x, float lod){
  return textureLod(ocDisp, vec3(x / ocL.x, 0.0), lod).xyz
       + textureLod(ocDisp, vec3(x / ocL.y, 1.0), lod).xyz
       + textureLod(ocDisp, vec3(x / ocL.z, 2.0), lod).xyz;
}
float oc_waterHeight(vec2 x){
  vec2 u = x;
  for (int i = 0; i < 3; i++){
    vec3 d = textureLod(ocDisp, vec3(u / ocL.x, 0.0), 0.0).xyz + textureLod(ocDisp, vec3(u / ocL.y, 1.0), 0.0).xyz;
    u = x - d.xz;
  }
  return oc_dispAt(u, 0.0).y;
}
uniform sampler2D ocWakeTex;
uniform vec4 ocWakeRect;
vec4 oc_wakeAt(vec2 x){
  vec2 uv = (x - ocWakeRect.xy) / ocWakeRect.z;
  if (ocWakeRect.w < 0.5 || uv.x <= 0.0 || uv.y <= 0.0 || uv.x >= 1.0 || uv.y >= 1.0) return vec4(0.0);
  return textureLod(ocWakeTex, uv, 0.0);
}

uniform vec3 ocSigmaT;
uniform vec3 ocUwCol;
uniform vec3 ocSunRefr;
uniform vec3 ocSunColor;
vec3 oc_uwScatter(vec3 dir, float depth){
  float up = smoothstep(-0.8, 1.0, dir.y);
  vec3 c = ocUwCol * (0.07 + 0.93 * up * up * sqrt(up));
  c += ocUwCol * oc_hgPhase(dot(dir, ocSunRefr), 0.72) * 3.0;
  return c * exp(-ocSigmaT * max(depth, 0.0) * 0.6);
}
`;
const OCEAN_VS=`#version 300 es
precision highp float; precision highp int; precision highp sampler2DArray;
${OCEAN_GLSL} ${GE_BEND}
layout(location = 0) in vec2 aGrid;
layout(location = 1) in vec4 aNode;
uniform mat4 ocVP;
uniform vec3 ocCam;
uniform vec4 ocMorph[12];
out vec3 vWorld;
out vec3 vB;
out vec2 vXZ;
out float vH;
out float vK;
uniform sampler2D ocT;
uniform sampler2D ocW;
uniform float ocS;
float oc_ocShore(vec2 p){ vec2 uv = p / ocS + 0.5; vec2 e = abs(uv - 0.5); float edge = smoothstep(0.42, 0.5, max(e.x, e.y)); if (edge >= 1.0) return 1.0;
  vec4 t = textureLod(ocT, uv, 0.0); float d = max(textureLod(ocW, uv, 0.0).r, -t.r); return mix(smoothstep(0.15, 4.5, d), 1.0, edge); }
void main(){
  float cell = aNode.z;
  int lvl = int(aNode.w + 0.5);
  vec2 pos = aNode.xy + aGrid * cell;
  float dist = length(vec3(pos.x - ocCam.x, ocCam.y, pos.y - ocCam.z));
  vec4 mr = ocMorph[lvl];
  float k = clamp((dist - mr.x) / (mr.y - mr.x), 0.0, 1.0);
  vec2 fr = fract(aGrid * 0.5) * 2.0;
  pos = aNode.xy + (aGrid - fr * k) * cell;
  float eff = cell * (1.0 + k);
  float n = ocL.w;
  vec3 d = vec3(0.0);
  float l0 = log2(max(eff / (ocL.x / n), 1.0));
  float l1 = log2(max(eff / (ocL.y / n), 1.0));
  float l2 = log2(max(eff / (ocL.z / n), 1.0));
  d += textureLod(ocDisp, vec3(pos / ocL.x, 0.0), l0).xyz;
  if (l1 < 7.0) d += textureLod(ocDisp, vec3(pos / ocL.y, 1.0), l1).xyz;
  if (l2 < 6.0) d += textureLod(ocDisp, vec3(pos / ocL.z, 2.0), l2).xyz;
  vK = oc_ocShore(pos); d *= vK;
  float wh = oc_wakeAt(pos).x;
  vXZ = pos;
  vWorld = vec3(pos.x + d.x, d.y + wh, pos.y + d.z);
  vH = d.y + wh;
  vB = geBend(vWorld);
  gl_Position = ocVP * vec4(vB, 1.0);
}`;
const OCEAN_FS=()=>GE_HEAD+`layout(location=0) out vec4 o0; ${GE_COMMON} uniform samplerCube uSkyCube;
${OCEAN_GLSL}
in vec3 vWorld;
in vec3 vB;
in vec2 vXZ;
in float vH;
in float vK;
uniform highp sampler2DArray ocDeriv;
uniform sampler2D ocOpaque;
uniform sampler2D ocOpaqueBlur;
uniform vec3 ocCamB;
uniform vec3 ocSunDir;
uniform vec3 ocAmb;
uniform vec3 ocDeep;
uniform vec3 ocSSS;
uniform vec2 ocInvRes;
uniform float ocNear;
uniform float ocFar;
uniform float ocTime;
uniform float ocHs;
uniform float ocFoamW;
uniform float ocSea;
uniform vec4 ocSlopeVar;
uniform vec2 ocWindDir;
uniform vec3 ocFwd;
uniform float ocLens;
uniform float ocReach;
uniform mat4 ocBoatInv;
uniform float ocBoatOn;
uniform float ocBeamA[16];
uniform mat4 ocVP;
uniform vec3 ocRight;
uniform vec3 ocUp;
uniform vec2 ocTan;
uniform vec2 ocRes;
uniform vec4 ocSsr;     // x: march steps (0 = off), y: refinement steps, z: longest ray (m), w: dispersion on
uniform float ocJit;    // per-frame offset of the random step jitter
// interleaved gradient noise: a per-pixel random number whose neighbours differ as much as possible
float oc_ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
vec2 oc_projUV(vec3 p){ vec4 h = ocVP * vec4(p, 1.0); return h.xy / max(h.w, 1e-4) * 0.5 + 0.5; }
float oc_sceneZ(vec2 uv){ float d = textureLod(ocOpaque, uv, 0.0).a; if (d > 5.4e4) return ocFar; vec2 c = uv * 2.0 - 1.0; return d / length(vec3(c * ocTan, 1.0)); }
// the scene behind the water (blurred by lod), with the engine's exposure taken back out
vec3 oc_sceneCol(vec2 uv, float lod){
  if (lod < 0.75) return textureLod(ocOpaque, uv, 0.0).rgb / uExp;
  vec3 b = textureLod(ocOpaqueBlur, uv, max(lod - 1.0, 0.0)).rgb / uExp;
  return lod < 1.25 ? mix(textureLod(ocOpaque, uv, 0.0).rgb / uExp, b, (lod - 0.75) * 2.0) : b;
}
vec3 oc_env(vec3 d, float lod){ return textureLod(uSkyCube, d, lod).rgb; }
// the stretch of screen height (uv.y, low to high) that anything above the water spans around this pixel's column;
// x < 0: nothing to reflect
vec2 oc_skySpan(){ return vec2(0.0, 1.0); }
vec3 oc_viewPos(vec2 uv, float z){ vec2 c = uv * 2.0 - 1.0; return ocCamB + z * (ocFwd + c.x * ocTan.x * ocRight + c.y * ocTan.y * ocUp); }
// Screen-space ray march against the opaque scene's depth. The steps are spread evenly over the ray's on-screen
// length and all shifted by a random per-pixel, per-frame offset, so where a fixed pattern would show stair-step
// bands it leaves fine noise that the moving waves hide; a binary search then pins the crossing. Returns the hit
// (uv, confidence, distance along the ray) and its view depth in zh.
vec4 oc_ssTrace(vec3 P0, vec3 dir, float maxLen, float jit, vec2 ySpan, out float zh){
  zh = 0.0;
  vec4 H0 = ocVP * vec4(P0, 1.0), HD = ocVP * vec4(dir, 0.0);
  if (H0.w <= ocNear * 2.0) return vec4(0.0);
  float L = maxLen;
  if (HD.w < 0.0) L = min(L, (H0.w - ocNear * 2.0) / -HD.w);
  if (L < 0.2) return vec4(0.0);
  vec4 H1 = H0 + HD * L;
  float k0 = 1.0 / H0.w, k1 = 1.0 / H1.w;
  vec2 s0 = H0.xy * k0, s1 = H1.xy * k1, ds = s1 - s0;
  float u1 = 1.0;
  if (abs(ds.x) > 1e-6) u1 = min(u1, (sign(ds.x) - s0.x) / ds.x);
  if (abs(ds.y) > 1e-6) u1 = min(u1, (sign(ds.y) - s0.y) / ds.y);
  // march only over the stretch of screen where something above the water stands
  float ocS = 0.0;
  if (ds.y > 1e-6) { u1 = min(u1, (ySpan.y * 2.0 - 1.0 - s0.y) / ds.y); ocS = max((ySpan.x * 2.0 - 1.0 - s0.y) / ds.y, 0.0); }
  if (u1 <= ocS) return vec4(0.0);
  float px = length(ds * (u1 - ocS) * 0.5 * ocRes);
  float n = floor(min(ocSsr.x, max(px / 3.0, 2.0)));   // never finer than three pixels a step
  float du = (u1 - ocS) / n;
  float ocA = ocS, dA = -1.0, ocB = -1.0;
  bool solidA = false;
  for (int i = 0; i < 49; i++) {
    if (float(i) > n) break;
    // the jittered steps, then one last look at the very end so the stretch after the last step isn't skipped
    float u = float(i) < n ? ocS + (float(i) + jit) * du : u1;
    float zs = oc_sceneZ(mix(s0, s1, u) * 0.5 + 0.5);
    float d = 1.0 / mix(k0, k1, u) - zs;
    bool solid = zs < ocFar * 0.9;
    // a hit is a crossing: behind the depth buffer now and in front of it one step ago, or only just behind it
    if (solid && d > 0.0 && (dA <= 0.0 || d < 0.3 + zs * 0.012)) { ocB = u; break; }
    // In front of something one step, open sky the next: the ray may have slipped behind that object's top or side
    // between the two. Halve the gap looking for a point behind it, so rays that meet an object near its edge
    // aren't lost between steps.
    if (!solid && solidA) {
      float a = ocA, c = u;
      for (int k = 0; k < 8; k++) {
        if (float(k) >= ocSsr.y) break;
        float m = 0.5 * (a + c);
        float zm = oc_sceneZ(mix(s0, s1, m) * 0.5 + 0.5);
        if (zm >= ocFar * 0.9) { c = m; continue; }
        if (1.0 / mix(k0, k1, m) > zm) { ocB = m; break; }
        a = m;
      }
      if (ocB >= 0.0) break;
    }
    ocA = u; dA = d; solidA = solid;
  }
  if (ocB < 0.0) return vec4(0.0);
  for (int k = 0; k < 8; k++) {
    if (float(k) >= ocSsr.y) break;
    float m = 0.5 * (ocA + ocB);
    if (1.0 / mix(k0, k1, m) > oc_sceneZ(mix(s0, s1, m) * 0.5 + 0.5)) ocB = m; else ocA = m;
  }
  vec2 uv = mix(s0, s1, ocB) * 0.5 + 0.5;
  zh = 1.0 / mix(k0, k1, ocB);
  float zs = oc_sceneZ(uv);
  // a ray that ends up well behind what's on screen slipped behind a thin object: not a hit
  float conf = 1.0 - smoothstep(0.8 + zs * 0.02, 3.0 + zs * 0.08, zh - zs);
  vec2 e = min(uv, 1.0 - uv);
  conf *= smoothstep(0.0, 0.06, min(e.x, e.y));
  float t = ocB * H0.w / ((1.0 - ocB) * H1.w + ocB * H0.w) * L;
  return vec4(uv, conf, t);
}
float oc_beamAt(float z){
  float t = clamp((z + 4.15) / 8.65, 0.0, 1.0) * 15.0;
  int i = int(t); int j = min(i + 1, 15);
  return mix(ocBeamA[i], ocBeamA[j], t - float(i));
}
float oc_lace(vec2 p){
  vec2 i = floor(p), f = fract(p);
  float d1 = 8.0, d2 = 8.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(float(x), float(y));
    vec2 r = g + vec2(oc_hash12(i + g), oc_hash12(i + g + 19.19)) - f;
    float d = dot(r, r);
    if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
  }
  return sqrt(d2) - sqrt(d1);
}
// Anime water. Flat colour bands follow the big wave shapes (how high the water stands and how its face is turned to
// the light and the eye), with hard-edged white foam and its pale rim, sun glints with crisp edges, drifting cell
// lines on the surface, a banded reflection toward the horizon, and the bed showing through the shallows.
// Every colour is an albedo painted in the scene's own light, so sun height and weather still tint it.
vec3 oc_animeWater(vec3 Ns, vec3 V, vec3 L, float foam, float cover, float contact, vec3 refl, vec3 spec, vec3 bed, float bedT, float dist, vec2 wp){
  vec3 W = oc_celWhite(ocSunColor, ocAmb, L);
  float Wl = max(W.r, max(W.g, W.b));
  float fz = 1.0 - max(dot(Ns, V), 0.0);
  float hN = clamp(vH / max(ocHs, 0.4) * 0.5 + 0.5, 0.0, 1.0);
  float t = hN * 0.7 + (dot(Ns, normalize(L + vec3(0.0, 0.7, 0.0))) - 0.72) * 1.6 + fz * 0.35;
  float e = fwidth(t) * 1.1 + 0.003;
  float b1 = smoothstep(0.4 - e, 0.4 + e, t), b2 = smoothstep(0.74 - e, 0.74 + e, t);
  vec3 alb = mix(mix(vec3(0.02, 0.15, 0.44), vec3(0.035, 0.3, 0.64), b1), vec3(0.1, 0.52, 0.78), b2);
  vec3 c = alb * W;
  // the bed, where the water is shallow or clear enough to show it, behind a hard edge
  c = mix(c, bed, smoothstep(0.1, 0.3, bedT) * 0.5);
  // reflection: banded, and only toward the horizon
  c = mix(c, oc_celBands(min(refl, W * 1.5), Wl, 4.0), smoothstep(0.6, 0.68, fz) * 0.45);
  // cell lines drifting on the surface, thinner and fainter with distance
  float lf = 1.0 - smoothstep(50.0, 200.0, dist);
  if (lf > 0.0) {
    vec2 q = wp * 0.42 + vec2(ocTime * 0.06, 0.0) + 0.5 * vec2(sin(wp.y * 0.37 + ocTime * 0.6), cos(wp.x * 0.31 - ocTime * 0.5))
           + 0.22 * vec2(sin(wp.y * 1.3 - ocTime * 0.9), cos(wp.x * 1.1 + ocTime * 0.8));
    float lw = 0.006 + fwidth(q.x) * 0.9;
    float patchy = smoothstep(0.42, 0.58, oc_vnoise(wp * 0.07 + vec2(0.0, ocTime * 0.02)));   // they come and go in patches
    c = mix(c, vec3(0.5, 0.86, 0.96) * W, (1.0 - smoothstep(lw, lw * 1.8, oc_lace(q))) * 0.42 * lf * patchy);
  }
  // glints
  float sg = dot(spec, vec3(0.3333)) / max(dot(ocSunColor, vec3(0.3333)), 1e-6);
  c = mix(c, W * 2.4, smoothstep(1.1, 1.4, sg));
  // Foam: a white core inside a pale rim. Only where the foam really covers the water; the thin lace that realistic
  // foam trails over lightly covered water would turn into a heavy net once its edges are made hard.
  float fo = foam * smoothstep(0.25, 0.6, cover);
  // In a heavy sea the foam covers nearly everything, which drawn flat would be one white slab. Break it into
  // big drifting rafts instead, so the blue bands still show between them.
  float heavy = smoothstep(0.6, 1.2, cover);
  if (heavy > 0.0) {
    float raft = oc_vnoise(wp * 0.045 + vec2(ocTime * 0.03, 0.0)) * 0.65 + oc_vnoise(wp * 0.13 - vec2(0.0, ocTime * 0.05)) * 0.35;
    fo *= mix(1.0, smoothstep(0.38, 0.6, raft), heavy);
  }
  fo = max(fo, contact * 0.9);
  float ef = fwidth(fo) + 0.02;
  c = mix(c, vec3(0.66, 0.9, 0.97) * W, smoothstep(0.2 - ef, 0.2 + ef, fo));
  c = mix(c, W * 1.05, smoothstep(0.46 - ef, 0.46 + ef, fo));
  return c;
}
float oc_foamPattern(vec2 p, float stretch, float dist){
  // The finest layers fade to their average with distance, where they'd only shimmer, and aren't computed past that.
  vec2 q = vec2(p.x * mix(1.0, 0.3, stretch), p.y);
  vec2 qa = q * 0.45 + vec2(ocTime * 0.04, 0.0);
  float a = oc_fbm(qa, 3);
  float f4 = 1.0 - smoothstep(120.0, 220.0, dist);
  mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  a += 0.0625 * (f4 > 0.0 ? mix(0.5, oc_vnoise(m * (m * (m * qa))), f4) : 0.5);
  float fb = 1.0 - smoothstep(60.0, 140.0, dist);
  float b = fb > 0.0 ? mix(0.5, oc_vnoise(q * 2.7 + vec2(0.0, ocTime * 0.07)), fb) : 0.5;
  float l = 0.45;
  if (dist < 80.0) {
    vec2 w = q * 1.6 + vec2(ocTime * 0.05, 0.0);
    w += (vec2(oc_vnoise(q * 0.9), oc_vnoise(q * 0.9 + 7.3)) - 0.5) * 1.3;
    l = mix(1.0 - smoothstep(0.0, 0.6, oc_lace(w)), 0.45, smoothstep(20.0, 80.0, dist));
  }
  return clamp(a * 0.66 + b * 0.2 + l * 0.27, 0.0, 1.0);
}
void main(){
  vec3 V = ocCamB - vB;
  if (dot(-V, ocFwd) < ocLens || dot(V, V) > ocReach * ocReach) discard;
  if (ocBoatOn > 0.5) {
    vec3 lp = (ocBoatInv * vec4(vWorld, 1.0)).xyz;
    float bot = max(0.0, (lp.z - 1.0) * 0.073) + max(0.0, (lp.z - 2.5) * 0.117) + max(0.0, (lp.z - 3.5) * 0.18) + 0.27 * abs(lp.x);
    if (lp.y > bot - 0.05 && lp.y < 0.98 && lp.z > -4.12 && lp.z < 4.48 && abs(lp.x) < oc_beamAt(lp.z) - 0.03) discard;
  }
  float dist = length(V);
  V /= dist;
  float jit = fract(oc_ign(gl_FragCoord.xy) + ocJit);
  vec2 uv0 = vXZ / ocL.x, uv1 = vXZ / ocL.y, uv2 = vXZ / ocL.z;
  vec4 d0 = texture(ocDeriv, vec3(uv0, 0.0));
  vec4 d1 = texture(ocDeriv, vec3(uv1, 1.0));
  vec4 d2 = texture(ocDeriv, vec3(uv2, 2.0));
  vec4 ds = d0 + d1 + d2;
  vec2 slope = ds.xy / max(vec2(1.0) + ds.zw, vec2(0.2)) * vK;
  // The wake is looked up for every pixel and masked outside its window. Skipping the lookup out there was tried:
  // it needs explicit gradients, which pick very slightly different mip levels, and it saved nothing measurable.
  vec2 wuv = (vXZ - ocWakeRect.xy) / ocWakeRect.z;
  vec4 wk = texture(ocWakeTex, wuv) * (ocWakeRect.w * step(0.001, wuv.x) * step(0.001, wuv.y) * step(wuv.x, 0.999) * step(wuv.y, 0.999));
  slope += wk.yz;
  vec3 N = normalize(vec3(-slope.x, 1.0, -slope.y));
  vec2 s0 = d0.xy / max(vec2(1.0) + d0.zw, vec2(0.2)) * vK;
  vec3 Nm = normalize(vec3(-s0.x, 1.0, -s0.y));

  float lod0 = log2(max(max(length(dFdx(uv0)), length(dFdy(uv0))) * ocL.w, 1e-6));
  float var = ocSlopeVar.x * clamp(lod0 / 6.0, 0.0, 1.0)
            + ocSlopeVar.y * clamp((lod0 + log2(ocL.x / ocL.y)) / 6.0, 0.0, 1.0)
            + ocSlopeVar.z * clamp((lod0 + log2(ocL.x / ocL.z)) / 6.0, 0.0, 1.0);
  float rough = sqrt(0.0007 + var);

  float f0 = texture(ocDisp, vec3(uv0, 0.0), 0.8).w;
  float f1 = texture(ocDisp, vec3(uv1, 1.0), 1.4).w;
  float f2 = texture(ocDisp, vec3(uv2, 2.0), 1.4).w;
  float fa = 0.8 * f0 + 0.5 * f1 + ocFoamW * f2 + wk.w;
  vec2 wp = vec2(dot(vXZ, ocWindDir), dot(vXZ, vec2(-ocWindDir.y, ocWindDir.x)));
  float cover = clamp(fa, 0.0, 1.6);
  float zs0 = oc_sceneZ(gl_FragCoord.xy * ocInvRes);
  float zw = dot(vB - ocCamB, ocFwd);
  float gap0 = mix(max(zs0 - zw, 0.0), 1e3, smoothstep(1200.0, 2200.0, dist));
  bool near = gap0 < 3.0 && zs0 < ocFar * 0.9;
  float pat = (cover > 0.02 || near) ? oc_foamPattern(wp, smoothstep(0.5, 0.9, ocSea), dist) : 0.0;
  float foam = smoothstep(1.0 - cover, 1.42 - cover, pat + 0.1);
  foam = mix(foam, clamp(cover, 0.0, 1.0) * 0.8, smoothstep(150.0, 700.0, dist));

  vec2 suv = gl_FragCoord.xy * ocInvRes;
  vec3 L = ocSunDir;
  vec3 col;
  if (gl_FrontFacing) {
    vec3 n = N;
    float NdV = dot(n, V);
    if (NdV < 0.03) { n = normalize(n + V * (0.03 - NdV)); NdV = dot(n, V); }
    float F = 0.02 + 0.98 * pow(1.0 - NdV, 5.0);
    F *= 1.0 - 0.4 * clamp(rough * 2.5, 0.0, 1.0) * smoothstep(0.6, 1.0, 1.0 - NdV);
    vec3 R = reflect(-V, n);
    float Ry = R.y;
    R.y = abs(R.y);
    vec3 refl = oc_env(R, clamp(log2(rough * 90.0), 0.0, 7.0));
    // Rocks, boat and buoy mirrored in the waves, traced in screen space over the sky reflection. Skipped where the
    // reflection is too faint to matter (looking straight down, or under foam). Rougher water blurs it: the copy's
    // mips stand in for the cone of reflected rays that a pixel's unresolved ripples spread.
    vec2 span = ocSsr.x > 0.0 && Ry > 0.0 && F * (1.0 - 0.9 * foam) > 0.06 ? oc_skySpan() : vec2(-1.0);
    if (span.x >= 0.0) {
      float zh;
      vec4 h = oc_ssTrace(vB + R * 0.05, R, ocSsr.z, jit, span + vec2(-0.03, 0.03), zh);
      if (h.z > 0.0) {
        float lod = clamp(log2(max(2.0 * rough * h.w * ocRes.y / (2.0 * ocTan.y * zh), 1.0)), 0.0, 5.0);
        refl = mix(refl, oc_sceneCol(h.xy, lod), h.z);
      }
    }
    vec3 H = normalize(L + V);
    float NdL = max(dot(n, L), 0.0);
    float NdH = max(dot(n, H), 0.0);
    float VdH = max(dot(V, H), 0.0);
    float a = max(rough, 0.035);
    float a2 = a * a;
    float dn = NdH * NdH * (a2 - 1.0) + 1.0;
    float D = a2 / (OC_PI * dn * dn);
    float kk = a * 0.5;
    float G = (NdV / (NdV * (1.0 - kk) + kk)) * (NdL / (NdL * (1.0 - kk) + kk));
    float Fs = 0.02 + 0.98 * pow(1.0 - VdH, 5.0);
    vec3 spec = ocSunColor * (D * G * Fs / (4.0 * NdV));

    vec3 illum = ocAmb + ocSunColor * clamp(L.y, 0.0, 1.0) * 0.25;
    vec3 up = ocDeep * illum;
    float Hn = max(vH / max(ocHs * 0.5, 0.25) + 0.15, 0.0);
    float k1 = Hn * pow(clamp(dot(L, -V), 0.0, 1.0), 4.0) * pow(clamp(0.5 - 0.5 * dot(L, Nm), 0.0, 1.0), 3.0);
    float k2 = pow(clamp(dot(V, Nm), 0.0, 1.0), 2.0);
    vec3 sss = ocSSS * ocSunColor * (k1 * 2.4 + k2 * 0.06 + NdL * 0.03);

    vec3 body = up + sss;
    vec3 bedC = vec3(0.0); float bedT = 0.0;   // the refracted bed and how much of it gets through, for anime mode
    float sMin = min(ocSigmaT.r, min(ocSigmaT.g, ocSigmaT.b));
    // Follow Snell's direction under the surface to the scene behind it. Aim once at the depth seen along the view
    // ray, then again at the depth of whatever that first aim landed on, so shallow sand barely shifts and deep rock
    // bends a lot. Light from below is dimmed along that refracted path, and also faded out as the view ray's own path
    // through the water grows long (far or grazing views), where scattering leaves only the water's colour, as before;
    // past that, the lookups are skipped.
    float viewOD = sMin * gap0 * dist / zw;
    if (viewOD < 9.0) {
      vec3 Td = refract(-V, n, 0.7502);
      float cy = max(-Td.y, 0.12);
      vec2 ruv = oc_projUV(vB + Td * min(gap0 * dist / zw * max(V.y, 0.0) / cy, 16.0));
      float zs = oc_sceneZ(ruv);
      // An aim that lands on something nearer than this bit of water (the boat, seen past from behind) can't tell the
      // depth below: take it from what lies straight behind the water instead. Using the boat's height there sent the
      // second aim straight through at a long slant path, which left a dark patch on the water beyond the boat.
      vec3 Sa = zs > zw + 0.3 ? oc_viewPos(ruv, zs) : oc_viewPos(suv, zs0);
      float tl = clamp((vB.y - Sa.y) / cy, 0.0, 16.0);
      ruv = oc_projUV(vB + Td * tl);
      zs = oc_sceneZ(ruv);
      // Only something under the water can be seen through it: an aim that lands on the hull or a rock above the
      // surface looks straight through instead, and one heading off screen eases back to straight through near the
      // edge rather than snapping there.
      vec3 Sp = oc_viewPos(ruv, zs);
      vec2 e = min(ruv, 1.0 - ruv);
      // It must also lie beyond this bit of water. The hull's underwater part is nearer to the camera than the water
      // just behind the boat on screen, and an aim that landed on it painted a dark patch on the water there, on
      // whichever side of the boat faced away from the camera, so it swung round as the camera did.
      float w = Sp.y < vB.y + 0.2 && zs > zw + 0.3 ? smoothstep(0.0, 0.08, min(e.x, e.y)) : 0.0;
      // Where the aim can't be used, the colour comes from straight behind the water, but the light is still dimmed
      // along the refracted path to that depth (the straight path is far longer at a slant). Dimming along the straight
      // path left a dark patch wherever the boat hid the refracted aim: on the water beyond the boat, so it swung
      // round with the camera like a shadow.
      float straight = max(zs0 - zw, 0.0) * dist / zw;
      float thick = mix(min(straight, max(vB.y - oc_viewPos(suv, zs0).y, 0.0) / cy), length(Sp - vB), w);
      ruv = mix(suv, ruv, w);
      zs = mix(zs0, zs, w);
      // forward scattering and the ripples too small to resolve smear what lies deeper
      float lod = clamp(log2(max(thick * (0.002 + 0.15 * rough) * ocRes.y / (2.0 * ocTan.y * zs), 1.0)), 0.0, 4.0);
      vec3 sc;
      if (ocSsr.w > 0.5) {
        // dispersion: red bends a little less than green, blue a little more
        vec2 off = ruv - suv;
        sc = vec3(oc_sceneCol(suv + off * 0.985, lod).r, oc_sceneCol(ruv, lod).g, oc_sceneCol(suv + off * 1.015, lod).b);
      } else sc = oc_sceneCol(ruv, lod);
      vec3 Tr = exp(-ocSigmaT * thick) * (1.0 - smoothstep(4.5, 9.0, viewOD));
      body = sc * Tr + body * (1.0 - Tr);
      bedC = sc; bedT = Tr.g;
    }
    col = mix(body, refl, F) + spec;

    float gap = gap0 * dist / zw;
    float contact = (1.0 - smoothstep(0.0, 1.6, gap)) * step(zs0, ocFar * 0.9);
    contact *= smoothstep(0.25, 0.65, pat + 0.25 * sin(ocTime * 1.7 + gap * 5.0));
    float foamW = foam;
    foam = max(foam, contact * 0.9);
    vec3 fcol = vec3(0.86, 0.9, 0.92) * (ocSunColor * (max(dot(N, L), 0.0) * 0.75 + 0.1) / OC_PI + ocAmb * 0.95);
    col = mix(col, fcol * (0.82 + 0.25 * pat), foam * (0.62 + 0.33 * pat));
    if (ocAnime > 0.0) {
      vec2 sA = (d0.xy + 0.6 * d1.xy) / max(vec2(1.0) + d0.zw + 0.6 * d1.zw, vec2(0.2)) + wk.yz;
      col = mix(col, oc_animeWater(normalize(vec3(-sA.x, 1.0, -sA.y)), V, L, foamW, cover, contact, refl, spec, bedC, bedT, dist, wp), ocAnime);
    }
  } else {
    vec3 n = -N;
    float NdV = dot(n, V);
    if (NdV < 0.03) { n = normalize(n + V * (0.03 - NdV)); NdV = dot(n, V); }
    vec3 I = -V;
    vec3 T = refract(I, n, 1.333);
    vec3 R = reflect(I, n);
    vec3 below = oc_uwScatter(R, max(-vWorld.y, 0.0) + 2.0);
    bool tir = dot(T, T) < 1e-4;
    float Ft = tir ? 1.0 : 0.02 + 0.98 * pow(1.0 - max(dot(T, -n), 0.0), 5.0);
    // Outside Snell's window the underside is a mirror: trace the seabed, rocks and hull in it, dimmed and hazed
    // by the water along the reflected path.
    if (ocSsr.x > 0.0 && Ft * (1.0 - 0.8 * foam) > 0.04) {
      float zh;
      vec4 h = oc_ssTrace(vB + R * 0.05, R, 90.0, jit, vec2(-1.0, 2.0), zh);
      if (h.z > 0.0) {
        vec3 Tr = exp(-ocSigmaT * h.w);
        below = mix(below, oc_sceneCol(h.xy, 0.0) * Tr + below * (1.0 - Tr), h.z);
      }
    }
    if (tir) {
      col = below;
    } else {
      vec3 Tu = T; Tu.y = max(Tu.y, 0.0);
      vec3 sky = oc_env(normalize(Tu + vec3(0.0, 0.001, 0.0)), 1.0);
      sky += ocSunColor * pow(max(dot(T, L), 0.0), 900.0) * 6.0;
      // inside the window: the hull and rocks above the surface, bent by the refraction
      if (ocSsr.x > 0.0) {
        float zh;
        vec4 h = oc_ssTrace(vB + T * 0.05, T, ocSsr.z, jit, vec2(-1.0, 2.0), zh);
        if (h.z > 0.0) sky = mix(sky, oc_sceneCol(h.xy, 0.0), h.z);
      }
      col = sky * (1.0 - Ft) + below * Ft;
    }
    vec3 fb = ocUwCol * 2.5 + ocSunColor * 0.03 * max(L.y, 0.0);
    col = mix(col, fb, foam * 0.8);
  }
  o0 = vec4(geFog(col * uExp, -V, dist), min(dist, 4.9e4));
}`;
/* ---- the quadtree mesh: ranges double per level; the last 30% of each range morphs onto the next coarser lattice ---- */
const OCEAN_LEVELS=12, OCEAN_R0=16, OCEAN_LEAF=4, OCEAN_MAXI=8192;
/* grid cells per patch side and the reflection trace [steps, refine steps, reach in m, blur passes] by tier (the demo's low / medium / high / ultra) */
const OCEAN_QUAL={'Extra Low':{M:16,ssr:[8,5,300,0]},'Low':{M:16,ssr:[8,5,300,0]},'Medium':{M:16,ssr:[10,5,500,0]},'High':{M:24,ssr:[18,5,800,1]},'Extra High':{M:32,ssr:[26,5,1200,1]},'Super':{M:32,ssr:[26,5,1200,1]}};
class OceanSurface extends PESystem {
  static key='ocean'; static needs=['sea','boat','wake','tiers'];
  constructor(){ super('water.ocean',{label:'Water: ocean surface',file:'ocean_surface.js',groups:['Ocean'],isOn:P=>P.seaModel===GE_SEAS[1]});
    Object.assign(this,{prog:null,failed:'',vao:null,gridVbo:null,gridIbo:null,instVbo:null,gridM:0,gridCount:0,count:0,frame:0,drawn:false,
      inst:new Float32Array(OCEAN_MAXI*4),inst2:new Float32Array(OCEAN_MAXI*4),key:new Float32Array(OCEAN_MAXI),ord:new Uint32Array(OCEAN_MAXI),
      bedP:null,bedFailed:'',animeK:0,ranges:Array.from({length:OCEAN_LEVELS},(_,l)=>OCEAN_R0*2**l),morph:new Float32Array(OCEAN_LEVELS*4),blur:null,pl:[],cam:[0,0,0],margin:4,bendR:0,boatInv:new Float32Array(16),dummy:null});
    this.ranges.forEach((r,l)=>{ this.morph[l*4]=r*.7; this.morph[l*4+1]=r*.95; }); }
  init(R){ this.R=R; Predator.freshIf('water.ocean',()=>{ OcSurf.frame=0; OcSurf.animeK=R.engine.curP&&R.engine.curP.anime?1:0; });
    Predator.step('water.ocean','the anime look fades over in 0.4 s',function(dt,t,P){ OcSurf.animeK=clamp(OcSurf.animeK+(P.anime&&P.seaModel===GE_SEAS[1]?dt:-dt)*2.5,0,1); },99);
    R.commands.on('ocean.anime',on=>GE.set({anime:on!==false&&on!=='off'&&on!==0}),'ocean.anime on|off: the sea demo\'s anime look'); R.commands.on('ocean',()=>this.report(),'the ocean surface\'s numbers');
    GE.ocean=()=>OcSurf.report(); }
  /* the range the mesh covers: past it the planet pass paints the sea */
  get reach(){ return this.ranges[OCEAN_LEVELS-1]*.9; }
  active(P){ const s=this.R.sea.sim; return !!(P.seaModel===GE_SEAS[1]&&s&&s.SP&&P.onWater!==false&&!this.failed); }
  /* one patch: (M/2+1)^2 points; every instance is a quarter node */
  grid(M){ const q=M/2, v=[], idx=[]; for(let j=0;j<=q;j++) for(let i=0;i<=q;i++) v.push(i,j);
    for(let j=0;j<q;j++) for(let i=0;i<q;i++){ const a=j*(q+1)+i, b=a+1, c=a+q+1, d=c+1; idx.push(a,c,b,b,c,d); }
    if(!this.vao){ this.vao=gl.createVertexArray(); this.gridVbo=gl.createBuffer(); this.gridIbo=gl.createBuffer(); this.instVbo=gl.createBuffer(); }
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER,this.gridVbo); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(v),gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
    gl.bindBuffer(gl.ARRAY_BUFFER,this.instVbo); gl.bufferData(gl.ARRAY_BUFFER,this.inst.byteLength,gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1,4,gl.FLOAT,false,0,0); gl.vertexAttribDivisor(1,1);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,this.gridIbo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(idx),gl.STATIC_DRAW);
    gl.bindVertexArray(null); this.gridM=M; this.gridCount=idx.length; }
  /* is the box (a node's square, +-m in height and to the sides) in view? It is tested as a sphere round its centre, placed on the planet the way the vertex shader places it */
  seen(x,z,s){ const m=this.margin, R=this.bendR; let cx=x+s*.5, cy=0, cz=z+s*.5; const rad=s*.7072+m*1.75;
    if(R>0){ const d=Math.hypot(cx,cz); if(d>1e-4){ const th=d/R, hf=Math.sin(th*.5), k=R*Math.sin(th)/d; cy=-2*R*hf*hf; cx*=k; cz*=k; } }
    for(const p of this.pl) if(p[0]*cx+p[1]*cy+p[2]*cz+p[3]<-rad) return false; return true; }
  d2(x,z,s){ const c=this.cam, dx=Math.max(x-c[0],0,c[0]-(x+s)), dz=Math.max(z-c[2],0,c[2]-(z+s)); return dx*dx+dz*dz+c[1]*c[1]; }
  addQ(x,z,s,l){ if(this.count>=OCEAN_MAXI||!this.seen(x,z,s)) return; const o=this.count*4, I=this.inst; I[o]=x; I[o+1]=z; I[o+2]=s/(this.gridM/2); I[o+3]=l; this.count++; }
  addN(x,z,s,l){ const h=s/2; this.addQ(x,z,h,l); this.addQ(x+h,z,h,l); this.addQ(x,z+h,h,l); this.addQ(x+h,z+h,h,l); }
  node(x,z,s,l){ const r=this.ranges[l]; if(this.d2(x,z,s)>r*r) return false; if(!this.seen(x,z,s)) return true;
    if(l===0){ this.addN(x,z,s,0); return true; } const rn=this.ranges[l-1]; if(this.d2(x,z,s)>rn*rn){ this.addN(x,z,s,l); return true; }
    const h=s/2; if(!this.node(x,z,h,l-1)) this.addQ(x,z,h,l); if(!this.node(x+h,z,h,l-1)) this.addQ(x+h,z,h,l); if(!this.node(x,z+h,h,l-1)) this.addQ(x,z+h,h,l); if(!this.node(x+h,z+h,h,l-1)) this.addQ(x+h,z+h,h,l); return true; }
  /* pick this frame's patches, near to far (so the depth test rejects water hidden behind nearer waves before it is shaded) */
  select(cam,VP,bendR,margin){ this.cam=cam; this.margin=margin; this.bendR=bendR; this.count=0; const m=VP, pl=this.pl; pl.length=0;
    for(const [a,sg] of [[0,1],[0,-1],[1,1],[1,-1],[2,1],[2,-1]]){ const p=[m[3]+sg*m[a],m[7]+sg*m[4+a],m[11]+sg*m[8+a],m[15]+sg*m[12+a]], n=Math.hypot(p[0],p[1],p[2])||1; pl.push(p.map(v=>v/n)); }
    const top=OCEAN_LEVELS-1, S0=OCEAN_LEAF*2**top, R=this.ranges[top], x0=Math.floor((cam[0]-R)/S0)*S0, z0=Math.floor((cam[2]-R)/S0)*S0;
    for(let x=x0;x<cam[0]+R;x+=S0) for(let z=z0;z<cam[2]+R;z+=S0) this.node(x,z,S0,top);
    const I=this.inst, K=this.key, n=this.count, q=this.gridM*.25; for(let i=0;i<n;i++){ const x=I[i*4]+I[i*4+2]*q-cam[0], z=I[i*4+1]+I[i*4+2]*q-cam[2]; K[i]=x*x+z*z; this.ord[i]=i; }
    const ord=this.ord.subarray(0,n).sort((a,b)=>K[a]-K[b]); for(let i=0;i<n;i++) this.inst2.set(I.subarray(ord[i]*4,ord[i]*4+4),i*4);
    gl.bindBuffer(gl.ARRAY_BUFFER,this.instVbo); gl.bufferSubData(gl.ARRAY_BUFFER,0,this.inst2,0,n*4); }
  /* a half-size copy of the scene with its mip chain: what the water shows blurred (rough reflections, depth blur in the refraction) */
  blurOf(g,w,h){ const bw=Math.max(w>>1,2), bh=Math.max(h>>1,2); let B=this.blur;
    if(!B||B.w!==bw||B.h!==bh){ if(B){ gl.deleteTexture(B.tex); gl.deleteFramebuffer(B.fb); } const tex=gl.createTexture(), fb=gl.createFramebuffer(), lv=Math.floor(Math.log2(Math.max(bw,bh)))+1;
      gl.bindTexture(gl.TEXTURE_2D,tex); gl.texStorage2D(gl.TEXTURE_2D,lv,EXT_CBF?gl.RGBA16F:gl.RGBA8,bw,bh); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER,fb); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0); gl.bindFramebuffer(gl.FRAMEBUFFER,null); B=this.blur={tex,fb,w:bw,h:bh}; }
    gl.disable(gl.DEPTH_TEST); pass(PP.blit,{uSrc:g.T[0]},B); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,B.tex); gl.generateMipmap(gl.TEXTURE_2D); return B; }
  /* The light in and under the water, as the demo derives it from the sun and the sky (its computeLight). The demo's sun colour is an irradiance (its matt surfaces
     divide by pi); this engine's is already divided, so the demo's shader is handed sun * pi. The u* names are the engine's under-water set, which every shader reads. */
  light(L,sunC,ambS){ const sun=[sunC[0]*Math.PI,sunC[1]*Math.PI,sunC[2]*Math.PI], el=Math.max(L[1],.02), ce=Math.sqrt(Math.max(1-L[1]*L[1],0)), st=ce/1.333, ct=Math.sqrt(1-st*st), hl=Math.hypot(L[0],L[2])||1, tint=[.009,.075,.12];
    return {uOcOn:1,uAnime:this.animeK,sun,uUWc:[0,1,2].map(c=>(sun[c]*el*.5+ambS[c]*1.2)*tint[c]),uUWs:[.3,.056,.043],uUWr:[L[0]/hl*st,ct,L[2]/hl*st]}; }
  /* drawn by the water pass into the frame the rest of the water is drawn into (host.fin, which shares the scene's depth) */
  draw(host,X){ const {P,w,h,VP,V,fin,U,g,eye,zoom,aspect,PN,L,sunC,ambS}=X, sea=this.R.sea, O=sea.sim, SP=O.SP, boat=this.R.boat; this.drawn=false;
    if(!this.prog&&!this.failed){ try{ this.prog=geProgram(OCEAN_FS(),OCEAN_VS); }catch(e){ this.failed=String(e&&e.message||e).slice(0,600); if(typeof PELog!=='undefined') PELog.add('ocean surface shader',this.failed); } }
    if(!this.prog) return;
    const Q=OCEAN_QUAL[this.R.tiers.now]||OCEAN_QUAL.Medium; if(Q.M!==this.gridM) this.grid(Q.M);
    const B=this.blurOf(g,w,h); this.select(eye,VP,X.Rp||0,1.3*SP.Hs+2); if(!this.count) return;
    if(!this.dummy){ this.dummy=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,this.dummy); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4)); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST); }
    /* the camera as the screen sees it (on the planet when there is one): the shader's screen-space work happens there */
    const camB=PN?PN.eyeB:eye, rt=[V[0],V[4],V[8]], up=[V[1],V[5],V[9]], fw=[-V[2],-V[6],-V[10]];
    const LU=this.light(L,sunC,ambS);
    const wa=(P.wind||0)*Math.PI/180, on=boat&&boat.on&&boat.ready&&P.onBoat!==false, M=boat&&boat.M, I=this.boatInv;
    if(on){ /* a rigid transform: the inverse is the transposed rotation and the turned-back offset */ I[0]=M[0]; I[1]=M[4]; I[2]=M[8]; I[3]=0; I[4]=M[1]; I[5]=M[5]; I[6]=M[9]; I[7]=0; I[8]=M[2]; I[9]=M[6]; I[10]=M[10]; I[11]=0;
      I[12]=-(M[0]*M[12]+M[1]*M[13]+M[2]*M[14]); I[13]=-(M[4]*M[12]+M[5]*M[13]+M[6]*M[14]); I[14]=-(M[8]*M[12]+M[9]*M[13]+M[10]*M[14]); I[15]=1; }
    const wk=this.R.wake.uniforms();
    target(host.fin); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LESS); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
    geUse(this.prog,{...U,ocVP:VP,ocCam:eye,ocCamB:camB,ocRight:rt,ocUp:up,ocFwd:fw,ocTan:[aspect/zoom,1/zoom],ocNear:.3,ocFar:6.2e4,ocTime:O.t,ocInvRes:[1/w,1/h],ocRes:[w,h],
      ocSunDir:L,ocSunColor:LU.sun,ocAmb:ambS,ocSunRefr:LU.uUWr,ocSigmaT:LU.uUWs,ocUwCol:LU.uUWc,ocDeep:[.0016,.0145,.03],ocSSS:[.022,.1,.08],
      ocL:[...GO_LC,O.N],ocDisp:{tex:O.disp[O.cur],arr:1},ocDeriv:{tex:O.deriv,arr:1},ocOpaque:g.T[0],ocOpaqueBlur:{tex:B.tex},ocWakeTex:{tex:wk?wk.tex:this.dummy},ocWakeRect:wk?wk.rect:[0,0,1,0],
      ocWindDir:[Math.cos(wa),Math.sin(wa)],ocSea:SP.B/12,ocHs:SP.Hs,ocSlopeVar:[SP.sv[0]*SP.amp[0]**2,SP.sv[1]*SP.amp[1]**2,SP.sv[2],0],ocFoamW:.2,ocLens:.9,ocSsr:Q.ssr,ocJit:(this.frame*.6180339887)%1,
      ocT:U.uT,ocW:U.uW,ocS:U.uS,ocBoatInv:I,ocBoatOn:on?1:0,ocAnime:this.animeK,ocMorph:{v4:this.morph},ocReach:this.reach});
    const bl=this.prog.u.ocBeamA||this.prog.u['ocBeamA[0]']; if(bl&&boat) gl.uniform1fv(bl,boat.beam);
    RF_bindOceanSky(host,X,this.prog);
    gl.bindVertexArray(this.vao); gl.drawElementsInstanced(gl.TRIANGLES,this.gridCount,gl.UNSIGNED_SHORT,0,this.count); gl.bindVertexArray(null);
    this.frame++; this.drawn=true; if(X.F) X.F.draws=(X.F.draws||0)+1; }
  /* drawn by the water pass into the scene buffer before the water reads it */
  bed(host,X){ if(!this.bedP&&!this.bedFailed){ try{ this.bedP=geProgram(OCEAN_BED_FS(),OCEAN_BED_VS); }catch(e){ this.bedFailed=String(e&&e.message||e).slice(0,600); if(typeof PELog!=='undefined') PELog.add('sea bed shader',this.bedFailed); } }
    if(!this.bedP) return; const {g,U,VP,eye,zoom,aspect,cam}=X; target(g); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LESS); gl.disable(gl.BLEND);
    geUse(this.bedP,{...U,uVP:VP,uEye:eye,uCf:cam.f,uCr:cam.r,uCu:cam.u,uZA:[zoom,aspect]}); gl.bindVertexArray(emptyVAO); gl.drawArrays(gl.TRIANGLES,0,3); gl.bindVertexArray(quadVAO); gl.disable(gl.DEPTH_TEST); }   /* the water pass's copy of the scene runs with the depth test off */
  report(){ return {on:this.drawn,bed:!!this.bedP,patches:this.count,triangles:this.count*this.gridCount/3,cells:this.gridM,failed:this.failed,reach:this.reach}; }
}
/* The sea bed past the map's edge (the map's own bed is the terrain): a full-screen pass that finds where each downward ray meets a bed that carries the map's edge depth
   on and slopes down to 50 m (as the demo's bed does) over 0.7 map widths, lit as the demo lights its sand: the sun dimmed by the water it came through and focused
   by the waves, sky light fading with depth, ripples, grain and weed near the camera. It writes its distance and depth, so the ocean refracts it like any bed. */
const OCEAN_BED_VS=`#version 300 es
out vec2 vUv; void main(){ vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2)); vUv=p; gl_Position=vec4(p*2.-1.,0.,1.); }`;
const OCEAN_BED_FS=()=>GE_HEAD+`in vec2 vUv; layout(location=0) out vec4 o0; ${GE_COMMON} ${GE_WAVES} ${GE_CAUS} ${GE_BEND}
  uniform sampler2D uT; uniform mat4 uVP; uniform vec3 uCf,uCr,uCu; uniform vec2 uZA;
  float bedD(vec2 q){ vec2 uv=clamp(q/uS+.5,.002,.998); float d0=max(-textureLod(uT,uv,0.).r,.5), o=max(abs(q.x),abs(q.y))-uS*.5; return mix(d0,max(d0,50.),smoothstep(0.,uS*.7,o)); }
  void main(){ vec3 rd=normalize(uCf*uZA.x+uCr*(vUv.x*2.-1.)*uZA.y+uCu*(vUv.y*2.-1.)); if(rd.y>-.002) discard;
    float t=(uEye.y+bedD(uEye.xz))/(-rd.y); for(int i=0;i<3;i++){ vec3 q=uEye+rd*t; t=(uEye.y+bedD(q.xz))/(-rd.y); }
    vec3 p=uEye+rd*t; float o=max(abs(p.x),abs(p.z))-uS*.5; if(t<=0.||o<-8.||o>uS*2.) discard;
    vec4 cp=uVP*vec4(geBend(p),1.); gl_FragDepth=clamp(cp.z/cp.w*.5+.5,0.,1.);
    float depth=max(-p.y,0.), dw=smoothstep(-30.,-18.,p.y)*(1.-smoothstep(150.,400.,t)); vec3 alb=vec3(.64,.57,.44)*.79, n=vec3(0.,1.,0.);
    if(dw>.01){ float ph=dot(p.xz,vec2(1.3,.45))*1.9+noise(vec3(p.xz*.35,1.7))*5., rip=sin(ph)*.6+sin(ph*2.+1.3)*.25;
      vec3 a2=vec3(.64,.57,.44)*(.65+.35*fbm(vec3(p.xz*.08,3.1),3))*(.85+.3*noise(vec3(p.xz*3.,5.2))); float weed=smoothstep(.6,.75,fbm(vec3(p.xz*.05,7.3),3));
      a2=mix(a2,vec3(.12,.16,.08),weed*.7); alb=mix(alb,a2,dw); n=normalize(n+vec3(1.3,0.,.45)*rip*.14*dw); }
    float sy=max(uUWr.y,.2); vec3 att=exp(-uUWs*depth/sy), c=vec3(1.);
#ifdef GE_FFTSEA
    c=mix(vec3(1.),geCaus(p.xz+uUWr.xz*(depth/sy),depth,sy),smoothstep(0.,.8,depth));
#endif
    vec3 amb=uUWc*1.4*(.5+.5*n.y)*exp(-uUWs*depth*.5), col=alb*(uSunC*max(dot(n,uUWr),0.)*att*c+amb);
    o0=vec4(geFog(col*uExp,rd,t),min(t,4.9e4)); }`;
/* the sky cube map goes on a high texture unit, clear of the units geUse hands out */
function RF_bindOceanSky(host,X,prog){ X.RF.bindCube(prog,'uSkyCube',host.sky.tex,12); }

/* =====================================================================
   Predator Engine · water system · spray and under-water particles (water/sea_spray.js): class SeaSpray (SeaSprayFx). GENERATED by tools/mk_ocean.py from the
   sea-state-ocean demo's shaders; the JS below them comes from tools/sea_spray.tail.js. One pool of GPU particles (a position and a velocity texture, 96 to 256 a side
   by tier) that holds, as the demo's does: mist blown off breaking crests round the camera, the boat's bow sheets and jet wash, slam sheets and plumes, and splashes
   where the waves drive hard into the sea stacks and the buoy (the water's speed into the rock face, from this frame's and last frame's waves). It sleeps when the sea
   is calm and the boat idle. Under water: marine snow drifting round the camera, and a burst of bubbles when the camera dives.
     SeaSprayFx.step(dt,P) · SeaSprayFx.draw(engine,X) (its own pass, after the water) · SeaSprayFx.report()
   Needs: sea (waves, last frame's waves, sea state), boat, wake, ocean (the light in the water, the camera's planes), tiers. Only with the FFT ocean.
   Budget: one update pass of W x W, one instanced draw of W x W quads (most culled in the vertex shader), 2,500 to 5,000 snow quads under water.
   ===================================================================== */
const SEAS_HEAD=`#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp sampler2DArray;
`;
const SEAS_UPD=SEAS_HEAD+`
const float PI = 3.14159265359;
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec3 hash31(float p){ vec3 p3 = fract(vec3(p) * vec3(0.1031, 0.1030, 0.0973)); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xxy + p3.yzz) * p3.zyx); }
vec4 hash43(vec3 p){ vec4 p4 = fract(vec4(p.xyzx) * vec4(0.1031, 0.1030, 0.0973, 0.1099)); p4 += dot(p4, p4.wzxy + 33.33); return fract((p4.xxyz + p4.yzzw) * p4.zywx); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x), mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x), u.y); }
float fbm(vec2 p, int oct){ float a = 0.5, s = 0.0; mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 6; i++){ if (i >= oct) break; s += a * vnoise(p); p = m * p; a *= 0.5; } return s; }
vec2 envUV(vec3 d){ float az = atan(d.z, d.x); float el = asin(clamp(d.y, 0.0, 1.0)); return vec2(az * 0.15915494 + 0.5, sqrt(el * 0.63661977)); }
float linDepth(float d, float n, float f){ float z = d * 2.0 - 1.0; return 2.0 * n * f / (f + n - z * (f - n)); }
float hgPhase(float mu, float g){ float gg = g * g; return (1.0 - gg) / (4.0 * PI * pow(max(1.0 + gg - 2.0 * g * mu, 1e-4), 1.5)); }
// Anime mode (0 = off, 1 = on, in between while it fades over).
uniform float uAnime;
// The light a white, matt surface facing up would send back: what the cel colours are painted in.
vec3 celWhite(vec3 sunCol, vec3 amb, vec3 sunDir){ return sunCol * (max(sunDir.y, 0.0) * 0.75 + 0.1) / PI + amb * 0.95; }
// Cel shading: keeps a colour's hue and snaps its brightness to a few flat steps, with a thin soft edge between
// them. The steps are even to the eye (square-root spacing) and measured against ref, the brightness of white.
vec3 celBands(vec3 c, float ref, float steps){
  float l = max(max(c.r, c.g), max(c.b, 1e-6));
  float x = sqrt(min(l / ref, 4.0)) * steps, f = fract(x);
  float q = (floor(x) + smoothstep(0.4, 0.6, f)) / steps;
  q = max(q, 0.45 / steps);
  return c * (q * q * ref / l);
}

uniform highp sampler2DArray uDisp;
uniform vec4 uL;
vec3 dispAt(vec2 x, float lod){
  return textureLod(uDisp, vec3(x / uL.x, 0.0), lod).xyz
       + textureLod(uDisp, vec3(x / uL.y, 1.0), lod).xyz
       + textureLod(uDisp, vec3(x / uL.z, 2.0), lod).xyz;
}
float waterHeight(vec2 x){
  vec2 u = x;
  for (int i = 0; i < 3; i++){
    vec3 d = textureLod(uDisp, vec3(u / uL.x, 0.0), 0.0).xyz + textureLod(uDisp, vec3(u / uL.y, 1.0), 0.0).xyz;
    u = x - d.xz;
  }
  return dispAt(u, 0.0).y;
}
uniform sampler2D uWakeTex;
uniform vec4 uWakeRect;
vec4 wakeAt(vec2 x){
  vec2 uv = (x - uWakeRect.xy) / uWakeRect.z;
  if (uWakeRect.w < 0.5 || uv.x <= 0.0 || uv.y <= 0.0 || uv.x >= 1.0 || uv.y >= 1.0) return vec4(0.0);
  return textureLod(uWakeTex, uv, 0.0);
}

uniform sampler2D uPos;
uniform sampler2D uVel;
uniform highp sampler2DArray uDeriv;
uniform vec3 uCam;
uniform vec2 uFwdH;
uniform float uSeed;
uniform float uDt;
uniform float uRate;
uniform float uRadius;
uniform float uJT;
uniform float uJT1;
uniform float uStrength;
uniform vec2 uWindDir;
uniform float uU;
uniform float uBoatRate;
uniform vec3 uBoatO;
uniform vec3 uBoatF;
uniform vec3 uBoatL;
uniform vec3 uBoatV;
uniform float uBoatSpeed;
uniform float uBoatStern;
uniform float uBoatThr;
uniform highp sampler2DArray uDispPrev;   // last frame's waves: the difference gives the water's velocity
uniform vec4 uRock[7];                    // xz: centre of each rock (last: the buoy), z: cumulative chance of being picked
uniform float uRockR[112];                // each one's outline at the waterline, 16 radii
uniform vec3 uSplash;                     // x: splash share of the spawn lottery, y: part of it that's bursts, z: impact speed that counts as hard (m/s)
uniform vec4 uBurstA[4];                  // bursts raised by the boat: xyz centre, w cumulative chance
uniform vec4 uBurstB[4];                  // xyz launch velocity, w radius of the patch they leave from
layout(location = 0) out vec4 oP;
layout(location = 1) out vec4 oV;
vec3 dispPrevAt(vec2 x, float lod){
  return textureLod(uDispPrev, vec3(x / uL.x, 0.0), lod).xyz
       + textureLod(uDispPrev, vec3(x / uL.y, 1.0), lod).xyz
       + textureLod(uDispPrev, vec3(x / uL.z, 2.0), lod).xyz;
}
void main(){
  ivec2 id = ivec2(gl_FragCoord.xy);
  vec4 P = texelFetch(uPos, id, 0);
  vec4 V = texelFetch(uVel, id, 0);
  vec3 wind = vec3(uWindDir.x, 0.0, uWindDir.y) * uU;
  if (P.w <= 0.0) {
    P = vec4(0.0);
    vec4 r1 = hash43(vec3(vec2(id), uSeed));
    if (r1.x < uBoatRate * uDt) {
      vec4 r2 = hash43(vec3(vec2(id) + 5.17, uSeed + 9.3));
      float sp = uBoatSpeed;
      vec3 bp, vel;
      if (r2.x < uBoatStern) {
        float lx = (r2.y - 0.5) * 1.7;
        bp = uBoatO - uBoatF * (4.2 + 0.6 * r2.z) + uBoatL * lx;
        float sf = clamp(sp / 8.0, 0.15, 1.0);
        vel = uBoatV * 0.6 - uBoatF * (0.6 + 2.2 * r2.z) * (0.3 + uBoatThr) * sf + uBoatL * lx * (0.6 + 0.8 * r2.w)
            + vec3(0.0, (0.5 + 2.2 * r2.w * r2.w) * (0.3 + 0.9 * uBoatThr * sf + sp * 0.03), 0.0);
      } else {
        float side = fract(r2.x * 7.31) < 0.5 ? -1.0 : 1.0;
        float lz = 3.9 - r2.y * 3.6;
        float hb = 0.22 + 0.86 * (1.0 - smoothstep(1.0, 4.3, lz));
        bp = uBoatO + uBoatF * lz + uBoatL * (side * (hb + 0.05));
        vel = uBoatV * 0.78 + uBoatL * side * (1.2 + 2.2 * r2.z) * (0.3 + sp * 0.12)
            + vec3(0.0, (0.8 + 2.6 * r2.w) * (0.25 + sp * 0.085), 0.0) - uBoatF * r2.z * sp * 0.12;
      }
      float wy = dispAt(bp.xz, 1.0).y + wakeAt(bp.xz).x;
      P = vec4(bp.x, wy + 0.06, bp.z, 0.45 + 0.9 * fract(r1.w * 13.1));
      V = vec4(vel, r1.w + 4.0);
    } else if (r1.x < (uBoatRate + uSplash.x) * uDt) {
      vec4 r2 = hash43(vec3(vec2(id) + 31.7, uSeed + 5.9));
      vec4 r3 = hash43(vec3(vec2(id) + 3.3, uSeed + 21.4));
      if (r2.x < uSplash.y) {
        // a burst raised by the boat: a sheet of water leaving a small patch, fanned out around its launch velocity
        int k = 3;
        for (int i = 0; i < 4; i++) if (r2.y < uBurstA[i].w) { k = i; break; }
        vec3 lv = uBurstB[k].xyz;
        float spd = length(lv);
        vec3 vel = lv * (0.35 + 0.95 * r2.z) + (r3.xyz - 0.5) * spd * 0.8;
        vel.y = abs(vel.y) + 0.4;
        vec2 dsk = (vec2(r2.w, r3.w) - 0.5) * 2.0 * uBurstB[k].w;
        P = vec4(uBurstA[k].xyz + vec3(dsk.x, 0.05, dsk.y), 0.9 + 1.4 * fract(r1.w * 13.1));
        V = vec4(vel, r1.w + 8.0);
      } else {
        // A point on a rock's waterline. How hard is the water driving into the rock there? The waves a frame ago
        // and now give its velocity: the part heading into the rock face, plus half of any upward surge. Past the
        // threshold it's a hard contact and throws spray up and outward, higher the harder it hits. So the splashes
        // come with the crests, on the side the sea is running against, and grow with the sea state.
        int k = 6;
        for (int i = 0; i < 7; i++) if (r2.y < uRock[i].z) { k = i; break; }
        float t = r2.z * 16.0;
        int a = int(t) & 15;
        float R = mix(uRockR[k * 16 + a], uRockR[k * 16 + ((a + 1) & 15)], fract(t));
        float th = r2.z * 2.0 * PI;
        vec2 nr = vec2(cos(th), sin(th));
        vec2 q = uRock[k].xy + nr * (R + 0.1 + 0.5 * r2.w);
        vec3 dn = dispAt(q, 1.0);
        vec3 wv = (dn - dispPrevAt(q, 1.0)) / max(uDt, 0.004);
        float imp = max(dot(wv.xz, -nr), 0.0) + 0.5 * max(wv.y, 0.0) - uSplash.z;
        if (imp * 1.4 > r3.x) {
          float up = min((2.2 + 4.0 * imp) * (0.5 + 0.9 * r3.y), 18.0);
          vec3 vel = vec3(nr.x, 0.0, nr.y) * (0.5 + 1.8 * r3.z) + vec3(-nr.y, 0.0, nr.x) * (r3.w - 0.5) * 1.6 + vec3(0.0, up, 0.0);
          P = vec4(q.x, dn.y + 0.1, q.y, 0.9 + 1.4 * fract(r1.w * 13.1));
          V = vec4(vel, r1.w + 8.0);
        }
      }
    } else if (r1.x < (uBoatRate + uSplash.x + uRate) * uDt) {
      vec4 r2 = hash43(vec3(vec2(id) + 17.31, uSeed + 3.1));
      float ang = r1.y < 0.8 ? (r2.x - 0.5) * 2.6 : (r2.x - 0.5) * 2.0 * PI;
      float ca = cos(ang), sa = sin(ang);
      vec2 dv = vec2(uFwdH.x * ca - uFwdH.y * sa, uFwdH.x * sa + uFwdH.y * ca);
      vec2 u = uCam.xz + dv * mix(2.0, uRadius, r2.y);
      vec4 a0 = textureLod(uDeriv, vec3(u / uL.x, 0.0), 0.0);
      vec4 a1 = textureLod(uDeriv, vec3(u / uL.y, 1.0), 0.0);
      float J0 = (1.0 + a0.z) * (1.0 + a0.w);
      float J1 = (1.0 + a1.z) * (1.0 + a1.w);
      float b = max(uJT - J0, 0.0) + 0.7 * max(uJT1 - J1, 0.0);
      if (b > 0.0 && r1.z < b * 5.0) {
        vec3 d = dispAt(u, 0.0);
        vec2 sl = a0.xy + a1.xy;
        vec3 nrm = normalize(vec3(-sl.x, 1.0, -sl.y));
        float upv = (1.0 + 3.6 * r2.z) * (0.6 + 0.8 * min(b * 3.0, 1.5)) * uStrength;
        vec3 vel = nrm * upv + wind * (0.15 + 0.25 * r2.w);
        vel.xz += (r2.zw - 0.5) * 1.6;
        P = vec4(u.x + d.x, d.y + 0.05, u.y + d.z, 1.2 + 2.0 * fract(r1.w * 13.1));
        V = vec4(vel, r1.w);
      }
    }
  } else {
    vec3 vel = V.xyz;
    bool sp = V.w >= 8.0, bt = !sp && V.w >= 4.0;
    // splash water is mostly heavy drops that fall back; wind spray is mostly mist that drifts
    float mist = fract((V.w - (sp ? 8.0 : bt ? 4.0 : 0.0)) * 7.3) * (sp ? 0.4 : bt ? 0.55 : 1.0);
    float drag = sp ? 0.25 + 1.2 * mist : 0.6 + 2.6 * mist;
    vel += (wind * 0.65 - vel) * (1.0 - exp(-drag * uDt));
    vel.y -= 9.81 * uDt * (0.25 + 0.75 * (1.0 - mist));
    P.xyz += vel * uDt;
    P.w -= uDt;
    float h = dispAt(P.xz, 1.0).y;
    if (P.y < h - 0.25 && vel.y < 0.0) P.w = 0.0;
    if (distance(P.xz, uCam.xz) > (sp ? 450.0 : uRadius * 1.6)) P.w = 0.0;
    V.xyz = vel;
  }
  oP = P; oV = V;
}`;
const SEAS_VS=SEAS_HEAD+`
const float PI = 3.14159265359;
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec3 hash31(float p){ vec3 p3 = fract(vec3(p) * vec3(0.1031, 0.1030, 0.0973)); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xxy + p3.yzz) * p3.zyx); }
vec4 hash43(vec3 p){ vec4 p4 = fract(vec4(p.xyzx) * vec4(0.1031, 0.1030, 0.0973, 0.1099)); p4 += dot(p4, p4.wzxy + 33.33); return fract((p4.xxyz + p4.yzzw) * p4.zywx); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x), mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x), u.y); }
float fbm(vec2 p, int oct){ float a = 0.5, s = 0.0; mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 6; i++){ if (i >= oct) break; s += a * vnoise(p); p = m * p; a *= 0.5; } return s; }
vec2 envUV(vec3 d){ float az = atan(d.z, d.x); float el = asin(clamp(d.y, 0.0, 1.0)); return vec2(az * 0.15915494 + 0.5, sqrt(el * 0.63661977)); }
float linDepth(float d, float n, float f){ float z = d * 2.0 - 1.0; return 2.0 * n * f / (f + n - z * (f - n)); }
float hgPhase(float mu, float g){ float gg = g * g; return (1.0 - gg) / (4.0 * PI * pow(max(1.0 + gg - 2.0 * g * mu, 1e-4), 1.5)); }
// Anime mode (0 = off, 1 = on, in between while it fades over).
uniform float uAnime;
// The light a white, matt surface facing up would send back: what the cel colours are painted in.
vec3 celWhite(vec3 sunCol, vec3 amb, vec3 sunDir){ return sunCol * (max(sunDir.y, 0.0) * 0.75 + 0.1) / PI + amb * 0.95; }
// Cel shading: keeps a colour's hue and snaps its brightness to a few flat steps, with a thin soft edge between
// them. The steps are even to the eye (square-root spacing) and measured against ref, the brightness of white.
vec3 celBands(vec3 c, float ref, float steps){
  float l = max(max(c.r, c.g), max(c.b, 1e-6));
  float x = sqrt(min(l / ref, 4.0)) * steps, f = fract(x);
  float q = (floor(x) + smoothstep(0.4, 0.6, f)) / steps;
  q = max(q, 0.45 / steps);
  return c * (q * q * ref / l);
}

uniform float uBendR;
vec3 geBend(vec3 p){ if(uBendR<=0.) return p; float s=length(p.xz); if(s<1e-4) return p; float th=s/uBendR, hf=sin(th*.5), k=(uBendR+p.y)*sin(th)/s; return vec3(p.x*k,p.y*cos(th)-2.*uBendR*hf*hf,p.z*k); }
uniform float uExpo;

uniform sampler2D uPos;
uniform sampler2D uVel;
uniform int uW;
uniform mat4 uVP;
uniform vec3 uCam;
uniform vec3 uRight;
uniform vec3 uUp;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uAmb;
uniform float uRadius;
uniform vec2 uTan;
out vec2 vC;
out vec3 vCol;
out float vA;
void main(){
  int id = gl_InstanceID;
  ivec2 t = ivec2(id % uW, id / uW);
  vec4 P = texelFetch(uPos, t, 0);
  vec4 Vv = texelFetch(uVel, t, 0);
  vec2 c = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2.0 - 1.0;
  vC = c; vCol = vec3(0.0); vA = 0.0;
  if (P.w <= 0.0) { gl_Position = vec4(0.0, 0.0, -2.0, 1.0); return; }
  bool sp = Vv.w >= 8.0, bt = !sp && Vv.w >= 4.0;
  float seed = Vv.w - (sp ? 8.0 : bt ? 4.0 : 0.0);
  float life0 = sp ? 0.9 + 1.4 * fract(seed * 13.1) : bt ? 0.45 + 0.9 * fract(seed * 13.1) : 1.2 + 2.0 * fract(seed * 13.1);
  float age = clamp(1.0 - P.w / life0, 0.0, 1.0);
  float size = sp ? mix(0.35, 1.1, fract(seed * 7.7)) * (0.6 + 2.6 * age)
             : bt ? mix(0.05, 0.18, fract(seed * 7.7)) * (0.7 + 1.8 * age) : mix(0.12, 0.5, fract(seed * 7.7)) * (0.6 + 2.6 * age);
  vec3 vdir = normalize(P.xyz - uCam);
  vec3 vp = Vv.xyz - vdir * dot(Vv.xyz, vdir);
  float vl = length(vp);
  vec3 ax = vl > 1e-3 ? vp / vl : uRight;
  vec3 ay = normalize(cross(vdir, ax));
  float st = 1.0 + min(vl * 0.12, 2.2) * (1.0 - age);
  // anime draws spray as small flat drops that hold their size instead of spreading into mist
  size *= mix(1.0, (sp ? 0.5 : 0.3) / (0.5 + 2.0 * age), uAnime);
  vec3 wp = P.xyz + ax * (c.x * size * st) + ay * (c.y * size);
  gl_Position = uVP * vec4(geBend(wp), 1.0);
  float d = distance(P.xyz, uCam);
  float a = sp ? smoothstep(0.0, 0.05, age) * pow(1.0 - age, 1.3) : smoothstep(0.0, 0.1, age) * (1.0 - age) * (1.0 - age);
  float far = sp ? 300.0 : uRadius;   // a splash on a distant rock should still show
  a *= 1.0 - smoothstep(far * 0.8, far * 1.3, d);
  a *= smoothstep(0.4, 1.5, d);
  // anime keeps about a third of the wind-blown mist, so the air doesn't fill with dots
  if (!sp && !bt) a *= mix(1.0, step(fract(seed * 3.3), 0.35), uAnime);
  // A droplet right at the lens becomes a faint blob covering much of the screen: it adds little but costs a lot
  // of blended pixels, especially on phones. Fade it once it would span more than ~8% of the screen height.
  a *= 1.0 - smoothstep(0.08, 0.2, size * st / (2.0 * d * uTan.y));
  if (a <= 0.0) { gl_Position = vec4(0.0, 0.0, -2.0, 1.0); return; }
  vA = a * (sp ? 0.62 : bt ? 0.36 : 0.3);
  float ph = hgPhase(dot(normalize(P.xyz - uCam), uSunDir), 0.72);
  vCol = uSunColor * (ph * 1.6 + 0.03) + uAmb * 0.85;
  // thrown white water is dense enough to light up like foam from any side; wind mist only glows against the sun
  if (sp) vCol = celWhite(uSunColor, uAmb, uSunDir) * 0.9 + uSunColor * ph * 0.6;
  vCol *= uExpo;
}`, SEAS_FS=SEAS_HEAD+`
in vec2 vC;
in vec3 vCol;
in float vA;
uniform float uAnime;
out vec4 o;
void main(){
  float r = dot(vC, vC);
  if (r > 1.0) discard;
  float a = exp(-r * 3.2) * (1.0 - r) * vA;
  // anime: flat white drops with a clean edge
  if (uAnime > 0.0) a = mix(a, (1.0 - smoothstep(0.05, 0.09, r)) * min(vA * 2.4, 0.85), uAnime);
  o = vec4(vCol * a, a);
}`;
const SEAS_SNOW_VS=SEAS_HEAD+`
const float PI = 3.14159265359;
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec3 hash31(float p){ vec3 p3 = fract(vec3(p) * vec3(0.1031, 0.1030, 0.0973)); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xxy + p3.yzz) * p3.zyx); }
vec4 hash43(vec3 p){ vec4 p4 = fract(vec4(p.xyzx) * vec4(0.1031, 0.1030, 0.0973, 0.1099)); p4 += dot(p4, p4.wzxy + 33.33); return fract((p4.xxyz + p4.yzzw) * p4.zywx); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x), mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x), u.y); }
float fbm(vec2 p, int oct){ float a = 0.5, s = 0.0; mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 6; i++){ if (i >= oct) break; s += a * vnoise(p); p = m * p; a *= 0.5; } return s; }
vec2 envUV(vec3 d){ float az = atan(d.z, d.x); float el = asin(clamp(d.y, 0.0, 1.0)); return vec2(az * 0.15915494 + 0.5, sqrt(el * 0.63661977)); }
float linDepth(float d, float n, float f){ float z = d * 2.0 - 1.0; return 2.0 * n * f / (f + n - z * (f - n)); }
float hgPhase(float mu, float g){ float gg = g * g; return (1.0 - gg) / (4.0 * PI * pow(max(1.0 + gg - 2.0 * g * mu, 1e-4), 1.5)); }
// Anime mode (0 = off, 1 = on, in between while it fades over).
uniform float uAnime;
// The light a white, matt surface facing up would send back: what the cel colours are painted in.
vec3 celWhite(vec3 sunCol, vec3 amb, vec3 sunDir){ return sunCol * (max(sunDir.y, 0.0) * 0.75 + 0.1) / PI + amb * 0.95; }
// Cel shading: keeps a colour's hue and snaps its brightness to a few flat steps, with a thin soft edge between
// them. The steps are even to the eye (square-root spacing) and measured against ref, the brightness of white.
vec3 celBands(vec3 c, float ref, float steps){
  float l = max(max(c.r, c.g), max(c.b, 1e-6));
  float x = sqrt(min(l / ref, 4.0)) * steps, f = fract(x);
  float q = (floor(x) + smoothstep(0.4, 0.6, f)) / steps;
  q = max(q, 0.45 / steps);
  return c * (q * q * ref / l);
}

uniform highp sampler2DArray uDisp;
uniform vec4 uL;
vec3 dispAt(vec2 x, float lod){
  return textureLod(uDisp, vec3(x / uL.x, 0.0), lod).xyz
       + textureLod(uDisp, vec3(x / uL.y, 1.0), lod).xyz
       + textureLod(uDisp, vec3(x / uL.z, 2.0), lod).xyz;
}
float waterHeight(vec2 x){
  vec2 u = x;
  for (int i = 0; i < 3; i++){
    vec3 d = textureLod(uDisp, vec3(u / uL.x, 0.0), 0.0).xyz + textureLod(uDisp, vec3(u / uL.y, 1.0), 0.0).xyz;
    u = x - d.xz;
  }
  return dispAt(u, 0.0).y;
}
uniform sampler2D uWakeTex;
uniform vec4 uWakeRect;
vec4 wakeAt(vec2 x){
  vec2 uv = (x - uWakeRect.xy) / uWakeRect.z;
  if (uWakeRect.w < 0.5 || uv.x <= 0.0 || uv.y <= 0.0 || uv.x >= 1.0 || uv.y >= 1.0) return vec4(0.0);
  return textureLod(uWakeTex, uv, 0.0);
}

uniform vec3 uSigmaT;
uniform vec3 uUwCol;
uniform vec3 uSunRefr;
uniform vec3 uSunColor;
vec3 uwScatter(vec3 dir, float depth){
  float up = smoothstep(-0.8, 1.0, dir.y);
  vec3 c = uUwCol * (0.07 + 0.93 * up * up * sqrt(up));
  c += uUwCol * hgPhase(dot(dir, uSunRefr), 0.72) * 3.0;
  return c * exp(-uSigmaT * max(depth, 0.0) * 0.6);
}

uniform float uBendR;
vec3 geBend(vec3 p){ if(uBendR<=0.) return p; float s=length(p.xz); if(s<1e-4) return p; float th=s/uBendR, hf=sin(th*.5), k=(uBendR+p.y)*sin(th)/s; return vec3(p.x*k,p.y*cos(th)-2.*uBendR*hf*hf,p.z*k); }
uniform float uExpo;

uniform mat4 uVP;
uniform vec3 uCam;
uniform vec3 uRight;
uniform vec3 uUp;
uniform float uTime;
uniform float uPix;
uniform vec3 uFwd;
uniform float uLens;
out vec2 vC;
out vec3 vCol;
void main(){
  int id = gl_InstanceID;
  vec3 h = hash31(float(id) * 1.618 + 0.5);
  const float B = 18.0;
  vec3 drift = vec3(0.04, -0.015, 0.025) * uTime;
  vec3 p = uCam + (fract((h * B + drift - uCam) / B + 0.5) - 0.5) * B;
  p += 0.08 * sin(uTime * vec3(0.7, 0.5, 0.9) + h * 40.0);
  vec2 c = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2.0 - 1.0;
  vC = c; vCol = vec3(0.0);
  float d = distance(p, uCam);
  float hw = dispAt(p.xz, 2.0).y;
  if (p.y > hw - 0.1 || dot(p - uCam, uFwd) < uLens + 0.05) { gl_Position = vec4(0.0, 0.0, -2.0, 1.0); return; }
  float sz = mix(0.004, 0.014, h.x * h.x);
  float s = max(sz, d * uPix * 0.9);
  float a = (sz / s) * (sz / s) * (1.0 - smoothstep(B * 0.25, B * 0.5, d));
  vec3 wp = p + (uRight * c.x + uUp * c.y) * s;
  gl_Position = uVP * vec4(geBend(wp), 1.0);
  float dep = max(-p.y, 0.0);
  vec3 lc = uUwCol * 3.0 + uSunColor * 0.05 * exp(-uSigmaT * dep);
  vCol = lc * exp(-uSigmaT * d) * a * (0.5 + h.y);
  vCol *= uExpo;
}`, SEAS_SNOW_FS=SEAS_HEAD+`
in vec2 vC;
in vec3 vCol;
out vec4 o;
void main(){ float r = dot(vC, vC); if (r > 1.0) discard; o = vec4(vCol * (1.0 - r), 0.0); }`;
const SEAS_BUB_VS=SEAS_HEAD+`
const float PI = 3.14159265359;
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec3 hash31(float p){ vec3 p3 = fract(vec3(p) * vec3(0.1031, 0.1030, 0.0973)); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xxy + p3.yzz) * p3.zyx); }
vec4 hash43(vec3 p){ vec4 p4 = fract(vec4(p.xyzx) * vec4(0.1031, 0.1030, 0.0973, 0.1099)); p4 += dot(p4, p4.wzxy + 33.33); return fract((p4.xxyz + p4.yzzw) * p4.zywx); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x), mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x), u.y); }
float fbm(vec2 p, int oct){ float a = 0.5, s = 0.0; mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 6; i++){ if (i >= oct) break; s += a * vnoise(p); p = m * p; a *= 0.5; } return s; }
vec2 envUV(vec3 d){ float az = atan(d.z, d.x); float el = asin(clamp(d.y, 0.0, 1.0)); return vec2(az * 0.15915494 + 0.5, sqrt(el * 0.63661977)); }
float linDepth(float d, float n, float f){ float z = d * 2.0 - 1.0; return 2.0 * n * f / (f + n - z * (f - n)); }
float hgPhase(float mu, float g){ float gg = g * g; return (1.0 - gg) / (4.0 * PI * pow(max(1.0 + gg - 2.0 * g * mu, 1e-4), 1.5)); }
// Anime mode (0 = off, 1 = on, in between while it fades over).
uniform float uAnime;
// The light a white, matt surface facing up would send back: what the cel colours are painted in.
vec3 celWhite(vec3 sunCol, vec3 amb, vec3 sunDir){ return sunCol * (max(sunDir.y, 0.0) * 0.75 + 0.1) / PI + amb * 0.95; }
// Cel shading: keeps a colour's hue and snaps its brightness to a few flat steps, with a thin soft edge between
// them. The steps are even to the eye (square-root spacing) and measured against ref, the brightness of white.
vec3 celBands(vec3 c, float ref, float steps){
  float l = max(max(c.r, c.g), max(c.b, 1e-6));
  float x = sqrt(min(l / ref, 4.0)) * steps, f = fract(x);
  float q = (floor(x) + smoothstep(0.4, 0.6, f)) / steps;
  q = max(q, 0.45 / steps);
  return c * (q * q * ref / l);
}

uniform highp sampler2DArray uDisp;
uniform vec4 uL;
vec3 dispAt(vec2 x, float lod){
  return textureLod(uDisp, vec3(x / uL.x, 0.0), lod).xyz
       + textureLod(uDisp, vec3(x / uL.y, 1.0), lod).xyz
       + textureLod(uDisp, vec3(x / uL.z, 2.0), lod).xyz;
}
float waterHeight(vec2 x){
  vec2 u = x;
  for (int i = 0; i < 3; i++){
    vec3 d = textureLod(uDisp, vec3(u / uL.x, 0.0), 0.0).xyz + textureLod(uDisp, vec3(u / uL.y, 1.0), 0.0).xyz;
    u = x - d.xz;
  }
  return dispAt(u, 0.0).y;
}
uniform sampler2D uWakeTex;
uniform vec4 uWakeRect;
vec4 wakeAt(vec2 x){
  vec2 uv = (x - uWakeRect.xy) / uWakeRect.z;
  if (uWakeRect.w < 0.5 || uv.x <= 0.0 || uv.y <= 0.0 || uv.x >= 1.0 || uv.y >= 1.0) return vec4(0.0);
  return textureLod(uWakeTex, uv, 0.0);
}

uniform vec3 uSigmaT;
uniform vec3 uUwCol;
uniform vec3 uSunRefr;
uniform vec3 uSunColor;
vec3 uwScatter(vec3 dir, float depth){
  float up = smoothstep(-0.8, 1.0, dir.y);
  vec3 c = uUwCol * (0.07 + 0.93 * up * up * sqrt(up));
  c += uUwCol * hgPhase(dot(dir, uSunRefr), 0.72) * 3.0;
  return c * exp(-uSigmaT * max(depth, 0.0) * 0.6);
}

uniform float uBendR;
vec3 geBend(vec3 p){ if(uBendR<=0.) return p; float s=length(p.xz); if(s<1e-4) return p; float th=s/uBendR, hf=sin(th*.5), k=(uBendR+p.y)*sin(th)/s; return vec3(p.x*k,p.y*cos(th)-2.*uBendR*hf*hf,p.z*k); }
uniform float uExpo;

uniform mat4 uVP;
uniform vec3 uCam;
uniform vec3 uRight;
uniform vec3 uUp;
uniform float uPix;
uniform float uDiveAge;
uniform vec3 uDivePos;
uniform vec3 uDiveFwd;
uniform vec3 uDiveRight;
uniform vec3 uFwd;
uniform float uLens;
out vec2 vC;
out vec3 vCol;
void main(){
  int id = gl_InstanceID;
  vec3 h = hash31(float(id) * 3.17 + 1.3);
  vec3 k = hash31(float(id) * 7.31 + 4.1);
  vec2 c = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2.0 - 1.0;
  vC = c; vCol = vec3(0.0);
  float age = uDiveAge - h.x * 0.6;
  if (age < 0.0 || age > 3.2) { gl_Position = vec4(0.0, 0.0, -2.0, 1.0); return; }
  vec3 p0 = uDivePos + uDiveFwd * (1.0 + k.z * 1.9) + uDiveRight * (k.x - 0.5) * (0.6 + k.z * 1.8) + vec3(0.0, (k.y - 0.75) * 1.2, 0.0);
  float spd = 0.3 + 0.6 * h.y;
  vec3 p = p0 + vec3(0.0, spd * age + 0.25 * age * age, 0.0) + 0.05 * vec3(sin(age * 11.0 + h.z * 30.0), 0.0, cos(age * 8.0 + h.x * 20.0));
  float hw = dispAt(p.xz, 1.5).y;
  if (p.y > hw - 0.02 || dot(p - uCam, uFwd) < uLens + 0.05) { gl_Position = vec4(0.0, 0.0, -2.0, 1.0); return; }
  float d = distance(p, uCam);
  float sz = mix(0.003, 0.016, h.z * h.z);
  float s = max(sz, d * uPix * 1.2);
  vec3 wp = p + (uRight * c.x + uUp * c.y) * s;
  gl_Position = uVP * vec4(geBend(wp), 1.0);
  float a = 1.0 - smoothstep(2.4, 3.2, age);
  vec3 lc = uUwCol * 6.0 + uSunColor * 0.04 * exp(-uSigmaT * max(-p.y, 0.0));
  vCol = lc * (sz / s) * a * exp(-uSigmaT * d);
  vCol *= uExpo;
}`, SEAS_BUB_FS=SEAS_HEAD+`
in vec2 vC;
in vec3 vCol;
out vec4 o;
void main(){
  float r = length(vC);
  if (r > 1.0) discard;
  float rim = smoothstep(0.6, 0.92, r) * (1.0 - smoothstep(0.92, 1.0, r));
  float hl = 1.0 - smoothstep(0.0, 0.28, length(vC - vec2(-0.35, 0.38)));
  o = vec4(vCol * (rim * 0.7 + hl * 1.4 + 0.05), 0.0);
}`;
/* the particle pool's side by tier (the demo's quality levels: low 96, medium 128, high 192, ultra 256) */
const SEAS_W={'Extra Low':96,'Low':96,'Medium':128,'High':192,'Extra High':256,'Super':256};
class SeaSpray extends PESystem {
  static key='spray'; static needs=['sea','boat','wake','ocean','tiers'];
  constructor(){ super('water.spray',{label:'Water: spray and under-water particles',file:'sea_spray.js',groups:['Ocean'],isOn:P=>P.spray!==false});
    Object.assign(this,{S:null,p:null,failed:'',live:-1e9,time:0,frame:0,bursts:[],rockCdf:new Float32Array(28),rockR:new Float32Array(112).fill(.95),burstA:new Float32Array(16),burstB:new Float32Array(16),
      splashU:[0,0,.9],slamAt:-9,diveT:-99,divePos:[0,0,0],diveFwd:[0,0,1],diveRight:[1,0,0],wasUnder:false,drawn:0,zero:null}); }
  init(R){ this.R=R;
    Predator.step('water.spray','spray, splashes and their particles',function(dt,t,P){ SeaSprayFx.step(dt,P); },98);
    Object.assign(GameEngine,{ passSpray(X){ SeaSprayFx.draw(this,X); } });
    Predator.pass({fn:'passSpray',sys:'water.spray',label:'spray, under-water particles',reads:'P fin geoOn',makes:'',at:112});
    Predator.freshIf('water.spray',()=>{ SeaSprayFx.clear(); });   /* a repeatable shot starts with no particles in the air */
    GE.spray=()=>SeaSprayFx.report(); }
  dummy(){ if(!this.zero){ const t=this.zero=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4)); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST); } return this.zero; }
  /* two position and two velocity textures (32-bit: world positions), each pair one framebuffer with two targets */
  alloc(W){ this.free();
    if(!this.p){ try{ this.p={upd:program(SEAS_UPD),draw:program(SEAS_FS,SEAS_VS),snow:program(SEAS_SNOW_FS,SEAS_SNOW_VS),bub:program(SEAS_BUB_FS,SEAS_BUB_VS)}; }
      catch(e){ this.failed=String(e&&e.message||e).slice(0,600); if(typeof PELog!=='undefined') PELog.add('spray shaders',this.failed); return; } }
    const mk=()=>{ const t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t); gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA32F,W,W); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE); return t; };
    const pos=[mk(),mk()], vel=[mk(),mk()], fb=(a,b)=>{ const f=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,f); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,a,0); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT1,gl.TEXTURE_2D,b,0);
      gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1]); gl.viewport(0,0,W,W); gl.clearBufferfv(gl.COLOR,0,[0,0,0,0]); gl.clearBufferfv(gl.COLOR,1,[0,0,0,0]); return f; };
    this.S={W,pos,vel,cur:0,fbo:[fb(pos[0],vel[0]),fb(pos[1],vel[1])]}; gl.bindFramebuffer(gl.FRAMEBUFFER,null); }
  free(){ const S=this.S; if(!S) return; [...S.pos,...S.vel].forEach(t=>gl.deleteTexture(t)); S.fbo.forEach(f=>gl.deleteFramebuffer(f)); this.S=null; }
  clear(){ const S=this.S; if(S){ for(const f of S.fbo){ gl.bindFramebuffer(gl.FRAMEBUFFER,f); gl.viewport(0,0,S.W,S.W); gl.clearBufferfv(gl.COLOR,0,[0,0,0,0]); gl.clearBufferfv(gl.COLOR,1,[0,0,0,0]); } gl.bindFramebuffer(gl.FRAMEBUFFER,null); }
    this.bursts.length=0; this.live=-1e9; this.time=0; this.frame=0; this.slamAt=-9; this.diveT=-99; }
  /* a burst raised by the boat: {p, v, rad, rate, t}; the update shader spawns from up to four at a time */
  burst(p,dir,speed,rad,count,dur){ if(count<1) return; const l=Math.hypot(dir[0],dir[1],dir[2])||1; if(this.bursts.length>=4) this.bursts.shift(); this.bursts.push({p,v:[dir[0]/l*speed,dir[1]/l*speed,dir[2]/l*speed],rad,rate:count/dur,t:dur}); }
  /* a hard landing throws a sheet of water out from each side of the bow and a plume ahead of it */
  slamSplash(B){ if(B.slam<1.3||this.time-this.slamAt<.45) return; this.slamAt=this.time; const s=Math.min(B.slam,8), f=seabQrot(B.q,[0,0,1]), l=seabQrot(B.q,[1,0,0]), wy=B.wh.length?B.wh[0]:0;
    for(const sd of [-1,1]){ const p=B.point([sd*.85,.2,1.9]); this.burst([p[0],Math.max(wy,p[1]-.3),p[2]],[sd*l[0]+.3*f[0]+.35*B.v[0]/(2+s),.85,sd*l[2]+.3*f[2]+.35*B.v[2]/(2+s)],2.6+1.25*s,1.1,60*s,.14); }
    const pb=B.point([0,.3,3.9]); this.burst([pb[0],Math.max(wy,pb[1]-.3),pb[2]],[.5*f[0],1,.5*f[2]],3+1.4*s,.7,40*s,.14); }
  /* Fills the splash uniforms for this frame and returns how many spawn attempts a second they ask for: attempts along each stack's waterline in proportion to its
     girth, none when the sea is too slight to hit hard, few for stacks out of view, none past 380 m. The seventh slot is the nearest buoy. */
  splashFrame(dt,G,SP){ const pr=G.props, rocks=pr&&G.baseWater&&G.curP&&G.curP.props!==false?pr.rocks:[], buoys=pr&&G.baseWater&&G.curP&&G.curP.props!==false?pr.buoys:[], eye=G.eye||[0,0,0], pl=this.R.ocean.pl||[];
    const dens=90*clamp((SP.Hs-.7)/.5,0,1), list=[]; rocks.slice(0,6).forEach((q,i)=>list.push([q[0],q[1],GP_ROCKS[i][0],q[2]||null]));
    let nb=null, nd=1e9; for(const b of buoys){ const d=Math.hypot(b[0]-eye[0],b[1]-eye[2]); if(d<nd){ nd=d; nb=b; } } if(nb) list.push([nb[0],nb[1],.95,null]);
    const seen=r=>{ const rad=r[2]*1.6+12; for(const p of pl) if(p[0]*r[0]+p[1]*5+p[2]*r[1]+p[3]<-rad) return false; return true; };
    let tot=0; const w=list.map(r=>{ const d=Math.hypot(r[0]-eye[0],r[1]-eye[2]), v=d<380?2*Math.PI*r[2]*dens*(seen(r)?1:.2):0; tot+=v; return v; });
    this.rockR.fill(.95); let acc=0;
    for(let i=0;i<7;i++){ const r=list[i]; if(!r){ this.rockCdf.set([0,-1e4,1,0],i*4); continue; } acc+=w[i]; this.rockCdf.set([r[0],r[1],tot>0?acc/tot:1,0],i*4); if(r[3]) this.rockR.set(r[3],i*16); }
    for(let i=this.bursts.length-1;i>=0;i--) if(this.bursts[i].t<=0) this.bursts.splice(i,1);
    let br=0; for(const b of this.bursts) br+=b.rate; acc=0; this.burstA.fill(1); this.burstB.fill(0);
    this.bursts.forEach((b,i)=>{ acc+=b.rate; this.burstA.set([b.p[0],b.p[1],b.p[2],acc/br],i*4); this.burstB.set([b.v[0],b.v[1],b.v[2],b.rad],i*4); b.t-=dt; });
    const pool=this.S.W*this.S.W*.9, rk=Math.min(tot,pool), all=rk+br; this.splashU[0]=all/pool; this.splashU[1]=all>0?br/all:0; return all; }
  /* one step of the particles; nothing at all when the sea is calm, the boat idle and the last particle has fallen (they live at most 3.2 s) */
  /* v141: on the analytic sea there is no FFT simulation, so the particles read a flat sea at level 0 (zero textures) and a calm sea state: no whitecap spray, but the
     boat's bow and stern spray, the splashes on rocks and bursts, and the bubbles when the camera dives all work as on the FFT ocean */
  flat(P){ if(!this.flatT){ const t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY,t); gl.texImage3D(gl.TEXTURE_2D_ARRAY,0,gl.RGBA8,1,1,6,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(24));
      for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D_ARRAY,k,gl.NEAREST); this.flatT=t; }
    const F=this.flatO||(this.flatO={N:1,cur:0,disp:[this.flatT,this.flatT],deriv:this.flatT,SP:{B:0,foamC:[[0],[0],[0]],U:5}}); F.SP.U=P.windSpeed??5; F.SP.Hs=(P.waveH??.3)*(P.windSpeed??10)/10*2.5; return F; }   /* a wave height for the rock splashes, from the analytic sea's own */
  sea(P){ const O=this.R.sea.sim; return P.seaModel===GE_SEAS[1]?(O&&O.SP?O:null):(this.R.engine.baseWater?this.flat(P):null); }
  step(dt,P){ const O=this.O=this.sea(P);
    if(!O||P.spray===false||!EXT_CBF||this.failed){ if(this.S&&P.spray===false) this.free(); return; }
    const G=this.R.engine, SP=O.SP, B=this.R.boat, on=!!(B.on&&B.ready); this.time+=dt; this.frame++;
    const W=SEAS_W[this.R.tiers.now]||128; if(!this.S||this.S.W!==W) this.alloc(W); if(!this.S) return;
    /* bubbles when the camera goes under */
    const uw=G.uw, under=!!(uw&&uw.under), c=G.cam; if(under&&!this.wasUnder){ this.diveT=this.time; this.divePos=(G.eye||[0,0,0]).slice(); if(c){ const hl=Math.hypot(c.f[0],c.f[2])||1; this.diveFwd=[c.f[0]/hl,0,c.f[2]/hl]; this.diveRight=[-c.f[2]/hl,0,c.f[0]/hl]; } } this.wasUnder=under;
    if(dt<=0) return;
    /* exact zeros when nothing is spraying, so the passes can switch off on a calm sea with the boat idle */
    const bwet=on?Math.min(1,B.wet*20):0, bBow=on?260*clamp((B.speed-4)/8,0,1.5)*bwet+(B.slam>.05?380*Math.min(B.slam,4):0):0, thr=on&&Math.abs(B.throttle)>.03?Math.abs(B.throttle):0;
    const bStern=on?B.sternWet*(110*thr*(1+.5*B.boost)*clamp(B.speed/7,.1,1)+6*Math.max(B.speed-.5,0)):0, bs=bBow+bStern, rate=SP.B<3?0:(SP.B-3)*.9;
    if(on) this.slamSplash(B);
    const splashN=this.splashFrame(dt,G,SP); if(rate>0||bs>0||splashN>0) this.live=this.time; if(this.time-this.live>=3.5) return;
    const S=this.S, nx=1-S.cur, hl=c?Math.hypot(c.f[0],c.f[2])||1:1, wa=(P.wind||0)*Math.PI/180, wk=this.R.wake.uniforms(), bf=on?seabQrot(B.q,[0,0,1]):[0,0,1], bl=on?seabQrot(B.q,[1,0,0]):[1,0,0], pu=this.p.upd;
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER,S.fbo[nx]); gl.viewport(0,0,S.W,S.W); gl.bindVertexArray(quadVAO);
    geUse(pu,{uPos:{tex:S.pos[S.cur]},uVel:{tex:S.vel[S.cur]},uDisp:{tex:O.disp[O.cur],arr:1},uDispPrev:{tex:O.disp[1-O.cur],arr:1},uDeriv:{tex:O.deriv,arr:1},uWakeTex:{tex:wk?wk.tex:this.dummy()},uWakeRect:wk?wk.rect:[0,0,1,0],uL:[...GO_LC,O.N],
      uCam:G.eye||[0,0,0],uFwdH:c?[c.f[0]/hl,c.f[2]/hl]:[0,1],uSeed:(this.frame%4096)+.37,uDt:dt,uRate:rate,uRadius:70,uJT:SP.foamC[0][0],uJT1:SP.foamC[1][0],uStrength:.6+.08*SP.B,uWindDir:[Math.cos(wa),Math.sin(wa)],uU:SP.U,
      uBoatRate:bs/(S.W*S.W*.9),uBoatO:on?[B.M[12],B.M[13],B.M[14]]:[0,-1e4,0],uBoatF:bf,uBoatL:bl,uBoatV:on?B.v:[0,0,0],uBoatSpeed:on?B.speed:0,uBoatStern:bs>0?bStern/bs:0,uBoatThr:on?Math.abs(B.throttle):0,
      uSplash:this.splashU,uRock:{v4:this.rockCdf},uBurstA:{v4:this.burstA},uBurstB:{v4:this.burstB}});
    gl.uniform1fv(pu.u.uRockR,this.rockR); gl.drawArrays(gl.TRIANGLES,0,3); S.cur=nx; gl.bindFramebuffer(gl.FRAMEBUFFER,null); }
  /* drawn after the water into the frame it was drawn into: spray blended over it (the distance in alpha kept), marine snow and bubbles added on under water */
  draw(host,X){ const S=this.S, P=X.P; this.drawn=0; if(!S||!this.p||!host.fin||!X.geoOn||P.spray===false) return; const O=this.O; if(!O||!O.SP) return;
    const uw=host.uw, under=!!(uw&&uw.mode), sprayOn=this.time-this.live<3.5, age=this.time-this.diveT; if(!sprayOn&&!under) return;
    const {h,VP,eye,zoom,aspect,cam}=X, L=this.R.ocean.light(X.L,X.sunC,X.ambS);
    const base={uVP:VP,uCam:eye,uRight:cam.r,uUp:cam.u,uFwd:cam.f,uSunDir:X.L,uSunColor:L.sun,uAmb:X.ambS,uTan:[aspect/zoom,1/zoom],uBendR:X.Rp||0,uExpo:P.exposure,uAnime:this.R.ocean.animeK,uRadius:70};
    target(host.fin); gl.enable(gl.DEPTH_TEST); gl.depthMask(false); gl.enable(gl.BLEND); gl.bindVertexArray(emptyVAO);
    if(sprayOn){ gl.blendFuncSeparate(gl.ONE,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE); geUse(this.p.draw,{...base,uPos:{tex:S.pos[S.cur]},uVel:{tex:S.vel[S.cur]},uW:{i:S.W}}); gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,S.W*S.W); this.drawn+=S.W*S.W; }
    if(under){ gl.blendFuncSeparate(gl.ONE,gl.ONE,gl.ZERO,gl.ONE); const n=GE_TIERS.indexOf(this.R.tiers.now)>=3?5000:2500;
      const U2={...base,uTime:this.time,uPix:2/(zoom*h),uLens:.9,uL:[...GO_LC,O.N],uDisp:{tex:O.disp[O.cur],arr:1},uWakeTex:{tex:this.dummy()},uWakeRect:[0,0,1,0],uUwCol:L.uUWc,uSigmaT:L.uUWs,uSunRefr:L.uUWr};
      geUse(this.p.snow,U2); gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,n); this.drawn+=n;
      if(age<3.4){ geUse(this.p.bub,{...U2,uDiveAge:age,uDivePos:this.divePos,uDiveFwd:this.diveFwd,uDiveRight:this.diveRight}); gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,260); this.drawn+=260; } }
    gl.disable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ZERO); gl.depthMask(true); gl.bindVertexArray(quadVAO); if(host.pm) host.pm('spray'); }
  report(){ const S=this.S; return {on:!!S,pool:S?S.W*S.W:0,flying:this.time-this.live<3.5,drawn:this.drawn,bursts:this.bursts.length,splashShare:+this.splashU[0].toFixed(3),failed:this.failed}; }
}

/* =====================================================================
   Predator Engine · asset manager (assets/pe_assets.js): class AssetSystem (Assets). One place that fetches, unpacks and caches what the engine loads.
     Assets.packed(src)        a Rig & Motion Lab pack (one quoted base64 string of deflated bytes: the cars, the boat) -> Promise of its ArrayBuffer, fetched once
     Assets.bitmap(bytes,mime) picture bytes -> Promise of an ImageBitmap, unflipped and unpremultiplied (for model textures)
     Assets.report()           what has been loaded: source, bytes, state
   Needs: nothing. Says on the event bus: asset.fetched {src,bytes}, asset.failed {src,why}.
   Not here yet: one loader for the texture packs and the effect bundles (cv/*.pack.json); a memory budget; unloading.
   ===================================================================== */
class AssetSystem extends PESystem { static key='assets'; static needs=[];
  constructor(){ super('assets',{label:'Asset manager',file:'assets/pe_assets.js'}); this.cache=new Map(); this.info=new Map(); this.loading=0; }
  init(R){ this.R=R; R.core.busyIf('assets',()=>this.loading?'loading assets':''); Object.assign(GE,{ /* GE.assets(): every asset the manager has fetched */ assets:()=>this.report() }); }
  say(name,d){ const E=this.R&&this.R.engine.events; if(E) E.emit(name,d); }
  packed(src){ if(this.cache.has(src)) return this.cache.get(src); const I={src,kind:'packed model',bytes:0,state:'loading'}; this.info.set(src,I); this.loading++;
    const p=(async()=>{ try{ if(typeof DecompressionStream==='undefined') throw new Error('this browser cannot unpack the model');
        const r=await fetch(src); if(!r.ok) throw new Error(src+' '+r.status); const txt=await r.text(), b64=txt.slice(txt.indexOf('"')+1,txt.lastIndexOf('"')), s=atob(b64), u=new Uint8Array(s.length); for(let i=0;i<s.length;i++) u[i]=s.charCodeAt(i);
        const buf=await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer(); I.bytes=buf.byteLength; I.state='ready'; this.say('asset.fetched',{src,bytes:I.bytes}); return buf; }
      catch(e){ I.state='failed'; I.why=String(e&&e.message||e).slice(0,120); this.cache.delete(src); this.say('asset.failed',{src,why:I.why}); throw e; } finally{ this.loading--; } })();
    this.cache.set(src,p); return p; }
  bitmap(bytes,mime){ const blob=new Blob([bytes],{type:mime||'image/webp'}); return createImageBitmap(blob,{colorSpaceConversion:'none',premultiplyAlpha:'none'}).catch(()=>createImageBitmap(blob)); }
  report(){ return [...this.info.values()].map(i=>({...i})); }
}

/* =====================================================================
   Predator Engine · model system (models/pe_models.js): class ModelSystem (Models). Reads a binary glTF once, the same way for every model.
     Models.glb(buf)   -> {json, bin, acc(i), parent[], worldPos(node), imageBytes(textureIndex), clips}
        acc(i)         accessor i as a typed array: {data, nc (components), ct (GL type), norm, count}; interleaved buffers are unpicked
        worldPos(n)    a node's position with its parents' translations added (skeletons that carry translations only)
        imageBytes(t)  the bytes and mime type of texture t's picture (WebP extension included), or null
        clips          the model's animation clips by name: [{name, channels, seconds}]
     Models.GL / Models.TA   glTF component type -> GL constant / typed array
   Needs: nothing. Who uses it: the patrol boat (water/sea_boat.js) and the cars (vehicles/ge_car.js, since v107).
   Not here yet: playing a clip (sampling its channels into joint matrices); one shared vertex-buffer builder.
   ===================================================================== */
class ModelSystem extends PESystem { static key='models'; static needs=[];
  constructor(){ super('models',{label:'Models: loader and animation',file:'models/pe_models.js'}); this.read=0;
    this.NC={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16}; this.TA={5126:Float32Array,5121:Uint8Array,5123:Uint16Array,5125:Uint32Array,5120:Int8Array,5122:Int16Array}; }
  init(R){ this.R=R; this.GL={5126:gl.FLOAT,5121:gl.UNSIGNED_BYTE,5123:gl.UNSIGNED_SHORT,5125:gl.UNSIGNED_INT,5120:gl.BYTE,5122:gl.SHORT}; }
  glb(buf){ const dv=new DataView(buf), jl=dv.getUint32(12,true), json=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,20,jl))), bin=new Uint8Array(buf,28+jl,dv.getUint32(20+jl,true)), NC=this.NC, TA=this.TA; this.read++;
    const acc=i=>{ const a=json.accessors[i], bv=json.bufferViews[a.bufferView], T=TA[a.componentType], nc=NC[a.type], es=T.BYTES_PER_ELEMENT, off=(bv.byteOffset||0)+(a.byteOffset||0), st=bv.byteStride||nc*es, out=new T(a.count*nc);
      if(st===nc*es) out.set(new T(bin.slice(off,off+a.count*nc*es).buffer)); else for(let k=0;k<a.count;k++) out.set(new T(bin.slice(off+k*st,off+k*st+nc*es).buffer),k*nc); return {data:out,nc,ct:a.componentType,norm:!!a.normalized,count:a.count}; };
    const parent=[]; (json.nodes||[]).forEach((n,i)=>(n.children||[]).forEach(c=>{ parent[c]=i; }));
    const worldPos=i=>{ const p=[0,0,0]; for(let k=i;k!==undefined;k=parent[k]){ const t=json.nodes[k].translation||[0,0,0]; p[0]+=t[0]; p[1]+=t[1]; p[2]+=t[2]; } return p; };
    const imageBytes=ti=>{ if(ti===undefined||!json.textures) return null; const tx=json.textures[ti], ext=tx.extensions&&tx.extensions.EXT_texture_webp, im=json.images[tx.source!==undefined?tx.source:ext&&ext.source]; if(!im) return null;
      const bv=json.bufferViews[im.bufferView], o=bv.byteOffset||0; return {bytes:bin.slice(o,o+bv.byteLength),mime:im.mimeType||'image/webp'}; };
    const clips=(json.animations||[]).map((a,i)=>{ let sec=0; for(const s of a.samplers||[]){ const t=json.accessors[s.input]; if(t&&t.max) sec=Math.max(sec,t.max[0]); } return {name:a.name||('clip '+i),channels:(a.channels||[]).length,seconds:+sec.toFixed(3)}; });
    return {json,bin,acc,parent,worldPos,imageBytes,clips}; }
}

/* =====================================================================
   Predator Engine · sound · the sound bank (sound/pe_sound_bank.js): SND_LIB, sounds made in code. No files to fetch: each sound is a short recipe that
   fills an audio buffer once, the first time the mixer starts (about a third of a second of work in all). A recipe gets (data, rate, rnd) and fills data, a
   Float32Array of the sound's length. Loops are made to join without a click. To add a sound: add a recipe here, then play it by name (Sound.play('name', ...)).
   Recorded files can sit beside these later (Sound.bank(name, url)); the mixer treats both the same.
     wind, surf, rain           ambience loops (noise shaped by filters and swells)
     engine, jet                engine loops; the mixer bends their pitch with speed (and the Doppler shift)
     step_grass, step_sand, step_hard, step_snow, step_water        footsteps by ground
     thump, splash, shot, thunder, chirp, bell, knock                one-shots
     crackle, hum               the effect object's loops (fire, electricity)
   ===================================================================== */
const SND_LIB=(()=>{ const TAU=Math.PI*2;
  /* a one-pole low-pass run in place: cut-off in Hz */
  const lp=(d,rate,hz)=>{ const a=1-Math.exp(-TAU*hz/rate); let y=0; for(let i=0;i<d.length;i++){ y+=a*(d[i]-y); d[i]=y; } return d; };
  const hp=(d,rate,hz)=>{ const a=Math.exp(-TAU*hz/rate); let y=0, x0=0; for(let i=0;i<d.length;i++){ const x=d[i]; y=a*(y+x-x0); x0=x; d[i]=y; } return d; };
  const norm=(d,peak=.9)=>{ let m=0; for(const v of d) m=Math.max(m,Math.abs(v)); if(m>0) for(let i=0;i<d.length;i++) d[i]*=peak/m; return d; };
  /* a loop: the last 0.25 s is faded into the first, so it joins without a click */
  const loop=(d,rate)=>{ const n=Math.min(d.length>>2,rate*.25|0), L=d.length; for(let i=0;i<n;i++){ const k=i/n; d[i]=d[i]*k+d[L-n+i]*(1-k); } return d.subarray(0,L-n); };
  const noise=(d,rnd)=>{ for(let i=0;i<d.length;i++) d[i]=rnd()*2-1; return d; };
  const brown=(d,rnd)=>{ let y=0; for(let i=0;i<d.length;i++){ y=(y+(rnd()*2-1)*.06)*.996; d[i]=y; } return d; };
  const env=(d,rate,a,dcy)=>{ for(let i=0;i<d.length;i++){ const t=i/rate; d[i]*=Math.min(1,t/a)*Math.exp(-t/dcy); } return d; };
  const step=(lo,hi,dcy,crunch)=>(d,rate,rnd)=>{ noise(d,rnd); if(crunch) for(let i=0;i<d.length;i++) d[i]*=rnd()<crunch?2.5:.4; lp(d,rate,hi); hp(d,rate,lo); env(d,rate,.004,dcy); return norm(d,.8); };
  return {
    wind:{s:6,loop:true,make(d,rate,rnd){ brown(d,rnd); for(let i=0;i<d.length;i++){ const t=i/rate; d[i]*=.55+.45*Math.sin(t*.9+Math.sin(t*.37)*2.); } lp(d,rate,700); return norm(d,.7); }},
    surf:{s:8,loop:true,make(d,rate,rnd){ noise(d,rnd); lp(d,rate,1400); hp(d,rate,60); for(let i=0;i<d.length;i++){ const t=i/rate, w=(t%4)/4, crash=Math.pow(Math.sin(Math.PI*Math.min(1,w*1.4)),3); d[i]*=.18+crash*.82; } return norm(d,.75); }},
    rain:{s:4,loop:true,make(d,rate,rnd){ noise(d,rnd); for(let i=0;i<d.length;i++) if(rnd()<.0015) d[i]+=(rnd()<.5?-1:1)*4; hp(d,rate,900); lp(d,rate,7000); return norm(d,.5); }},
    engine:{s:1,loop:true,make(d,rate,rnd){ const f=55; for(let i=0;i<d.length;i++){ const t=i/rate; let v=0; for(let h=1;h<=9;h++) v+=Math.sin(TAU*f*h*t+h*h*.7)/h*(h%2?1:.6); v+=Math.sin(TAU*f*.5*t)*.5; d[i]=Math.tanh(v*1.4)+(rnd()*2-1)*.08; } lp(d,rate,2200); return norm(d,.6); }},
    jet:{s:2,loop:true,make(d,rate,rnd){ noise(d,rnd); lp(d,rate,2600); hp(d,rate,180); for(let i=0;i<d.length;i++){ const t=i/rate; d[i]=d[i]*.7+Math.sin(TAU*92*t)*.25+Math.sin(TAU*184*t)*.12; } return norm(d,.6); }},
    step_grass:{s:.22,make:step(400,3500,.05,.15)}, step_sand:{s:.25,make:step(250,1800,.07,.05)}, step_hard:{s:.14,make:step(900,6000,.022,0)},
    step_snow:{s:.3,make:step(300,2600,.09,.35)}, step_water:{s:.35,make(d,rate,rnd){ noise(d,rnd); lp(d,rate,1800); hp(d,rate,200); env(d,rate,.01,.09); for(let i=0;i<d.length;i++){ const t=i/rate; d[i]+=Math.sin(TAU*(500+900*t)*t)*Math.exp(-t*25)*.4; } return norm(d,.8); }},
    thump:{s:.5,make(d,rate,rnd){ for(let i=0;i<d.length;i++){ const t=i/rate; d[i]=Math.sin(TAU*(70-40*t)*t)*Math.exp(-t*9)+(rnd()*2-1)*Math.exp(-t*40)*.5; } lp(d,rate,900); return norm(d,.9); }},
    splash:{s:.9,make(d,rate,rnd){ noise(d,rnd); lp(d,rate,3000); hp(d,rate,150); env(d,rate,.01,.22); return norm(d,.85); }},
    shot:{s:.35,make(d,rate,rnd){ for(let i=0;i<d.length;i++){ const t=i/rate; d[i]=Math.sin(TAU*(1400*Math.exp(-t*14)+120)*t)*Math.exp(-t*12)*.7+(rnd()*2-1)*Math.exp(-t*60)*.6; } return norm(d,.8); }},
    thunder:{s:5,make(d,rate,rnd){ brown(d,rnd); for(let i=0;i<d.length;i++){ const t=i/rate; d[i]*=Math.min(1,t/.08)*Math.exp(-t/1.4)*(1+.8*Math.max(0,Math.sin(t*7.3+Math.sin(t*2.1)*3))); } lp(d,rate,320); return norm(d,.95); }},
    chirp:{s:.6,make(d,rate,rnd){ for(let k=0;k<3;k++){ const t0=k*.17+rnd()*.03, f0=2600+rnd()*900; for(let i=t0*rate|0;i<Math.min(d.length,(t0+.09)*rate);i++){ const t=i/rate-t0; d[i]+=Math.sin(TAU*(f0+t*9000*(k%2?-1:1))*t)*Math.sin(Math.PI*t/.09); } } return norm(d,.5); }},
    crackle:{s:4,loop:true,make(d,rate,rnd){ noise(d,rnd); lp(d,rate,900); for(let i=0;i<d.length;i++) d[i]*=.12; for(let k=0;k<d.length/rate*38;k++){ const t0=(rnd()*d.length)|0, a=.3+rnd()*.9, L=(.002+rnd()*.012)*rate; for(let i=0;i<L&&t0+i<d.length;i++) d[t0+i]+=(rnd()*2-1)*a*Math.exp(-i/(L*.3)); } hp(d,rate,120); return norm(d,.7); }},
    hum:{s:2,loop:true,make(d,rate,rnd){ for(let i=0;i<d.length;i++){ const t=i/rate; d[i]=Math.sin(TAU*60*t)*.5+Math.sin(TAU*120*t)*.35+Math.sin(TAU*180*t+1)*.2+(Math.sin(TAU*3.1*t)>.96?(rnd()*2-1)*.8:0)+(rnd()*2-1)*.05; } lp(d,rate,3000); return norm(d,.6); }},
    knock:{s:.25,make(d,rate,rnd){ for(let i=0;i<d.length;i++){ const t=i/rate; d[i]=Math.sin(TAU*(260-120*t)*t)*Math.exp(-t*28)+(rnd()*2-1)*Math.exp(-t*90)*.6; } return norm(d,.8); }},
    bell:{s:2.5,make(d,rate){ for(let i=0;i<d.length;i++){ const t=i/rate; d[i]=(Math.sin(TAU*520*t)+.6*Math.sin(TAU*520*2.76*t)*Math.exp(-t*2)+.4*Math.sin(TAU*520*5.4*t)*Math.exp(-t*4))*Math.exp(-t*1.6); } return norm(d,.7); }},
  /* builds every buffer: one call, the first time the mixer starts */
  build(ctx){ const out={}; let seed=1; const rnd=()=>{ seed=(seed*16807)%2147483647; return seed/2147483647; };
    for(const [k,v] of Object.entries(this)){ if(typeof v!=='object'||!v.make) continue; const n=Math.max(1,Math.round(v.s*ctx.sampleRate)); let d=new Float32Array(n); d=v.make(d,ctx.sampleRate,rnd)||d; if(v.loop) d=loop(d,ctx.sampleRate);
      const b=ctx.createBuffer(1,d.length,ctx.sampleRate); b.copyToChannel(d,0); out[k]={buf:b,loop:!!v.loop}; } return out; } };
})();

/* =====================================================================
   Predator Engine · sound system (sound/pe_sound.js): class SoundSystem (Sound). The mixer: Web Audio, the camera as the listener, sounds in the world.
     Sound.play(name,{at,r,gain,rate,loop,bus,vel,global,delay}) -> id     a sound from the bank (sound/pe_sound_bank.js, or a file given to Sound.bank)
     Sound.set(id,{at,vel,gain,rate})     move or change a playing sound (loops are moved every frame by their owner)
     Sound.stop(id)  Sound.bank(name,url)  Sound.bus(name,gain)  Sound.listener(pos,forward,up)
     Sound.start()                        the browser lets sound start only after a tap or a key: the first one starts it (or the settings' Sound switch)
     Sound.levels()  Sound.report()       what is playing, how loud, where, how muffled; GE.sound()
     Sound.record(seconds)                a short clip of the picture with its sound (WebM) -> {url,bytes}; GE.clip(seconds)
   Each sound in the world is a sphere: a place and a radius. Per frame, for each one:
     past its radius   -> silent, and nothing else is worked out for it (early out)
     inside            -> loudness falls with distance (1 - d/r, squared); left-right pan from the camera's right; the Doppler shift from how fast it and the
                          camera close or open the gap (343 m/s); every 0.2 s one ray from the ears to it: the ground or a wall in the way muffles it hard
                          (low-pass, quieter), trees and bushes on the way soften it a little.
   Sounds with global:true (wind, rain) have no place: they are mixed straight in. Buses: master, effects, ambience, music, voice. Up to GE_SND_MAX voices;
   one-shots free themselves when they end. Leaving the engine pauses the mixer. Settings: the Sound group. Which sounds play is sound/pe_sound_world.js.
   ===================================================================== */
const GE_SND_MAX=32;
class SoundSystem extends PESystem { static key='sound'; static needs=['events'];
  constructor(){ super('sound',{label:'Sound: mixer, listener, sounds in the world',file:'sound/pe_sound.js',groups:['Sound'],isOn:P=>P.sound!==false});
    this.banks=new Map(); this.buf={}; this.ctx=null; this.v=new Map(); this.buses={master:1,effects:1,ambience:1,music:1,voice:1}; this.node={}; this.ears={pos:[0,0,0],forward:[0,0,-1],up:[0,1,0],right:[1,0,0],vel:[0,0,0]};
    this.nextId=1; this.asked=0; this.paused=false; this.lastEye=null; this.t=0; this.err=''; }
  init(R){ this.R=R; const S=this, G=R.engine;
    const go=()=>{ const P=typeof state!=='undefined'&&state.game_engine?state.game_engine.fx:{}; if(P.sound!==false&&typeof cur!=='undefined'&&cur===GameEngine) S.start(); };
    if(typeof window!=='undefined') for(const e of ['pointerdown','keydown','touchstart']) window.addEventListener(e,go,{passive:true});
    Predator.step('sound','the mixer: listener, distance, pan, Doppler, muffling',function(dt,t,P){ S.frame(this,P,dt); },152);
    const d0=G.dispose; G.dispose=function(){ S.pause(true); return d0.apply(this,arguments); };
    Object.assign(GE,{ sound:()=>this.report(), clip:s=>this.record(s) });
    R.commands.on('sound',()=>this.levels(),'what is playing: loudness, place, pan, muffling'); R.commands.on('sound.start',()=>{ this.start(); return this.report(); },'start the sound (the browser needs a tap or key first)'); }
  start(){ if(this.ctx){ if(this.ctx.state!=='running') this.ctx.resume().catch(()=>{}); this.paused=false; return true; }
    const AC=typeof window!=='undefined'&&(window.AudioContext||window.webkitAudioContext); if(!AC){ this.err='no Web Audio here'; return false; }
    try{ const c=this.ctx=new AC(); const m=this.node.master=c.createGain(), an=this.node.an=c.createAnalyser(); an.fftSize=1024; m.connect(an); an.connect(c.destination);
      for(const b of Object.keys(this.buses)) if(b!=='master'){ const g=this.node[b]=c.createGain(); g.gain.value=this.buses[b]; g.connect(m); }
      const t0=performance.now(); this.buf=SND_LIB.build(c); this.buildMs=Math.round(performance.now()-t0);
      for(const [n,b] of this.banks) if(b.src&&!this.buf[n]) fetch(b.src).then(r=>r.arrayBuffer()).then(a=>c.decodeAudioData(a)).then(d=>{ this.buf[n]={buf:d,loop:false}; }).catch(e=>{ b.err=String(e); });
      if(c.state!=='running') c.resume().catch(()=>{}); return true; }catch(e){ this.err=String(e&&e.message||e); this.ctx=null; return false; } }
  pause(on){ if(!this.ctx) return; this.paused=on; if(on) this.ctx.suspend().catch(()=>{}); else this.ctx.resume().catch(()=>{}); }
  bank(name,src){ this.banks.set(name,{src,plays:0}); return name; }
  bus(name,gain){ if(gain!=null){ this.buses[name]=gain; const n=name==='master'?this.node.master:this.node[name]; if(n) n.gain.value=gain; } return this.buses[name]; }
  listener(pos,forward,up){ const E=this.ears; if(pos) E.pos=pos; if(forward) E.forward=forward; if(up) E.up=up; const f=E.forward,u=E.up; E.right=V3n([f[1]*u[2]-f[2]*u[1],f[2]*u[0]-f[0]*u[2],f[0]*u[1]-f[1]*u[0]]); }
  play(name,o={}){ this.asked++; const b=this.banks.get(name); if(b) b.plays++; const id=this.nextId++, c=this.ctx, B=this.buf[name];
    if(!c||!B||this.paused||c.state!=='running') return o.loop?this.v.set(id,{id,name,o,dead:true})&&id:id;   /* no sound yet: a loop is kept and made when the mixer runs */
    if(this.v.size>=GE_SND_MAX&&!o.loop){ let worst=null; for(const x of this.v.values()) if(!x.loop&&(!worst||x.t0<worst.t0)) worst=x; if(worst) this.stop(worst.id); else return id; }
    const s=c.createBufferSource(); s.buffer=B.buf; s.loop=!!(o.loop||B.loop&&o.loop!==false); const f=c.createBiquadFilter(); f.type='lowpass'; f.frequency.value=20000; const g=c.createGain(); g.gain.value=0;
    const h3=this.hrtf&&o.at&&!o.global, pn=h3?Object.assign(c.createPanner(),{panningModel:'HRTF',distanceModel:'linear',rolloffFactor:0,refDistance:1,maxDistance:1e7}):c.createStereoPanner?c.createStereoPanner():null; s.connect(f); f.connect(g); if(pn){ g.connect(pn); pn.connect(this.node[o.bus||'effects']||this.node.effects); } else g.connect(this.node[o.bus||'effects']||this.node.effects);
    const V={id,name,src:s,f,g,pn,h3,loop:s.loop,p:o.at?o.at.slice():null,vel:o.vel||[0,0,0],r:o.r||40,gain:o.gain??1,rate:o.rate??1,global:!!o.global||!o.at,bus:o.bus||'effects',occ:0,soft:0,occT:0,t0:c.currentTime,o,att:0};
    s.playbackRate.value=V.rate; this.mix(V,0,true); s.start(c.currentTime+(o.delay||0)); s.onended=()=>{ if(!V.loop) this.drop(V); }; this.v.set(id,V); return id; }
  set(id,o){ const V=this.v.get(id); if(!V) return false; if(o.at) V.p=o.at.slice(); if(o.vel) V.vel=o.vel; if(o.gain!=null) V.gain=o.gain; if(o.rate!=null) V.rate=o.rate; return true; }
  stop(id){ const V=this.v.get(id); if(!V) return false; if(V.src) try{ V.src.stop(); }catch(e){ } this.drop(V); return true; }
  drop(V){ this.v.delete(V.id); try{ V.src&&V.src.disconnect(); V.f&&V.f.disconnect(); V.g&&V.g.disconnect(); V.pn&&V.pn.disconnect(); }catch(e){ } }
  /* one ray from the ears to the sound: the ground (eight height samples along the line) and walls (the spatial index's objects) muffle hard; trunks and bushes a little */
  occlude(V,P){ const G=this.R.engine, e=this.ears.pos, p=V.p; let hard=0, soft=0;
    if(G.hAt) for(let i=1;i<8;i++){ const k=i/8, x=e[0]+(p[0]-e[0])*k, y=e[1]+(p[1]-e[1])*k, z=e[2]+(p[2]-e[2])*k; if(G.hAt(x,z)>y+.4){ hard=1; break; } }
    const SP=this.R.spatial; if(SP&&!hard){ const d=[p[0]-e[0],p[1]-e[1],p[2]-e[2]], L=Math.hypot(...d)||1, dn=d.map(v=>v/L), out=this._ids||(this._ids=new Int32Array(64));
      try{ if(SP.ray('object',e,dn,L,out)>0) hard=.8; soft=Math.min(.6,(SP.ray('trunk',e,dn,L,out)+SP.ray('bush',e,dn,L,out)*.5)*.12); }catch(err){ } }
    V.occ=hard; V.soft=soft; }
  mix(V,dt,now){ const c=this.ctx, E=this.ears, T=c.currentTime, tc=now?0:.06; let gain=V.gain, pan=0, rate=V.rate, cut=20000; const P=this.P||{};
    if(!V.global&&V.p){ const dx=V.p[0]-E.pos[0], dy=V.p[1]-E.pos[1], dz=V.p[2]-E.pos[2], d=Math.hypot(dx,dy,dz);
      if(d>V.r){ V.att=0; V.gainNow=0; V.g.gain.setTargetAtTime(0,T,tc+.01); return; }   /* past its radius: silent, nothing else worked out */
      const a=1-d/V.r; gain*=a*a; V.att=a*a; const inv=1/Math.max(d,1e-3), ux=dx*inv, uy=dy*inv, uz=dz*inv; pan=(ux*E.right[0]+uy*E.right[1]+uz*E.right[2])*Math.min(1,d/2);
      if(P.soundDoppler!==false){ const vs=-(V.vel[0]*ux+V.vel[1]*uy+V.vel[2]*uz), vl=E.vel[0]*ux+E.vel[1]*uy+E.vel[2]*uz; rate*=Math.max(.5,Math.min(2,(343+vl)/Math.max(50,343-vs))); }
      if(P.soundOcclusion!==false&&!V.o.noOcc){ V.occT-=dt; if(V.occT<=0){ V.occT=.2; this.occlude(V,P); } gain*=1-.55*V.occ; cut=(18000-17200*V.occ)*(1-V.soft*.7); } }
    V.g.gain.setTargetAtTime(gain,T,tc+.01); if(V.pn){ if(V.h3){ if(V.p){ V.pn.positionX.setTargetAtTime(V.p[0],T,tc+.01); V.pn.positionY.setTargetAtTime(V.p[1],T,tc+.01); V.pn.positionZ.setTargetAtTime(V.p[2],T,tc+.01); } } else V.pn.pan.setTargetAtTime(Math.max(-1,Math.min(1,pan)),T,tc+.01); } V.src.playbackRate.setTargetAtTime(rate,T,tc+.01); V.f.frequency.setTargetAtTime(cut,T,tc+.02); V.rateNow=rate; V.panNow=pan; V.gainNow=gain; }
  frame(G,P,dt){ this.P=P; this.t+=dt; const c=this.ctx; if(!c) return; if(P.sound===false){ if(c.state==='running') this.pause(true); return; } if(this.paused) this.pause(false);
    this.node.master.gain.value=(P.soundVol??.8); if(this.node.ambience) this.node.ambience.gain.value=(P.soundAmb??1);
    const eye=G.eye||[0,0,0], cam=G.cam||{}; const vel=this.lastEye&&dt>0?[0,1,2].map(i=>(eye[i]-this.lastEye[i])/dt):[0,0,0]; this.lastEye=eye.slice(); this.ears.vel=vel.map(v=>Math.max(-200,Math.min(200,v)));
    this.listener(eye,cam.f||(cam.r&&cam.u?[cam.u[1]*cam.r[2]-cam.u[2]*cam.r[1],cam.u[2]*cam.r[0]-cam.u[0]*cam.r[2],cam.u[0]*cam.r[1]-cam.u[1]*cam.r[0]]:null),cam.u||null); if(cam.r) this.ears.right=cam.r;
    const hm=P.soundHRTF||'Auto', T0=this.R.tiers&&this.R.tiers.now; this.hrtf=hm==='On'||(hm==='Auto'&&/High|Super/.test(T0||''));
    const Ls=c.listener, E=this.ears; if(Ls&&Ls.positionX){ const T=c.currentTime; Ls.positionX.setTargetAtTime(E.pos[0],T,.02); Ls.positionY.setTargetAtTime(E.pos[1],T,.02); Ls.positionZ.setTargetAtTime(E.pos[2],T,.02);
      Ls.forwardX.setTargetAtTime(E.forward[0],T,.02); Ls.forwardY.setTargetAtTime(E.forward[1],T,.02); Ls.forwardZ.setTargetAtTime(E.forward[2],T,.02); Ls.upX.setTargetAtTime(E.up[0],T,.02); Ls.upY.setTargetAtTime(E.up[1],T,.02); Ls.upZ.setTargetAtTime(E.up[2],T,.02); }
    for(const V of [...this.v.values()]){ if(V.dead){ if(c.state==='running'){ this.v.delete(V.id); const id2=this.play(V.name,V.o); const N=this.v.get(id2); if(N){ this.v.delete(id2); N.id=V.id; this.v.set(V.id,N); } } continue; } this.mix(V,dt,false); } }
  levels(){ let rms=-120; const an=this.node.an; if(an){ const d=new Float32Array(an.fftSize); an.getFloatTimeDomainData(d); let s=0; for(const x of d) s+=x*x; rms=+(10*Math.log10(s/d.length+1e-12)).toFixed(1); }
    const r=v=>+(+v||0).toFixed(2); return {state:this.ctx?this.ctx.state:'not started (needs a tap or key)',masterDb:rms,voices:[...this.v.values()].map(V=>({name:V.name,hrtf:!!V.h3,at:V.p?V.p.map(Math.round):'global',r:V.r,gain:r(V.gainNow),pan:r(V.panNow),rate:r(V.rateNow),muffled:r(V.occ),softened:r(V.soft),dead:!!V.dead}))}; }
  record(sec=3){ const c=this.ctx, cv=typeof canvas!=='undefined'?canvas:document.querySelector('canvas'); if(!cv||!cv.captureStream||typeof MediaRecorder==='undefined') return Promise.resolve({error:'recording is not available here'});
    const vs=cv.captureStream(30), tracks=[...vs.getVideoTracks()]; if(c){ const d=this.node.rec||(this.node.rec=c.createMediaStreamDestination()); this.node.master.connect(d); tracks.push(...d.stream.getAudioTracks()); }
    const ms=new MediaStream(tracks), type=['video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'].find(t=>MediaRecorder.isTypeSupported(t))||'', rec=new MediaRecorder(ms,type?{mimeType:type}:{}), parts=[];
    return new Promise(res=>{ rec.ondataavailable=e=>{ if(e.data&&e.data.size) parts.push(e.data); }; rec.onstop=()=>{ const b=new Blob(parts,{type:type||'video/webm'}); res({url:URL.createObjectURL(b),bytes:b.size,type:b.type,audio:!!c,seconds:sec}); };
      rec.start(250); setTimeout(()=>rec.stop(),sec*1000); }); }
  report(){ return {state:this.ctx?this.ctx.state:'not started',buildMs:this.buildMs,asked:this.asked,playing:this.v.size,sounds:Object.keys(this.buf).length||Object.keys(SND_LIB).filter(k=>SND_LIB[k]&&SND_LIB[k].make).length,banks:[...this.banks].map(([n,b])=>({name:n,src:b.src,plays:b.plays})),buses:{...this.buses},error:this.err||undefined}; }
}
function V3n(a){ const l=Math.hypot(a[0],a[1],a[2])||1; return [a[0]/l,a[1]/l,a[2]/l]; }

/* =====================================================================
   Predator Engine · camera · the walking camera and the lens presets (camera/pe_lens.js): class CameraLens (Lens).
   Walking camera: in first person the head bobs and sways with the stride, matched to the footsteps: it is lowest as a foot lands (the footstep event snaps the
   stride to it), highest between steps, sways toward the foot carrying the weight and leans a little with it. The amount follows the walking speed; none while
   standing, swimming or in the air. Setting: headBob (Camera group).
   Lens presets (Camera group): lens = Normal, Fisheye (an equidistant fisheye drawn by the final pass from a wider view), Anamorphic (2.39:1 letterbox bars);
   sensor = Free (the Field of view slider) or a camera and lens (phone 26 mm, full frame 24, 35, 50 and 85 mm, APS-C 35 mm, Super 35 cinema 40 mm), which sets the
   field of view the way that lens would. Depth of field, motion blur and chromatic aberration are in the Lens (engine) group.
     Lens.fov(P)      the vertical field of view in use (degrees)        Lens.fish(P,aspect)   the final pass's fisheye: [strength, half-diagonal angle]
   Needs: nothing; it reaches the old engine object (R.engine) for the player camera and the screen effects, which have not moved to the standard form yet.
   Cost: a few multiplies a frame; the fisheye is one extra texture coordinate in the final pass.
   ===================================================================== */
class CameraLens extends PESystem { static key='lens'; static needs=[];
  constructor(){ super('camera.lens',{label:'Camera: walking bob and lens presets',file:'camera/pe_lens.js',groups:['Camera']}); this.bob={ph:0,side:1,t:-1,a:0,steps:0}; }
  init(R){ this.R=R; const G=R.engine, L=this;
    GE.on('footstep',()=>{ L.bob.ph=0; L.bob.side=-L.bob.side; L.bob.steps++; });   /* a foot lands: the head is at its lowest */
    const pc=G.playCam; G.playCam=function(P,eye,ta){ pc.call(this,P,eye,ta); L.walk(this,P,eye,ta); };
    Predator.step('camera.lens','lens presets: the letterbox for anamorphic',function(dt,t,P){ L.frame(this,P); },106);
    R.commands.on('lens',(lens,sensor)=>GE.set(sensor?{lens,sensor}:{lens}),'lens Normal|Fisheye|Anamorphic [sensor]: the camera\'s lens presets');
    GE.lens=()=>this.report(); }
  fov(P){ let f=P.fov; const k=GE_SENSORS.indexOf(P.sensor); if(k>0){ const [hh,mm]=GE_SENSOR_DEF[k]; f=2*Math.atan(hh/mm)*180/Math.PI; } if(P.lens===GE_LENSES[1]) f=Math.min(f*1.7,150); return f; }
  fish(P,aspect){ if(P.lens!==GE_LENSES[1]) return [0,0,1]; const t=Math.tan(this.fov(P)*Math.PI/360); return [1,Math.atan(t*Math.hypot(1,aspect)),aspect]; }
  /* the anamorphic bars (the page's post pass draws them from the engine's screen effects; a car camera rig may ask for its own) */
  frame(G,P){ if(P.camMode!==GE_CAM[4]) G.camFx=null; if(P.lens!==GE_LENSES[2]) return; const a=G.aspect||1, bars=Math.max(0,(1-a/2.39)/2);
    G.camFx=Object.assign({blur:0,ca:0,vig:0,grain:0,flash:0},G.camFx||{}); G.camFx.bars=Math.max(G.camFx.bars||0,bars); }
  walk(G,P,eye,ta){ const Y=G.ply, B=this.bob, k=P.headBob??1; if(!Y||!Y.on||Y.fly||!Y.fp||!(k>0)){ B.a=0; B.t=-1; return; }
    const now=G.time, dt=B.t<0?0:Math.min(Math.max(now-B.t,0),.1); B.t=now; const v=Y.vel||[0,0,0], sp=Math.hypot(v[0],v[2]), ground=!Y.swim&&(!Y.ms||Y.ms.grounded!==false);
    B.ph=(B.ph+dt*sp/(.6+.1*Math.min(sp,6)))%1;   /* a step is 0.6 m at a stroll, 1.2 m at a run */
    const want=ground?k*Math.min(sp,7)/7*.06:0; B.a+=(want-B.a)*Math.min(1,dt*6); if(B.a<1e-4) return;
    const c=Math.cos(2*Math.PI*B.ph), s=Math.sin(Math.PI*B.ph), dy=-B.a*(.5+.5*c), dx=B.a*.5*B.side*s;
    let fx=ta[0]-eye[0], fz=ta[2]-eye[2]; const fl=Math.hypot(fx,fz)||1; fx/=fl; fz/=fl; const rx=-fz, rz=fx;   /* the view's right, level */
    eye[0]+=rx*dx; eye[1]+=dy; eye[2]+=rz*dx; ta[0]+=rx*dx*.6; ta[1]+=dy*.8; ta[2]+=rz*dx*.6;   /* the target moves a little less: a slight nod and turn with the head */
    const roll=.2*B.side*s*B.a; G.camUp=[rx*roll,1,rz*roll]; }
  report(){ const P=state.game_engine.fx; return {fov:+this.fov(P).toFixed(1),lens:P.lens,sensor:P.sensor,bob:+this.bob.a.toFixed(3),steps:this.bob.steps}; }
}

/* =====================================================================
   Predator Engine · renderer · GL state cache (renderer/pe_glstate.js): class GLStateCache (GLS).
   Every pass sets the GL state it needs (blend, depth, cull, viewport, program, vertex array, framebuffer, textures, uniforms) without knowing what the pass
   before it left. That keeps passes independent: a system can be changed, moved or switched off without breaking the next one. The cost is calls that change
   nothing: about one call in eight per frame sets a value that is already set. This cache sits under all of them, on the page's one WebGL context: a call that
   would set a value already in place is dropped before it reaches the driver, so passes stay independent and the redundant calls cost nothing.
   Cached: enable/disable per capability; depth mask and function; cull face; front face; blend function and equation; colour mask; viewport; scissor; clear
   colour; pixel store; the program; the vertex array; the draw and read framebuffers; the active texture unit and the texture bound on each unit; and uniform
   values, per program, for scalars, vectors and 4x4 matrices of up to 64 numbers.
   Safe by construction: it only ever skips a call whose value it saw set on the same context. Deleting a bound object clears it from the cache; relinking a
   program forgets its uniforms; uniform locations are made unique per program and name, so two lookups of one uniform share one cache entry.
     GLS.stats()       calls made and calls skipped since the last stats(), per frame
     GLS.on(false)     switch it off (puts the context's own methods back); setting "glCache"
   ===================================================================== */
const GLS_CAPS=['enable','disable','depthMask','depthFunc','cullFace','frontFace','blendFunc','blendFuncSeparate','blendEquation','blendEquationSeparate','colorMask','viewport','scissor','clearColor','pixelStorei',
  'useProgram','bindVertexArray','bindFramebuffer','activeTexture','bindTexture','deleteTexture','deleteFramebuffer','deleteVertexArray','linkProgram','deleteProgram','getUniformLocation',
  'uniform1f','uniform1i','uniform1ui','uniform2f','uniform3f','uniform4f','uniform2i','uniform3i','uniform4i','uniform1fv','uniform2fv','uniform3fv','uniform4fv','uniform1iv','uniform2iv','uniform3iv','uniform4iv','uniformMatrix3fv','uniformMatrix4fv'];
class GLStateCache extends PESystem { static key='glstate'; static needs=[];
  constructor(){ super('renderer.glstate',{label:'GL state cache: drops calls that change nothing',file:'renderer/pe_glstate.js',groups:['Lens (engine)']}); this.ctx=null; this.orig=null; this.made=0; this.skip=0; this.f0=0; this.reset(); }
  reset(){ this.cap={}; this.st={}; this.unit=undefined; this.tex={}; this.pl=new WeakMap(); this.fb={d:undefined,r:undefined}; this.prog=undefined; this.vao=undefined; this.uv=new WeakMap(); this.lp=new WeakMap(); this.locs=new WeakMap(); }
  init(R){ const S=this; this.R=R; this.on(true);
    Predator.step('renderer.glstate','GL state cache on or off',function(dt,t,P){ const want=P.glCache!==false; if(want!==!!S.orig) S.on(want); },9);
    Object.assign(GameEngine,{ passTileHints(X){ S.hints(X); } });
    Predator.pass({fn:'passTileHints',sys:'renderer.glstate',label:'tile hints: depth and the deferred layers are not kept',reads:'g',makes:'',at:995});
    R.commands.on('glcache',v=>{ if(v!==undefined) GE.set({glCache:!/^(0|off|false)$/i.test(String(v))}); return S.stats(); },'glcache [on|off]: the GL state cache and how many calls it saves');
    GE.glcache=()=>this.stats(); }
  /* the scene's depth (cleared again next frame) and the deferred layers (cleared at pass 85) are not needed after the frame: invalidating them saves a phone GPU writing them to memory */
  hints(X){ const g=X.g, P=X.P||{}; if(!g||!g.fb||P.tileHints===false||!gl.invalidateFramebuffer) return; gl.bindFramebuffer(gl.FRAMEBUFFER,g.fb); const a=[gl.DEPTH_ATTACHMENT]; if(g.T&&g.T.length>=3) a.push(gl.COLOR_ATTACHMENT1,gl.COLOR_ATTACHMENT2); gl.invalidateFramebuffer(gl.FRAMEBUFFER,a); this.hinted=(this.hinted||0)+1; }
  stats(){ const G=this.R&&this.R.engine, n=Math.max(1,(G&&G.frameN||0)-this.f0), r={on:!!this.orig,frames:n,callsPerFrame:Math.round(this.made/n),skippedPerFrame:Math.round(this.skip/n)}; this.made=this.skip=0; this.f0=G&&G.frameN||0; return r; }
  on(want){ const g=typeof gl!=='undefined'?gl:null; if(!g) return;
    if(!want){ if(this.orig){ for(const k in this.orig) delete g[k]; this.orig=null; } return; }   /* the methods were own properties on the context: deleting them brings back the prototype's */
    if(this.orig) return; this.reset(); this.ctx=g; const o=this.orig={}, S=this; for(const k of GLS_CAPS) o[k]=g[k].bind(g);
    const same=(a,b)=>{ if(a===undefined||a.length!==b.length) return false; for(let i=0;i<b.length;i++) if(a[i]!==b[i]) return false; return true; };
    const st=(k,call)=>function(...a){ if(same(S.st[k],a)){ S.skip++; return; } S.st[k]=a; S.made++; return call(...a); };
    g.enable=c=>{ if(S.cap[c]===true){ S.skip++; return; } S.cap[c]=true; S.made++; o.enable(c); };
    g.disable=c=>{ if(S.cap[c]===false){ S.skip++; return; } S.cap[c]=false; S.made++; o.disable(c); };
    for(const k of ['depthMask','depthFunc','cullFace','frontFace','colorMask','viewport','scissor','clearColor']) g[k]=st(k,o[k]);
    g.blendFunc=(s,d)=>g.blendFuncSeparate(s,d,s,d); g.blendFuncSeparate=st('blend',o.blendFuncSeparate);
    g.blendEquation=m=>g.blendEquationSeparate(m,m); g.blendEquationSeparate=st('beq',o.blendEquationSeparate);
    g.pixelStorei=(p,v)=>{ const k='ps'+p; if(S.st[k]===v){ S.skip++; return; } S.st[k]=v; S.made++; o.pixelStorei(p,v); };
    g.useProgram=p=>{ p=p||null; if(S.prog===p){ S.skip++; return; } S.prog=p; S.made++; o.useProgram(p); };
    g.bindVertexArray=v=>{ v=v||null; if(S.vao===v){ S.skip++; return; } S.vao=v; S.made++; o.bindVertexArray(v); };
    g.bindFramebuffer=(t,f)=>{ f=f||null; const d=t!==g.READ_FRAMEBUFFER, r=t!==g.DRAW_FRAMEBUFFER;
      if((!d||S.fb.d===f)&&(!r||S.fb.r===f)){ S.skip++; return; } if(d) S.fb.d=f; if(r) S.fb.r=f; S.made++; o.bindFramebuffer(t,f); };
    g.activeTexture=u=>{ if(S.unit===u){ S.skip++; return; } S.unit=u; S.made++; o.activeTexture(u); };
    g.bindTexture=(t,x)=>{ x=x||null; if(S.unit===undefined){ S.made++; return o.bindTexture(t,x); } const m=S.tex[S.unit]||(S.tex[S.unit]={}); if(m[t]===x){ S.skip++; return; } m[t]=x; S.made++; o.bindTexture(t,x); };
    g.deleteTexture=x=>{ for(const u in S.tex){ const m=S.tex[u]; for(const t in m) if(m[t]===x) m[t]=null; } o.deleteTexture(x); };
    g.deleteFramebuffer=f=>{ if(S.fb.d===f) S.fb.d=null; if(S.fb.r===f) S.fb.r=null; o.deleteFramebuffer(f); };
    g.deleteVertexArray=v=>{ if(S.vao===v) S.vao=null; o.deleteVertexArray(v); };
    g.deleteProgram=p=>{ S.locs.delete(p); o.deleteProgram(p); };   /* a deleted program that is current stays in use until another is chosen: the cache keeps it */
    g.linkProgram=p=>{ S.locs.delete(p); o.linkProgram(p); };       /* relinking resets the program's uniforms: its locations are looked up again, with empty caches */
    g.getUniformLocation=(p,n)=>{ let m=S.locs.get(p); if(!m) S.locs.set(p,m=new Map()); if(m.has(n)) return m.get(n); const l=o.getUniformLocation(p,n); m.set(n,l); if(l){ S.lp.set(l,p); let q=S.pl.get(p); if(!q) S.pl.set(p,q=[]); q.push(l); } return l; };
    const forget=()=>{ const q=S.prog&&S.pl.get(S.prog); if(q) for(const l of q) S.uv.delete(l); };   /* a location the cache never saw (looked up before it was on) sets a uniform of the current program: forget that program's values */
    /* uniforms: the value set on a location is kept; the same value again is dropped. Only when the location's program is the current one (otherwise the call is a GL error and changes nothing) */
    const uni=(k,vec)=>function(l,...a){ if(!l||S.lp.get(l)!==S.prog){ if(l&&!S.lp.has(l)) forget(); S.made++; return o[k](l,...a); }
      let v; if(vec){ if(a.length!==1) { S.uv.delete(l); S.made++; return o[k](l,...a); } v=a[0]; if(!v||v.length>64){ S.uv.delete(l); S.made++; return o[k](l,...a); } } else v=a;
      const c=S.uv.get(l); if(c&&same(c,v)){ S.skip++; return; } S.uv.set(l,Array.from(v)); S.made++; return o[k](l,...a); };
    for(const k of ['uniform1f','uniform1i','uniform1ui','uniform2f','uniform3f','uniform4f','uniform2i','uniform3i','uniform4i']) g[k]=uni(k,false);
    for(const k of ['uniform1fv','uniform2fv','uniform3fv','uniform4fv','uniform1iv','uniform2iv','uniform3iv','uniform4iv']) g[k]=uni(k,true);
    /* matrices: the transpose flag sits between the location and the data, so they get their own small wrapper */
    for(const k of ['uniformMatrix3fv','uniformMatrix4fv']) g[k]=(l,tr,v,...x)=>{ if(tr||x.length||!l||!v||v.length>64||S.lp.get(l)!==S.prog){ if(l){ S.uv.delete(l); if(!S.lp.has(l)) forget(); } S.made++; return o[k](l,tr,v,...x); }
      const c=S.uv.get(l); if(c&&same(c,v)){ S.skip++; return; } S.uv.set(l,Array.from(v)); S.made++; return o[k](l,tr,v); };
    if(g.canvas&&!this._lost){ this._lost=1; g.canvas.addEventListener('webglcontextrestored',()=>{ if(this.orig){ this.reset(); } }); } }
}

/* =====================================================================
   Predator Engine · lighting · light manager (lighting/pe_lights.js): class LightManager (LightMgr). Every light that is not the sun, the moon or the flashlight.
   Systems make lights here and never touch a shader:
     const h=LightMgr.add({p:[x,y,z], c:[r,g,b], r:12})        a point light that stays until h.remove(); h.set({p:...}) moves or changes it
     LightMgr.add({type:'spot', p, d:[dx,dy,dz], cone:.9, c, r})   a spot light (cone = cos of the half angle)
     LightMgr.put('vehicles',[{...},{...}])                       lights that one system hands over again every frame (headlights)
   Each light also has:  mode 'auto' (default) | 'deferred' | 'forward'     sprite: glow size in metres (0 = none; default .25 for lamps)
   How a light is drawn (the hybrid):
     forward:  the GE_LAMP_MAX lights that matter most to the view go to every lit surface through the shared uniforms (geSpot() adds them; GE_LAMP_GLSL in
               core/core.js). Best for a few strong lights (headlights): exact on every surface, in reflections, under water.
     deferred: lights drawn as screen passes over the scene buffer, each paying only for the pixels it reaches — for many small lights. Until the deferred pass is
               in (next step on the checklist), 'deferred' and 'auto' lights share the forward slots, the strongest first.
     sprite:   every light can draw a small glow where it is. The glow is drawn into the scene before the water, so the water's reflections and refraction show
               it even for lights too many or too far to light the surfaces — the cheap way for thousands of lights to show in reflections.
   Lights given now: the car's headlights (vehicles), the buoys' blinking lamps (props), the effect object when its effect gives light (fire flickers; setting orbLight). Test: command "lights.test 40" scatters 40 coloured lamps round the camera,
   "lights.test 0" takes them away. Settings: lamps, lampPower, lampSprites. Command: lights.
   ===================================================================== */
const GEL_SPR_VS=`#version 300 es
  precision highp float; uniform mat4 uVP; uniform vec3 uCR,uCU; layout(location=0) in vec4 aP; layout(location=1) in vec4 aC; ${GE_BEND} out vec2 vQ; out vec3 vC; out vec3 vW;
  void main(){ int v=gl_VertexID; vec2 q=vec2(v==1||v==4||v==5?1.:-1.,v==2||v==3||v==5?1.:-1.); vQ=q; vC=aC.rgb; vec3 w=aP.xyz+(uCR*q.x+uCU*q.y)*aP.w; vW=w; gl_Position=uVP*vec4(geBend(w),1.); }`;
const GEL_SPR_FS=()=>GE_HEAD+`in vec2 vQ; in vec3 vC; in vec3 vW; layout(location=0) out vec4 o0; ${GE_COMMON}
  void main(){ float r2=dot(vQ,vQ); if(r2>1.) discard; float k=exp(-r2*5.)+.25*exp(-r2*1.6); float dist=length(vW-uEye); o0=vec4(vC*k*uExp*exp(-uFog*dist),1.); }`;
class LightManager extends PESystem { static key='lights'; static needs=[];
  constructor(){ super('lighting.lights',{label:'Light manager: point and spot lights, glows',file:'lighting/pe_lights.js',groups:['Light shafts and spot lights'],isOn:P=>P.lamps!==false});
    this.by=new Map(); this.kept=new Set(); this.arr=new Float32Array(GE_LAMP_MAX*12); this.n=0; this.cand=0; this.sprN=0; this.spr=null; this.prog=null; this.failed=''; this.test=[]; }
  init(R){ this.R=R; const S=this; Predator.uniforms(this.name,2,X=>this.u(R.engine,X.P)); Predator.flag(this.name,U=>U.uLampN&&U.uLampN.i>0?'':'NOLAMP');
    Predator.step('lighting.lights','lights from the car and the buoys',function(dt,t,P){ S.gather(this,P); },108);
    Object.assign(GameEngine,{ passLightSprites(X){ S.drawSprites(this,X); } });
    Predator.pass({fn:'passLightSprites',sys:'lighting.lights',label:'light glows',reads:'P g geoOn',makes:'',at:106});
    R.commands.on('lights',()=>this.report(),'the lights this frame: how many, which way drawn');
    R.commands.on('lights.test',n=>this.testLights(+n||0),'lights.test <n>: scatter n coloured lamps round the camera (0 = take them away)');
    GE.lights=()=>this.report(); }
  add(def){ const L={type:'point',mode:'auto',sprite:.25,...def}, M=this; this.kept.add(L); return {light:L,set(o){ Object.assign(L,o); return this; },remove(){ M.kept.delete(L); }}; }
  put(owner,list){ if(list&&list.length) this.by.set(owner,list); else this.by.delete(owner); }
  testLights(n){ for(const h of this.test) h.remove(); this.test=[]; const G=this.R.engine, e=G.eye||[0,0,0];
    for(let i=0;i<n;i++){ const a=i*2.39996, r=6+Math.sqrt(i)*7, x=e[0]+Math.cos(a)*r, z=e[2]+Math.sin(a)*r, h=G.hAt?G.hAt(x,z):0, hue=(i*.137)%1, c=[0,1,2].map(j=>.5+.5*Math.cos(6.2832*(hue+j/3)));
      this.test.push(this.add({p:[x,Math.max(h,G.baseWater?0:-1e9)+1.2,z],c:c.map(v=>v*40),r:10,sprite:.6})); }
    return {made:n}; }
  /* the lights the systems here give each frame (a system can also call put() or add() itself) */
  gather(G,P){ const dark=Math.max(0,Math.min(1,(.18-(G.sunEl??1))/.22)), k=P.lampPower??1, t=G.time||0;
    const V=this.R.vehicles, C=V&&V.sim, car=V&&V.car;
    if(C&&car&&C.f&&V.isOn(P)){ const f=C.f,u=C.u,l=C.l, base=[0,1,2].map(i=>C.pos[i]+f[i]*2.1+u[i]*.75), d=[0,1,2].map(i=>f[i]-u[i]*.08), pw=520*k*(.15+.85*dark);
      this.put('vehicles',[-1,1].map(s=>({type:'spot',mode:'forward',p:[0,1,2].map(i=>base[i]+l[i]*.72*s),c:[pw,pw*.95,pw*.82],r:45,d,cone:Math.cos(.42),sprite:.18}))); } else this.put('vehicles',null);
    const O=G.orb, ofx=P.orbFx; if(O&&O.c&&ofx&&ofx!==GE_ORBFX_OFF&&P.orbLight!==false&&P.onEffect!==false){ const E=GE_ORBFX.find(e=>e.name===ofx), fiery=/fire|flame|lava|ember|plasma|torch|burn|inferno|magma|sun|spark|lightning|electric|arc/i.test(ofx);
      if(E&&(E.blend==='add'||fiery)){ const c=hex2lin(P.orbColA||'#ffb070'), fl=fiery?.78+.22*Math.sin(t*17.3)*Math.sin(t*7.1+1.3)+.08*Math.sin(t*31.7):1, s=O.s||1, pw=40*s*(P.orbGlow??1)*fl*k*(.3+.7*dark);
        this.put('effects',[{p:O.c,c:[c[0]*pw,c[1]*pw,c[2]*pw],r:s*9+6,sprite:0}]); } else this.put('effects',null); } else this.put('effects',null);
    const pr=this.R.props, st=pr&&pr.st;
    if(st&&st.buoys&&st.buoys.length&&G.baseWater&&dark>0&&t%4<.35) this.put('props',st.buoys.map(b=>({p:[b[0],3.4,b[1]],c:[22*k*dark,20*k*dark,15*k*dark],r:14,sprite:.22}))); else this.put('props',null); }
  each(f){ for(const L of this.by.values()) for(const l of L) f(l); for(const l of this.kept) f(l); }
  /* the shared uniforms for this frame: the GE_LAMP_MAX lights that matter most to the camera (forward first, then the strongest of the rest) */
  u(G,P){ if(P.lamps===false) return {uLampN:{i:0}}; const e=G.eye||[0,0,0], all=[];
    const hyb=typeof Deferred!=='undefined'&&Deferred.active;
    this.each(l=>{ if(hyb&&l.mode!=='forward') return; const dx=l.p[0]-e[0], dy=l.p[1]-e[1], dz=l.p[2]-e[2], dd=dx*dx+dy*dy+dz*dz, far=l.r+250; if(dd>far*far) return; all.push([(l.mode==='forward'?1e9:0)+(l.c[0]+l.c[1]+l.c[2])/(dd+l.r*l.r),l]); });
    this.cand=all.length; if(!all.length){ this.n=0; return {uLampN:{i:0}}; }
    all.sort((a,b)=>b[0]-a[0]); const n=this.n=Math.min(GE_LAMP_MAX,all.length), A=this.arr; A.fill(0);
    for(let i=0;i<n;i++){ const l=all[i][1], o=i*12; A[o]=l.p[0]; A[o+1]=l.p[1]; A[o+2]=l.p[2]; A[o+3]=l.r; A[o+4]=l.c[0]; A[o+5]=l.c[1]; A[o+6]=l.c[2];
      if(l.type==='spot'&&l.d){ const m=Math.hypot(l.d[0],l.d[1],l.d[2])||1; A[o+8]=l.d[0]/m; A[o+9]=l.d[1]/m; A[o+10]=l.d[2]/m; A[o+11]=l.cone??.9; } else A[o+11]=-2; }
    return {uLamp:{v4:A},uLampN:{i:n}}; }
  /* every light's glow, one instanced draw, added into the scene before the water (so reflections show it); the scene's distance channel is left as it is */
  drawSprites(G,X){ const {P,g,geoOn,VP,U}=X; this.sprN=0; if(!geoOn||!g||P.lamps===false||P.lampSprites===false) return; const L=[]; this.each(l=>{ if(l.sprite>0) L.push(l); }); if(!L.length) return;
    if(!this.prog&&!this.failed){ try{ this.prog=geProgram(GEL_SPR_FS(),GEL_SPR_VS); }catch(e){ this.failed=String(e&&e.message||e).slice(0,500); if(typeof PELog!=='undefined') PELog.add('light glow shader',this.failed); } }
    if(!this.prog) return;
    if(!this.spr){ const vao=gl.createVertexArray(), b=gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER,b);
      for(const [i,o] of [[0,0],[1,16]]){ gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i,4,gl.FLOAT,false,32,o); gl.vertexAttribDivisor(i,1); } gl.bindVertexArray(null); this.spr={vao,b,cap:0,data:null}; }
    const S=this.spr, n=L.length; if(n>S.cap){ S.cap=Math.max(64,n*2); S.data=new Float32Array(S.cap*8); }
    const D=S.data, sk=P.lampSprites===undefined?1:+P.lampSprites||1; for(let i=0;i<n;i++){ const l=L[i], o=i*8, m=Math.max(l.c[0],l.c[1],l.c[2],1e-3), br=Math.min(4,Math.sqrt(m)*.12);
      D[o]=l.p[0]; D[o+1]=l.p[1]; D[o+2]=l.p[2]; D[o+3]=l.sprite*sk; D[o+4]=l.c[0]/m*br; D[o+5]=l.c[1]/m*br; D[o+6]=l.c[2]/m*br; D[o+7]=1; }
    gl.bindBuffer(gl.ARRAY_BUFFER,S.b); gl.bufferData(gl.ARRAY_BUFFER,D.subarray(0,n*8),gl.DYNAMIC_DRAW);
    target(g); gl.enable(gl.DEPTH_TEST); gl.depthMask(false); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE); gl.colorMask(true,true,true,false);
    geUse(this.prog,{...U,uVP:VP}); gl.bindVertexArray(S.vao); gl.drawArraysInstanced(gl.TRIANGLES,0,6,n);
    gl.colorMask(true,true,true,true); gl.disable(gl.BLEND); gl.depthMask(true); gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(quadVAO); this.sprN=n; }
  report(){ let kept=0; this.each(()=>kept++); return {owners:[...this.by.keys()],kept:this.kept.size,lights:kept,forward:this.n,candidates:this.cand,glows:this.sprN,deferred:typeof Deferred!=='undefined'?Deferred.report():null}; }
}

/* =====================================================================
   Predator Engine · lighting · street lamps along the roads (lighting/street_lamps.js): class StreetLamps (Lamps). v144.
   A light defined by its model: each lamp post knows its own light (colour, reach, height), so placing the post places the light. Posts stand along the
   asphalt roads every streetLampSpace metres, on alternate sides, facing the road. At dusk they switch on one by one (each has its own threshold), with a
   short warm-up; by day they are dark. Only the lamps nearest the camera give light (the light manager, lighting/pe_lights.js, decides forward or deferred
   and adds their glows to the reflections); every post is drawn.
   The posts are one instanced draw of three boxes (pole, arm, head) built in the vertex shader from gl_VertexID, written into the deferred layers like the
   rest of the solid world. Settings: streetLamps, streetLampSpace, streetLampPower. Debug box: the light shafts and spot lights box does not touch them;
   the Rocks and props box does.
   ===================================================================== */
const GESL_VS=`#version 300 es
  precision highp float; precision highp int; uniform mat4 uVP; layout(location=0) in vec4 aP; layout(location=1) in vec4 aD; ${GE_BEND}
  out vec3 vP; out vec3 vN; out float vE;
  const vec3 C[8]=vec3[8](vec3(-1,-1,-1),vec3(1,-1,-1),vec3(1,1,-1),vec3(-1,1,-1),vec3(-1,-1,1),vec3(1,-1,1),vec3(1,1,1),vec3(-1,1,1));
  const int I[36]=int[36](0,2,1,0,3,2, 4,5,6,4,6,7, 0,1,5,0,5,4, 3,7,6,3,6,2, 0,4,7,0,7,3, 1,2,6,1,6,5);
  const vec3 N[6]=vec3[6](vec3(0,0,-1),vec3(0,0,1),vec3(0,-1,0),vec3(0,1,0),vec3(-1,0,0),vec3(1,0,0));
  void main(){ int b=gl_VertexID/36, k=gl_VertexID-b*36; vec3 c, h;
    if(b==0){ c=vec3(0.,2.5,0.); h=vec3(.07,2.5,.07); } else if(b==1){ c=vec3(.75,4.95,0.); h=vec3(.75,.045,.045); } else { c=vec3(1.4,4.86,0.); h=vec3(.3,.08,.15); }
    vec3 l=c+C[I[k]]*h, n=N[k/6], d=vec3(aD.x,0.,aD.y), s=vec3(-aD.y,0.,aD.x);
    vec3 w=aP.xyz+d*l.x+vec3(0.,l.y,0.)+s*l.z; vP=w; vN=d*n.x+vec3(0.,n.y,0.)+s*n.z; vE=b==2&&n.y<-.5?aP.w:0.;   /* the head's underside is the bulb */
    gl_Position=uVP*vec4(geBend(w),1.); }`;
const GESL_FS=()=>GE_HEAD+`in vec3 vP; in vec3 vN; in float vE; layout(location=0) out vec4 o0; ${GE_COMMON} uniform vec3 uLampC;
  void main(){ float dist=length(vP-uEye); vec3 V=(vP-uEye)/dist, n=normalize(vN); int ci; float sh=geShadow(vP,n,ci), nl=max(dot(n,uSunL),0.);
    vec3 alb=vec3(.06,.065,.07); vec3 H=normalize(uSunL-V); vec3 c=alb*(uSunC*nl*sh+mix(uAmbG,uAmbS,n.y*.5+.5))+uSunC*pow(max(dot(n,H),0.),60.)*.15*sh+uLampC*vE;
    geGB(n,alb); o0=vec4(geFog(c*uExp,V,dist),min(dist,4.9e4)); }`;
class StreetLamps extends PESystem { static key='streetLamps'; static needs=['lights'];
  constructor(){ super('lighting.streetLamps',{label:'Street lamps along the roads (switch on at dusk)',file:'lighting/street_lamps.js',groups:['Light shafts and spot lights'],isOn:P=>P.streetLamps!==false});
    this.list=[]; this.sig=''; this.vb=null; this.vao=null; this.n=0; this.prog=null; this.failed=''; this.data=null; }
  init(R){ this.R=R; const S=this;
    Predator.step('lighting.streetLamps','street lamps: place along the roads, switch on at dusk',function(dt,t,P){ S.update(this,P,dt); },107);
    Object.assign(GameEngine,{ passStreetLamps(X){ S.draw(this,X); } });
    Predator.pass({fn:'passStreetLamps',sys:'lighting.streetLamps',label:'street lamps',reads:'P g geoOn VP U',makes:'',at:100.6});
    R.commands.on('streetLamps',()=>({posts:this.list.length,lit:this.list.filter(l=>l.on>.5).length}),'how many street lamps stand and how many are lit'); }
  /* posts every `space` metres along each asphalt road and paved path (types 0 and 2), alternate sides, facing the road */
  place(G,P){ const out=[], sp=Math.max(12,P.streetLampSpace??35); let side=1, i=0;
    for(const r of G.roads||[]){ if(r.type!==0&&r.type!==2) continue;   /* asphalt roads and paved paths */ const p=r.pts, n=r.n, off=r.w/2+1.1; let acc=sp*.5;
      for(let k=1;k<n;k++){ const ax=p[k*3-3], az=p[k*3-2], bx=p[k*3], bz=p[k*3+1], L=Math.hypot(bx-ax,bz-az); if(L<1e-3) continue; const tx=(bx-ax)/L, tz=(bz-az)/L;
        while(acc<=L){ const x=ax+tx*acc+(-tz)*off*side, z=az+tz*acc+tx*off*side, h=G.hAt(x,z);
          if(!(G.baseWater&&h<.4)) out.push({p:[x,h-.05,z],d:[tz*side,-tx*side],th:.02+.1*((Math.sin(++i*12.9898)*43758.5453)%1+1)%1,on:0});   /* d points from the post over the road */
          side=-side; acc+=sp; }
        acc-=L; } }
    return out; }
  update(G,P,dt){ const on=P.streetLamps!==false&&P.onProps!==false&&!!G.roads;
    if(!on){ if(this.list.length){ this.list=[]; this.n=0; } this.R.lights.put('streetLamps',null); return; }
    const sig=(G.roads.length)+'|'+G.roads.map(r=>r.n+':'+r.type+':'+(r.pts[0]|0)).join(',')+'|'+(P.streetLampSpace??35)+'|'+(G.hAt(0,0)|0);
    if(sig!==this.sig){ this.sig=sig; this.list=this.place(G,P); this.upload(); }
    const el=G.sunEl??1, k=Math.min(1,(dt||.016)*1.5); for(const l of this.list) l.on+=((el<l.th?1:0)-l.on)*k;
    /* the nearest lit lamps give light */
    const e=G.eye||[0,0,0], pw=(P.streetLampPower??1)*(P.lampPower??1)*70, lit=[];
    for(const l of this.list){ if(l.on<.02) continue; const d=Math.hypot(l.p[0]-e[0],l.p[2]-e[2]); if(d<260) lit.push([d,l]); }
    lit.sort((a,b)=>a[0]-b[0]);
    this.R.lights.put('streetLamps',lit.slice(0,16).map(([,l])=>({type:'point',mode:'auto',p:[l.p[0]+l.d[0]*1.4,l.p[1]+4.6,l.p[2]+l.d[1]*1.4],c:[pw*l.on,pw*.78*l.on,pw*.5*l.on],r:20,sprite:.4})));
    if(this.data){ for(let i=0;i<this.list.length;i++) this.data[i*8+3]=this.list[i].on; gl.bindBuffer(gl.ARRAY_BUFFER,this.vb); gl.bufferSubData(gl.ARRAY_BUFFER,0,this.data); } }
  upload(){ const n=this.list.length; this.n=n; if(!n) return; const D=this.data=new Float32Array(n*8);
    this.list.forEach((l,i)=>D.set([l.p[0],l.p[1],l.p[2],l.on,l.d[0],l.d[1],0,0],i*8));
    if(!this.vao){ this.vao=gl.createVertexArray(); this.vb=gl.createBuffer(); }
    gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER,this.vb); gl.bufferData(gl.ARRAY_BUFFER,D,gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,4,gl.FLOAT,false,32,0); gl.vertexAttribDivisor(0,1);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1,4,gl.FLOAT,false,32,16); gl.vertexAttribDivisor(1,1); gl.bindVertexArray(null); }
  draw(G,X){ const {P,g,geoOn,VP,U}=X; if(!this.n||!geoOn||!g||P.streetLamps===false||P.onProps===false) return;
    if(!this.prog&&!this.failed){ try{ this.prog=geProgram(GESL_FS(),GESL_VS); }catch(e){ this.failed=String(e&&e.message||e).slice(0,500); if(typeof PELog!=='undefined') PELog.add('street lamp shader',this.failed); } }
    if(!this.prog) return; const pw=(P.streetLampPower??1)*6;
    target(g); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
    geUse(this.prog,{...U,uVP:VP,uLampC:[pw,pw*.8,pw*.52]}); gl.bindVertexArray(this.vao); gl.drawArraysInstanced(gl.TRIANGLES,0,108,this.n);
    gl.bindVertexArray(quadVAO); if(G.pm) G.pm('street lamps'); }
}

/* =====================================================================
   Predator Engine · lighting · deferred lights (lighting/pe_deferred.js): class DeferredLights (Deferred). The deferred half of the hybrid renderer.
   When it is on, the scene buffer gets two more layers: the surface normal (octahedral, 8 bits a side) and the surface colour (albedo), written by the lit
   surfaces (terrain, roads, plants, placed objects, the player) through geGB() in the shared lighting code, only while the solid world is drawn (passes 99.5 to
   102.5; every other pass writes the colour layer alone). After the solid world, each deferred light is drawn as a small screen rectangle over just the pixels
   its sphere can reach: the pixel's position comes back from the scene's distance channel, its normal and colour from the two layers, and the light is added
   into a light buffer; one full-screen add puts the light buffer into the scene, before the glows and the water, so reflections and refraction show it.
   Cost: per light, only the pixels inside its sphere on screen. Hundreds of small lights cost about what one full-screen pass costs.
   Which lights: every light whose mode is not 'forward' (LightMgr; 'auto' is the default). 'forward' lights (the car's headlights) keep the forward slots.
   On: setting lightPath — Auto (on for the High tier and up: the phone tiers stay forward), Forward only, Hybrid. Command: deferred.
   ===================================================================== */
const GED_VS=`#version 300 es
  precision highp float; layout(location=0) in vec4 aR; layout(location=1) in vec4 aL0; layout(location=2) in vec4 aL1; layout(location=3) in vec4 aL2; flat out vec4 vL0; flat out vec4 vL1; flat out vec4 vL2;
  void main(){ int v=gl_VertexID; vec2 q=vec2(v==1||v==4||v==5?1.:0.,v==2||v==3||v==5?1.:0.); vL0=aL0; vL1=aL1; vL2=aL2; gl_Position=vec4(mix(aR.xy,aR.zw,q),0.,1.); }`;
const GED_FS=()=>GE_HEAD+`flat in vec4 vL0; flat in vec4 vL1; flat in vec4 vL2; layout(location=0) out vec4 o0; ${GE_COMMON} uniform sampler2D uGC,uGN,uGA;
  void main(){ ivec2 px=ivec2(gl_FragCoord.xy); float dist=texelFetch(uGC,px,0).a; if(dist>4.8e4) discard; vec4 nn=texelFetch(uGN,px,0); if(nn.a<.5) discard;
    vec2 sp=gl_FragCoord.xy/vec2(textureSize(uGC,0))*2.-1.; vec3 rd=normalize(uCamF*uZoom+uCR*sp.x*uAspect+uCU*sp.y), p=uEye+rd*dist, d=vL0.xyz-p; float dd=dot(d,d); if(dd>vL0.w*vL0.w) discard;
    vec3 n=geOctD(nn.xy), alb=texelFetch(uGA,px,0).rgb; alb*=alb; float dl=sqrt(dd); vec3 L=d/dl; float nl=max(dot(n,L),0.); if(nl<=0.) discard;
    float k=vL2.w<-1.5?1.:smoothstep(vL2.w,vL2.w+(1.-vL2.w)*.35,dot(-L,vL2.xyz)), fall=1.-smoothstep(vL0.w*.6,vL0.w,dl);
    float ro=nn.b; vec3 H=normalize(L-rd); float spc=pow(max(dot(n,H),0.),mix(6.,240.,1.-ro))*(1.-ro)*(1.-ro)*(.25+.75*(1.-ro))*2.;   /* a highlight: sharp on smooth things (wet sand, the car), none on rough ground */
    o0=vec4((alb*nl+spc*nl)*vL1.rgb*k*fall/(dd+.3)*uExp*exp(-uFog*dist),1.); }`;
const GED_CMP=GE_HEAD+`in vec2 vUv; layout(location=0) out vec4 o0; uniform sampler2D uL; void main(){ o0=vec4(texture(uL,vUv).rgb,0.); }`;
class DeferredLights extends PESystem { static key='deferred'; static needs=['lights','tiers'];
  constructor(){ super('lighting.deferred',{label:'Deferred lights: normal and colour layers, lights drawn over the pixels they reach',file:'lighting/pe_deferred.js',groups:['Light shafts and spot lights'],isOn:P=>P.lightPath!==GE_LIGHTPATH[1]});
    this.active=false; this.L=null; this.vao=null; this.buf=null; this.cap=0; this.data=null; this.n=0; this.px=0; this.prog=null; this.cmp=null; this.failed=''; }
  want(P){ const m=P.lightPath||GE_LIGHTPATH[0]; if(m===GE_LIGHTPATH[1]) return false; if(m===GE_LIGHTPATH[2]) return true; const t=this.R&&this.R.tiers&&this.R.tiers.now; return /High|Super/.test(t||''); }
  init(R){ this.R=R; const D=this, G=R.engine; Predator.flag(this.name,()=>this.active?'GBUF':'');
    Predator.step('lighting.deferred','deferred lights on or off (rebuilds the scene buffer with its layers)',function(dt,t,P){ const w=D.want(P); if(w!==D.active){ D.active=w; this.ow=0; } },9);
    Object.assign(GameEngine,{ passGBClear(X){ D.clear(X); }, passGBOn(X){ D.layers(X.g,true); }, passGBOff(X){ D.layers(X.g,false); }, passDeferred(X){ D.draw(this,X); } });
    Predator.pass({fn:'passGBClear',sys:'lighting.deferred',label:'deferred: clear the normal and colour layers',reads:'g',makes:'',at:85});
    Predator.pass({fn:'passGBOn',sys:'lighting.deferred',label:'deferred: solid world writes its layers',reads:'g',makes:'',at:99.5});
    Predator.pass({fn:'passGBOff',sys:'lighting.deferred',label:'deferred: colour layer only',reads:'g',makes:'',at:102.5});
    Predator.pass({fn:'passDeferred',sys:'lighting.deferred',label:'deferred lights',reads:'P g',makes:'',at:104});
    R.commands.on('deferred',()=>this.report(),'deferred lights: on, how many drawn'); GE.deferred=()=>this.report(); }
  /* the scene buffer's layers: [colour+distance] or [colour+distance, normal, albedo] (core/render.js asks here when it builds the buffer) */
  formats(){ return this.active?[{internal:gl.RGBA8,type:gl.UNSIGNED_BYTE},{internal:gl.RGBA8,type:gl.UNSIGNED_BYTE}].map(f=>({fmt:f,filter:gl.NEAREST})):[]; }
  has(g){ return this.active&&g&&g.T&&g.T.length>=3; }
  clear(X){ const g=X.g; if(!this.has(g)) return; gl.bindFramebuffer(gl.FRAMEBUFFER,g.fb); gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1,gl.COLOR_ATTACHMENT2]);
    const z=new Float32Array(4); gl.clearBufferfv(gl.COLOR,1,z); gl.clearBufferfv(gl.COLOR,2,z); gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.NONE,gl.NONE]); }
  layers(g,on){ if(!this.has(g)) return; gl.bindFramebuffer(gl.FRAMEBUFFER,g.fb); gl.drawBuffers(on?[gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1,gl.COLOR_ATTACHMENT2]:[gl.COLOR_ATTACHMENT0,gl.NONE,gl.NONE]); }
  /* each light's screen rectangle: the eight corners of the cube round its sphere, projected; a light round the camera covers the whole screen */
  rect(VP,l,out,o){ let x0=1,y0=1,x1=-1,y1=-1; const r=l.r; for(let i=0;i<8;i++){ const x=l.p[0]+(i&1?r:-r), y=l.p[1]+(i&2?r:-r), z=l.p[2]+(i&4?r:-r);
      const cx=VP[0]*x+VP[4]*y+VP[8]*z+VP[12], cy=VP[1]*x+VP[5]*y+VP[9]*z+VP[13], cw=VP[3]*x+VP[7]*y+VP[11]*z+VP[15]; if(cw<=.05){ x0=y0=-1; x1=y1=1; break; }
      const nx=cx/cw, ny=cy/cw; if(nx<x0) x0=nx; if(nx>x1) x1=nx; if(ny<y0) y0=ny; if(ny>y1) y1=ny; }
    x0=Math.max(-1,x0); y0=Math.max(-1,y0); x1=Math.min(1,x1); y1=Math.min(1,y1); if(x1<=x0||y1<=y0) return false; out[o]=x0; out[o+1]=y0; out[o+2]=x1; out[o+3]=y1; return (x1-x0)*(y1-y0)*.25; }
  draw(G,X){ const {P,g,VP,U,geoOn}=X; this.n=0; this.px=0; if(!this.has(g)||!geoOn) return; const M=this.R.lights, L=[]; M.each(l=>{ if(l.mode!=='forward') L.push(l); }); if(!L.length) return;
    if(!this.prog&&!this.failed){ try{ this.prog=geProgram(GED_FS(),GED_VS); this.cmp=geProgram(GED_CMP); }catch(e){ this.failed=String(e&&e.message||e).slice(0,500); if(typeof PELog!=='undefined') PELog.add('deferred light shader',this.failed); } }
    if(!this.prog) return;
    if(!this.vao){ this.vao=gl.createVertexArray(); this.buf=gl.createBuffer(); gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER,this.buf);
      for(let i=0;i<4;i++){ gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i,4,gl.FLOAT,false,64,i*16); gl.vertexAttribDivisor(i,1); } gl.bindVertexArray(null); }
    if(L.length>this.cap){ this.cap=Math.max(64,L.length*2); this.data=new Float32Array(this.cap*16); }
    const A=this.data, k=P.lampPower??1; let n=0, area=0;
    for(const l of L){ const o=n*16, a=this.rect(VP,l,A,o); if(a===false) continue; area+=a; A[o+4]=l.p[0]; A[o+5]=l.p[1]; A[o+6]=l.p[2]; A[o+7]=l.r; A[o+8]=l.c[0]*k; A[o+9]=l.c[1]*k; A[o+10]=l.c[2]*k; A[o+11]=1;
      if(l.type==='spot'&&l.d){ const m=Math.hypot(l.d[0],l.d[1],l.d[2])||1; A[o+12]=l.d[0]/m; A[o+13]=l.d[1]/m; A[o+14]=l.d[2]/m; A[o+15]=l.cone??.9; } else { A[o+12]=A[o+13]=A[o+14]=0; A[o+15]=-2; } n++; }
    if(!n) return; this.n=n; this.px=area;
    const w=g.w, h=g.h; if(!this.L||this.L.w!==w||this.L.h!==h){ if(this.L) this.L.dispose(); this.L=fbo(w,h,{fmt:HALF,filter:gl.NEAREST}); this.L.w=w; this.L.h=h; }
    gl.bindBuffer(gl.ARRAY_BUFFER,this.buf); gl.bufferData(gl.ARRAY_BUFFER,A.subarray(0,n*16),gl.DYNAMIC_DRAW);
    target(this.L); gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT); gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE);
    geUse(this.prog,{...U,uGC:{tex:g.T[0].tex},uGN:{tex:g.T[1].tex},uGA:{tex:g.T[2].tex}}); gl.bindVertexArray(this.vao); gl.drawArraysInstanced(gl.TRIANGLES,0,6,n);
    target(g); this.layers(g,false); gl.colorMask(true,true,true,false); geUse(this.cmp,{uL:{tex:this.L.tex}}); gl.bindVertexArray(quadVAO); gl.drawArrays(gl.TRIANGLES,0,3);
    gl.colorMask(true,true,true,true); gl.disable(gl.BLEND); gl.depthMask(true); if(G.pm) G.pm('deferred lights'); }
  report(){ return {on:this.active,path:this.active?'hybrid: deferred + forward':'forward only',deferredLights:this.n,screenCover:+this.px.toFixed(2),failed:this.failed||undefined}; }
}

/* =====================================================================
   Predator Engine · lighting · ambient occlusion (lighting/pe_ssao.js): class SsaoSystem (Ssao). Creases, roots, the foot of a rock and the gaps between
   trees get the soft darkening that light from the sky does not reach.
   Screen-space, from what the frame already has: the scene's distance channel gives each pixel's place (the view ray times the distance); the deferred normal
   layer gives its normal where it exists (High and up), otherwise the normal comes from the place's change across neighbouring pixels. Twelve samples on a
   spiral round each pixel, at half size, sized to a fixed radius in metres; then a depth-aware blur, and the scene is multiplied by it (before the glows and
   the water, so reflections and refraction carry it). The sky and far land (past 400 m) are left alone.
   On: setting ssao — Auto (High tier and up), On, Off; ssaoK (strength), ssaoR (radius in metres). Command: ssao. Cost: two half-size passes and one full one.
   ===================================================================== */
const GE_SSAO=['Auto (High tier and up)','On','Off'];
const GESAO_FS=()=>GE_HEAD+`in vec2 vUv; layout(location=0) out vec4 o0; ${GE_COMMON} uniform sampler2D uGC,uGN; uniform float uHasN,uR,uK,uCS; uniform vec2 uPx;
  vec2 uvAt(vec3 q,out float dq){ vec3 v=q-uEye; float z=max(dot(v,uCamF),1e-3); dq=length(v); return vec2(dot(v,uCR)/z*uZoom/uAspect,dot(v,uCU)/z*uZoom)*.5+.5; }
  vec3 posAt(vec2 uv,out float d){ d=textureLod(uGC,uv,0.).a; vec2 sp=uv*2.-1.; vec3 rd=normalize(uCamF*uZoom+uCR*sp.x*uAspect+uCU*sp.y); return uEye+rd*d; }
  void main(){ float d0; vec3 p=posAt(vUv,d0); if(d0>400.){ o0=vec4(1.,d0,0.,1.); return; }
    vec3 n; if(uHasN>.5){ vec4 nn=textureLod(uGN,vUv,0.); n=nn.a>.5?geOctD(nn.xy):normalize(cross(dFdx(p),dFdy(p))); } else n=normalize(cross(dFdx(p),dFdy(p)));
    if(dot(n,uEye-p)<0.) n=-n;
    float rad=uR/max(d0,.5)*uZoom*.5, ao=0., ang=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5)*6.2832;
    for(int i=0;i<12;i++){ float t=(float(i)+.5)/12.; float a=ang+float(i)*2.3999; vec2 o=vec2(cos(a),sin(a)*uAspect)*rad*t; float dq; vec3 q=posAt(vUv+o/vec2(uAspect,1.),dq); if(dq>4e4) continue;
      vec3 v=q-p; float vl=length(v)+1e-4; ao+=max(0.,dot(n,v/vl)-.2)*(1.-smoothstep(uR*.6,uR*1.8,vl)); }   /* how far each sample rises above the surface's own plane (a small angle allowance keeps flat ground clean) */
    ao=clamp(1.-uK*ao/12.*1.6,0.,1.);
    /* v145: contact shadows: a short march toward the sun through the depth the frame already has; anything just in front within a few centimetres to half a metre
       of thickness shades the pixel (the gaps the shadow maps are too coarse for: stones on the ground, roots, the foot of a post) */
    if(uCS>0.&&uSunL.y>.02&&d0<70.){ float cs=0., L=.25+d0*.012, j=fract(sin(dot(gl_FragCoord.xy,vec2(39.3468,11.1352)))*24634.6345);
      for(int i=0;i<8;i++){ float t=(float(i)+j)/8.*L; vec3 q=p+n*.04+uSunL*t; float dq; vec2 u=uvAt(q,dq); if(u.x<0.||u.y<0.||u.x>1.||u.y>1.) break;
        float ds=textureLod(uGC,u,0.).a, th=dq-ds; if(th>.05+d0*.004&&th<.5+d0*.01){ cs=1.-float(i)/10.; break; } }
      ao*=1.-uCS*cs*smoothstep(70.,40.,d0)*clamp(uSunL.y*4.,0.,1.); }
    o0=vec4(ao,d0,0.,1.); }`;
const GESAO_BLUR=GE_HEAD+`in vec2 vUv; layout(location=0) out vec4 o0; uniform sampler2D uA; uniform vec2 uDir;
  void main(){ vec2 c=texture(uA,vUv).rg; float s=c.r, w=1.; for(int i=1;i<=3;i++){ for(int k=-1;k<=1;k+=2){ vec2 q=texture(uA,vUv+uDir*float(i*k)).rg; float ww=exp(-abs(q.g-c.g)/max(c.g*.03,.05))*(1.-float(i)*.2); s+=q.r*ww; w+=ww; } } o0=vec4(s/w,c.g,0.,1.); }`;
const GESAO_APPLY=GE_HEAD+`in vec2 vUv; layout(location=0) out vec4 o0; uniform sampler2D uA; void main(){ float a=texture(uA,vUv).r; o0=vec4(vec3(a),1.); }`;
class SsaoSystem extends PESystem { static key='ssao'; static needs=['tiers'];
  constructor(){ super('lighting.ssao',{label:'Ambient occlusion (screen-space)',file:'lighting/pe_ssao.js',groups:['Shadows'],isOn:P=>P.ssao!==GE_SSAO[2]}); this.A=null; this.B=null; this.p=null; this.failed=''; this.on=false; }
  want(P){ const m=P.ssao||GE_SSAO[0]; if(m===GE_SSAO[2]) return false; if(m===GE_SSAO[1]) return true; return /High|Super/.test(this.R.tiers&&this.R.tiers.now||''); }
  init(R){ this.R=R; const S=this; Object.assign(GameEngine,{ passSsao(X){ S.draw(this,X); } });
    Predator.pass({fn:'passSsao',sys:'lighting.ssao',label:'ambient occlusion',reads:'P g geoOn U',makes:'',at:105.5});
    R.commands.on('ssao',()=>({on:this.on,size:this.A?[this.A.w,this.A.h]:null,failed:this.failed||undefined}),'ambient occlusion: on, size'); }
  draw(G,X){ const {P,g,U,geoOn}=X; this.on=false; if(!g||!geoOn||!this.want(P)) return;
    if(!this.p&&!this.failed){ try{ this.p={ao:geProgram(GESAO_FS()),blur:geProgram(GESAO_BLUR),apply:geProgram(GESAO_APPLY)}; }catch(e){ this.failed=String(e&&e.message||e).slice(0,400); if(typeof PELog!=='undefined') PELog.add('ssao shader',this.failed); } }
    if(!this.p) return; const w=Math.max(16,g.w>>1), h=Math.max(16,g.h>>1);
    if(!this.A||this.A.w!==w||this.A.h!==h){ for(const t of [this.A,this.B]) if(t) t.dispose(); this.A=fbo(w,h,{fmt:HALF,filter:gl.LINEAR}); this.B=fbo(w,h,{fmt:HALF,filter:gl.LINEAR}); this.A.w=this.B.w=w; this.A.h=this.B.h=h; }
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthMask(false); const hasN=g.T.length>=3?1:0;
    geUse(this.p.ao,{...U,uGC:{tex:g.T[0].tex},uGN:{tex:(hasN?g.T[1]:g.T[0]).tex},uHasN:hasN,uR:P.ssaoR??1.6,uK:P.ssaoK??1,uCS:P.contactShadows===false||P.onShadows===false?0:(P.contactK??.45),uPx:[1/w,1/h]}); target(this.A); gl.bindVertexArray(quadVAO); gl.drawArrays(gl.TRIANGLES,0,3);
    pass(this.p.blur,{uA:{tex:this.A.tex},uDir:[1/w,0]},this.B); pass(this.p.blur,{uA:{tex:this.B.tex},uDir:[0,1/h]},this.A);
    target(g); if(hasN) gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.NONE,gl.NONE]); gl.enable(gl.BLEND); gl.blendFunc(gl.ZERO,gl.SRC_COLOR); gl.colorMask(true,true,true,false); geUse(this.p.apply,{uA:{tex:this.A.tex}}); gl.bindVertexArray(quadVAO); gl.drawArrays(gl.TRIANGLES,0,3);
    gl.colorMask(true,true,true,true); gl.disable(gl.BLEND); gl.depthMask(true); this.on=true; if(G.pm) G.pm('ambient occlusion'); }
}

/* =====================================================================
   Predator Engine · renderer · frame timer (renderer/pe_frametime.js): class FrameTimer (FrameT). Says what holds the frame rate back on this device.
   Each frame it measures three times: the CPU time of the engine's frame (from the first step to the last pass: the JavaScript that updates the world and sends
   the GL calls), the GPU time of the engine's passes (a GPU timer around all of them, read a few frames later, where the browser has the timer extension), and
   the time between frames. Then it names the limit:
     GPU        the GPU time is near the frame time: fewer pixels or cheaper passes help (render scale, tier); a faster CPU will not
     CPU        the CPU time is near the frame time: fewer systems, objects or GL calls help; a faster graphics card will not
     refresh    both are well under the frame time and the frame time is the screen's refresh: the browser shows one frame per refresh (60 Hz = 16.7 ms), so a faster
                device cannot raise the frame rate; it can only take a higher tier at the same rate
     browser    both are well under the frame time but frames still come slower than the refresh: the time goes outside the engine (the page's post chain, the
                browser's compositor, or the browser giving the page only part of the device, as on a console)
   Shown on the HUD's second line with Debug on; command "frametime"; GE.frametime(). The pass profiler (GE.profile) gives the per-pass split when needed.
   ===================================================================== */
class FrameTimer extends PESystem { static key='frametime'; static needs=[];
  constructor(){ super('renderer.frametime',{label:'Frame timer: CPU, GPU, refresh — what limits the frame rate',file:'renderer/pe_frametime.js',groups:['Lens (engine)']});
    this.t0=0; this.last=0; this.cpu=0; this.gpu=0; this.dt=0; this.q=[]; this.open=null; this.ext=undefined; this.n=0; }
  init(R){ this.R=R; const F=this, G=R.engine;
    Predator.step('renderer.frametime','frame timer: start',function(){ F.start(this); },-1000);
    Object.assign(GameEngine,{ passFrameT0(){ F.gpuBegin(this); }, passFrameT1(){ F.end(this); } });
    Predator.pass({fn:'passFrameT0',sys:'renderer.frametime',label:'frame timer: GPU start',reads:'',makes:'',at:1});
    Predator.pass({fn:'passFrameT1',sys:'renderer.frametime',label:'frame timer: end',reads:'',makes:'',at:199});
    const h0=G.hud; G.hud=function(){ const s=h0.call(this); return (s?s+'\n':'')+F.line(); };
    R.commands.on('frametime',()=>this.report(),'CPU and GPU time per frame and what limits the frame rate'); GE.frametime=()=>this.report(); }
  start(G){ const now=performance.now(); if(this.last){ const d=now-this.last; if(d<250) this.dt+=(d-this.dt)*(this.n++<4?1:.1); } this.last=now; this.t0=now; }
  prof(G){ return !!(G.prof&&G.prof.on); }   /* the pass profiler times the passes itself; one GPU timer at a time */
  gpuBegin(G){ if(this.ext===undefined) this.ext=gl.getExtension('EXT_disjoint_timer_query_webgl2')||null; this.poll();
    if(!this.ext||this.open||this.prof(G)||this.q.length>4) return; const q=gl.createQuery(); gl.beginQuery(this.ext.TIME_ELAPSED_EXT,q); this.open=q; }
  end(G){ if(this.open){ gl.endQuery(this.ext.TIME_ELAPSED_EXT); this.q.push(this.open); this.open=null; }
    if(this.t0){ const c=performance.now()-this.t0; this.cpu+=(c-this.cpu)*(this.cpu?.1:1); } }
  poll(){ const E=this.ext; if(!E) return; if(gl.getParameter(E.GPU_DISJOINT_EXT)){ for(const q of this.q) gl.deleteQuery(q); this.q=[]; return; }
    while(this.q.length){ const q=this.q[0]; if(!gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE)) break; const ns=gl.getQueryParameter(q,gl.QUERY_RESULT); gl.deleteQuery(q); this.q.shift();
      const ms=ns/1e6; this.gpu+=(ms-this.gpu)*(this.gpu?.1:1); } }
  limit(){ const f=this.dt||16.7, c=this.cpu, g=this.gpu, hz=1000/f;
    if(this.ext&&g>f*.8) return 'GPU'; if(c>f*.8) return 'CPU'; if(!this.ext&&c<f*.5) return f>20?'GPU (the CPU is idle most of the frame; no GPU timer here: the Cost finder says which feature)':'refresh (no GPU timer here)';
    if(Math.max(c,g)<f*.7) return f<18||Math.abs(hz-Math.round(hz/30)*30)<4?'refresh':'browser'; return 'CPU and GPU together'; }
  line(){ const r=v=>v.toFixed(1); return `frame ${r(this.dt)} ms · cpu ${r(this.cpu)} · gpu ${this.ext?r(this.gpu):'n/a'} → limited by ${this.limit()}`; }
  report(){ const r=v=>+v.toFixed(2); return {frameMs:r(this.dt),fps:r(1000/(this.dt||16.7)),cpuMs:r(this.cpu),gpuMs:this.ext?r(this.gpu):null,gpuTimer:!!this.ext,limit:this.limit()}; }
}

/* =====================================================================
   Predator Engine · sound · what the world sounds like (sound/pe_sound_world.js): class SoundWorld (SndWorld). Decides which sounds play; the mixer
   (sound/pe_sound.js) places, pans, shifts and muffles them.
     ambience   wind (no place; louder with the wind setting, storms and height), rain (no place; with rain and storms), surf at the nearest shore point (found by
                a ring of height samples round the ears every half second; louder with the sea state)
     engines    the car (pitch with its speed, a place and a velocity, so it Doppler-shifts as it passes) and the boat's jet (pitch with the throttle)
     events     footsteps by ground (footstep: sand, grass, hard, snow, water), a car landing (vehicle.land), the boat hitting a rock (boat.hit), shots (shot)
     effects    the effect object: fire crackles, electricity hums; shots knock on what they hit (impact)
     life       chirps from the bird flocks by day (living/pe_fauna.js), a bell now and then from the buoys
     weather    thunder after each lightning flash, late by its distance (343 m/s)
   ===================================================================== */
const GE_SND_STEPS=[[/sand|beach|dune/i,'step_sand'],[/snow|ice|glacier/i,'step_snow'],[/rock|stone|cliff|road|asphalt|paved|board|gravel|concrete|lava|basalt/i,'step_hard'],[/water|shallow|mud|swamp|marsh/i,'step_water']];
class SoundWorld extends PESystem { static key='soundworld'; static needs=['sound','events'];
  constructor(){ super('sound.world',{label:'Sounds of the world: ambience, engines, footsteps, life, thunder',file:'sound/pe_sound_world.js',groups:['Sound'],isOn:P=>P.sound!==false});
    this.loops={}; this.shore=null; this.shoreT=0; this.chirpT=0; this.bellT=4; this.flash0=0; this.n={steps:0,thunder:0,chirps:0,impacts:0}; }
  init(R){ this.R=R; const S=R.sound, W=this, E=R.events;
    E.on('footstep',e=>{ if(!e||!e.at) return; const nm=String(e.layer||e.ground||''); let k='step_grass'; for(const [re,s] of GE_SND_STEPS) if(re.test(nm)){ k=s; break; }
      const G=R.engine; if(G.baseWater&&e.at[1]<.05) k='step_water'; W.n.steps++; S.play(k,{at:e.at,r:30,gain:.55+Math.min(.4,(e.speed||0)*.05),rate:.9+Math.random()*.2}); });
    E.on('vehicle.land',e=>{ W.n.impacts++; S.play('thump',{at:e.at,r:120,gain:Math.min(1,.3+(e.impact||1)*.08)}); });
    E.on('boat.hit',e=>{ W.n.impacts++; S.play('splash',{at:e.at,r:140,gain:Math.min(1,.3+(e.speed||1)*.15)}); S.play('thump',{at:e.at,r:120,gain:.5,rate:.8}); });
    E.on('impact',e=>{ if(!e||!e.at) return; W.n.impacts++; const G=R.engine, gnd=G.hAt&&e.at[1]-G.hAt(e.at[0],e.at[2])<.6; S.play(gnd?'thump':'knock',{at:e.at,r:60,gain:Math.min(.9,.15+e.speed*.05),rate:gnd?1.4+Math.random()*.3:.9+Math.random()*.3}); });
    E.on('shot',e=>{ S.play('shot',{at:e.origin,r:90,gain:.6,rate:.9+Math.random()*.2}); });
    Predator.step('sound.world','sounds of the world: ambience, engines, life, thunder',function(dt,t,P){ W.frame(this,P,dt); },151);
    R.commands.on('sound.world',()=>this.report(),'which world sounds are on'); }
  /* a loop that one owner keeps: started once, moved each frame, stopped when its reason goes */
  keep(key,on,name,o){ const S=this.R.sound, id=this.loops[key]; if(!on){ if(id){ S.stop(id); delete this.loops[key]; } return; } if(!id||!S.v.has(id)) this.loops[key]=S.play(name,{...o,loop:true}); else S.set(this.loops[key],o); }
  findShore(G){ const e=G.eye||[0,0,0]; if(!G.baseWater||!G.hAt) return null; const inSea=G.hAt(e[0],e[2])<0; let best=null;
    for(const r of [8,18,36,70,130,220]){ for(let i=0;i<24;i++){ const a=i/24*Math.PI*2, x=e[0]+Math.cos(a)*r, z=e[2]+Math.sin(a)*r; if((G.hAt(x,z)<0)!==inSea){ best=[x,0,z]; break; } } if(best) break; } return best; }
  frame(G,P,dt){ const S=this.R.sound; if(!S.ctx||P.sound===false) return; const e=G.eye||[0,0,0], wx=String(P.weather||'Off'), storm=/Storm|Thunder|Hurricane/i.test(wx), rain=/Rain|Drizzle|Monsoon|Storm/i.test(wx);
    /* ambience */
    const wind=Math.min(1.2,((P.windSpeed??10)/25)+(storm?.5:0)+Math.max(0,e[1]-30)/400); this.keep('wind',wind>.03,'wind',{global:true,gain:wind*.5,bus:'ambience',rate:.85+wind*.25});
    this.keep('rain',rain,'rain',{global:true,gain:storm?.8:.5,bus:'ambience'});
    this.shoreT-=dt; if(this.shoreT<=0){ this.shoreT=.5; this.shore=this.findShore(G); }
    const sea=P.seaForce>=0?Math.min(1,.25+P.seaForce/10):Math.min(1,.3+(P.waveH??.3)); this.keep('surf',!!this.shore,'surf',{at:this.shore||[0,0,0],r:240,gain:.9*sea,bus:'ambience'});
    /* engines */
    const V=this.R.vehicles, C=V&&V.sim; const carOn=!!(C&&V.car&&C.pos&&V.isOn(P)); this.keep('car',carOn,'engine',carOn?{at:C.pos,vel:C.vel||[0,0,0],r:160,gain:.75,rate:.55+Math.min(1.6,Math.abs(C.v||0)/38)}:{});
    const Bs=this.R.boat, B=Bs; const boatOn=!!(Bs&&Bs.on&&B&&B.pos); this.keep('boat',boatOn,'jet',boatOn?{at:B.pos,vel:B.v||[0,0,0],r:150,gain:.25+Math.min(.65,Math.abs(B.throttle||0)*.6),rate:.7+Math.min(.9,Math.abs(B.throttle||0)*.6+Math.hypot(...(B.v||[0,0,0]))/40)}:{});
    /* the effect object: fire crackles, electricity hums */
    const O=G.orb, ofx=P.orbFx, live=!!(O&&O.c&&ofx&&ofx!==GE_ORBFX_OFF&&P.onEffect!==false); const fire=live&&/fire|flame|lava|ember|torch|burn|inferno|magma/i.test(ofx), zap=live&&!fire&&/plasma|lightning|electric|arc|spark|tesla|energy/i.test(ofx), sz=O&&O.s||1;
    this.keep('fx_fire',fire,'crackle',fire?{at:O.c,r:Math.min(220,sz*6+40),gain:.8,noOcc:true}:{}); this.keep('fx_zap',zap,'hum',zap?{at:O.c,r:Math.min(180,sz*5+30),gain:.5,noOcc:true,rate:.95+.05*Math.sin(this.R.engine.time||0)}:{});
    /* life: chirps near the bird flocks, a buoy bell now and then */
    const F=this.R.fauna; this.chirpT-=dt; if(F&&F.out&&this.chirpT<=0){ this.chirpT=.6+Math.random()*1.4; const birds=F.out.filter(f=>f.kind===0); if(birds.length){ const f=birds[(Math.random()*birds.length)|0];
        this.n.chirps++; S.play('chirp',{at:[f.c[0]+(Math.random()-.5)*f.c[3],f.c[1],f.c[2]+(Math.random()-.5)*f.c[3]],r:150,gain:.5,rate:.85+Math.random()*.35,bus:'ambience'}); } }
    const pr=this.R.props, st=pr&&pr.st; this.bellT-=dt; if(st&&st.buoys&&this.bellT<=0){ this.bellT=6+Math.random()*6; let nb=null, nd=1e9; for(const b of st.buoys){ const d=Math.hypot(b[0]-e[0],b[1]-e[2]); if(d<nd){ nd=d; nb=b; } } if(nb&&nd<140) S.play('bell',{at:[nb[0],3,nb[1]],r:140,gain:.4,rate:.95+Math.random()*.1,bus:'ambience'}); }
    /* thunder: each new flash, from somewhere 0.3 to 3 km off, late by its distance */
    const Wx=this.R.weather, fl=Wx?Wx.flash||0:0; if(fl>.95&&this.flash0<.95){ const d=300+Math.random()*2700, a=Math.random()*Math.PI*2; this.n.thunder++;
      S.play('thunder',{at:[e[0]+Math.cos(a)*d,e[1]+600,e[2]+Math.sin(a)*d],r:6000,gain:Math.min(1,1200/d),delay:d/343,rate:.8+Math.random()*.3,bus:'ambience'}); } this.flash0=fl; }
  report(){ return {loops:Object.keys(this.loops),shore:this.shore?this.shore.map(Math.round):null,...this.n}; }
}

/* =====================================================================
   Predator Engine · renderer · shader pre-warm (renderer/pe_prewarm.js): class ShaderPrewarm (Prewarm). No hitch the first time a feature turns on.
   A program is compiled again, with some of its code left out, while a feature is off for the whole frame (GE_VF: NOSPOT, NOLAMP, GBUF, PRINTS ...). Turning
   a feature on or off (the first lamp at dusk, the flashlight, the deferred layers) used to compile those copies on the spot, in the middle of a frame: a hitch.
   This system compiles them ahead of time, while nothing else is going on: for every program it has seen, the copies one switch away from the current flags.
   It uses the browser's parallel compile (KHR_parallel_shader_compile) where there is one: a copy is started, and only asked whether it linked once the driver
   says it is done, a few frames later, so the frame never waits. Two copies are started per frame, at most eight in flight.
   Copies are keyed with their flags in sorted order (geVFKey), so a copy made here is the one geUse picks later. Setting prewarm; command prewarm.
   ===================================================================== */
const GE_PREWARM_FLAGS=['NOLAMP','NOSPOT','GBUF','PRINTS'];
class ShaderPrewarm extends PESystem { static key='prewarm'; static needs=[];
  constructor(){ super('renderer.prewarm',{label:'Shader pre-warm: feature copies compiled ahead, in parallel',file:'renderer/pe_prewarm.js',groups:['Lens (engine)']});
    this.progs=[]; this.q=[]; this.fly=[]; this.done=0; this.failed=0; this.seen=new Set(); this.ext=undefined; this.vf=null; this.wait=3; }
  init(R){ this.R=R; const S=this; const g0=geProgram;
    geProgram=function(fs,vs){ const P=g0(fs,vs); S.progs.push(P); return P; };   /* every program made from now on is known here */
    Predator.step('renderer.prewarm','shader pre-warm: compile feature copies ahead',function(dt,t,P){ S.frame(this,P,dt); },990);
    R.commands.on('prewarm',()=>this.report(),'shader copies compiled ahead: queued, in flight, done'); GE.prewarm=()=>this.report(); }
  /* the flag sets one switch away from now (GBUF only where the deferred layers could come on) */
  near(){ const cur=new Set(GE_VF.split(',').filter(Boolean)), out=[]; const D=this.R.deferred, gb=!!(D&&(D.active||/High|Super/.test(this.R.tiers&&this.R.tiers.now||'')));
    for(const f of GE_PREWARM_FLAGS){ if(f==='GBUF'&&!gb) continue; const s=new Set(cur); if(s.has(f)) s.delete(f); else s.add(f); out.push(s); } return out; }
  frame(G,P,dt){ if(P.prewarm===false||typeof GE_VF==='undefined') return; if(this.ext===undefined) this.ext=gl.getExtension('KHR_parallel_shader_compile')||null;
    if(this.wait>0){ this.wait-=dt; return; }   /* not in the first seconds: the world is still being built */
    if(GE_VF!==this.vf){ this.vf=GE_VF; const sets=this.near(); for(const P0 of this.progs){ if(!P0._src) continue; if(!P0._fl) geVFKey(P0);
        for(const s of sets){ const K=[...s].filter(f=>P0._fl.has(f)).sort().join(','), id=P0.cache&&(P0.cache[K]?1:0); if(id||this.seen.has(P0)&&P0._pw&&P0._pw.has(K)) continue; (P0._pw||(P0._pw=new Set())).add(K); this.seen.add(P0); this.q.push({P:P0,K}); } } }
    /* finish what the driver has done */
    for(let i=this.fly.length-1;i>=0;i--){ const f=this.fly[i]; f.age++; const ready=this.ext?gl.getProgramParameter(f.p,this.ext.COMPLETION_STATUS_KHR):f.age>2; if(!ready) continue; this.fly.splice(i,1); this.finish(f); }
    /* start up to two more */
    for(let n=0;n<2&&this.q.length&&this.fly.length<8;n++){ const j=this.q.shift(); if(j.P.cache&&j.P.cache[j.K]) continue; this.begin(j); } }
  begin(j){ const d=j.K.split(',').filter(Boolean).map(f=>'#define GE_'+f+'\n').join(''), ins=s=>/^#version[^\n]*\n/.test(s)?s.replace(/^(#version[^\n]*\n)/,'$1'+d):s;
    const mk=(t,src)=>{ const s=gl.createShader(t); gl.shaderSource(s,ins(src)); gl.compileShader(s); return s; };
    const vs=mk(gl.VERTEX_SHADER,j.P._src[1]), fs=mk(gl.FRAGMENT_SHADER,j.P._src[0]), p=gl.createProgram(); gl.attachShader(p,vs); gl.attachShader(p,fs); gl.bindAttribLocation(p,0,'aPos'); gl.bindAttribLocation(p,1,'aData'); gl.linkProgram(p);
    this.fly.push({...j,p,vs,fs,age:0,t0:performance.now()}); }
  finish(f){ const ok=gl.getProgramParameter(f.p,gl.LINK_STATUS); gl.deleteShader(f.vs); gl.deleteShader(f.fs);
    if(!ok||(f.P.cache&&f.P.cache[f.K])){ if(!ok) this.failed++; gl.deleteProgram(f.p); return; }
    const u={}, n=gl.getProgramParameter(f.p,gl.ACTIVE_UNIFORMS); for(let i=0;i<n;i++){ const inf=gl.getActiveUniform(f.p,i); u[inf.name.replace('[0]','')]=gl.getUniformLocation(f.p,inf.name); }
    f.P.cache[f.K]={p:f.p,u}; this.done++; }
  report(){ return {programs:this.progs.length,queued:this.q.length,inFlight:this.fly.length,done:this.done,failed:this.failed,parallel:!!this.ext,flags:GE_VF}; }
}

/* =====================================================================
   Predator Engine · renderer · cost finder (renderer/pe_costs.js): class CostFinder (Costs). What each feature costs on THIS device, with no GPU timer.
   Phones and consoles (Safari, Edge on Xbox) give no GPU timer, so the frame timer can only say "the GPU is the limit". The cost finder measures it the other
   way: it switches one feature off for a moment, measures the frame time, puts it back, and moves to the next. The difference is what that feature costs
   here: in milliseconds and in frames per second. Run it with the camera still (it takes two to three minutes: each feature is measured on, off, on, off) — "costs" or the Cost finder button.
   The list (GE_COST_LIST) holds the features that can be switched without rebuilding the world: clouds, shadows, the sea mirror, water, plants, light shafts,
   anti-aliasing (TAA), ground parallax, roads, objects, props, the waterfalls, wildlife, weather, the flare. Each is put back exactly as it was.
   Note: a browser shows frames only at the screen's refresh, so on a 60 Hz screen frame times come in steps of 16.7 ms; a saving smaller than a step can read 0.
   ===================================================================== */
const GE_COST_LIST=[['clouds',{onClouds:false}],['shadows',{onShadows:false}],['sea mirror',{planar:false},P=>!P.planar||P.seaModel===GE_SEAS[1]],['water',{onWater:false}],['plants and grass',{onPlants:false}],['light shafts',{onShafts:false}],
  ['anti-aliasing (TAA)',{taa:false}],['ground parallax',{groundPom:'Offset (one step)'}],['roads',{onRoads:false}],['objects',{onObjects:false}],['sea stacks and buoys',{onProps:false}],['waterfalls',{onFalls:false}],
  ['wildlife',{onWildlife:false}],['weather',{onWeather:false},P=>!P.weather||P.weather==='Off'],['lens flare',{onFlare:false}]];
class CostFinder extends PESystem { static key='costs'; static needs=['frametime'];
  constructor(){ super('renderer.costs',{label:'Cost finder: what each feature costs on this device',file:'renderer/pe_costs.js',groups:['Lens (engine)']}); this.run=null; this.last=null; }
  init(R){ this.R=R; const C=this, G=R.engine;
    Predator.step('renderer.costs','cost finder: one feature off at a time, frame time measured',function(dt,t,P){ C.frame(this,P,dt); },-999);
    const h0=G.hud; G.hud=function(){ const s=h0.call(this); const l=C.line(); return l?(s?s+'\n':'')+l:s; };
    R.commands.on('costs',()=>{ this.start(); return {started:true,features:GE_COST_LIST.length,seconds:'about '+Math.round(GE_COST_LIST.length*10.6+3)}; },'measure what each feature costs on this device (keep the camera still)');
    R.commands.on('costs.result',()=>this.last,'the last cost finder result');
    GE.costs=()=>new Promise(res=>{ this.start(res); });
    const d0=G.dispose; G.dispose=function(){ const R=C.run; if(R){ if(R.keep) GE.set(R.keep); C.run=null; } return d0.apply(this,arguments); };   /* leaving mid-run puts the feature back */ }
  start(done){ if(this.run) return; const P=typeof state!=='undefined'?state.game_engine.fx:{}; this.run={i:-1,phase:'base',n:0,frames:[],res:[],done,keep:null,P,hold:1.5}; }
  /* the time between frames, as the frame timer sees it */
  frame(G,P,dt){ const R=this.run; if(!R) return; const now=performance.now(), ms=R.t?now-R.t:0; R.t=now; if(!(ms>0&&ms<1500)) return; dt=ms/1000;   /* real time between frames (the step's dt is capped) */
    if(R.hold>0){ R.hold-=dt; return; }   /* wait for the shader pre-warm and the world to go quiet */
    const settle=Math.max(12,Math.round(1/Math.max(dt,.004))), meas=Math.max(30,Math.round(1.6/Math.max(dt,.004)));   /* v139: a full second to settle after each switch (a switch can compile a shader variant, a long stall on a phone) */
    R.n++; if(R.n>settle) R.frames.push(ms); if(R.n<settle+meas) return;
    const v=R.frames.slice().sort((a,b)=>a-b), cut=Math.floor(v.length*.25), mid=v.slice(cut,v.length-cut), med=mid.reduce((a,b)=>a+b,0)/Math.max(1,mid.length);   /* the mean of the middle half (v139; was the middle 80%): frames come in refresh steps, so many are averaged, and stalls are left out */ R.n=0; R.frames=[];
    if(R.phase==='base'){ R.base=med; this.next(R); return; }
    if(R.phase==='on'){ R.on=med; R.phase='off'; GE.set(GE_COST_LIST[R.i][1]); return; }   /* the frame with the feature, measured just before: a fair pair even if the device warms up */
    if(R.phase==='off'){ R.off=med; R.phase='on2'; GE.set(R.keep); return; }
    if(R.phase==='on2'){ R.on2=med; R.phase='off2'; GE.set(GE_COST_LIST[R.i][1]); return; }
    /* v139: two pairs, on-off-on-off, averaged; when the two disagree by more than half the frame-to-frame step the result is marked unsteady (a phone that changes clock speed) */
    const name=GE_COST_LIST[R.i][0], a=R.on-R.off, b=R.on2-med, cms=(a+b)/2, onM=(R.on+R.on2)/2, offM=(R.off+med)/2, r={feature:name,ms:+cms.toFixed(1),fps:+(1000/offM-1000/onM).toFixed(1)};
    if(Math.abs(a-b)>Math.max(2,Math.abs(cms))) r.note='unsteady ('+a.toFixed(1)+' then '+b.toFixed(1)+')'; R.res.push(r); GE.set(R.keep); this.next(R); }
  next(R){ R.i++; R.n=0; R.frames=[]; const P=R.P;
    while(R.i<GE_COST_LIST.length){ const [name,off,isOff]=GE_COST_LIST[R.i]; const same=Object.keys(off).every(k=>P[k]===off[k])||(isOff&&isOff(P)); if(!same) break; R.res.push({feature:name,ms:0,fps:0,note:'already off'}); R.i++; }
    if(R.i>=GE_COST_LIST.length){ const out={device:navigator.userAgent.replace(/^Mozilla\/5.0 /,'').slice(0,80),screen:[gl.drawingBufferWidth,gl.drawingBufferHeight],tier:this.R.tiers&&this.R.tiers.now,
        baseMs:+R.base.toFixed(1),baseFps:+(1000/R.base).toFixed(1),costs:R.res.sort((a,b)=>b.ms-a.ms),frame:this.R.frametime.report()};
      this.last=out; this.run=null; if(R.done) R.done(out); return; }   /* the result is in the Report (core/pe_log.js) and on the HUD */
    const [name,off]=GE_COST_LIST[R.i]; R.keep=Object.fromEntries(Object.keys(off).map(k=>[k,P[k]])); R.phase='on'; }
  line(){ const R=this.run; if(R) return `cost finder: ${R.phase==='base'?'measuring the full frame':(R.phase[0]==='o'&&R.phase[1]==='n'?'with ':'without ')+GE_COST_LIST[R.i][0]} (${Math.max(0,R.i+1)}/${GE_COST_LIST.length}) — keep the camera still`;
    const L=this.last; if(!L) return ''; return 'costs here (ms of '+L.baseMs+'): '+L.costs.filter(c=>c.ms>.4).slice(0,6).map(c=>`${c.feature} ${c.ms}`).join(' · '); }
}
/* the panel button (the results show on the HUD with Debug on, and in the report) */
GameEngine.buttons.push([()=>typeof Costs!=='undefined'&&Costs.run?'Cost finder: measuring… keep still':'Cost finder: what each feature costs here',()=>{ if(typeof Costs==='undefined') return; Costs.start(); if(GameEngine.say) GameEngine.say('cost finder: keep the camera still for two to three minutes; turn Debug on to see the result'); }]);

/* =====================================================================
   Predator Engine · renderer · GPU speed test: WebGL2 against WebGPU on this device (renderer/pe_gpu_test.js): class GpuSpeedTest (GpuTest). v149.
   Before porting the engine to WebGPU (with WebGL2 kept for browsers without it), this measures what the port could gain HERE, on the device itself:
   the same heavy full-screen shader (noise and blending, the kind of per-pixel work the ground shader does) drawn the same number of times at the screen's
   size, once with WebGL2, once with WebGPU in full precision (f32) and, where the GPU offers it, once with WebGPU in half precision (f16). Each runs in
   its own off-screen canvas, so the engine's own drawing is untouched; the engine is paused (FXHost.hold) while it measures. The numbers go into the
   Report ("GPU speed test") and the Tweak button shows them.
   It changes nothing in how the engine draws: this is only a measurement. Command: gpuTest. Takes 5 to 15 seconds.
   ===================================================================== */
const GPT_GLSL=`#version 300 es
precision highp float; out vec4 o; uniform float uT;
float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*437.585); }
float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
void main(){ vec2 p=gl_FragCoord.xy*.01+uT; vec3 c=vec3(0.); for(int k=0;k<6;k++){ float a=0., s=.5; vec2 q=p+float(k)*1.7; for(int j=0;j<5;j++){ a+=n(q)*s; q*=2.03; s*=.5; } c+=vec3(a,a*a,sqrt(a))*.17; } o=vec4(c,1.); }`;
const GPT_WGSL=f16=>{ const T=f16?'f16':'f32', V2=f16?'vec2h':'vec2f', V3=f16?'vec3h':'vec3f', L=x=>f16?`${x}h`:`${x}`;
  return `${f16?'enable f16;':''}
struct U { t:f32 }; @group(0) @binding(0) var<uniform> u:U;
@vertex fn vs(@builtin(vertex_index) i:u32)->@builtin(position) vec4f{ let p=array<vec2f,3>(vec2f(-1.,-1.),vec2f(3.,-1.),vec2f(-1.,3.)); return vec4f(p[i],0.,1.); }
fn h(p:${V2})->${T}{ return fract(sin(dot(p,${V2}(${L('127.1')},${L('311.7')})))*${L('437.585')}); }
fn n(p:${V2})->${T}{ let i=floor(p); var f=fract(p); f=f*f*(${L('3.')}-${L('2.')}*f);
  return mix(mix(h(i),h(i+${V2}(${L('1.')},${L('0.')})),f.x),mix(h(i+${V2}(${L('0.')},${L('1.')})),h(i+${V2}(${L('1.')},${L('1.')})),f.x),f.y); }
@fragment fn fs(@builtin(position) fc:vec4f)->@location(0) vec4f{ let p=${V2}(fc.xy*.01+u.t); var c=${V3}(${L('0.')});
  for(var k=0;k<6;k++){ var a=${L('0.')}; var s=${L('.5')}; var q=p+${T}(k)*${L('1.7')}; for(var j=0;j<5;j++){ a+=n(q)*s; q*=${L('2.03')}; s*=${L('.5')}; } c+=${V3}(a,a*a,sqrt(a))*${L('.17')}; }
  return vec4f(vec3f(c),1.); }`; };
class GpuSpeedTest extends PESystem { static key='gpuTest'; static needs=[];
  constructor(){ super('renderer.gpuTest',{label:'GPU speed test: WebGL2 against WebGPU on this device',file:'renderer/pe_gpu_test.js',groups:['Lens (engine)']}); this.last=null; this.running=false; }
  init(R){ this.R=R;
    R.commands.on('gpuTest',()=>{ this.run(); return {started:true}; },'measure the same heavy shader with WebGL2 and with WebGPU (f32 and f16) on this device');
    GE.gpuTest=()=>this.run(); }
  size(){ const w=typeof rw!=='undefined'?rw:640, h=typeof rh!=='undefined'?rh:960; return [Math.max(64,w),Math.max(64,h)]; }
  med(v){ v=v.slice().sort((a,b)=>a-b); return v[v.length>>1]; }
  async gl2([w,h],R,N){ this.stage='webgl2: context'; const cv=document.createElement('canvas'); cv.width=w; cv.height=h; const g=cv.getContext('webgl2',{antialias:false}); if(!g) return null;
    const sh=(t,s)=>{ const o=g.createShader(t); g.shaderSource(o,s); g.compileShader(o); if(!g.getShaderParameter(o,g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(o)); return o; };
    const pr=g.createProgram(); g.attachShader(pr,sh(g.VERTEX_SHADER,'#version 300 es\nvoid main(){ vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); gl_Position=vec4(p,0.,1.); }')); g.attachShader(pr,sh(g.FRAGMENT_SHADER,GPT_GLSL)); g.linkProgram(pr); if(!g.getProgramParameter(pr,g.LINK_STATUS)) throw new Error('link: '+g.getProgramInfoLog(pr)); g.useProgram(pr); this.stage='webgl2: drawing';
    const ut=g.getUniformLocation(pr,'uT'), tex=g.createTexture(); g.bindTexture(g.TEXTURE_2D,tex); g.texStorage2D(g.TEXTURE_2D,1,g.RGBA8,w,h); const fb=g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER,fb); g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,tex,0);
    g.viewport(0,0,w,h); g.enable(g.BLEND); g.blendFunc(g.ONE,g.ONE); const px=new Uint8Array(4);
    /* v152: the draws are blended, so a tile-based GPU (every iPhone) cannot drop the ones hidden under the last; v149 drew them opaque and the iPhone shaded only
       the top one, which made WebGL look five times faster than it is. The time per draw comes from two counts (n and 2), so the fixed cost of a round trip cancels */
    const round=async(n,it)=>{ const t0=performance.now(); g.clearColor(0,0,0,1); g.clear(g.COLOR_BUFFER_BIT); for(let i=0;i<n;i++){ g.uniform1f(ut,it*.37+i); g.drawArrays(g.TRIANGLES,0,3); } g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,px); const ms=performance.now()-t0; await new Promise(r=>setTimeout(r,0)); return ms; };
    const a=[], b=[]; for(let it=0;it<R+3;it++){ const x=await round(N,it), y=await round(2,it); if(it>=3){ a.push(x); b.push(y); } }
    const lose=g.getExtension('WEBGL_lose_context'); if(lose) lose.loseContext(); return Math.max(.001,(this.med(a)-this.med(b))/(N-2)); }
  async gpu([w,h],R,N,f16){ const tag='webgpu '+(f16?'f16':'f32')+': '; this.stage=tag+'adapter'; const A=await navigator.gpu.requestAdapter(); if(!A) throw new Error('no adapter'); if(f16&&!(A.features&&A.features.has('shader-f16'))) return null;
    this.stage=tag+'device'; const D=await A.requestDevice(f16?{requiredFeatures:['shader-f16']}:{}); if(!D) throw new Error('no device'); let devErr=null; D.addEventListener&&D.addEventListener('uncapturederror',e=>{ devErr=e.error&&e.error.message||'GPU error'; });
    this.stage=tag+'shader'; const mod=D.createShaderModule({code:GPT_WGSL(f16)}); if(mod.getCompilationInfo){ const info=await mod.getCompilationInfo(); const err=(info.messages||[]).find(m=>m.type==='error'); if(err) throw new Error('shader: '+err.message+' (line '+err.lineNum+')'); }
    this.stage=tag+'pipeline'; const U=typeof GPUTextureUsage!=='undefined'?GPUTextureUsage.RENDER_ATTACHMENT:16, UB=typeof GPUBufferUsage!=='undefined'?GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST:72;
    const pipe=D.createRenderPipeline({layout:'auto',vertex:{module:mod,entryPoint:'vs'},fragment:{module:mod,entryPoint:'fs',targets:[{format:'rgba8unorm',blend:{color:{srcFactor:'one',dstFactor:'one',operation:'add'},alpha:{srcFactor:'one',dstFactor:'one',operation:'add'}}}]},primitive:{topology:'triangle-list'}});
    const tex=D.createTexture({size:[w,h],format:'rgba8unorm',usage:U}), view=tex.createView(), out=[];
    const ubs=[]; for(let i=0;i<N;i++){ const b=D.createBuffer({size:16,usage:UB}); ubs.push({b,g:D.createBindGroup({layout:pipe.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:b}}]})}); }
    this.stage=tag+'drawing'; const round=async(n,it)=>{ for(let i=0;i<n;i++) D.queue.writeBuffer(ubs[i].b,0,new Float32Array([it*.37+i,0,0,0]));
      const t0=performance.now(), E=D.createCommandEncoder(), P=E.beginRenderPass({colorAttachments:[{view,loadOp:'clear',storeOp:'store',clearValue:[0,0,0,1]}]}); P.setPipeline(pipe);
      for(let i=0;i<n;i++){ P.setBindGroup(0,ubs[i].g); P.draw(3); } P.end(); D.queue.submit([E.finish()]); await D.queue.onSubmittedWorkDone(); return performance.now()-t0; };   /* v152: one pass, blended draws, as WebGL now does */
    const a=[], b=[]; for(let it=0;it<R+3;it++){ const x=await round(N,it), y=await round(2,it); if(it>=3){ a.push(x); b.push(y); } } out.push(Math.max(.001,(this.med(a)-this.med(b))/(N-2)));
    if(devErr) throw new Error(devErr); D.destroy&&D.destroy(); return out[0]; }
  /* v151: every error says where it happened (this.stage) and its first stack line, so a failure on a device can be read from the Report */
  err(e){ const m=String(e&&e.message||e), st=String(e&&e.stack||'').split('\n').find(l=>/pe_gpu_test|fxlab-engine|@/.test(l))||''; return (this.stage+': '+m+(st?' @ '+st.trim().slice(-60):'')).slice(0,220); }
  async run(){ if(this.running) return this.last; this.running=true; this.stage='start'; try{ return await this.run2(); }catch(e){ this.last={size:this.size(),fatal:this.err(e)}; return this.last; }finally{ this.running=false; if(typeof FXHost!=='undefined') FXHost.hold(false); } }
  async run2(){ const sz=this.size(), R=9, N=12, res={size:sz,when:new Date().toISOString().slice(11,19)}; const held=typeof FXHost!=='undefined'&&FXHost.held(); if(typeof FXHost!=='undefined') FXHost.hold(true);
    try{ res.webgl2=await this.gl2(sz,R,N); }catch(e){ res.webgl2err=this.err(e); }
    if(typeof navigator!=='undefined'&&navigator.gpu){ try{ res.webgpu32=await this.gpu(sz,R,N,false); }catch(e){ res.webgpuErr=this.err(e); }
      try{ res.webgpu16=await this.gpu(sz,R,N,true); }catch(e){ res.webgpu16err=this.err(e); } } else res.webgpu='not in this browser';
    if(typeof FXHost!=='undefined'&&!held) FXHost.hold(false); this.last=res; if(GameEngine.say) GameEngine.say('GPU speed test: '+this.line()); return res; }
  line(){ const L=this.last; if(!L) return 'not run yet (Tweak → GPU speed test, about 10 s)'; if(L.fatal) return 'failed: '+L.fatal; const f=v=>v==null?'n/a':v.toFixed(2)+' ms', g=L.webgl2;
    const gain=v=>v&&g?` (${Math.abs(Math.round((1-v/g)*100))}% ${v<g?'faster':'slower'})`:'';
    return `ms per heavy full-screen pass at ${L.size.join('x')}: WebGL2 ${f(g)}${L.webgl2err?' ['+L.webgl2err+']':''} · WebGPU f32 ${L.webgpu||f(L.webgpu32)+gain(L.webgpu32)}${L.webgpuErr?' ['+L.webgpuErr+']':''} · WebGPU f16 ${L.webgpu?'n/a':f(L.webgpu16)+gain(L.webgpu16)}${L.webgpu16err?' ['+L.webgpu16err+']':''}`; }
}
GameEngine.buttons.push([()=>typeof GpuTest!=='undefined'&&GpuTest.running?'GPU speed test: measuring…':'GPU speed test: WebGL2 vs WebGPU',()=>{ if(typeof GpuTest!=='undefined') GpuTest.run(); }]);

/* =====================================================================
   Predator Engine · renderer · the engine's own post chain (renderer/pe_post.js): class EnginePost (EPost). v139.
   The page used to finish every engine frame with its own post chain (bloom, light rays, tone mapping, the colour controls, the camera's screen effects, the
   colour grade). Now the engine owns that step: it starts as the page's code, copied (GEP_SRC), with its own bloom and ray buffers, and the page calls the engine's
   post (GameEngine.ownPost) instead of its own whenever the engine is on screen. Changes to how the engine's picture is finished are made here, in the engine,
   without touching the page or the 344 effects that share the page's chain. The settings are the page's Post panel (P = the effect's post settings).
   ===================================================================== */
class EnginePost extends PESystem { static key='post'; static needs=[];
  constructor(){ super('renderer.post',{label:'Post chain: bloom, rays, tone mapping, colour, grade',file:'renderer/pe_post.js',groups:['Lens (engine)']}); this.pp=null; this.bL=[]; this.rF=null; this.w=0; this.h=0; }
  init(R){ this.R=R; const S=this; GameEngine.ownPost=function(src,P,t,light){ S.run(src,P,t,light); };   /* the page calls this instead of its own chain while the engine is on screen */ }
  progs(){ if(this.pp) return; this.pp={
    pre:frag(`uniform sampler2D uSrc;uniform vec2 uTexel;uniform float uThresh,uKnee;
      void main(){vec2 d=uTexel;vec3 c=(texture(uSrc,vUv-d).rgb+texture(uSrc,vUv+d).rgb+texture(uSrc,vUv+vec2(d.x,-d.y)).rgb+texture(uSrc,vUv+vec2(-d.x,d.y)).rgb)*.25;
      float br=max(c.r,max(c.g,c.b));float s=clamp(br-uThresh+uKnee,0.,2.*uKnee);s=s*s/(4.*uKnee+1e-4);
      o=vec4(c*max(s,br-uThresh)/max(br,1e-4),1);}`),
    down:frag(`uniform sampler2D uSrc;uniform vec2 uTexel;
      void main(){vec2 d=uTexel;o=vec4((texture(uSrc,vUv-d).rgb+texture(uSrc,vUv+d).rgb+texture(uSrc,vUv+vec2(d.x,-d.y)).rgb+texture(uSrc,vUv+vec2(-d.x,d.y)).rgb)*.25,1);}`),
    up:frag(`uniform sampler2D uSrc;uniform vec2 uTexel;uniform float uR;
      void main(){vec2 d=uTexel*uR;vec3 c=texture(uSrc,vUv).rgb*4.;
      c+=(texture(uSrc,vUv+vec2(-d.x,0)).rgb+texture(uSrc,vUv+vec2(d.x,0)).rgb+texture(uSrc,vUv+vec2(0,-d.y)).rgb+texture(uSrc,vUv+vec2(0,d.y)).rgb)*2.;
      c+=texture(uSrc,vUv-d).rgb+texture(uSrc,vUv+d).rgb+texture(uSrc,vUv+vec2(d.x,-d.y)).rgb+texture(uSrc,vUv+vec2(-d.x,d.y)).rgb;
      o=vec4(c/16.,1);}`),
    // GPU Gems 3, ch.13 — Volumetric Light Scattering as a Post-Process (Mitchell)
    rays:frag(`uniform sampler2D uSrc;uniform vec2 uLight;uniform float uDensity,uDecay,uN,uFade;
      /* uFade (an effect asks with rayFade): the march is never longer than 0.42 of the screen, so its steps stay close together; each pixel starts at its own
         offset; and the rays fade out as the light leaves the frame. Without these a small bright highlight with the light far off screen was copied a few times in a row
         towards the light (stepped ghost copies) instead of being smeared into a ray. */
      void main(){vec2 uv=vUv;vec2 d=(uv-uLight)*uDensity;float k=1.;
      if(uFade>.5){ d*=min(1.,.42/max(length(d),1e-4)); vec2 q=abs(uLight-.5); k=1.-smoothstep(.55,1.3,max(q.x,q.y)); if(k<=0.){ o=vec4(0.,0.,0.,1.); return; } }
      vec2 dl=d/uN;float il=1.,sum=0.;vec3 acc=vec3(0);
      if(uFade>.5) uv-=dl*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      for(int i=0;i<128;i++){if(float(i)>=uN)break;uv-=dl;acc+=texture(uSrc,uv).rgb*il;sum+=il;il*=uDecay;}
      o=vec4(acc/max(sum,1.)*2.*k,1);}`),
    blit:frag(`uniform sampler2D uSrc;void main(){o=texture(uSrc,vUv);}`),
    comp:frag(`vec3 agxTM(vec3 c){ const mat3 toR=mat3(vec3(.6274,.0691,.0164),vec3(.3293,.9195,.088),vec3(.0433,.0113,.8956)); const mat3 fromR=mat3(vec3(1.6605,-.1246,-.0182),vec3(-.5876,1.1329,-.1006),vec3(-.0728,-.0083,1.1187));
 const mat3 ins=mat3(vec3(.856627153315983,.137318972929847,.11189821299995),vec3(.0951212405381588,.761241990602591,.0767994186031903),vec3(.0482516061458583,.101439036467562,.811302368396859));
 const mat3 outs=mat3(vec3(1.1271005818144368,-.1413297634984383,-.14132976349843826),vec3(-.11060664309660323,1.157823702216272,-.11060664309660294),vec3(-.016493938717834573,-.016493938717834257,1.2519364065950405));
 c=ins*(toR*c); c=clamp((log2(max(c,1e-10))+12.47393)/16.5,0.,1.); vec3 x2=c*c, x4=x2*x2; c=15.5*x4*x2-40.14*x4*c+31.96*x4-6.868*x2*c+.4298*x2+.1191*c-.00232;
 c=pow(max(outs*c,0.),vec3(2.2)); return clamp(fromR*c,0.,1.); }
uniform sampler2D uScene,uBloom,uRays;uniform int uTM;uniform float uExposure,uBloomI,uRaysI,uHaze,uHazeScale,uHazeSpeed,uTime,uVig,uGrain,uAspect,uHue,uSat,uCon,uVib,uSharp;uniform vec2 uTx;uniform vec3 uRayCol,uTint;uniform vec4 uCamFx,uCamFx2;uniform vec3 uFlashC; uniform sampler2D uLut; uniform float uLutK;
      void main(){vec2 uv=vUv;
       if(uHaze>0.){float m=clamp(dot(texture(uBloom,uv-vec2(0.,.05)).rgb,vec3(.3,.5,.2))*1.5,0.,1.);
        vec3 q=vec3(uv.x*uAspect*uHazeScale,uv.y*uHazeScale-uTime*uHazeSpeed*2.,uTime*uHazeSpeed);
        uv+=(vec2(noise(q),noise(q+vec3(13.1,7.7,3.3)))-.5)*uHaze*m;}
       /* a camera's screen effects (an effect asks with cur.camFx; all zero otherwise): uCamFx = speed blur, colour fringe, vignette, grain; uCamFx2 = letterbox, hit flash */
       vec2 cd=vUv-.5; float cr=length(cd*vec2(uAspect,1.)); vec3 c;
       if(uCamFx.x+uCamFx.y>0.){ float k=uCamFx.x*.035*smoothstep(.05,.6,cr), ca=uCamFx.y*.006*cr; c=vec3(0.);
        for(int i=0;i<10;i++){ vec2 o2=-cd*k*float(i)/9.; c+=vec3(texture(uScene,uv+o2+cd*ca).r,texture(uScene,uv+o2).g,texture(uScene,uv+o2-cd*ca).b); } c/=10.; }
       else c=texture(uScene,uv).rgb;
       c=(any(isnan(c))||any(isinf(c)))?vec3(0):min(c,vec3(1e3));
       if(uCamFx.z+uCamFx.w+uCamFx2.y>0.){ c*=1.-uCamFx.z*smoothstep(.25,.95,cr); c=mix(c,uFlashC*1.4,uCamFx2.y*smoothstep(.15,.85,cr)*.8);
        c+=(hash(vec3(gl_FragCoord.xy*1.37,fract(uTime*7.1)*100.+17.))-.5)*uCamFx.w*.06*(c+.05); c=max(c,0.); }
       if(uSharp>0.){ // contrast-adaptive sharpening (CAS-style): cross taps, amount backs off near high local contrast
        vec3 a=min(texture(uScene,uv-vec2(uTx.x,0)).rgb,vec3(1e3)), b=min(texture(uScene,uv+vec2(uTx.x,0)).rgb,vec3(1e3)), d=min(texture(uScene,uv-vec2(0,uTx.y)).rgb,vec3(1e3)), e=min(texture(uScene,uv+vec2(0,uTx.y)).rgb,vec3(1e3));
        vec3 L=vec3(.299,.587,.114); float lc=dot(c,L), la=dot(a,L), lb=dot(b,L), ld=dot(d,L), le=dot(e,L);
        float mn=min(lc,min(min(la,lb),min(ld,le))), mx=max(lc,max(max(la,lb),max(ld,le))); mn/=1.+mn; mx/=1.+mx;
        float amp=sqrt(clamp(min(mn,1.-mx)/max(mx,1e-4),0.,1.)), w=-amp/mix(8.,4.,uSharp);
        c=max((c+(a+b+d+e)*w)/(1.+4.*w),0.); } c+=texture(uBloom,uv).rgb*uBloomI+texture(uRays,vUv).rgb*uRaysI*uRayCol;
       c=uTM==1?clamp(pbrNeutral(max(c*uExposure,0.)),0.,1.):uTM==2?clamp(c*uExposure,0.,1.):uTM==3?agxTM(max(c*uExposure,0.)):aces(c*uExposure);c=pow(c,vec3(1./2.2));
       c=(c-.5)*uCon+.5; c=mix(vec3(dot(c,vec3(.299,.587,.114))),c,uSat);
       if(uVib!=0.){ float s=max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b)); c=mix(vec3(dot(c,vec3(.299,.587,.114))),c,1.+uVib*(1.-s)*(uVib>0.?1.5:1.)); } if(uHue!=0.) c=hueShift(c,uHue); c*=uTint;
       if(uLutK>0.){ vec3 g=clamp(c,0.,1.)*31.; float b=floor(g.b); vec2 o=vec2((g.r+.5)/1024.,(g.g+.5)/32.); c=mix(c,mix(texture(uLut,o+vec2(b/32.,0.)).rgb,texture(uLut,o+vec2(min(b+1.,31.)/32.,0.)).rgb,g.b-b),uLutK); }   /* a colour grade (GameEngine.grade, renderer/pe_grade.js) */
       vec2 d=vUv-.5;c*=1.-uVig*dot(d,d)*2.;
       c+=(hash(vec3(gl_FragCoord.xy,fract(uTime*7.)*100.))-.5)*uGrain;
       if(abs(cd.y)>.5-uCamFx2.x) c=vec3(0.);
       o=vec4(c,1);}`)
  }; }
  size(w,h){ if(w===this.w&&h===this.h&&this.rF) return; this.w=w; this.h=h; this.rF&&this.rF.dispose(); this.rF=fbo(Math.max(8,w>>1),Math.max(8,h>>1)); this.bL.forEach(f=>f.dispose()); this.bL=[];
    let a=w>>1,b=h>>1; for(let i=0;i<6&&a>=8&&b>=8;i++){ this.bL.push(fbo(a,b)); a>>=1; b>>=1; } }
  comp(src,P,t){
  pass(this.pp.comp,{uScene:src,uBloom:this.bL[0],uRays:this.rF,uTM:{i:Math.max(0,['ACES','PBR Neutral','None','AgX'].indexOf(P.tonemap||'ACES'))},uExposure:P.exposure,uBloomI:P.bloom/this.bL.length,uRaysI:P.rays,uRayCol:hex2lin(P.rayColor),
    uHaze:P.haze,uHazeScale:P.hazeScale,uHazeSpeed:P.hazeSpeed,uTime:t,uVig:P.vignette,uGrain:P.grain,uAspect:this.w/this.h,
    uHue:P.hue*Math.PI/180,uSat:P.saturation,uCon:P.contrast,uTint:hex2rgb(P.tint),uVib:P.vibrance||0,uSharp:P.sharpen||0,uTx:[1/this.w,1/this.h],
    ...(cf=>({uCamFx:cf?[cf.blur||0,cf.ca||0,cf.vig||0,cf.grain||0]:[0,0,0,0],uCamFx2:cf?[cf.bars||0,cf.flash||0,0,0]:[0,0,0,0],uFlashC:cf&&cf.flashC||[1,1,1]}))(GameEngine.camFx),...(g=>g&&g.tex?{uLut:{tex:g.tex},uLutK:g.k}:{uLutK:0})(GameEngine.grade)},null); }
  /* the page's runPost, with this engine's buffers (copied in v139) */
  run(src,P,t,light){ this.progs(); this.size(src.w||rw,src.h||rh);
    if(state.game_engine&&state.game_engine.fx.onPost===false){ for(const f of [this.bL[0],this.rF]){ target(f); gl.clearColor(0,0,0,1); gl.clear(gl.COLOR_BUFFER_BIT); } P={...P,bloom:0,rays:0}; light=null;   /* v140: the Post effects box off: no bloom or rays passes, just the tone mapping and colour */
      return this.comp(src,P,t); }
    for(const fx of GameEngine.screenFx||[]) if(fx.on()) src=fx.apply(src,t);   /* v143: full-screen effects before the bloom (water on the lens at a waterfall) */
  pass(this.pp.pre,{uSrc:src,uTexel:src.texel,uThresh:P.bloomThresh,uKnee:.5},this.bL[0]);
  if(P.rays>0) pass(this.pp.rays,{uSrc:this.bL[0],uLight:light||[.5,.5],uDensity:P.rayDensity,uDecay:P.rayDecay,uN:P.raySamples,uFade:GameEngine.rayFade?1:0},this.rF);
  else { target(this.rF); gl.clearColor(0,0,0,1); gl.clear(gl.COLOR_BUFFER_BIT); }
  for(let i=1;i<this.bL.length;i++) pass(this.pp.down,{uSrc:this.bL[i-1],uTexel:this.bL[i-1].texel},this.bL[i]);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE);
  for(let i=this.bL.length-2;i>=0;i--) pass(this.pp.up,{uSrc:this.bL[i+1],uTexel:this.bL[i+1].texel,uR:P.bloomRadius},this.bL[i]);
  gl.disable(gl.BLEND);
  this.comp(src,P,t);

  }
}

/* =====================================================================
   Predator Engine · renderer · colour grading and colour-blind help (renderer/pe_grade.js): class ColourGrade (Grade).
   A look-up table, baked once whenever the choice changes and applied by the page's post pass after tone mapping (as display colour, where a grade belongs):
   32 x 32 x 32 colours laid out as 32 slices side by side in one 1024 x 32 texture, read with smoothing inside a slice and blended between slices.
     grade   None, Teal and orange, Warm film, Cool night, Bleach bypass, Sepia, Vivid           gradeK  how much of it (0..1)
     cblind  Off, or help for protanopia, deuteranopia or tritanopia: the colours that eye confuses are worked out with Machado's simulation, and the
             difference is moved into the channels it still sees (daltonizing). Baked into the same table, after the grade.
   The post pass reads GameEngine.grade = {tex, k} (null when off). Needs: tiers (nothing heavy). Cost: one texture read per pixel when on; the bake is 32,768
   colours in JS, about 5 ms, only when a setting changes.
   ===================================================================== */
class ColourGrade extends PESystem { static key='grade'; static needs=[];
  constructor(){ super('renderer.grade',{label:'Colour grade and colour-blind help',file:'renderer/pe_grade.js',groups:['Lens (engine)'],isOn:P=>P.grade!==GE_GRADES[0]||P.cblind!==GE_CBLIND[0]}); this.tex=null; this.sig=''; this.bakes=0; }
  init(R){ this.R=R; const G=R.engine, C=this;
    Predator.step('renderer.grade','colour grade: bake the table when the choice changes',function(dt,t,P){ C.frame(this,P); },107);
    R.commands.on('grade',(g,k)=>GE.set(k!=null?{grade:g,gradeK:+k}:{grade:g}),'grade <look> [strength]: the colour grade'); R.commands.on('cblind',m=>GE.set({cblind:m}),'cblind <mode>: colour-blind help');
    GE.grade=()=>({grade:state.game_engine.fx.grade,cblind:state.game_engine.fx.cblind,bakes:this.bakes,on:!!G.grade}); }
  frame(G,P){ const gi=GE_GRADES.indexOf(P.grade), ci=GE_CBLIND.indexOf(P.cblind); if(gi<=0&&ci<=0){ G.grade=null; return; }
    const sig=gi+':'+ci; if(sig!==this.sig||!this.tex){ this.bake(gi,ci); this.sig=sig; } G.grade={tex:this.tex,k:gi>0?(P.gradeK??1):1}; }
  /* one display colour through the grade, then the colour-blind shift */
  look(c,gi){ const L=x=>.2126*x[0]+.7152*x[1]+.0722*x[2], sat=(x,s)=>{ const l=L(x); return x.map(v=>l+(v-l)*s); }, con=(x,k,p=.5)=>x.map(v=>p+(v-p)*k), mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t), l=L(c);
    switch(gi){
      case 1: { const sh=[.86,1.02,1.1], hi=[1.12,.98,.84], t=Math.min(1,Math.max(0,(l-.15)/.7)); return sat(c.map((v,i)=>v*(sh[i]+(hi[i]-sh[i])*t)),1.12); }   /* teal shadows, orange highlights */
      case 2: return con(c.map((v,i)=>v*[1.07,1,.88][i]),.9,.45).map(v=>.03+v*.96);   /* warm, softer, the blacks lifted */
      case 3: return sat(c.map((v,i)=>v*[.84,.95,1.14][i]*.95),.78);   /* blue and quieter */
      case 4: return con(mix(c,[l,l,l],.45),1.22);   /* half the colour left, harder contrast */
      case 5: return mix(c,[l*1.08,l*.88,l*.68],.88);   /* old photograph */
      case 6: return con(sat(c,1.3),1.08);   /* stronger colour */
    } return c; }
  shift(c,ci){ if(ci<=0) return c; const M=[null,[[.152286,1.052583,-.204868],[.114503,.786281,.099216],[-.003882,-.048116,1.051998]],[[.367322,.860646,-.227968],[.280085,.672501,.047413],[-.01182,.04294,.968881]],[[1.255528,-.076749,-.178779],[-.078411,.930809,.147602],[.004733,.691367,.3039]]][ci];
    const lin=c.map(v=>Math.pow(Math.max(v,0),2.2)), s=M.map(r=>r[0]*lin[0]+r[1]*lin[1]+r[2]*lin[2]), e=lin.map((v,i)=>v-s[i]), o=[lin[0],lin[1]+.7*e[0]+e[1],lin[2]+.7*e[0]+e[2]];
    return o.map(v=>Math.pow(Math.min(Math.max(v,0),1),1/2.2)); }
  bake(gi,ci){ const N=32, px=new Uint8Array(N*N*N*4); for(let b=0;b<N;b++) for(let g=0;g<N;g++) for(let r=0;r<N;r++){ let c=[r/(N-1),g/(N-1),b/(N-1)]; c=this.shift(this.look(c,gi),ci); const o=(g*N*N+b*N+r)*4;
      for(let k=0;k<3;k++) px[o+k]=Math.round(Math.min(Math.max(c[k],0),1)*255); px[o+3]=255; }
    if(!this.tex){ this.tex=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,this.tex); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE); }
    gl.bindTexture(gl.TEXTURE_2D,this.tex); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,N*N,N,0,gl.RGBA,gl.UNSIGNED_BYTE,px); gl.bindTexture(gl.TEXTURE_2D,null); this.bakes++; }
}

/* =====================================================================
   Predator Engine · living ecosystem (living/pe_fauna.js): class FaunaSystem (Fauna). One system for the life that moves around the world: gulls over the coast and
   the land by day (or paper planes), bats round the woods at dusk and at night, and schools of fish under the sea. Each flock follows a leader along a smooth,
   wandering loop; every animal trails the leader by its own delay and keeps its own offset, so the group streams and swirls like a real flock or school.
   All of it is worked out in the vertex shader from the time and the animal's number: no simulation on the CPU, one instanced draw per kind of animal.
   Spawned by time of day (birds by day, bats at dusk and at night), weather (fewer birds in rain, none in a storm), place (gulls over the coast, bats by the
   biggest forest, fish where the sea is deep enough, near the camera) and capped per tier. Settings: the Wildlife group.
     Fauna.report()   what is out now: kinds, counts, where
   Needs: tiers. Reaches the old engine object (R.engine) for the ground height, the bookmarks' named places and the frame. Draws into the scene before the water,
   so the sea refracts the fish and the under-water fog covers them. Cost: a few thousand small triangles; nothing when no animal is out.
   ===================================================================== */
const GEF_KINDS={bird:0,plane:1,bat:2,fish:3};
const GEF_VS=`#version 300 es
  precision highp float; precision highp int; uniform mat4 uVP; uniform float uTime; uniform vec4 uC,uP,uK;   /* uC = flock centre and loop radius; uP = loop speed, height range, spread, phase; uK = kind, count, size, wingbeats a second */
  ${GE_BEND} out vec3 vP; out vec3 vN; out float vShade, vTip;
  float fh(float n){ return fract(sin(n*12.9898+4.1414)*43758.5453); }
  /* the leader's loop round the centre: a wandering figure of eight that rises and dips */
  vec3 lead(float t){ float w=uP.x; return uC.xyz+vec3(cos(w*t)*uC.w+.35*uC.w*sin(w*t*2.3+uP.w), sin(w*t*1.7+uP.w)*uP.y, sin(w*t)*uC.w*.62+.3*uC.w*cos(w*t*1.4)); }
  void main(){ int id=gl_InstanceID, v=gl_VertexID; float s=float(id)+1., kind=uK.x, lag=fh(s)*2.6+fh(s+7.)*1.2, t=uTime-lag;
    vec3 p0=lead(t), p1=lead(t+.05), dir=normalize(p1-p0+1e-5);
    vec3 off=(vec3(fh(s+1.),fh(s+2.),fh(s+3.))-.5)*uP.z*vec3(1.,.5,1.); off+=vec3(sin(uTime*.7+s),sin(uTime*1.1+s*1.3)*.5,cos(uTime*.9+s*.7))*uP.z*.08;   /* its place in the group, drifting a little */
    if(kind>2.5) off.y=min(off.y,0.);
    vec3 pos=p0+off, rt=normalize(cross(dir,vec3(0.,1.,0.))+1e-5), up=cross(rt,dir); float sz=uK.z*(.8+.4*fh(s+5.));
    /* the body: 4 triangles. Birds and bats: a body and two flapping wings; paper planes: two folded wings, no flap; fish: a body and a tail that sways */
    float ph=uTime*uK.w*6.2832*(.9+.2*fh(s+9.))+s, fl=sin(ph); vec3 L;
    if(kind<2.5){ const vec3 B[12]=vec3[12](vec3(0.,0.,.6),vec3(-.08,0.,-.4),vec3(.08,0.,-.4), vec3(0.,0.,.6),vec3(.08,0.,-.4),vec3(0.,.02,-.3),
        vec3(-.08,0.,.15),vec3(-1.,0.,-.2),vec3(-.08,0.,-.25), vec3(.08,0.,.15),vec3(1.,0.,-.2),vec3(.08,0.,-.25));
      L=B[v]; if(v>=6){ float side=v<9?-1.:1., tip=abs(L.x)>.5?1.:0.; if(kind>.5&&kind<1.5){ L.y=abs(L.x)*.18; } else { float f=kind>1.5?fl*.9:fl*.7; L.y+=tip*f*.9; L.x*=1.-tip*abs(f)*.25; } } }
    else { const vec3 F[12]=vec3[12](vec3(0.,0.,.5),vec3(0.,.12,0.),vec3(0.,0.,-.35), vec3(0.,0.,.5),vec3(0.,0.,-.35),vec3(0.,-.1,0.),
        vec3(0.,0.,-.35),vec3(0.,.12,-.6),vec3(0.,-.12,-.6), vec3(0.,.05,.1),vec3(0.,0.,-.35),vec3(0.,-.05,.1));
      L=F[v]; L.x+=sin(ph*.5)*.12*(-L.z); }   /* the tail sways more than the head */
    vec3 wp=pos+(rt*L.x+up*L.y+dir*L.z)*sz; vP=wp; vN=normalize(up+rt*(L.x*.1)); vShade=fh(s+11.); vTip=kind<2.5?abs(L.x):0.;
    gl_Position=uVP*vec4(geBend(wp),1.); }`;
const GEF_FS=()=>GE_HEAD+`in vec3 vP; in vec3 vN; in float vShade, vTip; layout(location=0) out vec4 o0; ${GE_COMMON} uniform vec4 uK; uniform vec3 uAlb;
  void main(){ float dist=length(vP-uEye); vec3 V=(vP-uEye)/dist, n=normalize(vN); if(dot(n,V)>0.) n=-n; int ci; float sh=geShadow(vP,n,ci), nl=max(dot(n,uSunL),0.)*.8+.2;
    vec3 alb=uAlb*(.85+.3*vShade)*(uK.x<.5?1.-.7*smoothstep(.6,.95,vTip):1.), c=alb*(uSunC*nl*sh+mix(uAmbG,uAmbS,.6));
    if(uK.x>2.5){ vec3 H=normalize(uSunL-V); c+=uSunC*pow(max(dot(n,H),0.),40.)*.6*sh; }   /* fish: a silver glint */
    o0=vec4(geFog(c*uExp,V,dist),min(dist,4.9e4)); }`;
/* animals out per kind, by tier */
const GEF_CAP={'Extra Low':[16,12,30],'Low':[24,16,50],'Medium':[36,24,80],'High':[56,32,120],'Extra High':[72,40,160],'Super':[96,48,220]};
class FaunaSystem extends PESystem { static key='fauna'; static needs=['tiers'];
  constructor(){ super('living.fauna',{label:'Living ecosystem: birds, bats, fish',file:'living/pe_fauna.js',groups:['Wildlife'],isOn:P=>(P.wildlife??1)>0}); this.prog=null; this.failed=''; this.out=[]; this.drawn=0; }
  init(R){ this.R=R; const F=this;
    Object.assign(GameEngine,{ passFauna(X){ F.draw(this,X); } });
    Predator.pass({fn:'passFauna',sys:'living.fauna',label:'birds, bats, fish',reads:'P g geoOn',makes:'',at:105});
    R.commands.on('fauna',()=>this.report(),'what animals are out'); GE.fauna=()=>this.report(); }
  /* who is out this frame, and where */
  plan(G,P){ const k=P.wildlife??1, out=[]; if(!(k>0)||!G.HW) return out; const cap=GEF_CAP[this.R.tiers.now]||GEF_CAP.Medium, se=G.sunEl??.5, day=se>.02, dusk=se<.12;
    const wx=String(P.weather||'Off'), storm=/Storm|Thunder|Hurricane/i.test(wx), rain=/Rain|Drizzle|Snow|Sleet|Monsoon/i.test(wx);
    const A=n=>G.bmAnchor?G.bmAnchor(n):{x:0,z:0}, gh=(x,z)=>Math.max(G.hAt(x,z),G.baseWater?0:-1e9), eye=G.eye||[0,0,0];
    if(day&&!storm){ const n=Math.round(cap[0]*k*(rain?.4:1)), kind=P.flock===GE_FLOCKS[1]?GEF_KINDS.plane:GEF_KINDS.bird;
      const sh=A('shore'); if(sh) out.push({kind,n:Math.ceil(n*.6),c:[sh.x,gh(sh.x,sh.z)+34,sh.z,70],p:[.11,9,14,1.3],size:kind===1?.5:.7,beat:kind===1?0:2.6,alb:kind===1?[.9,.9,.86]:[.78,.78,.76]});
      const fx=Math.round(eye[0]/120)*120+60, fz=Math.round(eye[2]/120)*120-40; out.push({kind,n:Math.floor(n*.4),c:[fx,gh(fx,fz)+46,fz,90],p:[.08,12,18,4.1],size:kind===1?.5:.65,beat:kind===1?0:2.3,alb:kind===1?[.9,.9,.86]:[.72,.72,.7]}); }
    if(dusk&&!storm){ const fo=A('forest'); if(fo) out.push({kind:GEF_KINDS.bat,n:Math.round(cap[1]*k),c:[fo.x,gh(fo.x,fo.z)+18,fo.z,28],p:[.42,6,10,2.2],size:.32,beat:9,alb:[.06,.05,.05]}); }
    if(G.baseWater){ const cx=Math.round(eye[0]/30)*30, cz=Math.round(eye[2]/30)*30, bed=G.hAt(cx,cz), wl=G.waterAt?G.waterAt(cx,cz):0;   /* a school round the nearest 30 m mark, where the sea is deep enough */
      if(bed<-5&&eye[1]<12) out.push({kind:GEF_KINDS.fish,n:Math.round(cap[2]*k),c:[cx,Math.max(bed+2.5,Math.min(-2.5,bed*.4)),cz,9],p:[.32,1.2,5,.7],size:.28,beat:1.4,alb:[.55,.62,.7]}); }
    return out; }
  draw(G,X){ const {P,g,geoOn,VP,U}=X; this.drawn=0; if(!geoOn||!g||P.onWildlife===false) return; this.out=this.plan(G,P); if(!this.out.length) return;
    if(!this.prog&&!this.failed){ try{ this.prog=geProgram(GEF_FS(),GEF_VS); }catch(e){ this.failed=String(e&&e.message||e).slice(0,500); if(typeof PELog!=='undefined') PELog.add('wildlife shader',this.failed); } }
    if(!this.prog) return; target(g); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.bindVertexArray(emptyVAO);
    for(const f of this.out){ geUse(this.prog,{...U,uVP:VP,uTime:G.time,uC:f.c,uP:f.p,uK:[f.kind,f.n,f.size,f.beat],uAlb:f.alb}); gl.drawArraysInstanced(gl.TRIANGLES,0,12,f.n); this.drawn+=f.n; }
    gl.bindVertexArray(quadVAO); if(G.pm) G.pm('birds, bats, fish'); }
  report(){ return {out:this.out.map(f=>({kind:Object.keys(GEF_KINDS)[f.kind],n:f.n,at:f.c.slice(0,3).map(v=>Math.round(v))})),drawn:this.drawn,failed:this.failed}; }
}

/* =====================================================================
   Predator Engine · accessibility (gui/pe_access.js): class AccessSystem (Access). Text size: the panel, the readouts, the top bar and the debug box are scaled
   together (CSS zoom), so they can be read on a small phone or from across the room. Put back to normal when you leave the engine. The colour-blind help is the
   renderer's colour grade (renderer/pe_grade.js, setting "cblind"). Settings: uiText (GUI group). Command: text <size>.
   ===================================================================== */
const GE_UI_IDS=['panel','hud','top','dbg'];
class AccessSystem extends PESystem { static key='access'; static needs=[];
  constructor(){ super('gui.access',{label:'Accessibility: text size',file:'gui/pe_access.js',groups:['Tool']}); this.k=1; }
  init(R){ const A=this, G=R.engine;
    Predator.step('gui.access','text size of the panel and readouts',function(dt,t,P){ A.frame(P); },108);
    const d0=G.dispose; G.dispose=function(){ A.apply(1); return d0.apply(this,arguments); };   /* leaving the engine (or a resize) puts it back; the next frame sets it again */
    R.commands.on('text',k=>GE.set({uiText:+k}),'text <size>: text size of the panel and readouts (1 = normal)'); }
  frame(P){ const k=Math.max(.7,Math.min(2,+(P.uiText??1)||1)); if(Math.abs(k-this.k)>1e-3) this.apply(k); }
  apply(k){ this.k=k; if(typeof document==='undefined') return; for(const id of GE_UI_IDS){ const e=document.getElementById(id); if(e) e.style.zoom=k===1?'':String(k); } }
}

/* =====================================================================
   Predator Engine · core · the command channel (core/pe_commands.js): class CommandSystem (Cmd). One way in for a script, another page, a tuning app or a live
   session to change the scene while it runs. Every system signs in its own commands in its init; every GE.* call is a command too (ge.<name>).
     Cmd.on(name, fn, help)        sign in a command (systems do this in init, through R.commands)
     Cmd.run(name, ...args)        run one; a Promise for its result. Also as one line: Cmd.run('set hour 17.5'), Cmd.run('sea.force 7')
     Cmd.list(words)               the commands with their help (all, or those matching the words)
   From outside the page, the same commands as messages: {predator:'cmd', id, name, args} or {predator:'cmd', id, line:'set hour 17.5'}
     window.postMessage   from the page that opened or framed this one, or from the same origin; the answer goes back to the sender
     BroadcastChannel('predator-engine')   from another tab of the same site; the answer goes back on the channel
   Answers: {predator:'result', id, ok, result} or {predator:'result', id, ok:false, error}. Results are sent as plain data (JSON).
   Built in: set, get, goto, keys, help, systems, switch (a system's on/off switch), commands. Needs: nothing. Says on the event bus: cmd.run (when debugging).
   Cost: nothing until a command arrives.
   ===================================================================== */
class CommandSystem extends PESystem {
  static key='commands'; static needs=[];
  constructor(){ super('commands',{label:'Commands: one channel to drive the engine',file:'core/pe_commands.js'}); this.cmds=new Map(); this.runs=0; this.last=null; this.bc=null; }
  init(R){ this.R=R;
    /* every GE.* call, as ge.<name> */
    for(const k of Object.keys(GE)) if(typeof GE[k]==='function'&&k[0]!=='_') this.on('ge.'+k,(...a)=>GE[k](...a),'GE.'+k+'(...)');
    this.on('set',(k,v)=>typeof k==='object'?GE.set(k):GE.set({[k]:v}),'set key value, or set {key:value,...}: change settings live (numbers clamped, rebuilds when a setting needs one)');
    this.on('get',(...k)=>GE.get(k.length?k:undefined),'get key ...: current values (all when none)');
    this.on('goto',n=>GE.goto(n),'goto name: a bookmarked view');
    this.on('keys',(...w)=>GE.keys(w.join(' ')),'keys words: find settings by words');
    this.on('systems',()=>GE.systems(),'the engine\'s systems and the frame\'s order');
    this.on('switch',(name,on)=>{ const k='on'+String(name)[0].toUpperCase()+String(name).slice(1); return GE.set({[k]:on!==false&&on!=='off'&&on!==0}); },'switch system on|off: a system\'s debugging switch (terrain, water, plants, planet, boat...)');
    this.on('commands',(...w)=>this.list(w.join(' ')),'the commands with their help');
    this.on('help',()=>'Cmd.run(name, ...args) or a line such as "set hour 17.5". "commands" lists them all.','how to use the channel');
    GE.cmd=(...a)=>this.run(...a); GE.commands=w=>this.list(w);
    /* from the page that framed or opened this one, or the same origin */
    if(typeof window!=='undefined') window.addEventListener('message',e=>{ const d=e.data; if(!d||d.predator!=='cmd') return;
      const trusted=e.source===window.parent||e.source===window.opener||e.origin===location.origin; if(!trusted||!e.source) return;
      this.answer(d,r=>{ try{ e.source.postMessage(r,e.origin&&e.origin!=='null'?e.origin:'*'); }catch(_){} }); });
    /* from another tab of the same site */
    try{ this.bc=new BroadcastChannel('predator-engine'); this.bc.onmessage=e=>{ const d=e.data; if(d&&d.predator==='cmd') this.answer(d,r=>this.bc.postMessage(r)); }; }catch(e){ this.bc=null; } }
  on(name,fn,help=''){ this.cmds.set(name,{fn,help}); return ()=>this.cmds.delete(name); }
  list(words){ const rx=words?new RegExp(String(words).split(/\s+/).filter(Boolean).join('|'),'i'):null, out=[]; for(const [k,c] of this.cmds) if(!rx||rx.test(k+' '+c.help)) out.push({name:k,help:c.help}); return out; }
  /* "name a b c": each argument read as JSON where it parses (numbers, true, {...}), else as text */
  parse(line){ const p=String(line).trim().match(/("[^"]*"|\{.*\}|\[.*\]|\S+)/g)||[]; const name=p.shift(); return [name,...p.map(a=>{ try{ return JSON.parse(a); }catch(e){ return a; } })]; }
  async run(name,...args){ if(!args.length&&typeof name==='string'&&/\s/.test(name.trim())) [name,...args]=this.parse(name);
    const c=this.cmds.get(name); if(!c) throw new Error('no command "'+name+'" (try "commands")'); this.runs++; this.last={name,args,at:Date.now()};
    if(typeof GameEngine!=='undefined'&&GameEngine.events&&GameEngine.dbg) GameEngine.events.emit('cmd.run',{name});
    return await c.fn(...args); }
  async answer(d,send){ let r; try{ const v=d.line?await this.run(d.line):await this.run(d.name,...(d.args||[])); r={predator:'result',id:d.id,ok:true,result:v===undefined?null:JSON.parse(JSON.stringify(v))}; }
    catch(e){ r={predator:'result',id:d.id,ok:false,error:String(e&&e.message||e)}; } send(r); }
  report(){ return {commands:this.cmds.size,runs:this.runs,last:this.last,tabs:!!this.bc}; }
}

/* =====================================================================
   Predator Engine · main (engine/main.js): the one place systems are made and wired. Last file of the build.
   1. make: every system in the standard form is constructed here, in this order, with no arguments. A constructor sets up the system's own state and nothing else.
   2. wire: each system's init(R) is called. R holds every system by its key (R.assets, R.models, R.sound, R.sea, R.boat, R.tiers, R.spatial, R.log), the scheduler
      (R.core), the old engine object (R.engine, for the systems not yet in this form) and R.gl. A system keeps R and reaches the others only through it.
      A system that names a need this list does not make stops the engine here, at load, with a message that says which.
   To add a system: copy engine/_template/system.js into its folder, add the file to manifest.json before this one, and add one line below.
   Systems still in the old form (methods on the one engine object) are listed in engine/SYSTEMS.md; each move takes one out of there and adds a line here.
   ===================================================================== */
const Events=Predator.make(EventSystem);   /* the event bus: made first so every other system can subscribe in its init */
const Cmd=Predator.make(CommandSystem);       /* the command channel: scripts, other pages and live sessions drive the engine through it */
const PELog=Predator.make(CrashLog);        /* errors and the on-screen report */
const Tiers=Predator.make(TierSystem);      /* quality tier and the device snapshot */
const Spatial=Predator.make(SpatialIndex);  /* the shared spatial index (collision and culling queries) */
const Assets=Predator.make(AssetSystem);    /* fetch, unpack, cache */
const Models=Predator.make(ModelSystem);    /* glTF reader, animation clips */
const Sound=Predator.make(SoundSystem);     /* the mixer: Web Audio, the camera as listener, sounds in the world */
const Sea=Predator.make(SeaSim);            /* sea state and wave simulation */
const Boat=Predator.make(SeaBoat);          /* the patrol boat */
const BoatWake=Predator.make(SeaWake);      /* the wake behind the boat (a wave simulation in a window that follows it) */
const OcSurf=Predator.make(OceanSurface);    /* the one sea surface (camera-following mesh, the sea demo's shading) */
const GLS=Predator.make(GLStateCache);        /* the GL state cache under every pass: drops calls that change nothing */
const LightMgr=Predator.make(LightManager);
const Lamps=Predator.make(StreetLamps);       /* street lamps along the roads, on at dusk (v144) */  /* the light manager: point and spot lights, forward or deferred, and their glows */
const FrameT=Predator.make(FrameTimer);      /* what limits the frame rate: CPU, GPU or the screen's refresh */
const Deferred=Predator.make(DeferredLights); /* deferred lights: normal and colour layers, each light drawn over the pixels it reaches */
const SndWorld=Predator.make(SoundWorld);   /* what the world sounds like: ambience, engines, footsteps, life, thunder */
const Prewarm=Predator.make(ShaderPrewarm);  /* shader feature copies compiled ahead, in parallel: no hitch when a feature turns on */
const Costs=Predator.make(CostFinder);       /* what each feature costs on this device, measured by switching it off for a moment */
const GpuTest=Predator.make(GpuSpeedTest);    /* WebGL2 against WebGPU on this device, before any port (v149) */
const Ssao=Predator.make(SsaoSystem);        /* screen-space ambient occlusion (High tier and up) */
const FallLensFx=Predator.make(FallLens);     /* water running over the lens inside a waterfall (v143) */
const EPost=Predator.make(EnginePost);        /* the engine's own post chain (was the page's) */
const Grade=Predator.make(ColourGrade);     /* colour grading and colour-blind help (a look-up table for the post pass) */
const Planet=Predator.make(PlanetSystem);   /* the world on a sphere, the sea to the horizon, the view from space */
const Lights=Predator.make(LightingSystem); /* the sun's shadows, the spot light, the pass profiler */
const Plants=Predator.make(VegetationSystem); /* trees, bushes, grass: meshes, sprites, scattering, culling */
const TexComp=Predator.make(TexCompSystem); /* texture compression and the material texture arrays */
const Entities=Predator.make(EntitySystem); /* placed objects: build, update, draw */
const Input=Predator.make(InputSystem);     /* pointer painting and the brush */
const SkySys=Predator.make(SkySystem);     /* sky and clouds passes, cloud shadows, lens flares, the frame's light */
const Cars=Predator.make(CarSystem);       /* the car: model, physics, ramps and the race track */
const Props=Predator.make(PropSystem);     /* the sea stacks and the buoys */
const Prints=Predator.make(FootprintSystem); /* footprints, landings and rolling balls pressed into soft ground */
const Weather=Predator.make(WeatherSystem); /* rain, snow, hail, sand, ash: falling particles, haze and storm flashes */
const Fauna=Predator.make(FaunaSystem);     /* the living ecosystem: birds or paper planes, bats, fish */
const Access=Predator.make(AccessSystem);   /* accessibility: text size */
const Lens=Predator.make(CameraLens);        /* the walking camera and the lens presets */
const SeaSprayFx=Predator.make(SeaSpray);   /* spray, splashes, marine snow and dive bubbles */
/* systems spread over several files: each file adds its part (Predator.part); the fields only that system writes live in it, the rest stay on the engine object */
const WaterSys=Predator.make(Predator.partClass('water','water'));        /* lakes, rivers, falls, the under-water view, the sea probe */
const TerrainSys=Predator.make(Predator.partClass('terrain','terrain'));  /* heights each frame, editing, relief, the baked ground */
const RoadSys=Predator.make(Predator.partClass('roads','roads'));         /* roads: graded, meshed, drawn */
const PhysicsSys=Predator.make(Predator.partClass('physics','physics'));  /* collision queries and moving objects */
const CameraSys=Predator.make(Predator.partClass('camera','camera'));     /* bookmarks and named places (the rigs and fly camera are still old form) */
const PlayerSys=Predator.make(Predator.partClass('player','player'));
const FxSys=Predator.make(Predator.partClass('effects','effects'));
const GuiSys=Predator.make(Predator.partClass('gui','gui'));
const FrameSys=Predator.make(Predator.partClass('core.frame','frame'));    /* the frame's setup: buffers by size, camera and sun for the frame */
const RenderSys=Predator.make(Predator.partClass('renderer','renderer')); /* the frame: setup, final pass, TAA, auto exposure (the pass list is the core's) */              /* the read-out and the player overlay */       /* the effect object (particles and screen-space effects to join it) */     /* the player: walk, swim, fly, shots */
Predator.wire(GameEngine);
if(typeof GE!=='undefined') GE.uniforms=()=>Predator.uniformReport();   /* who gives which shared uniforms and shader flags */

