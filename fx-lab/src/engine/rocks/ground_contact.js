/* =====================================================================
   Predator Engine · rocks · soft ground contact (rocks/ground_contact.js): class GroundContactSystem (GroundContact). v181.
   Where a thing meets the ground, its colour fades into the ground's own colour, so a rock, a box or a road edge looks bedded in instead of stuck on.
   The plants have done this since v59 (vegetation/shaders.js, "Plants fade into the ground over"); this does the same for:
   rocks              the rocks on the land, dynamic rocks and smashed pieces (rocks/ge_rocks.js)
   floating objects   the floating and placed objects (entities/play.js) when they come down to the ground
   road edges         the outer strip of each road ribbon (roads/shaders.js) takes the ground's colour, across a share of the road's width
   How: the fragment's height above the ground is read from the height map (the same two triangles per cell the terrain mesh draws, as the road shader does), and
   the ground's colour from the baked ground (terrain/world.js, the macro texture the plants read). Below the fade height the surface colour is mixed toward the
   ground's colour, a little darker right at the contact. Optional soft edge: a dithered band at the contact line (fragments thinned out by a screen-space
   pattern as they near the ground), so the line where a rock enters the ground is ragged instead of a hard crease.
   One amount and one height per kind (settings group Ground contact); amount 0 is the old look exactly, and every kind starts at 0: on the test
   views (v181) the difference at a subtle amount was too small to call clearly better (bright rocks under a high sun barely change), so it is left to choose. Nothing is drawn twice: it is a few lines in each
   shader, two texture reads more per pixel where it is on.
   Shaders include GE_GC_GLSL (after GE_COMMON) and call geGround(alb,p), geGroundK(alb,p,k) or geGcDither(p); the draw adds GroundContact.u(U,kind).
   ===================================================================== */
const GE_GC_GLSL = `
  uniform sampler2D uGcT,uGcM; uniform vec4 uGcK;   /* x fade height or width, y dither band (m, 0 off), z ground bake ready, w amount */
  float geGcHT(vec2 xz){ float n=float(textureSize(uGcT,0).x); vec2 g=(xz/uS+.5)*n-.5; ivec2 c=ivec2(clamp(floor(g),0.,n-2.)); vec2 f=clamp(g-vec2(c),0.,1.);
    float a=texelFetch(uGcT,c,0).r, b=texelFetch(uGcT,c+ivec2(1,0),0).r, d=texelFetch(uGcT,c+ivec2(1,1),0).r, e=texelFetch(uGcT,c+ivec2(0,1),0).r; return f.x>=f.y?a+(b-a)*f.x+(d-b)*f.y:a+(d-e)*f.x+(e-a)*f.y; }
  vec3 geGcCol(vec3 p){ vec3 g=texture(uGcM,p.xz/uS+.5).rgb; return g*g; }
  /* mix toward the ground's colour by k (0..1), a little darker at full contact */
  vec3 geGroundK(vec3 alb,vec3 p,float k){ if(uGcK.z<.5||k<=0.) return alb; k=clamp(k,0.,1.); return mix(alb,geGcCol(p),k)*(1.-.25*k*k); }
  /* by height above the ground */
  vec3 geGround(vec3 alb,vec3 p){ if(uGcK.w<=0.||uGcK.z<.5) return alb; float h=p.y-geGcHT(p.xz); return geGroundK(alb,p,(1.-smoothstep(0.,uGcK.x,h))*uGcK.w); }
  /* the soft edge: fragments thinned out near the ground by a screen-space pattern (interleaved gradient noise) */
  void geGcDither(vec3 p){ if(uGcK.y<=0.) return; float h=p.y-geGcHT(p.xz); if(h>=uGcK.y) return;
    float r=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); if(r>max(h,0.)/uGcK.y*1.15) discard; }
`;
class GroundContactSystem extends PESystem {
  static key = 'groundContact';
  static needs = [];
  constructor() {
    super('terrain.groundContact', { label: 'Soft ground contact: rocks, objects and road edges fade into the ground', file: 'rocks/ground_contact.js', groups: ['Ground contact'] });
    this.P = {};
    this.n = {};
  }
  init(R) {
    this.R = R;
    this.G = R.engine;
    Predator.step('terrain.groundContact', 'ground contact: settings read', (dt, t, P) => {
      this.P = P;
    }, 5);
    R.commands.on('contact', () => this.report(), 'contact: the soft ground contact settings in use (rocks, objects, road edges)');
  }
  /* the uniforms for one draw: kind is 'rocks', 'objects' or 'roads' */
  u(U, kind, P) {
    P = P || this.P || {};
    const K = GE_GC_KIND[kind] || GE_GC_KIND.rocks, amt = P[K.a] ?? 0, ready = U && U.uGB && U.uGB[1] > 0 && U.uMac ? 1 : 0;
    this.n[kind] = amt > 0 && ready;
    return { uGcT: U.uT, uGcM: U.uMac || U.uT, uGcK: [Math.max(.01, P[K.h] ?? .5), K.d ? (P.gcDither ?? 0) : 0, ready, amt] };
  }
  report() {
    const P = this.P || {};
    return { rocks: { amount: P.gcRocks, height: P.gcRockH }, objects: { amount: P.gcObjects, height: P.gcObjH }, roadEdges: { amount: P.gcRoads, width: P.gcRoadW }, dither: P.gcDither, active: this.n };
  }
  line() {
    const P = this.P || {}, f = (a, h) => a > 0 ? `${a} over ${h}` : 'off';
    return `ground contact: rocks ${f(P.gcRocks, (P.gcRockH ?? 0) + ' m')} · objects ${f(P.gcObjects, (P.gcObjH ?? 0) + ' m')} · road edges ${f(P.gcRoads, Math.round((P.gcRoadW ?? 0) * 100) + '% of the width')} · soft edge ${P.gcDither > 0 ? P.gcDither + ' m' : 'off'}`;
  }
}
const GE_GC_KIND = { rocks: { a: 'gcRocks', h: 'gcRockH', d: 1 }, objects: { a: 'gcObjects', h: 'gcObjH', d: 1 }, roads: { a: 'gcRoads', h: 'gcRoadW', d: 0 } };
GameEngine.schema['Ground contact'] = { gcRocks: [0, 0, 1, .01, 'Rocks: fade into the ground (amount; 0 = the old look; try 0.6)'], gcRockH: [.45, .05, 3, .05, 'Rocks: fade height (m)'],
  gcObjects: [0, 0, 1, .01, 'Floating objects: fade into the ground (amount)'], gcObjH: [.4, .05, 3, .05, 'Floating objects: fade height (m)'],
  gcRoads: [0, 0, 1, .01, 'Road edges: fade into the ground (amount)'], gcRoadW: [.12, .02, .45, .01, 'Road edges: fade width (share of the road)'],
  gcDither: [0, 0, .5, .01, 'Soft edge at the contact: dithered band (m; 0 = off)'],
  _note: 'Where rocks, floating objects and road edges meet the ground their colour fades into the baked ground colour (as the plants do), with an optional dithered soft edge.' };
