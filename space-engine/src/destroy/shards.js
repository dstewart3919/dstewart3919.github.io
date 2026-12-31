/* What makes the pieces of a broken planet read as rock, not as slices of a ball.

   1. jagged(part): rock-smasher's fracture cuts with flat planes. Here every cut face is divided into small
      triangles and pushed about by the rock generator's own surface function (makeShape().radius, the lumps
      and roughness it gives a boulder). The push is a function of where the point sat in the planet, so the
      two sides of a break are jagged in the same way and still fit together until they part. The Earth's
      skin is left alone. Faces are flat shaded, so they come out chiselled.
   2. Debris: small boulders from generateRock, drawn instanced. Pieces shed them as they go and throw a burst
      of them when they hit each other or the core. */
import * as THREE from 'three';
import { R, MOBILE, V3, LOG_PARS_V, LOG_V, LOG_PARS_F, LOG_F } from '../engine/world.js';
import { generateRock } from '../vendor/rock-smasher/js/rock.js';
import { ROCK_GLSL, tRock } from '../ground/pom.js';
import { S as SHADE, SHADE_V, SHADE_F } from '../engine/shadow.js';

/** Bite a small piece out of a chunk: points near `at` (km, chunk space) move inwards by up to `depth`, each by a
    different amount, so it is left ragged. The amount follows from the position, so faces stay joined. */
export function dent(P, at, rr, depth) {
  const { pos, nv } = P,
    A = P.m.geometry.attributes,
    nrm = A.normal.array,
    skin = A.aSkin.array,
    l = at.length() || 1,
    ix = at.x / l,
    iy = at.y / l,
    iz = at.z / l,
    r2 = rr * rr;
  let any = false,
    sk = false;
  for (let v = 0; v < nv; v += 3) {
    let hit = false;
    for (let k = 0; k < 3; k++) {
      const o = (v + k) * 3,
        x = pos[o],
        y = pos[o + 1],
        z = pos[o + 2],
        d = (x - at.x) ** 2 + (y - at.y) ** 2 + (z - at.z) ** 2;
      if (d >= r2) continue;
      const h = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453,
        f = depth * (1 - d / r2) * (0.35 + 0.95 * (h - Math.floor(h)));
      pos[o] -= ix * f;
      pos[o + 1] -= iy * f;
      pos[o + 2] -= iz * f;
      hit = true;
      if (skin[v + k] >= 1) {
        skin[v + k] += f / R;
        sk = true;
      }
    }
    if (!hit) continue;
    any = true;
    const o = v * 3,
      ux = pos[o + 3] - pos[o],
      uy = pos[o + 4] - pos[o + 1],
      uz = pos[o + 5] - pos[o + 2],
      vx = pos[o + 6] - pos[o],
      vy = pos[o + 7] - pos[o + 1],
      vz = pos[o + 8] - pos[o + 2];
    const nx = uy * vz - uz * vy,
      ny = uz * vx - ux * vz,
      nz = ux * vy - uy * vx,
      m = Math.hypot(nx, ny, nz) || 1;
    for (let k = 0; k < 9; k += 3) {
      nrm[o + k] = nx / m;
      nrm[o + k + 1] = ny / m;
      nrm[o + k + 2] = nz / m;
    }
  }
  if (any) {
    A.position.needsUpdate = A.normal.needsUpdate = true;
    if (sk) A.aSkin.needsUpdate = true;
  }
  return any;
}

/** Does a ball of radius r at p (km, chunk space) touch the chunk's triangles? Gives the nearest point on them, or
    null. */
export function ballHitsMesh(P, p, r, out) {
  const { pos, nv } = P;
  let best = r * r,
    found = false;
  for (let o = 0; o < nv * 3; o += 9) {
    _ta.fromArray(pos, o);
    if (_ta.distanceToSquared(p) > (r + 2600) ** 2) continue;
    _tri.set(_ta, _tb.fromArray(pos, o + 3), _tc.fromArray(pos, o + 6));
    _tri.closestPointToPoint(p, _tp);
    const d = _tp.distanceToSquared(p);
    if (d < best) {
      best = d;
      out.copy(_tp);
      found = true;
    }
  }
  return found ? out : null;
}

/** where a ray (chunk space) first meets the chunk's triangles, as a distance, or Infinity */
export function rayHitsMesh(P, ray) {
  const { pos, nv } = P;
  let best = Infinity;
  for (let o = 0; o < nv * 3; o += 9) {
    if (ray.intersectTriangle(_ta.fromArray(pos, o), _tb.fromArray(pos, o + 3), _tc.fromArray(pos, o + 6), false, _tp))
      best = Math.min(best, _tp.distanceTo(ray.origin));
  }
  return best;
}

const _ta = new V3(),
  _tb = new V3(),
  _tc = new V3(),
  _tp = new V3(),
  _tri = new THREE.Triangle();

/* ---------- dust: soft puffs that swell, thin out and vanish ---------- */
const DN = MOBILE ? 380 : 700;

export class Dust {
  constructor(group, sun, eye, scale = 1) {
    this.eye = eye;
    this.group = group;
    this.i = 0;
    this.p = new Float32Array(DN * 3);
    this.w = new Float32Array(DN * 3);
    this.v = new Float32Array(DN * 3);
    this.a = new Float32Array(DN * 3);
    this.age = new Float32Array(DN).fill(9);
    this.sz = new Float32Array(DN);
    const g = (this.g = new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aA', new THREE.BufferAttribute(this.a, 3).setUsage(THREE.DynamicDrawUsage)); // size, opacity, seed
    this.m = new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        uniforms: { uSun: { value: sun.value }, uPx: { value: 900 * scale }, uIce: { value: 0 } },
        transparent: true,
        depthWrite: false,
        vertexShader:
          LOG_PARS_V +
          `
attribute vec3 aA;
uniform float uPx;
varying vec2 vK;
void main(){
  vK=aA.yz;
  vec4 mv=modelViewMatrix*vec4(position,1.0);
  gl_Position=projectionMatrix*mv;
  gl_PointSize=aA.y>0.0 ? clamp(aA.x*uPx/max(-mv.z,1.0),0.0,220.0) : 0.0;` +
          LOG_V +
          `}`,
        fragmentShader:
          LOG_PARS_F +
          `
varying vec2 vK;
uniform float uIce;
float h(vec2 p){
  return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);
}
float vn(vec2 p){
  vec2 i=floor(p), f=fract(p);
  f=f*f*(3.0-2.0*f);
  return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);
}
void main(){ ` +
          LOG_F +
          `
 vec2 c=gl_PointCoord*2.0-1.0;
 float n=vn(c*2.6+vK.y*40.0)*0.6+vn(c*6.0+vK.y*70.0)*0.4, a=smoothstep(1.0,0.15,length(c)+(n-0.5)*0.7)*vK.x;
 if(a<0.004) discard;
 gl_FragColor=vec4(mix(mix(vec3(0.09,0.075,0.064),vec3(0.40,0.34,0.29),n),mix(vec3(0.34,0.46,0.56),vec3(0.82,0.90,0.96),n),uIce),a);
 }`,
      }),
    );
    this.m.frustumCulled = false;
    this.m.renderOrder = 7;
    group.add(this.m);
  }
  puff(pos, vel, size) {
    const i = this.i;
    this.i = (i + 1) % DN;
    this.w.set([pos.x, pos.y, pos.z], i * 3);
    this.v.set([vel.x, vel.y, vel.z], i * 3);
    this.age[i] = 0;
    this.sz[i] = size;
    this.a[i * 3 + 2] = Math.random();
  }
  update(dt) {
    const { w, v, p, a, age, sz, eye } = this;
    for (let i = 0; i < DN; i++) {
      const o = i * 3;
      if (age[i] >= 1) {
        a[o + 1] = 0;
        continue;
      }
      age[i] += dt / 2.4;
      const t = Math.min(1, age[i]);
      for (let k = 0; k < 3; k++) w[o + k] += v[o + k] * dt;
      p[o] = w[o] - eye.x;
      p[o + 1] = w[o + 1] - eye.y;
      p[o + 2] = w[o + 2] - eye.z;
      a[o] = sz[i] * (1 + 2.6 * Math.sqrt(t));
      a[o + 1] = 0.62 * (1 - t) * (1 - t) * Math.min(1, t * 12);
    }
    this.g.attributes.position.needsUpdate = this.g.attributes.aA.needsUpdate = true;
  }
  dispose() {
    this.group.remove(this.m);
    this.g.dispose();
    this.m.material.dispose();
  }
}

/* ---------- debris ---------- */
// mostly basalt and gabbro, some breccia, obsidian and lava, now and then iron or gold
const KIND = [5, 5, 5, 5, 7, 7, 7, 6, 6, 4, 4, 1, 1, 0, 0, 2, 3];
const CAP0 = MOBILE ? 320 : 640,
  KINDS = 4;

const mat = new THREE.ShaderMaterial({
  uniforms: { tRock, ...SHADE, uSun: { value: new V3(1, 0, 0) } },
  vertexShader:
    LOG_PARS_V +
    SHADE_V +
    `attribute float aHeat, aKind; uniform vec3 uSun; varying vec3 vO, vNo, vVo, vLo; varying float vHeat, vKind;
void main(){
  vO=position+aKind*3.7;
  vNo=normal;
  vHeat=aHeat;
  vKind=aKind;
  mat4 M=modelMatrix*instanceMatrix;
  mat3 M3=mat3(M);
  vec4 wp4=M*vec4(position,1.0);
  vSh=(uShM*wp4).xyz;
  vVo=(cameraPosition-wp4.xyz)*M3;
  vLo=uSun*M3;
  gl_Position=projectionMatrix*viewMatrix*M*vec4(position,1.0);` +
    LOG_V +
    `}`,
  fragmentShader:
    LOG_PARS_F +
    ROCK_GLSL +
    SHADE_F +
    `varying vec3 vO, vNo, vVo, vLo; varying float vHeat, vKind;
void main(){ ` +
    LOG_F +
    `
 vec3 Vo=normalize(vVo), Lo=normalize(vLo);
 float layer=floor(vKind+0.5);
 Rk rk=rkMat(vO,normalize(vNo),Vo,Lo,layer,0.7,0.075);
 rk.sh*=sunShade();
  if(vHeat<-0.5){
    vec3 Hv=normalize(Vo+Lo);
    float d=max(dot(rk.n,Lo),0.0)*rk.sh;
    gl_FragColor=vec4(mix(vec3(0.16,0.34,0.46),vec3(0.72,0.84,0.92),rk.h)*(d*1.7+0.04)+vec3(1.0)*pow(max(dot(rk.n,Hv),0.0),60.0)*2.2*rk.sh,1.0);
    return;
  }
  // broken ice
  gl_FragColor=vec4(rockLit(rk,Vo,Lo,layer,clamp(0.3+vHeat,0.0,1.0),0.1)+vec3(1.6,0.4,0.05)*vHeat*(1.0-rk.h)*step(1.5,layer),1.0); }`,
});

const _m = new THREE.Matrix4(),
  _q = new THREE.Quaternion(),
  _p = new V3(),
  _sc = new V3();

export class Debris {
  constructor(group, tGround, sun, eye, CAP = CAP0) {
    this.eye = eye;
    const PER = CAP / KINDS;
    this.cap = CAP;
    this.life = new Float32Array(CAP).fill(1e9);
    this.g = new Float32Array(CAP); // a pull of its own, km/s2: small rocks from small holes. 0: the world's
    this.onEnd = null; // onEnd(i): a crumb has worn away
    mat.uniforms.uSun = sun;
    this.group = group;
    this.next = 0;
    this.live = 0;
    this.p = new Float32Array(CAP * 3);
    this.v = new Float32Array(CAP * 3);
    this.ax = new Float32Array(CAP * 3);
    this.ang = new Float32Array(CAP);
    this.w = new Float32Array(CAP);
    this.size = new Float32Array(CAP);
    this.heat = new Float32Array(CAP);
    // which rock-smasher material each one is
    this.kind = Float32Array.from({ length: CAP }, () => KIND[(Math.random() * KIND.length) | 0]);
    // every shape twice: in full, and in a fifth of the triangles for rocks that are small on screen, where the material's
    // parallax carries the look
    this.meshes = [];
    this.small = [];
    for (let k = 0; k < KINDS; k++)
      for (const fine of [true, false]) {
        const g = generateRock({
          form: 'boulder',
          curve: 1,
          seed: 301 + k * 53,
          size: 2,
          detail: fine ? (MOBILE ? 7 : 9) : MOBILE ? 3 : 4,
          facets: 9 + k * 2,
          cut: 0.6,
          sharp: 0.8,
          lumps: 0.5,
          rough: 0.5,
          elong: 0.1 + 0.15 * k,
          flat: 0.1 * k,
        });
        const b = new THREE.BufferGeometry();
        b.setAttribute('position', new THREE.BufferAttribute(g.position, 3));
        b.setAttribute('normal', new THREE.BufferAttribute(g.normal, 3));
        b.setIndex(new THREE.BufferAttribute(g.index, 1));
        for (const a of ['aHeat', 'aKind']) {
          const t = new THREE.InstancedBufferAttribute(new Float32Array(PER), 1);
          t.setUsage(THREE.DynamicDrawUsage);
          b.setAttribute(a, t);
        }
        const m = new THREE.InstancedMesh(b, mat, PER);
        m.frustumCulled = false;
        m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        m.instanceMatrix.array.fill(0);
        m.count = 1;
        group.add(m);
        (fine ? this.meshes : this.small).push(m);
      }
  }
  /** pos and vel in world km and km/s */
  spawn(pos, vel, size, heat = 0, life = 1e9, g = 0) {
    const CAP = this.cap,
      i = this.next;
    this.next = (i + 1) % CAP;
    this.live = Math.min(CAP, this.live + 1);
    this.life[i] = life;
    this.g[i] = g;
    if (this.iced) heat = -1;
    this.p.set([pos.x, pos.y, pos.z], i * 3);
    this.v.set([vel.x, vel.y, vel.z], i * 3);
    _p.randomDirection();
    this.ax.set([_p.x, _p.y, _p.z], i * 3);
    this.ang[i] = Math.random() * 6;
    this.w[i] = 0.2 + Math.random() * 1.6;
    this.size[i] = size;
    this.heat[i] = heat;
  }
  update(dt, GM, coreR) {
    const { p, v, ax, ang, w, size, heat, life, eye } = this,
      ground = typeof coreR === 'function'; // coreR: a radius, or a function giving the ground's radius along a direction
    const all = [...this.meshes, ...this.small];
    for (const m of all) m.count = 0; // only rocks that are there get drawn
    for (let i = 0; i < this.cap; i++) {
      if (!(size[i] > 0)) continue;
      const o = i * 3,
        k = i % KINDS;
      {
        const x = p[o],
          y = p[o + 1],
          z = p[o + 2],
          r2 = x * x + y * y + z * z,
          r = Math.sqrt(r2);
        if (life[i] < 1e8 && (life[i] -= dt) <= 0) {
          if (this.onEnd) this.onEnd(i);
          size[i] = 0;
        } else if (ground ? r < R * 1.01 && r < coreR(x / r, y / r, z / r) : r < coreR) {
          if (this.onSwallow && !ground) this.onSwallow(i);
          size[i] = 0;
        } // back on the ground, or swallowed by the core
        else {
          const g = (this.g[i] ? -this.g[i] / r : -GM / (r2 * r)) * dt;
          v[o] += x * g;
          v[o + 1] += y * g;
          v[o + 2] += z * g;
          p[o] += v[o] * dt;
          p[o + 1] += v[o + 1] * dt;
          p[o + 2] += v[o + 2] * dt;
          ang[i] += w[i] * dt;
          if (heat[i] > 0) heat[i] = Math.max(0, heat[i] - dt * 0.12);
        }
      }
      const now = size[i] * (life[i] < 0.5 ? life[i] * 2 : 1);
      if (!(now > 0)) continue;
      _q.setFromAxisAngle(_p.set(ax[o], ax[o + 1], ax[o + 2]), ang[i]);
      _p.set(p[o] - eye.x, p[o + 1] - eye.y, p[o + 2] - eye.z);
      const m = (now > _p.length() * 0.02 ? this.meshes : this.small)[k],
        j = m.count++;
      _m.compose(_p, _q, _sc.setScalar(now));
      m.setMatrixAt(j, _m);
      m.geometry.attributes.aHeat.array[j] = heat[i];
      m.geometry.attributes.aKind.array[j] = this.kind[i];
    }
    for (const m of all) {
      m.visible = m.count > 0;
      if (!m.count) continue;
      for (const [a, n] of [
        [m.instanceMatrix, 16],
        [m.geometry.attributes.aHeat, 1],
        [m.geometry.attributes.aKind, 1],
      ]) {
        a.clearUpdateRanges();
        a.addUpdateRange(0, m.count * n);
        a.needsUpdate = true;
      }
    }
  }
  dispose() {
    for (const m of [...this.meshes, ...this.small]) {
      this.group.remove(m);
      m.geometry.dispose();
      m.dispose();
    }
    this.meshes = [];
    this.small = [];
  }
}
