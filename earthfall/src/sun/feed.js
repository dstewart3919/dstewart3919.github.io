/* Feed a world to a star. It comes in on a curve; the star's pull draws it out, splits it and melts it, and the melt
   runs ahead of it in a glowing stream that whips down on to the surface. What is left follows and goes under: a deep
   pit, three rings of waves, a crown of plasma. The star keeps what it ate: it is a little bigger afterwards, for good
   (until it is rebuilt). True to size a planet would be a speck here, so all but Jupiter are drawn several times
   larger than life. Lengths in the group's units (R = the star's own radius at first). */
import * as THREE from 'three';
import { R, V3, rand, clamp, sstep, state as game, LATE, GLOW, LOG_PARS_V, LOG_V, LOG_PARS_F, LOG_F } from '../engine/world.js';
import { bodyMat, mapOf, orb } from '../destroy/collide.js';
import * as Sun from './sun.js';
import * as Splash from './splash.js';

const MENU = {
  throwmoon: { map: 'assets/moon_color.webp', r: 0.04, grow: 0.006 },
  throwmars: { map: 'assets/mars_color.webp', r: 0.052, grow: 0.01 },
  throwvenus: { map: 'assets/venus_color.webp', r: 0.064, grow: 0.015 },
  throwearth: { map: 'assets/earth_day.jpg', r: 0.068, grow: 0.017 },
  throwjupiter: { map: 'assets/jupiter_color.webp', r: 0.125, grow: 0.05 },
};

const SEG = 56,
  T1 = 4.4,
  T2 = 6.6,
  HEAD0 = 2.5,
  HEAD1 = 4.0,
  _a = new V3(),
  _b = new V3(),
  _c = new V3(),
  _d = new V3(),
  _m = new THREE.Matrix4();

function ribbon() {
  const g = new THREE.BufferGeometry(),
    uv = [],
    ix = [];
  for (let i = 0; i <= SEG; i++) uv.push(i / SEG, -1, i / SEG, 1);
  for (let i = 0; i < SEG; i++) {
    const o = i * 2;
    ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
  }
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((SEG + 1) * 6), 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(ix);
  g.boundingSphere = new THREE.Sphere(new V3(), 1e9);
  const m = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: false,
      side: THREE.DoubleSide,
      ...GLOW,
      uniforms: { ...LATE.U, tS: Sun.skin, uK: { value: 0 }, uT: { value: 0 }, uLen: { value: 1 } },
      vertexShader:
        LOG_PARS_V + `varying vec2 q; void main(){ q=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); ` + LOG_V + `}`,
      fragmentShader:
        LOG_PARS_F +
        `uniform highp sampler2D tSceneD; uniform sampler2D tS; uniform vec3 uSceneP; uniform float uK, uT, uLen; varying vec2 q; void main(){ ` +
        LOG_F +
        `
 if(uSceneP.z<0.5 || gl_FragDepth*0.9997>texture2D(tSceneD,gl_FragCoord.xy*uSceneP.xy).r) discard;
 float s=q.x*uLen;
 vec3 a=texture2D(tS,vec2(s*0.42-uT*0.34,q.y*0.16+0.2)).rgb, b=texture2D(tS,vec2(s*1.1-uT*0.75,q.y*0.40+0.6+a.b*0.10)).rgb;
 float y=abs(q.y+(a.g-0.5)*0.5), body=1.0-smoothstep(0.25,0.98,y), d=body*(0.25+1.7*a.g*b.g+0.7*b.b*b.b)*smoothstep(0.0,0.06,q.x)*(1.0-smoothstep(0.97,1.0,q.x));
 float core=exp(-y*y*14.0);
 vec3 c=mix(vec3(0.95,0.20,0.03),vec3(1.2,0.62,0.16),smoothstep(0.05,0.5,d));
 c=mix(c,vec3(1.3,1.08,0.76),smoothstep(0.55,1.2,d+core*0.4));
 gl_FragColor=vec4(c*(d+core*0.25*body)*uK,1.0);
 }`,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 7;
  m.layers.set(LATE.LAYER);
  return m;
}

/** to be built ahead of time */
export const kit = () => [ribbon(), new THREE.Mesh(orb, bodyMat(null))];

/** H: { SUN, group, items, size() (the star's radius now), step(k) (it grows), fall(power) } */
export function makeFeed(H) {
  const { SUN, group, items } = H;
  return function feed(dir, kind) {
    const o = MENU[kind],
      m = new THREE.Mesh(orb, bodyMat(mapOf(o.map))),
      U = m.material.uniforms,
      S = ribbon(),
      side = _a
        .set(rand(-0.5, 0.5), Math.random() < 0.7 ? 1 : -1, 0)
        .applyQuaternion(H.camQ())
        .addScaledVector(dir, 0)
        .clone();
    side.addScaledVector(dir, -side.dot(dir)).normalize();
    m.frustumCulled = false;
    group.add(m, S);
    U.uSun.value = new V3();
    m.rotation.set(0.3, 0, rand(0, 6));
    let t = 0,
      spit = 0,
      down = false,
      wet = 0;
    const toEye = SUN.eye.clone().normalize();
    if (side.dot(toEye) < 0) side.negate();
    // it passes on your side of the star
    if (dir.dot(toEye) < 0.9) side.addScaledVector(toEye, 0.8).addScaledVector(dir, -side.dot(dir)).normalize();
    const at = (x, out) => {
      const rho = 1 + 1.35 * (1 - x),
        ph = 1.25 * Math.pow(rho - 1, 0.85);
      return out
        .copy(dir)
        .multiplyScalar(Math.cos(ph))
        .addScaledVector(side, Math.sin(ph))
        .multiplyScalar(rho * H.size());
    };
    items.push({
      update(dt) {
        t += dt;
        const s = H.size(),
          xp = t < T1 ? 0.8 * Math.pow(t / T1, 1.35) : 0.8 + 0.22 * Math.min(1, (t - T1) / (T2 - T1)),
          xh = Math.max(xp, t < HEAD0 ? xp : xp + (1.0 - xp) * sstep(HEAD0, HEAD1, t)),
          near = clamp((xp - 0.3) / 0.45, 0, 1),
          waste = sstep(T1 - 0.9, T2, t),
          rp = o.r * R * (1 - 0.55 * waste);
        at(xp, _b);
        m.position.copy(_b).sub(SUN.eye);
        m.scale.setScalar(rp);
        m.rotateZ(dt * 0.35 * (1 - near));
        m.updateMatrixWorld();
        U.uSun.value.copy(_b).normalize().negate();
        _m.copy(m.matrixWorld).invert();
        _c.copy(SUN.eye).negate().multiplyScalar(SUN.s).applyMatrix4(_m);
        U.uTo.value.copy(_c);
        U.uRt.value = s / rp;
        U.uPull.value = near * near * 1.1;
        U.uHot.value = 0.3 * near * near + waste * 0.9;
        U.uT.value = game.t;
        U.uGone.value = clamp((t - T1 - 0.7) / 0.9, 0, 1);
        m.visible = t < T1 + 1.7;
        if (H.orbit.dist < R * 3.8 * SUN.G && t < T1) H.orbit.dist += (R * 3.8 * SUN.G - H.orbit.dist) * (1 - Math.exp(-dt * 1.3));
        const x0 = Math.max(0, xp - 0.05 * near),
          open = t > HEAD0 - 0.4 && t < T2 - 0.25;
        S.visible = open;
        if (open) {
          const P = S.geometry.attributes.position;
          let len = 0;
          for (let i = 0; i <= SEG; i++) {
            const q = i / SEG,
              x = x0 + (xh - x0) * q;
            at(x, _b);
            at(Math.min(1.02, x + 0.01), _c).sub(_b);
            if (i) len += _d.distanceTo(_b);
            _d.copy(_b);
            _b.sub(SUN.eye);
            _c.cross(_b).normalize();
            const w = o.r * R * (0.95 * Math.pow(1 - q, 1.6) + 0.42 + 0.35 * q * q) * (0.4 + 0.6 * sstep(HEAD0 - 0.4, HEAD1, t)) * 1;
            P.setXYZ(i * 2, _b.x - _c.x * w, _b.y - _c.y * w, _b.z - _c.z * w);
            P.setXYZ(i * 2 + 1, _b.x + _c.x * w, _b.y + _c.y * w, _b.z + _c.z * w);
          }
          P.needsUpdate = true;
          S.material.uniforms.uLen.value = len / R;
          S.material.uniforms.uT.value = game.t % 500;
          S.material.uniforms.uK.value = sstep(HEAD0 - 0.4, HEAD0 + 0.5, t) * (1 - sstep(T2 - 1.0, T2 - 0.25, t));
        }
        if (t > HEAD1 && t < T2) {
          wet -= dt;
          if (wet < 0) {
            wet = 0.2;
            Sun.wound(dir, o.r * 330, 0.4, true);
          }
          spit += dt * 9;
          while (spit > 1) {
            spit--;
            Splash.burst(dir, 1, 0.35 + o.r * 4, o.r * 0.6);
          }
          game.shake = Math.max(game.shake, 0.18 + o.r);
        }
        if (!down && t > T2 - 0.5) {
          down = true;
          const p = clamp(0.55 + o.r * 4, 0, 1.1);
          Sun.wound(dir, 420 * o.r + 38, p);
          Sun.erupt(dir, 0.8 + p);
          Splash.burst(dir, Math.round(16 + 190 * o.r), 0.55 + o.r * 5, o.r * 0.9);
          game.shake = Math.max(game.shake, 0.5 + 3 * o.r);
          SUN.Waves.pulse(dir.clone().multiplyScalar(s), 0.5 + 4 * o.r);
          H.fall(0.5 + 3 * o.r);
          H.grow(o.grow);
          for (const [d, k] of [
            [0.9, 0.75],
            [1.9, 0.5],
          ]) {
            let w = d;
            items.push({
              update(q) {
                if ((w -= q) > 0) return;
                Sun.ripple(dir, p * k);
                if (k > 0.6) Splash.burst(dir, Math.round(8 + 60 * o.r), 0.5 + o.r * 3, o.r * 0.5);
                return false;
              },
            });
          }
        }
        if (t > T2 + 1.2) {
          group.remove(m, S);
          m.material.dispose();
          S.geometry.dispose();
          S.material.dispose();
          return false;
        }
      },
      stop() {
        group.remove(m, S);
      },
    });
  };
}
