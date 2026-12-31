/* Breaking the sound barrier. Air cannot get out of the way of something faster than sound, so it is squeezed into a
   cone behind the nose.
     near the speed of sound   the air behind the squeeze cools and its water comes out as a white cone of mist that
                               sits on the ship, flickering, torn at its back edge
     at the moment it breaks   the cone flashes out to a wide white skirt, and a shock runs out from the ship that
                               bends everything seen through it
     faster than sound         the mist is gone, and a thin cone is left that you only see by how it bends the view;
                               the faster you go, the narrower it is
   Only in air, and fainter as the air thins. The bending is drawn into the small picture that also carries the heat
   haze (post.js), so it costs next to nothing.
   In the ship's own frame, in km: the nose points to -z. The ship is about 0.08 long. */
import * as THREE from 'three';
import { V3, clamp, sstep, state, sunDir, LOG_PARS_V, LOG_V, LOG_PARS_F, LOG_F } from '../engine/world.js';
import { noiseTex } from '../destroy/billow.js';

export const SOUND = 0.34; // km/s
export const Mach = { m: 0, mist: 0, cone: 0, burst: 9, on: false };
const UT = { value: 0 },
  sun = { value: new V3(0, 1, 0) };
const g = new THREE.CylinderGeometry(1, 1, 1, 96, 24, true);
g.rotateX(Math.PI / 2); // along z, -0.5 .. 0.5

/* the shape: x along it 0 (front) .. 1 (back), radius r0 -> r1 with a little flare */
const VS = `
uniform float uZ0, uLen, uR0, uR1, uFl, uT;
varying float vX;
varying float vA;
varying vec3 vN, vP;
void main(){
  float x=position.z+0.5, a=atan(position.y,position.x);
  float r=mix(uR0,uR1,pow(x,uFl));
  r*=1.0+0.035*x*sin(a*5.0+uT*9.0)*sin(a*3.0-uT*6.0);
  vec2 d=vec2(cos(a),sin(a));
  vec3 p=vec3(d*r,uZ0+uLen*x);
  float slope=(uR1-uR0)*uFl*pow(max(x,0.02),uFl-1.0)/uLen;
  vN=normalMatrix*normalize(vec3(d,-slope));
  vX=x;
  vA=a;
  vec4 mv=modelViewMatrix*vec4(p,1.0);
  vP=mv.xyz;
  gl_Position=projectionMatrix*mv;`;

const shape = () => ({
  uZ0: { value: 0 },
  uLen: { value: 1 },
  uR0: { value: 0 },
  uR1: { value: 1 },
  uFl: { value: 1 },
  uT: UT,
  tN: { value: noiseTex() },
  uK: { value: 0 },
});

const cover = {
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  blending: THREE.CustomBlending,
  blendEquation: THREE.AddEquation,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneMinusSrcAlphaFactor,
  blendSrcAlpha: THREE.ZeroFactor,
  blendDstAlpha: THREE.OneFactor,
};

const mistMat = () =>
  new THREE.ShaderMaterial({
    ...cover,
    uniforms: { ...shape(), uGo: { value: 0 }, uSun: sun, uLight: { value: 1 } },
    vertexShader: LOG_PARS_V + VS + LOG_V + `}`,
    fragmentShader:
      LOG_PARS_F +
      `uniform sampler2D tN; uniform float uK, uGo, uT, uLight; uniform vec3 uSun; varying float vX, vA; varying vec3 vN, vP; void main(){ ` +
      LOG_F +
      `
 vec2 c=vec2(cos(vA),sin(vA));
 float x=vX;
 vec2 q=c*(0.55+0.45*x);
 float n=texture2D(tN,q*0.62+vec2(uT*0.9,-uT*0.7)).r, m=texture2D(tN,q*1.7*vec2(1.0,1.0)+vec2(-uT*1.6,uT*1.3)+x*0.4).g, s=texture2D(tN,vec2(vA*1.9098593,x*0.35-uT*2.4)).b; /* streaks blown back along it */
  float d=0.40*n+0.32*m+0.42*s, edge=smoothstep(0.0,0.10,x)*(1.0-smoothstep(0.50+0.45*d-uGo*0.5,0.72+0.40*d-uGo*0.4,x));
  float f=abs(dot(normalize(vN),normalize(vP)));
  float body=mix(1.15,0.55,f);
  float a=clamp(edge*body*smoothstep(0.18+uGo*0.55,0.70+uGo*0.35,d+0.22*(1.0-x))*uK,0.0,0.96);
  if(a<0.004) discard;
  float l=0.62+0.38*dot(normalize(vN)*(gl_FrontFacing ? 1.0 : -1.0),uSun);
  vec3 col=mix(vec3(0.62,0.70,0.80),vec3(1.0,1.0,1.0),clamp(l*0.8+0.25*d,0.0,1.0))*uLight;
  gl_FragColor=vec4(col*a,a);
  }`,
  });

/* how it bends the view: red, green = how far, as a share of the picture. A thin sheet of squeezed air: strongest
   where you look along it, and in ripples behind the front */
const bendMat = () =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    uniforms: { ...shape(), uAsp: { value: 1 }, uGo: { value: 0 } },
    vertexShader: VS + `}`,
    fragmentShader: `
uniform sampler2D tN;
uniform float uK, uAsp, uT, uGo;
varying float vX, vA;
varying vec3 vN, vP;
void main(){
  vec3 n=normalize(vN);
  float f=1.0-abs(dot(n,normalize(vP)));
  vec2 c=vec2(cos(vA),sin(vA));
  vec2 w=texture2D(tN,c*0.5+vec2(0.0,vX*0.7-uT*1.8)).rg-0.5;
  float front=smoothstep(0.0,0.06,vX)*(1.0-smoothstep(0.74,1.0,vX)), wave=0.52+0.48*sin(vX*22.0-uT*26.0+w.x*4.0);
  vec2 o=(n.xy*(0.45+0.9*f*f)*wave*1.25*smoothstep(0.10,0.75,vX)+w*0.9*smoothstep(0.0,0.4,vX))*front*uK*0.034;
  gl_FragColor=vec4(o/vec2(uAsp,1.0),0.0,0.0);
}`,
  });

export const group = new THREE.Group(),
  bends = new THREE.Scene(),
  holder = new THREE.Group();
bends.add(holder);
bends.matrixWorldAutoUpdate = true;

const mk = (mat, parent) => {
  const m = new THREE.Mesh(g, mat);
  m.frustumCulled = false;
  m.visible = false;
  m.renderOrder = 8;
  parent.add(m);
  return m;
};

const collar = mk(mistMat(), group),
  small = mk(mistMat(), group),
  skirt = mk(mistMat(), group),
  veil = mk(mistMat(), group),
  cone = mk(bendMat(), holder),
  sheet = mk(bendMat(), holder),
  shock = mk(bendMat(), holder);

const set = (m, z0, len, r0, r1, fl, k, go = 0) => {
  m.visible = k > 0.01;
  if (!m.visible) return;
  const u = m.material.uniforms;
  u.uZ0.value = z0;
  u.uLen.value = len;
  u.uR0.value = r0;
  u.uR1.value = r1;
  u.uFl.value = fl;
  u.uK.value = k;
  u.uGo.value = go;
};

let was = false,
  wet = 1;

/** S: the ship. air: 0..1, how thick it is here. light: how much daylight. aspect: of the picture. Returns true at the
    moment the barrier breaks, either way */
export function update(dt, S, air, light, aspect, inside) {
  const m = (Mach.m = S.speed / SOUND);
  let bang = false;
  UT.value = state.t % 100;
  const over = was ? m > 0.93 : m >= 1; // a little slack, so that flying right at the speed of sound does not crack again and again
  if (over !== was) {
    was = over;
    if (air > 0.02 && !S.landed) {
      bang = true;
      Mach.burst = 0;
    }
  }
  Mach.burst += dt;
  wet += (0.8 + 0.35 * Math.sin(state.t * 2.7) * Math.sin(state.t * 4.3 + 1) - wet) * Math.min(1, dt * 6);
  const near = sstep(0.8, 0.99, m) * (1 - sstep(1.12, 1.75, m));
  Mach.mist += (near * air - Mach.mist) * (1 - Math.exp(-dt * 7));
  Mach.cone += (sstep(0.97, 1.08, m) * (1 - 0.72 * sstep(2.0, 6.0, m)) * air - Mach.cone) * (1 - Math.exp(-dt * 5));
  const b = Mach.burst,
    B = b < 1.6 ? air : 0,
    q = clamp(b / 1.1, 0, 1),
    half = Math.asin(clamp(1 / Math.max(m, 1.12), 0.16, 0.9)),
    tan = Math.tan(half);
  for (const x of [collar, small, skirt, veil]) x.material.uniforms.uLight.value = 0.1 + 0.95 * light;
  const see = inside ? 0.35 : 1;
  set(collar, -0.014, 0.03, 0.012, 0.066, 0.55, Mach.mist * wet * 1.5 * see);
  set(small, -0.038, 0.014, 0.003, 0.02, 0.6, Mach.mist * (1.5 - wet) * 1.1 * see); /* one at the wings, a small one at the nose */
  set(
    skirt,
    -0.02 + 0.02 * q,
    0.03 + 0.02 * q,
    0.02 + 0.06 * q,
    0.07 + 0.12 * Math.pow(q, 0.6),
    0.6,
    B * 1.5 * Math.min(1, b * 14) * Math.pow(1 - q, 1.2) * see,
    0.75 * q,
  );
  set(
    veil,
    -0.052,
    Math.min(0.16, 0.088 / tan),
    0.001,
    Math.min(0.16 * tan, 0.088),
    1,
    Mach.cone * (0.42 - 0.24 * sstep(1.6, 4, m)) * see,
    0.25,
  );
  const kk = inside ? 0 : Mach.cone * 0.75; // from the pilot's seat only the moment itself bends the view, or the dials could not be read
  const L = Math.min(0.16, 0.088 / tan),
    L2 = Math.min(0.1, 0.055 / tan); // it ends before the chasing camera, so its rim is seen
  set(cone, -0.052, L, 0.001, L * tan, 1, kk * 1.7);
  set(sheet, -0.012, L2, 0.01, 0.01 + L2 * tan, 1, kk);
  set(
    shock,
    -0.03 - 0.02 * q,
    0.1 + 0.3 * q,
    0.02 + 0.3 * Math.pow(q, 0.7),
    0.06 + 0.75 * Math.pow(q, 0.7),
    0.8,
    B * (inside ? 0.8 : 2.6) * Math.min(1, b * 10) * (1 - sstep(0.35, 1, q)),
  );
  Mach.on = cone.visible || sheet.visible || shock.visible;
  for (const x of [cone, sheet, shock]) x.material.uniforms.uAsp.value = aspect;
  return bang;
}

/** just before the picture is drawn: the bending cones sit where the ship is. h: the ship's own node */
export function place(h, camera) {
  holder.position.setFromMatrixPosition(h.matrixWorld);
  holder.quaternion.setFromRotationMatrix(h.matrixWorld);
  holder.updateMatrixWorld(true);
  holder2.position.copy(holder.position);
  holder2.quaternion.copy(holder.quaternion);
  holder2.updateMatrixWorld(true);
  sun.value.copy(sunDir).transformDirection(camera.matrixWorldInverse);
}

/** v99: the ship's outline for the two masks: its points drawn together on a fine grid (a 170th of its length) and the
    triangles that vanish left out. The masks are a quarter of the picture's size, where the full 46,000 show nothing
    more */
function rough(geo, cell) {
  const p = geo.attributes.position,
    ix = geo.index,
    n = ix ? ix.count : p.count,
    of = new Map(),
    pos = [],
    out = [],
    seen = new Set(),
    v = new V3(),
    at = i => {
      v.fromBufferAttribute(p, i);
      const k = Math.round(v.x / cell) + ',' + Math.round(v.y / cell) + ',' + Math.round(v.z / cell);
      let q = of.get(k);
      if (q === undefined) {
        of.set(k, (q = pos.length / 3));
        pos.push(v.x, v.y, v.z);
      }
      return q;
    };
  for (let i = 0; i < n; i += 3) {
    const a = at(ix ? ix.getX(i) : i),
      b = at(ix ? ix.getX(i + 1) : i + 1),
      c = at(ix ? ix.getX(i + 2) : i + 2);
    if (a === b || b === c || a === c) continue;
    const k = [a, b, c].sort((x, y) => x - y).join();
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(a, b, c);
  }
  const g2 = new THREE.BufferGeometry();
  g2.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g2.setIndex(out);
  return g2;
}

/** the ship's own shape, a little swollen, wipes the bending out where it stands: the air bends, the ship does not */
export function mask(model) {
  const m = model.clone(true),
    black = new THREE.MeshBasicMaterial({
      color: 0x0000ff, // blue: 'the ship is here', read by post.js
      depthTest: false,
      depthWrite: false,
      side: THREE.DoubleSide,
      transparent: true,
      toneMapped: false,
    });
  m.traverse(o => {
    if (o.isMesh) {
      if (!o.isSkinnedMesh) {
        o.geometry.computeBoundingBox();
        const s = o.geometry.boundingBox.getSize(new V3());
        o.geometry = rough(o.geometry, Math.max(s.x, s.y, s.z) / 170);
      }
      o.material = black;
      o.renderOrder = 9;
      o.frustumCulled = false;
    }
  });
  const h = new THREE.Group();
  h.add(m);
  h.scale.set(1.05, 1.18, 1.03);
  holder.add(h, m.clone(true)); // and as it is: swollen from the middle, a thin wingtip no longer lies over itself
  const m2 = m.clone(true),
    dark = new THREE.MeshBasicMaterial({ color: 0, depthTest: false, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  m2.traverse(o => {
    if (o.isMesh) o.material = dark;
  });
  holder2.add(m2);
}

/** the ship as a black shape, for what it cuts out of the sun's light (post.js) */
export const shade = new THREE.Scene(),
  holder2 = new THREE.Group();
shade.add(holder2);
