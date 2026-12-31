/* The ship's engines (localStorage space-engine-engines = new: the ones of v92, in thrust.js), as in the
   user's rig-motion-lab (lab-fx.js, type 'thruster', with the Dagger's own three nozzles and violet colour). Nothing
   is simulated: every particle's place, size and colour follow from its number and the time. There the page worked
   them out each frame; here the vertex shader does, so a ship costs one small draw call.
   Units are the model's: metres, nose towards +z. Add the mesh to anything that carries the model's scale and turn. */
import * as THREE from 'three';
import { state, LOG_PARS_V, LOG_V, LOG_PARS_F, LOG_F } from '../engine/world.js';

const NOZZLES = [
    [9.0, -0.2, 3.3],
    [-9.0, -0.2, 3.3],
    [0.0, 1.6, 2.7],
  ],
  Z = -39.6,
  PER = 91; // x, y, radius of each pod; particles an engine can have, the first is its hot core

const fr = x => x - Math.floor(x),
  h1 = (i, k) => fr(Math.sin(i * 12.9898 + k * 78.233) * 43758.5453);
let geo = null;

function shape() {
  if (geo) return geo;
  geo = new THREE.InstancedBufferGeometry();
  const n = NOZZLES.length * PER,
    H = new Float32Array(n * 4),
    E = new Float32Array(n * 4);
  NOZZLES.forEach(([x, y, r], e) => {
    for (let i = 0; i < PER; i++) {
      const o = (e * PER + i) * 4,
        q = i - 1;
      H.set([h1(q, 1), h1(q, 2), h1(q, 3), h1(q, 4)], o);
      E.set([x, y, r * 0.85, q], o);
    }
  });
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  geo.setAttribute('aH', new THREE.InstancedBufferAttribute(H, 4));
  geo.setAttribute('aE', new THREE.InstancedBufferAttribute(E, 4));
  geo.instanceCount = n;
  return geo;
}

const VS =
  LOG_PARS_V +
  `attribute vec4 aH, aE; uniform float uT, uK, uS, uV; varying vec2 vC; varying vec4 vCol;
void main(){
  vC=position.xy;
  float r=aE.z, i=aE.w, len=r*8.235*(0.55+0.45*uK)*(1.0+0.45*uV); /* uV: how thin the air is. With nothing to hold it in, the flame swells into a wide pale bell */
  vec3 col=vec3(0.62,0.32,1.0), core=mix(col,vec3(1.0),0.6), p=vec3(aE.xy,${Z.toFixed(1)});
  float fl=0.85+0.15*sin(uT*47.0+aE.x*13.0)*sin(uT*31.0+aE.y*7.0), size, a;
  if(i<0.0){ size=r*1.15*fl; a=0.95*min(uK,1.2); vCol=vec4(core,a); }
  else {
    float n=(14.0+10.0*min(uK,1.6))*clamp(len/(r*4.0),1.0,3.0), g=fract(uT/(0.16+0.1*aH.x)+aH.y), w=aH.z*6.283+uT*3.0, j=r*0.35*aH.w*(1.0-g);
    j+=r*uV*2.3*sqrt(aH.w)*g;
    p+=vec3(cos(w)*j,sin(w)*j,-len*g);
    size=r*(1.05-0.75*g)*fl*(1.0+uV*1.9*g);
    a=i<n ? 0.55*(1.0-g)*min(uK,1.4)/(1.0+uV*2.2*g) : 0.0;
    vCol=vec4(g<0.25 ? mix(core,col,g/0.25) : mix(col,col*vec3(0.5,0.25,0.4),(g-0.25)/0.75),a); }
  vec4 mv=modelViewMatrix*vec4(p,1.0);
  mv.xy+=position.xy*size*uS*length(modelViewMatrix[2].xyz);
  gl_Position=a>0.0 ? projectionMatrix*mv : vec4(2.0,2.0,2.0,1.0);` +
  LOG_V +
  `}`;

const FS =
  LOG_PARS_F +
  `uniform float uGain; varying vec2 vC; varying vec4 vCol;
void main(){ ` +
  LOG_F +
  `
 float d=dot(vC,vC);
 if(d>1.0) discard;
 float f=(exp(-d*3.5)+exp(-d*28.0)*0.8)*(1.0-d*d);
 vec3 c=vCol.rgb*vCol.rgb;
 gl_FragColor=vec4(c*f*vCol.a*uGain,min(f*vCol.a*0.8,1.0));
 }`;

/** the engines of one ship. `power(k)`: 0 off, 1.67 full throttle, more for boost. s: how large the particles
    are */
export function makeThrust(k = 1.6) {
  const m = new THREE.Mesh(
    shape(),
    new THREE.ShaderMaterial({
      uniforms: { uT: { value: 0 }, uK: { value: k }, uS: { value: 1 }, uV: { value: 0 }, uGain: { value: 3.6 } },
      vertexShader: VS,
      fragmentShader: FS,
      transparent: true,
      depthWrite: false,
      // light adds to the picture and hides a little of what is behind, or violet would turn white against a bright sky;
      // alpha is left alone (GLOW in world.js)
      blending: THREE.CustomBlending,
      blendEquation: THREE.AddEquation,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.ZeroFactor,
      blendDstAlpha: THREE.OneFactor,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 6;
  const U = m.material.uniforms;
  m.onBeforeRender = () => {
    U.uT.value = state.t % 600;
  };
  m.power = (v, s = 1, thin = 0) => {
    U.uK.value = v;
    U.uS.value = s;
    U.uV.value = thin;
  };
  return m;
}
