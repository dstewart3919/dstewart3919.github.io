/* Sun shadows for the wreckage: once the planet has broken up, its pieces and the core are drawn once from the sun
   into a depth picture, and the pieces, the rocks and the core look themselves up in it. Nothing is drawn while the
   planet is whole. */
import * as THREE from 'three';
import { R, MOBILE, V3, sunDir } from './world.js';

export const LAYER = 3; // what casts: pieces and core
const SIZE = MOBILE ? 1024 : 2048,
  HALF = R * 4.4,
  cam = new THREE.OrthographicCamera(-HALF, HALF, HALF, -HALF, R * 0.5, R * 14);
cam.layers.set(LAYER);
const rt = new THREE.WebGLRenderTarget(SIZE, SIZE, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
rt.depthTexture = new THREE.DepthTexture(SIZE, SIZE);
rt.depthTexture.type = THREE.UnsignedIntType;

const mat = new THREE.ShaderMaterial({
  side: THREE.DoubleSide,
  colorWrite: false,
  vertexShader: 'void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'void main(){ gl_FragColor=vec4(1.0); }',
});

const bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
let odd = false,
  of = null;
export const S = { tShade: { value: rt.depthTexture }, uShM: { value: new THREE.Matrix4() }, uShOn: { value: 0 } };
export const SHADE_V = `uniform mat4 uShM; varying vec3 vSh;`; // vSh=(uShM*worldPos).xyz

export const SHADE_F = `uniform highp sampler2D tShade; uniform float uShOn; varying vec3 vSh;
float sunShade(){
  if(uShOn<0.5 || vSh.x<0.0 || vSh.x>1.0 || vSh.y<0.0 || vSh.y>1.0) return 1.0;
  vec3 fn=cross(dFdx(vSh),dFdy(vSh));
  float z=vSh.z-0.0022-min(0.03,(abs(fn.x)+abs(fn.y))/max(abs(fn.z),1e-12)*${(2.6 / SIZE).toFixed(6)}), s=0.0, /* the more the sun grazes a face, the more slack, or it shades itself in stripes */ a=6.2832*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715))));
  vec2 r=vec2(cos(a),sin(a))*${(1.6 / SIZE).toFixed(6)}, q=vec2(-r.y,r.x);
  s+=step(z,texture(tShade,vSh.xy+r).r)+step(z,texture(tShade,vSh.xy-r).r)+step(z,texture(tShade,vSh.xy+q*1.6).r)+step(z,texture(tShade,vSh.xy-q*1.6).r);
  return s*0.25;
  }`;

/** B: the world in view (worlds.js) */
export function draw(renderer, scene, B) {
  S.uShOn.value = B.state.phase === 'gone' ? 1 : 0;
  if (!S.uShOn.value) return;
  const s = B.s,
    h = HALF * s;
  cam.left = -h;
  cam.right = h;
  cam.top = h;
  cam.bottom = -h;
  cam.near = R * 0.5 * s;
  cam.far = R * 14 * s;
  _c.copy(B.eye).multiplyScalar(-s); // its middle, seen from the camera
  cam.position.copy(_c).addScaledVector(sunDir, R * 7 * s);
  cam.up.set(0, 0, 1);
  cam.lookAt(_c);
  cam.updateMatrixWorld();
  cam.updateProjectionMatrix();
  S.uShM.value.copy(bias).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
  if (MOBILE && (odd = !odd) && of === B) return;
  of = B; // on a phone the picture itself is drawn every other frame: the pieces turn slowly
  const was = scene.overrideMaterial,
    bg = scene.background;
  scene.overrideMaterial = mat;
  scene.background = null;
  renderer.setRenderTarget(rt);
  renderer.clear();
  renderer.render(scene, cam);
  scene.overrideMaterial = was;
  scene.background = bg;
}

const _c = new V3();

/** build the shadow shader ahead of the first break-up */
export function warm(renderer, scene) {
  const was = renderer.getRenderTarget();
  scene.overrideMaterial = mat;
  renderer.setRenderTarget(rt);
  renderer.render(scene, cam);
  scene.overrideMaterial = null;
  renderer.setRenderTarget(was);
}
