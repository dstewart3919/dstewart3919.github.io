/* The land's materials, worked out once and kept (v118). After Unreal Engine's Runtime Virtual Texturing.
   What the ground is made of at a place (landlook.js: grass, wood, rock, fields, their colour and their relief) does
   not depend on where the light or the eye is. It used to be worked out for every pixel of every frame and is the
   dearest thing in low flight. Now it is painted into a picture that lies on the land, seen from straight above, and
   each pixel looks its place up. Light, shadows, water, damage, fire and glow stay as they were: worked out every
   frame.

   LEVELS squares, each point 2.3 times as wide as the last level's (much as mip levels are), and of each only the part
   that is in view, with something to spare. While the ship flies on, strips are painted where the view is going; what
   leaves on the other side is painted over (places wrap round in the picture, so nothing is ever moved). Where a patch
   of ground has been made again, finer or with a crater in it, its own part is painted again.
   A place that is not painted yet, too steep to be seen from above, or passing too fast to be worth keeping, is worked
   out in the pixel as before.
   localStorage space-engine-landcache = off: always so, as up to v117. */
import * as THREE from 'three';
import { LANDCACHE_OFF, CONTACT_OFF, LIGHT_LIVE } from '../engine/settings.js';
import { R, MOBILE, V3, twin } from '../engine/world.js';
import { SEG, DEEP } from './height.js';

const N = MOBILE ? 1024 : 2048,
  LEVELS = 5,
  WIDER = 1.2, // from level to level, as a power of two
  SPARE = 0.07, // this much of the part in view is painted beyond it
  MOST = MOBILE ? 44000 : 120000, // points painted in a frame
  FINEST = -11, // 2^(-11 * 1.2) km: 10 cm
  TALL = 40, // the relief is kept as a height too: this many points of its level at most
  FRAMES = 70; // a level is kept only if a place stays in it that long

export const uniforms = () => ({
  tRv,
  uRv: { value: Array.from({ length: LEVELS }, () => new THREE.Vector4()) }, // where the eye is in it; points per km over N; its layer
  uRw: { value: Array.from({ length: LEVELS }, () => new THREE.Vector4()) }, // the painted part, from the eye, km
  uRvK: { value: new THREE.Vector4() }, // on; which level is the first; how much finer the picture is than its pixels
  uRvT: { value: 0 }, // counts the frames
  uPt: { value: new THREE.Vector4() }, // painting: how the land falls on the picture
  uTile: { value: new V3() }, // where a patch's normals lie (Tiles), and how much a point is there
  uTile2: { value: new V3() }, // and how high it is, where there is sea
  uMo: { value: 0 }, // how far it has slid towards fewer triangles
  uPd: { value: 1 }, // painting: as if seen from this far, km
});

const tRv = { value: null };

/** looking a place up */
export const GLSL = `
vec4 gRa=vec4(0.0), gRb=vec4(0.0); // colour and how much sky it sees; which way the relief leans
float gRk=0.0; // how much of the look comes from here: the rest is worked out as before
int gRi=0; // the level it came from
#ifndef PAINT
uniform highp sampler2DArray tRv;
uniform highp vec4 uRv[${LEVELS}], uRw[${LEVELS}];
uniform vec4 uRvK;
uniform float uRvT;
bool rvLevel(int i, vec2 s, vec2 along, float M, inout vec4 a, inout vec4 b, float w){
  vec4 at=uRv[i], in_=uRw[i];
  float e=1.5/(at.z*${N}.0);
  if(s.x<in_.x+e || s.y<in_.y+e || s.x>in_.z-e || s.y>in_.w-e) return false;
  vec2 p=at.xy+s*at.z;
  float n=clamp(floor(M*at.z*${N}.0*0.8+0.5),1.0,4.0); // slanting away: up to four places side by side, as the graphics card does it
  vec4 c=vec4(0.0), d=vec4(0.0);
  for(float k=0.0;k<n;k++){
    vec2 q=p+along*at.z*((k+0.5)/n-0.5);
    c+=textureLod(tRv,vec3(q,at.w),0.0);
    d+=textureLod(tRv,vec3(q,at.w+${LEVELS}.0),0.0);
  }
  a+=c*(w/n);
  b+=d*(w/n);
  return true;
}
void rvLook(vec2 s, float steep){
  vec2 dx=dFdx(s), dy=dFdy(s);
  if(uRvK.x<=0.0 || steep<0.72) return;
  float x2=dot(dx,dx), y2=dot(dy,dy), M=sqrt(max(x2,y2)), m=max(abs(dx.x*dy.y-dx.y*dy.x)/max(M,1e-12),M*0.25);
  float l=(log2(max(m,1e-9))-0.4-uRvK.z)*${(1 / WIDER).toFixed(4)}-uRvK.y;
  if(l<-0.45 || l>${LEVELS - 1}.0) return;
  float k=smoothstep(-0.45,-0.20,l)*smoothstep(${LEVELS - 1}.0,${LEVELS - 1}.0-0.2,l)*smoothstep(0.72,0.74,steep);
  l=max(l,0.0);
  int i=int(l), j=min(i+1,${LEVELS - 1});
  float f=i==j ? 0.0 : smoothstep(0.30,0.78,l-float(i));
  // each fades out towards the end of what is painted of it: over to the next, and where that ends too, to none
  vec2 e=min(s-uRw[i].xy,uRw[i].zw-s)*uRv[i].z, e2=min(s-uRw[j].xy,uRw[j].zw-s)*uRv[j].z;
  float q=smoothstep(0.004,0.05,min(e.x,e.y)), q2=i==j ? 0.0 : smoothstep(0.004,0.03,min(e2.x,e2.y));
  float w=(1.0-f)*q, w2=(1.0-w)*q2;
  vec2 al=x2>y2 ? dx : dy;
  if(w>0.0 && !rvLevel(i,s,al,M,gRa,gRb,w)) w=0.0;
  if(w2>0.0 && !rvLevel(j,s,al,M,gRa,gRb,w2)) w2=0.0;
  if(w+w2<=0.004) return;
  gRa/=w+w2;
  gRb/=w+w2;
  gRk=min(k*(w+w2)*1.04,1.0);
  gRi=w>w2 ? i : j;

}
${
  CONTACT_OFF
    ? ''
    : `// fine shadows (v119, after Unreal Engine's Contact Shadows, but through the painted relief and not the picture's depth, which
// knows no stones): from here towards the sun, does the relief stand higher than the light passes? s: from the eye, km
float rvShade(vec2 s, vec3 N){
  float c=dot(N,uSun);
  if(gRk<=0.0 || c<=0.02) return 1.0;
  vec2 d=vec2(dot(uSun,uGa),dot(uSun,uGb));
  vec3 u=uSun-N*c;
  float l=length(d), rise=0.55*c/max(length(u),1e-4); // how steeply the light comes in: lower than it does, or stones this small hardly tell
  if(rise>0.9 || c<dot((gRb.xy-0.5)*1.6,d)) return 1.0; // too steep for that, or turned away from it: dark as it is
  vec4 at=uRv[gRi], in_=uRw[gRi];
  vec2 e=min(s-in_.xy,in_.zw-s)*at.z*${N}.0;
  if(min(e.x,e.y)<30.0) return 1.0;
  d/=max(l,1e-4);
  vec2 p=at.xy+s*at.z;
  float w=at.w+${LEVELS}.0, h0=textureLod(tRv,vec3(p,w),0.0).z, over=0.0; // (not gRb's: that is two levels mixed, each with its own scale)
  // kept (v124, makeLit below): how steeply the relief stands up towards the sun, seen from here. 0: not worked out yet
  if(uRvK.w>0.5 && gRb.a>0.06) return 1.0-0.72*gRk*smoothstep(0.0,0.35,(gRb.a-0.1)/0.72-rise);
  float j=0.75+0.5*fract(52.9829189*fract(dot(gl_FragCoord.xy+uRvT*vec2(47.0,17.0),vec2(0.06711056,0.00583715))));
  for(int k=0;k<4;k++){
    float t=(k==0 ? 1.5 : k==1 ? 3.8 : k==2 ? 8.0 : 17.0)*j;
    over=max(over,((textureLod(tRv,vec3(p+d*(t/${N}.0),w),0.0).z-h0)*${TALL}.0-0.3)/t-rise);
  }
  return 1.0-0.72*gRk*smoothstep(0.0,0.35,over);
}`
}
// what was kept, as landLook gives it. beach: sand lies over it
void rvLand(vec3 N, float beach, inout vec3 alb, inout vec3 n, out float ao){
  float k=1.0-beach;
  alb=mix(alb,gRa.rgb*gRa.rgb,k);
  ao=mix(1.0,gRa.a*1.25,k);
  vec2 g=(gRb.xy-0.5)*1.6*(1.0-0.7*beach);
  vec3 d=cross(uGa,uGb);
  n=normalize(N-(uGa*g.x+uGb*g.y-d*((g.x*dot(N,uGa)+g.y*dot(N,uGb))/dot(N,d))));
}
#else
uniform vec4 uPt;
layout(location=1) out highp vec4 oRelief;
void rvLand(vec3 N, float beach, inout vec3 alb, inout vec3 n, out float ao){ ao=1.0; }
void rvKeep(vec3 N, vec3 alb, vec3 n, float ao){
  vec3 g=N-n/max(dot(n,N),0.2);
  gRa=vec4(sqrt(clamp(alb,0.0,1.0)),ao*0.8);
  gRb=vec4(clamp(vec2(dot(g,uGa),dot(g,uGb))/1.6+0.5,0.0,1.0),clamp(gRel*uPt.z*${(N / TALL).toFixed(3)},0.0,1.0),0.0);
}
#endif
`;

let rt = null,
  rts = null;

export function start(renderer) {
  if (LANDCACHE_OFF) return;
  rt = new THREE.WebGLArrayRenderTarget(N, N, LEVELS * 2 + 1, { depthBuffer: false }); // the last layer: Tiles
  const t = rt.texture;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.generateMipmaps = false;
  renderer.initRenderTarget(rt);
  // colour and relief are painted in one go: one target a level, with two layers of the same picture
  const gl = renderer.getContext(),
    tex = renderer.properties.get(t).__webglTexture;
  rts = Array.from({ length: LEVELS }, (_, i) => {
    const f = gl.createFramebuffer(),
      q = new THREE.WebGLRenderTarget(N, N, { count: 2, depthBuffer: false });
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    for (const k of [0, 1]) gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + k, tex, 0, i + k * LEVELS);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    renderer.setRenderTargetFramebuffer(q, f);
    q.scissorTest = true;
    q.scissor.set(0, 0, N, N);
    renderer.state.bindFramebuffer(gl.FRAMEBUFFER, null);
    renderer.setRenderTarget(q);
    renderer.clear(true, false, false);
    return q;
  });
  renderer.setRenderTarget(null);
  tRv.value = t;
  Tiles.put = (i, bytes) => {
    renderer.state.activeTexture(gl.TEXTURE0);
    renderer.state.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, (i % ROW) * S, Math.floor(i / ROW) * S, LEVELS * 2, S, S, 1, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
  };
}

/* The light that is kept (v124): of the fine shadows, all that costs is looking how high the relief stands on the way
   to the sun. That depends on the land and on the sun's direction only, so it is worked out once for each point, in
   squares of 64 by 64, and kept beside the relief (its fourth number); how low the sun stands over a slope is still
   worked out live. After MIT's Decoupled Sampling and object space shading: light at a pace of its own.
   When the sun has moved by half a degree the squares are done again, bit by bit. Where it runs faster than that (time
   sped up), and in squares not done yet, each pixel looks for itself as before. */
const SQ = 64,
  EDGE = 23, // how far it looks, and one more
  A_FRAME = MOBILE ? 10 : 24;
let lit = null;

const makeLit = r => {
  const gl = r.getContext(),
    scene = new THREE.Scene(),
    m = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3,
      depthTest: false,
      depthWrite: false,
      blending: THREE.NoBlending,
      uniforms: { tRv, uAt: { value: new THREE.Vector3() }, uTo: { value: new THREE.Vector2() } },
      vertexShader: 'in vec3 position; void main(){ gl_Position=vec4(position.xy,0.0,1.0); }',
      fragmentShader: `precision highp float; precision highp sampler2DArray;
uniform sampler2DArray tRv;
uniform vec3 uAt; // the corner of the square, its layer
uniform vec2 uTo;
out vec4 o;
void main(){
  vec2 p=gl_FragCoord.xy+uAt.xy;
  vec4 h=texelFetch(tRv,ivec3(ivec2(p),int(uAt.z)),0);
  float up=0.0;
  for(int k=0;k<7;k++){
    float t=k==0 ? 1.4 : k==1 ? 2.4 : k==2 ? 3.8 : k==3 ? 5.8 : k==4 ? 8.4 : k==5 ? 12.5 : 18.5;
    up=max(up,((textureLod(tRv,vec3((p+uTo*t)/${N}.0,uAt.z),0.0).z-h.z)*${TALL}.0-0.3)/t);
  }
  o=vec4(h.xyz,0.1+0.72*min(up,1.24));
}`,
    }),
    q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m);
  q.frustumCulled = false;
  scene.add(q);
  return { gl, scene, m, rt: new THREE.WebGLRenderTarget(SQ, SQ, { depthBuffer: false }) };
};

/* The normals of ground patches, each a tile of 33 by 33 in the last layer of the same picture (the ground's shader
   has no room for one more). A patch drawn with few triangles takes its light from there (terrain.js: thin). Two
   numbers of 16 bits each, high bytes first, so that the card's own blending between points still holds */
const S = SEG + 1,
  ROW = Math.floor(N / S);

export const Tiles = {
  put: null,
  free: Array.from({ length: ROW * ROW }, (_, i) => ROW * ROW - 1 - i),
  /** the number of a tile, or -1 if all are taken */
  take() {
    return this.put && this.free.length ? this.free.pop() : -1;
  },
  give(i) {
    if (i >= 0) this.free.push(i);
  },
  /** where it lies, for the shader: its corner, and how much a point is. Off without one */
  at(i, v) {
    return i < 0 ? v.set(0, 0, 0) : v.set(((i % ROW) * S + 0.5) / N, (Math.floor(i / ROW) * S + 0.5) / N, 1 / N);
  },
};

export const TILE_GLSL = `
uniform vec3 uTile, uTile2; varying vec2 vGr;
float groundH(){
#ifndef PAINT
  if(uTile2.z>0.0){
    vec4 t=textureLod(tRv,vec3(uTile2.xy+vGr*uTile2.z,${LEVELS * 2}.0),0.0);
    float h=(t.x*65280.0+t.z*255.0)/32767.5-1.0;
    if(abs(h)<0.99) return h*${DEEP.toFixed(2)};
  }
#endif
  return vH;
}
vec3 groundN(){
#ifdef PAINT
  return normalize(vN);
#else
  if(uTile.z<=0.0) return normalize(vN);
  vec4 t=textureLod(tRv,vec3(uTile.xy+vGr*uTile.z,${LEVELS * 2}.0),0.0);
  vec2 s=(t.xy*65280.0+t.zw*255.0)/32767.5-1.0;
  vec3 d=normalize(uEyeUp), e=normalize(abs(d.z)<0.9 ? vec3(-d.y,d.x,0.0) : vec3(0.0,-d.z,d.y));
  return normalize(e*s.x+cross(d,e)*s.y+d*sqrt(max(1.0-dot(s,s),0.0025)));
#endif
}`;

/** the ground's own shader, as it paints. m: the short one for ground that is whole */
export function painter(m, U) {
  const q = twin(m);
  q.uniforms = U;
  const end = q.vertexShader.lastIndexOf('}');
  q.vertexShader =
    '#define PAINT\nuniform vec4 uPt; uniform float uPd; uniform vec3 uGa, uGb;\n' +
    q.vertexShader.slice(0, end) +
    `
vDist=uPd;
vec2 at=vec2(dot(vDir,uGa),dot(vDir,uGb));
if(gl_VertexID>=${(SEG + 1) ** 2}) at+=normalize(vec2(dot(vP,uGa),dot(vP,uGb)))*0.7/(uPt.z*${N}.0); // the walls round a patch reach a little over the seam
gl_Position=vec4((uPt.xy+at*uPt.z)*2.0-1.0,0.0,1.0);
}`;
  q.fragmentShader = '#define PAINT\n' + q.fragmentShader;
  q.side = THREE.DoubleSide;
  q.depthTest = q.depthWrite = false;
  q.blending = THREE.NoBlending;
  return q;
}

const cam0 = new THREE.Camera(),
  cam = new THREE.Camera(),
  LAYER = 10;
cam.layers.set(LAYER);
cam.matrixWorldAutoUpdate = false;

const _x = new V3(),
  _y = new V3(),
  _z = new V3(),
  _d = new V3(),
  _u = new V3(),
  _q = new THREE.Quaternion();

export const stats = { time: 0, points: 0, draws: 0, paints: 0, levels: 0, short: 0, strips: 0, fresh: 0, old: 0 };
let owner = null;

/** for one world's ground. each: as in landshade.js. calm(): nothing is going on that changes all of the land */
export function makeLandCache(B, U, group, each, paint, calm, full) {
  const L = Array.from({ length: LEVELS }, () => ({ k: null, x0: 0, y0: 0, x1: 0, y1: 0, lit: new Map() }));
  const to = new THREE.Vector2(9, 9), // the sun's direction along the land that the squares are done for
    toNow = new THREE.Vector2();
  let turn_ = 0,
    turnAt = -99,
    done = false;
  let dirty = [],
    fresh = new Set(),
    first = null,
    laid = new V3(),
    was = new V3(),
    fast = 0,
    last = 0,
    seen = '';
  const off = () => (U.uRvK.value.x = 0);
  const clear = () => {
    for (const l of L) {
      l.k = null;
      l.lit.clear();
    }
    dirty = [];
    fresh.clear();
  };
  const T = k => 2 ** (k * WIDER);

  /** a patch has been made (again): it is painted again, where it is seen. n: its node (terrain.js) */
  const changed = n => {
    if (owner !== B) return;
    n.since = stats.time;
    fresh.add(n);
  };
  /** the map's colours have changed: all of it again, bit by bit, while what is there stays in use */
  function stale() {
    for (const l of L)
      if (l.k !== null) {
        dirty = dirty.filter(d => d.l !== l || !d.all);
        for (let y = l.y0; y < l.y1; y += 64) dirty.push({ l, k: l.k, all: true, x0: l.x0, x1: l.x1, y0: y, y1: Math.min(l.y1, y + 64) });
      }
  }

  const list = [],
    whole_ = [];
  const take = m => {
    list.push(m, m.material, m.layers.mask, m.frustumCulled);
    m.material = paint;
    whole_.push(m.geometry, m.geometry.index);
    m.geometry.setIndex(full); // painted with all its points: the tiles lie in the picture that is painted
    m.layers.set(LAYER);
    m.frustumCulled = false;
  };
  /** paint the points x0..x1, y0..y1 of a level with the patches in the list */
  function stroke(r, l, x0, y0, x1, y1, ea, eb) {
    const t = T(l.k),
      mod = v => ((v % N) + N) % N,
      target = rts[((l.k % LEVELS) + LEVELS) % LEVELS];
    U.uPd.value = (t * 1.4) / pix;
    // it wraps round: up to four pieces
    for (let y = y0; y < y1;) {
      const my = mod(y),
        ny = Math.min(y1 - y, N - my);
      for (let x = x0; x < x1;) {
        const mx = mod(x),
          nx = Math.min(x1 - x, N - mx);
        U.uPt.value.set((ea / t - (x - mx)) / N, (eb / t - (y - my)) / N, 1 / (N * t), 0);
        target.scissor.set(mx, my, nx, ny);
        paint.uniformsNeedUpdate = true;
        r.setRenderTarget(target);
        r.render(group, cam);
        stats.draws += list.length / 4;
        x += nx;
      }
      y += ny;
    }
    for (let i = 0; i < list.length; i += 4) {
      const m = list[i];
      m.material = list[i + 1];
      m.layers.mask = list[i + 2];
      m.frustumCulled = list[i + 3];
    }
    list.length = 0;
    for (let i = whole_.length - 2; i >= 0; i -= 2) whole_[i].setIndex(whole_[i + 1]);
    whole_.length = 0;
    stats.paints++;
  }
  /** all that lies there */
  function put(r, l, x0, y0, x1, y1, ea, eb) {
    if (x1 <= x0 || y1 <= y0) return 0;
    const t = T(l.k),
      cx = ((x0 + x1) / 2) * t - ea,
      cy = ((y0 + y1) / 2) * t - eb,
      hx = ((x1 - x0) / 2) * t,
      hy = ((y1 - y0) / 2) * t;
    each((m, C, far) => {
      const p = m.position;
      if (Math.abs(p.dot(U.uGa.value) - cx) <= hx + far && Math.abs(p.dot(U.uGb.value) - cy) <= hy + far) take(m);
    });
    stroke(r, l, x0, y0, x1, y1, ea, eb);
    unlit(l, x0, y0, x1, y1);
    stats.points += (x1 - x0) * (y1 - y0);
    return (x1 - x0) * (y1 - y0);
  }
  const Ga_ = () => U.uGa.value,
    Gb_ = () => U.uGb.value;
  const unlit = (l, x0, y0, x1, y1) => {
    if (!l.lit.size) return;
    for (let y = Math.floor((y0 - EDGE) / SQ); y <= Math.floor((y1 + EDGE) / SQ); y++)
      for (let x = Math.floor((x0 - EDGE) / SQ); x <= Math.floor((x1 + EDGE) / SQ); x++) l.lit.delete(x + ',' + y);
  };
  /** the kept light: squares that are painted all round, those in view first */
  function light(r, ea, eb) {
    U.uRvK.value.w = 0;
    if (LIGHT_LIVE || CONTACT_OFF) return;
    const S = U.uSun.value;
    toNow.set(S.dot(U.uGa.value), S.dot(U.uGb.value));
    if (toNow.lengthSq() < 1e-6) return;
    toNow.normalize();
    const off_ = Math.acos(Math.min(1, Math.max(-1, toNow.dot(to))));
    if (off_ > 0.0087) {
      // further on: all of it again, in the order it comes. In one leap, or so fast that it is not done by then: what is
      // kept is for another sun, so until it is done each pixel looks for itself
      if (off_ > 0.05 || stats.time - turnAt < 40) done = false;
      to.copy(toNow);
      turn_++;
      turnAt = stats.time;
    }
    if (!done && stats.time - turnAt < 3) return; // the sun is running
    lit ||= makeLit(r);
    let n = A_FRAME;
    const todo = [];
    for (let i = 0; i < LEVELS && todo.length < n; i++) {
      const k = first + i,
        l = L[((k % LEVELS) + LEVELS) % LEVELS],
        s = T(k);
      if (l.k !== k) continue;
      const a0 = Math.ceil((l.x0 + EDGE) / SQ),
        a1 = Math.floor((l.x1 - EDGE) / SQ),
        b0 = Math.ceil((l.y0 + EDGE) / SQ),
        b1 = Math.floor((l.y1 - EDGE) / SQ);
      if (l.lit.size > ((N / SQ) * (N / SQ) * 3) / 2)
        for (const q of l.lit.keys()) {
          const [x, y] = q.split(',').map(Number);
          if (x < a0 || x >= a1 || y < b0 || y >= b1) l.lit.delete(q);
        }
      for (let y = b0; y < b1 && todo.length < n; y++)
        for (let x = a0; x < a1 && todo.length < n; x++) if (l.lit.get(x + ',' + y) !== turn_) todo.push([l, k, x, y]);
    }
    stats.lit = todo.length;
    if (!todo.length) done = true;
    if (todo.length) {
      const { gl, scene, m, rt: out } = lit,
        tex = r.properties.get(tRv.value).__webglTexture,
        mod = v => ((v % N) + N) % N;
      for (const [l, k, x, y] of todo) {
        const px = mod(x * SQ),
          py = mod(y * SQ),
          layer = (((k % LEVELS) + LEVELS) % LEVELS) + LEVELS;
        m.uniforms.uAt.value.set(px, py, layer);
        m.uniforms.uTo.value.copy(to);
        r.setRenderTarget(out);
        r.render(scene, cam0);
        r.state.activeTexture(gl.TEXTURE0);
        r.state.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
        gl.copyTexSubImage3D(gl.TEXTURE_2D_ARRAY, 0, px, py, layer, 0, 0, SQ, SQ);
        l.lit.set(x + ',' + y, turn_);
      }
    }
    U.uRvK.value.w = done ? 1 : 0;
  }
  /** patches that are new, on the levels they are seen on, and nothing else of them */
  function again(r, left, ea, eb) {
    const at = L.map(() => []);
    for (const n of fresh) {
      if (left <= 0) break;
      fresh.delete(n);
      if (n.gone || !n.mesh || !n.mesh.visible) continue;
      const p = n.mesh.position,
        d = p.length(),
        up = Math.abs(p.dot(n.dir)) / d,
        half = n.far / d;
      // from its nearest point to its farthest: which levels show it
      const lv = q => (Math.log2(q * pix * Math.max(1, 0.25 / Math.max(up, 0.01))) - 0.4) / WIDER - first,
        from = lv(Math.max(d - n.far, d * 0.1) * 0.6),
        to = lv(d + n.far);
      if (half > 50) continue;
      for (let i = Math.max(0, Math.floor(from)); i <= Math.min(LEVELS - 1, Math.ceil(to)); i++) {
        const l = L[(((first + i) % LEVELS) + LEVELS) % LEVELS],
          t = T(first + i);
        if (l.k !== first + i || l.x1 <= l.x0 || n.width / 16 < t || n.since <= l.since) continue; // the level was begun after it came
        const many = (n.width / t) ** 2;
        if (many > MOST) {
          // too much for one frame: a few rows at a time
          const a = (ea + p.dot(U.uGa.value)) / t,
            b = (eb + p.dot(U.uGb.value)) / t,
            h = (Math.min(n.far, n.width * 0.75) / t) | 0;
          dirty.push({ l, k: l.k, x0: Math.floor(a - h), x1: Math.ceil(a + h), y0: Math.floor(b - h), y1: Math.ceil(b + h) });
          continue;
        }
        at[i].push(n.mesh);
        {
          const a = (ea + p.dot(Ga_())) / t,
            b = (eb + p.dot(Gb_())) / t,
            h = n.far / t + 2;
          unlit(l, a - h, b - h, a + h, b + h);
        }
        left -= many;
        stats.points += many;
      }
    }
    at.forEach((ms, i) => {
      if (!ms.length) return;
      const l = L[(((first + i) % LEVELS) + LEVELS) % LEVELS];
      ms.forEach(take);
      stroke(r, l, l.x0, l.y0, l.x1, l.y1, ea, eb);
    });
    return left;
  }

  let pix = 0.001;
  /** before the world is drawn. rows: of the picture */
  function draw(r, eye, camera, rows, share) {
    const h0 = eye.length() - R;
    if (B.state.phase !== 'alive' || h0 > 160 || !(U.uLook.value > 0.5) || (B.cut && B.cut.on) || !calm()) return off();
    if (owner !== B) {
      clear();
      owner = B;
    }
    const Ga = U.uGa.value,
      Gb = U.uGb.value;
    if (laid.distanceToSquared(Ga) > 1e-12) {
      clear();
      laid.copy(Ga);
    }
    const step = eye.distanceTo(was);
    fast = Math.max(Math.min(step, last), fast * 0.93); // a single leap is a change of place, not speed
    last = step;
    was.copy(eye);
    // the maps the colours come from
    const now = U.uShC.value,
      sig = [
        now.x,
        now.y,
        now.z,
        Math.round(now.w * 2),
        (now.laid || 0) >> 3,
        U.uVo.value.map(v => (v.w > 0 ? v.x + v.w : 0)).join(),
      ].join();
    if (sig !== seen) {
      seen = sig;
      stale();
    }

    // which part of the land is in view, and how fine
    const e = camera.matrixWorld.elements,
      t = Math.tan((camera.fov * Math.PI) / 360);
    pix = (2 * t) / rows;
    _q.copy(B.Q).invert();
    _x.set(e[0], e[1], e[2])
      .multiplyScalar(t * camera.aspect)
      .applyQuaternion(_q);
    _y.set(e[4], e[5], e[6]).multiplyScalar(t).applyQuaternion(_q);
    _z.set(-e[8], -e[9], -e[10]).applyQuaternion(_q);
    _u.copy(eye).normalize();
    const g = R + Math.max(0, B.groundAt(_u) / B.s),
      cc = eye.lengthSq() - g * g,
      hits = [];
    let least = 99;
    if (cc <= 0) return off();
    for (let j = 0; j <= 16; j++)
      for (let i = 0; i <= 8; i++) {
        _d.copy(_z)
          .addScaledVector(_x, i / 4 - 1)
          .addScaledVector(_y, j / 8 - 1);
        const wide = _d.lengthSq(); // towards the picture's edges a point sees less of the land
        _d.normalize();
        const b = eye.dot(_d),
          q = b * b - cc;
        if (b >= 0 || q < 0) continue;
        const d = -b - Math.sqrt(q);
        if (d > 175) continue;
        const slant = Math.max(0.01, Math.abs(b + d) / g),
          lv = (Math.log2(((d * pix) / wide) * Math.max(1, 0.25 / slant)) - 0.4) / WIDER;
        hits.push(d * _d.dot(Ga), d * _d.dot(Gb), lv);
        least = Math.min(least, lv);
      }
    if (!hits.length) return off();
    const lowest = Math.max(Math.floor(least), Math.ceil(Math.log2(Math.max(1e-9, (fast * FRAMES) / 700)) / WIDER), FINEST);
    if (first === null || lowest > first || least < first - 0.3 || first - lowest > 1) first = Math.max(lowest, FINEST);
    const ea = eye.dot(Ga),
      eb = eye.dot(Gb);
    U.uRvK.value.set(1, first, -Math.log2(share), 0); // as fine as the finished picture is, not as the world is drawn in it (tsr.js)

    let left = MOST;
    stats.time++;
    U.uRvT.value = stats.time % 16;
    const auto = r.autoClear;
    r.autoClear = false;
    stats.short = 0;
    stats.levels = 0;
    for (let n = 0; n < LEVELS; n++) {
      const k = first + n,
        l = L[((k % LEVELS) + LEVELS) % LEVELS],
        s = T(k);
      if (l.k !== k) {
        l.k = k;
        l.lit.clear();
        l.x0 = l.x1 = l.y0 = l.y1 = 0;
      }
      let ax = 1e9,
        ay = 1e9,
        bx = -1e9,
        by = -1e9;
      for (let i = 0; i < hits.length; i += 3) {
        const v = hits[i + 2] - n - first;
        if (v < -0.95 || v > 1.05) continue;
        ax = Math.min(ax, hits[i]);
        bx = Math.max(bx, hits[i]);
        ay = Math.min(ay, hits[i + 1]);
        by = Math.max(by, hits[i + 1]);
      }
      if (bx < ax) continue;
      stats.levels++;
      const px = (bx - ax) * SPARE + 24 * s,
        py = (by - ay) * SPARE + 24 * s;
      // wanted, and wanted with something to spare
      let wx0 = Math.floor((ea + ax - px * 0.35) / s),
        wx1 = Math.ceil((ea + bx + px * 0.35) / s),
        wy0 = Math.floor((eb + ay - py * 0.35) / s),
        wy1 = Math.ceil((eb + by + py * 0.35) / s),
        gx0 = Math.floor((ea + ax - px) / s),
        gx1 = Math.ceil((ea + bx + px) / s),
        gy0 = Math.floor((eb + ay - py) / s),
        gy1 = Math.ceil((eb + by + py) / s);
      const cut = (a, b, m) => (b - a > N ? [Math.round(m - N / 2), Math.round(m - N / 2) + N] : [a, b]);
      [gx0, gx1] = cut(gx0, gx1, (gx0 + gx1) / 2);
      [gy0, gy1] = cut(gy0, gy1, (gy0 + gy1) / 2);
      wx0 = Math.max(wx0, gx0);
      wx1 = Math.min(wx1, gx1);
      wy0 = Math.max(wy0, gy0);
      wy1 = Math.min(wy1, gy1);
      if (l.x1 <= l.x0 || l.x0 >= gx1 || l.x1 <= gx0 || l.y0 >= gy1 || l.y1 <= gy0) {
        // nothing of it is there: begin
        if (left < 4000) continue;
        const rowsNow = Math.max(8, Math.min(gy1 - gy0, Math.floor(left / (gx1 - gx0))));
        l.since = stats.time;
        l.x0 = gx0;
        l.x1 = gx1;
        l.y0 = gy0;
        l.y1 = gy0 + rowsNow;
        left -= put(r, l, l.x0, l.y0, l.x1, l.y1, ea, eb);
      }
      for (let turn = 0; turn < 4; turn++) {
        const miss = [l.x0 - wx0, wx1 - l.x1, l.y0 - wy0, wy1 - l.y1],
          q = miss.indexOf(Math.max(...miss));
        if (miss[q] <= 0) break;
        if (left < 2000) {
          stats.short++;
          break;
        }
        // what is no longer wanted across the strip does not have to be carried on
        if (q < 2) {
          l.y0 = Math.max(l.y0, Math.min(gy0, l.y1 - 1));
          l.y1 = Math.min(l.y1, Math.max(gy1, l.y0 + 1));
        } else {
          l.x0 = Math.max(l.x0, Math.min(gx0, l.x1 - 1));
          l.x1 = Math.min(l.x1, Math.max(gx1, l.x0 + 1));
        }
        const across = q < 2 ? l.y1 - l.y0 : l.x1 - l.x0,
          far = [l.x0 - gx0, gx1 - l.x1, l.y0 - gy0, gy1 - l.y1][q],
          w = Math.max(1, Math.min(far, Math.floor(left / across))); // never past what is wanted, or the two sides take turns for ever
        if (q === 0) {
          l.x0 -= w;
          l.x1 = Math.min(l.x1, l.x0 + N);
          left -= put(r, l, l.x0, l.y0, l.x0 + w, l.y1, ea, eb);
        } else if (q === 1) {
          l.x1 += w;
          l.x0 = Math.max(l.x0, l.x1 - N);
          left -= put(r, l, l.x1 - w, l.y0, l.x1, l.y1, ea, eb);
        } else if (q === 2) {
          l.y0 -= w;
          l.y1 = Math.min(l.y1, l.y0 + N);
          left -= put(r, l, l.x0, l.y0, l.x1, l.y0 + w, ea, eb);
        } else {
          l.y1 += w;
          l.y0 = Math.max(l.y0, l.y1 - N);
          left -= put(r, l, l.x0, l.y1 - w, l.x1, l.y1, ea, eb);
        }
      }
    }
    // then what has changed
    stats.strips = MOST - left;
    if (fresh.size && left > MOST * 0.3) left = again(r, left - MOST * 0.3, ea, eb) + MOST * 0.3;
    stats.fresh = MOST - left - stats.strips;
    while (dirty.length && left > MOST * 0.4) {
      const d = dirty.shift(),
        l = d.l;
      if (l.k !== d.k || d.k < first) continue;
      const x0 = Math.max(d.x0, l.x0),
        x1 = Math.min(d.x1, l.x1),
        y0 = Math.max(d.y0, l.y0);
      let y1 = Math.min(d.y1, l.y1);
      if (x1 <= x0 || y1 <= y0) continue;
      const most = Math.max(8, Math.floor(left / (x1 - x0)));
      if (y1 - y0 > most) {
        dirty.unshift({ ...d, y0: y0 + most });
        y1 = y0 + most;
      }
      left -= put(r, l, x0, y0, x1, y1, ea, eb);
    }
    stats.old = MOST - left - stats.strips - stats.fresh;
    light(r, ea, eb);
    r.autoClear = auto;
    for (let n = 0; n < LEVELS; n++) {
      const k = first + n,
        i = ((k % LEVELS) + LEVELS) % LEVELS,
        l = L[i],
        s = T(k),
        mod = v => v / N - Math.floor(v / N);
      U.uRv.value[n].set(mod(ea / s), mod(eb / s), 1 / (N * s), i);
      U.uRw.value[n].set(l.x0 * s - ea, l.y0 * s - eb, l.x1 * s - ea, l.y1 * s - eb);
    }
  }
  return {
    draw,
    off,
    clear,
    changed,
    stale,
    L,
    get waiting() {
      return dirty.length + fresh.size;
    },
  };
}
