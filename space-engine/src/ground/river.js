/* The water of the rivers, from near by: a ribbon along each true course (rivers.js makes it, in the worker), laid in
   the valley that the terrain generator has cut for it. It flows: ripples and streaks run downstream, faster in the
   middle and where the river falls steeply, with white water there; still water by the banks, and the bottom showing
   at the edges. After the River Systems app: its current across the breadth, its two waves of ripples that take turns. */
import * as THREE from 'three';
import { R, V3, LOG_PARS_V, LOG_V, LOG_PARS_F, LOG_F } from '../engine/world.js';
import { HEIGHT_EXAG } from '../engine/num.js';
import { RELIEF_OLD, LAND_OLD } from '../engine/settings.js';
import { NOISE_GLSL } from '../engine/noise.js';
import { LIGHT_GLSL } from '../engine/light.js';

const FAR = 62; // km: the farthest that is made

const VERT =
  LOG_PARS_V +
  `attribute vec4 riv; attribute float show; varying vec4 vR; varying float vS, vD; varying vec3 vP, vDir;
void main(){
  vR=riv;
  vS=show;
  vP=position;
  vec4 mv=modelViewMatrix*vec4(position,1.0);
  vD=length(mv.xyz);
  vDir=(modelMatrix*vec4(position,1.0)).xyz-cameraPosition;
  gl_Position=projectionMatrix*mv;` +
  LOG_V +
  `
#ifdef USE_LOGDEPTHBUF
  vFragDepth*=1.0-0.0025*smoothstep(2.0,20.0,vD); // far off the ground's mesh is too coarse to have the river's bed
#endif
}`;

const FRAG =
  LOG_PARS_F +
  `varying vec4 vR; varying float vS, vD; varying vec3 vP, vDir;
uniform sampler2D tLace;
uniform vec3 uMid, uSun, uMoon, uJp, uJf;
uniform float uTime, uK, uJs; // uJ: a ship low over it: where, heading, how hard it presses
${LIGHT_GLSL}
${NOISE_GLSL}
vec3 skyOf(vec3 r, float sunH, float sunward){
  float y=clamp(r.y,0.0,1.0);
  vec3 low=mix(vec3(0.95,0.50,0.28),vec3(0.60,0.73,0.88),smoothstep(0.0,0.35,sunH)), high=mix(vec3(0.10,0.15,0.32),vec3(0.13,0.30,0.62),smoothstep(-0.05,0.35,sunH));
  return mix(low,high,1.0-pow(1.0-y,3.2))+mix(vec3(0.9,0.40,0.15),vec3(0.35,0.36,0.36),smoothstep(0.0,0.4,sunH))*pow(max(sunward,0.0),7.0)*0.55;
}
void main(){
  ${LOG_F}
  float u=vR.x, a=abs(u), half_=vR.z*1000.0, across=u*half_, along=vR.y*1000.0; // m
  float mid=max(1.0-a*a,0.0), wild=smoothstep(1.2,9.0,vR.w), v=(1.4+wild*7.0)*(0.25+0.85*mid);   // m/s, three times life as all is large
  vec3 up=normalize(vP+uMid), V=-normalize(vDir), T, S;
  { // along and across the river, on the ground
    vec3 px=dFdx(vP), py=dFdy(vP); float ax=dFdx(vR.y), ay=dFdy(vR.y), cx=dFdx(vR.x), cy=dFdy(vR.x);
    float dt=ax*cy-ay*cx; dt=abs(dt)<1e-12 ? 1e-12 : dt;
    T=normalize((px*cy-py*cx)/dt); T=normalize(T-up*dot(T,up)); S=cross(up,T);
  }
  // two waves of ripples carried along for a while, each fading out as the other comes
  float ph=uTime*0.11, f0=fract(ph), f1=fract(ph+0.5), w=abs(f0*2.0-1.0), near=1.0-smoothstep(1.0,5.0,vD), near2=1.0-smoothstep(6.0,26.0,vD);
  vec2 sl=vec2(0.0); float str=0.0;
  for(int i=0;i<2;i++){
    float f=i==0 ? f0 : f1, k=i==0 ? 1.0-w : w; if(k<0.02) continue;
    vec2 q=vec2(along-v*(f-0.5)*9.0,across)+float(i)*vec2(131.0,57.0);
    vec4 n1=vno4(vec3(q*vec2(0.020,0.034),uTime*0.05));
    sl+=(n1.xy-0.5)*k*0.16*near2;
    str+=n1.z*k;
    if(near>0.0){
      vec4 n2=vno4(vec3(q*vec2(0.075,0.12)+n1.zw*0.8,uTime*0.16));
      sl+=(n2.xy-0.5)*k*(0.20+0.25*wild)*near;
      str+=(n2.z-0.5)*0.4*k;
      if(vD<1.6){
        vec4 n3=vno4(vec3(q*vec2(0.27,0.40)+n2.zw*1.4,uTime*0.5));
        sl+=(n3.xy-0.5)*k*(0.26+0.3*wild)*(1.0-smoothstep(0.4,1.6,vD));
        str+=(n3.z-0.5)*0.3*k;
      }
    }
  }
  vec3 n=normalize(up+T*sl.x+S*sl.y);
  float sunH=dot(up,uSun), day=smoothstep(-0.12,0.22,sunH), mu=max(dot(n,V),0.02), deep=mid*(0.6+half_*0.016); // m
  vec3 sL=sunAt(vP+uMid,uSun), sunCol=mix(vec3(1.0,0.42,0.18),vec3(1.0,0.96,0.9),smoothstep(0.0,0.35,sunH))*sL, lit=sunCol*max(sunH,0.0)*1.6+vec3(0.13,0.17,0.24)*day;
  // big slow rivers carry silt, small ones in the hills are clear and green
  float silt=smoothstep(180.0,700.0,half_)*(1.0-0.6*smoothstep(0.62,0.85,abs(up.z))), clear=smoothstep(0.62,0.85,abs(up.z));
  vec3 body=mix(mix(vec3(0.016,0.046,0.034),vec3(0.010,0.045,0.058),clear),vec3(0.088,0.070,0.040),silt*0.8)*(0.85+0.3*str);
  vec3 col=body*lit;
  float fr=0.02+0.98*pow(1.0-mu,5.0); vec3 r=reflect(-V,n);
  vec3 sky=skyOf(vec3(0.0,abs(dot(r,up))+0.03,0.0),sunH,dot(r,uSun))*day;
  col=mix(col,sky*0.85,fr*mix(1.0,0.75,smoothstep(3.0,25.0,vD)));
  float rough=mix(0.045,0.13,1.0-near)+0.08*wild;
  vec3 H=normalize(uSun+V);
  float nh=max(dot(n,H),0.0), g=rough*rough, dd=nh*nh*(g*g-1.0)+1.0;
  col+=sunCol*min(g*g/(3.1416*dd*dd)*0.25*fr*4.0,14.0)*step(0.0,sunH)*smoothstep(0.0,0.1,sunH);
  // white water where it falls, streaks of it on the way
  float foam=wild*smoothstep(0.52-0.20*wild,0.80,str)*smoothstep(1.02,0.75,a)+0.35*smoothstep(0.80,1.0,a)*wild*smoothstep(0.4,0.7,str);
  if(uJs>0.01){
    vec3 d=vP-uJp; float b=-dot(d,uJf)*1000.0, c=abs(dot(d,cross(up,uJf)))*1000.0, w=26.0+max(b,0.0)*0.16, z=(c-w)/(9.0+max(b,0.0)*0.05);
    if(b>-30.0 && b<700.0) foam=max(foam,uJs*smoothstep(-30.0,10.0,b)*exp(-max(b,0.0)/260.0)*(exp(-z*z)*1.5+0.8*step(c,w)*smoothstep(0.35,0.62,str)));
  }
  if(foam>0.01){ // in lace, as on the sea (surf.js bakes it)
    vec2 fq=vec2(along-uTime*v*0.5,across);
    float d=min(foam,1.0)*1.15, pat=mix(texture2D(tLace,fq*0.021+str*0.05).r*0.5+texture2D(tLace,fq*0.067).r*0.35+texture2D(tLace,fq*0.0043).b*0.35,0.55,smoothstep(1.5,7.0,vD));
    foam=smoothstep(1.02-d,1.28-d+0.2*d,pat+0.10)*smoothstep(0.0,0.10,d);
    col=mix(col,vec3(0.76,0.79,0.80)*(lit*0.72),foam*0.93);
  }
  col+=(1.0-day)*(vec3(0.0010,0.0016,0.0026)+vec3(0.62,0.76,1.0)*pow(max(dot(n,normalize(uMoon+V)),0.0),80.0)*0.05*step(0.0,dot(up,uMoon)));
  float al=(1.0-exp(-deep*1.5/mu))*smoothstep(1.10,0.92,a);
  al=max(al,foam*0.8)*vS*uK*(1.0-smoothstep(${(FAR * 0.55).toFixed(1)},${(FAR * 0.95).toFixed(1)},vD));
  if(al<0.004) discard;
  gl_FragColor=vec4(col,al); }`;

/** B: the world. GU: its ground's uniforms */
export function makeRiver(B) {
  if (B.name !== 'earth' || RELIEF_OLD || LAND_OLD || !B.Surf) return null;
  const g = B.ground,
    GU = g.U,
    { Jobs } = g;
  const v = value => ({ value }),
    U = {
      uMid: v(new V3()),
      uSun: GU.uSun,
      uMoon: GU.uMoon,
      uTime: GU.uTime,
      tLace: B.Surf.U.tLace,
      uK: v(0),
      uJp: v(new V3()),
      uJf: v(new V3(1, 0, 0)),
      uJs: v(0),
      uLit: GU.uLit,
      uRed: GU.uRed,
      uOcc: GU.uOcc,
      tNz: GU.tNz,
    },
    material = new THREE.ShaderMaterial({
      uniforms: U,
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.CustomBlending,
      blendSrc: THREE.SrcAlphaFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.ZeroFactor,
      blendDstAlpha: THREE.OneFactor,
    }),
    mesh = new THREE.Mesh(new THREE.BufferGeometry(), material),
    mid = new V3(),
    dir = new V3();
  mesh.renderOrder = -6;
  mesh.frustumCulled = false;
  mesh.matrixAutoUpdate = false;
  mesh.visible = false;
  g.group.add(mesh);
  let asked = false,
    any = false,
    at = null;
  const take = p => {
    asked = false;
    at = dir.clone();
    const geo = new THREE.BufferGeometry();
    any = !!p;
    if (p) {
      geo.setAttribute('position', new THREE.BufferAttribute(p.pos, 3));
      geo.setAttribute('riv', new THREE.BufferAttribute(p.riv, 4));
      geo.setAttribute('show', new THREE.BufferAttribute(p.show, 1));
      geo.setIndex(new THREE.BufferAttribute(p.idx, 1));
    }
    mesh.geometry.dispose();
    mesh.geometry = geo;
    mid.copy(dir).multiplyScalar(R);
    U.uMid.value.copy(mid);
  };
  return {
    mesh,
    material,
    get any() {
      return any;
    },
    update() {
      const eye = B.eye,
        l = eye.length(),
        alt = l - R,
        // no water where the land it runs over is no longer what it was
        whole =
          B.state.phase === 'alive' &&
          !B.cut &&
          !B.Deform.melted &&
          !B.Deform.list.some(c => c.r > 0.4 && Math.acos(Math.min(1, (c.x * eye.x + c.y * eye.y + c.z * eye.z) / l)) * R < FAR + c.r * 3),
        k = whole && g.land.rivers.on ? 1 - THREE.MathUtils.smoothstep(alt, 14, 32) : 0;
      U.uK.value = k;
      U.uJs.value *= 0.97;
      mesh.visible = k > 0.001 && any;
      if (k <= 0) return;
      if (!asked && (!at || at.angleTo(eye) * R > 6)) {
        asked = true;
        dir.copy(eye).divideScalar(l);
        const order = { C: dir.toArray(), r: FAR };
        if (Jobs.on) Jobs.run('rivers', order, take, () => (asked = false));
        else take(g.rivers(order));
      }
      mesh.position.subVectors(mid, eye);
      mesh.updateMatrix();
      mesh.matrixWorldNeedsUpdate = true;
    },
    /** the height of the river's water over the round world here, km, or null if there is none */
    level(up) {
      if (!mesh.visible) return null;
      const r = g.land.rivers,
        q = r.near(up.x, up.y, up.z, Math.atan2(up.y, up.x), Math.asin(Math.min(1, Math.max(-1, up.z))));
      return q < r.at.half ? r.at.level * HEIGHT_EXAG : null;
    },
    /** a ship low over it */
    wake(up, f, str, speed) {
      U.uJp.value.copy(up).multiplyScalar(R).sub(mid);
      U.uJf.value.copy(f);
      U.uJs.value = Math.max(U.uJs.value, Math.min(1, str * (0.3 + speed * 4)));
    },
    debug: () => [any, U.uK.value, mesh.geometry.index ? mesh.geometry.index.count : 0],
  };
}
