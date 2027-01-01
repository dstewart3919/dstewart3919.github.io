/* What the land is covered with, from the grass at the ship's feet to about 150 km off, on worlds with air: which
   materials of the Material Manager lie where, by how green, how steep, how high and how far north it is, and how they
   give way to each other. Farther off the ground has the colours of the map alone (terrain_shader.js).
   Every material is looked up at two sizes that follow the distance, so that there is always something to see and
   never a pattern that repeats across the view: from high up a texture of leaves is a wood, one of stones a field of
   blocks. */
import * as THREE from 'three';
import { MATERIALS } from '../engine/materials.js';
import { COVER } from './atlas.js';
import { LOOK_OLD } from '../engine/settings.js';

/* the parts, in the order the shader knows them: what covers level ground from dry to wet, rock, what lies on it, and
   the four that are seen from above (assets/cover.webp) */
const PARTS = ['bare', 'sand', 'dry', 'grass', 'wood', 'rock', 'beds', 'moss', 'scree', 'snow', 'fir', 'bush', 'fields'];

const LOOKS = {
  earth: {
    bare: 'ground.soil',
    sand: 'own.dunes',
    dry: 'plant.dry_grass',
    grass: 'ground.grass',
    wood: 'cover.wood',
    rock: 'stone.rock_face',
    beds: 'stone.gneiss',
    moss: 'ground.mossy_cliff',
    scree: 'ground.gravel',
    snow: 'own.snow',
    fir: 'cover.fir',
    bush: 'cover.bush',
    fields: 'cover.fields',
  },
};

/* the worlds without a sea. dust: what lies everywhere; dunes; stones; open rock where the ground rises a little;
   walls;
   walls with beds in them; rubble under them; ice.
   mix: how much of the level ground is dunes, how much is stones, how strongly the beds show, how steep a slope has to
   be before the rock is bare (an old world without air is buried in its own dust, crater walls and all) tone: what its
   light makes of the map's colour: red, green, blue, and how much of the colour is left */
const dry = (dust, dunes, stones, plates, rock, beds, scree, ice, wide, mix, tone) => ({
  wide,
  mix,
  tone: tone || [1, 1, 1, 1],
  at: {
    bare: dust,
    sand: dunes,
    dry: stones,
    grass: plates,
    wood: plates,
    rock,
    beds,
    moss: rock,
    scree,
    snow: ice,
    fir: 'ground.grass',
    bush: 'cover.wood',
  },
});

const PAVE = 'ground.desert_pavement',
  GRAVEL = 'ground.gravel',
  DUST = 'ground.moon',
  FACE = 'stone.rock_face',
  CLIFF = 'stone.basalt_cliff';

// prettier-ignore
const WORLDS = {
  mars: dry('ground.mars', 'own.dunes', PAVE, 'stone.conglomerate', 'ground.sandstone_face', 'stone.gneiss', GRAVEL, 'ice.glacier', 0.55, [0.9, 0.7, 0.9, 0.115]),
  venus: dry(PAVE, 'own.dunes', 'own.lava', 'own.lava', CLIFF, CLIFF, GRAVEL, 'ice.ice', 0, [0.1, 1, 0.2, 0.1], [0.6, 0.65, 0.64, 0.38]),
  moon: dry(DUST, DUST, GRAVEL, GRAVEL, FACE, FACE, GRAVEL, 'ice.ice', 1, [0, 0.35, 0, 0.3]),
  mercury: dry(DUST, DUST, GRAVEL, GRAVEL, FACE, FACE, GRAVEL, 'ice.ice', 1, [0, 0.45, 0, 0.26]),
  ceres: dry(DUST, DUST, GRAVEL, GRAVEL, FACE, FACE, GRAVEL, 'ice.glacier', 0.8, [0, 0.3, 0, 0.28]),
  exo: dry('ground.soil', 'own.dunes', PAVE, 'stone.conglomerate', FACE, 'stone.gneiss', GRAVEL, 'ice.glacier', 0, [0.7, 0.8, 0.5, 0.115]),
};

const COVERS = {
  'cover.wood': { layer: COVER, mean: 0.0453 },
  'cover.fir': { layer: COVER + 1, mean: 0.0234 },
  'cover.bush': { layer: COVER + 2, mean: 0.1 },
  'cover.fields': { layer: COVER + 3, mean: 0.0902 },
};

// how broad a tile is, m, and how high its relief is against that, where the kit does not say
const LIFE = 2.6, // the ship is that much larger than life
  SIZE = {
    'own.dunes': [9, 0.05],
    'own.snow': [6, 0.05],
    'cover.wood': [96, 0.05],
    'cover.fir': [96, 0.05],
    'cover.bush': [96, 0.035],
    'cover.fields': [1540, 0.004],
    'ground.soil': [1.5, 0.016],
    'ground.gravel': [1.5, 0.03],
    'ground.moon': [20, 0.02],
    'ground.mars': [20, 0.03],
    'ground.grass': [1, 0.014],
    'plant.dry_grass': [1.2, 0.02],
  };

/** its uniforms. name: of the world */
export function lookOf(name, s = 1) {
  const W = WORLDS[name],
    L = W ? W.at : LOOKS[name];
  return {
    uLook: { value: !L || LOOK_OLD ? 0 : W ? 2 : 1 }, // 2: a world without a sea (dryLook)
    uDry: { value: new THREE.Vector4(...(W ? W.mix : [0, 0, 0, 0])) },
    uMip: { value: 0 },
    uVoN: { value: 0 }, // is this patch near a volcano at work?
    uWide: { value: W ? W.wide : 0 },
    uDryC: { value: new THREE.Vector4(...(W ? W.tone : [1, 1, 1, 1])) },
    // the nearest volcanoes at work: where, and how far their foot reaches, km. Their slopes are black
    uVo: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(1, 0, 0, 0)) },
    uGa: { value: new THREE.Vector3(1, 0, 0) }, // the map the ground's textures are laid out on
    uGb: { value: new THREE.Vector3(0, 1, 0) },
    uGo: { value: new THREE.Vector2() },
    uLm: {
      value: PARTS.map(p => {
        const id = (L && L[p]) || 'ground.soil',
          m = COVERS[id] || MATERIALS[id],
          [size, rel] = SIZE[id] || [m.meters || 2, Math.min(0.1, (m.depth || 0.05) / (m.meters || 2))];
        // 64 km over a power of two: see uGo in terrain.js
        return new THREE.Vector4(m.layer, m.mean, 64 / 2 ** Math.round(Math.log2((64000 * s) / (size * LIFE))), rel);
      }),
    },
  };
}

export const LOOK_GLSL = `
uniform float uLook;
uniform vec4 uDry; uniform vec4 uDryC; uniform float uWide, uVoN;
uniform vec3 uGa, uGb;
uniform vec2 uGo;
uniform vec4 uLm[13], uVo[4]; // layer, mean brightness, tile (km), relief
#ifdef PAINT
#define MIP 0.0
#else
uniform float uMip; // the picture is finer than the pixels the world is drawn in (tsr.js)
#define MIP uMip
#endif
float gAsh=0.0; // black ground round a volcano
float gRel=0.0; // the whole relief at the end of landLook or dryLook, km
float gBump; // the relief of what was looked up last, km
// one material on a flat map, at two sizes that follow the distance; each changes its size only while it does not show.
// most: it is never drawn larger than 2^most times its true size, or grass would turn into leaves as large as houses
vec4 part(vec4 M, vec2 q, float dist, float most){
  float l=clamp(log2(dist/(M.z*1.7)),0.0,most), a=2.0*floor(l*0.5+0.5), b=2.0*floor(l*0.5)+1.0, w=smoothstep(0.35,0.65,1.0-abs(l-a)), sa=M.z*exp2(a), sb=M.z*exp2(b);
  vec4 c=vec4(0.0);
  gBump=0.0;
  if(w>0.0){ vec4 t=texture(tGround,vec3(q/sa,M.x),MIP); c+=t*w; gBump+=t.a*sa*w; }
  if(w<1.0){ vec4 t=texture(tGround,vec3(vec2(0.8*q.x-0.6*q.y,0.6*q.x+0.8*q.y)/sb+0.37,M.x),MIP); c+=t*(1.0-w); gBump+=t.a*sb*(1.0-w); }
  gBump*=M.w;
  c.rgb=pow(c.rgb,vec3(2.2));
  return c;
}
// what is seen from above, at its true size; turned another way from one stretch to the next (s), so that it is not seen to repeat
vec4 above(vec4 M, vec2 q, float s){
  vec4 c=vec4(0.0);
  s=smoothstep(0.47,0.53,s);
  if(s<1.0) c+=texture(tGround,vec3(q/M.z,M.x),MIP)*(1.0-s);
  if(s>0.0) c+=texture(tGround,vec3(vec2(-0.6*q.x-0.8*q.y,0.8*q.x-0.6*q.y)/M.z+0.23,M.x),MIP)*s;
  gBump=c.a*M.z*M.w;
  c.rgb=pow(c.rgb,vec3(2.2));
  return c;
}
// the first on a wall: seen from two sides, with its beds level
vec4 wallPart(vec4 M, vec2 q, float z, vec2 w, float dist){
  vec4 c=vec4(0.0);
  float b=0.0;
  if(w.x>0.02){ c+=part(M,vec2(q.y,z),dist,9.0)*w.x; b+=gBump*w.x; }
  if(w.y>0.02){ c+=part(M,vec2(q.x,z),dist,9.0)*w.y; b+=gBump*w.y; }
  gBump=b/(w.x+w.y);
  return c/(w.x+w.y);
}
// lay one over the other: what stands higher shows first
void over(inout vec4 c, inout float bump, vec4 t, float w){
  float k=clamp((w-0.5)*3.2+0.5+(t.a-c.a)*1.1*(1.0-abs(w*2.0-1.0)),0.0,1.0);
  c=mix(c,t,k);
  bump=mix(bump,gBump,k);
}
vec3 tint(vec4 t, vec4 M, vec3 to, float k){ // a material, brought towards the colour the map has for the place
  float l=dot(to,vec3(0.3,0.6,0.1));
  return mix(t.rgb*clamp(l/M.y,0.45,2.4),t.rgb/M.y*to,k);
}
/* sat: the map's colour, linear. lp, wp: place, km (from the patch's middle; finer pattern's). q: on the flat map.
   Gives colour and normal; ao: how much sky it sees */
void landLook(vec3 up, vec3 N, vec3 lp, vec3 wp, vec2 q, float h, vec3 sat, float dist, float beach, inout vec3 alb, inout vec3 n, out float ao){
  float sl=1.0-clamp(dot(N,up),0.0,1.0), lat=up.z*up.z, lum=dot(sat,vec3(0.3,0.6,0.1));
  float n1=vno(WIDE*0.19), n2=vno(wp*1.25)*0.62+vno(wp*0.43+3.7)*0.38, n3=vno(wp*6.5), n4=dist<9.0 ? vno(wp*31.0) : 0.5;
  // green where the map has more green than red; and more so where it is level, in patches
  float green=smoothstep(1.10,0.74,sat.r/max(sat.g,1e-4)), wet=green*0.92+(n2-0.5)*0.95+(n3-0.5)*0.36+(n4-0.5)*0.16-sl*0.8;
  float line=(4.6-4.5*lat)*1.5+(n2-0.5)*0.7+(n3-0.5)*0.25, cold=smoothstep(line-0.5,line+0.5,h); // where the trees end
  wet-=cold*0.55+gAsh*0.9;
  float wood=smoothstep(0.52,0.62,wet+smoothstep(0.075,0.030,lum)*0.26-0.10)*(1.0-cold), grass=smoothstep(0.30,0.46,wet), dry=smoothstep(-0.02,0.16,wet);
  float sandy=smoothstep(0.03,0.12,sat.r-sat.b)*smoothstep(0.13,0.26,lum)*(1.0-smoothstep(0.03,0.10,sat.g-sat.r))*(1.0-smoothstep(0.05,0.14,sl));
  wood*=1.0-sandy; grass*=1.0-0.85*sandy; // an oasis is a rare thing
  vec3 lush=sat*(1.0+green*1.1);
  lush=mix(lush,dot(lush,vec3(0.3,0.6,0.1))*vec3(0.96,1.08,0.50),green*0.60); // leaves are yellower than the map, which was taken through the air
  // fields: on level ground, not too dry, cold or high, in the middle latitudes
  float farm=smoothstep(0.42,0.50,n1*0.55+n2*0.45+0.12*green)*smoothstep(0.10,0.30,green)*(1.0-smoothstep(0.010,0.035,sl))*smoothstep(0.24,0.34,abs(up.z))*(1.0-smoothstep(0.80,0.86,abs(up.z)))*smoothstep(0.022,0.040,lum)*(1.0-smoothstep(1.5,2.6,h))*(1.0-sandy)*(1.0-smoothstep(9.0,34.0,dist));
  vec3 to=lush;
  vec4 f=vec4(0.0);
  if(farm>0.0){
    f=above(uLm[12],q,n1);
    f.rgb*=clamp(dot(lush,vec3(0.3,0.6,0.1))/uLm[12].y,0.55,1.6);
    to=mix(lush,f.rgb,farm);
    wood*=1.0-farm;
  }
  vec4 c=vec4(sat,0.5);
  float bump=0.0, close=1.0-smoothstep(0.9,3.2,dist);
  gBump=0.0;
  if(dry<1.0 || sandy>0.0){
    if(sandy<1.0){ c=part(uLm[0],q,dist,9.0); c.rgb=tint(c,uLm[0],mix(sat,to,farm),0.75); bump=gBump; }
    if(sandy>0.0){ vec4 t=part(uLm[1],q,dist,5.0); t.rgb=tint(t,uLm[1],sat,0.85); over(c,bump,t,sandy); }
  }
  dry*=1.0-sandy;
  if(dry>0.0 && grass<1.0){ vec4 t=part(uLm[2],q,dist,9.0); t.rgb=tint(t,uLm[2],to*1.1,mix(0.55,0.9,farm)); over(c,bump,t,dry); }
  if(grass>0.0 && wood<1.0){
    vec4 t=part(uLm[3],q,dist,9.0);
    t.rgb=tint(t,uLm[3],to*(0.85+0.5*n3*(1.0-farm)),mix(0.45,0.9,farm));
    over(c,bump,t,grass);
  }
  // shrubs and single trees, where it is neither wood nor desert
  float bushes=smoothstep(0.02,0.20,wet)*(1.0-wood)*(1.0-farm)*(1.0-cold)*(1.0-sandy)*smoothstep(0.12,0.5,dist);
  if(bushes>0.0){
    vec4 t=above(uLm[11],q,n3);
    t.rgb=tint(t,uLm[11],lush*1.05,0.55);
    float w=bushes*mix(smoothstep(0.42,0.55,t.a),1.0,1.0-close);
    c=mix(c,t,w);
    bump=mix(bump,gBump,w);
  }
  if(farm>0.0 && close<1.0){ gBump=f.a*uLm[12].z*uLm[12].w; c=mix(c,f,farm*(1.0-close)); bump=mix(bump,gBump,farm*(1.0-close)); }
  if(wood>0.0){
    float fir=smoothstep(0.42,0.58,(lat-0.62)*2.2+0.5+(n1-0.5)*0.9+smoothstep(line-2.2,line-0.6,h)*0.6);
    vec4 t=vec4(0.0);
    float b=0.0;
    if(fir<1.0){ vec4 u=above(uLm[4],q,n3); u.rgb=tint(u,uLm[4],lush*mix(0.75,1.05,n2),0.55); t+=u*(1.0-fir); b+=gBump*(1.0-fir); }
    if(fir>0.0){ vec4 u=above(uLm[10],q,n3); u.rgb=tint(u,uLm[10],lush*0.62,0.45); t+=u*fir; b+=gBump*fir; }
    gBump=b;
    over(c,bump,t,wood);
  }
  // stone on what is steep, and what has come down from it below
  float bare=max(cold,1.0-green), rock=smoothstep(0.17,0.30,sl+(n3-0.5)*0.10+(n4-0.5)*0.05+cold*0.05), scree=smoothstep(0.06,0.13,sl+(n3-0.5)*0.06)*bare*(1.0-rock)*(1.0-sandy);
  if(scree>0.01){
    vec4 t=part(uLm[8],q,dist,9.0);
    t.rgb=tint(t,uLm[8],mix(vec3(0.17,0.16,0.15)*(1.0-0.8*gAsh),sat,0.55),0.5);
    over(c,bump,t,scree);
  }
  if(rock>0.0){
    vec2 w=vec2(abs(dot(N,uGa)),abs(dot(N,uGb)));
    w=w*w; w*=w; w/=max(w.x+w.y,1e-5);
    float warm=smoothstep(0.02,0.09,sat.r-sat.b)*(1.0-green), beds=smoothstep(0.42,0.58,n1*0.7+0.3*n2+0.35*warm-0.1), m=(1.0-cold)*green*smoothstep(0.42,0.24,sl)*smoothstep(0.35,0.6,n3);
    vec4 t=vec4(0.0);
    float b=0.0;
    if(beds<1.0){ t+=wallPart(uLm[5],q,h,w,dist)*(1.0-beds); b+=gBump*(1.0-beds); }
    if(beds>0.0){ vec4 u=wallPart(uLm[6],q,h+0.03*(n2-0.5),w,dist); u.rgb*=uLm[5].y/uLm[6].y; t+=u*beds; b+=gBump*beds; }
    gBump=b;
    vec3 stone=mix(vec3(0.155,0.145,0.135)*(0.75+0.5*n1)*(1.0-0.76*gAsh),sat*1.05,0.25+0.6*warm);
    t.rgb=tint(t,uLm[5],stone,0.7);
    if(m>0.01){ float gb=gBump; vec4 u=wallPart(uLm[7],q,h,w,dist); u.rgb=tint(u,uLm[7],lush,0.35); t=mix(t,u,m); gBump=mix(gb,gBump,m); }
    over(c,bump,t,rock);
  }
  // snow: on heights, the lower the farther north; not where it is too steep to lie
  float white=smoothstep(0.75,0.95,min(sat.r,min(sat.g,sat.b))/max(lum,0.01))*smoothstep(0.5,0.8,lum),
    snow=max(smoothstep(-0.25,0.35,h-(5.9-5.4*lat)*1.5+(n2-0.5)*1.1+(n3-0.5)*0.6-smoothstep(0.12,0.34,sl)*1.8),white*(1.0-smoothstep(0.24,0.42,sl)));
  if(snow>0.0){
    vec4 t=part(uLm[9],q,dist,9.0);
    t.rgb=mix(vec3(0.62,0.66,0.72),vec3(0.76,0.78,0.80),t.a)*(0.9+0.12*n3);
    over(c,bump,t,snow);
  }
  // large light and dark, so that no stretch is one colour
  c.rgb*=0.72+0.36*n2+0.20*n3;
  float k=1.0-beach;
  alb=mix(alb,c.rgb,k);
  ao=mix(1.0,0.66+0.5*c.a,k);
  gRel=bump;
  vec3 dpx=dFdx(lp), dpy=dFdy(lp), r1=cross(dpy,N), r2=cross(N,dpx);
  float dj=dot(dpx,r1), wall=smoothstep(0.35,0.12,abs(dj)/max(length(cross(dpx,dpy)),1e-20));
  vec3 g=dFdx(bump)*r1+dFdy(bump)*r2;
  float lim=abs(dj)*0.75; // no steeper than that, or a jump between two materials is a black line
  g*=min(1.0,lim/max(length(g),1e-20));
  n=normalize(mix(normalize((abs(dj)+1e-15)*N-sign(dj)*g*(1.0-0.7*beach)),N,wall));
}

// a material brought to the map's colour: its own light and dark, and a trace of its own hue
vec3 toned(vec4 t, vec4 M, vec3 to){ return to*mix(vec3(dot(t.rgb,vec3(0.3,0.6,0.1))),t.rgb,0.18)/M.y; }
// the same as landLook for worlds without a sea. ice: how much of it is frozen over
void dryLook(vec3 up, vec3 N, vec3 lp, vec3 wp, vec2 q, float h, vec3 sat, float dist, inout vec3 alb, inout vec3 n, out float ao){
  float sl=1.0-clamp(dot(N,up),0.0,1.0);
  float n1=vno(WIDE*0.085), n2=vno(wp*0.93)*0.6+vno(wp*0.33+3.7)*0.4, n3=vno(wp*4.7), n4=dist<9.0 ? vno(wp*23.0) : 0.5;
  float flat_=1.0-smoothstep(0.004,0.03,sl);
  float green=smoothstep(0.97,0.74,sat.r/max(sat.g,1e-4)); // a world with something growing on it
  vec4 c=vec4(0.0,0.0,0.0,0.5);
  float bump=0.0;
  gBump=0.0;
  float at=uDry.w, rock=smoothstep(at,at*1.9,sl+(n3-0.5)*0.07+(n4-0.5)*0.035), scree=smoothstep(at*0.45,at*0.95,sl+(n3-0.5)*0.045)*(1.0-rock);
  sat=mix(vec3(dot(sat,vec3(0.3,0.6,0.1))),sat,uDryC.w)*uDryC.rgb;
  if(rock<1.0){
    c=part(uLm[0],q,dist,9.0); c.rgb=toned(c,uLm[0],sat); bump=gBump;
    float dn=uDry.x*flat_*smoothstep(0.50,0.68,n1*0.65+n2*0.35)*(1.0-smoothstep(0.05,0.3,green));
    if(dn>0.01){
      vec4 t=part(uLm[1],q,dist,6.0);
      t.rgb=toned(t,uLm[1],sat*1.06);
      dn=smoothstep(0.25,0.75,dn);
      c=mix(c,t,dn);
      bump=mix(bump,gBump,dn);
    }
    // stones: more of them where nothing has covered them
    float st=uDry.y*(1.0-dn)*smoothstep(0.42,0.62,n3*0.45+n2*0.40+n4*0.15);
    if(st>0.01){ vec4 t=part(uLm[2],q,dist,9.0); t.rgb=toned(t,uLm[2],sat*0.94); over(c,bump,t,st); }
    // the rock itself, where the ground rises a little
    float pl=smoothstep(at*0.16,at*0.45,sl+(n3-0.5)*0.035+(n2-0.5)*0.02)*(1.0-scree)*(1.0-dn);
    if(pl>0.01){ vec4 t=part(uLm[3],q,dist,9.0); t.rgb=toned(t,uLm[3],sat*0.86); over(c,bump,t,pl*0.85); }
    if(scree>0.01){ vec4 t=part(uLm[8],q,dist,9.0); t.rgb=toned(t,uLm[8],sat*0.88); over(c,bump,t,scree); }
  }
  if(green>0.0 && rock<1.0){
    float wet=green*0.92+(n2-0.5)*0.95+(n3-0.5)*0.36+(n4-0.5)*0.16-sl*0.8, gr=smoothstep(0.10,0.34,wet), wd=smoothstep(0.46,0.62,wet);
    vec3 lush=sat*(1.0+green*0.7);
    if(gr>0.01 && wd<1.0){ vec4 t=part(uLm[10],q,dist,9.0); t.rgb=tint(t,uLm[10],lush*(0.85+0.5*n3),0.6); over(c,bump,t,gr); }
    if(wd>0.01){ vec4 t=above(uLm[11],q,n3); t.rgb=tint(t,uLm[11],lush*mix(0.75,1.05,n2),0.6); over(c,bump,t,wd); }
  }
  if(rock>0.0){
    vec2 w=vec2(abs(dot(N,uGa)),abs(dot(N,uGb)));
    w=w*w; w*=w; w/=max(w.x+w.y,1e-5);
    float bd=smoothstep(0.35,0.65,n1*0.6+n2*0.4)*step(0.3,uDry.z);
    vec4 t=vec4(0.0);
    float b=0.0;
    if(bd<1.0){ vec4 u=wallPart(uLm[5],q,h,w,dist); u.rgb=toned(u,uLm[5],sat*0.80); t+=u*(1.0-bd); b+=gBump*(1.0-bd); }
    if(bd>0.0){ vec4 u=wallPart(uLm[6],q,h+0.02*(n2-0.5),w,dist); u.rgb=toned(u,uLm[6],sat*0.84); t+=u*bd; b+=gBump*bd; }
    gBump=b;
    over(c,bump,t,rock);
  }
  // beds laid down one on the other: light and dark bands in every slope that cuts them
  float bands=uDry.z*smoothstep(0.03,0.14,sl);
  if(bands>0.01){
    float a=vno(vec3(h*3.1+n2*0.35,n1*3.0,2.0)), b=vno(vec3(h*11.0+n2*0.5,n1*5.0,7.0));
    c.rgb*=mix(1.0,0.62+0.52*a+0.28*b,bands);
  }
  c.rgb*=0.80+0.26*n2+0.14*n3;
  alb=c.rgb;
  ao=0.70+0.46*c.a;
  gRel=bump;
  vec3 dpx=dFdx(lp), dpy=dFdy(lp), r1=cross(dpy,N), r2=cross(N,dpx);
  float dj=dot(dpx,r1), wall=smoothstep(0.35,0.12,abs(dj)/max(length(cross(dpx,dpy)),1e-20));
  vec3 g=dFdx(bump)*r1+dFdy(bump)*r2;
  g*=min(1.0,abs(dj)*0.75/max(length(g),1e-20));
  n=normalize(mix(normalize((abs(dj)+1e-15)*N-sign(dj)*g),N,wall));
}
/* from high up: a world of craters looks the same at every size, so the dust's pits, tens of kilometres wide, stand in for
   what the map is too coarse for. It is fixed to the world, not to a flat map: from up here a new map would be seen to jump */
vec4 pits(vec3 P, vec3 w, float size){
  vec4 c=vec4(0.0);
  if(w.x>0.004) c+=texture(tGround,vec3(P.yz/size,uLm[0].x))*w.x;
  if(w.y>0.004) c+=texture(tGround,vec3(P.zx/size+0.31,uLm[0].x))*w.y;
  if(w.z>0.004) c+=texture(tGround,vec3(P.xy/size+0.67,uLm[0].x))*w.z;
  return c;
}
void wideLook(vec3 up, vec3 N, vec3 lp, float dist, float k, inout vec3 alb, inout vec3 n){
  vec3 dpx=dFdx(lp), dpy=dFdy(lp), r1=cross(dpy,N), r2=cross(N,dpx);
  float dj=dot(dpx,r1);
  vec3 P=up*6371.0, w=max(abs(up)-0.52,0.0);
  w/=w.x+w.y+w.z;
  float l=clamp(log2(dist/1.7),5.0,8.6), a=2.0*floor(l*0.5+0.5), f=smoothstep(0.35,0.65,abs(l-a)), s0=exp2(a), s1=exp2(2.0*floor(l*0.5)+1.0), bump=0.0;
  vec4 c=vec4(0.0);
  if(f<1.0){ vec4 t=pits(P,w,s0); c+=t*(1.0-f); bump+=t.a*s0*(1.0-f); }
  if(f>0.0){ vec4 t=pits(P,w,s1); c+=t*f; bump+=t.a*s1*f; }
  c.rgb=pow(c.rgb,vec3(2.2));
  k*=0.55+0.9*vno(up*9.0);
  k=min(k,1.0);
  alb*=mix(1.0,clamp(dot(c.rgb,vec3(0.3,0.6,0.1))/uLm[0].y,0.3,1.7),k*0.7);
  bump*=0.012*k;
  float wall=smoothstep(0.35,0.12,abs(dj)/max(length(cross(dpx,dpy)),1e-20));
  vec3 g=dFdx(bump)*r1+dFdy(bump)*r2;
  g*=min(1.0,abs(dj)*0.6/max(length(g),1e-20));
  n=normalize(mix(normalize((abs(dj)+1e-15)*n-sign(dj)*g),n,wall));
}
`;
