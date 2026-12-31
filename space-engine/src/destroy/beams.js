/* The beams (v90). A thin white-hot thread in the middle, a ragged skin of plasma racing along it, strands of light
   that wind round it like a rope, and knots of light that run down it to the ground. Each weapon has its own: how many
   strands, how tight they wind, how torn the skin is, and two colours. It is thin where it starts and full width where
   it strikes, so it does not look like a torch held at the camera.
   localStorage space-engine-strike = old: the smooth tube of up to v89 (beamMat in looks.js). */
import * as THREE from 'three';
import { STRIKE_OLD } from '../engine/settings.js';
import { V3, LATE, state, LOG_PARS_V, LOG_V, LOG_PARS_F, LOG_F, V4 } from '../engine/world.js';
import { beamGeo, beamMat } from './looks.js';
import { over, HIDDEN } from './energy.js';
import { noiseTex } from './billow.js';

/* col: the skin. col2: the strands. n: how many. tw: how tight they wind. spin: how fast they turn. rag: how torn the
   skin is. knot: how strong the knots are. thick: how much of the width the skin takes. old: the colour before v90 */
export const RAYS = {
  laser: { col: [1, 0.07, 0.03], col2: [1, 0.42, 0.3], n: 2, tw: 0.42, spin: 9, rag: 0.35, knot: 0.9, thick: 0.26, old: [6, 1.2, 0.5] },
  powerful: { col: [1, 0.3, 0.03], col2: [1, 0.72, 0.2], n: 3, tw: 0.27, spin: 12, rag: 0.8, knot: 0.6, thick: 0.4, old: [6, 3, 0.7] },
  mega: { col: [1, 0.46, 0.06], col2: [1, 0.12, 0.05], n: 4, tw: 0.17, spin: 7, rag: 1.25, knot: 1.2, thick: 0.52, old: [6, 4, 1.6] },
  cryo: { col: [0.12, 0.55, 1], col2: [0.75, 0.95, 1], n: 3, tw: 0.13, spin: 4, rag: 0.55, knot: 0.3, thick: 0.34, old: [1.6, 4, 6] },
  arc: { col: [0.3, 0.45, 1], col2: [0.8, 0.85, 1], n: 2, tw: 0.5, spin: 20, rag: 1.4, knot: 0.6, thick: 0.2, old: [1.8, 3, 6] },
  drill: { col: [0.5, 0.06, 1], col2: [0.95, 0.5, 1], n: 4, tw: 0.36, spin: 26, rag: 0.5, knot: 0.4, thick: 0.44, old: [1.5, 0.25, 3] },
  cracker: { col: [0.08, 1, 0.42], col2: [0.75, 1, 0.55], n: 4, tw: 0.2, spin: 15, rag: 1.1, knot: 1.0, thick: 0.5, old: [1.2, 6, 3.6] },
  dread: { col: [0.05, 0.62, 1], col2: [0.55, 1, 0.95], n: 3, tw: 0.24, spin: 14, rag: 0.7, knot: 0.9, thick: 0.42, old: [1, 4, 5] },
};

const rayMat = () =>
  new THREE.ShaderMaterial({
    ...over,
    side: THREE.FrontSide,
    uniforms: {
      ...LATE.U,
      tN: { value: noiseTex() },
      uK: { value: 1 },
      uT: { value: 0 },
      uLen: { value: 100 },
      uThin: { value: 0.3 },
      uCol: { value: new V3() },
      uCol2: { value: new V3() },
      uHow: { value: V4() }, // strands, how tight, how fast they turn, how torn
      uHow2: { value: V4() }, // knots, how thick the skin
    },
    vertexShader:
      LOG_PARS_V +
      `
uniform float uThin;
varying vec3 vN, vV, vA;
varying float vY;
void main(){
  vY=position.y+0.5;
  float r=mix(uThin,1.0,vY);
  vN=normalMatrix*normal;
  vA=(modelViewMatrix*vec4(0.0,1.0,0.0,0.0)).xyz;
  vec4 mv=modelViewMatrix*vec4(position.x*r,position.y,position.z*r,1.0);
  vV=-mv.xyz;
  gl_Position=projectionMatrix*mv;` +
      LOG_V +
      `}`,
    fragmentShader:
      LOG_PARS_F +
      `
uniform highp sampler2D tSceneD;
uniform vec3 uSceneP, uCol, uCol2;
uniform vec4 uHow, uHow2;
uniform sampler2D tN;
uniform float uK, uT, uLen;
varying vec3 vN, vV, vA;
varying float vY;
void main(){ ` +
      LOG_F +
      HIDDEN +
      `
  // s: how far off the middle, -1 to 1, as you see it. q: how far along, in widths
  vec3 A=normalize(vA), V=normalize(vV-A*dot(vV,A)), n=normalize(vN);
  float s=dot(n,cross(A,V)), x=abs(s), q=vY*uLen, k=min(uK,1.6), on=min(k,1.0);
  float n1=texture2D(tN,vec2(q*0.013-uT*1.7,s*0.20+uT*0.11)).r, n2=texture2D(tN,vec2(q*0.041-uT*3.9,s*0.45-uT*0.17)).g;
  float fine=fwidth(q);
  float edge=uHow2.y*(1.0+uHow.w*(n1-0.5)*1.7), skin=(1.0-smoothstep(edge*0.35,edge+0.16,x))*(0.35+1.25*n2*n2);
  float core=1.0-smoothstep(0.035,0.105+0.05*n2,x), halo=pow(1.0-x,3.0)*0.20;
  float rope=0.0, clear=1.0-smoothstep(0.5,1.6,fine*uHow.y);
  for(int i=0;i<4;i++){
    if(float(i)>=uHow.x) continue;
    float ph=q*uHow.y+float(i)*6.2831853/uHow.x-uT*uHow.z, at=sin(ph)*(0.24+0.26*uHow2.y+0.20*(n1-0.5)*uHow.w), g=(s-at)/0.062;
    rope+=exp(-g*g)*(0.60+0.40*cos(ph));
  }
  rope=mix(0.25*exp(-x*x*9.0),rope,clear);
  float kn=pow(0.5+0.5*sin(q*0.105-uT*30.0),10.0)*uHow2.x*(1.0-smoothstep(1.5,6.0,fine))*exp(-x*x*22.0);
  vec3 white=mix(uCol2,vec3(1.0),0.7);
  vec3 c=uCol*(halo*1.3+skin*1.5)+uCol2*rope*1.6+white*(core*(1.35+0.45*k)+kn*1.2);
  float a=clamp(halo*0.6+skin*0.72+rope*0.6+core+kn,0.0,1.0);
  gl_FragColor=vec4(c*on*(0.85+0.15*k),a*on);
}`,
  });

/** a beam of one kind. Lay it with layRay */
export function makeRay(kind) {
  const m = new THREE.Mesh(beamGeo, STRIKE_OLD ? beamMat(1, 1, 1) : rayMat());
  m.frustumCulled = false;
  m.renderOrder = 7;
  return setRay(m, kind);
}

export function setRay(m, kind) {
  if (m.userData.kind === kind) return m;
  m.userData.kind = kind;
  const S = RAYS[kind] || RAYS.laser,
    u = m.material.uniforms;
  if (STRIKE_OLD) {
    u.uCol.value.set(...S.old);
    return m;
  }
  u.uCol.value.set(...S.col);
  u.uCol2.value.set(...S.col2);
  u.uHow.value.set(S.n, S.tw, S.spin, S.rag);
  u.uHow2.value.set(S.knot, S.thick, 0, 0);
  return m;
}

const Y = new V3(0, 1, 0),
  _d = new V3();

/** from a to where it strikes, b (km). w: how wide. k: how strong. t: the time. thin: how much narrower it starts */
export function layRay(m, a, b, w, k, eye, t, thin = 0.5) {
  const len = _d.copy(b).sub(a).length(),
    u = m.material.uniforms;
  m.visible = len > 1 && w > 0.5 && k > 0.01;
  if (!m.visible) return;
  m.position.copy(a).addScaledVector(_d, 0.5).sub(eye);
  m.quaternion.setFromUnitVectors(Y, _d.divideScalar(len));
  m.scale.set(w, len, w);
  u.uK.value = k;
  if (STRIKE_OLD) return;
  state.ray = state.t; // while one is lit the heat haze keeps still, or it would bend the beam (post.js)
  u.uLen.value = len / w;
  u.uT.value = t % 60;
  u.uThin.value = thin;
}
