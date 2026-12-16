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
let GE_VF='';
const GE_NOCACHE={uMode:1};
function geProgram(fs,vs){ const P=vs===undefined?program(fs):program(fs,vs); P._src=[fs,vs===undefined?VS:vs]; P.cache={'':{p:P.p,u:P.u}}; P.vf=''; return P; }
/* a program's variant key keeps only the flags its own source mentions, so turning a feature on recompiles just the programs that use it */
function geVFKey(P){ if(P._vfIn!==GE_VF){ if(!P._fl){ P._fl=new Set(); for(const m of (P._src[0]+'\n'+(P._src[1]||'')).matchAll(/\bGE_([A-Z][A-Z0-9_]*)\b/g)) P._fl.add(m[1]); }
    P._vfIn=GE_VF; P._vfK=GE_VF.split(',').filter(f=>f&&P._fl.has(f)).join(','); } return P._vfK; }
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
const GE_SPOT_GLSL=`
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
  vec3 geSpot(vec3 p,vec3 n){
#ifdef GE_NOSPOT
    return vec3(0.);
#endif
    if(uSpP.w<.5) return vec3(0.); vec3 d=uSpP.xyz-p; float dl=length(d); vec3 L=d/dl;
    float sp=smoothstep(uSpD.w,uSpD.w+uSpK.x,dot(-L,uSpD.xyz)), nl=max(dot(n,L),0.); if(sp*nl<=0.) return vec3(0.);
    return uSpC*sp*nl*geGobo(-L)/(dl*dl+.3)*geSpotSh(p+n*(.025+.004*dl),4); }`;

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
const GameEngine={
  id:'game_engine', name:'Game Engine', tag:'Terrain editor · hybrid water · volumetric clouds · cascaded shadows',
  blurb:'A small terrain editor built from FX Lab’s best parts. The world is a set of 2D maps you can paint, import and export: height, material ids, springs and plants. Set whether the base is water (an ocean floor at a depth you choose, land is whatever rises above sea level) or land. Water is one hybrid system: a shallow-water simulation fills lakes, runs rivers downhill and over waterfalls into the sea, then bakes to a flow map when it settles so it costs nothing until you edit again. Mapping rules pick materials (beach by the shore, rock on steep slopes, snow up high, wet sand and wet rock at the water’s edge) with blend zones and swappable texture sets. Pick a tool, then drag on the terrain; pinch or wheel to zoom.',
  schema:{
    Tool:{ tool:{v:GE_TOOLS[0],options:GE_TOOLS,label:'Tool'}, brushR:[14,2,80,.5,'Brush radius (m)'], brushS:[1,.05,4,.05,'Brush strength (\u00d7)'], paintMat:{v:GE_MATS[4],options:GE_MATS,label:'Material to paint'}, roadType:{v:GE_ROADS[1],options:GE_ROADS,label:'Road to draw'}, roadW:[7,3,16,.5,'Road width (m)'],
      view:{v:GE_VIEWS[0],options:GE_VIEWS,label:'View'}, ioMap:{v:GE_IO[0],options:GE_IO,label:'Map for Import / Export'}, ioMax:[160,10,600,1,'Height image: white = m above base'] },
    World:{ world:{v:GE_WORLDS[0],options:GE_WORLDS,label:'Starting world',rebuild:1}, seed:{v:7,min:1,max:99,step:1,label:'Seed',rebuild:1}, span:{v:900,min:200,max:1800,step:20,label:'World size (m)',rebuild:1},
      baseWater:{v:true,label:'Base is water (off = base is land)'}, oceanDepth:[32,2,120,.5,'Ocean floor depth (m)'] },
    Water:{ waterMode:{v:GE_WMODE[0],options:GE_WMODE,label:'Simulation'}, simSteps:{v:3,min:1,max:8,step:1,label:'Sim steps per frame',keep:true}, springRate:[.5,0,3,.01,'Spring flow (\u00d7)'], friction:[.5,0,4,.01,'Flow friction (\u00d7)'], evap:[0,0,5,.01,'Evaporation (\u00d7)'],
      bakeThr:[3,.2,40,.1,'Bake when change per step < (×0.01 mm)'], bakeAfter:[40,5,300,1,'Bake anyway after (s)'],
      waterCol:'#0b7f90', absorb:[.2,.02,1.5,.01,'Depth absorption (per m of water)'], props:{v:true,label:'Sea stacks and floating buoys (from sea-state-ocean)'}, waveFloat:{v:true,label:'Shots, the player and cameras ride the waves (off: a flat sea level for the physics)'}, seaModel:{v:GE_SEAS[0],options:GE_SEAS,label:'Sea model (FFT ocean: three wave layers, sea state from the wind speed or the Sea state slider)'}, seaForce:{v:-1,min:-1,max:12,step:.1,label:'Sea state: Beaufort force 0 (calm) to 12 (hurricane); -1 = from the wind speed',when:P=>P.seaModel===GE_SEAS[1]}, boat:{v:false,label:'Patrol boat on the sea (from sea-state-ocean; camera mode "Boat" drives it and turns it on too)'}, fftRes:{v:'128 (phones)',options:['128 (phones)','256 (desktop)'],label:'FFT ocean: grid size',when:P=>P.seaModel===GE_SEAS[1]}, windSpeed:[14,0,30,.5,'Wind speed (m/s): waves, whitecaps, drift'], wind:[40,-180,180,1,'Wind direction (deg)'], waveH:{v:.3,min:0,max:2,step:.01,label:'Sea wave height at 10 m/s (m)',when:P=>P.seaModel!==GE_SEAS[1]}, waveL:{v:30,min:5,max:90,step:.5,label:'Sea wavelength (m)',when:P=>P.seaModel!==GE_SEAS[1]}, shoreFoam:[2,0,5,.05,'Shore foam and surf (\u00d7)'], swash:[1,0,3,.05,'Swash and wave run-up on the beach (\u00d7)'],
      foam:[1,0,3,.01,'Foam (\u00d7)'], foamSpeed:[3.4,.3,10,.05,'Foam starts at speed (m/s)'], refract:[.03,0,.12,.002,'Refraction (screen fraction)'], caustics:[.6,0,2,.01,'Caustics (\u00d7)'], shoreW:[10,2,20,.5,'Shoreline width (cells)'],
      planar:{v:true,label:'Planar reflection of land on the sea',keep:true} },
    'Erosion & relief':{ erosion:{v:.35,min:0,max:1,step:.01,label:'Rain erosion (0 = the old soft hills)',rebuild:1}, thermal:{v:.4,min:0,max:1,step:.01,label:'Talus slides',rebuild:1}, talus:{v:38,min:25,max:50,step:1,label:'Angle loose rock rests at (deg)',rebuild:1},
      reliefRes:{v:'1024',options:['256','512','1024'],label:'Finest erosion grid (cells a side)',rebuild:1}, relief:[1,0,2,.01,'Fine relief in the shading (\u00d7)'], occlusion:[.8,0,1,.01,'Shade in hollows'], scree:[.6,0,1.5,.01,'Scree, worn rock and damp gullies'] },
    'Plants on the ground':{ treeSpread:{v:.6,min:0,max:1,step:.01,label:'Spread trees out (0 = dense forests)'}, groundBlend:[.35,0,1.5,.01,'Plants fade into the ground over (m)'], roots:{v:true,label:'Root flare under trees and bushes'}, rootSize:[1,.4,2.5,.01,'Root flare size'] },
    'Effect object':{ orbFx:{v:'Chrome mirror (static cube map)',options:[],label:'Effect on the floating object'}, orbShape:{v:GE_ORB_SHAPES[0],options:GE_ORB_SHAPES,label:'Object model'}, orbCycle:[0,0,30,.5,'Change effect every (s; 0 = by hand)'], orbSpin:[1,0,4,.05,'Object spin (\u00d7)'], orbGlow:[1,0,4,.05,'Effect brightness (\u00d7)'],
      _note:'Effects from the FX Lab library, one at a time on the large floating object. Each effect starts on its own model (some have a special one: card, torus knot, cube); Object model swaps in the sphere, cube or torus for any effect. Bright parts bloom (Post \u00b7 Lens). The button "Next object effect" steps through them.' },
    'Lens (engine)':{ autoExp:{v:true,label:'Auto exposure (eases toward the scene\'s brightness, as sea-state-ocean does: a low sun no longer burns the sky and sea to white)',keep:true}, autoExpKey:{v:.28,min:.05,max:1.5,step:.01,label:'Auto exposure: key (higher = brighter)',when:P=>P.autoExp!==false}, taa:{v:true,label:'Temporal anti-aliasing (reuses the last frame: smooth edges, steady grass)'}, taaBlend:[.88,.5,.96,.01,'TAA: how much of the last frame is kept'], flare:{v:GE_FLARES[3],options:GE_FLARES,label:'Sun lens flare'}, flareI:[1,0,3,.05,'Flare strength (\u00d7)'], dof:[0,0,3,.05,'Depth of field (aperture; 0 = off)'], dofFocus:[0,0,2000,1,'Focus distance (m; 0 = whatever is at the centre)'], motionBlur:[0,0,1.5,.05,'Camera motion blur (shutter; 0 = off)'], chroma:[0,0,1,.01,'Chromatic aberration (0 = off)'],
      _note:'Bloom, HDR tone mapping (ACES, AgX, PBR Neutral), vignette and grain are in Post \u00b7 Lens and Post \u00b7 Color below. Anti-aliasing is in this panel (FXAA).' },
    'Light shafts and spot lights':{ shafts:{v:GE_SHAFTS[2],options:GE_SHAFTS,label:'Sun light shafts'}, shaftI:[.8,0,4,.05,'Shafts: strength (\u00d7)'], shaftSteps:[16,6,32,1,'Shafts: march steps (volumetric)'],
      shaftDist:[160,30,600,10,'Shafts: reach (m, volumetric)'], shaftG:[.72,0,.95,.01,'Shafts: forward scattering (g)'],
      spot:{v:GE_SPOTS[0],options:GE_SPOTS,label:'Player spot light (third and first person)'}, spotShadow:{v:true,label:'Spot light casts shadows (a depth map from the light; shares the sun shadow map, so up to 3 sun cascades)',when:P=>P.spot!=='Off'}, spotPower:[80,0,400,5,'Spot: power'], spotAngle:[1,.4,2.5,.05,'Spot: cone width (\u00d7)'],
      spotFog:[.5,0,3,.05,'Spot: dust in the beam'], spotDust:[.7,0,1,.01,'Spot: dust variation'], spotRange:[45,10,120,1,'Spot: beam reach (m)'],
      gobo:{v:GE_GOBOS[0],options:GE_GOBOS,label:'Gobo pattern'}, goboSpin:[.4,-3,3,.05,'Gobo: turn (rad/s)'],
      _note:'Light shafts from the Light Shafts example (screen-space, GPU Gems 3 ch.13) or after NVIDIA Volumetric Lighting (marches the sun shadow maps). The spot light comes from the Volumetric Spotlight example: in third or first person press Light (or L) to step through Flashlight, Volumetric beam and Gobo projector.' },
    Planet:{ planet:{v:true,label:'The world is a planet (pinch out to see it)'}, planetR:{v:100,min:5,max:400,step:1,label:'Planet radius (km)'}, planetSeed:{v:3,min:1,max:99,step:1,label:'Continents seed'}, hazeH:[600,100,3000,10,'Haze thins with height over (m)'], atmoScale:[1,.3,3,.05,'Atmosphere thickness (\u00d7)'], cloudSpeedP:[1,0,6,.05,'Planet cloud speed (\u00d7)'] },
    'Baked ground':{ macroRes:{v:'2048',options:['Off','1024','2048'],label:'Ground texture baked for distance'}, macroNear:[160,40,600,5,'Baked ground takes over from (m)'] },
    'Mapping rules':{ beachH:[4.5,0,14,.1,'Beach: up to (m above sea)'], rockSlope:[.36,.05,.9,.01,'Rock: slopes steeper than (0\u20131; 0.36 is about 50\u00b0)'], snowH:[95,10,400,1,'Snow: above (m) where no climate biome is painted'], blend:[3,1,8,.5,'Blend zone between textures (cells)'], blendN:[1.6,0,4,.05,'Blend edge noise (cells)'],
      steepRock:{v:true,label:'Painted areas: steep slopes still turn to rock'}, wet:[1,0,2,.01,'Wet shoreline (wet sand / wet rock)'],
      ...Object.fromEntries(GE_LAYERS.slice(1).map(l=>[l[1],{v:l[2],options:GE_TX(l[3]),label:l[0]+' texture'}])),
      texScale:[2.4,.5,8,.1,'Texture tile size (\u00d7)'], texBlend:[.4,0,1,.01,'Height blend at texture edges (0 = plain fade)'], texBump:[.06,0,.5,.01,'Extra relief where textures blend'], texNormal:[1,0,3,.05,'Normal map strength (\u00d7)'], parallax:[1.8,0,4,.05,'Parallax depth (\u00d7; ground, roads, objects)'], groundPom:{v:GE_POM[0],options:GE_POM,label:'Ground parallax (occlusion: near the camera the view is marched into the texture, so pebbles, ripples and stones stand out and hide what is behind them)',keep:true}, texRes:{v:'256',options:['256','512'],label:'Texture resolution',keep:true}, texCompress:{v:true,label:'Compress ground textures (ETC2 on phones, DXT5 on desktops: a quarter of the memory)',keep:true} },
    Climate:{ seaTemp:[26,-10,40,.5,'Temperature at sea level (°C)'], lapse:[.3,0,1,.01,'Colder with height (°C per m)'], tempVar:[4,0,15,.5,'Warm and cool patches (°C)'], rain:[.55,0,1,.01,'Rainfall (0 dry \u2013 1 wet)'], rainShadow:[1,0,3,.05,'Wet windward slopes, dry lee (uses wind direction)'],
      autoClimate:{v:true,label:'Re-apply biomes when these change'} },
    Plants:{ plants:{v:true,label:'Show plants'}, conifer:{v:GE_CONIFERS[0],options:GE_CONIFERS,label:'Conifer map grows'}, broadleaf:{v:'Broadleaf (oak)',options:GE_BROAD,label:'Broadleaf map grows'}, bush:{v:'Rounded shrub',options:DP.tree.BUSH_PRESETS,label:'Bush map grows'},
      grassType:{v:'Meadow grass',options:Object.keys(DP.grass.GRASS_PRESETS),label:'Grass'}, seaPlant:{v:'Giant kelp',options:Object.keys(DP.aquatic.AQUATIC_PRESETS),label:'Sea plant map grows'}, flowerType:{v:'Daisy',options:Object.keys(DP.flower.FLOWER_PRESETS),label:'Flower map grows'},
      grassClumps:[4,0,16,1,'Grass clumps per cell near the camera'], grassLen:[1.15,.4,4,.05,'Grass length (\u00d7)'], grassWid:[1.4,.5,5,.05,'Grass blade width (\u00d7)'], grassRange:[70,20,160,1,'Grass and flower range (m)'], flowerDensity:[1,0,3,.05,'Flower density (\u00d7)'],
      plantSeed:{v:7,min:1,max:999,step:1,label:'Plant seed (new shapes)'}, plantVariants:{v:3,min:1,max:4,step:1,label:'Variants per type',keep:true}, plantDetail:{v:'Medium',options:['Low','Medium','High'],label:'Plant detail (near; far plants use a simpler mesh)',keep:true},
      plantScale:[1.3,.4,2.5,.05,'Plant size (\u00d7)'], plantDensity:[1,0,3,.05,'Tree and bush density (\u00d7)'], treeDetail:{v:'Ultra',options:['Medium','High','Ultra'],label:'Tree model detail (near mesh)',keep:true}, treeDensity:[.35,0,1,.05,'Trees: how many (\u00d7)'], treeSize:[2,.5,3,.05,'Trees: size (\u00d7)'], grassFar:[.6,0,3,.05,'Far grass density (\u00d7)'] },
    'Sky & light':{ sky:{v:GE_SKY[0],options:GE_SKY,label:'Sky',keep:true}, atmRayleigh:[1,0,5,.05,'Atmospheric sky: Rayleigh (blue)'], atmMie:[1,0,20,.1,'Atmospheric sky: Mie (haze)'], atmMieG:[.76,0,.99,.01,'Atmospheric sky: sun halo (g)'], atmSun:[9,1,40,.5,'Atmospheric sky: sun intensity'], cloudQ:{v:'Low',options:['Low','Medium','High'],label:'Cloud quality',keep:true}, cloudMarch:[.65,.4,1.5,.01,'Cloud detail (march steps)'], hour:[10.5,0,24,.05,'Time of day (h)'], dayRun:{v:false,label:'Let the day run'}, daySpeed:[.25,.01,3,.01,'Day speed (h/s)'],
      coverage:[.42,0,1,.01,'Cloud coverage (0\u20131)'], cloudScale:[8,1,16,.5,'Cloud scale (world size vs clouds)'], cloudShadow:[.7,0,1,.01,'Cloud shadows'], cloudRise:{v:true,label:'Let the camera rise through the clouds'}, distFog:[650,0,3000,10,'Distance fog near the ground (m; 0 = off)'], fog:[.35,0,3,.01,'Haze (\u00d7)'], exposure:[1,.2,3,.01,'Terrain exposure (\u00d7)'] },
    Shadows:{ cascades:{v:3,min:0,max:4,step:1,label:'Cascades (0 = off)',keep:true}, shadowFar:[520,60,1500,5,'Shadow distance (m)'], pcf:[1.3,.5,3,.05,'Shadow softness (texels)'], bias:[.3,0,1.5,.01,'Bias (m)'] },
    'Player & physics':{ gravity:[18,1,40,.5,'Gravity (m/s\u00b2)'], shotSpeed:[34,5,90,1,'Shot speed (m/s)'], shotSize:[.45,.15,2.5,.05,'Shot radius (m)'], shotBounce:[.55,0,.95,.01,'Shot bounce'],
      prints:{v:true,label:'Footprints in soft ground (deep in wet sand, mud and snow; faint on dirt and grass; none on rock, roads and ice)'}, printDepth:{v:1,min:.2,max:3,step:.05,label:'Footprints: depth (\u00d7)',when:P=>P.prints!==false},
      printSettle:{v:true,label:'Footprints settle (dry sand slumps, mud oozes, water seeps into deep prints)',when:P=>P.prints!==false}, printRes:{v:GE_PRINT_RES[1],options:GE_PRINT_RES,label:'Footprints: detail (map size and how far round the player)',when:P=>P.prints!==false,keep:true},
      floaters:{v:true,label:'Floating objects (3 giant, the rest small)'}, playHud:{v:true,label:'Show buckets and physics in the read-out',keep:true} },
    Performance:{ perf:{v:'Auto (director)',options:['Auto (director)','All on','All off'],label:'Performance techniques',keep:true}, perfTarget:{v:25,min:15,max:120,step:5,label:'Target frame rate (the quality tiers are tuned to it; it no longer changes detail)',keep:true}, perfHud:{v:true,label:'Show what the director is doing',keep:true}, treeSprites:{v:true,label:'Far trees as flat sprites',keep:true}, groundNoise:{v:GE_NZ[0],options:GE_NZ,label:'Ground noise (the ground shader\'s colour drift and borders; Auto reads it from a small texture on a GPU and works it out on a software renderer)',keep:true} },
    'Car and camera rigs':{ car:{v:false,label:'Car on the road (the Rig & Motion Lab supercar laps the first closed road; the car cameras turn it on too)'}, carModel:{v:GE_CARS[0],options:GE_CARS,label:'Car',when:P=>P.car||P.camMode===GE_CAM[4]},
      carSpeed:{v:1,min:.3,max:1.5,step:.05,label:'Pace (\u00d7 a top speed of 56 m/s; corners, braking and acceleration follow)',when:P=>P.car||P.camMode===GE_CAM[4]}, carJump:{v:true,label:'Kicker ramp on the fastest straight',when:P=>P.car||P.camMode===GE_CAM[4]}, carPause:{v:false,label:'Pause the car',when:P=>P.car||P.camMode===GE_CAM[4]},
      carRig:{v:GE_RIG_NAMES[0],options:GE_RIG_NAMES,label:'Car camera (CAM 01\u201335)',when:P=>P.camMode===GE_CAM[4]}, shotLen:{v:4.6,min:2,max:12,step:.5,label:'Director: shot length (s)',when:P=>P.camMode===GE_CAM[4]&&P.carRig===GE_RIG_NAMES[0]}, rigShake:{v:1,min:0,max:2,step:.05,label:'Camera shake and vibration (\u00d7)',when:P=>P.camMode===GE_CAM[4]}, camFx:{v:true,label:'Screen effects (speed blur, colour fringe, letterbox, hit flash)',when:P=>P.camMode===GE_CAM[4]},
      _note:'Camera mode "Car cameras (rigs)" films the car with the Camera Systems Lab rigs: 13 mounts on the body, chase, loose chase, left behind, drone, helicopter, orbit, fly on rail, trackside TV, dolly, top down, the falls backdrop, the waterfall flyby, a game 3rd-person and 1st-person camera (drag for free look, Aim to zoom), six cinematic moves (crane, whip pan, dolly zoom, bullet time, tracking car, flyover reveal) and a director that cuts between them. Spin out, Hit and Recoil are on the on-screen bar; one shared shake (trauma) drives the game cameras and the hit flash.' },
    Waterfalls:{ falls:{v:true,label:'Waterfall curtains (found in the water simulation wherever a river drops over a cliff)'}, fallStyle:{v:GE_FALL_STYLES[0],options:GE_FALL_STYLES,label:'Water style (from the Waterfalls demo)',when:P=>P.falls!==false},
      fallSpray:{v:1,min:0,max:2,step:.05,label:'Spray and drops (\u00d7)',when:P=>P.falls!==false}, fallMist:{v:1,min:0,max:2,step:.05,label:'Mist (\u00d7)',when:P=>P.falls!==false}, rainbow:{v:.8,min:0,max:2,step:.05,label:'Rainbow in the spray (\u00d7; shows with the sun behind you)',when:P=>P.falls!==false} },
    Camera:{ camMode:{v:GE_CAM[0],options:GE_CAM,label:'Camera mode (double-tap the view to switch)'}, flyDive:{v:true,label:'Fly camera can dive under water'}, camDist:[560,15,2400000,1,'Camera distance (m; pinch out as far as the whole planet)'], orbit:[.75,-3.14,3.14,.01,'Orbit (rad)'], pitch:[26,4,85,.5,'Pitch°'], tx:[10,-900,900,.5,'Target X (m)'], tz:[10,-900,900,.5,'Target Z (m)'], ty:[0,0,400,1,'Target height above the ground (m)'], fov:[50,25,90,1,'Field of view°'], autoOrbit:[.012,0,.3,.002,'Auto orbit (rad/s)'],
      meshRes:{v:'Full (256)',options:['Full (256)','Half (128)'],label:'Terrain mesh',keep:true}, meshLod:{v:true,label:'Terrain detail levels (fewer triangles on flat and far ground; the shading keeps full detail; the water keeps every vertex)',keep:true}, meshErr:{v:3,min:.25,max:8,step:.25,label:'Terrain detail levels: largest shape error allowed (pixels; the per-pixel shading hides it)',when:P=>P.meshLod!==false,keep:true}, aa:{v:true,label:'Anti-aliasing (FXAA)',keep:true} }
  },
  postDefaults:{bloom:.5,bloomThresh:1.35,rays:.15,raySamples:40,vignette:.15,sharpen:.25},
  presets:{ 'Island demo: ocean, waterfall, streams':{}, 'Racer and waterfalls (car cameras, director)':{world:GE_WORLDS[4],baseWater:true,car:true,camMode:GE_CAM[4],carRig:GE_RIG_NAMES[0],autoOrbit:0}, 'Racer: waterfall flyby':{world:GE_WORLDS[4],baseWater:true,car:true,camMode:GE_CAM[4],carRig:'Waterfall flyby',autoOrbit:0},
    'Boat: drive the patrol boat':{boat:true,camMode:GE_CAM[5],autoOrbit:0}, 'Boat on the FFT ocean, Force 5':{boat:true,camMode:GE_CAM[5],autoOrbit:0,seaModel:GE_SEAS[1],seaForce:5}, 'Racer: loose chase':{world:GE_WORLDS[4],baseWater:true,car:true,camMode:GE_CAM[4],carRig:'Loose chase',autoOrbit:0}, 'Racer: game 3rd person (drag to look)':{world:GE_WORLDS[4],baseWater:true,car:true,camMode:GE_CAM[4],carRig:'3rd person (game)',autoOrbit:0}, 'Racer: bullet time':{world:GE_WORLDS[4],baseWater:true,car:true,camMode:GE_CAM[4],carRig:'Bullet time',autoOrbit:0}, 'Racer on the island ring road':{world:GE_WORLDS[0],car:true,camMode:GE_CAM[4],carRig:GE_RIG_NAMES[0],autoOrbit:0}, 'Waterfalls: anime':{fallStyle:'Anime'}, 'Waterfalls: silky':{fallStyle:'Silky'}, 'Waterfalls: glow (night)':{fallStyle:'Glow',hour:21.5}, 'Waterfall close-up':{camDist:170,tx:78,tz:52,orbit:2.2,pitch:14,autoOrbit:0}, 'Stream to the sea':{camDist:190,tx:238,tz:-290,orbit:1.3,pitch:20,autoOrbit:0}, 'Ring road and flowers':{camDist:110,tx:250,tz:150,orbit:.4,pitch:16,autoOrbit:0}, 'Marsh':{camDist:160,tx:-160,tz:200,orbit:-.6,pitch:20,autoOrbit:0},
    'Sculpt: raise land':{tool:GE_TOOLS[2],autoOrbit:0}, 'Paint: add a spring':{tool:GE_TOOLS[9],autoOrbit:0},
    'River valley (base is land)':{world:GE_WORLDS[1],baseWater:false,camDist:300,pitch:28,tx:0,tz:0}, 'Archipelago':{world:GE_WORLDS[2],camDist:330,pitch:30,tx:0,tz:0}, 'Blank ocean (sculpt your own)':{world:GE_WORLDS[3],tool:GE_TOOLS[2],autoOrbit:0,tx:0,tz:0,brushR:40,brushS:2.5},
    'Blank land (sculpt your own)':{world:GE_WORLDS[3],baseWater:false,tool:GE_TOOLS[2],autoOrbit:0,tx:0,tz:0,brushR:40,brushS:2.5},
    'Textures: tropical':{beachSet:'Sand ripples',grassSet:'Lawn',forestSet:'Leaf litter',rockSet:'Mossy cliff',waterCol:'#10a0a8'}, 'Textures: volcanic':{beachSet:'Desert pavement',grassSet:'Moss carpet',rockSet:'Volcanic scoria',forestSet:'Pine needles',dirtSet:'Dried mud'},
    'Textures: arid':{beachSet:'Desert dunes',grassSet:'Dry grassland',rockSet:'Cliff strata',dirtSet:'Red clay'}, 'Textures: alpine (low snow line)':{snowH:38,rockSet:'Granite rock face',grassSet:'Patchy grass',forestSet:'Pine needles',snowSet:'Wind-carved snow'},
    'Map: materials':{view:GE_VIEWS[2]}, 'Map: temperature':{view:GE_VIEWS[8]}, 'Map: moisture':{view:GE_VIEWS[9]}, 'Climate: ice age':{seaTemp:9}, 'Climate: hot and dry':{seaTemp:34,rain:.2}, 'Climate: wet tropics':{seaTemp:30,rain:.9}, 'Map: shoreline':{view:GE_VIEWS[5]}, 'Map: water depth + springs':{view:GE_VIEWS[3]}, 'Map: flow':{view:GE_VIEWS[4]},
    'Sunset':{hour:18.5}, 'Night':{hour:23.5}, 'Always simulate (no baking)':{waterMode:GE_WMODE[1]} },
  buttons:[ ['Regenerate world',()=>{ GameEngine.regen=true; GameEngine.build(state.game_engine.fx); }], ['Settle water',()=>GameEngine.settle(state.game_engine.fx,500)], ['Drain water',()=>GameEngine.drain()], ['Next camera mode',()=>GameEngine.playCycle(state.game_engine.fx)], ['Next object effect',()=>GameEngine.orbNext(state.game_engine.fx,1)], ['Next spot light',()=>GameEngine.spotNext(state.game_engine.fx)], ['Time each pass (30 frames)',()=>GameEngine.profStart()], ['Clear shots',()=>{ GameEngine.balls=[]; }], ['Apply climate (materials + plants)',()=>GameEngine.applyClimate(state.game_engine.fx,true)],
    ['Random plants',()=>{ state.game_engine.fx.plantSeed=1+Math.floor(Math.random()*998); }], ['Import map',()=>GameEngine.importMap(state.game_engine.fx)], ['Export map',()=>GameEngine.exportMap(state.game_engine.fx)] ],
  init(){ const N=GE_N;
    const TVS=`#version 300 es
      precision highp float; precision highp int; precision highp sampler2D; invariant gl_Position; uniform sampler2D uT; uniform mat4 uVP; ${GE_GRID} ${GE_BEND} out vec3 vP;
      void main(){ bool e; ivec2 c=geCell(e); vec2 xz=geXZ(c,e); float h=texelFetch(uT,c,0).r; if(geT>0.){ xz=mix(xz,geXZ(geC1,e),geT); h=mix(h,texelFetch(uT,geC1,0).r,geT); } vP=vec3(xz.x,h,xz.y); gl_Position=uVP*vec4(geBend(vP),1.); }`;
    const WVS=`#version 300 es
      precision highp float; precision highp int; precision highp sampler2D; uniform sampler2D uT,uW; uniform mat4 uVP; uniform float uTime; ${GE_GRID} ${GE_WAVES} ${GE_BEND} out vec3 vP; out vec2 vQ;
      void main(){ bool e; ivec2 c=geCell(e); vec4 t=texelFetch(uT,c,0); float d=texelFetch(uW,c,0).r, y;
        if(d>.01) y=t.r+d; else if(t.a>.5&&t.r<-.5) y=0.; /* open sea the simulation keeps dry (its outer rim): the sea is still there */ else { float s=0., k=0.; /* dry vertex: continue the neighbours' water level so the surface meets the bank at the true waterline */
          for(int i=0;i<4;i++){ ivec2 q=clamp(c+(i==0?ivec2(-1,0):i==1?ivec2(1,0):i==2?ivec2(0,-1):ivec2(0,1)),ivec2(0),ivec2(uN-1)); float dn=texelFetch(uW,q,0).r; if(dn>.01){ s+=texelFetch(uT,q,0).r+dn; k+=1.; } }
          y=k>0.?min(s/k,t.r):t.r-1.; }
        vec2 xz=geXZ(c,e), g; float cr; vQ=xz;
#ifdef GE_FFTSEA
        if(!e){ float cs=uS/float(uN)*float(uStride); vec3 lod=log2(max(vec3(cs)/(uFL.xyz/uFL.w),vec3(1.))); vec3 fd=geFD(xz,lod)*t.a*smoothstep(.3,4.,d); xz+=fd.xz; y+=fd.y; }   /* choppy: the FFT moves the surface sideways too, filtered to the mesh's spacing */
#else
        if(!e) y+=geWave(xz,uTime,g,cr)*t.a*smoothstep(.3,4.,d);
#endif
        vP=vec3(xz.x,y,xz.y); gl_Position=uVP*vec4(geBend(vP),1.); }`;
    this.p={
      /* ---- water simulation (virtual pipes). W = depth, velocity xz, foam · Fl = outflow to -x,+x,-z,+z ---- */
      flux:frag(`uniform sampler2D uT,uW,uFl; uniform float uDt,uL,uDamp; uniform int uN,uOpen;
        void main(){ ivec2 c=ivec2(gl_FragCoord.xy); float h=texelFetch(uT,c,0).r, d=texelFetch(uW,c,0).r, Hs=h+d; vec4 f=texelFetch(uFl,c,0), nf=vec4(0.);
          for(int k=0;k<4;k++){ ivec2 q=c+(k==0?ivec2(-1,0):k==1?ivec2(1,0):k==2?ivec2(0,-1):ivec2(0,1)); float Hn;
            if(q.x<0||q.y<0||q.x>=uN||q.y>=uN) Hn=uOpen==1?h-.3:Hs; else Hn=texelFetch(uT,q,0).r+texelFetch(uW,q,0).r;
            nf[k]=max(0.,f[k]*uDamp+uDt*uL*9.81*(Hs-Hn)); }
          float ov=(nf.x+nf.y+nf.z+nf.w)*uDt; o=nf*(ov>1e-9?min(1.,d*uL*uL/ov):0.); }`),
      depth:frag(`uniform sampler2D uT,uW,uFl; uniform float uDt,uL,uSea,uSrc,uEvap,uFoamV,uS; uniform int uN,uOpen; uniform vec4 uPour;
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
          o=vec4(d,v,foam); }`),
      act:frag(`uniform sampler2D uA,uB,uT; uniform int uMode;
        void main(){ ivec2 c=ivec2(gl_FragCoord.xy)*16; float s=0.; for(int y=0;y<16;y++) for(int x=0;x<16;x++){ ivec2 q=c+ivec2(x,y);
            if(uMode==0) s+=abs(texelFetch(uA,q,0).r-texelFetch(uB,q,0).r)*(1.-step(.5,texelFetch(uT,q,0).a)); else s+=texelFetch(uA,q,0).r; } o=vec4(s/256.); }`),
      shore:frag(`uniform sampler2D uT,uW,uSrcT; uniform vec2 uDir; uniform int uFirst; uniform float uRad;
        void main(){ vec2 tx=uDir/vec2(textureSize(uW,0)), s=vec2(0.); float ws=0.; for(int i=-6;i<=6;i++){ vec2 uv=vUv+tx*float(i)*uRad/6., m; float k=exp(-float(i*i)*.09);
            if(uFirst==1){ float wet=smoothstep(.01,.05,texture(uW,uv).r); m=vec2(wet,wet*texture(uT,uv).a); } else m=texture(uSrcT,uv).rg; s+=m*k; ws+=k; } o=vec4(s/ws,0.,1.); }`),
      /* ---- sky ---- */
      skyGen:geProgram(RL_HEAD+`in vec2 vUv; out vec4 o; uniform vec3 uSunL,uSunC; ${FXR.glsl.cam} ${RL_SKY}
        void main(){ vec3 rd=rayDir(vUv), c=skyCol(rd); float mu=dot(rd,uSunL);
          /* the bright haze round the sun (Mie forward scattering, as in the atmospheric sky), fading below the horizon and once the sun has set */
          c+=uSunC*.018*.4224/pow(max(1.5776-1.52*mu,1e-3),1.5)*smoothstep(-.05,.1,rd.y)*smoothstep(-.2,.05,uSunL.y); o=vec4(c,1.); }`),
      bgCube:geProgram(GE_HEAD+`in vec2 vUv; layout(location=0) out vec4 o0; ${FXR.glsl.cam} uniform samplerCube uSkyCube; void main(){ o0=vec4(textureLod(uSkyCube,rayDir(vUv),0.).rgb,6e4); }`),
      bgTex:geProgram(GE_HEAD+`in vec2 vUv; layout(location=0) out vec4 o0; uniform sampler2D uS; void main(){ o0=vec4(texture(uS,vUv).rgb,6e4); }`),
      final:geProgram(GE_HEAD+`in vec2 vUv; out vec4 o; ${FXR.glsl.cam} uniform sampler2D uScene,uCl,uM,uSky; uniform samplerCube uSkyCube; uniform vec2 uPx,uClK,uDF; uniform vec4 uSlab,uLens,uFl; uniform vec3 uFlC,uSkyTD; uniform float uFogSky; uniform vec3 uPRo,uPF,uPR,uPU; uniform sampler2D uLx; uniform vec3 uLxK; uniform float uNight,uDeep,uWB,uFade,uAE; ${GE_WAVES} ${GE_UW} uniform float uTime,uUWb; uniform vec3 uSunC2;
#ifdef GE_FFTSEA
        uniform sampler2D uFC;
#endif
        /* the sea surface exactly as the water mesh draws it: the waves at the mesh's own vertices (uUWg = cell size, half the map, N, stride), faded by the ocean mask and
           the depth there as the mesh's vertex shader fades them, blended across the cell. The waterline and the swimmer then agree with what is on screen. */
        uniform sampler2D uWT,uWW; uniform vec4 uUWg;
        float uwVert(ivec2 c){ vec2 x=(vec2(c)+.5)*uUWg.x-uUWg.y; vec4 t=texelFetch(uWT,c,0); float d=texelFetch(uWW,c,0).r, k=t.a*smoothstep(.3,4.,d); if(k<=0.) return 0.;
#ifdef GE_FFTSEA
          vec3 lod=log2(max(vec3(uUWg.x*uUWg.w)/(uFL.xyz/uFL.w),vec3(1.))); vec2 u=x; for(int i=0;i<3;i++){ vec3 dd=textureLod(uFD,vec3(u/uFL.x,0.),lod.x).xyz+textureLod(uFD,vec3(u/uFL.y,1.),lod.y).xyz; u=x-dd.xz; } return geFD(u,lod).y*k;
#else
          vec2 g; float cr; return geWave(x,uTime,g,cr)*k;
#endif
        }
        float uwLevel(vec2 x){ if(max(abs(x.x),abs(x.y))>uUWg.y) return uUW.y;   /* past the map the sea is the planet's flat surface */
          float st=uUWg.w, N=uUWg.z; vec2 u=(x+uUWg.y)/uUWg.x-.5, i0=floor(u/st)*st, f=clamp((u-i0)/st,0.,1.); ivec2 c=ivec2(clamp(i0,vec2(0.),vec2(N-1.))), e=ivec2(int(st));
          ivec2 c1=min(c+ivec2(e.x,0),ivec2(int(N)-1)), c2=min(c+ivec2(0,e.y),ivec2(int(N)-1)), c3=min(c+e,ivec2(int(N)-1));
          return uUW.y+mix(mix(uwVert(c),uwVert(c1),f.x),mix(uwVert(c2),uwVert(c3),f.x),f.y)*uUW.z; }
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
        vec3 S(vec2 uv){ vec4 q=texture(uScene,uv); q.a=Dn(uv); if(q.a>5.5e4) return q.rgb; float f=max(uFogSky>.5?fadeK(q.a):0.,dfK(q.a)); return f>0.?mix(q.rgb,fogSky(uv),f):q.rgb; }
        vec3 SW(vec2 uv){ return uwApply(S(uv),uv,Dn(uv),uwSide(uv)<0.?1.:0.,false); }
        /* drops left on the lens after surfacing: each refracts the image behind it, with a small highlight */
        vec3 uwDrops(vec2 uv,vec3 col,float sc,float seed){ vec2 asp=vec2(uAspect,1.), p=uv*asp*sc+vec2(0.,uTime*.02*sc/7.), id=floor(p), f=fract(p)-.5; vec3 h=fract(sin(vec3(id.x*71.3+id.y*17.9+seed)*vec3(12.9898,78.233,37.719))*43758.5453);
          if(h.z>uUW.w) return col; vec2 c=(h.xy-.5)*.5; float r=mix(.12,.3,h.x*h.y); vec2 q=(f-c)/r; float d2=dot(q,q); if(d2>=1.) return col;
          float z=sqrt(1.-d2); vec2 off=-q*(1.-z*.6)*r/(asp*sc)*1.6; vec3 dc=SW(uv+off)*(.78+.3*z)+vec3(1.)*pow(max(0.,1.-length(q-vec2(-.35,.4))*2.2),4.)*.6; return mix(col,dc,1.-smoothstep(.8,1.,d2)); }
        void main(){ vec4 m=texture(uScene,vUv); m.a=Dn(vUv); float fd=m.a<5.5e4?max(uFogSky>.5?fadeK(m.a):0.,dfK(m.a)):1.; vec3 col=S(vUv);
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
          o=vec4(col*uAE,1.); }   /* auto exposure (ge_exposure.js) */`),
      csBake:geProgram(RL_HEAD+`in vec2 vUv; out vec4 o; uniform vec3 uSunL; uniform float uHalf;
        void main(){ vec2 xz=(vUv*2.-1.)*uHalf+uSunL.xz*(700./max(uSunL.y,.15)), cp=xz/700.*1.4; o=vec4(1.-.85*smoothstep(.5,.85,fbm(vec3(cp,1.7),5))); }`),   /* the skybox's cloud pattern, seen from below a 700 m ceiling and slid along the sun */
      /* ---- roads: a ribbon on the ground, textured along its length ---- */
      road:geProgram(GE_HEAD+`in vec3 vP; in vec4 vU; in float vL,vF; layout(location=0) out vec4 o0; ${GE_COMMON} uniform sampler2D uT,uW; uniform sampler2DArray uMat,uMat2; uniform float uNrm,uPar;
        void main(){ vec2 uc=vP.xz/uS+.5; float wd=texture(uW,uc).r; if(wd>.03&&texture(uT,uc).r+wd>vP.y+.03) discard;
          vec3 q=vec3(vU.x,vU.y,floor(vL+.5)); vec2 tg=normalize(vU.zw); float dq=length(vP-uEye); vec3 Vq=(vP-uEye)/dq;
          /* parallax: the lookup slides toward the eye by the surface's own height (ruts, stones and cracks stand in relief) */
          vec2 gx=dFdx(q.xy)*.6, gy=dFdy(q.xy)*.6;   /* the road's texture is read a little sharper than the screen footprint asks (anisotropic filtering does the rest) */
          if(dq<70.&&uPar>0.) for(int pi=0;pi<2;pi++) q.xy+=vec2(dot(-Vq.xz,vec2(-tg.y,tg.x)),dot(-Vq.xz,tg))/max(-Vq.y,.22)*min(1.,max(-Vq.y,0.)/.22)*(textureGrad(uMat,q,gx,gy).a-.5)*uPar*.03*(1.-smoothstep(35.,70.,dq));   /* at a grazing view the slide shrinks to nothing: a camera a hand's width off the road (splitter, bumper) used to see the lines smeared sideways */   /* parallax in two steps, so deep ruts and cracks stand up without smearing */
          vec4 t=textureGrad(uMat,q,gx,gy), m=textureGrad(uMat2,q,gx,gy); vec2 nx=(m.xy*2.-1.)*uNrm; vec3 n=normalize(vec3(0.,1.,0.)+vec3(-tg.y,0.,tg.x)*nx.x+vec3(tg.x,0.,tg.y)*nx.y);
          float dist=length(vP-uEye); vec3 V=(vP-uEye)/dist; int ci; float sh=geShadow(vP,n,ci), nl=max(dot(n,uSunL),0.), ro=m.b; vec3 alb=pow(t.rgb,vec3(2.2))*mix(1.,m.a,.6);
          float spec=pow(max(dot(n,normalize(uSunL-V)),0.),mix(12.,160.,1.-ro))*(1.-ro)*(1.-ro)*.6*nl*sh;
          vec3 c=alb*(uSunC*nl*sh+geSpot(vP,n)+mix(uAmbG,uAmbS,n.y*.5+.5))+uSunC*spec; o0=vec4(geFog(c*uExp,V,dist),smoothstep(0.,.06,vU.x)*smoothstep(1.,.94,vU.x)*smoothstep(0.,1.,vF)); }`,`#version 300 es
        precision highp float; precision highp sampler2D; layout(location=0) in vec4 aP; layout(location=1) in vec4 aU; uniform sampler2D uT; uniform mat4 uVP; uniform float uS; uniform vec3 uEye; ${GE_BEND} out vec3 vP; out vec4 vU; out float vL,vF;
        /* the ground's height exactly as the terrain mesh draws it: the same two triangles per cell, not a smooth lookup. The ribbon then never dips under a triangle it lies on */
        float hT(vec2 xz){ float n=float(textureSize(uT,0).x); vec2 g=(xz/uS+.5)*n-.5; ivec2 c=ivec2(clamp(floor(g),0.,n-2.)); vec2 f=clamp(g-vec2(c),0.,1.);
          float a=texelFetch(uT,c,0).r, b=texelFetch(uT,c+ivec2(1,0),0).r, d=texelFetch(uT,c+ivec2(1,1),0).r, e=texelFetch(uT,c+ivec2(0,1),0).r; return f.x>=f.y?a+(b-a)*f.x+(d-b)*f.y:a+(d-e)*f.x+(e-a)*f.y; }
        void main(){ vec3 p=vec3(aP.x,max(hT(aP.xy),aP.z),aP.y); p.y+=.02+length(p-uEye)*.0015;   /* 2 cm (was 7): the land under a road now sits 4 cm below it (roadSeat), so the ribbon no longer has to be held clear of it, and low cameras are not left looking under its edge */ vP=p; vU=aU; vL=floor(aP.w); vF=fract(aP.w)/.49; gl_Position=uVP*vec4(geBend(p),1.); }`),
      /* ---- terrain ---- */
      tDepth:geProgram(`#version 300 es
        precision highp float; in vec3 vP; out vec4 o; void main(){ o=vec4(0.); }`,TVS),
      terrain:geProgram(GE_HEAD+`in vec3 vP; layout(location=0) out vec4 o0; ${GE_COMMON}
        uniform sampler2D uT,uW,uSh,uPlants,uPlants2; uniform vec4 uMA[${GE_NL}],uMB[${GE_NL}],uPal[${GE_NL}],uBrush; uniform vec4 uSw; uniform float uBeachH,uRockS,uSnowH,uBlend,uBlendN,uCaust,uWetI,uClipY; uniform int uView,uSteep,uN,uClip;
        uniform sampler2DArray uMat,uMat2; uniform sampler2D uRel,uRelM,uMac; uniform vec3 uMacD; uniform int uBake; uniform float uHB,uBump,uLodD,uNrm,uPar,uPom,uUnder,uRelK,uRelO,uRelS; uniform vec3 uTS; float gH,gDist,gRo,gAo; vec3 gN,gE; vec2 gNx,gPo;${GE_PRINT_FS}${GE_NOISE_T}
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
          col*=1.-.42*wet; ro=mix(ro,.06,wet); if(swS>0.) col=mix(col,col*vec3(.72,.9,.94),swS*.6);
          ${GE_PRINT_MAIN}int ci; float shd=geShadow(vP,n,ci)*prS, nl=max(dot(n,uSunL),0.); vec3 sun=uSunC*nl*shd+geSpot(vP,n);
          if(uUW.x>.5&&du>0.) sun*=exp(-uUWs*du/max(uUWr.y,.2));   /* the water column dims the sun on the seabed (the view from above gets its absorption from the water shader) */
          if(du>.03){ vec2 cp=vP.xz*.55; float ca=noise(vec3(cp+uTime*.35,uTime*.5)), cb=noise(vec3(cp*1.7-uTime*.3+4.,uTime*.4)); sun*=1.+pow(max(1.-abs(ca-cb)*2.,0.),8.)*uCaust*3.*exp(-du*.2)*smoothstep(.03,.5,du); }
          float spec=pow(max(dot(n,normalize(uSunL-V)),0.),mix(12.,160.,1.-ro))*(1.-ro)*(1.-ro)*.6*nl*shd;   /* dry ground barely glints; wet ground shines */
          float t3=tx*3., ao=clamp(1.-((texture(uT,uc-vec2(t3,0.)).r+texture(uT,uc+vec2(t3,0.)).r+texture(uT,uc-vec2(0.,t3)).r+texture(uT,uc+vec2(0.,t3)).r)*.25-t.r)/(cell*3.)*1.5,.4,1.); ao*=mix(1.,rl.z,uRelO);
          vec3 lit=col*(sun*mix(1.,ao,.35)+mix(uAmbG,uAmbS,n.y*.5+.5)*ao)+uSunC*spec; if(prW>0.) lit+=uAmbS*1.4*prW*(.03+.97*pow(1.-max(dot(n,-V),0.),5.));   /* water seeped into a print mirrors the sky */ bool fin=uView==0||uView==7;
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
          o0=vec4(fin?geFog(lit*uExp,V,dist):lit,min(dist,4.9e4)); }`,TVS),
      /* ---- water surface ---- */
      water:geProgram(GE_HEAD+`in vec3 vP; in vec2 vQ; layout(location=0) out vec4 o0; ${GE_COMMON} ${GE_WAVES}
${GE_SEASUN}
        uniform sampler2D uT,uW,uSh,uScene,uPl,uFallM; uniform samplerCube uSkyCube; uniform vec2 uRes; uniform vec3 uWCol; uniform float uAbs,uFoamI,uFoamV,uRefr,uPlanar,uWindK,uShoreF,uLodD; uniform vec3 uRefD;
        vec3 skyRefl(vec3 R){ vec3 c=textureLod(uSkyCube,R,0.).rgb; if(uSkyMode==0){
            if(uRefD.y>.05){ float a=dot(texture(uSkyF,vec2(.5,.85)).rgb,vec3(.3,.6,.1)), b=dot(textureLod(uSkyCube,uRefD,3.).rgb,vec3(.3,.6,.1)); c*=clamp((a+.02)/(b+.02),.5,1.8); }
            float z=dot(R,uCamF); if(z>.05){ vec2 uv=vec2(dot(R,uCR)/uAspect,dot(R,uCU))/z*uZoom*.5+.5, e=smoothstep(0.,.22,uv)*smoothstep(1.,.78,uv); c=mix(c,texture(uSkyF,clamp(uv,0.,1.)).rgb,e.x*e.y); } } return c; }
        float rip(vec2 p){ return noise(vec3(p,uTime*.6))+.5*noise(vec3(p*2.3+5.,uTime*.9)); }
        vec2 ripG(vec2 p){ float e=.12, c=rip(p); return vec2(rip(p+vec2(e,0.))-c,rip(p+vec2(0.,e))-c)/e; }
        float foamPat(vec2 p){ return smoothstep(.42,.7,noise(vec3(p*1.1,uTime*.25))*.6+noise(vec3(p*2.7+3.,uTime*.4))*.4); }
        void main(){ vec2 uv=clamp(vP.xz/uS+.5,0.,1.); vec4 t=texture(uT,uv), w=texture(uW,uv), sh=texture(uSh,uv); float dW=vP.y-t.r; if(dW<0.) discard; if(texture(uFallM,uv).r>.5) discard;   /* a waterfall curtain is drawn here (ge_falls.js) */
          float dist=length(vP-uEye); vec3 V=(vP-uEye)/dist; vec2 suv=gl_FragCoord.xy/uRes;
          vec3 ng=normalize(cross(dFdx(vP),dFdy(vP))); if(ng.y<0.) ng=-ng;
          float oc=t.a*smoothstep(.2,3.5,dW), fade=1./(1.+dist*.006); vec2 wg, wdir=vec2(cos(uWind),sin(uWind)); float crest, wh=geWave(vQ,uTime,wg,crest);
          /* flow map: two phases of the ripple and foam patterns slide along the baked velocity and cross-fade */
          vec2 fl=w.gb+wdir*uWindK*1.3*t.a; float sp=length(w.gb), ph=uTime*.35, p0=fract(ph), p1=fract(ph+.5), bl=abs(p0-.5)*2.;
          vec2 rg=dist<uLodD*2.5?mix(ripG(vP.xz*.9-fl*p0*1.4),ripG(vP.xz*.9-fl*p1*1.4+3.7),bl)*(.25+.5*min(sp,3.))*.45:vec2(0.);
          vec3 n=normalize(mix(vec3(0.,1.,0.),ng,min(fade*1.5,1.))+vec3(-wg.x*oc-rg.x,0.,-wg.y*oc-rg.y)*fade);   /* far off, the mesh's own facets flatten out as the open sea's waves do, so the two match */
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
          col=mix(col,(uSunC*(.25+.75*shd)*max(uSunL.y*.8+.2,0.)*.32+uAmbS*.9)*uExp,foam);
          bool und=uEye.y<vP.y-.01;
          if(und){   /* seen from below (sea-state-ocean's underside): the sky through Snell's window, total internal reflection outside it, foam as a pale underside */
            vec3 nu=-n; float NdV=dot(nu,-V); if(NdV<.03){ nu=normalize(nu-V*(.03-NdV)); NdV=dot(nu,-V); }
            vec3 Tr=refract(V,nu,1.333), Rf=reflect(V,nu), below=uwScatter(Rf,max(uUW.y-vP.y,0.)+2.);
            if(dot(Tr,Tr)<1e-4) col=below; else { float Ft=.02+.98*pow(1.-max(dot(Tr,-nu),0.),5.); vec3 Tu=Tr; Tu.y=max(Tu.y,0.);
              col=(skyRefl(normalize(Tu+vec3(0.,.001,0.)))+uSunC*uExp*pow(max(dot(Tr,uSunL),0.),900.)*6.)*(1.-Ft)+below*Ft; }
            col=mix(col,uUWc*2.5+uSunC*uExp*.03*max(uSunL.y,0.),foam*.8); }
          o0=vec4(mix(texture(uScene,suv).rgb,und?col:geFog(col,V,dist),smoothstep(0.,.3,dW)),min(dist,4.9e4)); }   /* the first 30 cm of water thins out to nothing, so the waterline is soft, not a cut */`,WVS),
      /* ---- plants: DynamicPlants meshes (bark + leaf cards, grass clumps, sea plants), instanced, bending in the wind ---- */
      pBake:geProgram(`#version 300 es
        precision highp float; in vec3 vN,vC; in vec2 vUv; out vec4 o; uniform sampler2D uTex; uniform int uMode;
        void main(){ vec3 alb=vC; if(uMode>0){ vec4 t=texture(uTex,vUv); if(uMode==2&&t.a<.35) discard; alb*=pow(t.rgb,vec3(2.2)); } o=vec4(sqrt(alb*(.5+.5*clamp(normalize(vN).y*.5+.5,0.,1.))),1.); }`,`#version 300 es
        precision highp float; layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec3 aC; layout(location=3) in vec2 aUV; uniform vec2 uBx; out vec3 vN,vC; out vec2 vUv;
        void main(){ vN=aN; vC=aC; vUv=aUV; gl_Position=vec4(aP.x/uBx.x,aP.y/uBx.y*2.-1.,-aP.z/uBx.x*.5,1.); }`),
      pSprite:geProgram(GE_HEAD+`in vec3 vW; in vec2 vUv; layout(location=0) out vec4 o0; uniform sampler2D uTex; ${GE_COMMON}
        void main(){ vec4 t=texture(uTex,vUv); if(t.a<.45) discard; vec3 alb=t.rgb*t.rgb; float dist=length(vW-uEye); int ci; float sh=geShadow(vW,vec3(0.,1.,0.),ci);
          vec3 c=alb*(uSunC*(.5+.3*max(uSunL.y,0.))*sh+geSpot(vW,normalize(uEye-vW))*.8+mix(uAmbG,uAmbS,.75)); o0=vec4(geFog(c*uExp,(vW-uEye)/dist,dist),min(dist,4.9e4)); }`,`#version 300 es
        precision highp float; layout(location=0) in vec3 aP; layout(location=3) in vec2 aUV; layout(location=5) in vec4 aI0; layout(location=6) in vec4 aI1; uniform mat4 uVP; uniform vec3 uEye; uniform vec2 uSpr; ${GE_BEND} out vec3 vW; out vec2 vUv;
        void main(){ vec3 d=uEye-aI0.xyz; vec2 r=normalize(vec2(d.z,-d.x)+1e-5); vec3 p=aI0.xyz+vec3(r.x,0.,r.y)*(aP.x*uSpr.x*aI1.x)+vec3(0.,aP.y*uSpr.y*aI1.x,0.); vW=p; vUv=aUV; gl_Position=uVP*vec4(geBend(p),1.); }`),
      pDepth:geProgram(GE_HEAD+`in vec2 vUv; uniform sampler2D uTex; uniform int uMode; void main(){ if(uMode==2&&texture(uTex,vUv).a<.4) discard; }`,GE_PVS),
      plant:geProgram(GE_HEAD+`in vec3 vW,vN,vC; in vec2 vUv; in float vH; layout(location=0) out vec4 o0; uniform sampler2D uTex,uMac; uniform vec2 uGB; uniform int uMode,uClip; uniform float uClipY; ${GE_COMMON}
        void main(){ if(uClip==1&&vW.y<uClipY) discard; vec3 alb=vC; if(uMode>0){ vec4 t=texture(uTex,vUv); if(uMode==2&&t.a<mix(.4,.1,smoothstep(30.,140.,length(vW-uEye)))) discard; alb*=pow(t.rgb,vec3(2.2)); }
          /* where a plant meets the ground it takes the ground's own colour (from the baked ground texture) and a little contact shade, so trunks and blades grow out of the land instead of cutting into it */
          if(uGB.y>0.&&vH<uGB.x){ vec3 g=texture(uMac,vW.xz/uS+.5).rgb; float k=1.-smoothstep(0.,uGB.x,vH); alb=mix(alb,g*g,k*uGB.y)*(1.-.3*k*k); }
          vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n; int ci; float sh=geShadow(vW,n,ci), dist=length(vW-uEye), nl=max(dot(n,uSunL),0.);
          if(uMode!=1) nl=nl*.7+.3*max(dot(-n,uSunL),0.)+.08;   /* leaves and blades let some light through */
          vec3 c=alb*(uSunC*nl*sh+geSpot(vW,n)+mix(uAmbG,uAmbS,n.y*.5+.5)); o0=vec4(geFog(c*uExp,(vW-uEye)/dist,dist),min(dist,4.9e4)); }`,GE_PVS)
    };
    this.veg={sets:[],queue:[],total:0,sig:'',tex:{},cnt:[0,0,0,0,0,0]}; this.tx={res:0,sig:[],queue:[],tile:[],depth:[],fix:[]};
    this.T=fbo(N,N,{fmt:FULL,filter:gl.LINEAR}); this.W=dfbo(N,N,{fmt:FULL,filter:gl.LINEAR}); this.Fl=dfbo(N,N,{fmt:FULL,filter:gl.NEAREST}); this.Sh=dfbo(N,N,{filter:gl.LINEAR});
    this.A1=fbo(16,16,{fmt:FULL,filter:gl.NEAREST}); this.A2=fbo(1,1,{fmt:FULL,filter:gl.NEAREST});
    this.plT=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,this.plT); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,N,N,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    for(const k of ['TEXTURE_MIN_FILTER','TEXTURE_MAG_FILTER']) gl.texParameteri(gl.TEXTURE_2D,gl[k],gl.LINEAR); for(const k of ['TEXTURE_WRAP_S','TEXTURE_WRAP_T']) gl.texParameteri(gl.TEXTURE_2D,gl[k],gl.CLAMP_TO_EDGE);
    this.plT2=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,this.plT2); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,N,N,0,gl.RGBA,gl.UNSIGNED_BYTE,null); for(const k of ['TEXTURE_MIN_FILTER','TEXTURE_MAG_FILTER']) gl.texParameteri(gl.TEXTURE_2D,gl[k],gl.LINEAR); for(const k of ['TEXTURE_WRAP_S','TEXTURE_WRAP_T']) gl.texParameteri(gl.TEXTURE_2D,gl[k],gl.CLAMP_TO_EDGE);
    this.atlas=FXR.shadowAtlas(2048); this.sky=FXR.refl.cube(256); this.envSig='';
    this.Tbuf=new Float32Array(N*N*4); this.HW=new Float32Array(N*N); this.OC=new Uint8Array(N*N);
    this.time=0; this.ot=0; this.frameN=0; this.brush=[0,0,-9]; this.act=0; this.live=true; this.calm=0; this.liveT=0; this.state='';
  },
};
