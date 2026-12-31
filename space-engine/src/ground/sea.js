/* The sea answers back. A wave simulation over the whole globe (a 512 x 256 grid on the graphics card, wrapped round
   the planet):
   big hits throw the water out in a ring that runs across the ocean, bends round continents, comes back off coasts and
   washes over low land. Deep holes in the sea bed keep draining it: the water round them sinks and pours in, and boils
   off as steam (smoke.js).
   Each cell keeps: height of the water (1 is a wave about 6 km high as drawn, which is exaggerated so it can be seen
   from orbit), how fast it is rising, foam, and on land how high the last wave reached. The ground's shader and its
   sea vertices read it (SEA_GLSL). */
import * as THREE from 'three';
import { R, V3, V4 } from '../engine/world.js';

const W = 512,
  H = 256,
  STEP = 1 / 40,
  HITS = 4,
  HOLES = 6;

const FS = `precision highp float; uniform sampler2D uS, tWater; uniform vec4 uHit[${HITS}], uHole[${HOLES}]; uniform float uPow[${HITS}]; out vec4 o;
vec4 T(ivec2 p){ p.x=(p.x+${W})%${W}; p.y=clamp(p.y,0,${H - 1}); return texelFetch(uS,p,0); }
float sea(ivec2 p){ p.x=(p.x+${W})%${W}; p.y=clamp(p.y,0,${H - 1}); return textureLod(tWater,(vec2(p)+0.5)/vec2(${W}.0,${H}.0),1.0).r; }
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy);
  vec4 s=T(p), L=T(p-ivec2(1,0)), Q=T(p+ivec2(1,0)), D=T(p-ivec2(0,1)), U=T(p+ivec2(0,1));
  float w=sea(p);
  vec4 m=step(0.45,vec4(sea(p-ivec2(1,0)),sea(p+ivec2(1,0)),sea(p-ivec2(0,1)),sea(p+ivec2(0,1)))), n4=vec4(L.r,Q.r,D.r,U.r);
  float lat=((float(p.y)+0.5)/${H}.0-0.5)*3.14159265, lon=((float(p.x)+0.5)/${W}.0-0.5)*6.2831853, cl=max(cos(lat),0.02);
  vec3 g=vec3(cl*cos(lon),cl*sin(lon),sin(lat));
  if(w<0.45){ // land: remember how high the water next to it stood, and let that run a little way in and drain back
    float reach=max(dot(max(n4*m,vec4(0.0)),vec4(0.5)),0.92*max(max(L.a,Q.a),max(D.a,U.a))-0.03);
    o=vec4(0.0,0.0,0.0,max(s.a-0.006*(0.3+s.a),min(reach,1.6)));
    if(o.a<0.004) o.a=0.0;
    return;
    }
  vec4 nb=mix(vec4(s.r),n4,m);                                                       // a coast throws the wave back
  float ky=0.062, kx=min(ky/(cl*cl),0.23), lap=(nb.x+nb.y-2.0*s.r)*kx+(nb.z+nb.w-2.0*s.r)*ky, v=(s.g+lap)*0.9994, h=(s.r+v)*0.9988;
  for(int i=0;i<${HITS};i++){
    if(uPow[i]<=0.0) continue;
    float d=acos(clamp(dot(g,uHit[i].xyz),-1.0,1.0))/uHit[i].w;
    h+=uPow[i]*(1.5*exp(-pow((d-1.25)/0.33,2.0))-0.8*exp(-d*d*1.6));
  }
  for(int i=0;i<${HOLES};i++){
    if(uHole[i].w<=0.0) continue;
    float d=acos(clamp(dot(g,uHole[i].xyz),-1.0,1.0))/uHole[i].w;
    float k=1.0-smoothstep(0.75,1.05,d);
    h=mix(h,-0.9,k*0.5);
    v*=1.0-k*0.5;
  }
  h=clamp(h,-1.5,2.4);
  float gr=length(vec2(nb.y-nb.x,nb.w-nb.z)), foam=max(s.b*0.965-0.0012,smoothstep(0.10,0.30,gr)*smoothstep(0.08,0.35,h));
  o=vec4(h,v,foam,0.0); }`;

export const SEA_GLSL = `uniform sampler2D tSea; uniform float uSeaOn;`;
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)),
  scene = new THREE.Scene(),
  cam = new THREE.Camera();
quad.frustumCulled = false;
scene.add(quad);

export function makeSea(B) {
  const flat = new THREE.DataTexture(new Uint8Array(4), 1, 1);
  flat.needsUpdate = true;
  const U = { tSea: { value: flat }, uSeaOn: { value: 0 } };
  if (B.airless) return { U, warm() {}, hit() {}, clear() {}, update() {} };
  let T = null,
    cur = 0,
    acc = 0,
    live = 0,
    mat = null,
    wipe = false,
    broken = false;
  const waiting = [],
    hits = Array.from({ length: HITS }, () => V4()),
    pow = new Array(HITS).fill(0),
    holes = Array.from({ length: HOLES }, () => V4());
  return {
    U,
    warm(r) {
      if (T || broken) return;
      live = 0.02;
      this.update(STEP, r);
      this.clear();
    },
    get map() {
      return T && T[cur];
    },
    /** something this big (km) came down on or near the sea */
    hit(dir, rKm, strength = 1) {
      const a = Math.max(0.03, Math.min(0.3, (rKm / R) * 1.1));
      if (rKm < 60) return;
      waiting.push({ d: new V3().copy(dir), a, p: Math.min(1.7, (0.7 + a * 5) * strength) });
      live = 150;
    },
    clear() {
      live = 0;
      waiting.length = 0;
      wipe = true;
      U.uSeaOn.value = 0;
    },
    update(dt, r) {
      if (broken || live <= 0 || B.state.phase === 'gone') return; // on the pieces of a broken world no wave runs
      live -= dt;
      if (!T) {
        if (!r.extensions.has('EXT_color_buffer_float')) {
          broken = true;
          return;
        }
        T = [0, 1].map(() => {
          const t = new THREE.WebGLRenderTarget(W, H, {
            type: THREE.HalfFloatType,
            minFilter: THREE.LinearFilter,
            magFilter: THREE.LinearFilter,
            wrapS: THREE.RepeatWrapping,
            depthBuffer: false,
            generateMipmaps: false,
          });
          return t;
        });
        mat = new THREE.RawShaderMaterial({
          glslVersion: THREE.GLSL3,
          depthTest: false,
          depthWrite: false,
          uniforms: {
            uS: { value: null },
            tWater: B.ground.U.tWater,
            uHit: { value: hits },
            uPow: { value: pow },
            uHole: { value: holes },
          },
          vertexShader: 'in vec3 position; void main(){ gl_Position=vec4(position.xy,0.0,1.0); }',
          fragmentShader: FS,
        });
        wipe = true;
      }
      const was = r.getRenderTarget(),
        auto = r.autoClear;
      r.autoClear = false;
      if (wipe) {
        wipe = false;
        r.setClearColor(0, 0);
        for (const t of T) {
          r.setRenderTarget(t);
          r.clear(true, false, false);
        }
      }
      const deep = B.Deform.list
        .filter(c => c.sea && !c.soft && !c.through && c.r > 60 && (c.floor || c.depth) > 260)
        .concat(B.Deform.drains())
        .slice(-HOLES);
      holes.forEach((v, i) => {
        const c = deep[i];
        if (c) v.set(c.x, c.y, c.z, c.a * 0.9);
        else v.w = 0;
      });
      if (deep.length) live = Math.max(live, 5);
      acc = Math.min(acc + dt, STEP * 3);
      quad.material = mat;
      while (acc >= STEP) {
        acc -= STEP;
        for (let i = 0; i < HITS; i++) {
          const q = waiting.shift();
          if (q) {
            hits[i].set(q.d.x, q.d.y, q.d.z, q.a);
            pow[i] = q.p;
          } else pow[i] = 0;
        }
        mat.uniforms.uS.value = T[cur].texture;
        r.setRenderTarget(T[1 - cur]);
        r.render(scene, cam);
        cur = 1 - cur;
      }
      U.tSea.value = T[cur].texture;
      U.uSeaOn.value = 1;
      r.setRenderTarget(was);
      r.autoClear = auto;
      if (live <= 0) U.uSeaOn.value = 0;
    },
  };
}
