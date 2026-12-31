/* The map of everything: one continuous pull-back from the world you are at, past the orbits of the planets, the
   nearest stars and the bright ones you know from the sky, out to the whole Milky Way. All in true places and at true
   distances; only the dots are bigger than life. Tap a star or a world to go there. It draws itself, straight to the
   screen; the flight waits meanwhile. */
import { MAP_PLAIN } from '../engine/settings.js';
import * as THREE from 'three';
import { V3, AU, SUN_AT, MOBILE, clamp, sstep, eye } from '../engine/world.js';
import { WORLDS, EARTH, MOON, NEBULA, PULSAR, COMET, EDGE, HOLE, Sys } from '../worlds/worlds.js';
import { STARS, dirOf, tint } from '../worlds/stars.js';
import { Clock } from '../worlds/clock.js';
import * as Orb from '../worlds/orbits.js';
import * as Milky from './milky.js';
import { make as makeSys } from './sysmap.js';

const LY = 9.4607e12,
  $ = id => document.getElementById(id),
  Z = new V3(0, 0, 1);
/* everything here is in the still frame (orbits.js), km from the sun */
const gx = new V3(-0.0548755604, -0.8734370902, -0.4838350155),
  gy = new V3(0.4941094279, -0.44482963, 0.7469822445),
  gz = new V3(-0.867666149, -0.1980763734, 0.4559837762); // the galaxy's axes: to its middle, the way it turns, its north
const MIDDLE = 26000 * LY,
  gal = (x, y, z) => new V3().addScaledVector(gx, x).addScaledVector(gy, y).addScaledVector(gz, z);

const cam = new THREE.PerspectiveCamera(50, 1, 0.001, 1000),
  scene = new THREE.Scene(),
  GL = {
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
  };

const COL = {
  sun: [1, 0.92, 0.7],
  mercury: [0.75, 0.68, 0.6],
  venus: [1, 0.9, 0.66],
  earth: [0.45, 0.72, 1],
  mars: [1, 0.5, 0.3],
  ceres: [0.7, 0.68, 0.64],
  jupiter: [0.95, 0.78, 0.58],
  saturn: [0.98, 0.86, 0.6],
  uranus: [0.58, 0.92, 0.95],
  neptune: [0.4, 0.55, 1],
  moon: [0.8, 0.8, 0.8],
};

let hub,
  things = [],
  built = false,
  orbits = [],
  pts,
  belt,
  dust,
  back,
  box = null,
  asp = 1;

/* v76: the close-in map is drawn by sysmap.js (lit worlds, a burning star, ribbons, a ruled disc, the far belts).
   localStorage space-engine-map = plain puts back the dots and thin lines */
const PLAIN = MAP_PLAIN;

let SM = null,
  host = null,
  exo = [],
  exoRib = [],
  comet = null;

const UP = new V3(Orb.POLE.x, Orb.POLE.y, Orb.POLE.z),
  SIDE = new V3(1, 0, 0).addScaledVector(UP, -UP.x).normalize(),
  FWD = new V3().crossVectors(UP, SIDE),
  ZERO = new V3();

const specs = {},
  specOf = w =>
    specs[w.name] ||
    (specs[w.name] = (i => ({
      R: w.R,
      min: (5 + 5 * Math.log10(Math.max(1, w.R / 1700))) * 1.15,
      mode: i > 8 ? 1 : 0,
      at: [i % 3, 2 - Math.floor(i / 3)],
      cols: [
        [0.3, 0.29, 0.27],
        [0.46, 0.44, 0.41],
        [0.62, 0.6, 0.56],
      ],
      seed: 3.7,
      air: w.air && !w.gas ? w.air.Mc.map(v => v * 0.55) : null,
      ring: w.rings ? [w.rings.r0, w.rings.r1] : null,
      spin: w.gas ? 0.3 : 0.1,
    }))(w.orb ?? WORLDS.indexOf(w)));

/** the two worlds of another sun, as things on the map, in their places round it */
function family(star) {
  if (host === star) return;
  for (const t of exo) things.splice(things.indexOf(t), 1);
  exo = [];
  host = star;
  if (!star) return;
  const P = hooks.plan(star.s);
  star.plan = P;
  for (const [which, d, au, q] of [
    ['rock', P.d1, P.au, P.rock],
    ['gas', P.d2, P.far, P.gas],
  ]) {
    const dir = new V3()
        .addScaledVector(SIDE, Math.cos(d[0]) * Math.cos(d[1]))
        .addScaledVector(FWD, Math.sin(d[0]) * Math.cos(d[1]))
        .addScaledVector(UP, Math.sin(d[1])),
      n = UP.clone().addScaledVector(dir, -UP.dot(dir)).normalize(),
      tan = new V3().crossVectors(n, dir),
      a = au * AU;
    const t = {
      kind: 'exo',
      star,
      which,
      name: q.title,
      a,
      dir,
      tan,
      p: star.p.clone().addScaledVector(dir, a),
      col: q.col[1] || q.col[0],
      big: 0,
      rank: -1,
      spec:
        which === 'rock'
          ? {
              R: 6371,
              min: 8.5,
              mode: 1,
              cols: (T => [
                T[2] > 0.5 ? [0.04, 0.13, 0.34] : q.col[0],
                T[4] > 0.5 ? [0.1, 0.26, 0.08] : q.col[1],
                T[3] > 0.5 ? [0.8, 0.86, 0.92] : T[1] > 0.8 ? [0.7, 0.72, 0.74] : q.col[2],
              ])(q.terra || [0, 0, 0, 0, 0]),
              seed: q.seed[0],
              air: q.terra && q.terra[0] > 0.3 ? [0.25, 0.42, 0.75] : null,
              spin: 0.1,
            }
          : {
              R: 62000,
              min: 13,
              mode: 2,
              cols: q.col,
              seed: q.seed[0],
              bands: q.k[0],
              ring: q.k[3] > 0.45 ? [1.35, 2.25] : null,
              tilt: 0.2 + q.k[3] * 0.5,
              spin: 0.3,
            },
    };
    exo.push(t);
    things.push(t);
  }
}

export const Map = { on: false, S: 9, to: 9, yaw: 0.6, pitch: 0.9, C: new V3(), want: new V3(), pick: null, U: { uK: { value: 1 } } };

const pointMat = (vs, uniforms, soft = '') =>
  new THREE.ShaderMaterial({
    ...GL,
    uniforms,
    vertexShader: vs,
    fragmentShader: `
varying vec4 vC;
void main(){
  vec2 q=gl_PointCoord*2.0-1.0;
  float r=dot(q,q);
  if(r>1.0) discard;
  ${soft || 'float a=exp(-r*9.0)*1.25+0.18*(1.0-r)*(1.0-r);'} gl_FragColor=vec4(vC.rgb*a*vC.a,1.0);
}`,
  });

const SKY = `
uniform sampler2D t;
uniform float uK, uFar, uMid;
float h3(vec3 p){
  p=fract(p*vec3(0.1031,0.1030,0.0973));
  p+=dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
}
float v3(vec3 x){
  vec3 i=floor(x), f=fract(x);
  f=f*f*(3.0-2.0*f);
  return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);
}
/* in the very middle of the galaxy: stars crowd on all sides, old and golden, with torn dust between them */
vec3 crowd(vec3 d, vec3 g){
  vec3 c=vec3(0.0);
  for(int k=0;k<4;k++){
    float s=k==0 ? 34.0 : k==1 ? 62.0 : k==2 ? 118.0 : 210.0;
    vec3 p=d*s, i=floor(p), f=fract(p)-0.5;
    float r=h3(i);
    if(r>0.80){
      vec3 o=f-(vec3(h3(i+3.0),h3(i+5.0),h3(i+8.0))-0.5)*0.55;
      float b=pow(h3(i+7.0),4.0);
      c+=mix(vec3(1.0,0.62,0.34),vec3(0.75,0.86,1.0),smoothstep(0.62,0.9,h3(i+11.0)))*exp(-dot(o,o)*(k==0 ? 520.0 : k==1 ? 210.0 : k==2 ? 90.0 : 40.0))*(0.35+4.5*b);
    }
  }
  float a=v3(g*3.0), n=0.5*a+0.3*v3(g*7.0+a)+0.2*v3(g*17.0), band=exp(-g.z*g.z*3.5);
  float du=smoothstep(0.46,0.70,n+0.10*band);
  c*=1.0-0.75*du;
  return c+vec3(0.62,0.38,0.23)*(0.22+0.60*band)*(0.25+1.3*n*n)*(1.0-0.7*du);
}
vec3 skyAt(vec3 d){
  vec3 g=vec3(dot(d,vec3(${gx.toArray()})),dot(d,vec3(${gy.toArray()})),dot(d,vec3(${gz.toArray()})));
  vec3 mw=texture2D(t,vec2(0.5-atan(g.y,g.x)/6.2831853,0.5-asin(clamp(g.z,-1.0,1.0))/3.14159265)).rgb;
  mw=mix(mw,vec3(0.87,0.80,0.85)*(0.96+0.16*exp(-(g.y*g.y*30.0+g.z*g.z*90.0))),smoothstep(0.72,0.92,mw.g)*step(0.0,g.x));
  vec3 c=pow(mw,vec3(1.3))*0.30*uK;
    for(int k=0;k<2;k++){
      float s=k==0 ? 70.0 : 160.0;
      vec3 p=d*s, i=floor(p), f=fract(p)-0.5;
      float r=h3(i);
      if(r>0.94) c+=vec3(0.8,0.85,1.0)*exp(-dot(f,f)*(k==0 ? 240.0 : 60.0))*h3(i+7.0)*0.5*uK;
    }
    /* the far galaxies: small smudges */ vec3 p=d*9.0, i=floor(p), f=fract(p)-0.5;
    float r=h3(i+3.0);
    if(r>0.72){
      vec3 ax=normalize(vec3(h3(i+1.0),h3(i+2.0),h3(i+4.0))-0.5), o=f-(vec3(h3(i+5.0),h3(i+6.0),h3(i+8.0))-0.5)*0.5;
      float e=dot(o,ax), q=dot(o,o)-e*e*0.75;
      c+=mix(vec3(1.0,0.82,0.62),vec3(0.65,0.78,1.0),h3(i+9.0))*exp(-q*900.0)*0.75*uFar*(0.3+h3(i+11.0));
    }
    c=pow(c,vec3(0.85));
    if(uMid>0.004) c=mix(c,crowd(d,g)*uK,uMid);
    return c;
    }`;

function build(milky) {
  built = true;
  SM = makeSys(scene);
  // worlds and their orbits
  const JD = Clock.jd;
  for (const k of ['mercury', 'venus', 'earth', 'mars', 'ceres', 'jupiter', 'saturn', 'uranus', 'neptune']) {
    const n = 256,
      P = new Float64Array(n * 3),
      v = {};
    for (let i = 0; i < n; i++) {
      Orb.around(k, JD, v, (i / n) * Math.PI * 2);
      P[i * 3] = v.x;
      P[i * 3 + 1] = v.y;
      P[i * 3 + 2] = v.z;
    }
    const g = new THREE.BufferGeometry(),
      A = new Float32Array(n * 3);
    g.setAttribute('position', new THREE.BufferAttribute(A, 3).setUsage(THREE.DynamicDrawUsage));
    const m = new THREE.LineLoop(
      g,
      new THREE.ShaderMaterial({
        ...GL,
        uniforms: { uC: { value: new V3(...COL[k]) }, uK: { value: 0 } },
        vertexShader: 'void main(){ gl_Position=projectionMatrix*viewMatrix*vec4(position,1.0); }',
        fragmentShader: 'uniform vec3 uC; uniform float uK; void main(){ gl_FragColor=vec4(uC*uK,1.0); }',
      }),
    );
    m.frustumCulled = false;
    scene.add(m);
    orbits.push({ k, P, A, g, m, a: Orb.semi(k) * AU, n, ph: 0, rib: SM.ribbon(n, COL[k]) });
  }
  exoRib = [SM.ribbon(160, [0.8, 0.7, 0.6]), SM.ribbon(160, [0.7, 0.78, 0.95])];
  const N = 260;
  {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aC', new THREE.BufferAttribute(new Float32Array(N * 4), 4).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aS', new THREE.BufferAttribute(new Float32Array(N), 1).setUsage(THREE.DynamicDrawUsage));
    pts = new THREE.Points(
      g,
      pointMat(
        'attribute vec4 aC; attribute float aS; varying vec4 vC; void main(){ vC=aC; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.0); gl_PointSize=aS; }',
        {},
        PLAIN ? '' : 'float a=exp(-r*9.0)*1.25+0.18*(1.0-r)*(1.0-r)+(exp(-abs(q.y)*16.0)+exp(-abs(q.x)*16.0))*(1.0-r)*(1.0-r)*0.30;',
      ),
    );
    pts.frustumCulled = false;
    pts.renderOrder = 5;
    scene.add(pts);
  }
  {
    const n = MOBILE ? 1500 : 3000,
      A = new Float32Array(n * 3),
      v = {};
    for (let i = 0; i < n; i++) {
      Orb.around('ceres', JD, v, Math.random() * 6.283);
      const k = 0.78 + 0.42 * Math.random();
      A.set(
        [(v.x / AU) * k, (v.y / AU) * k, (v.z / AU) * k].map(x => x + (Math.random() - 0.5) * 0.35),
        i * 3,
      );
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(A, 3));
    belt = new THREE.Points(
      g,
      pointMat(
        'uniform vec3 uO; uniform float uD, uK; varying vec4 vC; void main(){ vC=vec4(0.75,0.68,0.58,uK); gl_Position=projectionMatrix*viewMatrix*vec4((position-uO)*uD,1.0); gl_PointSize=2.0; }',
        { uO: { value: new V3() }, uD: { value: 1 }, uK: { value: 0 } },
      ),
    );
    belt.frustumCulled = false;
    scene.add(belt);
  }
  Milky.put.visible = false;
  scene.add(Milky.put);
  {
    const n = MOBILE ? 9000 : 18000,
      A = new Float32Array(n * 3),
      C = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      let r, a, h, c;
      const t = Math.random();
      if (t < 0.22) {
        r = Math.abs(rn()) * 1.5;
        a = Math.random() * 6.283;
        h = rn() * 0.55 * Math.exp(-r * 0.25);
        c = [1, 0.8, 0.55];
      } else {
        r = 2.6 + 12.5 * Math.pow(Math.random(), 1.25);
        const arm = [0.35, 3.49, 1.92, 5.06][Math.floor(Math.random() * (Math.random() < 0.7 ? 2 : 4))];
        a = Math.log(r / 3) / 0.235 + arm + rn() * (1.5 / r + 0.1);
        h = rn() * 0.11;
        c = Math.random() < 0.6 ? [0.62, 0.76, 1] : [1, 0.88, 0.74];
      }
      if (i < 150) {
        // globular clusters: old, golden, all round the middle, high above the disc too
        const v = new V3(rn(), rn(), rn()).normalize().multiplyScalar(1.2 + 11 * Math.random() ** 2);
        A.set([v.x, v.y, v.z], i * 3);
        C.set([1, 0.84, 0.6, 1.25], i * 4);
        continue;
      }
      {
        const x = Math.cos(a) * r,
          y = Math.sin(a) * r;
        A.set([x, y, h + Milky.warp(x, y)], i * 3);
      }
      const b = 0.15 + 0.85 * Math.random() ** 3;
      C.set([...c, b], i * 4);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(A, 3));
    g.setAttribute('aC', new THREE.BufferAttribute(C, 4));
    dust = new THREE.Points(
      g,
      pointMat(
        'attribute vec4 aC; uniform float uK, uEdge; varying vec4 vC; void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); float d=gl_Position.w; float ed=1.0-smoothstep(0.05,0.45,uEdge); vC=vec4(aC.rgb,aC.a*uK*mix(1.0,smoothstep(0.03,0.20,abs(position.z)),ed)); /* from the side the dust hides those in the middle plane */ gl_PointSize=clamp(2.2*aC.a+0.9,1.2,3.5); void_(d); }'.replace(
          ' void_(d);',
          ' if(d<0.0) gl_PointSize=0.0;',
        ),
        { uK: { value: 0 }, uEdge: { value: 1 } },
      ),
    );
    dust.frustumCulled = false;
    dust.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(gx, gy, gz));
    dust.renderOrder = -1;
    scene.add(dust);
  }
  {
    back = new THREE.Mesh(
      new THREE.SphereGeometry(500, 32, 20),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthTest: false,
        depthWrite: false,
        uniforms: { t: { value: milky }, uK: { value: 1 }, uFar: { value: 0 }, uMid: { value: 0 } },
        vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.0); }',
        fragmentShader: 'varying vec3 vD; ' + SKY + ' void main(){ gl_FragColor=vec4(skyAt(normalize(vD)),1.0); }',
      }),
    );
    back.renderOrder = -10;
    back.frustumCulled = false;
    scene.add(back);
    const H = Milky.makeHole(SKY, back.material.uniforms),
      n = gz.clone().multiplyScalar(0.86).addScaledVector(gx, 0.32).addScaledVector(gy, -0.4).normalize(),
      x = gx.clone().addScaledVector(n, -gx.dot(n)).normalize();
    H.material.uniforms.uAz.value.copy(n);
    H.material.uniforms.uAx.value.copy(x);
    H.material.uniforms.uAy.value.crossVectors(n, x);
    scene.add(H);
  }
  things = STARS.map(s => ({
    kind: 'star',
    s,
    name: s.name,
    p: s.dir.clone().multiplyScalar(s.ly * LY),
    col: tint(s.T, new V3()).toArray(),
    big: 3.2 + 1.5 * clamp(Math.log10(s.lum + 1e-4) * 0.35 + 1, 0, 2.6),
    rank: Math.min(s.ly * 0.5, 8 + Math.max(0, s.mag + 1.5) * 25),
  }));
  things.push(
    {
      kind: 'far',
      w: PULSAR,
      name: 'Vela pulsar',
      p: dirOf(8.589, -45.176).multiplyScalar(950 * LY),
      col: [0.55, 0.65, 1],
      big: 6.5,
      rank: 0,
    },
    {
      kind: 'far',
      w: EDGE,
      name: "Edge of the sun's reach",
      p: dirOf(254.4 / 15, -17.5).multiplyScalar(1.8e10),
      col: [0.6, 0.45, 1],
      big: 6,
      rank: 0,
    },
    (comet = {
      kind: 'far',
      w: COMET,
      comet: true,
      name: 'Comet',
      p: new V3(),
      col: [0.75, 0.9, 1],
      big: 5,
      rank: 9,
      spec: { R: 1600, min: 24, mode: 3 },
    }),
    { kind: 'far', w: NEBULA, name: 'Nebula', p: gal(6200 * LY, 2600 * LY, -110 * LY), col: [1, 0.35, 0.5], big: 8, rank: 0 },
    (hub = { kind: 'hole', w: HOLE, name: 'Sagittarius A*', p: gal(MIDDLE, 0, 0), col: [1, 0.85, 0.6], big: 0, rank: -1 }),
  );
  for (const w of WORLDS)
    if (COL[w.name] && w !== EARTH.none)
      things.push({
        kind: 'world',
        w,
        name: w.title,
        p: new V3(),
        col: COL[w.name],
        big: w.star ? 11 : w === MOON ? 4 : 6,
        rank: w.star
          ? -2
          : { earth: 0, jupiter: 1, saturn: 2, mars: 3, neptune: 4, uranus: 5, venus: 6, mercury: 7, ceres: 8, moon: 20 }[w.name] || 0,
      });
}

const rn = () => (Math.random() + Math.random() + Math.random() + Math.random() - 2) * 0.9;

function places() {
  const e = Orb.around('earth', Clock.jd, {});
  for (const t of things)
    if (t.kind === 'world') {
      if (t.w.star) t.p.set(0, 0, 0);
      else if (t.w === MOON) {
        const m = Orb.moon(Clock.jd, {});
        t.p.set(e.x + m.x, e.y + m.y, e.z + m.z);
      } else {
        const o = Orb.around(t.w.name, Clock.jd, {});
        t.p.set(o.x, o.y, o.z);
      }
    }
  if (!Sys.star) comet.p.copy(COMET.C).sub(SUN_AT).applyAxisAngle(Z, Orb.turn(Clock.jd));
  // how far round its orbit each world is: the ribbon glows just behind it
  for (const o of orbits) {
    const t = things.find(q => q.w && q.w.name === o.k);
    if (!t) continue;
    let b = 0,
      bd = 1e99;
    for (let i = 0; i < o.n; i++) {
      const d = (o.P[i * 3] - t.p.x) ** 2 + (o.P[i * 3 + 1] - t.p.y) ** 2 + (o.P[i * 3 + 2] - t.p.z) ** 2;
      if (d < bd) {
        bd = d;
        b = i;
      }
    }
    o.ph = b / o.n;
  }
}

/** where the ship is on the map */
function hereAt(at) {
  if (Sys.star) return things.find(t => t.s === Sys.star);
  return things.find(t => t.w === at) || things.find(t => t.w && t.w.star);
}

let mine = null,
  lab = [],
  hooks = null;

/** open it. at: the world the ship is at. go(kind, thing): what to do when one is chosen */
export function open(at, milky, h) {
  hooks = h;
  if (!built) build(milky);
  else if (milky) back.material.uniforms.t.value = milky;
  places();
  Map.on = true;
  mine = hereAt(at);
  const near = at === COMET ? at.R * 110 : at.edge ? 6e9 : at.far ? 3e13 : (at.star ? 7e5 : at.R || 6371) * 9;
  Map.C.copy(mine.p);
  if (at === COMET) Map.C.copy(COMET.C).sub(SUN_AT).applyAxisAngle(Z, Orb.turn(Clock.jd));
  Map.want.copy(Map.C);
  Map.S = Math.log10(Sys.star ? 2e9 : near);
  Map.glide = 0;
  if (at === HOLE) Map.to = CLOSE;
  else if (at.edge) Map.to = 10.7;
  else if (Sys.star && !PLAIN && mine && mine.s) Map.to = Math.log10(hooks.plan(mine.s).far * AU * 3.4);
  else if (at.far || Sys.star) Map.to = 14.6;
  else {
    Map.to = 9.75;
  }
  Map.focus = mine;
  Map.yaw = 0.5;
  Map.pitch = 0.95;
  Map.t = 0;
  choose(null);
  $('map').hidden = false;
  $('mapFind').value = '';
  const L = $('mapNames');
  if (!L.children.length)
    for (const t of things.filter(t => t.kind !== 'none').sort((a, b) => a.name.localeCompare(b.name))) {
      const o = document.createElement('option');
      o.value = t.name;
      L.append(o);
    }
  void eye;
}

export function close() {
  Map.on = false;
  $('map').hidden = true;
  for (const l of lab) l.hidden = true;
}

/** go to a scale, and which thing to centre on */
export function view(S, focus) {
  Map.to = S;
  if (focus === hub && S === CLOSE) Map.pitch = 0.2;
  if (focus) {
    Map.focus = focus;
    Map.want.copy(focus.p);
  }
  Map.hand = true;
}

export const find = n => things.find(t => t.name.toLowerCase() === n.trim().toLowerCase());

export const drag = (dx, dy) => {
  Map.yaw -= dx * 0.006;
  Map.pitch = clamp(Map.pitch + dy * 0.006, -1.5, 1.5);
};

export const zoom = f => {
  Map.to = clamp(Map.to - Math.log10(f), Map.focus && (Map.focus.kind === 'world' || Map.focus.comet) ? -0.72 : 4.8, 18.35);
  Map.hand = true;
  if (f > 1 && Map.pick && Map.pick !== Map.focus && Map.to < 13) {
    Map.focus = Map.pick;
    Map.want.copy(Map.pick.p);
  } // closer: to what you have tapped
  if (Map.to > 13 && Map.focus && Map.focus.kind === 'world') Map.want.set(0, 0, 0);
};

const fmtLY = km => {
  const l = km / LY;
  return l < 0.01
    ? km < 1e6
      ? Math.round(km).toLocaleString('en-US') + ' km'
      : km < 1e9
        ? (km / 1e6).toFixed(km < 1e7 ? 1 : 0) + ' million km'
        : (km / 1e9).toFixed(km < 1e10 ? 1 : 0) + ' billion km'
    : l < 10
      ? l.toFixed(l < 1 ? 2 : 1) + ' light years'
      : Math.round(l < 1000 ? l : (l / 100) * 1) * (l < 1000 ? 1 : 100) < 1e3
        ? Math.round(l) + ' light years'
        : (Math.round(l / 100) * 100).toLocaleString('en-US') + ' light years';
};

const KIND = {
  O: 'Blue giant',
  B: 'Blue-white star',
  A: 'White star',
  F: 'Yellow-white star',
  G: 'Yellow star',
  K: 'Orange star',
  M: 'Red star',
};

/** show what is known about a thing, with the ways to go there */
export function choose(t) {
  Map.pick = t;
  const c = $('mapCard');
  c.hidden = !t;
  if (!t) return;
  $('mapName').textContent = t.name;
  const b = $('mapGo');
  b.textContent = '';
  const add = (label, f, hot) => {
    const q = document.createElement('button');
    q.textContent = label;
    if (hot) q.className = 'hot';
    q.onclick = f;
    b.append(q);
  };
  const from = mine ? mine.p.distanceTo(t.p) : 0,
    here = t === mine;
  if (t.kind === 'star') {
    const P = hooks.plan(t.s),
      dwarf = P.size < 0.7 && t.s.T < 4000;
    $('mapNote').textContent =
      (dwarf
        ? 'Red dwarf'
        : P.size > 60
          ? t.s.T < 4500
            ? 'Red supergiant'
            : 'Supergiant'
          : P.size > 7
            ? KIND[t.s.cls[0]].replace(' star', '').replace(' giant', '') + ' giant'
            : KIND[t.s.cls[0]]) +
      ', ' +
      (P.size < 10 ? P.size.toFixed(P.size < 1 ? 2 : 1) : Math.round(P.size)) +
      ' times as wide as the sun. ' +
      (here ? 'You are here.' : fmtLY(from) + ' away.') +
      ' ' +
      P.say +
      (P.rock.real
        ? ' is a guess: ' + P.rock.title + ' is real, but nobody has seen it up close.'
        : P.gas.real
          ? '. ' + P.gas.title + ' is real, the rest is made up.'
          : '. Its planets are made up.');
    add('Go to its planet', () => hooks.go(t, 'rock'), true);
    add('Its giant', () => hooks.go(t, 'gas'));
    add('The star', () => hooks.go(t, 'star'));
  } else if (t.kind === 'world') {
    const w = t.w;
    $('mapNote').textContent =
      (here ? 'You are here. ' : fmtLY(from) + ' from you. ') +
      (w.star ? 'Our own star.' : ((w.R * 2) / 12742).toFixed(w.R > 6e3 ? 1 : 2) + ' times as wide as the Earth.');
    if (!here) add('Jump there', () => hooks.go(t), true);
  } else if (t.kind === 'exo') {
    const P = t.star.plan,
      q = P[t.which];
    $('mapNote').textContent =
      (t.which === 'rock' ? P.say + '. ' : 'A giant of gas. ') +
      (q.real ? q.title + ' is real, but nobody has seen it up close: its look and its place on this map are guesses.' : 'Made up.');
    add('Go there', () => hooks.go(t.star, t.which), true);
  } else if (t.kind === 'far') {
    $('mapNote').textContent =
      (here ? 'You are here. ' : t.w.edge ? '18 billion km from the sun. ' : fmtLY(from) + ' away. ') +
      (t.comet
        ? 'A slab of dark rock 5,000 km long, with light deep in its cracks. Its tail always points away from the sun.'
        : t.w.edge
          ? 'Where the solar wind is stopped by the gas between the stars. It is invisible in life.'
          : t.w === PULSAR
            ? 'A dead star whose beams sweep round like a lighthouse.'
            : 'A cloud of gas where stars are being born.');
    if (!here) add('Jump there', () => hooks.go(t), true);
  } else {
    if (!here) add('Jump there', () => hooks.go(t), true);
    $('mapNote').textContent =
      'The black hole in the middle of the Milky Way: as heavy as four million suns, and ' +
      (here ? 'you are beside it.' : fmtLY(from) + ' from you.') +
      ' The ring of hot gas round it is shown brighter than it is.' +
      (M_S() > 15 ? ' It is drawn far larger than life from out here.' : '');
  }
  add('Close up', () => {
    view(
      t.kind === 'hole'
        ? CLOSE
        : t.kind === 'star'
          ? PLAIN
            ? 13.2
            : Math.log10(hooks.plan(t.s).far * AU * 3.4)
          : t.kind === 'exo'
            ? Math.log10(t.a * 3.2)
            : t.comet
              ? Math.log10(t.w.R * 60)
              : t.kind === 'world'
                ? Math.log10((t.w.star ? 7e5 : t.w.R) * 14)
                : t.kind === 'far'
                  ? t.w.edge
                    ? 10.6
                    : 14.5
                  : 17.2,
      t,
    );
  });
}

export const CLOSE = Math.log10(Milky.RS * 19),
  M_S = () => Map.S;
const _p = new V3(),
  _q = new V3(),
  proj = new V3();

/** what is under a finger */
export function hit(x, y) {
  let best = null,
    bd = 34;
  for (const t of things) {
    if (!t.shown) continue;
    const d = Math.hypot(t.x - x, t.y - y) - Math.max(Math.min(8, t.big), Math.min(t.lab || 0, 60));
    if (d < bd) {
      bd = d;
      best = t;
    }
  }
  return best;
}

export function update(dt, w, h, dpr) {
  const M = Map;
  M.t += dt;
  const v = 1 - Math.exp(-dt * (M.hand ? 4.5 : 0.85));
  M.S += (M.to - M.S) * v;
  // the further off in views, the faster, or a close-up of something across the galaxy would take ages to arrive
  M.C.lerp(M.want, 1 - Math.exp(-dt * (3.2 + 3 * Math.log10(1 + M.C.distanceTo(M.want) / Math.pow(10, M.S)))));
  if (M.S > 11.5 && M.focus && M.focus.kind === 'world' && !M.hand) M.want.set(0, 0, 0);
  if (M.focus && (M.focus.kind === 'world' || M.focus.comet) && M.to < 9.9 && M.hand) M.want.copy(M.focus.p);
  if (!M.held && !M.home) M.yaw += dt * 0.02 * sstep(6.5, 9.5, M.S);
  {
    const s = M.S;
    const k = sstep(16.6, 18.0, s);
    _p.copy(gx).multiplyScalar((MIDDLE - M.C.dot(gx)) * k);
    M.shift = _p.clone();
  } // far out the middle of the galaxy comes to the middle of the picture
  const D = Math.pow(10, M.S),
    c = Math.cos(M.pitch);
  asp = w / h;
  cam.aspect = asp;
  cam.fov = w < h ? 62 : 48;
  cam.updateProjectionMatrix();
  // up is north of the planets' plane near home, and of the galaxy's further out
  const up = _q
      .set(Orb.POLE.x, Orb.POLE.y, Orb.POLE.z)
      .lerp(gz, Math.max(sstep(13.5, 16.5, M.S), 1 - sstep(0.03, 0.25, M.C.distanceTo(hub.p) / MIDDLE)))
      .normalize()
      .clone(),
    side = new V3(1, 0, 0).addScaledVector(up, -up.x).normalize(),
    fwd = new V3().crossVectors(up, side);
  cam.position
    .copy(side)
    .multiplyScalar(Math.cos(M.yaw) * c)
    .addScaledVector(fwd, Math.sin(M.yaw) * c)
    .addScaledVector(up, Math.sin(M.pitch));
  cam.up.copy(up);
  cam.lookAt(0, 0, 0);
  const eyeP = cam.position.clone();
  cam.updateMatrixWorld();
  const O = _p.copy(M.C).add(M.shift).clone(),
    rel = p => proj.copy(p).sub(O).divideScalar(D); // from the point in the middle, in views
  const px = (h * 0.5) / Math.tan((cam.fov * Math.PI) / 360),
    fresh = !PLAIN;
  for (const o of orbits) o.rib.mesh.visible = false;
  SM.begin({ cam, px, t: M.t, w, h, D, O, up: UP, side: SIDE, fwd: FWD });
  {
    const c = [M.pick, M.focus, mine].find(t => t && (t.kind === 'star' || t.kind === 'exo')),
      st = c && (c.kind === 'exo' ? c.star : c);
    family(fresh && st && M.S < 12.9 ? st : host && M.S < 12.9 && fresh ? host : null);
  }
  for (const o of orbits) {
    // the sun is gone: only the ghosts of their paths are left
    const k = o.k === 'ceres' ? 0 : sstep(0.02, 0.09, o.a / D) * (1 - sstep(60, 400, o.a / D)) * (Orb.adrift.sun ? 0.35 : 1);
    o.m.visible = k > 0.01;
    if (!o.m.visible) continue;
    for (let i = 0; i < o.A.length; i += 3) {
      o.A[i] = (o.P[i] - O.x) / D;
      o.A[i + 1] = (o.P[i + 1] - O.y) / D;
      o.A[i + 2] = (o.P[i + 2] - O.z) / D;
    }
    o.g.attributes.position.needsUpdate = true;
    o.m.material.uniforms.uK.value = 0.42 * k;
    if (fresh) {
      o.m.visible = false;
      o.rib.mesh.visible = true;
      o.rib.put(o.P, O, D);
      o.rib.U.uK.value = 0.34 * k;
      o.rib.U.uPh.value = o.ph;
      o.rib.U.uTrail.value = 1 - 0.8 * sstep(3, 12, o.a / D); /* close in on a world, its orbit is a quiet line again */
    }
  }
  for (const r of exoRib) r.mesh.visible = false;
  {
    const u = belt.material.uniforms,
      a = (2.77 * AU) / D,
      k = sstep(0.05, 0.2, a) * (1 - sstep(8, 40, a));
    belt.visible = k > 0.01;
    u.uK.value = 0.42 * k;
    u.uD.value = AU / D;
    u.uO.value.copy(O).divideScalar(AU);
  }
  {
    const kpc = 3.0857e16,
      k = sstep(15.3, 17.2, M.S),
      s = kpc / D;
    rel(hub.p);
    Milky.put.visible = dust.visible = k > 0.004;
    dust.position.copy(proj);
    dust.scale.setScalar(s);
    M.gal = k > 0.004 ? { at: proj.clone(), s, k } : null;
    dust.material.uniforms.uK.value = k * 0.5;
    dust.material.uniforms.uEdge.value = Math.abs(cam.position.clone().sub(proj).normalize().dot(gz));
    const B = back.material.uniforms,
      off = M.C.distanceTo(hub.p) / MIDDLE;
    B.uK.value = 1 - sstep(15.6, 17.4, M.S);
    B.uFar.value = k;
    B.uMid.value = 1 - sstep(0.03, 0.25, off);
    const at = proj.clone(),
      px1 = (at.distanceTo(eyeP) * 2 * Math.tan((cam.fov * Math.PI) / 360)) / h,
      live = Math.max(sstep(16.6, 17.3, M.S), 1 - sstep(0.02, 0.15, off));
    // never smaller than a few pixels, or you would not find it
    Milky.placeHole(cam, at, Math.max(Milky.RS / D, px1 * 2.7), M.t, at.clone().sub(eyeP).dot(cam.position) < 0 ? live : 0, k);
    back.position.copy(cam.position);
  }
  const A = pts.geometry.attributes;
  let n = 0;
  const seen = [],
    sunS = rel(ZERO).clone(),
    stalk = [],
    kS = sstep(12.9, 13.5, M.S) * (1 - sstep(15.0, 15.8, M.S)),
    kNear = 1 - sstep(12.3, 12.9, M.S);
  for (const t of things) {
    rel(t.p);
    const depth = proj.distanceTo(eyeP),
      pos = proj.clone();
    proj.project(cam);
    const x = (proj.x * 0.5 + 0.5) * w,
      y = (0.5 - proj.y * 0.5) * h;
    t.x = x;
    t.y = y;
    let k = 1;
    if (t.kind === 'world') {
      const a = t.w.star ? 1 : t.w === MOON ? 0 : (Orb.semi(t.w.name) * AU) / D;
      k = t.w.star ? 1 : t.w === MOON ? 1 - sstep(6.6, 7.3, M.S) : sstep(0.025, 0.07, a);
      if (Sys.star && t.w !== null && false) k = 0;
    } else if (t.kind === 'star')
      k =
        sstep(12.4, 13.4, M.S) *
        (1 - 0.97 * sstep(16.3, 17.4, M.S)) *
        clamp(0.22 + 3.2 * Math.min(1, D / Math.max(1, t.p.length())), 0, 1); /* what lies far behind is faint, and has no name yet */
    else if (t.kind === 'far') k = t.w.edge ? sstep(9.95, 10.3, M.S) * (1 - sstep(11.5, 12.3, M.S)) : sstep(14.2, 15.2, M.S);
    else k = Math.max(sstep(16.6, 17.2, M.S), 1 - sstep(0.02, 0.15, M.C.distanceTo(t.p) / MIDDLE));
    if (t === host) k = Math.max(k, kNear);
    if (t.kind === 'exo') k = sstep(0.02, 0.06, t.a / D) * kNear;
    if (t.comet) k = Sys.star ? 0 : sstep(0.02, 0.06, t.p.length() / D) * (1 - sstep(40, 200, t.p.length() / D));
    const on = proj.z < 1 && x > -20 && x < w + 20 && y > -20 && y < h + 20 && k > 0.05 && depth > 0.01;
    t.shown = on && k > (t.kind === 'star' && M.S < 15.4 ? 0.62 : 0.2);
    t.lab = 0;
    if (!on) continue;
    if (fresh) {
      if (t.kind === 'world') {
        if (!t.w.star) t.lab = SM.body(t.w.name, specOf(t.w), pos, depth, sunS, k);
        else if (kNear > 0.5) t.lab = SM.star('sun', pos, depth, 695700, t.col, k * kNear);
      } else if (t === host && kNear > 0.5) t.lab = SM.star('host', pos, depth, 695700 * t.plan.size, t.col, k * kNear);
      else if (t.kind === 'exo') t.lab = SM.body('exo' + t.which, t.spec, pos, depth, rel(t.star.p).clone(), k);
      else if (t.comet) t.lab = SM.body('comet', t.spec, pos, depth, sunS, k) * 0.5;
      else if (t.kind === 'star' && t.shown && kS > 0.01 && stalk.length < 160)
        stalk.push([pos, rel(_q.copy(t.p).addScaledVector(up, -t.p.dot(up))).clone()]);
    }
    if (t.big && !t.lab) {
      const real = t.kind === 'world' ? (t.w.R / D / depth) * px : 0,
        s = Math.max(t.big * (t === mine ? 1.25 : 1), real * 2.2);
      A.position.setXYZ(n, pos.x, pos.y, pos.z);
      A.aC.setXYZW(n, t.col[0], t.col[1], t.col[2], k * (t === M.pick ? 1.6 : 1.1));
      A.aS.setX(n, Math.min(s, 260) * dpr * (t.kind === 'star' ? 1.9 : 2.0));
      n++;
    }
    if (t.shown) seen.push([t, k]);
  }
  if (fresh) {
    const kg = sstep(7.0, 8.0, M.S) * (1 - sstep(11.9, 12.7, M.S));
    SM.grid('home', ZERO, UP, SIDE, FWD, AU, Sys.star ? kg * 0.4 : kg, [0.95, 1.4], 1.3);
    if (host) {
      const P = host.plan,
        q = Math.sqrt(P.L),
        v = new V3();
      SM.grid('host', host.p, UP, SIDE, FWD, AU, kg, [0.95 * q, 1.4 * q], Math.max(P.au * 0.8, 0.02));
      exo.forEach((t, i) => {
        const r = exoRib[i],
          k = sstep(0.02, 0.06, t.a / D) * (1 - sstep(60, 400, t.a / D));
        if (k < 0.01) return;
        r.mesh.visible = true;
        r.put(
          j => {
            const a = (j / 160) * 6.2831853;
            return v
              .copy(host.p)
              .addScaledVector(t.dir, Math.cos(a) * t.a)
              .addScaledVector(t.tan, Math.sin(a) * t.a);
          },
          O,
          D,
        );
        r.U.uK.value = 0.34 * k;
        r.U.uPh.value = 0;
      });
    }
    SM.grid('ly', ZERO, up, side, fwd, LY, kS * 0.8, null, 0, [0.36, 0.46, 0.95]);
    SM.stalks(
      stalk,
      kS * 0.34,
    ); /* a floor through the sun, level with the view, and a stalk from each star down to it: depth you can read */
    const kb = (40 * AU) / D;
    SM.outer(AU, sstep(0.1, 0.35, kb) * (1 - sstep(6, 25, kb)) * 0.8, sstep(0.04, 0.2, kb * 500) * (1 - sstep(4, 14, kb * 500)) * 0.9);
    SM.helio(
      things
        .find(t => t.w === EDGE)
        .p.clone()
        .normalize(),
      1.8e10,
      sstep(9.9, 10.3, M.S) * (1 - sstep(11.5, 12.3, M.S)) * 0.5,
    );
    const at = t => {
        rel(t.p);
        return [proj.clone(), proj.distanceTo(eyeP)];
      },
      far = 1 - sstep(16.4, 17.2, M.S);
    if (mine) {
      const [p, d] = at(mine);
      SM.mark(0, p, d, Math.max(17, (mine.lab || 0) + 9), 0.85 * far);
    }
    if (M.pick && M.pick.kind !== 'hole') {
      const [p, d] = at(M.pick);
      SM.mark(1, p, d, Math.max(20, (M.pick.lab || 0) + 12), far);
      if (mine && M.pick !== mine && M.pick.star !== mine)
        SM.route(mine.p, M.pick.p, Math.hypot(mine.x - M.pick.x, mine.y - M.pick.y), 0.5 * far);
    }
    SM.end();
  }
  pts.geometry.setDrawRange(0, n);
  A.position.needsUpdate = A.aC.needsUpdate = A.aS.needsUpdate = true;
  // names: the ones that matter most, as long as they do not cover each other
  if (!box) box = $('mapLabels');
  seen.sort((a, b) => (a[0] === M.pick ? -99 : a[0] === mine ? -9 : a[0].rank) - (b[0] === M.pick ? -99 : b[0] === mine ? -9 : b[0].rank));
  const put = [];
  let li = 0;
  for (const [t, k] of seen) {
    if (li > 21) break;
    const wd = t.name.length * 7.4 + 14,
      X = t.x,
      Y =
        t.y +
        (t.kind === 'hole'
          ? Math.max(24, Math.min(h * 0.24, (Milky.RS / D) * px * 9))
          : t.lab
            ? Math.min(t.lab, h * 0.3) + 9
            : 8 + Math.min(20, t.big * 0.5));
    if (put.some(q => Math.abs(q[0] - X) < (q[2] + wd) / 2 && Math.abs(q[1] - Y) < 19)) continue;
    if (Y > h - 150 && !$('mapCard').hidden) continue;
    put.push([X, Y, wd]);
    let l = lab[li];
    if (!l) {
      l = lab[li] = document.createElement('span');
      box.append(l);
    }
    li++;
    if (l.textContent !== t.name) l.textContent = t.name;
    l.hidden = false;
    l.classList.toggle('me', t === mine);
    l.classList.toggle('sel', t === M.pick);
    l.style.opacity = Math.min(1, k * 1.2).toFixed(2);
    l.style.transform = `translate(${X.toFixed(1)}px,${Y.toFixed(1)}px) translate(-50%,0)`;
  }
  for (let i = li; i < lab.length; i++) lab[i].hidden = true;
  across(2 * Math.tan((cam.fov * Math.PI) / 360) * asp * D);
  const r = $('mapZoom');
  if (document.activeElement !== r || !M.held) r.value = String(Math.round(((M.to + 0.72) / 19.07) * 1000));
}

export function across(wide) {
  const s = 'Across: ' + (wide < 1 ? Math.round(wide * 1000) + ' m' : wide < 20 ? wide.toFixed(1) + ' km' : fmtLY(wide));
  if ($('mapScale').textContent !== s) $('mapScale').textContent = s;
}

/** which way the eye lies from the middle, in the still frame, and the other way round: look from there */
export const from = out => out.copy(cam.position).normalize();

export function lookFrom(v) {
  const up = new V3(Orb.POLE.x, Orb.POLE.y, Orb.POLE.z),
    side = new V3(1, 0, 0).addScaledVector(up, -up.x).normalize(),
    fwd = new V3().crossVectors(up, side);
  Map.pitch = Math.asin(clamp(v.dot(up), -1, 1));
  Map.yaw = Math.atan2(v.dot(fwd), v.dot(side));
}

export const mineNow = () => mine;

export function render(r) {
  if (Map.gal) {
    const c = r.getDrawingBufferSize(new THREE.Vector2()),
      U = Milky.march.uniforms;
    U.uK.value = Map.gal.k;
    U.uNear.value = 1 - Map.gal.k;
    Milky.draw(r, cam, Map.gal.at, Map.gal.s, [gx, gy, gz], c.x, c.y);
  }
  r.setRenderTarget(null);
  r.setClearColor(0x000000, 1);
  r.clear();
  r.render(scene, cam);
}

export const debug = {
  get things() {
    return things;
  },
};
