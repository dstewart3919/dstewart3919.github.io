/* The sky and the haze from a table (v118), after Unreal Engine's Sky Atmosphere (S. Hillaire, 2020): what the air
   sends to the eye changes slowly from one direction to the next, so it is added up for a few thousand directions and
   distances, and every pixel looks its own up, where before every pixel added it up for itself.

   The table is laid out round the eye, not round the picture: across, how far round from the sun a ray points (one
   side only: the other is its mirror image); up, how far above or below the horizon, finest at the horizon, the two
   halves kept apart so that the horizon stays a sharp line; and SLICES of distance, for what stands in the air. So
   turning the head changes nothing in it, and it is made again only when the eye has risen or sunk, or the sun has
   moved.
   Kept are means per kilometre, not sums: they hardly change over the first kilometres, so near things stay exact.
     sS   light scattered once by gas and over and over by both sM scattered once by mist (its glare round the sun is
          put in per pixel, so it stays sharp) oZ how much gas, mist and ozone lies between

   Where this does not hold every pixel still adds it up itself: in a shadow that crosses the air (an eclipse), where a
   hit has thrown the air up, in a pit below the lowest ground, and from far away, where a world is small in the
   picture.
   localStorage space-engine-haze = steps: always so, as up to v117. */
import * as THREE from 'three';
import { HAZE_STEPS } from '../engine/settings.js';
import { R, ATMO_TOP } from '../engine/world.js';

const ROUND = 40, // directions round, half a turn
  UP = 44, // above the horizon
  DOWN = 28, // and below it
  SLICES = 14,
  FAR = 3000, // km up: from here the pixels are fewer than the table's
  K = 256; // keeps small numbers clear of the end of what a half float can hold

export const U = {
  uSky: { value: new THREE.Vector4() }, // how far the horizon lies below level (radians); r² less the ground's; the air's top² less r²; on
  uSkyA: { value: new THREE.Vector2(1, 1) }, // the widest angle above and below the horizon
  tSkyA: { value: null },
  tSkyB: { value: null },
  tSkyC: { value: null },
};

/** looking a ray up. t1: where it ends */
export const GLSL = `
uniform vec4 uSky;
uniform vec2 uSkyA;
uniform sampler2D tSkyA, tSkyB, tSkyC;
// where a ray meets the air and where it leaves it or meets the ground. b: how fast it climbs, times r
vec2 skySpan(float b, bool under){
  float q=sqrt(max(b*b+uSky.z,0.0)), from=uSky.z<0.0 ? max(-b-q,0.0) : 0.0;
  return vec2(from,under ? uSky.y/max(-b+sqrt(max(b*b-uSky.y,0.0)),1e-6) : -b+q);
}
void skyAt(vec3 rd, float mu, float t1, out vec3 sS, out vec3 sM, out vec3 oZ){
  float r=length(uEye);
  vec3 up=uEye/r;
  float e=dot(rd,up), a=asin(clamp(e,-1.0,1.0))+uSky.x;
  bool under=a<0.0;
  vec2 sp=skySpan(e*r,under);
  float L=max(t1-sp.x,0.0);
  vec3 h=rd-up*e, s=uSun-up*dot(uSun,up);
  float cr=acos(clamp(dot(h,s)/max(length(h)*length(s),1e-6),-1.0,1.0))/3.14159265;
  float y=under ? 0.5+${DOWN - 1}.0*sqrt(clamp(-a/uSkyA.y,0.0,1.0)) : ${DOWN}.5+${UP - 1}.0*sqrt(clamp(a/uSkyA.x,0.0,1.0));
  float z=${SLICES - 1}.0*sqrt(clamp(L/max(sp.y-sp.x,1e-6),0.0,1.0)), z0=min(floor(z),${SLICES - 2}.0), f=z-z0;
  const vec2 px=vec2(1.0/${ROUND * SLICES}.0,1.0/${UP + DOWN}.0);
  vec2 p=vec2(z0*${ROUND}.0+0.5+cr*${ROUND - 1}.0,y)*px, q=p+vec2(${ROUND}.0*px.x,0.0);
  vec4 A=mix(texture(tSkyA,p),texture(tSkyA,q),f), B=mix(texture(tSkyB,p),texture(tSkyB,q),f);
  float o=uOz>0.0 ? mix(texture(tSkyC,p).r,texture(tSkyC,q).r,f) : 0.0;
  sS=A.rgb*L*${(1 / K).toFixed(8)};
  sM=B.rgb*L*${(1 / K).toFixed(8)};
  oZ=vec3(A.a,B.a,o)*L;
}`;

/** making it. air: what the sum needs (post_shaders.js) */
export const table = air => `
precision highp float;
layout(location=0) out vec4 o0;
layout(location=1) out vec4 o1;
layout(location=2) out vec4 o2;
uniform vec3 uEye, uSun, uBR, uBM, uMs;
uniform vec2 uHs;
uniform float uBase, uOz;
${air}
${GLSL}
void main(){
  vec2 g=gl_FragCoord.xy-0.5;
  float slice=floor(g.x/${ROUND}.0), cr=(g.x-slice*${ROUND}.0)/${ROUND - 1}.0*3.14159265;
  bool under=g.y<${DOWN - 1}.5;
  float k=under ? g.y/${DOWN - 1}.0 : (g.y-${DOWN}.0)/${UP - 1}.0, a=k*k*(under ? -uSkyA.y : uSkyA.x), e=a-uSky.x;
  float r=length(uEye);
  vec3 up=uEye/r, s=uSun-up*dot(uSun,up);
  if(dot(s,s)<1e-10) s=abs(up.x)<0.7 ? cross(up,vec3(1.0,0.0,0.0)) : cross(up,vec3(0.0,1.0,0.0));
  s=normalize(s);
  vec3 rd=(s*cos(cr)+cross(up,s)*sin(cr))*cos(e)+up*sin(e);
  vec2 sp=skySpan(sin(e)*r,under);
  float z=max(slice/${SLICES - 1}.0,0.02), L=max((sp.y-sp.x)*z*z,1e-4), mu=dot(rd,uSun);
  vec3 sR, sM, sS, oZ;
  airWay(rd,sp.x,sp.x+L,uHs.x,uHs.y,1.0,RA,sR,sM,sS,oZ);
  float q=${K}.0/L;
  o0=vec4((sS*uMs*0.42+sR*uBR*0.0596831*(1.0+mu*mu))*q,oZ.x/L);
  o1=vec4(sM*uBM*q,oZ.y/L);
  o2=vec4(oZ.z/L,0.0,0.0,1.0);
}`;

/** can the shadow of another body lie across the air just now (light.js) */
function shaded(A) {
  const o = A.uOcc.value,
    s = A.uSun.value,
    d = Math.hypot(o.x, o.y, o.z);
  if (!(o.w > 0)) return false;
  if (d < R * 2.5) return true;
  return Math.acos(Math.max(-1, Math.min(1, (o.x * s.x + o.y * s.y + o.z * s.z) / d))) < 0.101 + Math.asin((R * 1.3) / d);
}

let rt = null;
const had = new Float64Array(24);
export const stats = { made: 0, on: false };

/** before the air is drawn. A: the air's uniforms, all set for this frame. draw(target): runs the table's shader */
export function make(A, draw) {
  const E = A.uEye.value,
    r = E.length(),
    b = R + A.uBase.value,
    s = U.uSky.value,
    on = !HAZE_STEPS && r > b + 0.05 && r < R + FAR && !(A.uWmax.value > 1) && !shaded(A);
  stats.on = on;
  s.w = on ? 1 : 0;
  if (!on) return;
  const top = R + ATMO_TOP,
    dip = Math.acos(b / r);
  s.set(dip, (r - b) * (r + b), (top - r) * (top + r), 1);
  U.uSkyA.value.set(r > top ? dip - Math.acos(top / r) : Math.PI / 2 + dip, Math.PI / 2 - dip);
  // what it depends on: the height, the sun's height, and this world's air
  const S = A.uSun.value,
    now = [r - R, (S.x * E.x + S.y * E.y + S.z * E.z) / r];
  for (const k of ['uBR', 'uBM', 'uMs', 'uLit']) now.push(A[k].value.x, A[k].value.y, A[k].value.z);
  now.push(A.uHs.value.x, A.uHs.value.y, A.uBase.value, A.uOz.value);
  let same = !!rt;
  for (let i = 0; i < now.length && same; i++) {
    const d = Math.abs(now[i] - had[i]);
    same = i === 0 ? d < 0.0004 * (0.05 + Math.abs(now[0])) : i === 1 ? d < 2e-5 : d < 1e-9;
  }
  if (same) return;
  for (let i = 0; i < now.length; i++) had[i] = now[i];
  if (!rt) {
    rt = new THREE.WebGLRenderTarget(ROUND * SLICES, UP + DOWN, {
      count: 3,
      type: THREE.HalfFloatType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: false,
    });
    [U.tSkyA.value, U.tSkyB.value, U.tSkyC.value] = rt.textures;
  }
  stats.made++;
  const keep = [U.tSkyA.value, U.tSkyB.value, U.tSkyC.value];
  U.tSkyA.value = U.tSkyB.value = U.tSkyC.value = null; // it cannot be read while it is drawn
  draw(rt);
  [U.tSkyA.value, U.tSkyB.value, U.tSkyC.value] = keep;
}
