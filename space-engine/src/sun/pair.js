/* Two stars collide. You throw a second star at the one you are looking at: it swings in on a curve, the two circle
   each other faster and faster, pull each other out of shape and drag streams of gas round behind them, touch, and run
   together into one flattened, spinning body. That tears itself apart: two jets out of the poles, and a ring of
   glowing gold that sweeps out through the planets (nebula.js draws it, as a volume). There is nothing left in the
   middle. After that it is as if the sun had died: dark, and cold.
   The stars are not models. It is the sun's own surface (sun.js), with the ball swapped for a shape made of two
   stretched balls that melt into each other, found by stepping along every line of sight. So the star you were looking
   at looks the same as it did, to the pixel, until the other one starts to pull at it. Lengths in here are in star
   radii. */
import * as THREE from 'three';
import { R, V3, clamp, sstep, rand, state as game, LATE, GLOW, LOG_PARS_V, LOG_V, LOG_PARS_F, LOG_F, V4 } from '../engine/world.js';
import * as Sun from './sun.js';

export const Pair = { on: false, t: 0, D: 9, axis: new V3(0, 0, 1), events: { touch() {} } };

const COME = 4.2,
  ROUND = 7.6,
  MERGE = 2.9,
  NEAR = 3.1,
  TOUCH = 1.52,
  SMALL = 0.8;

const X = new V3(),
  Y = new V3(),
  u = new V3(),
  _a = new V3(),
  _b = new V3(),
  _m = new THREE.Matrix4();

const P = {
  uP1: { value: new THREE.Vector4(0, 0, 0, 1) },
  uP2: { value: new THREE.Vector4(9, 0, 0, SMALL) },
  uAx: { value: Pair.axis },
  uLn: { value: u },
  uSh: { value: new THREE.Vector4(0.1, 0, 0, 0) },
  uSp: { value: V4() },
  uTwo: { value: new V3(0.74, 0.87, 1.12) },
  uTone: { value: 0.85 },
}; // uSh: how softly they join, stretch, flatness, roughness. uSp: spin of each, heat of the join, how white it all is

const HIT = `uniform vec4 uP1, uP2, uSh, uSp; uniform vec3 uAx, uLn, uTwo; uniform float uTone;
vec3 bend(vec3 v){ return v-uLn*dot(v,uLn)*(uSh.y/(1.0+uSh.y))+uAx*dot(v,uAx)*uSh.z; }
vec2 two(vec3 p){ return vec2(length(bend(p-uP1.xyz))-uP1.w,length(bend(p-uP2.xyz))-uP2.w); }
float body(vec3 p){
  vec2 d=two(p);
  float h=max(uSh.x-abs(d.x-d.y),0.0)/uSh.x, s=min(d.x,d.y)-h*h*uSh.x*0.25;
  if(uSh.w>0.0) s+=uSh.w*(sin(p.x*5.0+sin(p.y*4.0+uT*2.0)*1.5)*sin(p.y*5.3+uT)*sin(p.z*5.7+p.x*2.0))*0.5;
  return s;
}
vec3 turn(vec3 v, float a){ float c=cos(a), s=sin(a); return v*c+cross(uAx,v)*s+uAx*dot(uAx,v)*(1.0-c); }
bool ball(vec3 o, vec3 d, vec4 s, inout vec2 r){ vec3 q=o-s.xyz; float b=dot(q,d), w=s.w*(1.35+uSh.y)+0.25, h=b*b-dot(q,q)+w*w; if(h<0.0) return false; h=sqrt(h); if(-b+h<0.0) return false; r=vec2(min(r.x,max(-b-h,0.0)),max(r.y,-b+h)); return true; }\n`;

let ball = null,
  disc = null,
  jets = null,
  glows = null,
  th = 0,
  spin = [0, 0],
  touched = false;

function build(g) {
  if (ball) return;
  const mat = Sun.surfaceLike(
    P,
    HIT,
    `
vec3 rd=normalize(vD), O=uO/RM;
vec2 rg=vec2(1e9,-1.0);
bool h1=ball(O,rd,uP1,rg), h2=ball(O,rd,uP2,rg);
if(!h1 && !h2) discard;
float t=rg.x, sd=1.0;
rg.y=min(rg.y,400.0);
t=min(t,400.0);
for(int i=0;i<56;i++){
  sd=body(O+rd*t);
  t=min(t+(sd<0.0004+t*uPx*0.3 ? 0.0 : sd*0.86),rg.y);
}
if(sd>0.03 || t>=rg.y) discard;
  vec3 Pw=O+rd*t;
  float ee=max(0.003,t*uPx);
  vec3 n=vec3(0.0);
  for(int i=0;i<4;i++){
    vec3 k=i==0 ? vec3(1.0,-1.0,-1.0) : i==1 ? vec3(-1.0,-1.0,1.0) : i==2 ? vec3(-1.0,1.0,-1.0) : vec3(1.0);
    n+=k*body(Pw+k*ee);
  }
  n=normalize(n);
  vec2 dd=two(Pw);
  float sway=0.10*sin(Pw.x*9.0+sin(Pw.z*7.0)*2.0)*sin(Pw.y*8.0+Pw.z*5.0), wd=0.10+0.45*uSh.z, who=smoothstep(-wd,wd,dd.x-dd.y+sway*(uSh.x+uSh.z*3.0)), join=1.0-smoothstep(0.0,uSh.x*0.75,abs(dd.x-dd.y)+sway*0.3);
  if(min(uP1.w,uP2.w)<0.45) who=0.0;
  vec3 p=who>0.5 ? turn(Pw-uP2.xyz,-uSp.y) : turn(Pw-uP1.xyz,-uSp.x);
  p=normalize(p)*RM;
  t*=RM;
  vec3 w=wts(p/RM);
  float mu=max(dot(n,-rd),0.0), pale=mix(uPale,uTone,who);
  vec3 tint=mix(uStar,uTwo,who);`,
    `
{
  float hot=join*uSp.z;
  heat=mix(heat,0.85+0.75*B.g,hot*0.9);
  open=max(open,smoothstep(0.35,1.0,hot)*0.8);
  open=max(open,uSp.w*smoothstep(0.62-0.5*uSp.w,0.80-0.4*uSp.w,A.b*0.5+B.g*0.5)*0.9);
  tint*=mix(vec3(1.0),vec3(0.30+0.72*heat*heat),max(who*uTone,open*0.7));
}`,
  );
  ball = new THREE.Mesh(new THREE.SphereGeometry(14, 32, 24), mat);
  ball.onBeforeRender = (r, s, cam) => Sun.setView(cam);
  ball.renderOrder = -1;
  ball.frustumCulled = false;
  ball.visible = false;
  Sun.group.add(ball);
  const late = (geo, uni, vs, fs) => {
    const m = new THREE.Mesh(
      geo,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        depthTest: false,
        side: THREE.DoubleSide,
        ...GLOW,
        uniforms: { ...LATE.U, uK: { value: 0 }, uT: { value: 0 }, tS: Sun.skin, ...uni },
        vertexShader: LOG_PARS_V + vs,
        fragmentShader:
          LOG_PARS_F +
          `uniform highp sampler2D tSceneD; uniform sampler2D tS; uniform vec3 uSceneP; uniform float uK, uT; varying vec2 q; void main(){ ` +
          LOG_F +
          ` if(uSceneP.z<0.5 || gl_FragDepth*0.9995>texture2D(tSceneD,gl_FragCoord.xy*uSceneP.xy).r) discard; ` +
          fs +
          ` }`,
      }),
    );
    m.frustumCulled = false;
    m.visible = false;
    m.layers.set(LATE.LAYER);
    g.add(m);
    return m;
  };
  const flat =
    `varying vec2 q; void main(){ q=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); ` + LOG_V + `}`;
  /* the gas they drag behind them: two trailing arms in the plane they circle in */
  disc = late(
    new THREE.PlaneGeometry(14, 14),
    { uTh: { value: 0 }, uIn: { value: 1 }, uOut: { value: 2 } },
    flat,
    `
float r=length(q);
if(r>uOut || r<uIn*0.3) discard;
float a=atan(q.y,q.x), l=log(r), w=a-uTh+l*2.3;
vec2 st=vec2(w/6.2831853*2.0,l*0.55-uT*0.03);
vec2 gx=dFdx(q), gy=dFdy(q);
float px=max(length(gx),length(gy))/max(r,0.2);
vec4 n1=textureLod(tS,st,log2(1.0+px*300.0)), n2=textureLod(tS,st*vec2(3.0,2.3)+0.37,log2(1.0+px*900.0));
float c=0.5+0.5*cos(2.0*w), arm=pow(c,4.0)*0.9+0.10*c, f=smoothstep(uIn*0.45,uIn*1.25,r)*(1.0-smoothstep(uOut*0.45,uOut,r));
float d=arm*f*(0.25+1.5*n1.g*n1.b+0.9*pow(n2.g,3.0));
vec3 c1=mix(vec3(0.95,0.22,0.03),vec3(1.25,0.70,0.22),smoothstep(0.05,0.6,d));
c1=mix(c1,vec3(1.3,1.12,0.80),smoothstep(0.6,1.3,d));
gl_FragColor=vec4(c1*d*uK,1.0);`,
  );
  disc.material.fragmentShader = `uniform float uTh, uIn, uOut;\n` + disc.material.fragmentShader;
  disc.renderOrder = 6;
  jets = late(
    new THREE.PlaneGeometry(2, 2, 1, 1),
    {},
    `varying vec2 q; void main(){ q=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); ` + LOG_V + `}`,
    `
float y=abs(q.y), x=abs(q.x)/(0.10+0.62*pow(y,0.8));
if(x>1.0) discard;
float n=texture2D(tS,vec2(q.x*0.6+0.3,y*0.45-uT*0.55)).g, m=texture2D(tS,vec2(q.x*1.7,y*0.9-uT*0.9)).b;
float core=exp(-x*x*22.0), k=(core*1.3+exp(-x*x*3.0)*(0.15+0.9*n*m))*(1.0-smoothstep(0.35,1.0,y))*(1.0-smoothstep(0.6,1.0,x))*smoothstep(0.0,0.05,y);
gl_FragColor=vec4(mix(vec3(0.22,0.42,1.25),vec3(0.95,1.08,1.35),core)*k*uK,1.0);`,
  );
  jets.renderOrder = 9;
  glows = [0, 1].map(i => {
    const m = late(
      new THREE.PlaneGeometry(2, 2),
      { uCol: { value: new V3(1, 0.55, 0.2) } },
      flat,
      `float r=length(q); if(r>1.0) discard; gl_FragColor=vec4(uCol*(exp(-r*5.2)*1.1+0.10*exp(-r*2.0))*(1.0-smoothstep(0.6,1.0,r))*uK,1.0);`,
    );
    m.material.fragmentShader = `uniform vec3 uCol;\n` + m.material.fragmentShader;
    m.renderOrder = 5;
    void i;
    return m;
  });
}

/** set off for it. view: from the star to the eye. hot: the star there is a blue one, so the other is orange */
export function start(g, view, hot) {
  build(g);
  const v = view.clone().normalize();
  Pair.axis.set(0, 0, 0.8).addScaledVector(v, 0.62).normalize();
  X.copy(v).cross(Pair.axis).normalize();
  Y.crossVectors(Pair.axis, X);
  Pair.on = true;
  Pair.t = 0;
  Pair.D = 11;
  th = -0.35;
  spin = [0, 0];
  touched = false;
  P.uTwo.value.set(...(hot ? [1.05, 0.62, 0.34] : [0.74, 0.87, 1.12]));
  P.uTone.value = hot ? 0 : 0.85;
  glows[1].material.uniforms.uCol.value.set(...(hot ? [1, 0.5, 0.18] : [0.42, 0.62, 1.15]));
  ball.visible = disc.visible = jets.visible = true;
  for (const m of glows) m.visible = true;
  Sun.duo.on = true;
  Sun.duo.fade = 1;
  Sun.duo.near = Sun.near;
  place(0);
}

/** so that nothing has to be built when it is thrown */
export function warm(g) {
  build(g);
  return [ball, disc, jets, glows[0]];
}

export const LENGTH = COME + ROUND + MERGE;

function place(dt) {
  const t = Pair.t,
    S = P.uSh.value,
    a = clamp(t / COME, 0, 1),
    b = clamp((t - COME) / ROUND, 0, 1),
    c = clamp((t - COME - ROUND) / MERGE, 0, 1);
  const D = (Pair.D =
      c > 0
        ? TOUCH * (1 - sstep(0, 0.72, c))
        : b > 0
          ? Math.pow(NEAR ** 4 - (NEAR ** 4 - TOUCH ** 4) * Math.pow(b, 0.92), 0.25)
          : NEAR + 8.4 * Math.pow(1 - a, 1.7)),
    w = Math.min(7.2, 1.02 * Math.pow(NEAR / Math.max(D, 0.5), 1.5));
  th += w * dt;
  u.copy(X).multiplyScalar(Math.cos(th)).addScaledVector(Y, Math.sin(th));
  const e = 0.36 * sstep(8.6, 3.6, D),
    last = sstep(0.8, 1, c),
    fat = 1 + 0.2 * sstep(0, 0.6, c) - 0.45 * last;
  P.uP1.value.set(-u.x * D * e, -u.y * D * e, -u.z * D * e, fat);
  P.uP2.value.set(u.x * D * (1 - e), u.y * D * (1 - e), u.z * D * (1 - e), SMALL * (1 + 0.15 * sstep(0, 0.6, c)) * (1 - 0.45 * last));
  const tide = Math.min(0.42, 0.4 * (1.75 / Math.max(D, 0.4)) ** 3) * sstep(6, 3, D);
  S.set(
    0.1 + 0.62 * sstep(2.6, 1.6, D),
    tide * (1 - 0.35 * sstep(0.5, 1, c)),
    0.85 * sstep(0.1, 0.8, c) + 0.06 * sstep(3, 1.6, D),
    0.02 * sstep(2.2, 1.5, D) + 0.03 * sstep(0.1, 0.7, c),
  );
  spin[0] += dt * w * sstep(4, 2, D) * 0.75;
  spin[1] += dt * w * 0.8;
  const J = P.uSp.value;
  J.set(spin[0] % 6.2831853, spin[1] % 6.2831853, sstep(2.15, 1.6, D), sstep(0.12, 0.95, c));
  if (!touched && D < 1.75) {
    touched = true;
    Pair.events.touch();
    game.shake = Math.max(game.shake, 0.8);
  }
  game.shake = Math.max(game.shake, 0.04 + 0.22 * sstep(3, 1.5, D) + 0.35 * sstep(0.2, 1, c));
  Sun.duo.fade = 1 - sstep(10.4, 8.6, D);
}

export function step(dt) {
  Pair.t += dt;
  place(dt);
  return Pair.t >= LENGTH;
}

/** the thin things, once the camera has moved. s: size of the star, in the group's units. g: seconds since the end, or
    -1 */
export function draw(eyeAt, camQ, s0, g, reach, a, b) {
  // a, b: far things are drawn nearer and smaller, as the sun itself is (worlds.js: sunView)
  const s = s0 * b;
  if (!ball || !(ball.visible || jets.visible)) return;
  const c = clamp((Pair.t - COME - ROUND) / MERGE, 0, 1),
    over = g >= 0,
    D = Pair.D;
  if (disc.visible) {
    const q = disc.material.uniforms;
    disc.position.copy(eyeAt).multiplyScalar(-a);
    disc.quaternion.setFromRotationMatrix(_m.makeBasis(X, Y, Pair.axis));
    disc.scale.setScalar(s);
    q.uTh.value = th % 6.2831853;
    q.uT.value = game.t % 500;
    q.uIn.value = Math.max(0.75, D * 0.62);
    q.uOut.value = 1.6 + 5.2 * sstep(3.6, 1.5, D) * (0.6 + 0.4 * c);
    q.uK.value = over ? Math.max(0, 1 - g / 1.2) : 0.95 * sstep(4.2, 2.3, D);
    if (over && g > 1.2) disc.visible = false;
  }
  glows.forEach((m, i) => {
    const p = i ? P.uP2.value : P.uP1.value;
    if (!m.visible) return;
    m.position.set(p.x, p.y, p.z).multiplyScalar(s).addScaledVector(eyeAt, -a);
    m.position.multiplyScalar(1 + (1.5 * s * p.w) / Math.max(m.position.length(), s));
    m.quaternion.copy(camQ);
    m.scale.setScalar(s * p.w * 3.4);
    m.material.uniforms.uK.value =
      (over ? Math.max(0, 1 - g / 0.8) : 1) * (1 + 1.1 * sstep(0.3, 1, c)) * (i ? 0.62 : 0.72 * sstep(0, 1, 1 - Sun.duo.fade));
    if (over && g > 0.8) m.visible = false;
  });
  {
    const k = over ? Math.exp(-g / 2.6) * (1 - sstep(7, 9, g)) : sstep(0.62, 1, c) * 0.8,
      len = over ? Math.max(5, reach * 1.25) : 1 + 4 * sstep(0.62, 1, c);
    jets.visible = over ? g < 9 : true;
    jets.material.uniforms.uK.value = k;
    jets.material.uniforms.uT.value = game.t % 100;
    _a.copy(eyeAt).normalize();
    _b.crossVectors(Pair.axis, _a).normalize();
    jets.position.copy(eyeAt).multiplyScalar(-a);
    jets.quaternion.setFromRotationMatrix(_m.makeBasis(_b, Pair.axis, _a.crossVectors(_b, Pair.axis)));
    jets.scale.set(s * len * 0.34, s * len, 1);
    if (k < 0.002) jets.visible = false;
  }
  void rand;
  void R;
}

/** it has burst: the bodies are gone */
export function burst() {
  Pair.on = false;
  ball.visible = false;
  Sun.duo.on = false;
}

export function clear() {
  Pair.on = false;
  Sun.duo.on = false;
  Sun.duo.fade = 1;
  for (const m of ball ? [ball, disc, jets, ...glows] : []) m.visible = false;
}
