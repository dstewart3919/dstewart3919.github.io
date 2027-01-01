/* The stage: the canvas, the camera, the scenes, the stars, and the size of the picture. */
import * as THREE from 'three';
import { FLAT, MOBILE, V3, state, AT_FAR, SKY_ORDER } from '../engine/world.js';
import { EARTH, SUN, WORLDS } from '../worlds/worlds.js';
import * as Orbs from '../worlds/orbs.js';
import * as Sun from '../sun/sun.js';
import { Post } from '../picture/post.js';
import { Ship, scene as front } from '../ship/ship.js';
import * as Rift from '../jump/rift.js';
import * as Deep from '../deep/deepsky.js';
import * as Trails from '../air/trails.js';
import * as Blasters from '../ship/blaster.js';
import * as Skyfall from '../air/skyfall.js';
import * as Wash from '../ship/wash.js';
import { makeSnow } from '../picture/undersea.js';
import * as Ice from '../worlds/ringrocks.js';
import * as Belt from '../worlds/belt.js';
import * as Storms from '../air/storms.js';
import * as Comet from '../worlds/comet.js';
import * as Star from '../sun/star.js';
import { finest } from '../picture/tsr.js';
import { cloud as stormCloud } from '../air/skyglow.js';
import * as Swift from '../jump/swift.js';
import * as Neb from '../deep/nebula.js';
import * as Pulsar from '../deep/pulsar.js';
import * as Stars from '../worlds/stars.js';
import * as Wx from '../deep/spaceweather.js';
import { play } from './play.js';

export const _shd = new V3();

// used again and again within one step of work, never kept
export const _up = new V3(),
  _e2 = new V3(),
  _q = new THREE.Quaternion(),
  _e = new THREE.Euler();

// the light in each place of gas comes from its own star
for (const w of WORLDS)
  if (w.deep && w.name !== 'pulsar') {
    w.lamp = Deep.LAMP[w.deep];
    w.lightAt = Deep.lightAt(w, new V3());
  }

play.aim = EARTH; // the world that strike view looks at
export const here = () => (state.mode === 'flight' ? Ship.at : play.aim);

export const $ = id => document.getElementById(id);
export const MANUAL = !!window.__efManual; // tests step the clock themselves
export const canvas = $('c');

export const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: false,
  logarithmicDepthBuffer: true,
  powerPreference: 'high-performance',
});

/* three.js's own waits for the shaders of a list of materials, and breaks (and never comes back) if one of them is
   disposed of in the meantime, as when a world blows up while its shaders are being built */
renderer.compileAsync = (what, cam, lit = null) => {
  const left = renderer.compile(what, cam, lit);
  return new Promise(done => {
    const look = () => {
      for (const m of [...left]) {
        const p = renderer.properties.get(m).currentProgram;
        if (!p || p.isReady()) left.delete(m);
      }
      if (left.size) setTimeout(look, 10);
      else done(what);
    };
    setTimeout(look, 1);
  });
};

renderer.debug.checkShaderErrors = MANUAL; // asking whether each shader came out right makes the page wait for it: only the tests do
renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // the final pass does its own tone mapping
export const camera = new THREE.PerspectiveCamera(58, 1, 0.0008, 6e8);
FLAT.flatFC.value = 2 / Math.log2(6e8 + 1);
export const world = new THREE.Scene();

// stars and the Milky Way, drawn behind everything
export const sky = new THREE.Mesh(
  new THREE.SphereGeometry(10, 24, 16),
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      ...Swift.U,
      uDeep: { value: 0 },
      uZ: { value: 1 },
      uK: { value: 1 },
      uT: { value: 0 },
      uTw: { value: 0 },
      tMw: { value: new THREE.DataTexture(new Uint8Array(4), 1, 1) },
    },
    vertexShader:
      `varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); ` + AT_FAR + `}`,
    fragmentShader:
      Swift.REL_GLSL +
      `varying vec3 vD; uniform float uK, uT, uTw, uZ, uDeep; uniform sampler2D tMw; float gSh=1.0;
float h3(vec3 p){ p=fract(p*vec3(0.1031,0.1030,0.0973)); p+=dot(p,p.yzx+33.33); return fract((p.x+p.y)*p.z); }
// one star at most in a cell: most are faint, a few are bright; hot blue ones and cool orange ones. Near the ground they twinkle
vec3 stars(vec3 d, float s, float thr, float big){
  vec3 p=d*s, i=floor(p), f=fract(p)-0.5;
  float r=h3(i);
  if(r<thr) return vec3(0.0);
  vec3 o=(vec3(h3(i+17.3),h3(i+42.7),h3(i+91.1))-0.5)*0.62;
  float dd=length(f-o)/s*900.0*uZ/gSh, m=pow(h3(i+5.7),7.0), t=h3(i+63.9);
  vec3 c=t<0.5 ? mix(vec3(0.62,0.74,1.0),vec3(1.0),t*2.0) : mix(vec3(1.0),vec3(1.0,0.66,0.38),(t-0.5)*2.0);
  float tw=1.0-uTw*0.55*(0.5+0.5*sin(uT*(5.0+9.0*t)+t*60.0));
  return c*(0.16+5.0*m*big)*tw*(exp(-dd*dd*1.4)+0.05*m*big*exp(-dd*0.9));
  }
void main(){
 vec3 d=normalize(vD);
 if(uRel.w>0.0){
   gSh=relShift(d);
   d=relBend(d,-uRel.w);
 }
 const mat3 T=mat3(-0.0548756,0.4941094,-0.8676661, -0.8734371,-0.4448296,-0.1980764, -0.4838350,0.7469822,0.4559838);
 vec3 g=T*d;                // where the galaxy truly lies: its middle in Sagittarius
  vec3 mw=textureLod(tMw,vec2(0.5-atan(g.y,g.x)/6.2831853,0.5-asin(clamp(g.z,-1.0,1.0))/3.14159265),0.0).rgb;
  mw=mix(mw,vec3(0.87,0.80,0.85)*(0.96+0.16*exp(-(g.y*g.y*30.0+g.z*g.z*90.0))),smoothstep(0.72,0.92,mw.g)*step(0.0,g.x)); /* the picture is burnt out round the middle: shape it into a glow */
  float band=exp(-g.z*g.z*14.0);
  vec3 c=stars(d,46.0,0.95,0.45)*0.7+stars(d,95.0,0.90,0.4)*0.7+stars(d,210.0,1.0-0.03-0.22*band,0.3)*0.55;
  c+=pow(mw,vec3(1.5))*vec3(0.62,0.58,0.58)*0.26+vec3(0.013,0.012,0.017)*band;
  if(uDeep>0.01){
    /* the eye has opened: fainter stars come out, and the galaxy shows its structure */ vec3 m2=pow(mw,vec3(2.1));
    c+=uDeep*(stars(d,150.0,0.80,0.10)*0.55+stars(d,300.0,1.0-0.10-0.34*band,0.12)*0.62+m2*vec3(0.80,0.66,0.62)*0.42);
    c*=1.0+0.25*uDeep;
  }
  if(uRel.w>0.0) c*=relTint(gSh);
  gl_FragColor=vec4(c*uK,1.0);
  }`,
  }),
);

sky.renderOrder = SKY_ORDER;
sky.frustumCulled = false;
export const named = Stars.sky();
sky.add(named);

world.add(
  stormCloud,
  sky,
  Sun.group,
  Trails.mesh,
  Skyfall.group,
  Wash.mesh,
  Orbs.group,
  Ice.group,
  Belt.group,
  Belt.grain,
  Storms.group,
  Comet.group,
  SUN.end.group,
  Star.Front.group,
  Neb.group,
  Pulsar.group,
  Wx.group,
  Rift.group,
);

front.add(Wx.hull, ...Blasters.meshes);
/** white water, bubbles and specks: drawn with the ship, so that they can stand before it (ship/spume.js) */
export const snow = makeSnow();
front.add(snow.mesh);

export const fx = { sunAngR: 0.04, rays: 1, flare: 1, heat: 0, exposure: 1, settle: 0 };
export let fov = 58;

export function resize() {
  const dpr = Math.min(devicePixelRatio || 1, finest) * play.scale,
    w = innerWidth,
    h = innerHeight;
  renderer.setPixelRatio(dpr);
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = fov = w < h ? 72 : 58;
  camera.updateProjectionMatrix();
  Post.resize(Math.max(2, Math.round(w * dpr)), Math.max(2, Math.round(h * dpr)));
}

addEventListener('resize', () => {
  if (MANUAL) resize();
  else play.resized = true;
}); // the browser's bars coming and going, or the phone turned: at the next frame
