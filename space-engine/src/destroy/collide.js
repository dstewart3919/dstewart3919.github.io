/* Two worlds meet. Another planet is thrown at this one, true to size. As it nears, tides draw it out towards its
   target and split its crust; where they touch it is squashed, and its melt runs out over the ground; it sinks in, and
   a wall of molten rock stands up round the place.
   A small one (the Moon, Mars, Mercury against the Earth) leaves the planet alive but alight from pole to pole. The
   wreckage swings into a ring, and over about half a minute the ring gathers itself into a new moon, first glowing,
   then grey. A big one is the end of the planet.
   Everything is in the target world's own units (destroy.js). */
import * as THREE from 'three';
import { R, MOBILE, V3, sunDir, rand, clamp, sstep, state as game, LOG_PARS_V, LOG_V, LOG_PARS_F, LOG_F } from '../engine/world.js';
import { noiseTex } from './billow.js';
import { generateRock } from '../vendor/rock-smasher/js/rock.js';

const NOISE = `uniform sampler2D tN; vec3 tw(vec3 n){ vec3 w=pow(abs(n),vec3(4.0)); return w/(w.x+w.y+w.z); }
float nz(vec3 p, vec3 w){ return texture2D(tN,p.yz).r*w.x+texture2D(tN,p.zx).r*w.y+texture2D(tN,p.xy).r*w.z; }
vec3 melt(float T){ return vec3(1.9,0.20,0.015)*smoothstep(0.05,0.5,T)+vec3(2.2,0.95,0.08)*smoothstep(0.42,0.9,T)+vec3(1.6,1.6,0.8)*smoothstep(0.85,1.35,T); }\n`;
const maps = {};

export const mapOf = f =>
  maps[f] ||
  (maps[f] = (() => {
    const t = new THREE.TextureLoader().load(f);
    t.wrapS = THREE.RepeatWrapping;
    t.anisotropy = 4;
    return t;
  })());

export const orb = new THREE.SphereGeometry(1, 128, 96);

/** uTo: where the target is, seen from the planet's middle, in its own radii; uRt: the target's radius in the same;
    uPull: tides, uHot: how molten */
export const bodyMat = map =>
  new THREE.ShaderMaterial({
    uniforms: {
      t: { value: map },
      tN: { value: noiseTex() },
      uSun: { value: sunDir },
      uTo: { value: new V3() },
      uRt: { value: 1 },
      uPull: { value: 0 },
      uHot: { value: 0 },
      uT: { value: 0 },
      uGone: { value: 0 },
    },
    vertexShader:
      LOG_PARS_V +
      `
uniform vec3 uTo;
uniform float uRt, uPull;
varying vec3 vO, vN, vW;
varying float vQ;
void main(){
  vO=position;
  vec3 d=normalize(uTo), p=position;
  float a=dot(p,d);
  vec3 side=p-d*a;
  float k=uPull*(a>0.0 ? 0.55*a*a+0.10 : 0.22*a*a);
  p=side*(1.0-0.20*uPull*(0.4+0.6*a*a))+d*(a+(a>0.0 ? k : -k));                       // drawn out along the line between them
  vec3 q=p-uTo;
  float l=length(q), inn=uRt*1.004-l;
  vQ=0.0;
  if(inn>-0.10){
    vec3 n=q/max(l,1e-5), tn=n+d;
    tn-=n*dot(tn,n);
    float tl=length(tn);
    float push=max(inn,0.0);
    vQ=smoothstep(-0.10,0.12,inn);
    if(push>0.0){
      q=n*(uRt*1.004)+(tl>1e-4 ? tn/tl : vec3(0.0))*push*0.85;
      q=normalize(q)*(uRt*1.004+0.035*push+0.012);
      p=q+uTo;
    }
  }
  // what would be inside the other runs out over it
  vN=normalize(mat3(modelMatrix)*normalize(mix(position,normalize(p-uTo*0.0),0.6)));
  vec4 w=modelMatrix*vec4(p,1.0);
  vW=w.xyz;
  gl_Position=projectionMatrix*viewMatrix*w;` +
      LOG_V +
      `}`,
    fragmentShader:
      LOG_PARS_F +
      NOISE +
      `uniform sampler2D t; uniform vec3 uSun, uTo; uniform float uHot, uPull, uT, uGone; varying vec3 vO, vN, vW; varying float vQ; void main(){ ` +
      LOG_F +
      `
 vec3 o=normalize(vO), w=tw(o);
 vec3 c=pow(texture2D(t,vec2(atan(o.y,o.x)/6.2831853+0.5,asin(clamp(o.z,-1.0,1.0))/3.14159265+0.5)).rgb,vec3(2.2));
 float a=nz(o*0.55,w), b=nz(o*1.7+a*0.2,w), e=nz(o*5.0,w);
    float near=0.5+0.5*dot(o,normalize(uTo));
    float cr=1.0-abs(b*2.0-1.0);
    float open=uPull*near*near*1.15+uHot*0.9+vQ*1.1;
    float crack=smoothstep(1.02-0.42*open,1.10-0.30*open,cr+0.10*e);
    float flood=smoothstep(0.75,1.5,open+a*0.7-0.1);
    float flow=nz(o*2.1+vec3(uT*0.012,0.0,-uT*0.010),w);
    float full=clamp(open-0.9,0.0,1.0), T=max(crack*(0.50+0.45*min(open,1.0))*(1.0-0.9*full),flood*(0.02+1.25*smoothstep(0.22,0.78,flow*0.65+e*0.35)));
    float l=max(dot(normalize(vN),uSun),0.0);
    vec3 col=c*(l*2.0+0.006)*(1.0-0.75*clamp(open,0.0,1.0))*(1.0-flood);
    float em=smoothstep(0.1,0.8,T);
    col+=melt(T)*(0.45+0.6*e)*em;
    if(uGone>0.0 && e*0.6+a*0.4<uGone*1.15) discard;
    gl_FragColor=vec4(col,1.0+em*1.2);
    }`,
  });

/* the wall of molten rock thrown up round the place: a crown that rises, leans out and tears */
const crown = new THREE.CylinderGeometry(1, 1, 1, 120, 20, true);
crown.translate(0, 0.5, 0);

const crownMat = () =>
  new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: {
      tN: { value: noiseTex() },
      uK: { value: 0 },
      uT: { value: 0 },
      uR0: { value: 1 },
      uH: { value: 1 },
      uSeed: { value: Math.random() * 7 },
      uSun: { value: sunDir },
    },
    vertexShader:
      LOG_PARS_V +
      `
uniform sampler2D tN;
uniform float uK, uR0, uH, uSeed;
varying vec2 vU;
varying vec3 vP;
void main(){
  vU=uv;
  float h=position.y, n=texture2D(tN,vec2(uv.x*3.0+uSeed,0.3)).r, m=texture2D(tN,vec2(uv.x*9.0+uSeed,0.7)).g;
  float up=sin(min(uK*1.25,1.0)*3.14159*0.62)*uH*(0.45+0.9*n+0.35*m), r=uR0*(1.0+0.9*uK+h*h*(0.55+1.1*uK)*(0.6+0.8*n));
  vec3 p=vec3(position.x*r,h*up-${R}.0+sqrt(max(0.0,${R}.0*${R}.0-min(r*r,${R}.0*${R}.0*0.96)))-uH*0.05,position.z*r);
  vP=vec3(uv.x*8.0,h*2.0,uSeed);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0);` +
      LOG_V +
      `}`,
    fragmentShader:
      LOG_PARS_F +
      NOISE +
      `uniform float uK, uT, uSeed; varying vec2 vU; varying vec3 vP; void main(){ ` +
      LOG_F +
      `
 float a=texture2D(tN,vec2(vU.x*6.0,vU.y*0.7-uK*0.5+uSeed)).r, b=texture2D(tN,vec2(vU.x*19.0+a*0.3,vU.y*2.2-uK*1.1)).g, n=a*0.6+b*0.4;
 if(n<vU.y*0.55+uK*0.75-0.18) discard;
 float T=1.0-uK*1.05-vU.y*0.40+(b-0.5)*1.3;
 float em=smoothstep(0.1,0.8,T);
 gl_FragColor=vec4(vec3(0.05,0.035,0.03)*(0.4+a)+melt(T)*(0.16+0.42*b),1.0+em*0.5);
 }`,
  });

/* the wreckage: thrown out of the wound, swung into a ring, gathered into a moon. All worked out from the time */
const ND = MOBILE ? 700 : 1500;
let rock = null;

function ringGeo() {
  if (!rock)
    rock = generateRock({
      form: 'boulder',
      curve: 1,
      seed: 23,
      size: 2,
      detail: 4,
      facets: 8,
      cut: 0.5,
      sharp: 0.6,
      lumps: 0.4,
      rough: 0.4,
      elong: 0.25,
      flat: 0.15,
    });
  const g = new THREE.InstancedBufferGeometry(),
    S = new Float32Array(ND * 4),
    Q = new Float32Array(ND * 4);
  g.setAttribute('position', new THREE.BufferAttribute(rock.position, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(rock.normal, 3));
  g.setIndex(new THREE.BufferAttribute(rock.index, 1));
  for (let i = 0; i < ND * 4; i++) {
    S[i] = Math.random();
    Q[i] = Math.random();
  }
  g.setAttribute('aS', new THREE.InstancedBufferAttribute(S, 4));
  g.setAttribute('aQ', new THREE.InstancedBufferAttribute(Q, 4));
  g.instanceCount = ND;
  return g;
}

const MOON_A = 2.75,
  GATHER = 13,
  SPAN = 24; // the new moon's distance (radii), when the ring begins to gather (s), how long that takes

const ringMat = () =>
  new THREE.ShaderMaterial({
    uniforms: {
      tN: { value: noiseTex() },
      uT: { value: 0 },
      uX: { value: new V3() },
      uY: { value: new V3() },
      uZ: { value: new V3() },
      uAt: { value: new V3() },
      uSun: { value: sunDir },
      uMoon: { value: new V3() },
      uE: { value: new V3() },
    },
    vertexShader:
      LOG_PARS_V +
      `attribute vec4 aS, aQ; uniform float uT; uniform vec3 uX, uY, uZ, uAt, uMoon, uE; varying vec3 vN, vO, vP; varying float vH;
void main(){
  float r=mix(1.45,3.5,pow(aS.x,0.8)), w=0.42*pow(r,-1.5), ph=aS.y*0.9-0.45+uT*w*2.2, th=(aS.z-0.5)*0.16*(1.0+2.5*exp(-uT*0.25));
  vec3 orb=(uX*cos(ph)+uY*sin(ph))*r+uZ*th*r;
  float o=min(1.0,uT/(4.0+4.0*aQ.x));
  o=o*o*(3.0-2.0*o);
  vec3 out_=normalize(uAt+(aQ.yzw-0.5)*1.5+uY*0.5);
  vec3 fly=uAt*0.98+out_*(uT*(0.20+0.5*aQ.x))*exp(-uT*0.10);
  vec3 p=mix(fly,orb,o);
  float l=length(p);
  p*=max(l,1.02)/l;
  float g=clamp((uT-${GATHER.toFixed(1)}-aS.w*${(SPAN * 0.72).toFixed(1)})/5.0,0.0,1.0);
  g=g*g*(3.0-2.0*g);
  p=mix(p,uMoon,g);
  float s=(0.006+0.05*pow(aQ.w,5.0))*min(1.0,uT*2.0)*(1.0-smoothstep(0.75,1.0,g));
  vH=clamp(1.35-uT*0.09-0.3*aQ.y,0.0,1.3)+g*(1.0-g)*1.2;
  float a=uT*(0.6+2.0*aQ.z)+aQ.x*6.0;
  vec3 k=normalize(aQ.xyz-0.5), v=position*s, n=normal;
  v=v*cos(a)+cross(k,v)*sin(a)+k*dot(k,v)*(1.0-cos(a));
  n=n*cos(a)+cross(k,n)*sin(a)+k*dot(k,n)*(1.0-cos(a));
  vN=n;
  vO=position;
  vP=p;
  gl_Position=s>1e-5 ? projectionMatrix*viewMatrix*modelMatrix*vec4((p+v)*${R}.0-uE,1.0) : vec4(2.0,2.0,2.0,1.0);` +
      LOG_V +
      `}`,
    fragmentShader:
      LOG_PARS_F +
      NOISE +
      `uniform vec3 uSun; varying vec3 vN, vO, vP; varying float vH; void main(){ ` +
      LOG_F +
      `
 vec3 n=normalize(vN);
 float a=nz(vO*0.6,tw(n)), b=dot(vP,uSun), sh=b<0.0 ? smoothstep(0.97,1.02,length(vP-uSun*b)) : 1.0;
 float T=vH-0.35+(a-0.5)*1.1, em=smoothstep(0.1,0.8,T);
 gl_FragColor=vec4(vec3(0.17,0.15,0.135)*(0.5+a)*(max(dot(n,uSun),0.0)*2.0*sh+0.03)+melt(T)*0.9,1.0+em*0.6);
 }`,
  });

const moonMat = () =>
  new THREE.ShaderMaterial({
    uniforms: {
      tN: { value: noiseTex() },
      uHot: { value: 1 },
      uSun: { value: sunDir },
      uSeed: { value: Math.random() * 5 },
      uC: { value: new V3() },
    },
    vertexShader:
      LOG_PARS_V +
      `
uniform sampler2D tN;
uniform float uSeed;
varying vec3 vO;
void main(){
  vO=position;
  float a=texture2D(tN,position.xy*0.23+uSeed).r+texture2D(tN,position.yz*0.27+uSeed).r+texture2D(tN,position.zx*0.25+uSeed).r;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position*(0.94+0.09*(a-1.0)),1.0);` +
      LOG_V +
      `}`,
    fragmentShader:
      LOG_PARS_F +
      NOISE +
      `uniform vec3 uSun, uC; uniform float uHot, uSeed; varying vec3 vO; void main(){ ` +
      LOG_F +
      `
 vec3 n=normalize(vO), w=tw(n), s=vec3(uSeed);
 float a=nz(n*0.5+s,w), b=nz(n*1.6+s,w), c=nz(n*5.0+s,w);
 float e=0.004, hx=nz(n*1.6+s+vec3(e,0.0,0.0),w)-b, hy=nz(n*1.6+s+vec3(0.0,e,0.0),w)-b, hz=nz(n*1.6+s+vec3(0.0,0.0,e),w)-b;
 vec3 m=normalize(n-vec3(hx,hy,hz)*14.0);
 vec3 rockC=mix(vec3(0.10,0.095,0.09),vec3(0.30,0.28,0.26),smoothstep(0.3,0.7,a*0.6+c*0.4));
 float cr=1.0-abs(b*2.0-1.0), T=uHot*1.6-0.5+(cr-0.6)*1.6*smoothstep(0.0,0.4,uHot)+(c-0.5)*0.4, em=smoothstep(0.1,0.8,T);
 float bb=dot(uC,uSun), sh=bb<0.0 ? smoothstep(0.96,1.03,length(uC-uSun*bb)) : 1.0;
 gl_FragColor=vec4(rockC*(max(dot(m,uSun),0.0)*2.0*sh+0.008)+melt(T)*em,1.0+em);
 }`,
  });

/** H: what destroy.js lends: { B, group, items, rel, eye, state, impact(dir, r, depth), hurt, wound(dir, k), shock,
    boom, Billow, Embers, Fire, orbit, slay } */
export function makeCollide(H) {
  const { B, group, items, rel, eye, state } = H;
  let moon = null;
  const _a = new V3(),
    _b = new V3(),
    _c = new V3();
  function newMoon(X, Y, size, t0) {
    if (moon) group.remove(moon.m);
    const m = new THREE.Mesh(orb, moonMat());
    m.frustumCulled = false;
    group.add(m);
    const M = (moon = { m, t: t0, X, Y, size, at: new V3() });
    items.push({
      update(dt) {
        if (moon !== M) return false;
        M.t += dt;
        const k = sstep(GATHER, GATHER + SPAN, M.t);
        where(M, M.at);
        m.visible = k > 0.001;
        if (state.phase === 'gone') M.t += dt * 0;
        rel(m, _a.copy(M.at).multiplyScalar(R));
        m.scale.setScalar(R * size * Math.pow(Math.max(k, 1e-4), 0.34));
        m.material.uniforms.uHot.value = Math.min(1, k * 4) * Math.exp(-Math.max(0, M.t - GATHER - SPAN * 0.7) / 14);
        m.material.uniforms.uC.value.copy(M.at);
        m.rotation.z = M.t * 0.05;
      },
    });
    return M;
  }
  const where = (M, out) => {
    const a = 0.6 + M.t * 0.42 * Math.pow(MOON_A, -1.5) * 2.2;
    return out
      .copy(M.X)
      .multiplyScalar(Math.cos(a) * MOON_A)
      .addScaledVector(M.Y, Math.sin(a) * MOON_A);
  };
  /** throw a world at the spot `dir`. o: { map, r: its true radius in km } */
  return function smash(dir, o) {
    const rp = Math.min(o.r / B.s, R * 1.4),
      q = rp / R, // against a very small world, a big one is drawn smaller than life: else there would be nothing else to see
      m = new THREE.Mesh(orb, bodyMat(mapOf(o.map))),
      U = m.material.uniforms;
    m.frustumCulled = false;
    group.add(m);
    m.rotation.set(0.2, 0, rand(0, 6));
    const side = _a.randomDirection().cross(dir).normalize().clone(),
      way = dir.clone().addScaledVector(side, 0.42).normalize(),
      deadly = q > 0.72 || state.integ < 0.42;
    let t = 0,
      hit = false,
      spill = 0,
      cr = null;
    const D0 = R * 7 + rp * 3,
      ts = 4.6,
      touch = R + rp * 0.96;
    const inv = new THREE.Matrix4();
    items.push({
      update(dt) {
        t += dt;
        let d;
        if (t < ts) {
          const k = t / ts;
          d = D0 + (touch - D0) * (0.35 * k + 0.65 * k * k * k);
        } else {
          const k = Math.min(1, (t - ts) / 5.2);
          d = touch - (touch - (R - rp * 0.62)) * (1 - Math.pow(1 - k, 1.8));
        }
        if (t < ts + 1 && H.orbit.dist < R * 5.2) H.orbit.dist += (R * 5.2 - H.orbit.dist) * Math.min(1, dt * 1.1); // step back to see it
        const p = _b
          .copy(way)
          .lerp(dir, sstep(D0, touch, d) < 0 ? 1 : 1 - clamp((d - touch) / (D0 - touch), 0, 1))
          .normalize()
          .multiplyScalar(d);
        rel(m, p);
        m.scale.setScalar(rp);
        if (t < ts) m.rotateZ(dt * 0.16);
        m.updateMatrixWorld();
        inv.copy(m.matrixWorld).invert();
        _c.copy(eye).negate().multiplyScalar(B.s).applyMatrix4(inv);
        U.uTo.value.copy(_c);
        U.uRt.value = R / rp;
        const near = clamp(1 - (d - touch) / (R * 2.6), 0, 1),
          sink = clamp((t - ts) / 5.2, 0, 1);
        U.uPull.value = near * near * (1 - 0.6 * sink);
        U.uHot.value = 0.25 * near * near * near + sink * 1.1;
        U.uT.value = game.t;
        U.uGone.value = clamp((t - ts - 3.4) / 2.6, 0, 1);
        if (near > 0.3) state.shake = Math.max(state.shake, 0.25 * near + (sink > 0 ? 0.8 * (1 - sink) : 0));
        if (d < touch * 1.002 && !hit) {
          hit = true;
          H.wound(dir, Math.min(1500, rp * 0.82), Math.min(1500, rp * 0.55));
          H.shock(dir, R * 3, 1.5);
          H.boom(dir, Math.min(rp * 1.6, R * 0.4));
          H.Fire.order = null;
          if (deadly) H.slay(dir);
          else H.hurt(0.3 + q * 1.6);
          cr = new THREE.Mesh(crown, crownMat());
          cr.frustumCulled = false;
          group.add(cr);
          cr.quaternion.setFromUnitVectors(_a.set(0, 1, 0), dir);
          cr.material.uniforms.uR0.value = rp * 0.72;
          cr.material.uniforms.uH.value = Math.min(R * 0.75, rp * 1.25);
          for (let i = 0; i < (MOBILE ? 26 : 44); i++) {
            _a.randomDirection().addScaledVector(dir, -_a.dot(dir)).normalize();
            H.Billow.add(
              _b
                .copy(dir)
                .multiplyScalar(R * 1.01)
                .addScaledVector(_a, rp * rand(0.5, 1.0)),
              _c.copy(dir).multiplyScalar(rand(300, 1500)).addScaledVector(_a, rand(500, 1900)),
              rp * 0.12,
              rp * rand(0.3, 0.6),
              rand(2, 4.5),
              rand(0.9, 1.3),
              rand(0, 1.4),
              0.9,
              rand(0, 1.6),
            );
          }
          if (!deadly) {
            const Z = _a.copy(dir).cross(side).normalize().clone().addScaledVector(dir, 0.12).normalize(),
              X = dir.clone().addScaledVector(Z, -dir.dot(Z)).normalize(),
              Y = new V3().crossVectors(Z, X);
            const g = new THREE.Mesh(ringGeo(), ringMat()),
              V = g.material.uniforms;
            g.frustumCulled = false;
            group.add(g);
            V.uX.value.copy(X);
            V.uY.value.copy(Y);
            V.uZ.value.copy(Z);
            V.uAt.value.copy(dir);
            const M = newMoon(X, Y, clamp(q * 0.36, 0.07, 0.2), 0);
            items.push({
              update() {
                V.uT.value = M.t;
                V.uE.value.copy(eye);
                V.uMoon.value.copy(where(M, _a));
                if (M.t > GATHER + SPAN + 8) {
                  group.remove(g);
                  g.geometry.dispose();
                  return false;
                }
              },
            });
          }
        }
        if (hit) {
          const h = t - ts;
          cr.visible = h < 4.2;
          if (cr.visible) {
            rel(cr, _a.copy(dir).multiplyScalar(R));
            cr.material.uniforms.uK.value = h / 4.2;
          }
          if (!deadly && state.phase === 'alive' && !B.gas) {
            H.Fire.engulf(clamp(h / 5.5, 0, 1), game.t, false, dir);
          }
          spill += dt * (h < 3 ? 26 : 0);
          while (spill > 1) {
            spill--;
            _a.randomDirection().addScaledVector(dir, -_a.dot(dir)).normalize();
            H.Embers.add(
              _b
                .copy(dir)
                .multiplyScalar(R * 1.03)
                .addScaledVector(_a, rp * rand(0.4, 1.1)),
              _c.copy(dir).multiplyScalar(rand(400, 1800)).addScaledVector(_a, rand(200, 1200)),
              rand(40, 110),
              rand(2, 5),
            );
          }
          if (h > 6.2) {
            group.remove(m, cr);
            m.material.dispose();
            return false;
          }
        }
      },
    });
  };
}
