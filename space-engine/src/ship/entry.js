/* Re-entry: what the air does to anything falling through it fast (after the reference pictures the user sent).
     sheath   the squeezed, white-hot air. A shell that follows the body's own outline, bright where you look along it,
              so the front glares, the edges trail two bright streamers and the middle of the wake stays hollow;
              blue-white at the very front, then yellow, orange and red down a long ragged tail
     shed     tongues of flame and sparks torn off the edges, drawn out along the flow
     belly    the ship only: a thin volume of pink plasma standing just off the underside and the front edges, in layers
     hull     the ship's own skin glows where it meets the air (heatHull); rocks do that in their own shader
   One module for the ship and for everything that falls (makeEntry). Local frame: the body's units, travelling towards
   +z.
   Nothing is simulated: all of it follows from the time, in the shaders. Two small draw calls a body, three for the
   ship. */
import { hullDress } from '../ground/landshade.js';
import * as THREE from 'three';
import { MOBILE, V4, state, clamp, LOG_PARS_V, LOG_V, LOG_PARS_F, LOG_F } from '../engine/world.js';
import { noiseTex } from '../destroy/billow.js';
import { NOZZLES } from './thrust.js';
import { SHIP_FIRST } from '../engine/settings.js';
import { isDagger, dress } from './dagger.js';

/* ----- outlines: half-width, half-height and middle height of the shell, a distance s behind its front ----- */
const S = 78 / 347,
  span = [0, 8, 20, 32, 44, 56, 68, 80, 92, 104, 116, 128, 140, 152, 163],
  lead = [148, 160, 192, 224, 252, 280, 302, 321, 325, 330, 359, 374, 389, 403, 440]; // the Dagger's leading edge, from its build script

// half-span, z. The second list is measured on the Dagger of v100 (dagger3.glb)
const LE = SHIP_FIRST
  ? span.map((v, i) => [v * S, (321.5 - lead[i]) * S])
  : // prettier-ignore
    [[0, 39.2], [1, 37.1], [2, 33.6], [3, 31.9], [4, 27.6], [6, 21.3], [8, 14.8], [10, 9.5], [12, 4.7], [14, 1.7], [16, -1.5], [18, -4.5], [20, -6.7], [22, -7.5], [24, -7.6], [26, -13.3], [28, -15.1], [30, -17], [32, -20.3], [34, -23.5], [35, -26.3], [36, -30.9], [36.6, -35.6]];

const leadAt = x => {
  x = Math.abs(x);
  for (let i = 1; i < LE.length; i++)
    if (x <= LE[i][0]) {
      const [a, za] = LE[i - 1],
        [b, zb] = LE[i];
      return za + ((zb - za) * (x - a)) / (b - a);
    }
  return LE[LE.length - 1][1];
};

const wide = z => {
  for (let i = 1; i < LE.length; i++)
    if (z >= LE[i][1]) {
      const [a, za] = LE[i - 1],
        [b, zb] = LE[i];
      return a + (b - a) * clamp((za - z) / (za - zb), 0, 1);
    }
  return LE[LE.length - 1][0];
};

const KINDS = {
  ship: {
    front: 41.5,
    len: 300,
    edge: 1,
    n: MOBILE ? 300 : 460,
    run: [60, 280],
    fat: [0.35, 1.5],
    near: [45, 150],
    at(s) {
      const z = 39 - s,
        w = s < 2.5 ? 0 : wide(z + 1),
        k = clamp(s / 14, 0, 1),
        b = clamp((s - 66) / 230, 0, 1);
      return [(w * 1.02 + 2.6 * Math.sqrt(k)) * (1 - 0.18 * b), (1.6 + 3.4 * clamp(s / 45, 0, 1)) * Math.sqrt(k) + 9 * b, 0.8 + 5 * b];
    },
  },
  ball: {
    front: 1.22,
    len: 11,
    edge: 0,
    n: MOBILE ? 110 : 180,
    run: [3, 10],
    fat: [0.05, 0.2],
    near: [0, 0.001],
    at(s) {
      const q = clamp(s / 1.25, 0, 1),
        w = 1.17 * Math.sqrt(1 - (1 - q) * (1 - q)) * (1 + 0.05 * Math.max(0, s - 1.25));
      return [w, w, 0];
    },
  },
};

const kits = {};

function kit(kind) {
  if (kits[kind]) return kits[kind];
  const K = KINDS[kind],
    NU = 48,
    NV = 40,
    P = new Float32Array((NU + 1) * (NV + 1) * 3),
    N = new Float32Array(P.length),
    A = new Float32Array((NU + 1) * (NV + 1) * 2),
    ix = [];
  const pt = (a, s) => {
    const [w, h, y] = K.at(s);
    return [Math.cos(a) * w, y + Math.sin(a) * h, K.front - s];
  };
  for (let j = 0, o = 0; j <= NV; j++)
    for (let i = 0; i <= NU; i++, o++) {
      const a = (i / NU) * Math.PI * 2,
        x = Math.pow(j / NV, 1.9),
        s = Math.max(1e-3, x * K.len),
        p = pt(a, s),
        e = K.len * 0.004,
        b = pt(a + 0.05, s),
        c = pt(a, s + e),
        u = [b[0] - p[0], b[1] - p[1], b[2] - p[2]],
        v = [c[0] - p[0], c[1] - p[1], c[2] - p[2]];
      let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      let l = Math.hypot(...n);
      if (l < 1e-9) {
        n = [0, 0, 1];
        l = 1;
      }
      P.set(p, o * 3);
      N.set(
        n.map(q => q / l),
        o * 3,
      );
      A.set([a / (Math.PI * 2), x], o * 2);
      if (i < NU && j < NV) {
        const q = o + NU + 1;
        ix.push(o, q, o + 1, o + 1, q, q + 1);
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  g.setAttribute('aA', new THREE.BufferAttribute(A, 2));
  g.setIndex(ix);
  // what is torn off: where it starts, which way it drifts, how far it runs, how big it is
  const q = new THREE.InstancedBufferGeometry(),
    H = new Float32Array(K.n * 4),
    O = new Float32Array(K.n * 4),
    D = new Float32Array(K.n * 4),
    r = Math.random;
  q.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  q.setIndex([0, 1, 2, 0, 2, 3]);
  for (let i = 0; i < K.n; i++) {
    const spark = i % 5 > 2 ? 1 : 0;
    let a = r() * Math.PI * 2;
    if (K.edge && r() < 0.7) a = (r() < 0.5 ? 0 : Math.PI) + (r() - 0.5) * 0.7;
    const s = kind === 'ship' ? 4 + 62 * Math.pow(r(), 0.8) : 0.25 + 1.1 * r(),
      p = pt(a, s),
      f = K.fat[0] + (K.fat[1] - K.fat[0]) * r() * r();
    H.set([p[0] * 0.97, p[1], p[2], spark], i * 4);
    O.set([Math.cos(a), Math.sin(a), K.run[0] + (K.run[1] - K.run[0]) * r(), spark ? K.fat[0] * (0.16 + 0.22 * r()) : f], i * 4);
    D.set([r(), r(), 0.22 + 0.4 * r(), spark ? 14 + 26 * r() : 20 + 34 * r()], i * 4);
  }
  q.setAttribute('aP', new THREE.InstancedBufferAttribute(H, 4));
  q.setAttribute('aO', new THREE.InstancedBufferAttribute(O, 4));
  q.setAttribute('aD', new THREE.InstancedBufferAttribute(D, 4));
  q.instanceCount = K.n;
  return (kits[kind] = { K, g, q });
}

/* hot air's colour by temperature: dull red, orange, yellow, white, and a touch of blue at the very hottest */
const HEAT = `vec3 heatCol(float T){ return vec3(1.7,0.16,0.015)*smoothstep(0.05,0.45,T)+vec3(1.9,0.75,0.06)*smoothstep(0.40,0.85,T)+vec3(1.5,1.6,0.75)*smoothstep(0.80,1.25,T)+vec3(0.6,1.4,3.2)*smoothstep(1.25,1.65,T); }\n`;

const BLEND = {
  transparent: true,
  depthWrite: false,
  blending: THREE.CustomBlending,
  blendEquation: THREE.AddEquation,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneMinusSrcAlphaFactor,
  blendSrcAlpha: THREE.ZeroFactor,
  blendDstAlpha: THREE.OneFactor,
};

/* the ship comes down nose high, and the wake follows the way it is going, not the way it points */
const BEND = `uniform float uBend; vec3 bend(vec3 p){ float b=max(0.0,-p.z-14.0); p.y+=uBend*b*b/(b+26.0); return p; }\n`;

const SHEATH_VS =
  LOG_PARS_V +
  BEND +
  `attribute vec2 aA; uniform float uT, uLen; varying vec2 vA; varying vec3 vN, vV; varying float vS;
void main(){
  vA=aA;
  vec3 p=position;
  float x=aA.y;
  p.xy+=normal.xy*uLen*0.022*x*(sin(p.z/uLen*38.0+uT*31.0+aA.x*25.0)+sin(p.z/uLen*71.0+uT*47.0-aA.x*44.0)*0.5);                    // the tail flutters
  p=bend(p);
  vec4 mv=modelViewMatrix*vec4(p,1.0);
  vS=length(mv.xyz)/length(modelViewMatrix[2].xyz);
  vN=normalMatrix*normal;
  vV=-mv.xyz;
  gl_Position=projectionMatrix*mv;` +
  LOG_V +
  `}`;

const SHEATH_FS =
  LOG_PARS_F +
  HEAT +
  `uniform sampler2D tN; uniform float uT, uK, uEdge; uniform vec2 uNear; varying vec2 vA; varying vec3 vN, vV; varying float vS;
void main(){ ` +
  LOG_F +
  ` float x=vA.y, a=vA.x; float nv=abs(dot(normalize(vN),normalize(vV)));
  float limb=min(0.10/max(nv,0.05),1.0);
  limb=mix(limb,1.0,0.05);                                             // a thin shell is brightest where you look along it
  float n1=texture2D(tN,vec2(a*3.0,x*0.55+uT*1.5)).r, n2=texture2D(tN,vec2(a*9.0+n1*0.10,x*0.8+uT*2.4)).g, n=n1*0.55+n2*0.45;       // long streaks, racing back
  float side=abs(cos(a*6.2831853)), rim=mix(1.0,0.22+0.95*side*side*side,uEdge*smoothstep(0.02,0.12,x));       // a flat body sheds from its leading edges and wing tips
  float reach=(0.35+0.75*n1)*(0.45+0.55*uK), y=x/reach;
  if(y>1.0) discard;                                    // every tongue has its own length
  float tongue=smoothstep(0.36,0.66,n+(1.0-y)*0.22), fall=pow(1.0-y,1.35);
  float T=uK*(1.45-1.25*pow(y,0.42))+(n-0.5)*0.75; float e=limb*tongue*fall*rim*uK; e*=smoothstep(uNear.x,uNear.y,vS);
  float bow=smoothstep(0.035,0.0,x)*uK;
  e*=mix(3.2,0.5+3.0*smoothstep(0.10,0.34,x),uEdge);
  vec3 c=heatCol(T)*e*0.85+vec3(0.30,0.55,1.3)*bow*limb*mix(1.6,0.5,uEdge);
  gl_FragColor=vec4(c,min(e*0.45,0.7)*smoothstep(0.15,0.7,T));
  }`;

const SHED_VS =
  LOG_PARS_V +
  BEND +
  `attribute vec4 aP, aO, aD; uniform float uT, uK, uLen; uniform vec2 uNear; varying vec2 vC; varying vec4 vI;
void main(){
  float cyc=uT/aD.z+aD.x, g=fract(cyc), h=fract(sin(floor(cyc)*12.9898+aD.y*78.233)*43758.5453), run=aO.z*(0.45+0.55*uK)*pow(g,1.25)*(0.7+0.6*h);
  vec3 p=aP.xyz;
  p.z-=run;
  p.xy+=aO.xy*run*(0.03+0.07*h)+vec2(sin(run/uLen*40.0+aD.x*40.0),cos(run/uLen*33.0+aD.y*40.0))*aO.w*g*(1.0+aP.w*6.0);
  float w=aO.w*(1.0+(1.0-aP.w)*1.4*g)*(1.0-0.5*g*aP.w), l=w*aD.w*(0.35+0.9*g), sc=length(modelViewMatrix[2].xyz);
  vC=position.xy;      // a ribbon along the flow, turned to face the eye
  vec4 a=modelViewMatrix*vec4(bend(p),1.0), b=modelViewMatrix*vec4(bend(p-vec3(0.0,0.0,l)),1.0);
  vec3 f=b.xyz-a.xyz, o=cross(f,a.xyz);
  o/=max(length(o),1e-12);
  vec4 mv=mix(a,b,position.x*0.5+0.5);
  mv.xyz+=o*position.y*w*sc;
  float on=step(h*0.9,uK*1.15)*smoothstep(0.0,0.10,g)*(1.0-smoothstep(0.55,1.0,g))*smoothstep(uNear.x,uNear.y,length(mv.xyz)/sc);
  vI=vec4(g,h,aP.w,on);
  gl_Position=on>0.003 ? projectionMatrix*mv : vec4(2.0,2.0,2.0,1.0); ` +
  LOG_V +
  `}`;

const SHED_FS =
  LOG_PARS_F +
  HEAT +
  `uniform sampler2D tN; uniform float uK, uLen; varying vec2 vC; varying vec4 vI;
void main(){ ` +
  LOG_F +
  ` float g=vI.x, h=vI.y, y=vC.y, u=vC.x*0.5+0.5;                                      // u: 0 at the end nearest the body, where it is hottest
  if(vI.z>0.5){
    float k=(1.0-y*y)*(1.0-abs(vC.x));
    k*=k;
    gl_FragColor=vec4(mix(vec3(6.0,1.4,0.15),vec3(6.5,4.6,1.7),h*(1.0-g))*k*vI.w*0.9,0.0);
    return;
  }
  float n=texture2D(tN,vec2(vC.x*0.16+h*7.0-g*0.25,y*0.22+h*3.0)).r, m=texture2D(tN,vec2(vC.x*0.30+h*3.0,y*0.42+g*0.2)).g;
  float wdt=smoothstep(0.0,0.45,u)*(1.0-0.65*u), b=wdt-abs(y)+(n-0.5)*0.9;
  float a=smoothstep(0.02,0.42,b)*(1.0-smoothstep(0.7,1.0,u))*vI.w; if(a<0.004) discard; float T=uK*(1.05-0.70*g)-u*0.42+(m-0.5)*0.9+b*0.25;
  gl_FragColor=vec4(heatCol(T)*a*mix(0.8,0.42,step(1.0,uLen/50.0)),a*0.30*smoothstep(0.15,0.7,T)); }`;

/* the belly: the underside's shape, drawn a few times over at growing distances. Each layer counts for the length of
   the view ray inside it, so it reads as a thin glowing volume: a dark gap next to the skin, then soft light with a
   firmer outer edge */
const LAYERS = MOBILE ? 5 : 7;

function bellyGeo() {
  const NU = 40,
    NV = 44,
    P = [],
    N = [],
    A = [],
    ix = [],
    sec = (a, s) => {
      const w = s < 1.5 ? 1.2 * Math.sqrt(s / 1.5) : Math.max(1.2, wide(39 - s + 1.2)),
        h = 1.1 + 1.9 * clamp(s / 40, 0, 1);
      return [Math.cos(a) * w, 0.35 - Math.sin(a) * h * Math.min(1, Math.sqrt(s / 3)), 39.3 - s];
    };
  for (let j = 0, o = 0; j <= NV; j++)
    for (let i = 0; i <= NU; i++, o++) {
      const x = Math.pow(j / NV, 1.3),
        s = 0.02 + x * 82,
        a = -0.5 + (i / NU) * (Math.PI + 1.0),
        p = sec(a, s),
        b = sec(a + 0.03, s),
        c = sec(a, s + 0.4),
        u = b.map((v, k) => v - p[k]),
        v = c.map((q, k) => q - p[k]);
      let n = [u[2] * v[1] - u[1] * v[2], u[0] * v[2] - u[2] * v[0], u[1] * v[0] - u[0] * v[1]];
      if (n[0] * p[0] + n[1] * (p[1] - 0.35) + n[2] * 0.02 < 0) n = n.map(q => -q);
      const l = Math.hypot(...n) || 1;
      P.push(...p);
      N.push(...n.map(q => q / l));
      A.push(i / NU, x);
      if (i < NU && j < NV) {
        const q = o + NU + 1;
        ix.push(o, q, o + 1, o + 1, q, q + 1);
      }
    }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('aA', new THREE.Float32BufferAttribute(A, 2));
  g.setIndex(ix);
  g.setAttribute(
    'aL',
    new THREE.InstancedBufferAttribute(
      Float32Array.from({ length: LAYERS }, (_, i) => (i + 0.5) / LAYERS),
      1,
    ),
  );
  g.instanceCount = LAYERS;
  return g;
}

const BELLY_VS =
  LOG_PARS_V +
  BEND +
  `attribute vec2 aA; attribute float aL; uniform float uT, uK; varying vec3 vN, vV; varying vec2 vA; varying float vL;
void main(){
  vA=aA;
  vL=aL;
  float off=(0.25+aL*(2.6+2.2*aA.y))*(0.55+0.45*uK);
  vec3 p=bend(position+normal*off);
  vec4 mv=modelViewMatrix*vec4(p,1.0);
  vN=normalMatrix*normal;
  vV=-mv.xyz;
  gl_Position=projectionMatrix*mv;` +
  LOG_V +
  `}`;

const BELLY_FS =
  LOG_PARS_F +
  `uniform sampler2D tN; uniform float uT, uK; varying vec3 vN, vV; varying vec2 vA; varying float vL;
void main(){ ` +
  LOG_F +
  ` float nv=abs(dot(normalize(vN),normalize(vV))), path=min(1.0/max(nv,0.10),7.0)*smoothstep(0.0,0.16,nv);        // the very rim of each layer fades, or the layers would show as lines
  float d=vL, lay=smoothstep(0.02,0.55,d)*(1.0-smoothstep(0.72,1.0,d)*0.75);                                  // dark by the skin, brightest near the outer edge
  float n=texture2D(tN,vec2(vA.x*2.2+d*0.13,vA.y*0.9+uT*1.3)).r, side=smoothstep(0.0,0.13,vA.x)*smoothstep(1.0,0.87,vA.x), tail=1.0-smoothstep(0.62,1.0,vA.y);
  float front=exp(-vA.y*7.0); vec3 c=mix(vec3(1.0,0.30,0.25),vec3(1.0,0.62,0.44),front); c=mix(c,vec3(0.95,0.26,0.42),d*0.35);
  gl_FragColor=vec4(c*path*lay*side*tail*(0.55+0.9*n)*(0.8+1.2*front)*uK*${(1.05 / LAYERS).toFixed(4)},0.0); }`;

const spare = { ship: [], ball: [] };

/** the fire round one body. Returns { mesh, set(k), bend(slope), free() }; k is how hard the air is hitting it, 0..1 */
export function makeEntry(kind) {
  if (spare[kind].length) {
    const e = spare[kind].pop();
    e.set(0);
    return e;
  }
  const { K, g, q } = kit(kind),
    U = {
      uT: { value: 0 },
      uK: { value: 0 },
      uLen: { value: K.len },
      uEdge: { value: K.edge },
      uNear: { value: new THREE.Vector2(...K.near) },
      uBend: { value: 0 },
      tN: { value: noiseTex() },
    },
    mesh = new THREE.Group();
  const a = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({ uniforms: U, vertexShader: SHEATH_VS, fragmentShader: SHEATH_FS, side: THREE.DoubleSide, ...BLEND }),
    ),
    b = new THREE.Mesh(q, new THREE.ShaderMaterial({ uniforms: U, vertexShader: SHED_VS, fragmentShader: SHED_FS, ...BLEND }));
  if (kind === 'ship') {
    const c = new THREE.Mesh(
      bellyGeo(),
      new THREE.ShaderMaterial({ uniforms: U, vertexShader: BELLY_VS, fragmentShader: BELLY_FS, side: THREE.DoubleSide, ...BLEND }),
    );
    c.frustumCulled = false;
    c.renderOrder = 7;
    c.onBeforeRender = () => {
      U.uT.value = state.t % 600;
    };
    mesh.add(c);
  }
  for (const m of [a, b]) {
    m.frustumCulled = false;
    m.renderOrder = 7;
    mesh.add(m);
  }
  b.renderOrder = 8;
  a.onBeforeRender = b.onBeforeRender = () => {
    U.uT.value = state.t % 600;
  };
  const e = {
    mesh,
    set(k) {
      U.uK.value = k;
      mesh.visible = k > 0.015;
    },
    bend(v) {
      U.uBend.value = v;
    },
    free() {
      mesh.removeFromParent();
      spare[kind].push(e);
    },
  };
  e.set(0);
  return e;
}

/** make the ship's skin glow where it meets the air. Returns set(k). The fleet's copies share these materials and stay
    cold */
export function heatHull(model) {
  const U = {
      uSoot: { value: 0 },
      uSkin: { value: 0 },
      uBurn: { value: 1 }, // the light inside the engines; the fleet's are always lit
      uClock: { value: 0 },
      tHotN: { value: noiseTex() },
      uEng: { value: V4() }, // the power of the three engines (thrust.js), and how hot their nozzles are
      uPod: { value: NOZZLES.map(([x, y, r]) => new THREE.Vector3(x, y, r)) },
    },
    done = new Set(),
    eng = V4();
  let now = 0,
    lit = 1;
  model.traverse(o => {
    if (!o.isMesh) return;
    const p = o.geometry.attributes.position,
      n = o.geometry.attributes.normal,
      L = new Float32Array(p.count * 4);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i),
        back = Math.max(0, leadAt(x) - z);
      L[i * 4] =
        Math.min(1, 0.8 * Math.exp(-back / 1.7) + 0.38 * Math.exp(-back / 7) + 0.35 * Math.exp(-Math.max(0, 39 - z) / 9)) +
        0.35 * Math.max(0, n.getZ(i)) ** 3 +
        (y < 0.2 ? 0.3 * Math.max(0, -n.getY(i)) : 0); // hottest on the nose and the front edges, a dull red underneath
      L[i * 4 + 1] = x;
      L[i * 4 + 2] = y;
      L[i * 4 + 3] = z;
    }
    o.geometry.setAttribute('aLead', new THREE.BufferAttribute(L, 4));
    o.onBeforeRender = () => {
      U.uSkin.value = now;
      U.uEng.value.copy(eng);
      U.uBurn.value = lit;
      U.uClock.value = state.t % 600;
    };
    o.onAfterRender = () => {
      U.uSkin.value = 0; // the fleet's copies share the material
      U.uEng.value.set(0, 0, 0, 0);
      U.uBurn.value = 1;
    };
    for (const m of [o.material].flat()) {
      if (done.has(m)) continue;
      done.add(m);
      const own = isDagger(o);
      m.customProgramCacheKey = () => (own ? 'hot-dagger' : 'hot-hull');
      m.onBeforeCompile = s => {
        Object.assign(s.uniforms, U);
        if (own) dress(s);
        hullDress(s);
        s.vertexShader = s.vertexShader
          .replace('#include <common>', '#include <common>\nattribute vec4 aLead; varying vec4 vLead;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLead=aLead;');
        s.fragmentShader = s.fragmentShader
          .replace(
            '#include <common>',
            '#include <common>\nuniform float uSkin, uSoot; uniform vec4 uEng; uniform vec3 uPod[3]; uniform sampler2D tHotN; varying vec4 vLead;\n' +
              HEAT,
          )
          .replace(
            '#include <lights_fragment_end>',
            `#include <lights_fragment_end>
        {
          vec3 g=reflectedLight.directSpecular;
          float l=max(g.r,max(g.g,g.b));
          if(l>0.5) reflectedLight.directSpecular=g*(0.5+2.1*(1.0-exp(-(l-0.5)*0.35)))/l;
        }
        // the sun's shine on the hull stays a shine: past a point it would burn a whole wing out to white
`,
          )
          .replace(
            '#include <emissivemap_fragment>',
            `#include <emissivemap_fragment>
        if(uSoot>0.01){
          float sn=texture2D(tHotN,vLead.yw*vec2(0.021,0.014)+0.3).r*0.6+texture2D(tHotN,vLead.yw*0.07).g*0.4;
          diffuseColor.rgb*=1.0-0.88*uSoot*smoothstep(0.62-0.45*uSoot,0.80-0.30*uSoot,sn);
        }
        if(uSkin>0.01){
          float hn=texture2D(tHotN,vLead.yw*vec2(0.045,0.012)).r;
          float hT=uSkin*(vLead.x*1.25+(hn-0.5)*0.40*min(1.0,vLead.x*4.0));
          totalEmissiveRadiance+=heatCol(hT)*0.55*smoothstep(0.02,0.3,hT);
        }
        if(vLead.w<-8.0 && (uEng.x+uEng.w)>0.004){
          // the engines light what stands round them, and the ends of the pods are hot
          vec3 eN=normalize(cross(dFdx(vLead.yzw),dFdy(vLead.yzw)));
          for(int i=0;i<3;i++){
            float eP=i==0 ? uEng.x : i==1 ? uEng.y : uEng.z;
            vec3 eD=vec3(uPod[i].xy,-42.0-3.0*eP)-vLead.yzw;
            float eL=dot(eD,eD), eF=eP*(0.25+abs(dot(eN,eD))/sqrt(eL))*max(0.0,1.0-eL*0.0011)/(1.0+eL*0.022);
            totalEmissiveRadiance+=vec3(0.40,0.16,1.0)*eF*(diffuseColor.rgb*2.2+0.018);
            float eR=length(vLead.yz-uPod[i].xy)/uPod[i].z;
            totalEmissiveRadiance+=heatCol(uEng.w*1.05*smoothstep(-36.6,-39.3,vLead.w)*smoothstep(1.55,1.2,eR))*0.09;
          }
        }`,
          );
      };
      m.needsUpdate = true;
    }
  });
  return (k, soot = 0, powers = null, hot = 0, burn = 1) => {
    now = k;
    lit = burn;
    if (powers) eng.set(powers.x, powers.y, powers.z, hot);
    U.uSoot.value = soot;
  };
}
