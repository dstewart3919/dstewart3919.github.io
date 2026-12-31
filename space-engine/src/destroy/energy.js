/* What energy weapons do besides the damage (v90): lightning, sparks, and the bright places where they strike. One set
   for each world, three draws in all, whatever is going on:
     lines    every stroke of light that has two ends: lightning with its forks, the trail behind a missile, a shot
              from a ship. Asked for anew each step (line), or left to run by itself (bolt, crawl)
     sparks   thrown up from where something strikes; they fly in curves, fall back and cool. Worked out in the vertex
              shader from where, when and how fast each one started
     flares   pictures that always face you: 0 the ragged star where a beam bites, 1 a ball of plasma, 2 things falling
              in on themselves (antimatter), 3 a small hot star, 4 a cloud of frost
   They cover what is behind them instead of only adding light, so they look the same over cloud, sea and space. Each
   one fades out as it nears the camera, so none of them can ever fill the screen with light.
   localStorage space-engine-strike = old: none of this, and the plain beams of up to v89. */
import * as THREE from 'three';
import { STRIKE_OLD } from '../engine/settings.js';
import { MOBILE, V3, rand, LATE, LOG_PARS_V, LOG_V, LOG_PARS_F, LOG_F } from '../engine/world.js';
import { noiseTex } from './billow.js';

const NL = MOBILE ? 460 : 900, // lines
  NS = MOBILE ? 700 : 1500, // sparks
  NF = 28; // flares

/** drawn after the air, over what is behind it; the ground is looked up in the depth picture */
export const over = {
  userData: { late: true },
  transparent: true,
  depthWrite: false,
  blending: THREE.CustomBlending,
  blendEquation: THREE.AddEquation,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneMinusSrcAlphaFactor,
  blendSrcAlpha: THREE.ZeroFactor,
  blendDstAlpha: THREE.OneFactor,
};

export const HIDDEN = `if(uSceneP.z>0.5 && gl_FragDepth>texture2D(tSceneD,gl_FragCoord.xy*uSceneP.xy).r) discard;`;
const PARS = `uniform highp sampler2D tSceneD; uniform vec3 uSceneP;`;

const strip = n => {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.instanceCount = 0;
  g.at = {};
  for (const [name, k, len] of n) {
    const a = new THREE.InstancedBufferAttribute(new Float32Array(len * k), k).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute(name, a);
    g.at[name] = a;
  }
  return g;
};

const mesh = (g, m, order) => {
  const o = new THREE.Mesh(g, m);
  o.frustumCulled = false;
  o.renderOrder = order;
  o.visible = false;
  return o;
};

/** a stroke from a to b that faces you, w wide each end, never thinner than a pixel: then it is dimmer instead */
const STROKE = `
uniform float uPx;
varying vec4 vC;
varying vec3 vQ;
void stroke(vec3 a, vec3 b, float wa, float wb, float k, vec3 col){
  vec3 d=b-a;
  float S=length(modelViewMatrix[0].xyz);
  wa*=S;
  wb*=S;
  float L=max(length(d),1e-4), y=position.y, w=mix(wa,wb,y);
  vec3 u=d/L, m=mix(a,b,y);
  float z=max(-m.z,1e-4), thin=uPx*z*1.1, W=max(w,thin);
  vec3 s=cross(u,m);
  s/=max(length(s),1e-6);
  vC=vec4(col,k*min(1.0,w/thin)*(1.0-smoothstep(0.022,0.07,W/z))*step(m.z,-1e-3));
  vQ=vec3(position.x*W,mix(-W,L+W,y),0.0);
  gl_Position=projectionMatrix*vec4(m+s*position.x*W+u*(y*2.0-1.0)*W,1.0);
  vQ.z=W;
}`;

const lineMat = () =>
  new THREE.ShaderMaterial({
    ...over,
    side: THREE.DoubleSide,
    uniforms: { ...LATE.U, uPx: { value: 0.001 } },
    vertexShader:
      LOG_PARS_V +
      `attribute vec4 iA, iB, iC;
varying float vL;` +
      STROKE +
      `
void main(){
  vec3 a=(modelViewMatrix*vec4(iA.xyz,1.0)).xyz, b=(modelViewMatrix*vec4(iB.xyz,1.0)).xyz;
  vL=length(b-a);
  stroke(a,b,iA.w,iB.w,iC.w,iC.rgb);` +
      LOG_V +
      `}`,
    fragmentShader:
      LOG_PARS_F +
      PARS +
      `
varying vec4 vC;
varying vec3 vQ;
varying float vL;
void main(){ ` +
      LOG_F +
      HIDDEN +
      `
  float d=length(vec2(vQ.x,max(max(-vQ.y,vQ.y-vL),0.0)))/vQ.z, f=max(0.0,1.0-d);
  float core=smoothstep(0.66,0.90,f), glow=f*f*0.62, k=vC.a;
  vec3 c=vC.rgb*glow*1.5+mix(vC.rgb,vec3(1.0),0.72)*core*2.4;
  gl_FragColor=vec4(c*k,clamp((glow*0.7+core)*k,0.0,1.0));
}`,
  });

const sparkMat = () =>
  new THREE.ShaderMaterial({
    ...over,
    side: THREE.DoubleSide,
    uniforms: { ...LATE.U, uPx: { value: 0.001 }, uT: { value: 0 }, uEye: { value: new V3() } },
    // iP: from where, when. iV: how fast, how long it lives. iC: colour, size. iG: pull down, drag, 1 if it is hot and
    // cools to red
    vertexShader:
      LOG_PARS_V +
      `attribute vec4 iP, iV, iC;
attribute vec3 iG;
uniform float uT;
uniform vec3 uEye;` +
      STROKE +
      `
vec3 at(float t){
  return iP.xyz+iV.xyz*(1.0-exp(-iG.y*t))/iG.y-normalize(iP.xyz)*0.5*iG.x*t*t;
}
void main(){
  float t=uT-iP.w, h=t/iV.w;
  if(t<0.0 || h>=1.0){
    gl_Position=vec4(2.0,2.0,2.0,1.0);
    vC=vec4(0.0);
    vQ=vec3(0.0,0.0,1.0);
  }
  else {
    vec3 p=at(t), q=at(max(0.0,t-0.035-0.05*h));
    float fell=step(length(iP.xyz)-30.0,length(p)), heat=1.0-h;
    vec3 c=iG.z>0.5 ? mix(vec3(0.75,0.07,0.01),mix(iC.rgb,vec3(1.0,0.86,0.62),smoothstep(0.72,1.0,heat)),smoothstep(0.10,0.62,heat)) : iC.rgb;
    stroke((modelViewMatrix*vec4(q-uEye,1.0)).xyz,(modelViewMatrix*vec4(p-uEye,1.0)).xyz,iC.w*0.25,iC.w*(0.35+0.65*heat),fell*smoothstep(0.0,0.25,heat)*min(1.0,t*30.0),c);
  }` +
      LOG_V +
      `}`,
    fragmentShader:
      LOG_PARS_F +
      PARS +
      `
varying vec4 vC;
varying vec3 vQ;
void main(){ ` +
      LOG_F +
      HIDDEN +
      `
  float f=max(0.0,1.0-abs(vQ.x)/vQ.z), k=vC.a;
  gl_FragColor=vec4((vC.rgb*f*1.3+mix(vC.rgb,vec3(1.0),0.5)*f*f*f*1.6)*k,f*k*0.9);
}`,
  });

const flareMat = () =>
  new THREE.ShaderMaterial({
    ...over,
    side: THREE.DoubleSide,
    uniforms: { ...LATE.U, uT: { value: 0 }, tN: { value: noiseTex() } },
    // iA: where, how big. iC: colour, how strong. iT: which picture, how far along (0 to 1), its own number
    vertexShader:
      LOG_PARS_V +
      `attribute vec4 iA, iC;
attribute vec3 iT;
varying vec2 vP;
varying vec4 vC;
varying vec3 vT;
void main(){
  vec4 m=modelViewMatrix*vec4(iA.xyz,1.0);
  float z=max(-m.z,1e-3), W=iA.w*length(modelViewMatrix[0].xyz), near=clamp(1.0-0.45*W/z,0.3,1.0);
  vP=vec2(position.x,position.y*2.0-1.0);
  vC=vec4(iC.rgb,iC.a*(1.0-smoothstep(0.22,0.50,W/z))*step(m.z,-1e-3));
  vT=iT;
  gl_Position=projectionMatrix*vec4((m.xyz+vec3(vP*W,0.0))*near,1.0);` +
      LOG_V +
      `}`,
    fragmentShader:
      LOG_PARS_F +
      PARS +
      `
uniform float uT;
uniform sampler2D tN;
varying vec2 vP;
varying vec4 vC;
varying vec3 vT;
void main(){ ` +
      LOG_F +
      HIDDEN +
      `
  float r=length(vP), a=atan(vP.y,vP.x)/6.2831853, s=vT.z, h=vT.y, k=vC.a, al=0.0;
  if(r>1.0) discard;
  vec3 hue=vC.rgb, white=mix(hue,vec3(1.0),0.78), c=vec3(0.0);
  float rim=1.0-smoothstep(0.72,1.0,r);
  if(vT.x<0.5){
    // where a beam bites: tongues of hot gas shoot out all round, never the same length twice
    float n=texture2D(tN,vec2(a*3.0+s,r*0.30-uT*0.9+s)).r, n2=texture2D(tN,vec2(a*7.0-s,r*0.8-uT*2.1)).g;
    float len=0.20+0.95*pow(texture2D(tN,vec2(a*2.0+s*3.0,uT*0.55+s)).g,2.0);
    float body=exp(-r*r*34.0), tongue=(1.0-smoothstep(len*0.15,len,r))*smoothstep(0.30,0.72,n*0.6+n2*0.55+0.22*(1.0-r));
    float ray=pow(max(0.0,texture2D(tN,vec2(a*11.0+s,uT*0.8)).r-0.42)*2.2,3.0)*exp(-r*3.4);
    c=hue*(tongue*1.25+ray*1.1+0.35*exp(-r*r*7.0))+white*(body*2.6+tongue*n2*0.5*exp(-r*5.0));
    al=clamp(body*1.2+tongue*0.75+ray*0.4+0.18*exp(-r*r*7.0),0.0,1.0);
  } else if(vT.x<1.5){
    // a ball of plasma: threads that wind over its face, a bright limb, a skin that tears as it goes out
    float q=r/0.62, z=sqrt(max(0.0,1.0-q*q));
    vec2 w=vP/(0.62*(0.55+0.45*z));
    vec2 o=vec2(texture2D(tN,w*0.21+vec2(uT*0.11,s)).r,texture2D(tN,w*0.21+vec2(s,-uT*0.13)).g)-0.5;
    float v1=1.0-abs(texture2D(tN,w*0.30+o*0.9+vec2(s,uT*0.21)).r*2.0-1.0), v2=1.0-abs(texture2D(tN,w*0.62-o*1.3+vec2(-uT*0.27,s)).g*2.0-1.0);
    float th=pow(v1,13.0)*1.1+pow(v2,17.0)*0.7, inb=1.0-smoothstep(0.94,1.02,q), limb=pow(1.0-z,2.2)*inb;
    float eat=smoothstep(h*1.25-0.22,h*1.25,texture2D(tN,w*0.4+s).r*0.8+0.2*v1);
    float halo=exp(-max(0.0,q-0.9)*5.0)*(1.0-inb)*(0.45+0.5*texture2D(tN,vec2(a*4.0,uT*0.4-r)).r);
    c=(hue*(0.42*inb*(0.5+v1*v1)+1.15*limb+halo*0.9)+mix(hue,vec3(1.0),0.45)*th*inb*1.5)*mix(1.0,eat,inb);
    al=clamp((0.66*inb+th*inb*0.4+limb*0.5+halo*0.45)*mix(1.0,eat,inb),0.0,1.0);
  } else if(vT.x<2.5){
    // everything falls in: a black middle that shrinks, a thin fierce rim, and light drawn inwards along lines
    float R0=0.62*(1.0-h*h), n=texture2D(tN,vec2(a*4.0+s,uT*0.5)).r, e=r-R0*(0.93+0.14*n);
    float hole=1.0-smoothstep(-0.03,0.01,e), edge=exp(-e*e*(900.0+2600.0*h));
    float ln=pow(max(0.0,texture2D(tN,vec2(a*13.0+s,r*0.55+uT*1.7)).g-0.45)*2.0,2.5)*smoothstep(R0,R0+0.16,r)*rim;
    c=(white*edge*(1.4+2.2*h)+hue*(ln*1.9+0.5*exp(-max(e,0.0)*9.0)*(1.0-hole)));
    al=clamp(hole+edge+ln*0.6+0.25*exp(-max(e,0.0)*9.0),0.0,1.0);
  } else if(vT.x<3.5){
    // a small hot star, with a breath of flicker and four faint spikes
    float f=0.88+0.12*sin(uT*47.0+s*9.0), sp=exp(-abs(vP.x)*34.0-abs(vP.y)*4.0)+exp(-abs(vP.y)*34.0-abs(vP.x)*4.0);
    float body=exp(-r*r*90.0), hal=exp(-r*7.5);
    c=(white*body*3.0+hue*(hal*1.0+sp*0.55*rim))*f;
    al=clamp(body*1.4+hal*0.55+sp*0.25*rim,0.0,1.0);
  } else {
    // frost: cold breath rolling outwards, with crystals that catch the light
    float n=texture2D(tN,vP*0.42+vec2(s,uT*0.05)).r, n2=texture2D(tN,vP*0.95-normalize(vP+1e-4)*uT*0.22+s).g;
    float puff=smoothstep(0.30,0.85,n*0.65+n2*0.55+0.35*(1.0-r)-0.35*r)*rim*(1.0-h);
    float gl=pow(texture2D(tN,vP*3.1+s+floor(uT*9.0)*0.37).g,16.0)*30.0*puff;
    c=mix(hue,vec3(0.86,0.95,1.0),0.55)*puff*0.75+vec3(1.0)*min(gl,2.5);
    al=clamp(puff*0.62+gl*0.4,0.0,1.0);
  }
  gl_FragColor=vec4(c*k*rim,clamp(al*k*rim,0.0,1.0));
}`,
  });

const none = () => {};

/** when the old look is asked for: the same calls, and nothing comes of them */
const NOTHING = {
  meshes: [],
  line: none,
  bolt: none,
  crawl: none,
  trail: () => none,
  spark: none,
  flare: none,
  update: none,
  clear: none,
  live: () => [0, 0, 0],
};

/** always: also with the old look of the strike weapons (the ship's blasters never had one) */
export function makeEnergy(eye, always = false) {
  if (STRIKE_OLD && !always) return NOTHING;
  const L = strip([['iA', 4, NL], ['iB', 4, NL], ['iC', 4, NL]]), // prettier-ignore
    S = strip([['iP', 4, NS], ['iV', 4, NS], ['iC', 4, NS], ['iG', 3, NS]]), // prettier-ignore
    F = strip([['iA', 4, NF], ['iC', 4, NF], ['iT', 3, NF]]), // prettier-ignore
    lm = lineMat(),
    sm = sparkMat(),
    fm = flareMat();
  S.instanceCount = NS;
  S.at.iV.array.fill(1);
  S.at.iP.array.fill(-1e6);
  const lines = mesh(L, lm, 9),
    sparks = mesh(S, sm, 10),
    flares = mesh(F, fm, 11);
  let nl = 0,
    nf = 0,
    next = 0,
    fresh = false,
    until = 0,
    T = 0;
  const bolts = [],
    _d = new V3(),
    _p = new V3(),
    _q = new V3();
  const put = (a, i, x, y, z, w) => {
    const o = i * 4;
    a[o] = x;
    a[o + 1] = y;
    a[o + 2] = z;
    a[o + 3] = w;
  };

  /** one stroke for this step. a, b: km, in the world's own space. wa, wb: half how wide. col: each 0 to 1 */
  function line(a, b, wa, wb, col, k = 1) {
    if (nl >= NL || k < 0.01) return;
    put(L.at.iA.array, nl, a.x - eye.x, a.y - eye.y, a.z - eye.z, wa);
    put(L.at.iB.array, nl, b.x - eye.x, b.y - eye.y, b.z - eye.z, wb);
    put(L.at.iC.array, nl++, col[0], col[1], col[2], k);
  }

  /** a jagged way from a to b: halved again and again, each middle pushed aside by half as much as the last */
  function jagged(a, b, deep, jag) {
    let pts = [a.clone(), b.clone()],
      off = a.distanceTo(b) * jag;
    for (let k = 0; k < deep; k++) {
      const out = [pts[0]];
      for (let i = 1; i < pts.length; i++) {
        _d.copy(pts[i])
          .sub(pts[i - 1])
          .normalize();
        _q.randomDirection();
        _q.addScaledVector(_d, -_q.dot(_d)).multiplyScalar(off * rand(0.3, 1));
        out.push(
          new V3()
            .copy(pts[i])
            .add(pts[i - 1])
            .multiplyScalar(0.5)
            .add(_q),
          pts[i],
        );
      }
      pts = out;
      off *= 0.52;
    }
    return pts;
  }

  function roll(o) {
    o.ways = [];
    const main = jagged(o.a, o.b, o.deep, o.jag),
      len = o.a.distanceTo(o.b);
    o.ways.push({ p: main, w: 1, k: 1 });
    for (let i = 0; i < o.forks; i++) {
      const j = Math.floor(main.length * rand(0.25, 0.85)),
        way = _p.copy(o.b).sub(o.a).normalize().multiplyScalar(0.8).add(_d.randomDirection()).normalize();
      o.ways.push({ p: jagged(main[j], main[j].clone().addScaledVector(way, len * rand(0.1, 0.28)), 3, 0.16), w: 0.5, k: 0.6 });
    }
  }

  /** lightning from a to b (km). It jumps to a new shape many times a second and flickers till it is gone */
  function bolt(a, b, w, col, life = 0.5, o = {}) {
    if (bolts.length > 34) bolts.shift();
    const q = { a: a.clone(), b: b.clone(), w: w * 2.6, col, life, t: 0, next: 0, forks: 3, deep: 4, jag: 0.085, ...o };
    bolts.push(q);
    return q;
  }

  /** lightning that creeps over the ground away from a place. ang: how far, radians. r: how high it starts, to2: how
      high it ends, km */
  const crawl = (dir, r, ang, w, col, life = 0.4, to2 = 6371 * 1.006) => {
    const to = _q
      .randomDirection()
      .cross(dir)
      .normalize()
      .multiplyScalar(Math.tan(ang * rand(0.55, 1)))
      .add(dir)
      .normalize();
    bolt(_p.copy(dir).multiplyScalar(r), _d.copy(to).multiplyScalar(to2 + w), w, col, life, { forks: 2, jag: 0.12 });
  };

  /** the light a missile leaves behind it. Call what comes back each step with where it is */
  const trail = (w, col, n = 16) => {
    const was = [];
    return (p, k = 1) => {
      was.unshift(p.clone());
      if (was.length > n) was.pop();
      for (let i = 1; i < was.length; i++) {
        const f = 1 - (i - 1) / n,
          g = 1 - i / n;
        line(was[i], was[i - 1], w * g, w * f, col, k * f * f);
      }
    };
  };

  /** sparks from p. n: which way is out. speed: km/s. o.col, o.size, o.life, o.wide (0 a jet .. 2 all round), o.g
      (pull down), o.cold (keeps its colour) */
  function spark(p, n, count, speed, o = {}) {
    const col = o.col || [1, 0.5, 0.14],
      wide = o.wide ?? 0.8,
      g = o.g ?? speed * 0.8;
    for (let k = 0; k < count; k++) {
      const i = next;
      next = (next + 1) % NS;
      _d.randomDirection().multiplyScalar(wide).add(n).normalize();
      const v = speed * rand(0.25, 1) * rand(0.5, 1),
        life = (o.life || 1.3) * rand(0.45, 1);
      put(S.at.iP.array, i, p.x, p.y, p.z, T - rand(0, 0.03));
      put(S.at.iV.array, i, _d.x * v, _d.y * v, _d.z * v, life);
      put(S.at.iC.array, i, col[0], col[1], col[2], (o.size || 16) * 2.6 * rand(0.5, 1));
      S.at.iG.array.set([g, o.drag ?? 0.7, o.cold ? 0 : 1], i * 3);
      until = Math.max(until, T + life);
    }
    fresh = true;
  }

  /** a picture that faces you, for this step. kind: see the top. far: how far along, 0 to 1 */
  function flare(kind, p, size, col, k = 1, far = 0, seed = 0) {
    if (nf >= NF || k < 0.01) return;
    put(F.at.iA.array, nf, p.x - eye.x, p.y - eye.y, p.z - eye.z, size);
    put(F.at.iC.array, nf, col[0], col[1], col[2], k);
    F.at.iT.array.set([kind, far, seed], nf++ * 3);
  }

  return {
    meshes: [lines, sparks, flares],
    line,
    bolt,
    crawl,
    trail,
    spark,
    flare,
    /** once a step, after everything that asks for something. px: how much one pixel is at a distance of 1 */
    update(dt, px) {
      T += dt;
      for (let i = bolts.length - 1; i >= 0; i--) {
        const o = bolts[i];
        o.t += dt;
        if (o.t >= o.life) {
          bolts.splice(i, 1);
          continue;
        }
        if ((o.next -= dt) <= 0) {
          o.next = rand(0.035, 0.085);
          o.lit = rand(0.45, 1);
          roll(o);
        }
        const fade = Math.min(1, (1 - o.t / o.life) * 2.2) * o.lit;
        for (const w of o.ways)
          for (let j = 1; j < w.p.length; j++) {
            const thin = w.w < 1 ? 1 - (0.8 * j) / w.p.length : 1;
            line(w.p[j - 1], w.p[j], o.w * w.w * thin, o.w * w.w * thin, o.col, fade * w.k);
          }
      }
      lm.uniforms.uPx.value = sm.uniforms.uPx.value = px;
      L.instanceCount = nl;
      lines.visible = nl > 0;
      if (nl)
        for (const n of ['iA', 'iB', 'iC']) {
          const a = L.at[n];
          a.clearUpdateRanges();
          a.addUpdateRange(0, nl * 4);
          a.needsUpdate = true;
        }
      F.instanceCount = nf;
      flares.visible = nf > 0;
      if (nf) for (const n of ['iA', 'iC', 'iT']) F.at[n].needsUpdate = true;
      sparks.visible = T < until;
      sm.uniforms.uT.value = T;
      sm.uniforms.uEye.value.copy(eye);
      fm.uniforms.uT.value = T % 60;
      if (fresh) for (const n of ['iP', 'iV', 'iC', 'iG']) S.at[n].needsUpdate = true;
      if (!sparks.visible && T > 60) {
        // nothing in the air: start the clock again, so the numbers stay small
        T = until = 0;
        S.at.iP.array.fill(-1e6);
        S.at.iP.needsUpdate = true;
      }
      fresh = false;
      this.count = [nl, sparks.visible ? NS : 0, nf];
      nl = nf = 0;
    },
    clear() {
      bolts.length = 0;
      nl = nf = 0;
      until = 0;
      for (const m of this.meshes) m.visible = false;
      S.at.iP.array.fill(-1e6);
      S.at.iP.needsUpdate = true;
    },
    count: [0, 0, 0],
    live() {
      return this.count;
    },
  };
}
