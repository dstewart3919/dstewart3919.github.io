/* Every world as you see it from very far away: a small ball with its own colours, lit by the sun. It stands in for a
   world that has not been made yet, and for one too far off for the scene to reach. It is drawn at an easy distance,
   at the size and in the direction the real one has. */
import * as THREE from 'three';
import { Light } from '../engine/light.js';
import { V3, eye, state, AU, SUN_AT, clamp, LOG_PARS_V, LOG_V, LOG_PARS_F, LOG_F } from '../engine/world.js';
import { WORLDS, hereabouts } from './worlds.js';
import * as Glare from '../destroy/glare.js';

export const group = new THREE.Group(),
  FAR = 4e8;
const geo = new THREE.SphereGeometry(1, 40, 24),
  map = { value: null },
  list = [];

export async function init() {
  map.value = await new THREE.TextureLoader().loadAsync('assets/orbs.webp');
  map.value.generateMipmaps = false;
  map.value.minFilter = THREE.LinearFilter;
}

WORLDS.forEach((w, i) => {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      t: map,
      uSun: { value: new V3() },
      uLit: { value: Light.col },
      uGd: { value: new V3() },
      uGc: { value: new V3() },
      uTint: { value: new V3(1, 1, 1) },
      uAt: { value: (k => new THREE.Vector2(k % 3, 2 - Math.floor(k / 3)))(w.orb ?? i) },
      uAir: { value: new V3(...(w.air ? w.air.Mc : [0, 0, 0])).multiplyScalar(w.air ? 0.35 : 0) },
    },
    vertexShader:
      LOG_PARS_V +
      `
varying vec3 vN, vV, vG;
void main(){
  vN=position;
  vG=mat3(modelMatrix)*position;
  vec4 p=modelMatrix*vec4(position,1.0);
  vV=-p.xyz;
  gl_Position=projectionMatrix*viewMatrix*p;` +
      LOG_V +
      `}`,
    fragmentShader:
      LOG_PARS_F +
      `uniform sampler2D t; uniform vec3 uSun, uAir, uLit, uTint, uGd, uGc; uniform vec2 uAt; varying vec3 vN, vV, vG; void main(){ ` +
      LOG_F +
      `
 vec3 n=normalize(vN);
 vec2 q=vec2(atan(n.y,n.x)/6.2831853+0.5,asin(clamp(n.z,-1.0,1.0))/3.14159265+0.5);
 vec3 c=pow(textureLod(t,(uAt+clamp(q,vec2(0.004,0.008),vec2(0.996,0.992)))/3.0,0.0).rgb,vec3(2.2))*uTint;
 vec3 g=normalize(vG), l=max(dot(g,uSun),0.0)*uLit;
 float rim=pow(1.0-max(dot(g,normalize(vV)),0.0),3.0);
 gl_FragColor=vec4(c*(l*2.1+0.004)+uAir*rim*l*1.6+c*uGc*max(dot(g,uGd),0.0)*1.6,1.0);
 }`,
  });
  const m = new THREE.Mesh(geo, mat);
  m.frustumCulled = false;
  m.visible = false;
  group.add(m);
  const o = { w, m, ring: null };
  if (w.rings) {
    const r = new THREE.Mesh(
      new THREE.RingGeometry(w.rings.r0, w.rings.r1, 64, 1),
      new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        transparent: true,
        depthWrite: false,
        vertexShader:
          LOG_PARS_V +
          `varying float r; void main(){ r=length(position.xy); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); ` +
          LOG_V +
          `}`,
        fragmentShader:
          LOG_PARS_F +
          `varying float r; void main(){ ` +
          LOG_F +
          ` float gap=smoothstep(0.03,0.015,abs(r-1.99)); gl_FragColor=vec4(vec3(0.62,0.54,0.42),(r<1.53 ? 0.35 : 0.85)*(1.0-gap)); }`,
      }),
    );
    r.frustumCulled = false;
    m.add(r);
  }
  list.push(o);
});

const d = new V3(); /* the comet is far too small to be a ball in the sky: its glow stands for it (comet.js) */

/** swell: how much larger than life a world is drawn from here (nav.js) */
export function update(swell, hidden = false) {
  for (const { w, m } of list) {
    if (w.star || w.far || !hereabouts(w)) {
      m.visible = false;
      if (w.awake && !w.star && !w.far) {
        w.ground.group.visible = w.end.group.visible = false;
        if (w.ground.extra) w.ground.extra.visible = false;
      }
      continue;
    }
    d.subVectors(w.C, eye);
    const l = d.length(),
      show = !w.small && !w.star && !w.far && !hidden && w.state.phase !== 'gone' && (!w.awake || l > FAR);
    m.visible = show;
    if (w.awake) {
      const real = l <= FAR;
      w.ground.group.visible = real && w.state.phase !== 'gone';
      w.end.group.visible = real;
      if (w.ground.extra) w.ground.extra.visible = real;
    }
    if (!show) continue;
    const D = l < 2e6 ? l : 2e6 * (1 + 0.05 * Math.log(l / 2e6));
    m.position.copy(d).multiplyScalar(D / l);
    Glare.on(w.C, m.material.uniforms.uGc.value, m.material.uniforms.uGd.value);
    if (w.tint) m.material.uniforms.uTint.value.fromArray(w.tint).multiplyScalar(1.6);
    if (!w.first) m.quaternion.copy(w.Q);
    m.material.uniforms.uSun.value.copy(w.sun);
    if (!w.first) m.material.uniforms.uSun.value.applyQuaternion(w.Q);
    m.scale.setScalar((w.R * swell(w, l) * D) / l);
  }
}

/* From far off a world is less than a pixel wide. Then it is a point of light, as bright as it truly looks from here:
   by its size, how well its clouds or ground throw back the light, how far it is from the sun and from you, and how
   much of its lit side you see. As it grows past a couple of pixels (nearer, or in the telescope) the ball takes over */
const LOOK = {
  earth: [0.43, 0.62, 0.78, 1.0],
  moon: [0.12, 1.0, 0.98, 0.93],
  mercury: [0.14, 1.0, 0.88, 0.76],
  venus: [0.69, 1.0, 0.97, 0.86],
  mars: [0.17, 1.0, 0.58, 0.34],
  jupiter: [0.54, 1.0, 0.92, 0.8],
  saturn: [0.6, 1.0, 0.9, 0.68],
  uranus: [0.49, 0.66, 0.95, 1.0],
  neptune: [0.44, 0.45, 0.62, 1.0],
  ceres: [0.09, 0.95, 0.95, 0.95],
};

const NP = WORLDS.length + 4,
  pP = new Float32Array(NP * 3),
  pC = new Float32Array(NP * 3),
  pS = new Float32Array(NP),
  pg = new THREE.BufferGeometry();

for (const [n, a, k] of [
  ['position', pP, 3],
  ['aC', pC, 3],
  ['aS', pS, 1],
])
  pg.setAttribute(n, new THREE.BufferAttribute(a, k).setUsage(THREE.DynamicDrawUsage));

const dots = new THREE.Points(
  pg,
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
    vertexShader:
      LOG_PARS_V +
      `
attribute vec3 aC;
attribute float aS;
varying vec3 vC;
void main(){
  vC=aC;
  gl_Position=projectionMatrix*viewMatrix*vec4(position,1.0);
  gl_PointSize=aS;` +
      LOG_V +
      `}`,
    fragmentShader:
      LOG_PARS_F +
      `varying vec3 vC; void main(){ ` +
      LOG_F +
      ` vec2 q=gl_PointCoord*2.0-1.0; float r=dot(q,q); if(r>1.0) discard; gl_FragColor=vec4(vC*(exp(-r*12.0)*2.2+0.12*(1.0-r)*(1.0-r)),1.0); }`,
  }),
);

dots.frustumCulled = false;
dots.renderOrder = 1;
group.add(dots);
const _s = new V3(),
  _f = new V3();

/** k: how much of the sky's light gets through the air here, h: height of the picture in pixels */
export function points(camera, k, h) {
  const px = (h * 0.5) / Math.tan((camera.fov * Math.PI) / 360);
  let n = 0;
  camera.getWorldDirection(_f);
  const half = Math.atan(Math.tan((camera.fov * Math.PI) / 360) * Math.hypot(1, camera.aspect)) + 0.03;
  for (const { w, m } of list) {
    /* v95: a ball less than about half a pixel wide shows nothing (its point of light does), nor one that is out of
       view */
    if (m.visible) {
      const far = m.position.length(),
        wide = (m.scale.x * (w.rings ? w.rings.r1 : 1)) / far;
      if (wide * px < 0.3 || Math.acos(clamp(m.position.dot(_f) / far, -1, 1)) > half + Math.asin(Math.min(1, wide * 1.05)))
        m.visible = false;
    }
    const L = LOOK[w.name] || w.look;
    if (!L || w.star || w.far || w.state.phase === 'gone' || state.big || !hereabouts(w)) continue;
    d.subVectors(w.C, eye);
    const l = d.length(),
      wide = (w.R / l) * px;
    if (wide > 2.2) continue;
    const sun = _s.copy(SUN_AT).sub(w.C);
    if (w.sys) sun.setLength(w.au * AU);
    const r = sun.length(),
      ph = 0.5 - (0.5 * d.dot(sun)) / (l * r); /* how much of the lit half shows */
    const mag =
        -26.7 - 2.5 * Math.log10(Math.max(1e-30, L[0] * (w.R / r) ** 2 * (AU / l) ** 2 * ph * ph * (3 - 2 * ph) * 0.67 * (r / AU) ** 0)),
      b = Math.min(2.2, Math.pow(10, -0.4 * (mag - 1) * 0.55)),
      f =
        clamp((2.2 - wide) / 1.2, 0, 1) *
        Math.max(k, clamp(0.25 * (b - 2.2), 0, 0.3)) *
        Math.min(1, Math.max(Light.col.x, Light.col.z) + 0.02);
    const D = l < 2e6 ? l : 2e6 * (1 + 0.05 * Math.log(l / 2e6));
    d.multiplyScalar((D / l) * 0.999).toArray(pP, n * 3);
    for (let i = 0; i < 3; i++) pC[n * 3 + i] = L[i + 1] * f * (0.4 + 0.5 * b);
    pS[n] = (h / 844) * (5.5 + 2.8 * Math.min(b, 3));
    n++;
  }
  pg.setDrawRange(0, n);
  dots.visible = n > 0;
  if (n) for (const a of ['position', 'aC', 'aS']) pg.attributes[a].needsUpdate = true;
}
